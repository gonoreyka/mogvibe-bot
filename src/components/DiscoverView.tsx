import React, { useEffect, useRef, useState } from 'react';
import {
  Briefcase,
  ChevronDown,
  ChevronUp,
  Lock,
  MapPin,
  MessageCircleHeart,
  Plane,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import type { Profile, TopicKey, UserFilters } from '../types';
import {
  ANON_LIKE_STARS_COST,
  DIRECT_CHAT_STARS_COST,
  GOALS_MAP,
  TOPICS,
  canAccessFeature,
  computeNumerologyCompatibility,
  computeZodiacCompatibility,
  getNextRankProgress,
  getRankByLikes,
} from '../lib/domain';
import {
  getBodyTypeLabel,
  getCityLabel,
  getGoalLabel,
  getHabitLabel,
  getMoodLabel,
  getRankName,
  getTopicLabel,
  getZodiacLabel,
  useI18n,
} from '../lib/i18n';
import { triggerHaptic } from '../lib/telegram';
import { playPixelSfx } from '../lib/pixelAudio';
import { emitPixelBurst } from './PixelFxCanvas';
import {
  PixelCrown,
  PixelCrystalBallIcon,
  PixelGamepadIcon,
  PixelHeart,
  PixelMask,
  PixelMascot,
  PixelNumerologistMascot,
  PixelStar,
} from './PixelArt';
import { ProfileMedia } from './ProfileMedia';

interface DiscoverViewProps {
  me: Profile;
  feed: Profile[];
  swipesToday: number;
  swipeLimit: number;
  wheelSpinsLeft: number;
  activeTopic: TopicKey;
  onSelectTopic: (topic: TopicKey) => void;
  onOpenFilters: () => void;
  onOpenGames: () => void;
  onOpenNumerologist: (partner: Profile | null) => void;
  onSwipe: (
    targetId: number,
    action: 'like' | 'skip' | 'superlike' | 'anon_like',
    message?: string
  ) => Promise<void>;
  onDirectChat: (target: Profile) => Promise<void>;
  onRewind: () => Promise<void>;
  onOpenBlind: () => void;
  onOpenSubscriptions: () => void;
  onOpenRanks: () => void;
  onResetFilters: (next: UserFilters) => Promise<void>;
}

const FRAME_CLASS: Record<string, string> = {
  classic: 'pixel-frame-classic',
  mint: 'pixel-frame-mint',
  holo: 'pixel-frame-holo',
  gold: 'pixel-frame-gold',
};

export const DiscoverView: React.FC<DiscoverViewProps> = ({
  me,
  feed,
  swipesToday,
  swipeLimit,
  wheelSpinsLeft,
  activeTopic,
  onSelectTopic,
  onOpenFilters,
  onOpenGames,
  onOpenNumerologist,
  onSwipe,
  onDirectChat,
  onRewind,
  onOpenBlind,
  onOpenSubscriptions,
  onOpenRanks,
  onResetFilters,
}) => {
  const { lang, tr } = useI18n();
  const [dragX, setDragX] = useState(0);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [exitDir, setExitDir] = useState<'left' | 'right' | 'up' | null>(null);
  const [detailsExpanded, setDetailsExpanded] = useState(false);
  const [complimentOpen, setComplimentOpen] = useState(false);
  const [complimentText, setComplimentText] = useState('');
  const pointerStart = useRef<{ x: number; y: number } | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const current = feed[0] ?? null;
  const nextCard = feed[1] ?? null;

  const myRankProgress = getNextRankProgress(me.likesCount);
  const remainingSwipes = swipeLimit >= 9000 ? null : Math.max(0, swipeLimit - swipesToday);
  const hasDirectUnlimited = canAccessFeature(me.subscriptionTier, 'direct_chat_no_match');

  useEffect(() => {
    setDetailsExpanded(false);
    setComplimentOpen(false);
    setComplimentText('');
    setDragX(0);
    setDragY(0);
    setExitDir(null);
  }, [current?.userId]);

  const handleAction = async (
    action: 'like' | 'skip' | 'superlike' | 'anon_like',
    msg?: string
  ) => {
    if (!current || busy) return;
    setBusy(true);
    const fxAction = action === 'anon_like' ? 'superlike' : action;
    triggerHaptic(action === 'superlike' || action === 'anon_like' ? 'success' : 'light');
    playPixelSfx(fxAction);

    const rect = cardRef.current?.getBoundingClientRect();
    const fxX = rect ? rect.left + rect.width * 0.5 : window.innerWidth * 0.5;
    const fxY = rect ? rect.top + rect.height * 0.45 : window.innerHeight * 0.45;
    emitPixelBurst(fxAction, fxX, fxY, action === 'anon_like' ? '🎭 -10 💎' : undefined);

    setExitDir(action === 'skip' ? 'left' : action === 'superlike' || action === 'anon_like' ? 'up' : 'right');
    await new Promise((r) => setTimeout(r, 175));

    try {
      await onSwipe(current.userId, action, msg);
    } finally {
      setBusy(false);
      setExitDir(null);
      setDragX(0);
      setDragY(0);
    }
  };

  const handleDirectClick = async () => {
    if (!current || busy) return;
    setBusy(true);
    playPixelSfx('coin');
    triggerHaptic('medium');
    try {
      await onDirectChat(current);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (complimentOpen) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!current || busy) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        void handleAction('skip');
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        void handleAction('like');
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        void handleAction('superlike');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [current, busy, complimentOpen]);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    pointerStart.current = { x: e.clientX, y: e.clientY };
    setDragging(true);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging || !pointerStart.current) return;
    setDragX(e.clientX - pointerStart.current.x);
    setDragY((e.clientY - pointerStart.current.y) * 0.25);
  };

  const onPointerUp = () => {
    if (!dragging) return;
    setDragging(false);
    pointerStart.current = null;
    if (dragX > 90) {
      void handleAction('like');
    } else if (dragX < -90) {
      void handleAction('skip');
    } else {
      setDragX(0);
      setDragY(0);
    }
  };

  const activeFiltersCount = [
    me.filters.lookFor !== 'all',
    me.filters.cityOnly,
    me.filters.maxDistanceKm < 250,
    Boolean(me.filters.searchCity),
    me.filters.verifiedOnly,
    me.filters.minAge > 18 || me.filters.maxAge < 40,
    me.filters.minHeight > 145 || me.filters.maxHeight < 215,
    me.filters.minWeight > 40 || me.filters.maxWeight < 130,
    Boolean(me.filters.zodiac),
    Boolean(me.filters.smoking),
    Boolean(me.filters.drinking),
  ].filter(Boolean).length;

  const candidateRank = current ? getRankByLikes(current.likesCount) : null;
  const compat = current ? computeZodiacCompatibility(me.zodiac, current.zodiac) : null;
  const numerologyPreview = current
    ? computeNumerologyCompatibility(me.birthDate, current.birthDate, me.name, current.name)
    : null;
  const hasDeepCompat = canAccessFeature(me.subscriptionTier, 'deep_compatibility');
  const hasNumerologist = canAccessFeature(me.subscriptionTier, 'numerologist_agent');

  const cardTransform =
    exitDir === 'right'
      ? 'translate3d(260px, -24px, 0) rotate(14deg) scale(0.92)'
      : exitDir === 'left'
        ? 'translate3d(-260px, -18px, 0) rotate(-14deg) scale(0.92)'
        : exitDir === 'up'
          ? 'translate3d(0px, -220px, 0) scale(1.04)'
          : `translate3d(${dragX}px, ${dragY}px, 0) rotate(${dragX * 0.04}deg)`;

  return (
    <div className="mx-auto w-full max-w-7xl px-3.5 pb-28 pt-2.5 sm:px-4 lg:px-8 lg:pb-24 lg:pt-5">
      {/* Mobile compact topic scroller (with smooth CSS edge mask!) + Numerologist + Arcade + Filter */}
      <div className="mb-2.5 flex items-center gap-1.5 lg:hidden">
        <div
          data-testid="mobile-topic-scroller"
          className="scroll-fade-x flex flex-1 items-center gap-1.5 overflow-x-auto pb-1 pl-0.5 pr-8"
        >
          {TOPICS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                playPixelSfx('tap');
                onSelectTopic(t.id);
              }}
              className={`min-h-[38px] shrink-0 rounded-xl border-2 px-3 text-xs font-semibold transition-all whitespace-nowrap ${
                activeTopic === t.id
                  ? 'border-[#1D1A33] bg-[#FF3E6C] text-white shadow-[2px_2px_0px_#11101E] dark:border-white/30'
                  : 'border-black/10 bg-white/95 text-[#4E496E] dark:border-[#352F5E] dark:bg-[#1B1930]/95 dark:text-[#C5C0E6]'
              }`}
            >
              {getTopicLabel(t.id, t.label, lang)}
            </button>
          ))}
        </div>
        <button
          type="button"
          data-testid="mobile-open-ranks"
          onClick={() => {
            playPixelSfx('tap');
            onOpenRanks();
          }}
          aria-label={tr('Открыть Топ Лайков', 'Open Top Likes')}
          className="pixel-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#FF3E6C] dark:bg-[#1B1930] dark:text-[#FFD147]"
        >
          <Trophy className="h-4 w-4" />
        </button>
        <button
          type="button"
          data-testid="mobile-open-numerologist"
          onClick={() => {
            playPixelSfx('tap');
            onOpenNumerologist(current);
          }}
          aria-label={tr('Открыть Нумеролога Аркадия', 'Open Numerologist Arkadiy')}
          className="pixel-btn relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2B1D59] text-white"
        >
          <PixelCrystalBallIcon className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => {
            playPixelSfx('tap');
            onOpenGames();
          }}
          aria-label={tr('Открыть мини-игры и Колесо Вайба', 'Open Arcade & Vibe Wheel')}
          className="pixel-btn relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFD147] text-[#1D1A33]"
        >
          <PixelGamepadIcon className="h-5 w-5" />
          {wheelSpinsLeft > 0 && (
            <span className="font-mono-num absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-md border border-[#11101E] bg-[#FF3E6C] text-[10px] font-bold text-white">
              {wheelSpinsLeft}
            </span>
          )}
        </button>
        <button
          type="button"
          data-testid="mobile-open-filters"
          onClick={onOpenFilters}
          aria-label={tr('Открыть фильтры поиска', 'Open search filters')}
          className="pixel-btn relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#1D1A33] dark:bg-[#1B1930] dark:text-white"
        >
          <SlidersHorizontal className="h-4 w-4" />
          {activeFiltersCount > 0 && (
            <span className="font-mono-num absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-md border border-[#11101E] bg-[#FF3E6C] text-[10px] font-bold text-white">
              {activeFiltersCount}
            </span>
          )}
        </button>
      </div>

      {/* Active Distance / City Teleport Indicator Bar */}
      {(me.filters.searchCity || me.filters.maxDistanceKm < 250) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#38BDF8]/35 bg-white/85 px-3.5 py-2 text-xs backdrop-blur-md dark:bg-[#1B1930]/85">
          <div className="flex flex-wrap items-center gap-3 font-semibold">
            {me.filters.searchCity && (
              <span className="inline-flex items-center gap-1 text-[#38BDF8]">
                <Plane className="h-3.5 w-3.5" />
                {tr('Телепорт:', 'Teleport:')} {getCityLabel(me.filters.searchCity, lang)}
              </span>
            )}
            {me.filters.maxDistanceKm < 250 && (
              <span className="inline-flex items-center gap-1 text-[#FF3E6C]">
                <MapPin className="h-3.5 w-3.5" />
                {tr(`Радиус: до ${me.filters.maxDistanceKm} км`, `Radius: up to ${me.filters.maxDistanceKm} km`)}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onOpenFilters}
            className="font-pixel text-[11px] font-bold text-[#FF3E6C] hover:underline"
          >
            {tr('Изменить', 'Edit')}
          </button>
        </div>
      )}

      {/* Main 3-zone desktop / single-column mobile grid */}
      <div className="grid grid-cols-1 gap-7 lg:grid-cols-[264px_minmax(0,440px)_minmax(0,1fr)] lg:items-start">
        {/* LEFT COLUMN (Desktop): Topic Rooms + Daily Wheel + Rank Status */}
        <aside className="hidden space-y-5 lg:block">
          <div className="pixel-card rounded-2xl bg-white p-4 dark:bg-[#1B1930]">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-pixel text-sm font-bold text-[#5A557A] dark:text-[#B4AFD6]">
                {tr('Тематики', 'Topics')}
              </h2>
              <button
                type="button"
                onClick={onOpenFilters}
                className="inline-flex items-center gap-1.5 font-pixel text-xs font-bold text-[#FF3E6C] hover:underline whitespace-nowrap"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                {tr('Фильтры', 'Filters')}
                {activeFiltersCount > 0 ? ` (${activeFiltersCount})` : ''}
              </button>
            </div>
            <div className="space-y-1.5">
              {TOPICS.map((t) => {
                const isActive = activeTopic === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      playPixelSfx('tap');
                      onSelectTopic(t.id);
                    }}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition-colors ${
                      isActive
                        ? 'pixel-btn bg-[#FF3E6C] font-pixel font-bold text-white'
                        : 'font-medium text-[#4E496E] hover:bg-black/[0.04] hover:text-[#1D1A33] dark:text-[#BDB8DD] dark:hover:bg-white/[0.05] dark:hover:text-white'
                    }`}
                  >
                    <span className="truncate">{getTopicLabel(t.id, t.label, lang)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Daily Pixel Wheel + Your Rank */}
          <div className="pixel-card space-y-4 rounded-2xl bg-white p-4 dark:bg-[#1B1930]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <PixelMascot mood="happy" size={34} />
                <div>
                  <div className="text-[11px] font-semibold text-[#5A557A] dark:text-[#B4AFD6]">
                    {tr('Твой ранг', 'Your rank')}
                  </div>
                  <div className="font-pixel text-base font-bold leading-tight">
                    {getRankName(myRankProgress.current.name, lang)}
                  </div>
                </div>
              </div>
              <button
                type="button"
                data-testid="desktop-open-ranks"
                onClick={onOpenRanks}
                className="font-pixel text-xs font-bold text-[#FFD147] hover:underline"
              >
                {tr('Топ Лайков', 'Top Likes')}
              </button>
            </div>

            <div>
              <div className="flex items-baseline justify-between text-xs">
                <span className="font-mono-num font-bold text-[#2CE8C6]">
                  {me.likesCount} {tr('лайков', 'likes')}
                </span>
                {myRankProgress.next && (
                  <span className="text-[#5A557A] dark:text-[#B4AFD6]">
                    {tr(`ещё ${myRankProgress.likesRemaining}`, `${myRankProgress.likesRemaining} more`)}
                  </span>
                )}
              </div>
              <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-md border border-[#1D1A33] bg-black/10 dark:border-[#3D3669] dark:bg-[#11101E]">
                <div
                  className="h-full transition-all duration-300"
                  style={{
                    width: `${myRankProgress.progressPct}%`,
                    backgroundColor: myRankProgress.current.accent,
                  }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-[#5A557A] dark:text-[#B4AFD6]">{tr('Свайпы сегодня', 'Swipes today')}</span>
              <span className="font-mono-num font-bold">
                {remainingSwipes === null ? tr('Безлимит', 'Unlimited') : `${remainingSwipes} / ${swipeLimit}`}
              </span>
            </div>

            <button
              type="button"
              data-testid="discover-open-games"
              onClick={() => {
                playPixelSfx('tap');
                onOpenGames();
              }}
              className="pixel-btn flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#FFD147] font-pixel text-xs font-bold text-[#1D1A33]"
            >
              <PixelGamepadIcon className="h-4 w-4" />
              {tr(`Аркада ∞ и Топ (${wheelSpinsLeft})`, `Endless Arcade (${wheelSpinsLeft})`)}
            </button>

            <button
              type="button"
              data-testid="discover-open-numerologist"
              onClick={() => {
                playPixelSfx('tap');
                onOpenNumerologist(current);
              }}
              className="pixel-btn flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#6D28D9] to-[#A78BFA] font-pixel text-xs font-bold text-white"
            >
              <PixelCrystalBallIcon className="h-4 w-4" />
              {tr('Нумеролог Аркадий', 'Numerologist Arkadiy')}
            </button>

            <button
              type="button"
              onClick={onOpenBlind}
              className="pixel-btn flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#272446] font-pixel text-xs font-bold text-white"
            >
              <PixelMask className="h-4 w-4 text-[#A78BFA]" />
              {tr('Анонимные чаты и комнаты', 'Anon Chats & Rooms')}
            </button>
          </div>
        </aside>

        {/* CENTER STAGE: Interactive 2D Pixel Cartoon Swipe Deck */}
        <section aria-label={tr('Лента анкет', 'Profile cards')} className="mx-auto w-full max-w-[440px]">
          {current ? (
            <div className="space-y-3.5">
              {/* Card Stack Container */}
              <div className="relative aspect-[3/3.92] w-full select-none sm:aspect-[3/3.95]">
                {nextCard && (
                  <div
                    aria-hidden="true"
                    style={{
                      transform: `scale(${0.94 + Math.min(0.05, Math.abs(dragX) / 1400)}) translateY(${Math.max(0, 12 - Math.abs(dragX) * 0.08)}px)`,
                      transition: dragging ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                    className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl border-2 border-[#352F5E] opacity-55"
                  >
                    <ProfileMedia profile={nextCard} className="h-full w-full" />
                  </div>
                )}

                {/* Active Draggable 2D Pixel Card */}
                <div
                  ref={cardRef}
                  key={current.userId}
                  data-testid="active-profile-card"
                  onPointerDown={onPointerDown}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerUp}
                  style={{
                    transform: cardTransform,
                    opacity: exitDir ? 0 : 1,
                    transition: dragging
                      ? 'none'
                      : 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease-out',
                  }}
                  className={`anim-card-enter relative h-full w-full cursor-grab overflow-hidden rounded-2xl bg-[#1B1930] active:cursor-grabbing ${
                    FRAME_CLASS[current.cardFrame] || 'pixel-frame-classic'
                  }`}
                >
                  <ProfileMedia profile={current} className="h-full w-full" />

                  {/* Comic Cartoon Decision Stamps */}
                  {dragX > 36 && (
                    <div
                      className="pointer-events-none absolute left-5 top-14 rounded-xl border-2 border-[#11101E] bg-[#2CE8C6] px-3.5 py-1 font-display text-base font-extrabold text-[#11101E] shadow-[3px_3px_0px_#11101E]"
                      style={{
                        opacity: Math.min(1, dragX / 90),
                        transform: `rotate(-8deg) scale(${Math.min(1.12, 0.85 + dragX / 300)})`,
                      }}
                    >
                      {tr('ЛАЙК ♥', 'LIKE ♥')}
                    </div>
                  )}
                  {dragX < -36 && (
                    <div
                      className="pointer-events-none absolute right-5 top-14 rounded-xl border-2 border-[#11101E] bg-[#FF3E6C] px-3.5 py-1 font-display text-base font-extrabold text-white shadow-[3px_3px_0px_#11101E]"
                      style={{
                        opacity: Math.min(1, Math.abs(dragX) / 90),
                        transform: `rotate(8deg) scale(${Math.min(1.12, 0.85 + Math.abs(dragX) / 300)})`,
                      }}
                    >
                      {tr('СКИП ×', 'SKIP ×')}
                    </div>
                  )}

                  {/* Measured contrast scrim */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[56%] bg-gradient-to-t from-[#0C0B17]/95 via-[#0C0B17]/60 to-transparent" />

                  {/* Top frosted contrast badges */}
                  <div className="absolute inset-x-0 top-0 flex items-center justify-between px-3.5 pt-3.5 text-xs text-white">
                    <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#11101E]/72 px-2.5 py-1 font-semibold backdrop-blur-md">
                      <PixelCrown className="h-3.5 w-3.5 text-[#FFD147]" />
                      <span style={{ color: candidateRank?.accent }}>
                        {candidateRank ? getRankName(candidateRank.name, lang) : ''}
                      </span>
                      <span aria-hidden="true" className="text-white/40">
                        ·
                      </span>
                      <span className="font-mono-num text-white/90">{current.likesCount}</span>
                    </div>
                    {compat && (
                      <div className="rounded-xl border border-[#FFD147]/35 bg-[#11101E]/75 px-2.5 py-1 font-mono-num text-xs font-bold text-[#FFD147] backdrop-blur-md">
                        {tr('Вайб', 'Vibe')} {compat.score}%
                      </div>
                    )}
                  </div>

                  {/* Bottom Card Editorial Overlay */}
                  <div className="absolute inset-x-0 bottom-0 px-4 pb-4 text-white sm:px-5">
                    <div className="flex items-end justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h1 className="font-display truncate text-2xl font-bold tracking-tight sm:text-[26px]">
                            {current.name}, {current.age}
                          </h1>
                          {current.isVerified && (
                            <ShieldCheck
                              className="h-5 w-5 shrink-0 text-[#2CE8C6]"
                              aria-label={tr('Верифицированный профиль', 'Verified profile')}
                            />
                          )}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-white/85">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-[#FF3E6C]" />
                            {getCityLabel(current.city, lang)} · {current.distanceKm} {tr('км', 'km')}
                          </span>
                          <span aria-hidden="true" className="text-white/45">
                            ·
                          </span>
                          <span className="text-[#FFD147]">{getMoodLabel(current.moodStatus, lang)}</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setDetailsExpanded((v) => !v)}
                        aria-expanded={detailsExpanded}
                        aria-label={
                          detailsExpanded
                            ? tr('Свернуть анкету', 'Collapse profile')
                            : tr('Подробнее об анкете', 'Expand profile')
                        }
                        className="pixel-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#1B1930]/85 text-white"
                      >
                        {detailsExpanded ? <ChevronDown className="h-5 w-5" /> : <ChevronUp className="h-5 w-5" />}
                      </button>
                    </div>

                    {/* Clean unboxed physical & lifestyle metadata */}
                    <div className="mt-2 flex flex-wrap items-center gap-x-2 text-xs text-white/80">
                      <span className="font-mono-num">
                        {current.heightCm} {tr('см', 'cm')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">
                        {current.weightKg} {tr('кг', 'kg')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{getZodiacLabel(current.zodiac, lang)}</span>
                      <span aria-hidden="true">·</span>
                      <span>{getHabitLabel(current.smoking, lang)}</span>
                    </div>

                    <p className="mt-1.5 line-clamp-2 text-sm leading-snug text-white/95">
                      {current.bio}
                    </p>
                  </div>
                </div>
              </div>

              {/* Mobile expandable details panel */}
              {detailsExpanded && (
                <div className="pixel-card anim-pixel-pop space-y-3 rounded-2xl bg-white p-4 text-sm dark:bg-[#1B1930]">
                  <div className="flex items-center justify-between">
                    <span className="font-pixel font-bold text-[#FF3E6C]">
                      {getGoalLabel(current.goal, GOALS_MAP[current.goal], lang)}
                    </span>
                    <span className="text-xs text-[#5A557A] dark:text-[#B4AFD6]">
                      {getBodyTypeLabel(current.bodyType, lang)}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-[#383354] dark:text-[#D9D5F2]">
                    {current.bio}
                  </p>
                  <div className="grid grid-cols-2 gap-y-2 border-t border-black/8 pt-3 text-xs dark:border-white/10">
                    <div className="text-[#5A557A] dark:text-[#B4AFD6]">{tr('Занятость', 'Work')}</div>
                    <div className="text-right font-semibold">
                      {current.occupation || tr('Не указано', 'Not listed')}
                    </div>
                    <div className="text-[#5A557A] dark:text-[#B4AFD6]">{tr('Рост и вес', 'Height & weight')}</div>
                    <div className="font-mono-num text-right font-semibold">
                      {current.heightCm} {tr('см', 'cm')} · {current.weightKg} {tr('кг', 'kg')}
                    </div>
                    <div className="text-[#5A557A] dark:text-[#B4AFD6]">{tr('Привычки', 'Habits')}</div>
                    <div className="text-right font-semibold">
                      {getHabitLabel(current.smoking, lang)} · {getHabitLabel(current.drinking, lang)}
                    </div>
                    <div className="text-[#5A557A] dark:text-[#B4AFD6]">{tr('Интересы', 'Interests')}</div>
                    <div className="text-right font-semibold">{current.interests.join(' · ')}</div>
                  </div>
                </div>
              )}

              {/* Compliment input drawer */}
              {complimentOpen && (
                <div className="pixel-card anim-pixel-pop rounded-2xl bg-white p-4 dark:bg-[#1B1930]">
                  <label htmlFor="compliment-input" className="font-pixel mb-2 block text-sm font-bold">
                    {tr(`Лайк с посланием для ${current.name}`, `Like with note for ${current.name}`)}
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="compliment-input"
                      type="text"
                      maxLength={200}
                      placeholder={tr('Напиши фразу, которая точно зацепит...', 'Write an opener that stands out...')}
                      value={complimentText}
                      onChange={(e) => setComplimentText(e.target.value)}
                      className="h-11 flex-1 rounded-xl border-2 border-[#262144]/20 bg-[#FFF8EE] px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#11101E]"
                    />
                    <button
                      type="button"
                      disabled={!complimentText.trim() || busy}
                      onClick={() => void handleAction('like', complimentText.trim())}
                      className="pixel-btn h-11 shrink-0 rounded-xl bg-[#FF3E6C] px-4 font-pixel text-sm font-bold text-white disabled:opacity-50"
                    >
                      {tr('Шлю!', 'Send!')}
                    </button>
                  </div>
                </div>
              )}

              {/* Primary Chunky 2D Pixel Action Bar (5 tactile arcade buttons) */}
              <div className="flex items-center justify-between gap-2 px-0.5">
                <button
                  type="button"
                  onClick={() => {
                    playPixelSfx('tap');
                    void onRewind();
                  }}
                  disabled={busy}
                  aria-label={tr('Вернуть прошлую анкету', 'Rewind last card')}
                  title={tr('Вернуть (Rewind)', 'Rewind')}
                  className="pixel-btn group flex h-12 w-12 items-center justify-center rounded-xl bg-white text-[#5A557A] dark:bg-[#1B1930] dark:text-[#C5C0E6]"
                >
                  <RotateCcw className="h-5 w-5 transition-transform duration-200 group-hover:-rotate-45" />
                </button>

                <button
                  type="button"
                  onClick={() => void handleAction('skip')}
                  disabled={busy}
                  aria-label={tr('Пропустить анкету', 'Skip profile')}
                  title={tr('Пропустить (←)', 'Skip (←)')}
                  className="pixel-btn group flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-[#1D1A33] hover:bg-[#FFF0F3] dark:bg-[#23203D] dark:text-white"
                >
                  <X className="h-6 w-6 transition-transform duration-200 group-hover:scale-110" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playPixelSfx('tap');
                    setComplimentOpen((v) => !v);
                  }}
                  disabled={busy}
                  aria-label={tr('Отправить лайк с сообщением', 'Send like with message')}
                  title={tr('Лайк с сообщением', 'Like with message')}
                  className="pixel-btn group flex h-12 w-12 items-center justify-center rounded-xl bg-[#FFD147] text-[#1D1A33]"
                >
                  <MessageCircleHeart className="h-5 w-5 transition-transform duration-200 group-hover:scale-110" />
                </button>

                <button
                  type="button"
                  onClick={() => void handleAction('superlike')}
                  disabled={busy}
                  aria-label={tr('Поставить суперлайк', 'Send Superlike')}
                  title={tr('Суперлайк (↑)', 'Superlike (↑)')}
                  className="pixel-btn group relative flex h-12 w-12 items-center justify-center rounded-xl bg-[#38BDF8] text-[#11101E]"
                >
                  <PixelStar className="h-5 w-5 transition-transform duration-200 group-hover:rotate-12 group-hover:scale-115" />
                  <span className="font-mono-num absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-md border-2 border-[#11101E] bg-[#FFD147] px-1 text-[10px] font-bold text-[#11101E]">
                    {me.subscriptionTier === 'premium' ? '∞' : me.superlikesLeft}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleAction('like')}
                  disabled={busy}
                  aria-label={tr('Поставить лайк', 'Like profile')}
                  title={tr('Лайк (→)', 'Like (→)')}
                  className="pixel-btn group flex h-14 w-16 items-center justify-center rounded-2xl bg-[#FF3E6C] text-white"
                >
                  <PixelHeart className="anim-pixel-heart h-7 w-7 transition-transform duration-200 group-hover:scale-110" />
                </button>
              </div>

              {/* Dual High-Conversion Monetization Row: 10⭐ Anon Like + Premium Direct Chat without Match */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="anon-like-card-btn"
                  disabled={busy}
                  onClick={() => void handleAction('anon_like')}
                  className="pixel-btn flex min-h-[44px] items-center justify-between gap-1.5 rounded-2xl bg-[#1D1A33] px-3 py-1.5 text-xs font-bold text-white dark:bg-[#231F44]"
                >
                  <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                    <PixelMask className="h-4 w-4 shrink-0 text-[#A78BFA]" />
                    <span className="truncate">{tr('Анонимно', 'Anon Like')}</span>
                  </span>
                  <span className="font-mono-num shrink-0 rounded-lg bg-[#38BDF8] px-1.5 py-0.5 text-[10.5px] font-extrabold text-[#11101E]">
                    {ANON_LIKE_STARS_COST} 💎
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="discover-direct-chat-btn"
                  disabled={busy}
                  onClick={() => void handleDirectClick()}
                  className="pixel-btn flex min-h-[44px] items-center justify-between gap-1.5 rounded-2xl bg-gradient-to-r from-[#FF3E6C] to-[#7C3AED] px-3 py-1.5 text-xs font-bold text-white"
                >
                  <span className="inline-flex min-w-0 items-center gap-1 truncate">
                    <Zap className="h-3.5 w-3.5 shrink-0 text-[#FFD147]" />
                    <span className="truncate">{tr('Написать сразу', 'Direct Chat')}</span>
                  </span>
                  <span className="font-mono-num shrink-0 rounded-lg bg-black/35 px-1.5 py-0.5 text-[10px] font-extrabold text-[#38BDF8]">
                    {hasDirectUnlimited ? 'VIP' : `${DIRECT_CHAT_STARS_COST} 💎`}
                  </span>
                </button>
              </div>
            </div>
          ) : (
            <div className="pixel-card flex flex-col items-center justify-center rounded-2xl bg-white px-6 py-12 text-center dark:bg-[#1B1930]">
              <PixelMascot mood="mystery" size={64} />
              <h2 className="font-display mt-4 text-xl font-bold">
                {tr('Анкеты по фильтрам закончились', 'No more profiles match filters')}
              </h2>
              <p className="mt-2 max-w-xs text-sm text-[#5A557A] dark:text-[#B4AFD6]">
                {tr(
                  'Расширь фильтры поиска или загляни в анонимные комнаты и «Искру»!',
                  'Widen your search filters or jump into Anonymous Rooms & Spark!'
                )}
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() =>
                    void onResetFilters({
                      lookFor: 'all',
                      minAge: 18,
                      maxAge: 45,
                      cityOnly: false,
                      maxDistanceKm: 250,
                      searchCity: '',
                      topic: 'all',
                      minHeight: 140,
                      maxHeight: 220,
                      minWeight: 38,
                      maxWeight: 140,
                      zodiac: '',
                      smoking: '',
                      drinking: '',
                      verifiedOnly: false,
                    })
                  }
                  className="pixel-btn h-11 rounded-xl bg-[#FF3E6C] px-5 font-pixel text-sm font-bold text-white"
                >
                  {tr('Сбросить фильтры', 'Reset filters')}
                </button>
                <button
                  type="button"
                  onClick={onOpenBlind}
                  className="pixel-btn h-11 rounded-xl bg-[#2CE8C6] px-5 font-pixel text-sm font-bold text-[#11101E]"
                >
                  {tr('В Анонимку', 'Open Anon')}
                </button>
              </div>
            </div>
          )}
        </section>

        {/* RIGHT COLUMN (Desktop): Full Pixel Profile Breakdown & Compatibility */}
        <aside className="hidden space-y-5 lg:block">
          {current ? (
            <div className="pixel-card space-y-5 rounded-2xl bg-white p-6 dark:bg-[#1B1930]">
              <div>
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#5A557A] dark:text-[#B4AFD6]">
                  <span>{tr('Карточка персонажа', 'Profile card')}</span>
                  <span className="text-[#2CE8C6]">
                    {getGoalLabel(current.goal, GOALS_MAP[current.goal], lang)}
                  </span>
                </div>
                <h2 className="font-display mt-1 text-2xl font-bold">
                  {current.name}, {current.age}
                </h2>
                <div className="mt-1 flex items-center gap-2 text-xs text-[#5A557A] dark:text-[#B4AFD6]">
                  <Briefcase className="h-3.5 w-3.5 text-[#A78BFA]" />
                  <span>{current.occupation || tr('Свободный график', 'Flexible schedule')}</span>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-[#383354] dark:text-[#DDD9F5]">
                {current.bio}
              </p>

              <div className="divide-y divide-black/8 border-y border-black/8 text-sm dark:divide-white/8 dark:border-white/8">
                <div className="flex items-center justify-between py-2">
                  <span className="text-[#5A557A] dark:text-[#B4AFD6]">{tr('Настроение', 'Mood')}</span>
                  <span className="font-semibold text-[#FF3E6C]">{getMoodLabel(current.moodStatus, lang)}</span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-[#5A557A] dark:text-[#B4AFD6]">{tr('Рост / Вес', 'Height / Weight')}</span>
                  <span className="font-mono-num font-semibold">
                    {current.heightCm} {tr('см', 'cm')} · {current.weightKg} {tr('кг', 'kg')}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-[#5A557A] dark:text-[#B4AFD6]">{tr('Знак зодиака', 'Zodiac')}</span>
                  <span className="font-semibold">{getZodiacLabel(current.zodiac, lang)}</span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-[#5A557A] dark:text-[#B4AFD6]">{tr('Привычки', 'Habits')}</span>
                  <span className="font-semibold">
                    {getHabitLabel(current.smoking, lang)} · {getHabitLabel(current.drinking, lang)}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-[#5A557A] dark:text-[#B4AFD6]">{tr('Интересы', 'Interests')}</span>
                  <span className="text-right font-semibold">{current.interests.join(' · ')}</span>
                </div>
              </div>

              {compat && (
                <div className="space-y-2.5">
                  <div className="flex items-baseline justify-between">
                    <span className="font-pixel text-sm font-bold text-[#5A557A] dark:text-[#B4AFD6]">
                      {tr('Совместимость', 'Compatibility')} ({getZodiacLabel(me.zodiac, lang)} +{' '}
                      {getZodiacLabel(current.zodiac, lang)})
                    </span>
                    <span className="font-pixel text-lg font-bold text-[#FFD147]">
                      {compat.score}%
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#5A557A] dark:text-[#B4AFD6]">
                    {lang === 'en'
                      ? compat.score >= 85
                        ? 'Electric zodiac chemistry — instant spark & natural rhythm.'
                        : compat.score >= 72
                          ? 'Strong curiosity & warm balance — great date energy.'
                          : 'Opposites attract — playful banter & unexpected chemistry.'
                      : compat.verdict}
                  </p>
                  {hasDeepCompat ? (
                    <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                      <div className="rounded-xl border-2 border-[#352F5E] bg-[#141226] p-2 text-white">
                        <div className="font-mono-num text-sm font-bold text-[#FF3E6C]">{compat.emotions}%</div>
                        <div className="text-[11px] text-white/70">{tr('Эмоции', 'Emotions')}</div>
                      </div>
                      <div className="rounded-xl border-2 border-[#352F5E] bg-[#141226] p-2 text-white">
                        <div className="font-mono-num text-sm font-bold text-[#2CE8C6]">{compat.lifestyle}%</div>
                        <div className="text-[11px] text-white/70">{tr('Ритм', 'Lifestyle')}</div>
                      </div>
                      <div className="rounded-xl border-2 border-[#352F5E] bg-[#141226] p-2 text-white">
                        <div className="font-mono-num text-sm font-bold text-[#FFD147]">{compat.chemistry}%</div>
                        <div className="text-[11px] text-white/70">{tr('Химия', 'Chemistry')}</div>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={onOpenSubscriptions}
                      className="font-pixel text-xs font-bold text-[#FF3E6C] hover:underline"
                    >
                      {tr('Открыть 3-шкальный разбор в Premium Black', 'Unlock 3-axis breakdown in Premium Black')}
                    </button>
                  )}
                </div>
              )}

              {/* Pixel Numerologist Arkadiy Card */}
              {numerologyPreview && (
                <div className="rounded-2xl border-2 border-[#A78BFA]/45 bg-gradient-to-br from-[#231942] via-[#1B1930] to-[#141226] p-4 text-white">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <PixelNumerologistMascot casting size={44} />
                      <div>
                        <div className="font-pixel text-[11px] font-bold text-[#A78BFA]">
                          {tr('Нумеролог Аркадий', 'Numerologist Arkadiy')}
                        </div>
                        <div className="font-display text-sm font-bold leading-tight">
                          {tr('Числа', 'Numbers')} {numerologyPreview.myNumber} + {numerologyPreview.partnerNumber}
                        </div>
                      </div>
                    </div>
                    <div className="font-mono-num rounded-xl border border-[#FFD147]/40 bg-black/40 px-2.5 py-1 text-base font-extrabold text-[#FFD147]">
                      {hasNumerologist ? `${numerologyPreview.harmonyScore}%` : '??%'}
                    </div>
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-white/80">
                    {hasNumerologist
                      ? lang === 'en'
                        ? `Pythagorean resonance ${numerologyPreview.harmonyScore}% between Life Paths ${numerologyPreview.myNumber} & ${numerologyPreview.partnerNumber}. Ask Arkadiy for date tips!`
                        : `${numerologyPreview.pairTitle}. ${numerologyPreview.advice}`
                      : tr(
                          'Аркадий уже считал вашу матрицу судьбы и скрытую химию чисел. Открой по подписке Lite+!',
                          'Arkadiy has already computed your destiny matrix & number chemistry. Unlock with Lite+!'
                        )}
                  </p>
                  <button
                    type="button"
                    data-testid="sidebar-open-numerologist"
                    onClick={() => {
                      playPixelSfx('tap');
                      onOpenNumerologist(current);
                    }}
                    className="pixel-btn mt-3 flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#A78BFA] font-pixel text-xs font-bold text-[#11101E]"
                  >
                    {!hasNumerologist && <Lock className="h-3.5 w-3.5" />}
                    <span>
                      {hasNumerologist
                        ? tr('Спросить Нумеролога Аркадия', 'Ask Numerologist Arkadiy')
                        : tr('Открыть разбор с Аркадием', 'Unlock Arkadiy Reading')}
                    </span>
                  </button>
                </div>
              )}

              <div className="text-[11px] text-[#7D789C]">
                {tr('Клавиши: ← Скип · → Лайк · ↑ Суперлайк', 'Keys: ← Skip · → Like · ↑ Superlike')}
              </div>
            </div>
          ) : (
            <div className="pixel-card rounded-2xl bg-white p-6 text-sm text-[#5A557A] dark:bg-[#1B1930] dark:text-[#B4AFD6]">
              {tr(
                'Как только появятся анкеты, здесь откроется подробный пиксель-разбор персонажа и совместимости.',
                'As soon as profiles appear, detailed compatibility and numerology breakdowns will show here.'
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
