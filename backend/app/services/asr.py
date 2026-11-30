"""Pluggable speech recognition providers.

VoiceGrade never invents transcripts or confidence values. A provider is
responsible for turning real audio into a transcript. When no provider is
configured, :class:`NotConfiguredASRProvider` reports an honest error
instead of fabricating a result.
"""

from __future__ import annotations

import base64
import os
from abc import ABC, abstractmethod
from dataclasses import dataclass
from typing import Optional


@dataclass
class ASRResult:
    text: str
    confidence: Optional[float]  # None when the provider cannot measure it
    language: str
    needs_clarification: bool
    ambiguous_phrases: list[str]
    provider: str
    error: Optional[str] = None

    @property
    def ok(self) -> bool:
        return self.error is None


class ASRProvider(ABC):
    """Interface for speech recognition backends."""

    @property
    @abstractmethod
    def name(self) -> str:  # pragma: no cover - interface
        ...

    @abstractmethod
    def is_available(self) -> bool:  # pragma: no cover - interface
        ...

    @abstractmethod
    async def transcribe(
        self,
        audio_pcm_float32: list[float],
        sample_rate: int,
        language: str,
    ) -> ASRResult:  # pragma: no cover - interface
        ...


class NotConfiguredASRProvider(ASRProvider):
    """Returned when no real ASR provider is configured. Never fabricates."""

    def __init__(self, hint: str = "") -> None:
        self._hint = hint

    @property
    def name(self) -> str:
        return "not-configured"

    def is_available(self) -> bool:
        return False

    async def transcribe(
        self,
        audio_pcm_float32: list[float],
        sample_rate: int,
        language: str,
    ) -> ASRResult:
        hint = self._hint
        if not hint:
            hint = (
                "No speech recognition provider is configured. Set "
                "VOICEGRADE_ASR_PROVIDER=vosk (with a Vosk model path) or "
                "VOICEGRADE_ASR_PROVIDER=ai4bharat (with an API key), or use "
                "the browser-based Web Speech API from the frontend."
            )
        return ASRResult(
            text="",
            confidence=None,
            language=language,
            needs_clarification=False,
            ambiguous_phrases=[],
            provider=self.name,
            error=hint,
        )


class VoskASRProvider(ASRProvider):
    """Offline ASR using a Vosk model. Only active when a model path exists."""

    def __init__(self, model_path: str | None) -> None:
        self._model_path = model_path
        self._model = None

    @property
    def name(self) -> str:
        return "vosk"

    def is_available(self) -> bool:
        if not self._model_path:
            return False
        if self._model is not None:
            return True
        try:  # pragma: no cover - requires vosk package + model files
            import vosk  # type: ignore

            if os.path.isdir(self._model_path):
                self._model = vosk.Model(self._model_path)
                return True
        except Exception:
            pass
        return False

    async def transcribe(
        self,
        audio_pcm_float32: list[float],
        sample_rate: int,
        language: str,
    ) -> ASRResult:
        if not self.is_available():
            return ASRResult(
                text="",
                confidence=None,
                language=language,
                needs_clarification=False,
                ambiguous_phrases=[],
                provider=self.name,
                error="Vosk provider not available: model path missing or vosk package not installed.",
            )
        # pragma: no cover - requires vosk model + audio pipeline
        try:
            import array
            import json

            import vosk  # type: ignore

            recognizer = vosk.KaldiRecognizer(self._model, sample_rate)
            # Convert Float32 [-1, 1] to 16-bit PCM expected by Vosk
            pcm16 = array.array("h")
            for sample in audio_pcm_float32:
                pcm16.append(int(max(-1.0, min(1.0, sample)) * 32767))
            if recognizer.AcceptWaveform(pcm16.tobytes()):
                result = recognizer.Result()
            else:
                result = recognizer.FinalResult()
            parsed = json.loads(result)
            text = str(parsed.get("text", ""))
            return ASRResult(
                text=text,
                confidence=None,
                language=language,
                needs_clarification=False,
                ambiguous_phrases=[],
                provider=self.name,
            )
        except Exception as exc:  # pragma: no cover - runtime ASR failure
            return ASRResult(
                text="",
                confidence=None,
                language=language,
                needs_clarification=False,
                ambiguous_phrases=[],
                provider=self.name,
                error=f"Vosk transcription failed: {exc}",
            )


class AI4BharatASRProvider(ASRProvider):
    """AI4Bharat/BHASHINI ASR. Only active when an API key is configured."""

    def __init__(self, api_key: str | None, api_url: str | None) -> None:
        self._api_key = api_key
        self._api_url = api_url

    @property
    def name(self) -> str:
        return "ai4bharat"

    def is_available(self) -> bool:
        return bool(self._api_key and self._api_url)

    async def transcribe(
        self,
        audio_pcm_float32: list[float],
        sample_rate: int,
        language: str,
    ) -> ASRResult:
        if not self.is_available():
            return ASRResult(
                text="",
                confidence=None,
                language=language,
                needs_clarification=False,
                ambiguous_phrases=[],
                provider=self.name,
                error="AI4Bharat provider not configured: API key and API URL required.",
            )
        # pragma: no cover - requires real API key; never invent a transcript
        try:
            import urllib.request
            import json

            payload = json.dumps(
                {
                    "audio": _float32_to_base64_pcm16(audio_pcm_float32),
                    "sample_rate": sample_rate,
                    "language": language,
                }
            ).encode("utf-8")
            request = urllib.request.Request(
                self._api_url,
                data=payload,
                headers={
                    "Content-Type": "application/json",
                    "Authorization": f"Bearer {self._api_key}",
                },
                method="POST",
            )
            with urllib.request.urlopen(request, timeout=30) as response:
                data = json.loads(response.read().decode("utf-8"))
            text = str(data.get("text", ""))
            confidence = data.get("confidence")
            confidence = float(confidence) if confidence is not None else None
            return ASRResult(
                text=text,
                confidence=confidence,
                language=language,
                needs_clarification=False,
                ambiguous_phrases=list(data.get("ambiguous_phrases") or []),
                provider=self.name,
            )
        except Exception as exc:  # pragma: no cover - runtime ASR failure
            return ASRResult(
                text="",
                confidence=None,
                language=language,
                needs_clarification=False,
                ambiguous_phrases=[],
                provider=self.name,
                error=f"AI4Bharat transcription failed: {exc}",
            )


def _float32_to_base64_pcm16(samples: list[float]) -> str:
    import array

    pcm16 = array.array("h")
    for sample in samples:
        pcm16.append(int(max(-1.0, min(1.0, sample)) * 32767))
    return base64.b64encode(pcm16.tobytes()).decode("ascii")


def create_asr_provider(asr_provider: str | None = None) -> ASRProvider:
    """Factory: build the configured provider. Never returns a mock."""
    from app.core.config import settings

    provider = asr_provider or settings.ASR_PROVIDER

    if provider == "vosk":
        return VoskASRProvider(settings.VOSK_MODEL_PATH)
    if provider == "ai4bharat":
        return AI4BharatASRProvider(settings.AI4BHARAT_API_KEY, settings.AI4BHARAT_API_URL)
    # "none" or anything else: honest not-configured state
    return NotConfiguredASRProvider()
