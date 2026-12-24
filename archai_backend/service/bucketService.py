import zipfile
import io
import hashlib
import uuid
from urllib.parse import urlparse

from fastapi import UploadFile, HTTPException, Depends
from fastapi.responses import Response
from sqlalchemy.orm import Session

from repository.s3.boto3Client import getS3Client, BUCKET
from repository.relational.db import getDb
from repository.relational.models import DocumentMetadata, DocumentMetadataAndDocumentStoreMap
from repository.vector import get_vector_store
from util.response import success, fail

from loguru import logger


async def uploadBookZip(file: UploadFile, db: Session = Depends(getDb)):
    """
    Upload each book as a zip, file name should be the book name.
    Saves metadata to DocumentMetadata table.
    :return: success or fail
    """
    if not file.filename.endswith(".zip"):
        raise HTTPException(400, "Contact Palden to upload the book in zip format, and the file name should be the book name.")

    # read zip file [!potentially large for small memory server]
    content = await file.read()

    s3 = getS3Client()

    uploaded_files = []
    failed_files = []

    # Extract collection name from zip file name (remove .zip extension)
    collection_name = file.filename[:-4] if file.filename.endswith(".zip") else file.filename

    with zipfile.ZipFile(io.BytesIO(content), 'r') as zip_ref:
        for filename in zip_ref.namelist():
            # Skip directories and system files (todo: more robust filtering)
            if filename.endswith('/') or filename.startswith('__MACOSX') or filename.startswith('.'):
                continue

            if filename.endswith('.pdf'):
                # Generate unique S3 key by adding UUID to filename
                # e.g., report.pdf -> report_a1b2c3d4.pdf
                file_name_parts = filename.rsplit('.', 1)  # Split on last dot
                if len(file_name_parts) == 2:
                    base_name, extension = file_name_parts
                    # Generate short UUID (first 8 characters)
                    short_uuid = str(uuid.uuid4())[:8]
                    target_key = f"{base_name}_{short_uuid}.{extension}"
                else:
                    # No extension case (shouldn't happen with .pdf files)
                    logger.error(f"Unsupported file type: {filename}")
                    raise ValueError(f"Unsupported file type: {filename}")

                with zip_ref.open(filename) as source_file:
                    try:
                        # Read file content for upload and hash calculation
                        file_content = source_file.read()
                        file_size = len(file_content)

                        # Calculate hash
                        file_hash = hashlib.sha256(file_content).hexdigest()

                        # Reject duplicate content regardless of filename
                        existing_doc = db.query(DocumentMetadata).filter_by(hash=file_hash).first()
                        if existing_doc:
                            logger.info(f"Duplicate detected: {filename} matches existing document '{existing_doc.document_name}' (hash={file_hash[:8]}…), skipping.")
                            failed_files.append({"file": filename, "error": f"Duplicate: identical content already exists as '{existing_doc.document_name}'."})
                            continue

                        # Upload to S3 with UUID in filename
                        s3.upload_fileobj(
                            io.BytesIO(file_content),
                            BUCKET,
                            target_key,
                            ExtraArgs={"ContentType": "application/pdf"}
                        )

                        # Save to DocumentMetadata table
                        # document_name uses original filename (without UUID)
                        # document_s3_location uses the actual S3 key (with UUID)
                        document_metadata = DocumentMetadata(
                            document_name=filename,
                            document_s3_location=f"s3://{BUCKET}/{target_key}",
                            document_file_size=file_size,
                            document_content_type="application/pdf",
                            hash=file_hash,
                            collection_name=collection_name
                        )
                        db.add(document_metadata)
                        db.commit()

                        uploaded_files.append(target_key)
                    except Exception as e:
                        logger.debug(e)
                        db.rollback()
                        failed_files.append({"file": filename, "error": str(e)})
            else:
                failed_files.append({"file": filename, "error": "Unsupported file type, only PDF allowed."})

    returnData =  {
        "status": "success" if not failed_files else "partial",
        "uploaded": len(uploaded_files),
        "failed": len(failed_files),
        "uploaded_files": uploaded_files,
        "failed_files": failed_files
    }
    return success(returnData)


async def listBucketFiles():
    """
    List all files in the S3 bucket.
    :return: list of file names
    """
    s3 = getS3Client()

    try:
        response = s3.list_objects_v2(Bucket=BUCKET)

        if 'Contents' not in response:
            return success({"files": []})

        # Extract file names (keys) from the response
        file_names = [obj['Key'] for obj in response['Contents']]

        return success({"files": file_names})
    except Exception as e:
        logger.error(f"Error listing bucket files: {e}")
        raise HTTPException(500, f"Failed to list bucket files: {str(e)}")


async def listAllDocuments(db: Session = Depends(getDb)):
    """
    List all documents from database with id and document_name.
    :return: list of documents with id and document_name
    """
    try:
        # Query all documents from DocumentMetadata table
        documents = db.query(
            DocumentMetadata.id,
            DocumentMetadata.document_name,
            DocumentMetadata.embedding_status,
            DocumentMetadata.collection_name,
        ).all()

        # Convert to list of dictionaries
        document_list = [
            {
                "id": doc.id,
                "document_name": doc.document_name,
                "embedding_status": doc.embedding_status or "PENDING",
                "collection_name": doc.collection_name or "",
            }
            for doc in documents
        ]

        return success(document_list)
    except Exception as e:
        logger.error(f"Error listing documents from database: {e}")
        raise HTTPException(500, f"Failed to list documents: {str(e)}")


def _delete_document_object(document_s3_location: str) -> None:
    parsed = urlparse(document_s3_location)
    bucket = parsed.netloc or BUCKET
    key = parsed.path.lstrip("/")
    if not key:
        raise ValueError("Document S3 key is missing")

    s3 = getS3Client()
    s3.delete_object(Bucket=bucket, Key=key)


def downloadDocument(db: Session, document_id: int) -> Response:
    document = db.query(DocumentMetadata).filter(DocumentMetadata.id == document_id).first()
    if document is None:
        raise HTTPException(404, "Document metadata not found")

    parsed = urlparse(document.document_s3_location)
    bucket = parsed.netloc or BUCKET
    key = parsed.path.lstrip("/")
    if not key:
        raise HTTPException(500, "Document storage key is missing")

    try:
        s3 = getS3Client()
        obj = s3.get_object(Bucket=bucket, Key=key)
        file_bytes = obj["Body"].read()
    except Exception as exc:
        logger.exception("Failed to download document id={} from object storage: {}", document_id, exc)
        raise HTTPException(500, "Failed to download document from object storage")

    from urllib.parse import quote
    safe_name = document.document_name.encode("ascii", errors="ignore").decode("ascii") or "document"
    encoded_name = quote(document.document_name, safe="")
    content_disposition = f'attachment; filename="{safe_name}"; filename*=UTF-8\'\'{encoded_name}'
    return Response(
        content=file_bytes,
        media_type=document.document_content_type or "application/octet-stream",
        headers={"Content-Disposition": content_disposition},
    )


def deleteDocuments(db: Session, document_ids: list[int]):
    unique_document_ids = list(dict.fromkeys(document_ids))
    if not unique_document_ids:
        return fail(code=400, message="documentIds must not be empty", data=None)

    documents = db.query(DocumentMetadata).filter(DocumentMetadata.id.in_(unique_document_ids)).all()
    found_by_id = {document.id: document for document in documents}
    missing_document_ids = [document_id for document_id in unique_document_ids if document_id not in found_by_id]

    deleted_documents: list[dict[str, int | str]] = []
    failed_documents: list[dict[str, int | str]] = []

    vector_store = get_vector_store()

    for document_id in unique_document_ids:
        document = found_by_id.get(document_id)
        if document is None:
            failed_documents.append(
                {
                    "documentId": document_id,
                    "reason": "Document metadata not found",
                }
            )
            continue

        try:
            vector_store._collection.delete(where={"document_id": document_id})
            _delete_document_object(document.document_s3_location)

            db.query(DocumentMetadataAndDocumentStoreMap).filter(
                DocumentMetadataAndDocumentStoreMap.document_metadata_id == document_id
            ).delete(synchronize_session=False)
            db.flush()

            db.delete(document)
            db.commit()

            deleted_documents.append(
                {
                    "documentId": document_id,
                    "documentName": document.document_name,
                }
            )
            logger.info("Deleted document id={} name={}", document_id, document.document_name)
        except Exception as exc:
            db.rollback()
            logger.exception("Failed to permanently delete document id={}: {}", document_id, exc)
            failed_documents.append(
                {
                    "documentId": document_id,
                    "documentName": document.document_name,
                    "reason": str(exc),
                }
            )

    message = "Documents deleted successfully." if not failed_documents else "Documents deleted with partial failures."
    return success(
        data={
            "requestedDocumentIds": unique_document_ids,
            "missingDocumentIds": missing_document_ids,
            "deletedDocuments": deleted_documents,
            "failedDocuments": failed_documents,
        },
        message=message,
    )
