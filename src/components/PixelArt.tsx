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

/**
 * Ambient low-contrast 2D pixel stars & drifting cartoon pixel clouds behind the app canvas
 */
export const PixelSkyBackdrop: React.FC = () => (
  <div
    aria-hidden="true"
    className="pointer-events-none fixed inset-0 z-0 overflow-hidden opacity-65 dark:opacity-75"
  >
    {/* Pixel Stars */}
    <svg
      className="anim-pixel-twinkle absolute left-[8%] top-[14%] h-4 w-4 text-[#FFD147]"
      viewBox="0 0 8 8"
      fill="currentColor"
      shapeRendering="crispEdges"
    >
      <rect x="3" y="0" width="2" height="8" />
      <rect x="0" y="3" width="8" height="2" />
    </svg>
    <svg
      className="anim-pixel-twinkle absolute right-[12%] top-[18%] h-3.5 w-3.5 text-[#2CE8C6]"
      style={{ animationDelay: '0.7s' }}
      viewBox="0 0 8 8"
      fill="currentColor"
      shapeRendering="crispEdges"
    >
      <rect x="3" y="0" width="2" height="8" />
      <rect x="0" y="3" width="8" height="2" />
    </svg>
    <svg
      className="anim-pixel-twinkle absolute left-[22%] bottom-[22%] h-3 w-3 text-[#FF3E6C]"
      style={{ animationDelay: '1.2s' }}
      viewBox="0 0 8 8"
      fill="currentColor"
      shapeRendering="crispEdges"
    >
      <rect x="3" y="0" width="2" height="8" />
      <rect x="0" y="3" width="8" height="2" />
    </svg>
    <svg
      className="anim-pixel-twinkle absolute right-[20%] bottom-[28%] h-4 w-4 text-[#A78BFA]"
      style={{ animationDelay: '0.35s' }}
      viewBox="0 0 8 8"
      fill="currentColor"
      shapeRendering="crispEdges"
    >
      <rect x="3" y="0" width="2" height="8" />
      <rect x="0" y="3" width="8" height="2" />
    </svg>

    {/* Subtle drifting 2D pixel cloud silhouettes */}
    <svg
      className="anim-pixel-cloud absolute left-[4%] top-[28%] w-24 text-[#A78BFA]/10 dark:text-[#A78BFA]/12"
      viewBox="0 0 24 10"
      fill="currentColor"
      shapeRendering="crispEdges"
    >
      <rect x="6" y="1" width="8" height="3" />
      <rect x="3" y="3" width="16" height="4" />
      <rect x="1" y="5" width="22" height="4" />
    </svg>
    <svg
      className="anim-pixel-cloud absolute right-[5%] top-[62%] w-28 text-[#2CE8C6]/10 dark:text-[#2CE8C6]/10"
      style={{ animationDelay: '2.5s' }}
      viewBox="0 0 24 10"
      fill="currentColor"
      shapeRendering="crispEdges"
    >
      <rect x="8" y="1" width="9" height="3" />
      <rect x="4" y="3" width="16" height="4" />
      <rect x="1" y="5" width="22" height="4" />
    </svg>
  </div>
);
