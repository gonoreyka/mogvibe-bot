import React, { useEffect } from 'react';
import { MessageCircle, X } from 'lucide-react';
import type { Profile } from '../types';
import { ICEBREAKERS } from '../lib/domain';
import { ProfileMedia } from './ProfileMedia';
import { PixelHeart, PixelMascot } from './PixelArt';
import { emitPixelBurst } from './PixelFxCanvas';
import { playPixelSfx } from '../lib/pixelAudio';

interface MatchModalProps {
  profile: Profile | null;
  onClose: () => void;
  onGoChat: () => void;
}

export const MatchModal: React.FC<MatchModalProps> = ({ profile, onClose, onGoChat }) => {
  useEffect(() => {
    if (!profile) return;
    playPixelSfx('match');
    emitPixelBurst('match', window.innerWidth * 0.5, window.innerHeight * 0.35, 'ВЗАИМНЫЙ ВАЙБ!');
  }, [profile]);

  if (!profile) return null;
  const icebreaker = ICEBREAKERS[profile.userId % ICEBREAKERS.length];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#090814]/82 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="match-modal-title"
    >
      <div className="pixel-card anim-pixel-pop relative w-full max-w-sm overflow-hidden rounded-2xl bg-[#1B1930] text-white">
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть окно мэтча"
          className="pixel-btn absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-xl bg-[#11101E]/80 text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="relative aspect-[4/3.6] w-full">
          <ProfileMedia profile={profile} className="h-full w-full" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-[#1B1930] via-[#1B1930]/55 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 px-6 pb-3 text-center">
            <div className="inline-flex items-center gap-1.5 font-pixel text-sm font-bold text-[#FFD147]">
              <PixelHeart className="anim-pixel-heart h-4 w-4 text-[#FF3E6C]" />
              <span>ВЗАИМНЫЙ МЭТЧ!</span>
              <PixelHeart className="anim-pixel-heart h-4 w-4 text-[#FF3E6C]" />
            </div>
            <h2 id="match-modal-title" className="font-display mt-1 text-2xl font-bold">
              Ты и {profile.name} на одной волне
            </h2>
          </div>
        </div>

        <div className="space-y-4 px-6 pb-6 pt-2 text-center">
          <div className="flex items-center gap-3 rounded-xl border-2 border-[#352F5E] bg-[#11101E] px-3.5 py-2.5 text-left text-xs leading-relaxed text-[#D7D4EE]">
            <PixelMascot mood="love" size={34} className="shrink-0" />
            <span>Идея для старта: «{icebreaker}»</span>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={onGoChat}
              className="pixel-btn inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#FF3E6C] font-pixel text-base font-bold text-white"
            >
              <MessageCircle className="h-4 w-4" />
              Написать сообщение
            </button>
            <button
              type="button"
              onClick={onClose}
              className="pixel-btn h-11 w-full rounded-xl bg-[#272446] font-pixel text-sm font-semibold text-white/90"
            >
              Смотреть анкеты дальше
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
