from sqlalchemy import Column, DateTime, func
from sqlalchemy.orm import DeclarativeBase

class Base(DeclarativeBase):
    pass

class TimestampMixin:
    create_time = Column(DateTime(timezone=True), nullable=False, default=func.now())
    update_time = Column(DateTime(timezone=True), nullable=False, default=func.now(), onupdate=func.now())

