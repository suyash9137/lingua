"""Service container wiring SQLite, domain services, Google Gemini, and browser TTS boundary."""
from dataclasses import dataclass

from ..config import Settings
from ..db import Database
from ..languages import DOCUMENTED_CODES
from .conversations import ConversationsService
from .gemini import GeminiSpeechRecognizer, GeminiTranslator, GenerateFn
from .history import HistoryService
from .preferences import PreferencesService
from .providers import (
    BrowserOnlySpeechSynthesizer,
    SpeechRecognizer,
    SpeechSynthesizer,
    Translator,
    UnconfiguredSpeechRecognizer,
    UnconfiguredTranslator,
)
from .translation import TranslationService


@dataclass
class ServiceRegistry:
    settings: Settings
    db: Database
    stt: SpeechRecognizer
    translator: Translator
    tts: SpeechSynthesizer
    translation_service: TranslationService
    preferences_service: PreferencesService
    history_service: HistoryService
    conversations_service: ConversationsService

    def capabilities(self) -> dict:
        return {
            "stt": {
                "configured": self.stt.configured,
                "provider": self.stt.provider_name,
                "model": self.stt.model_name,
                "auto_detect": self.stt.configured,
                "documented_language_count": len(DOCUMENTED_CODES),
                "max_audio_bytes": self.settings.max_audio_bytes,
                "max_audio_duration_seconds": self.settings.max_audio_duration_seconds,
                "browser_fallback_available": True,
                "note": (
                    f"Using Google Gemini ({self.stt.model_name}) for inline audio transcription with automatic language detection. Raw audio is never stored by Lingua."
                    if self.stt.configured
                    else "Set GEMINI_API_KEY in backend/.env for Gemini speech recognition. Browser voice fallback is active."
                ),
            },
            "language_detection": {
                "configured": True,
                "provider": "gemini+script_heuristic" if self.stt.configured else "script_heuristic",
                "auto_detect": True,
                "note": "Gemini detects language from audio/text when configured; local Unicode script detection provides offline fallback and flags shared scripts (e.g., Devanagari).",
            },
            "translation": {
                "configured": self.translator.configured,
                "provider": self.translator.provider_name,
                "models": list(self.translator.models),
                "documented_language_count": len(DOCUMENTED_CODES),
                "note": (
                    f"Using Google Gemini ({', '.join(self.translator.models)}) for multilingual translation."
                    if self.translator.configured
                    else "Set GEMINI_API_KEY in backend/.env to enable Gemini translation."
                ),
            },
            "tts": {
                "configured": True,
                "mode": "browser",
                "provider": "browser_speech_synthesis",
                "model": None,
                "browser_fallback_available": True,
                "note": "Spoken output uses your browser's built-in SpeechSynthesis voices. No paid server TTS provider is configured.",
            },
            "audio_storage": "none",
            "auth_enabled": False,
        }


def build_registry(
    settings: Settings,
    gemini_generate_fn: GenerateFn | None = None,
) -> ServiceRegistry:
    db = Database(settings.database_path)

    if settings.gemini_configured or gemini_generate_fn is not None:
        stt: SpeechRecognizer = GeminiSpeechRecognizer(settings, generate_fn=gemini_generate_fn)
        translator: Translator = GeminiTranslator(settings, generate_fn=gemini_generate_fn)
    else:
        stt = UnconfiguredSpeechRecognizer()
        translator = UnconfiguredTranslator()

    tts: SpeechSynthesizer = BrowserOnlySpeechSynthesizer()

    return ServiceRegistry(
        settings=settings,
        db=db,
        stt=stt,
        translator=translator,
        tts=tts,
        translation_service=TranslationService(translator),
        preferences_service=PreferencesService(db),
        history_service=HistoryService(db),
        conversations_service=ConversationsService(db),
    )
