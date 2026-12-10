import type {
  BillingCycle,
  CardFrameId,
  DrinkingHabit,
  GoalKey,
  OneTimeProduct,
  PixelGift,
  Profile,
  RankTier,
  SmokingHabit,
  SubscriptionPlan,
  SubscriptionTier,
  TopicKey,
  UserFilters,
  WheelReward,
} from '../types';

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
      'Точные фильтры: рост, вес, зодиак, привычки',
      'Режим «Правда или Действие» в анонимке',
      '2 крутки Колеса Вайба + рамка «Неон Мята»',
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
      'Безлимитные свайпы и всё из тарифа Lite',
      'Безлимит в Анонимных комнатах + Тайный лайк',
      '5 суперлайков + 1 буст 24ч каждую неделю',
      '3 крутки Колеса Вайба + подарки Джойстик и Корона',
      'Анимированная рамка «Холо-Аркада»',
      'Безлимитные лайки с сообщением',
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
      'Всё из Plus без ограничений + показ ×5 в топе',
      'Режим Невидимки и безлимитные суперлайки',
      '5 круток Колеса Вайба + 3 буста 24ч/неделю',
      'VIP-подарки Алмаз и Золотой Дракон с салютом',
      'Золотая рамка «Корона Legend» и VIP-аура в комнатах',
      'Глубокий 3-шкальный разбор совместимости',
    ],
  },
];

export const TIER_COMPARISON_ROWS: {
  feature: string;
  free: string;
  lite: string;
  plus: string;
  premium: string;
}[] = [
  { feature: 'Свайпы в день', free: '30', lite: '100', plus: 'Безлимит', premium: 'Безлимит ×5' },
  { feature: 'Кто тебя лайкнул', free: 'Скрыто', lite: 'Открыто', plus: 'Открыто', premium: 'Открыто' },
  { feature: 'Фильтры (рост, вес, зодиак)', free: 'Базовые', lite: 'Все', plus: 'Все', premium: 'Все' },
  { feature: 'Анонимные режимы', free: 'Искра + Блиц', lite: '+ Правда/Действие', plus: '+ Безлимит комнат', premium: '+ VIP-аура' },
  { feature: 'Колесо Вайба (круток/день)', free: '1', lite: '2', plus: '3', premium: '5' },
  { feature: 'Пиксель-подарки в чате', free: '2 шт.', lite: '4 шт.', plus: '6 шт.', premium: 'Все 8 + салют' },
  { feature: 'Рамка анкеты', free: 'Классика', lite: 'Неон Мята', plus: 'Холо-Аркада', premium: 'Корона VIP' },
  { feature: 'Невидимка и 3D-совместимость', free: '—', lite: '—', plus: '—', premium: 'Включено' },
];

export const ONE_TIME_PRODUCTS: OneTimeProduct[] = [
  {
    id: 'boost_24h',
    name: 'Буст анкеты 24ч',
    description: 'Анкета вылетает в топ ленты на сутки — в среднем ×3.5 больше пиксель-лайков',
    rub: 49,
    stars: 25,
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
  | 'truth_dare_blind'
  | 'unlimited_swipes'
  | 'unlimited_compliments'
  | 'unlimited_rooms'
  | 'incognito'
  | 'deep_compatibility'
  | 'unlimited_rewinds'
  | 'vip_room_aura';

const TIER_ORDER: Record<SubscriptionTier, number> = {
  free: 0,
  lite: 1,
  plus: 2,
  premium: 3,
};

const FEATURE_MIN_TIER: Record<PremiumFeature, SubscriptionTier> = {
  see_who_liked: 'lite',
  advanced_filters: 'lite',
  truth_dare_blind: 'lite',
  unlimited_swipes: 'plus',
  unlimited_compliments: 'plus',
  unlimited_rooms: 'plus',
  incognito: 'premium',
  deep_compatibility: 'premium',
  unlimited_rewinds: 'premium',
  vip_room_aura: 'premium',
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
  if (
    filters.cityOnly &&
    viewerCity.trim() &&
    candidate.city.trim().toLowerCase() !== viewerCity.trim().toLowerCase()
  ) {
    return false;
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
