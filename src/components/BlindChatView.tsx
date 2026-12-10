import React, { useEffect, useRef, useState } from 'react';
import {
  Clock,
  Eye,
  Lock,
  MapPin,
  RefreshCw,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import type {
  AnonRoomMessage,
  BlindMode,
  BlindSessionState,
  Profile,
  SubscriptionTier,
  TopicKey,
} from '../types';
import {
  GOALS_MAP,
  ICEBREAKERS,
  TOPICS,
  TRUTH_OR_DARE_CARDS,
  canAccessFeature,
  getRankByLikes,
} from '../lib/domain';
import { fetchAnonRoom, postAnonRoomMessage, sendRoomSecretLike } from '../lib/api';
import { triggerHaptic } from '../lib/telegram';
import { playPixelSfx } from '../lib/pixelAudio';
import { emitPixelBurst } from './PixelFxCanvas';
import {
  PixelCrown,
  PixelDice,
  PixelHeart,
  PixelMask,
  PixelMascot,
  PixelSparkle,
} from './PixelArt';
import { ProfileMedia } from './ProfileMedia';

interface BlindChatViewProps {
  myUserId: number;
  myTier: SubscriptionTier;
  roomMessagesLeft: number;
  session: BlindSessionState | null;
  onStart: (topic: TopicKey, mode: BlindMode, excludePartnerId?: number) => Promise<void>;
  onSendMessage: (sessionId: string, text: string) => Promise<void>;
  onRequestReveal: (sessionId: string) => Promise<void>;
  onVote: (sessionId: string, action: 'like' | 'skip') => Promise<void>;
  onOpenMatches: () => void;
  onOpenSubscriptions: () => void;
  onRoomMatched: (profile: Profile) => void;
  onToast: (msg: string) => void;
}

type HubSection = 'spark' | 'blitz' | 'truth_dare' | 'rooms';

const ROOM_TOPICS: { id: Exclude<TopicKey, 'all'>; label: string }[] = [
  { id: 'night_vibe', label: 'Ночной вайб' },
  { id: 'cinema_games', label: 'Кино и игры' },
  { id: 'romance', label: 'Романтика' },
  { id: 'creative', label: 'Музыка и арт' },
];

export const BlindChatView: React.FC<BlindChatViewProps> = ({
  myUserId,
  myTier,
  roomMessagesLeft,
  session,
  onStart,
  onSendMessage,
  onRequestReveal,
  onVote,
  onOpenMatches,
  onOpenSubscriptions,
  onRoomMatched,
  onToast,
}) => {
  const [hubMode, setHubMode] = useState<HubSection>('spark');
  const [selectedTopic, setSelectedTopic] = useState<TopicKey>('all');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [blitzSeconds, setBlitzSeconds] = useState(180);

  // Anonymous Group Rooms state
  const [roomTopic, setRoomTopic] = useState<Exclude<TopicKey, 'all'>>('night_vibe');
  const [roomMessages, setRoomMessages] = useState<AnonRoomMessage[]>([]);
  const [roomLeft, setRoomLeft] = useState(roomMessagesLeft);
  const [roomInput, setRoomInput] = useState('');
  const [roomBusy, setRoomBusy] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const roomEndRef = useRef<HTMLDivElement | null>(null);

  const hasTruthDare = canAccessFeature(myTier, 'truth_dare_blind');

  useEffect(() => {
    setRoomLeft(roomMessagesLeft);
  }, [roomMessagesLeft]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [session?.messages.length, session?.status]);

  useEffect(() => {
    if (hubMode !== 'rooms') return;
    let alive = true;
    fetchAnonRoom(roomTopic)
      .then((res) => {
        if (alive) {
          setRoomMessages(res.messages);
          setRoomLeft(res.messagesLeft);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [hubMode, roomTopic]);

  useEffect(() => {
    roomEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [roomMessages.length]);

  // Countdown for Blitz 3-min mode
  useEffect(() => {
    if (!session || session.mode !== 'blitz' || session.status !== 'chatting') return;
    setBlitzSeconds(180);
    const timer = window.setInterval(() => {
      setBlitzSeconds((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [session?.sessionId, session?.mode, session?.status]);

  const handleStart = async (modeOverride?: BlindMode) => {
    const modeToUse: BlindMode =
      modeOverride ?? (hubMode === 'rooms' ? 'spark' : hubMode);
    if (modeToUse === 'truth_dare' && !hasTruthDare) {
      onToast('«Правда или Действие» открывается с тарифа Lite (99 ₽)');
      onOpenSubscriptions();
      return;
    }
    setLoading(true);
    playPixelSfx('tap');
    triggerHaptic('medium');
    try {
      await onStart(selectedTopic, modeToUse, session?.partner?.userId);
    } finally {
      setLoading(false);
    }
  };

  const handleSend = async (e?: React.FormEvent, presetText?: string) => {
    e?.preventDefault();
    const text = (presetText ?? input).trim();
    if (!text || !session || loading) return;
    setInput('');
    setLoading(true);
    playPixelSfx('tap');
    triggerHaptic('light');
    try {
      await onSendMessage(session.sessionId, text);
    } finally {
      setLoading(false);
    }
  };

  const handleTruthOrDare = () => {
    const card = TRUTH_OR_DARE_CARDS[Math.floor(Math.random() * TRUTH_OR_DARE_CARDS.length)];
    emitPixelBurst('gift', window.innerWidth * 0.5, window.innerHeight * 0.5, card.type.toUpperCase());
    void handleSend(undefined, `${card.type}: ${card.text}`);
  };

  const handleReveal = async () => {
    if (!session || loading) return;
    setLoading(true);
    playPixelSfx('reveal');
    triggerHaptic('success');
    emitPixelBurst('superlike', window.innerWidth * 0.5, window.innerHeight * 0.4, 'АНКЕТЫ ОТКРЫТЫ!');
    try {
      await onRequestReveal(session.sessionId);
    } finally {
      setLoading(false);
    }
  };

  const handleVote = async (action: 'like' | 'skip') => {
    if (!session || loading) return;
    setLoading(true);
    playPixelSfx(action === 'like' ? 'match' : 'skip');
    emitPixelBurst(action === 'like' ? 'match' : 'skip');
    try {
      await onVote(session.sessionId, action);
    } finally {
      setLoading(false);
    }
  };

  const handleSendRoomMsg = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = roomInput.trim();
    if (!text || roomBusy) return;
    setRoomInput('');
    setRoomBusy(true);
    playPixelSfx('tap');
    try {
      const res = await postAnonRoomMessage(roomTopic, text);
      setRoomMessages(res.messages);
      setRoomLeft(res.messagesLeft);
    } catch (err) {
      const eObj = err as Error & { code?: string };
      onToast(eObj.message);
      if (eObj.code === 'ROOM_LIMIT') onOpenSubscriptions();
    } finally {
      setRoomBusy(false);
    }
  };

  const handleRoomSecretLike = async (targetUserId: number, alias: string) => {
    playPixelSfx('like');
    emitPixelBurst('like', window.innerWidth * 0.5, window.innerHeight * 0.45, 'ТАЙНЫЙ ЛАЙК ♥');
    try {
      const res = await sendRoomSecretLike(roomTopic, targetUserId);
      setRoomMessages(res.messages);
      if (res.matched && res.matchedProfile) {
        onToast(`Маска снята! Взаимный мэтч с ${alias}!`);
        onRoomMatched(res.matchedProfile);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Ошибка тайного лайка');
    }
  };

  const activeTopicLabel =
    TOPICS.find((t) => t.id === (session?.topic ?? selectedTopic))?.label ?? 'Все темы';

  const formatTimer = (sec: number) =>
    `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 px-4 pb-28 pt-4 lg:px-8 lg:pb-24 lg:pt-6">
      {/* Mode Switcher Bar (4 Anonymous Experiences) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Анонимная Вселенная</h1>
          <p className="text-xs text-[#5A557A] dark:text-[#B4AFD6]">
            Общайся в маске, играй в «Правда/Действие» или найди искру в общих комнатах
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Режимы анонимного чата"
          className="flex flex-wrap items-center gap-1.5"
        >
          {(
            [
              { id: 'spark', label: 'Искра 1-на-1', locked: false },
              { id: 'blitz', label: 'Блиц 3 мин', locked: false },
              { id: 'truth_dare', label: 'Правда/Действие', locked: !hasTruthDare },
              { id: 'rooms', label: 'Комнаты', locked: false },
            ] as { id: HubSection; label: string; locked: boolean }[]
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={hubMode === m.id}
              onClick={() => {
                playPixelSfx('tap');
                setHubMode(m.id);
              }}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border-2 px-3.5 font-pixel text-xs font-bold transition-colors whitespace-nowrap ${
                hubMode === m.id
                  ? 'border-[#1D1A33] bg-[#FF3E6C] text-white shadow-[2px_2px_0px_#11101E] dark:border-white/25'
                  : 'border-black/10 bg-white text-[#4E496E] hover:text-[#1D1A33] dark:border-[#352F5E] dark:bg-[#1B1930] dark:text-[#C5C0E6] dark:hover:text-white'
              }`}
            >
              {m.locked && <Lock className="h-3 w-3 text-[#FFD147]" />}
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* SECTION A: ANONYMOUS GROUP ROOMS */}
      {hubMode === 'rooms' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
          <aside className="pixel-card space-y-3 rounded-2xl bg-white p-4 dark:bg-[#1B1930]">
            <div className="flex items-center gap-2">
              <PixelMascot mood="mystery" size={34} />
              <div>
                <div className="font-pixel text-sm font-bold">Живые комнаты</div>
                <div className="text-[11px] text-[#5A557A] dark:text-[#B4AFD6]">
                  Маски скрывают анкеты
                </div>
              </div>
            </div>
            <div className="space-y-1.5">
              {ROOM_TOPICS.map((rt) => (
                <button
                  key={rt.id}
                  type="button"
                  onClick={() => {
                    playPixelSfx('tap');
                    setRoomTopic(rt.id);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-xs font-bold transition-colors ${
                    roomTopic === rt.id
                      ? 'pixel-btn bg-[#A78BFA] font-pixel text-[#11101E]'
                      : 'text-[#4E496E] hover:bg-black/5 dark:text-[#C5C0E6] dark:hover:bg-white/5'
                  }`}
                >
                  <span>{rt.label}</span>
                </button>
              ))}
            </div>
            <div className="border-t border-black/8 pt-3 text-xs text-[#5A557A] dark:border-white/10 dark:text-[#B4AFD6]">
              Сообщений сегодня:{' '}
              <span className="font-mono-num font-bold text-[#2CE8C6]">
                {roomLeft >= 9000 ? 'Безлимит' : roomLeft}
              </span>
              {roomLeft < 9000 && (
                <button
                  type="button"
                  onClick={onOpenSubscriptions}
                  className="mt-1.5 block font-pixel text-xs font-bold text-[#FF3E6C] hover:underline"
                >
                  Открыть безлимит в Plus
                </button>
              )}
            </div>
          </aside>

          {/* Group Room Feed */}
          <div className="pixel-card flex h-[540px] flex-col overflow-hidden rounded-2xl bg-white dark:bg-[#1B1930]">
            <div className="flex items-center justify-between border-b-2 border-black/8 px-5 py-3.5 dark:border-[#352F5E]">
              <div className="flex items-center gap-2.5">
                <PixelMask className="h-5 w-5 text-[#A78BFA]" />
                <div>
                  <div className="font-pixel text-base font-bold">
                    Комната: {ROOM_TOPICS.find((r) => r.id === roomTopic)?.label}
                  </div>
                  <div className="text-[11px] text-[#5A557A] dark:text-[#B4AFD6]">
                    Нажми ♥ рядом с анонимом, чтобы отправить Тайный лайк и снять маски!
                  </div>
                </div>
              </div>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
              {roomMessages.map((msg) => {
                const isMine = msg.senderId === myUserId;
                return (
                  <div
                    key={msg.id}
                    className={`rounded-2xl border-2 p-3.5 ${
                      msg.isVip
                        ? 'border-[#FFD147]/65 bg-[#FFD147]/10'
                        : isMine
                          ? 'border-[#FF3E6C]/45 bg-[#FF3E6C]/10'
                          : 'border-black/8 bg-[#FFF8EE] dark:border-[#352F5E] dark:bg-[#141226]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="inline-flex h-6 w-6 items-center justify-center rounded-lg border border-[#11101E]"
                          style={{ backgroundColor: msg.maskHue }}
                        >
                          <PixelMask className="h-3.5 w-3.5 text-[#11101E]" />
                        </span>
                        <span className="font-pixel text-xs font-bold">
                          {msg.alias}
                          {isMine ? ' (ты)' : ''}
                        </span>
                        {msg.isVip && (
                          <span className="font-pixel text-[10px] font-bold text-[#FFD147]">
                            VIP
                          </span>
                        )}
                      </div>

                      {!isMine && (
                        <button
                          type="button"
                          onClick={() => void handleRoomSecretLike(msg.senderId, msg.alias)}
                          className={`pixel-btn inline-flex h-8 items-center gap-1 rounded-lg px-2.5 font-pixel text-[11px] font-bold ${
                            msg.likedByMe
                              ? 'bg-[#2CE8C6] text-[#11101E]'
                              : 'bg-[#FF3E6C] text-white'
                          }`}
                        >
                          <PixelHeart className="h-3.5 w-3.5" />
                          {msg.likedByMe ? 'Мэтч!' : 'Тайный лайк'}
                        </button>
                      )}
                    </div>
                    <p className="mt-2 text-sm leading-relaxed">{msg.text}</p>
                  </div>
                );
              })}
              <div ref={roomEndRef} />
            </div>

            <form
              onSubmit={(e) => void handleSendRoomMsg(e)}
              className="flex items-center gap-2 border-t-2 border-black/8 px-4 py-3 dark:border-[#352F5E]"
            >
              <input
                type="text"
                value={roomInput}
                onChange={(e) => setRoomInput(e.target.value)}
                placeholder="Написать в комнату под пиксельной маской..."
                aria-label="Сообщение в анонимную комнату"
                className="h-11 flex-1 rounded-xl border-2 border-black/10 bg-[#FFF8EE] px-4 text-sm outline-none focus:border-[#A78BFA] dark:border-[#352F5E] dark:bg-[#11101E]"
              />
              <button
                type="submit"
                disabled={!roomInput.trim() || roomBusy}
                aria-label="Отправить в комнату"
                className="pixel-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#A78BFA] text-[#11101E] disabled:opacity-45"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      ) : !session || session.status === 'idle' ? (
        /* SECTION B: 1-on-1 BLIND CHAT LOBBY (Искра / Блиц 3 мин / Правда или Действие) */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
          <div className="pixel-card flex flex-col justify-between rounded-2xl bg-white p-6 dark:bg-[#1B1930] sm:p-7 lg:col-span-7">
            <div>
              <div className="flex items-center gap-3">
                <PixelMascot
                  mood={hubMode === 'truth_dare' ? 'party' : hubMode === 'blitz' ? 'love' : 'mystery'}
                  size={52}
                />
                <div>
                  <div className="font-pixel text-xs font-bold text-[#2CE8C6]">
                    {hubMode === 'blitz'
                      ? 'Скоростной раунд 180 секунд'
                      : hubMode === 'truth_dare'
                        ? 'Интерактивная игра вслепую · Lite+'
                        : 'Случайный собеседник без фото'}
                  </div>
                  <h2 className="font-display text-2xl font-bold">
                    {hubMode === 'blitz'
                      ? 'Блиц-свидание 3 минуты'
                      : hubMode === 'truth_dare'
                        ? 'Правда или Действие вслепую'
                        : 'Анонимный чат «Искра»'}
                  </h2>
                </div>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-[#5A557A] dark:text-[#C5C0E6]">
                {hubMode === 'blitz'
                  ? 'У вас ровно 3 минуты, чтобы поймать общий ритм! Если переписка заходит — жмите «Обменяться анкетами» до конца таймера.'
                  : hubMode === 'truth_dare'
                    ? 'Вытягивай 2D пиксельные карточки «Правда» и «Действие» прямо в слепом чате — лучший способ убрать неловкость с первой секунды.'
                    : 'Общаетесь без фото и имён — только живая переписка. Зашло общение? Обмениваетесь анкетами в один клик, а дальше решаете: лайк или следующий!'}
              </p>

              <div className="mt-5">
                <div className="font-pixel mb-2 text-xs font-bold text-[#5A557A] dark:text-[#B4AFD6]">
                  Выбери тему для подбора
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {TOPICS.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        playPixelSfx('tap');
                        setSelectedTopic(t.id);
                      }}
                      className={`min-h-[42px] rounded-xl border-2 px-2.5 font-pixel text-xs font-bold transition-colors whitespace-nowrap ${
                        selectedTopic === t.id
                          ? 'border-[#1D1A33] bg-[#FF3E6C] text-white shadow-[2px_2px_0px_#11101E]'
                          : 'border-black/10 bg-[#FFF8EE] text-[#4E496E] dark:border-[#352F5E] dark:bg-[#141226] dark:text-[#C5C0E6]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-7">
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleStart()}
                className="pixel-btn inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#FF3E6C] px-6 font-pixel text-base font-bold text-white disabled:opacity-60 sm:w-auto sm:min-w-[280px]"
              >
                <PixelSparkle className="h-4 w-4" />
                {loading
                  ? 'Ищем собеседника...'
                  : hubMode === 'truth_dare' && !hasTruthDare
                    ? 'Открыть с Lite (99 ₽)'
                    : 'Найти случайного собеседника'}
              </button>
            </div>
          </div>

          <div className="pixel-card flex flex-col justify-between rounded-2xl bg-white p-6 dark:bg-[#1B1930] sm:p-7 lg:col-span-5">
            <h3 className="font-display text-lg font-bold">Как работает магия</h3>
            <ol className="my-5 space-y-4 text-sm">
              <li className="flex gap-3">
                <span className="font-mono-num flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 border-[#1D1A33] bg-[#2CE8C6] text-xs font-bold text-[#11101E]">
                  01
                </span>
                <div>
                  <div className="font-semibold">Старт в маске</div>
                  <p className="text-xs text-[#5A557A] dark:text-[#B4AFD6]">
                    Никаких предрассудков — сначала только текст, шутки и общий вайб.
                  </p>
                </div>
              </li>
              <li className="flex gap-3">
                <span className="font-mono-num flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 border-[#1D1A33] bg-[#FFD147] text-xs font-bold text-[#11101E]">
                  02
                </span>
                <div>
                  <div className="font-semibold">Зашло — меняетесь анкетами</div>
                  <p className="text-xs text-[#5A557A] dark:text-[#B4AFD6]">
                    В любой момент жми «Зашло! Обменяться анкетами» — откроются 2D-карточки обоих.
                  </p>
                </div>
              </li>
              <li className="flex gap-3">
                <span className="font-mono-num flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 border-[#1D1A33] bg-[#FF3E6C] text-xs font-bold text-white">
                  03
                </span>
                <div>
                  <div className="font-semibold">Лайк или следующий</div>
                  <p className="text-xs text-[#5A557A] dark:text-[#B4AFD6]">
                    Понравилась анкета — ставь ♥ и переходите в Мэтчи с пиксельными подарками!
                  </p>
                </div>
              </li>
            </ol>
            <div className="border-t border-black/8 pt-3 text-xs text-[#5A557A] dark:border-white/10 dark:text-[#B4AFD6]">
              Режим «Правда/Действие» доступен с Lite, а безлимит комнат — с Plus.
            </div>
          </div>
        </div>
      ) : (
        /* SECTION C: ACTIVE 1-on-1 BLIND CHAT THREAD */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_350px]">
          <div className="pixel-card flex h-[calc(100vh-230px)] min-h-[470px] max-h-[680px] flex-col overflow-hidden rounded-2xl bg-white dark:bg-[#1B1930]">
            {/* Header */}
            <div className="flex items-center justify-between gap-3 border-b-2 border-black/8 px-4 py-3 dark:border-[#352F5E]">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-[#352F5E] bg-[#141226]">
                  {session.partner ? (
                    <ProfileMedia profile={session.partner} compact className="h-10 w-10" />
                  ) : (
                    <PixelMask className="h-5 w-5 text-[#A78BFA]" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="truncate font-pixel text-base font-bold">
                    {session.partner
                      ? `${session.partner.name}, ${session.partner.age}`
                      : 'Анонимный собеседник'}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-[#5A557A] dark:text-[#B4AFD6]">
                    <span>{activeTopicLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num text-[#2CE8C6]">Вайб {session.vibeScore}%</span>
                    {session.mode === 'blitz' && session.status === 'chatting' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num inline-flex items-center gap-1 font-bold text-[#FFD147]">
                          <Clock className="h-3 w-3" />
                          {formatTimer(blitzSeconds)}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {session.status === 'chatting' && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void handleReveal()}
                    className="pixel-btn inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#FF3E6C] px-3 font-pixel text-xs font-bold text-white whitespace-nowrap lg:hidden"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Зашло! Обменяться анкетами</span>
                    <span className="sm:hidden">Обменяться</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleStart(session.mode)}
                  aria-label="Найти нового собеседника"
                  title="Следующий собеседник"
                  className="pixel-btn flex h-10 w-10 items-center justify-center rounded-xl bg-[#272446] text-white"
                >
                  <RefreshCw className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Partner ready banner */}
            {session.status === 'chatting' && session.partnerReveal && (
              <div className="flex items-center justify-between gap-3 border-b-2 border-[#FFD147]/40 bg-[#FFD147]/15 px-5 py-2 text-xs">
                <span className="font-semibold text-[#8A6506] dark:text-[#FFD147]">
                  Собеседнику зашло общение и он(а) ждёт обмена анкетами!
                </span>
                <button
                  type="button"
                  onClick={() => void handleReveal()}
                  className="shrink-0 font-pixel text-xs font-bold text-[#FF3E6C] hover:underline whitespace-nowrap"
                >
                  Открыть!
                </button>
              </div>
            )}

            {/* Messages */}
            <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
              {session.messages.map((msg) => {
                if (msg.isSystem) {
                  return (
                    <div
                      key={msg.id}
                      className="mx-auto max-w-md rounded-xl border border-[#352F5E] bg-[#141226]/70 px-4 py-2 text-center text-xs text-[#D5D0F2]"
                    >
                      {msg.text}
                    </div>
                  );
                }
                const isMine = msg.senderId === myUserId;
                return (
                  <div key={msg.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[82%] rounded-2xl border-2 px-4 py-2.5 text-sm leading-relaxed ${
                        isMine
                          ? 'rounded-br-sm border-[#1D1A33] bg-[#FF3E6C] text-white shadow-[2px_2px_0px_#11101E]'
                          : 'rounded-bl-sm border-black/10 bg-[#FFF8EE] text-[#1D1A33] dark:border-[#352F5E] dark:bg-[#141226] dark:text-[#F6F5FF]'
                      }`}
                    >
                      {msg.text}
                    </div>
                  </div>
                );
              })}

              {/* Revealed Profile Card Inline */}
              {session.partner && (session.status === 'revealed' || session.status === 'matched') && (
                <div
                  data-testid="blind-revealed-card"
                  className="pixel-card anim-pixel-pop mx-auto mt-4 max-w-sm overflow-hidden rounded-2xl bg-[#141226] text-white"
                >
                  <div className="relative aspect-[4/3] w-full">
                    <ProfileMedia profile={session.partner} className="h-full w-full" />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-[#141226] via-[#141226]/45 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 p-4">
                      <div className="flex items-center gap-1.5">
                        <span className="font-display text-xl font-bold">
                          {session.partner.name}, {session.partner.age}
                        </span>
                        {session.partner.isVerified && (
                          <ShieldCheck className="h-4 w-4 text-[#2CE8C6]" />
                        )}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-xs text-white/80">
                        <MapPin className="h-3 w-3 text-[#FF3E6C]" />
                        <span>{session.partner.city}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">{session.partner.heightCm} см</span>
                        <span aria-hidden="true">·</span>
                        <span>{session.partner.zodiac}</span>
                      </div>
                    </div>
                  </div>
                  <div className="space-y-3 p-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1 font-pixel font-bold text-[#FFD147]">
                        <PixelCrown className="h-3.5 w-3.5" />
                        {getRankByLikes(session.partner.likesCount).name}
                      </span>
                      <span className="text-[#2CE8C6]">{GOALS_MAP[session.partner.goal]}</span>
                    </div>
                    <p className="text-xs leading-relaxed text-white/85">{session.partner.bio}</p>

                    {session.status === 'revealed' && (
                      <div className="grid grid-cols-2 gap-2.5 pt-2">
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() => void handleVote('skip')}
                          className="pixel-btn inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#272446] font-pixel text-xs font-bold text-white"
                        >
                          <X className="h-4 w-4" />
                          Пропустить
                        </button>
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() => void handleVote('like')}
                          className="pixel-btn inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#FF3E6C] font-pixel text-xs font-bold text-white"
                        >
                          <PixelHeart className="h-4 w-4" />
                          Лайкнуть
                        </button>
                      </div>
                    )}

                    {session.status === 'matched' && (
                      <button
                        type="button"
                        onClick={onOpenMatches}
                        className="pixel-btn h-11 w-full rounded-xl bg-[#2CE8C6] font-pixel text-xs font-bold text-[#11101E]"
                      >
                        Перейти в Мэтчи и открыть Telegram
                      </button>
                    )}
                  </div>
                </div>
              )}

              {session.status === 'ended' && (
                <div className="mx-auto max-w-sm rounded-2xl border-2 border-[#352F5E] bg-[#141226] p-4 text-center text-white">
                  <p className="font-pixel text-base font-bold">Диалог завершён</p>
                  <button
                    type="button"
                    onClick={() => void handleStart(session.mode)}
                    className="pixel-btn mt-3 h-10 rounded-xl bg-[#FF3E6C] px-5 font-pixel text-xs font-bold text-white"
                  >
                    Найти нового собеседника
                  </button>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Composer */}
            {(session.status === 'chatting' || session.status === 'revealed') && (
              <form
                onSubmit={(e) => void handleSend(e)}
                className="flex items-center gap-2 border-t-2 border-black/8 px-4 py-3 dark:border-[#352F5E]"
              >
                <button
                  type="button"
                  onClick={
                    session.mode === 'truth_dare'
                      ? handleTruthOrDare
                      : () => void handleSend(undefined, ICEBREAKERS[Math.floor(Math.random() * ICEBREAKERS.length)])
                  }
                  disabled={loading}
                  aria-label={session.mode === 'truth_dare' ? 'Вытянуть Правда или Действие' : 'Подкинуть тему'}
                  title={session.mode === 'truth_dare' ? 'Карта Правда/Действие' : 'Подкинуть ледокол'}
                  className="pixel-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFD147] text-[#11101E]"
                >
                  <PixelDice className="h-5 w-5" />
                </button>
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Напиши анонимное сообщение..."
                  aria-label="Сообщение в анонимный чат"
                  className="h-11 flex-1 rounded-xl border-2 border-black/10 bg-[#FFF8EE] px-4 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#352F5E] dark:bg-[#11101E]"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || loading}
                  aria-label="Отправить сообщение"
                  className="pixel-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FF3E6C] text-white disabled:opacity-45"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            )}
          </div>

          {/* Desktop Right Rail: Animated Pixel Vibe Meter & Single Dominant CTA */}
          <aside className="hidden space-y-5 lg:block">
            <div className="pixel-card rounded-2xl bg-white p-6 dark:bg-[#1B1930]">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-pixel text-xs font-bold text-[#5A557A] dark:text-[#B4AFD6]">
                    Температура вайба
                  </div>
                  <div className="font-display text-3xl font-bold text-[#FF3E6C]">
                    <span className="font-mono-num">{session.vibeScore}%</span>
                  </div>
                </div>
                <PixelMascot mood={session.vibeScore >= 65 ? 'love' : 'mystery'} size={54} />
              </div>

              <div className="mt-3 h-3 w-full overflow-hidden rounded-md border-2 border-[#1D1A33] bg-black/10 dark:border-[#3D3669] dark:bg-[#11101E]">
                <div
                  className="h-full bg-[#FF3E6C] transition-all duration-300"
                  style={{ width: `${session.vibeScore}%` }}
                />
              </div>

              <p className="mt-3 text-xs leading-relaxed text-[#5A557A] dark:text-[#B4AFD6]">
                {session.vibeScore >= 70
                  ? 'Искра поймана! Самое время обменяться 2D-анкетами.'
                  : 'Обменяйся парой фраз — шкала вайба заряжается от каждого сообщения.'}
              </p>

              <div className="mt-5 space-y-2.5">
                {session.status === 'chatting' && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void handleReveal()}
                    className="pixel-btn flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#FF3E6C] font-pixel text-sm font-bold text-white"
                  >
                    <Eye className="h-4 w-4" />
                    Зашло! Обменяться анкетами
                  </button>
                )}
                <button
                  type="button"
                  disabled={loading}
                  onClick={
                    session.mode === 'truth_dare'
                      ? handleTruthOrDare
                      : () => void handleSend(undefined, ICEBREAKERS[Math.floor(Math.random() * ICEBREAKERS.length)])
                  }
                  className="pixel-btn flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#FFD147] font-pixel text-xs font-bold text-[#1D1A33]"
                >
                  <PixelDice className="h-4 w-4" />
                  {session.mode === 'truth_dare'
                    ? 'Карта «Правда или Действие»'
                    : 'Подкинуть случайный вопрос'}
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
