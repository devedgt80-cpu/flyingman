import React from 'react';

export interface HeroSkinConfig {
  id: string;
  name: string;
  suitPrimary: string;
  suitSecondary: string;
  capeColor: string;
  flamePrimary: string;
  flameSecondary: string;
  beltColor: string;
  maskColor: string;
  symbol: string;
}

export const HERO_SKINS: Record<string, HeroSkinConfig> = {
  classic: {
    id: 'classic',
    name: 'البطل الكلاسيكي',
    suitPrimary: '#2563eb',
    suitSecondary: '#1d4ed8',
    capeColor: '#e11d48',
    flamePrimary: '#fde047',
    flameSecondary: '#ef4444',
    beltColor: '#fbbf24',
    maskColor: '#dc2626',
    symbol: '⚡',
  },
  golden: {
    id: 'golden',
    name: 'حارس الذهب',
    suitPrimary: '#d97706',
    suitSecondary: '#b45309',
    capeColor: '#78350f',
    flamePrimary: '#fef08a',
    flameSecondary: '#f59e0b',
    beltColor: '#fef08a',
    maskColor: '#92400e',
    symbol: '⭐',
  },
  cyber: {
    id: 'cyber',
    name: 'السايبر المستقبلي',
    suitPrimary: '#06b6d4',
    suitSecondary: '#0891b2',
    capeColor: '#a855f7',
    flamePrimary: '#67e8f9',
    flameSecondary: '#c084fc',
    beltColor: '#22d3ee',
    maskColor: '#9333ea',
    symbol: '💠',
  },
  phoenix: {
    id: 'phoenix',
    name: 'طائر الفينيق الناري',
    suitPrimary: '#ea580c',
    suitSecondary: '#c2410c',
    capeColor: '#991b1b',
    flamePrimary: '#fef08a',
    flameSecondary: '#dc2626',
    beltColor: '#f97316',
    maskColor: '#b91c1c',
    symbol: '🔥',
  },
  emerald: {
    id: 'emerald',
    name: 'فارس الزمرد',
    suitPrimary: '#059669',
    suitSecondary: '#047857',
    capeColor: '#064e3b',
    flamePrimary: '#a7f3d0',
    flameSecondary: '#10b981',
    beltColor: '#34d399',
    maskColor: '#065f46',
    symbol: '🛡️',
  },
  cosmic: {
    id: 'cosmic',
    name: 'المستكشف الكوني',
    suitPrimary: '#6366f1',
    suitSecondary: '#4338ca',
    capeColor: '#312e81',
    flamePrimary: '#c7d2fe',
    flameSecondary: '#818cf8',
    beltColor: '#a5b4fc',
    maskColor: '#3730a3',
    symbol: '🪐',
  },
};

interface HeroAvatarProps {
  skinId?: string;
  isBoosting?: boolean;
  isHit?: boolean;
  hasShield?: boolean;
  hasMagnet?: boolean;
  isSputtering?: boolean;
  isBraking?: boolean;
  vx?: number; // -1 to 1 (negative = forward, positive = backward)
  vy?: number; // -1 to 1 (negative = up, positive = down)
  tiltAngle?: number;
  size?: number;
  className?: string;
}

export const HeroAvatar: React.FC<HeroAvatarProps> = ({
  skinId = 'classic',
  isBoosting = false,
  isHit = false,
  hasShield = false,
  hasMagnet = false,
  isSputtering = false,
  isBraking = false,
  vx = 0,
  vy = 0,
  tiltAngle = 0,
  size = 120,
  className = '',
}) => {
  const skin = HERO_SKINS[skinId] || HERO_SKINS.classic;

  // Compute aerodynamic transformation
  // Base flight orientation is facing towards the flight stream (-88deg)
  const pitch = tiltAngle || (vy * 18 + (vx < 0 ? -8 : vx > 0 ? 12 : 0));
  const stretchX = isBoosting || vx < -0.2 ? 1.08 : isBraking || vx > 0.2 ? 0.92 : 1;
  const stretchY = isBoosting || vx < -0.2 ? 0.95 : isBraking || vx > 0.2 ? 1.05 : 1;

  return (
    <div
      className={`relative select-none pointer-events-none transition-transform duration-75 ${
        isHit ? 'animate-pulse opacity-70' : ''
      } ${className}`}
      style={{
        width: size,
        height: size,
        transform: `rotate(${pitch}deg) scale(${stretchX}, ${stretchY})`,
        transformOrigin: '50% 50%',
      }}
    >
      {/* Shield Aura */}
      {hasShield && (
        <div
          className="absolute -inset-4 rounded-full border-2 border-cyan-400 bg-cyan-400/20 animate-ping duration-1000"
          style={{ animationDuration: '2s' }}
        />
      )}
      {hasShield && (
        <div className="absolute -inset-3 rounded-full border-2 border-cyan-300/80 bg-cyan-500/15 shadow-[0_0_25px_#22d3ee] animate-pulse" />
      )}

      {/* Magnet Aura */}
      {hasMagnet && (
        <div className="absolute -inset-3 rounded-full border-2 border-yellow-400/60 shadow-[0_0_20px_#facc15] animate-spin" />
      )}

      {/* Aerodynamic Speed Lines when rushing forward / boosting */}
      {(isBoosting || vx < -0.3) && (
        <div className="absolute -left-6 top-1/2 -translate-y-1/2 flex flex-col gap-1.5 opacity-80">
          <div className="w-8 h-0.5 bg-gradient-to-r from-transparent via-cyan-300 to-white rounded-full animate-pulse" />
          <div className="w-12 h-0.5 bg-gradient-to-r from-transparent via-amber-300 to-white rounded-full animate-pulse" />
          <div className="w-6 h-0.5 bg-gradient-to-r from-transparent via-cyan-300 to-white rounded-full animate-pulse" />
        </div>
      )}

      {/* Airbrake Wind Shockwave when maneuvering backward */}
      {(isBraking || vx > 0.3) && (
        <div className="absolute -right-3 top-1/2 -translate-y-1/2 w-4 h-16 rounded-full border-r-2 border-white/60 blur-[0.5px] animate-ping" />
      )}

      <svg
        viewBox="0 0 220 250"
        className="w-full h-full drop-shadow-[0_10px_22px_rgba(0,0,0,0.6)]"
      >
        <defs>
          <linearGradient id={`suit-${skin.id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={skin.suitPrimary} />
            <stop offset="1" stopColor={skin.suitSecondary} />
          </linearGradient>
          <linearGradient id={`flame-${skin.id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={skin.flamePrimary} />
            <stop offset="0.5" stopColor={isBoosting ? '#fbbf24' : '#fb923c'} />
            <stop offset="1" stopColor={skin.flameSecondary} />
          </linearGradient>
          <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        <g className="hero-body">
          {/* Flying Cape with dynamic speed flutter */}
          <path
            d={
              isBoosting || vx < -0.2
                ? 'M84 76 C 145 60 190 75 205 110 C 220 135 200 185 165 180 C 175 150 155 130 118 126 Z'
                : isBraking || vx > 0.2
                ? 'M84 76 C 130 68 165 88 172 130 C 180 160 168 200 145 190 C 158 160 145 140 118 126 Z'
                : 'M84 76 C 140 62 182 80 190 120 C 205 148 190 195 158 190 C 168 158 152 138 118 126 Z'
            }
            fill={skin.capeColor}
            className="origin-[15%_15%] transition-all duration-150 animate-pulse"
          />

          {/* Jetpack Device */}
          <g>
            <rect x="120" y="84" width="30" height="54" rx="12" fill="#475569" />
            <rect x="125" y="92" width="20" height="16" rx="7" fill="#94a3b8" />
            <circle cx="135" cy="122" r="6" fill="#f97316" />
          </g>

          {/* Thruster Jet Plasma Flame */}
          {!isSputtering && (
            <path
              d={
                isBoosting || vx < -0.3
                  ? 'M135 136 C 155 175 155 230 135 255 C 115 230 115 175 135 136 Z'
                  : isBraking || vx > 0.3
                  ? 'M135 136 C 142 148 140 162 135 172 C 130 162 128 148 135 136 Z'
                  : 'M135 136 C 146 156 144 180 135 198 C 126 180 124 156 135 136 Z'
              }
              fill={`url(#flame-${skin.id})`}
              filter="url(#glow)"
              className="origin-[50%_0%] animate-pulse"
            />
          )}

          {/* Legs */}
          <rect
            x="86"
            y="128"
            width="16"
            height="44"
            rx="8"
            fill={skin.suitSecondary}
            transform="rotate(8 94 130)"
          />
          <rect
            x="106"
            y="128"
            width="16"
            height="46"
            rx="8"
            fill={skin.suitSecondary}
            transform="rotate(-6 114 130)"
          />
          {/* Boots */}
          <circle cx="98" cy="175" r="10" fill={skin.capeColor} />
          <circle cx="112" cy="179" r="10" fill={skin.capeColor} />

          {/* Main Torso */}
          <path
            d="M78 82 Q100 70 122 82 L118 132 Q100 146 82 132 Z"
            fill={`url(#suit-${skin.id})`}
          />

          {/* Golden Belt */}
          <rect x="80" y="122" width="40" height="11" rx="5.5" fill={skin.beltColor} />

          {/* Chest Superhero Emblem */}
          <circle cx="100" cy="101" r="13" fill="#ffffff" opacity="0.9" />
          <text
            x="100"
            y="106"
            textAnchor="middle"
            fontSize="14"
            fontWeight="bold"
            fill={skin.suitPrimary}
          >
            {skin.symbol}
          </text>

          {/* Arms */}
          <path
            d={
              vx < -0.2
                ? 'M82 86 C 58 80 40 84 24 90'
                : 'M82 86 C 64 82 48 86 33 95'
            }
            stroke={`url(#suit-${skin.id})`}
            strokeWidth="15"
            fill="none"
            strokeLinecap="round"
          />
          <circle cx={vx < -0.2 ? 22 : 29} cy={vx < -0.2 ? 92 : 97} r="9" fill="#f8c98b" />

          {/* Head & Skin */}
          <circle cx="100" cy="52" r="24" fill="#f8c98b" />

          {/* Hair */}
          <path
            d="M76 52 A24 24 0 0 1 124 52 C 122 34 112 26 100 26 C 86 26 78 36 76 52 Z"
            fill="#3e2723"
          />

          {/* Hero Mask */}
          <path
            d="M78 50 Q100 42 122 50 L122 58 Q100 66 78 58 Z"
            fill={skin.maskColor}
          />

          {/* Expressive Eyes */}
          <ellipse cx="92" cy="53" rx="5" ry="4" fill="#ffffff" />
          <ellipse cx="108" cy="53" rx="5" ry="4" fill="#ffffff" />
          <circle cx="91" cy="53.5" r="2.2" fill="#0f172a" />
          <circle cx="109" cy="53.5" r="2.2" fill="#0f172a" />

          {/* Confident Smile */}
          <path
            d="M93 66 Q100 73 107 66"
            stroke="#9a3412"
            strokeWidth="2.5"
            fill="none"
            strokeLinecap="round"
          />
        </g>
      </svg>
    </div>
  );
};
