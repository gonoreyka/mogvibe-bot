import React, { useCallback, useEffect, useState } from 'react';
import type {
  BillingCycle,
  BlindMode,
  BlindSessionState,
  MatchItem,
  MiniGameId,
  OneTimeProductId,
  PostMoodTheme,
  Profile,
  SubscriptionTier,
  TopicKey,
  UserFilters,
  WheelReward,
} from './types';
import {
  type ExtendedBootstrapResponse,
  claimMiniGameReward,
  createPaymentInvoice,
  createPost,
  fetchBootstrap,
  likePost,
  requestBlindReveal,
  respondDirectRequest,
  respondIncomingLike,
  reviveArcadeGame,
  rewindLastSkip,
  saveFilters,
  saveProfile,
  sendBlindMessage,
  sendSpecialGift,
  sendSwipe,
  setApiInitData,
  spinDailyWheel,
  startBlindChat,
  startDirectChat,
  unboxGift,
  voteBlindReveal,
} from './lib/api';
import { initTelegramWebApp, openTelegramInvoice } from './lib/telegram';
import { useI18n } from './lib/i18n';
import { PixelFxCanvas } from './components/PixelFxCanvas';
import { PixelMascot, PixelSkyBackdrop } from './components/PixelArt';
import { LiquidGlassDock, type DockTabKey } from './components/LiquidGlassDock';
import { DailyWheelModal } from './components/DailyWheelModal';
import { MiniGamesModal } from './components/MiniGamesModal';
import { NumerologistModal } from './components/NumerologistModal';
import { DiscoverView } from './components/DiscoverView';
import { PostsView } from './components/PostsView';
import { BlindChatView } from './components/BlindChatView';
import { LikesMatchesView } from './components/LikesMatchesView';
import { RanksView } from './components/RanksView';
import { SubscriptionsView } from './components/SubscriptionsView';
import { ProfileView } from './components/ProfileView';
import { OnboardingView } from './components/OnboardingView';
import { FilterModal } from './components/FilterModal';
import { MatchModal } from './components/MatchModal';

type TabKey = DockTabKey | 'plans' | 'ranks';

export function App() {
  const { tr } = useI18n();
  const [tab, setTab] = useState<TabKey>('discover');
  const [likesSubTab, setLikesSubTab] = useState<'likes' | 'matches'>('likes');
  const [activeChatPartnerId, setActiveChatPartnerId] = useState<number | null>(null);
  const [data, setData] = useState<ExtendedBootstrapResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterModalOpen, setFilterModalOpen] = useState(false);
  const [wheelModalOpen, setWheelModalOpen] = useState(false);
  const [gamesModalOpen, setGamesModalOpen] = useState(false);
  const [numerologistOpen, setNumerologistOpen] = useState(false);
  const [numerologistPartner, setNumerologistPartner] = useState<Profile | null>(null);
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

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [tab]);

  const loadBootstrap = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchBootstrap();
      setData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load MogVibe');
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
      showToast(e instanceof Error ? e.message : tr('Ошибка обновления темы', 'Failed to update topic'));
    }
  };

  const handleApplyFilters = async (nextFilters: UserFilters) => {
    try {
      const res = await saveFilters(nextFilters);
      setData(res.bootstrap);
      showToast(
        tr(
          `Фильтры применены · найдено анкет: ${res.bootstrap.feed.length}`,
          `Filters applied · ${res.bootstrap.feed.length} profiles found`
        )
      );
    } catch (e) {
      showToast(e instanceof Error ? e.message : tr('Не удалось применить фильтры', 'Failed to apply filters'));
    }
  };

  const handleSwipe = async (
    targetId: number,
    action: 'like' | 'skip' | 'superlike' | 'anon_like',
    message?: string
  ) => {
    try {
      const res = await sendSwipe({ targetId, action, message });
      setData(res.bootstrap);
      if (res.matched && res.matchedProfile) {
        setMatchedProfile(res.matchedProfile);
      } else if (action === 'anon_like') {
        showToast(tr('Анонимный лайк отправлен за 10 💎!', 'Anonymous like sent for 10 💎!'));
      } else if (action === 'superlike') {
        showToast(tr('Суперлайк отправлен!', 'Superlike sent!'));
      } else if (message) {
        showToast(tr('Лайк с сообщением отправлен!', 'Like with message sent!'));
      } else if (action === 'like') {
        showToast(tr('Лайк отправлен! ♥', 'Like sent! ♥'));
      }
    } catch (e) {
      const err = e as Error & { code?: string };
      showToast(err.message);
      if (err.code === 'SWIPE_LIMIT' || err.code === 'NO_SUPERLIKES' || err.code === 'NO_STARS') {
        setTab('plans');
      }
    }
  };

  const handleDirectChat = async (target: Profile) => {
    try {
      const res = await startDirectChat(target.userId);
      setData(res.bootstrap);
      setActiveChatPartnerId(target.userId);
      setLikesSubTab('matches');
      setTab('likes');
      if (res.usedStars > 0) {
        showToast(
          tr(
            `Прямой чат с ${target.name} открыт за ${res.usedStars} 💎!`,
            `Direct chat with ${target.name} opened for ${res.usedStars} 💎!`
          )
        );
      } else {
        showToast(
          tr(
            `⚡ Premium Direct: чат с ${target.name} открыт без мэтча!`,
            `⚡ Premium Direct: chat with ${target.name} opened without waiting!`
          )
        );
      }
    } catch (e) {
      const err = e as Error & { code?: string };
      if (err.code === 'DIRECT_CHAT_PREMIUM_REQUIRED') {
        showToast(
          tr(
            'Прямой чат без мэтча доступен в Premium Black или за 25 💎!',
            'Direct Chat without a match requires Premium Black or 25 💎!'
          )
        );
        setTab('plans');
      } else {
        showToast(err.message || tr('Не удалось открыть прямой чат', 'Could not open direct chat'));
      }
    }
  };

  const handleRespondDirectRequest = async (partnerId: number, action: 'accept' | 'delete') => {
    try {
      const res = await respondDirectRequest(partnerId, action);
      setData(res.bootstrap);
      if (action === 'accept') {
        showToast(
          tr(
            'Запрос принят! Теперь это полноценный мэтч и чат ♥',
            'Request accepted! Full match & chat unlocked ♥'
          )
        );
      } else {
        setActiveChatPartnerId(null);
        showToast(tr('Запрос удалён из чатов', 'Direct request deleted'));
      }
    } catch (e) {
      showToast(e instanceof Error ? e.message : tr('Ошибка обработки запроса', 'Failed to process request'));
    }
  };

  const handleReviveGame = async (): Promise<boolean> => {
    try {
      const res = await reviveArcadeGame();
      setData(res.bootstrap);
      showToast(
        tr('Вторая жизнь активирована (-10 💎)! Продолжай комбо!', 'Second Chance active (-10 💎)! Keep going!')
      );
      return true;
    } catch (e) {
      const err = e as Error & { code?: string };
      showToast(
        err.code === 'NO_STARS'
          ? tr('Нужно 10 💎 для Второй жизни — пополни баланс!', 'Need 10 💎 for Second Chance — top up Diamonds!')
          : err.message
      );
      if (err.code === 'NO_STARS') {
        setGamesModalOpen(false);
        setTab('plans');
      }
      return false;
    }
  };

  const handleCreatePost = async (input: {
    topic: Exclude<TopicKey, 'all'>;
    text: string;
    moodTheme: PostMoodTheme;
  }) => {
    try {
      const res = await createPost(input);
      setData(res.bootstrap);
      showToast(tr('Пост опубликован в ленте!', 'Post published to the feed!'));
    } catch (e) {
      showToast(e instanceof Error ? e.message : tr('Не удалось опубликовать пост', 'Failed to publish post'));
    }
  };

  const handleLikePost = async (postId: string, anonymous: boolean) => {
    try {
      const res = await likePost(postId, anonymous);
      setData(res.bootstrap);
      if (res.matched && res.matchedProfile) {
        setMatchedProfile(res.matchedProfile);
      } else if (anonymous) {
        showToast(tr('Анонимный лайк посту отправлен за 10 💎!', 'Anonymous post like sent for 10 💎!'));
      }
    } catch (e) {
      const err = e as Error & { code?: string };
      showToast(err.message);
      if (err.code === 'NO_STARS') {
        setTab('plans');
      }
    }
  };

  const handleClaimGameReward = async (
    gameId: MiniGameId,
    score: number,
    partnerName?: string
  ): Promise<{ awarded: boolean; rewardLabel: string; isNewRecord?: boolean } | null> => {
    try {
      const res = await claimMiniGameReward(gameId, score, partnerName);
      setData(res.bootstrap);
      if (res.awarded) {
        showToast(
          res.isNewRecord
            ? tr(`Новый рекорд! Награда: ${res.rewardLabel}!`, `New Record! Reward: ${res.rewardLabel}!`)
            : tr(`Награда за игру: ${res.rewardLabel}!`, `Game reward: ${res.rewardLabel}!`)
        );
      } else if (res.isNewRecord) {
        showToast(
          tr(
            `Новый рекорд сохранён в Топе мини-игр (${score} очк.)!`,
            `New record saved to Arcade Top (${score} pts)!`
          )
        );
      }
      return { awarded: res.awarded, rewardLabel: res.rewardLabel, isNewRecord: res.isNewRecord };
    } catch (e) {
      showToast(e instanceof Error ? e.message : tr('Не удалось получить награду', 'Failed to claim reward'));
      return null;
    }
  };

  const handleSendSpecialGift = async (payload: {
    targetUserId: number;
    giftId: string;
    isHidden?: boolean;
    isTgRelay?: boolean;
    note?: string;
  }) => {
    try {
      const res = await sendSpecialGift(payload);
      setData(res.bootstrap);
      if (payload.isTgRelay) {
        showToast(
          payload.isHidden
            ? tr('Тайный Telegram-подарок передан боту на пересылку! 🎁', 'Secret Telegram gift handed to Bot for relay! 🎁')
            : tr('Telegram-подарок отправлен через бота получателю! 🎁', 'Telegram gift relayed to recipient via Bot! 🎁')
        );
      } else if (payload.isHidden) {
        showToast(tr('Тайный сюрприз-бокс отправлен (-10 💎)!', 'Secret mystery box sent (-10 💎)!'));
      } else {
        showToast(tr('Пиксель-подарок отправлен!', 'Pixel gift sent!'));
      }
      return { messages: res.messages, tgRelayDispatched: res.tgRelayDispatched };
    } catch (e) {
      const err = e as Error & { code?: string };
      showToast(err.message);
      if (err.code === 'NO_STARS' || err.code === 'TIER_REQUIRED') {
        setTab('plans');
      }
      return null;
    }
  };

  const handleUnboxGift = async (giftRecordId: string) => {
    try {
      const res = await unboxGift(giftRecordId);
      setData(res.bootstrap);
      showToast(
        tr(
          `Распаковано: ${res.giftName} от ${res.senderRevealed}!`,
          `Unboxed: ${res.giftName} from ${res.senderRevealed}!`
        )
      );
      return { giftName: res.giftName, senderRevealed: res.senderRevealed };
    } catch (e) {
      showToast(e instanceof Error ? e.message : tr('Не удалось распаковать подарок', 'Failed to unbox gift'));
      return null;
    }
  };

  const handleOpenNumerologist = (partner: Profile | null = null) => {
    setNumerologistPartner(partner);
    setNumerologistOpen(true);
  };

  const handleRewind = async () => {
    try {
      const res = await rewindLastSkip();
      setData(res.bootstrap);
      showToast(tr('Прошлая анкета возвращена в ленту!', 'Previous card returned to your deck!'));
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
      showToast(tr(`Выигрыш в Колесе Вайба: ${res.reward.label}!`, `Vibe Wheel win: ${res.reward.label}!`));
      return res.reward;
    } catch (e) {
      showToast(e instanceof Error ? e.message : tr('Крутки на сегодня закончились', 'No spins left today'));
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
      showToast(e instanceof Error ? e.message : tr('Ошибка обработки симпатии', 'Failed to respond'));
    }
  };

  const pollAfterPayment = async () => {
    for (let i = 0; i < 4; i++) {
      await new Promise((r) => setTimeout(r, 800));
      try {
        const fresh = await fetchBootstrap();
        setData(fresh);
      } catch {
        // retry
      }
    }
  };

  const handleActivatePlan = async (tier: SubscriptionTier, cycle: BillingCycle) => {
    if (tier === 'free') {
      showToast(tr('Free — базовый тариф', 'Free is the base tier'));
      return;
    }
    try {
      const { invoiceUrl } = await createPaymentInvoice({ kind: 'sub', id: tier, cycle });
      const status = await openTelegramInvoice(invoiceUrl);
      if (status === 'paid' || status === 'pending') {
        showToast(
          tr(
            `Оплата прошла! Активируем тариф ${tier.toUpperCase()}... ⚡`,
            `Payment received! Activating ${tier.toUpperCase()}... ⚡`
          )
        );
        await pollAfterPayment();
      } else if (status === 'cancelled') {
        showToast(tr('Оплата отменена', 'Payment cancelled'));
      } else {
        showToast(tr('Оплата не прошла', 'Payment failed'));
      }
    } catch (e) {
      showToast(e instanceof Error ? e.message : tr('Не удалось создать счёт Stars', 'Failed to create Stars invoice'));
    }
  };

  const handleBuyItem = async (itemId: OneTimeProductId) => {
    try {
      const { invoiceUrl } = await createPaymentInvoice({ kind: 'item', id: itemId });
      const status = await openTelegramInvoice(invoiceUrl);
      if (status === 'paid' || status === 'pending') {
        showToast(tr('Оплата прошла! Начисляем покупку... ⭐', 'Payment received! Applying purchase... ⭐'));
        await pollAfterPayment();
        if (itemId === 'unlock_likes') {
          setLikesSubTab('likes');
          setTab('likes');
        }
      } else if (status === 'cancelled') {
        showToast(tr('Покупка отменена', 'Purchase cancelled'));
      } else {
        showToast(tr('Оплата не прошла', 'Payment failed'));
      }
    } catch (e) {
      showToast(e instanceof Error ? e.message : tr('Не удалось создать счёт Stars', 'Failed to create Stars invoice'));
    }
  };

  const handleSaveProfile = async (patch: Partial<Profile>) => {
    try {
      const res = await saveProfile(patch);
      setData(res.bootstrap);
      showToast(tr('Анкета обновлена!', 'Profile saved!'));
    } catch (e) {
      showToast(e instanceof Error ? e.message : tr('Не удалось сохранить профиль', 'Failed to save profile'));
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
    showToast(tr('Анкеты открыты обоюдно!', 'Both profiles revealed!'));
  };

  const handleBlindVote = async (sessionId: string, action: 'like' | 'skip') => {
    const res = await voteBlindReveal(sessionId, action);
    setBlindSession(res.session);
    setData(res.bootstrap);
    if (res.matched) {
      showToast(tr('Взаимный лайк! Новый мэтч добавлен в чаты.', 'Mutual like! New match added to Chats.'));
    } else {
      showToast(tr('Анкета пропущена — можно найти нового собеседника.', 'Profile skipped — find your next spark.'));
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
            {tr('Загружаем пиксельную вселенную...', 'Loading the pixel universe...')}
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
          <h1 className="font-display mt-3 text-xl font-bold">
            {tr('Не удалось подключиться', 'Connection failed')}
          </h1>
          <p className="mt-2 text-sm text-[#5A557A] dark:text-[#B4AFD6]">
            {error || tr('Проверь соединение и попробуй снова.', 'Check your connection and try again.')}
          </p>
          <button
            type="button"
            onClick={() => void loadBootstrap()}
            className="pixel-btn mt-5 h-11 rounded-xl bg-[#FF3E6C] px-6 font-pixel text-sm font-bold text-white"
          >
            {tr('Повторить', 'Retry')}
          </button>
        </div>
      </div>
    );
  }

  if (data.needsOnboarding) {
    return (
      <OnboardingView
        me={data.me}
        onComplete={async (patch) => {
          const res = await saveProfile(patch);
          setData(res.bootstrap);
          showToast(tr('Анкета создана! Добро пожаловать ⚡', 'Profile created! Welcome ⚡'));
        }}
      />
    );
  }

  const pendingDirectCount = data.matches.filter(
    (m) => m.isDirectRequest && m.requestStatus === 'pending' && m.directInitiatorId !== data.me.userId
  ).length;

  return (
    <div className="pixel-bg-pattern relative min-h-screen bg-[#FFF8EE] text-[#1D1A33] transition-colors dark:bg-[#11101E] dark:text-[#F6F5FF]">
      {/* Ambient 2D Pixel Sky Backdrop & Fullscreen 2D Particle Canvas */}
      <PixelSkyBackdrop />
      <PixelFxCanvas />

      {/* Main Content Canvas — ZERO top bar, pure floating Liquid Glass bottom navigation */}
      <main className="relative z-10">
        <div key={tab} className="anim-view-enter">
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
              onOpenGames={() => setGamesModalOpen(true)}
              onOpenNumerologist={(partner) => handleOpenNumerologist(partner)}
              onSwipe={handleSwipe}
              onDirectChat={handleDirectChat}
              onRewind={handleRewind}
              onOpenBlind={() => setTab('blind')}
              onOpenSubscriptions={() => setTab('plans')}
              onOpenRanks={() => setTab('ranks')}
              onResetFilters={handleApplyFilters}
            />
          )}

          {tab === 'posts' && (
            <PostsView
              me={data.me}
              posts={data.posts}
              onCreatePost={handleCreatePost}
              onLikePost={handleLikePost}
              onOpenSubscriptions={() => setTab('plans')}
              onOpenGames={() => setGamesModalOpen(true)}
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
              starsBalance={data.me.starsBalance}
              likesUnlocked={data.likesUnlocked}
              incomingLikes={data.incomingLikes}
              matches={data.matches}
              receivedGifts={data.receivedGifts}
              initialSubTab={likesSubTab}
              initialActivePartnerId={activeChatPartnerId}
              onRespondIncoming={handleRespondIncoming}
              onRespondDirectRequest={handleRespondDirectRequest}
              onUnlockLikes={() => setTab('plans')}
              onRefreshMatches={handleRefreshMatches}
              onSendSpecialGift={handleSendSpecialGift}
              onUnboxGift={handleUnboxGift}
              onOpenNumerologist={(partner) => handleOpenNumerologist(partner)}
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
              onDirectChat={handleDirectChat}
              onOpenSubscriptions={() => setTab('plans')}
              onBack={() => setTab('profile')}
            />
          )}

          {tab === 'plans' && (
            <SubscriptionsView
              currentTier={data.me.subscriptionTier}
              starsBalance={data.me.starsBalance}
              onActivatePlan={handleActivatePlan}
              onBuyOneTime={handleBuyItem}
              onBack={() => setTab('profile')}
            />
          )}

          {tab === 'profile' && (
            <ProfileView
              me={data.me}
              stats={data.stats}
              theme={theme}
              onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              onSaveProfile={handleSaveProfile}
              onOpenSubscriptions={() => setTab('plans')}
              onOpenRanks={() => setTab('ranks')}
              onOpenGames={() => setGamesModalOpen(true)}
              onOpenNumerologist={() =>
                handleOpenNumerologist(data.matches[0]?.profile ?? data.feed[0] ?? null)
              }
            />
          )}
        </div>
      </main>

      {/* Floating iOS 26 Liquid Glass Bottom Dock: Посты · Аноним · Анкеты (center) · Чаты · Профиль */}
      <LiquidGlassDock
        activeTab={tab}
        incomingCount={
          data.incomingLikes.length +
          data.receivedGifts.filter((g) => !g.isUnboxed).length +
          pendingDirectCount
        }
        onSelect={(nextTab) => {
          if (nextTab === 'likes') setActiveChatPartnerId(null);
          setTab(nextTab);
        }}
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

      <NumerologistModal
        open={numerologistOpen}
        me={data.me}
        initialPartner={numerologistPartner}
        candidates={[
          ...data.matches.map((m) => m.profile),
          ...data.feed.filter((f) => !data.matches.some((m) => m.profile.userId === f.userId)),
        ]}
        onClose={() => setNumerologistOpen(false)}
        onOpenSubscriptions={() => {
          setNumerologistOpen(false);
          setTab('plans');
        }}
      />

      <MiniGamesModal
        open={gamesModalOpen}
        me={data.me}
        partners={[
          ...data.matches.map((m) => m.profile),
          ...data.feed.filter((f) => !data.matches.some((m) => m.profile.userId === f.userId)),
        ]}
        gameLeaderboard={data.gameLeaderboard}
        gamesRewardsLeft={data.stats.gamesRewardsLeft}
        wheelSpinsLeft={data.stats.wheelSpinsLeft}
        onClose={() => setGamesModalOpen(false)}
        onClaimReward={handleClaimGameReward}
        onReviveGame={handleReviveGame}
        onApplyMoodStatus={(mood) => handleSaveProfile({ moodStatus: mood })}
        onOpenWheel={() => setWheelModalOpen(true)}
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
          if (matchedProfile) setActiveChatPartnerId(matchedProfile.userId);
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
          className="anim-pixel-pop fixed bottom-24 left-1/2 z-50 w-[max-content] max-w-[92vw] -translate-x-1/2 rounded-xl border-2 border-[#11101E] bg-[#1D1A33] px-4 py-2.5 text-center font-pixel text-xs font-bold text-white shadow-[3px_3px_0px_#11101E] dark:border-[#FFD147] dark:bg-[#1B1930] lg:bottom-24"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
