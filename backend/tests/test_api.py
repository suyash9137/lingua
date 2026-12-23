"""Automated tests for Lingua backend, SQLite, Gemini provider (mocked), conversations, and privacy."""
import asyncio
import json
import logging
from pathlib import Path
import sqlite3
import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.db import Database
from app.languages import DOCUMENTED_CODES, LANGUAGES, normalize_language_code
from app.main import create_app


def _make_client(tmp_path: Path, **overrides) -> TestClient:
    db_file = tmp_path / "test_lingua.db"
    gen_fn = overrides.pop("gemini_generate_fn", None)
    cfg = Settings(database_path=str(db_file), gemini_max_retries=overrides.pop("gemini_max_retries", 2), **overrides)
    app = create_app(settings=cfg, gemini_generate_fn=gen_fn)
    return TestClient(app)


def _mock_gen(fn):
    """Mark test stub to skip constructing google.genai Part objects when testing without real HTTP."""
    fn._skip_part_builder = True
    return fn


def test_root_health_is_lightweight(tmp_path: Path):
    with _make_client(tmp_path) as client:
        res = client.get("/health")
        assert res.status_code == 200
        assert res.json() == {"status": "ok"}


def test_health_and_unconfigured_capabilities(tmp_path: Path):
    with _make_client(tmp_path) as client:
        health = client.get("/api/health")
        assert health.status_code == 200
        assert health.json()["status"] == "ok"
        assert health.json()["database"] == "ok"
        assert health.json()["version"] == "0.4.0"
        assert "X-Request-ID" in health.headers

        caps = client.get("/api/capabilities").json()
        assert caps["stt"]["configured"] is False
        assert caps["translation"]["configured"] is False
        assert caps["tts"]["provider"] == "browser_speech_synthesis"
        assert caps["tts"]["mode"] == "browser"
        assert caps["audio_storage"] == "none"
        assert caps["auth_enabled"] is False
        assert not any("key" in k.lower() or "secret" in k.lower() for k in caps)


def test_language_catalog_honesty_and_normalization(tmp_path: Path):
    assert len(LANGUAGES) == 23
    assert len(DOCUMENTED_CODES) == 14
    assert "hi" in DOCUMENTED_CODES and "ta" in DOCUMENTED_CODES and "ur" in DOCUMENTED_CODES
    assert "brx" not in DOCUMENTED_CODES and "sat" not in DOCUMENTED_CODES
    assert normalize_language_code("hi-IN") == "hi"
    assert normalize_language_code("Marathi") == "mr"
    assert normalize_language_code("od-IN") == "or"
    assert normalize_language_code("unknown") is None

    with _make_client(tmp_path) as client:
        langs = {item["code"]: item for item in client.get("/api/languages").json()["languages"]}
        assert langs["hi"]["capabilities"]["asr_gemini"] == "documented"
        assert langs["hi"]["capabilities"]["verified_live"] is False
        assert langs["brx"]["capabilities"]["asr_gemini"] == "experimental"
        assert langs["brx"]["capabilities"]["mt_gemini"] == "experimental"
        assert langs["hi"]["capabilities"]["tts_mode"] == "browser"
        assert langs["ur"]["direction"] == "rtl"


def test_honest_unconfigured_501_responses(tmp_path: Path):
    with _make_client(tmp_path) as client:
        assert client.post("/api/translate", json={"text": "Hello", "target_lang": "hi"}).status_code == 501
        assert client.post(
            "/api/speech/transcribe",
            files={"file": ("clip.wav", b"RIFFfake", "audio/wav")},
        ).status_code == 501
        tts = client.post("/api/speech/synthesize", json={"text": "नमस्ते", "lang": "hi"})
        assert tts.status_code == 501
        assert tts.json()["error"]["code"] == "tts_browser_only"


def test_gemini_transcription_unclear_and_translation(tmp_path: Path, caplog: pytest.LogCaptureFixture):
    caplog.set_level(logging.INFO)
    calls = {"count": 0}

    @_mock_gen
    async def fake_generate(model, contents, schema, _sys):
        calls["count"] += 1
        assert model == "gemini-3.5-flash-lite"
        if schema.__name__ == "_GeminiTranscriptPayload":
            if calls["count"] == 1:
                return json.dumps({
                    "transcript": "मुझे दवा चाहिए",
                    "detected_language_code": "hi-IN",
                    "confidence": 0.92,
                    "unclear": False,
                })
            return json.dumps({
                "transcript": "",
                "detected_language_code": None,
                "unclear": True,
                "note": "Audio was too noisy. Please repeat clearly.",
            })
        # Translation
        prompt = str(contents[0])
        if "Bodo" in prompt:
            return json.dumps({"translated_text": "मावनाय", "detected_source_language_code": "en"})
        return json.dumps({
            "translated_text": "I need medicine — 2 tablets at 8 AM.",
            "detected_source_language_code": "hi",
            "confidence": 0.95,
        })

    secret = "AIzaTEST-SECRET-SHOULD-NOT-LEAK"
    with _make_client(tmp_path, gemini_api_key=secret, gemini_generate_fn=fake_generate) as client:
        caps = client.get("/api/capabilities").json()
        assert caps["stt"]["configured"] is True
        assert caps["stt"]["provider"] == "gemini"
        assert secret not in json.dumps(caps)

        # Clear Hindi speech transcription
        ok_stt = client.post(
            "/api/speech/transcribe",
            files={"file": ("clip.webm", b"WEBMFAKE", "audio/webm")},
            data={"duration_seconds": "4.2"},
        )
        assert ok_stt.status_code == 200
        body = ok_stt.json()
        assert body["transcript"] == "मुझे दवा चाहिए"
        assert body["detected_lang"] == "hi"
        assert body["unclear"] is False
        assert body["provider"] == "gemini"

        # Unclear speech asks user to repeat cleanly without inventing text
        unclear = client.post(
            "/api/speech/transcribe",
            files={"file": ("noisy.webm", b"NOISE", "audio/webm")},
        )
        assert unclear.status_code == 200
        assert unclear.json()["unclear"] is True
        assert unclear.json()["transcript"] == ""
        assert "repeat" in unclear.json()["note"].lower()

        # Translation preserves numbers/context
        tr = client.post("/api/translate", json={"text": "मुझे सुबह 8 बजे 2 गोली चाहिए", "target_lang": "en"})
        assert tr.status_code == 200
        assert tr.json()["translated_text"] == "I need medicine — 2 tablets at 8 AM."
        assert tr.json()["detected_lang"] == "hi"

        # Experimental language includes honest caution note
        exp = client.post("/api/translate", json={"text": "Hello", "target_lang": "brx"})
        assert exp.status_code == 200
        assert "not yet formally verified" in (exp.json()["notes"] or "").lower()

    # Privacy checks: neither API key nor user transcripts appear in backend logs
    logs = caplog.text
    assert secret not in logs
    assert "मुझे दवा चाहिए" not in logs
    assert "I need medicine" not in logs


def test_gemini_retry_rate_limit_timeout_auth_and_invalid_json(tmp_path: Path):
    class FakeApiError(Exception):
        def __init__(self, code: int):
            super().__init__(f"HTTP {code}")
            self.code = code

    # 1. Transient 503 retries and succeeds
    attempts = {"n": 0}

    @_mock_gen
    async def flaky(_m, _c, _s, _sys):
        attempts["n"] += 1
        if attempts["n"] == 1:
            raise FakeApiError(503)
        return json.dumps({"translated_text": "नमस्ते", "detected_source_language_code": "en"})

    with _make_client(tmp_path, gemini_api_key="k", gemini_max_retries=1, gemini_generate_fn=flaky) as c:
        res = c.post("/api/translate", json={"text": "Hello", "target_lang": "hi"})
        assert res.status_code == 200
        assert attempts["n"] == 2

    # 2. Rate limit 429 does NOT loop retries and maps cleanly to 429
    rl_calls = {"n": 0}

    @_mock_gen
    async def rate_limited(_m, _c, _s, _sys):
        rl_calls["n"] += 1
        raise FakeApiError(429)

    with _make_client(tmp_path, gemini_api_key="k", gemini_max_retries=2, gemini_generate_fn=rate_limited) as c:
        res = c.post("/api/translate", json={"text": "Hello", "target_lang": "hi"})
        assert res.status_code == 429
        assert res.json()["error"]["code"] == "rate_limited"
        assert rl_calls["n"] == 1

    # 3. Timeout maps to 504
    @_mock_gen
    async def timed_out(_m, _c, _s, _sys):
        raise asyncio.TimeoutError()

    with _make_client(tmp_path, gemini_api_key="k", gemini_max_retries=0, gemini_generate_fn=timed_out) as c:
        res = c.post("/api/translate", json={"text": "Hello", "target_lang": "hi"})
        assert res.status_code == 504
        assert res.json()["error"]["code"] == "provider_timeout"

    # 4. Auth 401 maps to 502 without leaking secret
    @_mock_gen
    async def bad_auth(_m, _c, _s, _sys):
        raise FakeApiError(401)

    with _make_client(tmp_path, gemini_api_key="SECRET_KEY_VALUE", gemini_generate_fn=bad_auth) as c:
        res = c.post("/api/translate", json={"text": "Hello", "target_lang": "hi"})
        assert res.status_code == 502
        assert res.json()["error"]["code"] == "provider_auth_failed"
        assert "SECRET_KEY_VALUE" not in res.text

    # 5. Malformed JSON rejected safely
    @_mock_gen
    async def bad_json(_m, _c, _s, _sys):
        return "not valid json"

    with _make_client(tmp_path, gemini_api_key="k", gemini_generate_fn=bad_json) as c:
        res = c.post("/api/translate", json={"text": "Hello", "target_lang": "hi"})
        assert res.status_code == 502
        assert res.json()["error"]["code"] == "provider_invalid_response"


    # 6. Model unavailable 404 maps to 502 provider_model_unavailable
    @_mock_gen
    async def missing_model(_m, _c, _s, _sys):
        raise FakeApiError(404)

    with _make_client(tmp_path, gemini_api_key="k", gemini_generate_fn=missing_model) as c:
        res = c.post("/api/translate", json={"text": "Hello", "target_lang": "hi"})
        assert res.status_code == 502
        assert res.json()["error"]["code"] == "provider_model_unavailable"


def test_empty_audio_unverified_asr_and_same_lang_passthrough(tmp_path: Path):
    calls = {"n": 0}

    @_mock_gen
    async def count_gen(_m, _c, _s, _sys):
        calls["n"] += 1
        return json.dumps({"translated_text": "unused"})

    with _make_client(tmp_path, gemini_api_key="k", gemini_generate_fn=count_gen) as client:
        empty = client.post(
            "/api/speech/transcribe",
            files={"file": ("empty.webm", b"", "audio/webm")},
        )
        assert empty.status_code == 422
        assert empty.json()["error"]["code"] == "empty_audio"

        unverified = client.post(
            "/api/speech/transcribe",
            files={"file": ("bodo.webm", b"AUDIO", "audio/webm")},
            data={"language_code": "brx"},
        )
        assert unverified.status_code == 422
        assert unverified.json()["error"]["code"] == "asr_language_unverified"

        same = client.post(
            "/api/translate",
            json={"text": "नमस्ते", "source_lang": "hi", "target_lang": "hi"},
        )
        assert same.status_code == 200
        assert same.json()["translated_text"] == "नमस्ते"
        assert same.json()["model"] == "passthrough"
        assert calls["n"] == 0


def test_audio_upload_duration_privacy_and_cors(tmp_path: Path):
    with _make_client(
        tmp_path,
        max_audio_bytes=16,
        max_audio_duration_seconds=60,
        cors_origins=("http://localhost:5173",),
    ) as client:
        assert client.post("/api/translate", json={"text": "   ", "target_lang": "hi"}).status_code == 422

        too_long = client.post(
            "/api/speech/transcribe",
            files={"file": ("clip.wav", b"RIFF", "audio/wav")},
            data={"duration_seconds": "75"},
        )
        assert too_long.status_code == 422
        assert too_long.json()["error"]["code"] == "audio_too_long"

        bad_mime = client.post(
            "/api/speech/transcribe",
            files={"file": ("note.txt", b"hello", "text/plain")},
        )
        assert bad_mime.status_code == 422
        assert bad_mime.json()["error"]["code"] == "unsupported_audio_type"

        too_large = client.post(
            "/api/speech/transcribe",
            files={"file": ("clip.wav", b"0" * 32, "audio/wav")},
        )
        assert too_large.status_code == 413
        assert too_large.json()["error"]["code"] == "audio_too_large"

        cors = client.options(
            "/api/health",
            headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "GET"},
        )
        assert cors.headers.get("access-control-allow-origin") != "https://evil.example"

    db = Database(str(tmp_path / "test_lingua.db"))
    db.init()
    with db.connect() as con:
        for table in ("preferences", "history", "conversations", "conversation_turns"):
            cols = con.execute(f"PRAGMA table_info({table})").fetchall()
            assert all("BLOB" not in str(c["type"]).upper() for c in cols)
            assert all("audio" not in str(c["name"]).lower() for c in cols)


def test_two_person_conversation_end_to_end_mocked(tmp_path: Path):
    @_mock_gen
    async def conv_gen(_m, contents, schema, _sys):
        if schema.__name__ == "_GeminiTranscriptPayload":
            return json.dumps({"transcript": "मुझे बुखार है", "detected_language_code": "hi", "unclear": False})
        prompt = str(contents[0])
        if "English (en" in prompt:
            return json.dumps({"translated_text": "I have a fever.", "detected_source_language_code": "hi"})
        return json.dumps({"translated_text": "कब से?", "detected_source_language_code": "en"})

    with _make_client(tmp_path, gemini_api_key="k", gemini_generate_fn=conv_gen) as client:
        assert client.post("/api/conversations", json={"speaker_a_lang": "zz", "speaker_b_lang": "en"}).status_code == 422

        conv = client.post("/api/conversations", json={"speaker_a_lang": "hi", "speaker_b_lang": "en"}).json()
        cid = conv["id"]

        # Speaker A speaks Hindi -> transcribe -> translate to English -> save turn
        stt = client.post("/api/speech/transcribe", files={"file": ("a.webm", b"AUD", "audio/webm")}).json()
        tr_a = client.post("/api/translate", json={"text": stt["transcript"], "target_lang": "en"}).json()
        t1 = client.post(
            f"/api/conversations/{cid}/turns",
            json={
                "speaker": "a",
                "source_text": stt["transcript"],
                "translated_text": tr_a["translated_text"],
                "detected_lang": stt["detected_lang"],
                "target_lang": "en",
                "translation_status": "translated",
                "input_mode": "voice",
                "provider": "gemini",
            },
        )
        assert t1.status_code == 201

        # Speaker B types English -> translate to Hindi -> save turn
        tr_b = client.post("/api/translate", json={"text": "Since when?", "target_lang": "hi"}).json()
        t2 = client.post(
            f"/api/conversations/{cid}/turns",
            json={
                "speaker": "b",
                "source_text": "Since when?",
                "translated_text": tr_b["translated_text"],
                "detected_lang": tr_b["detected_lang"],
                "target_lang": "hi",
                "translation_status": "translated",
                "input_mode": "text",
                "provider": "gemini",
            },
        )
        assert t2.status_code == 201

        # Validation guards
        assert client.post(f"/api/conversations/{cid}/turns", json={"speaker": "z", "source_text": "Hi", "target_lang": "en"}).status_code == 422
        assert client.post(f"/api/conversations/{cid}/turns", json={"speaker": "a", "source_text": "  ", "target_lang": "en"}).status_code == 422

        detail = client.get(f"/api/conversations/{cid}").json()
        assert detail["turn_count"] == 2
        assert [t["speaker"] for t in detail["turns"]] == ["a", "b"]
        assert detail["turns"][0]["translated_text"] == "I have a fever."
        assert detail["turns"][1]["translated_text"] == "कब से?"

        assert client.delete(f"/api/conversations/{cid}").status_code == 204
        assert client.get(f"/api/conversations/{cid}").status_code == 404


def test_history_migration_and_preferences(tmp_path: Path):
    db_path = tmp_path / "legacy.db"
    con = sqlite3.connect(str(db_path))
    con.execute(
        """CREATE TABLE history(
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            source_text TEXT NOT NULL,
            translated_text TEXT,
            target_lang TEXT NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        )"""
    )
    con.execute("INSERT INTO history(source_text, translated_text, target_lang) VALUES('Legacy', NULL, 'hi')")
    con.commit()
    con.close()

    with TestClient(create_app(settings=Settings(database_path=str(db_path)))) as client:
        assert client.get("/api/history").json()["total"] == 1
        added = client.post(
            "/api/history",
            json={"source_text": "Water please", "target_lang": "hi", "translation_status": "untranslated", "input_mode": "text"},
        ).json()
        assert client.get("/api/history", params={"q": "Water"}).json()["total"] == 1
        assert client.delete(f"/api/history/{added['id']}").status_code == 204
        assert client.delete("/api/history").status_code == 204
        assert client.get("/api/history").json()["total"] == 0

        updated = client.put("/api/preferences", json={"target_lang": "ta", "text_size": 120, "high_contrast": True})
        assert updated.status_code == 200
        assert client.get("/api/preferences").json()["target_lang"] == "ta"


def test_production_config_safety(tmp_path: Path):
    from app.config import _parse_origins, _resolve_database_path

    # Trailing slash stripped so CORS matches browser Origin header
    assert _parse_origins("https://lingua.example/", is_production=True) == ("https://lingua.example",)
    assert _parse_origins("", is_production=True) == ()

    # PostgreSQL URI fails loudly instead of silently writing to ephemeral SQLite
    with pytest.raises(RuntimeError, match="PostgreSQL"):
        _resolve_database_path("postgresql://user:pass@db/lingua", "lingua.db")

    # SQLite URI resolves cleanly
    assert _resolve_database_path("sqlite:///tmp/test.db", "lingua.db") == "tmp/test.db"

    # Production mode disables /docs and /openapi.json
    with _make_client(tmp_path, environment="production", cors_origins=("https://lingua.example",)) as client:
        assert client.get("/health").status_code == 200
        assert client.get("/docs").status_code == 404
        assert client.get("/openapi.json").status_code == 404


def test_script_detection_ambiguity(tmp_path: Path):
    with _make_client(tmp_path) as client:
        dev = client.post("/api/detect-language", json={"text": "नमस्ते"}).json()
        assert dev["ambiguous"] is True and dev["script"] == "Devanagari"
        ta = client.post("/api/detect-language", json={"text": "வணக்கம்"}).json()
        assert ta["detected_lang"] == "ta" and ta["ambiguous"] is False
