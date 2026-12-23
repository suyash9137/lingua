"""Centralized environment configuration for Lingua (Google Gemini + browser SpeechSynthesis)."""
from dataclasses import dataclass
import os
from pathlib import Path

from dotenv import load_dotenv

BACKEND_ROOT = Path(__file__).resolve().parents[1]

DEFAULT_GEMINI_TRANSCRIPTION_MODEL = "gemini-3.5-flash-lite"
DEFAULT_GEMINI_TRANSLATION_MODEL = "gemini-3.5-flash-lite"
DEFAULT_DEV_ORIGINS = ("http://localhost:5173", "http://127.0.0.1:5173")


def _parse_origins(raw: str | None, *, is_production: bool) -> tuple[str, ...]:
    if not raw or not raw.strip():
        return () if is_production else DEFAULT_DEV_ORIGINS
    cleaned = [part.strip().rstrip("/") for part in raw.split(",") if part.strip()]
    return tuple(cleaned)


def _parse_int(raw: str | None, default: int, minimum: int = 1) -> int:
    if raw is None or not raw.strip():
        return default
    try:
        value = int(raw)
        return value if value >= minimum else default
    except ValueError:
        return default


def _parse_float(raw: str | None, default: float, minimum: float = 1.0) -> float:
    if raw is None or not raw.strip():
        return default
    try:
        value = float(raw)
        return value if value >= minimum else default
    except ValueError:
        return default


def _resolve_database_path(database_url: str, database_path: str) -> str:
    raw_url = database_url.strip()
    if raw_url:
        lower = raw_url.lower()
        if lower.startswith("postgres://") or lower.startswith("postgresql://"):
            raise RuntimeError(
                "DATABASE_URL points to PostgreSQL, which is not enabled in this SQLite build. "
                "Unset DATABASE_URL and set DATABASE_PATH (e.g., /var/data/lingua.db on a Render Persistent Disk), "
                "or add a PostgreSQL repository adapter before switching databases."
            )
        if lower.startswith("sqlite:///"):
            return raw_url[len("sqlite:///") :] or "lingua.db"
        if lower == "sqlite:///:memory:":
            return ":memory:"
        raise RuntimeError("Unsupported DATABASE_URL scheme. Use sqlite:///... or DATABASE_PATH.")
    return database_path.strip() or "lingua.db"


@dataclass(frozen=True)
class Settings:
    environment: str = "development"
    database_path: str = "lingua.db"
    database_url: str = ""
    cors_origins: tuple[str, ...] = DEFAULT_DEV_ORIGINS
    log_level: str = "INFO"
    max_audio_bytes: int = 10 * 1024 * 1024
    max_audio_duration_seconds: int = 60
    app_version: str = "0.4.0"

    # Primary AI Provider: Google Gemini API (backend-only key; centralized model IDs)
    gemini_api_key: str = ""
    gemini_transcription_model: str = DEFAULT_GEMINI_TRANSCRIPTION_MODEL
    gemini_translation_model: str = DEFAULT_GEMINI_TRANSLATION_MODEL
    gemini_timeout_seconds: float = 30.0
    gemini_max_retries: int = 2

    @property
    def is_production(self) -> bool:
        return self.environment == "production"

    @property
    def gemini_configured(self) -> bool:
        return bool(self.gemini_api_key.strip())


def load_settings() -> Settings:
    # Load local backend/.env when present; never overrides platform-injected env vars (e.g. Render)
    load_dotenv(BACKEND_ROOT / ".env", override=False)
    env = (os.getenv("ENVIRONMENT") or "development").strip().lower()
    if env not in ("development", "production", "test"):
        env = "development"
    is_prod = env == "production"
    db_url = os.getenv("DATABASE_URL", "").strip()
    db_path = _resolve_database_path(db_url, os.getenv("DATABASE_PATH", "lingua.db"))
    default_log_level = "INFO" if is_prod else "INFO"

    return Settings(
        environment=env,
        database_path=db_path,
        database_url=db_url,
        cors_origins=_parse_origins(os.getenv("CORS_ORIGINS"), is_production=is_prod),
        log_level=(os.getenv("LOG_LEVEL", default_log_level).strip().upper() or default_log_level),
        max_audio_bytes=_parse_int(os.getenv("MAX_AUDIO_BYTES"), 10 * 1024 * 1024),
        max_audio_duration_seconds=_parse_int(
            os.getenv("MAX_AUDIO_DURATION_SECONDS"), 60, minimum=10
        ),
        gemini_api_key=os.getenv("GEMINI_API_KEY", "").strip(),
        gemini_transcription_model=(
            os.getenv("GEMINI_TRANSCRIPTION_MODEL", DEFAULT_GEMINI_TRANSCRIPTION_MODEL).strip()
            or DEFAULT_GEMINI_TRANSCRIPTION_MODEL
        ),
        gemini_translation_model=(
            os.getenv("GEMINI_TRANSLATION_MODEL", DEFAULT_GEMINI_TRANSLATION_MODEL).strip()
            or DEFAULT_GEMINI_TRANSLATION_MODEL
        ),
        gemini_timeout_seconds=_parse_float(os.getenv("GEMINI_TIMEOUT_SECONDS"), 30.0, minimum=1.0),
        gemini_max_retries=_parse_int(os.getenv("GEMINI_MAX_RETRIES"), 2, minimum=0),
    )
