"""Persisted user preferences service (single-profile local storage)."""
from ..db import Database
from ..models import PreferencesUpdateIn


def _row_to_dict(row) -> dict:
    return {
        "target_lang": row["target_lang"],
        "secondary_lang": row["secondary_lang"],
        "text_size": row["text_size"],
        "high_contrast": bool(row["high_contrast"]),
        "speech_speed": float(row["speech_speed"]),
        "save_history": bool(row["save_history"]),
        "onboarding_completed": bool(row["onboarding_completed"]),
        "updated_at": row["updated_at"],
    }


class PreferencesService:
    def __init__(self, db: Database) -> None:
        self._db = db

    def get(self) -> dict:
        with self._db.connect() as con:
            row = con.execute("SELECT * FROM preferences WHERE id = 1").fetchone()
            return _row_to_dict(row)

    def update(self, patch: PreferencesUpdateIn) -> dict:
        data = patch.model_dump(exclude_none=True)
        if not data:
            return self.get()

        assignments: list[str] = []
        values: list[object] = []
        for field, value in data.items():
            assignments.append(f"{field} = ?")
            values.append(int(value) if isinstance(value, bool) else value)
        assignments.append("updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')")

        with self._db.connect() as con:
            con.execute(
                f"UPDATE preferences SET {', '.join(assignments)} WHERE id = 1",
                values,
            )
            row = con.execute("SELECT * FROM preferences WHERE id = 1").fetchone()
            return _row_to_dict(row)
