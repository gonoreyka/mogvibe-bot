import type {
  BillingCycle,
  CardFrameId,
  DrinkingHabit,
  GoalKey,
  MiniGameId,
  OneTimeProduct,
  PixelGift,
  PostMoodTheme,
  Profile,
  RankTier,
  SmokingHabit,
  SubscriptionPlan,
  SubscriptionTier,
  TelegramGiftItem,
  TopicKey,
  UserFilters,
  WheelReward,
} from '../types';

export const ANON_LIKE_STARS_COST = 10;
export const HIDDEN_GIFT_STARS_COST = 10;

export const TELEPORT_CITIES = [
  'Москва',
  'Санкт-Петербург',
  'Казань',
  'Сочи',
  'Екатеринбург',
  'Новосибирск',
  'Краснодар',
  'Калининград',
  'Нижний Новгород',
  'Дубай',
  'Токио',
] as const;

export const TELEGRAM_STAR_GIFTS: TelegramGiftItem[] = [
  {
    id: 'tg_bear',
    name: 'Плюшевый Мишка TG',
    emoji: '🧸',
    stars: 15,
    likesBoost: 4,
    accent: '#FFD147',
    tagline: 'Официальный Star-подарок через Telegram-бота',
    tgGiftCode: '5170145012310081615',
  },
  {
    id: 'tg_rose',
    name: 'Роза Telegram Stars',
    emoji: '🌹',
    stars: 25,
    likesBoost: 6,
    accent: '#FF3E6C',
    tagline: 'Бот перешлёт подарок получателю в личку TG',
    tgGiftCode: '5170250947678437525',
  },
  {
    id: 'tg_cake',
    name: 'Праздничный Торт TG',
    emoji: '🎂',
    stars: 50,
    likesBoost: 12,
    accent: '#2CE8C6',
    tagline: 'Яркий сюрприз-бокс + пересылка через бота',
    tgGiftCode: '5170144170496491616',
  },
  {
    id: 'tg_diamond',
    name: 'Алмаз Telegram VIP',
    emoji: '💎',
    stars: 100,
    likesBoost: 25,
    accent: '#38BDF8',
    tagline: 'Элитный Telegram-подарок + мега-салют +25 к рангу',
    tgGiftCode: '5170521118301225164',
  },
];

export const POST_MOOD_THEMES: { id: PostMoodTheme; label: string; gradient: string; accent: string }[] = [
  { id: 'sunset', label: 'Закат', gradient: 'from-[#FF3E6C]/25 via-[#FF8C42]/18 to-[#1B1930]', accent: '#FF3E6C' },
  { id: 'neon', label: 'Неон', gradient: 'from-[#A78BFA]/28 via-[#38BDF8]/18 to-[#1B1930]', accent: '#A78BFA' },
  { id: 'mint', label: 'Мята', gradient: 'from-[#2CE8C6]/25 via-[#38BDF8]/15 to-[#1B1930]', accent: '#2CE8C6' },
  { id: 'gold', label: 'Золото', gradient: 'from-[#FFD147]/28 via-[#FF6B35]/15 to-[#1B1930]', accent: '#FFD147' },
  { id: 'arcade', label: 'Аркада', gradient: 'from-[#FF3E6C]/25 via-[#A78BFA]/22 to-[#1B1930]', accent: '#FF3E6C' },
  { id: 'violet', label: 'Ночь', gradient: 'from-[#6366F1]/28 via-[#A78BFA]/15 to-[#1B1930]', accent: '#818CF8' },
];

export const VIBE_BLITZ_QUESTIONS: {
  id: string;
  question: string;
  optionA: { label: string; trait: 'night' | 'cozy' | 'drive' | 'art' };
  optionB: { label: string; trait: 'night' | 'cozy' | 'drive' | 'art' };
}[] = [
  {
    id: 'q1',
    question: 'Идеальное первое свидание?',
    optionA: { label: 'Ночная прогулка и кофе 24/7', trait: 'night' },
    optionB: { label: 'Уютная кофейня и долгие разговоры', trait: 'cozy' },
  },
  {
    id: 'q2',
    question: 'Выходные мечты — это...',
    optionA: { label: 'Спонтанный трип в горы или на море', trait: 'drive' },
    optionB: { label: 'Выставка, винил и любимое кино', trait: 'art' },
  },
  {
    id: 'q3',
    question: 'Что цепляет в переписке быстрее всего?',
    optionA: { label: 'Дерзкий юмор и мемы в 2 ночи', trait: 'night' },
    optionB: { label: 'Искренность и редкий музыкальный вкус', trait: 'art' },
  },
  {
    id: 'q4',
    question: 'Твой главный супервайб в компании?',
    optionA: { label: 'Генератор идей и движа', trait: 'drive' },
    optionB: { label: 'Тот самый человек, с кем тепло и спокойно', trait: 'cozy' },
  },
  {
    id: 'q5',
    question: 'Если выиграешь билет прямо сейчас — куда?',
    optionA: { label: 'Токио в неоновых огнях', trait: 'night' },
    optionB: { label: 'Альпы с видом на звёзды', trait: 'drive' },
  },
];

export function evaluateVibeBlitzArchetype(
  traits: ('night' | 'cozy' | 'drive' | 'art')[]
): { title: string; mood: string; desc: string; accent: string } {
  const counts: Record<'night' | 'cozy' | 'drive' | 'art', number> = {
    night: 0,
    cozy: 0,
    drive: 0,
    art: 0,
  };
  for (const t of traits) counts[t] = (counts[t] || 0) + 1;
  const top = (Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'night') as
    | 'night'
    | 'cozy'
    | 'drive'
    | 'art';

  if (top === 'night') {
    return {
      title: 'Неоновый Ночной Магнит',
      mood: 'Ночной вайб и спонтанный кофе',
      desc: 'Тебя зажигают ночные огни, живой юмор и искренние переписки после полуночи.',
      accent: '#A78BFA',
    };
  }
  if (top === 'cozy') {
    return {
      title: 'Тёплый Романтик 8-bit',
      mood: 'Ищу кофе, уют и тёплую искру',
      desc: 'Ты создаёшь атмосферу, рядом с которой хочется оставаться надолго.',
      accent: '#2CE8C6',
    };
  }
  if (top === 'drive') {
    return {
      title: 'Драйвер Приключений',
      mood: 'Спонтанный трип и яркие эмоции',
      desc: 'С тобой не бывает скучно — каждый день как новый уровень в аркаде.',
      accent: '#FFD147',
    };
  }
  return {
    title: 'Эстет Винила и Кино',
    mood: 'Кино, винил и душевные разговоры',
    desc: 'Твой вкус в музыке и кино сам по себе идеальный повод для мэтча.',
    accent: '#FF3E6C',
  };
}

export function getMiniGameRewardForScore(
  gameId: MiniGameId,
  score: number
): { won: boolean; swipes: number; likes: number; stars: number; label: string } {
  if (gameId === 'coop_duel') {
    if (score >= 60) {
      return { won: true, swipes: 10, likes: 6, stars: 4, label: '+10 свайпов, +6 к рангу и +4 ⭐' };
    }
    return { won: false, swipes: 0, likes: 0, stars: 0, label: 'Набери 60+ комбо-очков в дуэли!' };
  }
  if (gameId === 'heart_catcher') {
    if (score >= 40) {
      return { won: true, swipes: 8, likes: 4, stars: 2, label: '+8 свайпов, +4 к рангу и +2 ⭐' };
    }
    return { won: false, swipes: 0, likes: 0, stars: 0, label: 'Набери 40+ очков для награды' };
  }
  if (gameId === 'vibe_memory') {
    if (score >= 1) {
      return { won: true, swipes: 6, likes: 3, stars: 3, label: '+6 свайпов, +3 к рангу и +3 ⭐' };
    }
    return { won: false, swipes: 0, likes: 0, stars: 0, label: 'Найди все 6 пар для награды' };
  }
  return { won: true, swipes: 5, likes: 5, stars: 2, label: '+5 свайпов, +5 к рангу и +2 ⭐' };
}

export const GOALS_MAP: Record<GoalKey, string> = {
  love: 'Серьёзные отношения',
  tonight: 'Компания на вечер',
  friends: 'Дружба и общение',
  any: 'Открыт к новому',
};

export const TOPICS: { id: TopicKey; label: string; shortDesc: string }[] = [
  { id: 'all', label: 'Все темы', shortDesc: 'Общая лента со всеми вайбами' },
  { id: 'romance', label: 'Романтика', shortDesc: 'Свидания, прогулки и тёплые чувства' },
  { id: 'night_vibe', label: 'Ночной вайб', shortDesc: 'Спонтанные встречи и ночной город' },
  { id: 'cinema_games', label: 'Кино и игры', shortDesc: 'Сериалы, консоли и гик-культура' },
  { id: 'creative', label: 'Музыка и арт', shortDesc: 'Винил, выставки, фото и творчество' },
  { id: 'sport', label: 'Спорт и ЗОЖ', shortDesc: 'Пробежки, зал, горы и энергия' },
  { id: 'tech', label: 'IT и стартапы', shortDesc: 'Продукты, код, дизайн и амбиции' },
  { id: 'travel', label: 'Путешествия', shortDesc: 'Билеты в один конец и маршруты' },
];

export const ZODIAC_SIGNS = [
  'Овен',
  'Телец',
  'Близнецы',
  'Рак',
  'Лев',
  'Дева',
  'Весы',
  'Скорпион',
  'Стрелец',
  'Козерог',
  'Водолей',
  'Рыбы',
] as const;

export const SMOKING_OPTIONS: SmokingHabit[] = ['Не курю', 'Иногда', 'Вейп', 'Курю'];
export const DRINKING_OPTIONS: DrinkingHabit[] = ['Не пью', 'По праздникам', 'Иногда', 'Часто'];
export const BODY_TYPES = ['Стройное', 'Спортивное', 'Атлетичное', 'Обычное', 'Худощавое', 'Полное'] as const;

export const MOOD_PRESETS: string[] = [
  'Ищу кофе и прогулку',
  'Ночной вайб и музыка',
  'Готов(а) в кино сегодня',
  'Катка в игры до утра',
  'В поиске своей искры',
  'На спорте и энергии',
];

export const CARD_FRAMES: {
  id: CardFrameId;
  name: string;
  minTier: SubscriptionTier;
  desc: string;
  previewColor: string;
}[] = [
  { id: 'classic', name: 'Классический Пиксель', minTier: 'free', desc: 'Чёткий мультяшный контур', previewColor: '#64748B' },
  { id: 'mint', name: 'Неон Мята', minTier: 'lite', desc: 'Бирюзовая аркадная рамка', previewColor: '#2CE8C6' },
  { id: 'holo', name: 'Холо-Аркада', minTier: 'plus', desc: 'Переливающийся пиксель-контур', previewColor: '#FF3E6C' },
  { id: 'gold', name: 'Корона Legend', minTier: 'premium', desc: 'Анимированная золотая рамка VIP', previewColor: '#FFD147' },
];

export const PIXEL_GIFTS: PixelGift[] = [
  { id: 'heart', name: 'Пиксель-сердце', minTier: 'free', likesBoost: 1, accent: '#FF3E6C', tagline: 'Милый знак внимания' },
  { id: 'coffee', name: 'Тёплый кофе', minTier: 'free', likesBoost: 1, accent: '#2CE8C6', tagline: 'Позвать на прогулку' },
  { id: 'rose', name: 'Алая роза', minTier: 'lite', likesBoost: 2, accent: '#FB7185', tagline: 'Романтичный жест' },
  { id: 'vinyl', name: 'Редкий винил', minTier: 'lite', likesBoost: 2, accent: '#A78BFA', tagline: 'На одной волне' },
  { id: 'joystick', name: 'Аркада 8-bit', minTier: 'plus', likesBoost: 3, accent: '#38BDF8', tagline: 'Сыграем дуэтом?' },
  { id: 'crown', name: 'Пиксель-корона', minTier: 'plus', likesBoost: 4, accent: '#FFD147', tagline: 'Топовый профиль' },
  { id: 'diamond', name: 'Алмазный вайб', minTier: 'premium', likesBoost: 5, accent: '#38BDF8', tagline: 'VIP-симпатия +5 к рангу' },
  { id: 'dragon', name: 'Золотой дракон', minTier: 'premium', likesBoost: 8, accent: '#FFD147', tagline: 'Мега-салют в чате!' },
];

export const WHEEL_REWARDS: WheelReward[] = [
  { id: 'swipes_5', label: '+5 свайпов', kind: 'swipes', amount: 5, color: '#2CE8C6' },
  { id: 'super_1', label: '+1 Суперлайк', kind: 'superlike', amount: 1, color: '#38BDF8' },
  { id: 'likes_10', label: '+10 к рангу', kind: 'likes', amount: 10, color: '#FF3E6C' },
  { id: 'rewind_2', label: '+2 Возврата', kind: 'rewind', amount: 2, color: '#A78BFA' },
  { id: 'swipes_15', label: '+15 свайпов', kind: 'swipes', amount: 15, color: '#FFD147' },
  { id: 'boost_1', label: 'Буст анкеты', kind: 'boost', amount: 1, color: '#FF6B35' },
];

export const TRUTH_OR_DARE_CARDS: { type: 'Правда' | 'Действие'; text: string }[] = [
  { type: 'Правда', text: 'Какое твоё самое необычное свидание в жизни — и почему оно запомнилось?' },
  { type: 'Действие', text: 'Опиши свой идеальный вечер ровно тремя словами, без глаголов!' },
  { type: 'Правда', text: 'Какая мелочь в человеке моментально влюбляет тебя с первой минуты?' },
  { type: 'Действие', text: 'Напиши комплимент незнакомцу так, будто вы уже знакомы год.' },
  { type: 'Правда', text: 'Какой трек тебе немного стыдно, но безумно нравится слушать в наушниках?' },
  { type: 'Действие', text: 'Придумай название для нашего совместного фильма или мини-сериала!' },
  { type: 'Правда', text: 'Влюбиться по переписке без фото — реально или миф? Честно!' },
  { type: 'Действие', text: 'Задай один смелый вопрос, который обычно стесняешься спросить сразу.' },
];

export const ICEBREAKERS: string[] = [
  'Какой самый спонтанный поступок ты совершал(а) за последний год?',
  'Идеальный вечер пятницы: шумный бар на крыше или уютный фильм дома?',
  'Какой трек сейчас стоит у тебя на репите?',
  'Что моментально цепляет тебя в человеке в первые 5 минут общения?',
  'Куда бы ты улетел(а) завтра, если бы билет оказался в кармане прямо сейчас?',
  'Какое блюдо ты готовишь так, что друзья просят добавку?',
  'Утро с фильтром и тишиной или ночной драйв по пустому городу?',
  'Какой фильм или сериал ты советуешь каждому новому знакомому?',
  'Три вещи, без которых твой день точно не удался?',
  'Если бы мы встретились через час — куда бы мы пошли?',
];

export const RANKS: RankTier[] = [
  { id: 'spark', name: 'Искра', minLikes: 0, perk: 'Стартовый статус в ленте', accent: '#94A3B8', shortDesc: 'Начало знакомств и первые симпатии' },
  { id: 'sympathy', name: 'Симпатия', minLikes: 10, perk: '+5 бонусных свайпов каждый день', accent: '#38BDF8', shortDesc: 'Твоя анкета уже привлекает внимание' },
  { id: 'magnet', name: 'Магнит', minLikes: 30, perk: '+10 свайпов/день и приоритет в городе', accent: '#2CE8C6', shortDesc: 'Уверенный отклик и частые совпадения' },
  { id: 'charisma', name: 'Харизма', minLikes: 75, perk: '+15% к частоте показов в ленте', accent: '#FFD147', shortDesc: 'Выделяешься среди большинства анкет' },
  { id: 'favorite', name: 'Фаворит', minLikes: 150, perk: 'Попадание в подборку «Топ дня»', accent: '#FF3E6C', shortDesc: 'Один из самых заметных профилей города' },
  { id: 'star', name: 'Звезда', minLikes: 350, perk: 'Золотая отметка ранга и +25% охватов', accent: '#F59E0B', shortDesc: 'Высокий уровень доверия и популярности' },
  { id: 'icon', name: 'Икона', minLikes: 700, perk: 'Топ-позиция в тематических комнатах', accent: '#A78BFA', shortDesc: 'Притягиваешь взгляды с первой секунды' },
  { id: 'legend', name: 'Легенда', minLikes: 1500, perk: 'Элитный статус и 1 бесплатный буст в неделю', accent: '#FDE047', shortDesc: 'Абсолютный максимум рейтинга MogVibe' },
];

export const SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'free',
    name: 'Free',
    tagline: 'Идеальный старт в пиксельном мире MogVibe',
    monthlyRub: 0,
    monthlyStars: 0,
    dailySwipes: 30,
    badge: 'Старт',
    features: [
      '30 свайпов в день + бонусы за стрик и друзей',
      'Анонимный чат «Искра» и Блиц 3 мин',
      'Анонимные комнаты (5 сообщений/день)',
      '1 крутка «Колеса Вайба» каждый день',
      '2 базовых пиксель-подарка и 8 рангов',
    ],
  },
  {
    id: 'lite',
    name: 'Lite',
    tagline: 'Самый доступный минимум на каждый день',
    monthlyRub: 99,
    monthlyStars: 49,
    dailySwipes: 100,
    badge: 'Хит старта',
    features: [
      '100 свайпов каждый день + 3 возврата',
      'Открытый список «Кто тебя лайкнул»',
      'Телепорт в любой город + точные фильтры',
      'Пиксель-Нумеролог Аркадий: разбор совместимости',
      'Режим «Правда или Действие» + 2 крутки Колеса',
    ],
  },
  {
    id: 'plus',
    name: 'Plus',
    tagline: 'Максимум драйва, комнат и ярких подарков',
    monthlyRub: 249,
    monthlyStars: 129,
    dailySwipes: -1,
    badge: 'Популярный',
    highlighted: true,
    features: [
      'Безлимитные свайпы, Телепорт и Пиксель-Нумеролог',
      'Безлимит в Анонимных комнатах + Тайный лайк',
      '5 суперлайков + 1 буст 24ч каждую неделю',
      '3 крутки Колеса Вайба + подарки Джойстик и Корона',
      'Анимированная рамка «Холо-Аркада»',
      'Скидка на тайные подарки и TG-пересылку',
    ],
  },
  {
    id: 'premium',
    name: 'Premium Black',
    tagline: 'Абсолютный VIP-статус, салюты и невидимка',
    monthlyRub: 499,
    monthlyStars: 249,
    dailySwipes: -1,
    badge: 'VIP Максимум',
    features: [
      'Прямой чат БЕЗ ответного лайка — пиши сразу ⚡',
      'Всё из Plus без ограничений + показ ×5 в топе',
      'Режим Невидимки и безлимитные суперлайки',
      '5 круток Колеса Вайба + 3 буста 24ч/неделю',
      'VIP-подарки Алмаз и Золотой Дракон + +50 ⭐/мес',
      'Золотая рамка «Корона Legend» и 3D-матрица Аркадия',
    ],
  },
];

export const DIRECT_CHAT_STARS_COST = 25;
export const GAME_REVIVE_STARS_COST = 10;

export const TIER_COMPARISON_ROWS: {
  feature: string;
  free: string;
  lite: string;
  plus: string;
  premium: string;
}[] = [
  { feature: 'Прямой чат без мэтча', free: '25 ⭐ за чат', lite: '25 ⭐ за чат', plus: '25 ⭐ / скидка', premium: 'Безлимит ⚡' },
  { feature: 'Свайпы в день', free: '30', lite: '100', plus: 'Безлимит', premium: 'Безлимит ×5' },
  { feature: 'Кто лайкнул меня', free: 'Скрыто', lite: 'Открыто', plus: 'Открыто', premium: 'Открыто + топ' },
  { feature: 'Телепорт города', free: 'Радиус (км)', lite: '+ Любой город', plus: '+ Любой город', premium: '+ Любой город' },
  { feature: 'Нумеролог Аркадий', free: 'Тизер числа', lite: 'Полный разбор', plus: 'Полный + Q&A', premium: 'VIP-матрица' },
  { feature: 'Суперлайки в день', free: '1', lite: '3', plus: '10', premium: 'Безлимит' },
  { feature: 'Крутки Колеса Вайба', free: '1', lite: '2', plus: '3', premium: '5' },
  { feature: 'Режим Невидимки', free: '—', lite: '—', plus: '—', premium: 'Включён' },
  { feature: 'Рамка анкеты', free: 'Классика', lite: 'Неон Мята', plus: 'Холо-Аркада', premium: 'Корона VIP' },
];

export const ONE_TIME_PRODUCTS: OneTimeProduct[] = [
  {
    id: 'direct_pass_1',
    name: 'Прямой чат без мэтча ⚡',
    description: 'Напиши любому человеку сразу в переписку без ответного лайка — он сам решит, продолжить ли',
    rub: 49,
    stars: 25,
    badge: 'ХИТ',
  },
  {
    id: 'boost_24h',
    name: 'Буст в Топ на 24ч',
    description: 'Анкета вылетает на верх ленты и Топа Лайков на сутки — в среднем ×5 больше симпатий',
    rub: 59,
    stars: 30,
    badge: '×5 ЛАЙКОВ',
  },
  {
    id: 'superlikes_5',
    name: 'Пак 5 Суперлайков',
    description: 'Звёздный салют в уведомлениях партнёра — шанс мэтча до ×3 выше',
    rub: 69,
    stars: 35,
  },
  {
    id: 'unlock_likes',
    name: 'Открыть входящие лайки',
    description: 'Мгновенно снимает пиксель-блюр со всех, кто уже поставил тебе симпатию',
    rub: 29,
    stars: 15,
  },
  {
    id: 'stars_50',
    name: 'Пак +50 Telegram Stars ⭐',
    description: 'На 5 анонимных лайков, ревайвы в играх (10 ⭐) или тайные сюрприз-боксы',
    rub: 99,
    stars: 50,
  },
  {
    id: 'stars_150',
    name: 'Пак +180 Stars (+20%) ⭐',
    description: '150 ⭐ + 30 ⭐ в подарок — лучший выбор для подарков, прямых чатов и рекордов',
    rub: 249,
    stars: 150,
    badge: 'ВЫГОДА +20%',
  },
  {
    id: 'stars_500',
    name: 'VIP Пак +650 Stars (+30%)',
    description: '500 ⭐ + 150 ⭐ бонусом — хватит на дорогие Telegram-подарки и десятки прямых чатов',
    rub: 749,
    stars: 500,
    badge: 'VIP +30%',
  },
];

export function getRankByLikes(likes: number): RankTier {
  const safeLikes = Math.max(0, Math.floor(likes));
  let current = RANKS[0];
  for (const rank of RANKS) {
    if (safeLikes >= rank.minLikes) {
      current = rank;
    } else {
      break;
    }
  }
  return current;
}

export function getNextRankProgress(likes: number): {
  current: RankTier;
  next: RankTier | null;
  progressPct: number;
  likesRemaining: number;
} {
  const safeLikes = Math.max(0, Math.floor(likes));
  const current = getRankByLikes(safeLikes);
  const idx = RANKS.findIndex((r) => r.id === current.id);
  const next = idx >= 0 && idx < RANKS.length - 1 ? RANKS[idx + 1] : null;
  if (!next) {
    return { current, next: null, progressPct: 100, likesRemaining: 0 };
  }
  const span = Math.max(1, next.minLikes - current.minLikes);
  const gained = safeLikes - current.minLikes;
  const progressPct = Math.min(100, Math.max(0, Math.round((gained / span) * 100)));
  return {
    current,
    next,
    progressPct,
    likesRemaining: Math.max(0, next.minLikes - safeLikes),
  };
}

export function getPlanPrice(
  plan: SubscriptionPlan,
  cycle: BillingCycle
): { totalRub: number; totalStars: number; perMonthRub: number; perMonthStars: number; discountPct: number } {
  if (plan.monthlyRub === 0) {
    return { totalRub: 0, totalStars: 0, perMonthRub: 0, perMonthStars: 0, discountPct: 0 };
  }
  if (cycle === 'quarter') {
    const discountPct = 25;
    const perMonthRub = Math.round(plan.monthlyRub * 0.75);
    const perMonthStars = Math.round(plan.monthlyStars * 0.75);
    return {
      totalRub: perMonthRub * 3,
      totalStars: perMonthStars * 3,
      perMonthRub,
      perMonthStars,
      discountPct,
    };
  }
  if (cycle === 'year') {
    const discountPct = 45;
    const perMonthRub = Math.round(plan.monthlyRub * 0.55);
    const perMonthStars = Math.round(plan.monthlyStars * 0.55);
    return {
      totalRub: perMonthRub * 12,
      totalStars: perMonthStars * 12,
      perMonthRub,
      perMonthStars,
      discountPct,
    };
  }
  return {
    totalRub: plan.monthlyRub,
    totalStars: plan.monthlyStars,
    perMonthRub: plan.monthlyRub,
    perMonthStars: plan.monthlyStars,
    discountPct: 0,
  };
}

export function getEffectiveDailySwipeLimit(
  tier: SubscriptionTier,
  bonusSwipes: number,
  likesCount: number
): number {
  if (tier === 'plus' || tier === 'premium') {
    return 9999;
  }
  const base = tier === 'lite' ? 100 : 30;
  const rankBonus = likesCount >= 30 ? 10 : likesCount >= 10 ? 5 : 0;
  return base + Math.max(0, bonusSwipes) + rankBonus;
}

export function getDailyWheelSpinsLimit(tier: SubscriptionTier): number {
  switch (tier) {
    case 'premium':
      return 5;
    case 'plus':
      return 3;
    case 'lite':
      return 2;
    default:
      return 1;
  }
}

export function getDailyRoomMessagesLimit(tier: SubscriptionTier): number {
  if (tier === 'plus' || tier === 'premium') return 9999;
  if (tier === 'lite') return 20;
  return 5;
}

export type PremiumFeature =
  | 'see_who_liked'
  | 'advanced_filters'
  | 'city_teleport'
  | 'numerologist_agent'
  | 'truth_dare_blind'
  | 'unlimited_swipes'
  | 'unlimited_compliments'
  | 'unlimited_rooms'
  | 'incognito'
  | 'deep_compatibility'
  | 'unlimited_rewinds'
  | 'vip_room_aura'
  | 'direct_chat_no_match';

const TIER_ORDER: Record<SubscriptionTier, number> = {
  free: 0,
  lite: 1,
  plus: 2,
  premium: 3,
};

const FEATURE_MIN_TIER: Record<PremiumFeature, SubscriptionTier> = {
  see_who_liked: 'lite',
  advanced_filters: 'lite',
  city_teleport: 'lite',
  numerologist_agent: 'lite',
  truth_dare_blind: 'lite',
  unlimited_swipes: 'plus',
  unlimited_compliments: 'plus',
  unlimited_rooms: 'plus',
  incognito: 'premium',
  deep_compatibility: 'premium',
  unlimited_rewinds: 'premium',
  vip_room_aura: 'premium',
  direct_chat_no_match: 'premium',
};

export function canAccessFeature(tier: SubscriptionTier, feature: PremiumFeature): boolean {
  return TIER_ORDER[tier] >= TIER_ORDER[FEATURE_MIN_TIER[feature]];
}

export function canUseTierItem(userTier: SubscriptionTier, requiredTier: SubscriptionTier): boolean {
  return TIER_ORDER[userTier] >= TIER_ORDER[requiredTier];
}

export function matchesFilters(
  candidate: Profile,
  filters: UserFilters,
  viewerCity: string
): boolean {
  if (!candidate.isActive) return false;
  if (filters.lookFor !== 'all' && candidate.gender !== filters.lookFor) return false;
  if (candidate.age < filters.minAge || candidate.age > filters.maxAge) return false;

  const teleportCity = (filters.searchCity || '').trim().toLowerCase();
  if (teleportCity) {
    if (candidate.city.trim().toLowerCase() !== teleportCity) {
      return false;
    }
  } else {
    if (
      filters.cityOnly &&
      viewerCity.trim() &&
      candidate.city.trim().toLowerCase() !== viewerCity.trim().toLowerCase()
    ) {
      return false;
    }
    const maxDist = Number(filters.maxDistanceKm || 250);
    if (maxDist > 0 && maxDist < 250 && candidate.distanceKm > maxDist) {
      return false;
    }
  }

  if (filters.topic !== 'all' && candidate.topic !== filters.topic) return false;
  if (candidate.heightCm > 0) {
    if (candidate.heightCm < filters.minHeight || candidate.heightCm > filters.maxHeight) {
      return false;
    }
  }
  if (candidate.weightKg > 0) {
    if (candidate.weightKg < filters.minWeight || candidate.weightKg > filters.maxWeight) {
      return false;
    }
  }
  if (filters.zodiac && candidate.zodiac !== filters.zodiac) return false;
  if (filters.smoking && candidate.smoking !== filters.smoking) return false;
  if (filters.drinking && candidate.drinking !== filters.drinking) return false;
  if (filters.verifiedOnly && !candidate.isVerified) return false;
  return true;
}

/* =========================================================
   PYTHAGOREAN NUMEROLOGY ENGINE (Pixel Numerologist "Аркадий")
   ========================================================= */

export interface LifePathArchetype {
  number: number;
  title: string;
  element: string;
  loveStyle: string;
  accent: string;
  luckyVibe: string;
}

const LIFE_PATH_ARCHETYPES: Record<number, LifePathArchetype> = {
  1: { number: 1, title: 'Искра Лидера', element: 'Огонь', loveStyle: 'Яркая инициатива и смелые поступки', accent: '#FF3E6C', luckyVibe: 'Ночной драйв и спонтанность' },
  2: { number: 2, title: 'Дипломат Сердец', element: 'Вода', loveStyle: 'Тёплая чуткость и глубокий контакт', accent: '#2CE8C6', luckyVibe: 'Уютная кофейня и долгие разговоры' },
  3: { number: 3, title: 'Магнит Эмоций', element: 'Воздух', loveStyle: 'Юмор, флирт и бесконечный креатив', accent: '#FFD147', luckyVibe: 'Концерт, кино и смех до утра' },
  4: { number: 4, title: 'Опора и Стиль', element: 'Земля', loveStyle: 'Верность, забота и крепкий союз', accent: '#38BDF8', luckyVibe: 'Красивый ужин и общие планы' },
  5: { number: 5, title: 'Ветер Свободы', element: 'Воздух', loveStyle: 'Приключения, страсть и лёгкость', accent: '#FF7A45', luckyVibe: 'Спонтанный трип на выходные' },
  6: { number: 6, title: 'Хранитель Тепла', element: 'Земля', loveStyle: 'Забота, эстетика и романтика', accent: '#FB7185', luckyVibe: 'Винил, свечи и искренность' },
  7: { number: 7, title: 'Мистик Интуиции', element: 'Эфир', loveStyle: 'Загадочность и ментальная химия', accent: '#A78BFA', luckyVibe: 'Разговоры под звёздами в 2 ночи' },
  8: { number: 8, title: 'Импульс Силы', element: 'Огонь', loveStyle: 'Масштаб, амбиции и магнетизм', accent: '#F59E0B', luckyVibe: 'Крыша города и яркие цели' },
  9: { number: 9, title: 'Душа Вселенной', element: 'Вода', loveStyle: 'Глубокое принятие и вдохновение', accent: '#818CF8', luckyVibe: 'Арт-выставка и прогулка у воды' },
  11: { number: 11, title: 'Мастер-Число Искры', element: 'Свет', loveStyle: 'Телепатическая связь с первой минуты', accent: '#FFD147', luckyVibe: 'Редкий мэтч, который меняет всё' },
  22: { number: 22, title: 'Архитектор Судьбы', element: 'Космос', loveStyle: 'Союз, способный свернуть горы', accent: '#2CE8C6', luckyVibe: 'Общие мечты и мощная энергия' },
  33: { number: 33, title: 'Мастер Любви', element: 'Эфир', loveStyle: 'Редчайшая гармония и тёплый свет', accent: '#FF3E6C', luckyVibe: 'Чистая магия внимания' },
};

export function calculateLifePathNumber(birthDate: string): number {
  const digits = (birthDate || '').replace(/\D/g, '');
  if (!digits) return 7;
  let sum = digits.split('').reduce((acc, ch) => acc + Number(ch), 0);
  while (sum > 9 && sum !== 11 && sum !== 22 && sum !== 33) {
    sum = String(sum)
      .split('')
      .reduce((acc, ch) => acc + Number(ch), 0);
  }
  return LIFE_PATH_ARCHETYPES[sum] ? sum : 7;
}

export function getLifePathArchetype(num: number): LifePathArchetype {
  return LIFE_PATH_ARCHETYPES[num] ?? LIFE_PATH_ARCHETYPES[7];
}

export interface NumerologyCompatibilityResult {
  myNumber: number;
  partnerNumber: number;
  myArchetype: LifePathArchetype;
  partnerArchetype: LifePathArchetype;
  harmonyScore: number;
  destinyScore: number;
  passionScore: number;
  trustScore: number;
  pairTitle: string;
  agentLines: string[];
  advice: string;
  luckyDay: string;
}

const HARMONY_MATRIX: Record<string, number> = {
  '1-1': 84, '1-2': 82, '1-3': 94, '1-4': 74, '1-5': 92, '1-6': 86, '1-7': 80, '1-8': 88, '1-9': 91,
  '2-2': 87, '2-3': 89, '2-4': 93, '2-5': 75, '2-6': 96, '2-7': 85, '2-8': 90, '2-9': 92,
  '3-3': 88, '3-4': 72, '3-5': 95, '3-6': 91, '3-7': 86, '3-8': 83, '3-9': 94,
  '4-4': 85, '4-5': 71, '4-6': 92, '4-7': 88, '4-8': 95, '4-9': 79,
  '5-5': 89, '5-6': 78, '5-7': 93, '5-8': 82, '5-9': 91,
  '6-6': 92, '6-7': 81, '6-8': 89, '6-9': 97,
  '7-7': 91, '7-8': 77, '7-9': 90,
  '8-8': 86, '8-9': 84,
  '9-9': 93,
};

const LUCKY_DAYS = ['Пятница · 21:00', 'Суббота · 19:30', 'Четверг · 20:00', 'Воскресенье · 17:00', 'Среда · 20:30'];

export function computeNumerologyCompatibility(
  dateA: string,
  dateB: string,
  nameA = 'Ты',
  nameB = 'Партнёр'
): NumerologyCompatibilityResult {
  const numA = calculateLifePathNumber(dateA);
  const numB = calculateLifePathNumber(dateB);
  const archA = getLifePathArchetype(numA);
  const archB = getLifePathArchetype(numB);

  const baseA = numA > 9 ? (numA === 11 ? 2 : numA === 22 ? 4 : 6) : numA;
  const baseB = numB > 9 ? (numB === 11 ? 2 : numB === 22 ? 4 : 6) : numB;
  const key = [baseA, baseB].sort((x, y) => x - y).join('-');
  const masterBonus = numA >= 11 || numB >= 11 ? 4 : 0;
  const harmonyScore = Math.min(99, (HARMONY_MATRIX[key] ?? 84) + masterBonus);
  const seed = (numA * 31 + numB * 17 + dateA.length + dateB.length) % 13;
  const destinyScore = Math.min(99, Math.max(62, harmonyScore + ((seed % 7) - 3)));
  const passionScore = Math.min(99, Math.max(64, harmonyScore + (((seed * 3) % 9) - 3)));
  const trustScore = Math.min(99, Math.max(60, harmonyScore + (((seed * 5) % 7) - 4)));

  let pairTitle: string;
  if (harmonyScore >= 93) {
    pairTitle = `Кармический резонанс ${numA} × ${numB}`;
  } else if (harmonyScore >= 86) {
    pairTitle = `Магнитный союз ${numA} × ${numB}`;
  } else if (harmonyScore >= 78) {
    pairTitle = `Искра притяжения ${numA} × ${numB}`;
  } else {
    pairTitle = `Огненный контраст ${numA} × ${numB}`;
  }

  const luckyDay = LUCKY_DAYS[(numA + numB) % LUCKY_DAYS.length];
  const agentLines = [
    `Бип-бип! Я Аркадий, пиксельный нумеролог. Считаю матрицу: ${nameA} (${numA} — ${archA.title}) × ${nameB} (${numB} — ${archB.title}).`,
    `Ваш резонанс чисел — ${harmonyScore}%! Стихии ${archA.element} и ${archB.element} создают ${
      harmonyScore >= 90 ? 'редчайшую вспышку взаимного притяжения' : 'живой баланс эмоций и любопытства'
    }.`,
    `Лучшее окно для первого шага: ${luckyDay}. Совет: начни с живого вопроса про ${archB.luckyVibe.toLowerCase()}.`,
  ];

  const advice =
    harmonyScore >= 90
      ? `Не тяни с первым сообщением — число ${numB} обожает смелую искренность и яркий жест (например, тайный подарок).`
      : `Дай диалогу немного интриги: сыграйте вместе в «Дуэль Пар» — так вы поймаете общий ритм в 2 раза быстрее.`;

  return {
    myNumber: numA,
    partnerNumber: numB,
    myArchetype: archA,
    partnerArchetype: archB,
    harmonyScore,
    destinyScore,
    passionScore,
    trustScore,
    pairTitle,
    agentLines,
    advice,
    luckyDay,
  };
}

export function askNumerologistAgent(
  questionId: 'first_move' | 'ideal_date' | 'main_risk',
  result: NumerologyCompatibilityResult,
  partnerName: string
): string {
  if (questionId === 'first_move') {
    return `Код ${result.partnerNumber} (${result.partnerArchetype.title}) реагирует на эмоции, а не на «привет, как дела». Напиши ${partnerName} нестандартный комплимент или отправь секретный сюрприз-бокс — шанс ответа ${Math.min(98, result.passionScore + 4)}%!`;
  }
  if (questionId === 'ideal_date') {
    return `Для пары ${result.myNumber}×${result.partnerNumber} идеально подойдёт «${result.partnerArchetype.luckyVibe}» в ${result.luckyDay}. Никакого официоза — максимум живой атмосферы!`;
  }
  return `Главный риск союза ${result.myNumber}×${result.partnerNumber} — недосказанность в начале. Число ${result.myNumber} иногда ждёт шага от другого, хотя ${partnerName} уже на волне (${result.trustScore}% доверия).`;
}

export function computeZodiacCompatibility(
  signA: string,
  signB: string
): { score: number; verdict: string; emotions: number; lifestyle: number; chemistry: number } {
  const a = (signA || 'Овен').trim();
  const b = (signB || 'Весы').trim();
  const pair = [a, b].sort().join(':');
  let hash = 2166136261;
  for (let i = 0; i < pair.length; i++) {
    hash ^= pair.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const unsigned = hash >>> 0;
  const score = 58 + (unsigned % 42);
  const emotions = Math.min(99, Math.max(52, score + ((unsigned >> 3) % 11) - 5));
  const lifestyle = Math.min(99, Math.max(52, score + ((unsigned >> 7) % 13) - 6));
  const chemistry = Math.min(99, Math.max(55, score + ((unsigned >> 11) % 9) - 3));

  let verdict: string;
  if (score >= 90) {
    verdict = 'Редкий мэтч по энергетике — искра чувствуется с первой минуты.';
  } else if (score >= 78) {
    verdict = 'Отличный баланс: легко поймать общий ритм и доверие.';
  } else if (score >= 68) {
    verdict = 'Интересное притяжение — чем дольше общение, тем глубже контакт.';
  } else {
    verdict = 'Разные полюса, но именно контрасты часто цепляют сильнее всего.';
  }
  return { score, verdict, emotions, lifestyle, chemistry };
}

export function computeProfileCompleteness(profile: Profile): {
  pct: number;
  missing: string[];
} {
  const checks: [boolean, string][] = [
    [profile.photos.length > 0, 'фото'],
    [profile.bio.trim().length >= 10, 'о себе'],
    [Boolean(profile.zodiac), 'знак зодиака'],
    [profile.heightCm >= 120 && profile.weightKg >= 35, 'рост и вес'],
    [Boolean(profile.smoking && profile.drinking), 'привычки'],
    [Boolean(profile.occupation.trim()), 'занятость'],
    [profile.interests.length >= 2, 'интересы'],
    [profile.isVerified, 'верификация'],
  ];
  const done = checks.filter(([ok]) => ok).length;
  const missing = checks.filter(([ok]) => !ok).map(([, label]) => label);
  return {
    pct: Math.round((done / checks.length) * 100),
    missing,
  };
}

export function generateBlindReply(
  partner: Profile,
  userMessage: string,
  turnNumber: number
): { reply: string; vibeDelta: number; wantsReveal: boolean } {
  const lower = userMessage.toLowerCase();
  let vibeDelta = 18;
  if (userMessage.trim().length > 25) vibeDelta += 10;
  if (userMessage.includes('?')) vibeDelta += 8;

  const topicMap: Record<Exclude<TopicKey, 'all'>, string[]> = {
    romance: [
      'Кстати, мне очень близка такая искренность. А как выглядит твой идеальный вечер вдвоём?',
      'Люблю, когда в разговоре сразу появляется тепло без дежурных фраз. Ты больше про спонтанные свидания или планируешь заранее?',
      'Слушай, у нас реально классный вайб! Мне уже любопытно, как ты выглядишь — может, раскроем анкеты?',
    ],
    night_vibe: [
      'Ночной город — вообще отдельная магия. Если бы сейчас было 23:30, куда бы поехали кататься или пить чай?',
      'О, точно на одной волне! Мне нравится, когда не нужно притворяться серьёзным после тяжёлого дня.',
      'С тобой неожиданно легко общаться. Как насчёт обменяться анкетами и посмотреть, совпадём ли дальше?',
    ],
    cinema_games: [
      'О, обожаю такие разговоры! Последний фильм или игра, которые реально вынесли мозг — что это было?',
      'Звучит мощно! Мне редко попадаются люди, с которыми можно спорить про сюжеты до 3 ночи.',
      'Так, диалог зашёл слишком хорошо — давай уже раскроем анкеты, вдруг мы ещё и в одном городе!',
    ],
    creative: [
      'У тебя классное чувство ритма в словах. Что тебя сейчас больше всего вдохновляет — музыка, кино или люди?',
      'Мне это очень откликается! Я как раз недавно обновил(а) плейлист и искал(а), с кем обсудить новые релизы.',
      'Чувствую творческий мэтч. Если тебе тоже зашло, жми «Обменяться анкетами» — я уже готов(а)!',
    ],
    sport: [
      'Респект за энергию! Как переключаешь голову после нагрузок — прогулка, баня или просто вкусный ужин?',
      'Классно! Обожаю людей с живым темпом. Какая цель у тебя сейчас на ближайший месяц?',
      'Прямо чувствуется драйв. Может, вскроем профили и посмотрим, сможем ли сходить на пробежку или кофе?',
    ],
    tech: [
      'Люблю, когда человек мыслит структурно, но с юмором. Над чем интересным сейчас работаешь или горишь?',
      'Точно! Самые крутые идеи обычно рождаются за чашкой кофе в случайной переписке.',
      'Отличный разговор, реально редкий уровень. Давай обменяемся анкетами?',
    ],
    travel: [
      'О да, я могу бесконечно говорить про маршруты и неожиданные города. Какое место запомнилось тебе сильнее всего?',
      'Вот это настроение! Мечтаю однажды просто взять рюкзак на выходные и уехать к морю или в горы.',
      'Мне кажется, из нас вышли бы отличные попутчики. Готов(а) открыть анкеты друг другу?',
    ],
  };

  if (lower.includes('правда') || lower.includes('действие')) {
    return {
      reply: `Ого, смелый ход! Мой ответ: обожаю спонтанные ночные прогулки и честно — с тобой уже хочется обменяться анкетами.`,
      vibeDelta: 26,
      wantsReveal: turnNumber >= 1,
    };
  }
  if (lower.includes('привет') || lower.includes('хай') || lower.includes('здравств')) {
    return {
      reply: `Привет! Рад(а), что попались в анонимке. Мне сразу нравится твоя подача — расскажешь, чем сегодня дышишь?`,
      vibeDelta: 16,
      wantsReveal: false,
    };
  }
  if (lower.includes('кофе') || lower.includes('чай') || lower.includes('гулять') || lower.includes('встрет')) {
    return {
      reply: `О, идея со встречей звучит опасно хорошо! Я из города ${partner.city} — если мы рядом, точно стоит открыть анкеты и проверить мэтч.`,
      vibeDelta: 26,
      wantsReveal: turnNumber >= 1,
    };
  }
  if (lower.includes('музык') || lower.includes('фильм') || lower.includes('кино') || lower.includes('игр')) {
    return {
      reply: `Попал(а) прямо в точку! У меня среди главных увлечений — ${partner.interests.slice(0, 2).join(' и ')}. Что из последнего тебя зацепило?`,
      vibeDelta: 24,
      wantsReveal: turnNumber >= 2,
    };
  }

  const pool = topicMap[partner.topic] || topicMap.romance;
  const idx = Math.min(turnNumber, pool.length - 1);
  return {
    reply: pool[idx],
    vibeDelta,
    wantsReveal: turnNumber >= 2,
  };
}
