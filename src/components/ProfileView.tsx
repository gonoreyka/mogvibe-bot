import React, { useEffect, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  EyeOff,
  Gift,
  Globe,
  Lock,
  Moon,
  Pencil,
  Save,
  Settings,
  ShieldCheck,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
  X,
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
import {
  getBodyTypeLabel,
  getCityLabel,
  getFrameText,
  getGoalLabel,
  getHabitLabel,
  getMoodLabel,
  getRankName,
  getTopicLabel,
  getZodiacLabel,
  useI18n,
} from '../lib/i18n';
import { readImageAsDataUrl } from '../lib/imageUpload';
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
  onOpenSubscriptions,
  onOpenRanks,
  onOpenGames,
  onOpenNumerologist,
}) => {
  const { lang, setLang, toggleLang, tr } = useI18n();
  const [settingsOpen, setSettingsOpen] = useState(true);
  const [settingsTab, setSettingsTab] = useState<'edit' | 'prefs'>('edit');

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
  const [photos, setPhotos] = useState<string[]>(me.photos || []);
  const [photoErr, setPhotoErr] = useState<string | null>(null);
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
    setPhotos(me.photos || []);
  }, [me]);

  const myLifePath = calculateLifePathNumber(birthDate);
  const myLifePathArchetype = getLifePathArchetype(myLifePath);
  const completeness = computeProfileCompleteness(me);
  const rank = getRankByLikes(me.likesCount);
  const compatResult = computeZodiacCompatibility(zodiac, compatSign);
  const canIncognito = canAccessFeature(me.subscriptionTier, 'incognito');
  const activeFrameClass = FRAME_CLASS[me.cardFrame] || 'pixel-frame-classic';

  const referralLink = `https://t.me/MogVibe_bot?start=ref_${me.userId}`;

  const handleToggleSfx = () => {
    const next = !sfxOn;
    setSfxOn(next);
    setPixelSfxEnabled(next);
    if (next) playPixelSfx('coin');
  };

  const handleSelectFrame = async (frameId: CardFrameId, minTier: SubscriptionTier) => {
    if (!canUseTierItem(me.subscriptionTier, minTier)) {
      playPixelSfx('skip');
      setSettingsOpen(false);
      onOpenSubscriptions();
      return;
    }
    playPixelSfx('coin');
    emitPixelBurst('levelup', window.innerWidth * 0.5, window.innerHeight * 0.35, tr('Рамка!', 'Frame!'));
    await onSaveProfile({ cardFrame: frameId });
  };

  const handleAddPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoErr(null);
    try {
      const dataUrl = await readImageAsDataUrl(file);
      const next = [...photos, dataUrl].slice(0, 3);
      setPhotos(next);
      playPixelSfx('coin');
      await onSaveProfile({ photos: next });
    } catch (err) {
      setPhotoErr(err instanceof Error ? err.message : tr('Не удалось загрузить фото', 'Failed to load photo'));
    }
  };

  const handleRemovePhoto = async (idx: number) => {
    const next = photos.filter((_, i) => i !== idx);
    setPhotos(next);
    playPixelSfx('tap');
    await onSaveProfile({ photos: next });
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
        photos,
        interests: interestsStr
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 8),
        bio: bio.trim(),
      });
      playPixelSfx('coin');
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 2400);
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
    <div className="mx-auto w-full max-w-6xl space-y-5 px-4 pb-28 pt-3 lg:space-y-7 lg:px-8 lg:pb-24 lg:pt-6">
      {/* Top Profile Bar: Title on left + Language toggle & prominent Settings Gear ⚙️ on very top right */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <PixelMascot mood="happy" size={42} />
          <div className="min-w-0">
            <h1 className="truncate font-display text-xl font-bold sm:text-3xl">
              {tr('Мой профиль', 'My Profile')}
            </h1>
            <p className="truncate text-xs text-[#5A557A] dark:text-[#B4AFD6] sm:text-sm">
              {me.name}, {me.age} · {getCityLabel(me.city, lang)}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            data-testid="profile-lang-toggle"
            onClick={() => {
              playPixelSfx('tap');
              toggleLang();
            }}
            aria-label={tr('Переключить язык на английский', 'Switch language to Russian')}
            className="pixel-btn inline-flex h-11 items-center gap-1.5 rounded-xl bg-white px-3 font-pixel text-xs font-bold text-[#1D1A33] dark:bg-[#272446] dark:text-white"
          >
            <Globe className="h-4 w-4 text-[#2CE8C6]" />
            <span>{lang.toUpperCase()}</span>
          </button>

          <button
            type="button"
            data-testid="profile-settings-gear"
            onClick={() => {
              playPixelSfx('tap');
              setSettingsOpen((v) => !v);
            }}
            aria-label={tr('Настройки и редактирование профиля', 'Settings & Edit Profile')}
            className="pixel-btn flex h-11 w-11 items-center justify-center rounded-xl bg-[#FF3E6C] text-white"
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* INLINE SETTINGS & PROFILE EDITOR (Immediately Open at Top) */}
      {settingsOpen && (
        <div
          className="pixel-card overflow-hidden rounded-3xl bg-[#FFF8EE] text-[#1D1A33] dark:bg-[#16132B] dark:text-[#F6F5FF]"
          data-testid="profile-settings-modal"
        >
          <div className="flex items-center justify-between gap-3 border-b-2 border-[#262144]/15 px-5 py-3.5 dark:border-[#3D3669]">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-[#11101E] bg-[#FF3E6C] text-white">
                <Settings className="h-4 w-4" />
              </div>
              <div>
                <h2 id="profile-settings-title" className="font-display text-base font-bold leading-tight">
                  {tr('Настройки и анкета', 'Settings & Profile')}
                </h2>
                <p className="text-[11px] text-[#5A557A] dark:text-[#B4AFD6]">
                  {tr('Фото, редактирование данных, язык, тема и приватность', 'Photos, profile edit, language, theme & privacy')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSettingsOpen(false)}
              aria-label={tr('Свернуть настройки', 'Collapse settings')}
              className="pixel-btn flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-[#1D1A33] dark:bg-[#272446] dark:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="border-b border-[#262144]/10 px-5 py-2.5 dark:border-[#3D3669]/60">
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl border-2 border-[#262144]/15 bg-white/70 p-1 dark:border-[#3D3669] dark:bg-[#141226]">
              <button
                type="button"
                data-testid="settings-tab-edit"
                onClick={() => {
                  playPixelSfx('tap');
                  setSettingsTab('edit');
                }}
                className={`min-h-[38px] rounded-xl font-pixel text-xs font-bold transition-colors ${
                  settingsTab === 'edit'
                    ? 'bg-[#FF3E6C] text-white shadow-[2px_2px_0px_#11101E]'
                    : 'text-[#5A557A] dark:text-[#B4AFD6]'
                }`}
              >
                {tr('Фото и анкета', 'Photos & Profile')}
              </button>
              <button
                type="button"
                data-testid="settings-tab-prefs"
                onClick={() => {
                  playPixelSfx('tap');
                  setSettingsTab('prefs');
                }}
                className={`min-h-[38px] rounded-xl font-pixel text-xs font-bold transition-colors ${
                  settingsTab === 'prefs'
                    ? 'bg-[#2CE8C6] text-[#11101E] shadow-[2px_2px_0px_#11101E]'
                    : 'text-[#5A557A] dark:text-[#B4AFD6]'
                }`}
              >
                {tr('Язык и настройки', 'Language & App')}
              </button>
            </div>
          </div>

          <div className="px-5 py-4">
            {settingsTab === 'prefs' ? (
              <div className="space-y-4">
                <div className="rounded-2xl border-2 border-[#262144]/15 bg-white p-4 dark:border-[#3D3669] dark:bg-[#1B1930]">
                  <div className="flex items-center gap-2 font-pixel text-xs font-bold text-[#2CE8C6]">
                    <Globe className="h-4 w-4" />
                    <span>{tr('Язык приложения / App Language', 'App Language / Язык')}</span>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      data-testid="settings-lang-ru"
                      onClick={() => {
                        playPixelSfx('tap');
                        setLang('ru');
                      }}
                      className={`pixel-btn h-11 rounded-xl font-pixel text-xs font-bold ${
                        lang === 'ru'
                          ? 'bg-[#FF3E6C] text-white'
                          : 'bg-[#FFF6E8] text-[#1D1A33] dark:bg-[#141226] dark:text-white'
                      }`}
                    >
                      🇷🇺 Русский
                    </button>
                    <button
                      type="button"
                      data-testid="settings-lang-en"
                      onClick={() => {
                        playPixelSfx('tap');
                        setLang('en');
                      }}
                      className={`pixel-btn h-11 rounded-xl font-pixel text-xs font-bold ${
                        lang === 'en'
                          ? 'bg-[#FF3E6C] text-white'
                          : 'bg-[#FFF6E8] text-[#1D1A33] dark:bg-[#141226] dark:text-white'
                      }`}
                    >
                      🇬🇧 English
                    </button>
                  </div>
                </div>

                <div className="space-y-3 rounded-2xl border-2 border-[#262144]/15 bg-white p-4 dark:border-[#3D3669] dark:bg-[#1B1930]">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      {theme === 'dark' ? (
                        <Moon className="h-4 w-4 text-[#A78BFA]" />
                      ) : (
                        <Sun className="h-4 w-4 text-[#FFD147]" />
                      )}
                      <span>{tr('Тема оформления', 'Color Theme')}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        playPixelSfx('tap');
                        onToggleTheme();
                      }}
                      className="pixel-btn h-9 rounded-xl bg-[#FFF6E8] px-3.5 font-pixel text-xs font-bold text-[#1D1A33] dark:bg-[#272446] dark:text-white"
                    >
                      {theme === 'dark' ? tr('Тёмная', 'Dark') : tr('Светлая', 'Light')}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-3 border-t border-[#262144]/10 pt-3 dark:border-[#3D3669]/60">
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      {sfxOn ? (
                        <Volume2 className="h-4 w-4 text-[#2CE8C6]" />
                      ) : (
                        <VolumeX className="h-4 w-4 text-[#FF3E6C]" />
                      )}
                      <span>{tr('8-bit звуки и эффекты', '8-bit Sound Effects')}</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleToggleSfx}
                      className={`pixel-btn h-9 rounded-xl px-3.5 font-pixel text-xs font-bold ${
                        sfxOn
                          ? 'bg-[#2CE8C6] text-[#11101E]'
                          : 'bg-[#272446] text-white/80'
                      }`}
                    >
                      {sfxOn ? tr('ВКЛ', 'ON') : tr('ВЫКЛ', 'OFF')}
                    </button>
                  </div>
                </div>

                <div className="space-y-3 rounded-2xl border-2 border-[#262144]/15 bg-white p-4 dark:border-[#3D3669] dark:bg-[#1B1930]">
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="font-semibold">
                      {tr('Показывать анкету в ленте', 'Show my card in feed')}
                    </span>
                    <button
                      type="button"
                      onClick={() => void onSaveProfile({ isActive: !me.isActive })}
                      className={`h-9 rounded-xl border-2 border-[#11101E] px-3.5 font-pixel text-[11px] font-bold ${
                        me.isActive
                          ? 'bg-[#2CE8C6] text-[#11101E]'
                          : 'bg-[#272446] text-white/75'
                      }`}
                    >
                      {me.isActive ? tr('Активна', 'Active') : tr('На паузе', 'Paused')}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-3 border-t border-[#262144]/10 pt-3 text-xs dark:border-[#3D3669]/60">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <EyeOff className="h-4 w-4 text-[#FFD147]" />
                      {tr('Режим Невидимки', 'Incognito Mode')}
                    </span>
                    {canIncognito ? (
                      <button
                        type="button"
                        onClick={() => void onSaveProfile({ isIncognito: !me.isIncognito })}
                        className={`h-9 rounded-xl border-2 border-[#11101E] px-3.5 font-pixel text-[11px] font-bold ${
                          me.isIncognito
                            ? 'bg-[#FFD147] text-[#11101E]'
                            : 'bg-white text-[#1D1A33] dark:bg-[#272446] dark:text-white'
                        }`}
                      >
                        {me.isIncognito ? tr('Включён', 'Enabled') : tr('Выключен', 'Off')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={onOpenSubscriptions}
                        className="font-pixel text-xs font-bold text-[#FFD147] hover:underline"
                      >
                        Premium Black →
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-3 border-t border-[#262144]/10 pt-3 text-xs dark:border-[#3D3669]/60">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <ShieldCheck className="h-4 w-4 text-[#38BDF8]" />
                      {tr('Верификация', 'Verification')}
                    </span>
                    <span className="text-[11px] text-[#5A557A] dark:text-[#B4AFD6]">
                      {me.isVerified
                        ? tr('Подтверждена ✅', 'Verified ✅')
                        : tr('Верификация через селфи в @MogVibe_bot', 'Verification via selfie in @MogVibe_bot')}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <form id="profile-edit-form" onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
                {/* Photo Manager (up to 3 photos) */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <span className="font-pixel text-xs font-bold text-[#2CE8C6]">
                      {tr('Мои фото (до 3)', 'My Photos (up to 3)')}
                    </span>
                    <span className="font-mono-num text-[11px] text-[#5A557A] dark:text-[#B4AFD6]">
                      {photos.length}/3
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    {photos.map((src, idx) => (
                      <div
                        key={idx}
                        className="relative aspect-square overflow-hidden rounded-2xl border-2 border-[#262144]/25 bg-[#141226] dark:border-[#3D3669]"
                      >
                        <img src={src} alt="" className="h-full w-full object-cover" />
                        <button
                          type="button"
                          onClick={() => void handleRemovePhoto(idx)}
                          aria-label={tr('Удалить фото', 'Delete photo')}
                          className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-lg border border-[#11101E] bg-[#FF3E6C] text-white"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                    {photos.length < 3 && (
                      <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-[#FF3E6C]/60 bg-white/80 text-center text-[#FF3E6C] hover:bg-[#FF3E6C]/10 dark:bg-[#141226]">
                        <Camera className="h-5 w-5" />
                        <span className="font-pixel text-[10px] font-bold">
                          {tr('Добавить', 'Add photo')}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => void handleAddPhoto(e)}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>
                  {photoErr && <p className="mt-1.5 text-xs text-[#FF3E6C]">{photoErr}</p>}
                </div>

                {/* Mood Status */}
                <div>
                  <label htmlFor="prof-mood" className="mb-1.5 block font-pixel text-xs font-bold text-[#FF3E6C]">
                    {tr('Вайб-статус сегодня', "Today's Vibe Status")}
                  </label>
                  <input
                    id="prof-mood"
                    type="text"
                    maxLength={60}
                    value={moodStatus}
                    onChange={(e) => setMoodStatus(e.target.value)}
                    className="h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-white px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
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
                            : 'border-[#262144]/15 text-[#5A557A] dark:border-[#3D3669] dark:text-[#B4AFD6]'
                        }`}
                      >
                        {getMoodLabel(preset, lang)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                  <div>
                    <label htmlFor="prof-name" className="mb-1 block text-xs font-semibold">
                      {tr('Имя', 'Name')}
                    </label>
                    <input
                      id="prof-name"
                      type="text"
                      required
                      maxLength={40}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-white px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
                    />
                  </div>

                  <div>
                    <label htmlFor="prof-age" className="mb-1 block text-xs font-semibold">
                      {tr('Возраст', 'Age')}
                    </label>
                    <input
                      id="prof-age"
                      type="number"
                      required
                      min={16}
                      max={99}
                      value={age}
                      onChange={(e) => setAge(Number(e.target.value) || 25)}
                      className="font-mono-num h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-white px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <label htmlFor="prof-birthdate" className="text-xs font-semibold">
                        {tr('Дата рождения (Нумеролог Аркадий)', 'Birth Date (Numerologist)')}
                      </label>
                      <span className="font-pixel text-[11px] font-bold text-[#A78BFA]">
                        {tr(`Число ${myLifePath}`, `Life Path ${myLifePath}`)}
                      </span>
                    </div>
                    <input
                      id="prof-birthdate"
                      type="date"
                      value={birthDate}
                      onChange={(e) => setBirthDate(e.target.value)}
                      className="font-mono-num h-11 w-full rounded-xl border-2 border-[#A78BFA]/40 bg-white px-3.5 text-sm outline-none focus:border-[#A78BFA] dark:bg-[#141226]"
                    />
                  </div>

                  <div>
                    <label htmlFor="prof-city" className="mb-1 block text-xs font-semibold">
                      {tr('Город', 'City')}
                    </label>
                    <input
                      id="prof-city"
                      type="text"
                      required
                      maxLength={50}
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-white px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
                    />
                  </div>

                  <div>
                    <label htmlFor="prof-gender" className="mb-1 block text-xs font-semibold">
                      {tr('Пол', 'Gender')}
                    </label>
                    <select
                      id="prof-gender"
                      value={gender}
                      onChange={(e) => setGender(e.target.value as Gender)}
                      className="h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-white px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
                    >
                      <option value="m">{tr('Парень', 'Male')}</option>
                      <option value="f">{tr('Девушка', 'Female')}</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="prof-goal" className="mb-1 block text-xs font-semibold">
                      {tr('Цель знакомства', 'Dating Goal')}
                    </label>
                    <select
                      id="prof-goal"
                      value={goal}
                      onChange={(e) => setGoal(e.target.value as GoalKey)}
                      className="h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-white px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
                    >
                      {(Object.keys(GOALS_MAP) as GoalKey[]).map((k) => (
                        <option key={k} value={k}>
                          {getGoalLabel(k, GOALS_MAP[k], lang)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="prof-topic" className="mb-1 block text-xs font-semibold">
                      {tr('Главная тематика', 'Main Vibe Topic')}
                    </label>
                    <select
                      id="prof-topic"
                      value={topic}
                      onChange={(e) => setTopic(e.target.value as Exclude<TopicKey, 'all'>)}
                      className="h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-white px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
                    >
                      {TOPICS.filter((t) => t.id !== 'all').map((t) => (
                        <option key={t.id} value={t.id}>
                          {getTopicLabel(t.id, t.label, lang)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="prof-height" className="mb-1 block text-xs font-semibold">
                      {tr('Рост (см)', 'Height (cm)')}
                    </label>
                    <input
                      id="prof-height"
                      type="number"
                      min={120}
                      max={230}
                      value={heightCm}
                      onChange={(e) => setHeightCm(Number(e.target.value) || 175)}
                      className="font-mono-num h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-white px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
                    />
                  </div>

                  <div>
                    <label htmlFor="prof-weight" className="mb-1 block text-xs font-semibold">
                      {tr('Вес (кг)', 'Weight (kg)')}
                    </label>
                    <input
                      id="prof-weight"
                      type="number"
                      min={35}
                      max={180}
                      value={weightKg}
                      onChange={(e) => setWeightKg(Number(e.target.value) || 68)}
                      className="font-mono-num h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-white px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
                    />
                  </div>

                  <div>
                    <label htmlFor="prof-body" className="mb-1 block text-xs font-semibold">
                      {tr('Телосложение', 'Body Type')}
                    </label>
                    <select
                      id="prof-body"
                      value={bodyType}
                      onChange={(e) => setBodyType(e.target.value)}
                      className="h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-white px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
                    >
                      {BODY_TYPES.map((b) => (
                        <option key={b} value={b}>
                          {getBodyTypeLabel(b, lang)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="prof-zodiac" className="mb-1 block text-xs font-semibold">
                      {tr('Знак зодиака', 'Zodiac Sign')}
                    </label>
                    <select
                      id="prof-zodiac"
                      value={zodiac}
                      onChange={(e) => setZodiac(e.target.value)}
                      className="h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-white px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
                    >
                      {ZODIAC_SIGNS.map((z) => (
                        <option key={z} value={z}>
                          {getZodiacLabel(z, lang)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="prof-smoking" className="mb-1 block text-xs font-semibold">
                      {tr('Курение', 'Smoking')}
                    </label>
                    <select
                      id="prof-smoking"
                      value={smoking}
                      onChange={(e) => setSmoking(e.target.value as SmokingHabit)}
                      className="h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-white px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
                    >
                      {SMOKING_OPTIONS.map((s) => (
                        <option key={s} value={s}>
                          {getHabitLabel(s, lang)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="prof-drinking" className="mb-1 block text-xs font-semibold">
                      {tr('Алкоголь', 'Drinking')}
                    </label>
                    <select
                      id="prof-drinking"
                      value={drinking}
                      onChange={(e) => setDrinking(e.target.value as DrinkingHabit)}
                      className="h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-white px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
                    >
                      {DRINKING_OPTIONS.map((d) => (
                        <option key={d} value={d}>
                          {getHabitLabel(d, lang)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="prof-occ" className="mb-1 block text-xs font-semibold">
                    {tr('Работа или учёба', 'Work or Study')}
                  </label>
                  <input
                    id="prof-occ"
                    type="text"
                    maxLength={70}
                    value={occupation}
                    onChange={(e) => setOccupation(e.target.value)}
                    className="h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-white px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
                  />
                </div>

                <div>
                  <label htmlFor="prof-interests" className="mb-1 block text-xs font-semibold">
                    {tr('Интересы (через запятую)', 'Interests (comma-separated)')}
                  </label>
                  <input
                    id="prof-interests"
                    type="text"
                    value={interestsStr}
                    onChange={(e) => setInterestsStr(e.target.value)}
                    placeholder={tr('Кофе, Кино, Путешествия, Музыка', 'Coffee, Cinema, Travel, Music')}
                    className="h-11 w-full rounded-xl border-2 border-[#262144]/20 bg-white px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
                  />
                </div>

                <div>
                  <label htmlFor="prof-bio" className="mb-1 block text-xs font-semibold">
                    {tr('О себе', 'About Me')}
                  </label>
                  <textarea
                    id="prof-bio"
                    rows={3}
                    maxLength={320}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    className="w-full rounded-xl border-2 border-[#262144]/20 bg-white p-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
                  />
                </div>

                <div className="flex items-center justify-between gap-3 border-t-2 border-[#262144]/15 pt-3.5 dark:border-[#3D3669]">
                  {savedNotice ? (
                    <span className="inline-flex items-center gap-1 font-pixel text-xs font-bold text-[#2CE8C6]">
                      <Check className="h-4 w-4" />
                      {tr('Сохранено!', 'Saved!')}
                    </span>
                  ) : (
                    <span className="text-xs text-[#5A557A] dark:text-[#B4AFD6]">
                      {tr(`Профиль заполнен на ${completeness.pct}%`, `Profile ${completeness.pct}% complete`)}
                    </span>
                  )}
                  <button
                    type="submit"
                    disabled={saving}
                    className="pixel-btn inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#FF3E6C] px-5 font-pixel text-xs font-bold text-white disabled:opacity-60"
                  >
                    <Save className="h-4 w-4" />
                    {saving ? tr('Сохраняем...', 'Saving...') : tr('Сохранить', 'Save')}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Primary Profile Hub: 2x2 crisp mobile grid -> 4-col desktop */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <button
          type="button"
          data-testid="profile-open-plans"
          onClick={() => {
            playPixelSfx('coin');
            onOpenSubscriptions();
          }}
          className="pixel-btn flex items-center justify-between gap-2 rounded-2xl bg-gradient-to-r from-[#FF3E6C] to-[#FF6B8A] p-3.5 text-left text-white sm:p-4"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#11101E] bg-[#FFD147] text-[#11101E]">
              <PixelBolt className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="truncate font-display text-xs font-bold leading-tight sm:text-sm">
                {tr('Тарифы и Stars', 'Plans & Stars')}
              </div>
              <div className="mt-0.5 truncate text-[11px] text-white/90">
                {TIER_SHORT[me.subscriptionTier]} · {me.starsBalance} ⭐
              </div>
            </div>
          </div>
          <span className="hidden shrink-0 text-xs font-bold sm:inline">→</span>
        </button>

        <button
          type="button"
          data-testid="profile-open-numerologist"
          onClick={() => {
            playPixelSfx('tap');
            onOpenNumerologist();
          }}
          className="pixel-btn flex items-center justify-between gap-2 rounded-2xl bg-gradient-to-r from-[#5B21B6] to-[#7C3AED] p-3.5 text-left text-white sm:p-4"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#11101E] bg-[#141226] text-[#FFD147]">
              <PixelCrystalBallIcon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="truncate font-display text-xs font-bold leading-tight sm:text-sm">
                {tr('Нумеролог', 'Numerologist')}
              </div>
              <div className="mt-0.5 truncate text-[11px] text-white/90">
                {tr(`Число ${myLifePath}`, `Path #${myLifePath}`)}
              </div>
            </div>
          </div>
          <span className="hidden shrink-0 text-xs font-bold sm:inline">→</span>
        </button>

        <button
          type="button"
          data-testid="profile-open-ranks"
          onClick={() => {
            playPixelSfx('tap');
            onOpenRanks();
          }}
          className="pixel-btn flex items-center justify-between gap-2 rounded-2xl bg-[#FFFDF8] p-3.5 text-left text-[#1D1A33] dark:bg-[#1B1930] dark:text-white sm:p-4"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#11101E] bg-[#FFD147]/20 text-[#FFD147]">
              <PixelCrown className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="truncate font-display text-xs font-bold leading-tight sm:text-sm">
                {tr('Топ Лайков', 'Top Likes')}
              </div>
              <div className="mt-0.5 truncate text-[11px] text-[#5A557A] dark:text-[#B4AFD6]">
                {getRankName(rank.name, lang)} · {me.likesCount} ♥
              </div>
            </div>
          </div>
          <span className="hidden shrink-0 text-xs font-bold text-[#FFD147] sm:inline">→</span>
        </button>

        <button
          type="button"
          data-testid="profile-open-games"
          onClick={() => {
            playPixelSfx('tap');
            onOpenGames();
          }}
          className="pixel-btn flex items-center justify-between gap-2 rounded-2xl bg-[#FFFDF8] p-3.5 text-left text-[#1D1A33] dark:bg-[#1B1930] dark:text-white sm:p-4"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#11101E] bg-[#2CE8C6]/20 text-[#2CE8C6]">
              <PixelGamepadIcon className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="truncate font-display text-xs font-bold leading-tight sm:text-sm">
                {tr('Аркада и Топ', 'Endless Arcade')}
              </div>
              <div className="mt-0.5 truncate text-[11px] text-[#5A557A] dark:text-[#B4AFD6]">
                {tr(`Колесо: ${stats.wheelSpinsLeft}`, `Wheel: ${stats.wheelSpinsLeft}`)}
              </div>
            </div>
          </div>
          <PixelStar className="hidden h-4 w-4 shrink-0 text-[#FFD147] sm:block" />
        </button>
      </div>

      {/* Main Responsive 2-Column Content */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:gap-7">
        {/* Left: Live Card Preview + Quick Edit Trigger */}
        <div className="space-y-5 lg:col-span-5">
          <div className={`overflow-hidden rounded-3xl bg-[#FFFDF8] dark:bg-[#1B1930] ${activeFrameClass}`}>
            <div className="relative aspect-[4/3.6] w-full">
              <ProfileMedia profile={me} className="h-full w-full" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-[#0D0B1A]/90 via-[#0D0B1A]/40 to-transparent" />
              <button
                type="button"
                onClick={() => {
                  playPixelSfx('tap');
                  setSettingsTab('edit');
                  setSettingsOpen(true);
                }}
                aria-label={tr('Редактировать анкету', 'Edit profile')}
                className="pixel-btn absolute right-3 top-3 inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#141226]/85 px-3 font-pixel text-[11px] font-bold text-white backdrop-blur-md"
              >
                <Pencil className="h-3.5 w-3.5 text-[#FFD147]" />
                <span>{tr('Изменить', 'Edit')}</span>
              </button>

              <div className="absolute inset-x-0 bottom-0 p-4 text-white sm:p-5">
                {me.moodStatus && (
                  <div className="mb-1.5 inline-block rounded-lg border border-white/20 bg-black/55 px-2.5 py-0.5 font-pixel text-[11px] font-bold text-[#2CE8C6]">
                    {getMoodLabel(me.moodStatus, lang)}
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <h2 className="font-display text-2xl font-bold">
                    {me.name}, {me.age}
                  </h2>
                  {me.isVerified && <ShieldCheck className="h-5 w-5 text-[#38BDF8]" />}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-white/85">
                  <span>{getCityLabel(me.city, lang)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num">
                    {me.heightCm} {tr('см', 'cm')}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-num">
                    {me.weightKg} {tr('кг', 'kg')}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{getZodiacLabel(me.zodiac, lang)}</span>
                </div>
              </div>
            </div>

            <div className="space-y-4 p-4 sm:p-5">
              {/* Stats 4-grid */}
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="rounded-xl border-2 border-[#262144]/15 bg-[#FFF6E8] py-2 dark:border-[#3D3669] dark:bg-[#141226]">
                  <div className="font-mono-num text-sm font-bold text-[#FF3E6C]">{stats.likesIn}</div>
                  <div className="text-[10px] font-semibold text-[#5A557A] dark:text-[#B4AFD6]">
                    {tr('Лайки', 'Likes')}
                  </div>
                </div>
                <div className="rounded-xl border-2 border-[#262144]/15 bg-[#FFF6E8] py-2 dark:border-[#3D3669] dark:bg-[#141226]">
                  <div className="font-mono-num text-sm font-bold text-[#2CE8C6]">{stats.matchesCount}</div>
                  <div className="text-[10px] font-semibold text-[#5A557A] dark:text-[#B4AFD6]">
                    {tr('Мэтчи', 'Matches')}
                  </div>
                </div>
                <div className="rounded-xl border-2 border-[#262144]/15 bg-[#FFF6E8] py-2 dark:border-[#3D3669] dark:bg-[#141226]">
                  <div className="font-mono-num text-sm font-bold text-[#FFD147]">
                    {stats.streakDays}
                    {tr('д', 'd')}
                  </div>
                  <div className="text-[10px] font-semibold text-[#5A557A] dark:text-[#B4AFD6]">
                    {tr('Стрик', 'Streak')}
                  </div>
                </div>
                <div className="rounded-xl border-2 border-[#262144]/15 bg-[#FFF6E8] py-2 dark:border-[#3D3669] dark:bg-[#141226]">
                  <div className="font-mono-num text-sm font-bold">{completeness.pct}%</div>
                  <div className="text-[10px] font-semibold text-[#5A557A] dark:text-[#B4AFD6]">
                    {tr('Профиль', 'Profile')}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-pixel font-bold" style={{ color: rank.accent }}>
                  <PixelCrown className="h-4 w-4" />
                  {tr('Ранг', 'Rank')}: {getRankName(rank.name, lang)}
                </span>
                <button
                  type="button"
                  onClick={onOpenSubscriptions}
                  className="font-pixel font-bold text-[#FF3E6C] hover:underline"
                >
                  {tr('Тариф', 'Plan')}: {me.subscriptionTier.toUpperCase()}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Premium Direct-Chat Promo, Frames, Zodiac Calculator, Referral */}
        <div className="space-y-5 lg:col-span-7">
          {/* High-Conversion Premium Direct Chat + Spotlight Banner */}
          {me.subscriptionTier !== 'premium' && (
            <div className="pixel-frame-gold rounded-3xl bg-gradient-to-br from-[#1B1333] via-[#151128] to-[#26163B] p-5 text-white">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="inline-flex items-center gap-1.5 font-pixel text-[11px] font-bold text-[#FFD147]">
                    <PixelCrown className="h-4 w-4" />
                    <span>PREMIUM BLACK · {tr('ПИШИ БЕЗ МЭТЧА', 'MESSAGE WITHOUT MATCHING')}</span>
                  </div>
                  <h2 className="mt-1 font-display text-lg font-bold leading-snug sm:text-xl">
                    {tr(
                      'Пиши любому человеку сразу — без ожидания ответного лайка ⚡',
                      'Direct Message anyone instantly — no mutual like required ⚡'
                    )}
                  </h2>
                  <p className="mt-1 text-xs text-white/75">
                    {tr(
                      'Плюс ×5 показов в Топе Лайков, +50 ⭐ каждый месяц, режим Невидимки и все VIP-подарки.',
                      'Plus ×5 boost in Top Likes, +50 ⭐ monthly bonus, Incognito mode & all VIP gifts.'
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playPixelSfx('coin');
                    onOpenSubscriptions();
                  }}
                  className="pixel-btn h-11 shrink-0 rounded-xl bg-[#FFD147] px-5 font-pixel text-xs font-bold text-[#11101E] whitespace-nowrap"
                >
                  {tr('Открыть VIP ⚡', 'Unlock VIP ⚡')}
                </button>
              </div>
            </div>
          )}

          {/* Unlockable Animated Pixel Card Frames */}
          <div className="pixel-card space-y-3 rounded-3xl bg-[#FFFDF8] p-5 dark:bg-[#1B1930]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-pixel text-xs font-bold text-[#FF3E6C]">
                <PixelSparkle className="h-4 w-4" />
                <span>{tr('Анимированная рамка карточки', 'Animated Profile Card Frame')}</span>
              </div>
              <span className="text-[11px] text-[#5A557A] dark:text-[#B4AFD6]">
                {tr('По тарифу', 'By tier')}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {CARD_FRAMES.map((frame) => {
                const unlocked = canUseTierItem(me.subscriptionTier, frame.minTier);
                const selected = me.cardFrame === frame.id;
                const ft = getFrameText(frame.id, frame.name, frame.desc, lang);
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
                    <span className="mt-2 font-pixel text-xs font-bold">{ft.name}</span>
                    <span className="mt-0.5 text-[10px] text-[#5A557A] dark:text-[#B4AFD6]">
                      {ft.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Two compact utility cards side by side */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            {/* Zodiac Compatibility Mini Tool */}
            <div className="pixel-card space-y-3 rounded-3xl bg-[#FFFDF8] p-5 dark:bg-[#1B1930]">
              <div className="flex items-center gap-2 font-pixel text-xs font-bold text-[#FFD147]">
                <PixelSparkle className="h-4 w-4" />
                <span>{tr('Зодиак-совместимость', 'Zodiac Compatibility')}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-pixel text-xs font-bold whitespace-nowrap">
                  {getZodiacLabel(zodiac, lang)} +
                </span>
                <select
                  aria-label={tr('Знак зодиака партнёра', 'Partner zodiac sign')}
                  value={compatSign}
                  onChange={(e) => setCompatSign(e.target.value)}
                  className="h-10 min-w-0 flex-1 rounded-xl border-2 border-[#262144]/20 bg-[#FFF6E8] px-2.5 text-xs outline-none dark:border-[#3D3669] dark:bg-[#141226]"
                >
                  {ZODIAC_SIGNS.map((s) => (
                    <option key={s} value={s}>
                      {getZodiacLabel(s, lang)}
                    </option>
                  ))}
                </select>
                <span className="font-mono-num text-base font-bold text-[#FF3E6C]">
                  {compatResult.score}%
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[#5A557A] dark:text-[#B4AFD6]">
                {lang === 'en'
                  ? compatResult.score >= 85
                    ? 'Rare magnetic vibe — instant chemistry from the first chat.'
                    : compatResult.score >= 70
                      ? 'Great natural balance — easy rhythm and strong trust.'
                      : 'Opposites attract — intriguing contrast with real sparks.'
                  : compatResult.verdict}
              </p>
            </div>

            {/* Referral Card */}
            <div className="pixel-card space-y-3 rounded-3xl bg-[#FFFDF8] p-5 dark:bg-[#1B1930]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-pixel text-xs font-bold">
                  <Gift className="h-4 w-4 text-[#FF3E6C]" />
                  <span>{tr('Пригласи друга (+10)', 'Invite Friend (+10)')}</span>
                </div>
                <span className="font-mono-num text-xs text-[#5A557A] dark:text-[#B4AFD6]">
                  {tr(`Друзей: ${stats.referrals}`, `Friends: ${stats.referrals}`)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={referralLink}
                  aria-label={tr('Реферальная ссылка', 'Referral link')}
                  className="font-mono-num h-10 min-w-0 flex-1 truncate rounded-xl border-2 border-[#262144]/20 bg-[#FFF6E8] px-3 text-xs dark:border-[#3D3669] dark:bg-[#141226]"
                />
                <button
                  type="button"
                  onClick={handleCopyRef}
                  aria-label={tr('Скопировать ссылку', 'Copy link')}
                  className="pixel-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white dark:bg-[#272446]"
                >
                  {copiedRef ? <Check className="h-4 w-4 text-[#2CE8C6]" /> : <Copy className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
};
