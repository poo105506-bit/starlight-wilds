import React from 'react';
import { HeroineId, PortraitMood } from '../game/types';

interface HeroinePortraitProps {
  heroineId: HeroineId | 'yeliuli';
  mood?: PortraitMood;
  size?: number;
  className?: string;
}

const PALETTES: Record<
  HeroineId | 'yeliuli',
  {
    hairMain: string;
    hairShade: string;
    hairHighlight: string;
    eyeColor: string;
    dressMain: string;
    dressAccent: string;
    aura: string;
    accessory: string;
  }
> = {
  liyue: {
    hairMain: '#dfd4ff',
    hairShade: '#9d7bea',
    hairHighlight: '#ffffff',
    eyeColor: '#8b5cf6',
    dressMain: '#4c1d95',
    dressAccent: '#fde68a',
    aura: '#d8b4fe',
    accessory: 'moon',
  },
  feiyan: {
    hairMain: '#fb7185',
    hairShade: '#be123c',
    hairHighlight: '#fed7aa',
    eyeColor: '#f59e0b',
    dressMain: '#881337',
    dressAccent: '#fb923c',
    aura: '#ff9248',
    accessory: 'ribbon',
  },
  xiyin: {
    hairMain: '#67e8f9',
    hairShade: '#0891b2',
    hairHighlight: '#f0fdfa',
    eyeColor: '#06b6d4',
    dressMain: '#164e63',
    dressAccent: '#f472b6',
    aura: '#38bdf8',
    accessory: 'prism',
  },
  yeliuli: {
    hairMain: '#1e1b4b',
    hairShade: '#09071a',
    hairHighlight: '#c084fc',
    eyeColor: '#e879f9',
    dressMain: '#180d2e',
    dressAccent: '#a855f7',
    aura: '#c084fc',
    accessory: 'feather',
  },
};

export const HeroinePortrait: React.FC<HeroinePortraitProps> = ({
  heroineId,
  mood = 'normal',
  size = 136,
  className = '',
}) => {
  const p = PALETTES[heroineId];
  const isBlush = mood === 'blush' || mood === 'vow' || mood === 'jealous';
  const isHappy = mood === 'happy' || mood === 'vow';
  const isJealous = mood === 'jealous';
  const isBattle = mood === 'battle';

  return (
    <div
      className={`portrait-wrap ${className}`}
      style={{ width: size, height: size }}
      aria-label={heroineId}
    >
      <svg viewBox="0 0 180 180" width={size} height={size} className="portrait-svg">
        <defs>
          <radialGradient id={`aura-${heroineId}`} cx="50%" cy="46%" r="54%">
            <stop offset="0%" stopColor={p.aura} stopOpacity="0.48" />
            <stop offset="70%" stopColor={p.aura} stopOpacity="0.12" />
            <stop offset="100%" stopColor={p.aura} stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`hair-${heroineId}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={p.hairMain} />
            <stop offset="100%" stopColor={p.hairShade} />
          </linearGradient>
          <linearGradient id={`shimmer-${heroineId}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={p.hairHighlight} stopOpacity="0" />
            <stop offset="50%" stopColor={p.hairHighlight} stopOpacity="0.72" />
            <stop offset="100%" stopColor={p.hairHighlight} stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Ambient Luminous Aura */}
        <circle cx="90" cy="86" r="82" fill={`url(#aura-${heroineId})`} />

        {/* Back Hair Silhouette */}
        <path
          d={
            heroineId === 'xiyin'
              ? 'M38 92 C35 45, 58 24, 90 24 C122 24, 145 45, 142 94 C140 124, 130 142, 118 148 L62 148 C50 142, 40 124, 38 92 Z'
              : 'M30 105 C28 45, 54 20, 90 20 C126 20, 152 45, 150 105 C148 146, 138 168, 126 176 L54 176 C42 168, 32 146, 30 105 Z'
          }
          fill={`url(#hair-${heroineId})`}
        />

        {/* Shoulders & Luminous Outfit */}
        <path
          d="M44 178 C48 146, 66 134, 90 134 C114 134, 132 146, 136 178 Z"
          fill={mood === 'vow' ? '#fff0f7' : p.dressMain}
          stroke={p.dressAccent}
          strokeWidth="2.5"
        />
        <path d="M74 136 L90 156 L106 136" fill="none" stroke={p.dressAccent} strokeWidth="2.5" />

        {/* Neck & Face */}
        <rect x="81" y="114" width="18" height="24" rx="8" fill="#ffe4d6" />
        <path
          d="M54 84 C54 54, 68 42, 90 42 C112 42, 126 54, 126 84 C126 112, 108 128, 90 128 C72 128, 54 112, 54 84 Z"
          fill="#ffeadf"
        />

        {/* Ears with Muse's Subtle Blush Gradient */}
        <ellipse cx="53" cy="90" rx="5.5" ry="9" fill={isBlush ? '#fda4af' : '#ffe2d4'} />
        <ellipse cx="127" cy="90" rx="5.5" ry="9" fill={isBlush ? '#fda4af' : '#ffe2d4'} />

        {/* Cheek Blush */}
        {isBlush && (
          <g opacity={mood === 'blush' || mood === 'vow' ? 0.72 : 0.45}>
            <ellipse cx="67" cy="100" rx="10" ry="5.5" fill="#fb7185" />
            <ellipse cx="113" cy="100" rx="10" ry="5.5" fill="#fb7185" />
          </g>
        )}

        {/* Expressive Eyes with Blink Animation */}
        <g className="portrait-eyes">
          {isHappy ? (
            <>
              <path d="M63 87 Q73 79 82 87" fill="none" stroke="#1e1b4b" strokeWidth="3.2" strokeLinecap="round" />
              <path d="M98 87 Q107 79 117 87" fill="none" stroke="#1e1b4b" strokeWidth="3.2" strokeLinecap="round" />
            </>
          ) : (
            <>
              <ellipse cx="73" cy="87" rx="8.5" ry="10" fill="#1e1b4b" />
              <ellipse cx="73" cy="88" rx="6.2" ry="7.2" fill={p.eyeColor} />
              <circle cx="70" cy="84" r="2.8" fill="#ffffff" />
              <circle cx="76" cy="92" r="1.4" fill="#ffffff" />

              <ellipse cx="107" cy="87" rx="8.5" ry="10" fill="#1e1b4b" />
              <ellipse cx="107" cy="88" rx="6.2" ry="7.2" fill={p.eyeColor} />
              <circle cx="104" cy="84" r="2.8" fill="#ffffff" />
              <circle cx="110" cy="92" r="1.4" fill="#ffffff" />
            </>
          )}

          {/* Tear shimmer on vow / emotional smile */}
          {mood === 'vow' && (
            <>
              <circle cx="66" cy="94" r="2.4" fill="#bae6fd" opacity="0.9" />
              <circle cx="114" cy="94" r="2.4" fill="#bae6fd" opacity="0.9" />
            </>
          )}
        </g>

        {/* Eyebrows reflecting mood */}
        {isJealous || isBattle ? (
          <>
            <path d="M63 72 L81 76" stroke={p.hairShade} strokeWidth="2.8" strokeLinecap="round" />
            <path d="M117 72 L99 76" stroke={p.hairShade} strokeWidth="2.8" strokeLinecap="round" />
          </>
        ) : (
          <>
            <path d="M63 74 Q72 70 81 73" fill="none" stroke={p.hairShade} strokeWidth="2.4" strokeLinecap="round" />
            <path d="M99 73 Q108 70 117 74" fill="none" stroke={p.hairShade} strokeWidth="2.4" strokeLinecap="round" />
          </>
        )}

        {/* Mouth */}
        {isJealous ? (
          <path d="M84 111 Q90 107 96 111" fill="none" stroke="#be123c" strokeWidth="2.4" strokeLinecap="round" />
        ) : isHappy || mood === 'blush' ? (
          <path d="M83 108 Q90 116 97 108" fill="none" stroke="#be123c" strokeWidth="2.5" strokeLinecap="round" />
        ) : (
          <path d="M85 110 Q90 113 95 110" fill="none" stroke="#9f1239" strokeWidth="2.2" strokeLinecap="round" />
        )}

        {/* Front Hair Bangs & Flowing Highlight */}
        <path
          d="M44 82 C44 40, 68 24, 90 24 C112 24, 136 40, 136 82 C126 62, 118 54, 108 74 C101 56, 93 52, 88 73 C80 54, 68 58, 60 76 C54 64, 49 70, 44 82 Z"
          fill={`url(#hair-${heroineId})`}
        />
        <ellipse cx="90" cy="48" rx="34" ry="7" fill={`url(#shimmer-${heroineId})`} className="portrait-shimmer" />

        {/* Signature Luminous Accessories */}
        {p.accessory === 'moon' && (
          <path d="M116 34 A11 11 0 1 0 128 46 A8 8 0 1 1 116 34 Z" fill="#fde68a" />
        )}
        {p.accessory === 'ribbon' && (
          <g>
            <path d="M40 50 L24 38 L30 58 Z" fill="#f43f5e" stroke="#fde68a" strokeWidth="1.5" />
            <path d="M140 50 L156 38 L150 58 Z" fill="#f43f5e" stroke="#fde68a" strokeWidth="1.5" />
          </g>
        )}
        {p.accessory === 'prism' && (
          <polygon points="130,36 138,48 130,60 122,48" fill="#a5f3fc" stroke="#f472b6" strokeWidth="1.8" />
        )}
        {p.accessory === 'feather' && (
          <path d="M126 32 Q144 40 132 58 Q122 46 126 32 Z" fill="#a855f7" stroke="#f5d0fe" strokeWidth="1.4" />
        )}

        {/* Vow Crown Halo */}
        {mood === 'vow' && (
          <ellipse cx="90" cy="24" rx="34" ry="7" fill="none" stroke="#fde68a" strokeWidth="2.4" opacity="0.9" />
        )}
      </svg>
    </div>
  );
};
