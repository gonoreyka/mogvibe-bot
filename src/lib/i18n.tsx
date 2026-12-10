import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type {
  GoalKey,
  Language,
  MiniGameId,
  OneTimeProduct,
  SubscriptionPlan,
  TopicKey,
} from '../types';

export interface I18nContextValue {
  lang: Language;
  setLang: (next: Language) => void;
  toggleLang: () => void;
  tr: (ru: string, en: string) => string;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'ru',
  setLang: () => {},
  toggleLang: () => {},
  tr: (ru) => ru,
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('mogvibe_lang');
      if (saved === 'en' || saved === 'ru') return saved;
    }
    return 'ru';
  });

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('mogvibe_lang', lang);
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === 'ru' ? 'en' : 'ru'));
  }, []);

  const tr = useCallback(
    (ru: string, en: string) => (lang === 'en' ? en : ru),
    [lang]
  );

  const value = useMemo(
    () => ({ lang, setLang, toggleLang, tr }),
    [lang, setLang, toggleLang, tr]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}

// ── Domain Dictionaries for Complete RU <-> EN Parity ─────────────────────────

const TOPIC_EN: Record<TopicKey, { label: string; shortDesc: string }> = {
  all: { label: 'All vibes', shortDesc: 'Full feed with no topic limits' },
  romance: { label: 'Romance', shortDesc: 'Dates, warmth & real chemistry' },
  night_vibe: { label: 'Night vibe', shortDesc: 'Late-night walks & cozy talks' },
  cinema_games: { label: 'Movies & games', shortDesc: 'Co-op games, anime & film nights' },
  creative: { label: 'Music & art', shortDesc: 'Concerts, vinyl, design & creativity' },
  sport: { label: 'Sport & active', shortDesc: 'Running, gym, travel & energy' },
  tech: { label: 'Tech & startups', shortDesc: 'Founders, code & ambitious minds' },
  travel: { label: 'Travel', shortDesc: 'Spontaneous flights & adventures' },
};

export function getTopicLabel(id: TopicKey, ruFallback: string, lang: Language): string {
  return lang === 'en' ? TOPIC_EN[id]?.label ?? ruFallback : ruFallback;
}

export function getTopicDesc(id: TopicKey, ruFallback: string, lang: Language): string {
  return lang === 'en' ? TOPIC_EN[id]?.shortDesc ?? ruFallback : ruFallback;
}

const GOAL_EN: Record<GoalKey, string> = {
  love: 'Serious relationship',
  tonight: 'Spontaneous date',
  friends: 'Friends & hangouts',
  any: 'Open to vibes',
};

export function getGoalLabel(goal: GoalKey, ruFallback: string, lang: Language): string {
  return lang === 'en' ? GOAL_EN[goal] ?? ruFallback : ruFallback;
}

const ZODIAC_EN: Record<string, string> = {
  Овен: 'Aries',
  Телец: 'Taurus',
  Близнецы: 'Gemini',
  Рак: 'Cancer',
  Лев: 'Leo',
  Дева: 'Virgo',
  Весы: 'Libra',
  Скорпион: 'Scorpio',
  Стрелец: 'Sagittarius',
  Козерог: 'Capricorn',
  Водолей: 'Aquarius',
  Рыбы: 'Pisces',
};

export function getZodiacLabel(sign: string, lang: Language): string {
  return lang === 'en' ? ZODIAC_EN[sign] ?? sign : sign;
}

const HABIT_EN: Record<string, string> = {
  'Не курю': 'Non-smoker',
  Иногда: 'Sometimes',
  Вейп: 'Vape',
  Курю: 'Smoker',
  'Не пью': "Don't drink",
  'По праздникам': 'Socially',
  Часто: 'Often',
};

export function getHabitLabel(val: string, lang: Language): string {
  return lang === 'en' ? HABIT_EN[val] ?? val : val;
}

const BODY_EN: Record<string, string> = {
  Стройное: 'Slim',
  Спортивное: 'Athletic',
  Обычное: 'Average',
  Подтянутое: 'Toned',
  Плотное: 'Curvy / Broad',
};

export function getBodyTypeLabel(val: string, lang: Language): string {
  return lang === 'en' ? BODY_EN[val] ?? val : val;
}

const MOOD_EN: Record<string, string> = {
  'Ищу кофе и прогулку': 'Up for coffee & a walk',
  'Ночной киномарафон': 'Late-night movie marathon',
  'Готов(а) к спонтанному свиданию': 'Ready for a spontaneous date',
  'Вайблю под любимый плейлист': 'Vibing to my favorite playlist',
  'Ищу тиммейта в кооп': 'Looking for a co-op teammate',
  'Хочу общаться в анонимке': 'Down for anonymous chat',
};

export function getMoodLabel(val: string, lang: Language): string {
  return lang === 'en' ? MOOD_EN[val] ?? val : val;
}

const RANK_NAME_EN: Record<string, string> = {
  Новичок: 'Rookie',
  Искра: 'Spark',
  Магнит: 'Magnet',
  Харизма: 'Charisma',
  Фаворит: 'Favorite',
  Звезда: 'Star',
  Икона: 'Icon',
  Легенда: 'Legend',
};

const RANK_PERK_EN: Record<string, string> = {
  'Базовый доступ к ленте': 'Base feed access',
  '+5 бонусных свайпов в день': '+5 bonus swipes daily',
  'Значок Магнит на карточке': 'Magnet badge on profile card',
  'Приоритет в ленте города': 'City feed priority',
  'Яркая рамка и ×2 к показам': 'Bright frame & ×2 impressions',
  'Топ-10 витрина города': 'City Top-10 showcase',
  'VIP-аура и ×4 к охвату': 'VIP aura & ×4 reach',
  'Максимальный статус + Зал Славы': 'Max status + Hall of Fame',
};

export function getRankName(name: string, lang: Language): string {
  return lang === 'en' ? RANK_NAME_EN[name] ?? name : name;
}

export function getRankPerk(perk: string, lang: Language): string {
  return lang === 'en' ? RANK_PERK_EN[perk] ?? perk : perk;
}

const CITY_EN: Record<string, string> = {
  Москва: 'Moscow',
  'Санкт-Петербург': 'Saint Petersburg',
  Казань: 'Kazan',
  Сочи: 'Sochi',
  Екатеринбург: 'Yekaterinburg',
  Новосибирск: 'Novosibirsk',
  Краснодар: 'Krasnodar',
  Калининград: 'Kaliningrad',
  'Нижний Новгород': 'Nizhny Novgorod',
  Дубай: 'Dubai',
  Токио: 'Tokyo',
  Лондон: 'London',
  'Нью-Йорк': 'New York',
};

export function getCityLabel(city: string, lang: Language): string {
  return lang === 'en' ? CITY_EN[city] ?? city : city;
}

const GAME_EN: Record<MiniGameId, string> = {
  coop_duel: 'Duo Survival',
  heart_catcher: 'Heart Catcher',
  vibe_memory: 'Memory Pairs',
  vibe_blitz: 'Vibe Blitz',
};

export function getGameLabel(id: MiniGameId, lang: Language): string {
  if (lang === 'en') return GAME_EN[id];
  const ru: Record<MiniGameId, string> = {
    coop_duel: 'Дуэль Пар',
    heart_catcher: 'Ловец 2D',
    vibe_memory: 'Пары',
    vibe_blitz: 'Вайб-Блиц',
  };
  return ru[id];
}

const FRAME_EN: Record<string, { name: string; desc: string }> = {
  classic: { name: 'Classic Pixel', desc: 'Crisp signature outline' },
  mint: { name: 'Mint Neon', desc: 'Soft emerald pixel glow' },
  holo: { name: 'Holo Gradient', desc: 'Animated holographic border' },
  gold: { name: 'Gold Legend', desc: 'Royal VIP golden aura' },
};

export function getFrameText(id: string, ruName: string, ruDesc: string, lang: Language) {
  if (lang === 'en' && FRAME_EN[id]) return FRAME_EN[id];
  return { name: ruName, desc: ruDesc };
}

const PLAN_EN: Record<
  SubscriptionPlan['id'],
  { name: string; badge: string; tagline: string; features: string[] }
> = {
  free: {
    name: 'Free',
    badge: 'Starter',
    tagline: 'Try swipes, posts, endless arcade & anonymous spark chats',
    features: [
      '20 swipes/day + endless arcade bonuses',
      '1 Superlike & 1 Rewind per day',
      'Distance filter (5–250+ km)',
      'Community Posts & Endless Mini-Games',
      'Incoming likes hidden behind blur',
    ],
  },
  lite: {
    name: 'Lite',
    badge: 'Best Value',
    tagline: 'Unlock who liked you, City Teleport & Numerologist Arkadiy',
    features: [
      '120 swipes/day + 3 Superlikes',
      'See everyone who liked you',
      'City Teleport (Passport) to any city',
      'Pixel Numerologist Arkadiy agent',
      'Height, zodiac & habits filters + Mint frame',
    ],
  },
  plus: {
    name: 'Plus',
    badge: 'Popular Hit',
    tagline: 'Unlimited swipes, priority ranking & VIP Holo card frame',
    features: [
      'Unlimited swipes & Rewinds',
      '10 Superlikes + 3 Wheel spins daily',
      'Priority ×3 in city feed & Top Likes',
      'Holo card frame + 2 Direct Chat passes/wk',
      'Full Numerologist + Truth/Dare anon mode',
    ],
  },
  premium: {
    name: 'Premium Black',
    badge: 'VIP Max',
    tagline: 'Direct Chat WITHOUT a mutual match, Gold aura & Incognito',
    features: [
      'UNLIMITED Direct Chats without mutual like ⚡',
      'Priority ×5 in Feed & Top Most-Liked',
      'Incognito mode + 3-axis compatibility breakdown',
      'Gold Legend frame + all exclusive 2D gifts',
      '5 Daily Wheel spins + +50 ⭐ monthly bonus',
    ],
  },
};

export function getLocalizedPlan(plan: SubscriptionPlan, lang: Language): SubscriptionPlan {
  if (lang !== 'en') return plan;
  const en = PLAN_EN[plan.id];
  return {
    ...plan,
    name: en.name,
    badge: en.badge,
    tagline: en.tagline,
    features: en.features,
  };
}

const ONE_TIME_EN: Record<OneTimeProduct['id'], { name: string; description: string }> = {
  direct_pass_1: {
    name: 'Direct Chat Pass ⚡',
    description: 'Message anyone immediately WITHOUT waiting for a mutual match',
  },
  boost_24h: {
    name: '24h Top Spotlight',
    description: 'Pin your card at #1 in Feed & Top Most-Liked for 24 hours (×5 views)',
  },
  superlikes_5: {
    name: '5× Superlikes Pack',
    description: 'Stand out instantly with a glowing superlike & priority alert',
  },
  unlock_likes: {
    name: 'Reveal All Likes',
    description: 'Unblur every incoming admirer right now without a subscription',
  },
  stars_50: {
    name: '+50 Telegram Stars ⭐',
    description: 'For Anonymous Likes (10 ⭐), Game Revives (10 ⭐) & Secret Gifts',
  },
  stars_150: {
    name: '+180 Stars Pack (+20%)',
    description: 'Best seller: 150 ⭐ + 30 ⭐ bonus for gifts, direct chats & revives',
  },
  stars_500: {
    name: '+650 VIP Stars (+30%)',
    description: 'Whale pack: send Telegram Star gifts, direct chats & revives nonstop',
  },
};

export function getLocalizedOneTime(item: OneTimeProduct, lang: Language): OneTimeProduct {
  if (lang !== 'en') return item;
  const en = ONE_TIME_EN[item.id];
  return en ? { ...item, name: en.name, description: en.description } : item;
}

const TG_GIFT_EN: Record<string, { name: string; tagline: string }> = {
  tg_bear: { name: 'Telegram Teddy Bear', tagline: 'Relayed via Bot' },
  tg_rose: { name: 'Telegram Stars Rose', tagline: 'Relayed via Bot' },
  tg_cake: { name: 'Birthday Cake', tagline: 'Relayed via Bot' },
  tg_bouquet: { name: 'Premium Bouquet', tagline: 'Relayed via Bot' },
  tg_rocket: { name: 'Vibe Rocket', tagline: 'Relayed via Bot' },
  tg_diamond: { name: 'VIP Diamond', tagline: 'Relayed via Bot' },
  tg_ring: { name: 'Legend Ring', tagline: 'Relayed via Bot' },
};

export function getLocalizedTgGiftName(id: string, ruName: string, lang: Language): string {
  return lang === 'en' ? TG_GIFT_EN[id]?.name ?? ruName : ruName;
}

const PIXEL_GIFT_EN: Record<string, { name: string; tagline: string }> = {
  coffee: { name: 'Pixel Coffee', tagline: 'Warm opener' },
  rose: { name: 'Neon Rose', tagline: 'Sweet hint' },
  vinyl: { name: 'Retro Vinyl', tagline: 'Shared music vibe' },
  crystal: { name: 'Vibe Crystal', tagline: 'Rare sparkle' },
  crown: { name: 'Gold Crown', tagline: 'VIP respect' },
};

export function getLocalizedPixelGift(id: string, ruName: string, ruTagline: string, lang: Language) {
  if (lang === 'en' && PIXEL_GIFT_EN[id]) return PIXEL_GIFT_EN[id];
  return { name: ruName, tagline: ruTagline };
}

const COMPARISON_EN: Record<string, { feature: string; free: string; lite: string; plus: string; premium: string }> = {
  'Прямой чат без мэтча': {
    feature: 'Direct Chat (no match)',
    free: '25 ⭐ pass',
    lite: '25 ⭐ pass',
    plus: '2 / week',
    premium: 'Unlimited ⚡',
  },
  'Свайпы в день': {
    feature: 'Daily swipes',
    free: '20 / day',
    lite: '120 / day',
    plus: 'Unlimited',
    premium: 'Unlimited',
  },
  'Кто лайкнул меня': {
    feature: 'See who liked you',
    free: 'Blurred',
    lite: 'Unlocked',
    plus: 'Unlocked',
    premium: 'Unlocked + priority',
  },
  'Телепорт города': {
    feature: 'City Teleport (Passport)',
    free: 'Local only',
    lite: 'Any city',
    plus: 'Any city',
    premium: 'Any city + ×5',
  },
  'Нумеролог Аркадий': {
    feature: 'Numerologist Arkadiy',
    free: 'Preview',
    lite: 'Full access',
    plus: 'Full access',
    premium: 'Full + 3-axis',
  },
  'Суперлайки в день': {
    feature: 'Daily Superlikes',
    free: '1 / day',
    lite: '3 / day',
    plus: '10 / day',
    premium: 'Unlimited',
  },
  'Крутки Колеса Вайба': {
    feature: 'Daily Wheel spins',
    free: '1 / day',
    lite: '2 / day',
    plus: '3 / day',
    premium: '5 / day',
  },
  'Режим Невидимки': {
    feature: 'Incognito mode',
    free: '—',
    lite: '—',
    plus: '—',
    premium: 'Included',
  },
  'Рамка анкеты': {
    feature: 'Animated card frame',
    free: 'Classic',
    lite: 'Mint Neon',
    plus: 'Holo Gradient',
    premium: 'Gold Legend',
  },
};

export function getLocalizedComparisonRow(
  row: { feature: string; free: string; lite: string; plus: string; premium: string },
  lang: Language
) {
  if (lang === 'en' && COMPARISON_EN[row.feature]) {
    return COMPARISON_EN[row.feature];
  }
  return row;
}
