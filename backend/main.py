"""VoiceGrade backend entry point (FastAPI + WebSockets + SQLite)."""

import os
import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.routes import router
from app.core.config import settings
from app.database import init_db

app = FastAPI(title=settings.APP_NAME, version=settings.APP_VERSION)

# Parse CORS origins - in production, never use wildcard with credentials
cors_origins = [o.strip() for o in settings.CORS_ORIGINS.split(",") if o.strip()]
# In production, don't use wildcard with credentials
# For development, allow wildcard
env = os.environ.get("VOICEGRADE_ENVIRONMENT", "development")
if cors_origins == ["*"] and env != "development":
    cors_origins = ["http://localhost:5173", "http://127.0.0.1:5173"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=len(cors_origins) > 0 and cors_origins != ["*"],
    allow_methods=["GET", "POST", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

app.include_router(router)

init_db()


if __name__ == "__main__":
    uvicorn.run(
        "main:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=False,
    )
