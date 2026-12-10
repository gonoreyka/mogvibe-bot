from __future__ import annotations

import asyncio
import hashlib
import html
import logging
from typing import Any, Awaitable, Callable

try:
    from aiogram import Bot
    from aiogram.exceptions import (
        TelegramBadRequest,
        TelegramForbiddenError,
        TelegramRetryAfter,
    )
    from aiogram.types import Message
except ImportError:  # Allows pure unit testing without aiogram installed
    Bot = Any  # type: ignore[misc, assignment]
    Message = Any  # type: ignore[misc, assignment]
    TelegramBadRequest = Exception  # type: ignore[misc, assignment]
    TelegramForbiddenError = Exception  # type: ignore[misc, assignment]
    TelegramRetryAfter = Exception  # type: ignore[misc, assignment]

import db

logger = logging.getLogger(__name__)

RANKS = [
    ("spark", "Искра", 0, "Стартовый статус в ленте"),
    ("sympathy", "Симпатия", 10, "+5 бонусных свайпов в день"),
    ("magnet", "Магнит", 30, "+10 свайпов/день и приоритет в городе"),
    ("charisma", "Харизма", 75, "+15% к частоте показов"),
    ("favorite", "Фаворит", 150, "Попадание в подборку «Топ дня»"),
    ("star", "Звезда", 350, "Золотой статус и +25% охватов"),
    ("icon", "Икона", 700, "Топ тематических комнат"),
    ("legend", "Легенда", 1500, "Элитный статус и 1 буст в неделю"),
]

TOPICS_MAP = {
    "all": "Все темы",
    "romance": "Романтика",
    "night_vibe": "Ночной вайб",
    "cinema_games": "Кино и игры",
    "creative": "Музыка и арт",
    "sport": "Спорт и ЗОЖ",
    "tech": "IT и стартапы",
    "travel": "Путешествия",
}

TIER_LABELS = {
    "free": "Free",
    "lite": "Lite",
    "plus": "Plus",
    "premium": "Premium Black",
}


def esc(value: object) -> str:
    """Escapes untrusted user text for Telegram HTML parse mode."""
    return html.escape(str(value or ""), quote=False)


def get_rank_by_likes(likes: int) -> tuple[str, str, int, str]:
    safe = max(0, int(likes or 0))
    current = RANKS[0]
    for r in RANKS:
        if safe >= r[2]:
            current = r
        else:
            break
    return current


def get_next_rank_progress(likes: int) -> dict[str, Any]:
    safe = max(0, int(likes or 0))
    current = get_rank_by_likes(safe)
    idx = next((i for i, r in enumerate(RANKS) if r[0] == current[0]), 0)
    nxt = RANKS[idx + 1] if idx + 1 < len(RANKS) else None
    if not nxt:
        return {"current": current, "next": None, "pct": 100, "bar": "▓" * 10, "remaining": 0}
    span = max(1, nxt[2] - current[2])
    pct = min(100, max(0, round((safe - current[2]) / span * 100)))
    filled = round(pct / 10)
    bar = "▓" * filled + "░" * (10 - filled)
    return {"current": current, "next": nxt, "pct": pct, "bar": bar, "remaining": max(0, nxt[2] - safe)}


async def _safe_send(
    chat_id: int,
    coro_factory: Callable[[], Awaitable[Message]],
) -> Message | None:
    for attempt in range(2):
        try:
            return await coro_factory()
        except TelegramForbiddenError:
            db.mark_blocked(chat_id, True)
            logger.info("User %s blocked the bot (403 Forbidden)", chat_id)
            return None
        except TelegramRetryAfter as e:
            if attempt == 0:
                delay = min(float(getattr(e, "retry_after", 1.0)) + 0.5, 10.0)
                logger.warning("Rate limited (429), retrying in %.1fs for %s", delay, chat_id)
                await asyncio.sleep(delay)
                continue
            logger.error("Rate limit persisted for %s", chat_id)
            return None
        except TelegramBadRequest as e:
            logger.warning("TelegramBadRequest sending to %s: %s", chat_id, e)
            return None
        except Exception as e:
            logger.warning("Unexpected send error to %s: %s", chat_id, e)
            return None
    return None


async def safe_send_message(
    bot: Bot, chat_id: int, text: str, **kwargs: Any
) -> Message | None:
    return await _safe_send(chat_id, lambda: bot.send_message(chat_id, text, **kwargs))


async def safe_send_photo(
    bot: Bot, chat_id: int, photo: str, **kwargs: Any
) -> Message | None:
    return await _safe_send(chat_id, lambda: bot.send_photo(chat_id, photo, **kwargs))


async def safe_send_voice(
    bot: Bot, chat_id: int, voice: str, **kwargs: Any
) -> Message | None:
    return await _safe_send(chat_id, lambda: bot.send_voice(chat_id, voice, **kwargs))


async def safe_send_sticker(
    bot: Bot, chat_id: int, sticker: str, **kwargs: Any
) -> Message | None:
    return await _safe_send(chat_id, lambda: bot.send_sticker(chat_id, sticker, **kwargs))


def zodiac_compatibility(sign_a: str, sign_b: str) -> tuple[int, str]:
    pair = ":".join(sorted((sign_a.strip(), sign_b.strip())))
    digest = int(hashlib.md5(pair.encode("utf-8")).hexdigest()[:8], 16)
    score = 58 + (digest % 42)
    if score >= 90:
        verdict = "Редкий мэтч по энергетике — искра с первой минуты."
    elif score >= 78:
        verdict = "Отличный баланс: легко поймать общий ритм."
    elif score >= 68:
        verdict = "Интересное притяжение — стоит пообщаться ближе."
    else:
        verdict = "Разные полюса, но контрасты часто цепляют сильнее всего."
    return score, verdict


def _row_get(row: Any, key: str, default: Any = None) -> Any:
    try:
        val = row[key]
        return default if val is None else val
    except (KeyError, IndexError, TypeError):
        return default


def profile_completeness(user: Any) -> tuple[int, str, list[str]]:
    checks = (
        (bool(_row_get(user, "photo_id")), "фото"),
        (bool(_row_get(user, "bio")), "о себе"),
        (bool(_row_get(user, "zodiac")), "зодиак"),
        (bool(_row_get(user, "height") or _row_get(user, "height_cm")), "рост"),
        (bool(_row_get(user, "weight_kg")), "вес"),
        (bool(_row_get(user, "smoking") or _row_get(user, "habits")), "привычки"),
        (bool(_row_get(user, "occupation")), "занятость"),
        (bool(_row_get(user, "is_verified")), "верификация"),
    )
    done = sum(1 for ok, _ in checks if ok)
    missing = [label for ok, label in checks if not ok]
    pct = round(done / len(checks) * 100)
    filled = round(done / len(checks) * 10)
    bar = "▓" * filled + "░" * (10 - filled)
    return pct, bar, missing


def _extra_details(user: Any) -> list[str]:
    parts: list[str] = []
    h_cm = _row_get(user, "height_cm", 0)
    h_str = f"{h_cm} см" if h_cm else _row_get(user, "height", "")
    w_kg = _row_get(user, "weight_kg", 0)
    if h_str:
        parts.append(f"📏 {esc(h_str)}")
    if w_kg:
        parts.append(f"⚖️ {w_kg} кг")
    body = _row_get(user, "body_type", "")
    if body:
        parts.append(esc(body))
    zodiac = _row_get(user, "zodiac", "")
    if zodiac:
        parts.append(f"♈ {esc(zodiac)}")
    smoking = _row_get(user, "smoking", "")
    drinking = _row_get(user, "drinking", "")
    habits = _row_get(user, "habits", "")
    if smoking or drinking:
        combo = " · ".join(x for x in (smoking, drinking) if x)
        parts.append(f"🌿 {esc(combo)}")
    elif habits:
        parts.append(f"🍷 {esc(habits)}")
    occ = _row_get(user, "occupation", "")
    if occ:
        parts.append(f"💼 {esc(occ)}")
    return parts


def format_candidate_caption(
    cand: Any,
    goals_map: dict[str, str],
    prefix: str = "",
    like_msg: str | None = None,
    viewer_zodiac: str | None = None,
) -> str:
    v_badge = " ✅" if _row_get(cand, "is_verified") else ""
    tier = _row_get(cand, "subscription_tier", "free")
    tier_tag = " 👑" if tier == "premium" else ""
    goal_label = goals_map.get(_row_get(cand, "goal", "any"), "🎲 Без разницы")
    topic_label = TOPICS_MAP.get(_row_get(cand, "topic", "romance"), "Романтика")
    likes_cnt = _row_get(cand, "likes_count", 0)
    _, rank_name, _, _ = get_rank_by_likes(likes_cnt)

    lines: list[str] = []
    if prefix:
        lines.append(f"<b>{esc(prefix)}</b>")
    lines.append(
        f"<b>{esc(cand['name'])}{v_badge}{tier_tag}, {cand['age']}</b> · {esc(cand['city'])}"
    )
    lines.append(f"🏆 <b>{rank_name}</b> ({likes_cnt} ♥) · {esc(topic_label)}")
    lines.append("────────────")
    lines.append(goal_label)

    extra = _extra_details(cand)
    if extra:
        lines.append(" · ".join(extra))

    cand_zodiac = _row_get(cand, "zodiac", "")
    if viewer_zodiac and cand_zodiac:
        score, _ = zodiac_compatibility(viewer_zodiac, cand_zodiac)
        lines.append(f"🔮 Совместимость: <b>{score}%</b> ({esc(viewer_zodiac)} + {esc(cand_zodiac)})")

    if _row_get(cand, "bio"):
        lines.append(f"\n<blockquote>{esc(cand['bio'])}</blockquote>")
    if like_msg:
        lines.append(f"\n💌 <i>{esc(like_msg)}</i>")
    return "\n".join(lines)[:1000]


def format_profile_caption(user: Any, goals_map: dict[str, str]) -> str:
    v_badge = " ✅" if _row_get(user, "is_verified") else ""
    status = "Активна" if _row_get(user, "is_active", 1) else "Скрыта ⏸"
    if _row_get(user, "is_incognito"):
        status += " · 🕶 Невидимка"
    goal_label = goals_map.get(_row_get(user, "goal", "any"), "🎲 Без разницы")
    topic_label = TOPICS_MAP.get(_row_get(user, "topic", "romance"), "Романтика")
    pct, bar, missing = profile_completeness(user)
    min_age = _row_get(user, "min_age", 16)
    max_age = _row_get(user, "max_age", 99)
    city_scope = "только мой город" if _row_get(user, "city_only") else "все города"
    streak = _row_get(user, "streak_days", 0)
    likes_cnt = _row_get(user, "likes_count", 0)
    _, rank_name, _, _ = get_rank_by_likes(likes_cnt)
    tier = TIER_LABELS.get(_row_get(user, "subscription_tier", "free"), "Free")

    lines = [
        f"<b>{esc(user['name'])}{v_badge}, {user['age']}</b> · {esc(user['city'])}",
        f"🏆 Ранг: <b>{rank_name}</b> ({likes_cnt} ♥) · Тариф: <b>{tier}</b>",
        "────────────",
        f"• Статус: <b>{status}</b> · {goal_label}",
        f"• Тематика: <b>{esc(topic_label)}</b>",
        f"• Фильтры: <b>{min_age}–{max_age} лет</b>, {city_scope}",
        f"• Профиль: <code>{bar}</code> <b>{pct}%</b>"
        + (f" · 🔥 Стрик: <b>{streak} дн.</b>" if streak else ""),
    ]
    extra = _extra_details(user)
    if extra:
        lines.append("• " + " · ".join(extra))
    if _row_get(user, "bio"):
        lines.append(f"\n<blockquote>{esc(user['bio'])}</blockquote>")
    if missing:
        lines.append(f"\n<i>Осталось заполнить: {', '.join(missing[:3])}</i>")
    return "\n".join(lines)[:1000]
