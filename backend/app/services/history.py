"""Translation history persistence, search, and deletion service."""
from ..db import Database
from ..errors import NotFoundError
from ..models import HistoryIn


def _row_to_dict(row) -> dict:
    return dict(row)


class HistoryService:
    def __init__(self, db: Database) -> None:
        self._db = db

    def list_entries(
        self,
        limit: int = 100,
        offset: int = 0,
        query: str | None = None,
        target_lang: str | None = None,
    ) -> dict:
        where_clauses: list[str] = []
        params: list[object] = []

        if query and query.strip():
            like = f"%{query.strip()}%"
            where_clauses.append("(source_text LIKE ? OR COALESCE(translated_text, '') LIKE ?)")
            params.extend([like, like])

        if target_lang and target_lang.strip():
            where_clauses.append("target_lang = ?")
            params.append(target_lang.strip().lower())

        where_sql = f"WHERE {' AND '.join(where_clauses)}" if where_clauses else ""

        with self._db.connect() as con:
            total = con.execute(
                f"SELECT COUNT(*) AS count FROM history {where_sql}",
                params,
            ).fetchone()["count"]
            rows = con.execute(
                f"SELECT * FROM history {where_sql} ORDER BY id DESC LIMIT ? OFFSET ?",
                [*params, limit, offset],
            ).fetchall()

        return {"items": [_row_to_dict(r) for r in rows], "total": int(total)}

    def add(self, entry: HistoryIn) -> dict:
        with self._db.connect() as con:
            cur = con.execute(
                """
                INSERT INTO history (
                    source_text, translated_text, source_lang, detected_lang,
                    detection_confidence, target_lang, translation_status,
                    input_mode, provider
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    entry.source_text,
                    entry.translated_text,
                    entry.source_lang,
                    entry.detected_lang,
                    entry.detection_confidence,
                    entry.target_lang,
                    entry.translation_status,
                    entry.input_mode,
                    entry.provider,
                ),
            )
            row = con.execute("SELECT * FROM history WHERE id = ?", (cur.lastrowid,)).fetchone()
            return _row_to_dict(row)

    def delete_one(self, entry_id: int) -> None:
        with self._db.connect() as con:
            cur = con.execute("DELETE FROM history WHERE id = ?", (entry_id,))
            if cur.rowcount == 0:
                raise NotFoundError("history_not_found", f"History entry {entry_id} was not found.")

    def clear(self) -> None:
        with self._db.connect() as con:
            con.execute("DELETE FROM history")
