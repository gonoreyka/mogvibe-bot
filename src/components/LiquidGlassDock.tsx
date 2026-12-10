import React, { useState } from 'react';
import {
  PixelBolt,
  PixelCrown,
  PixelFlame,
  PixelHeart,
  PixelMask,
} from './PixelArt';
import { playPixelSfx } from '../lib/pixelAudio';
import { triggerHaptic } from '../lib/telegram';

export type DockTabKey = 'discover' | 'blind' | 'likes' | 'ranks' | 'plans';

interface LiquidGlassDockProps {
  activeTab: string;
  incomingCount: number;
  onSelect: (tab: DockTabKey) => void;
}

const DOCK_ITEMS: {
  id: DockTabKey;
  label: string;
  accent: string;
  Icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'discover', label: 'Анкеты', accent: '#FF3E6C', Icon: PixelFlame },
  { id: 'blind', label: 'Аноним', accent: '#A78BFA', Icon: PixelMask },
  { id: 'likes', label: 'Чаты', accent: '#FF3E6C', Icon: PixelHeart },
  { id: 'ranks', label: 'Ранги', accent: '#FFD147', Icon: PixelCrown },
  { id: 'plans', label: 'Тарифы', accent: '#2CE8C6', Icon: PixelBolt },
];

export const LiquidGlassDock: React.FC<LiquidGlassDockProps> = ({
  activeTab,
  incomingCount,
  onSelect,
}) => {
  const [bouncingId, setBouncingId] = useState<string | null>(null);
  const activeIndex = DOCK_ITEMS.findIndex((i) => i.id === activeTab);

  const handleTap = (id: DockTabKey) => {
    playPixelSfx('tap');
    triggerHaptic('selection');
    setBouncingId(id);
    setTimeout(() => setBouncingId((curr) => (curr === id ? null : curr)), 280);
    onSelect(id);
  };

  return (
    <nav
      aria-label="Плавающая навигация Liquid Glass"
      data-testid="liquid-glass-dock"
      className="fixed bottom-3 left-1/2 z-40 w-[calc(100%-20px)] max-w-[436px] -translate-x-1/2 pb-safe lg:bottom-5"
    >
      <div className="liquid-glass-dock relative rounded-[30px] p-1.5">
        {/* Specular top glass refraction highlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-6 top-[1px] h-[1px] bg-gradient-to-r from-transparent via-white/80 to-transparent opacity-80"
        />

        <div className="relative grid h-[50px] grid-cols-5 items-center">
          {/* Gliding iOS Liquid Glass Active Lens */}
          {activeIndex >= 0 && (
            <div
              aria-hidden="true"
              className="liquid-glass-lens pointer-events-none absolute inset-y-0 left-0 w-1/5 rounded-[24px] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ transform: `translateX(${activeIndex * 100}%)` }}
            />
          )}

          {DOCK_ITEMS.map(({ id, label, accent, Icon }) => {
            const active = activeTab === id;
            const bouncing = bouncingId === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleTap(id)}
                aria-current={active ? 'page' : undefined}
                className={`relative z-10 flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-[22px] transition-colors ${
                  active
                    ? 'text-[#1D1A33] dark:text-white'
                    : 'text-[#5A557A] hover:text-[#1D1A33] dark:text-[#B4AFD6] dark:hover:text-white'
                }`}
              >
                <span
                  className={`relative flex items-center justify-center transition-transform duration-200 ${
                    bouncing ? 'anim-pixel-squash' : active ? '-translate-y-[2px] scale-110' : ''
                  }`}
                  style={active ? { color: accent } : undefined}
                >
                  <Icon className="h-[22px] w-[22px] pixelated" />
                  {id === 'likes' && incomingCount > 0 && (
                    <span className="font-mono-num absolute -right-2 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-md border border-[#11101E] bg-[#FF3E6C] px-1 text-[9px] font-bold text-white">
                      {incomingCount}
                    </span>
                  )}
                </span>
                <span className="text-[10.5px] font-semibold leading-none tracking-tight whitespace-nowrap">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
};
