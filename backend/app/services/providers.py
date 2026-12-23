"""Abstract async provider protocols and honest unconfigured defaults."""
from dataclasses import dataclass
from typing import Protocol
from ..errors import NotConfiguredError


@dataclass(frozen=True)
class TranscriptionResult:
    transcript: str
    detected_lang: str | None
    detection_confidence: float | None
    provider: str
    model: str
    unclear: bool = False
    note: str | None = None
    request_id: str | None = None


@dataclass(frozen=True)
class TranslationResult:
    translated_text: str
    source_lang: str | None
    detected_lang: str | None
    detection_confidence: float | None
    target_lang: str
    provider: str
    model: str
    notes: str | None = None
    request_id: str | None = None


@dataclass(frozen=True)
class SynthesisResult:
    audio_base64: str
    content_type: str
    sample_rate: int
    lang: str
    provider: str
    model: str
    speaker: str
    request_id: str | None = None


class SpeechRecognizer(Protocol):
    configured: bool
    provider_name: str | None
    model_name: str | None

    async def transcribe(
        self,
        audio: bytes,
        filename: str,
        content_type: str,
        language_code: str = "auto",
        mode: str = "transcribe",
    ) -> TranscriptionResult: ...


class Translator(Protocol):
    configured: bool
    provider_name: str | None
    models: tuple[str, ...]

    async def translate(
        self,
        text: str,
        target_lang: str,
        source_lang: str = "auto",
        style: str = "conversational",
    ) -> TranslationResult: ...


class SpeechSynthesizer(Protocol):
    configured: bool
    provider_name: str | None
    model_name: str | None

    async def synthesize(
        self,
        text: str,
        lang: str,
        speed: float = 0.9,
        speaker: str | None = None,
    ) -> SynthesisResult: ...


class UnconfiguredSpeechRecognizer:
    configured = False
    provider_name = None
    model_name = None

    async def transcribe(
        self,
        audio: bytes,
        filename: str,
        content_type: str,
        language_code: str = "auto",
        mode: str = "transcribe",
    ) -> TranscriptionResult:
        raise NotConfiguredError(
            "stt_not_configured",
            "Gemini speech recognition is not configured on this server. Set GEMINI_API_KEY in backend/.env or use browser voice fallback.",
        )


class UnconfiguredTranslator:
    configured = False
    provider_name = None
    models: tuple[str, ...] = ()

    async def translate(
        self,
        text: str,
        target_lang: str,
        source_lang: str = "auto",
        style: str = "conversational",
    ) -> TranslationResult:
        raise NotConfiguredError(
            "translation_not_configured",
            "Gemini translation is not configured on this server. Set GEMINI_API_KEY in backend/.env.",
        )


class BrowserOnlySpeechSynthesizer:
    """Honest boundary: Lingua uses browser SpeechSynthesis as primary TTS (no paid TTS provider)."""

    configured = False
    provider_name = "browser_speech_synthesis"
    model_name = None

    async def synthesize(
        self,
        text: str,
        lang: str,
        speed: float = 0.9,
        speaker: str | None = None,
    ) -> SynthesisResult:
        raise NotConfiguredError(
            "tts_browser_only",
            "Spoken output uses your browser's built-in SpeechSynthesis voices. No paid server TTS provider is configured.",
        )
