import React, { useEffect, useState } from 'react';
import { Lock, Sparkles, X } from 'lucide-react';
import type { Profile } from '../types';
import {
  askNumerologistAgent,
  calculateLifePathNumber,
  canAccessFeature,
  computeNumerologyCompatibility,
  getLifePathArchetype,
} from '../lib/domain';
import { playPixelSfx } from '../lib/pixelAudio';
import { triggerHaptic } from '../lib/telegram';
import { emitPixelBurst } from './PixelFxCanvas';
import {
  PixelBolt,
  PixelCrystalBallIcon,
  PixelNumerologistMascot,
  PixelSparkle,
} from './PixelArt';

interface NumerologistModalProps {
  open: boolean;
  me: Profile;
  initialPartner: Profile | null;
  candidates: Profile[];
  onClose: () => void;
  onOpenSubscriptions: () => void;
}

export const NumerologistModal: React.FC<NumerologistModalProps> = ({
  open,
  me,
  initialPartner,
  candidates,
  onClose,
  onOpenSubscriptions,
}) => {
  const [selectedPartnerId, setSelectedPartnerId] = useState<number | 'custom'>(
    initialPartner?.userId ?? candidates[0]?.userId ?? 'custom'
  );
  const [customName, setCustomName] = useState('Загадочный мэтч');
  const [customDate, setCustomDate] = useState('2001-07-19');
  const [casting, setCasting] = useState(false);
  const [activeQuestion, setActiveQuestion] = useState<'first_move' | 'ideal_date' | 'main_risk' | null>(
    null
  );
  const [agentReply, setAgentReply] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      if (initialPartner) {
        setSelectedPartnerId(initialPartner.userId);
      } else if (candidates.length > 0) {
        setSelectedPartnerId(candidates[0].userId);
      }
      setActiveQuestion(null);
      setAgentReply(null);
    }
  }, [open, initialPartner, candidates]);

  if (!open) return null;

  const unlocked = canAccessFeature(me.subscriptionTier, 'numerologist_agent');
  const selectedPartner =
    selectedPartnerId === 'custom'
      ? null
      : candidates.find((c) => c.userId === selectedPartnerId) ?? initialPartner ?? null;

  const partnerName = selectedPartner ? selectedPartner.name : customName.trim() || 'Партнёр';
  const partnerDate = selectedPartner ? selectedPartner.birthDate : customDate;

  const myNum = calculateLifePathNumber(me.birthDate);
  const myArch = getLifePathArchetype(myNum);
  const result = computeNumerologyCompatibility(me.birthDate, partnerDate, me.name, partnerName);

  const triggerCastAnimation = () => {
    setCasting(true);
    playPixelSfx('coin');
    triggerHaptic('medium');
    emitPixelBurst('superlike', window.innerWidth * 0.5, window.innerHeight * 0.35, `Код ${result.myNumber}×${result.partnerNumber}!`);
    window.setTimeout(() => setCasting(false), 550);
  };

  const handleAsk = (q: 'first_move' | 'ideal_date' | 'main_risk') => {
    if (!unlocked) {
      playPixelSfx('skip');
      onClose();
      onOpenSubscriptions();
      return;
    }
    setActiveQuestion(q);
    setAgentReply(askNumerologistAgent(q, result, partnerName));
    triggerCastAnimation();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#090814]/80 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="numerologist-modal-title"
      data-testid="numerologist-modal"
    >
      <div className="pixel-card anim-pixel-pop flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl bg-[#FFF8EE] text-[#1D1A33] dark:bg-[#16132B] dark:text-[#F6F5FF] sm:rounded-3xl">
        {/* Header with Pixel Numerologist Mascot "Аркадий" */}
        <div className="relative flex items-center justify-between gap-3 border-b-2 border-[#262144]/15 bg-gradient-to-r from-[#2E1A5E] via-[#1F1744] to-[#172840] px-5 py-4 text-white dark:border-[#3D366D]">
          <div className="flex items-center gap-3.5">
            <PixelNumerologistMascot size={58} casting={casting} />
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#2CE8C6]">
                <PixelCrystalBallIcon className="h-3.5 w-3.5" />
                <span>Пиксельный мини-агент · Подписка Lite+</span>
              </div>
              <h2 id="numerologist-modal-title" className="font-display text-xl font-bold leading-tight">
                Нумеролог Аркадий
              </h2>
              <p className="text-xs text-white/75">
                Матрица Пифагора · совместимость по датам рождения
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть нумеролога"
            className="pixel-btn flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {/* Partner selector strip */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#5A557A] dark:text-[#B4AFD6]">
              Кого сканируем вместе с тобой (твоё число пути: <span className="font-mono-num text-[#FF3E6C]">{myNum}</span> · {myArch.title}):
            </label>
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scroll-fade-x pr-8">
              {candidates.slice(0, 8).map((cand) => {
                const active = selectedPartnerId === cand.userId;
                return (
                  <button
                    key={cand.userId}
                    type="button"
                    onClick={() => {
                      playPixelSfx('tap');
                      setSelectedPartnerId(cand.userId);
                      setActiveQuestion(null);
                      setAgentReply(null);
                    }}
                    className={`min-h-[38px] shrink-0 rounded-xl border-2 px-3 text-xs font-bold transition-all whitespace-nowrap ${
                      active
                        ? 'border-[#11101E] bg-[#A78BFA] text-[#11101E] shadow-[2px_2px_0px_#11101E]'
                        : 'border-[#262144]/15 bg-white text-[#4E496E] dark:border-[#3D366D] dark:bg-[#1F1B3A] dark:text-[#C5C0E6]'
                    }`}
                  >
                    {cand.name}, {cand.age}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  playPixelSfx('tap');
                  setSelectedPartnerId('custom');
                  setActiveQuestion(null);
                  setAgentReply(null);
                }}
                className={`min-h-[38px] shrink-0 rounded-xl border-2 px-3 text-xs font-bold transition-all whitespace-nowrap ${
                  selectedPartnerId === 'custom'
                    ? 'border-[#11101E] bg-[#2CE8C6] text-[#11101E] shadow-[2px_2px_0px_#11101E]'
                    : 'border-[#262144]/15 bg-white text-[#4E496E] dark:border-[#3D366D] dark:bg-[#1F1B3A] dark:text-[#C5C0E6]'
                }`}
              >
                + Ввести дату
              </button>
            </div>

            {selectedPartnerId === 'custom' && (
              <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2">
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="Имя партнёра"
                  aria-label="Имя партнёра"
                  className="h-10 rounded-xl border-2 border-[#262144]/20 bg-white px-3 text-xs font-medium outline-none focus:border-[#A78BFA] dark:border-[#3D366D] dark:bg-[#110F22]"
                />
                <input
                  type="date"
                  value={customDate}
                  onChange={(e) => setCustomDate(e.target.value)}
                  aria-label="Дата рождения партнёра"
                  className="font-mono-num h-10 rounded-xl border-2 border-[#262144]/20 bg-white px-3 text-xs font-medium outline-none focus:border-[#A78BFA] dark:border-[#3D366D] dark:bg-[#110F22]"
                />
              </div>
            )}
          </div>

          {/* Core Matrix Card */}
          <div className="relative overflow-hidden rounded-2xl border-2 border-[#3D366D] bg-[#1D1838] p-5 text-white">
            {/* Number badges side by side */}
            <div className="flex items-center justify-between gap-3">
              <div className="text-center">
                <div
                  className="font-mono-num mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#11101E] text-xl font-black text-[#11101E] shadow-[2px_2px_0px_#11101E]"
                  style={{ backgroundColor: result.myArchetype.accent }}
                >
                  {result.myNumber}
                </div>
                <div className="mt-1.5 text-xs font-bold">{me.name}</div>
                <div className="text-[10.5px] text-white/70">{result.myArchetype.element}</div>
              </div>

              <div className="flex-1 text-center">
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#2CE8C6]">
                  Резонанс чисел
                </div>
                <div className="font-mono-num mt-0.5 text-4xl font-black text-[#FFD147]">
                  {unlocked ? `${result.harmonyScore}%` : '??%'}
                </div>
                <div className="mt-0.5 text-xs font-semibold text-white/85">
                  {unlocked ? result.pairTitle : 'Матрица рассчитана Аркадием'}
                </div>
              </div>

              <div className="text-center">
                <div
                  className="font-mono-num mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border-2 border-[#11101E] text-xl font-black text-[#11101E] shadow-[2px_2px_0px_#11101E]"
                  style={{ backgroundColor: result.partnerArchetype.accent }}
                >
                  {unlocked ? result.partnerNumber : '?'}
                </div>
                <div className="mt-1.5 text-xs font-bold truncate max-w-[82px]">{partnerName}</div>
                <div className="text-[10.5px] text-white/70">
                  {unlocked ? result.partnerArchetype.element : 'Скрыто'}
                </div>
              </div>
            </div>

            {unlocked ? (
              <>
                {/* 3 Bars */}
                <div className="mt-5 grid grid-cols-3 gap-3 border-t border-white/10 pt-4 text-center">
                  {[
                    { label: 'Судьба', val: result.destinyScore, color: '#A78BFA' },
                    { label: 'Страсть', val: result.passionScore, color: '#FF3E6C' },
                    { label: 'Доверие', val: result.trustScore, color: '#2CE8C6' },
                  ].map((b) => (
                    <div key={b.label}>
                      <div className="font-mono-num text-sm font-bold" style={{ color: b.color }}>
                        {b.val}%
                      </div>
                      <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${b.val}%`, backgroundColor: b.color }}
                        />
                      </div>
                      <div className="mt-1 text-[10.5px] text-white/70">{b.label}</div>
                    </div>
                  ))}
                </div>

                {/* Speech Bubble from Arkadiy */}
                <div className="mt-4 space-y-2 rounded-2xl border border-white/15 bg-black/25 p-3.5 text-xs leading-relaxed text-white/90">
                  {result.agentLines.map((line, i) => (
                    <p key={i}>{line}</p>
                  ))}
                  <p className="pt-1 font-semibold text-[#FFD147]">✨ {result.advice}</p>
                </div>

                {/* Interactive Q&A chips with Numerologist Agent */}
                <div className="mt-4 space-y-2">
                  <div className="text-[11px] font-bold text-[#2CE8C6]">
                    Спроси Аркадия про вас двоих:
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        { id: 'first_move', label: 'Как написать первым?' },
                        { id: 'ideal_date', label: 'Идеальное свидание' },
                        { id: 'main_risk', label: 'Главный риск пары' },
                      ] as const
                    ).map((q) => (
                      <button
                        key={q.id}
                        type="button"
                        data-testid={`numerologist-ask-${q.id}`}
                        onClick={() => handleAsk(q.id)}
                        className={`pixel-btn min-h-[38px] rounded-xl px-3 text-xs font-bold transition-all ${
                          activeQuestion === q.id
                            ? 'bg-[#2CE8C6] text-[#11101E]'
                            : 'bg-white/10 text-white hover:bg-white/20'
                        }`}
                      >
                        {q.label}
                      </button>
                    ))}
                  </div>

                  {agentReply && (
                    <div
                      data-testid="numerologist-agent-reply"
                      className="anim-pixel-pop mt-2 flex items-start gap-2.5 rounded-xl border border-[#2CE8C6]/45 bg-[#2CE8C6]/12 p-3 text-xs leading-relaxed text-white"
                    >
                      <PixelSparkle className="mt-0.5 h-4 w-4 shrink-0 text-[#FFD147]" />
                      <span>{agentReply}</span>
                    </div>
                  )}
                </div>
              </>
            ) : (
              /* SUBSCRIPTION PAYWALL GATE FOR FREE USERS */
              <div
                data-testid="numerologist-paywall"
                className="mt-5 space-y-3 rounded-2xl border-2 border-[#FFD147]/45 bg-[#120E26]/90 p-4 text-center"
              >
                <div className="inline-flex items-center gap-1.5 font-pixel text-xs font-bold text-[#FFD147]">
                  <Lock className="h-3.5 w-3.5" />
                  <span>Аркадий уже посчитал ваш код судьбы!</span>
                </div>
                <p className="text-xs leading-relaxed text-white/80">
                  Подключи тариф <strong className="text-white">Lite (99 ₽ / 49 ⭐)</strong> или выше, чтобы открыть точный процент совместимости по Пифагору, разбор стихий и личные советы от пиксельного нумеролога.
                </p>
                <button
                  type="button"
                  data-testid="numerologist-unlock-btn"
                  onClick={() => {
                    playPixelSfx('coin');
                    onClose();
                    onOpenSubscriptions();
                  }}
                  className="pixel-btn inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF3E6C] to-[#FFD147] px-5 font-pixel text-xs font-bold text-[#11101E]"
                >
                  <PixelBolt className="h-4 w-4" />
                  <span>Открыть Нумеролога Аркадия (от 99 ₽)</span>
                </button>
              </div>
            )}
          </div>

          {unlocked && (
            <button
              type="button"
              onClick={triggerCastAnimation}
              className="pixel-btn flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#A78BFA] font-pixel text-xs font-bold text-[#11101E]"
            >
              <Sparkles className="h-4 w-4" />
              <span>Пересчитать энергию пары</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
