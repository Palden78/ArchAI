from typing import Annotated

from fastapi import APIRouter
from fastapi.params import Body, Depends
from sqlalchemy.orm import Session

from DTO.findingDTO import FindingCreateDTO
from repository.relational import getDb
from service.findingService import create_finding
from util.integrationAuth import requireFindingApiKey

router = APIRouter(
    prefix="/finding",
    tags=["finding"],
)


@router.post("/create")
def createFinding(
    requestBody: Annotated[FindingCreateDTO, Body()],
    _: Annotated[bool, Depends(requireFindingApiKey)],
    db: Annotated[Session, Depends(getDb)],
):
    return create_finding(db, requestBody)
