import os
from functools import lru_cache
from typing import Optional

from langchain_chroma import Chroma
from langchain_core.vectorstores import VectorStore

from factory.factory import Factory

GLOBAL_COLLECTION_NAME = os.environ.get("CHROMA_COLLECTION_NAME", "global_documents")
CHROMA_HOST = os.environ.get("CHROMA_HOST", "chromadb")
CHROMA_PORT = int(os.environ.get("CHROMA_PORT", "8000"))
CHROMA_SSL = os.environ.get("CHROMA_SSL", "false").lower() == "true"

_embedding: Optional[object] = None
_vector_store: Optional[VectorStore] = None

def get_embedding():
    global _embedding
    if _embedding is None:
        _embedding = Factory.makeEmbedding()
    return _embedding

def get_vector_store() -> Chroma:
    global _vector_store
    if _vector_store is None:
        _vector_store = Factory.makeChroma(
            collection_name=GLOBAL_COLLECTION_NAME,
            embedding_function=get_embedding(),
            host=CHROMA_HOST,
            port=CHROMA_PORT,
            ssl=CHROMA_SSL,
        )
    return _vector_store
