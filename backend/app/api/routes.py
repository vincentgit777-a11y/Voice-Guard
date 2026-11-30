"""REST API and WebSocket routes for VoiceGrade.

WebSocket audio protocol (documented contract between frontend and backend):

Client -> server (JSON text frame):
{
  "type": "audio",
  "session_id": "optional session id",
  "language": "english",               # one of /api/languages codes
  "sample_rate": 48000,                # Hz, 8000-48000
  "channels": 1,                       # 1 or 2
  "audio": "<base64-encoded Float32 LE PCM, -1..1>",
  "final": true                        # true when this is the last chunk
}

Server -> client:
{
  "type": "result",
  "session_id": "...",
  "text": "...",
  "confidence": 0.92 | null,
  "language": "english",
  "needs_clarification": false,
  "ambiguous_phrases": [],
  "provider": "not-configured",
  "timestamp": "2026-..."
}

or on error:
{
  "type": "error",
  "message": "Speech recognition provider not configured"
}
"""

from __future__ import annotations

import base64
import array
import json
import os
import sqlite3
import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, HTTPException, WebSocket, WebSocketDisconnect
from pydantic import BaseModel, Field, field_validator, ValidationError

from app.database import get_db, init_db
from app.services.asr import ASRResult, create_asr_provider, UncertaintyEngine, create_uncertainty_engine

router = APIRouter()

# Ensure tables exist on import (also called from main.py).
init_db()

# One ASR provider instance for the whole application. Configured once at
# startup from VOICEGRADE_ASR_PROVIDER and related environment variables.
ASR_PROVIDER = create_asr_provider()


class AudioMessage(BaseModel):
    type: str
    session_id: Optional[str] = None
    language: str
    sample_rate: int = Field(ge=8000, le=48000)
    channels: int = Field(ge=1, le=2)
    encoding: str = "pcm_s16le"
    audio: str
    final: bool = False

    @field_validator("type")
    @classmethod
    def type_must_be_audio(cls, value: str) -> str:
        if value != "audio":
            raise ValueError("type must be 'audio'")
        return value

    @field_validator("encoding")
    @classmethod
    def encoding_must_be_supported(cls, value: str) -> str:
        if value not in ("pcm_s16le", "float32le"):
            raise ValueError("encoding must be 'pcm_s16le' or 'float32le'")
        return value

    @field_validator("audio")
    @classmethod
    def audio_must_decode_and_be_non_empty(cls, value: str) -> str:
        try:
            decoded = base64.b64decode(value, validate=True)
        except Exception as exc:
            raise ValueError("audio is not valid base64") from exc
        if len(decoded) == 0:
            raise ValueError("audio must not be empty")
        if len(decoded) % 2 != 0:
            raise ValueError("PCM16 audio must have even number of bytes")
        return value

    @field_validator("language")
    @classmethod
    def language_must_be_supported(cls, value: str) -> str:
        from app.core.config import settings

        if value not in settings.SUPPORTED_LANGUAGES:
            raise ValueError(f"language '{value}' is not supported")
        return value

    @field_validator("channels")
    @classmethod
    def channels_must_be_mono(cls, value: int) -> int:
        if value != 1:
            raise ValueError("only mono (channels=1) is supported")
        return value

    @field_validator("sample_rate")
    @classmethod
    def sample_rate_must_be_supported(cls, value: int) -> int:
        if value != 16000:
            raise ValueError("sample_rate must be 16000 Hz")
        return value


class ConnectionManager:
    def __init__(self) -> None:
        self.active_connections: list[WebSocket] = []

    async def connect(self, websocket: WebSocket) -> None:
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket) -> None:
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def send_personal(self, websocket: WebSocket, message: dict) -> None:
        await websocket.send_text(json.dumps(message))

    async def broadcast(self, message: dict) -> None:
        for connection in self.active_connections[:]:
            try:
                await connection.send_text(json.dumps(message))
            except Exception:
                self.disconnect(connection)


manager = ConnectionManager()

# Initialize uncertainty engine
UNCERTAINTY_ENGINE = create_uncertainty_engine()


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _asr_threshold() -> float:
    try:
        return float(os.environ.get("VOICEGRADE_CONFIDENCE_THRESHOLD", "0.7"))
    except Exception:
        return 0.7


def _needs_clarification(confidence: Optional[float], threshold: float) -> bool:
    if confidence is None:
        return False
    return confidence < threshold


def _ensure_session(session_id: str, language: str) -> None:
    conn = get_db()
    try:
        conn.execute(
            """
            INSERT OR IGNORE INTO conversation_sessions
                (id, timestamp, transcript, language, summary, provider)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (session_id, _now_iso(), "", language, language, ASR_PROVIDER.name),
        )
        conn.commit()
    finally:
        conn.close()


def _save_turn(session_id: str, speaker: str, result: ASRResult) -> None:
    conn = get_db()
    try:
        conn.execute(
            """
            INSERT INTO conversation_turns
                (session_id, speaker, text, confidence, language, timestamp,
                 needs_clarification, ambiguous_phrases, provider)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                session_id,
                speaker,
                result.text,
                result.confidence,
                result.language,
                _now_iso(),
                int(_needs_clarification(result.confidence, _asr_threshold())),
                json.dumps(result.ambiguous_phrases or []),
                result.provider,
            ),
        )
        # Update the session transcript/summary with the newest turn text.
        # Fixed SQL: was missing proper WHERE clause and had incorrect parameter order
        conn.execute(
            """
            UPDATE conversation_sessions
            SET transcript = COALESCE(transcript, '') || ?,
                summary = substr(COALESCE(transcript, '') || ?, 1, 140)
            WHERE id = ?
            """,
            (result.text + " ", result.text + " ", session_id),
        )
        conn.commit()
    finally:
        conn.close()


def _delete_session(session_id: str) -> bool:
    conn = get_db()
    try:
        conn.execute(
            "DELETE FROM conversation_turns WHERE session_id = ?", (session_id,)
        )
        cursor = conn.execute(
            "DELETE FROM conversation_sessions WHERE id = ?", (session_id,)
        )
        conn.commit()
        return cursor.rowcount > 0
    finally:
        conn.close()


@router.get("/api/health")
async def health_check():
    from app.core.config import settings

    db_ok = False
    try:
        conn = get_db()
        conn.execute("SELECT 1").fetchone()
        conn.close()
        db_ok = True
    except Exception:
        db_ok = False

    return {
        "status": "healthy" if db_ok else "degraded",
        "timestamp": _now_iso(),
        "version": settings.APP_VERSION,
        "database": "initialized" if db_ok else "error",
        "asr_provider": ASR_PROVIDER.name,
        "asr_available": ASR_PROVIDER.is_available(),
        "asr_configured": settings.asr_provider_configured(),
    }


@router.get("/api/languages")
async def get_languages():
    from app.core.config import settings

    configured = settings.asr_provider_configured()
    # Web Speech API (browser) supports these BCP-47 codes natively where the
    # browser implements the Web Speech API. Dialect variants are planned,
    # not implemented.
    language_meta = {
        "english": {"name": "English", "native": "English", "code": "en-US"},
        "hindi": {"name": "Hindi", "native": "\u0939\u093f\u0928\u094d\u0926\u093f", "code": "hi-IN"},
        "kannada": {"name": "Kannada", "native": "\u0c15\u0c2d\u0c2e\u0c15\u0c2c\u0c3e", "code": "kn-IN"},
    }
    languages = []
    for code in settings.SUPPORTED_LANGUAGES:
        meta = language_meta.get(code, {"name": code, "native": code, "code": code})
        languages.append(
            {
                "code": code,
                "name": meta["name"],
                "native": meta["native"],
                "locale": meta["code"],
                "implemented": True,  # language selection is implemented
                "provider_support": configured,  # real transcription depends on provider
                "note": (
                    "Real transcription requires a configured ASR provider."
                    if not configured
                    else "Transcription available via configured provider."
                ),
            }
        )
    return {"languages": languages, "default": settings.SUPPORTED_LANGUAGES[0]}


@router.get("/api/conversations")
async def list_conversations(limit: int = 50):
    conn = get_db()
    try:
        rows = conn.execute(
            """
            SELECT c.id, c.timestamp, c.language, c.summary, c.provider,
                   COUNT(t.id) AS turn_count
            FROM conversation_sessions c
            LEFT JOIN conversation_turns t ON t.session_id = c.id
            GROUP BY c.id
            ORDER BY c.timestamp DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()
        return {
            "conversations": [
                {
                    "id": row["id"],
                    "timestamp": row["timestamp"],
                    "language": row["language"],
                    "summary": row["summary"],
                    "turn_count": row["turn_count"],
                    "provider": row["provider"],
                }
                for row in rows
            ]
        }
    finally:
        conn.close()


@router.get("/api/conversations/{session_id}")
async def get_conversation(session_id: str):
    conn = get_db()
    try:
        session = conn.execute(
            "SELECT * FROM conversation_sessions WHERE id = ?", (session_id,)
        ).fetchone()
        if session is None:
            from fastapi import HTTPException

            raise HTTPException(status_code=404, detail="Session not found")

        turns = conn.execute(
            """
            SELECT id, speaker, text, confidence, language, timestamp,
                   needs_clarification, ambiguous_phrases, provider
            FROM conversation_turns
            WHERE session_id = ?
            ORDER BY id ASC
            """,
            (session_id,),
        ).fetchall()

        return {
            "session": dict(session),
            "turns": [dict(turn) for turn in turns],
        }
    finally:
        conn.close()


class ConversationSessionIn(BaseModel):
    id: Optional[str] = None
    timestamp: Optional[str] = None
    transcript: str = ""
    language: str = "english"
    summary: str = ""
    provider: Optional[str] = None

    @field_validator("language")
    @classmethod
    def language_must_be_supported(cls, value: str) -> str:
        from app.core.config import settings
        if value not in settings.SUPPORTED_LANGUAGES:
            raise ValueError(f"language '{value}' is not supported")
        return value


@router.post("/api/conversations")
async def create_conversation(session: ConversationSessionIn):
    session_id = session.id or f"sess_{uuid.uuid4().hex[:12]}"
    timestamp = session.timestamp or _now_iso()
    language = session.language
    summary = session.summary or (session.transcript[:140] if session.transcript else language)

    conn = get_db()
    try:
        conn.execute(
            """
            INSERT INTO conversation_sessions
                (id, timestamp, transcript, language, summary, provider)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (session_id, timestamp, session.transcript, language, summary,
             session.provider or ASR_PROVIDER.name),
        )
        conn.commit()
    except sqlite3.IntegrityError as exc:
        from fastapi import HTTPException

        raise HTTPException(status_code=409, detail=f"Session {session_id} already exists") from exc
    finally:
        conn.close()

    return {
        "status": "created",
        "session_id": session_id,
        "session": {
            "id": session_id,
            "timestamp": timestamp,
            "language": language,
            "summary": summary,
        },
    }


class ConversationTurnIn(BaseModel):
    speaker: str
    text: str
    confidence: Optional[float] = Field(default=None, ge=0.0, le=1.0)
    language: str = "english"
    timestamp: Optional[str] = None
    needs_clarification: bool = False
    ambiguous_phrases: Optional[list[str]] = None
    provider: Optional[str] = None

    @field_validator("speaker")
    @classmethod
    def speaker_must_be_valid(cls, value: str) -> str:
        if value not in ("user", "assistant"):
            raise ValueError("speaker must be 'user' or 'assistant'")
        return value

    @field_validator("language")
    @classmethod
    def language_must_be_supported(cls, value: str) -> str:
        from app.core.config import settings
        if value not in settings.SUPPORTED_LANGUAGES:
            raise ValueError(f"language '{value}' is not supported")
        return value


@router.post("/api/conversations/{session_id}/turns")
async def add_turn(session_id: str, turn: ConversationTurnIn):
    conn = get_db()
    try:
        session = conn.execute(
            "SELECT id FROM conversation_sessions WHERE id = ?", (session_id,)
        ).fetchone()
        if session is None:
            from fastapi import HTTPException

            raise HTTPException(status_code=404, detail="Session not found")

        cursor = conn.execute(
            """
            INSERT INTO conversation_turns
                (session_id, speaker, text, confidence, language, timestamp,
                 needs_clarification, ambiguous_phrases, provider)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                session_id,
                turn.speaker,
                turn.text,
                turn.confidence,
                turn.language,
                turn.timestamp or _now_iso(),
                int(bool(turn.needs_clarification)),
                json.dumps(turn.ambiguous_phrases or []),
                turn.provider or ASR_PROVIDER.name,
            ),
        )
        turn_id = cursor.lastrowid
        # Update the session transcript/summary with the newest turn text
        conn.execute(
            """
            UPDATE conversation_sessions
            SET transcript = COALESCE(transcript, '') || ?,
                summary = substr(COALESCE(transcript, '') || ?, 1, 140)
            WHERE id = ?
            """,
            (turn.text + " ", turn.text + " ", session_id),
        )
        conn.commit()
    finally:
        conn.close()

    return {"status": "created", "turn_id": turn_id, "session_id": session_id}


@router.delete("/api/conversations/{session_id}")
async def delete_conversation(session_id: str):
    if not _delete_session(session_id):
        from fastapi import HTTPException

        raise HTTPException(status_code=404, detail="Session not found")
    return {"status": "deleted", "session_id": session_id}


@router.delete("/api/conversations")
async def clear_all_conversations():
    conn = get_db()
    try:
        # First delete all turns (cascade should handle this, but being explicit)
        conn.execute("DELETE FROM conversation_turns")
        cursor = conn.execute("DELETE FROM conversation_sessions")
        conn.commit()
        return {"status": "cleared", "deleted": cursor.rowcount}
    finally:
        conn.close()


@router.get("/api/stats")
async def get_stats():
    conn = get_db()
    try:
        sessions = conn.execute(
            "SELECT COUNT(*) AS c FROM conversation_sessions"
        ).fetchone()["c"]
        turns = conn.execute(
            "SELECT COUNT(*) AS c FROM conversation_turns"
        ).fetchone()["c"]
        clarifications = conn.execute(
            "SELECT COUNT(*) AS c FROM conversation_turns WHERE needs_clarification = 1"
        ).fetchone()["c"]
        avg_confidence = conn.execute(
            """
            SELECT AVG(confidence) AS avg FROM conversation_turns
            WHERE confidence IS NOT NULL
            """
        ).fetchone()["avg"]
        recent = conn.execute(
            """
            SELECT id, timestamp, language, summary FROM conversation_sessions
            ORDER BY timestamp DESC LIMIT 5
            """
        ).fetchall()
    finally:
        conn.close()

    return {
        "total_sessions": sessions,
        "total_turns": turns,
        "clarification_count": clarifications,
        "average_confidence": (
            round(float(avg_confidence), 3) if avg_confidence is not None else None
        ),
        "average_confidence_available": avg_confidence is not None,
        "recent_sessions": [dict(row) for row in recent],
    }


@router.websocket("/ws/asr")
async def asr_websocket(websocket: WebSocket):
    await manager.connect(websocket)
    try:
        while True:
            raw = await websocket.receive_text()
            try:
                message = json.loads(raw)
            except json.JSONDecodeError:
                await manager.send_personal(
                    websocket,
                    {"type": "error", "message": "Invalid JSON message"},
                )
                continue

            if message.get("type") != "audio":
                await manager.send_personal(
                    websocket,
                    {"type": "error", "message": "Unknown message type"},
                )
                continue

            try:
                validated = AudioMessage(**message)
            except ValidationError as exc:
                await manager.send_personal(
                    websocket,
                    {"type": "error", "message": f"Invalid audio message: {exc.errors()}"},
                )
                continue

            session_id = validated.session_id or f"sess_{uuid.uuid4().hex[:12]}"
            _ensure_session(session_id, validated.language)

            try:
                audio_bytes = base64.b64decode(validated.audio, validate=True)

                if validated.encoding == "pcm_s16le":
                    import array
                    pcm = array.array("h")
                    pcm.frombytes(audio_bytes)
                    float_samples = [float(v) / 32768.0 for v in pcm]
                elif validated.encoding == "float32le":
                    import array
                    pcm = array.array("f")
                    pcm.frombytes(audio_bytes)
                    float_samples = [float(v) for v in pcm]
                else:
                    raise ValueError(f"Unsupported encoding: {validated.encoding}")
            except Exception as exc:
                await manager.send_personal(
                    websocket,
                    {"type": "error", "message": f"Invalid audio payload: {exc}"},
                )
                continue

            result: ASRResult = await ASR_PROVIDER.transcribe(
                float_samples, validated.sample_rate, validated.language
            )

            if not result.ok:
                await manager.send_personal(
                    websocket,
                    {
                        "type": "error",
                        "message": result.error or "ASR provider error",
                        "provider": result.provider,
                        "session_id": session_id,
                    },
                )
                continue

            # Estimate uncertainty using VoiceGrade engine
            audio_metrics = {
                "rms": 0.1,  # TODO: calculate from audio samples
                "clipping_percent": 0.0,
                "silence_percent": 0.0,
            }
            factors = UNCERTAINTY_ENGINE.estimate(
                result,
                audio_metrics=audio_metrics,
                expected_language=validated.language,
                action_risk=0.0,  # Could be determined from intent
            )
            needs_clarification = UNCERTAINTY_ENGINE.needs_clarification(factors)
            uncertainty_score = UNCERTAINTY_ENGINE.get_uncertainty_score(factors)

            if validated.final and result.text.strip():
                _save_turn(session_id, "user", result)

            await manager.send_personal(
                websocket,
                {
                    "type": "result",
                    "session_id": session_id,
                    "text": result.text,
                    "confidence": result.confidence,
                    "language": result.language,
                    "needs_clarification": needs_clarification,
                    "ambiguous_phrases": result.ambiguous_phrases,
                    "alternatives": result.alternatives,
                    "provider": result.provider,
                    "uncertainty_score": round(uncertainty_score, 3),
                    "provider_confidence": result.confidence,
                    "timestamp": _now_iso(),
                },
            )
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception:
        manager.disconnect(websocket)
