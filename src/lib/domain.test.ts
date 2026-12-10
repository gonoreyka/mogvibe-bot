import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CARD_FRAMES,
  PIXEL_GIFTS,
  SUBSCRIPTION_PLANS,
  WHEEL_REWARDS,
  canAccessFeature,
  canUseTierItem,
  computeProfileCompleteness,
  computeZodiacCompatibility,
  generateBlindReply,
  getDailyRoomMessagesLimit,
  getDailyWheelSpinsLimit,
  getEffectiveDailySwipeLimit,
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
  moodStatus: 'Ищу кофе и прогулку',
  cardFrame: 'holo',
  filters: {
    lookFor: 'all',
    minAge: 18,
    maxAge: 35,
    cityOnly: false,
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

test('extended filters evaluate height, weight, zodiac, smoking, drinking, topic, verified', () => {
  const baseFilters: UserFilters = {
    lookFor: 'f',
    minAge: 20,
    maxAge: 28,
    cityOnly: true,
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
