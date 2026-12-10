import React, { useState } from 'react';
import {
  PixelFlame,
  PixelHeart,
  PixelMask,
  PixelPostIcon,
  PixelUserIcon,
} from './PixelArt';
import { useI18n } from '../lib/i18n';
import { playPixelSfx } from '../lib/pixelAudio';
import { triggerHaptic } from '../lib/telegram';

export type DockTabKey = 'discover' | 'posts' | 'blind' | 'likes' | 'profile';

interface LiquidGlassDockProps {
  activeTab: string;
  incomingCount: number;
  onSelect: (tab: DockTabKey) => void;
}

const DOCK_ITEMS: {
  id: DockTabKey;
  labelRu: string;
  labelEn: string;
  accent: string;
  isCenter?: boolean;
  Icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'posts', labelRu: 'Посты', labelEn: 'Posts', accent: '#FFD147', Icon: PixelPostIcon },
  { id: 'blind', labelRu: 'Аноним', labelEn: 'Anon', accent: '#A78BFA', Icon: PixelMask },
  { id: 'discover', labelRu: 'Анкеты', labelEn: 'Cards', accent: '#FF3E6C', isCenter: true, Icon: PixelFlame },
  { id: 'likes', labelRu: 'Чаты', labelEn: 'Chats', accent: '#FF3E6C', Icon: PixelHeart },
  { id: 'profile', labelRu: 'Профиль', labelEn: 'Profile', accent: '#2CE8C6', Icon: PixelUserIcon },
];

export const LiquidGlassDock: React.FC<LiquidGlassDockProps> = ({
  activeTab,
  incomingCount,
  onSelect,
}) => {
  const { lang, tr } = useI18n();
  const [bouncingId, setBouncingId] = useState<string | null>(null);
  const normalizedTab: DockTabKey =
    activeTab === 'plans' || activeTab === 'ranks' ? 'profile' : (activeTab as DockTabKey);
  const activeIndex = DOCK_ITEMS.findIndex((i) => i.id === normalizedTab);

  const handleTap = (id: DockTabKey) => {
    playPixelSfx('tap');
    triggerHaptic('selection');
    setBouncingId(id);
    setTimeout(() => setBouncingId((curr) => (curr === id ? null : curr)), 320);
    onSelect(id);
  };

  return (
    <nav
      aria-label={tr('Плавающая навигация Liquid Glass', 'Liquid Glass floating navigation')}
      data-testid="liquid-glass-dock"
      className="fixed bottom-3 left-1/2 z-40 w-[calc(100%-20px)] max-w-[460px] -translate-x-1/2 pb-safe lg:bottom-5"
    >
      <div className="liquid-glass-dock relative rounded-[32px] p-1.5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-7 top-[1px] h-[1.5px] bg-gradient-to-r from-transparent via-white/90 to-transparent opacity-85"
        />

        <div className="relative grid h-[54px] grid-cols-5 items-center">
          {activeIndex >= 0 && (
            <div
              aria-hidden="true"
              className="liquid-glass-lens pointer-events-none absolute inset-y-0 left-0 w-1/5 rounded-[26px] transition-transform duration-350 ease-[cubic-bezier(0.34,1.38,0.64,1)]"
              style={{ transform: `translateX(${activeIndex * 100}%)` }}
            />
          )}

          {DOCK_ITEMS.map(({ id, labelRu, labelEn, accent, isCenter, Icon }) => {
            const active = normalizedTab === id;
            const bouncing = bouncingId === id;
            const label = lang === 'en' ? labelEn : labelRu;
            return (
              <button
                key={id}
                type="button"
                data-testid={`dock-tab-${id}`}
                onClick={() => handleTap(id)}
                aria-current={active ? 'page' : undefined}
                className={`relative z-10 flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 rounded-[24px] transition-all duration-200 ${
                  active
                    ? 'text-[#1D1A33] dark:text-white'
                    : 'text-[#5A557A] hover:text-[#1D1A33] dark:text-[#B4AFD6] dark:hover:text-white'
                }`}
              >
                <span
                  className={`relative flex items-center justify-center transition-transform duration-200 ${
                    bouncing
                      ? 'anim-pixel-squash'
                      : isCenter && active
                        ? '-translate-y-[3px] scale-120'
                        : active
                          ? '-translate-y-[2px] scale-110'
                          : isCenter
                            ? 'scale-105'
                            : ''
                  }`}
                  style={active || isCenter ? { color: active ? accent : undefined } : undefined}
                >
                  {isCenter && (
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute -inset-1.5 rounded-full transition-opacity duration-300 ${
                        active
                          ? 'bg-[#FF3E6C]/20 opacity-100 blur-[4px]'
                          : 'bg-[#FF3E6C]/10 opacity-40 blur-[3px]'
                      }`}
                    />
                  )}
                  <Icon
                    className={`relative pixelated ${
                      isCenter ? 'h-[24px] w-[24px]' : 'h-[21px] w-[21px]'
                    }`}
                  />
                  {id === 'likes' && incomingCount > 0 && (
                    <span className="font-mono-num absolute -right-2 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-md border border-[#11101E] bg-[#FF3E6C] px-1 text-[9px] font-bold text-white">
                      {incomingCount}
                    </span>
                  )}
                </span>
                <span
                  className={`leading-none tracking-tight whitespace-nowrap ${
                    isCenter && active
                      ? 'font-pixel text-[10.5px] font-bold text-[#FF3E6C] dark:text-white'
                      : 'text-[10.5px] font-semibold'
                  }`}
                >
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
