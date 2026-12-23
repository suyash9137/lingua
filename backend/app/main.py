"""FastAPI application entrypoint and REST API routes for Lingua."""
from contextlib import asynccontextmanager
from datetime import datetime, timezone
import logging
import uuid
from fastapi import FastAPI, File, Form, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from .config import Settings, load_settings
from .errors import (
    PayloadTooLargeError,
    UnsupportedLanguageError,
    ValidationError,
    register_exception_handlers,
)
from .languages import LANGUAGES, is_valid_language
from .logging_config import configure_logging, request_id_var
from .models import (
    ConversationCreateIn,
    ConversationTurnIn,
    ConversationUpdateIn,
    DetectLanguageIn,
    HistoryIn,
    PreferencesUpdateIn,
    SynthesizeIn,
    TranslateIn,
)
from .services.gemini import GenerateFn
from .services.language_detection import detect_language
from .services.registry import build_registry

logger = logging.getLogger(__name__)

ALLOWED_AUDIO_TYPES = frozenset(
    {
        "audio/wav",
        "audio/x-wav",
        "audio/wave",
        "audio/mpeg",
        "audio/mp3",
        "audio/webm",
        "audio/ogg",
        "audio/mp4",
        "audio/x-m4a",
        "audio/m4a",
        "audio/aac",
        "audio/x-aac",
        "audio/flac",
        "audio/opus",
        "audio/aiff",
        "application/octet-stream",
    }
)


def create_app(
    settings: Settings | None = None,
    gemini_generate_fn: GenerateFn | None = None,
) -> FastAPI:
    cfg = settings or load_settings()
    configure_logging(cfg.log_level, quiet_third_party=cfg.is_production)
    registry = build_registry(cfg, gemini_generate_fn=gemini_generate_fn)

    @asynccontextmanager
    async def lifespan(_: FastAPI):
        registry.db.init()
        logger.info(
            "Lingua API started env=%s version=%s gemini_configured=%s audio_storage=none",
            cfg.environment,
            cfg.app_version,
            cfg.gemini_configured,
        )
        if cfg.is_production:
            if not cfg.cors_origins:
                logger.warning("CORS_ORIGINS is empty in production; browser cross-origin calls will be blocked.")
            if any("localhost" in o or "127.0.0.1" in o for o in cfg.cors_origins):
                logger.warning("CORS_ORIGINS includes localhost in production; restrict to your deployed frontend origin.")
            if not cfg.gemini_configured:
                logger.warning("GEMINI_API_KEY is not set; /api/translate and /api/speech/transcribe will return 501.")
            if cfg.database_path != ":memory:" and not cfg.database_path.startswith("/"):
                logger.warning(
                    "DATABASE_PATH is relative in production; mount a persistent disk (e.g. /var/data/lingua.db) to keep user data across redeploys."
                )
        yield
        logger.info("Lingua API shutting down cleanly")

    application = FastAPI(
        title="Lingua API",
        version=cfg.app_version,
        description="Voice-first multilingual translation API powered by Google Gemini with browser TTS.",
        docs_url=None if cfg.is_production else "/docs",
        redoc_url=None if cfg.is_production else "/redoc",
        openapi_url=None if cfg.is_production else "/openapi.json",
        lifespan=lifespan,
    )
    application.state.registry = registry

    application.add_middleware(
        CORSMiddleware,
        allow_origins=list(cfg.cors_origins),
        allow_credentials=False,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "X-Request-ID"],
        expose_headers=["X-Request-ID"],
    )

    @application.middleware("http")
    async def request_id_middleware(request: Request, call_next):
        req_id = request.headers.get("X-Request-ID") or f"req_{uuid.uuid4().hex[:16]}"
        token = request_id_var.set(req_id)
        try:
            response = await call_next(request)
            response.headers["X-Request-ID"] = req_id
            return response
        finally:
            request_id_var.reset(token)

    register_exception_handlers(application)

    # --- Health, Capabilities & Catalog ---

    @application.get("/health")
    def root_health() -> dict:
        """Ultra-lightweight liveness probe: no AI init, no DB queries, no sensitive data."""
        return {"status": "ok"}

    @application.get("/api/health")
    def health() -> dict:
        db_ok = registry.db.ping()
        return {
            "status": "ok" if db_ok else "degraded",
            "database": "ok" if db_ok else "error",
            "version": cfg.app_version,
            "timestamp": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        }

    @application.get("/api/capabilities")
    def capabilities() -> dict:
        return registry.capabilities()

    @application.get("/api/languages")
    def list_languages() -> dict:
        return {"languages": [lang.to_dict() for lang in LANGUAGES]}

    # --- Preferences ---

    @application.get("/api/preferences")
    def get_preferences() -> dict:
        return registry.preferences_service.get()

    @application.put("/api/preferences")
    def update_preferences(body: PreferencesUpdateIn) -> dict:
        return registry.preferences_service.update(body)

    # --- Language Detection, Speech & Translation ---

    @application.post("/api/detect-language")
    def detect_text_language(body: DetectLanguageIn) -> dict:
        return detect_language(body.text).to_dict()

    @application.post("/api/speech/transcribe")
    async def transcribe_speech(
        file: UploadFile = File(...),
        language_code: str = Form("auto"),
        mode: str = Form("transcribe"),
        duration_seconds: float | None = Form(default=None),
    ) -> dict:
        normalized_lang = (language_code or "auto").strip().lower()
        if normalized_lang != "auto" and not is_valid_language(normalized_lang):
            raise UnsupportedLanguageError(
                "unsupported_language",
                f"Language '{language_code}' is not in the supported catalog.",
            )

        if duration_seconds is not None and duration_seconds > cfg.max_audio_duration_seconds:
            raise ValidationError(
                "audio_too_long",
                f"Recording exceeds the {cfg.max_audio_duration_seconds}-second limit. Please speak in shorter turns.",
            )

        content_type = (file.content_type or "audio/webm").split(";", 1)[0].strip().lower()
        if content_type not in ALLOWED_AUDIO_TYPES:
            raise ValidationError(
                "unsupported_audio_type",
                f"Audio format '{content_type}' is not supported. Use WAV, MP3, WebM, OGG, M4A, AAC, or FLAC.",
            )

        # Transient in-memory read only; raw audio is never saved to disk or SQLite.
        audio_bytes = await file.read(cfg.max_audio_bytes + 1)
        if not audio_bytes:
            raise ValidationError(
                "empty_audio",
                "No audio was captured. Please tap the microphone, speak clearly, and try again.",
            )
        if len(audio_bytes) > cfg.max_audio_bytes:
            raise PayloadTooLargeError(
                "audio_too_large",
                f"Audio upload exceeds the {cfg.max_audio_bytes // (1024 * 1024)} MB limit.",
            )

        result = await registry.stt.transcribe(
            audio=audio_bytes,
            filename=file.filename or "speech.webm",
            content_type=content_type,
            language_code=normalized_lang,
            mode=mode.strip().lower(),
        )
        return {
            "transcript": result.transcript,
            "detected_lang": result.detected_lang,
            "detection_confidence": result.detection_confidence,
            "unclear": result.unclear,
            "note": result.note,
            "provider": result.provider,
            "model": result.model,
            "request_id": result.request_id,
        }

    @application.post("/api/translate")
    async def translate_text(body: TranslateIn) -> dict:
        return await registry.translation_service.translate(
            text=body.text,
            target_lang=body.target_lang,
            source_lang=body.source_lang,
            style=body.style,
        )

    @application.post("/api/speech/synthesize")
    async def synthesize_speech(body: SynthesizeIn) -> dict:
        result = await registry.tts.synthesize(
            text=body.text,
            lang=body.lang,
            speed=body.speed,
            speaker=body.speaker,
        )
        return {
            "audio_base64": result.audio_base64,
            "content_type": result.content_type,
            "sample_rate": result.sample_rate,
            "lang": result.lang,
            "provider": result.provider,
            "model": result.model,
            "speaker": result.speaker,
            "request_id": result.request_id,
        }

    # --- History ---

    @application.get("/api/history")
    def list_history(
        limit: int = Query(default=100, ge=1, le=200),
        offset: int = Query(default=0, ge=0),
        q: str | None = Query(default=None, max_length=200),
        target_lang: str | None = Query(default=None, max_length=10),
    ) -> dict:
        return registry.history_service.list_entries(
            limit=limit, offset=offset, query=q, target_lang=target_lang
        )

    @application.post("/api/history", status_code=201)
    def add_history(body: HistoryIn) -> dict:
        return registry.history_service.add(body)

    @application.delete("/api/history/{entry_id}", status_code=204)
    def delete_history_entry(entry_id: int) -> None:
        registry.history_service.delete_one(entry_id)

    @application.delete("/api/history", status_code=204)
    def clear_history() -> None:
        registry.history_service.clear()

    # --- Conversations ---

    @application.get("/api/conversations")
    def list_conversations(limit: int = Query(default=50, ge=1, le=100)) -> dict:
        return registry.conversations_service.list_conversations(limit=limit)

    @application.post("/api/conversations", status_code=201)
    def create_conversation(body: ConversationCreateIn) -> dict:
        return registry.conversations_service.create(body)

    @application.get("/api/conversations/{conversation_id}")
    def get_conversation(conversation_id: int) -> dict:
        return registry.conversations_service.get(conversation_id)

    @application.patch("/api/conversations/{conversation_id}")
    def update_conversation(conversation_id: int, body: ConversationUpdateIn) -> dict:
        return registry.conversations_service.update(conversation_id, body)

    @application.delete("/api/conversations/{conversation_id}", status_code=204)
    def delete_conversation(conversation_id: int) -> None:
        registry.conversations_service.delete_one(conversation_id)

    @application.delete("/api/conversations", status_code=204)
    def clear_conversations() -> None:
        registry.conversations_service.clear()

    @application.post("/api/conversations/{conversation_id}/turns", status_code=201)
    def add_conversation_turn(conversation_id: int, body: ConversationTurnIn) -> dict:
        return registry.conversations_service.add_turn(conversation_id, body)

    return application


app = create_app()
