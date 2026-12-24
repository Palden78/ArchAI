import threading

from loguru import logger

from repository.relational.db import initialize_database, SessionLocal
from repository.relational.models import DocumentMetadata, DocumentMetadataAndDocumentStoreMap, EmbeddingStatus


def run_startup():
    initialize_database()
    pending_ids = _reset_stale_processing_documents()
    if pending_ids:
        threading.Thread(
            target=_requeue_pending_documents,
            args=(pending_ids,),
            daemon=True,
        ).start()


def _reset_stale_processing_documents() -> list[int]:
    """Reset interrupted PROCESSING documents to PENDING and return all PENDING doc IDs that have store mappings."""
    db = SessionLocal()
    try:
        stale_count = (
            db.query(DocumentMetadata)
            .filter(DocumentMetadata.embedding_status == EmbeddingStatus.PROCESSING.value)
            .update(
                {DocumentMetadata.embedding_status: EmbeddingStatus.PENDING.value},
                synchronize_session=False,
            )
        )
        db.commit()
        if stale_count:
            logger.warning(
                "Reset {} document(s) from PROCESSING → PENDING (interrupted by previous restart)",
                stale_count,
            )

        pending_ids = [
            row.id
            for row in db.query(DocumentMetadata.id)
            .join(
                DocumentMetadataAndDocumentStoreMap,
                DocumentMetadataAndDocumentStoreMap.document_metadata_id == DocumentMetadata.id,
            )
            .filter(DocumentMetadata.embedding_status == EmbeddingStatus.PENDING.value)
            .distinct()
            .all()
        ]
        if pending_ids:
            logger.info(
                "Found {} PENDING document(s) with store mappings — will requeue on startup",
                len(pending_ids),
            )
        return pending_ids
    except Exception as e:
        db.rollback()
        logger.error("Failed to reset stale documents on startup: {}", e)
        return []
    finally:
        db.close()


def _requeue_pending_documents(document_ids: list[int]):
    """Re-run embedding for documents that were PENDING when the server last shut down."""
    from service.documentStoreService import process_document_embeddings
    logger.info("Requeueing {} PENDING document(s) from previous session", len(document_ids))
    process_document_embeddings(document_ids)
