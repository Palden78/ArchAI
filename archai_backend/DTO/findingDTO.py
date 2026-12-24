from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


def _parse_unix_timestamp_to_date(value: Optional[int | float]) -> Optional[date]:
    if value is None:
        return None

    timestamp = float(value)
    if timestamp > 1_000_000_000_000:
        timestamp /= 1000.0

    return datetime.fromtimestamp(timestamp, tz=timezone.utc).date()


class FindingCreateDTO(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    find_id: str = Field(..., alias="id")
    utm_hemisphere: Optional[str] = Field(default=None, max_length=1)
    utm_zone: Optional[int] = None
    area_utm_easting_meters: Optional[int] = None
    area_utm_northing_meters: Optional[int] = None
    context_number: Optional[int] = None
    find_number: Optional[int] = None
    material: Optional[str] = None
    category: Optional[str] = None
    director_notes: Optional[str] = None
    batch_year: Optional[int] = None
    batch_number: Optional[int] = None
    batch_piece: Optional[int] = None
    weight_grams: Optional[Decimal] = None
    volume_millimeter_cubed: Optional[int] = None
    type: Optional[str] = None
    opening_date: Optional[int | float] = None
    closing_date: Optional[int | float] = None

    @field_validator("opening_date", "closing_date")
    @classmethod
    def validate_unix_timestamp(cls, value):
        if value is None:
            return None
        float(value)
        return value

    @property
    def opening_date_value(self) -> Optional[date]:
        return _parse_unix_timestamp_to_date(self.opening_date)

    @property
    def closing_date_value(self) -> Optional[date]:
        return _parse_unix_timestamp_to_date(self.closing_date)
