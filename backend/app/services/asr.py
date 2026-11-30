"""Pluggable speech recognition providers.

VoiceGrade never invents transcripts or confidence values. A provider is
responsible for turning real audio into a transcript. When no provider is
configured, :class:`NotConfiguredASRProvider` reports an honest error
instead of fabricating a result.
"""

from __future__ import annotations

import base64
import json
import os
import urllib.request
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Optional, List, Dict, Any


@dataclass
class ASRResult:
    text: str
    confidence: Optional[float]  # None when the provider cannot measure it
    language: str
    needs_clarification: bool
    ambiguous_phrases: List[str]
    provider: str
    error: Optional[str] = None
    alternatives: List[Dict[str, Any]] = field(default_factory=list)  # {text, confidence}
    metadata: Dict[str, Any] = field(default_factory=dict)  # Provider-specific metadata

    @property
    def ok(self) -> bool:
        return self.error is None


class ASRProvider(ABC):
    """Interface for speech recognition backends."""

    @property
    @abstractmethod
    def name(self) -> str:
        """Unique provider identifier."""
        ...

    @property
    @abstractmethod
    def supported_languages(self) -> List[str]:
        """List of supported language codes."""
        ...

    @abstractmethod
    def is_available(self) -> bool:
        """Check if provider is ready to transcribe."""
        ...

    @abstractmethod
    async def transcribe(
        self,
        audio_pcm_float32: List[float],
        sample_rate: int,
        language: str,
    ) -> ASRResult:
        """Transcribe audio to text.

        Args:
            audio_pcm_float32: Audio samples as float32 in range [-1, 1]
            sample_rate: Sample rate in Hz (must be 16000)
            language: Language code (e.g., 'english', 'hindi', 'kannada')

        Returns:
            ASRResult with text, confidence (or None), and metadata
        """
        ...


class NotConfiguredASRProvider(ASRProvider):
    """Returned when no real ASR provider is configured. Never fabricates."""

    def __init__(self, hint: str = "") -> None:
        self._hint = hint

    @property
    def name(self) -> str:
        return "not-configured"

    @property
    def supported_languages(self) -> List[str]:
        return ["english", "hindi", "kannada"]

    def is_available(self) -> bool:
        return False

    async def transcribe(
        self,
        audio_pcm_float32: List[float],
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

    # Vosk model language mapping
    VOSK_LANGUAGE_MAP = {
        "english": "en-US",
        "hindi": "hi-IN",
        "kannada": "kn-IN",
    }

    def __init__(self, model_path: str | None) -> None:
        self._model_path = model_path
        self._model = None
        self._recognizers: Dict[str, Any] = {}  # Cache recognizers per language

    @property
    def name(self) -> str:
        return "vosk"

    @property
    def supported_languages(self) -> List[str]:
        return ["english", "hindi", "kannada"]

    def is_available(self) -> bool:
        if not self._model_path:
            return False
        if self._model is not None:
            return True
        try:
            import vosk  # type: ignore

            if os.path.isdir(self._model_path):
                self._model = vosk.Model(self._model_path)
                return True
        except Exception:
            pass
        return False

    def _get_recognizer(self, language: str, sample_rate: int):
        """Get or create a recognizer for the given language."""
        lang_key = f"{language}:{sample_rate}"
        if lang_key in self._recognizers:
            return self._recognizers[lang_key]

        try:
            import vosk  # type: ignore

            recognizer = vosk.KaldiRecognizer(self._model, sample_rate)
            recognizer.SetWords(True)  # Enable word-level timestamps
            self._recognizers[lang_key] = recognizer
            return recognizer
        except Exception:
            return None

    async def transcribe(
        self,
        audio_pcm_float32: List[float],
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

        if language not in self.supported_languages:
            return ASRResult(
                text="",
                confidence=None,
                language=language,
                needs_clarification=False,
                ambiguous_phrases=[],
                provider=self.name,
                error=f"Language '{language}' not supported by Vosk provider",
            )

        try:
            import array
            import vosk  # type: ignore

            recognizer = self._get_recognizer(language, sample_rate)
            if recognizer is None:
                return ASRResult(
                    text="",
                    confidence=None,
                    language=language,
                    needs_clarification=False,
                    ambiguous_phrases=[],
                    provider=self.name,
                    error="Failed to create Vosk recognizer",
                )

            # Convert Float32 [-1, 1] to 16-bit PCM expected by Vosk
            pcm16 = array.array("h")
            for sample in audio_pcm_float32:
                pcm16.append(int(max(-1.0, min(1.0, sample)) * 32767))

            # Process audio
            if recognizer.AcceptWaveform(pcm16.tobytes()):
                result = recognizer.Result()
            else:
                result = recognizer.FinalResult()

            parsed = json.loads(result)
            text = str(parsed.get("text", "")).strip()

            # Extract confidence from word-level results if available
            confidence = None
            alternatives = []
            if "result" in parsed and parsed["result"]:
                word_confidences = [w.get("conf", 0) for w in parsed["result"] if "conf" in w]
                if word_confidences:
                    confidence = sum(word_confidences) / len(word_confidences)
            elif "confidence" in parsed:
                confidence = parsed.get("confidence")

            # Get alternatives from partial results
            if "alternatives" in parsed:
                for alt in parsed["alternatives"]:
                    alternatives.append({
                        "text": alt.get("text", ""),
                        "confidence": alt.get("confidence", 0.0),
                    })

            needs_clarification = confidence is not None and confidence < 0.7

            return ASRResult(
                text=text,
                confidence=confidence,
                language=language,
                needs_clarification=needs_clarification,
                ambiguous_phrases=[alt["text"] for alt in alternatives[:3] if alt["text"] != text],
                provider=self.name,
                alternatives=alternatives[:5],
                metadata={
                    "vosk_model": self._model_path,
                    "sample_rate": sample_rate,
                },
            )
        except Exception as exc:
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

    # Language code mapping for AI4Bharat API
    LANGUAGE_MAP = {
        "english": "en",
        "hindi": "hi",
        "kannada": "kn",
    }

    def __init__(self, api_key: str | None, api_url: str | None) -> None:
        self._api_key = api_key
        self._api_url = api_url or "https://api.ai4bharat.org/asr/transcribe"

    @property
    def name(self) -> str:
        return "ai4bharat"

    @property
    def supported_languages(self) -> List[str]:
        return ["english", "hindi", "kannada"]

    def is_available(self) -> bool:
        return bool(self._api_key and self._api_url)

    async def transcribe(
        self,
        audio_pcm_float32: List[float],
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

        if language not in self.supported_languages:
            return ASRResult(
                text="",
                confidence=None,
                language=language,
                needs_clarification=False,
                ambiguous_phrases=[],
                provider=self.name,
                error=f"Language '{language}' not supported by AI4Bharat provider",
            )

        try:
            # Convert to base64 PCM16
            audio_b64 = _float32_to_base64_pcm16(audio_pcm_float32)

            payload = json.dumps({
                "audio": audio_b64,
                "sample_rate": sample_rate,
                "language": self.LANGUAGE_MAP.get(language, "en"),
            }).encode("utf-8")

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

            text = str(data.get("text", "")).strip()
            confidence = data.get("confidence")
            confidence = float(confidence) if confidence is not None else None

            # Extract alternatives if provided
            alternatives = []
            if "alternatives" in data:
                for alt in data["alternatives"]:
                    alternatives.append({
                        "text": alt.get("text", ""),
                        "confidence": alt.get("confidence", 0.0),
                    })

            needs_clarification = confidence is not None and confidence < 0.7
            ambiguous_phrases = [alt["text"] for alt in alternatives[:3] if alt["text"] != text]

            return ASRResult(
                text=text,
                confidence=confidence,
                language=language,
                needs_clarification=needs_clarification,
                ambiguous_phrases=ambiguous_phrases,
                provider=self.name,
                alternatives=alternatives[:5],
                metadata={
                    "api_url": self._api_url,
                    "language_sent": self.LANGUAGE_MAP.get(language),
                },
            )
        except urllib.error.HTTPError as exc:
            error_body = exc.read().decode("utf-8") if exc.fp else str(exc)
            return ASRResult(
                text="",
                confidence=None,
                language=language,
                needs_clarification=False,
                ambiguous_phrases=[],
                provider=self.name,
                error=f"AI4Bharat API error ({exc.code}): {error_body}",
            )
        except Exception as exc:
            return ASRResult(
                text="",
                confidence=None,
                language=language,
                needs_clarification=False,
                ambiguous_phrases=[],
                provider=self.name,
                error=f"AI4Bharat transcription failed: {exc}",
            )


class WebSpeechASRProvider(ASRProvider):
    """Browser Web Speech API provider (frontend only, not used on backend)."""

    @property
    def name(self) -> str:
        return "web-speech"

    @property
    def supported_languages(self) -> List[str]:
        return ["english", "hindi", "kannada"]

    def is_available(self) -> bool:
        # This provider runs in browser, not on backend
        return False

    async def transcribe(
        self,
        audio_pcm_float32: List[float],
        sample_rate: int,
        language: str,
    ) -> ASRResult:
        return ASRResult(
            text="",
            confidence=None,
            language=language,
            needs_clarification=False,
            ambiguous_phrases=[],
            provider=self.name,
            error="Web Speech API provider only runs in browser frontend",
        )


def _float32_to_base64_pcm16(samples: List[float]) -> str:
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


# ============================================================
# Uncertainty Engine
# ============================================================

@dataclass
class UncertaintyFactors:
    """Factors contributing to uncertainty estimate."""
    provider_confidence: Optional[float] = None  # Provider's own confidence
    alternative_disagreement: float = 0.0  # How much alternatives disagree
    audio_quality: float = 1.0  # Audio quality metric (0-1)
    language_mismatch: bool = False  # Detected language vs expected
    context_ambiguity: float = 0.0  # Domain-specific ambiguity
    action_risk: float = 0.0  # Risk level of potential action


class UncertaintyEngine:
    """Estimates uncertainty separately from provider confidence.

    VoiceGrade maintains a distinction between:
    - Provider confidence: The ASR model's own confidence score
    - VoiceGrade uncertainty: Our holistic estimate of transcription reliability
    """

    def __init__(
        self,
        clarification_threshold: float = 0.7,
        high_risk_threshold: float = 0.5,
    ) -> None:
        self.clarification_threshold = clarification_threshold
        self.high_risk_threshold = high_risk_threshold

    def estimate(
        self,
        result: ASRResult,
        audio_metrics: Optional[Dict[str, float]] = None,
        expected_language: Optional[str] = None,
        action_risk: float = 0.0,
    ) -> UncertaintyFactors:
        """Estimate uncertainty factors from ASR result and context."""
        factors = UncertaintyFactors()

        # 1. Provider confidence (if available)
        factors.provider_confidence = result.confidence

        # 2. Alternative disagreement
        if result.alternatives and len(result.alternatives) > 1:
            top_conf = result.alternatives[0].get("confidence", 0.0)
            second_conf = result.alternatives[1].get("confidence", 0.0)
            factors.alternative_disagreement = max(0.0, top_conf - second_conf)
        elif result.confidence is not None and result.confidence < 0.7:
            # Low confidence suggests ambiguity
            factors.alternative_disagreement = 0.3

        # 3. Audio quality metrics
        if audio_metrics:
            rms = audio_metrics.get("rms", 1.0)
            clipping = audio_metrics.get("clipping_percent", 0.0)
            silence = audio_metrics.get("silence_percent", 0.0)

            # Quality decreases with clipping and excessive silence
            quality = 1.0
            quality *= max(0.5, 1.0 - clipping / 100.0)
            quality *= max(0.5, 1.0 - silence / 100.0)
            # Require minimum signal level
            if rms < 0.01:
                quality *= 0.3
            factors.audio_quality = quality

        # 4. Language mismatch detection
        if expected_language and result.metadata.get("detected_language"):
            detected = result.metadata.get("detected_language")
            expected_code = self._lang_code(expected_language)
            if detected != expected_code:
                factors.language_mismatch = True

        # 5. Contextual ambiguity (could be enhanced with domain models)
        # For now, use alternative count as proxy
        if len(result.alternatives) > 3:
            factors.context_ambiguity = 0.2

        # 6. Action risk
        factors.action_risk = action_risk

        return factors

    def _lang_code(self, language: str) -> str:
        codes = {"english": "en", "hindi": "hi", "kannada": "kn"}
        return codes.get(language, "en")

    def needs_clarification(self, factors: UncertaintyFactors) -> bool:
        """Determine if clarification is needed based on uncertainty factors."""
        # Start with provider confidence if available
        if factors.provider_confidence is not None:
            if factors.provider_confidence < self.clarification_threshold:
                return True

        # High alternative disagreement
        if factors.alternative_disagreement < 0.15 and factors.provider_confidence is not None:
            return True

        # Poor audio quality
        if factors.audio_quality < 0.4:
            return True

        # Language mismatch
        if factors.language_mismatch:
            return True

        # High-risk action with any uncertainty
        if factors.action_risk > self.high_risk_threshold:
            if factors.provider_confidence is None or factors.provider_confidence < 0.9:
                return True

        return False

    def get_uncertainty_score(self, factors: UncertaintyFactors) -> float:
        """Compute a 0-1 uncertainty score (1 = most uncertain)."""
        uncertainty = 0.0

        # Invert provider confidence
        if factors.provider_confidence is not None:
            uncertainty += (1.0 - factors.provider_confidence) * 0.4
        else:
            uncertainty += 0.4  # No confidence = high uncertainty

        # Alternative disagreement
        uncertainty += (1.0 - factors.alternative_disagreement) * 0.2

        # Audio quality
        uncertainty += (1.0 - factors.audio_quality) * 0.2

        # Language mismatch
        if factors.language_mismatch:
            uncertainty += 0.15

        # Action risk
        uncertainty += factors.action_risk * 0.05

        return min(1.0, uncertainty)


def create_uncertainty_engine() -> UncertaintyEngine:
    """Create uncertainty engine with default settings."""
    from app.core.config import settings
    threshold = float(os.environ.get("VOICEGRADE_CONFIDENCE_THRESHOLD", "0.7"))
    return UncertaintyEngine(clarification_threshold=threshold)