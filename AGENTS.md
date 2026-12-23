# Lingua — Permanent Engineering Rules (`AGENTS.md`)

1. **Architecture:** Keep frontend and backend separated. Route -> Service -> Provider/Database. Keep all Gemini SDK calls isolated inside `backend/app/services/gemini.py`.
2. **Provider & Cost Discipline:** Use Google Gemini (`google-genai`) strictly on the backend for ASR and MT, and browser `SpeechSynthesis` for TTS. Never add Sarvam, BHASHINI, or paid TTS providers. Centralize model names in `config.py`.
3. **Secrets & Privacy:** Keep `GEMINI_API_KEY` backend-only; never expose via `VITE_*`, responses, or logs. Never log user transcripts, translations, or raw audio. Never retain raw audio permanently; enforce upload size and duration limits.
4. **Honesty:** Never invent missing speech or fabricate translations. Report unclear audio honestly and ask the user to repeat. Distinguish `documented` vs `experimental` vs `verified_live` language capabilities separately for ASR, MT, and browser TTS.
5. **Elderly-First Accessibility:** Light theme default, High Contrast support, >=56 px primary targets, `dir="auto"`/`lang` on multilingual text, `aria-live` status updates, reduced-motion support, zero emojis.
6. **Quality & Testing:** Preserve SQLite schema, migrations, and existing routes. Clearly distinguish mocked provider tests from live Gemini API tests. Keep docs synchronized with code.
