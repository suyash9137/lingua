"""SQLite connection management, schema initialization, and safe additive migrations."""
from contextlib import contextmanager
from pathlib import Path
import sqlite3
from typing import Iterator

HISTORY_MIGRATIONS: tuple[tuple[str, str], ...] = (
    ("source_lang", "TEXT"),
    ("detected_lang", "TEXT"),
    ("detection_confidence", "REAL"),
    ("translation_status", "TEXT NOT NULL DEFAULT 'untranslated'"),
    ("input_mode", "TEXT NOT NULL DEFAULT 'text'"),
    ("provider", "TEXT"),
)


class Database:
    def __init__(self, path: str) -> None:
        self.path = path

    def _ensure_parent_dir(self) -> None:
        if self.path == ":memory:":
            return
        parent = Path(self.path).parent
        if str(parent) not in ("", "."):
            parent.mkdir(parents=True, exist_ok=True)

    @contextmanager
    def connect(self) -> Iterator[sqlite3.Connection]:
        self._ensure_parent_dir()
        con = sqlite3.connect(self.path, timeout=10.0)
        con.row_factory = sqlite3.Row
        con.execute("PRAGMA foreign_keys = ON")
        con.execute("PRAGMA busy_timeout = 5000")
        try:
            with con:
                yield con
        finally:
            con.close()

    def init(self) -> None:
        with self.connect() as con:
            if self.path != ":memory:":
                con.execute("PRAGMA journal_mode = WAL")

            con.execute(
                """
                CREATE TABLE IF NOT EXISTS preferences (
                    id INTEGER PRIMARY KEY CHECK (id = 1),
                    target_lang TEXT NOT NULL DEFAULT 'hi',
                    secondary_lang TEXT NOT NULL DEFAULT 'en',
                    text_size INTEGER NOT NULL DEFAULT 100 CHECK (text_size BETWEEN 100 AND 150),
                    high_contrast INTEGER NOT NULL DEFAULT 0 CHECK (high_contrast IN (0, 1)),
                    speech_speed REAL NOT NULL DEFAULT 0.9 CHECK (speech_speed BETWEEN 0.5 AND 1.5),
                    save_history INTEGER NOT NULL DEFAULT 1 CHECK (save_history IN (0, 1)),
                    onboarding_completed INTEGER NOT NULL DEFAULT 0 CHECK (onboarding_completed IN (0, 1)),
                    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
                )
                """
            )
            con.execute("INSERT OR IGNORE INTO preferences (id) VALUES (1)")

            con.execute(
                """
                CREATE TABLE IF NOT EXISTS history (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    source_text TEXT NOT NULL,
                    translated_text TEXT,
                    source_lang TEXT,
                    detected_lang TEXT,
                    detection_confidence REAL,
                    target_lang TEXT NOT NULL,
                    translation_status TEXT NOT NULL DEFAULT 'untranslated'
                        CHECK (translation_status IN ('translated', 'untranslated', 'failed')),
                    input_mode TEXT NOT NULL DEFAULT 'text'
                        CHECK (input_mode IN ('voice', 'text')),
                    provider TEXT,
                    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
                )
                """
            )
            self._migrate_history_columns(con)

            con.execute("CREATE INDEX IF NOT EXISTS idx_history_created_at ON history (id DESC)")
            con.execute("CREATE INDEX IF NOT EXISTS idx_history_target_lang ON history (target_lang)")

            con.execute(
                """
                CREATE TABLE IF NOT EXISTS conversations (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    title TEXT NOT NULL,
                    speaker_a_lang TEXT NOT NULL DEFAULT 'hi',
                    speaker_b_lang TEXT NOT NULL DEFAULT 'en',
                    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
                    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
                )
                """
            )
            con.execute(
                """
                CREATE TABLE IF NOT EXISTS conversation_turns (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
                    speaker TEXT NOT NULL CHECK (speaker IN ('a', 'b')),
                    source_text TEXT NOT NULL,
                    translated_text TEXT,
                    source_lang TEXT,
                    detected_lang TEXT,
                    detection_confidence REAL,
                    target_lang TEXT NOT NULL,
                    translation_status TEXT NOT NULL DEFAULT 'untranslated'
                        CHECK (translation_status IN ('translated', 'untranslated', 'failed')),
                    input_mode TEXT NOT NULL DEFAULT 'text'
                        CHECK (input_mode IN ('voice', 'text')),
                    provider TEXT,
                    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
                )
                """
            )
            con.execute(
                "CREATE INDEX IF NOT EXISTS idx_turns_conversation_id ON conversation_turns (conversation_id, id ASC)"
            )

    def _migrate_history_columns(self, con: sqlite3.Connection) -> None:
        existing = {
            row["name"]
            for row in con.execute("PRAGMA table_info(history)").fetchall()
        }
        for col_name, col_def in HISTORY_MIGRATIONS:
            if col_name not in existing:
                con.execute(f"ALTER TABLE history ADD COLUMN {col_name} {col_def}")

    def ping(self) -> bool:
        try:
            with self.connect() as con:
                con.execute("SELECT 1").fetchone()
            return True
        except sqlite3.Error:
            return False
