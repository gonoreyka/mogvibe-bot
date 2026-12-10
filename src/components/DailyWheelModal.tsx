import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { SubscriptionTier, WheelReward } from '../types';
import { WHEEL_REWARDS } from '../lib/domain';
import { PixelMascot, PixelSparkle, PixelWheelIcon } from './PixelArt';
import { emitPixelBurst } from './PixelFxCanvas';
import { playPixelSfx } from '../lib/pixelAudio';
import { triggerHaptic } from '../lib/telegram';

interface DailyWheelModalProps {
  open: boolean;
  spinsLeft: number;
  spinsMax: number;
  tier: SubscriptionTier;
  onClose: () => void;
  onSpin: () => Promise<WheelReward | null>;
  onOpenSubscriptions: () => void;
}

export const DailyWheelModal: React.FC<DailyWheelModalProps> = ({
  open,
  spinsLeft,
  spinsMax,
  tier,
  onClose,
  onSpin,
  onOpenSubscriptions,
}) => {
  const [spinning, setSpinning] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [wonReward, setWonReward] = useState<WheelReward | null>(null);

  if (!open) return null;

  const handleSpin = async () => {
    if (spinning || spinsLeft <= 0) return;
    setSpinning(true);
    setWonReward(null);
    triggerHaptic('medium');

    // Start backend spin concurrently with chunky 2D pixel arcade light-chase animation
    const rewardPromise = onSpin();

    let step = 0;
    const interval = window.setInterval(() => {
      step++;
      setActiveIndex(step % WHEEL_REWARDS.length);
      playPixelSfx('tick');
    }, 95);

    try {
      const reward = await rewardPromise;
      await new Promise((r) => setTimeout(r, 950));
      window.clearInterval(interval);

      if (reward) {
        const winIdx = WHEEL_REWARDS.findIndex((w) => w.id === reward.id);
        if (winIdx >= 0) setActiveIndex(winIdx);
        setWonReward(reward);
        playPixelSfx('coin');
        triggerHaptic('success');
        emitPixelBurst('wheel', window.innerWidth * 0.5, window.innerHeight * 0.4, reward.label);
      }
    } finally {
      window.clearInterval(interval);
      setSpinning(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#090814]/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wheel-modal-title"
    >
      <div className="pixel-card anim-pixel-pop relative w-full max-w-md rounded-2xl bg-[#FFF8EE] p-6 text-[#1D1A33] dark:bg-[#1B1930] dark:text-[#F6F5FF]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть Колесо Вайба"
          className="pixel-btn absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#1D1A33] dark:bg-[#272446] dark:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-3">
          <PixelMascot mood={wonReward ? 'party' : 'happy'} size={48} />
          <div>
            <div className="font-pixel text-xs font-bold text-[#FF3E6C]">
              Ежедневная аркада · {spinsLeft} / {spinsMax} круток
            </div>
            <h2 id="wheel-modal-title" className="font-display text-2xl font-bold leading-tight">
              Колесо Вайба
            </h2>
          </div>
        </div>

        <p className="mt-2 text-xs text-[#5A557A] dark:text-[#B4AFD6]">
          Крути пиксельный барабан каждый день и выигрывай свайпы, суперлайки, возвраты и +10 к рангу.
        </p>

        {/* 6-slot chunky pixel arcade reward grid */}
        <div className="mt-5 grid grid-cols-2 gap-2.5">
          {WHEEL_REWARDS.map((item, idx) => {
            const isHighlighted = spinning ? activeIndex === idx : wonReward?.id === item.id;
            return (
              <div
                key={item.id}
                className={`rounded-xl border-2 p-3 transition-transform ${
                  isHighlighted
                    ? 'scale-[1.03] border-[#FFD147] bg-[#FFD147]/20 shadow-[3px_3px_0px_#11101E]'
                    : 'border-[#262144]/25 bg-white/75 dark:border-[#3D3669] dark:bg-[#141226]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="inline-block h-3 w-3 shrink-0 border border-[#11101E]"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="font-pixel text-sm font-bold">{item.label}</span>
                </div>
              </div>
            );
          })}
        </div>

        {wonReward && (
          <div
            data-testid="wheel-win-banner"
            className="anim-pixel-squash mt-4 flex items-center justify-center gap-2 rounded-xl border-2 border-[#2CE8C6] bg-[#2CE8C6]/15 px-4 py-2.5 text-center text-sm font-bold text-[#0E7A68] dark:text-[#2CE8C6]"
          >
            <PixelSparkle className="h-4 w-4" />
            <span>Выигрыш зачислен: {wonReward.label}!</span>
          </div>
        )}

        <div className="mt-5 space-y-2.5">
          {spinsLeft > 0 ? (
            <button
              type="button"
              disabled={spinning}
              onClick={() => void handleSpin()}
              className="pixel-btn inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#FF3E6C] font-pixel text-base font-bold text-white disabled:opacity-60"
            >
              <PixelWheelIcon className="h-5 w-5" />
              {spinning ? 'Крутим барабан...' : 'Крутить Колесо Вайба!'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSubscriptions();
              }}
              className="pixel-btn h-12 w-full rounded-xl bg-[#FFD147] font-pixel text-sm font-bold text-[#1D1A33]"
            >
              {tier === 'premium'
                ? 'Крутки на сегодня использованы — приходи завтра!'
                : 'Больше круток в Lite (2), Plus (3) и Premium (5)!'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
