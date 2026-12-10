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
  X,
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
  onRespondIncoming: (fromId: number, action: 'like' | 'skip') => Promise<void>;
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

export const LikesMatchesView: React.FC<LikesMatchesViewProps> = ({
  myUserId,
  myTier,
  starsBalance,
  likesUnlocked,
  incomingLikes,
  matches,
  receivedGifts,
  initialSubTab = 'likes',
  onRespondIncoming,
  onUnlockLikes,
  onRefreshMatches,
  onSendSpecialGift,
  onUnboxGift,
  onOpenNumerologist,
  onToast,
}) => {
  const [subTab, setSubTab] = useState<'likes' | 'matches'>(initialSubTab);
  const [activePartnerId, setActivePartnerId] = useState<number | null>(
    matches[0]?.profile.userId ?? null
  );
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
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

  const activeMatch = matches.find((m) => m.profile.userId === activePartnerId) ?? null;

  useEffect(() => {
    if (!activePartnerId && matches.length > 0 && subTab === 'matches') {
      setActivePartnerId(matches[0].profile.userId);
    }
  }, [matches, activePartnerId, subTab]);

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
  }, [messages.length]);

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
        onToast(`Подарок «${gift.name}» открывается на тарифе ${TIER_LABEL[gift.minTier]}`);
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
          ? TELEGRAM_STAR_GIFTS.find((g) => g.id === giftId)?.name || 'Telegram-подарок'
          : PIXEL_GIFTS.find((g) => g.id === giftId)?.name || 'Подарок';
        playPixelSfx(isTgRelay ? 'match' : 'coin');
        triggerHaptic('success');
        emitPixelBurst(
          isTgRelay ? 'match' : 'gift',
          window.innerWidth * 0.55,
          window.innerHeight * 0.45,
          hideSender ? `🎁 Тайный: ${label}` : label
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
    emitPixelBurst('like', window.innerWidth * 0.5, window.innerHeight * 0.3, 'Telegram открыт!');
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-28 pt-4 lg:px-8 lg:pb-24 lg:pt-6">
      {/* Header & Pixel Segmented Toggle */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <PixelMascot mood="love" size={44} />
          <div>
            <h1 className="font-display text-2xl font-bold leading-tight sm:text-3xl">
              Симпатии и чаты
            </h1>
            <p className="mt-0.5 text-sm text-[#5A557A] dark:text-[#B4AFD6]">
              Входящие лайки, взаимные мэтчи и 2D пиксель-подарки
            </p>
          </div>
        </div>

        <div className="inline-flex rounded-2xl border-2 border-[#262144]/20 bg-white/80 p-1 shadow-[3px_3px_0px_rgba(17,16,30,0.2)] dark:border-[#3D3669] dark:bg-[#1B1930]">
          <button
            type="button"
            onClick={() => {
              playPixelSfx('tap');
              setSubTab('likes');
            }}
            className={`min-h-[40px] rounded-xl px-4 font-pixel text-xs font-bold transition-colors whitespace-nowrap ${
              subTab === 'likes'
                ? 'bg-[#FF3E6C] text-white shadow-[2px_2px_0px_#11101E]'
                : 'text-[#5A557A] hover:text-[#1D1A33] dark:text-[#B4AFD6] dark:hover:text-white'
            }`}
          >
            Кто лайкнул ({incomingLikes.length})
          </button>
          <button
            type="button"
            onClick={() => {
              playPixelSfx('tap');
              setSubTab('matches');
            }}
            className={`min-h-[40px] rounded-xl px-4 font-pixel text-xs font-bold transition-colors whitespace-nowrap ${
              subTab === 'matches'
                ? 'bg-[#2CE8C6] text-[#11101E] shadow-[2px_2px_0px_#11101E]'
                : 'text-[#5A557A] hover:text-[#1D1A33] dark:text-[#B4AFD6] dark:hover:text-white'
            }`}
          >
            Мэтчи и чаты ({matches.length})
          </button>
        </div>
      </div>

      {/* Received Mystery & Telegram Gifts Inbox Banner */}
      {receivedGifts.length > 0 && (
        <section
          data-testid="received-gifts-section"
          className="mb-6 rounded-3xl border-2 border-[#FFD147]/50 bg-gradient-to-r from-[#241A46] via-[#1B1930] to-[#1D2542] p-4 text-white shadow-[4px_4px_0px_rgba(17,16,30,0.45)]"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-pixel text-xs font-bold text-[#FFD147]">
              <Gift className="h-4 w-4" />
              <span>
                Твои подарки и тайные сюрпризы ({receivedGifts.filter((g) => !g.isUnboxed).length} не открыто)
              </span>
            </div>
            <span className="text-[11px] text-white/70">
              Нажми на коробку, чтобы распаковать и узнать отправителя
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {receivedGifts.slice(0, 3).map((gift) => (
              <div
                key={gift.id}
                data-testid={`gift-inbox-${gift.id}`}
                className="flex items-center justify-between gap-3 rounded-2xl border-2 border-white/15 bg-white/5 p-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-2 border-[#FFD147]/40 bg-[#141226]">
                    {!gift.isUnboxed ? (
                      <PixelGiftBoxSprite wobbling className="h-8 w-8" />
                    ) : gift.isTgRelay ? (
                      <span className="text-xl" aria-hidden="true">
                        {TELEGRAM_STAR_GIFTS.find((t) => t.id === gift.giftId)?.emoji || '🎁'}
                      </span>
                    ) : (
                      <PixelGiftSprite giftId={gift.giftId} className="h-8 w-8" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate font-pixel text-xs font-bold text-[#FFD147]">
                      {!gift.isUnboxed ? 'Тайный сюрприз-бокс!' : gift.giftName}
                    </div>
                    <div className="truncate text-[11px] text-white/80">
                      {!gift.isUnboxed
                        ? gift.isTgRelay
                          ? 'Telegram-подарок от ???'
                          : 'От тайного поклонника'
                        : `От: ${gift.senderName}`}
                    </div>
                    {gift.isUnboxed && gift.note && (
                      <div className="mt-0.5 truncate text-[11px] italic text-[#2CE8C6]">
                        «{gift.note}»
                      </div>
                    )}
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
                    {unboxingId === gift.id ? '...' : 'Открыть'}
                  </button>
                ) : (
                  <span className="shrink-0 rounded-lg bg-[#2CE8C6]/20 px-2 py-1 font-pixel text-[10px] font-bold text-[#2CE8C6]">
                    Открыт
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {subTab === 'likes' ? (
        /* INCOMING LIKES GRID */
        <div className="space-y-5">
          {!likesUnlocked && incomingLikes.length > 0 && (
            <div className="pixel-card flex flex-col items-start justify-between gap-4 rounded-2xl bg-[#FFFDF8] p-5 dark:bg-[#1B1930] sm:flex-row sm:items-center">
              <div className="space-y-1">
                <div className="flex items-center gap-2 font-pixel text-sm font-bold text-[#FF3E6C]">
                  <Lock className="h-4 w-4" />
                  <span>Тебе уже поставили лайк: {incomingLikes.length} чел.</span>
                </div>
                <p className="text-xs text-[#5A557A] dark:text-[#B4AFD6]">
                  Подключи доступный тариф Lite за 99 ₽/мес (49 ⭐) или открой список разово за 15 ⭐ — и отвечай взаимностью.
                </p>
              </div>
              <button
                type="button"
                onClick={onUnlockLikes}
                className="pixel-btn h-11 shrink-0 rounded-xl bg-[#FF3E6C] px-5 font-pixel text-xs font-bold text-white whitespace-nowrap"
              >
                Открыть симпатии
              </button>
            </div>
          )}

          {incomingLikes.length === 0 ? (
            <div className="pixel-card rounded-3xl bg-[#FFFDF8] px-6 py-14 text-center dark:bg-[#1B1930]">
              <PixelMascot mood="happy" size={64} className="mx-auto" />
              <h2 className="font-display mt-3 text-xl font-bold">Пока новых входящих лайков нет</h2>
              <p className="mx-auto mt-1.5 max-w-sm text-sm text-[#5A557A] dark:text-[#B4AFD6]">
                Крути Колесо Вайба, обнови статус-настроение или активируй Буст — новые симпатии появятся здесь!
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {incomingLikes.map((item) => {
                const rank = getRankByLikes(item.profile.likesCount);
                const frameCls = FRAME_CLASS[item.profile.cardFrame] || 'pixel-frame-classic';
                return (
                  <article
                    key={item.profile.userId}
                    className={`overflow-hidden rounded-3xl bg-[#FFFDF8] dark:bg-[#1B1930] ${frameCls}`}
                  >
                    <div className="relative aspect-[4/4.4] w-full">
                      <ProfileMedia
                        profile={item.profile}
                        blurred={!likesUnlocked}
                        className="h-full w-full"
                      />
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-[#0D0B1A]/90 via-[#0D0B1A]/40 to-transparent" />

                      {item.isSuperlike && (
                        <div className="absolute left-3.5 top-3.5 inline-flex items-center gap-1 rounded-xl border-2 border-[#11101E] bg-[#38BDF8] px-2.5 py-1 font-pixel text-[11px] font-bold text-[#11101E] shadow-[2px_2px_0px_#11101E]">
                          <PixelStar className="h-3.5 w-3.5" />
                          Суперлайк
                        </div>
                      )}
                      {item.isAnonymous && (
                        <div className="absolute right-3.5 top-3.5 inline-flex items-center gap-1 rounded-xl border-2 border-[#11101E] bg-[#A78BFA] px-2.5 py-1 font-pixel text-[11px] font-bold text-[#11101E] shadow-[2px_2px_0px_#11101E]">
                          <PixelMask className="h-3.5 w-3.5" />
                          Анонимно · 10 ⭐
                        </div>
                      )}

                      <div className="absolute inset-x-0 bottom-0 p-4 text-white">
                        {likesUnlocked ? (
                          <>
                            <div className="flex items-center gap-1.5">
                              <h3 className="font-display text-xl font-bold">
                                {item.profile.name}, {item.profile.age}
                              </h3>
                              {item.profile.isVerified && (
                                <ShieldCheck className="h-4 w-4 text-[#38BDF8]" />
                              )}
                            </div>
                            <div className="mt-0.5 text-xs text-white/85">
                              {item.profile.city} · {rank.name} · {item.profile.heightCm} см
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="font-display text-xl font-bold">Скрытая анкета</div>
                            <div className="mt-0.5 text-xs text-white/80">
                              {item.profile.city} · {item.profile.zodiac}
                            </div>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="space-y-3 p-4">
                      {item.message && (
                        <p className="rounded-xl border border-[#262144]/15 bg-[#FFF6E8] px-3 py-2 text-xs italic leading-relaxed text-[#423D5E] dark:border-[#3D3669] dark:bg-[#141226] dark:text-[#D5D1EC]">
                          «{likesUnlocked ? item.message : 'Личное сообщение скрыто до открытия'}»
                        </p>
                      )}

                      {likesUnlocked ? (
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
                            Скрыть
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
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="pixel-btn inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#FF3E6C] font-pixel text-xs font-bold text-white"
                          >
                            <PixelHeart className="h-4 w-4" />
                            Взаимно
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={onUnlockLikes}
                          className="pixel-btn h-11 w-full rounded-xl bg-[#FFD147] font-pixel text-xs font-bold text-[#11101E]"
                        >
                          Открыть с Lite (99 ₽)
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
        /* MATCHES & DIRECT CHAT WITH PIXEL GIFTS */
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[310px_minmax(0,1fr)]">
          {/* Matches List */}
          <div
            className={`pixel-card overflow-hidden rounded-3xl bg-[#FFFDF8] dark:bg-[#1B1930] ${
              activeMatch ? 'hidden lg:block' : 'block'
            }`}
          >
            <div className="border-b-2 border-[#262144]/15 px-5 py-3.5 font-pixel text-xs font-bold text-[#5A557A] dark:border-[#3D3669] dark:text-[#B4AFD6]">
              Твои мэтчи ({matches.length})
            </div>
            {matches.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#5A557A] dark:text-[#B4AFD6]">
                Пока мэтчей нет — свайпай в ленте или отправляй Тайный лайк в Анонимных комнатах!
              </div>
            ) : (
              <div className="divide-y-2 divide-[#262144]/10 dark:divide-[#3D3669]/60">
                {matches.map((m) => {
                  const selected = m.profile.userId === activePartnerId;
                  return (
                    <button
                      key={m.matchId}
                      type="button"
                      onClick={() => {
                        playPixelSfx('tap');
                        setActivePartnerId(m.profile.userId);
                        setGiftsOpen(false);
                      }}
                      className={`flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors ${
                        selected
                          ? 'bg-[#FF3E6C]/12 dark:bg-[#FF3E6C]/20'
                          : 'hover:bg-black/[0.03] dark:hover:bg-white/[0.04]'
                      }`}
                    >
                      <ProfileMedia
                        profile={m.profile}
                        compact
                        className="h-12 w-12 shrink-0 rounded-xl border-2 border-[#11101E]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate font-pixel text-sm font-bold">
                            {m.profile.name}, {m.profile.age}
                          </span>
                          <span className="font-pixel text-[10px] font-bold text-[#A78BFA]">
                            {m.source === 'blind'
                              ? 'Искра'
                              : m.source === 'room'
                                ? 'Комната'
                                : m.source === 'post'
                                  ? 'Пост'
                                  : 'Лента'}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-[#5A557A] dark:text-[#B4AFD6]">
                          {m.lastMessage || 'Напиши первое сообщение...'}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Active Match Chat */}
          <div
            className={`pixel-card flex h-[calc(100vh-240px)] min-h-[470px] max-h-[680px] flex-col overflow-hidden rounded-3xl bg-[#FFFDF8] dark:bg-[#1B1930] ${
              activeMatch ? 'flex' : 'hidden lg:flex'
            }`}
          >
            {activeMatch ? (
              <>
                <div className="flex items-center justify-between gap-3 border-b-2 border-[#262144]/15 px-4 py-3.5 dark:border-[#3D3669] sm:px-5">
                  <div className="flex min-w-0 items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setActivePartnerId(null)}
                      aria-label="Назад к списку мэтчей"
                      className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-[#262144]/20 text-[#5A557A] dark:border-[#3D3669] lg:hidden"
                    >
                      <ArrowLeft className="h-5 w-5" />
                    </button>
                    <ProfileMedia
                      profile={activeMatch.profile}
                      compact
                      className="h-10 w-10 shrink-0 rounded-xl border-2 border-[#11101E]"
                    />
                    <div className="min-w-0">
                      <div className="truncate font-pixel text-sm font-bold">
                        {activeMatch.profile.name}, {activeMatch.profile.age}
                      </div>
                      <div className="text-xs text-[#5A557A] dark:text-[#B4AFD6]">
                        {activeMatch.profile.city} · {activeMatch.profile.zodiac}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        playPixelSfx('tap');
                        onOpenNumerologist(activeMatch.profile);
                      }}
                      aria-label={`Совместимость по нумерологии с ${activeMatch.profile.name}`}
                      title="Нумеролог Аркадий"
                      className="pixel-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#2B1D59] text-white"
                    >
                      <PixelCrystalBallIcon className="h-5 w-5" />
                    </button>

                    {activeMatch.bothShared ? (
                      <a
                        href={`https://t.me/${activeMatch.profile.username}`}
                        target="_blank"
                        rel="noreferrer"
                        className="pixel-btn inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#2CE8C6] px-3.5 font-pixel text-xs font-bold text-[#11101E] whitespace-nowrap"
                      >
                        <Check className="h-3.5 w-3.5" />@{activeMatch.profile.username}
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => void handleShare()}
                        className="pixel-btn inline-flex h-10 items-center gap-1.5 rounded-xl bg-white px-3.5 font-pixel text-xs font-bold text-[#1D1A33] dark:bg-[#272446] dark:text-white whitespace-nowrap"
                      >
                        <Link2 className="h-3.5 w-3.5 text-[#FF3E6C]" />
                        Открыть Telegram
                      </button>
                    )}
                  </div>
                </div>

                {/* Chat Message Stream */}
                <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
                  {messages.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center text-center text-sm text-[#5A557A] dark:text-[#B4AFD6]">
                      <MessageCircle className="mb-2 h-7 w-7 opacity-50" />
                      <p>Взаимный мэтч! Отправь ледокол или яркий 2D пиксель-подарок.</p>
                    </div>
                  ) : (
                    messages.map((msg) => {
                      if (msg.isSystem) {
                        return (
                          <div
                            key={msg.id}
                            className="mx-auto max-w-md rounded-xl border-2 border-[#262144]/15 bg-[#FFF6E8] px-4 py-2 text-center text-xs font-medium text-[#5A557A] dark:border-[#3D3669] dark:bg-[#141226] dark:text-[#B4AFD6]"
                          >
                            {msg.text}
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
                        const isSealedBox = Boolean(msg.isHiddenGift && !msg.isUnboxed && !isMine && msg.giftRecordId);
                        return (
                          <div
                            key={msg.id}
                            className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                          >
                            <div className="anim-pixel-pop max-w-[285px] rounded-2xl border-2 border-[#FFD147] bg-[#141226] p-3.5 text-white shadow-[3px_3px_0px_#11101E]">
                              <div className="flex items-center gap-3">
                                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border-2 border-white/15 bg-white/10">
                                  {isSealedBox ? (
                                    <PixelGiftBoxSprite wobbling className="h-8 w-8" />
                                  ) : tgGift ? (
                                    <span className="text-2xl" aria-hidden="true">
                                      {tgGift.emoji}
                                    </span>
                                  ) : pixelGift ? (
                                    <PixelGiftSprite giftId={pixelGift.id} className="anim-pixel-bob h-8 w-8" />
                                  ) : (
                                    <PixelGiftBoxSprite wobbling={false} className="h-8 w-8" />
                                  )}
                                </div>
                                <div className="min-w-0 flex-1">
                                  <div className="font-pixel text-[10px] font-bold text-[#FFD147]">
                                    {msg.isTgRelay
                                      ? 'TELEGRAM-ПОДАРОК ЧЕРЕЗ БОТА'
                                      : msg.isHiddenGift
                                        ? 'ТАЙНЫЙ СЮРПРИЗ'
                                        : 'ПИКСЕЛЬ-ПОДАРОК'}
                                  </div>
                                  <div className="truncate font-pixel text-sm font-bold">
                                    {isSealedBox
                                      ? 'Скрытый подарок!'
                                      : tgGift?.name || pixelGift?.name || 'Сюрприз'}
                                  </div>
                                  <div className="text-[11px] text-[#2CE8C6]">
                                    {isSealedBox
                                      ? 'Нажми, чтобы распаковать'
                                      : tgGift
                                        ? `⭐ ${tgGift.stars} Stars · +${tgGift.likesBoost} ♥`
                                        : pixelGift
                                          ? `+${pixelGift.likesBoost} к рангу · ${pixelGift.tagline}`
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
                                  Распаковать сюрприз!
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      }

                      return (
                        <div key={msg.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                          <div
                            className={`max-w-[80%] rounded-2xl border-2 border-[#11101E] px-4 py-2.5 text-sm leading-relaxed shadow-[2px_2px_0px_rgba(17,16,30,0.45)] ${
                              isMine
                                ? 'rounded-br-sm bg-[#FF3E6C] text-white'
                                : 'rounded-bl-sm bg-[#FFF6E8] text-[#1D1A33] dark:bg-[#272446] dark:text-[#F6F5FF]'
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

                {/* Expandable Pixel + Telegram Star Relay + Hidden Surprise Gifts Drawer */}
                {giftsOpen && (
                  <div
                    data-testid="pixel-gifts-drawer"
                    className="space-y-3 border-t-2 border-[#262144]/15 bg-[#FFF6E8] p-3.5 dark:border-[#3D3669] dark:bg-[#141226]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex rounded-xl border-2 border-[#262144]/15 bg-white p-0.5 dark:border-[#3D3669] dark:bg-[#1B1930]">
                        <button
                          type="button"
                          data-testid="gift-tab-pixel"
                          onClick={() => {
                            playPixelSfx('tap');
                            setGiftMode('pixel');
                          }}
                          className={`rounded-lg px-3 py-1 font-pixel text-[11px] font-bold transition-colors ${
                            giftMode === 'pixel'
                              ? 'bg-[#FF3E6C] text-white'
                              : 'text-[#5A557A] dark:text-[#B4AFD6]'
                          }`}
                        >
                          Пиксель-подарки
                        </button>
                        <button
                          type="button"
                          data-testid="gift-tab-tg"
                          onClick={() => {
                            playPixelSfx('tap');
                            setGiftMode('tg');
                          }}
                          className={`rounded-lg px-3 py-1 font-pixel text-[11px] font-bold transition-colors ${
                            giftMode === 'tg'
                              ? 'bg-[#38BDF8] text-[#11101E]'
                              : 'text-[#5A557A] dark:text-[#B4AFD6]'
                          }`}
                        >
                          TG-подарки 🎁 (бот перешлёт)
                        </button>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <span className="font-mono-num text-[11px] font-bold text-[#FFD147]">
                          Баланс: {starsBalance} ⭐
                        </span>
                        <button
                          type="button"
                          onClick={() => setGiftsOpen(false)}
                          className="text-xs font-bold text-[#5A557A] hover:text-[#1D1A33] dark:text-[#B4AFD6]"
                        >
                          Скрыть
                        </button>
                      </div>
                    </div>

                    {/* Hidden Mystery Sender toggle + Personal note */}
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#A78BFA]/40 bg-[#A78BFA]/10 px-3 py-1.5 text-xs font-semibold">
                        <input
                          type="checkbox"
                          data-testid="gift-hidden-toggle"
                          checked={hideSender}
                          onChange={(e) => setHideSender(e.target.checked)}
                          className="h-4 w-4 accent-[#A78BFA]"
                        />
                        <span>Скрытый сюрприз (+{HIDDEN_GIFT_STARS_COST} ⭐)</span>
                      </label>
                      <input
                        type="text"
                        maxLength={80}
                        value={giftNote}
                        onChange={(e) => setGiftNote(e.target.value)}
                        placeholder="Тайная записка к подарку (необязательно)..."
                        className="h-9 flex-1 rounded-xl border-2 border-[#262144]/15 bg-white px-3 text-xs outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#1B1930]"
                      />
                    </div>

                    {giftMode === 'pixel' ? (
                      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {PIXEL_GIFTS.map((gift) => {
                          const unlocked = canUseTierItem(myTier, gift.minTier);
                          return (
                            <button
                              key={gift.id}
                              type="button"
                              data-testid={`send-pixel-gift-${gift.id}`}
                              disabled={sendingGiftId === gift.id}
                              onClick={() => void handleSendGift(gift.id, false)}
                              className={`flex flex-col items-center rounded-xl border-2 p-2.5 text-center transition-transform active:scale-95 ${
                                unlocked
                                  ? 'border-[#262144]/25 bg-white hover:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#1B1930]'
                                  : 'border-dashed border-[#262144]/20 bg-black/[0.03] opacity-75 dark:border-[#3D3669] dark:bg-white/[0.03]'
                              }`}
                            >
                              <div className="relative">
                                <PixelGiftSprite giftId={gift.id} className="h-8 w-8" />
                                {!unlocked && (
                                  <Lock className="absolute -right-2 -top-1 h-3.5 w-3.5 text-[#FFD147]" />
                                )}
                              </div>
                              <span className="mt-1.5 font-pixel text-[11px] font-bold leading-tight">
                                {gift.name}
                              </span>
                              <span className="mt-0.5 text-[10px] font-semibold text-[#5A557A] dark:text-[#B4AFD6]">
                                +{gift.likesBoost} ♥ · {TIER_LABEL[gift.minTier]}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <p className="text-[11px] text-[#5A557A] dark:text-[#B4AFD6]">
                          <PixelSparkle className="mr-1 inline h-3.5 w-3.5 text-[#38BDF8]" />
                          Выбирай Telegram-подарок за Stars — бот моментально перешлёт его получателю в Telegram (от твоего имени или анонимно)!
                        </p>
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
                                className="flex flex-col items-center rounded-xl border-2 border-[#38BDF8]/40 bg-white p-2.5 text-center transition-transform hover:border-[#FFD147] active:scale-95 dark:bg-[#1B1930]"
                              >
                                <span className="text-2xl leading-none" aria-hidden="true">
                                  {tgGift.emoji}
                                </span>
                                <span className="mt-1.5 font-pixel text-[11px] font-bold leading-tight">
                                  {tgGift.name}
                                </span>
                                <span className="mt-0.5 font-mono-num text-[10px] font-bold text-[#FFD147]">
                                  {totalStars} ⭐ · +{tgGift.likesBoost} ♥
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Chat Composer */}
                <form
                  onSubmit={(e) => void handleSend(e)}
                  className="flex items-center gap-2 border-t-2 border-[#262144]/15 px-4 py-3 dark:border-[#3D3669]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      playPixelSfx('tap');
                      setGiftsOpen((v) => !v);
                    }}
                    aria-label="Открыть пиксель-подарки"
                    title="2D пиксель-подарки"
                    className={`pixel-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                      giftsOpen
                        ? 'bg-[#FFD147] text-[#11101E]'
                        : 'bg-white text-[#FF3E6C] dark:bg-[#272446]'
                    }`}
                  >
                    <Gift className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void handleSend(
                        undefined,
                        ICEBREAKERS[Math.floor(Math.random() * ICEBREAKERS.length)]
                      )
                    }
                    aria-label="Отправить ледокол"
                    title="Случайный ледокол"
                    className="pixel-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-[#A78BFA] dark:bg-[#272446]"
                  >
                    <PixelDice className="h-5 w-5" />
                  </button>
                  <input
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={`Написать ${activeMatch.profile.name}...`}
                    aria-label="Сообщение мэтчу"
                    className="h-11 flex-1 rounded-xl border-2 border-[#262144]/20 bg-[#FFF6E8] px-4 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#3D3669] dark:bg-[#141226]"
                  />
                  <button
                    type="submit"
                    disabled={!draft.trim() || sending}
                    aria-label="Отправить"
                    className="pixel-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FF3E6C] text-white disabled:opacity-45"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </form>
              </>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center text-sm text-[#5A557A] dark:text-[#B4AFD6]">
                Выбери мэтч слева, чтобы начать диалог или отправить пиксель-подарок.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
