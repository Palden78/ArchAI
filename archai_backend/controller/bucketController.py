from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, UploadFile, Depends
from loguru import logger
from sqlalchemy.orm import Session

from DTO.documentStoreDTO import DocumentDeleteRequestDTO
from repository.relational.db import getDb
from repository.relational.models import DocumentMetadata, EmbeddingStatus
from service import bucketService
from service.documentStoreService import process_document_embeddings
from util.crypto import getSubjectOfJwt
from util.response import success, fail

router = APIRouter(
    prefix="/bucket",
    tags=["Bucket"],
)

@router.post("/upload")
async def uploadBookZip(userName: Annotated[str, Depends(getSubjectOfJwt)], 
                        file: UploadFile, db: Session = Depends(getDb)):
    """
    Upload each book as a zip, file name should be the book name.
    :return: success or fail
    """
    logger.info(f"{userName} is uploading document via /bucket/upload")
    return await bucketService.uploadBookZip(file, db)


@router.get("/list/s3Raw/all")
async def listBucketFiles(userName: Annotated[str, Depends(getSubjectOfJwt)]):
    """
    List all files in the bucket.
    :return: list of file names
    """
    logger.info(f"{userName} is listing s3Raw bucket files")
    return await bucketService.listBucketFiles()


@router.get("/list/all")
async def listAllDocuments(userName: Annotated[str, Depends(getSubjectOfJwt)],
                           db: Session = Depends(getDb)):
    """
    List all documents from database with id and document_name.
    :return: list of documents
    """
    logger.info(f"{userName} is listing bucket files")
    return await bucketService.listAllDocuments(db)


@router.get("/documents/download")
def downloadDocument(
        documentId: int,
        userName: Annotated[str, Depends(getSubjectOfJwt)],
        db: Session = Depends(getDb),
):
    logger.info(f"{userName} is downloading document id={documentId}")
    return bucketService.downloadDocument(db, documentId)


@router.delete("/documents")
def deleteDocuments(
        userName: Annotated[str, Depends(getSubjectOfJwt)],
        requestBody: DocumentDeleteRequestDTO,
        db: Session = Depends(getDb),
):
    """
    Permanently delete documents by metadata id.
    This removes vectors, object storage files, store mappings, and metadata.
    """
    logger.info(f"{userName} is permanently deleting documents: {requestBody.documentIds}")
    return bucketService.deleteDocuments(db, requestBody.documentIds)


@router.post("/process")
def processDocuments(
        userName: Annotated[str, Depends(getSubjectOfJwt)],
        requestBody: DocumentDeleteRequestDTO,
        db: Session = Depends(getDb),
        background_tasks: BackgroundTasks = BackgroundTasks(),
):
    """
    Trigger embedding for documents that are PENDING or FAILED.
    Only processes documents that haven't been successfully embedded yet.
    """
    doc_ids = requestBody.documentIds
    logger.info("{} requesting /process for document ids={}", userName, doc_ids)

    try:
        docs = db.query(DocumentMetadata).filter(DocumentMetadata.id.in_(doc_ids)).all()
        found_ids = {d.id for d in docs}
        missing_ids = set(doc_ids) - found_ids
        if missing_ids:
            logger.warning("/process: document ids not found in DB: {}", sorted(missing_ids))

        process_ids = []
        for d in docs:
            if d.embedding_status in (EmbeddingStatus.PROCESSING.value, EmbeddingStatus.COMPLETED.value):
                logger.info("/process: skipping document id={} (status={})", d.id, d.embedding_status)
            else:
                logger.info("/process: queuing document id={} (status={})", d.id, d.embedding_status)
                process_ids.append(d.id)

        if not process_ids:
            logger.info("/process: nothing to do for requested ids={}", doc_ids)
            return success(message="All selected documents are already processed or processing.", data={"skipped": len(doc_ids)})

        background_tasks.add_task(process_document_embeddings, process_ids)
        logger.info("/process: background task queued for {} document(s): {}", len(process_ids), process_ids)
        return success(message=f"Processing {len(process_ids)} document(s) in background.", data={"processing": process_ids})
    except Exception as e:
        logger.exception("/process: unexpected error for doc_ids={}: {}", doc_ids, e)
        raise


@router.post("/reprocess")
def reprocessDocuments(
        userName: Annotated[str, Depends(getSubjectOfJwt)],
        requestBody: DocumentDeleteRequestDTO,
        db: Session = Depends(getDb),
        background_tasks: BackgroundTasks = BackgroundTasks(),
):
    """
    Re-embed documents that are already COMPLETED or FAILED.
    Old vectors are deleted from ChromaDB before re-processing to avoid duplicates.
    """
    doc_ids = requestBody.documentIds
    logger.info("{} requesting /reprocess for document ids={}", userName, doc_ids)

    try:
        docs = db.query(DocumentMetadata).filter(DocumentMetadata.id.in_(doc_ids)).all()
        found_ids = {d.id for d in docs}
        missing_ids = set(doc_ids) - found_ids
        if missing_ids:
            logger.warning("/reprocess: document ids not found in DB: {}", sorted(missing_ids))

        reprocess_ids: list[int] = []
        skipped_ids: list[int] = []

        from repository.vector import get_vector_store
        vector_store = get_vector_store()

        for d in docs:
            if d.embedding_status == EmbeddingStatus.PROCESSING.value:
                logger.warning("/reprocess: skipping document id={} — currently PROCESSING (may be stuck)", d.id)
                skipped_ids.append(d.id)
                continue
            logger.info("/reprocess: resetting document id={} (was status={})", d.id, d.embedding_status)
            try:
                vector_store._collection.delete(where={"document_id": d.id})
                logger.info("/reprocess: deleted old vectors for document id={}", d.id)
            except Exception as exc:
                logger.error("/reprocess: failed to delete old vectors for document id={}: {}", d.id, exc)

            d.embedding_status = EmbeddingStatus.PENDING.value
            d.embedding_error = None
            reprocess_ids.append(d.id)

        db.commit()
        logger.info("/reprocess: committed PENDING reset for {} document(s): {}", len(reprocess_ids), reprocess_ids)
    except Exception as e:
        db.rollback()
        logger.exception("/reprocess: error resetting documents to PENDING for ids={}: {}", doc_ids, e)
        raise

    if not reprocess_ids:
        logger.info("/reprocess: nothing to reprocess; skipped={}", skipped_ids)
        return success(message="No documents to reprocess.", data={"skipped": skipped_ids})

    background_tasks.add_task(process_document_embeddings, reprocess_ids)
    logger.info("/reprocess: background task queued for {} document(s): {}", len(reprocess_ids), reprocess_ids)
    return success(
        message=f"Re-processing {len(reprocess_ids)} document(s) in background.",
        data={"reprocessing": reprocess_ids, "skipped": skipped_ids},
    )
