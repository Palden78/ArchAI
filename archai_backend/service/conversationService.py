import base64
import json
import os
from datetime import datetime
from typing import Any, AsyncGenerator

from langchain.agents import create_agent
from langchain_core.messages import AIMessage, HumanMessage
from langchain_core.tools import tool
from loguru import logger
from sqlalchemy.orm import Session
from tavily import TavilyClient


from DTO.conversationDTO import ConversationCreateDTO, ConversationTraceDTO
from factory.factory import Factory
from repository.vector import get_vector_store
from service.findingQueryService import query_findings_from_question

from repository.relational.models import (
    AgentToolEvent,
    ChatMetaAndDocumentStoreMap,
    ChatMessage,
    ChatMetadata,
    DocumentMetadata,
    DocumentMetadataAndDocumentStoreMap,
    DocumentStore,
    User,
)
from util.response import fail, success

META_SEPARATOR = "__META_FINISHED_RESPONSE_BEGIN"
TRACE_TOOL_ORDER = (
    "browse_document_metadata",
    "search_document_store",
    "search_findings",
    "search_online",
    "get_current_datetime",
)


def _aggregate_store_metadata(doc_ids: list[int]) -> dict[str, list[str]]:
    """
    Query ChromaDB for all chunks belonging to doc_ids and aggregate unique
    values for sites / period / cultures / excavation_context.
    Returns a dict of field -> sorted unique value list. Never raises.
    """
    FIELDS = ("sites", "period", "cultures", "excavation_context")
    result: dict[str, list[str]] = {f: [] for f in FIELDS}
    if not doc_ids:
        return result
    try:
        collection = get_vector_store()._collection
        raw = collection.get(
            where={"document_id": {"$in": doc_ids}},
            include=["metadatas"],
        )
        agg: dict[str, set[str]] = {f: set() for f in FIELDS}
        for meta in (raw.get("metadatas") or []):
            if not meta:
                continue
            for field in FIELDS:
                val = meta.get(field, "")
                if val and val.strip():
                    for item in val.split(","):
                        item = item.strip()
                        if item:
                            agg[field].add(item)
        result = {f: sorted(agg[f]) for f in FIELDS}
    except Exception as exc:
        logger.warning("_aggregate_store_metadata failed: {}", exc)
    return result


def _truncate_for_log(raw: Any, limit: int = 500) -> str:
    text = _extract_text_content(raw)
    if len(text) <= limit:
        return text
    return f"{text[:limit]}...(truncated)"


async def createConversation(db: Session, user_name: str, payload: ConversationCreateDTO):
    chat_name = payload.chatName
    requested_ids = list(payload.documentStoreIds or [])

    if not requested_ids:
        return fail(code=400, message="documentStoreIds must not be empty", data=None)

    requested_set = set(requested_ids)

    user = db.query(User).filter(User.user_name == user_name).first()
    if not user:
        return fail(code=404, message="User not found", data=None)

    existing_rows = db.query(DocumentStore.id).filter(DocumentStore.id.in_(requested_set)).all()
    existing_ids = {row.id for row in existing_rows}

    missing = requested_set - existing_ids
    if missing:
        logger.debug(f"Missing document stores: {sorted(missing)}")
        return fail(code=404, message=f"Document stores not found: {sorted(missing)}", data=None)

    user_owned_rows = (
        db.query(DocumentStore.id)
        .filter(
            DocumentStore.id.in_(requested_set),
            DocumentStore.user_id == user.id,
        )
        .all()
    )
    user_owned_ids = {row.id for row in user_owned_rows}
    unauthorized = requested_set - user_owned_ids
    if unauthorized:
        return fail(
            code=403,
            message=f"Document stores do not belong to user: {sorted(unauthorized)}",
            data=None,
        )

    try:
        new_chat = ChatMetadata(
            chat_name=chat_name,
            user_id=user.id,
            is_active=True,
        )
        db.add(new_chat)
        db.flush()

        mappings = [
            ChatMetaAndDocumentStoreMap(chat_metadata_id=new_chat.id, document_store_id=store_id)
            for store_id in requested_ids
        ]
        db.bulk_save_objects(mappings)
        db.commit()
    except Exception:
        db.rollback()
        logger.exception("Failed to create conversation")
        return fail(code=500, message="Failed to create conversation", data=None)

    return success(
        message="Conversation created successfully",
        data={
            "chatId": new_chat.id,
            "chatName": new_chat.chat_name,
            "documentStoreIds": requested_ids,
        },
    )


async def listConversations(db: Session, user_name: str):
    user = db.query(User).filter(User.user_name == user_name).first()
    if not user:
        return fail(code=404, message="User not found", data=None)

    conversations = (
        db.query(ChatMetadata)
        .filter(ChatMetadata.user_id == user.id)
        .order_by(ChatMetadata.update_time.desc())
        .all()
    )

    data = [
        {
            "chatId": conversation.id,
            "title": conversation.chat_name,
            "createTime": conversation.create_time.isoformat() if conversation.create_time else None,
            "updateTime": conversation.update_time.isoformat() if conversation.update_time else None,
        }
        for conversation in conversations
    ]
    return success(data=data, message="Conversations fetched successfully")


async def getConversationDetails(db: Session, user_name: str, chat_id: int):
    user = db.query(User).filter(User.user_name == user_name).first()
    if not user:
        return fail(code=404, message="User not found", data=None)

    chat = db.query(ChatMetadata).filter(ChatMetadata.id == chat_id).first()
    if not chat:
        return fail(code=404, message="Conversation not found", data=None)
    if chat.user_id != user.id:
        return fail(code=403, message="Conversation does not belong to user", data=None)

    messages = (
        db.query(ChatMessage)
        .filter(ChatMessage.chat_id == chat_id)
        .order_by(ChatMessage.id.asc())
        .all()
    )

    assistant_message_ids = [m.id for m in messages if m.role == "assistant"]
    tool_events_by_message: dict[int, list[dict]] = {mid: [] for mid in assistant_message_ids}
    if assistant_message_ids:
        events = (
            db.query(AgentToolEvent)
            .filter(AgentToolEvent.message_id.in_(assistant_message_ids))
            .order_by(AgentToolEvent.id.asc())
            .all()
        )
        for ev in events:
            tool_events_by_message[ev.message_id].append({
                "event": ev.event_type,
                "tool": ev.tool_name,
                "tool_call_id": ev.tool_call_id,
                "input": ev.input_summary,
                "output_summary": ev.output_summary,
                "error": ev.error_message,
            })

    data = [
        {
            "id": message.id,
            "content": message.content,
            "role": message.role,
            **({"reasoning_content": message.reasoning_content} if message.role == "assistant" and message.reasoning_content else {}),
            **({"tool_events": tool_events_by_message[message.id]} if message.role == "assistant" else {}),
        }
        for message in messages
    ]
    return success(data=data, message="Conversation details fetched successfully")


async def deleteConversation(db: Session, user_name: str, chat_id: int):
    user = db.query(User).filter(User.user_name == user_name).first()
    if not user:
        return fail(code=404, message="User not found", data=None)

    chat = db.query(ChatMetadata).filter(ChatMetadata.id == chat_id).first()
    if not chat:
        return fail(code=404, message="Conversation not found", data=None)
    if chat.user_id != user.id:
        return fail(code=403, message="Conversation does not belong to user", data=None)

    try:
        db.query(ChatMessage).filter(ChatMessage.chat_id == chat_id).delete(synchronize_session=False)
        db.query(ChatMetaAndDocumentStoreMap).filter(
            ChatMetaAndDocumentStoreMap.chat_metadata_id == chat_id
        ).delete(synchronize_session=False)
        db.delete(chat)
        db.commit()
    except Exception:
        db.rollback()
        logger.exception("Failed to delete conversation chat_id={} for user={}", chat_id, user_name)
        return fail(code=500, message="Failed to delete conversation", data=None)

    return success(message="Conversation deleted successfully", data={"chatId": chat_id})


def _escape_stream_chunk(raw: str) -> str:
    return raw.replace("\\", "\\\\").replace('"', '\\"').replace("\n", "\\n").replace("\r", "\\r")


def _summarize_tool_input(raw: Any, max_len: int = 0) -> str:
    text = _extract_text_content(raw).replace("\n", " ").replace("\r", " ").strip()
    if max_len and len(text) > max_len:
        return f"{text[:max_len]}..."
    return text


def _rerank(query: str, documents: list[str], top_n: int = 6) -> list[tuple[int, float]]:
    """Rerank documents using DashScope qwen3-rerank. Returns [(original_index, score), ...] sorted desc."""
    from dashscope import TextReRank
    result = TextReRank.call(
        model="qwen3-rerank",
        query=query,
        documents=documents,
        top_n=top_n,
    )
    if result.status_code != 200:
        logger.warning("Rerank failed status={} message={}", result.status_code, result.message)
        return []
    results = result.output.results if result.output else []
    return [(r.index, r.relevance_score) for r in results]


def _extract_reasoning_content(raw: Any) -> str:
    if raw is None:
        return ""
    if hasattr(raw, "additional_kwargs") and isinstance(raw.additional_kwargs, dict):
        rc = raw.additional_kwargs.get("reasoning_content")
        if isinstance(rc, str):
            return rc
    return ""


def _extract_text_content(raw: Any) -> str:
    if raw is None:
        return ""
    if isinstance(raw, str):
        return raw
    if hasattr(raw, "content"):
        return _extract_text_content(raw.content)
    if isinstance(raw, list):
        collected: list[str] = []
        for item in raw:
            if isinstance(item, str):
                collected.append(item)
                continue
            if isinstance(item, dict):
                if isinstance(item.get("text"), str):
                    collected.append(item["text"])
                elif isinstance(item.get("content"), str):
                    collected.append(item["content"])
                continue
            collected.append(str(item))
        return "".join(collected)
    return str(raw)


def _normalize_metadata(metadata: dict[str, Any] | None) -> dict[str, Any]:
    if metadata is None:
        logger.error("METADATA IS EMPTY!!! WHAT HAPPENED???")
        return {}
    normalized: dict[str, Any] = {}
    for key, value in metadata.items():
        if isinstance(value, (str, int, float, bool)) or value is None:
            normalized[key] = value
        else:
            normalized[key] = str(value)
    return normalized


async def streamConversationTrace(
        db: Session,
        user_name: str,
        payload: ConversationTraceDTO,
) -> AsyncGenerator[str, None]:
    query = payload.message.strip()
    chat_id = payload.chatId
    requested_tools = [tool.value for tool in payload.tools] if payload.tools else []
    model_name = payload.model
    user_timezone = payload.timezone
    deep_thinking = False
    if model_name and model_name.endswith(":thinking"):
        model_name = model_name.replace(":thinking", "")
        deep_thinking = True
    preferred_tools = [tool_name for tool_name in TRACE_TOOL_ORDER if tool_name in requested_tools]
    assistant_message: ChatMessage | None = None
    full_response = ""
    full_reasoning = ""

    try:
        logger.info(
            "Starting conversation trace stream: user={} chat_id={} query={} requested_tools={} preferred_tools={}",
            user_name,
            chat_id,
            query,
            requested_tools,
            preferred_tools,
        )
        user = db.query(User).filter(User.user_name == user_name).first()
        if not user:
            logger.warning("Conversation trace aborted: user not found for user_name={}", user_name)
            yield '3:"User not found"\n'
            yield 'd:{"finishReason":"error"}\n'
            return

        chat = db.query(ChatMetadata).filter(ChatMetadata.id == chat_id).first()
        if not chat:
            logger.warning("Conversation trace aborted: chat not found for chat_id={}", chat_id)
            yield '3:"Conversation not found"\n'
            yield 'd:{"finishReason":"error"}\n'
            return

        if chat.user_id != user.id:
            logger.warning(
                "Conversation trace aborted: chat_id={} does not belong to user={} user_id={} owner_id={}",
                chat_id,
                user_name,
                user.id,
                chat.user_id,
            )
            yield '3:"Conversation does not belong to user"\n'
            yield 'd:{"finishReason":"error"}\n'
            return

        historical_messages = (
            db.query(ChatMessage)
            .filter(ChatMessage.chat_id == chat_id)
            .order_by(ChatMessage.id.asc())
            .all()
        )
        logger.debug(
            "Loaded conversation history: chat_id={} history_count={}",
            chat_id,
            len(historical_messages),
        )

        user_message = ChatMessage(chat_id=chat_id, role="user", content=query)
        assistant_message = ChatMessage(chat_id=chat_id, role="assistant", content="")
        db.add(user_message)
        db.add(assistant_message)
        db.commit()
        logger.debug(
            "Persisted user/assistant placeholder messages: chat_id={} user_message_id={} assistant_message_id={}",
            chat_id,
            user_message.id,
            assistant_message.id,
        )

        mapped_store_ids = [
            row.document_store_id
            for row in db.query(ChatMetaAndDocumentStoreMap.document_store_id)
            .filter(ChatMetaAndDocumentStoreMap.chat_metadata_id == chat_id)
            .all()
        ]
        logger.debug(
            "Mapped document stores loaded: chat_id={} mapped_store_ids={}",
            chat_id,
            mapped_store_ids,
        )

        document_rows = []
        if mapped_store_ids:
            document_rows = (
                db.query(
                    DocumentMetadata.id,
                    DocumentMetadata.document_name,
                    DocumentMetadata.collection_name,
                )
                .join(
                    DocumentMetadataAndDocumentStoreMap,
                    DocumentMetadata.id == DocumentMetadataAndDocumentStoreMap.document_metadata_id,
                )
                .filter(DocumentMetadataAndDocumentStoreMap.document_store_id.in_(mapped_store_ids))
                .all()
            )
        logger.debug(
            "Document metadata rows loaded for chat_id={}: count={}",
            chat_id,
            len(document_rows),
        )

        allowed_doc_ids = list({row.id for row in document_rows})
        doc_name_by_id = {row.id: row.document_name for row in document_rows}
        collection_name_by_id = {row.id: row.collection_name for row in document_rows}
        context_items: list[dict[str, Any]] = []
        context_dedupe: set[str] = set()


        @tool
        def search_document_store(search_query: str) -> str:
            """
            Search internal indexed documents for evidence related to the user query.
            Prefer this tool before answering so responses are grounded in the document store.
            """
            logger.info(
                "search_document_store invoked: chat_id={} search_query={} allowed_doc_count={}",
                chat_id,
                search_query,
                len(allowed_doc_ids),
            )
            if not allowed_doc_ids:
                logger.warning("search_document_store skipped: no mapped documents for chat_id={}", chat_id)
                return "No indexed documents are mapped to this conversation."

            try:
                retriever = get_vector_store().as_retriever(
                    search_kwargs={
                        "filter": {"document_id": {"$in": allowed_doc_ids}},
                        "k": 15,
                    }
                )
                matches = retriever.invoke(search_query)
            except Exception as exc:
                logger.exception("Document store search failed: {}", exc)
                return "Document store search is temporarily unavailable."

            if not matches:
                logger.info("search_document_store found no matches: chat_id={} query={}", chat_id, search_query)
                return "No relevant documents found in the document store."

            if len(matches) > 6:
                try:
                    doc_texts = [m.page_content or "" for m in matches]
                    ranked = _rerank(search_query, doc_texts, top_n=6)
                    if ranked:
                        reordered = [matches[i] for i, _ in ranked]
                        matches = reordered
                        logger.info(
                            "search_document_store reranked: chat_id={} initial={} final={}",
                            chat_id, len(doc_texts), len(matches),
                        )
                except Exception as rerank_exc:
                    logger.warning("search_document_store rerank failed, using vector order: {}", rerank_exc)

            logger.info(
                "search_document_store completed: chat_id={} query={} match_count={}",
                chat_id,
                search_query,
                len(matches),
            )

            formatted: list[str] = []
            for idx, match in enumerate(matches[:6], start=1):
                metadata = _normalize_metadata(match.metadata if isinstance(match.metadata, dict) else {})
                doc_id = metadata.get("document_id")
                if isinstance(doc_id, str) and doc_id.isdigit():
                    doc_id = int(doc_id)
                doc_name = metadata.get("document_name") or doc_name_by_id.get(doc_id)
                collection_name = metadata.get("collection_name") or collection_name_by_id.get(doc_id)
                page_number = metadata.get("page_number")
                source_line_parts = []
                if doc_name:
                    source_line_parts.append(f"Document: {doc_name}")
                if collection_name:
                    source_line_parts.append(f"Collection: {collection_name}")
                if page_number is not None:
                    source_line_parts.append(f"Page: {page_number}")
                source_line = " | ".join(source_line_parts)
                snippet = match.page_content or ""

                dedupe_key = f"{doc_id}|{page_number}|{snippet[:200]}"
                if dedupe_key not in context_dedupe:
                    context_dedupe.add(dedupe_key)
                    # Start with all chunk metadata from ChromaDB (includes sites, period, cultures, etc.)
                    # then overlay the camelCase display fields so the frontend always gets consistent keys.
                    extra = {k: v for k, v in metadata.items() if k not in {
                        "document_id", "document_name", "collection_name", "page_number",
                        "element_id", "orig_elements", "source", "filename",
                    }}
                    context_items.append(
                        {
                            "content": snippet,
                            "metadata": {
                                "documentId": doc_id,
                                "documentName": doc_name,
                                "collectionName": collection_name,
                                "pageNumber": page_number,
                                **extra,
                            },
                        }
                    )

                if source_line:
                    formatted.append(f"[Document {idx}]\n{source_line}\n{snippet}")
                else:
                    formatted.append(f"[Document {idx}]\n{snippet}")

            return "\n\n".join(formatted)

        @tool
        async def search_findings(question: str) -> str:
            """
            Query structured archaeological finding records when the user asks about artifact types,
            date ranges, materials, counts, or other finding-specific metadata.
            This tool generates a safe SQL SELECT, executes it, and returns only the matched records.
            """
            logger.info("search_findings invoked: chat_id={} question={}", chat_id, question)

            try:
                result = await query_findings_from_question(db, question)
            except Exception as exc:
                logger.exception("Finding search failed: {}", exc)
                return "Finding search is temporarily unavailable."

            logger.info(
                "search_findings completed: chat_id={} row_count={} sql={}",
                chat_id,
                result["row_count"],
                result["sql"],
            )

            context_items.append(
                {
                    "content": json.dumps(result["rows"], ensure_ascii=False),
                    "metadata": {
                        "source": "find_record",
                        "sql": result["sql"],
                        "rowCount": result["row_count"],
                        "rationale": result["rationale"],
                    },
                }
            )
            logger.debug(
                "search_findings context appended: chat_id={} context_items_count={}",
                chat_id,
                len(context_items),
            )

            rows = result["rows"]
            if not rows:
                logger.info("search_findings found no matching records: chat_id={} question={}", chat_id, question)
                return "No matching finding records were found."

            preview_lines = []
            for idx, row in enumerate(rows, start=1):
                preview_lines.append(f"[Finding {idx}] {json.dumps(row, ensure_ascii=False)}")

            logger.debug(
                "search_findings returning preview: chat_id={} preview={}",
                chat_id,
                _truncate_for_log("\n".join(preview_lines), 800),
            )

            return (
                f"Matched rows: {result['row_count']}\n\n"
                + "\n".join(preview_lines)
            )

        @tool
        def search_online(search_query: str) -> str:
            """
            Search the web for recent facts that are missing in the internal document store.
            """
            logger.info("search_online invoked: chat_id={} search_query={}", chat_id, search_query)

            api_key = os.getenv("TAVILY_API_KEY")
            if not api_key:
                logger.warning("search_online unavailable: missing TAVILY_API_KEY")
                return "Online search unavailable because TAVILY_API_KEY is not configured."

            try:
                tavily = TavilyClient(api_key=api_key)
                results = tavily.search(query=search_query, max_results=3, search_depth="advanced")
            except Exception as exc:
                logger.exception("Online search failed: {}", exc)
                return "Online search unavailable."

            items = results.get("results") if isinstance(results, dict) else None
            if not items:
                logger.info("search_online found no results: chat_id={} query={}", chat_id, search_query)
                return "No online results found."

            logger.info(
                "search_online completed: chat_id={} query={} result_count={}",
                chat_id,
                search_query,
                len(items),
            )

            formatted: list[str] = []
            for idx, result in enumerate(items, start=1):
                title = result.get("title", "Untitled source")
                url = result.get("url", "")
                content = result.get("content", "")
                context_items.append(
                    {
                        "content": content,
                        "metadata": {
                            "source": "online",
                            "title": title,
                            "url": url,
                        },
                    }
                )
                formatted.append(f"[Source {idx}] {title}\nURL: {url}\n{content}")

            return "\n\n".join(formatted)

        @tool
        def browse_document_metadata() -> str:
            """
            Return an overview of archaeological metadata extracted from all indexed documents
            in this conversation: which sites, time periods, and cultures are covered.
            Call this when the user asks what documents contain, what sites/periods are covered,
            or before doing a targeted search to understand available scope.
            """
            logger.info("browse_document_metadata invoked: chat_id={} allowed_doc_count={}", chat_id, len(allowed_doc_ids))
            if not allowed_doc_ids:
                return "No indexed documents are mapped to this conversation."

            try:
                collection = get_vector_store()._collection
                results = collection.get(
                    where={"document_id": {"$in": allowed_doc_ids}},
                    include=["metadatas"],
                )
            except Exception as exc:
                logger.exception("browse_document_metadata failed: {}", exc)
                return "Document metadata browsing is temporarily unavailable."

            metadatas = results.get("metadatas") or []
            if not metadatas:
                return "No metadata found for the indexed documents."

            # Aggregate unique values per field and per document
            FIELDS = ("sites", "period", "cultures", "excavation_context")
            agg: dict[str, set[str]] = {f: set() for f in FIELDS}
            doc_names: set[str] = set()

            for meta in metadatas:
                if not meta:
                    continue
                if name := meta.get("document_name"):
                    doc_names.add(name)
                for field in FIELDS:
                    val = meta.get(field, "")
                    if val and val.strip():
                        for item in val.split(","):
                            item = item.strip()
                            if item:
                                agg[field].add(item)

            lines = ["=== Document Store Metadata Overview ==="]
            if doc_names:
                lines.append(f"Documents ({len(doc_names)}): {', '.join(sorted(doc_names))}")
            for field in FIELDS:
                values = sorted(agg[field])
                label = field.replace("_", " ").title()
                lines.append(f"{label}: {', '.join(values) if values else 'N/A'}")

            result = "\n".join(lines)
            logger.info("browse_document_metadata completed: chat_id={} docs={} sites={} periods={}",
                        chat_id, len(doc_names), len(agg["sites"]), len(agg["period"]))
            return result

        @tool
        def get_current_datetime() -> str:
            """
            Return current date and time in the user's local timezone for time-sensitive reasoning.
            """
            from zoneinfo import ZoneInfo
            tz_name = user_timezone or "UTC"
            try:
                tz = ZoneInfo(tz_name)
            except Exception:
                tz = ZoneInfo("UTC")
                tz_name = "UTC"
            now = datetime.now(tz)
            offset = now.strftime("%z")
            formatted_offset = f"UTC{offset[:3]}:{offset[3:]}" if len(offset) == 5 else f"UTC{offset}"
            logger.debug(
                "get_current_datetime invoked: chat_id={} tz={} now={}",
                chat_id, tz_name, now.isoformat(),
            )
            return (
                f"Current date and time ({tz_name}, {formatted_offset}): "
                f"{now.strftime('%Y-%m-%d %H:%M:%S')} ({now.strftime('%A')})"
            )

        available_tools = {
            "get_current_datetime": get_current_datetime,
            "browse_document_metadata": browse_document_metadata,
            "search_findings": search_findings,
            "search_document_store": search_document_store,
            "search_online": search_online,
        }
        ordered_tool_names = preferred_tools + [
            tool_name for tool_name in TRACE_TOOL_ORDER if tool_name not in preferred_tools
        ]
        ordered_tools = [available_tools[tool_name] for tool_name in ordered_tool_names]

        chat_history = []
        for message in historical_messages:
            role = message.role
            content = message.content or ""
            if role == "assistant":
                if META_SEPARATOR in content:
                    content = content.split(META_SEPARATOR, 1)[-1]
                if content.strip():
                    chat_history.append(AIMessage(content=content))
            elif role == "user":
                if content.strip():
                    chat_history.append(HumanMessage(content=content))

        chat_history.append(HumanMessage(content=query))
        logger.debug(
            "Prepared agent chat history: chat_id={} message_count={} preferred_tools={} ordered_tools={}",
            chat_id,
            len(chat_history),
            preferred_tools,
            ordered_tool_names,
        )

        possible_tools_prompt = (
            "You are a helpful archaeological assistant. You may use these tools for this turn: "
            "get_current_datetime, search_findings, search_document_store, search_online. "
            "Tool guidance: "
            "get_current_datetime is for time-sensitive reasoning and time-aware searches; "
            "search_findings is for structured finding metadata such as artifact type, material, context number, "
            "batch fields, opening_date, closing_date, and date-based discovery filters; "
            "IMPORTANT: search_document_store is for document-grounded evidence from the mapped internal document store, use it for every query that requires any knowledge; "
            "search_online is for external or recent information not covered by local data. "
        )
        if preferred_tools:
            preferred_tools_prompt = (
                "IMPORTANT: In this message, the user explicitly selected these tools as preferred for this turn: "
                f"{', '.join(preferred_tools)}. "
                "CRITICAL: YOU MUST USE THESE TOOLS. "
                "You may still call any other available tool if it would materially improve correctness or completeness. "
            )
        else:
            preferred_tools_prompt = (
                "No preferred tools were selected by the user for this turn, so follow the normal tool strategy. "
            )

        system_prompt = (
            "Call get_current_datetime for time-sensitive questions. "
            "Call browse_document_metadata when the user asks what sites, periods, or cultures are covered in the documents, or to get an overview before a targeted search. "
            
            "ABSOLUTE RULE: Any question that involves finding records, artifact counts, materials, dates, locations, weights, or any structured field MUST be answered by calling search_findings first. "
            "This rule has NO exceptions. "
            "Even if the exact same question was asked before and the answer is visible in the conversation history, you MUST call search_findings again and use only the tool result to answer. "
            "Answering a finding-related question without calling search_findings is ALWAYS wrong, regardless of what is in context. "
            "If you are unsure whether a question requires search_findings, call it anyway. "
            
"For document-grounded questions, call search_document_store. "
            "SEARCH LOOPING RULE: When search_document_store or search_findings returns no results, "
            "or results that clearly don't answer the user's question, you MUST reformulate the query and try again. "
            "Try at least 2-3 different query formulations (e.g. alternative keywords, synonyms, broader/narrower scope) "
            "before concluding information is unavailable. "
            "Only stop searching when: (a) you have found satisfactory, relevant results, or "
            "(b) you have exhausted reasonable query variations and genuinely cannot find the information. "
            "When giving up, tell the user what you tried. "
            "Call search_online if local data is missing or the user explicitly needs recent external updates. "
            "CRITICAL: You MUST cite sources using [citation:x] format where x is the document number from tool results. Example: if you use information from [Document 1], write [citation:1] immediately after that statement. For multiple sources: [citation:1][citation:2]. Every factual claim from documents needs a citation. "
            "When search_findings is used, mention the key matched records and summarize the SQL result in natural language. "
            "Do not expose raw SQL or internal rationale. "
            "If information is missing, say 'information is missing on' followed by the topic. "
            "Answer in the same language as the user with concise professional tone. "
            + preferred_tools_prompt
        )

        llm = Factory.makeOpenAIModel(model=model_name, deep_thinking=deep_thinking)
        logger.debug(
            "Creating conversation agent: chat_id={} tool_count={} requested_tools={} ordered_tools={}",
            chat_id,
            len(ordered_tools),
            requested_tools,
            ordered_tool_names,
        )
        agent = create_agent(
            model=llm,
            tools=ordered_tools,
            system_prompt=system_prompt,
        )

        async for event in agent.astream_events({"messages": chat_history}, version="v2"):
            event_name = event.get("event")
            if event_name == "on_tool_start":
                tool_call_id = event.get("run_id", "")
                tool_name = event.get("name", "unknown")
                tool_input = event.get("data", {}).get("input")
                logger.debug(
                    "Agent tool started: chat_id={} tool={} tool_call_id={} input={}",
                    chat_id,
                    tool_name,
                    tool_call_id,
                    tool_input,
                )
                input_summary = _summarize_tool_input(tool_input)
                if assistant_message is not None:
                    db.add(AgentToolEvent(
                        message_id=assistant_message.id,
                        event_type="tool_start",
                        tool_name=tool_name,
                        tool_call_id=tool_call_id,
                        input_summary=input_summary,
                    ))
                    db.commit()
                yield f't:{json.dumps({"event": "tool_start", "tool": tool_name, "input": input_summary, "tool_call_id": tool_call_id}, ensure_ascii=False)}\n'
            elif event_name == "on_tool_end":
                tool_call_id = event.get("run_id", "")
                tool_name = event.get("name", "unknown")
                tool_output = event.get("data", {}).get("output")
                logger.debug(
                    "Agent tool completed: chat_id={} tool={} tool_call_id={} output={}",
                    chat_id,
                    tool_name,
                    tool_call_id,
                    _truncate_for_log(tool_output),
                )
                output_summary = _summarize_tool_input(tool_output)
                if assistant_message is not None:
                    db.add(AgentToolEvent(
                        message_id=assistant_message.id,
                        event_type="tool_end",
                        tool_name=tool_name,
                        tool_call_id=tool_call_id,
                        output_summary=output_summary,
                    ))
                    db.commit()
                yield f't:{json.dumps({"event": "tool_end", "tool": tool_name, "output_summary": output_summary, "tool_call_id": tool_call_id}, ensure_ascii=False)}\n'
            elif event_name == "on_tool_error":
                tool_call_id = event.get("run_id", "")
                tool_name = event.get("name", "unknown")
                tool_error = str(event.get("data", {}))[:300]
                logger.error(
                    "Agent tool failed: chat_id={} tool={} tool_call_id={} error={}",
                    chat_id,
                    tool_name,
                    tool_call_id,
                    tool_error,
                )
                if assistant_message is not None:
                    db.add(AgentToolEvent(
                        message_id=assistant_message.id,
                        event_type="tool_error",
                        tool_name=tool_name,
                        tool_call_id=tool_call_id,
                        error_message=tool_error,
                    ))
                    db.commit()
                yield f't:{json.dumps({"event": "tool_error", "tool": tool_name, "error": tool_error, "tool_call_id": tool_call_id}, ensure_ascii=False)}\n'
            elif event_name == "on_chat_model_stream":
                chunk = event.get("data", {}).get("chunk")
                chunk_content = _extract_text_content(chunk)
                reasoning_chunk = _extract_reasoning_content(chunk)

                if reasoning_chunk:
                    full_reasoning += reasoning_chunk
                    yield f'r:"{_escape_stream_chunk(reasoning_chunk)}"\n'

                if not chunk_content:
                    continue

                full_response += chunk_content
                yield f'0:"{_escape_stream_chunk(chunk_content)}"\n'
            elif event_name == "on_chat_model_end":
                logger.debug(
                    "Agent chat model completed: chat_id={} accumulated_response_length={}",
                    chat_id,
                    len(full_response),
                )
            elif event_name == "on_chain_error":
                logger.error("Agent chain error: chat_id={} data={}", chat_id, event.get("data"))

        # Emit metadata AFTER all tool calls and text, so context items are complete.
        meta_payload = {
            "chatId": chat_id,
            "context": context_items,
            "generatedAt": datetime.now().astimezone().isoformat(),
        }
        meta_json = json.dumps(meta_payload, ensure_ascii=False)
        yield f"m:{meta_json}\n"

        encoded_meta = base64.urlsafe_b64encode(
            meta_json.encode("utf-8")
        ).decode("ascii")
        meta_blob = f"{encoded_meta}{META_SEPARATOR}"
        full_response = meta_blob + full_response
        logger.debug(
            "Emitted metadata: chat_id={} context_count={}",
            chat_id,
            len(context_items),
        )

        if assistant_message is not None:
            assistant_message.content = full_response
            if full_reasoning:
                assistant_message.reasoning_content = full_reasoning
            db.commit()
            logger.info(
                "Conversation trace completed: chat_id={} response_length={} reasoning_length={} context_count={}",
                chat_id,
                len(full_response),
                len(full_reasoning),
                len(context_items),
            )

        yield 'd:{"finishReason":"stop","usage":{"promptTokens":0,"completionTokens":0}}\n'
    except Exception as exc:
        logger.exception("Failed to stream conversation trace: {}", exc)
        error_message = f"Error generating response: {exc}"
        yield f'3:"{_escape_stream_chunk(error_message)}"\n'

        if assistant_message is not None:
            assistant_message.content = error_message
            db.commit()

        yield 'd:{"finishReason":"error","usage":{"promptTokens":0,"completionTokens":0}}\n'
