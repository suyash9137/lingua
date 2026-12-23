# Lingua — API Specification

Base URL (local development): `http://localhost:8000` (all routes under `/api`).

## 1. Error Envelope
```json
{
  "error": {
    "code": "rate_limited",
    "message": "The translation service is busy right now. Please wait a moment and try again.",
    "request_id": "req_..."
  }
}
```
Codes: `422` (`validation_error`, `unsupported_language`, `unsupported_audio_type`, `audio_too_long`, `provider_rejected_request`), `404` (`history_not_found`, `conversation_not_found`), `413` (`audio_too_large`), `429` (`rate_limited`), `501` (`stt_not_configured`, `translation_not_configured`, `tts_browser_only`, `ai_dependency_missing`), `502` (`provider_error`, `provider_auth_failed`, `provider_invalid_response`, `provider_empty_response`, `provider_empty_translation`, `provider_model_unavailable`), `504` (`provider_timeout`).

## 2. Core Endpoints
- **`GET /health`** -> `{ status: "ok" }` (lightweight liveness probe; no DB query, no Gemini init, no config exposed).
- **`GET /api/health`** -> `{ status, database, version, timestamp }`
- **`GET /api/capabilities`** -> `{ stt, language_detection, translation, tts (mode: "browser"), audio_storage: "none", auth_enabled: false }` (never exposes API keys).
- **`GET /api/languages`** -> 23 languages with `bcp47`, `capabilities: { asr_gemini: "documented"|"experimental", asr_auto_detect, mt_gemini: "documented"|"experimental", tts_mode: "browser", tts_browser_dependent: true, verified_live: false }`.
- **`GET` / `PUT /api/preferences`** -> persisted profile (`target_lang`, `secondary_lang`, `text_size`, `high_contrast`, `speech_speed`, `save_history`, `onboarding_completed`, `updated_at`).
- **`POST /api/detect-language`** -> local Unicode script heuristic fallback (honestly flags shared scripts like Devanagari as `ambiguous: true`).
- **`POST /api/speech/transcribe`** (`multipart/form-data`: `file`, `language_code="auto"`, `mode="transcribe"`, `duration_seconds?`) -> `{ transcript, detected_lang, detection_confidence, unclear, note, provider, model, request_id }`.
- **`POST /api/translate`** -> `{ text, target_lang, source_lang="auto", style="conversational" }` -> `{ source_text, translated_text, source_lang, detected_lang, detection_confidence, target_lang, provider, model, notes, request_id }`.
- **`POST /api/speech/synthesize`** -> returns `501 tts_browser_only` (browser `SpeechSynthesis` is primary TTS; no paid server TTS).
- **`GET` / `POST` / `DELETE /api/history`**, **`DELETE /api/history/{id}`**
- **`GET` / `POST` / `DELETE /api/conversations`**, **`GET` / `PATCH` / `DELETE /api/conversations/{id}`**, **`POST /api/conversations/{id}/turns`**
