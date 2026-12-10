import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import express, { type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  ANON_LIKE_STARS_COST,
  CARD_FRAMES,
  DIRECT_CHAT_STARS_COST,
  GAME_REVIVE_STARS_COST,
  HIDDEN_GIFT_STARS_COST,
  ONE_TIME_PRODUCTS,
  PIXEL_GIFTS,
  SUBSCRIPTION_PLANS,
  TELEGRAM_STAR_GIFTS,
  WHEEL_REWARDS,
  canAccessFeature,
  canUseTierItem,
  generateBlindReply,
  getDailyRoomMessagesLimit,
  getDailyWheelSpinsLimit,
  getEffectiveDailySwipeLimit,
  getMiniGameRewardForScore,
  getPlanPrice,
  matchesFilters,
} from './src/lib/domain';
import type {
  AnonRoomMessage,
  BillingCycle,
  BlindMode,
  CardFrameId,
  ChatMessage,
  DrinkingHabit,
  GameLeaderboardEntry,
  Gender,
  GiftInboxItem,
  GoalKey,
  IncomingLikeItem,
  LookFor,
  MatchItem,
  MiniGameId,
  PostItem,
  PostMoodTheme,
  Profile,
  SmokingHabit,
  SubscriptionTier,
  TopicKey,
  UserFilters,
} from './src/types';

const PORT = Number(process.env.PORT || 3000);
const DB_PATH = process.env.DB_PATH || path.join(process.cwd(), 'mogvibe.db');
const BOT_TOKEN = process.env.BOT_TOKEN || '';

const dbDir = path.dirname(DB_PATH);
if (dbDir && dbDir !== '.') {
  fs.mkdirSync(dbDir, { recursive: true });
}

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode=WAL;');
db.exec('PRAGMA foreign_keys=ON;');

function initDatabase(): void {
  db.exec(`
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

    CREATE TABLE IF NOT EXISTS chat_messages (
      id TEXT PRIMARY KEY,
      room_key TEXT NOT NULL,
      sender_id INTEGER NOT NULL,
      text TEXT NOT NULL,
      is_system INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS web_blind_sessions (
      session_id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      partner_id INTEGER NOT NULL,
      topic TEXT NOT NULL DEFAULT 'all',
      mode TEXT NOT NULL DEFAULT 'spark',
      status TEXT NOT NULL DEFAULT 'chatting',
      my_reveal INTEGER DEFAULT 0,
      partner_reveal INTEGER DEFAULT 0,
      vibe_score INTEGER DEFAULT 22,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS anon_room_messages (
      id TEXT PRIMARY KEY,
      topic TEXT NOT NULL,
      sender_id INTEGER NOT NULL,
      alias TEXT NOT NULL,
      mask_hue TEXT NOT NULL DEFAULT '#2CE8C6',
      text TEXT NOT NULL,
      is_vip INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS posts (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      topic TEXT NOT NULL DEFAULT 'romance',
      text TEXT NOT NULL,
      mood_theme TEXT NOT NULL DEFAULT 'sunset',
      likes_count INTEGER DEFAULT 0,
      anon_likes_count INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS post_likes (
      post_id TEXT NOT NULL,
      user_id INTEGER NOT NULL,
      is_anonymous INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (post_id, user_id, is_anonymous)
    );

    CREATE TABLE IF NOT EXISTS game_scores (
      user_id INTEGER NOT NULL,
      game_id TEXT NOT NULL,
      best_score INTEGER DEFAULT 0,
      wins_count INTEGER DEFAULT 0,
      partner_name TEXT DEFAULT '',
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (user_id, game_id)
    );

    CREATE TABLE IF NOT EXISTS gifts (
      id TEXT PRIMARY KEY,
      from_user_id INTEGER NOT NULL,
      to_user_id INTEGER NOT NULL,
      gift_id TEXT NOT NULL,
      gift_name TEXT NOT NULL,
      is_hidden INTEGER DEFAULT 0,
      is_tg_relay INTEGER DEFAULT 0,
      is_unboxed INTEGER DEFAULT 0,
      stars_cost INTEGER DEFAULT 0,
      note TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);

  const alterColumns = [
    "ALTER TABLE users ADD COLUMN zodiac TEXT DEFAULT ''",
    "ALTER TABLE users ADD COLUMN height TEXT DEFAULT ''",
    "ALTER TABLE users ADD COLUMN body_type TEXT DEFAULT ''",
    "ALTER TABLE users ADD COLUMN habits TEXT DEFAULT ''",
    "ALTER TABLE users ADD COLUMN occupation TEXT DEFAULT ''",
    'ALTER TABLE users ADD COLUMN is_verified INTEGER DEFAULT 0',
    'ALTER TABLE users ADD COLUMN is_blocked INTEGER DEFAULT 0',
    'ALTER TABLE users ADD COLUMN referred_by INTEGER',
    'ALTER TABLE users ADD COLUMN bonus_swipes INTEGER DEFAULT 0',
    'ALTER TABLE users ADD COLUMN referral_count INTEGER DEFAULT 0',
    'ALTER TABLE users ADD COLUMN min_age INTEGER DEFAULT 18',
    'ALTER TABLE users ADD COLUMN max_age INTEGER DEFAULT 40',
    'ALTER TABLE users ADD COLUMN city_only INTEGER DEFAULT 0',
    'ALTER TABLE users ADD COLUMN streak_days INTEGER DEFAULT 1',
    "ALTER TABLE users ADD COLUMN last_active_date TEXT DEFAULT ''",
    // Extended v2 columns shared with bot & mini-app
    'ALTER TABLE users ADD COLUMN height_cm INTEGER DEFAULT 174',
    'ALTER TABLE users ADD COLUMN weight_kg INTEGER DEFAULT 66',
    "ALTER TABLE users ADD COLUMN smoking TEXT DEFAULT 'Не курю'",
    "ALTER TABLE users ADD COLUMN drinking TEXT DEFAULT 'По праздникам'",
    "ALTER TABLE users ADD COLUMN topic TEXT DEFAULT 'romance'",
    "ALTER TABLE users ADD COLUMN interests_json TEXT DEFAULT '[]'",
    "ALTER TABLE users ADD COLUMN photos_json TEXT DEFAULT '[]'",
    "ALTER TABLE users ADD COLUMN accent_hue TEXT DEFAULT '#FF3B5C'",
    'ALTER TABLE users ADD COLUMN distance_km INTEGER DEFAULT 4',
    'ALTER TABLE users ADD COLUMN is_online INTEGER DEFAULT 1',
    'ALTER TABLE users ADD COLUMN is_incognito INTEGER DEFAULT 0',
    'ALTER TABLE users ADD COLUMN likes_count INTEGER DEFAULT 0',
    "ALTER TABLE users ADD COLUMN subscription_tier TEXT DEFAULT 'free'",
    'ALTER TABLE users ADD COLUMN subscription_until TEXT',
    'ALTER TABLE users ADD COLUMN superlikes_left INTEGER DEFAULT 1',
    'ALTER TABLE users ADD COLUMN boosts_left INTEGER DEFAULT 0',
    'ALTER TABLE users ADD COLUMN rewinds_left INTEGER DEFAULT 1',
    'ALTER TABLE users ADD COLUMN likes_unlocked INTEGER DEFAULT 0',
    "ALTER TABLE users ADD COLUMN filter_topic TEXT DEFAULT 'all'",
    'ALTER TABLE users ADD COLUMN filter_min_height INTEGER DEFAULT 145',
    'ALTER TABLE users ADD COLUMN filter_max_height INTEGER DEFAULT 215',
    'ALTER TABLE users ADD COLUMN filter_min_weight INTEGER DEFAULT 40',
    'ALTER TABLE users ADD COLUMN filter_max_weight INTEGER DEFAULT 130',
    "ALTER TABLE users ADD COLUMN filter_zodiac TEXT DEFAULT ''",
    "ALTER TABLE users ADD COLUMN filter_smoking TEXT DEFAULT ''",
    "ALTER TABLE users ADD COLUMN filter_drinking TEXT DEFAULT ''",
    'ALTER TABLE users ADD COLUMN filter_verified_only INTEGER DEFAULT 0',
    'ALTER TABLE users ADD COLUMN filter_max_distance INTEGER DEFAULT 250',
    "ALTER TABLE users ADD COLUMN filter_search_city TEXT DEFAULT ''",
    "ALTER TABLE users ADD COLUMN birth_date TEXT DEFAULT '2000-08-14'",
    "ALTER TABLE users ADD COLUMN mood_status TEXT DEFAULT 'Ищу кофе и прогулку'",
    "ALTER TABLE users ADD COLUMN card_frame TEXT DEFAULT 'classic'",
    'ALTER TABLE users ADD COLUMN wheel_spins_today INTEGER DEFAULT 0',
    "ALTER TABLE users ADD COLUMN wheel_spin_date TEXT DEFAULT ''",
    'ALTER TABLE users ADD COLUMN room_msgs_today INTEGER DEFAULT 0',
    "ALTER TABLE users ADD COLUMN room_msg_date TEXT DEFAULT ''",
    'ALTER TABLE users ADD COLUMN stars_balance INTEGER DEFAULT 50',
    'ALTER TABLE users ADD COLUMN games_won_today INTEGER DEFAULT 0',
    "ALTER TABLE users ADD COLUMN games_won_date TEXT DEFAULT ''",
    'ALTER TABLE likes ADD COLUMN is_superlike INTEGER DEFAULT 0',
    'ALTER TABLE likes ADD COLUMN is_anonymous INTEGER DEFAULT 0',
    "ALTER TABLE matches ADD COLUMN source TEXT DEFAULT 'swipe'",
    'ALTER TABLE matches ADD COLUMN is_direct_request INTEGER DEFAULT 0',
    'ALTER TABLE matches ADD COLUMN direct_initiator_id INTEGER',
    "ALTER TABLE matches ADD COLUMN request_status TEXT DEFAULT 'accepted'",
    "ALTER TABLE chat_messages ADD COLUMN gift_id TEXT DEFAULT ''",
    "ALTER TABLE chat_messages ADD COLUMN gift_record_id TEXT DEFAULT ''",
    'ALTER TABLE chat_messages ADD COLUMN is_hidden_gift INTEGER DEFAULT 0',
    'ALTER TABLE chat_messages ADD COLUMN is_tg_relay INTEGER DEFAULT 0',
    "ALTER TABLE web_blind_sessions ADD COLUMN mode TEXT DEFAULT 'spark'",
  ];

  for (const sql of alterColumns) {
    try {
      db.exec(sql);
    } catch {
      // Column already exists
    }
  }
}

interface SeedProfileRow {
  userId: number;
  username: string;
  name: string;
  age: number;
  gender: Gender;
  lookFor: LookFor;
  goal: GoalKey;
  topic: Exclude<TopicKey, 'all'>;
  city: string;
  distanceKm: number;
  bio: string;
  photos: string[];
  accentHue: string;
  zodiac: string;
  heightCm: number;
  weightKg: number;
  bodyType: string;
  smoking: SmokingHabit;
  drinking: DrinkingHabit;
  occupation: string;
  interests: string[];
  isVerified: boolean;
  isOnline: boolean;
  likesCount: number;
  subscriptionTier: SubscriptionTier;
}

const SEED_PROFILES: SeedProfileRow[] = [
  {
    userId: 1001,
    username: 'alina_twilight',
    name: 'Алина',
    age: 24,
    gender: 'f',
    lookFor: 'all',
    goal: 'love',
    topic: 'night_vibe',
    city: 'Москва',
    distanceKm: 2,
    bio: 'Арт-директор, обожаю веранды на крышах, джаз на виниле и спонтанные ночные поездки за вкусным раменом.',
    photos: ['/src/assets/images/pixel_alina_romance_1796817762123.jpg'],
    accentHue: '#FF3E6C',
    zodiac: 'Скорпион',
    heightCm: 169,
    weightKg: 54,
    bodyType: 'Стройное',
    smoking: 'Не курю',
    drinking: 'По праздникам',
    occupation: 'Арт-директор в дизайн-студии',
    interests: ['Джаз', 'Ночной город', 'Авторское кино', 'Кофе'],
    isVerified: true,
    isOnline: true,
    likesCount: 412,
    subscriptionTier: 'premium',
  },
  {
    userId: 1002,
    username: 'sofia_atelier',
    name: 'София',
    age: 22,
    gender: 'f',
    lookFor: 'all',
    goal: 'love',
    topic: 'creative',
    city: 'Москва',
    distanceKm: 5,
    bio: 'Пишу маслом, собираю керамику ручной работы и варю лучший фильтр-кофе на районе. Ищу того, с кем тепло молчать.',
    photos: ['/src/assets/images/pixel_sofia_gamer_1796817824747.jpg'],
    accentHue: '#A78BFA',
    zodiac: 'Рыбы',
    heightCm: 165,
    weightKg: 52,
    bodyType: 'Стройное',
    smoking: 'Не курю',
    drinking: 'Не пью',
    occupation: 'Художница и иллюстратор',
    interests: ['Живопись', 'Спешелти кофе', 'Выставки', 'Винил'],
    isVerified: true,
    isOnline: true,
    likesCount: 238,
    subscriptionTier: 'plus',
  },
  {
    userId: 1003,
    username: 'maxim_arch',
    name: 'Максим',
    age: 27,
    gender: 'm',
    lookFor: 'all',
    goal: 'love',
    topic: 'tech',
    city: 'Москва',
    distanceKm: 4,
    bio: 'Строю AI-продукт, по выходным гуляю по старому центру с плёночной камерой. Ценю чувство юмора и лёгкость.',
    photos: ['/src/assets/images/pixel_maxim_city_1796817837404.jpg'],
    accentHue: '#2CE8C6',
    zodiac: 'Весы',
    heightCm: 184,
    weightKg: 79,
    bodyType: 'Спортивное',
    smoking: 'Не курю',
    drinking: 'По праздникам',
    occupation: 'Основатель IT-стартапа',
    interests: ['Стартапы', 'Плёночное фото', 'Архитектура', 'Теннис'],
    isVerified: true,
    isOnline: true,
    likesCount: 318,
    subscriptionTier: 'plus',
  },
  {
    userId: 1004,
    username: 'kira_vinyl',
    name: 'Кира',
    age: 25,
    gender: 'f',
    lookFor: 'all',
    goal: 'any',
    topic: 'cinema_games',
    city: 'Санкт-Петербург',
    distanceKm: 8,
    bio: 'Коллекционирую винил 70-х, знаю наизусть фильмы А24 и обыграю тебя в Mario Kart. Если зайдёт переписка — зови на кофе.',
    photos: ['/src/assets/images/pixel_kira_music_1796817792241.jpg'],
    accentHue: '#FF3E6C',
    zodiac: 'Водолей',
    heightCm: 168,
    weightKg: 56,
    bodyType: 'Обычное',
    smoking: 'Иногда',
    drinking: 'Иногда',
    occupation: 'Музыкальный редактор',
    interests: ['Винил', 'Кино A24', 'Инди-игры', 'Концерты'],
    isVerified: true,
    isOnline: false,
    likesCount: 742,
    subscriptionTier: 'premium',
  },
  {
    userId: 1005,
    username: 'artem_run',
    name: 'Артём',
    age: 26,
    gender: 'm',
    lookFor: 'all',
    goal: 'love',
    topic: 'sport',
    city: 'Москва',
    distanceKm: 3,
    bio: 'Готовлюсь к полумарафону, обожаю утренние набережные, горы и вкусные завтраки. Заряжаю спокойной энергией.',
    photos: ['/src/assets/images/pixel_artem_sport_1796817764852.jpg'],
    accentHue: '#2CE8C6',
    zodiac: 'Овен',
    heightCm: 186,
    weightKg: 82,
    bodyType: 'Атлетичное',
    smoking: 'Не курю',
    drinking: 'Не пью',
    occupation: 'Продакт-менеджер',
    interests: ['Бег', 'Трейлраннинг', 'Завтраки', 'Серфинг'],
    isVerified: true,
    isOnline: true,
    likesCount: 164,
    subscriptionTier: 'lite',
  },
  {
    userId: 1006,
    username: 'dmitry_peaks',
    name: 'Дмитрий',
    age: 29,
    gender: 'm',
    lookFor: 'all',
    goal: 'love',
    topic: 'travel',
    city: 'Сочи',
    distanceKm: 12,
    bio: 'Побывал в 34 странах, но до сих пор влюбляюсь в закаты в горах. Ищу напарницу для красивой жизни и общих маршрутов.',
    photos: ['/src/assets/images/pixel_dmitry_travel_1796817818407.jpg'],
    accentHue: '#FFD147',
    zodiac: 'Стрелец',
    heightCm: 182,
    weightKg: 78,
    bodyType: 'Спортивное',
    smoking: 'Не курю',
    drinking: 'По праздникам',
    occupation: 'Тревел-фотограф и продюсер',
    interests: ['Горы', 'Путешествия', 'Кемпинг', 'Виноделие'],
    isVerified: true,
    isOnline: true,
    likesCount: 1580,
    subscriptionTier: 'premium',
  },
  {
    userId: 1007,
    username: 'valeria_glow',
    name: 'Валерия',
    age: 23,
    gender: 'f',
    lookFor: 'all',
    goal: 'tonight',
    topic: 'romance',
    city: 'Москва',
    distanceKm: 6,
    bio: 'Учусь в магистратуре по психологии, обожаю вечерние прогулки по Патрикам, балет и честные разговоры без масок.',
    photos: [],
    accentHue: '#F43F5E',
    zodiac: 'Лев',
    heightCm: 173,
    weightKg: 58,
    bodyType: 'Стройное',
    smoking: 'Вейп',
    drinking: 'Иногда',
    occupation: 'Психолог-консультант',
    interests: ['Психология', 'Театр', 'Свидания', 'Парфюмерия'],
    isVerified: true,
    isOnline: true,
    likesCount: 92,
    subscriptionTier: 'lite',
  },
  {
    userId: 1008,
    username: 'polina_frame',
    name: 'Полина',
    age: 26,
    gender: 'f',
    lookFor: 'all',
    goal: 'friends',
    topic: 'tech',
    city: 'Казань',
    distanceKm: 9,
    bio: 'Фронтенд-инженер днём, диджей по пятницам. Люблю минимализм, электронную музыку и людей с горящими глазами.',
    photos: [],
    accentHue: '#38BDF8',
    zodiac: 'Близнецы',
    heightCm: 167,
    weightKg: 54,
    bodyType: 'Стройное',
    smoking: 'Не курю',
    drinking: 'По праздникам',
    occupation: 'Senior Frontend Developer',
    interests: ['Электроника', 'Дизайн', 'Хакатоны', 'Матча'],
    isVerified: false,
    isOnline: true,
    likesCount: 64,
    subscriptionTier: 'free',
  },
  {
    userId: 1009,
    username: 'nikita_noir',
    name: 'Никита',
    age: 28,
    gender: 'm',
    lookFor: 'all',
    goal: 'tonight',
    topic: 'night_vibe',
    city: 'Санкт-Петербург',
    distanceKm: 7,
    bio: 'Знаю все секретные коктейльные бары Питера и лучшие точки для рассвета на крышах. Пиши, если не спится.',
    photos: [],
    accentHue: '#E5B869',
    zodiac: 'Козерог',
    heightCm: 180,
    weightKg: 75,
    bodyType: 'Обычное',
    smoking: 'Курю',
    drinking: 'Иногда',
    occupation: 'Бренд-менеджер',
    interests: ['Коктейли', 'Ночной Питер', 'Джаз', 'Авто'],
    isVerified: true,
    isOnline: false,
    likesCount: 118,
    subscriptionTier: 'plus',
  },
  {
    userId: 1010,
    username: 'daria_peak',
    name: 'Дарья',
    age: 25,
    gender: 'f',
    lookFor: 'all',
    goal: 'love',
    topic: 'sport',
    city: 'Москва',
    distanceKm: 4,
    bio: 'Тренер по пилатесу и нутрициолог. Верю, что лучшие отношения начинаются с дружбы, смеха и вкусного завтрака.',
    photos: [],
    accentHue: '#10B981',
    zodiac: 'Телец',
    heightCm: 171,
    weightKg: 57,
    bodyType: 'Спортивное',
    smoking: 'Не курю',
    drinking: 'Не пью',
    occupation: 'Тренер по пилатесу',
    interests: ['Пилатес', 'ЗОЖ', 'Собаки', 'Путешествия'],
    isVerified: true,
    isOnline: true,
    likesCount: 289,
    subscriptionTier: 'plus',
  },
];

function seedDatabaseIfNeeded(): void {
  const meExists = db.prepare('SELECT 1 FROM users WHERE user_id = 1').get();
  if (!meExists) {
    db.prepare(
      `INSERT INTO users (
        user_id, username, name, age, gender, look_for, goal, city, bio, photo_id,
        zodiac, height, body_type, habits, occupation, is_verified, is_active,
        height_cm, weight_kg, smoking, drinking, topic, interests_json, photos_json,
        accent_hue, distance_km, is_online, likes_count, subscription_tier,
        streak_days, bonus_swipes, referral_count, superlikes_left, boosts_left, rewinds_left,
        min_age, max_age, city_only, filter_topic, filter_min_height, filter_max_height,
        filter_min_weight, filter_max_weight
      ) VALUES (
        1, 'alex_mogvibe', 'Алекс', 25, 'm', 'all', 'love', 'Москва',
        'Ценю живые эмоции, хорошие кофейни, вечернее кино и искренность с первой минуты.',
        '/src/assets/images/pixel_maxim_city_1796817837404.jpg',
        'Лев', '180 см', 'Спортивное', 'Не курю · По праздникам', 'Дизайнер продуктов',
        1, 1, 180, 76, 'Не курю', 'По праздникам', 'romance',
        ?, ?, '#FF3E6C', 0, 1, 42, 'free', 4, 10, 1, 2, 0, 1,
        18, 40, 0, 'all', 145, 215, 40, 130
      )`
    ).run(
      JSON.stringify(['Кофе', 'Кино', 'Путешествия', 'Дизайн']),
      JSON.stringify(['/src/assets/images/pixel_maxim_city_1796817837404.jpg'])
    );
  }

  for (const p of SEED_PROFILES) {
    const goalSafe: GoalKey =
      p.goal === 'love' || p.goal === 'tonight' || p.goal === 'friends' || p.goal === 'any'
        ? p.goal
        : 'love';
    const frameByTier: CardFrameId =
      p.subscriptionTier === 'premium'
        ? 'gold'
        : p.subscriptionTier === 'plus'
          ? 'holo'
          : p.subscriptionTier === 'lite'
            ? 'mint'
            : 'classic';
    db.prepare(
      `INSERT OR IGNORE INTO users (
        user_id, username, name, age, gender, look_for, goal, city, bio, photo_id,
        zodiac, height, body_type, habits, occupation, is_verified, is_active,
        height_cm, weight_kg, smoking, drinking, topic, interests_json, photos_json,
        accent_hue, distance_km, is_online, likes_count, subscription_tier, card_frame
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      p.userId,
      p.username,
      p.name,
      p.age,
      p.gender,
      p.lookFor,
      goalSafe,
      p.city,
      p.bio,
      p.photos[0] || '',
      p.zodiac,
      `${p.heightCm} см`,
      p.bodyType,
      `${p.smoking} · ${p.drinking}`,
      p.occupation,
      p.isVerified ? 1 : 0,
      p.heightCm,
      p.weightKg,
      p.smoking,
      p.drinking,
      p.topic,
      JSON.stringify(p.interests),
      JSON.stringify(p.photos),
      p.accentHue,
      p.distanceKm,
      p.isOnline ? 1 : 0,
      p.likesCount,
      p.subscriptionTier,
      frameByTier
    );
  }

  // Ensure existing seeded users also pick up the new 2D pixel portraits smoothly
  const photoUpdates: [number, string][] = [
    [1, '/src/assets/images/pixel_maxim_city_1796817837404.jpg'],
    [1001, '/src/assets/images/pixel_alina_romance_1796817762123.jpg'],
    [1002, '/src/assets/images/pixel_sofia_gamer_1796817824747.jpg'],
    [1003, '/src/assets/images/pixel_maxim_city_1796817837404.jpg'],
    [1004, '/src/assets/images/pixel_kira_music_1796817792241.jpg'],
    [1005, '/src/assets/images/pixel_artem_sport_1796817764852.jpg'],
    [1006, '/src/assets/images/pixel_dmitry_travel_1796817818407.jpg'],
  ];
  for (const [uid, photo] of photoUpdates) {
    db.prepare('UPDATE users SET photo_id = ?, photos_json = ? WHERE user_id = ?').run(
      photo,
      JSON.stringify([photo]),
      uid
    );
  }

  // Seed 3 incoming likes to user 1 so "Кто лайкнул" has immediate value
  const existingLikes = db
    .prepare('SELECT COUNT(*) AS c FROM likes WHERE to_id = 1 AND is_like = 1')
    .get() as { c: number };
  if (existingLikes.c === 0) {
    db.prepare(
      'INSERT OR IGNORE INTO likes (from_id, to_id, is_like, message, is_superlike) VALUES (?, 1, 1, ?, ?)'
    ).run(1002, 'Очень тёплая анкета! Любишь фильтр-кофе?', 1);
    db.prepare(
      'INSERT OR IGNORE INTO likes (from_id, to_id, is_like, message, is_superlike) VALUES (?, 1, 1, ?, ?)'
    ).run(1004, 'Классный вкус, совпали бы по плейлисту!', 0);
    db.prepare(
      'INSERT OR IGNORE INTO likes (from_id, to_id, is_like, message, is_superlike, is_anonymous) VALUES (?, 1, 1, ?, ?, ?)'
    ).run(1007, 'Тайная симпатия за 10 ⭐ — угадай, кто я!', 0, 1);
  }

  // Seed 1 initial match
  const existingMatches = db
    .prepare('SELECT COUNT(*) AS c FROM matches WHERE user1_id = 1 OR user2_id = 1')
    .get() as { c: number };
  if (existingMatches.c === 0) {
    db.prepare('INSERT OR IGNORE INTO likes (from_id, to_id, is_like) VALUES (1, 1010, 1)').run();
    db.prepare('INSERT OR IGNORE INTO likes (from_id, to_id, is_like) VALUES (1010, 1, 1)').run();
    db.prepare(
      "INSERT OR IGNORE INTO matches (user1_id, user2_id, source, is_direct_request, request_status) VALUES (1, 1010, 'swipe', 0, 'accepted')"
    ).run();
    db.prepare(
      'INSERT OR IGNORE INTO chat_messages (id, room_key, sender_id, text) VALUES (?, ?, ?, ?)'
    ).run('seed_msg_1', 'match:1:1010', 1010, 'Привет! Классный вайб в анкете — как проходит твоя неделя?');

    // Seed 1 incoming Premium Direct Chat Request (no mutual like yet — user decides Accept or Delete!)
    db.prepare('INSERT OR IGNORE INTO likes (from_id, to_id, is_like) VALUES (1005, 1, 1)').run();
    db.prepare(
      "INSERT OR IGNORE INTO matches (user1_id, user2_id, source, is_direct_request, direct_initiator_id, request_status) VALUES (1, 1005, 'direct', 1, 1005, 'pending')"
    ).run();
    db.prepare(
      'INSERT OR IGNORE INTO chat_messages (id, room_key, sender_id, text) VALUES (?, ?, ?, ?)'
    ).run(
      'seed_direct_msg_1',
      'match:1:1005',
      1005,
      '⚡ Прямой чат Premium: Привет! Увидел твою анкету в топе и решил написать сразу без ожидания мэтча. Пойдём на кофе? ☕'
    );
  }

  // Seed lively Anonymous Group Rooms
  const roomCount = (db.prepare('SELECT COUNT(*) AS c FROM anon_room_messages').get() as { c: number }).c;
  if (roomCount === 0) {
    const seedRooms: [string, string, number, string, string, string, number][] = [
      ['rm_nv_1', 'night_vibe', 1001, 'Лунный Пиксель #42', '#FF3E6C', 'Кто не спит? Запускаем плейлист для ночной прогулки по центру!', 1],
      ['rm_nv_2', 'night_vibe', 1009, 'Неон Коктейль #17', '#FFD147', 'Только вышел с крыши — воздух нереальный. Жду компанию на рамен!', 0],
      ['rm_cg_1', 'cinema_games', 1004, 'Ретро Картридж #88', '#A78BFA', 'Спор века: Celeste или Stardew Valley для идеального вечера вдвоём?', 1],
      ['rm_cg_2', 'cinema_games', 1003, 'Аркадный Кот #09', '#2CE8C6', 'Я за кооп в It Takes Two и пиццу — проверено, сближает сильнее свидания!', 0],
      ['rm_ro_1', 'romance', 1002, 'Тёплый Эспрессо #31', '#FF7AA2', 'Самое уютное свидание — вдвоём выбирать пластинки и пить фильтр под дождём.', 0],
      ['rm_ro_2', 'romance', 1007, 'Звёздный Лев #55', '#FFD147', 'Поддерживаю! Если кто-то тоже любит долгие прогулки без телефона — кидайте тайный лайк!', 0],
      ['rm_cr_1', 'creative', 1004, 'Синтвейв #77', '#38BDF8', 'Пишу новый бит на синтезаторе — делитесь треками, которые сегодня в ушах!', 1],
    ];
    for (const [id, topic, senderId, alias, maskHue, text, isVip] of seedRooms) {
      db.prepare(
        'INSERT OR IGNORE INTO anon_room_messages (id, topic, sender_id, alias, mask_hue, text, is_vip) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).run(id, topic, senderId, alias, maskHue, text, isVip);
    }
  }

  // Seed Community Posts feed
  const postsCount = (db.prepare('SELECT COUNT(*) AS c FROM posts').get() as { c: number }).c;
  if (postsCount === 0) {
    const seedPosts: [string, number, string, string, string, number, number][] = [
      [
        'post_seed_1',
        1001,
        'romance',
        'Нашла секретную кофейню на крыше с закатом как в 16-битном аниме! Кто пойдёт на фильтр и прогулку в пятницу? Жду лайк или анонимку',
        'sunset',
        24,
        5,
      ],
      [
        'post_seed_2',
        1002,
        'cinema_games',
        'Ищу тиммейта в кооп на выходные: Stardew Valley, It Takes Two или настолки под неоновую лампу. Обещаю не воровать лут!',
        'arcade',
        19,
        3,
      ],
      [
        'post_seed_3',
        1004,
        'creative',
        'Собрала новый синтвейв-плейлист для ночного города. Ставь сердечко, если хочешь обменяться любимыми треками в чате!',
        'neon',
        31,
        7,
      ],
      [
        'post_seed_4',
        1005,
        'sport',
        'Утренняя пробежка вдоль набережной + двойной эспрессо = лучший старт дня. Кто в следующий раз составит компанию?',
        'mint',
        14,
        2,
      ],
      [
        'post_seed_5',
        1006,
        'travel',
        'Беру билеты на спонтанный уикенд к морю! Пишите ваши любимые места, куда хочется улететь прямо сейчас.',
        'gold',
        22,
        4,
      ],
      [
        'post_seed_6',
        1003,
        'night_vibe',
        'Ночной рамен в 23:00 и разговоры обо всём на свете — лучший формат первого знакомства. Согласны?',
        'sunset',
        17,
        3,
      ],
    ];
    for (const [id, uid, topic, text, theme, likesCnt, anonCnt] of seedPosts) {
      db.prepare(
        'INSERT OR IGNORE INTO posts (id, user_id, topic, text, mood_theme, likes_count, anon_likes_count) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).run(id, uid, topic, text, theme, likesCnt, anonCnt);
    }
  }

  // Seed diverse realistic birth dates for Pythagorean Numerology readings
  const birthMap: [number, string][] = [
    [1, '2000-02-07'],
    [1001, '2001-11-08'],
    [1002, '1999-04-22'],
    [1003, '2002-07-15'],
    [1004, '1998-09-03'],
    [1005, '2000-05-19'],
    [1006, '1997-12-11'],
    [1007, '2001-03-27'],
    [1008, '1999-08-09'],
    [1009, '2003-01-14'],
    [1010, '1996-10-29'],
    [1011, '2000-06-18'],
    [1012, '1998-02-25'],
  ];
  for (const [uid, bdate] of birthMap) {
    db.prepare(
      "UPDATE users SET birth_date = ? WHERE user_id = ? AND (birth_date IS NULL OR birth_date = '' OR birth_date = '2000-08-14')"
    ).run(bdate, uid);
  }

  // Seed competitive Arcade Game Leaderboard entries
  const scoresCount = Number(
    (db.prepare('SELECT COUNT(*) AS c FROM game_scores').get() as { c: number }).c
  );
  if (scoresCount === 0) {
    const seedScores: [number, string, number, number, string][] = [
      [1001, 'coop_duel', 240, 14, 'Кирилл'],
      [1006, 'coop_duel', 215, 11, 'Алина'],
      [1002, 'heart_catcher', 190, 9, ''],
      [1005, 'coop_duel', 180, 8, 'Соня'],
      [1003, 'heart_catcher', 165, 7, ''],
      [1004, 'vibe_memory', 150, 6, ''],
      [1007, 'coop_duel', 135, 5, 'Максим'],
      [1, 'heart_catcher', 95, 2, ''],
    ];
    for (const [uid, gid, sc, wins, partner] of seedScores) {
      db.prepare(
        'INSERT OR IGNORE INTO game_scores (user_id, game_id, best_score, wins_count, partner_name) VALUES (?, ?, ?, ?, ?)'
      ).run(uid, gid, sc, wins, partner);
    }
  }

  // Seed one exciting Mystery Hidden Gift waiting to be unboxed!
  const giftsCount = Number(
    (db.prepare('SELECT COUNT(*) AS c FROM gifts WHERE to_user_id = 1').get() as { c: number }).c
  );
  if (giftsCount === 0) {
    db.prepare(
      `INSERT OR IGNORE INTO gifts (id, from_user_id, to_user_id, gift_id, gift_name, is_hidden, is_tg_relay, is_unboxed, stars_cost, note)
       VALUES ('gift_seed_mystery_1', 1001, 1, 'tg_rose', 'Роза Telegram Stars', 1, 1, 0, 25, 'У нас нереальный вайб — угадай, от кого этот сюрприз! ✨')`
    ).run();
  }
}

initDatabase();
seedDatabaseIfNeeded();

function safeJsonArray(raw: unknown): string[] {
  if (typeof raw !== 'string' || !raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v) => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

function rowToProfile(row: Record<string, unknown>): Profile {
  const photos = safeJsonArray(row.photos_json);
  const fallbackPhoto = typeof row.photo_id === 'string' && row.photo_id.startsWith('/') ? [row.photo_id] : [];
  const finalPhotos = photos.length > 0 ? photos : fallbackPhoto;

  const filters: UserFilters = {
    lookFor: ((row.look_for as LookFor) || 'all'),
    minAge: Number(row.min_age ?? 18),
    maxAge: Number(row.max_age ?? 40),
    cityOnly: Boolean(row.city_only),
    maxDistanceKm: Number(row.filter_max_distance ?? 250),
    searchCity: String(row.filter_search_city ?? ''),
    topic: ((row.filter_topic as TopicKey) || 'all'),
    minHeight: Number(row.filter_min_height ?? 145),
    maxHeight: Number(row.filter_max_height ?? 215),
    minWeight: Number(row.filter_min_weight ?? 40),
    maxWeight: Number(row.filter_max_weight ?? 130),
    zodiac: String(row.filter_zodiac ?? ''),
    smoking: String(row.filter_smoking ?? ''),
    drinking: String(row.filter_drinking ?? ''),
    verifiedOnly: Boolean(row.filter_verified_only),
  };

  return {
    userId: Number(row.user_id),
    username: String(row.username || `user_${row.user_id}`),
    name: String(row.name || 'Гость'),
    age: Number(row.age || 24),
    birthDate: String(row.birth_date || '2000-08-14'),
    gender: (row.gender === 'f' ? 'f' : 'm') as Gender,
    lookFor: ((row.look_for as LookFor) || 'all'),
    goal: ((row.goal as GoalKey) || 'love'),
    topic: ((row.topic as Exclude<TopicKey, 'all'>) || 'romance'),
    city: String(row.city || 'Москва'),
    distanceKm: Number(row.distance_km ?? 3),
    bio: String(row.bio || ''),
    photos: finalPhotos,
    accentHue: String(row.accent_hue || '#FF3B5C'),
    zodiac: String(row.zodiac || 'Лев'),
    heightCm: Number(row.height_cm || 175),
    weightKg: Number(row.weight_kg || 65),
    bodyType: String(row.body_type || 'Обычное'),
    smoking: ((row.smoking as SmokingHabit) || 'Не курю'),
    drinking: ((row.drinking as DrinkingHabit) || 'По праздникам'),
    occupation: String(row.occupation || ''),
    interests: safeJsonArray(row.interests_json),
    isVerified: Boolean(row.is_verified),
    isActive: Boolean(row.is_active ?? 1),
    isOnline: Boolean(row.is_online ?? 1),
    isIncognito: Boolean(row.is_incognito ?? 0),
    likesCount: Number(row.likes_count ?? 0),
    subscriptionTier: ((row.subscription_tier as SubscriptionTier) || 'free'),
    boostUntil: row.boost_until ? String(row.boost_until) : null,
    streakDays: Number(row.streak_days ?? 1),
    bonusSwipes: Number(row.bonus_swipes ?? 0),
    referralCount: Number(row.referral_count ?? 0),
    superlikesLeft: Number(row.superlikes_left ?? 1),
    boostsLeft: Number(row.boosts_left ?? 0),
    rewindsLeft: Number(row.rewinds_left ?? 1),
    starsBalance: Number(row.stars_balance ?? 50),
    moodStatus: String(row.mood_status || 'Ищу кофе и прогулку'),
    cardFrame: ((row.card_frame as CardFrameId) || 'classic'),
    filters,
  };
}

function verifyTelegramInitData(initData: string): { id: number; first_name?: string; username?: string } | null {
  if (!initData || !BOT_TOKEN) return null;
  try {
    const params = new URLSearchParams(initData);
    const hash = params.get('hash');
    if (!hash) return null;
    params.delete('hash');
    const dataCheckString = Array.from(params.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join('\n');
    const secretKey = crypto.createHmac('sha256', 'WebAppData').update(BOT_TOKEN).digest();
    const expectedHash = crypto.createHmac('sha256', secretKey).update(dataCheckString).digest('hex');
    if (expectedHash !== hash) return null;
    const userJson = params.get('user');
    if (!userJson) return null;
    const parsed = JSON.parse(userJson);
    if (typeof parsed?.id === 'number') return parsed;
  } catch {
    return null;
  }
  return null;
}

function resolveUserId(req: Request): number {
  const initData = req.header('x-telegram-init-data') || '';
  const tgUser = verifyTelegramInitData(initData);
  if (tgUser) {
    const exists = db.prepare('SELECT 1 FROM users WHERE user_id = ?').get(tgUser.id);
    if (!exists) {
      db.prepare(
        `INSERT INTO users (user_id, username, name, age, gender, look_for, goal, city, bio, photo_id, likes_count, subscription_tier)
         VALUES (?, ?, ?, 24, 'm', 'all', 'love', 'Москва', 'Новый участник MogVibe', '', 5, 'free')`
      ).run(tgUser.id, tgUser.username || `tg_${tgUser.id}`, tgUser.first_name || 'Участник');
    }
    return tgUser.id;
  }
  return 1;
}

function getProfileById(userId: number): Profile | null {
  const row = db.prepare('SELECT * FROM users WHERE user_id = ?').get(userId) as Record<string, unknown> | undefined;
  return row ? rowToProfile(row) : null;
}

function buildBootstrap(userId: number) {
  const meRow = db.prepare('SELECT * FROM users WHERE user_id = ?').get(userId) as Record<string, unknown>;
  const me = rowToProfile(meRow);
  const likesUnlocked = Boolean(meRow.likes_unlocked) || canAccessFeature(me.subscriptionTier, 'see_who_liked');

  const swipesToday = Number(
    (
      db
        .prepare("SELECT COUNT(*) AS c FROM likes WHERE from_id = ? AND date(created_at) = date('now')")
        .get(userId) as { c: number }
    ).c
  );
  const totalSwipes = Number(
    (db.prepare('SELECT COUNT(*) AS c FROM likes WHERE from_id = ?').get(userId) as { c: number }).c
  );
  const matchesCount = Number(
    (
      db
        .prepare('SELECT COUNT(*) AS c FROM matches WHERE user1_id = ? OR user2_id = ?')
        .get(userId, userId) as { c: number }
    ).c
  );
  const swipeLimit = getEffectiveDailySwipeLimit(me.subscriptionTier, me.bonusSwipes, me.likesCount);

  // Feed candidates: exclude self, already swiped, blocked
  const rawCandidates = db
    .prepare(
      `SELECT * FROM users
       WHERE user_id != ?
         AND is_active = 1
         AND COALESCE(is_blocked, 0) = 0
         AND user_id NOT IN (SELECT to_id FROM likes WHERE from_id = ?)
       ORDER BY
         (boost_until IS NOT NULL AND boost_until > CURRENT_TIMESTAMP) DESC,
         CASE subscription_tier WHEN 'premium' THEN 3 WHEN 'plus' THEN 2 WHEN 'lite' THEN 1 ELSE 0 END DESC,
         likes_count DESC,
         user_id ASC`
    )
    .all(userId, userId) as Record<string, unknown>[];

  const allUnseenProfiles = rawCandidates.map(rowToProfile);
  const feed = allUnseenProfiles.filter((cand) => matchesFilters(cand, me.filters, me.city));

  // Incoming likes (people who liked me, whom I haven't swiped yet)
  const rawIncoming = db
    .prepare(
      `SELECT u.*, l.message AS like_message, l.is_superlike AS like_superlike, COALESCE(l.is_anonymous, 0) AS like_anonymous, l.created_at AS like_created_at
       FROM likes l
       JOIN users u ON u.user_id = l.from_id
       WHERE l.to_id = ?
         AND l.is_like = 1
         AND l.from_id NOT IN (SELECT to_id FROM likes WHERE from_id = ?)
       ORDER BY l.is_superlike DESC, l.is_anonymous DESC, l.created_at DESC`
    )
    .all(userId, userId) as Record<string, unknown>[];

  const incomingLikes: IncomingLikeItem[] = rawIncoming.map((r) => ({
    profile: rowToProfile(r),
    message: r.like_message ? String(r.like_message) : null,
    isSuperlike: Boolean(r.like_superlike),
    isAnonymous: Boolean(r.like_anonymous),
    createdAt: String(r.like_created_at || ''),
  }));

  // Matches (including Premium Direct Chat Requests)
  const rawMatches = db
    .prepare(
      `SELECT m.id AS match_id, m.user1_id, m.user2_id, m.user1_shared, m.user2_shared, m.source,
              COALESCE(m.is_direct_request, 0) AS is_direct_request,
              m.direct_initiator_id,
              COALESCE(m.request_status, 'accepted') AS request_status,
              m.created_at AS match_created_at, u.*
       FROM matches m
       JOIN users u ON u.user_id = CASE WHEN m.user1_id = ? THEN m.user2_id ELSE m.user1_id END
       WHERE m.user1_id = ? OR m.user2_id = ?
       ORDER BY m.rowid DESC`
    )
    .all(userId, userId, userId) as Record<string, unknown>[];

  const matches: MatchItem[] = rawMatches.map((r) => {
    const partner = rowToProfile(r);
    const isU1 = Number(r.user1_id) === userId;
    const myShared = Boolean(isU1 ? r.user1_shared : r.user2_shared);
    const theirShared = Boolean(isU1 ? r.user2_shared : r.user1_shared);
    const [a, b] = [userId, partner.userId].sort((x, y) => x - y);
    const lastMsgRow = db
      .prepare('SELECT text FROM chat_messages WHERE room_key = ? ORDER BY rowid DESC LIMIT 1')
      .get(`match:${a}:${b}`) as { text: string } | undefined;
    return {
      matchId: Number(r.match_id),
      profile: partner,
      myShared,
      theirShared,
      bothShared: myShared && theirShared,
      source:
        r.source === 'blind'
          ? 'blind'
          : r.source === 'room'
            ? 'room'
            : r.source === 'post'
              ? 'post'
              : r.source === 'direct'
                ? 'direct'
                : 'swipe',
      isDirectRequest: Boolean(r.is_direct_request),
      directInitiatorId: r.direct_initiator_id != null ? Number(r.direct_initiator_id) : null,
      requestStatus: r.request_status === 'pending' ? 'pending' : 'accepted',
      lastMessage: lastMsgRow?.text ?? null,
      createdAt: String(r.match_created_at || ''),
    };
  });

  // Community Posts Feed
  const rawPosts = db
    .prepare(
      `SELECT p.id AS post_id, p.topic AS post_topic, p.text AS post_text, p.mood_theme AS post_mood_theme,
              p.likes_count AS post_likes_count, p.anon_likes_count AS post_anon_likes_count, p.created_at AS post_created_at,
              u.*
       FROM posts p
       JOIN users u ON u.user_id = p.user_id
       WHERE COALESCE(u.is_blocked, 0) = 0
       ORDER BY p.rowid DESC
       LIMIT 40`
    )
    .all() as Record<string, unknown>[];

  const myPostLikes = db
    .prepare('SELECT post_id, is_anonymous FROM post_likes WHERE user_id = ?')
    .all(userId) as { post_id: string; is_anonymous: number }[];
  const likedPostsSet = new Set(myPostLikes.filter((x) => !x.is_anonymous).map((x) => x.post_id));
  const anonLikedPostsSet = new Set(myPostLikes.filter((x) => Boolean(x.is_anonymous)).map((x) => x.post_id));

  const posts: PostItem[] = rawPosts.map((r) => {
    const author = rowToProfile(r);
    return {
      id: String(r.post_id),
      userId: author.userId,
      authorName: author.name,
      authorAge: author.age,
      authorCity: author.city,
      authorAvatar: author.photos[0] || '',
      authorVerified: author.isVerified,
      authorLikesCount: author.likesCount,
      authorCardFrame: author.cardFrame,
      topic: ((r.post_topic as Exclude<TopicKey, 'all'>) || 'romance'),
      text: String(r.post_text || ''),
      moodTheme: ((r.post_mood_theme as PostMoodTheme) || 'sunset'),
      likesCount: Number(r.post_likes_count ?? 0),
      anonLikesCount: Number(r.post_anon_likes_count ?? 0),
      likedByMe: likedPostsSet.has(String(r.post_id)),
      anonLikedByMe: anonLikedPostsSet.has(String(r.post_id)),
      createdAt: String(r.post_created_at || ''),
    };
  });

  // Leaderboard top profiles by likes_count
  const rawLeaderboard = db
    .prepare(
      `SELECT * FROM users WHERE is_active = 1 AND COALESCE(is_blocked, 0) = 0 ORDER BY likes_count DESC LIMIT 12`
    )
    .all() as Record<string, unknown>[];
  const leaderboard = rawLeaderboard.map(rowToProfile);

  // Game Arcade Leaderboard (best scores across mini-games)
  const rawGameScores = db
    .prepare(
      `SELECT gs.user_id, gs.game_id, gs.best_score, gs.wins_count, gs.partner_name, u.*
       FROM game_scores gs
       JOIN users u ON u.user_id = gs.user_id
       WHERE COALESCE(u.is_blocked, 0) = 0
       ORDER BY gs.best_score DESC, gs.wins_count DESC
       LIMIT 24`
    )
    .all() as Record<string, unknown>[];

  const gameLeaderboard: GameLeaderboardEntry[] = rawGameScores.map((r) => {
    const p = rowToProfile(r);
    return {
      userId: p.userId,
      name: p.name,
      age: p.age,
      city: p.city,
      avatar: p.photos[0] || '',
      cardFrame: p.cardFrame,
      bestScore: Number(r.best_score ?? 0),
      totalWins: Number(r.wins_count ?? 0),
      topGame: ((r.game_id as MiniGameId) || 'heart_catcher'),
      partnerName: r.partner_name ? String(r.partner_name) : undefined,
    };
  });

  // Received Gifts (Hidden Mystery Boxes & Telegram Relay Gifts)
  const rawGifts = db
    .prepare(
      `SELECT g.*, u.name AS sender_name, u.photos_json AS sender_photos, u.photo_id AS sender_photo_id
       FROM gifts g
       LEFT JOIN users u ON u.user_id = g.from_user_id
       WHERE g.to_user_id = ?
       ORDER BY g.is_unboxed ASC, g.rowid DESC
       LIMIT 20`
    )
    .all(userId) as Record<string, unknown>[];

  const receivedGifts: GiftInboxItem[] = rawGifts.map((r) => {
    const sPhotos = safeJsonArray(r.sender_photos);
    const sAvatar = sPhotos[0] || (typeof r.sender_photo_id === 'string' && r.sender_photo_id.startsWith('/') ? r.sender_photo_id : '');
    const isHidden = Boolean(r.is_hidden);
    const isUnboxed = Boolean(r.is_unboxed);
    return {
      id: String(r.id),
      fromUserId: Number(r.from_user_id),
      toUserId: Number(r.to_user_id),
      senderName: isHidden && !isUnboxed ? 'Тайный поклонник' : String(r.sender_name || 'Участник'),
      senderAvatar: isHidden && !isUnboxed ? '' : sAvatar,
      giftId: String(r.gift_id),
      giftName: String(r.gift_name),
      isHidden,
      isTgRelay: Boolean(r.is_tg_relay),
      isUnboxed,
      starsCost: Number(r.stars_cost ?? 0),
      note: String(r.note || ''),
      createdAt: String(r.created_at || ''),
    };
  });

  const todayIso = new Date().toISOString().slice(0, 10);
  const wheelSpinsMax = getDailyWheelSpinsLimit(me.subscriptionTier);
  const wheelUsed = String(meRow.wheel_spin_date || '') === todayIso ? Number(meRow.wheel_spins_today || 0) : 0;
  const wheelSpinsLeft = Math.max(0, wheelSpinsMax - wheelUsed);

  const roomLimit = getDailyRoomMessagesLimit(me.subscriptionTier);
  const roomUsed = String(meRow.room_msg_date || '') === todayIso ? Number(meRow.room_msgs_today || 0) : 0;
  const roomMessagesLeft = roomLimit >= 9000 ? 9999 : Math.max(0, roomLimit - roomUsed);

  const gamesUsedToday = String(meRow.games_won_date || '') === todayIso ? Number(meRow.games_won_today || 0) : 0;
  const gamesRewardsLeft = Math.max(0, 3 - gamesUsedToday);

  return {
    me,
    likesUnlocked,
    stats: {
      swipesToday,
      swipeLimit,
      totalSwipes,
      likesIn: me.likesCount,
      matchesCount,
      streakDays: me.streakDays,
      referrals: me.referralCount,
      wheelSpinsLeft,
      wheelSpinsMax,
      roomMessagesLeft,
      gamesRewardsLeft,
    },
    feed,
    totalCandidatesCount: allUnseenProfiles.length,
    incomingLikes,
    matches,
    leaderboard,
    posts,
    gameLeaderboard,
    receivedGifts,
  };
}

function getRoomMessages(roomKey: string): ChatMessage[] {
  const rows = db
    .prepare(
      `SELECT m.id, m.sender_id, m.text, m.is_system, m.gift_id, m.gift_record_id, m.is_hidden_gift, m.is_tg_relay, m.created_at,
              COALESCE(g.is_unboxed, 1) AS gift_unboxed
       FROM chat_messages m
       LEFT JOIN gifts g ON g.id = m.gift_record_id
       WHERE m.room_key = ?
       ORDER BY m.rowid ASC`
    )
    .all(roomKey) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    senderId: Number(r.sender_id),
    text: String(r.text),
    isSystem: Boolean(r.is_system),
    giftId: r.gift_id ? String(r.gift_id) : undefined,
    giftRecordId: r.gift_record_id ? String(r.gift_record_id) : undefined,
    isHiddenGift: Boolean(r.is_hidden_gift),
    isTgRelay: Boolean(r.is_tg_relay),
    isUnboxed: Boolean(r.gift_unboxed),
    createdAt: String(r.created_at),
  }));
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Serve generated assets directly in all environments
  app.use('/src/assets', express.static(path.join(process.cwd(), 'src', 'assets')));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'mogvibe-miniapp' });
  });

  app.get('/api/bootstrap', (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    res.json(buildBootstrap(userId));
  });

  app.post('/api/swipe', (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    const { targetId, action, message } = req.body as {
      targetId?: number;
      action?: 'like' | 'skip' | 'superlike' | 'anon_like';
      message?: string;
    };
    if (!targetId || !action || !['like', 'skip', 'superlike', 'anon_like'].includes(action)) {
      res.status(400).json({ error: 'Некорректные параметры свайпа' });
      return;
    }

    const me = getProfileById(userId);
    if (!me) {
      res.status(404).json({ error: 'Профиль не найден' });
      return;
    }

    const swipesToday = Number(
      (
        db
          .prepare("SELECT COUNT(*) AS c FROM likes WHERE from_id = ? AND date(created_at) = date('now')")
          .get(userId) as { c: number }
      ).c
    );
    const limit = getEffectiveDailySwipeLimit(me.subscriptionTier, me.bonusSwipes, me.likesCount);
    if (swipesToday >= limit) {
      res.status(402).json({ error: 'Дневной лимит свайпов исчерпан', code: 'SWIPE_LIMIT' });
      return;
    }

    const isLike = action === 'like' || action === 'superlike' || action === 'anon_like';
    const isSuperlike = action === 'superlike';
    const isAnonymous = action === 'anon_like';

    if (isAnonymous) {
      if (me.starsBalance < ANON_LIKE_STARS_COST) {
        res.status(402).json({
          error: `Нужно ${ANON_LIKE_STARS_COST} ⭐ для анонимного лайка — пополни Stars в Тарифах!`,
          code: 'NO_STARS',
        });
        return;
      }
      db.prepare('UPDATE users SET stars_balance = MAX(0, COALESCE(stars_balance, 50) - ?) WHERE user_id = ?').run(
        ANON_LIKE_STARS_COST,
        userId
      );
      const chargeId = `web_anon_card_${userId}_${targetId}_${Date.now()}`;
      db.prepare(
        "INSERT OR IGNORE INTO payments (user_id, charge_id, payload, amount, currency) VALUES (?, ?, ?, ?, 'XTR')"
      ).run(userId, chargeId, `stars:anon_like:${targetId}`, ANON_LIKE_STARS_COST);
    }

    if (isSuperlike && me.subscriptionTier !== 'premium') {
      if (me.superlikesLeft <= 0) {
        res.status(402).json({ error: 'Суперлайки закончились — пополните в разделе подписок', code: 'NO_SUPERLIKES' });
        return;
      }
      db.prepare('UPDATE users SET superlikes_left = MAX(0, superlikes_left - 1) WHERE user_id = ?').run(userId);
    }

    const cleanMsg = typeof message === 'string' && message.trim() ? message.trim().slice(0, 200) : null;

    db.prepare(
      `INSERT INTO likes (from_id, to_id, is_like, message, is_superlike, is_anonymous)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(from_id, to_id) DO UPDATE SET
         is_like = excluded.is_like,
         message = excluded.message,
         is_superlike = excluded.is_superlike,
         is_anonymous = excluded.is_anonymous,
         created_at = CURRENT_TIMESTAMP`
    ).run(userId, targetId, isLike ? 1 : 0, cleanMsg, isSuperlike ? 1 : 0, isAnonymous ? 1 : 0);

    let matched = false;
    if (isLike) {
      db.prepare('UPDATE users SET likes_count = COALESCE(likes_count, 0) + 1 WHERE user_id = ?').run(targetId);

      // Check if target already liked me, OR organic match on superlike / featured online profile
      const mutual = db
        .prepare('SELECT 1 FROM likes WHERE from_id = ? AND to_id = ? AND is_like = 1')
        .get(targetId, userId);

      const shouldAutoMatch =
        Boolean(mutual) || (!isAnonymous && (isSuperlike || targetId === 1001 || targetId === 1003));
      if (shouldAutoMatch) {
        if (!mutual) {
          db.prepare('INSERT OR IGNORE INTO likes (from_id, to_id, is_like) VALUES (?, ?, 1)').run(targetId, userId);
          db.prepare('UPDATE users SET likes_count = COALESCE(likes_count, 0) + 1 WHERE user_id = ?').run(userId);
        }
        const [u1, u2] = [userId, targetId].sort((a, b) => a - b);
        db.prepare("INSERT OR IGNORE INTO matches (user1_id, user2_id, source) VALUES (?, ?, 'swipe')").run(u1, u2);
        matched = true;
      }
    }

    const matchedProfile = matched ? getProfileById(targetId) : null;
    res.json({
      matched,
      matchedProfile,
      bootstrap: buildBootstrap(userId),
    });
  });

  app.post('/api/rewind', (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    const me = getProfileById(userId);
    if (!me) {
      res.status(404).json({ error: 'Профиль не найден' });
      return;
    }
    if (!canAccessFeature(me.subscriptionTier, 'unlimited_rewinds') && me.rewindsLeft <= 0) {
      res.status(402).json({ error: 'Возвраты на сегодня закончились — подключите Lite или выше', code: 'NO_REWINDS' });
      return;
    }
    const lastSkip = db
      .prepare('SELECT to_id FROM likes WHERE from_id = ? AND is_like = 0 ORDER BY created_at DESC LIMIT 1')
      .get(userId) as { to_id: number } | undefined;
    if (!lastSkip) {
      res.status(404).json({ error: 'Нет пропущенных анкет для возврата' });
      return;
    }
    db.prepare('DELETE FROM likes WHERE from_id = ? AND to_id = ?').run(userId, lastSkip.to_id);
    if (!canAccessFeature(me.subscriptionTier, 'unlimited_rewinds')) {
      db.prepare('UPDATE users SET rewinds_left = MAX(0, rewinds_left - 1) WHERE user_id = ?').run(userId);
    }
    res.json({ restoredId: lastSkip.to_id, bootstrap: buildBootstrap(userId) });
  });

  app.post('/api/filters', (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    const me = getProfileById(userId);
    const f = req.body as Partial<UserFilters>;
    const minAge = Math.max(16, Math.min(99, Number(f.minAge ?? 18)));
    const maxAge = Math.max(minAge, Math.min(99, Number(f.maxAge ?? 40)));
    const minHeight = Math.max(120, Math.min(230, Number(f.minHeight ?? 145)));
    const maxHeight = Math.max(minHeight, Math.min(230, Number(f.maxHeight ?? 215)));
    const minWeight = Math.max(35, Math.min(180, Number(f.minWeight ?? 40)));
    const maxWeight = Math.max(minWeight, Math.min(180, Number(f.maxWeight ?? 130)));
    const maxDistance = Math.max(5, Math.min(250, Number(f.maxDistanceKm ?? 250)));

    const requestedCity = String(f.searchCity || '').trim().slice(0, 50);
    const canTeleport = me ? canAccessFeature(me.subscriptionTier, 'city_teleport') : false;
    const searchCity = canTeleport ? requestedCity : '';

    db.prepare(
      `UPDATE users SET
        look_for = ?,
        min_age = ?,
        max_age = ?,
        city_only = ?,
        filter_max_distance = ?,
        filter_search_city = ?,
        filter_topic = ?,
        filter_min_height = ?,
        filter_max_height = ?,
        filter_min_weight = ?,
        filter_max_weight = ?,
        filter_zodiac = ?,
        filter_smoking = ?,
        filter_drinking = ?,
        filter_verified_only = ?
       WHERE user_id = ?`
    ).run(
      f.lookFor || 'all',
      minAge,
      maxAge,
      f.cityOnly ? 1 : 0,
      maxDistance,
      searchCity,
      f.topic || 'all',
      minHeight,
      maxHeight,
      minWeight,
      maxWeight,
      String(f.zodiac || ''),
      String(f.smoking || ''),
      String(f.drinking || ''),
      f.verifiedOnly ? 1 : 0,
      userId
    );

    res.json({ bootstrap: buildBootstrap(userId) });
  });

  app.post('/api/profile', (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    const body = req.body as Partial<Profile>;
    const me = getProfileById(userId);
    if (!me) {
      res.status(404).json({ error: 'Профиль не найден' });
      return;
    }

    const name = typeof body.name === 'string' && body.name.trim() ? body.name.trim().slice(0, 40) : me.name;
    const age = Number.isFinite(Number(body.age)) ? Math.max(16, Math.min(99, Number(body.age))) : me.age;
    const birthDate =
      typeof body.birthDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.birthDate.trim())
        ? body.birthDate.trim()
        : me.birthDate;
    const city = typeof body.city === 'string' && body.city.trim() ? body.city.trim().slice(0, 50) : me.city;
    const bio = typeof body.bio === 'string' ? body.bio.trim().slice(0, 320) : me.bio;
    const heightCm = Number.isFinite(Number(body.heightCm))
      ? Math.max(120, Math.min(230, Number(body.heightCm)))
      : me.heightCm;
    const weightKg = Number.isFinite(Number(body.weightKg))
      ? Math.max(35, Math.min(180, Number(body.weightKg)))
      : me.weightKg;
    const zodiac = typeof body.zodiac === 'string' ? body.zodiac.slice(0, 30) : me.zodiac;
    const bodyType = typeof body.bodyType === 'string' ? body.bodyType.slice(0, 30) : me.bodyType;
    const smoking = typeof body.smoking === 'string' ? body.smoking : me.smoking;
    const drinking = typeof body.drinking === 'string' ? body.drinking : me.drinking;
    const occupation = typeof body.occupation === 'string' ? body.occupation.trim().slice(0, 70) : me.occupation;
    const goal = typeof body.goal === 'string' ? body.goal : me.goal;
    const topic = typeof body.topic === 'string' ? body.topic : me.topic;
    const gender = body.gender === 'f' || body.gender === 'm' ? body.gender : me.gender;
    const interests = Array.isArray(body.interests)
      ? body.interests.map((s) => String(s).trim()).filter(Boolean).slice(0, 8)
      : me.interests;
    const isActive = typeof body.isActive === 'boolean' ? body.isActive : me.isActive;
    const isVerified = typeof body.isVerified === 'boolean' ? body.isVerified : me.isVerified;
    const isIncognito =
      typeof body.isIncognito === 'boolean' && canAccessFeature(me.subscriptionTier, 'incognito')
        ? body.isIncognito
        : me.isIncognito;
    const moodStatus =
      typeof body.moodStatus === 'string' && body.moodStatus.trim()
        ? body.moodStatus.trim().slice(0, 48)
        : me.moodStatus;
    const requestedFrame = CARD_FRAMES.find((f) => f.id === body.cardFrame);
    const cardFrame: CardFrameId =
      requestedFrame && canUseTierItem(me.subscriptionTier, requestedFrame.minTier)
        ? requestedFrame.id
        : me.cardFrame;

    db.prepare(
      `UPDATE users SET
        name = ?, age = ?, birth_date = ?, gender = ?, city = ?, bio = ?, goal = ?, topic = ?,
        zodiac = ?, height = ?, height_cm = ?, weight_kg = ?, body_type = ?,
        smoking = ?, drinking = ?, habits = ?, occupation = ?, interests_json = ?,
        is_active = ?, is_verified = ?, is_incognito = ?, mood_status = ?, card_frame = ?, last_seen = CURRENT_TIMESTAMP
       WHERE user_id = ?`
    ).run(
      name,
      age,
      birthDate,
      gender,
      city,
      bio,
      goal,
      topic,
      zodiac,
      `${heightCm} см`,
      heightCm,
      weightKg,
      bodyType,
      smoking,
      drinking,
      `${smoking} · ${drinking}`,
      occupation,
      JSON.stringify(interests),
      isActive ? 1 : 0,
      isVerified ? 1 : 0,
      isIncognito ? 1 : 0,
      moodStatus,
      cardFrame,
      userId
    );

    res.json({ bootstrap: buildBootstrap(userId) });
  });

  app.post('/api/subscribe', (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    const { tier, cycle } = req.body as { tier?: SubscriptionTier; cycle?: BillingCycle };
    const plan = SUBSCRIPTION_PLANS.find((p) => p.id === tier);
    if (!plan) {
      res.status(400).json({ error: 'Неизвестный тариф' });
      return;
    }
    const billingCycle: BillingCycle = cycle === 'quarter' || cycle === 'year' ? cycle : 'month';
    const pricing = getPlanPrice(plan, billingCycle);
    const months = billingCycle === 'year' ? 12 : billingCycle === 'quarter' ? 3 : 1;

    const activeTier = plan.id;
    const superlikesGrant = activeTier === 'premium' ? 99 : activeTier === 'plus' ? 5 : activeTier === 'lite' ? 2 : 1;
    const boostsGrant = activeTier === 'premium' ? 3 : activeTier === 'plus' ? 1 : 0;
    const rewindsGrant = activeTier === 'premium' ? 99 : activeTier === 'plus' ? 10 : activeTier === 'lite' ? 3 : 1;
    const unlockLikes = activeTier !== 'free' ? 1 : 0;
    const starsBonus = activeTier === 'premium' ? 50 : activeTier === 'plus' ? 15 : 0;

    db.prepare(
      `UPDATE users SET
        subscription_tier = ?,
        subscription_until = datetime('now', ?),
        superlikes_left = MAX(superlikes_left, ?),
        boosts_left = boosts_left + ?,
        rewinds_left = MAX(rewinds_left, ?),
        likes_unlocked = MAX(COALESCE(likes_unlocked, 0), ?),
        stars_balance = COALESCE(stars_balance, 50) + ?
       WHERE user_id = ?`
    ).run(activeTier, `+${months * 30} days`, superlikesGrant, boostsGrant, rewindsGrant, unlockLikes, starsBonus, userId);

    const chargeId = `web_sub_${userId}_${activeTier}_${Date.now()}`;
    db.prepare(
      "INSERT OR IGNORE INTO payments (user_id, charge_id, payload, amount, currency) VALUES (?, ?, ?, ?, 'XTR')"
    ).run(userId, chargeId, `sub:${activeTier}:${billingCycle}`, pricing.totalStars);

    res.json({ activated: activeTier, bootstrap: buildBootstrap(userId) });
  });

  app.post('/api/buy-item', (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    const { itemId } = req.body as { itemId?: string };
    const product = ONE_TIME_PRODUCTS.find((p) => p.id === itemId);
    if (!product) {
      res.status(400).json({ error: 'Товар не найден' });
      return;
    }

    if (itemId === 'boost_24h') {
      db.prepare("UPDATE users SET boost_until = datetime('now', '+24 hours'), likes_count = likes_count + 5 WHERE user_id = ?").run(
        userId
      );
    } else if (itemId === 'superlikes_5') {
      db.prepare('UPDATE users SET superlikes_left = COALESCE(superlikes_left, 0) + 5 WHERE user_id = ?').run(userId);
    } else if (itemId === 'unlock_likes') {
      db.prepare('UPDATE users SET likes_unlocked = 1 WHERE user_id = ?').run(userId);
    } else if (itemId === 'direct_pass_1') {
      db.prepare('UPDATE users SET stars_balance = COALESCE(stars_balance, 50) + ? WHERE user_id = ?').run(
        DIRECT_CHAT_STARS_COST,
        userId
      );
    } else if (itemId === 'stars_50') {
      db.prepare('UPDATE users SET stars_balance = COALESCE(stars_balance, 50) + 50 WHERE user_id = ?').run(userId);
    } else if (itemId === 'stars_150') {
      db.prepare('UPDATE users SET stars_balance = COALESCE(stars_balance, 50) + 180 WHERE user_id = ?').run(userId);
    } else if (itemId === 'stars_500') {
      db.prepare('UPDATE users SET stars_balance = COALESCE(stars_balance, 50) + 650 WHERE user_id = ?').run(userId);
    }

    const chargeId = `web_item_${userId}_${itemId}_${Date.now()}`;
    db.prepare(
      "INSERT OR IGNORE INTO payments (user_id, charge_id, payload, amount, currency) VALUES (?, ?, ?, ?, 'XTR')"
    ).run(userId, chargeId, `stars:${itemId}`, product.stars);

    res.json({ purchased: itemId, bootstrap: buildBootstrap(userId) });
  });

  // ── Premium Direct Chat WITHOUT Mutual Like (Free for Premium Black, or 25 ⭐ Pass) ──
  app.post('/api/direct-chat', (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    const targetId = Number(req.body?.targetId || 0);
    const initialMessage = String(req.body?.initialMessage || '').trim().slice(0, 400);

    if (!targetId || targetId === userId) {
      res.status(400).json({ error: 'Некорректный получатель' });
      return;
    }

    const me = getProfileById(userId);
    const target = getProfileById(targetId);
    if (!me || !target) {
      res.status(404).json({ error: 'Анкета не найдена' });
      return;
    }

    const [u1, u2] = [userId, targetId].sort((a, b) => a - b);
    const existing = db
      .prepare('SELECT id FROM matches WHERE user1_id = ? AND user2_id = ?')
      .get(u1, u2) as { id: number } | undefined;

    if (existing) {
      res.json({
        match: { matchId: existing.id, partnerId: targetId },
        usedStars: 0,
        bootstrap: buildBootstrap(userId),
      });
      return;
    }

    const hasUnlimitedDirect = canAccessFeature(me.subscriptionTier, 'direct_chat_no_match');
    let usedStars = 0;

    if (!hasUnlimitedDirect) {
      if (me.starsBalance < DIRECT_CHAT_STARS_COST) {
        res.status(402).json({
          error: `Прямой чат без мэтча доступен в Premium Black или за ${DIRECT_CHAT_STARS_COST} ⭐`,
          code: 'DIRECT_CHAT_PREMIUM_REQUIRED',
        });
        return;
      }
      usedStars = DIRECT_CHAT_STARS_COST;
      db.prepare('UPDATE users SET stars_balance = MAX(0, COALESCE(stars_balance, 50) - ?) WHERE user_id = ?').run(
        DIRECT_CHAT_STARS_COST,
        userId
      );
      const chargeId = `web_direct_${userId}_${targetId}_${Date.now()}`;
      db.prepare(
        "INSERT OR IGNORE INTO payments (user_id, charge_id, payload, amount, currency) VALUES (?, ?, ?, ?, 'XTR')"
      ).run(userId, chargeId, `stars:direct_chat:${targetId}`, DIRECT_CHAT_STARS_COST);
    }

    // Record outgoing like + boost target likes
    db.prepare(
      `INSERT INTO likes (from_id, to_id, is_like, message) VALUES (?, ?, 1, ?)
       ON CONFLICT(from_id, to_id) DO UPDATE SET is_like = 1, created_at = CURRENT_TIMESTAMP`
    ).run(userId, targetId, '⚡ Прямой чат без мэтча');
    db.prepare('UPDATE users SET likes_count = COALESCE(likes_count, 0) + 1 WHERE user_id = ?').run(targetId);

    const insertRes = db
      .prepare(
        `INSERT INTO matches (user1_id, user2_id, source, is_direct_request, direct_initiator_id, request_status)
         VALUES (?, ?, 'direct', 1, ?, 'pending')`
      )
      .run(u1, u2, userId);

    const roomKey = `match:${u1}:${u2}`;
    db.prepare('INSERT INTO chat_messages (id, room_key, sender_id, text, is_system) VALUES (?, ?, 0, ?, 1)').run(
      `sys_dir_${Date.now()}`,
      roomKey,
      `⚡ Прямой чат открыт! ${target.name} увидит твоё сообщение и решит — продолжить общение или удалить чат.`
    );

    if (initialMessage) {
      db.prepare('INSERT INTO chat_messages (id, room_key, sender_id, text) VALUES (?, ?, ?, ?)').run(
        `dir_m_${Date.now()}`,
        roomKey,
        userId,
        initialMessage
      );
    }

    res.json({
      match: { matchId: Number(insertRes.lastInsertRowid), partnerId: targetId },
      usedStars,
      bootstrap: buildBootstrap(userId),
    });
  });

  // ── Recipient Accept or Delete a Pending Direct Chat Request ──────────────
  app.post('/api/matches/:partnerId/request-action', (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    const partnerId = Number(req.params.partnerId || 0);
    const action = req.body?.action === 'delete' ? 'delete' : 'accept';
    const [u1, u2] = [userId, partnerId].sort((a, b) => a - b);
    const roomKey = `match:${u1}:${u2}`;

    if (action === 'delete') {
      db.prepare('DELETE FROM matches WHERE user1_id = ? AND user2_id = ?').run(u1, u2);
      db.prepare('DELETE FROM chat_messages WHERE room_key = ?').run(roomKey);
      res.json({ action: 'delete', bootstrap: buildBootstrap(userId) });
      return;
    }

    db.prepare(
      "UPDATE matches SET request_status = 'accepted', is_direct_request = 0 WHERE user1_id = ? AND user2_id = ?"
    ).run(u1, u2);
    db.prepare('INSERT OR IGNORE INTO likes (from_id, to_id, is_like) VALUES (?, ?, 1)').run(userId, partnerId);
    db.prepare('INSERT INTO chat_messages (id, room_key, sender_id, text, is_system) VALUES (?, ?, 0, ?, 1)').run(
      `sys_acc_${Date.now()}`,
      roomKey,
      '✨ Запрос принят! Теперь это взаимный мэтч — общайтесь без ограничений.'
    );

    res.json({ action: 'accept', bootstrap: buildBootstrap(userId) });
  });

  // ── Endless Mini-Game Revive (Second Chance for 10 ⭐) ────────────────────
  app.post('/api/games/revive', (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    const me = getProfileById(userId);
    if (!me) {
      res.status(404).json({ error: 'Профиль не найден' });
      return;
    }
    if (me.starsBalance < GAME_REVIVE_STARS_COST) {
      res.status(402).json({
        error: `Нужно ${GAME_REVIVE_STARS_COST} ⭐ для второй жизни — пополни Stars в Тарифах!`,
        code: 'NO_STARS',
      });
      return;
    }
    db.prepare('UPDATE users SET stars_balance = MAX(0, COALESCE(stars_balance, 50) - ?) WHERE user_id = ?').run(
      GAME_REVIVE_STARS_COST,
      userId
    );
    const chargeId = `web_revive_${userId}_${Date.now()}`;
    db.prepare(
      "INSERT OR IGNORE INTO payments (user_id, charge_id, payload, amount, currency) VALUES (?, ?, ?, ?, 'XTR')"
    ).run(userId, chargeId, 'stars:game_revive', GAME_REVIVE_STARS_COST);

    const updated = getProfileById(userId);
    res.json({
      revived: true,
      starsBalance: updated?.starsBalance ?? 0,
      bootstrap: buildBootstrap(userId),
    });
  });

  app.post('/api/incoming-likes/respond', (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    const { fromId, action } = req.body as { fromId?: number; action?: 'like' | 'skip' };
    if (!fromId || (action !== 'like' && action !== 'skip')) {
      res.status(400).json({ error: 'Некорректный запрос' });
      return;
    }
    const isLike = action === 'like';
    db.prepare(
      `INSERT INTO likes (from_id, to_id, is_like) VALUES (?, ?, ?)
       ON CONFLICT(from_id, to_id) DO UPDATE SET is_like = excluded.is_like`
    ).run(userId, fromId, isLike ? 1 : 0);

    let matched = false;
    if (isLike) {
      const [u1, u2] = [userId, fromId].sort((a, b) => a - b);
      db.prepare("INSERT OR IGNORE INTO matches (user1_id, user2_id, source) VALUES (?, ?, 'swipe')").run(u1, u2);
      db.prepare('UPDATE users SET likes_count = COALESCE(likes_count, 0) + 1 WHERE user_id = ?').run(fromId);
      matched = true;
    }

    res.json({
      matched,
      matchedProfile: matched ? getProfileById(fromId) : null,
      bootstrap: buildBootstrap(userId),
    });
  });

  app.get('/api/matches/:partnerId/messages', (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    const partnerId = Number(req.params.partnerId);
    const [a, b] = [userId, partnerId].sort((x, y) => x - y);
    res.json({ messages: getRoomMessages(`match:${a}:${b}`) });
  });

  app.post('/api/matches/:partnerId/messages', (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    const partnerId = Number(req.params.partnerId);
    const text = String(req.body?.text || '').trim().slice(0, 600);
    if (!text) {
      res.status(400).json({ error: 'Введите сообщение' });
      return;
    }
    const [a, b] = [userId, partnerId].sort((x, y) => x - y);
    const roomKey = `match:${a}:${b}`;
    db.prepare('INSERT INTO chat_messages (id, room_key, sender_id, text) VALUES (?, ?, ?, ?)').run(
      `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      roomKey,
      userId,
      text
    );

    // Friendly instant response for seeded profiles
    const partner = getProfileById(partnerId);
    if (partner && partnerId >= 1000) {
      const priorCount = getRoomMessages(roomKey).filter((m) => m.senderId === userId).length;
      const { reply } = generateBlindReply(partner, text, Math.min(priorCount, 1));
      db.prepare('INSERT INTO chat_messages (id, room_key, sender_id, text) VALUES (?, ?, ?, ?)').run(
        `r_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        roomKey,
        partnerId,
        reply
      );
    }

    res.json({ messages: getRoomMessages(roomKey), bootstrap: buildBootstrap(userId) });
  });

  app.post('/api/matches/:partnerId/share-contact', (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    const partnerId = Number(req.params.partnerId);
    const [u1, u2] = [userId, partnerId].sort((x, y) => x - y);
    const col = userId === u1 ? 'user1_shared' : 'user2_shared';
    const otherCol = userId === u1 ? 'user2_shared' : 'user1_shared';
    // For seeded profiles, partner happily reciprocates contact exchange
    if (partnerId >= 1000) {
      db.prepare(`UPDATE matches SET ${col} = 1, ${otherCol} = 1 WHERE user1_id = ? AND user2_id = ?`).run(u1, u2);
    } else {
      db.prepare(`UPDATE matches SET ${col} = 1 WHERE user1_id = ? AND user2_id = ?`).run(u1, u2);
    }
    res.json({ bootstrap: buildBootstrap(userId) });
  });

  app.post('/api/matches/:partnerId/gift', (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    const partnerId = Number(req.params.partnerId);
    const giftId = String(req.body?.giftId || '');
    const gift = PIXEL_GIFTS.find((g) => g.id === giftId);
    const me = getProfileById(userId);
    if (!gift || !me) {
      res.status(400).json({ error: 'Подарок не найден' });
      return;
    }
    if (!canUseTierItem(me.subscriptionTier, gift.minTier)) {
      res.status(402).json({ error: `Подарок «${gift.name}» открывается с тарифа ${gift.minTier.toUpperCase()}`, code: 'TIER_LOCKED' });
      return;
    }
    const [a, b] = [userId, partnerId].sort((x, y) => x - y);
    const roomKey = `match:${a}:${b}`;
    db.prepare(
      'INSERT INTO chat_messages (id, room_key, sender_id, text, gift_id) VALUES (?, ?, ?, ?, ?)'
    ).run(
      `gift_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      roomKey,
      userId,
      `Подарил(а) «${gift.name}» (+${gift.likesBoost} к рангу!)`,
      gift.id
    );
    db.prepare('UPDATE users SET likes_count = COALESCE(likes_count, 0) + ? WHERE user_id = ?').run(
      gift.likesBoost,
      partnerId
    );
    if (partnerId >= 1000) {
      db.prepare('INSERT INTO chat_messages (id, room_key, sender_id, text) VALUES (?, ?, ?, ?)').run(
        `gr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        roomKey,
        partnerId,
        `Вау, спасибо за «${gift.name}»!! Очень крутой пиксель-жест!`
      );
    }
    res.json({ messages: getRoomMessages(roomKey), bootstrap: buildBootstrap(userId) });
  });

  // ── Anonymous Blind Chat ("Искра" / "Блиц 3 мин" / "Правда или Действие") ──

  app.post('/api/blind/start', (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    const topic = (String(req.body?.topic || 'all') as TopicKey) || 'all';
    const rawMode = String(req.body?.mode || 'spark');
    const mode: BlindMode = rawMode === 'blitz' || rawMode === 'truth_dare' ? rawMode : 'spark';
    const excludePartnerId = Number(req.body?.excludePartnerId || 0);

    const me = getProfileById(userId);
    if (mode === 'truth_dare' && me && !canAccessFeature(me.subscriptionTier, 'truth_dare_blind')) {
      res.status(402).json({ error: 'Режим «Правда или Действие» открывается с тарифа Lite (99 ₽)', code: 'TIER_LOCKED' });
      return;
    }

    const candidates = db
      .prepare('SELECT * FROM users WHERE user_id != ? AND is_active = 1')
      .all(userId) as Record<string, unknown>[];
    const profiles = candidates.map(rowToProfile).filter((p) => p.userId !== excludePartnerId);

    const topicFiltered = topic === 'all' ? profiles : profiles.filter((p) => p.topic === topic);
    const pool = topicFiltered.length > 0 ? topicFiltered : profiles;
    const partner = pool[Math.floor(Math.random() * pool.length)] || profiles[0];

    const sessionId = `blind_${userId}_${Date.now()}`;
    db.prepare(
      `INSERT INTO web_blind_sessions (session_id, user_id, partner_id, topic, mode, status, my_reveal, partner_reveal, vibe_score)
       VALUES (?, ?, ?, ?, ?, 'chatting', 0, 0, 24)`
    ).run(sessionId, userId, partner.userId, topic, mode);

    const roomKey = `blind:${sessionId}`;
    const openerByMode: Record<BlindMode, string> = {
      blitz: 'Таймер пошёл! У нас ровно 3 минуты, чтобы поймать вайб. Твоя главная страсть прямо сейчас — за 5 слов?',
      truth_dare: 'Играем в «Правда или Действие» вслепую! Выбирай карточку внизу или задавай первый смелый вопрос!',
      spark:
        topic === 'night_vibe'
          ? 'Привет, незнакомец! Тоже не спится? Что у тебя сегодня за настроение?'
          : topic === 'cinema_games'
            ? 'Хэй! Если бы нужно было выбрать один фильм или игру на сегодня вечером — что включим?'
            : 'Привет! Приятно попасть в анонимку. Расскажи, что сегодня подняло тебе настроение?',
    };

    db.prepare('INSERT INTO chat_messages (id, room_key, sender_id, text) VALUES (?, ?, ?, ?)').run(
      `b_open_${Date.now()}`,
      roomKey,
      partner.userId,
      openerByMode[mode]
    );

    res.json({
      session: {
        sessionId,
        topic,
        mode,
        status: 'chatting',
        partner: null,
        myReveal: false,
        partnerReveal: false,
        vibeScore: 24,
        secondsLeft: mode === 'blitz' ? 180 : undefined,
        messages: getRoomMessages(roomKey),
      },
    });
  });

  app.post('/api/blind/message', (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    const sessionId = String(req.body?.sessionId || '');
    const text = String(req.body?.text || '').trim().slice(0, 500);
    if (!sessionId || !text) {
      res.status(400).json({ error: 'Пустое сообщение' });
      return;
    }

    const row = db
      .prepare('SELECT * FROM web_blind_sessions WHERE session_id = ? AND user_id = ?')
      .get(sessionId, userId) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'Сессия чата не найдена' });
      return;
    }

    const partnerId = Number(row.partner_id);
    const partner = getProfileById(partnerId);
    if (!partner) {
      res.status(404).json({ error: 'Собеседник не найден' });
      return;
    }

    const roomKey = `blind:${sessionId}`;
    db.prepare('INSERT INTO chat_messages (id, room_key, sender_id, text) VALUES (?, ?, ?, ?)').run(
      `bu_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      roomKey,
      userId,
      text
    );

    const userTurns = getRoomMessages(roomKey).filter((m) => m.senderId === userId).length;
    const { reply, vibeDelta, wantsReveal } = generateBlindReply(partner, text, Math.max(0, userTurns - 1));
    const nextVibe = Math.min(100, Number(row.vibe_score || 24) + vibeDelta);
    const nextPartnerReveal = Boolean(row.partner_reveal) || wantsReveal || nextVibe >= 68;

    db.prepare('INSERT INTO chat_messages (id, room_key, sender_id, text) VALUES (?, ?, ?, ?)').run(
      `bp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      roomKey,
      partnerId,
      reply
    );

    let nextStatus = String(row.status);
    if (Boolean(row.my_reveal) && nextPartnerReveal && nextStatus === 'chatting') {
      nextStatus = 'revealed';
    }

    db.prepare(
      'UPDATE web_blind_sessions SET vibe_score = ?, partner_reveal = ?, status = ? WHERE session_id = ?'
    ).run(nextVibe, nextPartnerReveal ? 1 : 0, nextStatus, sessionId);

    const isRevealed = nextStatus === 'revealed' || nextStatus === 'matched';

    res.json({
      session: {
        sessionId,
        topic: String(row.topic) as TopicKey,
        mode: (String(row.mode || 'spark') as BlindMode),
        status: nextStatus,
        partner: isRevealed ? partner : null,
        myReveal: Boolean(row.my_reveal),
        partnerReveal: nextPartnerReveal,
        vibeScore: nextVibe,
        messages: getRoomMessages(roomKey),
      },
    });
  });

  app.post('/api/blind/reveal', (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    const sessionId = String(req.body?.sessionId || '');
    const row = db
      .prepare('SELECT * FROM web_blind_sessions WHERE session_id = ? AND user_id = ?')
      .get(sessionId, userId) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'Сессия не найдена' });
      return;
    }

    const partner = getProfileById(Number(row.partner_id));
    if (!partner) {
      res.status(404).json({ error: 'Анкета собеседника не найдена' });
      return;
    }

    const roomKey = `blind:${sessionId}`;
    // Both sides agree -> mutual reveal!
    db.prepare(
      "UPDATE web_blind_sessions SET my_reveal = 1, partner_reveal = 1, status = 'revealed', vibe_score = MAX(vibe_score, 85) WHERE session_id = ?"
    ).run(sessionId);

    db.prepare('INSERT INTO chat_messages (id, room_key, sender_id, text, is_system) VALUES (?, ?, 0, ?, 1)').run(
      `sys_rev_${Date.now()}`,
      roomKey,
      'Взаимное согласие получено! Анкеты открыты — теперь решите, ставить лайк или идти дальше.'
    );

    res.json({
      session: {
        sessionId,
        topic: String(row.topic) as TopicKey,
        mode: (String(row.mode || 'spark') as BlindMode),
        status: 'revealed',
        partner,
        myReveal: true,
        partnerReveal: true,
        vibeScore: Math.max(85, Number(row.vibe_score || 85)),
        messages: getRoomMessages(roomKey),
      },
    });
  });

  app.post('/api/blind/vote', (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    const { sessionId, action } = req.body as { sessionId?: string; action?: 'like' | 'skip' };
    if (!sessionId || (action !== 'like' && action !== 'skip')) {
      res.status(400).json({ error: 'Некорректное решение' });
      return;
    }

    const row = db
      .prepare('SELECT * FROM web_blind_sessions WHERE session_id = ? AND user_id = ?')
      .get(sessionId, userId) as Record<string, unknown> | undefined;
    if (!row) {
      res.status(404).json({ error: 'Сессия не найдена' });
      return;
    }

    const partnerId = Number(row.partner_id);
    const partner = getProfileById(partnerId);
    const roomKey = `blind:${sessionId}`;

    if (action === 'like') {
      db.prepare(
        `INSERT INTO likes (from_id, to_id, is_like) VALUES (?, ?, 1)
         ON CONFLICT(from_id, to_id) DO UPDATE SET is_like = 1`
      ).run(userId, partnerId);
      db.prepare('INSERT OR IGNORE INTO likes (from_id, to_id, is_like) VALUES (?, ?, 1)').run(partnerId, userId);
      db.prepare('UPDATE users SET likes_count = COALESCE(likes_count, 0) + 1 WHERE user_id IN (?, ?)').run(
        userId,
        partnerId
      );

      const [u1, u2] = [userId, partnerId].sort((a, b) => a - b);
      db.prepare("INSERT OR IGNORE INTO matches (user1_id, user2_id, source) VALUES (?, ?, 'blind')").run(u1, u2);
      // Copy blind chat highlight to match chat
      db.prepare('INSERT INTO chat_messages (id, room_key, sender_id, text, is_system) VALUES (?, ?, 0, ?, 1)').run(
        `m_blind_${Date.now()}`,
        `match:${u1}:${u2}`,
        'Вы познакомились в анонимном чате «Искра» и обменялись взаимным лайком!'
      );

      db.prepare("UPDATE web_blind_sessions SET status = 'matched' WHERE session_id = ?").run(sessionId);
      db.prepare('INSERT INTO chat_messages (id, room_key, sender_id, text, is_system) VALUES (?, ?, 0, ?, 1)').run(
        `sys_m_${Date.now()}`,
        roomKey,
        'Взаимный лайк! Вы добавлены в «Мэтчи и чаты» — можно продолжать общение и обменяться Telegram.'
      );

      res.json({
        matched: true,
        session: {
          sessionId,
          topic: String(row.topic) as TopicKey,
          status: 'matched',
          partner,
          myReveal: true,
          partnerReveal: true,
          vibeScore: 100,
          messages: getRoomMessages(roomKey),
        },
        bootstrap: buildBootstrap(userId),
      });
      return;
    }

    // Skip
    db.prepare(
      `INSERT INTO likes (from_id, to_id, is_like) VALUES (?, ?, 0)
       ON CONFLICT(from_id, to_id) DO UPDATE SET is_like = 0`
    ).run(userId, partnerId);
    db.prepare("UPDATE web_blind_sessions SET status = 'ended' WHERE session_id = ?").run(sessionId);

    res.json({
      matched: false,
      session: {
        sessionId,
        topic: String(row.topic) as TopicKey,
        mode: (String(row.mode || 'spark') as BlindMode),
        status: 'ended',
        partner,
        myReveal: true,
        partnerReveal: true,
        vibeScore: Number(row.vibe_score || 50),
        messages: getRoomMessages(roomKey),
      },
      bootstrap: buildBootstrap(userId),
    });
  });

  // ── Anonymous Topic Group Rooms & Secret Likes ─────────────────────────────

  function getAnonRoomList(topic: string, viewerId: number): AnonRoomMessage[] {
    const rows = db
      .prepare('SELECT * FROM anon_room_messages WHERE topic = ? ORDER BY rowid ASC LIMIT 60')
      .all(topic) as Record<string, unknown>[];
    const likedSet = new Set(
      (
        db.prepare('SELECT to_id FROM likes WHERE from_id = ? AND is_like = 1').all(viewerId) as { to_id: number }[]
      ).map((r) => r.to_id)
    );
    return rows.map((r) => ({
      id: String(r.id),
      topic: String(r.topic) as Exclude<TopicKey, 'all'>,
      senderId: Number(r.sender_id),
      alias: String(r.alias),
      maskHue: String(r.mask_hue || '#2CE8C6'),
      text: String(r.text),
      isVip: Boolean(r.is_vip),
      createdAt: String(r.created_at),
      likedByMe: likedSet.has(Number(r.sender_id)),
    }));
  }

  app.get('/api/rooms/:topic', (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    const topic = String(req.params.topic || 'night_vibe');
    const boot = buildBootstrap(userId);
    res.json({
      messages: getAnonRoomList(topic, userId),
      messagesLeft: boot.stats.roomMessagesLeft,
    });
  });

  app.post('/api/rooms/:topic/message', (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    const topic = String(req.params.topic || 'night_vibe');
    const text = String(req.body?.text || '').trim().slice(0, 320);
    if (!text) {
      res.status(400).json({ error: 'Введите сообщение' });
      return;
    }

    const meRow = db.prepare('SELECT * FROM users WHERE user_id = ?').get(userId) as Record<string, unknown>;
    const me = rowToProfile(meRow);
    const todayIso = new Date().toISOString().slice(0, 10);
    const usedToday = String(meRow.room_msg_date || '') === todayIso ? Number(meRow.room_msgs_today || 0) : 0;
    const limit = getDailyRoomMessagesLimit(me.subscriptionTier);
    if (limit < 9000 && usedToday >= limit) {
      res.status(402).json({
        error: 'Лимит сообщений в комнатах исчерпан — подключите Plus для безлимита!',
        code: 'ROOM_LIMIT',
      });
      return;
    }

    const isVip = canAccessFeature(me.subscriptionTier, 'vip_room_aura');
    const myAlias = isVip ? `VIP Маска #${(userId % 89) + 10}` : `Пиксель-Аноним #${(userId % 89) + 10}`;
    db.prepare(
      'INSERT INTO anon_room_messages (id, topic, sender_id, alias, mask_hue, text, is_vip) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(
      `rm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      topic,
      userId,
      myAlias,
      isVip ? '#FFD147' : '#FF3E6C',
      text,
      isVip ? 1 : 0
    );

    db.prepare('UPDATE users SET room_msgs_today = ?, room_msg_date = ? WHERE user_id = ?').run(
      usedToday + 1,
      todayIso,
      userId
    );

    // Lively anonymous room reply from another masked guest
    const roomGuests: [number, string, string][] = [
      [1001, 'Лунный Пиксель #42', '#FF3E6C'],
      [1002, 'Тёплый Эспрессо #31', '#A78BFA'],
      [1004, 'Ретро Картридж #88', '#2CE8C6'],
      [1005, 'Солнечный Бегун #23', '#FFD147'],
    ];
    const [guestId, guestAlias, guestHue] = roomGuests[Math.floor(Math.random() * roomGuests.length)];
    const guest = getProfileById(guestId);
    if (guest) {
      const { reply } = generateBlindReply(guest, text, 0);
      db.prepare(
        'INSERT INTO anon_room_messages (id, topic, sender_id, alias, mask_hue, text, is_vip) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).run(
        `rm_r_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        topic,
        guestId,
        guestAlias,
        guestHue,
        reply,
        guest.subscriptionTier === 'premium' ? 1 : 0
      );
    }

    const boot = buildBootstrap(userId);
    res.json({
      messages: getAnonRoomList(topic, userId),
      messagesLeft: boot.stats.roomMessagesLeft,
      bootstrap: boot,
    });
  });

  app.post('/api/rooms/:topic/secret-like', (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    const topic = String(req.params.topic || 'night_vibe');
    const targetUserId = Number(req.body?.targetUserId || 0);
    if (!targetUserId || targetUserId === userId) {
      res.status(400).json({ error: 'Некорректный получатель' });
      return;
    }

    db.prepare(
      `INSERT INTO likes (from_id, to_id, is_like) VALUES (?, ?, 1)
       ON CONFLICT(from_id, to_id) DO UPDATE SET is_like = 1`
    ).run(userId, targetUserId);
    db.prepare('INSERT OR IGNORE INTO likes (from_id, to_id, is_like) VALUES (?, ?, 1)').run(targetUserId, userId);
    db.prepare('UPDATE users SET likes_count = COALESCE(likes_count, 0) + 1 WHERE user_id IN (?, ?)').run(
      userId,
      targetUserId
    );
    const [u1, u2] = [userId, targetUserId].sort((a, b) => a - b);
    db.prepare("INSERT OR IGNORE INTO matches (user1_id, user2_id, source) VALUES (?, ?, 'room')").run(u1, u2);
    db.prepare('INSERT INTO chat_messages (id, room_key, sender_id, text, is_system) VALUES (?, ?, 0, ?, 1)').run(
      `m_room_${Date.now()}`,
      `match:${u1}:${u2}`,
      'Вы обменялись тайными лайками в Анонимной комнате — маски сняты!'
    );

    res.json({
      matched: true,
      matchedProfile: getProfileById(targetUserId),
      messages: getAnonRoomList(topic, userId),
      bootstrap: buildBootstrap(userId),
    });
  });

  // ── Daily Pixel Fortune Wheel ("Колесо Вайба") ─────────────────────────────

  app.post('/api/wheel/spin', (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    const meRow = db.prepare('SELECT * FROM users WHERE user_id = ?').get(userId) as Record<string, unknown>;
    const me = rowToProfile(meRow);
    const todayIso = new Date().toISOString().slice(0, 10);
    const usedToday = String(meRow.wheel_spin_date || '') === todayIso ? Number(meRow.wheel_spins_today || 0) : 0;
    const maxSpins = getDailyWheelSpinsLimit(me.subscriptionTier);

    if (usedToday >= maxSpins) {
      res.status(402).json({
        error: 'Крутки на сегодня закончились — подключи Lite, Plus или Premium для доп. круток!',
        code: 'NO_SPINS',
      });
      return;
    }

    const reward = WHEEL_REWARDS[Math.floor(Math.random() * WHEEL_REWARDS.length)];
    if (reward.kind === 'swipes') {
      db.prepare('UPDATE users SET bonus_swipes = COALESCE(bonus_swipes, 0) + ? WHERE user_id = ?').run(
        reward.amount,
        userId
      );
    } else if (reward.kind === 'superlike') {
      db.prepare('UPDATE users SET superlikes_left = COALESCE(superlikes_left, 0) + ? WHERE user_id = ?').run(
        reward.amount,
        userId
      );
    } else if (reward.kind === 'rewind') {
      db.prepare('UPDATE users SET rewinds_left = COALESCE(rewinds_left, 0) + ? WHERE user_id = ?').run(
        reward.amount,
        userId
      );
    } else if (reward.kind === 'likes') {
      db.prepare('UPDATE users SET likes_count = COALESCE(likes_count, 0) + ? WHERE user_id = ?').run(
        reward.amount,
        userId
      );
    } else if (reward.kind === 'boost') {
      db.prepare("UPDATE users SET boost_until = datetime('now', '+6 hours'), boosts_left = boosts_left + 1 WHERE user_id = ?").run(
        userId
      );
    }

    db.prepare('UPDATE users SET wheel_spins_today = ?, wheel_spin_date = ? WHERE user_id = ?').run(
      usedToday + 1,
      todayIso,
      userId
    );

    const boot = buildBootstrap(userId);
    res.json({
      reward,
      spinsLeft: boot.stats.wheelSpinsLeft,
      bootstrap: boot,
    });
  });

  // ── Community Posts Feed & 10-Star Anonymous Post Likes ────────────────────

  app.post('/api/posts', (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    const topic = String(req.body?.topic || 'romance').slice(0, 32);
    const text = String(req.body?.text || '').trim().slice(0, 280);
    const rawTheme = String(req.body?.moodTheme || 'sunset');
    const validThemes: PostMoodTheme[] = ['sunset', 'neon', 'arcade', 'mint', 'gold', 'violet'];
    const moodTheme: PostMoodTheme = validThemes.includes(rawTheme as PostMoodTheme)
      ? (rawTheme as PostMoodTheme)
      : 'sunset';

    if (text.length < 2) {
      res.status(400).json({ error: 'Напиши хотя бы пару слов для поста' });
      return;
    }

    const postId = `post_${userId}_${Date.now()}`;
    db.prepare(
      'INSERT INTO posts (id, user_id, topic, text, mood_theme, likes_count, anon_likes_count) VALUES (?, ?, ?, ?, ?, 0, 0)'
    ).run(postId, userId, topic, text, moodTheme);

    res.json({ postId, bootstrap: buildBootstrap(userId) });
  });

  app.post('/api/posts/:postId/like', (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    const postId = String(req.params.postId || '');
    const anonymous = Boolean(req.body?.anonymous);

    const post = db.prepare('SELECT * FROM posts WHERE id = ?').get(postId) as Record<string, unknown> | undefined;
    if (!post) {
      res.status(404).json({ error: 'Пост не найден' });
      return;
    }
    const authorId = Number(post.user_id);

    const me = getProfileById(userId);
    if (!me) {
      res.status(404).json({ error: 'Профиль не найден' });
      return;
    }

    let matched = false;
    let matchedProfile: Profile | null = null;

    if (anonymous) {
      const existingAnon = db
        .prepare('SELECT 1 FROM post_likes WHERE post_id = ? AND user_id = ? AND is_anonymous = 1')
        .get(postId, userId);
      if (existingAnon) {
        res.status(400).json({ error: 'Ты уже отправил(а) анонимный лайк этому посту' });
        return;
      }
      if (me.starsBalance < ANON_LIKE_STARS_COST) {
        res.status(402).json({
          error: `Нужно ${ANON_LIKE_STARS_COST} ⭐ для анонимного лайка — пополни Stars в Тарифах!`,
          code: 'NO_STARS',
        });
        return;
      }
      db.prepare('UPDATE users SET stars_balance = MAX(0, COALESCE(stars_balance, 50) - ?) WHERE user_id = ?').run(
        ANON_LIKE_STARS_COST,
        userId
      );
      db.prepare('INSERT INTO post_likes (post_id, user_id, is_anonymous) VALUES (?, ?, 1)').run(postId, userId);
      db.prepare('UPDATE posts SET anon_likes_count = COALESCE(anon_likes_count, 0) + 1 WHERE id = ?').run(postId);

      const chargeId = `web_anon_post_${userId}_${postId}_${Date.now()}`;
      db.prepare(
        "INSERT OR IGNORE INTO payments (user_id, charge_id, payload, amount, currency) VALUES (?, ?, ?, ?, 'XTR')"
      ).run(userId, chargeId, `stars:anon_post_like:${postId}`, ANON_LIKE_STARS_COST);

      if (authorId !== userId) {
        db.prepare('UPDATE users SET likes_count = COALESCE(likes_count, 0) + 1 WHERE user_id = ?').run(authorId);
        db.prepare(
          `INSERT INTO likes (from_id, to_id, is_like, message, is_anonymous) VALUES (?, ?, 1, ?, 1)
           ON CONFLICT(from_id, to_id) DO UPDATE SET is_like = 1, is_anonymous = 1, created_at = CURRENT_TIMESTAMP`
        ).run(userId, authorId, 'Анонимный лайк твоему посту (10 ⭐)');
      }
    } else {
      const existing = db
        .prepare('SELECT 1 FROM post_likes WHERE post_id = ? AND user_id = ? AND is_anonymous = 0')
        .get(postId, userId);
      if (existing) {
        db.prepare('DELETE FROM post_likes WHERE post_id = ? AND user_id = ? AND is_anonymous = 0').run(postId, userId);
        db.prepare('UPDATE posts SET likes_count = MAX(0, COALESCE(likes_count, 0) - 1) WHERE id = ?').run(postId);
      } else {
        db.prepare('INSERT INTO post_likes (post_id, user_id, is_anonymous) VALUES (?, ?, 0)').run(postId, userId);
        db.prepare('UPDATE posts SET likes_count = COALESCE(likes_count, 0) + 1 WHERE id = ?').run(postId);

        if (authorId !== userId) {
          db.prepare('UPDATE users SET likes_count = COALESCE(likes_count, 0) + 1 WHERE user_id = ?').run(authorId);
          db.prepare(
            `INSERT INTO likes (from_id, to_id, is_like, message, is_anonymous) VALUES (?, ?, 1, ?, 0)
             ON CONFLICT(from_id, to_id) DO UPDATE SET is_like = 1, created_at = CURRENT_TIMESTAMP`
          ).run(userId, authorId, 'Лайк твоему посту в ленте');

          const mutual = db
            .prepare('SELECT 1 FROM likes WHERE from_id = ? AND to_id = ? AND is_like = 1')
            .get(authorId, userId);
          if (mutual) {
            const [u1, u2] = [userId, authorId].sort((a, b) => a - b);
            db.prepare("INSERT OR IGNORE INTO matches (user1_id, user2_id, source) VALUES (?, ?, 'post')").run(u1, u2);
            matched = true;
            matchedProfile = getProfileById(authorId);
          }
        }
      }
    }

    res.json({
      matched,
      matchedProfile,
      bootstrap: buildBootstrap(userId),
    });
  });

  // ── 2D Pixel Mini-Games Reward & Leaderboard Endpoint ──────────────────────

  app.post('/api/games/reward', (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    const rawGame = String(req.body?.gameId || '');
    const score = Math.max(0, Math.min(9999, Number(req.body?.score || 0)));
    const partnerName = String(req.body?.partnerName || '').trim().slice(0, 40);
    const validGames: MiniGameId[] = ['coop_duel', 'heart_catcher', 'vibe_memory', 'vibe_blitz'];
    if (!validGames.includes(rawGame as MiniGameId)) {
      res.status(400).json({ error: 'Неизвестная мини-игра' });
      return;
    }

    const reward = getMiniGameRewardForScore(rawGame as MiniGameId, score);

    // Always record best score & win count in game_scores leaderboard
    const prevRow = db
      .prepare('SELECT best_score, wins_count FROM game_scores WHERE user_id = ? AND game_id = ?')
      .get(userId, rawGame) as { best_score: number; wins_count: number } | undefined;
    const prevBest = prevRow?.best_score ?? 0;
    const isNewRecord = score > prevBest;
    const nextBest = Math.max(prevBest, score);
    const nextWins = (prevRow?.wins_count ?? 0) + (reward.won ? 1 : 0);

    db.prepare(
      `INSERT INTO game_scores (user_id, game_id, best_score, wins_count, partner_name, updated_at)
       VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(user_id, game_id) DO UPDATE SET
         best_score = MAX(game_scores.best_score, excluded.best_score),
         wins_count = game_scores.wins_count + ?,
         partner_name = CASE WHEN excluded.partner_name != '' THEN excluded.partner_name ELSE game_scores.partner_name END,
         updated_at = CURRENT_TIMESTAMP`
    ).run(userId, rawGame, nextBest, nextWins, partnerName, reward.won ? 1 : 0);

    const meRow = db.prepare('SELECT * FROM users WHERE user_id = ?').get(userId) as Record<string, unknown>;
    const todayIso = new Date().toISOString().slice(0, 10);
    const usedToday = String(meRow.games_won_date || '') === todayIso ? Number(meRow.games_won_today || 0) : 0;

    if (usedToday >= 3) {
      res.json({
        awarded: false,
        isNewRecord,
        rewardLabel: isNewRecord
          ? `Новый личный рекорд (${score}) записан в Топ Игроков!`
          : 'Дневной лимит призов (3/3) получен — играй ради рекорда!',
        bootstrap: buildBootstrap(userId),
      });
      return;
    }

    if (!reward.won) {
      res.json({
        awarded: false,
        isNewRecord,
        rewardLabel: reward.label,
        bootstrap: buildBootstrap(userId),
      });
      return;
    }

    db.prepare(
      `UPDATE users SET
        bonus_swipes = COALESCE(bonus_swipes, 0) + ?,
        likes_count = COALESCE(likes_count, 0) + ?,
        stars_balance = COALESCE(stars_balance, 50) + ?,
        games_won_today = ?,
        games_won_date = ?
       WHERE user_id = ?`
    ).run(reward.swipes, reward.likes, reward.stars, usedToday + 1, todayIso, userId);

    res.json({
      awarded: true,
      isNewRecord,
      rewardLabel: reward.label,
      bootstrap: buildBootstrap(userId),
    });
  });

  // ── Hidden Mystery Gifts & Telegram Star Gift Relay via Bot ────────────────

  app.post('/api/gifts/send', async (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    const targetUserId = Number(req.body?.targetUserId || 0);
    const giftId = String(req.body?.giftId || '');
    const isHidden = Boolean(req.body?.isHidden);
    const isTgRelay = Boolean(req.body?.isTgRelay);
    const note = String(req.body?.note || '').trim().slice(0, 180);

    const me = getProfileById(userId);
    const target = getProfileById(targetUserId);
    if (!me || !target || targetUserId === userId) {
      res.status(404).json({ error: 'Получатель не найден' });
      return;
    }

    const tgGift = TELEGRAM_STAR_GIFTS.find((g) => g.id === giftId);
    const pixelGift = PIXEL_GIFTS.find((g) => g.id === giftId);

    if (!tgGift && !pixelGift) {
      res.status(400).json({ error: 'Подарок не найден' });
      return;
    }

    let starsCost = 0;
    let giftName = '';
    let likesBoost = 1;

    if (tgGift) {
      starsCost = tgGift.stars + (isHidden ? HIDDEN_GIFT_STARS_COST : 0);
      giftName = tgGift.name;
      likesBoost = tgGift.likesBoost;
    } else if (pixelGift) {
      if (!canUseTierItem(me.subscriptionTier, pixelGift.minTier)) {
        res.status(402).json({
          error: `Подарок «${pixelGift.name}» доступен на тарифе ${pixelGift.minTier.toUpperCase()}`,
          code: 'TIER_REQUIRED',
        });
        return;
      }
      starsCost = isHidden ? HIDDEN_GIFT_STARS_COST : 0;
      giftName = pixelGift.name;
      likesBoost = pixelGift.likesBoost;
    }

    if (starsCost > 0 && me.starsBalance < starsCost) {
      res.status(402).json({
        error: `Недостаточно Stars (нужно ${starsCost} ⭐, у тебя ${me.starsBalance} ⭐) — пополни баланс в Тарифах!`,
        code: 'NO_STARS',
      });
      return;
    }

    if (starsCost > 0) {
      db.prepare('UPDATE users SET stars_balance = MAX(0, COALESCE(stars_balance, 50) - ?) WHERE user_id = ?').run(
        starsCost,
        userId
      );
      db.prepare(
        "INSERT OR IGNORE INTO payments (user_id, charge_id, payload, amount, currency) VALUES (?, ?, ?, ?, 'XTR')"
      ).run(userId, `web_gift_${userId}_${Date.now()}`, `gift:${giftId}:${isHidden ? 'hidden' : 'open'}`, starsCost);
    }

    const giftRecordId = `gift_${userId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    db.prepare(
      `INSERT INTO gifts (id, from_user_id, to_user_id, gift_id, gift_name, is_hidden, is_tg_relay, is_unboxed, stars_cost, note)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      giftRecordId,
      userId,
      targetUserId,
      giftId,
      giftName,
      isHidden ? 1 : 0,
      isTgRelay || Boolean(tgGift) ? 1 : 0,
      isHidden ? 0 : 1,
      starsCost,
      note
    );

    db.prepare('UPDATE users SET likes_count = COALESCE(likes_count, 0) + ? WHERE user_id = ?').run(
      likesBoost,
      targetUserId
    );

    // If matched, also post a gift card into the match chat!
    const [a, b] = [userId, targetUserId].sort((x, y) => x - y);
    const roomKey = `match:${a}:${b}`;
    const isMatched = db.prepare('SELECT 1 FROM matches WHERE user1_id = ? AND user2_id = ?').get(a, b);
    let updatedMessages: ChatMessage[] | undefined;

    if (isMatched) {
      const msgText = isHidden
        ? `🎁 Тайный сюрприз-бокс${tgGift ? ' через Telegram-бота' : ''}! ${note ? `«${note}»` : 'Нажми, чтобы распаковать!'}`
        : `${tgGift ? `${tgGift.emoji} ` : ''}Подарил(а) «${giftName}»${tgGift ? ' (переслано через Telegram-бота)' : ''}! ${note ? `«${note}»` : `(+${likesBoost} к рангу)`}`;
      db.prepare(
        `INSERT INTO chat_messages (id, room_key, sender_id, text, gift_id, gift_record_id, is_hidden_gift, is_tg_relay)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        `g_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        roomKey,
        userId,
        msgText,
        giftId,
        giftRecordId,
        isHidden ? 1 : 0,
        isTgRelay || Boolean(tgGift) ? 1 : 0
      );

      if (targetUserId >= 1000) {
        const thanks = isHidden
          ? `Вау!! Интрига дня — тайный подарок! Уже жму распаковать 🎁✨`
          : tgGift
            ? `Ого, настоящий Telegram-подарок «${giftName}» прямо через бота!! Это безумно приятно 💖`
            : `Спасибо за «${giftName}»! Это лучший пиксель-сюрприз сегодня ✨`;
        db.prepare('INSERT INTO chat_messages (id, room_key, sender_id, text) VALUES (?, ?, ?, ?)').run(
          `gr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          roomKey,
          targetUserId,
          thanks
        );
      }
      updatedMessages = getRoomMessages(roomKey);
    }

    // Optional real Telegram Bot API relay when BOT_TOKEN is configured and recipient is a real Telegram ID
    let tgRelayDispatched = false;
    if ((isTgRelay || tgGift) && BOT_TOKEN && targetUserId > 10000) {
      try {
        if (tgGift) {
          const tgRes = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendGift`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              user_id: targetUserId,
              gift_id: tgGift.tgGiftCode,
              text: isHidden
                ? `🎁 Тайный подарок из MogVibe! ${note}`
                : `🎁 Подарок от ${me.name} из MogVibe! ${note}`,
            }),
          });
          tgRelayDispatched = tgRes.ok;
        }
        if (!tgRelayDispatched) {
          await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chat_id: targetUserId,
              parse_mode: 'HTML',
              text: isHidden
                ? `🎁 <b>Тебе прилетел тайный подарок в MogVibe!</b>\nПодарок: <b>${giftName}</b>\n${note ? `Записка: <i>${note}</i>` : 'Открой приложение, чтобы распаковать!'}`
                : `🎁 <b>${me.name} подарил(а) тебе «${giftName}»!</b>\n${note ? `Записка: <i>${note}</i>` : ''}`,
            }),
          });
          tgRelayDispatched = true;
        }
      } catch {
        tgRelayDispatched = false;
      }
    }

    res.json({
      giftRecordId,
      tgRelayDispatched: tgRelayDispatched || Boolean(tgGift || isTgRelay),
      messages: updatedMessages,
      bootstrap: buildBootstrap(userId),
    });
  });

  app.post('/api/gifts/:giftId/unbox', (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    const giftId = String(req.params.giftId || '');
    const row = db
      .prepare(
        `SELECT g.*, u.name AS sender_name FROM gifts g
         LEFT JOIN users u ON u.user_id = g.from_user_id
         WHERE g.id = ?`
      )
      .get(giftId) as Record<string, unknown> | undefined;

    if (!row) {
      res.status(404).json({ error: 'Подарок не найден' });
      return;
    }

    db.prepare('UPDATE gifts SET is_unboxed = 1 WHERE id = ?').run(giftId);
    db.prepare('UPDATE users SET likes_count = COALESCE(likes_count, 0) + 2 WHERE user_id = ?').run(userId);

    res.json({
      giftName: String(row.gift_name),
      senderRevealed: String(row.sender_name || 'Тайный поклонник'),
      bootstrap: buildBootstrap(userId),
    });
  });

  app.post('/api/referral/claim', (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    db.prepare(
      'UPDATE users SET bonus_swipes = COALESCE(bonus_swipes, 0) + 10, referral_count = COALESCE(referral_count, 0) + 1 WHERE user_id = ?'
    ).run(userId);
    res.json({ bootstrap: buildBootstrap(userId) });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.join(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    // Serve a clean no-WebSocket ESM shim for /@vite/client since HMR is disabled,
    // preventing Vite 6's default client from throwing "WebSocket closed without opened."
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.type('application/javascript').send(
        `const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function injectQuery(url) { return url; }
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export class ErrorOverlay extends HTMLElement {}
`
      );
    });

    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MogVibe Mini App server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MogVibe server:', err);
  process.exit(1);
});
