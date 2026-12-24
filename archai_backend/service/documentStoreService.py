from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import urlparse
import concurrent.futures
import os
import tempfile
import time
from loguru import logger
from fastapi import BackgroundTasks
from langchain_core.documents import Document
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_unstructured import UnstructuredLoader
from langchain_community.vectorstores.utils import filter_complex_metadata
from sqlalchemy.orm import Session

from DTO.documentStoreDTO import DocumentDetails
from repository.relational.db import SessionLocal
from repository.relational.models import DocumentMetadata, DocumentMetadataAndDocumentStoreMap, DocumentStore, EmbeddingStatus
from repository.s3.boto3Client import getS3Client, BUCKET
from repository.vector import get_vector_store
from service.metadataExtractionService import extract_metadata
from util.response import success, fail

DEFAULT_CHUNK_SIZE = 2000
DEFAULT_CHUNK_OVERLAP = 300
DOCUMENT_PROCESSING_TIMEOUT_SECONDS = 15 * 60  # 15 minutes


def _remove_store_mappings_for_documents(db: Session, store_id: int, document_ids: List[int]) -> int:
    if not document_ids:
        return 0

    deleted_count = db.query(DocumentMetadataAndDocumentStoreMap).filter(
        DocumentMetadataAndDocumentStoreMap.document_store_id == store_id,
        DocumentMetadataAndDocumentStoreMap.document_metadata_id.in_(document_ids),
    ).delete(synchronize_session=False)
    db.commit()
    return deleted_count

# Atomically claim this document for embedding so concurrent requests
# cannot process the same file more than once.
def _try_claim_document_for_embedding(db: Session, document_id: int) -> bool:
    claimed = (
        db.query(DocumentMetadata)
        .filter(
            DocumentMetadata.id == document_id,
            DocumentMetadata.embedding_status.notin_(
                [EmbeddingStatus.PROCESSING.value, EmbeddingStatus.COMPLETED.value]
            ),
        )
        .update(
            {
                DocumentMetadata.embedding_status: EmbeddingStatus.PROCESSING.value,
                DocumentMetadata.embedding_error: None,
            },
            synchronize_session=False,
        )
    )
    db.commit()
    return claimed > 0


def get_document_details_for_store(db: Session, store_id: int) -> List[DocumentDetails]:
    mapped_document_ids = [
        row.document_metadata_id
        for row in db.query(DocumentMetadataAndDocumentStoreMap.document_metadata_id).filter(
            DocumentMetadataAndDocumentStoreMap.document_store_id == store_id
        ).all()
    ]

    if not mapped_document_ids:
        return []

    document_metadata_list = db.query(DocumentMetadata).filter(
        DocumentMetadata.id.in_(mapped_document_ids)
    ).all()

    return [
        DocumentDetails(
            documentName=metadata.document_name,
            id=metadata.id,
            processStatus=metadata.embedding_status or EmbeddingStatus.PENDING.value,
            createTime=metadata.create_time.isoformat() if metadata.create_time else ""
        )
        for metadata in document_metadata_list
    ]


def _load_document_text(doc: DocumentMetadata) -> Tuple[List[Document], bytes]:
    parsed = urlparse(doc.document_s3_location)
    bucket = parsed.netloc or BUCKET
    key = parsed.path.lstrip("/")
    s3 = getS3Client()
    obj = s3.get_object(Bucket=bucket, Key=key)
    body = obj["Body"].read()
    content_type = (doc.document_content_type or "").lower()
    location = (doc.document_s3_location or "").lower()

    if "pdf" in content_type or location.endswith(".pdf"):
        tmp_path = None
        try:
            with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tmp_file:
                tmp_file.write(body)
                tmp_path = tmp_file.name

            logger.info("Document id={} size={}B — starting OCR (ocr_only strategy), this may take a while", doc.id, doc.document_file_size)
            t0 = time.time()
            loader = UnstructuredLoader(
                tmp_path,
                strategy="ocr_only",
                languages=["eng", "hye", "fra", "deu", "rus"],
            )
            pages = loader.load()
            logger.info("Document id={} OCR completed in {:.1f}s, extracted {} page(s)", doc.id, time.time() - t0, len(pages))
            return pages, body
        finally:
            if tmp_path and os.path.exists(tmp_path):
                os.unlink(tmp_path)

    logger.error("Document content type not supported: {}", content_type)
    raise ValueError(f"Unsupported document content type: {content_type}")

def _embed_single_document(doc_id: int, vector_store) -> None:
    """Process one document in its own DB session. Designed to run inside a timeout-guarded thread.

    Uses conditional writes so a zombie thread (still running after the outer job timed out)
    cannot override the FAILED status that the outer job already set.
    Raises on any unrecoverable error so the caller can track failures.
    """
    db = SessionLocal()
    try:
        doc = db.query(DocumentMetadata).filter(DocumentMetadata.id == doc_id).first()
        if not doc:
            raise ValueError(f"Document id={doc_id} not found in DB inside worker thread")

        t_start = time.time()
        collection_name = doc.collection_name
        document_name = doc.document_name
        logger.debug(
            "Document id={} name={!r} content_type={!r} collection={!r}",
            doc_id, document_name, doc.document_content_type, collection_name,
        )

        loadedDocuments, pdf_bytes = _load_document_text(doc)

        doc_metadata: Dict[str, Any] = {}
        try:
            logger.info("Embedding job: extracting metadata for document id={} ({}B)", doc_id, len(pdf_bytes))
            doc_metadata = extract_metadata(pdf_bytes)
            if doc_metadata.get("grobid_status") != "ok":
                logger.warning(
                    "Embedding job: metadata extraction not fully successful for document id={}: grobid_status={}",
                    doc_id, doc_metadata.get("grobid_status"),
                )
            else:
                logger.info(
                    "Embedding job: metadata extracted for document id={}: sites={!r} period={!r}",
                    doc_id, doc_metadata.get("sites"), doc_metadata.get("period"),
                )
        except Exception as meta_exc:
            logger.warning("Embedding job: metadata extraction raised unexpectedly for document id={}: {}", doc_id, meta_exc)

        merged_text = "\n\n".join(d.page_content for d in loadedDocuments)
        merged_doc = Document(
            page_content=merged_text,
            metadata={
                "document_id": doc_id,
                "document_name": document_name,
                "collection_name": collection_name,
                **doc_metadata,
            },
        )
        splitter = RecursiveCharacterTextSplitter(
            chunk_size=DEFAULT_CHUNK_SIZE,
            chunk_overlap=DEFAULT_CHUNK_OVERLAP,
            separators=[""],
        )
        chunks = splitter.split_documents([merged_doc])
        filteredChunks = filter_complex_metadata(chunks)
        logger.info(
            "Embedding job: document id={} split into {} chunks (from {} pages); adding to vector store...",
            doc_id, len(filteredChunks), len(loadedDocuments),
        )

        t_vs = time.time()
        vector_store.add_documents(filteredChunks)
        logger.info("Embedding job: vector store add completed for document id={} in {:.1f}s", doc_id, time.time() - t_vs)

        # Conditional: only set COMPLETED if still PROCESSING.
        # The outer job may have already set FAILED on timeout — must not override it.
        updated = (
            db.query(DocumentMetadata)
            .filter(
                DocumentMetadata.id == doc_id,
                DocumentMetadata.embedding_status == EmbeddingStatus.PROCESSING.value,
            )
            .update(
                {DocumentMetadata.embedding_status: EmbeddingStatus.COMPLETED.value},
                synchronize_session=False,
            )
        )
        db.commit()
        if updated:
            logger.info("Embedding job: document id={} COMPLETED in {:.1f}s total", doc_id, time.time() - t_start)
        else:
            logger.warning(
                "Embedding job: document id={} finished but status was no longer PROCESSING "
                "(timed out before this thread completed); COMPLETED not written",
                doc_id,
            )
    except Exception as e:
        db.rollback()
        try:
            db.query(DocumentMetadata).filter(
                DocumentMetadata.id == doc_id,
                DocumentMetadata.embedding_status == EmbeddingStatus.PROCESSING.value,
            ).update(
                {
                    DocumentMetadata.embedding_status: EmbeddingStatus.FAILED.value,
                    DocumentMetadata.embedding_error: str(e),
                },
                synchronize_session=False,
            )
            db.commit()
        except Exception as commit_exc:
            db.rollback()
            logger.error("Embedding job: failed to write FAILED status for document id={}: {}", doc_id, commit_exc)
        raise
    finally:
        db.close()


def process_document_embeddings(document_ids: List[int], store_id: Optional[int] = None):
    logger.info("Embedding job started: document_ids={} store_id={}", document_ids, store_id)
    db: Session = SessionLocal()
    failed_document_ids: List[int] = []

    try:
        vector_store = get_vector_store()

        docs = db.query(DocumentMetadata).filter(DocumentMetadata.id.in_(document_ids)).all()
        found_ids = {d.id for d in docs}
        missing_ids = set(document_ids) - found_ids
        if missing_ids:
            logger.warning("Embedding job: document ids not found in DB, will skip: {}", sorted(missing_ids))
        if not docs:
            logger.warning("Embedding job: no documents found for ids={}, nothing to do", document_ids)
            return

        for doc in docs:
            logger.info("Embedding job: processing document id={} name={!r} status={}", doc.id, doc.document_name, doc.embedding_status)
            if not _try_claim_document_for_embedding(db, doc.id):
                current_doc = db.query(DocumentMetadata.id, DocumentMetadata.embedding_status).filter(
                    DocumentMetadata.id == doc.id
                ).first()
                current_status = current_doc.embedding_status if current_doc else "UNKNOWN"
                logger.warning(
                    "Embedding job: skipping document id={} — claim failed, already owned or completed (status={})",
                    doc.id,
                    current_status,
                )
                continue

            logger.info(
                "Embedding job: claimed document id={}, starting worker thread (timeout={}s)",
                doc.id, DOCUMENT_PROCESSING_TIMEOUT_SECONDS,
            )
            executor = concurrent.futures.ThreadPoolExecutor(max_workers=1)
            future = executor.submit(_embed_single_document, doc.id, vector_store)
            try:
                future.result(timeout=DOCUMENT_PROCESSING_TIMEOUT_SECONDS)
            except concurrent.futures.TimeoutError:
                # Don't wait for the zombie thread — mark FAILED and move on.
                executor.shutdown(wait=False)
                logger.error(
                    "Embedding job: document id={} TIMED OUT after {}s — marking FAILED, moving to next document",
                    doc.id, DOCUMENT_PROCESSING_TIMEOUT_SECONDS,
                )
                db.query(DocumentMetadata).filter(
                    DocumentMetadata.id == doc.id,
                    DocumentMetadata.embedding_status == EmbeddingStatus.PROCESSING.value,
                ).update(
                    {
                        DocumentMetadata.embedding_status: EmbeddingStatus.FAILED.value,
                        DocumentMetadata.embedding_error: f"Processing timed out after {DOCUMENT_PROCESSING_TIMEOUT_SECONDS}s",
                    },
                    synchronize_session=False,
                )
                db.commit()
                failed_document_ids.append(doc.id)
            except Exception as thread_exc:
                # _embed_single_document already wrote FAILED to DB; just track for cleanup.
                executor.shutdown(wait=False)
                logger.warning(
                    "Embedding job: thread for document id={} raised (FAILED written by thread): {}",
                    doc.id, thread_exc,
                )
                failed_document_ids.append(doc.id)
            else:
                executor.shutdown(wait=False)

        succeeded = len(document_ids) - len(failed_document_ids) - len(missing_ids)
        logger.info(
            "Embedding job finished: store_id={} total={} succeeded={} failed={} missing={}",
            store_id, len(document_ids), succeeded, len(failed_document_ids), len(missing_ids),
        )
        if failed_document_ids and store_id is not None:
            deleted_count = _remove_store_mappings_for_documents(db, store_id, failed_document_ids)
            logger.warning(
                "Removed {} mapping(s) for failed document(s) {} from store id={}",
                deleted_count,
                failed_document_ids,
                store_id,
            )
    except Exception as e:
        db.rollback()
        logger.exception("Embedding job CRASHED for store_id={} document_ids={}: {}", store_id, document_ids, e)
        if store_id is not None:
            try:
                deleted_count = _remove_store_mappings_for_documents(db, store_id, document_ids)
                logger.warning(
                    "Removed {} mapping(s) for documents {} from store id={} due to job-level failure",
                    deleted_count,
                    document_ids,
                    store_id,
                )
            except Exception as cleanup_error:
                db.rollback()
                logger.error("Failed cleanup after embedding job crash for store_id={}: {}", store_id, cleanup_error)
        raise
    finally:
        db.close()


def add_documents_to_store(db: Session, store_id: int, document_ids: List[int], background_tasks: BackgroundTasks):
    store = db.query(DocumentStore).filter(DocumentStore.id == store_id).first()
    if not store:
        return fail(code=404, message="Document store not found", data=None)

    requested_document_ids = list(dict.fromkeys(document_ids))

    existing_docs = db.query(DocumentMetadata.id).filter(DocumentMetadata.id.in_(requested_document_ids)).all()
    existing_doc_ids = {row.id for row in existing_docs}
    missing = set(requested_document_ids) - existing_doc_ids
    if missing:
        return fail(code=404, message=f"Documents not found: {sorted(list(missing))}")

    existing_mappings = {
        row.document_metadata_id
        for row in db.query(DocumentMetadataAndDocumentStoreMap.document_metadata_id).filter(
            DocumentMetadataAndDocumentStoreMap.document_store_id == store_id,
            DocumentMetadataAndDocumentStoreMap.document_metadata_id.in_(requested_document_ids),
        ).all()
    }
    new_document_ids = [
        doc_id for doc_id in requested_document_ids if doc_id not in existing_mappings
    ]

    if new_document_ids:
        mappings = [
            DocumentMetadataAndDocumentStoreMap(
                document_metadata_id=doc_id,
                document_store_id=store_id,
            )
            for doc_id in new_document_ids
        ]
        db.bulk_save_objects(mappings)
        db.commit()

    documents_needing_processing = [
        row.id
        for row in db.query(DocumentMetadata.id).filter(
            DocumentMetadata.id.in_(new_document_ids),
            DocumentMetadata.embedding_status.notin_(
                [EmbeddingStatus.PROCESSING.value, EmbeddingStatus.COMPLETED.value]
            ),
        ).all()
    ]
    if documents_needing_processing:
        background_tasks.add_task(process_document_embeddings, documents_needing_processing, store_id)

    if not new_document_ids:
        return success(message="All selected documents are already in this document store.")

    if not documents_needing_processing:
        return success(message="Documents mapped successfully. Existing embeddings were reused.")

    return success(message="Documents mapped. Embeddings processing in background.")


def search_document_store(db: Session, store_id: int, query: str, k: int = 4):
    allowed_ids = [
        row.document_metadata_id
        for row in db.query(DocumentMetadataAndDocumentStoreMap.document_metadata_id)
        .filter(DocumentMetadataAndDocumentStoreMap.document_store_id == store_id)
        .all()
    ]
    if not allowed_ids:
        return success({"matches": []})

    fetch_k = max(k, 15)
    retriever = get_vector_store().as_retriever(
        search_kwargs={"filter": {"document_id": {"$in": allowed_ids}}, "k": fetch_k}
    )

    results = retriever.invoke(query)

    if len(results) > k:
        try:
            from dashscope import TextReRank
            doc_texts = [doc.page_content or "" for doc in results]
            rerank = TextReRank.call(
                model="qwen3-rerank",
                query=query,
                documents=doc_texts,
                top_n=k,
            )
            if rerank.status_code == 200 and rerank.output:
                ranked_indices = [r.index for r in rerank.output.results]
                results = [results[i] for i in ranked_indices]
                logger.info(
                    "search_document_store reranked: store={} initial={} final={}",
                    store_id, len(doc_texts), len(results),
                )
        except Exception as exc:
            logger.warning("search_document_store rerank failed, using vector order: {}", exc)

    return success({
        "matches": [
            {
                "content": doc.page_content,
                "metadata": doc.metadata,
            }
            for doc in results[:k]
        ]
    })



def delete_document_from_store(db: Session, store_id: int, document_id: int):
    try:
        deleted_count = db.query(DocumentMetadataAndDocumentStoreMap).filter(
            DocumentMetadataAndDocumentStoreMap.document_metadata_id == document_id,
            DocumentMetadataAndDocumentStoreMap.document_store_id == store_id
        ).delete(synchronize_session=False)  # synchronize_session=False 可以在批量删除时提升性能

        if deleted_count == 0:
            return fail(code=404, message=f"Document {document_id} not found in store {store_id}")

        db.commit()
        logger.info(f"Removed mapping for document_id={document_id} from store_id={store_id}")

        remaining_mappings_count = db.query(DocumentMetadataAndDocumentStoreMap).filter(
            DocumentMetadataAndDocumentStoreMap.document_metadata_id == document_id
        ).count()

        if remaining_mappings_count == 0:
            logger.info(f"Document {document_id} is orphaned. Deleting from Vector DB...")
            vector_store = get_vector_store()

            try:
                vector_store._collection.delete(
                    where={"document_id": document_id}
                )
                logger.info(f"Successfully deleted all chunks for document_id={document_id} from Chroma")

                # embedding_status now pending
                documentMetadata = db.query(DocumentMetadata).filter(DocumentMetadata.id == document_id).first()
                documentMetadata.embedding_status = "PENDING"
                db.commit()
            except Exception as e:
                logger.error(f"Failed to delete chunks from Vector DB for document_id={document_id}: {e}")


        return success(message="Document successfully removed from store.")

    except Exception as e:
        db.rollback()
        logger.error(f"Error during document deletion (doc_id={document_id}, store_id={store_id}): {e}")
        return fail(code=500, message="Internal server error during deletion")


def get_document_chunks(document_id: int):
    """
    get all chunk for a give document_id
    """
    try:
        vector_store = get_vector_store()

        collection = vector_store._collection

        results = collection.get(
            where={"document_id": document_id}
        )

        chunks = []
        if results and results.get("ids"):
            for i in range(len(results["ids"])):
                chunks.append({
                    "chunk_id": results["ids"][i],
                    "content": results["documents"][i],
                    "metadata": results["metadatas"][i]
                })

        chunks.sort(key=lambda x: x["metadata"].get("page_number", 0))

        logger.info(f"Retrieved {len(chunks)} chunks for document_id={document_id}")

        return success(data={
            "document_id": document_id,
            "total_chunks": len(chunks),
            "chunks": chunks
        })

    except Exception as e:
        logger.error(f"Failed to fetch chunks for document_id={document_id}: {e}")
        return fail(code=500, message="Internal server error while fetching chunks")
