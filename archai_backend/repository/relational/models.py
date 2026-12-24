from enum import Enum
from datetime import date
from typing import Optional

from pydantic import EmailStr
from datetime import datetime

from sqlalchemy import Integer, String, Text, Boolean, BigInteger, ForeignKey, Numeric, Date, DateTime, func
from sqlalchemy.orm import relationship, Mapped, mapped_column

from repository.relational.base import Base, TimestampMixin

class EmbeddingStatus(str, Enum):
    PENDING = "PENDING"
    PROCESSING = "PROCESSING"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"

class User(Base, TimestampMixin):
    __tablename__ = 'user'

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_email: Mapped[EmailStr] = mapped_column(String, unique=True, nullable=False)
    user_name: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    user_password: Mapped[str] = mapped_column(String(255), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    is_superuser: Mapped[bool] = mapped_column(Boolean, default=False)


class DocumentStore(Base, TimestampMixin):
    __tablename__ = 'document_store'

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String, nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey('user.id'))

    user: Mapped["User"] = relationship()


class DocumentMetadata(Base, TimestampMixin):
    __tablename__ = 'document_metadata'

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    document_name: Mapped[str] = mapped_column(String, nullable=False)
    document_s3_location: Mapped[str] = mapped_column(String, nullable=False)
    document_file_size: Mapped[int] = mapped_column(BigInteger, nullable=False)
    document_content_type: Mapped[str] = mapped_column(String, nullable=False)
    hash: Mapped[Optional[str]] = mapped_column(String, index=False)
    collection_name: Mapped[Optional[str]] = mapped_column(String, index=False)
    embedding_status: Mapped[str] = mapped_column(String(32), default=EmbeddingStatus.PENDING.value, nullable=False)
    embedding_error: Mapped[Optional[str]] = mapped_column(Text, nullable=True)


class DocumentMetadataAndDocumentStoreMap(Base, TimestampMixin):
    __tablename__ = 'document_metadata_and_document_store_map'

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    document_metadata_id: Mapped[int] = mapped_column(Integer, ForeignKey('document_metadata.id'), nullable=False)
    document_store_id: Mapped[int] = mapped_column(Integer, ForeignKey('document_store.id'), nullable=False)

    document_metadata: Mapped["DocumentMetadata"] = relationship()
    document_store: Mapped["DocumentStore"] = relationship()


class ChatMetadata(Base, TimestampMixin):
    __tablename__ = 'chat_metadata'

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    chat_name: Mapped[str] = mapped_column(String, nullable=False)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey('user.id'), nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)

    user: Mapped["User"] = relationship()


class ChatMetaAndDocumentStoreMap(Base, TimestampMixin):
    __tablename__ = 'chat_meta_and_document_store_map'

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    chat_metadata_id: Mapped[int] = mapped_column(Integer, ForeignKey('chat_metadata.id'), nullable=False)
    document_store_id: Mapped[int] = mapped_column(Integer, ForeignKey('document_store.id'), nullable=False)

    chat_metadata: Mapped["ChatMetadata"] = relationship()
    document_store: Mapped["DocumentStore"] = relationship()


class ChatMessage(Base, TimestampMixin):
    __tablename__ = 'chat_message'

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    chat_id: Mapped[int] = mapped_column(Integer, ForeignKey('chat_metadata.id'), nullable=False)
    role: Mapped[str] = mapped_column(String, nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    reasoning_content: Mapped[Optional[str]] = mapped_column(Text, nullable=True)

    chat: Mapped["ChatMetadata"] = relationship()


class AgentToolEvent(Base):
    __tablename__ = 'agent_tool_event'

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    create_time: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    message_id: Mapped[int] = mapped_column(Integer, ForeignKey('chat_message.id', ondelete="CASCADE"), nullable=False)
    event_type: Mapped[str] = mapped_column(String, nullable=False)
    tool_call_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    tool_name: Mapped[str] = mapped_column(String, nullable=False)
    input_summary: Mapped[Optional[str]] = mapped_column(Text)
    output_summary: Mapped[Optional[str]] = mapped_column(Text)
    error_message: Mapped[Optional[str]] = mapped_column(Text)

    message: Mapped["ChatMessage"] = relationship()


class FindingRecord(Base):
    __tablename__ = 'find_record'

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    find_id: Mapped[str] = mapped_column(String, nullable=False)
    utm_hemisphere: Mapped[Optional[str]] = mapped_column(String(1), nullable=True)
    utm_zone: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    area_utm_easting_meters: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    area_utm_northing_meters: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    context_number: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    find_number: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    material: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    category: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    director_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    batch_year: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    batch_number: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    batch_piece: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    weight_grams: Mapped[Optional[float]] = mapped_column(Numeric(10, 2), nullable=True)
    volume_millimeter_cubed: Mapped[Optional[int]] = mapped_column(BigInteger, nullable=True)
    type: Mapped[Optional[str]] = mapped_column(String, nullable=True)
    opening_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
    closing_date: Mapped[Optional[date]] = mapped_column(Date, nullable=True)
