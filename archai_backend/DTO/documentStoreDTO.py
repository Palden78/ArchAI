from typing import List

from pydantic import BaseModel, Field


class DocumentStoreCreateDTO(BaseModel):
    name: str
    description: str


class DocumentDetails(BaseModel):
    documentName: str
    id: int
    processStatus: str
    createTime: str

class DocumentStoreDTO(BaseModel):
    id: int
    name: str
    description: str
    documents: List[DocumentDetails]

class DocumentStoreAddDocumentRequestDTO(BaseModel):
    documentStoreId: int
    documentsIds: List[int]


class DocumentStoreSearchRequestDTO(BaseModel):
    documentStoreId: int = Field(..., gt=0)
    query: str = Field(..., min_length=1, description="Search query")
    k: int = Field(4, ge=1, le=20, description="Number of matches to return")


class DocumentDeleteRequestDTO(BaseModel):
    documentIds: List[int] = Field(..., min_length=1, description="Document metadata ids to permanently delete")
