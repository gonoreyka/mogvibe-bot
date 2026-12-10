import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Gift,
  Link2,
  Lock,
  MessageCircle,
  Send,
  ShieldCheck,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type {
  ChatMessage,
  GiftInboxItem,
  IncomingLikeItem,
  MatchItem,
  Profile,
  SubscriptionTier,
} from '../types';
import {
  HIDDEN_GIFT_STARS_COST,
  ICEBREAKERS,
  PIXEL_GIFTS,
  TELEGRAM_STAR_GIFTS,
  canUseTierItem,
  getRankByLikes,
} from '../lib/domain';
import {
  getCityLabel,
  getLocalizedPixelGift,
  getLocalizedTgGiftName,
  getRankName,
  getTopicLabel,
  getZodiacLabel,
  useI18n,
} from '../lib/i18n';
import {
  fetchMatchMessages,
  sendMatchMessage,
  shareMatchContact,
} from '../lib/api';
import { triggerHaptic } from '../lib/telegram';
import { playPixelSfx } from '../lib/pixelAudio';
import { emitPixelBurst } from './PixelFxCanvas';
import {
  PixelCrystalBallIcon,
  PixelDice,
  PixelGiftBoxSprite,
  PixelGiftSprite,
  PixelHeart,
  PixelMask,
  PixelMascot,
  PixelSparkle,
  PixelStar,
} from './PixelArt';
import { ProfileMedia } from './ProfileMedia';

interface LikesMatchesViewProps {
  myUserId: number;
  myTier: SubscriptionTier;
  starsBalance: number;
  likesUnlocked: boolean;
  incomingLikes: IncomingLikeItem[];
  matches: MatchItem[];
  receivedGifts: GiftInboxItem[];
  initialSubTab?: 'likes' | 'matches';
  initialActivePartnerId?: number | null;
  onRespondIncoming: (fromId: number, action: 'like' | 'skip') => Promise<void>;
  onRespondDirectRequest: (partnerId: number, action: 'accept' | 'delete') => Promise<void>;
  onUnlockLikes: () => void;
  onRefreshMatches: (updatedMatches: MatchItem[]) => void;
  onSendSpecialGift: (payload: {
    targetUserId: number;
    giftId: string;
    isHidden?: boolean;
    isTgRelay?: boolean;
    note?: string;
  }) => Promise<{ messages?: ChatMessage[]; tgRelayDispatched: boolean } | null>;
  onUnboxGift: (giftRecordId: string) => Promise<{ giftName: string; senderRevealed: string } | null>;
  onOpenNumerologist: (partner: Profile | null) => void;
  onToast: (msg: string) => void;
}

const FRAME_CLASS: Record<string, string> = {
  classic: 'pixel-frame-classic',
  mint: 'pixel-frame-mint',
  holo: 'pixel-frame-holo',
  gold: 'pixel-frame-gold',
};

const TIER_LABEL: Record<SubscriptionTier, string> = {
  free: 'Free',
  lite: 'Lite',
  plus: 'Plus',
  premium: 'VIP',
};

const ICEBREAKERS_EN = [
  'What is the most spontaneous thing you did this year?',
  'Ideal Friday night: rooftop drinks or a cozy movie marathon?',
  'Which track is stuck on repeat in your headphones right now?',
  'If we met in one hour — where would we go first?',
  'Coffee walk in the morning or late-night city drive?',
];

export const LikesMatchesView: React.FC<LikesMatchesViewProps> = ({
  myUserId,
  myTier,
  starsBalance,
  likesUnlocked,
  incomingLikes,
  matches,
  receivedGifts,
  initialSubTab = 'likes',
  initialActivePartnerId = null,
  onRespondIncoming,
  onRespondDirectRequest,
  onUnlockLikes,
  onRefreshMatches,
  onSendSpecialGift,
  onUnboxGift,
  onOpenNumerologist,
  onToast,
}) => {
  const { lang, tr } = useI18n();
  const [subTab, setSubTab] = useState<'likes' | 'matches'>(initialSubTab);
  const [activePartnerId, setActivePartnerId] = useState<number | null>(
    initialActivePartnerId ?? matches[0]?.profile.userId ?? null
  );
  // On mobile (<1024px), start on matches list unless explicitly navigated to a specific chat
  const [mobileChatOpen, setMobileChatOpen] = useState<boolean>(Boolean(initialActivePartnerId));
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [requestActionBusy, setRequestActionBusy] = useState(false);
  const [giftsOpen, setGiftsOpen] = useState(false);
  const [giftMode, setGiftMode] = useState<'pixel' | 'tg'>('pixel');
  const [hideSender, setHideSender] = useState(false);
  const [giftNote, setGiftNote] = useState('');
  const [sendingGiftId, setSendingGiftId] = useState<string | null>(null);
  const [unboxingId, setUnboxingId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    if (initialActivePartnerId) {
      setActivePartnerId(initialActivePartnerId);
      setSubTab('matches');
      setMobileChatOpen(true);
    }
  }, [initialActivePartnerId]);

  const activeMatch = matches.find((m) => m.profile.userId === activePartnerId) ?? null;

  useEffect(() => {
    if (!activeMatch && matches.length > 0 && subTab === 'matches') {
      setActivePartnerId(matches[0].profile.userId);
    } else if (matches.length === 0) {
      setActivePartnerId(null);
      setMobileChatOpen(false);
    }
  }, [matches, activeMatch, subTab]);

  useEffect(() => {
    if (!activePartnerId || subTab !== 'matches') return;
    let alive = true;
    fetchMatchMessages(activePartnerId)
      .then((res) => {
        if (alive) setMessages(res.messages);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [activePartnerId, subTab]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, activePartnerId]);

  const handleSend = async (e?: React.FormEvent, preset?: string) => {
    e?.preventDefault();
    const text = (preset ?? draft).trim();
    if (!text || !activePartnerId || sending) return;
    setDraft('');
    setSending(true);
    playPixelSfx('pop');
    triggerHaptic('light');
    try {
      const res = await sendMatchMessage(activePartnerId, text);
      setMessages(res.messages);
      onRefreshMatches(res.bootstrap.matches);
    } finally {
      setSending(false);
    }
  };

  const handleSendGift = async (giftId: string, isTgRelay: boolean) => {
    if (!activePartnerId || sendingGiftId) return;
    if (!isTgRelay) {
      const gift = PIXEL_GIFTS.find((g) => g.id === giftId);
      if (!gift) return;
      if (!canUseTierItem(myTier, gift.minTier)) {
        playPixelSfx('skip');
        onToast(
          tr(
            `Подарок «${gift.name}» открывается на тарифе ${TIER_LABEL[gift.minTier]}`,
            `Gift unlocks on ${TIER_LABEL[gift.minTier]} plan`
          )
        );
        onUnlockLikes();
        return;
      }
    }
    setSendingGiftId(giftId);
    try {
      const res = await onSendSpecialGift({
        targetUserId: activePartnerId,
        giftId,
        isHidden: hideSender,
        isTgRelay,
        note: giftNote.trim() || undefined,
      });
      if (res) {
        if (res.messages) setMessages(res.messages);
        setGiftsOpen(false);
        setGiftNote('');
        const label = isTgRelay
          ? getLocalizedTgGiftName(
              giftId,
              TELEGRAM_STAR_GIFTS.find((g) => g.id === giftId)?.name || 'Telegram Gift',
              lang
            )
          : PIXEL_GIFTS.find((g) => g.id === giftId)?.name || 'Gift';
        playPixelSfx(isTgRelay ? 'match' : 'coin');
        triggerHaptic('success');
        emitPixelBurst(
          isTgRelay ? 'match' : 'gift',
          window.innerWidth * 0.55,
          window.innerHeight * 0.45,
          hideSender ? `🎁 ${label}` : label
        );
      }
    } finally {
      setSendingGiftId(null);
    }
  };

  const handleUnbox = async (giftRecordId: string, e?: React.MouseEvent<HTMLButtonElement>) => {
    if (unboxingId) return;
    setUnboxingId(giftRecordId);
    const rect = e?.currentTarget.getBoundingClientRect();
    try {
      const res = await onUnboxGift(giftRecordId);
      if (res) {
        playPixelSfx('levelup');
        triggerHaptic('success');
        emitPixelBurst(
          'match',
          rect ? rect.left + rect.width / 2 : window.innerWidth * 0.5,
          rect ? rect.top : window.innerHeight * 0.35,
          `🎁 ${res.giftName}!`
        );
        if (activePartnerId && subTab === 'matches') {
          fetchMatchMessages(activePartnerId)
            .then((r) => setMessages(r.messages))
            .catch(() => {});
        }
      }
    } finally {
      setUnboxingId(null);
    }
  };

  const handleShare = async () => {
    if (!activePartnerId) return;
    playPixelSfx('coin');
    triggerHaptic('success');
    const res = await shareMatchContact(activePartnerId);
    onRefreshMatches(res.bootstrap.matches);
    emitPixelBurst('like', window.innerWidth * 0.5, window.innerHeight * 0.3, 'Telegram!');
  };

  const handleDirectDecision = async (action: 'accept' | 'delete') => {
    if (!activeMatch || requestActionBusy) return;
    setRequestActionBusy(true);
    try {
      playPixelSfx(action === 'accept' ? 'match' : 'skip');
      triggerHaptic(action === 'accept' ? 'success' : 'light');
      await onRespondDirectRequest(activeMatch.profile.userId, action);
      if (action === 'delete') {
        setMobileChatOpen(false);
        setActivePartnerId(null);
      } else {
        fetchMatchMessages(activeMatch.profile.userId)
          .then((r) => setMessages(r.messages))
          .catch(() => {});
      }
    } finally {
      setRequestActionBusy(false);
    }
  };

  const isMobileFullChat = subTab === 'matches' && mobileChatOpen && Boolean(activeMatch);
  const pendingDirectRequestsCount = matches.filter(
    (m) => m.isDirectRequest && m.requestStatus === 'pending' && m.directInitiatorId !== myUserId
  ).length;

  return (
    <div
      className={`mx-auto w-full max-w-6xl px-3 sm:px-4 lg:px-8 ${
        isMobileFullChat ? 'pb-24 pt-2.5 lg:pb-24 lg:pt-6' : 'pb-28 pt-3 lg:pb-24 lg:pt-6'
      }`}
    >
      {/* Header & Perfectly Balanced 50/50 Segmented Toggle (Hidden on mobile when inside an active chat thread) */}
      <div
        className={`mb-4 flex-col gap-3.5 sm:mb-5 lg:flex lg:flex-row lg:items-center lg:justify-between ${
          isMobileFullChat ? 'hidden' : 'flex'
        }`}
      >
        <div className="flex items-center gap-3">
          <PixelMascot mood="love" size={42} />
          <div className="min-w-0">
            <h1 className="truncate font-display text-xl font-bold leading-tight sm:text-3xl">
              {tr('Симпатии и чаты', 'Likes & Chats')}
            </h1>
            <p className="mt-0.5 truncate text-xs text-[#5A557A] dark:text-[#B4AFD6] sm:text-sm">
              {tr(
                'Входящие лайки, прямые запросы и пиксель-подарки',
                'Incoming likes, direct requests & pixel gifts'
              )}
            </p>
          </div>
        </div>

        {/* Even 50/50 Segmented Control */}
        <div
          data-testid="chats-segmented-tabs"
          className="grid w-full grid-cols-2 gap-1.5 rounded-2xl border-2 border-[#262144]/20 bg-white/85 p-1 shadow-[3px_3px_0px_rgba(17,16,30,0.2)] dark:border-[#3D3669] dark:bg-[#1B1930] lg:w-auto lg:min-w-[360px]"
        >
          <button
            type="button"
            data-testid="chats-subtab-likes"
            onClick={() => {
              playPixelSfx('tap');
              setSubTab('likes');
              setMobileChatOpen(false);
            }}
            className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-3 font-pixel text-xs font-bold transition-colors whitespace-nowrap ${
              subTab === 'likes'
                ? 'bg-[#FF3E6C] text-white shadow-[2px_2px_0px_#11101E]'
                : 'text-[#5A557A] hover:text-[#1D1A33] dark:text-[#B4AFD6] dark:hover:text-white'
            }`}
          >
            <span>{tr('Кто лайкнул', 'Liked You')}</span>
            <span className="font-mono-num rounded-md bg-black/15 px-1.5 py-0.5 text-[10px]">
              {incomingLikes.length}
            </span>
          </button>
          <button
            type="button"
            data-testid="chats-subtab-matches"
            onClick={() => {
              playPixelSfx('tap');
              setSubTab('matches');
            }}
            className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl px-3 font-pixel text-xs font-bold transition-colors whitespace-nowrap ${
              subTab === 'matches'
                ? 'bg-[#FF3E6C] text-white shadow-[2px_2px_0px_#11101E]'
                : 'text-[#5A557A] hover:text-[#1D1A33] dark:text-[#B4AFD6] dark:hover:text-white'
            }`}
          >
            <span>{tr('Мэтчи и чаты', 'Matches & Chats')}</span>
            <span className="font-mono-num rounded-md bg-black/15 px-1.5 py-0.5 text-[10px]">
              {matches.length}
            </span>
          </button>
        </div>
      </div>

      {/* Received Hidden Mystery Gifts & Telegram Star Gifts Banner (Hidden on mobile inside active chat) */}
      {receivedGifts.length > 0 && (
        <div
          data-testid="received-gifts-banner"
          className={`pixel-card mb-4 space-y-2.5 rounded-3xl border-[#FFD147]/40 bg-gradient-to-r from-[#231942] via-[#1B1930] to-[#17223B] p-3.5 text-white sm:mb-5 sm:p-4 ${
            isMobileFullChat ? 'hidden lg:block' : 'block'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-pixel text-xs font-bold text-[#FFD147]">
              <Gift className="h-4 w-4 shrink-0" />
              <span>
                {tr('Подарки и тайные сюрпризы', 'Gifts & Mystery Surprises')} (
                {receivedGifts.filter((g) => !g.isUnboxed).length} {tr('новых', 'new')})
              </span>
            </div>
            <span className="hidden text-[11px] text-white/70 sm:inline">
              {tr('Нажми, чтобы распаковать и узнать отправителя', 'Tap to unbox and reveal sender')}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {receivedGifts.slice(0, 3).map((gift) => (
              <div
                key={gift.id}
                data-testid={`gift-inbox-${gift.id}`}
                className="flex items-center justify-between gap-3 rounded-2xl border-2 border-white/15 bg-white/5 p-2.5 sm:p-3"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-[#FFD147]/40 bg-[#141226]">
                    {!gift.isUnboxed ? (
                      <PixelGiftBoxSprite wobbling className="h-7 w-7" />
                    ) : gift.isTgRelay ? (
                      <span className="text-xl" aria-hidden="true">
                        {TELEGRAM_STAR_GIFTS.find((t) => t.id === gift.giftId)?.emoji || '🎁'}
                      </span>
                    ) : (
                      <PixelGiftSprite giftId={gift.giftId} className="h-7 w-7" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate font-pixel text-xs font-bold text-[#FFD147]">
                      {!gift.isUnboxed
                        ? tr('Тайный сюрприз-бокс!', 'Mystery Surprise Box!')
                        : getLocalizedTgGiftName(gift.giftId, gift.giftName, lang)}
                    </div>
                    <div className="truncate text-[11px] text-white/80">
                      {!gift.isUnboxed
                        ? gift.isTgRelay
                          ? tr('Telegram-подарок от ???', 'Telegram Gift from ???')
                          : tr('От тайного поклонника', 'From secret admirer')
                        : `${tr('От', 'From')}: ${gift.senderName}`}
                    </div>
                  </div>
                </div>

                {!gift.isUnboxed ? (
                  <button
                    type="button"
                    data-testid={`unbox-gift-${gift.id}`}
                    disabled={unboxingId === gift.id}
                    onClick={(e) => void handleUnbox(gift.id, e)}
                    className="pixel-btn h-9 shrink-0 rounded-xl bg-[#FFD147] px-3 font-pixel text-[11px] font-bold text-[#11101E] whitespace-nowrap"
                  >
                    {unboxingId === gift.id ? '...' : tr('Открыть', 'Open')}
                  </button>
                ) : (
                  <span className="shrink-0 rounded-lg bg-[#2CE8C6]/20 px-2 py-1 font-pixel text-[10px] font-bold text-[#2CE8C6]">
                    {tr('Открыт', 'Opened')}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'likes' ? (
        <div className="space-y-5">
          {!likesUnlocked && incomingLikes.length > 0 && (
            <div className="pixel-card flex flex-col items-start justify-between gap-4 rounded-3xl bg-[#FFFDF8] p-4 dark:bg-[#1B1930] sm:flex-row sm:items-center sm:p-5">
              <div className="flex items-start gap-3">
                <Lock className="mt-0.5 h-5 w-5 shrink-0 text-[#FFD147]" />
                <div>
                  <h2 className="font-display text-base font-bold sm:text-lg">
                    {tr(
                      `Тебя уже лайкнули ${incomingLikes.length} человек`,
                      `${incomingLikes.length} people already liked you`
                    )}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#5A557A] dark:text-[#B4AFD6]">
                    {tr(
                      'Сними пиксель-блюр с тарифом Lite (99 ₽) или разовым открытием за 15 ⭐.',
                      'Unblur every admirer with Lite or a quick 15 ⭐ unlock.'
                    )}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onUnlockLikes}
                className="pixel-btn h-11 w-full shrink-0 rounded-xl bg-[#FFD147] px-5 font-pixel text-xs font-bold text-[#11101E] sm:w-auto whitespace-nowrap"
              >
                {tr('Открыть симпатии', 'Reveal Likes')}
              </button>
            </div>
          )}

          {incomingLikes.length === 0 ? (
            <div className="pixel-card rounded-3xl bg-[#FFFDF8] p-10 text-center dark:bg-[#1B1930]">
              <PixelMascot mood="happy" size={52} className="mx-auto" />
              <h2 className="font-display mt-3 text-xl font-bold">
                {tr('Входящие симпатии обработаны', 'All caught up!')}
              </h2>
              <p className="mx-auto mt-1.5 max-w-sm text-sm text-[#5A557A] dark:text-[#B4AFD6]">
                {tr(
                  'Запусти «Буст 24ч» или крути «Колесо Вайба», чтобы собрать новые лайки.',
                  'Activate a 24h Spotlight Boost or spin the Daily Wheel for new likes.'
                )}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {incomingLikes.map((item) => {
                const rank = getRankByLikes(item.profile.likesCount);
                const frameClass = FRAME_CLASS[item.profile.cardFrame] || 'pixel-frame-classic';
                const hideIdentity = Boolean(item.isAnonymous) || !likesUnlocked;
                return (
                  <article
                    key={item.profile.userId}
                    className={`overflow-hidden rounded-3xl bg-[#FFFDF8] dark:bg-[#1B1930] ${frameClass}`}
                  >
                    <div className="relative aspect-[4/4.2] w-full overflow-hidden">
                      {item.isAnonymous ? (
                        <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#21153B] via-[#17132B] to-[#0D1E2E] p-6 text-center text-white">
                          <div className="flex h-20 w-20 items-center justify-center rounded-2xl border-2 border-[#A78BFA] bg-[#141226] shadow-[3px_3px_0px_#11101E]">
                            <PixelMascot mood="mystery" size={56} />
                          </div>
                          <div className="mt-3 font-pixel text-sm font-bold text-[#FFD147]">
                            {tr('Тайный поклонник', 'Secret Admirer')}
                          </div>
                          <p className="mt-1 text-xs text-white/80">
                            {getCityLabel(item.profile.city, lang)} · {getZodiacLabel(item.profile.zodiac, lang)}
                          </p>
                        </div>
                      ) : (
                        <ProfileMedia
                          profile={item.profile}
                          blurred={!likesUnlocked}
                          className="h-full w-full"
                        />
                      )}
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-[#0D0B1A]/90 via-[#0D0B1A]/35 to-transparent" />

                      <div className="absolute left-3 right-3 top-3 flex items-center justify-between gap-2">
                        {item.isAnonymous ? (
                          <span className="inline-flex items-center gap-1 rounded-lg border-2 border-[#11101E] bg-[#A78BFA] px-2.5 py-1 font-pixel text-[11px] font-bold text-[#11101E]">
                            <PixelMask className="h-3.5 w-3.5" />
                            {tr('Анонимно · 10 ⭐', 'Anon · 10 ⭐')}
                          </span>
                        ) : item.isSuperlike ? (
                          <span className="inline-flex items-center gap-1 rounded-lg border-2 border-[#11101E] bg-[#38BDF8] px-2.5 py-1 font-pixel text-[11px] font-bold text-[#11101E]">
                            <PixelStar className="h-3.5 w-3.5" />
                            {tr('Суперлайк', 'Superlike')}
                          </span>
                        ) : (
                          <span className="rounded-lg bg-black/50 px-2 py-0.5 text-[11px] font-semibold text-white">
                            {getTopicLabel(item.profile.topic, item.profile.topic, lang)}
                          </span>
                        )}
                      </div>

                      <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                        <div className="flex items-center gap-1.5">
                          <h3 className="font-display text-xl font-bold">
                            {item.isAnonymous
                              ? tr('Кто-то рядом, ???', 'Someone nearby, ???')
                              : hideIdentity
                                ? `${item.profile.name.slice(0, 1)}***, ${item.profile.age}`
                                : `${item.profile.name}, ${item.profile.age}`}
                          </h3>
                          {item.profile.isVerified && !item.isAnonymous && (
                            <ShieldCheck className="h-4 w-4 text-[#38BDF8]" />
                          )}
                        </div>
                        <div className="mt-0.5 text-xs text-white/85">
                          {getCityLabel(item.profile.city, lang)} · {getRankName(rank.name, lang)} ·{' '}
                          {item.profile.heightCm} {tr('см', 'cm')}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3 p-4">
                      {item.message && (
                        <p className="rounded-xl border border-[#262144]/15 bg-[#FFF6E8] px-3 py-2 text-xs italic text-[#383354] dark:border-[#3D3669] dark:bg-[#141226] dark:text-[#DDD9F5]">
                          «{item.message}»
                        </p>
                      )}

                      {likesUnlocked || item.isAnonymous ? (
                        <div className="grid grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            disabled={busyId === item.profile.userId}
                            onClick={async () => {
                              setBusyId(item.profile.userId);
                              playPixelSfx('skip');
                              try {
                                await onRespondIncoming(item.profile.userId, 'skip');
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="pixel-btn inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-white font-pixel text-xs font-bold text-[#1D1A33] dark:bg-[#272446] dark:text-white"
                          >
                            <X className="h-4 w-4" />
                            {tr('Скрыть', 'Skip')}
                          </button>
                          <button
                            type="button"
                            disabled={busyId === item.profile.userId}
                            onClick={async () => {
                              setBusyId(item.profile.userId);
                              playPixelSfx('match');
                              try {
                                await onRespondIncoming(item.profile.userId, 'like');
                                setSubTab('matches');
                                setActivePartnerId(item.profile.userId);
                                setMobileChatOpen(true);
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="pixel-btn inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#FF3E6C] font-pixel text-xs font-bold text-white"
                          >
                            <PixelHeart className="h-4 w-4" />
                            {tr('Взаимно', 'Match')}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={onUnlockLikes}
                          className="pixel-btn h-11 w-full rounded-xl bg-[#FFD147] font-pixel text-xs font-bold text-[#11101E]"
                        >
                          {tr('Открыть с Lite (99 ₽)', 'Unlock with Lite')}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* MATCHES & DIRECT CHAT — Clean Responsive Master-Detail */
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[310px_minmax(0,1fr)] lg:gap-5">
          {/* Matches List */}
          <div
            data-testid="matches-list-panel"
            className={`pixel-card overflow-hidden rounded-3xl bg-[#FFFDF8] dark:bg-[#1B1930] ${
              mobileChatOpen && activeMatch ? 'hidden lg:block' : 'block'
            }`}
          >
            <div className="flex items-center justify-between border-b-2 border-[#262144]/15 px-4 py-3 font-pixel text-xs font-bold text-[#5A557A] dark:border-[#3D3669] dark:text-[#B4AFD6]">
              <span>
                {tr('Твои мэтчи и чаты', 'Your Matches & Chats')} ({matches.length})
              </span>
              {pendingDirectRequestsCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-md bg-[#FFD147]/20 px-2 py-0.5 text-[10px] text-[#FFD147]">
                  <Zap className="h-3 w-3" />
                  {pendingDirectRequestsCount} {tr('прямых', 'direct')}
                </span>
              )}
            </div>

            {matches.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#5A557A] dark:text-[#B4AFD6]">
                {tr(
                  'Пока чатов нет — свайпай анкеты, лайкай в Топе или пиши напрямую с Premium ⚡',
                  'No chats yet — swipe cards, like in Top Likes, or send a Premium Direct Chat ⚡'
                )}
              </div>
            ) : (
              <div className="divide-y-2 divide-[#262144]/10 dark:divide-[#3D3669]/60">
                {matches.map((m) => {
                  const selected = m.profile.userId === activePartnerId;
                  const isPendingIncoming =
                    m.isDirectRequest &&
                    m.requestStatus === 'pending' &&
                    m.directInitiatorId !== myUserId;
                  const sourceLabel =
                    m.source === 'direct'
                      ? tr('⚡ Прямой', '⚡ Direct')
                      : m.source === 'blind'
                        ? tr('Искра', 'Spark')
                        : m.source === 'room'
                          ? tr('Комната', 'Room')
                          : m.source === 'post'
                            ? tr('Пост', 'Post')
                            : tr('Лента', 'Feed');

                  return (
                    <button
                      key={m.matchId}
                      type="button"
                      data-testid={`match-row-${m.profile.userId}`}
                      onClick={() => {
                        playPixelSfx('tap');
                        setActivePartnerId(m.profile.userId);
                        setMobileChatOpen(true);
                        setGiftsOpen(false);
                      }}
                      className={`flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors ${
                        selected
                          ? 'bg-[#FF3E6C]/12 dark:bg-[#FF3E6C]/20'
                          : isPendingIncoming
                            ? 'bg-[#FFD147]/8 hover:bg-[#FFD147]/14'
                            : 'hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="relative shrink-0">
                        <ProfileMedia
                          profile={m.profile}
                          compact
                          className="h-12 w-12 rounded-xl border-2 border-[#11101E]"
                        />
                        {isPendingIncoming && (
                          <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-md border border-[#11101E] bg-[#FFD147] text-[#11101E]">
                            <Zap className="h-3 w-3" />
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-pixel text-sm font-bold">
                            {m.profile.name}, {m.profile.age}
                          </span>
                          <span
                            className={`shrink-0 font-pixel text-[10px] font-bold ${
                              m.source === 'direct' ? 'text-[#FFD147]' : 'text-[#A78BFA]'
                            }`}
                          >
                            {sourceLabel}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-[#5A557A] dark:text-[#B4AFD6]">
                          {m.lastMessage || tr('Напиши первое сообщение...', 'Send the first message...')}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Active Chat Thread — Full-Viewport Fit on Mobile (Zero Clipping, Zero Dock Overlap!) */}
          <div
            data-testid="active-chat-panel"
            className={`pixel-card flex h-[calc(100dvh-108px)] flex-col overflow-hidden rounded-3xl bg-[#FFFDF8] dark:bg-[#1B1930] lg:h-[620px] ${
              mobileChatOpen && activeMatch ? 'flex' : 'hidden lg:flex'
            }`}
          >
            {activeMatch ? (
              <>
                {/* Crisp Non-Squeezing Chat Header */}
                <div className="flex shrink-0 items-center justify-between gap-2 border-b-2 border-[#262144]/15 px-3 py-3 dark:border-[#3D3669] sm:px-5">
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <button
                      type="button"
                      data-testid="mobile-chat-back"
                      onClick={() => {
                        playPixelSfx('tap');
                        setMobileChatOpen(false);
                      }}
                      aria-label={tr('Назад к списку чатов', 'Back to chats list')}
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#262144]/20 bg-white text-[#1D1A33] dark:border-[#3D3669] dark:bg-[#272446] dark:text-white lg:hidden"
                    >
                      <ArrowLeft className="h-5 w-5" />
                    </button>
                    <ProfileMedia
                      profile={activeMatch.profile}
                      compact
                      className="h-10 w-10 shrink-0 rounded-xl border-2 border-[#11101E]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-pixel text-sm font-bold leading-tight">
                        {activeMatch.profile.name}, {activeMatch.profile.age}
                      </div>
                      <div className="truncate text-[11px] text-[#5A557A] dark:text-[#B4AFD6]">
                        {getCityLabel(activeMatch.profile.city, lang)} ·{' '}
                        {getZodiacLabel(activeMatch.profile.zodiac, lang)}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        playPixelSfx('tap');
                        onOpenNumerologist(activeMatch.profile);
                      }}
                      aria-label={tr('Нумеролог Аркадий', 'Numerologist Arkadiy')}
                      title={tr('Нумеролог Аркадий', 'Numerologist Arkadiy')}
                      className="pixel-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2B1D59] text-white"
                    >
                      <PixelCrystalBallIcon className="h-5 w-5" />
                    </button>

                    {activeMatch.bothShared ? (
                      <a
                        href={`https://t.me/${activeMatch.profile.username}`}
                        target="_blank"
                        rel="noreferrer"
                        className="pixel-btn inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#2CE8C6] px-2.5 font-pixel text-xs font-bold text-[#11101E] sm:px-3.5 whitespace-nowrap"
                      >
                        <Check className="h-3.5 w-3.5 shrink-0" />
                        <span className="max-w-[90px] truncate sm:max-w-none">
                          @{activeMatch.profile.username}
                        </span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleShare()}
                        aria-label={tr('Открыть Telegram', 'Open Telegram')}
                        className="pixel-btn inline-flex h-10 w-10 items-center justify-center gap-1.5 rounded-xl bg-white font-pixel text-xs font-bold text-[#1D1A33] dark:bg-[#272446] dark:text-white sm:w-auto sm:px-3.5 whitespace-nowrap"
                      >
                        <Link2 className="h-4 w-4 shrink-0 text-[#FF3E6C]" />
                        <span className="hidden sm:inline">{tr('Открыть Telegram', 'Telegram')}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Premium Direct Chat Request Decision Banner */}
                {activeMatch.isDirectRequest && activeMatch.requestStatus === 'pending' && (
                  <div
                    data-testid="direct-request-banner"
                    className="shrink-0 border-b-2 border-[#FFD147]/40 bg-gradient-to-r from-[#281A45] to-[#1A1636] px-3.5 py-3 text-white sm:px-5"
                  >
                    {activeMatch.directInitiatorId !== myUserId ? (
                      <div className="space-y-2.5">
                        <div className="flex items-start gap-2">
                          <Zap className="mt-0.5 h-4 w-4 shrink-0 text-[#FFD147]" />
                          <div className="text-xs leading-snug">
                            <span className="font-bold text-[#FFD147]">
                              {tr('Прямой чат без мэтча (Premium)', 'Direct Chat Request (Premium)')}:
                            </span>{' '}
                            {tr(
                              `${activeMatch.profile.name} написал(а) тебе напрямую. Продолжить общение или удалить?`,
                              `${activeMatch.profile.name} messaged you directly without a match. Accept or delete?`
                            )}
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            data-testid="direct-request-accept"
                            disabled={requestActionBusy}
                            onClick={() => void handleDirectDecision('accept')}
                            className="pixel-btn inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#2CE8C6] px-3 font-pixel text-xs font-bold text-[#11101E]"
                          >
                            <Check className="h-4 w-4" />
                            <span>{tr('Продолжить', 'Accept')}</span>
                          </button>
                          <button
                            type="button"
                            data-testid="direct-request-delete"
                            disabled={requestActionBusy}
                            onClick={() => void handleDirectDecision('delete')}
                            className="pixel-btn inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#FF3E6C]/25 px-3 font-pixel text-xs font-bold text-[#FF8CA8] hover:bg-[#FF3E6C] hover:text-white"
                          >
                            <Trash2 className="h-4 w-4" />
                            <span>{tr('Удалить', 'Delete')}</span>
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 text-xs text-white/90">
                        <Zap className="h-4 w-4 shrink-0 text-[#FFD147]" />
                        <span>
                          {tr(
                            `Прямой чат отправлен — ${activeMatch.profile.name} увидит твоё сообщение и решит, продолжить ли.`,
                            `Direct chat sent — ${activeMatch.profile.name} will see your message and choose to accept or delete.`
                          )}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* Scrollable Message Stream */}
                <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-3.5 py-3.5 sm:px-5 sm:py-4">
                  {messages.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center px-4 text-center text-sm text-[#5A557A] dark:text-[#B4AFD6]">
                      <MessageCircle className="mb-2 h-7 w-7 opacity-50" />
                      <p>
                        {tr(
                          'Напиши первое сообщение, кинь ледокол или отправь яркий подарок!',
                          'Send your first message, roll an icebreaker, or send a pixel gift!'
                        )}
                      </p>
                    </div>
                  ) : (
                    messages.map((msg) => {
                      if (msg.isSystem) {
                        return (
                          <div key={msg.id} className="flex justify-center py-1">
                            <span className="max-w-[90%] rounded-xl bg-black/5 px-3 py-1.5 text-center text-[11px] font-medium text-[#5A557A] dark:bg-white/5 dark:text-[#B4AFD6]">
                              {msg.text}
                            </span>
                          </div>
                        );
                      }

                      const isMine = msg.senderId === myUserId;
                      const pixelGift = msg.giftId
                        ? PIXEL_GIFTS.find((g) => g.id === msg.giftId)
                        : null;
                      const tgGift = msg.giftId
                        ? TELEGRAM_STAR_GIFTS.find((g) => g.id === msg.giftId)
                        : null;

                      if (pixelGift || tgGift || msg.isHiddenGift) {
                        const isSealedBox = Boolean(
                          msg.isHiddenGift && !msg.isUnboxed && !isMine && msg.giftRecordId
                        );
                        const locPix = pixelGift
                          ? getLocalizedPixelGift(pixelGift.id, pixelGift.name, pixelGift.tagline, lang)
                          : null;
                        return (
                          <div
                            key={msg.id}
                            className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                          >
                            <div className="anim-pixel-pop max-w-[85%] rounded-2xl border-2 border-[#FFD147] bg-[#141226] p-3 text-white shadow-[3px_3px_0px_#11101E] sm:max-w-[290px]">
                              <div className="flex items-center gap-3">
                                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-white/15 bg-white/10">
                                  {isSealedBox ? (
                                    <PixelGiftBoxSprite wobbling className="h-7 w-7" />
                                  ) : tgGift ? (
                                    <span className="text-2xl" aria-hidden="true">
                                      {tgGift.emoji}
                                    </span>
                                  ) : pixelGift ? (
                                    <PixelGiftSprite
                                      giftId={pixelGift.id}
                                      className="anim-pixel-bob h-7 w-7"
                                    />
                                  ) : (
                                    <PixelGiftBoxSprite wobbling={false} className="h-7 w-7" />
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="font-pixel text-[10px] font-bold text-[#FFD147]">
                                    {msg.isTgRelay
                                      ? tr('TELEGRAM-ПОДАРОК', 'TELEGRAM STAR GIFT')
                                      : msg.isHiddenGift
                                        ? tr('ТАЙНЫЙ СЮРПРИЗ', 'MYSTERY SURPRISE')
                                        : tr('ПИКСЕЛЬ-ПОДАРОК', 'PIXEL GIFT')}
                                  </div>
                                  <div className="truncate font-pixel text-sm font-bold">
                                    {isSealedBox
                                      ? tr('Скрытый подарок!', 'Hidden Gift!')
                                      : tgGift
                                        ? getLocalizedTgGiftName(tgGift.id, tgGift.name, lang)
                                        : locPix?.name || tr('Сюрприз', 'Surprise')}
                                  </div>
                                  <div className="text-[11px] text-[#2CE8C6]">
                                    {isSealedBox
                                      ? tr('Нажми, чтобы распаковать', 'Tap to unbox')
                                      : tgGift
                                        ? `⭐ ${tgGift.stars} Stars · +${tgGift.likesBoost} ♥`
                                        : pixelGift
                                          ? `+${pixelGift.likesBoost} ♥ · ${locPix?.tagline}`
                                          : msg.text}
                                  </div>
                                </div>
                              </div>
                              {isSealedBox && msg.giftRecordId && (
                                <button
                                  type="button"
                                  onClick={(e) => void handleUnbox(msg.giftRecordId!, e)}
                                  className="pixel-btn mt-2.5 h-8 w-full rounded-xl bg-[#FFD147] font-pixel text-xs font-bold text-[#11101E]"
                                >
                                  {tr('Распаковать сюрприз!', 'Unbox Surprise!')}
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div
                          key={msg.id}
                          className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`max-w-[82%] break-words rounded-2xl border-2 px-3.5 py-2.5 text-[13.5px] leading-relaxed shadow-[2px_2px_0px_rgba(17,16,30,0.3)] sm:max-w-[74%] ${
                              isMine
                                ? 'rounded-br-sm border-[#11101E] bg-[#FF3E6C] text-white'
                                : 'rounded-bl-sm border-[#262144]/15 bg-[#FFF6E8] text-[#1D1A33] dark:border-[#3D3669] dark:bg-[#272446] dark:text-[#F6F5FF]'
                            }`}
                          >
                            {msg.text}
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={endRef} />
                </div>

                {/* Compact Gift Drawer (Scrollable on small screens so it never breaks layout) */}
                {giftsOpen && (
                  <div
                    data-testid="gift-drawer"
                    className="max-h-[260px] shrink-0 space-y-2.5 overflow-y-auto border-t-2 border-[#262144]/15 bg-[#FFF6E8] p-3 dark:border-[#3D3669] dark:bg-[#141226]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="grid flex-1 grid-cols-2 gap-1 rounded-xl border-2 border-[#262144]/15 bg-white/80 p-0.5 dark:border-[#3D3669] dark:bg-[#1B1930]">
                        <button
                          type="button"
                          onClick={() => {
                            playPixelSfx('tap');
                            setGiftMode('pixel');
                          }}
                          className={`rounded-lg px-2 py-1.5 font-pixel text-[11px] font-bold transition-colors ${
                            giftMode === 'pixel'
                              ? 'bg-[#FF3E6C] text-white'
                              : 'text-[#5A557A] dark:text-[#B4AFD6]'
                          }`}
                        >
                          {tr('Пиксель', 'Pixel')}
                        </button>
                        <button
                          type="button"
                          data-testid="gift-tab-tg-relay"
                          onClick={() => {
                            playPixelSfx('tap');
                            setGiftMode('tg');
                          }}
                          className={`rounded-lg px-2 py-1.5 font-pixel text-[11px] font-bold transition-colors ${
                            giftMode === 'tg'
                              ? 'bg-[#38BDF8] text-[#11101E]'
                              : 'text-[#5A557A] dark:text-[#B4AFD6]'
                          }`}
                        >
                          {tr('TG-подарки 🎁', 'TG Gifts 🎁')}
                        </button>
                      </div>

                      <span className="font-mono-num shrink-0 text-[11px] font-bold text-[#FFD147]">
                        {starsBalance} ⭐
                      </span>
                      <button
                        type="button"
                        onClick={() => setGiftsOpen(false)}
                        aria-label={tr('Закрыть подарки', 'Close gifts')}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-black/10 text-current dark:bg-white/10"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    {/* Hidden Mystery Box Toggle + Note */}
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <button
                        type="button"
                        data-testid="toggle-hidden-gift"
                        onClick={() => {
                          playPixelSfx('tap');
                          setHideSender((v) => !v);
                        }}
                        className={`inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border-2 px-3 font-pixel text-[11px] font-bold transition-colors ${
                          hideSender
                            ? 'border-[#11101E] bg-[#A78BFA] text-[#11101E]'
                            : 'border-[#262144]/15 bg-white text-[#5A557A] dark:border-[#3D3669] dark:bg-[#1B1930] dark:text-[#B4AFD6]'
                        }`}
                      >
                        <PixelMask className="h-3.5 w-3.5" />
                        <span>
                          {tr('Скрытый сюрприз', 'Secret Surprise')} (+{HIDDEN_GIFT_STARS_COST} ⭐)
                        </span>
                      </button>
                      <input
                        type="text"
                        maxLength={80}
                        value={giftNote}
                        onChange={(e) => setGiftNote(e.target.value)}
                        placeholder={tr('Подпись к подарку...', 'Optional gift note...')}
                        className="h-9 min-w-0 flex-1 rounded-xl border-2 border-[#262144]/15 bg-white px-3 text-xs outline-none focus:border-[#FFD147] dark:border-[#3D3669] dark:bg-[#1B1930]"
                      />
                    </div>

                    {giftMode === 'pixel' ? (
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {PIXEL_GIFTS.map((gift) => {
                          const unlocked = canUseTierItem(myTier, gift.minTier);
                          const loc = getLocalizedPixelGift(gift.id, gift.name, gift.tagline, lang);
                          return (
                            <button
                              key={gift.id}
                              type="button"
                              disabled={sendingGiftId === gift.id}
                              onClick={() => void handleSendGift(gift.id, false)}
                              className={`relative flex flex-col items-center rounded-xl border-2 p-2 text-center transition-transform active:scale-95 ${
                                unlocked
                                  ? 'border-[#262144]/15 bg-white hover:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#1B1930]'
                                  : 'border-[#262144]/10 bg-white/60 opacity-70 dark:border-[#3D3669]/50 dark:bg-[#1B1930]/60'
                              }`}
                            >
                              {!unlocked && (
                                <Lock className="absolute right-1.5 top-1.5 h-3 w-3 text-[#FFD147]" />
                              )}
                              <PixelGiftSprite giftId={gift.id} className="h-7 w-7" />
                              <span className="mt-1 truncate w-full font-pixel text-[11px] font-bold">
                                {loc.name}
                              </span>
                              <span className="text-[10px] font-semibold text-[#5A557A] dark:text-[#B4AFD6]">
                                +{gift.likesBoost} ♥ · {TIER_LABEL[gift.minTier]}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {TELEGRAM_STAR_GIFTS.map((tgGift) => {
                          const totalStars = tgGift.stars + (hideSender ? HIDDEN_GIFT_STARS_COST : 0);
                          return (
                            <button
                              key={tgGift.id}
                              type="button"
                              data-testid={`send-tg-gift-${tgGift.id}`}
                              disabled={sendingGiftId === tgGift.id}
                              onClick={() => void handleSendGift(tgGift.id, true)}
                              className="flex flex-col items-center rounded-xl border-2 border-[#38BDF8]/40 bg-white p-2 text-center transition-transform hover:border-[#FFD147] active:scale-95 dark:bg-[#1B1930]"
                            >
                              <span className="text-xl leading-none" aria-hidden="true">
                                {tgGift.emoji}
                              </span>
                              <span className="mt-1 w-full truncate font-pixel text-[11px] font-bold">
                                {getLocalizedTgGiftName(tgGift.id, tgGift.name, lang)}
                              </span>
                              <span className="font-mono-num text-[10px] font-bold text-[#FFD147]">
                                {totalStars} ⭐ · +{tgGift.likesBoost} ♥
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Crisp Edge-to-Edge Mobile Composer Bar */}
                <form
                  onSubmit={(e) => void handleSend(e)}
                  className="flex shrink-0 items-center gap-1.5 border-t-2 border-[#262144]/15 bg-[#FFFDF8] p-2.5 dark:border-[#3D3669] dark:bg-[#1B1930] sm:gap-2 sm:p-3.5"
                >
                  <button
                    type="button"
                    data-testid="chat-open-gifts-btn"
                    onClick={() => {
                      playPixelSfx('tap');
                      setGiftsOpen((v) => !v);
                    }}
                    aria-label={tr('Отправить подарок', 'Send a gift')}
                    title={tr('Пиксель-подарки и TG Stars', 'Pixel & TG Star gifts')}
                    className={`pixel-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      giftsOpen
                        ? 'bg-[#FFD147] text-[#11101E]'
                        : 'bg-white text-[#FF3E6C] dark:bg-[#272446]'
                    }`}
                  >
                    <Gift className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const pool = lang === 'en' ? ICEBREAKERS_EN : ICEBREAKERS;
                      const ice = pool[Math.floor(Math.random() * pool.length)];
                      void handleSend(undefined, ice);
                    }}
                    aria-label={tr('Случайный ледокол', 'Random icebreaker')}
                    title={tr('Случайный ледокол', 'Random icebreaker')}
                    className="pixel-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#A78BFA] dark:bg-[#272446]"
                  >
                    <PixelDice className="h-4 w-4" />
                  </button>
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={tr(
                      `Написать ${activeMatch.profile.name}...`,
                      `Message ${activeMatch.profile.name}...`
                    )}
                    className="h-10 min-w-0 flex-1 rounded-xl border-2 border-[#262144]/20 bg-[#FFF6E8] px-3 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
                  />
                  <button
                    type="submit"
                    disabled={!draft.trim() || sending}
                    aria-label={tr('Отправить', 'Send')}
                    className="pixel-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FF3E6C] text-white disabled:opacity-40"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </form>
              </>
            ) : (
              <div className="flex h-full flex-col items-center justify-center p-8 text-center text-sm text-[#5A557A] dark:text-[#B4AFD6]">
                <PixelMascot mood="love" size={48} className="mb-3" />
                {tr(
                  'Выбери чат слева, чтобы начать общение или подарить пиксель-сюрприз.',
                  'Pick a chat on the left to start messaging or send a pixel surprise.'
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
