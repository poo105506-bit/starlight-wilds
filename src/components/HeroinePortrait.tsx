import React from 'react';
import { HeroineId, PortraitMood } from '../game/types';

interface HeroinePortraitProps {
  heroineId: HeroineId | 'yeliuli';
  mood?: PortraitMood;
  size?: number;
  className?: string;
}

const PORTRAIT_URL: Record<HeroineId | 'yeliuli', string> = {
  liyue: '/portraits/liyue.jpg',
  feiyan: '/portraits/feiyan.jpg',
  xiyin: '/portraits/xiyin.jpg',
  yeliuli: '/portraits/yeliuli.jpg',
};

const MOOD_OVERLAY: Record<PortraitMood, { border: string; tint: string; badge?: string }> = {
  normal: { border: 'rgba(186, 230, 253, 0.55)', tint: 'transparent' },
  happy: { border: 'rgba(253, 230, 138, 0.78)', tint: 'radial-gradient(circle at 50% 35%, rgba(253,230,138,0.16), transparent 70%)' },
  blush: { border: 'rgba(244, 114, 182, 0.85)', tint: 'radial-gradient(circle at 50% 55%, rgba(244,114,182,0.28), transparent 72%)', badge: '💗' },
  jealous: { border: 'rgba(251, 113, 133, 0.85)', tint: 'linear-gradient(180deg, rgba(88,28,135,0.24), rgba(190,18,60,0.18))', badge: '💢' },
  battle: { border: 'rgba(251, 146, 60, 0.85)', tint: 'radial-gradient(circle at 50% 40%, rgba(251,146,60,0.2), transparent 70%)', badge: '⚔️' },
  vow: { border: 'rgba(253, 224, 71, 0.95)', tint: 'radial-gradient(circle at 50% 35%, rgba(253,224,71,0.22), rgba(244,114,182,0.18))', badge: '💍' },
};

export const HeroinePortrait: React.FC<HeroinePortraitProps> = ({
  heroineId,
  mood = 'normal',
  size = 136,
  className = '',
}) => {
  const styleMood = MOOD_OVERLAY[mood] || MOOD_OVERLAY.normal;
  const height = Math.round(size * 1.24);

  return (
    <div
      className={`portrait-wrap realistic-portrait-frame ${className}`}
      style={{
        width: size,
        height,
        borderColor: styleMood.border,
        boxShadow: `0 10px 30px rgba(0, 0, 0, 0.55), 0 0 22px ${styleMood.border}`,
      }}
      aria-label={heroineId}
    >
      <img
        src={PORTRAIT_URL[heroineId]}
        alt={heroineId}
        className="realistic-portrait-img"
        draggable={false}
      />
      <div className="realistic-portrait-tint" style={{ background: styleMood.tint }} />
      {styleMood.badge && <span className="portrait-mood-chip">{styleMood.badge}</span>}
    </div>
  );
};
