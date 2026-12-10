from __future__ import annotations

import asyncio
import logging
import os
import random
import re

from aiogram import Bot, Dispatcher, F
from aiohttp import web
from aiogram.client.default import DefaultBotProperties
from aiogram.enums import ParseMode
from aiogram.exceptions import TelegramBadRequest
from aiogram.filters import Command, CommandStart, StateFilter
from aiogram.fsm.context import FSMContext
from aiogram.fsm.state import State, StatesGroup
from aiogram.types import (
    BotCommand,
    CallbackQuery,
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    KeyboardButton,
    LabeledPrice,
    MenuButtonWebApp,
    Message,
    PreCheckoutQuery,
    ReplyKeyboardMarkup,
    WebAppInfo,
)
from dotenv import load_dotenv

import db
import utils
from storage import SQLiteStorage

load_dotenv()
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

BOT_TOKEN = os.getenv("BOT_TOKEN", "")
WEBAPP_URL = os.getenv("WEBAPP_URL", "").strip()
dp = Dispatcher(storage=SQLiteStorage())

GOALS = {
    "love": "❤️ Отношения",
    "tonight": "🌙 Компания на вечер",
    "friends": "🤝 Дружба",
    "any": "🎲 Без разницы",
}

LOOK_LABELS = {
    "m": "Парней",
    "f": "Девушек",
    "all": "Всех",
}

ZODIAC_SIGNS = [
    "Овен", "Телец", "Близнецы", "Рак",
    "Лев", "Дева", "Весы", "Скорпион",
    "Стрелец", "Козерог", "Водолей", "Рыбы",
]

SMOKING_OPTIONS = ["Не курю", "Иногда", "Вейп", "Курю"]
DRINKING_OPTIONS = ["Не пью", "По праздникам", "Иногда", "Часто"]

TOPICS = [
    ("all", "Все темы"),
    ("romance", "Романтика"),
    ("night_vibe", "Ночной вайб"),
    ("cinema_games", "Кино и игры"),
    ("creative", "Музыка и арт"),
    ("sport", "Спорт и ЗОЖ"),
    ("tech", "IT и стартапы"),
    ("travel", "Путешествия"),
]

STARS_PRODUCTS = {
    "sub_lite": ("MogVibe Lite (30 дн.)", "100 свайпов/день, кто лайкнул, точные фильтры", 49),
    "sub_plus": ("MogVibe Plus (30 дн.)", "Безлимит свайпов, 5 суперлайков, 1 буст, комплименты", 129),
    "sub_premium": ("MogVibe Premium Black (30 дн.)", "Приоритет ×5, Невидимка, безлимит суперлайков, 3 буста", 249),
    "boost": ("Буст анкеты (24ч)", "Твоя анкета будет показываться первой", 25),
    "superlikes": ("Пак 5 Суперлайков", "Выделяет твой лайк в топе уведомлений", 35),
    "likes": ("Кто меня лайкнул", "Показать всех, кто поставил тебе лайк", 15),
}

ICEBREAKERS = [
    "Какой самый спонтанный поступок ты совершал(а) в этом году?",
    "Идеальный вечер: шумная тусовка или уют вдвоём?",
    "Какая песня сейчас на репите?",
    "Что тебя быстрее всего цепляет в человеке при первом общении?",
    "Куда бы ты улетел(а) завтра, если бы билеты были бесплатными?",
    "Какой фильм или сериал можешь пересматривать бесконечно?",
    "Утро с кофе и тишиной или поздний старт и драйв?",
    "Какое блюдо ты готовишь лучше всего?",
    "Три слова, которыми тебя обычно описывают друзья?",
    "Что для тебя идеальное первое свидание?",
]

MENU_TEXTS = {
    "✨ Открыть Mini App",
    "🔥 Анкеты",
    "🔥 Смотреть анкеты",
    "🎭 Анонимный чат",
    "🎭 Анонимное знакомство",
    "💞 Мэтчи",
    "💞 Мои мэтчи",
    "💌 Кто лайкнул",
    "👤 Профиль",
    "👤 Моя анкета",
    "🏆 Ранги",
    "🔮 Совместимость",
    "🎁 Пригласить",
    "⚡ Подписки / Stars",
    "⚡ Буст / Stars",
    "📊 Статистика",
}


class RegState(StatesGroup):
    name = State()
    age = State()
    gender = State()
    look_for = State()
    goal = State()
    topic = State()
    city = State()
    bio = State()
    photo = State()


class LikeMsgState(StatesGroup):
    waiting_text = State()


class BodyState(StatesGroup):
    waiting_height = State()
    waiting_weight = State()
    waiting_body = State()


class OccState(StatesGroup):
    waiting_job = State()


class VerifyState(StatesGroup):
    waiting_proof = State()


class EditProfileState(StatesGroup):
    waiting_photo = State()
    waiting_bio = State()
    waiting_city = State()
    waiting_goal = State()
    waiting_look = State()
    waiting_topic = State()


class FilterState(StatesGroup):
    waiting_age_range = State()
    waiting_height_range = State()
    waiting_weight_range = State()


def main_menu() -> ReplyKeyboardMarkup:
    rows: list[list[KeyboardButton]] = []
    if WEBAPP_URL.startswith("https://"):
        rows.append([KeyboardButton(text="✨ Открыть Mini App", web_app=WebAppInfo(url=WEBAPP_URL))])
    rows.extend(
        [
            [KeyboardButton(text="🔥 Анкеты"), KeyboardButton(text="🎭 Анонимный чат")],
            [KeyboardButton(text="💞 Мэтчи"), KeyboardButton(text="💌 Кто лайкнул")],
            [KeyboardButton(text="🏆 Ранги"), KeyboardButton(text="⚡ Подписки / Stars")],
            [KeyboardButton(text="👤 Профиль"), KeyboardButton(text="🎁 Пригласить")],
        ]
    )
    return ReplyKeyboardMarkup(keyboard=rows, resize_keyboard=True)


async def _edit_or_send(
    cb: CallbackQuery,
    text: str,
    reply_markup: InlineKeyboardMarkup | None = None,
) -> None:
    if cb.message and not cb.message.photo:
        try:
            await cb.message.edit_text(text, reply_markup=reply_markup)
            return
        except TelegramBadRequest as e:
            if "message is not modified" in str(e).lower():
                return
    if cb.message:
        await cb.message.answer(text, reply_markup=reply_markup)


async def _notify_streak(message: Message, user_id: int) -> None:
    streak, reward = db.touch_streak(user_id)
    if reward == "swipes":
        await message.answer(
            f"🔥 <b>Стрик {streak} дня подряд!</b>\n"
            "Награда: <b>+10 бонусных свайпов</b> к дневному лимиту."
        )
    elif reward == "boost":
        await message.answer(
            f"🔥 <b>Стрик {streak} дней подряд!</b>\n"
            "Награда: <b>бесплатный мини-буст на 6 часов</b> активирован!"
        )


def _profile_keyboard(user: dict | None = None) -> InlineKeyboardMarkup:
    rows = [
        [
            InlineKeyboardButton(text="✏️ Редактировать", callback_data="edit_menu"),
            InlineKeyboardButton(text="⚙️ Фильтры", callback_data="filter_menu"),
        ],
        [
            InlineKeyboardButton(text="✨ Параметры (рост/вес/привычки)", callback_data="details_menu"),
        ],
        [
            InlineKeyboardButton(text="🏆 Ранг и топ", callback_data="ranks_inline"),
            InlineKeyboardButton(text="🔮 Совместимость", callback_data="compat_inline"),
        ],
        [
            InlineKeyboardButton(text="✅ Верификация", callback_data="start_verify"),
            InlineKeyboardButton(text="⏸ Скрыть / Показать", callback_data="toggle_active"),
        ],
    ]
    if user and user["subscription_tier"] == "premium":
        inc_label = "🕶 Невидимка: ВКЛ" if user["is_incognito"] else "🕶 Невидимка: ВЫКЛ"
        rows.append([InlineKeyboardButton(text=inc_label, callback_data="toggle_incognito")])
    if WEBAPP_URL.startswith("https://"):
        rows.append([InlineKeyboardButton(text="✨ Открыть Mini App", web_app=WebAppInfo(url=WEBAPP_URL))])
    return InlineKeyboardMarkup(inline_keyboard=rows)


async def _send_profile(target_msg: Message, user_id: int) -> None:
    u = db.get_user(user_id)
    if not u:
        await target_msg.answer("Нажми /start, чтобы создать анкету.")
        return
    if u["photo_id"]:
        await target_msg.answer_photo(
            u["photo_id"],
            caption=utils.format_profile_caption(u, GOALS),
            reply_markup=_profile_keyboard(u),
        )
    else:
        await target_msg.answer(
            utils.format_profile_caption(u, GOALS),
            reply_markup=_profile_keyboard(u),
        )


def _filter_text_and_kb(user_id: int) -> tuple[str, InlineKeyboardMarkup]:
    u = db.get_user(user_id)
    min_age = u["min_age"] if u and u["min_age"] is not None else 18
    max_age = u["max_age"] if u and u["max_age"] is not None else 40
    city_only = bool(u["city_only"]) if u else False
    city_name = utils.esc(u["city"]) if u and u["city"] else "мой город"
    city_label = f"Только {city_name}" if city_only else "Все города"
    f_topic = utils.TOPICS_MAP.get(u["filter_topic"] or "all", "Все темы") if u else "Все темы"
    min_h = u["filter_min_height"] if u and u["filter_min_height"] else 145
    max_h = u["filter_max_height"] if u and u["filter_max_height"] else 215
    min_w = u["filter_min_weight"] if u and u["filter_min_weight"] else 40
    max_w = u["filter_max_weight"] if u and u["filter_max_weight"] else 130
    f_zodiac = u["filter_zodiac"] or "Любой" if u else "Любой"
    f_smoking = u["filter_smoking"] or "Не важно" if u else "Не важно"
    f_drinking = u["filter_drinking"] or "Не важно" if u else "Не важно"
    f_ver = "Да ✅" if (u and u["filter_verified_only"]) else "Все"

    text = (
        "<b>⚙️ Точные фильтры ленты</b>\n"
        "────────────\n"
        f"• Возраст: <b>{min_age}–{max_age} лет</b> · Город: <b>{city_label}</b>\n"
        f"• Тематика: <b>{utils.esc(f_topic)}</b>\n"
        f"• Рост: <b>{min_h}–{max_h} см</b> · Вес: <b>{min_w}–{max_w} кг</b>\n"
        f"• Зодиак: <b>{utils.esc(f_zodiac)}</b>\n"
        f"• Курение: <b>{utils.esc(f_smoking)}</b> · Алкоголь: <b>{utils.esc(f_drinking)}</b>\n"
        f"• Верификация: <b>{f_ver}</b>"
    )
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(text="🎂 Возраст", callback_data="fage_custom"),
                InlineKeyboardButton(text=f"📍 {'Мой город' if city_only else 'Все города'}", callback_data="fcity_toggle"),
            ],
            [
                InlineKeyboardButton(text="📏 Рост", callback_data="fheight_custom"),
                InlineKeyboardButton(text="⚖️ Вес", callback_data="fweight_custom"),
            ],
            [
                InlineKeyboardButton(text="♈ Зодиак", callback_data="fzodiac_menu"),
                InlineKeyboardButton(text="🎭 Тематика", callback_data="ftopic_menu"),
            ],
            [
                InlineKeyboardButton(text="🚬 Курение", callback_data="fsmoke_menu"),
                InlineKeyboardButton(text="🍷 Алкоголь", callback_data="fdrink_menu"),
            ],
            [
                InlineKeyboardButton(text="✅ Только с галочкой", callback_data="fver_toggle"),
                InlineKeyboardButton(text="🔄 Сбросить", callback_data="freset"),
            ],
            [
                InlineKeyboardButton(text="‹ К профилю", callback_data="profile_back"),
                InlineKeyboardButton(text="🔥 В ленту", callback_data="go_feed"),
            ],
        ]
    )
    return text, kb


async def _send_ranks_card(target_msg: Message, user_id: int) -> None:
    u = db.get_user(user_id)
    likes_cnt = (u["likes_count"] or 0) if u else 0
    prog = utils.get_next_rank_progress(likes_cnt)
    cur = prog["current"]
    nxt = prog["next"]

    lines = [
        "<b>🏆 Система рангов MogVibe</b>",
        "────────────",
        f"• Твой ранг: <b>{cur[1]}</b> ({likes_cnt} ♥)",
        f"• Бонус: <i>{cur[3]}</i>",
    ]
    if nxt:
        lines.append(f"• Прогресс до «<b>{nxt[1]}</b>»: <code>{prog['bar']}</code> {prog['pct']}% (ещё {prog['remaining']} ♥)")
    else:
        lines.append("• 👑 Достигнут максимальный ранг Легенда!")

    leaders = db.get_leaderboard(5)
    if leaders:
        lines.append("\n<b>Топ-5 популярных анкет:</b>")
        for idx, row in enumerate(leaders, 1):
            _, rname, _, _ = utils.get_rank_by_likes(row["likes_count"] or 0)
            lines.append(f"{idx}. <b>{utils.esc(row['name'])}, {row['age']}</b> ({utils.esc(row['city'])}) — {rname} · {row['likes_count'] or 0} ♥")

    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [InlineKeyboardButton(text="🚀 Ускорить рост (Подписки / Буст)", callback_data="open_plans")],
            [InlineKeyboardButton(text="🔥 Смотреть анкеты", callback_data="go_feed")],
        ]
    )
    await target_msg.answer("\n".join(lines), reply_markup=kb)


async def _send_plans_menu(target_msg: Message, user_id: int) -> None:
    db.log_event(user_id, "paywall_viewed", "plans_menu")
    u = db.get_user(user_id)
    cur_tier = utils.TIER_LABELS.get((u["subscription_tier"] or "free") if u else "free", "Free")

    text = (
        f"<b>⚡ Подписки MogVibe и Stars</b>\n"
        f"Твой текущий тариф: <b>{cur_tier}</b>\n"
        "────────────\n"
        "• <b>Lite — 49 ⭐ (99 ₽/мес)</b>: 100 свайпов/день, «Кто лайкнул», точные фильтры (рост, вес, зодиак, привычки).\n"
        "• <b>Plus — 129 ⭐ (249 ₽/мес)</b>: безлимит свайпов, 5 суперлайков, 1 буст/нед, безлимит комплиментов.\n"
        "• <b>Premium Black — 249 ⭐ (499 ₽/мес)</b>: приоритет ×5, Невидимка, безлимит суперлайков и возвратов, 3 буста.\n\n"
        "<i>Или выбери разовое усиление:</i>"
    )
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [InlineKeyboardButton(text="✨ Lite (30 дн.) — 49 ⭐", callback_data="buy:sub_lite")],
            [InlineKeyboardButton(text="🔥 Plus (30 дн.) — 129 ⭐", callback_data="buy:sub_plus")],
            [InlineKeyboardButton(text="👑 Premium Black (30 дн.) — 249 ⭐", callback_data="buy:sub_premium")],
            [
                InlineKeyboardButton(text="🚀 Буст 24ч — 25 ⭐", callback_data="buy:boost"),
                InlineKeyboardButton(text="⭐ 5 Суперлайков — 35 ⭐", callback_data="buy:superlikes"),
            ],
            [InlineKeyboardButton(text="💌 Открыть кто лайкнул — 15 ⭐", callback_data="buy:likes")],
        ]
    )
    await target_msg.answer(text, reply_markup=kb)


async def _send_invite_card(bot: Bot, target_msg: Message, user_id: int) -> None:
    db.log_event(user_id, "share_clicked")
    me = await bot.get_me()
    u = db.get_user(user_id)
    refs = u["referral_count"] if u and u["referral_count"] else 0
    bonus = u["bonus_swipes"] if u and u["bonus_swipes"] else 0
    link = f"https://t.me/{me.username}?start=ref_{user_id}"
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [InlineKeyboardButton(text="📤 Поделиться ссылкой", switch_inline_query=f"Залетай в MogVibe! {link}")],
            [InlineKeyboardButton(text="🔥 К анкетам", callback_data="go_feed")],
        ]
    )
    await target_msg.answer(
        "<b>Пригласи друга — +10 свайпов обоим</b>\n"
        "────────────\n"
        f"• Приглашено друзей: <b>{refs}</b>\n"
        f"• Твои бонусные свайпы: <b>+{bonus}</b> к лимиту\n\n"
        "Скопируй личную ссылку (тап по тексту):\n"
        f"<code>{link}</code>",
        reply_markup=kb,
    )


async def _send_paywall_swipes(target_msg: Message, user_id: int) -> None:
    db.log_event(user_id, "paywall_viewed", "swipe_limit")
    limit = db.get_swipe_limit(user_id)
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [InlineKeyboardButton(text="✨ Lite (100/день) — 49 ⭐", callback_data="buy:sub_lite")],
            [InlineKeyboardButton(text="🔥 Plus (Безлимит) — 129 ⭐", callback_data="buy:sub_plus")],
            [InlineKeyboardButton(text="🎁 +10 свайпов за друга", callback_data="open_invite")],
        ]
    )
    await target_msg.answer(
        "<b>Дневной лимит исчерпан</b>\n"
        "────────────\n"
        f"Сегодня ты просмотрел(а) <b>{limit}</b> анкет.\n"
        "Подключи доступный тариф Lite или пригласи друга за +10 свайпов:",
        reply_markup=kb,
    )


# ── Cancel & Start ───────────────────────────────────────────────────────────


@dp.message(Command("cancel"), StateFilter("*"))
async def cmd_cancel(message: Message, state: FSMContext) -> None:
    await state.clear()
    removed = db.leave_blind_queue(message.from_user.id)
    note = "Поиск собеседника отменён." if removed else "Действие отменено."
    await message.answer(note, reply_markup=main_menu())


@dp.message(CommandStart())
async def cmd_start(message: Message, state: FSMContext) -> None:
    await state.clear()
    uid = message.from_user.id
    db.mark_blocked(uid, False)
    db.log_event(uid, "app_open")

    referrer_id: int | None = None
    parts = (message.text or "").split(maxsplit=1)
    if len(parts) == 2 and parts[1].startswith("ref_"):
        raw_ref = parts[1][4:].strip()
        if raw_ref.isdigit() and int(raw_ref) != uid:
            referrer_id = int(raw_ref)

    user = db.get_user(uid)
    if user:
        await _notify_streak(message, uid)
        inline = (
            InlineKeyboardMarkup(
                inline_keyboard=[
                    [InlineKeyboardButton(text="✨ Открыть красивый Mini App", web_app=WebAppInfo(url=WEBAPP_URL))]
                ]
            )
            if WEBAPP_URL.startswith("https://")
            else None
        )
        await message.answer(
            f"⚡ С возвращением в <b>MogVibe</b>, {utils.esc(user['name'])}!\n"
            "Листай анкеты в боте или запускай Mini App с карточками, темами, рангами и анонимным чатом.",
            reply_markup=main_menu(),
        )
        if inline:
            await message.answer("Запуск визуального приложения в 1 клик:", reply_markup=inline)
        return

    if referrer_id:
        await state.update_data(referrer_id=referrer_id)
    await state.set_state(RegState.name)
    await message.answer(
        "⚡ Привет! Добро пожаловать в <b>MogVibe</b>.\n"
        "За минуту соберём твою анкету для бота и Mini App.\n\nКак тебя зовут?"
    )


# ── Registration FSM ─────────────────────────────────────────────────────────


@dp.message(RegState.name, F.text)
async def reg_name(message: Message, state: FSMContext) -> None:
    name = message.text.strip()[:40]
    if not name:
        await message.answer("Напиши имя текстом:")
        return
    await state.update_data(name=name)
    await state.set_state(RegState.age)
    await message.answer("Сколько тебе лет?")


@dp.message(RegState.age, F.text)
async def reg_age(message: Message, state: FSMContext) -> None:
    txt = message.text.strip()
    if not txt.isdigit() or not (16 <= int(txt) <= 99):
        await message.answer("Введи возраст числом (от 16 до 99):")
        return
    await state.update_data(age=int(txt))
    await state.set_state(RegState.gender)
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(text="Парень", callback_data="gender:m"),
                InlineKeyboardButton(text="Девушка", callback_data="gender:f"),
            ]
        ]
    )
    await message.answer("Твой пол:", reply_markup=kb)


@dp.callback_query(RegState.gender, F.data.startswith("gender:"))
async def reg_gender(cb: CallbackQuery, state: FSMContext) -> None:
    await state.update_data(gender=cb.data.split(":")[1])
    await state.set_state(RegState.look_for)
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(text="Парней", callback_data="look:m"),
                InlineKeyboardButton(text="Девушек", callback_data="look:f"),
                InlineKeyboardButton(text="Всех", callback_data="look:all"),
            ]
        ]
    )
    await cb.message.edit_text("Кого ищешь?", reply_markup=kb)
    await cb.answer()


@dp.callback_query(RegState.look_for, F.data.startswith("look:"))
async def reg_look(cb: CallbackQuery, state: FSMContext) -> None:
    await state.update_data(look_for=cb.data.split(":")[1])
    await state.set_state(RegState.goal)
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [InlineKeyboardButton(text=label, callback_data=f"goal:{key}")]
            for key, label in GOALS.items()
        ]
    )
    await cb.message.edit_text("Цель знакомства:", reply_markup=kb)
    await cb.answer()


@dp.callback_query(RegState.goal, F.data.startswith("goal:"))
async def reg_goal(cb: CallbackQuery, state: FSMContext) -> None:
    await state.update_data(goal=cb.data.split(":")[1])
    await state.set_state(RegState.topic)
    rows = [
        [InlineKeyboardButton(text=label, callback_data=f"rtopic:{key}")]
        for key, label in TOPICS
        if key != "all"
    ]
    await cb.message.edit_text("Выбери главную тематику (вайб-комнату):", reply_markup=InlineKeyboardMarkup(inline_keyboard=rows))
    await cb.answer()


@dp.callback_query(RegState.topic, F.data.startswith("rtopic:"))
async def reg_topic(cb: CallbackQuery, state: FSMContext) -> None:
    await state.update_data(topic=cb.data.split(":")[1])
    await state.set_state(RegState.city)
    await cb.message.edit_text("Из какого ты города?")
    await cb.answer()


@dp.message(RegState.gender)
@dp.message(RegState.look_for)
@dp.message(RegState.goal)
@dp.message(RegState.topic)
async def reg_button_guard(message: Message) -> None:
    await message.answer("Выбери вариант кнопкой выше (или /cancel для отмены).")


@dp.message(RegState.city, F.text)
async def reg_city(message: Message, state: FSMContext) -> None:
    city = message.text.strip()[:50]
    if not city:
        await message.answer("Напиши название города:")
        return
    await state.update_data(city=city)
    await state.set_state(RegState.bio)
    await message.answer("Напиши коротко о себе (или отправь «-»):")


@dp.message(RegState.bio, F.text)
async def reg_bio(message: Message, state: FSMContext) -> None:
    bio = "" if message.text.strip() == "-" else message.text.strip()[:300]
    await state.update_data(bio=bio)
    await state.set_state(RegState.photo)
    await message.answer("Отправь своё фото для анкеты:")


@dp.message(RegState.photo, F.photo)
async def reg_photo(message: Message, state: FSMContext) -> None:
    data = await state.get_data()
    uid = message.from_user.id
    photo_id = message.photo[-1].file_id
    db.upsert_user(
        user_id=uid,
        username=message.from_user.username,
        name=data["name"],
        age=data["age"],
        gender=data["gender"],
        look_for=data["look_for"],
        goal=data["goal"],
        city=data["city"],
        bio=data["bio"],
        photo_id=photo_id,
        topic=data.get("topic", "romance"),
    )
    referrer_id = data.get("referrer_id")
    await state.clear()

    db.touch_streak(uid)
    db.log_event(uid, "aha_completed", "registered")

    extra_msg = ""
    if isinstance(referrer_id, int) and db.apply_referral(uid, referrer_id):
        db.log_event(uid, "referral_converted", str(referrer_id))
        extra_msg = "\n🎁 Начислено <b>+10 свайпов</b> по приглашению!"
        await utils.safe_send_message(
            message.bot,
            referrer_id,
            f"🎁 <b>Друг {utils.esc(data['name'])} присоединился по твоей ссылке!</b>\n"
            "Тебе начислено <b>+10 свайпов</b> к дневному лимиту.",
        )

    await message.answer(
        f"✅ Анкета готова! Погнали знакомиться.{extra_msg}",
        reply_markup=main_menu(),
    )


@dp.message(RegState.photo)
async def reg_photo_guard(message: Message) -> None:
    await message.answer("Отправь именно фотографию (или /cancel для отмены).")


# ── Feed & Swipes ────────────────────────────────────────────────────────────


async def show_candidate(target_msg: Message, user_id: int, cand=None) -> None:
    me = db.get_user(user_id)
    if not me:
        await target_msg.answer("Сначала создай анкету через /start.")
        return
    limit = db.get_swipe_limit(user_id)
    if db.count_today_swipes(user_id) >= limit:
        await _send_paywall_swipes(target_msg, user_id)
        return
    if cand is None:
        cand = db.get_next_candidate(user_id)
    if not cand:
        kb = InlineKeyboardMarkup(
            inline_keyboard=[
                [InlineKeyboardButton(text="⚙️ Настроить фильтры", callback_data="filter_menu")],
                [InlineKeyboardButton(text="🎭 Пойти в анонимный чат", callback_data="go_blind")],
            ]
        )
        await target_msg.answer(
            "Пока подходящих анкет нет.\nПопробуй расширить фильтры или загляни в анонимный чат «Искра»!",
            reply_markup=kb,
        )
        return
    caption = utils.format_candidate_caption(cand, GOALS, viewer_zodiac=me["zodiac"] or None)
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(text="❤️", callback_data=f"swipe:like:{cand['user_id']}"),
                InlineKeyboardButton(text="⭐", callback_data=f"swipe:superlike:{cand['user_id']}"),
                InlineKeyboardButton(text="💌", callback_data=f"likemsg:{cand['user_id']}"),
                InlineKeyboardButton(text="👎", callback_data=f"swipe:skip:{cand['user_id']}"),
            ],
            [
                InlineKeyboardButton(text="↩️ Назад", callback_data="undo_skip"),
                InlineKeyboardButton(text="⚙️ Фильтры", callback_data="filter_menu"),
                InlineKeyboardButton(text="⚠️ Жалоба", callback_data=f"report:{cand['user_id']}"),
            ],
        ]
    )
    if cand["photo_id"]:
        await target_msg.answer_photo(cand["photo_id"], caption=caption, reply_markup=kb)
    else:
        await target_msg.answer(caption, reply_markup=kb)


@dp.message(Command("feed"))
@dp.message(F.text.in_({"🔥 Анкеты", "🔥 Смотреть анкеты"}))
async def feed_cmd(message: Message) -> None:
    await _notify_streak(message, message.from_user.id)
    await show_candidate(message, message.from_user.id)


@dp.callback_query(F.data == "go_feed")
async def cb_go_feed(cb: CallbackQuery) -> None:
    await cb.answer()
    await show_candidate(cb.message, cb.from_user.id)


async def _notify_match(bot: Bot, target_msg: Message, me_id: int, target_id: int) -> None:
    kb_me = InlineKeyboardMarkup(
        inline_keyboard=[
            [InlineKeyboardButton(text="💬 Написать анонимно", callback_data=f"chat:{target_id}")],
            [InlineKeyboardButton(text="🔗 Обменяться контактами", callback_data=f"share:{target_id}")],
        ]
    )
    kb_them = InlineKeyboardMarkup(
        inline_keyboard=[
            [InlineKeyboardButton(text="💬 Написать анонимно", callback_data=f"chat:{me_id}")],
            [InlineKeyboardButton(text="🔗 Обменяться контактами", callback_data=f"share:{me_id}")],
        ]
    )
    await target_msg.answer(
        f"⚡ <b>Взаимный вайб!</b>\n💡 Ледокол: <i>{utils.esc(random.choice(ICEBREAKERS))}</i>",
        reply_markup=kb_me,
    )
    await utils.safe_send_message(
        bot,
        target_id,
        "⚡ <b>Взаимный вайб!</b> У тебя новый мэтч в MogVibe.",
        reply_markup=kb_them,
    )


@dp.callback_query(F.data.startswith("swipe:"))
async def cb_swipe(cb: CallbackQuery) -> None:
    parts = cb.data.split(":")
    if len(parts) != 3 or not parts[2].isdigit():
        await cb.answer()
        return
    uid = cb.from_user.id
    if db.count_today_swipes(uid) >= db.get_swipe_limit(uid):
        await cb.answer("Лимит на сегодня исчерпан", show_alert=True)
        await _send_paywall_swipes(cb.message, uid)
        return

    _, action, target_str = parts
    target_id = int(target_str)
    is_superlike = action == "superlike"
    is_like = action in {"like", "superlike"}

    if is_superlike and not db.consume_superlike(uid):
        await cb.answer("Суперлайки закончились — пополни в Подписках", show_alert=True)
        await _send_plans_menu(cb.message, uid)
        return

    matched = db.save_like(uid, target_id, is_like, is_superlike=is_superlike)
    db.log_event(uid, "aha_completed", f"swipe:{action}")

    try:
        await cb.message.edit_reply_markup(reply_markup=None)
    except TelegramBadRequest:
        pass

    if is_superlike:
        await cb.answer("⭐ Суперлайк отправлен!")
        await utils.safe_send_message(
            cb.bot, target_id, "⭐ <b>Тебе прилетел Суперлайк!</b> Открой «💌 Кто лайкнул»."
        )
    else:
        await cb.answer("❤️ Лайк!" if is_like else "👎 Пропуск")

    if matched:
        await _notify_match(cb.bot, cb.message, uid, target_id)
    await show_candidate(cb.message, uid)


# ── Incoming Likes, Ranks, Stats & Invite ────────────────────────────────────


@dp.message(F.text == "💌 Кто лайкнул")
async def who_liked(message: Message) -> None:
    uid = message.from_user.id
    u = db.get_user(uid)
    likes = db.get_incoming_likes(uid)
    db.log_event(uid, "paywall_viewed", "who_liked")
    if not likes:
        kb = InlineKeyboardMarkup(
            inline_keyboard=[[InlineKeyboardButton(text="🚀 Буст анкеты — 25 ⭐", callback_data="buy:boost")]]
        )
        await message.answer(
            "💌 Пока входящих лайков нет.\nВключи буст или заполни параметры профиля, чтобы набрать больше лайков!",
            reply_markup=kb,
        )
        return

    unlocked = bool(u and (u["likes_unlocked"] or (u["subscription_tier"] in {"lite", "plus", "premium"})))
    if unlocked:
        lines = [
            f"• <b>{utils.esc(r['name'])}, {r['age']}</b> ({utils.esc(r['city'])})"
            + (" ⭐" if r["is_superlike"] else "")
            for r in likes
        ]
        await message.answer("💌 <b>Тебя лайкнули:</b>\n" + "\n".join(lines))
        return

    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [InlineKeyboardButton(text="✨ Открыть навсегда с Lite — 49 ⭐", callback_data="buy:sub_lite")],
            [InlineKeyboardButton(text=f"💌 Разово открыть ({len(likes)}) — 15 ⭐", callback_data="buy:likes")],
        ]
    )
    await message.answer(
        f"💌 Тебя лайкнули: <b>{len(likes)}</b> чел.\n"
        "Подключи доступный тариф Lite или открой список разово за Stars:",
        reply_markup=kb,
    )


@dp.message(Command("ranks"))
@dp.message(F.text == "🏆 Ранги")
async def ranks_cmd(message: Message) -> None:
    await _send_ranks_card(message, message.from_user.id)


@dp.callback_query(F.data == "ranks_inline")
async def cb_ranks_inline(cb: CallbackQuery) -> None:
    await cb.answer()
    await _send_ranks_card(cb.message, cb.from_user.id)


@dp.message(Command("invite"))
@dp.message(F.text == "🎁 Пригласить")
async def invite_cmd(message: Message) -> None:
    await _send_invite_card(message.bot, message, message.from_user.id)


@dp.callback_query(F.data == "open_invite")
async def cb_open_invite(cb: CallbackQuery) -> None:
    await cb.answer()
    await _send_invite_card(cb.bot, cb.message, cb.from_user.id)


@dp.message(Command("stats"))
@dp.message(F.text == "📊 Статистика")
async def my_stats(message: Message) -> None:
    s = db.get_user_stats(message.from_user.id)
    _, rname, _, _ = utils.get_rank_by_likes(s["likes_in"])
    left_str = "Безлимит" if s["limit"] >= 9000 else f"{max(0, s['limit'] - s['today'])}/{s['limit']}"
    await message.answer(
        "<b>Твоя статистика в MogVibe</b>\n"
        "────────────\n"
        f"• Ранг: <b>{rname}</b> · Тариф: <b>{utils.TIER_LABELS.get(s['tier'], 'Free')}</b>\n"
        f"• Просмотрено анкет: <b>{s['swipes']}</b>\n"
        f"• Входящих лайков: <b>{s['likes_in']}</b>\n"
        f"• Мэтчей: <b>{s['matches']}</b>\n"
        f"• Свайпов сегодня: <b>{left_str}</b>\n"
        f"• Друзей: <b>{s['referrals']}</b> · 🔥 Стрик: <b>{s['streak']} дн.</b>"
    )


# ── Profile, Quick Edit, Extended Filters, Details ───────────────────────────


@dp.message(Command("profile"))
@dp.message(F.text.in_({"👤 Профиль", "👤 Моя анкета"}))
async def my_profile(message: Message) -> None:
    await _send_profile(message, message.from_user.id)


@dp.callback_query(F.data == "profile_back")
async def cb_profile_back(cb: CallbackQuery) -> None:
    await cb.answer()
    if cb.message and not cb.message.photo:
        try:
            await cb.message.delete()
        except TelegramBadRequest:
            pass
    await _send_profile(cb.message, cb.from_user.id)


@dp.callback_query(F.data == "edit_menu")
async def cb_edit_menu(cb: CallbackQuery) -> None:
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(text="📷 Фото", callback_data="efield:photo"),
                InlineKeyboardButton(text="📝 О себе", callback_data="efield:bio"),
            ],
            [
                InlineKeyboardButton(text="📍 Город", callback_data="efield:city"),
                InlineKeyboardButton(text="🎯 Цель", callback_data="efield:goal"),
            ],
            [
                InlineKeyboardButton(text="🎭 Тематика", callback_data="efield:topic"),
                InlineKeyboardButton(text="👀 Кого ищу", callback_data="efield:look"),
            ],
            [InlineKeyboardButton(text="‹ Назад", callback_data="profile_back")],
        ]
    )
    await _edit_or_send(cb, "<b>Редактирование анкеты</b>\nЧто обновим?", reply_markup=kb)
    await cb.answer()


@dp.callback_query(F.data.startswith("efield:"))
async def cb_edit_field(cb: CallbackQuery, state: FSMContext) -> None:
    field = cb.data.split(":")[1]
    if field == "photo":
        await state.set_state(EditProfileState.waiting_photo)
        await _edit_or_send(cb, "📷 Отправь новое фото для анкеты (или /cancel):")
    elif field == "bio":
        await state.set_state(EditProfileState.waiting_bio)
        await _edit_or_send(cb, "📝 Напиши новое описание о себе (или «-», чтобы очистить):")
    elif field == "city":
        await state.set_state(EditProfileState.waiting_city)
        await _edit_or_send(cb, "📍 Введи новый город:")
    elif field == "goal":
        await state.set_state(EditProfileState.waiting_goal)
        kb = InlineKeyboardMarkup(
            inline_keyboard=[
                [InlineKeyboardButton(text=label, callback_data=f"egoal:{key}")]
                for key, label in GOALS.items()
            ]
        )
        await _edit_or_send(cb, "🎯 Выбери новую цель знакомства:", reply_markup=kb)
    elif field == "topic":
        await state.set_state(EditProfileState.waiting_topic)
        kb = InlineKeyboardMarkup(
            inline_keyboard=[
                [InlineKeyboardButton(text=label, callback_data=f"etopic:{key}")]
                for key, label in TOPICS
                if key != "all"
            ]
        )
        await _edit_or_send(cb, "🎭 Выбери главную тематику анкеты:", reply_markup=kb)
    elif field == "look":
        await state.set_state(EditProfileState.waiting_look)
        kb = InlineKeyboardMarkup(
            inline_keyboard=[
                [
                    InlineKeyboardButton(text="Парней", callback_data="elook:m"),
                    InlineKeyboardButton(text="Девушек", callback_data="elook:f"),
                    InlineKeyboardButton(text="Всех", callback_data="elook:all"),
                ]
            ]
        )
        await _edit_or_send(cb, "👀 Кого хочешь видеть в ленте?", reply_markup=kb)
    await cb.answer()


@dp.message(EditProfileState.waiting_photo, F.photo)
async def edit_photo_input(message: Message, state: FSMContext) -> None:
    db.update_user_field(message.from_user.id, "photo_id", message.photo[-1].file_id)
    await state.clear()
    await message.answer("✅ Фото обновлено!")
    await _send_profile(message, message.from_user.id)


@dp.message(EditProfileState.waiting_photo)
async def edit_photo_guard(message: Message) -> None:
    await message.answer("Пришли именно фотографию (или /cancel для отмены).")


@dp.message(EditProfileState.waiting_bio, F.text)
async def edit_bio_input(message: Message, state: FSMContext) -> None:
    bio = "" if message.text.strip() == "-" else message.text.strip()[:300]
    db.update_user_field(message.from_user.id, "bio", bio)
    await state.clear()
    await message.answer("✅ Описание обновлено!")
    await _send_profile(message, message.from_user.id)


@dp.message(EditProfileState.waiting_city, F.text)
async def edit_city_input(message: Message, state: FSMContext) -> None:
    city = message.text.strip()[:50]
    if not city:
        await message.answer("Введи название города:")
        return
    db.update_user_field(message.from_user.id, "city", city)
    await state.clear()
    await message.answer("✅ Город обновлён!")
    await _send_profile(message, message.from_user.id)


@dp.callback_query(EditProfileState.waiting_goal, F.data.startswith("egoal:"))
async def cb_edit_goal_val(cb: CallbackQuery, state: FSMContext) -> None:
    goal = cb.data.split(":")[1]
    db.update_user_field(cb.from_user.id, "goal", goal)
    await state.clear()
    await cb.answer("✅ Цель обновлена")
    await _edit_or_send(
        cb,
        f"✅ Цель обновлена: <b>{GOALS.get(goal, goal)}</b>",
        reply_markup=InlineKeyboardMarkup(
            inline_keyboard=[[InlineKeyboardButton(text="‹ К профилю", callback_data="profile_back")]]
        ),
    )


@dp.callback_query(EditProfileState.waiting_topic, F.data.startswith("etopic:"))
async def cb_edit_topic_val(cb: CallbackQuery, state: FSMContext) -> None:
    topic = cb.data.split(":")[1]
    db.update_user_field(cb.from_user.id, "topic", topic)
    await state.clear()
    await cb.answer("✅ Тематика обновлена")
    await _edit_or_send(
        cb,
        f"✅ Тематика обновлена: <b>{utils.TOPICS_MAP.get(topic, topic)}</b>",
        reply_markup=InlineKeyboardMarkup(
            inline_keyboard=[[InlineKeyboardButton(text="‹ К профилю", callback_data="profile_back")]]
        ),
    )


@dp.callback_query(EditProfileState.waiting_look, F.data.startswith("elook:"))
async def cb_edit_look_val(cb: CallbackQuery, state: FSMContext) -> None:
    look = cb.data.split(":")[1]
    db.update_user_field(cb.from_user.id, "look_for", look)
    await state.clear()
    await cb.answer("✅ Настройка обновлена")
    await _edit_or_send(
        cb,
        f"✅ Теперь показываем: <b>{LOOK_LABELS.get(look, look)}</b>",
        reply_markup=InlineKeyboardMarkup(
            inline_keyboard=[[InlineKeyboardButton(text="‹ К профилю", callback_data="profile_back")]]
        ),
    )


# ── Extended Filter Callbacks ────────────────────────────────────────────────


@dp.callback_query(F.data == "filter_menu")
async def cb_filter_menu(cb: CallbackQuery) -> None:
    text, kb = _filter_text_and_kb(cb.from_user.id)
    await _edit_or_send(cb, text, reply_markup=kb)
    await cb.answer()


@dp.callback_query(F.data == "fage_custom")
async def cb_filter_age_custom(cb: CallbackQuery, state: FSMContext) -> None:
    await state.set_state(FilterState.waiting_age_range)
    await _edit_or_send(cb, "Введи диапазон возраста через дефис, например <code>20-30</code>:")
    await cb.answer()


@dp.message(FilterState.waiting_age_range, F.text)
async def filter_age_range_input(message: Message, state: FSMContext) -> None:
    m = re.match(r"^\s*(\d{2})\s*[-–—\s]\s*(\d{2})\s*$", message.text)
    if not m:
        await message.answer("Формат: два числа через дефис, например <code>20-30</code>:")
        return
    lo, hi = sorted((int(m.group(1)), int(m.group(2))))
    if lo < 16 or hi > 99:
        await message.answer("Возраст должен быть от 16 до 99:")
        return
    await state.clear()
    db.update_filters(message.from_user.id, min_age=lo, max_age=hi)
    text, kb = _filter_text_and_kb(message.from_user.id)
    await message.answer(text, reply_markup=kb)


@dp.callback_query(F.data == "fheight_custom")
async def cb_filter_height(cb: CallbackQuery, state: FSMContext) -> None:
    await state.set_state(FilterState.waiting_height_range)
    await _edit_or_send(cb, "📏 Введи диапазон роста в см, например <code>160-185</code>:")
    await cb.answer()


@dp.message(FilterState.waiting_height_range, F.text)
async def filter_height_input(message: Message, state: FSMContext) -> None:
    m = re.match(r"^\s*(\d{3})\s*[-–—\s]\s*(\d{3})\s*$", message.text)
    if not m:
        await message.answer("Формат: два числа в см, например <code>160-185</code>:")
        return
    lo, hi = sorted((int(m.group(1)), int(m.group(2))))
    if lo < 120 or hi > 230:
        await message.answer("Рост должен быть от 120 до 230 см:")
        return
    await state.clear()
    db.update_filters(message.from_user.id, min_height=lo, max_height=hi)
    text, kb = _filter_text_and_kb(message.from_user.id)
    await message.answer(text, reply_markup=kb)


@dp.callback_query(F.data == "fweight_custom")
async def cb_filter_weight(cb: CallbackQuery, state: FSMContext) -> None:
    await state.set_state(FilterState.waiting_weight_range)
    await _edit_or_send(cb, "⚖️ Введи диапазон веса в кг, например <code>50-80</code>:")
    await cb.answer()


@dp.message(FilterState.waiting_weight_range, F.text)
async def filter_weight_input(message: Message, state: FSMContext) -> None:
    m = re.match(r"^\s*(\d{2,3})\s*[-–—\s]\s*(\d{2,3})\s*$", message.text)
    if not m:
        await message.answer("Формат: два числа в кг, например <code>50-80</code>:")
        return
    lo, hi = sorted((int(m.group(1)), int(m.group(2))))
    if lo < 35 or hi > 180:
        await message.answer("Вес должен быть от 35 до 180 кг:")
        return
    await state.clear()
    db.update_filters(message.from_user.id, min_weight=lo, max_weight=hi)
    text, kb = _filter_text_and_kb(message.from_user.id)
    await message.answer(text, reply_markup=kb)


@dp.callback_query(F.data == "fcity_toggle")
async def cb_filter_city_toggle(cb: CallbackQuery) -> None:
    u = db.get_user(cb.from_user.id)
    next_val = not bool(u["city_only"]) if u else True
    db.update_filters(cb.from_user.id, city_only=next_val)
    text, kb = _filter_text_and_kb(cb.from_user.id)
    await _edit_or_send(cb, text, reply_markup=kb)
    await cb.answer("Только мой город" if next_val else "Все города")


@dp.callback_query(F.data == "fver_toggle")
async def cb_filter_ver_toggle(cb: CallbackQuery) -> None:
    u = db.get_user(cb.from_user.id)
    next_val = not bool(u["filter_verified_only"]) if u else True
    db.update_filters(cb.from_user.id, verified_only=next_val)
    text, kb = _filter_text_and_kb(cb.from_user.id)
    await _edit_or_send(cb, text, reply_markup=kb)
    await cb.answer("Только верифицированные" if next_val else "Все анкеты")


@dp.callback_query(F.data == "fzodiac_menu")
async def cb_fzodiac_menu(cb: CallbackQuery) -> None:
    rows = [[InlineKeyboardButton(text="Любой знак", callback_data="fzset:")]]
    rows.extend(
        [InlineKeyboardButton(text=z, callback_data=f"fzset:{z}") for z in ZODIAC_SIGNS[i : i + 3]]
        for i in range(0, 12, 3)
    )
    rows.append([InlineKeyboardButton(text="‹ К фильтрам", callback_data="filter_menu")])
    await _edit_or_send(cb, "♈ Выбери фильтр по знаку зодиака:", reply_markup=InlineKeyboardMarkup(inline_keyboard=rows))
    await cb.answer()


@dp.callback_query(F.data.startswith("fzset:"))
async def cb_fzset(cb: CallbackQuery) -> None:
    val = cb.data.split(":", 1)[1]
    db.update_filters(cb.from_user.id, zodiac=val)
    text, kb = _filter_text_and_kb(cb.from_user.id)
    await _edit_or_send(cb, text, reply_markup=kb)
    await cb.answer()


@dp.callback_query(F.data == "ftopic_menu")
async def cb_ftopic_menu(cb: CallbackQuery) -> None:
    rows = [[InlineKeyboardButton(text=label, callback_data=f"ftset:{key}")] for key, label in TOPICS]
    rows.append([InlineKeyboardButton(text="‹ К фильтрам", callback_data="filter_menu")])
    await _edit_or_send(cb, "🎭 Выбери тематику для ленты:", reply_markup=InlineKeyboardMarkup(inline_keyboard=rows))
    await cb.answer()


@dp.callback_query(F.data.startswith("ftset:"))
async def cb_ftset(cb: CallbackQuery) -> None:
    val = cb.data.split(":", 1)[1]
    db.update_filters(cb.from_user.id, topic=val)
    text, kb = _filter_text_and_kb(cb.from_user.id)
    await _edit_or_send(cb, text, reply_markup=kb)
    await cb.answer()


@dp.callback_query(F.data == "fsmoke_menu")
async def cb_fsmoke_menu(cb: CallbackQuery) -> None:
    rows = [[InlineKeyboardButton(text="Не важно", callback_data="fsmset:")]]
    rows.extend([[InlineKeyboardButton(text=s, callback_data=f"fsmset:{s}")] for s in SMOKING_OPTIONS])
    rows.append([InlineKeyboardButton(text="‹ К фильтрам", callback_data="filter_menu")])
    await _edit_or_send(cb, "🚬 Фильтр по курению:", reply_markup=InlineKeyboardMarkup(inline_keyboard=rows))
    await cb.answer()


@dp.callback_query(F.data.startswith("fsmset:"))
async def cb_fsmset(cb: CallbackQuery) -> None:
    val = cb.data.split(":", 1)[1]
    db.update_filters(cb.from_user.id, smoking=val)
    text, kb = _filter_text_and_kb(cb.from_user.id)
    await _edit_or_send(cb, text, reply_markup=kb)
    await cb.answer()


@dp.callback_query(F.data == "fdrink_menu")
async def cb_fdrink_menu(cb: CallbackQuery) -> None:
    rows = [[InlineKeyboardButton(text="Не важно", callback_data="fdrset:")]]
    rows.extend([[InlineKeyboardButton(text=d, callback_data=f"fdrset:{d}")] for d in DRINKING_OPTIONS])
    rows.append([InlineKeyboardButton(text="‹ К фильтрам", callback_data="filter_menu")])
    await _edit_or_send(cb, "🍷 Фильтр по алкоголю:", reply_markup=InlineKeyboardMarkup(inline_keyboard=rows))
    await cb.answer()


@dp.callback_query(F.data.startswith("fdrset:"))
async def cb_fdrset(cb: CallbackQuery) -> None:
    val = cb.data.split(":", 1)[1]
    db.update_filters(cb.from_user.id, drinking=val)
    text, kb = _filter_text_and_kb(cb.from_user.id)
    await _edit_or_send(cb, text, reply_markup=kb)
    await cb.answer()


@dp.callback_query(F.data == "freset")
async def cb_freset(cb: CallbackQuery) -> None:
    db.update_filters(
        cb.from_user.id,
        min_age=18,
        max_age=45,
        city_only=False,
        topic="all",
        min_height=145,
        max_height=215,
        min_weight=40,
        max_weight=130,
        zodiac="",
        smoking="",
        drinking="",
        verified_only=False,
    )
    text, kb = _filter_text_and_kb(cb.from_user.id)
    await _edit_or_send(cb, text, reply_markup=kb)
    await cb.answer("Фильтры сброшены")


# ── Profile Details (Zodiac, Height/Weight/Body, Smoking, Drinking, Job) ─────


@dp.callback_query(F.data == "details_menu")
async def cb_details_menu(cb: CallbackQuery) -> None:
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(text="♈ Знак зодиака", callback_data="set_zodiac_menu"),
                InlineKeyboardButton(text="📏 Рост / Вес / Тип", callback_data="set_body_menu"),
            ],
            [
                InlineKeyboardButton(text="🚬 Курение", callback_data="set_smoke_menu"),
                InlineKeyboardButton(text="🍷 Алкоголь", callback_data="set_drink_menu"),
            ],
            [InlineKeyboardButton(text="💼 Работа / учёба", callback_data="set_occ_menu")],
            [InlineKeyboardButton(text="‹ Назад к профилю", callback_data="profile_back")],
        ]
    )
    await _edit_or_send(cb, "<b>Детали профиля</b>\nПовышают отклик и работают в точных фильтрах:", reply_markup=kb)
    await cb.answer()


@dp.callback_query(F.data == "set_zodiac_menu")
async def cb_zodiac_menu(cb: CallbackQuery) -> None:
    rows = [
        [InlineKeyboardButton(text=z, callback_data=f"zset:{z}") for z in ZODIAC_SIGNS[i : i + 3]]
        for i in range(0, 12, 3)
    ]
    rows.append([InlineKeyboardButton(text="‹ Назад", callback_data="details_menu")])
    await _edit_or_send(cb, "Выбери свой знак зодиака:", reply_markup=InlineKeyboardMarkup(inline_keyboard=rows))
    await cb.answer()


@dp.callback_query(F.data.startswith("zset:"))
async def cb_zset(cb: CallbackQuery) -> None:
    sign = cb.data.split(":", 1)[1]
    db.set_zodiac(cb.from_user.id, sign)
    kb = InlineKeyboardMarkup(inline_keyboard=[[InlineKeyboardButton(text="‹ К деталям", callback_data="details_menu")]])
    await _edit_or_send(cb, f"✅ Знак зодиака сохранён: <b>{utils.esc(sign)}</b>", reply_markup=kb)
    await cb.answer()


@dp.callback_query(F.data == "set_body_menu")
async def cb_body_menu(cb: CallbackQuery, state: FSMContext) -> None:
    await state.set_state(BodyState.waiting_height)
    await _edit_or_send(cb, "📏 Введи свой рост в сантиметрах (например, 178):")
    await cb.answer()


@dp.message(BodyState.waiting_height, F.text)
async def body_height_input(message: Message, state: FSMContext) -> None:
    txt = message.text.strip()
    if not txt.isdigit() or not (120 <= int(txt) <= 230):
        await message.answer("Введи рост числом от 120 до 230 см:")
        return
    await state.update_data(height=f"{txt} см")
    await state.set_state(BodyState.waiting_weight)
    await message.answer("⚖️ Введи свой вес в килограммах (например, 68):")


@dp.message(BodyState.waiting_weight, F.text)
async def body_weight_input(message: Message, state: FSMContext) -> None:
    txt = message.text.strip()
    if not txt.isdigit() or not (35 <= int(txt) <= 180):
        await message.answer("Введи вес числом от 35 до 180 кг:")
        return
    await state.update_data(weight_kg=int(txt))
    await state.set_state(BodyState.waiting_body)
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [
                InlineKeyboardButton(text="Стройное", callback_data="btype:Стройное"),
                InlineKeyboardButton(text="Спортивное", callback_data="btype:Спортивное"),
                InlineKeyboardButton(text="Атлетичное", callback_data="btype:Атлетичное"),
            ],
            [
                InlineKeyboardButton(text="Обычное", callback_data="btype:Обычное"),
                InlineKeyboardButton(text="Полное", callback_data="btype:Полное"),
                InlineKeyboardButton(text="Худощавое", callback_data="btype:Худощавое"),
            ],
        ]
    )
    await message.answer("Выбери телосложение:", reply_markup=kb)


@dp.callback_query(BodyState.waiting_body, F.data.startswith("btype:"))
async def cb_btype(cb: CallbackQuery, state: FSMContext) -> None:
    data = await state.get_data()
    h = data.get("height", "")
    w = data.get("weight_kg", 0)
    b = cb.data.split(":", 1)[1]
    await state.clear()
    db.set_body_info(cb.from_user.id, h, b, weight_kg=w)
    kb = InlineKeyboardMarkup(inline_keyboard=[[InlineKeyboardButton(text="‹ К профилю", callback_data="profile_back")]])
    await _edit_or_send(cb, f"✅ Сохранено: <b>{utils.esc(h)} · {w} кг · {utils.esc(b)}</b>", reply_markup=kb)
    await cb.answer()


@dp.callback_query(F.data == "set_smoke_menu")
async def cb_smoke_menu(cb: CallbackQuery) -> None:
    rows = [[InlineKeyboardButton(text=s, callback_data=f"smset:{s}")] for s in SMOKING_OPTIONS]
    rows.append([InlineKeyboardButton(text="‹ Назад", callback_data="details_menu")])
    await _edit_or_send(cb, "🚬 Твоё отношение к курению:", reply_markup=InlineKeyboardMarkup(inline_keyboard=rows))
    await cb.answer()


@dp.callback_query(F.data.startswith("smset:"))
async def cb_smset(cb: CallbackQuery) -> None:
    val = cb.data.split(":", 1)[1]
    u = db.get_user(cb.from_user.id)
    drink = (u["drinking"] or "") if u else ""
    combo = f"{val} · {drink}" if drink else val
    db.set_habits(cb.from_user.id, combo, smoking=val)
    kb = InlineKeyboardMarkup(inline_keyboard=[[InlineKeyboardButton(text="‹ К деталям", callback_data="details_menu")]])
    await _edit_or_send(cb, f"✅ Сохранено: <b>{utils.esc(val)}</b>", reply_markup=kb)
    await cb.answer()


@dp.callback_query(F.data == "set_drink_menu")
async def cb_drink_menu(cb: CallbackQuery) -> None:
    rows = [[InlineKeyboardButton(text=d, callback_data=f"drset:{d}")] for d in DRINKING_OPTIONS]
    rows.append([InlineKeyboardButton(text="‹ Назад", callback_data="details_menu")])
    await _edit_or_send(cb, "🍷 Твоё отношение к алкоголю:", reply_markup=InlineKeyboardMarkup(inline_keyboard=rows))
    await cb.answer()


@dp.callback_query(F.data.startswith("drset:"))
async def cb_drset(cb: CallbackQuery) -> None:
    val = cb.data.split(":", 1)[1]
    u = db.get_user(cb.from_user.id)
    smoke = (u["smoking"] or "") if u else ""
    combo = f"{smoke} · {val}" if smoke else val
    db.set_habits(cb.from_user.id, combo, drinking=val)
    kb = InlineKeyboardMarkup(inline_keyboard=[[InlineKeyboardButton(text="‹ К деталям", callback_data="details_menu")]])
    await _edit_or_send(cb, f"✅ Сохранено: <b>{utils.esc(val)}</b>", reply_markup=kb)
    await cb.answer()


@dp.callback_query(F.data == "set_occ_menu")
async def cb_occ_menu(cb: CallbackQuery) -> None:
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [InlineKeyboardButton(text="💼 Работаю (указать кем)", callback_data="oset:job")],
            [InlineKeyboardButton(text="🎓 Учусь", callback_data="oset:Учусь")],
            [InlineKeyboardButton(text="💼+🎓 Работаю и учусь", callback_data="oset:Работаю и учусь")],
            [InlineKeyboardButton(text="‹ Назад", callback_data="details_menu")],
        ]
    )
    await _edit_or_send(cb, "💼 Чем занимаешься?", reply_markup=kb)
    await cb.answer()


@dp.callback_query(F.data.startswith("oset:"))
async def cb_oset(cb: CallbackQuery, state: FSMContext) -> None:
    val = cb.data.split(":", 1)[1]
    if val == "job":
        await state.set_state(OccState.waiting_job)
        await _edit_or_send(cb, "✍️ Напиши, кем работаешь:")
        await cb.answer()
        return
    db.set_occupation(cb.from_user.id, val)
    kb = InlineKeyboardMarkup(inline_keyboard=[[InlineKeyboardButton(text="‹ К деталям", callback_data="details_menu")]])
    await _edit_or_send(cb, f"✅ Сохранено: <b>{utils.esc(val)}</b>", reply_markup=kb)
    await cb.answer()


@dp.message(OccState.waiting_job, F.text)
async def occ_job_input(message: Message, state: FSMContext) -> None:
    job = message.text.strip()[:60]
    await state.clear()
    db.set_occupation(message.from_user.id, f"Работаю: {job}")
    await message.answer(f"✅ Сохранено: <b>Работаю: {utils.esc(job)}</b>")


@dp.callback_query(F.data == "start_verify")
async def cb_start_verify(cb: CallbackQuery, state: FSMContext) -> None:
    await state.set_state(VerifyState.waiting_proof)
    await _edit_or_send(
        cb,
        "✅ <b>Верификация профиля</b>\n"
        "Пришли селфи-фото или кружочек с жестом ✌️, чтобы получить галочку ✅.",
    )
    await cb.answer()


@dp.message(VerifyState.waiting_proof, F.photo | F.video_note)
async def verify_proof_received(message: Message, state: FSMContext) -> None:
    await state.clear()
    db.set_verified(message.from_user.id, True)
    await message.answer("✅ <b>Профиль верифицирован!</b> Значок ✅ уже в анкете.")


@dp.callback_query(F.data == "toggle_active")
async def cb_toggle_active(cb: CallbackQuery) -> None:
    active = db.toggle_active(cb.from_user.id)
    await cb.answer("Анкета активна ✅" if active else "Анкета скрыта ⏸", show_alert=True)


@dp.callback_query(F.data == "toggle_incognito")
async def cb_toggle_incognito(cb: CallbackQuery) -> None:
    inc = db.toggle_incognito(cb.from_user.id)
    await cb.answer("🕶 Режим Невидимки включён" if inc else "🕶 Режим Невидимки выключен", show_alert=True)


# ── Zodiac Compatibility ─────────────────────────────────────────────────────


@dp.message(F.text == "🔮 Совместимость")
async def zodiac_compat(message: Message) -> None:
    rows = [
        [InlineKeyboardButton(text=z, callback_data=f"zcmp:{z}") for z in ZODIAC_SIGNS[i : i + 3]]
        for i in range(0, 12, 3)
    ]
    await message.answer(
        "🔮 Выбери знак зодиака человека, чтобы проверить совместимость:",
        reply_markup=InlineKeyboardMarkup(inline_keyboard=rows),
    )


@dp.callback_query(F.data == "compat_inline")
async def cb_compat_inline(cb: CallbackQuery) -> None:
    rows = [
        [InlineKeyboardButton(text=z, callback_data=f"zcmp:{z}") for z in ZODIAC_SIGNS[i : i + 3]]
        for i in range(0, 12, 3)
    ]
    await _edit_or_send(cb, "🔮 Выбери знак зодиака для расчёта:", reply_markup=InlineKeyboardMarkup(inline_keyboard=rows))
    await cb.answer()


@dp.callback_query(F.data.startswith("zcmp:"))
async def cb_zcmp(cb: CallbackQuery) -> None:
    other = cb.data.split(":", 1)[1]
    u = db.get_user(cb.from_user.id)
    mine = u["zodiac"] if u and u["zodiac"] else "Овен"
    score, verdict = utils.zodiac_compatibility(mine, other)
    await _edit_or_send(
        cb,
        f"🔮 <b>{utils.esc(mine)} + {utils.esc(other)}</b>\n"
        "────────────\n"
        f"• Совместимость вайба: <b>{score}%</b> ⚡\n"
        f"• {verdict}",
    )
    await cb.answer()


# ── Subscriptions & Stars Monetization ───────────────────────────────────────


@dp.message(Command("plans"))
@dp.message(F.text.in_({"⚡ Подписки / Stars", "⚡ Буст / Stars"}))
async def boost_menu(message: Message) -> None:
    await _send_plans_menu(message, message.from_user.id)


@dp.callback_query(F.data == "open_plans")
async def cb_open_plans(cb: CallbackQuery) -> None:
    await cb.answer()
    await _send_plans_menu(cb.message, cb.from_user.id)


@dp.callback_query(F.data.startswith("buy:"))
async def cb_buy(cb: CallbackQuery) -> None:
    item = cb.data.split(":", 1)[1]
    if item not in STARS_PRODUCTS:
        await cb.answer("Неизвестный товар", show_alert=True)
        return
    title, desc, amount = STARS_PRODUCTS[item]
    await cb.bot.send_invoice(
        chat_id=cb.from_user.id,
        title=title,
        description=desc,
        payload=f"stars:{item}",
        currency="XTR",
        prices=[LabeledPrice(label=title, amount=amount)],
    )
    await cb.answer()


@dp.pre_checkout_query()
async def pre_checkout(query: PreCheckoutQuery) -> None:
    valid = {f"stars:{k}" for k in STARS_PRODUCTS}
    if query.invoice_payload not in valid:
        await query.answer(ok=False, error_message="Некорректный товар")
        return
    await query.answer(ok=True)


@dp.message(F.successful_payment)
async def on_payment(message: Message) -> None:
    sp = message.successful_payment
    uid = message.from_user.id
    payload = sp.invoice_payload
    charge_id = sp.telegram_payment_charge_id
    is_new = db.record_payment(uid, charge_id, payload, sp.total_amount, sp.currency)
    if not is_new:
        await message.answer("✅ Этот платёж уже был обработан ранее.")
        return

    db.log_event(uid, "payment_succeeded", payload)
    if payload == "stars:sub_lite":
        db.activate_subscription(uid, "lite", days=30)
        await message.answer("✨ <b>Тариф Lite активирован на 30 дней!</b> Открыты «Кто лайкнул» и точные фильтры.")
    elif payload == "stars:sub_plus":
        db.activate_subscription(uid, "plus", days=30)
        await message.answer("🔥 <b>Тариф Plus активирован на 30 дней!</b> Безлимит свайпов, 5 суперлайков и буст уже твои.")
    elif payload == "stars:sub_premium":
        db.activate_subscription(uid, "premium", days=30)
        await message.answer("👑 <b>Premium Black активирован на 30 дней!</b> Максимальный приоритет ×5 и режим Невидимки доступны.")
    elif payload == "stars:boost":
        db.activate_boost(uid, hours=24)
        await message.answer("🚀 <b>Буст активирован на 24 часа!</b> Твоя анкета в топе.")
    elif payload == "stars:superlikes":
        db.add_superlikes(uid, 5)
        await message.answer("⭐ <b>+5 Суперлайков начислено!</b>")
    elif payload == "stars:likes":
        likes = db.get_incoming_likes(uid)
        if not likes:
            await message.answer("Пока новых входящих лайков нет.")
            return
        lines = [
            f"• <b>{utils.esc(r['name'])}, {r['age']}</b> ({utils.esc(r['city'])})"
            for r in likes
        ]
        await message.answer("💌 <b>Тебя лайкнули:</b>\n" + "\n".join(lines))


# ── Matches & Match Chat ─────────────────────────────────────────────────────


@dp.callback_query(F.data.startswith("chat:"))
async def cb_start_chat(cb: CallbackQuery) -> None:
    partner_id = int(cb.data.split(":", 1)[1])
    db.set_active_chat(cb.from_user.id, partner_id)
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [InlineKeyboardButton(text="🔗 Обменяться контактами", callback_data=f"share:{partner_id}")],
            [
                InlineKeyboardButton(text="🎲 Подкинуть тему", callback_data=f"icebreaker:{partner_id}"),
                InlineKeyboardButton(text="❌ Выйти из чата", callback_data="endchat"),
            ],
            [InlineKeyboardButton(text="🗑 Удалить из мэтчей", callback_data=f"delmatch:{partner_id}")],
        ]
    )
    await cb.message.answer(
        "💬 <b>Анонимный чат открыт!</b>\n"
        "Пиши текст, отправляй голосовые, стикеры или фото — бот перешлёт собеседнику.",
        reply_markup=kb,
    )
    await cb.answer()


@dp.callback_query(F.data.startswith("share:"))
async def cb_share_contact(cb: CallbackQuery) -> None:
    partner_id = int(cb.data.split(":", 1)[1])
    both_shared = db.share_contact(cb.from_user.id, partner_id)
    if both_shared:
        me = db.get_user(cb.from_user.id)
        them = db.get_user(partner_id)
        my_link = f"@{utils.esc(me['username'])}" if me and me["username"] else f'<a href="tg://user?id={cb.from_user.id}">Профиль</a>'
        their_link = f"@{utils.esc(them['username'])}" if them and them["username"] else f'<a href="tg://user?id={partner_id}">Профиль</a>'
        await cb.message.answer(f"🎉 Вы оба согласились! Контакт собеседника: {their_link}")
        await utils.safe_send_message(cb.bot, partner_id, f"🎉 Вы оба согласились! Контакт собеседника: {my_link}")
    else:
        await cb.message.answer("✅ Запрос на обмен контактами отправлен! Ждём согласия собеседника.")
        kb = InlineKeyboardMarkup(
            inline_keyboard=[[InlineKeyboardButton(text="🔗 Принять и обменяться", callback_data=f"share:{cb.from_user.id}")]]
        )
        await utils.safe_send_message(cb.bot, partner_id, "💌 Собеседник хочет обменяться Telegram-контактами!", reply_markup=kb)
    await cb.answer()


@dp.callback_query(F.data == "endchat")
async def cb_end_chat(cb: CallbackQuery) -> None:
    partner_id = db.end_chat_pair(cb.from_user.id)
    if partner_id:
        await utils.safe_send_message(cb.bot, partner_id, "💬 Собеседник завершил анонимный чат.", reply_markup=main_menu())
    await cb.message.answer("Чат закрыт. Возвращайся к анкетам!", reply_markup=main_menu())
    await cb.answer()


@dp.callback_query(F.data.startswith("delmatch:"))
async def cb_del_match(cb: CallbackQuery) -> None:
    partner_id = int(cb.data.split(":", 1)[1])
    db.delete_match(cb.from_user.id, partner_id)
    await cb.message.answer("🗑 Контакт удалён из ваших мэтчей.", reply_markup=main_menu())
    await cb.answer()


@dp.callback_query(F.data == "undo_skip")
async def cb_undo_skip(cb: CallbackQuery) -> None:
    prev_id = db.undo_last_skip(cb.from_user.id)
    if not prev_id:
        await cb.answer("Нечего возвращать", show_alert=True)
        return
    cand = db.get_user(prev_id)
    await cb.answer("↩️ Возвращаем анкету")
    if cand:
        await show_candidate(cb.message, cb.from_user.id, cand=cand)


@dp.callback_query(F.data.startswith("report:"))
async def cb_report(cb: CallbackQuery) -> None:
    target_id = int(cb.data.split(":", 1)[1])
    db.report_user(cb.from_user.id, target_id)
    try:
        await cb.message.edit_reply_markup(reply_markup=None)
    except TelegramBadRequest:
        pass
    await cb.answer("⚠️ Жалоба отправлена, анкета скрыта")
    await show_candidate(cb.message, cb.from_user.id)


@dp.callback_query(F.data.startswith("likemsg:"))
async def cb_likemsg(cb: CallbackQuery, state: FSMContext) -> None:
    target_id = int(cb.data.split(":", 1)[1])
    await state.set_state(LikeMsgState.waiting_text)
    await state.update_data(target_id=target_id)
    await cb.message.answer("💌 Напиши короткое сообщение к лайку (или /cancel):")
    await cb.answer()


@dp.message(LikeMsgState.waiting_text, F.text)
async def send_likemsg(message: Message, state: FSMContext) -> None:
    uid = message.from_user.id
    data = await state.get_data()
    target_id = data["target_id"]
    await state.clear()
    txt = message.text.strip()[:200]
    matched = db.save_like(uid, target_id, True, txt)
    await utils.safe_send_message(
        message.bot,
        target_id,
        f"💌 Тебе пришёл лайк с сообщением:\n<blockquote>{utils.esc(txt)}</blockquote>",
    )
    if matched:
        await _notify_match(message.bot, message, uid, target_id)
    else:
        await message.answer("💌 Лайк с сообщением отправлен!")
    await show_candidate(message, uid)


@dp.message(Command("matches"))
@dp.message(F.text.in_({"💞 Мэтчи", "💞 Мои мэтчи"}))
async def my_matches(message: Message) -> None:
    matches = db.get_matches(message.from_user.id)
    if not matches:
        await message.answer("Пока нет мэтчей — ставь ❤️ в ленте или знакомься в «Искре»!")
        return
    kb = InlineKeyboardMarkup(
        inline_keyboard=[
            [InlineKeyboardButton(text=f"💬 {m['name']}, {m['age']}", callback_data=f"chat:{m['user_id']}")]
            for m in matches
        ]
    )
    await message.answer("💞 <b>Твои мэтчи</b> (нажми, чтобы написать внутри бота):", reply_markup=kb)


# ── Mutual Blind Chat (Анонимный чат «Искра» по темам с обменом анкетами) ────


async def _start_blind_flow(bot: Bot, target_msg: Message, uid: int, topic: str = "all") -> None:
    if not db.get_user(uid):
        await target_msg.answer("Сначала создай анкету через /start.")
        return
    if db.get_active_chat(uid):
        kb = InlineKeyboardMarkup(
            inline_keyboard=[[InlineKeyboardButton(text="❌ Завершить текущий чат", callback_data="endchat")]]
        )
        await target_msg.answer("У тебя уже открыт анонимный чат — пиши прямо сюда или выйди из него:", reply_markup=kb)
        return

    partner_id = db.find_or_queue_blind(uid, topic=topic)
    topic_label = utils.TOPICS_MAP.get(topic, "Все темы")
    if not partner_id:
        kb = InlineKeyboardMarkup(
            inline_keyboard=[[InlineKeyboardButton(text="❌ Отменить поиск", callback_data="blind_cancel")]]
        )
        await target_msg.answer(
            f"🎭 <b>Ищем случайного собеседника ({utils.esc(topic_label)})…</b>\n"
            "Как только кто-то подключится, откроется закрытый чат без фото и имён.",
            reply_markup=kb,
        )
        return

    db.start_blind_session(uid, partner_id, topic=topic)
    db.log_event(uid, "blind_started", f"{topic}:{partner_id}")

    def _blind_kb(other_id: int) -> InlineKeyboardMarkup:
        return InlineKeyboardMarkup(
            inline_keyboard=[
                [InlineKeyboardButton(text="🔥 Зашло! Обменяться анкетами", callback_data=f"blind_reveal:{other_id}")],
                [
                    InlineKeyboardButton(text="🎲 Подкинуть тему", callback_data=f"icebreaker:{other_id}"),
                    InlineKeyboardButton(text="❌ Выйти", callback_data="endchat"),
                ],
            ]
        )

    intro = (
        f"🎭 <b>Собеседник найден!</b> · Тема: <b>{utils.esc(topic_label)}</b>\n"
        "────────────\n"
        "Общайтесь анонимно (текст, голос, стикеры, фото).\n"
        "Если сообщение реально зашло — жмите «🔥 Зашло! Обменяться анкетами», а дальше решите, лайкать или нет."
    )
    await target_msg.answer(intro, reply_markup=_blind_kb(partner_id))
    await utils.safe_send_message(bot, partner_id, intro, reply_markup=_blind_kb(uid))


@dp.message(Command("blind"))
@dp.message(F.text.in_({"🎭 Анонимный чат", "🎭 Анонимное знакомство"}))
async def blind_date(message: Message) -> None:
    rows = [
        [InlineKeyboardButton(text=label, callback_data=f"blind_topic:{key}") for key, label in TOPICS[i : i + 2]]
        for i in range(0, len(TOPICS), 2)
    ]
    await message.answer(
        "🎭 <b>Анонимный чат «Искра»</b>\nВыбери тему — подберём случайного собеседника без фото и имён:",
        reply_markup=InlineKeyboardMarkup(inline_keyboard=rows),
    )


@dp.callback_query(F.data.startswith("blind_topic:"))
async def cb_blind_topic(cb: CallbackQuery) -> None:
    topic = cb.data.split(":", 1)[1]
    await cb.answer()
    await _start_blind_flow(cb.bot, cb.message, cb.from_user.id, topic=topic)


@dp.callback_query(F.data == "go_blind")
async def cb_go_blind(cb: CallbackQuery) -> None:
    await cb.answer()
    await _start_blind_flow(cb.bot, cb.message, cb.from_user.id, topic="all")


@dp.callback_query(F.data == "blind_cancel")
async def cb_blind_cancel(cb: CallbackQuery) -> None:
    db.leave_blind_queue(cb.from_user.id)
    await _edit_or_send(cb, "Поиск анонимного собеседника отменён.")
    await cb.answer("Поиск отменён")


@dp.callback_query(F.data.startswith("blind_reveal:"))
async def cb_blind_reveal(cb: CallbackQuery) -> None:
    uid = cb.from_user.id
    partner_id = int(cb.data.split(":", 1)[1])
    status = db.request_blind_reveal(uid, partner_id)

    if status == "none":
        await cb.answer("Сессия уже завершена", show_alert=True)
        return
    if status == "already":
        await cb.answer("Анкеты уже открыты!", show_alert=True)
        return
    if status == "waiting":
        await cb.answer("Запрос отправлен!")
        await cb.message.answer(
            "⏳ <b>Запрос на обмен анкетами отправлен.</b>\n"
            "Анкеты откроются сразу, как только собеседник подтвердит."
        )
        kb_partner = InlineKeyboardMarkup(
            inline_keyboard=[
                [InlineKeyboardButton(text="🔥 Зашло! Обменяться анкетами", callback_data=f"blind_reveal:{uid}")]
            ]
        )
        await utils.safe_send_message(
            cb.bot,
            partner_id,
            "🔥 <b>Собеседнику зашло общение — он(а) готов(а) обменяться анкетами!</b>\n"
            "Нажми кнопку ниже, чтобы открыть профили друг друга:",
            reply_markup=kb_partner,
        )
        return

    me = db.get_user(uid)
    them = db.get_user(partner_id)
    if not me or not them:
        await cb.answer("Анкета не найдена", show_alert=True)
        return

    await cb.answer("👀 Анкеты открыты!")
    db.log_event(uid, "blind_revealed", str(partner_id))

    def _vote_kb(other_id: int) -> InlineKeyboardMarkup:
        return InlineKeyboardMarkup(
            inline_keyboard=[
                [
                    InlineKeyboardButton(text="❤️ Лайкнуть", callback_data=f"blind_vote:like:{other_id}"),
                    InlineKeyboardButton(text="👎 Пропустить", callback_data=f"blind_vote:skip:{other_id}"),
                ]
            ]
        )

    await cb.message.answer_photo(
        them["photo_id"],
        caption=utils.format_candidate_caption(them, GOALS, prefix="👀 Взаимный обмен анкетами!", viewer_zodiac=me["zodiac"]),
        reply_markup=_vote_kb(partner_id),
    )
    await utils.safe_send_photo(
        cb.bot,
        partner_id,
        me["photo_id"],
        caption=utils.format_candidate_caption(me, GOALS, prefix="👀 Взаимный обмен анкетами!", viewer_zodiac=them["zodiac"]),
        reply_markup=_vote_kb(uid),
    )


@dp.callback_query(F.data.startswith("blind_vote:"))
async def cb_blind_vote(cb: CallbackQuery) -> None:
    parts = cb.data.split(":")
    if len(parts) != 3 or not parts[2].isdigit():
        await cb.answer()
        return
    uid = cb.from_user.id
    _, action, partner_str = parts
    partner_id = int(partner_str)
    is_like = action == "like"

    try:
        await cb.message.edit_reply_markup(reply_markup=None)
    except TelegramBadRequest:
        pass

    matched = db.save_like(uid, partner_id, is_like, source="blind")
    if not is_like:
        db.end_chat_pair(uid)
        await cb.answer("👎 Пропущено")
        await cb.message.answer("Анкета пропущена. Анонимный чат завершён.", reply_markup=main_menu())
        await utils.safe_send_message(
            cb.bot,
            partner_id,
            "🎭 Собеседник завершил знакомство после обмена анкетами.",
            reply_markup=main_menu(),
        )
        return

    if matched:
        await cb.answer("⚡ Взаимный вайб!")
        await _notify_match(cb.bot, cb.message, uid, partner_id)
    else:
        await cb.answer("❤️ Лайк отправлен!")
        await cb.message.answer("❤️ Лайк отправлен! Если собеседник ответит взаимностью — случится мэтч.")


@dp.callback_query(F.data.startswith("icebreaker:"))
async def cb_icebreaker(cb: CallbackQuery) -> None:
    partner_id = int(cb.data.split(":", 1)[1])
    topic = random.choice(ICEBREAKERS)
    text = f"🎲 <b>Тема для разговора:</b>\n<blockquote>{utils.esc(topic)}</blockquote>"
    await cb.answer("🎲 Тема отправлена!")
    await cb.message.answer(text)
    await utils.safe_send_message(cb.bot, partner_id, text)


# ── Anonymous Chat Relay (must stay LAST) ────────────────────────────────────


@dp.message(F.text | F.voice | F.sticker | F.photo)
async def relay_anon_chat(message: Message) -> None:
    if message.text and (message.text.startswith("/") or message.text in MENU_TEXTS):
        return
    uid = message.from_user.id
    partner_id = db.get_active_chat(uid)
    if not partner_id:
        return

    is_blind = db.is_blind_session(uid, partner_id)
    if is_blind:
        kb = InlineKeyboardMarkup(
            inline_keyboard=[
                [InlineKeyboardButton(text="🔥 Зашло! Обменяться анкетами", callback_data=f"blind_reveal:{uid}")]
            ]
        )
    else:
        kb = InlineKeyboardMarkup(
            inline_keyboard=[[InlineKeyboardButton(text="💬 Ответить", callback_data=f"chat:{uid}")]]
        )

    sent = None
    if message.text:
        sent = await utils.safe_send_message(
            message.bot, partner_id, f"💬 <b>Аноним:</b> {utils.esc(message.text)}", reply_markup=kb
        )
    elif message.voice:
        sent = await utils.safe_send_voice(message.bot, partner_id, message.voice.file_id, reply_markup=kb)
    elif message.sticker:
        sent = await utils.safe_send_sticker(message.bot, partner_id, message.sticker.file_id, reply_markup=kb)
    elif message.photo:
        cap = f"💬 <b>Аноним:</b> {utils.esc(message.caption)}" if message.caption else "💬 <b>Аноним</b> (фото)"
        sent = await utils.safe_send_photo(
            message.bot, partner_id, message.photo[-1].file_id, caption=cap[:1000], reply_markup=kb
        )

    if sent is None:
        await message.answer("Не удалось доставить сообщение (возможно, собеседник остановил бота).")


async def _start_health_server() -> web.AppRunner | None:
    app = web.Application()

    async def health(_request: web.Request) -> web.Response:
        with db._connect() as conn:
            conn.execute("SELECT 1")
        return web.json_response({"status": "ok"})

    app.router.add_get("/health", health)
    runner = web.AppRunner(app)
    await runner.setup()
    port = int(os.getenv("HEALTH_PORT", "8080"))
    try:
        site = web.TCPSite(runner, "0.0.0.0", port)
        await site.start()
        logger.info("Health endpoint listening on :%s/health", port)
        return runner
    except OSError as e:
        logger.warning("Health endpoint skipped (port %s unavailable): %s", port, e)
        await runner.cleanup()
        return None


async def main() -> None:
    db.init_db()
    if not BOT_TOKEN:
        raise RuntimeError("Set BOT_TOKEN in .env")
    bot = Bot(BOT_TOKEN, default=DefaultBotProperties(parse_mode=ParseMode.HTML))
    await bot.set_my_commands(
        [
            BotCommand(command="start", description="Запуск, Mini App и меню"),
            BotCommand(command="feed", description="Смотреть анкеты"),
            BotCommand(command="blind", description="Анонимный чат «Искра»"),
            BotCommand(command="matches", description="Мои мэтчи"),
            BotCommand(command="ranks", description="Ранги и топ анкет"),
            BotCommand(command="plans", description="Подписки и Telegram Stars"),
            BotCommand(command="profile", description="Моя анкета и точные фильтры"),
            BotCommand(command="invite", description="Пригласить друга (+10 свайпов)"),
            BotCommand(command="cancel", description="Отменить текущее действие"),
        ]
    )
    if WEBAPP_URL.startswith("https://"):
        try:
            await bot.set_chat_menu_button(
                menu_button=MenuButtonWebApp(text="MogVibe", web_app=WebAppInfo(url=WEBAPP_URL))
            )
        except Exception as e:
            logger.warning("Failed to set WebApp menu button: %s", e)

    health_runner = await _start_health_server()
    try:
        await dp.start_polling(bot)
    finally:
        if health_runner:
            await health_runner.cleanup()
        await bot.session.close()


if __name__ == "__main__":
    asyncio.run(main())
