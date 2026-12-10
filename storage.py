from __future__ import annotations

import json
from typing import Any, Mapping

from aiogram.fsm.state import State
from aiogram.fsm.storage.base import BaseStorage, StateType, StorageKey

import db


class SQLiteStorage(BaseStorage):
    """Persistent FSM storage backed by SQLite fsm_states table."""

    @staticmethod
    def _make_key(key: StorageKey) -> str:
        return f"{key.bot_id}:{key.chat_id}:{key.user_id}"

    async def set_state(self, key: StorageKey, state: StateType = None) -> None:
        raw_key = self._make_key(key)
        state_val = state.state if isinstance(state, State) else state
        with db._connect() as conn:
            conn.execute(
                """
                INSERT INTO fsm_states (key, state, data, updated_at)
                VALUES (?, ?, '{}', CURRENT_TIMESTAMP)
                ON CONFLICT(key) DO UPDATE SET
                    state = excluded.state,
                    updated_at = CURRENT_TIMESTAMP
                """,
                (raw_key, state_val),
            )

    async def get_state(self, key: StorageKey) -> str | None:
        raw_key = self._make_key(key)
        with db._connect() as conn:
            row = conn.execute(
                "SELECT state FROM fsm_states WHERE key = ?", (raw_key,)
            ).fetchone()
            return row["state"] if row else None

    async def set_data(self, key: StorageKey, data: Mapping[str, Any]) -> None:
        raw_key = self._make_key(key)
        payload = json.dumps(dict(data), ensure_ascii=False)
        with db._connect() as conn:
            conn.execute(
                """
                INSERT INTO fsm_states (key, state, data, updated_at)
                VALUES (?, NULL, ?, CURRENT_TIMESTAMP)
                ON CONFLICT(key) DO UPDATE SET
                    data = excluded.data,
                    updated_at = CURRENT_TIMESTAMP
                """,
                (raw_key, payload),
            )

    async def get_data(self, key: StorageKey) -> dict[str, Any]:
        raw_key = self._make_key(key)
        with db._connect() as conn:
            row = conn.execute(
                "SELECT data FROM fsm_states WHERE key = ?", (raw_key,)
            ).fetchone()
            if not row or not row["data"]:
                return {}
            try:
                parsed = json.loads(row["data"])
                return parsed if isinstance(parsed, dict) else {}
            except json.JSONDecodeError:
                return {}

    async def close(self) -> None:
        return None
