# Lingua

Lingua is a voice-first multilingual translation application designed primarily for elderly people in India, powered by the **Google Gemini API** (backend-only) for speech recognition and translation, with **browser `SpeechSynthesis`** for spoken output.

> **Open App → Tap Microphone → Speak Naturally → Automatic Language Detection → Translation → Clear Spoken Response.**

## Models Selected (Centralized in `backend/app/config.py`)

Verified against current `ai.google.dev` documentation (`gemini-2.5-flash` is deprecated and auto-routes to `gemini-3.5-flash-lite`):

| Task | Env Var | Default Model | Notes |
| --- | --- | --- | --- |
| Speech Recognition (ASR + Auto Lang ID) | `GEMINI_TRANSCRIPTION_MODEL` | `gemini-3.5-flash-lite` | Inline audio bytes (`types.Part.from_bytes`), structured JSON output, no Files API storage |
| Translation (MT) | `GEMINI_TRANSLATION_MODEL` | `gemini-3.5-flash-lite` | Cost-effective multimodal model (`$0.30/1M` input, `$2.50/1M` output on paid tier; rate-limited free tier available) |
| Spoken Output (TTS) | *(browser)* | `window.speechSynthesis` | Zero paid TTS provider; picks best matching device voice with Play / Pause / Resume / Repeat / Stop |

## Language Capability Matrix (Honest Status)

| Tier | Languages | ASR (Gemini) | MT (Gemini) | TTS (Browser) | Live API Verified |
| --- | --- | --- | --- | --- | --- |
| Documented (14) | `hi, mr, bn, gu, ta, te, kn, ml, pa, or, en, as, ne, ur` | Documented | Documented | Device-dependent | **No** (needs live `GEMINI_API_KEY`) |
| Experimental (9) | `brx, doi, ks, kok, mai, mni, sa, sat, sd` | Experimental (use text fallback) | Experimental | Device-dependent | **No** |

## Configuration & Running Locally

### Backend (Python 3.10+)
```bash
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1   # macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env
```

Set your Gemini key in `backend/.env` (**backend-only; never expose in `frontend/.env` or commit `.env`**):
```env
GEMINI_API_KEY=your_key_here
GEMINI_TRANSCRIPTION_MODEL=gemini-3.5-flash-lite
GEMINI_TRANSLATION_MODEL=gemini-3.5-flash-lite
GEMINI_TIMEOUT_SECONDS=30
GEMINI_MAX_RETRIES=2
MAX_AUDIO_BYTES=10485760
MAX_AUDIO_DURATION_SECONDS=60
```

Run FastAPI:
```bash
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload --env-file .env
```

### Frontend (Node 18+)
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open `http://127.0.0.1:5173`. Without `GEMINI_API_KEY`, the app starts cleanly with browser voice fallback, script-based language detection, text input, preferences, history, conversations, and accessibility controls.

## Testing
```bash
# Backend unit, mocked Gemini, conversation, privacy & security tests
cd backend && pytest -v

# Frontend TypeScript check, production build & Vitest tests
cd frontend && npm run build && npm test
```

## Privacy & Security
- `GEMINI_API_KEY` stays strictly on the backend and is never logged or sent to the browser.
- Microphones record **only after explicit user action** (never continuously) and auto-stop at `60 s`.
- Raw audio is processed transiently in memory via Gemini inline bytes and is never stored on disk or in SQLite.
- Backend logs record `request_id`, model, byte size, HTTP status, and latency only — never transcripts, translations, or audio.
- When `GEMINI_API_KEY` is active, submitted audio/text is processed by Google's Gemini API (note: Google's free tier may use submitted data to improve products).
- History saving is toggleable and entries/conversations can be deleted individually or all at once.

## Known Limitations
- **Partial live Gemini API verification:** Live spot checks passed with `gemini-3.5-flash-lite` on `en→hi`, `hi→en`, `en→mr`, `en→ta`, `en→bn`, and a 1 s silent WAV (`unclear: true`). Real spoken-audio clips, the remaining 9 documented languages, and all 9 experimental languages remain unverified live (`verified_live: false` in the catalog).
- **Free tier limits:** Gemini's free tier is rate-limited; HTTP `429` errors return a clear retry-later message.
- **Browser voice availability:** Read-aloud quality and language coverage depend on voices installed on the user's device/OS.
- **Authentication:** Single-profile local SQLite foundation; authentication and multi-user isolation are mandatory before public deployment.

## Render Production Deployment (Blueprint)

[`render.yaml`](render.yaml) configures both services from a fresh GitHub clone (no Dockerfile required):
- **Backend (`lingua-api`, Python 3.12.9, `rootDir: backend`):**
  - Build: `pip install -r requirements.txt`
  - Start: `uvicorn app.main:app --host 0.0.0.0 --port $PORT --proxy-headers --forwarded-allow-ips='*'`
  - Health check: `/health` (returns `{"status":"ok"}`, zero AI/DB calls)
- **Frontend (`lingua-web`, Static Site, Node 20.18.0, `rootDir: frontend`):**
  - Build: `npm ci && npm run build` (publish dir: `dist`)
  - Rewrite rule: `/* -> /index.html` (prevents 404s on SPA route refresh)

### Required Render Environment Variables
- **`lingua-api`:** `CORS_ORIGINS` (`https://<frontend>.onrender.com`, no trailing slash), `GEMINI_API_KEY`, plus optional `DATABASE_PATH`, `GEMINI_TRANSCRIPTION_MODEL`, `GEMINI_TRANSLATION_MODEL`, `LOG_LEVEL`, `MAX_AUDIO_BYTES`, `MAX_AUDIO_DURATION_SECONDS`. (`ENVIRONMENT=production` hides `/docs` and quiets verbose SDK logs.)
- **`lingua-web`:** `VITE_API_URL` (`https://<backend>.onrender.com`, no trailing slash). Rebuild static site after changing `VITE_API_URL`.

### Database & Persistent Storage
- **Local dev:** SQLite at `backend/lingua.db` (safe additive migrations run automatically on startup).
- **Render free tier:** Filesystem is **ephemeral** — SQLite data resets on redeploys/restarts.
- **Durable storage:** On a paid Render plan, attach a Persistent Disk mounted at `/var/data` and set `DATABASE_PATH=/var/data/lingua.db` (keep single worker). For multi-instance or multi-user public hosting, add authentication + a PostgreSQL repository adapter (`DATABASE_URL=postgresql://...` currently fails fast with a clear message rather than silently falling back to ephemeral disk).
- Raw audio is processed transiently in memory only and never requires persistent disk storage.

## Render Keep-Alive & Availability Monitoring
See [`MONITORING.md`](MONITORING.md) for GitHub Actions setup ([`.github/workflows/render-keepalive.yml`](.github/workflows/render-keepalive.yml)), repository variables (`RENDER_BACKEND_URL`, optional `KEEPALIVE_HEALTH_PATH`, `KEEPALIVE_TIMEOUT_SECONDS`, `KEEPALIVE_MAX_RETRIES`, `KEEPALIVE_RETRY_BASE_SECONDS`), lightweight `GET /health` probe, frontend retry settings ([`frontend/src/config.ts`](frontend/src/config.ts)), and manual testing. External pings reduce inactivity spin-down on Render free tier but do **not** guarantee always-on uptime; permanent availability requires a paid instance.

## Documentation
[`PRD.md`](PRD.md) · [`TRD.md`](TRD.md) · [`API_SPEC.md`](API_SPEC.md) · [`DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md) · [`IMPLEMENTATION_PLAN.md`](IMPLEMENTATION_PLAN.md) · [`AGENTS.md`](AGENTS.md) · [`MONITORING.md`](MONITORING.md)
