import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ANON_LIKE_STARS_COST,
  CARD_FRAMES,
  DIRECT_CHAT_STARS_COST,
  GAME_REVIVE_STARS_COST,
  HIDDEN_GIFT_STARS_COST,
  ONE_TIME_PRODUCTS,
  PIXEL_GIFTS,
  POST_MOOD_THEMES,
  SUBSCRIPTION_PLANS,
  TELEGRAM_STAR_GIFTS,
  TELEPORT_CITIES,
  WHEEL_REWARDS,
  askNumerologistAgent,
  calculateLifePathNumber,
  canAccessFeature,
  canUseTierItem,
  computeNumerologyCompatibility,
  computeProfileCompleteness,
  computeZodiacCompatibility,
  evaluateVibeBlitzArchetype,
  generateBlindReply,
  getDailyRoomMessagesLimit,
  getDailyWheelSpinsLimit,
  getEffectiveDailySwipeLimit,
  getMiniGameRewardForScore,
  getNextRankProgress,
  getPlanPrice,
  getRankByLikes,
  matchesFilters,
} from './domain';
import type { Profile, UserFilters } from '../types';

const sampleProfile: Profile = {
  userId: 101,
  username: 'alina_vibe',
  name: 'Алина',
  age: 24,
  birthDate: '2001-11-08',
  gender: 'f',
  lookFor: 'm',
  goal: 'love',
  topic: 'night_vibe',
  city: 'Москва',
  distanceKm: 3,
  bio: 'Люблю джаз, вечерние крыши и осмысленные разговоры.',
  photos: ['/src/assets/images/pixel_alina_romance_1796817762123.jpg'],
  accentHue: '#FF3E6C',
  zodiac: 'Скорпион',
  heightCm: 169,
  weightKg: 55,
  bodyType: 'Стройное',
  smoking: 'Не курю',
  drinking: 'По праздникам',
  occupation: 'Арт-директор',
  interests: ['Джаз', 'Кофе', 'Кино'],
  isVerified: true,
  isActive: true,
  isOnline: true,
  isIncognito: false,
  likesCount: 184,
  subscriptionTier: 'plus',
  boostUntil: null,
  streakDays: 5,
  bonusSwipes: 10,
  referralCount: 2,
  superlikesLeft: 5,
  boostsLeft: 1,
  rewindsLeft: 5,
  starsBalance: 50,
  moodStatus: 'Ищу кофе и прогулку',
  cardFrame: 'holo',
  filters: {
    lookFor: 'all',
    minAge: 18,
    maxAge: 35,
    cityOnly: false,
    maxDistanceKm: 100,
    searchCity: '',
    topic: 'all',
    minHeight: 150,
    maxHeight: 210,
    minWeight: 40,
    maxWeight: 120,
    zodiac: '',
    smoking: '',
    drinking: '',
    verifiedOnly: false,
  },
};

test('ranks progress accurately across likes thresholds', () => {
  assert.equal(getRankByLikes(0).id, 'spark');
  assert.equal(getRankByLikes(10).id, 'sympathy');
  assert.equal(getRankByLikes(45).id, 'magnet');
  assert.equal(getRankByLikes(184).id, 'favorite');
  assert.equal(getRankByLikes(1800).id, 'legend');

  const progress = getNextRankProgress(20);
  assert.equal(progress.current.id, 'sympathy');
  assert.equal(progress.next?.id, 'magnet');
  assert.equal(progress.progressPct, 50);
  assert.equal(progress.likesRemaining, 10);

  const maxProgress = getNextRankProgress(2000);
  assert.equal(maxProgress.next, null);
  assert.equal(maxProgress.progressPct, 100);
});

test('subscription pricing, wheel spins, room limits, gifts, and feature gates scale across tiers', () => {
  const lite = SUBSCRIPTION_PLANS.find((p) => p.id === 'lite')!;
  const premium = SUBSCRIPTION_PLANS.find((p) => p.id === 'premium')!;

  const monthlyLite = getPlanPrice(lite, 'month');
  assert.equal(monthlyLite.totalRub, 99);
  assert.equal(monthlyLite.discountPct, 0);

  const yearlyPremium = getPlanPrice(premium, 'year');
  assert.equal(yearlyPremium.discountPct, 45);
  assert.ok(yearlyPremium.perMonthRub < premium.monthlyRub);

  assert.equal(canAccessFeature('free', 'see_who_liked'), false);
  assert.equal(canAccessFeature('lite', 'see_who_liked'), true);
  assert.equal(canAccessFeature('lite', 'truth_dare_blind'), true);
  assert.equal(canAccessFeature('lite', 'unlimited_rooms'), false);
  assert.equal(canAccessFeature('plus', 'unlimited_rooms'), true);
  assert.equal(canAccessFeature('plus', 'incognito'), false);
  assert.equal(canAccessFeature('premium', 'incognito'), true);
  assert.equal(canAccessFeature('premium', 'vip_room_aura'), true);

  assert.equal(getEffectiveDailySwipeLimit('free', 10, 0), 40);
  assert.equal(getEffectiveDailySwipeLimit('lite', 0, 0), 100);
  assert.equal(getEffectiveDailySwipeLimit('plus', 0, 0), 9999);

  assert.equal(getDailyWheelSpinsLimit('free'), 1);
  assert.equal(getDailyWheelSpinsLimit('lite'), 2);
  assert.equal(getDailyWheelSpinsLimit('plus'), 3);
  assert.equal(getDailyWheelSpinsLimit('premium'), 5);

  assert.equal(getDailyRoomMessagesLimit('free'), 5);
  assert.equal(getDailyRoomMessagesLimit('lite'), 20);
  assert.equal(getDailyRoomMessagesLimit('plus'), 9999);

  const dragonGift = PIXEL_GIFTS.find((g) => g.id === 'dragon')!;
  assert.equal(canUseTierItem('plus', dragonGift.minTier), false);
  assert.equal(canUseTierItem('premium', dragonGift.minTier), true);

  assert.equal(CARD_FRAMES.length, 4);
  assert.equal(WHEEL_REWARDS.length, 6);
});

test('extended filters evaluate distance, city teleport, height, weight, zodiac, smoking, drinking, topic, verified', () => {
  const baseFilters: UserFilters = {
    lookFor: 'f',
    minAge: 20,
    maxAge: 28,
    cityOnly: true,
    maxDistanceKm: 10,
    searchCity: '',
    topic: 'night_vibe',
    minHeight: 165,
    maxHeight: 175,
    minWeight: 50,
    maxWeight: 60,
    zodiac: 'Скорпион',
    smoking: 'Не курю',
    drinking: 'По праздникам',
    verifiedOnly: true,
  };
  assert.equal(matchesFilters(sampleProfile, baseFilters, 'Москва'), true);
  assert.equal(matchesFilters(sampleProfile, { ...baseFilters, maxDistanceKm: 2 }, 'Москва'), false);
  assert.equal(matchesFilters(sampleProfile, { ...baseFilters, searchCity: 'Сочи', cityOnly: false }, 'Москва'), false);
  assert.equal(matchesFilters(sampleProfile, { ...baseFilters, searchCity: 'Москва', maxDistanceKm: 1 }, 'Казань'), true);
  assert.equal(matchesFilters(sampleProfile, { ...baseFilters, minHeight: 175 }, 'Москва'), false);
  assert.equal(matchesFilters(sampleProfile, { ...baseFilters, maxWeight: 52 }, 'Москва'), false);
  assert.equal(matchesFilters(sampleProfile, { ...baseFilters, zodiac: 'Овен' }, 'Москва'), false);
  assert.equal(matchesFilters(sampleProfile, { ...baseFilters, smoking: 'Курю' }, 'Москва'), false);
  assert.equal(matchesFilters(sampleProfile, { ...baseFilters, cityOnly: true }, 'Казань'), false);
});

test('zodiac compatibility is symmetric and bounded', () => {
  const ab = computeZodiacCompatibility('Овен', 'Скорпион');
  const ba = computeZodiacCompatibility('Скорпион', 'Овен');
  assert.equal(ab.score, ba.score);
  assert.ok(ab.score >= 58 && ab.score <= 99);
  assert.ok(ab.verdict.length > 10);
});

test('profile completeness calculates 100% for complete profile and identifies missing fields', () => {
  const full = computeProfileCompleteness(sampleProfile);
  assert.equal(full.pct, 100);
  assert.deepEqual(full.missing, []);

  const partial = computeProfileCompleteness({
    ...sampleProfile,
    bio: '',
    isVerified: false,
    zodiac: '',
  });
  assert.ok(partial.pct < 100);
  assert.ok(partial.missing.includes('о себе'));
  assert.ok(partial.missing.includes('верификация'));
});

test('blind chat reply engine generates contextual response and triggers reveal readiness', () => {
  const r0 = generateBlindReply(sampleProfile, 'Привет! Как вечер?', 0);
  assert.ok(r0.reply.length > 15);
  assert.equal(r0.wantsReveal, false);

  const r2 = generateBlindReply(sampleProfile, 'Давай сходим на кофе завтра?', 2);
  assert.equal(r2.wantsReveal, true);
  assert.ok(r2.vibeDelta >= 20);
});

test('10-star anonymous likes, posts themes, and mini-game rewards work accurately', () => {
  assert.equal(ANON_LIKE_STARS_COST, 10);
  assert.ok(ONE_TIME_PRODUCTS.some((p) => p.id === 'stars_50'));
  assert.equal(POST_MOOD_THEMES.length, 6);

  const highCatch = getMiniGameRewardForScore('heart_catcher', 50);
  assert.equal(highCatch.won, true);
  assert.ok(highCatch.stars > 0);
  assert.ok(highCatch.swipes >= 5);

  const memReward = getMiniGameRewardForScore('vibe_memory', 10);
  assert.equal(memReward.won, true);
  assert.ok(memReward.likes >= 3);

  const archetype = evaluateVibeBlitzArchetype(['night', 'night', 'cozy']);
  assert.equal(archetype.title, 'Неоновый Ночной Магнит');
  assert.ok(archetype.mood.length > 5);

  const coopWin = getMiniGameRewardForScore('coop_duel', 90);
  assert.equal(coopWin.won, true);
  assert.equal(coopWin.stars, 4);
});

test('Pythagorean numerology engine, master numbers, teleport, and Telegram gifts work accurately', () => {
  assert.equal(calculateLifePathNumber('2000-02-07'), 11); // 2+0+0+0+0+2+0+7 = 11 (Master Number)
  assert.equal(calculateLifePathNumber('1998-05-14'), 1); // 1+9+9+8+0+5+1+4 = 37 -> 10 -> 1

  const numRes = computeNumerologyCompatibility('2000-02-07', '2001-11-08', 'Алекс', 'Алина');
  assert.equal(numRes.myNumber, 11);
  assert.ok(numRes.harmonyScore >= 60 && numRes.harmonyScore <= 99);
  assert.equal(numRes.agentLines.length, 3);
  assert.ok(askNumerologistAgent('first_move', numRes, 'Алина').includes('Алина'));

  assert.equal(canAccessFeature('free', 'city_teleport'), false);
  assert.equal(canAccessFeature('lite', 'city_teleport'), true);
  assert.equal(canAccessFeature('free', 'numerologist_agent'), false);
  assert.equal(canAccessFeature('lite', 'numerologist_agent'), true);

  assert.equal(HIDDEN_GIFT_STARS_COST, 10);
  assert.ok(TELEGRAM_STAR_GIFTS.length >= 4);
  assert.ok(TELEPORT_CITIES.includes('Сочи'));
});

test('Premium direct chat without match, endless game revives, and tiered Stars packs are configured', () => {
  assert.equal(canAccessFeature('free', 'direct_chat_no_match'), false);
  assert.equal(canAccessFeature('lite', 'direct_chat_no_match'), false);
  assert.equal(canAccessFeature('plus', 'direct_chat_no_match'), false);
  assert.equal(canAccessFeature('premium', 'direct_chat_no_match'), true);

  assert.equal(DIRECT_CHAT_STARS_COST, 25);
  assert.equal(GAME_REVIVE_STARS_COST, 10);

  const ids = ONE_TIME_PRODUCTS.map((p) => p.id);
  assert.ok(ids.includes('direct_pass_1'));
  assert.ok(ids.includes('stars_50'));
  assert.ok(ids.includes('stars_150'));
  assert.ok(ids.includes('stars_500'));
});

