import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  EyeOff,
  Gift,
  Lock,
  Moon,
  Save,
  ShieldCheck,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  CardFrameId,
  DrinkingHabit,
  Gender,
  GoalKey,
  Profile,
  SmokingHabit,
  SubscriptionTier,
  TopicKey,
} from '../types';
import {
  BODY_TYPES,
  CARD_FRAMES,
  DRINKING_OPTIONS,
  GOALS_MAP,
  MOOD_PRESETS,
  SMOKING_OPTIONS,
  TOPICS,
  ZODIAC_SIGNS,
  calculateLifePathNumber,
  canAccessFeature,
  canUseTierItem,
  computeProfileCompleteness,
  computeZodiacCompatibility,
  getLifePathArchetype,
  getRankByLikes,
} from '../lib/domain';
import { isPixelSfxEnabled, playPixelSfx, setPixelSfxEnabled } from '../lib/pixelAudio';
import { emitPixelBurst } from './PixelFxCanvas';
import {
  PixelBolt,
  PixelCrown,
  PixelCrystalBallIcon,
  PixelGamepadIcon,
  PixelMascot,
  PixelSparkle,
  PixelStar,
} from './PixelArt';
import { ProfileMedia } from './ProfileMedia';

interface ProfileViewProps {
  me: Profile;
  stats: {
    swipesToday: number;
    swipeLimit: number;
    totalSwipes: number;
    likesIn: number;
    matchesCount: number;
    streakDays: number;
    referrals: number;
    wheelSpinsLeft: number;
    gamesRewardsLeft: number;
  };
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onSaveProfile: (patch: Partial<Profile>) => Promise<void>;
  onClaimReferral: () => Promise<void>;
  onOpenSubscriptions: () => void;
  onOpenRanks: () => void;
  onOpenGames: () => void;
  onOpenNumerologist: () => void;
}

const FRAME_CLASS: Record<CardFrameId, string> = {
  classic: 'pixel-frame-classic',
  mint: 'pixel-frame-mint',
  holo: 'pixel-frame-holo',
  gold: 'pixel-frame-gold',
};

const TIER_SHORT: Record<SubscriptionTier, string> = {
  free: 'Free',
  lite: 'Lite',
  plus: 'Plus',
  premium: 'VIP',
};

export const ProfileView: React.FC<ProfileViewProps> = ({
  me,
  stats,
  theme,
  onToggleTheme,
  onSaveProfile,
  onClaimReferral,
  onOpenSubscriptions,
  onOpenRanks,
  onOpenGames,
  onOpenNumerologist,
}) => {
  const [name, setName] = useState(me.name);
  const [age, setAge] = useState(me.age);
  const [birthDate, setBirthDate] = useState(me.birthDate || '2000-05-14');
  const [city, setCity] = useState(me.city);
  const [gender, setGender] = useState<Gender>(me.gender);
  const [goal, setGoal] = useState<GoalKey>(me.goal);
  const [topic, setTopic] = useState<Exclude<TopicKey, 'all'>>(me.topic);
  const [heightCm, setHeightCm] = useState(me.heightCm);
  const [weightKg, setWeightKg] = useState(me.weightKg);
  const [bodyType, setBodyType] = useState(me.bodyType);
  const [zodiac, setZodiac] = useState(me.zodiac);
  const [smoking, setSmoking] = useState<SmokingHabit>(me.smoking);
  const [drinking, setDrinking] = useState<DrinkingHabit>(me.drinking);
  const [occupation, setOccupation] = useState(me.occupation);
  const [interestsStr, setInterestsStr] = useState(me.interests.join(', '));
  const [bio, setBio] = useState(me.bio);
  const [moodStatus, setMoodStatus] = useState(me.moodStatus || MOOD_PRESETS[0]);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const [compatSign, setCompatSign] = useState<string>('Скорпион');
  const [copiedRef, setCopiedRef] = useState(false);
  const [sfxOn, setSfxOn] = useState<boolean>(() => isPixelSfxEnabled());

  useEffect(() => {
    setName(me.name);
    setAge(me.age);
    setBirthDate(me.birthDate || '2000-05-14');
    setCity(me.city);
    setGender(me.gender);
    setGoal(me.goal);
    setTopic(me.topic);
    setHeightCm(me.heightCm);
    setWeightKg(me.weightKg);
    setBodyType(me.bodyType);
    setZodiac(me.zodiac);
    setSmoking(me.smoking);
    setDrinking(me.drinking);
    setOccupation(me.occupation);
    setInterestsStr(me.interests.join(', '));
    setBio(me.bio);
    setMoodStatus(me.moodStatus || MOOD_PRESETS[0]);
  }, [me]);

  const myLifePath = calculateLifePathNumber(birthDate);
  const myLifePathArchetype = getLifePathArchetype(myLifePath);
  const completeness = computeProfileCompleteness(me);
  const rank = getRankByLikes(me.likesCount);
  const compatResult = computeZodiacCompatibility(zodiac, compatSign);
  const canIncognito = canAccessFeature(me.subscriptionTier, 'incognito');
  const activeFrameClass = FRAME_CLASS[me.cardFrame] || 'pixel-frame-classic';

  const referralLink = `https://t.me/MogVibeBot?start=ref_${me.userId}`;

  const handleToggleSfx = () => {
    const next = !sfxOn;
    setSfxOn(next);
    setPixelSfxEnabled(next);
    if (next) playPixelSfx('coin');
  };

  const handleSelectFrame = async (frameId: CardFrameId, minTier: SubscriptionTier) => {
    if (!canUseTierItem(me.subscriptionTier, minTier)) {
      playPixelSfx('skip');
      onOpenSubscriptions();
      return;
    }
    playPixelSfx('coin');
    emitPixelBurst('levelup', window.innerWidth * 0.3, window.innerHeight * 0.4, 'Рамка!');
    await onSaveProfile({ cardFrame: frameId });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !city.trim()) return;
    setSaving(true);
    try {
      await onSaveProfile({
        name: name.trim(),
        age,
        birthDate,
        city: city.trim(),
        gender,
        goal,
        topic,
        heightCm,
        weightKg,
        bodyType,
        zodiac,
        smoking,
        drinking,
        occupation: occupation.trim(),
        moodStatus: moodStatus.trim(),
        interests: interestsStr
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 8),
        bio: bio.trim(),
      });
      playPixelSfx('coin');
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  const handleCopyRef = () => {
    navigator.clipboard?.writeText(referralLink).catch(() => {});
    playPixelSfx('tap');
    setCopiedRef(true);
    setTimeout(() => setCopiedRef(false), 2000);
  };

  return (
    <div className="mx-auto w-full max-w-6xl space-y-8 px-4 pb-28 pt-4 lg:px-8 lg:pb-24 lg:pt-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <PixelMascot mood="happy" size={44} />
          <div>
            <h1 className="font-display text-2xl font-bold sm:text-3xl">Мой профиль</h1>
            <p className="mt-0.5 text-sm text-[#5A557A] dark:text-[#B4AFD6]">
              Пиксель-анкета, рамки, настроение и синхронизация с ботом
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleToggleSfx}
            className="pixel-btn inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-white px-4 font-pixel text-xs font-bold text-[#1D1A33] dark:bg-[#272446] dark:text-white whitespace-nowrap"
          >
            {sfxOn ? <Volume2 className="h-4 w-4 text-[#2CE8C6]" /> : <VolumeX className="h-4 w-4 text-[#FF3E6C]" />}
            {sfxOn ? '8-bit звук: ВКЛ' : '8-bit звук: ВЫКЛ'}
          </button>

          <button
            type="button"
            onClick={() => {
              playPixelSfx('tap');
              onToggleTheme();
            }}
            className="pixel-btn inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-white px-4 font-pixel text-xs font-bold text-[#1D1A33] dark:bg-[#272446] dark:text-white whitespace-nowrap"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4 text-[#FFD147]" /> : <Moon className="h-4 w-4 text-[#A78BFA]" />}
            {theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'}
          </button>
        </div>
      </div>

      {/* Primary Profile Hub: Тарифы (Plans), Нумеролог Аркадий, Ранги (Ranks), Мини-игры */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          data-testid="profile-open-plans"
          onClick={() => {
            playPixelSfx('coin');
            onOpenSubscriptions();
          }}
          className="pixel-btn flex items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-[#FF3E6C] to-[#FF6B8A] p-4 text-left text-white"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-[#11101E] bg-[#FFD147] text-[#11101E]">
              <PixelBolt className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <div className="truncate font-display text-sm font-bold leading-tight">Тарифы и Stars</div>
              <div className="mt-0.5 truncate text-xs text-white/90">
                {TIER_SHORT[me.subscriptionTier]} · {me.starsBalance} ⭐
              </div>
            </div>
          </div>
          <span className="shrink-0 text-xs font-bold">→</span>
        </button>

        <button
          type="button"
          data-testid="profile-open-numerologist"
          onClick={() => {
            playPixelSfx('tap');
            onOpenNumerologist();
          }}
          className="pixel-btn flex items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-[#6D28D9] to-[#A78BFA] p-4 text-left text-white"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-[#11101E] bg-[#141226] text-[#FFD147]">
              <PixelCrystalBallIcon className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <div className="truncate font-display text-sm font-bold leading-tight">Нумеролог Аркадий</div>
              <div className="mt-0.5 truncate text-xs text-white/90">
                Число {myLifePath} · {myLifePathArchetype.title}
              </div>
            </div>
          </div>
          <span className="shrink-0 text-xs font-bold">→</span>
        </button>

        <button
          type="button"
          data-testid="profile-open-ranks"
          onClick={() => {
            playPixelSfx('tap');
            onOpenRanks();
          }}
          className="pixel-btn flex items-center justify-between gap-3 rounded-2xl bg-[#FFFDF8] p-4 text-left text-[#1D1A33] dark:bg-[#1B1930] dark:text-white"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-[#11101E] bg-[#FFD147]/20 text-[#FFD147]">
              <PixelCrown className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <div className="truncate font-display text-sm font-bold leading-tight">Ранги и Топ</div>
              <div className="mt-0.5 truncate text-xs text-[#5A557A] dark:text-[#B4AFD6]">
                {rank.name} · {me.likesCount} ♥
              </div>
            </div>
          </div>
          <span className="shrink-0 text-xs font-bold text-[#FFD147]">→</span>
        </button>

        <button
          type="button"
          data-testid="profile-open-games"
          onClick={() => {
            playPixelSfx('tap');
            onOpenGames();
          }}
          className="pixel-btn flex items-center justify-between gap-3 rounded-2xl bg-[#FFFDF8] p-4 text-left text-[#1D1A33] dark:bg-[#1B1930] dark:text-white"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-[#11101E] bg-[#2CE8C6]/20 text-[#2CE8C6]">
              <PixelGamepadIcon className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <div className="truncate font-display text-sm font-bold leading-tight">Мини-игры и Топ</div>
              <div className="mt-0.5 truncate text-xs text-[#5A557A] dark:text-[#B4AFD6]">
                Призы: {stats.gamesRewardsLeft}/3 · Колесо: {stats.wheelSpinsLeft}
              </div>
            </div>
          </div>
          <PixelStar className="h-5 w-5 shrink-0 text-[#FFD147]" />
        </button>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Left Column: Live Pixel Card Preview, Frames, Mood, Stats, Referral */}
        <div className="space-y-6 lg:col-span-5">
          {/* Card preview with selected animated pixel frame */}
          <div className={`overflow-hidden rounded-3xl bg-[#FFFDF8] dark:bg-[#1B1930] ${activeFrameClass}`}>
            <div className="relative aspect-[4/3.6] w-full">
              <ProfileMedia profile={me} className="h-full w-full" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-[#0D0B1A]/90 via-[#0D0B1A]/40 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-5 text-white">
                {me.moodStatus && (
                  <div className="mb-1.5 inline-block rounded-lg border border-white/20 bg-black/55 px-2.5 py-0.5 font-pixel text-[11px] font-bold text-[#2CE8C6]">
                    {me.moodStatus}
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-2xl font-bold">
                    {me.name}, {me.age}
                  </h2>
                  {me.isVerified && <ShieldCheck className="h-5 w-5 text-[#38BDF8]" />}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-white/85">
                  <span>{me.city}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num">{me.heightCm} см</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num">{me.weightKg} кг</span>
                  <span aria-hidden="true">·</span>
                  <span>{me.zodiac}</span>
                </div>
              </div>
            </div>

            <div className="space-y-4 p-5">
              {/* Stats 4-grid */}
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="rounded-xl border-2 border-[#262144]/15 bg-[#FFF6E8] py-2 dark:border-[#3D3669] dark:bg-[#141226]">
                  <div className="font-mono-num text-sm font-bold text-[#FF3E6C]">{stats.likesIn}</div>
                  <div className="text-[10px] font-semibold text-[#5A557A] dark:text-[#B4AFD6]">Лайки</div>
                </div>
                <div className="rounded-xl border-2 border-[#262144]/15 bg-[#FFF6E8] py-2 dark:border-[#3D3669] dark:bg-[#141226]">
                  <div className="font-mono-num text-sm font-bold text-[#2CE8C6]">{stats.matchesCount}</div>
                  <div className="text-[10px] font-semibold text-[#5A557A] dark:text-[#B4AFD6]">Мэтчи</div>
                </div>
                <div className="rounded-xl border-2 border-[#262144]/15 bg-[#FFF6E8] py-2 dark:border-[#3D3669] dark:bg-[#141226]">
                  <div className="font-mono-num text-sm font-bold text-[#FFD147]">{stats.streakDays}д</div>
                  <div className="text-[10px] font-semibold text-[#5A557A] dark:text-[#B4AFD6]">Стрик</div>
                </div>
                <div className="rounded-xl border-2 border-[#262144]/15 bg-[#FFF6E8] py-2 dark:border-[#3D3669] dark:bg-[#141226]">
                  <div className="font-mono-num text-sm font-bold">{completeness.pct}%</div>
                  <div className="text-[10px] font-semibold text-[#5A557A] dark:text-[#B4AFD6]">Профиль</div>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-pixel font-bold" style={{ color: rank.accent }}>
                  <PixelCrown className="h-4 w-4" />
                  Ранг: {rank.name}
                </span>
                <button
                  type="button"
                  onClick={onOpenSubscriptions}
                  className="font-pixel font-bold text-[#FF3E6C] hover:underline"
                >
                  Тариф: {me.subscriptionTier.toUpperCase()}
                </button>
              </div>

              {/* Privacy & Status switches */}
              <div className="space-y-2.5 border-t-2 border-[#262144]/10 pt-4 dark:border-[#3D3669]">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium">Показывать анкету в ленте</span>
                  <button
                    type="button"
                    onClick={() => void onSaveProfile({ isActive: !me.isActive })}
                    className={`h-8 rounded-lg border-2 border-[#11101E] px-3 font-pixel text-[11px] font-bold ${
                      me.isActive
                        ? 'bg-[#2CE8C6] text-[#11101E]'
                        : 'bg-[#272446] text-white/75'
                    }`}
                  >
                    {me.isActive ? 'Активна' : 'На паузе'}
                  </button>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <EyeOff className="h-3.5 w-3.5 text-[#FFD147]" />
                    Режим Невидимки
                  </span>
                  {canIncognito ? (
                    <button
                      type="button"
                      onClick={() => void onSaveProfile({ isIncognito: !me.isIncognito })}
                      className={`h-8 rounded-lg border-2 border-[#11101E] px-3 font-pixel text-[11px] font-bold ${
                        me.isIncognito
                          ? 'bg-[#FFD147] text-[#11101E]'
                          : 'bg-white text-[#1D1A33] dark:bg-[#272446] dark:text-white'
                      }`}
                    >
                      {me.isIncognito ? 'Включён' : 'Выключен'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onOpenSubscriptions}
                      className="font-pixel text-xs font-bold text-[#FFD147] hover:underline"
                    >
                      Premium Black
                    </button>
                  )}
                </div>

                {!me.isVerified && (
                  <button
                    type="button"
                    onClick={() => {
                      playPixelSfx('levelup');
                      void onSaveProfile({ isVerified: true });
                    }}
                    className="pixel-btn mt-2 h-10 w-full rounded-xl bg-[#38BDF8] font-pixel text-xs font-bold text-[#11101E]"
                  >
                    Пройти быструю верификацию ✅
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Unlockable Animated Pixel Card Frames */}
          <div className="pixel-card space-y-3 rounded-3xl bg-[#FFFDF8] p-5 dark:bg-[#1B1930]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-pixel text-xs font-bold text-[#FF3E6C]">
                <PixelSparkle className="h-4 w-4" />
                <span>Анимированная рамка карточки</span>
              </div>
              <span className="text-[11px] text-[#5A557A] dark:text-[#B4AFD6]">По тарифу</span>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {CARD_FRAMES.map((frame) => {
                const unlocked = canUseTierItem(me.subscriptionTier, frame.minTier);
                const selected = me.cardFrame === frame.id;
                return (
                  <button
                    key={frame.id}
                    type="button"
                    onClick={() => void handleSelectFrame(frame.id, frame.minTier)}
                    className={`flex flex-col items-start rounded-xl border-2 p-3 text-left transition-transform active:scale-95 ${
                      selected
                        ? 'border-[#FF3E6C] bg-[#FF3E6C]/12'
                        : 'border-[#262144]/20 bg-[#FFF6E8] dark:border-[#3D3669] dark:bg-[#141226]'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span
                        className="h-3.5 w-3.5 border border-[#11101E]"
                        style={{ backgroundColor: frame.previewColor }}
                      />
                      {unlocked ? (
                        selected ? (
                          <Check className="h-3.5 w-3.5 text-[#2CE8C6]" />
                        ) : (
                          <span className="font-pixel text-[10px] font-bold text-[#2CE8C6]">
                            {TIER_SHORT[frame.minTier]}
                          </span>
                        )
                      ) : (
                        <span className="inline-flex items-center gap-0.5 font-pixel text-[10px] font-bold text-[#FFD147]">
                          <Lock className="h-3 w-3" />
                          {TIER_SHORT[frame.minTier]}
                        </span>
                      )}
                    </div>
                    <span className="mt-2 font-pixel text-xs font-bold">{frame.name}</span>
                    <span className="mt-0.5 text-[10px] text-[#5A557A] dark:text-[#B4AFD6]">
                      {frame.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Zodiac Compatibility Mini Tool */}
          <div className="pixel-card space-y-3 rounded-3xl bg-[#FFFDF8] p-5 dark:bg-[#1B1930]">
            <div className="flex items-center gap-2 font-pixel text-xs font-bold text-[#FFD147]">
              <PixelSparkle className="h-4 w-4" />
              <span>Калькулятор совместимости</span>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="font-pixel text-xs font-bold">{zodiac} +</span>
              <select
                aria-label="Знак зодиака партнёра"
                value={compatSign}
                onChange={(e) => setCompatSign(e.target.value)}
                className="h-10 flex-1 rounded-xl border-2 border-[#262144]/20 bg-[#FFF6E8] px-3 text-xs outline-none dark:border-[#3D3669] dark:bg-[#141226]"
              >
                {ZODIAC_SIGNS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <span className="font-mono-num text-base font-bold text-[#FF3E6C]">
                {compatResult.score}%
              </span>
            </div>
            <p className="text-xs leading-relaxed text-[#5A557A] dark:text-[#B4AFD6]">
              {compatResult.verdict}
            </p>
          </div>

          {/* Referral Card */}
          <div className="pixel-card space-y-3 rounded-3xl bg-[#FFFDF8] p-5 dark:bg-[#1B1930]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-pixel text-xs font-bold">
                <Gift className="h-4 w-4 text-[#FF3E6C]" />
                <span>Пригласи друга — +10 свайпов</span>
              </div>
              <span className="font-mono-num text-xs text-[#5A557A] dark:text-[#B4AFD6]">
                Друзей: {stats.referrals}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={referralLink}
                aria-label="Реферальная ссылка"
                className="font-mono-num h-10 flex-1 truncate rounded-xl border-2 border-[#262144]/20 bg-[#FFF6E8] px-3 text-xs dark:border-[#3D3669] dark:bg-[#141226]"
              />
              <button
                type="button"
                onClick={handleCopyRef}
                aria-label="Скопировать ссылку"
                className="pixel-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white dark:bg-[#272446]"
              >
                {copiedRef ? <Check className="h-4 w-4 text-[#2CE8C6]" /> : <Copy className="h-4 w-4" />}
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                playPixelSfx('coin');
                void onClaimReferral();
              }}
              className="pixel-btn h-10 w-full rounded-xl bg-[#2CE8C6] font-pixel text-xs font-bold text-[#11101E]"
            >
              Забрать бонус +10 свайпов
            </button>
          </div>
        </div>

        {/* Right Column: Full Profile Editor Form */}
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="pixel-card space-y-5 rounded-3xl bg-[#FFFDF8] p-6 dark:bg-[#1B1930] lg:col-span-7"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold">Редактирование анкеты</h2>
            {savedNotice && (
              <span className="inline-flex items-center gap-1 font-pixel text-xs font-bold text-[#2CE8C6]">
                <Check className="h-3.5 w-3.5" />
                Сохранено!
              </span>
            )}
          </div>

          {/* Vibe Mood Status Selector */}
          <div>
            <label htmlFor="prof-mood" className="mb-1.5 block font-pixel text-xs font-bold text-[#FF3E6C]">
              Твой Вайб-статус сегодня
            </label>
            <input
              id="prof-mood"
              type="text"
              maxLength={60}
              value={moodStatus}
              onChange={(e) => setMoodStatus(e.target.value)}
              className="h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-[#FFF6E8] px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {MOOD_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    playPixelSfx('tap');
                    setMoodStatus(preset);
                  }}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    moodStatus === preset
                      ? 'border-[#FF3E6C] bg-[#FF3E6C]/15 text-[#FF3E6C]'
                      : 'border-[#262144]/15 text-[#5A557A] hover:border-[#FF3E6C] dark:border-[#3D3669] dark:text-[#B4AFD6]'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="prof-name" className="mb-1.5 block text-xs font-semibold">
                Имя
              </label>
              <input
                id="prof-name"
                type="text"
                required
                maxLength={40}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-[#FFF6E8] px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
              />
            </div>

            <div>
              <label htmlFor="prof-age" className="mb-1.5 block text-xs font-semibold">
                Возраст
              </label>
              <input
                id="prof-age"
                type="number"
                required
                min={16}
                max={99}
                value={age}
                onChange={(e) => setAge(Number(e.target.value) || 25)}
                className="font-mono-num h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-[#FFF6E8] px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
              />
            </div>

            <div className="sm:col-span-2">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label htmlFor="prof-birthdate" className="text-xs font-semibold">
                  Дата рождения (для Нумеролога Аркадия)
                </label>
                <span className="font-pixel text-[11px] font-bold text-[#A78BFA]">
                  Число пути: {myLifePath} · {myLifePathArchetype.title}
                </span>
              </div>
              <input
                id="prof-birthdate"
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="font-mono-num h-11 w-full rounded-xl border-2 border-[#A78BFA]/40 bg-[#FFF6E8] px-3.5 text-sm outline-none focus:border-[#A78BFA] dark:border-[#A78BFA]/40 dark:bg-[#141226]"
              />
            </div>

            <div>
              <label htmlFor="prof-city" className="mb-1.5 block text-xs font-semibold">
                Город
              </label>
              <input
                id="prof-city"
                type="text"
                required
                maxLength={50}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-[#FFF6E8] px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
              />
            </div>

            <div>
              <label htmlFor="prof-gender" className="mb-1.5 block text-xs font-semibold">
                Пол
              </label>
              <select
                id="prof-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as Gender)}
                className="h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-[#FFF6E8] px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
              >
                <option value="m">Парень</option>
                <option value="f">Девушка</option>
              </select>
            </div>

            <div>
              <label htmlFor="prof-goal" className="mb-1.5 block text-xs font-semibold">
                Цель знакомства
              </label>
              <select
                id="prof-goal"
                value={goal}
                onChange={(e) => setGoal(e.target.value as GoalKey)}
                className="h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-[#FFF6E8] px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
              >
                {(Object.keys(GOALS_MAP) as GoalKey[]).map((k) => (
                  <option key={k} value={k}>
                    {GOALS_MAP[k]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prof-topic" className="mb-1.5 block text-xs font-semibold">
                Главная тематика
              </label>
              <select
                id="prof-topic"
                value={topic}
                onChange={(e) => setTopic(e.target.value as Exclude<TopicKey, 'all'>)}
                className="h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-[#FFF6E8] px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
              >
                {TOPICS.filter((t) => t.id !== 'all').map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prof-height" className="mb-1.5 block text-xs font-semibold">
                Рост (см)
              </label>
              <input
                id="prof-height"
                type="number"
                min={120}
                max={230}
                value={heightCm}
                onChange={(e) => setHeightCm(Number(e.target.value) || 175)}
                className="font-mono-num h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-[#FFF6E8] px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
              />
            </div>

            <div>
              <label htmlFor="prof-weight" className="mb-1.5 block text-xs font-semibold">
                Вес (кг)
              </label>
              <input
                id="prof-weight"
                type="number"
                min={35}
                max={180}
                value={weightKg}
                onChange={(e) => setWeightKg(Number(e.target.value) || 68)}
                className="font-mono-num h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-[#FFF6E8] px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
              />
            </div>

            <div>
              <label htmlFor="prof-body" className="mb-1.5 block text-xs font-semibold">
                Телосложение
              </label>
              <select
                id="prof-body"
                value={bodyType}
                onChange={(e) => setBodyType(e.target.value)}
                className="h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-[#FFF6E8] px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
              >
                {BODY_TYPES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prof-zodiac" className="mb-1.5 block text-xs font-semibold">
                Знак зодиака
              </label>
              <select
                id="prof-zodiac"
                value={zodiac}
                onChange={(e) => setZodiac(e.target.value)}
                className="h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-[#FFF6E8] px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
              >
                {ZODIAC_SIGNS.map((z) => (
                  <option key={z} value={z}>
                    {z}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prof-smoking" className="mb-1.5 block text-xs font-semibold">
                Курение
              </label>
              <select
                id="prof-smoking"
                value={smoking}
                onChange={(e) => setSmoking(e.target.value as SmokingHabit)}
                className="h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-[#FFF6E8] px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
              >
                {SMOKING_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prof-drinking" className="mb-1.5 block text-xs font-semibold">
                Алкоголь
              </label>
              <select
                id="prof-drinking"
                value={drinking}
                onChange={(e) => setDrinking(e.target.value as DrinkingHabit)}
                className="h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-[#FFF6E8] px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
              >
                {DRINKING_OPTIONS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="prof-occ" className="mb-1.5 block text-xs font-semibold">
              Работа или учёба
            </label>
            <input
              id="prof-occ"
              type="text"
              maxLength={70}
              value={occupation}
              onChange={(e) => setOccupation(e.target.value)}
              className="h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-[#FFF6E8] px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
            />
          </div>

          <div>
            <label htmlFor="prof-interests" className="mb-1.5 block text-xs font-semibold">
              Интересы (через запятую)
            </label>
            <input
              id="prof-interests"
              type="text"
              value={interestsStr}
              onChange={(e) => setInterestsStr(e.target.value)}
              placeholder="Кофе, Кино, Путешествия, Музыка"
              className="h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-[#FFF6E8] px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
            />
          </div>

          <div>
            <label htmlFor="prof-bio" className="mb-1.5 block text-xs font-semibold">
              О себе
            </label>
            <textarea
              id="prof-bio"
              rows={3}
              maxLength={320}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-xl border-2 border-[#262144]/20 bg-[#FFF6E8] p-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="pixel-btn inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#FF3E6C] px-6 font-pixel text-sm font-bold text-white disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Сохраняем...' : 'Сохранить анкету'}
          </button>
        </form>
      </div>
    </div>
  );
};
