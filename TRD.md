# Lingua — Technical Requirements Document (TRD)

## 1. Architecture
```
React 18 + TypeScript + Vite + Tailwind (SPA)
  - Primary TTS: browser SpeechSynthesis
  - Fallback ASR: Web Speech API (when backend key unset)
        |  REST JSON + transient inline multipart audio (/api/*)
FastAPI (Python 3.10+, async)
  - Centralized config (config.py)
  - Official `google-genai` async SDK (services/gemini.py)
  - Request-ID logging (never logs transcripts, audio, or API keys)
        |
  +-----+------------------------------+
  |                                    |
SQLite (local dev DB)        Google Gemini API (backend-only)
  - preferences                - Inline audio transcription + lang ID
  - history                    - Structured multilingual translation
  - conversations
  - conversation_turns
```

No Sarvam, no BHASHINI, no paid TTS provider.

## 2. Models Selected (Centralized in `config.py`)
Verified against current official `ai.google.dev` documentation (`gemini-2.5-flash` is deprecated and auto-routes to `gemini-3.5-flash-lite`):
- `GEMINI_TRANSCRIPTION_MODEL=gemini-3.5-flash-lite` — multimodal inline audio transcription + language identification with structured JSON output (`response_schema`), avoiding Files API persistence.
- `GEMINI_TRANSLATION_MODEL=gemini-3.5-flash-lite` — cost-effective multilingual translation (`$0.30/1M` input tokens, `$2.50/1M` output tokens on paid tier; rate-limited free tier available). Custom `temperature`/`top_p`/`top_k` overrides are omitted for Gemini 3.x compatibility.

Model IDs are centralized in `backend/app/config.py` and configurable via `backend/.env`.

## 3. Resilience, Efficiency & Validation
- Async SDK calls via `client.aio.models.generate_content(...)` with `types.HttpOptions(timeout=ms)` and `asyncio.wait_for`.
- Transient errors (`500/502/503/504`, `TimeoutError`, `ConnectionError`) retry up to `GEMINI_MAX_RETRIES` (default `2`) with bounded exponential backoff + jitter.
- Rate limits (`429` / `RESOURCE_EXHAUSTED`) map directly to HTTP `429 rate_limited` without wasteful retry loops.
- Auth failures (`401/403`) map to `502 provider_auth_failed`.
- Every Gemini JSON output is validated via Pydantic `model_validate` before returning to callers.
- Audio sent strictly inline (`types.Part.from_bytes`); `MAX_AUDIO_BYTES=10485760` (10 MB) and `MAX_AUDIO_DURATION_SECONDS=60`.
- Frontend guards prevent duplicate audio uploads and duplicate conversation turn submissions (`inFlightRef` / `submittingRef`).

## 4. Security & Privacy
- `GEMINI_API_KEY` is strictly backend-only; never prefixed with `VITE_`, never returned in API JSON, never logged.
- Logs record only `request_id`, service, model, attempt, byte size, HTTP status, and latency ms — zero transcript text, zero audio bytes.
- Free-tier note: Google's free Gemini API tier may use submitted data to improve products (disclosed in Settings -> Privacy).
- SQLite stays single-user local dev storage (no BLOB/audio columns). Authentication and multi-user isolation are mandatory before public deployment.
