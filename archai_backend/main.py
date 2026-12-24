import sys
import os
from pathlib import Path

from fastapi import FastAPI
from controller import userController, documentStoreController, bucketController, conversationController, findingController
from loguru import logger
from startup import run_startup

# Force color output even in Docker
os.environ["FORCE_COLOR"] = "1"

app = FastAPI(
    title="ArchAI",
    version="0.2.3",
    root_path="/api",
)

# Add CORS middleware NOT FOR PRODUCTION
from fastapi.middleware.cors import CORSMiddleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],  # In production, replace with specific origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(userController.router)
app.include_router(documentStoreController.router)
app.include_router(bucketController.router)
app.include_router(conversationController.router)
app.include_router(findingController.router)

custom_format = (
    "<green><bold>{time:YYYY-MM-DD HH:mm:ss.SSS}</bold></green> | "
    "<level><bold>{level: <8}</bold></level> | "
    "<cyan><bold>{name}</bold></cyan>:"
    "<blue><bold>{function}</bold></blue>:"
    "<magenta><bold>{line}</bold></magenta> - "
    "<level>{message}</level>"
)

file_format = (
    "{time:YYYY-MM-DD HH:mm:ss.SSS} | "
    "{level: <8} | "
    "{name}:{function}:{line} - "
    "{message}"
)

BASE_DIR = Path(__file__).resolve().parent
LOG_DIR = Path(os.getenv("LOG_DIR", BASE_DIR / "logs"))
LOG_LEVEL = os.getenv("LOG_LEVEL", "DEBUG")
LOG_DIR.mkdir(parents=True, exist_ok=True)

logger.remove()
logger.add(
    sys.stderr,
    format=custom_format,
    colorize=True,
    level=LOG_LEVEL,
    enqueue=True
)
logger.add(
    LOG_DIR / "backend_{time:YYYY-MM-DD}.log",
    format=file_format,
    colorize=False,
    level=LOG_LEVEL,
    rotation="00:00",
    retention="30 days",
    enqueue=True
)

@app.on_event("startup")
def startup():
    run_startup()

@app.middleware("http")
async def log_requests(request, call_next):
    logger.opt(colors=True).info(f"📥 <yellow><bold>Incoming request:</bold></yellow> <blue>{request.method}</blue> <magenta>{request.url}</magenta>")
    # logger.opt(colors=True).debug(f"📋 <cyan>Headers:</cyan> {dict(request.headers)}")
    response = await call_next(request)

    # Color code based on status
    if 200 <= response.status_code < 300:
        status_color = "green"
        emoji = "✅"
    elif 300 <= response.status_code < 400:
        status_color = "cyan"
        emoji = "🔄"
    elif 400 <= response.status_code < 500:
        status_color = "yellow"
        emoji = "⚠️"
    else:
        status_color = "red"
        emoji = "❌"

    logger.opt(colors=True).info(f"{emoji} <{status_color}><bold>Response status: {response.status_code}</bold></{status_color}> for <blue>{request.method}</blue> <magenta>{request.url}</magenta>")
    return response
