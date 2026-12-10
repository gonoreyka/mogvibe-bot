import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import type { Profile } from '../types';
import { TOPICS } from '../lib/domain';
import { PixelMascot } from './PixelArt';

interface ProfileMediaProps {
  profile: Profile;
  className?: string;
  blurred?: boolean;
  compact?: boolean;
}

export const ProfileMedia: React.FC<ProfileMediaProps> = ({
  profile,
  className = '',
  blurred = false,
  compact = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const photoUrl = profile.photos[0];
  const hasPhoto = Boolean(photoUrl) && !imgFailed;
  const topicLabel = TOPICS.find((t) => t.id === profile.topic)?.label ?? 'Знакомства';
  const initials = profile.name.slice(0, 2).toUpperCase();

  if (hasPhoto) {
    return (
      <div className={`relative overflow-hidden bg-[#1B1930] ${className}`}>
        <img
          src={photoUrl}
          alt={`2D пиксельный портрет ${profile.name}, ${profile.age}, ${profile.city}`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`pixelated h-full w-full object-cover object-center transition-transform duration-300 ${
            blurred ? 'scale-110 blur-xl brightness-75' : ''
          }`}
        />
      </div>
    );
  }

  // Compact avatar monogram — clean centered pixel initials with zero clipping
  if (compact) {
    return (
      <div
        className={`relative flex items-center justify-center overflow-hidden select-none bg-[#1F1C3A] text-white ${className}`}
        style={{
          backgroundImage: `radial-gradient(circle at 25% 20%, ${profile.accentHue}65 0%, transparent 65%), linear-gradient(155deg, #272348 0%, #141226 100%)`,
        }}
      >
        <span
          className={`font-pixel text-sm font-bold tracking-tight text-white ${
            blurred ? 'blur-md' : ''
          }`}
        >
          {initials}
        </span>
      </div>
    );
  }

  // Bespoke 2D pixel-cartoon illustrated character cover card (for profiles without raster photo)
  const mood =
    profile.topic === 'night_vibe'
      ? 'mystery'
      : profile.topic === 'romance'
        ? 'love'
        : profile.topic === 'sport'
          ? 'party'
          : 'happy';

  return (
    <div
      className={`relative overflow-hidden select-none bg-[#1B1930] text-white ${className}`}
      style={{
        backgroundImage: `radial-gradient(circle at 25% 20%, ${profile.accentHue}55 0%, transparent 58%), radial-gradient(circle at 80% 80%, #2CE8C635 0%, transparent 55%), linear-gradient(160deg, #231F44 0%, #131126 100%)`,
      }}
    >
      {/* Crisp 2D pixel grid background */}
      <svg
        aria-hidden="true"
        shapeRendering="crispEdges"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.14]"
        viewBox="0 0 200 260"
        preserveAspectRatio="none"
      >
        <defs>
          <pattern id={`pxgrid-${profile.userId}`} width="16" height="16" patternUnits="userSpaceOnUse">
            <path d="M 16 0 L 0 0 0 16" fill="none" stroke="currentColor" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="200" height="260" fill={`url(#pxgrid-${profile.userId})`} />
        <rect x="24" y="42" width="6" height="6" fill="#FFD147" />
        <rect x="166" y="64" width="6" height="6" fill="#2CE8C6" />
        <rect x="150" y="180" width="8" height="8" fill="#FF3E6C" />
      </svg>

      <div
        className={`relative flex h-full w-full flex-col justify-between p-6 ${blurred ? 'blur-lg' : ''}`}
      >
        <div className="flex items-center justify-between text-xs font-semibold text-white/75">
          <span>{topicLabel}</span>
          <span className="font-mono-num">{profile.city}</span>
        </div>

        <div className="my-auto flex flex-col items-center text-center">
          <div className="flex h-28 w-28 flex-col items-center justify-center rounded-2xl border-2 border-white/25 bg-[#11101E]/60 shadow-[4px_4px_0px_#080712]">
            <PixelMascot mood={mood} size={74} />
          </div>
          <div className="font-pixel mt-3 text-base font-bold tracking-wide text-white">
            {initials} · {profile.zodiac}
          </div>
          <div className="mt-1 flex items-center gap-2 text-xs text-white/75">
            <span className="font-mono-num">{profile.heightCm} см</span>
            {profile.isVerified && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#2CE8C6]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Верифицирован
                </span>
              </>
            )}
          </div>
        </div>

        <div className="h-14" />
      </div>
    </div>
  );
};
