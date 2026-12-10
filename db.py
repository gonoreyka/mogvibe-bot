from __future__ import annotations

import os
import sqlite3
from pathlib import Path

DB_PATH = Path(os.getenv("DB_PATH", "mogvibe.db"))


def _connect() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, timeout=10.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL;")
    conn.execute("PRAGMA foreign_keys=ON;")
    return conn


def init_db() -> None:
    with _connect() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                user_id INTEGER PRIMARY KEY,
                username TEXT,
                name TEXT,
                age INTEGER,
                gender TEXT,
                look_for TEXT,
                goal TEXT,
                city TEXT,
                bio TEXT,
                photo_id TEXT,
                coins INTEGER DEFAULT 0,
                is_active INTEGER DEFAULT 1,
                boost_until TEXT,
                last_seen TEXT DEFAULT CURRENT_TIMESTAMP,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS likes (
                from_id INTEGER NOT NULL,
                to_id INTEGER NOT NULL,
                is_like INTEGER NOT NULL,
                message TEXT,
                is_superlike INTEGER DEFAULT 0,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (from_id, to_id)
            );

            CREATE TABLE IF NOT EXISTS matches (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user1_id INTEGER NOT NULL,
                user2_id INTEGER NOT NULL,
                user1_shared INTEGER DEFAULT 0,
                user2_shared INTEGER DEFAULT 0,
                source TEXT DEFAULT 'swipe',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                UNIQUE (user1_id, user2_id)
            );

            CREATE TABLE IF NOT EXISTS active_chats (
                user_id INTEGER PRIMARY KEY,
                partner_id INTEGER NOT NULL
            );

            CREATE TABLE IF NOT EXISTS reports (
                from_id INTEGER NOT NULL,
                to_id INTEGER NOT NULL,
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (from_id, to_id)
            );

            CREATE TABLE IF NOT EXISTS blind_queue (
                user_id INTEGER PRIMARY KEY,
                topic TEXT DEFAULT 'all',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS blind_sessions (
                user1_id INTEGER NOT NULL,
                user2_id INTEGER NOT NULL,
                user1_reveal INTEGER DEFAULT 0,
                user2_reveal INTEGER DEFAULT 0,
                revealed INTEGER DEFAULT 0,
                topic TEXT DEFAULT 'all',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (user1_id, user2_id)
            );

            CREATE TABLE IF NOT EXISTS payments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                charge_id TEXT NOT NULL UNIQUE,
                payload TEXT NOT NULL,
                amount INTEGER NOT NULL,
                currency TEXT NOT NULL DEFAULT 'XTR',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                event_name TEXT NOT NULL,
                meta TEXT DEFAULT '',
                created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );

            CREATE TABLE IF NOT EXISTS fsm_states (
                key TEXT PRIMARY KEY,
                state TEXT,
                data TEXT DEFAULT '{}',
                updated_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            """
        )
        for col_sql in (
            "ALTER TABLE users ADD COLUMN zodiac TEXT DEFAULT ''",
            "ALTER TABLE users ADD COLUMN height TEXT DEFAULT ''",
            "ALTER TABLE users ADD COLUMN body_type TEXT DEFAULT ''",
            "ALTER TABLE users ADD COLUMN habits TEXT DEFAULT ''",
            "ALTER TABLE users ADD COLUMN occupation TEXT DEFAULT ''",
            "ALTER TABLE users ADD COLUMN is_verified INTEGER DEFAULT 0",
            "ALTER TABLE users ADD COLUMN is_blocked INTEGER DEFAULT 0",
            "ALTER TABLE users ADD COLUMN referred_by INTEGER",
            "ALTER TABLE users ADD COLUMN bonus_swipes INTEGER DEFAULT 0",
            "ALTER TABLE users ADD COLUMN referral_count INTEGER DEFAULT 0",
            "ALTER TABLE users ADD COLUMN min_age INTEGER DEFAULT 16",
            "ALTER TABLE users ADD COLUMN max_age INTEGER DEFAULT 99",
            "ALTER TABLE users ADD COLUMN city_only INTEGER DEFAULT 0",
            "ALTER TABLE users ADD COLUMN streak_days INTEGER DEFAULT 0",
            "ALTER TABLE users ADD COLUMN last_active_date TEXT DEFAULT ''",
            # v2 unified columns shared with MogVibe Mini App
            "ALTER TABLE users ADD COLUMN height_cm INTEGER DEFAULT 0",
            "ALTER TABLE users ADD COLUMN weight_kg INTEGER DEFAULT 0",
            "ALTER TABLE users ADD COLUMN smoking TEXT DEFAULT ''",
            "ALTER TABLE users ADD COLUMN drinking TEXT DEFAULT ''",
            "ALTER TABLE users ADD COLUMN topic TEXT DEFAULT 'romance'",
            "ALTER TABLE users ADD COLUMN interests_json TEXT DEFAULT '[]'",
            "ALTER TABLE users ADD COLUMN photos_json TEXT DEFAULT '[]'",
            "ALTER TABLE users ADD COLUMN is_incognito INTEGER DEFAULT 0",
            "ALTER TABLE users ADD COLUMN likes_count INTEGER DEFAULT 0",
            "ALTER TABLE users ADD COLUMN subscription_tier TEXT DEFAULT 'free'",
            "ALTER TABLE users ADD COLUMN subscription_until TEXT",
            "ALTER TABLE users ADD COLUMN superlikes_left INTEGER DEFAULT 1",
            "ALTER TABLE users ADD COLUMN boosts_left INTEGER DEFAULT 0",
            "ALTER TABLE users ADD COLUMN rewinds_left INTEGER DEFAULT 1",
            "ALTER TABLE users ADD COLUMN likes_unlocked INTEGER DEFAULT 0",
            "ALTER TABLE users ADD COLUMN filter_topic TEXT DEFAULT 'all'",
            "ALTER TABLE users ADD COLUMN filter_min_height INTEGER DEFAULT 145",
            "ALTER TABLE users ADD COLUMN filter_max_height INTEGER DEFAULT 215",
            "ALTER TABLE users ADD COLUMN filter_min_weight INTEGER DEFAULT 40",
            "ALTER TABLE users ADD COLUMN filter_max_weight INTEGER DEFAULT 130",
            "ALTER TABLE users ADD COLUMN filter_zodiac TEXT DEFAULT ''",
            "ALTER TABLE users ADD COLUMN filter_smoking TEXT DEFAULT ''",
            "ALTER TABLE users ADD COLUMN filter_drinking TEXT DEFAULT ''",
            "ALTER TABLE users ADD COLUMN filter_verified_only INTEGER DEFAULT 0",
            "ALTER TABLE likes ADD COLUMN is_superlike INTEGER DEFAULT 0",
            "ALTER TABLE matches ADD COLUMN source TEXT DEFAULT 'swipe'",
            "ALTER TABLE blind_queue ADD COLUMN topic TEXT DEFAULT 'all'",
            "ALTER TABLE blind_sessions ADD COLUMN topic TEXT DEFAULT 'all'",
        ):
            try:
                conn.execute(col_sql)
            except sqlite3.OperationalError:
                pass
        conn.executescript(
            """
            CREATE INDEX IF NOT EXISTS idx_users_feed ON users(is_active, is_blocked, gender, goal, age);
            CREATE INDEX IF NOT EXISTS idx_users_likes_rank ON users(likes_count DESC);
            CREATE INDEX IF NOT EXISTS idx_likes_to ON likes(to_id, is_like);
            CREATE INDEX IF NOT EXISTS idx_likes_from_date ON likes(from_id, created_at);
            CREATE INDEX IF NOT EXISTS idx_events_name ON events(event_name, created_at);
            """
        )


def upsert_user(
    user_id: int,
    username: str | None,
    name: str,
    age: int,
    gender: str,
    look_for: str,
    goal: str,
    city: str,
    bio: str,
    photo_id: str,
    topic: str = "romance",
) -> None:
    with _connect() as conn:
        conn.execute(
            """
            INSERT INTO users (user_id, username, name, age, gender, look_for, goal, city, bio, photo_id, topic, is_active, is_blocked, last_seen)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 0, CURRENT_TIMESTAMP)
            ON CONFLICT(user_id) DO UPDATE SET
                username=excluded.username,
                name=excluded.name,
                age=excluded.age,
                gender=excluded.gender,
                look_for=excluded.look_for,
                goal=excluded.goal,
                city=excluded.city,
                bio=excluded.bio,
                photo_id=excluded.photo_id,
                topic=excluded.topic,
                is_active=1,
                is_blocked=0,
                last_seen=CURRENT_TIMESTAMP
            """,
            (user_id, username, name, age, gender, look_for, goal, city, bio, photo_id, topic),
        )


def get_user(user_id: int) -> sqlite3.Row | None:
    with _connect() as conn:
        return conn.execute("SELECT * FROM users WHERE user_id = ?", (user_id,)).fetchone()


def get_next_candidate(user_id: int) -> sqlite3.Row | None:
    me = get_user(user_id)
    if not me:
        return None
    min_age = me["min_age"] if me["min_age"] is not None else 16
    max_age = me["max_age"] if me["max_age"] is not None else 99
    min_h = me["filter_min_height"] if me["filter_min_height"] is not None else 120
    max_h = me["filter_max_height"] if me["filter_max_height"] is not None else 230
    min_w = me["filter_min_weight"] if me["filter_min_weight"] is not None else 35
    max_w = me["filter_max_weight"] if me["filter_max_weight"] is not None else 180
    f_topic = me["filter_topic"] or "all"
    f_zodiac = me["filter_zodiac"] or ""
    f_smoking = me["filter_smoking"] or ""
    f_drinking = me["filter_drinking"] or ""
    f_verified = bool(me["filter_verified_only"])

    with _connect() as conn:
        query = """
            SELECT * FROM users
            WHERE user_id != ?
              AND is_active = 1
              AND COALESCE(is_blocked, 0) = 0
              AND COALESCE(is_incognito, 0) = 0
              AND age BETWEEN ? AND ?
              AND user_id NOT IN (SELECT to_id FROM likes WHERE from_id = ?)
        """
        params: list = [user_id, min_age, max_age, user_id]
        if me["look_for"] != "all":
            query += " AND gender = ?"
            params.append(me["look_for"])
        if me["goal"] != "any":
            query += " AND (goal = ? OR goal = 'any')"
            params.append(me["goal"])
        if me["city_only"] and me["city"]:
            query += " AND lower(city) = lower(?)"
            params.append(me["city"])
        if f_topic and f_topic != "all":
            query += " AND topic = ?"
            params.append(f_topic)
        if min_h > 145 or max_h < 215:
            query += " AND (height_cm = 0 OR (height_cm BETWEEN ? AND ?))"
            params.extend([min_h, max_h])
        if min_w > 40 or max_w < 130:
            query += " AND (weight_kg = 0 OR (weight_kg BETWEEN ? AND ?))"
            params.extend([min_w, max_w])
        if f_zodiac:
            query += " AND zodiac = ?"
            params.append(f_zodiac)
        if f_smoking:
            query += " AND smoking = ?"
            params.append(f_smoking)
        if f_drinking:
            query += " AND drinking = ?"
            params.append(f_drinking)
        if f_verified:
            query += " AND is_verified = 1"

        query += """
            ORDER BY
                (boost_until IS NOT NULL AND boost_until > CURRENT_TIMESTAMP) DESC,
                CASE subscription_tier WHEN 'premium' THEN 3 WHEN 'plus' THEN 2 WHEN 'lite' THEN 1 ELSE 0 END DESC,
                COALESCE(likes_count, 0) DESC,
                last_seen DESC
            LIMIT 1
        """
        return conn.execute(query, params).fetchone()


def save_like(
    from_id: int,
    to_id: int,
    is_like: bool,
    message: str | None = None,
    is_superlike: bool = False,
    source: str = "swipe",
) -> bool:
    """Returns True if it's a mutual match."""
    with _connect() as conn:
        prev = conn.execute(
            "SELECT is_like FROM likes WHERE from_id = ? AND to_id = ?",
            (from_id, to_id),
        ).fetchone()
        was_like = bool(prev and prev["is_like"])

        conn.execute(
            """
            INSERT INTO likes (from_id, to_id, is_like, message, is_superlike)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(from_id, to_id) DO UPDATE SET
                is_like=excluded.is_like,
                message=excluded.message,
                is_superlike=excluded.is_superlike
            """,
            (from_id, to_id, 1 if is_like else 0, message, 1 if is_superlike else 0),
        )
        if is_like and not was_like:
            conn.execute(
                "UPDATE users SET likes_count = COALESCE(likes_count, 0) + 1 WHERE user_id = ?",
                (to_id,),
            )
        if not is_like:
            return False
        mutual = conn.execute(
            "SELECT 1 FROM likes WHERE from_id = ? AND to_id = ? AND is_like = 1",
            (to_id, from_id),
        ).fetchone()
        if mutual:
            u1, u2 = sorted((from_id, to_id))
            conn.execute(
                "INSERT OR IGNORE INTO matches (user1_id, user2_id, source) VALUES (?, ?, ?)",
                (u1, u2, source),
            )
            return True
        return False


def get_incoming_likes(user_id: int) -> list[sqlite3.Row]:
    with _connect() as conn:
        return conn.execute(
            """
            SELECT u.*, l.message, l.is_superlike FROM likes l
            JOIN users u ON u.user_id = l.from_id
            WHERE l.to_id = ? AND l.is_like = 1
              AND l.from_id NOT IN (SELECT to_id FROM likes WHERE from_id = ?)
            ORDER BY l.is_superlike DESC, l.created_at DESC LIMIT 25
            """,
            (user_id, user_id),
        ).fetchall()


def get_leaderboard(limit: int = 10) -> list[sqlite3.Row]:
    with _connect() as conn:
        return conn.execute(
            """
            SELECT * FROM users
            WHERE is_active = 1 AND COALESCE(is_blocked, 0) = 0
            ORDER BY COALESCE(likes_count, 0) DESC, last_seen DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()


def activate_subscription(user_id: int, tier: str, days: int = 30) -> None:
    superlikes = 99 if tier == "premium" else 5 if tier == "plus" else 2 if tier == "lite" else 1
    boosts = 3 if tier == "premium" else 1 if tier == "plus" else 0
    rewinds = 99 if tier == "premium" else 10 if tier == "plus" else 3 if tier == "lite" else 1
    unlock_likes = 1 if tier in {"lite", "plus", "premium"} else 0
    with _connect() as conn:
        conn.execute(
            """
            UPDATE users SET
                subscription_tier = ?,
                subscription_until = datetime('now', ?),
                superlikes_left = MAX(COALESCE(superlikes_left, 0), ?),
                boosts_left = COALESCE(boosts_left, 0) + ?,
                rewinds_left = MAX(COALESCE(rewinds_left, 0), ?),
                likes_unlocked = MAX(COALESCE(likes_unlocked, 0), ?)
            WHERE user_id = ?
            """,
            (tier, f"+{days} days", superlikes, boosts, rewinds, unlock_likes, user_id),
        )


def add_superlikes(user_id: int, count: int = 5) -> None:
    with _connect() as conn:
        conn.execute(
            "UPDATE users SET superlikes_left = COALESCE(superlikes_left, 0) + ? WHERE user_id = ?",
            (count, user_id),
        )


def consume_superlike(user_id: int) -> bool:
    u = get_user(user_id)
    if not u:
        return False
    if u["subscription_tier"] == "premium":
        return True
    if (u["superlikes_left"] or 0) <= 0:
        return False
    with _connect() as conn:
        conn.execute(
            "UPDATE users SET superlikes_left = MAX(0, COALESCE(superlikes_left, 0) - 1) WHERE user_id = ?",
            (user_id,),
        )
    return True


def toggle_incognito(user_id: int) -> bool:
    with _connect() as conn:
        row = conn.execute("SELECT is_incognito FROM users WHERE user_id = ?", (user_id,)).fetchone()
        next_val = 0 if (row and row["is_incognito"]) else 1
        conn.execute("UPDATE users SET is_incognito = ? WHERE user_id = ?", (next_val, user_id))
        return bool(next_val)


def set_active_chat(user_id: int, partner_id: int | None) -> None:
    with _connect() as conn:
        if partner_id is None:
            conn.execute("DELETE FROM active_chats WHERE user_id = ?", (user_id,))
        else:
            conn.execute(
                "INSERT INTO active_chats (user_id, partner_id) VALUES (?, ?) "
                "ON CONFLICT(user_id) DO UPDATE SET partner_id = excluded.partner_id",
                (user_id, partner_id),
            )


def get_active_chat(user_id: int) -> int | None:
    with _connect() as conn:
        row = conn.execute(
            "SELECT partner_id FROM active_chats WHERE user_id = ?", (user_id,)
        ).fetchone()
        return row["partner_id"] if row else None


def end_chat_pair(user_id: int) -> int | None:
    with _connect() as conn:
        row = conn.execute(
            "SELECT partner_id FROM active_chats WHERE user_id = ?", (user_id,)
        ).fetchone()
        if not row:
            return None
        partner_id = row["partner_id"]
        conn.execute("DELETE FROM active_chats WHERE user_id = ?", (user_id,))
        conn.execute(
            "DELETE FROM active_chats WHERE user_id = ? AND partner_id = ?",
            (partner_id, user_id),
        )
        u1, u2 = sorted((user_id, partner_id))
        conn.execute(
            "DELETE FROM blind_sessions WHERE user1_id = ? AND user2_id = ?",
            (u1, u2),
        )
        return partner_id


def share_contact(user_id: int, partner_id: int) -> bool:
    """Marks contact as shared by user_id. Returns True if BOTH shared."""
    u1, u2 = sorted((user_id, partner_id))
    col = "user1_shared" if user_id == u1 else "user2_shared"
    with _connect() as conn:
        conn.execute(
            f"UPDATE matches SET {col} = 1 WHERE user1_id = ? AND user2_id = ?",
            (u1, u2),
        )
        row = conn.execute(
            "SELECT user1_shared, user2_shared FROM matches WHERE user1_id = ? AND user2_id = ?",
            (u1, u2),
        ).fetchone()
        return bool(row and row["user1_shared"] and row["user2_shared"])


def activate_boost(user_id: int, hours: int = 24) -> None:
    with _connect() as conn:
        conn.execute(
            "UPDATE users SET boost_until = datetime('now', ?) WHERE user_id = ?",
            (f"+{hours} hours", user_id),
        )


def get_matches(user_id: int) -> list[sqlite3.Row]:
    with _connect() as conn:
        return conn.execute(
            """
            SELECT u.* FROM matches m
            JOIN users u ON u.user_id = CASE
                WHEN m.user1_id = ? THEN m.user2_id
                ELSE m.user1_id
            END
            WHERE m.user1_id = ? OR m.user2_id = ?
            ORDER BY m.created_at DESC LIMIT 20
            """,
            (user_id, user_id, user_id),
        ).fetchall()


def toggle_active(user_id: int) -> bool:
    with _connect() as conn:
        row = conn.execute("SELECT is_active FROM users WHERE user_id = ?", (user_id,)).fetchone()
        new_val = 0 if (row and row["is_active"]) else 1
        conn.execute("UPDATE users SET is_active = ? WHERE user_id = ?", (new_val, user_id))
        return bool(new_val)


def report_user(from_id: int, to_id: int) -> None:
    with _connect() as conn:
        conn.execute(
            "INSERT OR IGNORE INTO reports (from_id, to_id) VALUES (?, ?)",
            (from_id, to_id),
        )
        conn.execute(
            "INSERT OR IGNORE INTO likes (from_id, to_id, is_like) VALUES (?, ?, 0)",
            (from_id, to_id),
        )


def count_today_swipes(user_id: int) -> int:
    with _connect() as conn:
        row = conn.execute(
            "SELECT COUNT(*) AS c FROM likes WHERE from_id = ? AND date(created_at) = date('now')",
            (user_id,),
        ).fetchone()
        return row["c"] if row else 0


def find_or_queue_blind(user_id: int, topic: str = "all") -> int | None:
    """Pairs user_id with someone in blind_queue (preferring matching topic), or queues user_id."""
    with _connect() as conn:
        other = None
        if topic != "all":
            other = conn.execute(
                "SELECT user_id FROM blind_queue WHERE user_id != ? AND (topic = ? OR topic = 'all') ORDER BY created_at ASC LIMIT 1",
                (user_id, topic),
            ).fetchone()
        if not other:
            other = conn.execute(
                "SELECT user_id FROM blind_queue WHERE user_id != ? ORDER BY created_at ASC LIMIT 1",
                (user_id,),
            ).fetchone()
        if other:
            partner_id = other["user_id"]
            conn.execute("DELETE FROM blind_queue WHERE user_id IN (?, ?)", (user_id, partner_id))
            return partner_id
        conn.execute(
            "INSERT INTO blind_queue (user_id, topic) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET topic=excluded.topic",
            (user_id, topic),
        )
        return None


def leave_blind_queue(user_id: int) -> bool:
    with _connect() as conn:
        cur = conn.execute("DELETE FROM blind_queue WHERE user_id = ?", (user_id,))
        return cur.rowcount > 0


def start_blind_session(u_a: int, u_b: int, topic: str = "all") -> None:
    u1, u2 = sorted((u_a, u_b))
    with _connect() as conn:
        conn.execute(
            """
            INSERT INTO blind_sessions (user1_id, user2_id, user1_reveal, user2_reveal, revealed, topic)
            VALUES (?, ?, 0, 0, 0, ?)
            ON CONFLICT(user1_id, user2_id) DO UPDATE SET
                user1_reveal = 0,
                user2_reveal = 0,
                revealed = 0,
                topic = excluded.topic,
                created_at = CURRENT_TIMESTAMP
            """,
            (u1, u2, topic),
        )
        conn.execute(
            "INSERT INTO active_chats (user_id, partner_id) VALUES (?, ?) "
            "ON CONFLICT(user_id) DO UPDATE SET partner_id = excluded.partner_id",
            (u_a, u_b),
        )
        conn.execute(
            "INSERT INTO active_chats (user_id, partner_id) VALUES (?, ?) "
            "ON CONFLICT(user_id) DO UPDATE SET partner_id = excluded.partner_id",
            (u_b, u_a),
        )


def is_blind_session(u_a: int, u_b: int) -> bool:
    u1, u2 = sorted((u_a, u_b))
    with _connect() as conn:
        row = conn.execute(
            "SELECT 1 FROM blind_sessions WHERE user1_id = ? AND user2_id = ? AND revealed = 0",
            (u1, u2),
        ).fetchone()
        return row is not None


def request_blind_reveal(user_id: int, partner_id: int) -> str:
    """Marks caller ready to reveal. Returns 'already', 'both', 'waiting', or 'none'."""
    u1, u2 = sorted((user_id, partner_id))
    col = "user1_reveal" if user_id == u1 else "user2_reveal"
    with _connect() as conn:
        row = conn.execute(
            "SELECT user1_reveal, user2_reveal, revealed FROM blind_sessions WHERE user1_id = ? AND user2_id = ?",
            (u1, u2),
        ).fetchone()
        if not row:
            return "none"
        if row["revealed"]:
            return "already"
        conn.execute(
            f"UPDATE blind_sessions SET {col} = 1 WHERE user1_id = ? AND user2_id = ?",
            (u1, u2),
        )
        updated = conn.execute(
            "SELECT user1_reveal, user2_reveal FROM blind_sessions WHERE user1_id = ? AND user2_id = ?",
            (u1, u2),
        ).fetchone()
        if updated and updated["user1_reveal"] and updated["user2_reveal"]:
            conn.execute(
                "UPDATE blind_sessions SET revealed = 1 WHERE user1_id = ? AND user2_id = ?",
                (u1, u2),
            )
            return "both"
        return "waiting"


def undo_last_skip(user_id: int) -> int | None:
    with _connect() as conn:
        row = conn.execute(
            "SELECT to_id FROM likes WHERE from_id = ? AND is_like = 0 ORDER BY created_at DESC LIMIT 1",
            (user_id,),
        ).fetchone()
        if not row:
            return None
        conn.execute("DELETE FROM likes WHERE from_id = ? AND to_id = ?", (user_id, row["to_id"]))
        return row["to_id"]


def set_zodiac(user_id: int, zodiac: str) -> None:
    with _connect() as conn:
        conn.execute("UPDATE users SET zodiac = ? WHERE user_id = ?", (zodiac, user_id))


def set_body_info(user_id: int, height: str, body_type: str, weight_kg: int | None = None) -> None:
    digits = "".join(ch for ch in height if ch.isdigit())
    h_cm = int(digits) if digits else 0
    with _connect() as conn:
        if weight_kg is not None:
            conn.execute(
                "UPDATE users SET height = ?, height_cm = ?, weight_kg = ?, body_type = ? WHERE user_id = ?",
                (height, h_cm, weight_kg, body_type, user_id),
            )
        else:
            conn.execute(
                "UPDATE users SET height = ?, height_cm = ?, body_type = ? WHERE user_id = ?",
                (height, h_cm, body_type, user_id),
            )


def set_habits(user_id: int, habits: str, smoking: str | None = None, drinking: str | None = None) -> None:
    with _connect() as conn:
        conn.execute(
            "UPDATE users SET habits = ?, smoking = COALESCE(?, smoking), drinking = COALESCE(?, drinking) WHERE user_id = ?",
            (habits, smoking, drinking, user_id),
        )


def set_occupation(user_id: int, occupation: str) -> None:
    with _connect() as conn:
        conn.execute("UPDATE users SET occupation = ? WHERE user_id = ?", (occupation, user_id))


def set_verified(user_id: int, verified: bool = True) -> None:
    with _connect() as conn:
        conn.execute("UPDATE users SET is_verified = ? WHERE user_id = ?", (1 if verified else 0, user_id))


def delete_match(user_id: int, partner_id: int) -> None:
    u1, u2 = sorted((user_id, partner_id))
    with _connect() as conn:
        conn.execute("DELETE FROM matches WHERE user1_id = ? AND user2_id = ?", (u1, u2))
        conn.execute("DELETE FROM active_chats WHERE user_id IN (?, ?)", (user_id, partner_id))


def get_swipe_limit(user_id: int, base_limit: int = 30) -> int:
    with _connect() as conn:
        row = conn.execute(
            "SELECT bonus_swipes, subscription_tier, likes_count FROM users WHERE user_id = ?",
            (user_id,),
        ).fetchone()
        if not row:
            return base_limit
        tier = row["subscription_tier"] or "free"
        if tier in {"plus", "premium"}:
            return 9999
        base = 100 if tier == "lite" else base_limit
        likes_cnt = row["likes_count"] or 0
        rank_bonus = 10 if likes_cnt >= 30 else 5 if likes_cnt >= 10 else 0
        bonus = row["bonus_swipes"] or 0
        return base + bonus + rank_bonus


def mark_blocked(user_id: int, blocked: bool = True) -> None:
    with _connect() as conn:
        if blocked:
            conn.execute(
                "UPDATE users SET is_blocked = 1, is_active = 0 WHERE user_id = ?",
                (user_id,),
            )
        else:
            conn.execute("UPDATE users SET is_blocked = 0 WHERE user_id = ?", (user_id,))


def record_payment(
    user_id: int, charge_id: str, payload: str, amount: int, currency: str = "XTR"
) -> bool:
    """Idempotently records payment by charge_id. Returns True if newly inserted."""
    with _connect() as conn:
        cur = conn.execute(
            """
            INSERT OR IGNORE INTO payments (user_id, charge_id, payload, amount, currency)
            VALUES (?, ?, ?, ?, ?)
            """,
            (user_id, charge_id, payload, amount, currency),
        )
        return cur.rowcount == 1


def log_event(user_id: int, event_name: str, meta: str = "") -> None:
    with _connect() as conn:
        conn.execute(
            "INSERT INTO events (user_id, event_name, meta) VALUES (?, ?, ?)",
            (user_id, event_name, meta),
        )


def apply_referral(new_user_id: int, referrer_id: int) -> bool:
    """Applies referral bonus (+10 swipes to both) once. Prevents self-referral."""
    if new_user_id == referrer_id:
        return False
    with _connect() as conn:
        ref = conn.execute(
            "SELECT user_id FROM users WHERE user_id = ?", (referrer_id,)
        ).fetchone()
        me = conn.execute(
            "SELECT referred_by FROM users WHERE user_id = ?", (new_user_id,)
        ).fetchone()
        if not ref or not me or me["referred_by"] is not None:
            return False
        conn.execute(
            "UPDATE users SET referred_by = ?, bonus_swipes = COALESCE(bonus_swipes, 0) + 10 WHERE user_id = ?",
            (referrer_id, new_user_id),
        )
        conn.execute(
            "UPDATE users SET bonus_swipes = COALESCE(bonus_swipes, 0) + 10, referral_count = COALESCE(referral_count, 0) + 1 WHERE user_id = ?",
            (referrer_id,),
        )
        return True


def update_filters(
    user_id: int,
    min_age: int | None = None,
    max_age: int | None = None,
    city_only: bool | None = None,
    topic: str | None = None,
    min_height: int | None = None,
    max_height: int | None = None,
    min_weight: int | None = None,
    max_weight: int | None = None,
    zodiac: str | None = None,
    smoking: str | None = None,
    drinking: str | None = None,
    verified_only: bool | None = None,
) -> None:
    with _connect() as conn:
        if min_age is not None and max_age is not None:
            conn.execute(
                "UPDATE users SET min_age = ?, max_age = ? WHERE user_id = ?",
                (min_age, max_age, user_id),
            )
        if city_only is not None:
            conn.execute(
                "UPDATE users SET city_only = ? WHERE user_id = ?",
                (1 if city_only else 0, user_id),
            )
        if topic is not None:
            conn.execute("UPDATE users SET filter_topic = ? WHERE user_id = ?", (topic, user_id))
        if min_height is not None and max_height is not None:
            conn.execute(
                "UPDATE users SET filter_min_height = ?, filter_max_height = ? WHERE user_id = ?",
                (min_height, max_height, user_id),
            )
        if min_weight is not None and max_weight is not None:
            conn.execute(
                "UPDATE users SET filter_min_weight = ?, filter_max_weight = ? WHERE user_id = ?",
                (min_weight, max_weight, user_id),
            )
        if zodiac is not None:
            conn.execute("UPDATE users SET filter_zodiac = ? WHERE user_id = ?", (zodiac, user_id))
        if smoking is not None:
            conn.execute("UPDATE users SET filter_smoking = ? WHERE user_id = ?", (smoking, user_id))
        if drinking is not None:
            conn.execute("UPDATE users SET filter_drinking = ? WHERE user_id = ?", (drinking, user_id))
        if verified_only is not None:
            conn.execute(
                "UPDATE users SET filter_verified_only = ? WHERE user_id = ?",
                (1 if verified_only else 0, user_id),
            )


_ALLOWED_USER_FIELDS = {"bio", "city", "photo_id", "goal", "look_for", "name", "topic"}


def update_user_field(user_id: int, field: str, value: str) -> None:
    if field not in _ALLOWED_USER_FIELDS:
        raise ValueError(f"Unsupported field: {field}")
    with _connect() as conn:
        conn.execute(
            f"UPDATE users SET {field} = ?, last_seen = CURRENT_TIMESTAMP WHERE user_id = ?",
            (value, user_id),
        )


def touch_streak(user_id: int) -> tuple[int, str | None]:
    """Updates daily streak and returns (streak_days, reward_type_or_None)."""
    with _connect() as conn:
        row = conn.execute(
            "SELECT streak_days, last_active_date, date('now') AS today, date('now', '-1 day') AS yesterday FROM users WHERE user_id = ?",
            (user_id,),
        ).fetchone()
        if not row:
            return 0, None
        today = row["today"]
        yesterday = row["yesterday"]
        last_date = row["last_active_date"] or ""
        current_streak = row["streak_days"] or 0
        if last_date == today:
            return current_streak, None
        new_streak = (current_streak + 1) if last_date == yesterday else 1
        reward: str | None = None
        if new_streak == 3:
            conn.execute(
                "UPDATE users SET streak_days = ?, last_active_date = ?, last_seen = CURRENT_TIMESTAMP, bonus_swipes = COALESCE(bonus_swipes, 0) + 10 WHERE user_id = ?",
                (new_streak, today, user_id),
            )
            reward = "swipes"
        elif new_streak % 7 == 0:
            conn.execute(
                "UPDATE users SET streak_days = ?, last_active_date = ?, last_seen = CURRENT_TIMESTAMP, boost_until = datetime('now', '+6 hours') WHERE user_id = ?",
                (new_streak, today, user_id),
            )
            reward = "boost"
        else:
            conn.execute(
                "UPDATE users SET streak_days = ?, last_active_date = ?, last_seen = CURRENT_TIMESTAMP WHERE user_id = ?",
                (new_streak, today, user_id),
            )
        return new_streak, reward


def get_user_stats(user_id: int) -> dict:
    with _connect() as conn:
        swipes = conn.execute("SELECT COUNT(*) AS c FROM likes WHERE from_id = ?", (user_id,)).fetchone()["c"]
        likes_in = conn.execute("SELECT COUNT(*) AS c FROM likes WHERE to_id = ? AND is_like = 1", (user_id,)).fetchone()["c"]
        matches = conn.execute("SELECT COUNT(*) AS c FROM matches WHERE user1_id = ? OR user2_id = ?", (user_id, user_id)).fetchone()["c"]
        today = count_today_swipes(user_id)
        u = conn.execute(
            "SELECT bonus_swipes, streak_days, referral_count, likes_count, subscription_tier FROM users WHERE user_id = ?",
            (user_id,),
        ).fetchone()
        bonus = u["bonus_swipes"] if u and u["bonus_swipes"] else 0
        streak = u["streak_days"] if u and u["streak_days"] else 0
        referrals = u["referral_count"] if u and u["referral_count"] else 0
        total_likes = max(likes_in, (u["likes_count"] or 0) if u else 0)
        tier = (u["subscription_tier"] or "free") if u else "free"
        return {
            "swipes": swipes,
            "likes_in": total_likes,
            "matches": matches,
            "today": today,
            "limit": get_swipe_limit(user_id),
            "bonus_swipes": bonus,
            "streak": streak,
            "referrals": referrals,
            "tier": tier,
        }
