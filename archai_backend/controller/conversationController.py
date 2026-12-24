from typing import Annotated

from fastapi import APIRouter, Body
from fastapi.params import Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from DTO.conversationDTO import ConversationCreateDTO, ConversationTraceDTO
from service import conversationService
from util.crypto import getSubjectOfJwt

from repository.relational.db import getDb
from loguru import logger

router = APIRouter(
    prefix="/conversation",
    tags=["conversation"],
)

@router.post("/create")
async def createConversation(
        userName: Annotated[str, Depends(getSubjectOfJwt)],
        requestBody: Annotated[ConversationCreateDTO, Body()],
        db: Annotated[Session, Depends(getDb)]
):
    logger.debug("{} is creating conversation", userName)
    return await conversationService.createConversation(db, userName, requestBody)


@router.get("/list")
async def listConversation(
        userName: Annotated[str, Depends(getSubjectOfJwt)],
        db: Annotated[Session, Depends(getDb)]
):
    logger.debug("{} is fetching conversation list", userName)
    return await conversationService.listConversations(db, userName)


@router.get("/details")
async def getConversationDetails(
        userName: Annotated[str, Depends(getSubjectOfJwt)],
        chatId: int,
        db: Annotated[Session, Depends(getDb)]
):
    logger.debug("{} is fetching conversation details for chatId={}", userName, chatId)
    return await conversationService.getConversationDetails(db, userName, chatId)


@router.delete("")
async def deleteConversation(
        userName: Annotated[str, Depends(getSubjectOfJwt)],
        chatId: int,
        db: Annotated[Session, Depends(getDb)]
):
    logger.info("{} is deleting conversation chatId={}", userName, chatId)
    return await conversationService.deleteConversation(db, userName, chatId)


@router.post("/traces")
async def conversationTraces(
        userName: Annotated[str, Depends(getSubjectOfJwt)],
        requestBody: Annotated[ConversationTraceDTO, Body()],
        db: Annotated[Session, Depends(getDb)]
):
    logger.info(
        "{} is generating trace stream for chatId={} with message={} tools={}",
        userName,
        requestBody.chatId,
        requestBody.message,
        [tool.value for tool in requestBody.tools] if requestBody.tools else [],
    )
    return StreamingResponse(
        conversationService.streamConversationTrace(db, userName, requestBody),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )
