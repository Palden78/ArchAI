from typing import Annotated

from fastapi import APIRouter, BackgroundTasks
from fastapi.params import Depends, Body
from loguru import logger
from sqlalchemy.orm import Session

from DTO.documentStoreDTO import DocumentStoreCreateDTO, DocumentStoreDTO, \
    DocumentStoreAddDocumentRequestDTO, DocumentStoreSearchRequestDTO
from repository.relational import getDb, DocumentStore, User, DocumentMetadataAndDocumentStoreMap
from service.documentStoreService import add_documents_to_store, delete_document_from_store, get_document_chunks, \
    get_document_details_for_store
from service.documentStoreService import search_document_store
from util.crypto import getSubjectOfJwt
from util.response import success, fail

router = APIRouter(
    prefix="/documentStore",
    tags=["document store"],
)


@router.post("/create")
def createDocumentStore(db: Annotated[Session, Depends(getDb)],
                              userName: Annotated[str, Depends(getSubjectOfJwt)],
                              userRequest: Annotated[DocumentStoreCreateDTO, Body()]):
    logger.debug("{} is creating a document store", userName)

    user = db.query(User).filter(User.user_name == userName).first()
    assert user is not None # already checked in getSubjectOfJwt
    userId = user.id
    newDocumentStore = DocumentStore(
        name=userRequest.name, description=userRequest.description, user_id=userId
    )
    db.add(newDocumentStore)
    db.commit()
    return success(message="Document store created successfully", data={"id": newDocumentStore.id})

# todo: no testing
@router.get("/all")
def getAllDocumentStore(db: Annotated[Session, Depends(getDb)],
                              userName: Annotated[str, Depends(getSubjectOfJwt)]):
    logger.debug("{} is fetching all document stores", userName)

    user = db.query(User).filter(User.user_name == userName).first()
    assert user is not None # already checked in getSubjectOfJwt
    userId = user.id

    documentStores = db.query(DocumentStore).filter(DocumentStore.user_id == userId).all()

    result = []
    for documentStore in documentStores:
        logger.debug("Document store id: {}, name: {}, description: {}", documentStore.id, documentStore.name, documentStore.description)
        documents = get_document_details_for_store(db, documentStore.id)
        logger.debug("Document store id: {}, has {} mapped documents", documentStore.id, len(documents))

        result.append(DocumentStoreDTO(
            id=documentStore.id,
            name=documentStore.name,
            description=documentStore.description or "",
            documents=documents
        ))

    return success(message="Document stores fetched successfully", data=result)

@router.get("")
def getDocumentStoreById(db: Annotated[Session, Depends(getDb)],
                               userName: Annotated[str, Depends(getSubjectOfJwt)],
                               documentStoreId: int):
    logger.debug("{} is fetching document store by id: {}", userName, documentStoreId)

    user = db.query(User).filter(User.user_name == userName).first()
    assert user is not None # already checked in getSubjectOfJwt
    userId = user.id

    documentStore = db.query(DocumentStore).filter(
        DocumentStore.user_id == userId,
        DocumentStore.id == documentStoreId
    ).first()

    if not documentStore:
        logger.warning("Document store not found for id: {}", documentStoreId)
        return fail(message="Document store not found", data=None, code=404)
    documents = get_document_details_for_store(db, documentStore.id)
    logger.debug("Document store id: {}, has {} mapped documents", documentStore.id, len(documents))

    result = DocumentStoreDTO(
        id=documentStore.id,
        name=documentStore.name,
        description=documentStore.description or "",
        documents=documents
    )

    return success(message="Document store fetched successfully", data=result)

@router.delete("")
def deleteDocumentStoreById(db: Annotated[Session, Depends(getDb)],
                                    userName: Annotated[str, Depends(getSubjectOfJwt)],
                                    documentStoreId: int):
    try:
        logger.debug("{} is deleting document store by id: {}", userName, documentStoreId)

        user = db.query(User).filter(User.user_name == userName).first()
        assert user is not None # already checked in getSubjectOfJwt
        userId = user.id

        documentStore = db.query(DocumentStore).filter(
            DocumentStore.user_id == userId,
            DocumentStore.id == documentStoreId
        ).first()

        if not documentStore:
            logger.warning("Document store not found for id: {}", documentStoreId)
            return fail(message="Document store not found", data=None, code=404)

        # delete related mappings, but not the document metadata
        db.query(DocumentMetadataAndDocumentStoreMap).filter(
            DocumentMetadataAndDocumentStoreMap.document_store_id == documentStore.id
        ).delete(synchronize_session=False)

        db.delete(documentStore)
        db.commit()

        return success(message="Document store deleted successfully", data=None)
    except Exception as e:
        db.rollback()
        logger.error("Error deleting document store by id: {}, error: {}", documentStoreId, str(e))
        return fail(message="Error deleting document store", data=None, code=500)

@router.post("/add")
def addDocumentsToDocumentStore(db: Annotated[Session, Depends(getDb)],
                                      userName: Annotated[str, Depends(getSubjectOfJwt)],
                                      requestBody: Annotated[DocumentStoreAddDocumentRequestDTO, Body()],
                                      backgroundTasks: BackgroundTasks):
    try:
        logger.info("{} is adding documents to document store: {}", userName, requestBody)
        return add_documents_to_store(db, requestBody.documentStoreId, requestBody.documentsIds, backgroundTasks)
    except Exception as e:
        logger.error("Error adding documents to document store: {}".format(str(e)))
        raise e

@router.post("/search")
def searchDocumentStore(db: Annotated[Session, Depends(getDb)],
                        userName: Annotated[str, Depends(getSubjectOfJwt)],
                        requestBody: Annotated[DocumentStoreSearchRequestDTO, Body()]):
    """Search within a document store (vector search over embedded documents)."""
    user = db.query(User).filter(User.user_name == userName).first()
    assert user is not None  # already checked in getSubjectOfJwt

    store = db.query(DocumentStore).filter(
        DocumentStore.id == requestBody.documentStoreId,
        DocumentStore.user_id == user.id,
    ).first()
    if not store:
        return fail(code=404, message="Document store not found", data=None)

    query = (requestBody.query or "").strip()
    if not query:
        return fail(code=400, message="Query cannot be empty", data=None)

    return search_document_store(db, requestBody.documentStoreId, query, requestBody.k)

# todo: checking superuser previledge for this method
@router.delete("/delete")
def deleteFromDocumentStore(db: Annotated[Session, Depends(getDb)], 
                                  storeId: int, documentStoreId: int,
                                  userName: Annotated[str, Depends(getSubjectOfJwt)]
                                  ):
    return delete_document_from_store(db, storeId, documentStoreId)

# todo: checking superuser previledge for this method
@router.get("/viewAllChunk")
def getChunk(document_id: int,
                   userName: Annotated[str, Depends(getSubjectOfJwt)]):
    return get_document_chunks(document_id)
