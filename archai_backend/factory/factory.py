import os
from typing import Any

from langchain_chroma import Chroma
from langchain_community.embeddings import DashScopeEmbeddings
from langchain_core.embeddings import Embeddings
from langchain_core.language_models import BaseChatModel
from langchain_core.messages import AIMessageChunk
from langchain_core.vectorstores import VectorStore
from langchain_openai import OpenAIEmbeddings, ChatOpenAI

# Monkey-patch: langchain-openai 1.1.9 discards reasoning_content from API deltas.
# Copy it into additional_kwargs so it survives the conversion to AIMessageChunk.
import langchain_openai.chat_models.base as _lc_base

_orig_convert_delta = _lc_base._convert_delta_to_message_chunk


def _patched_convert_delta_to_message_chunk(_dict, default_class):
    chunk = _orig_convert_delta(_dict, default_class)
    rc = None
    if isinstance(_dict, dict):
        rc = _dict.get("reasoning_content")
        if not rc:
            # Also check in extra fields preserved by Pydantic's model_dump
            pass
    if rc and isinstance(rc, str) and isinstance(chunk, AIMessageChunk):
        chunk.additional_kwargs["reasoning_content"] = rc
    return chunk


_lc_base._convert_delta_to_message_chunk = _patched_convert_delta_to_message_chunk

EMBEDDINGS_PROVIDER = os.environ.get("EMBEDDINGS_PROVIDER", "openai")
OPENAI_API_KEY = os.environ.get("OPENAI_API_KEY")
OPENAI_EMBEDDINGS_MODEL = os.environ.get("OPENAI_EMBEDDINGS_MODEL")
DASH_SCOPE_EMBEDDINGS_MODEL = os.environ.get("DASH_SCOPE_EMBEDDINGS_MODEL", "text-embedding-v4")
DASH_SCOPE_API_KEY = os.environ.get("DASH_SCOPE_API_KEY")
OPENAI_MODEL = os.environ.get("OPENAI_MODEL")
OPENAI_API_BASE = os.environ.get("OPENAI_API_BASE")

class Factory:
    """
    I define all factories here.
    """
    @staticmethod
    def makeOpenAIModel(
            temperature: float = 0,
            streaming: bool = True,
            deep_thinking: bool = False,
            model: str | None = None,
    ) -> BaseChatModel:
        extra_body: dict = {}
        if model and model.startswith("qwen"):
            extra_body["enable_thinking"] = deep_thinking
        elif deep_thinking:
            extra_body["enable_thinking"] = True
        return ChatOpenAI(
            temperature=temperature,
            streaming=streaming,
            model=model or OPENAI_MODEL,
            api_key=OPENAI_API_KEY,
            base_url=OPENAI_API_BASE,
            extra_body=extra_body or None,
        )

    @classmethod
    def makeChroma(
            cls,
            collection_name: str,
            embedding_function: Embeddings,
            host: str = "chromadb",
            port: int = 8000,
            ssl: bool = False,
            **kwargs: Any
    ) -> VectorStore:
        return Chroma(
            collection_name=collection_name,
            embedding_function=embedding_function,
            host=host,
            port=port,
            ssl=ssl,
            **kwargs
        )

    @staticmethod
    def makeEmbedding() -> Embeddings:
        embeddings_provider = EMBEDDINGS_PROVIDER.lower()

        if embeddings_provider == "openai":
            return OpenAIEmbeddings(
                api_key=OPENAI_API_KEY,
                model=OPENAI_EMBEDDINGS_MODEL
            )
        elif embeddings_provider == "dashscope":
            return DashScopeEmbeddings(
                model=DASH_SCOPE_EMBEDDINGS_MODEL,
                dashscope_api_key=DASH_SCOPE_API_KEY
            )
        else:
            raise ValueError(
                f"embedding_factory :: create :: wrong config file for embeddings_provider {embeddings_provider}"
            )
