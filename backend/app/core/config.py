"""Application configuration from environment variables.

Loads ``backend/.env`` (if present) via python-dotenv and falls back to
sensible defaults. Nothing here is hard-coded to a specific machine.
"""

import os
from pathlib import Path

try:
    from dotenv import load_dotenv  # type: ignore

    _ENV_FILE = Path(__file__).resolve().parent.parent.parent / ".env"
    if _ENV_FILE.exists():
        load_dotenv(_ENV_FILE)
except Exception:  # pragma: no cover - dotenv optional
    pass


def _env(name: str, default: str) -> str:
    return os.environ.get(name, default)


def _env_bool(name: str, default: bool = False) -> bool:
    return _env(name, str(default)).lower() in ("1", "true", "yes", "on")


def _env_list(name: str, default: str) -> list[str]:
    return [item.strip() for item in _env(name, default).split(",") if item.strip()]


class Settings:
    APP_NAME: str = "VoiceGrade Backend"
    APP_VERSION: str = "0.1.0"

    HOST: str = _env("VOICEGRADE_HOST", "0.0.0.0")
    PORT: int = int(_env("VOICEGRADE_PORT", "8000"))
    CORS_ORIGINS: str = _env("VOICEGRADE_CORS_ORIGINS", "*")
    ENVIRONMENT: str = _env("VOICEGRADE_ENVIRONMENT", "development")

    DATABASE_PATH: str = _env("VOICEGRADE_DATABASE_PATH", "voicegrade.db")

    # Speech recognition provider: "none" | "vosk" | "ai4bharat"
    # "none" = no real ASR provider configured. The backend then answers
    # with an honest "provider not configured" error instead of inventing
    # transcripts or confidence values.
    ASR_PROVIDER: str = _env("VOICEGRADE_ASR_PROVIDER", "none")
    VOSK_MODEL_PATH: str | None = _env("VOICEGRADE_VOSK_MODEL_PATH", "") or None
    AI4BHARAT_API_KEY: str | None = _env("VOICEGRADE_AI4BHARAT_API_KEY", "") or None
    AI4BHARAT_API_URL: str | None = (
        _env("VOICEGRADE_AI4BHARAT_API_URL", "") or None
    )

    SUPPORTED_LANGUAGES: list[str] = _env_list(
        "VOICEGRADE_SUPPORTED_LANGUAGES", "english,hindi,kannada"
    )

    def asr_provider_configured(self) -> bool:
        if self.ASR_PROVIDER == "vosk":
            return bool(self.VOSK_MODEL_PATH)
        if self.ASR_PROVIDER == "ai4bharat":
            return bool(self.AI4BHARAT_API_KEY)
        return False


settings = Settings()
