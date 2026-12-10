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
import {
  getCityLabel,
  getGoalLabel,
  getRankName,
  getTopicLabel,
  getZodiacLabel,
  useI18n,
} from '../lib/i18n';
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

const ROOM_TOPICS: { id: Exclude<TopicKey, 'all'>; ruLabel: string }[] = [
  { id: 'night_vibe', ruLabel: 'Ночной вайб' },
  { id: 'cinema_games', ruLabel: 'Кино и игры' },
  { id: 'romance', ruLabel: 'Романтика' },
  { id: 'creative', ruLabel: 'Музыка и арт' },
];

const EN_ICEBREAKERS = [
  'Coffee at noon or spontaneous midnight walk?',
  'Which movie or game could you replay forever?',
  'What is your ultimate comfort song right now?',
  'Spontaneous flight tomorrow — where are we going?',
];

const EN_TRUTH_OR_DARE = [
  { type: 'Truth', text: 'What is the boldest first-date idea you actually want to try?' },
  { type: 'Dare', text: 'Describe your vibe tonight using only 3 words!' },
  { type: 'Truth', text: 'Instant green flag that wins you over in 5 seconds?' },
  { type: 'Dare', text: 'Send your most honest hot take about dating apps.' },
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
  const { lang, tr } = useI18n();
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
      onToast(
        tr(
          '«Правда или Действие» открывается с тарифа Lite (99 ₽)',
          'Truth or Dare unlocks on Lite plan (99 ₽)'
        )
      );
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
    const deck = lang === 'en' ? EN_TRUTH_OR_DARE : TRUTH_OR_DARE_CARDS;
    const card = deck[Math.floor(Math.random() * deck.length)];
    emitPixelBurst('gift', window.innerWidth * 0.5, window.innerHeight * 0.5, card.type.toUpperCase());
    void handleSend(undefined, `${card.type}: ${card.text}`);
  };

  const handleIcebreaker = () => {
    const list = lang === 'en' ? EN_ICEBREAKERS : ICEBREAKERS;
    void handleSend(undefined, list[Math.floor(Math.random() * list.length)]);
  };

  const handleReveal = async () => {
    if (!session || loading) return;
    setLoading(true);
    playPixelSfx('reveal');
    triggerHaptic('success');
    emitPixelBurst(
      'superlike',
      window.innerWidth * 0.5,
      window.innerHeight * 0.4,
      tr('АНКЕТЫ ОТКРЫТЫ!', 'REVEALED!')
    );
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
    emitPixelBurst(
      'like',
      window.innerWidth * 0.5,
      window.innerHeight * 0.45,
      tr('ТАЙНЫЙ ЛАЙК ♥', 'SECRET LIKE ♥')
    );
    try {
      const res = await sendRoomSecretLike(roomTopic, targetUserId);
      setRoomMessages(res.messages);
      if (res.matched && res.matchedProfile) {
        onToast(
          tr(
            `Маска снята! Взаимный мэтч с ${alias}!`,
            `Masks off! Mutual match with ${alias}!`
          )
        );
        onRoomMatched(res.matchedProfile);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : tr('Ошибка тайного лайка', 'Secret like failed'));
    }
  };

  const activeTopicObj = TOPICS.find((t) => t.id === (session?.topic ?? selectedTopic));
  const activeTopicLabel = activeTopicObj
    ? getTopicLabel(activeTopicObj.id, activeTopicObj.label, lang)
    : tr('Все темы', 'All vibes');

  const formatTimer = (sec: number) =>
    `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 px-3.5 pb-28 pt-3.5 sm:px-4 lg:space-y-5 lg:px-8 lg:pb-24 lg:pt-6">
      {/* Mode Switcher Bar (4 Anonymous Experiences) */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold">
            {tr('Анонимная Вселенная', 'Anonymous Universe')}
          </h1>
          <p className="text-xs text-[#5A557A] dark:text-[#B4AFD6]">
            {tr(
              'Общайся в маске, играй в «Правда/Действие» или найди искру в общих комнатах',
              'Chat under a mask, play Truth/Dare, or spark a match in live group rooms'
            )}
          </p>
        </div>

        <div
          role="tablist"
          aria-label={tr('Режимы анонимного чата', 'Anonymous chat modes')}
          className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap sm:items-center"
        >
          {(
            [
              { id: 'spark', label: tr('Искра 1-на-1', 'Spark 1-on-1'), locked: false },
              { id: 'blitz', label: tr('Блиц 3 мин', '3-Min Blitz'), locked: false },
              { id: 'truth_dare', label: tr('Правда/Действие', 'Truth / Dare'), locked: !hasTruthDare },
              { id: 'rooms', label: tr('Комнаты', 'Rooms'), locked: false },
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
              className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border-2 px-3 font-pixel text-xs font-bold transition-colors whitespace-nowrap ${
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
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
          <aside className="pixel-card space-y-3 rounded-2xl bg-white p-4 dark:bg-[#1B1930]">
            <div className="flex items-center gap-2">
              <PixelMascot mood="mystery" size={34} />
              <div>
                <div className="font-pixel text-sm font-bold">{tr('Живые комнаты', 'Live Rooms')}</div>
                <div className="text-[11px] text-[#5A557A] dark:text-[#B4AFD6]">
                  {tr('Маски скрывают анкеты', 'Masks hide profiles')}
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-1.5 lg:grid-cols-1">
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
                  <span className="truncate">{getTopicLabel(rt.id, rt.ruLabel, lang)}</span>
                </button>
              ))}
            </div>
            <div className="border-t border-black/8 pt-3 text-xs text-[#5A557A] dark:border-white/10 dark:text-[#B4AFD6]">
              {tr('Сообщений сегодня:', 'Messages today:')}{' '}
              <span className="font-mono-num font-bold text-[#2CE8C6]">
                {roomLeft >= 9000 ? tr('Безлимит', 'Unlimited') : roomLeft}
              </span>
              {roomLeft < 9000 && (
                <button
                  type="button"
                  onClick={onOpenSubscriptions}
                  className="mt-1.5 block font-pixel text-xs font-bold text-[#FF3E6C] hover:underline"
                >
                  {tr('Открыть безлимит в Plus', 'Unlock unlimited in Plus')}
                </button>
              )}
            </div>
          </aside>

          {/* Group Room Feed */}
          <div className="pixel-card flex h-[480px] flex-col overflow-hidden rounded-2xl bg-white dark:bg-[#1B1930] sm:h-[540px]">
            <div className="flex items-center justify-between border-b-2 border-black/8 px-4 py-3 dark:border-[#352F5E]">
              <div className="flex items-center gap-2.5">
                <PixelMask className="h-5 w-5 shrink-0 text-[#A78BFA]" />
                <div>
                  <div className="font-pixel text-sm font-bold sm:text-base">
                    {tr('Комната:', 'Room:')}{' '}
                    {getTopicLabel(
                      roomTopic,
                      ROOM_TOPICS.find((r) => r.id === roomTopic)?.ruLabel ?? '',
                      lang
                    )}
                  </div>
                  <div className="text-[11px] text-[#5A557A] dark:text-[#B4AFD6]">
                    {tr(
                      'Нажми ♥ рядом с анонимом, чтобы отправить Тайный лайк и снять маски!',
                      'Tap ♥ next to anyone to send a Secret Like and reveal masks!'
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-3.5">
              {roomMessages.map((msg) => {
                const isMine = msg.senderId === myUserId;
                return (
                  <div
                    key={msg.id}
                    className={`rounded-2xl border-2 p-3 ${
                      msg.isVip
                        ? 'border-[#FFD147]/65 bg-[#FFD147]/10'
                        : isMine
                          ? 'border-[#FF3E6C]/45 bg-[#FF3E6C]/10'
                          : 'border-black/8 bg-[#FFF8EE] dark:border-[#352F5E] dark:bg-[#141226]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[#11101E]"
                          style={{ backgroundColor: msg.maskHue }}
                        >
                          <PixelMask className="h-3.5 w-3.5 text-[#11101E]" />
                        </span>
                        <span className="truncate font-pixel text-xs font-bold">
                          {msg.alias}
                          {isMine ? tr(' (ты)', ' (you)') : ''}
                        </span>
                        {msg.isVip && (
                          <span className="font-pixel text-[10px] font-bold text-[#FFD147]">VIP</span>
                        )}
                      </div>

                      {!isMine && (
                        <button
                          type="button"
                          onClick={() => void handleRoomSecretLike(msg.senderId, msg.alias)}
                          className={`pixel-btn inline-flex h-8 shrink-0 items-center gap-1 rounded-lg px-2.5 font-pixel text-[11px] font-bold ${
                            msg.likedByMe
                              ? 'bg-[#2CE8C6] text-[#11101E]'
                              : 'bg-[#FF3E6C] text-white'
                          }`}
                        >
                          <PixelHeart className="h-3.5 w-3.5" />
                          {msg.likedByMe ? tr('Мэтч!', 'Match!') : tr('Тайный лайк', 'Secret Like')}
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
              className="flex items-center gap-2 border-t-2 border-black/8 px-3 py-2.5 dark:border-[#352F5E]"
            >
              <input
                type="text"
                value={roomInput}
                onChange={(e) => setRoomInput(e.target.value)}
                placeholder={tr('Написать в комнату под маской...', 'Message room under your mask...')}
                aria-label={tr('Сообщение в анонимную комнату', 'Anonymous room message')}
                className="h-10 min-w-0 flex-1 rounded-xl border-2 border-black/10 bg-[#FFF8EE] px-3.5 text-sm outline-none focus:border-[#A78BFA] dark:border-[#352F5E] dark:bg-[#11101E]"
              />
              <button
                type="submit"
                disabled={!roomInput.trim() || roomBusy}
                aria-label={tr('Отправить в комнату', 'Send to room')}
                className="pixel-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#A78BFA] text-[#11101E] disabled:opacity-45"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      ) : !session || session.status === 'idle' ? (
        /* SECTION B: 1-on-1 BLIND CHAT LOBBY */
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-stretch">
          <div className="pixel-card flex flex-col justify-between rounded-2xl bg-white p-5 dark:bg-[#1B1930] sm:p-7 lg:col-span-7">
            <div>
              <div className="flex items-center gap-3">
                <PixelMascot
                  mood={hubMode === 'truth_dare' ? 'party' : hubMode === 'blitz' ? 'love' : 'mystery'}
                  size={48}
                />
                <div>
                  <div className="font-pixel text-xs font-bold text-[#2CE8C6]">
                    {hubMode === 'blitz'
                      ? tr('Скоростной раунд 180 секунд', '180-second speed round')
                      : hubMode === 'truth_dare'
                        ? tr('Интерактивная игра вслепую · Lite+', 'Blind interactive game · Lite+')
                        : tr('Случайный собеседник без фото', 'Random stranger with no photos')}
                  </div>
                  <h2 className="font-display text-xl font-bold sm:text-2xl">
                    {hubMode === 'blitz'
                      ? tr('Блиц-свидание 3 минуты', '3-Minute Speed Date')
                      : hubMode === 'truth_dare'
                        ? tr('Правда или Действие вслепую', 'Blind Truth or Dare')
                        : tr('Анонимный чат «Искра»', 'Anonymous "Spark" Chat')}
                  </h2>
                </div>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-[#5A557A] dark:text-[#C5C0E6]">
                {hubMode === 'blitz'
                  ? tr(
                      'У вас ровно 3 минуты, чтобы поймать общий ритм! Если переписка заходит — жмите «Обменяться анкетами» до конца таймера.',
                      'You have 3 minutes to catch the vibe! Click "Reveal Profiles" before time runs out if it clicks.'
                    )
                  : hubMode === 'truth_dare'
                    ? tr(
                        'Вытягивай 2D пиксельные карточки «Правда» и «Действие» прямо в слепом чате — лучший способ убрать неловкость с первой секунды.',
                        'Draw pixel Truth or Dare cards right inside your blind chat — zero awkward small talk.'
                      )
                    : tr(
                        'Общаетесь без фото и имён — только живая переписка. Зашло общение? Обмениваетесь анкетами в один клик, а дальше решаете: лайк или следующий!',
                        'Chat with zero photos or names — pure chemistry first. Feeling a spark? Reveal profiles in one tap and decide: like or next!'
                      )}
              </p>

              <div className="mt-5">
                <div className="font-pixel mb-2 text-xs font-bold text-[#5A557A] dark:text-[#B4AFD6]">
                  {tr('Выбери тему для подбора', 'Choose a topic')}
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
                      className={`min-h-[40px] rounded-xl border-2 px-2.5 font-pixel text-xs font-bold transition-colors whitespace-nowrap ${
                        selectedTopic === t.id
                          ? 'border-[#1D1A33] bg-[#FF3E6C] text-white shadow-[2px_2px_0px_#11101E]'
                          : 'border-black/10 bg-[#FFF8EE] text-[#4E496E] dark:border-[#352F5E] dark:bg-[#141226] dark:text-[#C5C0E6]'
                      }`}
                    >
                      {getTopicLabel(t.id, t.label, lang)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-6">
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleStart()}
                className="pixel-btn inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#FF3E6C] px-6 font-pixel text-sm font-bold text-white disabled:opacity-60 sm:w-auto sm:min-w-[260px]"
              >
                <PixelSparkle className="h-4 w-4" />
                {loading
                  ? tr('Ищем собеседника...', 'Finding a match...')
                  : hubMode === 'truth_dare' && !hasTruthDare
                    ? tr('Открыть с Lite (99 ₽)', 'Unlock with Lite (99 ₽)')
                    : tr('Найти случайного собеседника', 'Find Random Partner')}
              </button>
            </div>
          </div>

          <div className="pixel-card flex flex-col justify-between rounded-2xl bg-white p-5 dark:bg-[#1B1930] sm:p-7 lg:col-span-5">
            <h3 className="font-display text-lg font-bold">{tr('Как работает магия', 'How it works')}</h3>
            <ol className="my-4 space-y-3.5 text-sm">
              <li className="flex gap-3">
                <span className="font-mono-num flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 border-[#1D1A33] bg-[#2CE8C6] text-xs font-bold text-[#11101E]">
                  01
                </span>
                <div>
                  <div className="font-semibold">{tr('Старт в маске', 'Start incognito')}</div>
                  <p className="text-xs text-[#5A557A] dark:text-[#B4AFD6]">
                    {tr(
                      'Никаких предрассудков — сначала только текст, шутки и общий вайб.',
                      'No snap judgments — just real banter, humor, and chemistry.'
                    )}
                  </p>
                </div>
              </li>
              <li className="flex gap-3">
                <span className="font-mono-num flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 border-[#1D1A33] bg-[#FFD147] text-xs font-bold text-[#11101E]">
                  02
                </span>
                <div>
                  <div className="font-semibold">{tr('Зашло — меняетесь анкетами', 'Reveal cards anytime')}</div>
                  <p className="text-xs text-[#5A557A] dark:text-[#B4AFD6]">
                    {tr(
                      'В любой момент жми «Обменяться анкетами» — откроются 2D-карточки обоих.',
                      'Tap "Reveal" anytime to unlock both profile cards mutually.'
                    )}
                  </p>
                </div>
              </li>
              <li className="flex gap-3">
                <span className="font-mono-num flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 border-[#1D1A33] bg-[#FF3E6C] text-xs font-bold text-white">
                  03
                </span>
                <div>
                  <div className="font-semibold">{tr('Лайк или следующий', 'Like or next')}</div>
                  <p className="text-xs text-[#5A557A] dark:text-[#B4AFD6]">
                    {tr(
                      'Понравилась анкета — ставь ♥ и переходите в Мэтчи с пиксельными подарками!',
                      'Like their card to unlock Matches, Gifts & Telegram!'
                    )}
                  </p>
                </div>
              </li>
            </ol>
            <div className="border-t border-black/8 pt-3 text-xs text-[#5A557A] dark:border-white/10 dark:text-[#B4AFD6]">
              {tr(
                'Режим «Правда/Действие» доступен с Lite, а безлимит комнат — с Plus.',
                'Truth/Dare unlocks on Lite, unlimited rooms on Plus.'
              )}
            </div>
          </div>
        </div>
      ) : (
        /* SECTION C: ACTIVE 1-on-1 BLIND CHAT THREAD */
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="pixel-card flex h-[calc(100dvh-220px)] min-h-[430px] max-h-[660px] flex-col overflow-hidden rounded-2xl bg-white dark:bg-[#1B1930]">
            {/* Header */}
            <div className="flex items-center justify-between gap-2 border-b-2 border-black/8 px-3.5 py-2.5 dark:border-[#352F5E]">
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-[#352F5E] bg-[#141226]">
                  {session.partner ? (
                    <ProfileMedia profile={session.partner} compact className="h-10 w-10" />
                  ) : (
                    <PixelMask className="h-5 w-5 text-[#A78BFA]" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="truncate font-pixel text-sm font-bold sm:text-base">
                    {session.partner
                      ? `${session.partner.name}, ${session.partner.age}`
                      : tr('Анонимный собеседник', 'Anonymous Stranger')}
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-[#5A557A] dark:text-[#B4AFD6]">
                    <span className="truncate">{activeTopicLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num shrink-0 text-[#2CE8C6]">
                      {tr('Вайб', 'Vibe')} {session.vibeScore}%
                    </span>
                    {session.mode === 'blitz' && session.status === 'chatting' && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num inline-flex shrink-0 items-center gap-0.5 font-bold text-[#FFD147]">
                          <Clock className="h-3 w-3" />
                          {formatTimer(blitzSeconds)}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {session.status === 'chatting' && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void handleReveal()}
                    className="pixel-btn inline-flex h-9 items-center gap-1 rounded-xl bg-[#FF3E6C] px-2.5 font-pixel text-[11px] font-bold text-white whitespace-nowrap lg:hidden"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>{tr('Открыть', 'Reveal')}</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleStart(session.mode)}
                  aria-label={tr('Найти нового собеседника', 'Next partner')}
                  className="pixel-btn flex h-9 w-9 items-center justify-center rounded-xl bg-[#272446] text-white"
                >
                  <RefreshCw className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Partner ready banner */}
            {session.status === 'chatting' && session.partnerReveal && (
              <div className="flex items-center justify-between gap-2 border-b-2 border-[#FFD147]/40 bg-[#FFD147]/15 px-4 py-2 text-xs">
                <span className="font-semibold text-[#8A6506] dark:text-[#FFD147]">
                  {tr(
                    'Собеседник готов(а) обменяться анкетами!',
                    'Your partner is ready to reveal profiles!'
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => void handleReveal()}
                  className="shrink-0 font-pixel text-xs font-bold text-[#FF3E6C] hover:underline whitespace-nowrap"
                >
                  {tr('Открыть!', 'Reveal!')}
                </button>
              </div>
            )}

            {/* Messages */}
            <div className="flex-1 space-y-2.5 overflow-y-auto px-3.5 py-3.5">
              {session.messages.map((msg) => {
                if (msg.isSystem) {
                  return (
                    <div
                      key={msg.id}
                      className="mx-auto max-w-md rounded-xl border border-[#352F5E] bg-[#141226]/70 px-3.5 py-2 text-center text-xs text-[#D5D0F2]"
                    >
                      {msg.text}
                    </div>
                  );
                }
                const isMine = msg.senderId === myUserId;
                return (
                  <div key={msg.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[82%] break-words rounded-2xl border-2 px-3.5 py-2 text-sm leading-relaxed ${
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
                  className="pixel-card anim-pixel-pop mx-auto mt-3 max-w-sm overflow-hidden rounded-2xl bg-[#141226] text-white"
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
                        <span>{getCityLabel(session.partner.city, lang)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num">
                          {session.partner.heightCm} {tr('см', 'cm')}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{getZodiacLabel(session.partner.zodiac, lang)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="space-y-3 p-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1 font-pixel font-bold text-[#FFD147]">
                        <PixelCrown className="h-3.5 w-3.5" />
                        {getRankName(getRankByLikes(session.partner.likesCount).name, lang)}
                      </span>
                      <span className="text-[#2CE8C6]">
                        {getGoalLabel(session.partner.goal, GOALS_MAP[session.partner.goal], lang)}
                      </span>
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
                          {tr('Пропустить', 'Skip')}
                        </button>
                        <button
                          type="button"
                          disabled={loading}
                          onClick={() => void handleVote('like')}
                          className="pixel-btn inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#FF3E6C] font-pixel text-xs font-bold text-white"
                        >
                          <PixelHeart className="h-4 w-4" />
                          {tr('Лайкнуть', 'Like')}
                        </button>
                      </div>
                    )}

                    {session.status === 'matched' && (
                      <button
                        type="button"
                        onClick={onOpenMatches}
                        className="pixel-btn h-11 w-full rounded-xl bg-[#2CE8C6] font-pixel text-xs font-bold text-[#11101E]"
                      >
                        {tr('Перейти в Мэтчи и открыть Telegram', 'Go to Matches & Open Telegram')}
                      </button>
                    )}
                  </div>
                </div>
              )}

              {session.status === 'ended' && (
                <div className="mx-auto max-w-sm rounded-2xl border-2 border-[#352F5E] bg-[#141226] p-4 text-center text-white">
                  <p className="font-pixel text-base font-bold">{tr('Диалог завершён', 'Chat ended')}</p>
                  <button
                    type="button"
                    onClick={() => void handleStart(session.mode)}
                    className="pixel-btn mt-3 h-10 rounded-xl bg-[#FF3E6C] px-5 font-pixel text-xs font-bold text-white"
                  >
                    {tr('Найти нового собеседника', 'Find Next Stranger')}
                  </button>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Composer */}
            {(session.status === 'chatting' || session.status === 'revealed') && (
              <form
                onSubmit={(e) => void handleSend(e)}
                className="flex items-center gap-1.5 border-t-2 border-black/8 px-3 py-2.5 dark:border-[#352F5E]"
              >
                <button
                  type="button"
                  onClick={session.mode === 'truth_dare' ? handleTruthOrDare : handleIcebreaker}
                  disabled={loading}
                  aria-label={
                    session.mode === 'truth_dare'
                      ? tr('Вытянуть Правда или Действие', 'Draw Truth or Dare')
                      : tr('Подкинуть тему', 'Icebreaker')
                  }
                  className="pixel-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFD147] text-[#11101E]"
                >
                  <PixelDice className="h-5 w-5" />
                </button>
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={tr('Напиши анонимное сообщение...', 'Write an anonymous message...')}
                  aria-label={tr('Сообщение в анонимный чат', 'Anonymous chat message')}
                  className="h-10 min-w-0 flex-1 rounded-xl border-2 border-black/10 bg-[#FFF8EE] px-3.5 text-sm outline-none focus:border-[#FF3E6C] dark:border-[#352F5E] dark:bg-[#11101E]"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || loading}
                  aria-label={tr('Отправить сообщение', 'Send message')}
                  className="pixel-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FF3E6C] text-white disabled:opacity-45"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            )}
          </div>

          {/* Desktop Right Rail */}
          <aside className="hidden space-y-5 lg:block">
            <div className="pixel-card rounded-2xl bg-white p-6 dark:bg-[#1B1930]">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-pixel text-xs font-bold text-[#5A557A] dark:text-[#B4AFD6]">
                    {tr('Температура вайба', 'Vibe meter')}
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
                  ? tr(
                      'Искра поймана! Самое время обменяться 2D-анкетами.',
                      'Spark locked! Perfect time to reveal profiles.'
                    )
                  : tr(
                      'Обменяйся парой фраз — шкала вайба заряжается от каждого сообщения.',
                      'Exchange a few lines — your vibe meter charges with every message.'
                    )}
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
                    {tr('Зашло! Обменяться анкетами', 'Reveal Profiles')}
                  </button>
                )}
                <button
                  type="button"
                  disabled={loading}
                  onClick={session.mode === 'truth_dare' ? handleTruthOrDare : handleIcebreaker}
                  className="pixel-btn flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#FFD147] font-pixel text-xs font-bold text-[#1D1A33]"
                >
                  <PixelDice className="h-4 w-4" />
                  {session.mode === 'truth_dare'
                    ? tr('Карта «Правда или Действие»', 'Draw Truth or Dare')
                    : tr('Подкинуть случайный вопрос', 'Random Icebreaker')}
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
