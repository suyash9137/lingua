# Lingua — Product Requirements Document (PRD)

## 1. Product Vision
Lingua is a voice-first multilingual translation app designed primarily for elderly people in India, powered by the **Google Gemini API** (backend-only) for speech recognition and translation, with **browser `SpeechSynthesis`** for spoken output (zero paid TTS provider, zero Sarvam, zero BHASHINI):

**Open App -> Tap Microphone -> Speak Naturally -> Automatic Language Detection -> Translation -> Clear Spoken Response.**

Users save their preferred destination language once and never need to pick the source language manually.

## 2. Target Users
- **Primary:** Older adults in India (60+) speaking across regional languages with doctors, pharmacists, shopkeepers, neighbours, and family.
- **Secondary:** Caregivers and clinic/service staff using two-person Conversation Mode on a shared device.

## 3. Core Principles
1. **Elderly-First Clarity:** Large typography, high contrast, generous whitespace, >=56 px primary touch targets, plain language.
2. **Gemini Backend + Browser TTS:** Speech transcription & translation run via the official `google-genai` SDK strictly on the backend (`GEMINI_API_KEY`). Spoken output uses browser `SpeechSynthesis` with best-match voice selection.
3. **Honest Capabilities:** Track ASR, MT, and browser TTS separately. Mark 14 languages as `documented` (pending live API verification) and 9 lower-resource languages as `experimental` with text-input fallback. Never fabricate speech or silently alter meaning.
4. **Privacy & Efficiency:** Never record continuously in the background, never store raw audio permanently, never log transcripts, enforce upload/duration limits (`10 MB`, `60 s`), and avoid duplicate requests.
5. **Graceful Continuity:** Without `GEMINI_API_KEY`, the app starts cleanly with browser voice fallback, local script heuristic detection, text input, history, preferences, and accessibility controls.

## 4. Language Scope (23 Languages)
- **Documented in Gemini coverage (14; pending live verification):** `hi`, `mr`, `bn`, `gu`, `ta`, `te`, `kn`, `ml`, `pa`, `or`, `en`, `as`, `ne`, `ur`.
- **Experimental / unverified (9):** `brx`, `doi`, `ks`, `kok`, `mai`, `mni`, `sa`, `sat`, `sd`.
- **Spoken output:** Browser/device `SpeechSynthesis` voices (availability varies by OS/browser).

## 5. Acceptance Criteria
1. No Sarvam, BHASHINI, or paid TTS dependencies remain.
2. `GEMINI_API_KEY` lives exclusively on the backend and is never returned, logged, or exposed to the frontend.
3. Inline audio requests validate MIME, size (`<=10 MB`), and duration (`<=60 s`), discard bytes immediately, and handle unclear audio by asking the user to repeat.
4. Two-person conversation mode prevents duplicate submissions, attributes speakers correctly, translates each turn into the other participant's language, and preserves history in SQLite.
5. Automated backend (mocked Gemini + SQLite + validation + privacy) and frontend tests pass, and `tsc --noEmit && vite build` succeeds.
