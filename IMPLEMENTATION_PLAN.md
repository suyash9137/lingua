# Lingua — Implementation Plan

1. **Completed:** Audit, 6 root specs, React + TS + Tailwind accessible UI, FastAPI backend, SQLite WAL schema with additive migrations.
2. **Current Update (Gemini API Integration):**
   - Verified current `ai.google.dev` docs (`google-genai` SDK, `gemini-3.5-flash-lite` replacing deprecated `gemini-2.5-flash`).
   - Removed Sarvam, BHASHINI, and unused local AI4Bharat files/requirements.
   - Added `backend/app/services/gemini.py` (inline audio transcription, meaning-preserving translation, schema validation, retries, `429` handling, timeout mapping, zero transcript/key logging).
   - Updated `languages.py` with honest `documented` (14) vs `experimental` (9) + `verified_live: false` matrix.
   - Preserved browser `SpeechSynthesis` as primary TTS (with best-match voice selection and Play/Pause/Resume/Repeat/Stop).
   - Hardened `Conversation.tsx` and `useSpeechCapture.ts` against duplicate submissions, max duration (`60 s`), unclear audio, cancellations, and wrong turn routing.
   - Updated tests, docs, `.env.example`, and `README.md`.
   - Restarted local dev servers and verified live UI.
