"""Two-person conversation management and turn persistence service."""
from ..db import Database
from ..errors import NotFoundError
from ..languages import get_language
from ..models import ConversationCreateIn, ConversationTurnIn, ConversationUpdateIn


def _default_title(speaker_a_lang: str, speaker_b_lang: str) -> str:
    a = get_language(speaker_a_lang)
    b = get_language(speaker_b_lang)
    return f"{a.name if a else speaker_a_lang} & {b.name if b else speaker_b_lang}"


class ConversationsService:
    def __init__(self, db: Database) -> None:
        self._db = db

    def list_conversations(self, limit: int = 50) -> dict:
        with self._db.connect() as con:
            rows = con.execute(
                """
                SELECT
                    c.*,
                    COUNT(t.id) AS turn_count,
                    (
                        SELECT t2.source_text
                        FROM conversation_turns t2
                        WHERE t2.conversation_id = c.id
                        ORDER BY t2.id DESC
                        LIMIT 1
                    ) AS last_message
                FROM conversations c
                LEFT JOIN conversation_turns t ON t.conversation_id = c.id
                GROUP BY c.id
                ORDER BY c.updated_at DESC, c.id DESC
                LIMIT ?
                """,
                (limit,),
            ).fetchall()
        return {"items": [dict(r) for r in rows]}

    def create(self, payload: ConversationCreateIn) -> dict:
        title = (
            payload.title.strip()
            if payload.title and payload.title.strip()
            else _default_title(payload.speaker_a_lang, payload.speaker_b_lang)
        )
        with self._db.connect() as con:
            cur = con.execute(
                "INSERT INTO conversations (title, speaker_a_lang, speaker_b_lang) VALUES (?, ?, ?)",
                (title, payload.speaker_a_lang, payload.speaker_b_lang),
            )
            row = con.execute("SELECT * FROM conversations WHERE id = ?", (cur.lastrowid,)).fetchone()
            result = dict(row)
            result["turn_count"] = 0
            result["last_message"] = None
            result["turns"] = []
            return result

    def get(self, conversation_id: int) -> dict:
        with self._db.connect() as con:
            row = con.execute("SELECT * FROM conversations WHERE id = ?", (conversation_id,)).fetchone()
            if row is None:
                raise NotFoundError("conversation_not_found", f"Conversation {conversation_id} was not found.")
            turns = con.execute(
                "SELECT * FROM conversation_turns WHERE conversation_id = ? ORDER BY id ASC",
                (conversation_id,),
            ).fetchall()
            result = dict(row)
            result["turns"] = [dict(t) for t in turns]
            result["turn_count"] = len(result["turns"])
            return result

    def update(self, conversation_id: int, patch: ConversationUpdateIn) -> dict:
        data = patch.model_dump(exclude_none=True)
        with self._db.connect() as con:
            existing = con.execute("SELECT id FROM conversations WHERE id = ?", (conversation_id,)).fetchone()
            if existing is None:
                raise NotFoundError("conversation_not_found", f"Conversation {conversation_id} was not found.")
            if data:
                assignments = [f"{field} = ?" for field in data]
                assignments.append("updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')")
                con.execute(
                    f"UPDATE conversations SET {', '.join(assignments)} WHERE id = ?",
                    [*data.values(), conversation_id],
                )
        return self.get(conversation_id)

    def add_turn(self, conversation_id: int, turn: ConversationTurnIn) -> dict:
        with self._db.connect() as con:
            existing = con.execute("SELECT id FROM conversations WHERE id = ?", (conversation_id,)).fetchone()
            if existing is None:
                raise NotFoundError("conversation_not_found", f"Conversation {conversation_id} was not found.")
            cur = con.execute(
                """
                INSERT INTO conversation_turns (
                    conversation_id, speaker, source_text, translated_text,
                    source_lang, detected_lang, detection_confidence,
                    target_lang, translation_status, input_mode, provider
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    conversation_id,
                    turn.speaker,
                    turn.source_text,
                    turn.translated_text,
                    turn.source_lang,
                    turn.detected_lang,
                    turn.detection_confidence,
                    turn.target_lang,
                    turn.translation_status,
                    turn.input_mode,
                    turn.provider,
                ),
            )
            con.execute(
                "UPDATE conversations SET updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now') WHERE id = ?",
                (conversation_id,),
            )
            row = con.execute("SELECT * FROM conversation_turns WHERE id = ?", (cur.lastrowid,)).fetchone()
            return dict(row)

    def delete_one(self, conversation_id: int) -> None:
        with self._db.connect() as con:
            cur = con.execute("DELETE FROM conversations WHERE id = ?", (conversation_id,))
            if cur.rowcount == 0:
                raise NotFoundError("conversation_not_found", f"Conversation {conversation_id} was not found.")

    def clear(self) -> None:
        with self._db.connect() as con:
            con.execute("DELETE FROM conversations")
