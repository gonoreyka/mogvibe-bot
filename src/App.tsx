import React, { useCallback, useEffect, useState } from 'react';
import { User } from 'lucide-react';
import type {
  BillingCycle,
  BlindMode,
  BlindSessionState,
  MatchItem,
  Profile,
  SubscriptionTier,
  TopicKey,
  UserFilters,
  WheelReward,
} from './types';
import {
  type ExtendedBootstrapResponse,
  activateSubscription,
  buyOneTimeItem,
  claimReferralDemo,
  fetchBootstrap,
  requestBlindReveal,
  respondIncomingLike,
  rewindLastSkip,
  saveFilters,
  saveProfile,
  sendBlindMessage,
  sendSwipe,
  setApiInitData,
  spinDailyWheel,
  startBlindChat,
  voteBlindReveal,
} from './lib/api';
import { initTelegramWebApp } from './lib/telegram';
import { playPixelSfx } from './lib/pixelAudio';
import { PixelFxCanvas } from './components/PixelFxCanvas';
import { PixelHeart, PixelMascot, PixelSkyBackdrop } from './components/PixelArt';
import { LiquidGlassDock, type DockTabKey } from './components/LiquidGlassDock';
import { DailyWheelModal } from './components/DailyWheelModal';
import { DiscoverView } from './components/DiscoverView';
import { BlindChatView } from './components/BlindChatView';
import { LikesMatchesView } from './components/LikesMatchesView';
import { RanksView } from './components/RanksView';
import { SubscriptionsView } from './components/SubscriptionsView';
import { ProfileView } from './components/ProfileView';
import { FilterModal } from './components/FilterModal';
import { MatchModal } from './components/MatchModal';

type TabKey = DockTabKey | 'profile';

export function App() {
  const [tab, setTab] = useState<TabKey>('discover');
  const [likesSubTab, setLikesSubTab] = useState<'likes' | 'matches'>('likes');
  const [data, setData] = useState<ExtendedBootstrapResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const [wheelModalOpen, setWheelModalOpen] = useState(false);
  const [matchedProfile, setMatchedProfile] = useState<Profile | null>(null);
  const [blindSession, setBlindSession] = useState<BlindSessionState | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    if (typeof window !== 'undefined') {
      const saved = window.localStorage.getItem('mogvibe_theme');
      if (saved === 'light' || saved === 'dark') return saved;
    }
    return 'dark';
  });

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    window.localStorage.setItem('mogvibe_theme', theme);
  }, [theme]);

  const loadBootstrap = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchBootstrap();
      setData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось загрузить MogVibe');
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshBootstrapSilent = useCallback(async () => {
    try {
      const res = await fetchBootstrap();
      setData(res);
    } catch {
      // ignore silent refresh error
    }
  }, []);

  useEffect(() => {
    const tg = initTelegramWebApp();
    if (tg.initData) {
      setApiInitData(tg.initData);
    }
    void loadBootstrap();
  }, [loadBootstrap]);

  const handleSelectTopic = async (topic: TopicKey) => {
    if (!data) return;
    try {
      const res = await saveFilters({ ...data.me.filters, topic });
      setData(res.bootstrap);
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Ошибка обновления темы');
    }
  };

  const handleApplyFilters = async (nextFilters: UserFilters) => {
    try {
      const res = await saveFilters(nextFilters);
      setData(res.bootstrap);
      showToast(`Фильтры применены · найдено анкет: ${res.bootstrap.feed.length}`);
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Не удалось применить фильтры');
    }
  };

  const handleSwipe = async (
    targetId: number,
    action: 'like' | 'skip' | 'superlike',
    message?: string
  ) => {
    try {
      const res = await sendSwipe({ targetId, action, message });
      setData(res.bootstrap);
      if (res.matched && res.matchedProfile) {
        setMatchedProfile(res.matchedProfile);
      } else if (action === 'superlike') {
        showToast('Суперлайк отправлен!');
      } else if (message) {
        showToast('Лайк с сообщением отправлен!');
      }
    } catch (e) {
      const err = e as Error & { code?: string };
      showToast(err.message);
      if (err.code === 'SWIPE_LIMIT' || err.code === 'NO_SUPERLIKES') {
        setTab('plans');
      }
    }
  };

  const handleRewind = async () => {
    try {
      const res = await rewindLastSkip();
      setData(res.bootstrap);
      showToast('Прошлая анкета возвращена в ленту!');
    } catch (e) {
      const err = e as Error & { code?: string };
      showToast(err.message);
      if (err.code === 'NO_REWINDS') {
        setTab('plans');
      }
    }
  };

  const handleSpinWheel = async (): Promise<WheelReward | null> => {
    try {
      const res = await spinDailyWheel();
      setData(res.bootstrap);
      showToast(`Выигрыш в Колесе Вайба: ${res.reward.label}!`);
      return res.reward;
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Крутки на сегодня закончились');
      return null;
    }
  };

  const handleRespondIncoming = async (fromId: number, action: 'like' | 'skip') => {
    try {
      const res = await respondIncomingLike(fromId, action);
      setData(res.bootstrap);
      if (res.matched && res.matchedProfile) {
        setMatchedProfile(res.matchedProfile);
      }
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Ошибка обработки симпатии');
    }
  };

  const handleActivatePlan = async (tier: SubscriptionTier, cycle: BillingCycle) => {
    try {
      const res = await activateSubscription(tier, cycle);
      setData(res.bootstrap);
      showToast(
        tier === 'free'
          ? 'Переключено на базовый тариф Free'
          : `Тариф ${tier.toUpperCase()} активирован!`
      );
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Не удалось активировать подписку');
    }
  };

  const handleBuyItem = async (itemId: 'boost_24h' | 'superlikes_5' | 'unlock_likes') => {
    try {
      const res = await buyOneTimeItem(itemId);
      setData(res.bootstrap);
      if (itemId === 'boost_24h') showToast('Буст на 24ч активирован! Анкета в топе.');
      else if (itemId === 'superlikes_5') showToast('+5 Суперлайков зачислено!');
      else {
        showToast('Входящие лайки открыты!');
        setLikesSubTab('likes');
        setTab('likes');
      }
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Ошибка покупки');
    }
  };

  const handleSaveProfile = async (patch: Partial<Profile>) => {
    try {
      const res = await saveProfile(patch);
      setData(res.bootstrap);
      showToast('Анкета обновлена!');
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Не удалось сохранить профиль');
    }
  };

  const handleClaimReferral = async () => {
    try {
      const res = await claimReferralDemo();
      setData(res.bootstrap);
      showToast('Начислено +10 бонусных свайпов за друга!');
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Ошибка начисления бонуса');
    }
  };

  const handleBlindStart = async (
    topic: TopicKey,
    mode: BlindMode,
    excludePartnerId?: number
  ) => {
    const res = await startBlindChat(topic, mode, excludePartnerId);
    setBlindSession(res.session);
  };

  const handleBlindSend = async (sessionId: string, text: string) => {
    const res = await sendBlindMessage(sessionId, text);
    setBlindSession(res.session);
  };

  const handleBlindReveal = async (sessionId: string) => {
    const res = await requestBlindReveal(sessionId);
    setBlindSession(res.session);
    showToast('Анкеты открыты обоюдно!');
  };

  const handleBlindVote = async (sessionId: string, action: 'like' | 'skip') => {
    const res = await voteBlindReveal(sessionId, action);
    setBlindSession(res.session);
    setData(res.bootstrap);
    if (res.matched) {
      showToast('Взаимный лайк! Новый мэтч добавлен в чаты.');
    } else {
      showToast('Анкета пропущена — можно найти нового собеседника.');
    }
  };

  const handleRefreshMatches = (updatedMatches: MatchItem[]) => {
    setData((prev) => (prev ? { ...prev, matches: updatedMatches } : prev));
  };

  const handleRoomMatched = (profile: Profile) => {
    setMatchedProfile(profile);
    void refreshBootstrapSilent();
  };

  if (loading && !data) {
    return (
      <div className="pixel-bg-pattern flex min-h-screen items-center justify-center bg-[#FFF8EE] text-[#1D1A33] dark:bg-[#11101E] dark:text-[#F6F5FF]">
        <div className="flex flex-col items-center text-center">
          <PixelMascot mood="happy" size={64} />
          <div className="font-display mt-3 text-2xl font-bold tracking-tight">MogVibe</div>
          <p className="mt-1 font-pixel text-xs text-[#5A557A] dark:text-[#B4AFD6]">
            Загружаем пиксельную вселенную...
          </p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="pixel-bg-pattern flex min-h-screen items-center justify-center bg-[#FFF8EE] p-6 text-[#1D1A33] dark:bg-[#11101E] dark:text-[#F6F5FF]">
        <div className="pixel-card max-w-sm rounded-3xl bg-[#FFFDF8] p-6 text-center dark:bg-[#1B1930]">
          <PixelMascot mood="mystery" size={56} className="mx-auto" />
          <h1 className="font-display mt-3 text-xl font-bold">Не удалось подключиться</h1>
          <p className="mt-2 text-sm text-[#5A557A] dark:text-[#B4AFD6]">
            {error || 'Проверь соединение и попробуй снова.'}
          </p>
          <button
            type="button"
            onClick={() => void loadBootstrap()}
            className="pixel-btn mt-5 h-11 rounded-xl bg-[#FF3E6C] px-6 font-pixel text-sm font-bold text-white"
          >
            Повторить
          </button>
        </div>
      </div>
    );
  }

  const desktopNavItems: { id: DockTabKey; label: string }[] = [
    { id: 'discover', label: 'Анкеты' },
    { id: 'blind', label: 'Анонимка' },
    { id: 'likes', label: 'Симпатии' },
    { id: 'ranks', label: 'Ранги' },
    { id: 'plans', label: 'Подписки' },
  ];

  return (
    <div className="pixel-bg-pattern relative min-h-screen bg-[#FFF8EE] text-[#1D1A33] transition-colors dark:bg-[#11101E] dark:text-[#F6F5FF]">
      {/* Ambient 2D Pixel Sky Backdrop & Fullscreen 2D Particle Canvas */}
      <PixelSkyBackdrop />
      <PixelFxCanvas />

      {/* Strict 3-Zone Top Bar: Brand — 5 Clean Desktop Links — 1 Profile Action */}
      <header className="sticky top-0 z-30 border-b-2 border-[#262144]/15 bg-[#FFF8EE]/90 backdrop-blur-md dark:border-[#3D3669] dark:bg-[#11101E]/90">
        <div className="mx-auto flex h-[48px] max-w-7xl items-center justify-between gap-6 px-4 lg:h-14 lg:px-8">
          {/* Zone 1: Pixel Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              playPixelSfx('tap');
              setTab('discover');
            }}
            className="inline-flex shrink-0 items-center gap-2 font-display text-xl font-bold tracking-tight text-[#1D1A33] whitespace-nowrap dark:text-white"
          >
            <PixelHeart className="h-5 w-5 text-[#FF3E6C] anim-pixel-heart" />
            <span>MogVibe</span>
          </button>

          {/* Zone 2: 5 Single-Line Nav Links (Desktop) */}
          <nav aria-label="Основная навигация" className="hidden items-center gap-7 lg:flex">
            {desktopNavItems.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    playPixelSfx('tap');
                    setTab(item.id);
                  }}
                  className={`relative py-1 font-pixel text-sm font-bold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-[#FF3E6C]'
                      : 'text-[#5A557A] hover:text-[#1D1A33] dark:text-[#B4AFD6] dark:hover:text-white'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute inset-x-0 -bottom-[17px] h-[3px] bg-[#FF3E6C]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Profile Action */}
          <div className="flex shrink-0 items-center">
            <button
              type="button"
              onClick={() => {
                playPixelSfx('tap');
                setTab('profile');
              }}
              className={`pixel-btn inline-flex h-8 items-center gap-1.5 rounded-xl px-3 font-pixel text-xs font-bold whitespace-nowrap shrink-0 lg:h-9 lg:px-4 ${
                tab === 'profile'
                  ? 'bg-[#FF3E6C] text-white'
                  : 'bg-[#1D1A33] text-white dark:bg-[#FFD147] dark:text-[#11101E]'
              }`}
            >
              <User className="h-3.5 w-3.5" />
              <span>Профиль</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Canvas */}
      <main className="relative z-10">
        {tab === 'discover' && (
          <DiscoverView
            me={data.me}
            feed={data.feed}
            swipesToday={data.stats.swipesToday}
            swipeLimit={data.stats.swipeLimit}
            wheelSpinsLeft={data.stats.wheelSpinsLeft}
            activeTopic={data.me.filters.topic}
            onSelectTopic={(topic) => void handleSelectTopic(topic)}
            onOpenFilters={() => setFilterModalOpen(true)}
            onOpenWheel={() => setWheelModalOpen(true)}
            onSwipe={handleSwipe}
            onRewind={handleRewind}
            onOpenBlind={() => setTab('blind')}
            onOpenSubscriptions={() => setTab('plans')}
            onOpenRanks={() => setTab('ranks')}
            onResetFilters={handleApplyFilters}
          />
        )}

        {tab === 'blind' && (
          <BlindChatView
            myUserId={data.me.userId}
            myTier={data.me.subscriptionTier}
            roomMessagesLeft={data.stats.roomMessagesLeft}
            session={blindSession}
            onStart={handleBlindStart}
            onSendMessage={handleBlindSend}
            onRequestReveal={handleBlindReveal}
            onVote={handleBlindVote}
            onOpenMatches={() => {
              setLikesSubTab('matches');
              setTab('likes');
            }}
            onOpenSubscriptions={() => setTab('plans')}
            onRoomMatched={handleRoomMatched}
            onToast={showToast}
          />
        )}

        {tab === 'likes' && (
          <LikesMatchesView
            myUserId={data.me.userId}
            myTier={data.me.subscriptionTier}
            likesUnlocked={data.likesUnlocked}
            incomingLikes={data.incomingLikes}
            matches={data.matches}
            initialSubTab={likesSubTab}
            onRespondIncoming={handleRespondIncoming}
            onUnlockLikes={() => setTab('plans')}
            onRefreshMatches={handleRefreshMatches}
            onToast={showToast}
          />
        )}

        {tab === 'ranks' && (
          <RanksView
            me={data.me}
            leaderboard={data.leaderboard}
            onQuickLike={async (targetId) => {
              await handleSwipe(targetId, 'like');
            }}
            onOpenSubscriptions={() => setTab('plans')}
          />
        )}

        {tab === 'plans' && (
          <SubscriptionsView
            currentTier={data.me.subscriptionTier}
            onActivatePlan={handleActivatePlan}
            onBuyOneTime={handleBuyItem}
          />
        )}

        {tab === 'profile' && (
          <ProfileView
            me={data.me}
            stats={data.stats}
            theme={theme}
            onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            onSaveProfile={handleSaveProfile}
            onClaimReferral={handleClaimReferral}
            onOpenSubscriptions={() => setTab('plans')}
          />
        )}
      </main>

      {/* Floating iOS 26 Liquid Glass Bottom Dock with Pixel Icons */}
      <LiquidGlassDock
        activeTab={tab}
        incomingCount={data.incomingLikes.length}
        onSelect={(nextTab) => setTab(nextTab)}
      />

      {/* Modals */}
      <FilterModal
        open={filterModalOpen}
        filters={data.me.filters}
        tier={data.me.subscriptionTier}
        onClose={() => setFilterModalOpen(false)}
        onApply={handleApplyFilters}
        onOpenPaywall={() => setTab('plans')}
      />

      <DailyWheelModal
        open={wheelModalOpen}
        spinsLeft={data.stats.wheelSpinsLeft}
        spinsMax={data.stats.wheelSpinsMax}
        tier={data.me.subscriptionTier}
        onClose={() => setWheelModalOpen(false)}
        onSpin={handleSpinWheel}
        onOpenSubscriptions={() => setTab('plans')}
      />

      <MatchModal
        profile={matchedProfile}
        onClose={() => setMatchedProfile(null)}
        onGoChat={() => {
          setMatchedProfile(null);
          setLikesSubTab('matches');
          setTab('likes');
        }}
      />

      {/* Non-blocking pixel feedback toast cleanly above the Liquid Glass dock */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="anim-pixel-pop fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-xl border-2 border-[#11101E] bg-[#1D1A33] px-4 py-2.5 font-pixel text-xs font-bold text-white shadow-[3px_3px_0px_#11101E] dark:border-[#FFD147] dark:bg-[#1B1930] lg:bottom-24"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
