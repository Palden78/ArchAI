from enum import StrEnum
from typing import List

from pydantic import BaseModel, Field, field_validator


class ConversationTraceTool(StrEnum):
    browse_document_metadata = "browse_document_metadata"
    search_document_store = "search_document_store"
    search_findings = "search_findings"
    search_online = "search_online"
    get_current_datetime = "get_current_datetime"


TRACE_TOOL_VALUES = tuple(tool.value for tool in ConversationTraceTool)


class ConversationCreateDTO(BaseModel):
    chatName: str = Field(..., min_length=1)
    # no duplication allowed, and must not be empty
    documentStoreIds: List[int] = Field(..., min_length=1)

    @field_validator("chatName")
    def non_blank_chat_name(cls, v):
        if not v.strip():
            raise ValueError("chatName must not be blank")
        return v.strip()

    @field_validator("documentStoreIds")
    def no_duplicates(cls, v):
        if len(set(v)) != len(v):
            raise ValueError("documentStoreIds must not contain duplicates")
        return v


class ConversationTraceDTO(BaseModel):
    chatId: int = Field(..., gt=0)
    message: str = Field(..., min_length=1)
    tools: List[ConversationTraceTool] | None = Field(
        default=None,
        description="Optional preferred tools for this trace request.",
        examples=[["search_findings"]],
    )
    model: str | None = Field(
        default=None,
        description="Model name override, e.g. deepseek-v4-pro or qwen3-plus.",
    )
    timezone: str | None = Field(
        default=None,
        description="IANA timezone name, e.g. Asia/Shanghai, America/New_York.",
    )

    model_config = {
        "json_schema_extra": {
            "examples": [
                {
                    "chatId": 123,
                    "message": "Show me artifacts of type artifact with material pottery.",
                    "tools": ["search_findings"],
                }
            ]
        }
    }

    @field_validator("message")
    def non_blank_message(cls, v):
        if not v.strip():
            raise ValueError("message must not be blank")
        return v.strip()

    @field_validator("tools", mode="before")
    def validate_tools(cls, v):
        if v is None:
            return v
        if not isinstance(v, list):
            raise ValueError(
                "tools must be an array containing only: "
                + ", ".join(TRACE_TOOL_VALUES)
            )

        invalid_values = [
            item for item in v if not isinstance(item, str) or item not in TRACE_TOOL_VALUES
        ]
        if invalid_values:
            invalid_display = ", ".join(repr(item) for item in invalid_values)
            raise ValueError(
                f"Invalid tool name(s): {invalid_display}. Allowed values: "
                + ", ".join(TRACE_TOOL_VALUES)
            )
        return v
