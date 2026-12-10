import React from 'react';

interface PixelIconProps {
  className?: string;
}

export const PixelHeart: React.FC<PixelIconProps> = ({ className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <path d="M3 2h3v1h1v1h2V3h1V2h3v1h1v1h1v4h-1v2h-1v1h-1v1h-1v1h-1v1H7v-1H6v-1H5v-1H4v-1H3V8H2V4h1V3h0z" />
    <rect x="4" y="4" width="2" height="2" fill="#FFFFFF" fillOpacity="0.45" />
  </svg>
);

export const PixelFlame: React.FC<PixelIconProps> = ({ className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <path d="M7 1h2v2h1v1h1v2h1v1h1v4h-1v2h-1v1H5v-1H4v-2H3V8h1V6h1V4h1V3h1V1z" />
    <path d="M7 6h2v2h1v3H9v2H7v-2H6V8h1V6z" fill="#FFD147" />
  </svg>
);

export const PixelMask: React.FC<PixelIconProps> = ({ className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <path d="M2 5h12v1h1v4h-1v1h-3v-1H9V9H7v1H5v1H2v-1H1V6h1V5z" />
    <rect x="3" y="7" width="3" height="2" fill="#11101E" />
    <rect x="10" y="7" width="3" height="2" fill="#11101E" />
    <rect x="4" y="7" width="1" height="1" fill="#2CE8C6" />
    <rect x="11" y="7" width="1" height="1" fill="#2CE8C6" />
  </svg>
);

export const PixelCrown: React.FC<PixelIconProps> = ({ className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <path d="M1 4h2v2h1v1h2V4h1V2h2v2h1v3h2V6h1V4h2v9H1V4z" />
    <rect x="3" y="10" width="2" height="1" fill="#FF3E6C" />
    <rect x="7" y="9" width="2" height="2" fill="#2CE8C6" />
    <rect x="11" y="10" width="2" height="1" fill="#FF3E6C" />
  </svg>
);

export const PixelBolt: React.FC<PixelIconProps> = ({ className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <path d="M9 1H6v2H5v2H4v2H3v2h4v2H6v2H5v2h3v-2h1v-2h1V9h2V7h1V5H9V3h1V1H9z" />
  </svg>
);

export const PixelStar: React.FC<PixelIconProps> = ({ className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <path d="M7 1h2v4h4v2h-2v2h1v4h-2v-1H9v-1H7v1H6v1H4V9h1V7H3V5h4V1z" />
    <rect x="7" y="5" width="2" height="2" fill="#FFFFFF" fillOpacity="0.45" />
  </svg>
);

export const PixelSparkle: React.FC<PixelIconProps> = ({ className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <path d="M7 1h2v4h1v1h1v1h4v2h-4v1h-1v1H9v4H7v-4H6v-1H5V9H1V7h4V6h1V5h1V1z" />
  </svg>
);

export const PixelWheelIcon: React.FC<PixelIconProps> = ({ className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <path d="M5 1h6v1h2v1h1v2h1v6h-1v2h-1v1h-2v1H5v-1H3v-1H2v-2H1V5h1V3h1V2h2V1z" fill="#FFD147" />
    <rect x="5" y="3" width="6" height="10" fill="#FF3E6C" />
    <rect x="3" y="5" width="10" height="6" fill="#2CE8C6" />
    <rect x="6" y="6" width="4" height="4" fill="#1D1A33" />
    <rect x="7" y="7" width="2" height="2" fill="#FFFFFF" />
  </svg>
);

export const PixelDice: React.FC<PixelIconProps> = ({ className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <path d="M2 2h12v12H2V2z" />
    <rect x="4" y="4" width="2" height="2" fill="#11101E" />
    <rect x="10" y="4" width="2" height="2" fill="#11101E" />
    <rect x="7" y="7" width="2" height="2" fill="#11101E" />
    <rect x="4" y="10" width="2" height="2" fill="#11101E" />
    <rect x="10" y="10" width="2" height="2" fill="#11101E" />
  </svg>
);

export const PixelUserIcon: React.FC<PixelIconProps> = ({ className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <rect x="5" y="2" width="6" height="5" />
    <rect x="6" y="1" width="4" height="1" />
    <rect x="6" y="3" width="2" height="1" fill="#FFFFFF" fillOpacity="0.45" />
    <rect x="3" y="9" width="10" height="5" />
    <rect x="4" y="8" width="8" height="1" />
    <rect x="2" y="10" width="12" height="4" />
  </svg>
);

export const PixelPostIcon: React.FC<PixelIconProps> = ({ className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <path d="M2 2h12v9H7l-3 3v-3H2V2z" />
    <rect x="4" y="4" width="8" height="1" fill="#11101E" />
    <rect x="4" y="6" width="6" height="1" fill="#11101E" />
    <rect x="4" y="8" width="4" height="1" fill="#11101E" />
  </svg>
);

export const PixelGamepadIcon: React.FC<PixelIconProps> = ({ className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 16 16" fill="currentColor" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <path d="M2 5h12v6h-2v2h-2v-2H6v2H4v-2H2V5z" />
    <rect x="4" y="7" width="3" height="1" fill="#11101E" />
    <rect x="5" y="6" width="1" height="3" fill="#11101E" />
    <rect x="10" y="6" width="1" height="1" fill="#FFD147" />
    <rect x="11" y="8" width="1" height="1" fill="#2CE8C6" />
  </svg>
);

export const PixelGiftSprite: React.FC<{ giftId: string; className?: string }> = ({
  giftId,
  className = 'h-7 w-7',
}) => {
  switch (giftId) {
    case 'coffee':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <rect x="5" y="1" width="1" height="2" fill="#FFD147" />
          <rect x="8" y="1" width="1" height="2" fill="#FFD147" />
          <rect x="3" y="4" width="8" height="9" fill="#FFF8EE" />
          <rect x="4" y="5" width="6" height="2" fill="#8B5A2B" />
          <rect x="11" y="6" width="2" height="4" fill="#FFF8EE" />
          <rect x="11" y="7" width="1" height="2" fill="#1B1930" />
          <rect x="2" y="13" width="10" height="2" fill="#2CE8C6" />
        </svg>
      );
    case 'rose':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <rect x="5" y="2" width="6" height="5" fill="#FF3E6C" />
          <rect x="6" y="3" width="4" height="3" fill="#FF85A1" />
          <rect x="7" y="7" width="2" height="7" fill="#2CE8C6" />
          <rect x="4" y="9" width="3" height="2" fill="#2CE8C6" />
          <rect x="9" y="10" width="3" height="2" fill="#2CE8C6" />
        </svg>
      );
    case 'vinyl':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <path d="M5 2h6v1h2v2h1v6h-1v2h-2v1H5v-1H3v-2H2V5h1V3h2V2z" fill="#23203A" />
          <rect x="6" y="6" width="4" height="4" fill="#A78BFA" />
          <rect x="7" y="7" width="2" height="2" fill="#FFD147" />
        </svg>
      );
    case 'joystick':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <rect x="6" y="2" width="4" height="4" fill="#FF3E6C" />
          <rect x="7" y="6" width="2" height="3" fill="#CBD5E1" />
          <rect x="2" y="9" width="12" height="5" fill="#475569" />
          <rect x="10" y="10" width="2" height="2" fill="#FFD147" />
          <rect x="4" y="10" width="2" height="2" fill="#2CE8C6" />
        </svg>
      );
    case 'crown':
      return <PixelCrown className={`${className} text-[#FFD147]`} />;
    case 'diamond':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <path d="M4 3h8l3 4-7 7-7-7 3-4z" fill="#38BDF8" />
          <rect x="5" y="4" width="6" height="3" fill="#BAE6FD" />
          <rect x="7" y="7" width="2" height="5" fill="#7DD3FC" />
        </svg>
      );
    case 'dragon':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
          <path d="M3 5h3V3h4v2h3v4h-2v3H9v2H5v-2H3V5z" fill="#FFD147" />
          <rect x="5" y="6" width="2" height="2" fill="#FF3E6C" />
          <rect x="9" y="6" width="2" height="2" fill="#FF3E6C" />
          <rect x="6" y="10" width="4" height="2" fill="#FF6B35" />
        </svg>
      );
    default:
      return <PixelHeart className={`${className} text-[#FF3E6C]`} />;
  }
};

/**
 * Animated 2D Pixel Cartoon Mascot ("Вайбик") with squash-bounce, blinking eyes, & interactive boop
 */
export const PixelMascot: React.FC<{
  mood?: 'happy' | 'love' | 'mystery' | 'party';
  size?: number;
  className?: string;
}> = ({ mood = 'happy', size = 48, className = '' }) => {
  const [booped, setBooped] = React.useState(false);

  const bodyColor =
    mood === 'love'
      ? '#FF3E6C'
      : mood === 'mystery'
        ? '#A78BFA'
        : mood === 'party'
          ? '#FFD147'
          : '#2CE8C6';
  const cheekColor = mood === 'love' ? '#FFD147' : '#FF7AA2';

  const handleBoop = () => {
    setBooped(true);
    window.setTimeout(() => setBooped(false), 380);
  };

  return (
    <div
      onClick={handleBoop}
      className={`relative inline-flex cursor-pointer items-center justify-center select-none ${
        booped ? 'anim-pixel-squash' : 'anim-pixel-bob'
      } ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {/* Orbiting tiny 2D cartoon sparkle */}
      <svg
        viewBox="0 0 6 6"
        shapeRendering="crispEdges"
        className="anim-pixel-orbit pointer-events-none absolute -right-1 -top-1 h-2.5 w-2.5 text-[#FFD147]"
        fill="currentColor"
      >
        <rect x="2" y="0" width="2" height="6" />
        <rect x="0" y="2" width="6" height="2" />
      </svg>

      <svg
        viewBox="0 0 20 20"
        width={size}
        height={size}
        shapeRendering="crispEdges"
        className="pixelated drop-shadow-[2px_3px_0px_rgba(10,8,22,0.75)]"
      >
        {/* Cute pixel cat/spark ears */}
        <rect x="3" y="2" width="3" height="3" fill={bodyColor} />
        <rect x="14" y="2" width="3" height="3" fill={bodyColor} />
        <rect x="4" y="3" width="1" height="2" fill="#FFFFFF" fillOpacity="0.45" />
        <rect x="15" y="3" width="1" height="2" fill="#FFFFFF" fillOpacity="0.45" />

        {/* Main chunky cartoon body */}
        <rect x="3" y="5" width="14" height="11" fill={bodyColor} />
        <rect x="2" y="7" width="16" height="7" fill={bodyColor} />
        <rect x="5" y="16" width="3" height="2" fill={bodyColor} />
        <rect x="12" y="16" width="3" height="2" fill={bodyColor} />

        {/* Top specular cartoon highlight */}
        <rect x="5" y="6" width="6" height="1" fill="#FFFFFF" fillOpacity="0.5" />

        {/* Animated Eyes */}
        {mood === 'love' ? (
          <g className="anim-pixel-heart" style={{ transformOrigin: '10px 10px' }}>
            <rect x="5" y="9" width="3" height="2" fill="#FFF8EE" />
            <rect x="6" y="11" width="1" height="1" fill="#FFF8EE" />
            <rect x="12" y="9" width="3" height="2" fill="#FFF8EE" />
            <rect x="13" y="11" width="1" height="1" fill="#FFF8EE" />
          </g>
        ) : mood === 'mystery' ? (
          <>
            <rect x="4" y="8" width="12" height="3" fill="#11101E" />
            <rect x="5" y="9" width="2" height="1" fill="#2CE8C6" />
            <rect x="12" y="9" width="2" height="1" fill="#2CE8C6" />
          </>
        ) : (
          <g className="anim-pixel-blink">
            <rect x="6" y="9" width="2" height="3" fill="#11101E" />
            <rect x="12" y="9" width="2" height="3" fill="#11101E" />
            <rect x="6" y="9" width="1" height="1" fill="#FFFFFF" />
            <rect x="12" y="9" width="1" height="1" fill="#FFFFFF" />
          </g>
        )}

        {/* Cheeks + Smile */}
        <rect x="4" y="12" width="2" height="1" fill={cheekColor} />
        <rect x="14" y="12" width="2" height="1" fill={cheekColor} />
        <rect x="8" y="13" width="4" height="1" fill="#11101E" />
        <rect x="9" y="14" width="2" height="1" fill="#11101E" />
      </svg>
    </div>
  );
};

export const PixelCrystalBallIcon: React.FC<PixelIconProps> = ({ className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <path d="M5 2h6v1h2v2h1v4h-1v2h-2v1H5v-1H3V9H2V5h1V3h2V2z" fill="#A78BFA" />
    <rect x="5" y="4" width="3" height="2" fill="#E9D5FF" />
    <rect x="9" y="7" width="2" height="2" fill="#2CE8C6" />
    <rect x="4" y="12" width="8" height="2" fill="#FFD147" />
    <rect x="3" y="14" width="10" height="1" fill="#11101E" />
  </svg>
);

export const PixelTrophyIcon: React.FC<PixelIconProps> = ({ className = 'h-5 w-5' }) => (
  <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={className} aria-hidden="true">
    <rect x="4" y="2" width="8" height="6" fill="#FFD147" />
    <rect x="2" y="3" width="2" height="3" fill="#F59E0B" />
    <rect x="12" y="3" width="2" height="3" fill="#F59E0B" />
    <rect x="5" y="8" width="6" height="2" fill="#F59E0B" />
    <rect x="7" y="10" width="2" height="3" fill="#FFD147" />
    <rect x="4" y="13" width="8" height="2" fill="#FF3E6C" />
    <rect x="6" y="3" width="2" height="3" fill="#FFF8EE" fillOpacity="0.55" />
  </svg>
);

export const PixelGiftBoxSprite: React.FC<{ className?: string; wobbling?: boolean }> = ({
  className = 'h-9 w-9',
  wobbling = true,
}) => (
  <svg
    viewBox="0 0 16 16"
    shapeRendering="crispEdges"
    className={`${className} pixelated ${wobbling ? 'anim-gift-wobble' : ''}`}
    aria-hidden="true"
  >
    {/* Ribbon bow */}
    <rect x="4" y="1" width="3" height="2" fill="#FFD147" />
    <rect x="9" y="1" width="3" height="2" fill="#FFD147" />
    <rect x="7" y="2" width="2" height="2" fill="#FF9F1C" />
    {/* Box lid */}
    <rect x="1" y="4" width="14" height="3" fill="#FF3E6C" />
    <rect x="7" y="4" width="2" height="3" fill="#FFD147" />
    {/* Box body */}
    <rect x="2" y="7" width="12" height="8" fill="#A78BFA" />
    <rect x="7" y="7" width="2" height="8" fill="#FFD147" />
    <rect x="2" y="10" width="12" height="2" fill="#FFD147" />
    {/* Highlights */}
    <rect x="3" y="5" width="3" height="1" fill="#FFFFFF" fillOpacity="0.45" />
    <rect x="3" y="8" width="2" height="1" fill="#FFFFFF" fillOpacity="0.35" />
  </svg>
);

/**
 * Animated 2D Pixel Cartoon Numerologist Mini-Agent ("Аркадий") with starry wizard hat & levitating crystal orb
 */
export const PixelNumerologistMascot: React.FC<{
  size?: number;
  casting?: boolean;
  className?: string;
}> = ({ size = 64, casting = false, className = '' }) => {
  const [booped, setBooped] = React.useState(false);

  const handleBoop = () => {
    setBooped(true);
    window.setTimeout(() => setBooped(false), 380);
  };

  return (
    <div
      onClick={handleBoop}
      className={`relative inline-flex cursor-pointer items-center justify-center select-none ${
        booped || casting ? 'anim-pixel-squash' : 'anim-pixel-bob'
      } ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {/* Floating glowing pixel crystal orb */}
      <svg
        viewBox="0 0 8 8"
        shapeRendering="crispEdges"
        className="anim-orb-float pointer-events-none absolute -right-1.5 bottom-1 h-5 w-5 drop-shadow-[0_0_6px_rgba(44,232,198,0.8)]"
      >
        <rect x="2" y="1" width="4" height="6" fill="#2CE8C6" />
        <rect x="1" y="2" width="6" height="4" fill="#2CE8C6" />
        <rect x="2" y="2" width="2" height="2" fill="#FFFFFF" fillOpacity="0.8" />
        <rect x="4" y="4" width="2" height="1" fill="#A78BFA" />
      </svg>

      {/* Orbiting gold star */}
      <svg
        viewBox="0 0 6 6"
        shapeRendering="crispEdges"
        className="anim-pixel-orbit pointer-events-none absolute -left-1 top-1 h-3 w-3 text-[#FFD147]"
        fill="currentColor"
      >
        <rect x="2" y="0" width="2" height="6" />
        <rect x="0" y="2" width="6" height="2" />
      </svg>

      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        shapeRendering="crispEdges"
        className="pixelated drop-shadow-[2px_3px_0px_rgba(10,8,22,0.82)]"
      >
        {/* Pointed Pixel Wizard Hat */}
        <rect x="10" y="1" width="4" height="2" fill="#6D28D9" />
        <rect x="8" y="3" width="8" height="2" fill="#7C3AED" />
        <rect x="6" y="5" width="12" height="3" fill="#5B21B6" />
        <rect x="3" y="8" width="18" height="2" fill="#4C1D95" />
        {/* Golden hat band & pixel star */}
        <rect x="6" y="7" width="12" height="1" fill="#FFD147" />
        <rect x="11" y="4" width="2" height="2" fill="#FFD147" />
        {/* Cute mystic pixel body */}
        <rect x="5" y="10" width="14" height="10" fill="#A78BFA" />
        <rect x="4" y="12" width="16" height="6" fill="#A78BFA" />
        {/* Cloak collar */}
        <rect x="6" y="18" width="12" height="3" fill="#312E81" />
        <rect x="10" y="18" width="4" height="2" fill="#FFD147" />
        {/* Glowing animated eyes */}
        <g className="anim-pixel-blink">
          <rect x="7" y="12" width="3" height="3" fill="#11101E" />
          <rect x="14" y="12" width="3" height="3" fill="#11101E" />
          <rect x="8" y="12" width="2" height="2" fill={casting ? '#FFD147' : '#2CE8C6'} />
          <rect x="15" y="12" width="2" height="2" fill={casting ? '#FFD147' : '#2CE8C6'} />
        </g>
        {/* Rosy cheeks + smile */}
        <rect x="5" y="15" width="2" height="1" fill="#FF3E6C" />
        <rect x="17" y="15" width="2" height="1" fill="#FF3E6C" />
        <rect x="10" y="16" width="4" height="1" fill="#11101E" />
      </svg>
    </div>
  );
};

/**
 * Rich, cohesive 2D Pixel-Cartoon Backdrop:
 * - Dark mode: Retro-modern twilight sky, crescent pixel moon, twinkling stars, shooting pixel comets, and low-contrast pixel city skyline with warm lit windows
 * - Light mode: Airy pastel cartoon sky with crisp layered pixel clouds, soft sunlit halo, and soft horizon hills
 */
export const PixelSkyBackdrop: React.FC = () => (
  <div
    aria-hidden="true"
    className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
  >
    {/* DARK MODE: Pixel Crescent Moon + Shooting Comets + Twinkling Stars */}
    <div className="hidden dark:block">
      {/* Pixel Crescent Moon */}
      <svg
        className="absolute right-[7%] top-[6%] h-16 w-16 opacity-80 drop-shadow-[0_0_24px_rgba(255,209,71,0.35)]"
        viewBox="0 0 16 16"
        shapeRendering="crispEdges"
      >
        <path
          d="M6 1h5v1h2v2h1v4h-1v3h-2v2H6v-1H4v-2H3V6h1V4h2V2h0z"
          fill="#FFD147"
        />
        <path
          d="M8 2h4v2h1v4h-1v2H9v1H7V9H6V5h1V3h1V2z"
          fill="#120E24"
        />
        <rect x="5" y="5" width="1" height="2" fill="#FFF8EE" fillOpacity="0.65" />
      </svg>

      {/* Shooting Pixel Comets */}
      <div
        className="anim-shooting-star absolute left-[12%] top-[10%] h-[3px] w-16 rotate-[28deg]"
        style={{
          background: 'linear-gradient(90deg, transparent 0%, rgba(44,232,198,0.4) 50%, #FFF8EE 100%)',
        }}
      />
      <div
        className="anim-shooting-star absolute left-[55%] top-[6%] h-[3px] w-14 rotate-[28deg]"
        style={{
          animationDelay: '3.6s',
          background: 'linear-gradient(90deg, transparent 0%, rgba(255,62,108,0.45) 55%, #FFD147 100%)',
        }}
      />

      {/* Crisp Twinkling Pixel Stars */}
      {[
        { left: '6%', top: '12%', size: 'h-3.5 w-3.5', color: 'text-[#FFD147]', delay: '0s' },
        { left: '22%', top: '7%', size: 'h-2.5 w-2.5', color: 'text-[#2CE8C6]', delay: '0.8s' },
        { left: '38%', top: '16%', size: 'h-2 w-2', color: 'text-white/70', delay: '1.4s' },
        { left: '68%', top: '14%', size: 'h-3 w-3', color: 'text-[#FF3E6C]', delay: '0.4s' },
        { left: '84%', top: '26%', size: 'h-3.5 w-3.5', color: 'text-[#A78BFA]', delay: '1.1s' },
        { left: '14%', top: '38%', size: 'h-2.5 w-2.5', color: 'text-[#38BDF8]', delay: '1.9s' },
        { left: '91%', top: '42%', size: 'h-2.5 w-2.5', color: 'text-[#FFD147]', delay: '0.5s' },
      ].map((star, idx) => (
        <svg
          key={idx}
          className={`anim-pixel-twinkle absolute ${star.size} ${star.color}`}
          style={{ left: star.left, top: star.top, animationDelay: star.delay }}
          viewBox="0 0 8 8"
          fill="currentColor"
          shapeRendering="crispEdges"
        >
          <rect x="3" y="0" width="2" height="8" />
          <rect x="0" y="3" width="8" height="2" />
        </svg>
      ))}

      {/* Crisp Low-Contrast 2D Pixel City Skyline Horizon (Night) */}
      <svg
        className="absolute inset-x-0 bottom-0 h-36 w-full opacity-55 sm:h-44"
        viewBox="0 0 320 64"
        preserveAspectRatio="none"
        shapeRendering="crispEdges"
      >
        {/* Distant purple horizon towers */}
        <path
          d="M0 64V40h14V26h18v12h12V18h20v20h14V30h24v10h16V14h18v24h18V28h22v12h14V20h20v18h16V32h22v8h16V16h20v26h16V26h20v38H0z"
          fill="#1B1538"
        />
        {/* Foreground darker pixel rooftops */}
        <path
          d="M0 64V48h20V36h22v14h16V30h16v18h20V42h24v8h18V34h24v16h18V38h20v12h18V28h20v22h18V40h22v10h16V34h28v30H0z"
          fill="#120E26"
        />
        {/* Tiny warm lit pixel windows */}
        <rect x="24" y="40" width="2" height="2" fill="#FFD147" fillOpacity="0.65" />
        <rect x="30" y="44" width="2" height="2" fill="#2CE8C6" fillOpacity="0.55" />
        <rect x="62" y="35" width="2" height="2" fill="#FF3E6C" fillOpacity="0.65" />
        <rect x="68" y="35" width="2" height="2" fill="#FFD147" fillOpacity="0.55" />
        <rect x="122" y="22" width="2" height="2" fill="#2CE8C6" fillOpacity="0.55" />
        <rect x="142" y="40" width="2" height="2" fill="#FFD147" fillOpacity="0.65" />
        <rect x="148" y="44" width="2" height="2" fill="#A78BFA" fillOpacity="0.6" />
        <rect x="218" y="34" width="2" height="2" fill="#FFD147" fillOpacity="0.65" />
        <rect x="224" y="38" width="2" height="2" fill="#FF3E6C" fillOpacity="0.55" />
        <rect x="274" y="24" width="2" height="2" fill="#2CE8C6" fillOpacity="0.6" />
        <rect x="296" y="40" width="2" height="2" fill="#FFD147" fillOpacity="0.6" />
      </svg>
    </div>

    {/* LIGHT MODE: Crisp Modern 2D Pixel Daylight Clouds + Pastel Pixel Horizon */}
    <div className="block dark:hidden">
      {/* Soft warm pixel sun */}
      <svg
        className="absolute right-[8%] top-[5%] h-16 w-16 opacity-70"
        viewBox="0 0 16 16"
        shapeRendering="crispEdges"
      >
        <rect x="4" y="2" width="8" height="12" fill="#FFD147" fillOpacity="0.35" />
        <rect x="2" y="4" width="12" height="8" fill="#FFD147" fillOpacity="0.35" />
        <rect x="5" y="4" width="6" height="8" fill="#FFD147" fillOpacity="0.7" />
        <rect x="4" y="5" width="8" height="6" fill="#FFD147" fillOpacity="0.7" />
      </svg>

      {/* Layered drifting 2D pixel cartoon clouds */}
      <svg
        className="anim-pixel-cloud absolute left-[4%] top-[10%] w-32 opacity-75"
        viewBox="0 0 32 14"
        shapeRendering="crispEdges"
      >
        <rect x="8" y="2" width="10" height="4" fill="#FFFFFF" />
        <rect x="4" y="5" width="22" height="5" fill="#FFFFFF" />
        <rect x="2" y="8" width="28" height="4" fill="#FFFFFF" />
        <rect x="2" y="11" width="28" height="2" fill="#E6DEFA" />
      </svg>
      <svg
        className="anim-pixel-cloud absolute right-[6%] top-[24%] w-36 opacity-70"
        style={{ animationDelay: '3s' }}
        viewBox="0 0 32 14"
        shapeRendering="crispEdges"
      >
        <rect x="10" y="2" width="12" height="4" fill="#FFFFFF" />
        <rect x="5" y="5" width="22" height="5" fill="#FFFFFF" />
        <rect x="2" y="8" width="28" height="4" fill="#FFFFFF" />
        <rect x="2" y="11" width="28" height="2" fill="#D5F6EE" />
      </svg>
      <svg
        className="anim-pixel-cloud absolute left-[18%] top-[54%] w-24 opacity-55"
        style={{ animationDelay: '5.5s' }}
        viewBox="0 0 32 14"
        shapeRendering="crispEdges"
      >
        <rect x="8" y="2" width="10" height="4" fill="#FFFFFF" />
        <rect x="3" y="6" width="24" height="5" fill="#FFFFFF" />
        <rect x="3" y="10" width="24" height="2" fill="#FDE2EA" />
      </svg>

      {/* Soft pastel pixel skyline silhouette at horizon */}
      <svg
        className="absolute inset-x-0 bottom-0 h-28 w-full opacity-55 sm:h-36"
        viewBox="0 0 320 56"
        preserveAspectRatio="none"
        shapeRendering="crispEdges"
      >
        <path
          d="M0 56V36h22V24h20v12h18V20h24v18h18V28h26v10h16V18h22v20h20V30h24v8h18V22h22v16h18V30h26v8h26v18H0z"
          fill="#E9E1F9"
        />
        <path
          d="M0 56V44h28V34h24v12h22V38h26v8h24V34h28v12h24V40h28v8h24V32h26v14h24V38h42v18H0z"
          fill="#DCD2F4"
        />
      </svg>
    </div>
  </div>
);
