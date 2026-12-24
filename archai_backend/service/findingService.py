from sqlalchemy.orm import Session
from loguru import logger

from DTO.findingDTO import FindingCreateDTO
from repository.relational import FindingRecord
from util.response import success, fail


def create_finding(db: Session, payload: FindingCreateDTO):
    try:
        new_finding = FindingRecord(
            find_id=payload.find_id,
            utm_hemisphere=payload.utm_hemisphere,
            utm_zone=payload.utm_zone,
            area_utm_easting_meters=payload.area_utm_easting_meters,
            area_utm_northing_meters=payload.area_utm_northing_meters,
            context_number=payload.context_number,
            find_number=payload.find_number,
            material=payload.material,
            category=payload.category,
            director_notes=payload.director_notes,
            batch_year=payload.batch_year,
            batch_number=payload.batch_number,
            batch_piece=payload.batch_piece,
            weight_grams=payload.weight_grams,
            volume_millimeter_cubed=payload.volume_millimeter_cubed,
            type=payload.type,
            opening_date=payload.opening_date_value,
            closing_date=payload.closing_date_value,
        )

        db.add(new_finding)
        db.commit()
        db.refresh(new_finding)

        return success(
            message="Finding created successfully",
            data={
                "id": new_finding.id,
                "find_id": new_finding.find_id,
            },
        )
    except Exception as e:
        db.rollback()
        logger.error("Error creating finding: {}", str(e))
        return fail(code=500, message="Error creating finding", data=None)
