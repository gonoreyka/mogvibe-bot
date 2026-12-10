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

TIER_ORDER = {
    "free": 0,
    "lite": 1,
    "plus": 2,
    "premium": 3,
}

MOOD_PRESETS = [
    "Ищу кофе и прогулку",
    "Вайб кино на вечер",
    "Готов(а) к ночному чату",
    "Просто пообщаться",
    "Ищу серьёзный вайб",
    "Залетаю в игры",
]

CARD_FRAMES = [
    ("classic", "Классика", "free", "▫"),
    ("mint", "Неон-Мята", "lite", "❇️"),
    ("holo", "Голограмма", "plus", "🌈"),
    ("gold", "Золото 24K", "premium", "👑"),
]

CARD_FRAMES_MAP = {fid: (label, req, emoji) for fid, label, req, emoji in CARD_FRAMES}

PIXEL_GIFTS = [
    {"id": "heart", "emoji": "❤️", "label": "Пиксель-сердце", "tier": "free", "likes_boost": 1},
    {"id": "coffee", "emoji": "☕", "label": "Айс-латте", "tier": "free", "likes_boost": 1},
    {"id": "rose", "emoji": "🌹", "label": "Неон-роза", "tier": "lite", "likes_boost": 2},
    {"id": "vinyl", "emoji": "💿", "label": "Ретро-винил", "tier": "lite", "likes_boost": 2},
    {"id": "joystick", "emoji": "🕹", "label": "Геймпад 8-bit", "tier": "plus", "likes_boost": 3},
    {"id": "crown", "emoji": "👑", "label": "Корона вайба", "tier": "plus", "likes_boost": 4},
    {"id": "diamond", "emoji": "💎", "label": "Пиксель-алмаз", "tier": "premium", "likes_boost": 5},
    {"id": "dragon", "emoji": "🐉", "label": "Золотой дракон", "tier": "premium", "likes_boost": 8},
]

PIXEL_GIFTS_MAP = {g["id"]: g for g in PIXEL_GIFTS}

HIDDEN_GIFT_STARS_COST = 10

TELEGRAM_STAR_GIFTS = [
    {"id": "tg_bear", "tg_gift_id": "5170233102089322756", "emoji": "🧸", "label": "Плюшевый Мишка", "stars": 15, "likes_boost": 4},
    {"id": "tg_rose", "tg_gift_id": "5168103777563050263", "emoji": "🌹", "label": "Алая Роза TG", "stars": 25, "likes_boost": 7},
    {"id": "tg_cake", "tg_gift_id": "5170144170496491616", "emoji": "🎂", "label": "Праздничный Торт", "stars": 50, "likes_boost": 14},
    {"id": "tg_diamond", "tg_gift_id": "5170521118301225164", "emoji": "💎", "label": "Telegram-Алмаз", "stars": 100, "likes_boost": 30},
]

TELEGRAM_STAR_GIFTS_MAP = {g["id"]: g for g in TELEGRAM_STAR_GIFTS}

TELEPORT_CITIES = [
    "Москва",
    "Санкт-Петербург",
    "Казань",
    "Сочи",
    "Екатеринбург",
    "Новосибирск",
    "Дубай",
    "Тбилиси",
]

ROOM_TOPICS = [
    ("night_vibe", "🌙 Ночной вайб"),
    ("cinema_games", "🎮 Кино и игры"),
    ("romance", "💘 Романтика"),
    ("creative", "🎨 Музыка и арт"),
]

ROOM_TOPICS_MAP = dict(ROOM_TOPICS)

TRUTH_OR_DARE_CARDS = [
    ("Правда", "Какое самое необычное свидание в твоей жизни тебе запомнилось?"),
    ("Правда", "Что в человеке мгновенно включает у тебя симпатию за первые 5 минут?"),
    ("Правда", "Какой трек ты включаешь, когда едешь по ночному городу?"),
    ("Правда", "Какой самый спонтанный поступок ты совершал(а) ради эмоций?"),
    ("Правда", "Веришь ли ты в химию по переписке без фото?"),
    ("Действие", "Запиши голосовое на 5 секунд и опиши свой идеальный вечер!"),
    ("Действие", "Опиши себя ровно тремя эмодзи без единого слова."),
    ("Действие", "Сделай неожиданный комплимент собеседнику прямо сейчас."),
    ("Действие", "Назови фильм, который идеально описывает твоё сегодняшнее настроение."),
    ("Действие", "Придумай нам секретное кодовое слово на случай, если мы обменяемся анкетами."),
]


def can_use_tier(user_tier: str | None, required_tier: str) -> bool:
    return TIER_ORDER.get(user_tier or "free", 0) >= TIER_ORDER.get(required_tier, 0)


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


async def safe_send_tg_gift(
    bot: Bot, chat_id: int, tg_gift_id: str, text: str
) -> bool:
    """Attempts Telegram Bot API 8.0+ send_gift; returns True if native gift sent."""
    send_gift_fn = getattr(bot, "send_gift", None)
    if callable(send_gift_fn):
        try:
            await send_gift_fn(user_id=chat_id, gift_id=tg_gift_id, text=text[:128])
            return True
        except Exception as e:
            logger.info("Native send_gift fallback for %s: %s", chat_id, e)
    return False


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


_LIFE_PATH_ARCHETYPES = {
    1: "Пионер Искры",
    2: "Гармонизатор",
    3: "Творец Вайба",
    4: "Архитектор Опоры",
    5: "Ветер Перемен",
    6: "Сердце Магнита",
    7: "Мистик Кода",
    8: "Мастер Энергии",
    9: "Мудрец Заката",
    11: "Мастер Интуиции",
    22: "Мастер-Созидатель",
    33: "Мастер Сердца",
}


def calculate_life_path_number(birth_date: str | None) -> int:
    digits = "".join(ch for ch in (birth_date or "") if ch.isdigit())
    if len(digits) < 6:
        return 7
    total = sum(int(d) for d in digits)
    while total > 9 and total not in {11, 22, 33}:
        total = sum(int(d) for d in str(total))
    return total


def compute_numerology_compatibility(date_a: str | None, date_b: str | None) -> dict[str, Any]:
    lp_a = calculate_life_path_number(date_a)
    lp_b = calculate_life_path_number(date_b)
    norm_a = 2 if lp_a == 11 else 4 if lp_a == 22 else 6 if lp_a == 33 else lp_a
    norm_b = 2 if lp_b == 11 else 4 if lp_b == 22 else 6 if lp_b == 33 else lp_b
    key = ":".join(sorted((str(lp_a), str(lp_b))))
    digest = int(hashlib.md5(f"num:{key}".encode("utf-8")).hexdigest()[:8], 16)

    harmony_pairs = {(1, 5), (2, 6), (3, 5), (3, 9), (4, 8), (6, 9), (2, 8), (1, 3), (7, 9)}
    bonus = 14 if (min(norm_a, norm_b), max(norm_a, norm_b)) in harmony_pairs else 6 if norm_a == norm_b else 0
    if lp_a in {11, 22, 33} or lp_b in {11, 22, 33}:
        bonus += 4

    score = min(99, 64 + (digest % 22) + bonus)
    destiny = min(99, 62 + ((digest // 3) % 24) + bonus)
    passion = min(99, 60 + ((digest // 7) % 28) + (bonus // 2))
    trust = min(99, 65 + ((digest // 11) % 22) + bonus)

    if score >= 90:
        headline = "Магнитный резонанс судьбы ✨"
        tip = "Сразу зови на встречу или в совместную игру «Дуэль Пар» — числа дают зелёный свет!"
    elif score >= 80:
        headline = "Гармоничный союз чисел 🔮"
        tip = "Начни с искреннего вопроса про мечту или любимый трек — Аркадий видит лёгкий контакт."
    else:
        headline = "Интригующий контраст энергий ⚡"
        tip = "Не торопи события: начните с анонимного вайба или короткого комплимента."

    return {
        "life_path_a": lp_a,
        "life_path_b": lp_b,
        "archetype_a": _LIFE_PATH_ARCHETYPES.get(lp_a, "Искатель"),
        "archetype_b": _LIFE_PATH_ARCHETYPES.get(lp_b, "Искатель"),
        "score": score,
        "destiny": destiny,
        "passion": passion,
        "trust": trust,
        "headline": headline,
        "tip": tip,
    }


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
    frame_id = _row_get(cand, "card_frame", "classic")
    frame_meta = CARD_FRAMES_MAP.get(frame_id)
    frame_tag = f" {frame_meta[2]}" if frame_meta and frame_id != "classic" else ""
    lines.append(
        f"<b>{esc(cand['name'])}{v_badge}{tier_tag}{frame_tag}, {cand['age']}</b> · {esc(cand['city'])}"
    )
    lines.append(f"🏆 <b>{rank_name}</b> ({likes_cnt} ♥) · {esc(topic_label)}")
    mood = _row_get(cand, "mood_status", "")
    if mood:
        lines.append(f"😎 <i>{esc(mood)}</i>")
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
    mood = _row_get(user, "mood_status", "")
    frame_id = _row_get(user, "card_frame", "classic")
    frame_meta = CARD_FRAMES_MAP.get(frame_id, ("Классика", "free", "▫"))

    lines = [
        f"<b>{esc(user['name'])}{v_badge}, {user['age']}</b> · {esc(user['city'])}",
        f"🏆 Ранг: <b>{rank_name}</b> ({likes_cnt} ♥) · Тариф: <b>{tier}</b>",
        "────────────",
        f"• Статус: <b>{status}</b> · {goal_label}",
        f"• Тематика: <b>{esc(topic_label)}</b> · Рамка: <b>{frame_meta[2]} {frame_meta[0]}</b>",
    ]
    if mood:
        lines.append(f"• Вайб-статус: <i>{esc(mood)}</i>")
    lines.extend(
        [
            f"• Фильтры: <b>{min_age}–{max_age} лет</b>, {city_scope}",
            f"• Профиль: <code>{bar}</code> <b>{pct}%</b>"
            + (f" · 🔥 Стрик: <b>{streak} дн.</b>" if streak else ""),
        ]
    )
    extra = _extra_details(user)
    if extra:
        lines.append("• " + " · ".join(extra))
    if _row_get(user, "bio"):
        lines.append(f"\n<blockquote>{esc(user['bio'])}</blockquote>")
    if missing:
        lines.append(f"\n<i>Осталось заполнить: {', '.join(missing[:3])}</i>")
    return "\n".join(lines)[:1000]
