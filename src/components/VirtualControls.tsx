import React, { useRef, useState } from 'react';
import { ELEMENT_META } from '../game/spells';
import { HudSnapshot } from '../game/types';

interface VirtualControlsProps {
  hud: HudSnapshot;
  onMove: (x: number, y: number) => void;
  onLook: (dx: number, dy: number) => void;
  onJump: () => void;
  onCastStart: () => void;
  onCastEnd: () => void;
  onDash: () => void;
  onContextAction: () => void;
  onBondUltimate: () => void;
  onSelectSpell: (idx: number) => void;
}

export const VirtualControls: React.FC<VirtualControlsProps> = ({
  hud,
  onMove,
  onLook,
  onJump,
  onCastStart,
  onCastEnd,
  onDash,
  onContextAction,
  onBondUltimate,
  onSelectSpell,
}) => {
  const [joyState, setJoyState] = useState<{
    active: boolean;
    originX: number;
    originY: number;
    knobX: number;
    knobY: number;
  }>({ active: false, originX: 0, originY: 0, knobX: 0, knobY: 0 });
  const [hasRotated, setHasRotated] = useState(false);

  const pointerIdRef = useRef<number | null>(null);
  const originRef = useRef({ x: 0, y: 0 });

  const lookPointerIdRef = useRef<number | null>(null);
  const lastLookPosRef = useRef({ x: 0, y: 0 });
  const lookTravelRef = useRef(0);

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (pointerIdRef.current !== null) return;
    pointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer cannot be captured
    }
    originRef.current = { x: e.clientX, y: e.clientY };
    setJoyState({
      active: true,
      originX: e.clientX,
      originY: e.clientY,
      knobX: 0,
      knobY: 0,
    });
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    const dx = e.clientX - originRef.current.x;
    const dy = e.clientY - originRef.current.y;
    const maxR = 48;
    const dist = Math.hypot(dx, dy);
    if (dist < 4) {
      setJoyState((s) => ({ ...s, knobX: 0, knobY: 0 }));
      onMove(0, 0);
      return;
    }
    const clamped = Math.min(maxR, dist);
    const nx = (dx / dist) * clamped;
    const ny = (dy / dist) * clamped;
    setJoyState((s) => ({ ...s, knobX: nx, knobY: ny }));
    onMove(nx / maxR, ny / maxR);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    pointerIdRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    setJoyState((s) => ({ ...s, active: false, knobX: 0, knobY: 0 }));
    onMove(0, 0);
  };

  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    if (lookPointerIdRef.current !== null) return;
    lookPointerIdRef.current = e.pointerId;
    lastLookPosRef.current = { x: e.clientX, y: e.clientY };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    const dx = e.clientX - lastLookPosRef.current.x;
    const dy = e.clientY - lastLookPosRef.current.y;
    lastLookPosRef.current = { x: e.clientX, y: e.clientY };
    if (dx === 0 && dy === 0) return;
    if (!hasRotated) {
      lookTravelRef.current += Math.hypot(dx, dy);
      if (lookTravelRef.current >= 12) {
        setHasRotated(true);
      }
    }
    onLook(dx, dy);
  };

  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    lookPointerIdRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
  };

  const currentSpell = hud.spells[hud.selectedSpellIndex];
  const spellMeta = ELEMENT_META[currentSpell.element];
  const ultReady = hud.player.bondCharge >= 100 || hud.sandboxMode;
  const crosshairTarget = hud.player.crosshairTarget ?? null;

  const tapGuard = (fn: () => void) => (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    fn();
  };

  return (
    <>
      {/* Full-Screen First-Person Touch/Drag Look Pad (behind joystick & action buttons) */}
      <div
        className="look-zone"
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
        onLostPointerCapture={handleLookUp}
      >
        <div className={`look-hint ${hasRotated ? 'hidden' : ''}`}>右侧滑屏旋转视角</div>
      </div>

      {/* First-Person Center Crosshair Reticle */}
      <div className={`fp-reticle ${crosshairTarget ? 'has-target' : ''}`} aria-hidden="true">
        <div className="reticle-ring">
          <span className="reticle-core" />
        </div>
        {crosshairTarget && <div className="reticle-target-pill">{crosshairTarget}</div>}
      </div>

      {/* Left Floating Touch Joystick Zone (invisible until touched, strict pointer capture) */}
      <div
        className="joystick-zone"
        onPointerDown={handleJoyDown}
        onPointerMove={handleJoyMove}
        onPointerUp={handleJoyUp}
        onPointerCancel={handleJoyUp}
        onLostPointerCapture={handleJoyUp}
      >
        {!joyState.active && <div className="joy-hint">左手滑动移动</div>}
        {joyState.active && (
          <div
            className="joy-base"
            style={{ left: joyState.originX - 56, top: joyState.originY - 56 }}
          >
            <div
              className="joy-knob"
              style={{ transform: `translate(${joyState.knobX}px, ${joyState.knobY}px)` }}
            />
          </div>
        )}
      </div>

      {/* Compact Spell Quick Switcher Pills safely spaced above right arc */}
      {!hud.buildMode && (
        <div className="spell-pills-arc">
          {hud.spells.map((sp, i) => {
            const el = ELEMENT_META[sp.element];
            return (
              <button
                key={sp.id}
                type="button"
                className={`spell-dot-btn ${hud.selectedSpellIndex === i ? 'active' : ''}`}
                style={{
                  borderColor: hud.selectedSpellIndex === i ? el.color : 'rgba(255,255,255,0.22)',
                  boxShadow: hud.selectedSpellIndex === i ? `0 0 14px ${el.glow}` : undefined,
                }}
                onPointerDown={tapGuard(() => onSelectSpell(i))}
                aria-label={sp.name}
              >
                {el.icon}
              </button>
            );
          })}
        </div>
      )}

      {/* Spacious Right Ergonomic Action Arc (0ms pointer response, zero mis-tap overlap!) */}
      <div className="right-action-arc">
        <button
          type="button"
          className={`arc-btn ult-btn ${ultReady ? 'ready' : ''}`}
          onPointerDown={tapGuard(onBondUltimate)}
          aria-label="双人共鸣大招"
        >
          <span>💫</span>
          <small>{ultReady ? '共鸣!' : `${hud.player.bondCharge}%`}</small>
        </button>

        <button
          type="button"
          className="arc-btn jump-btn"
          onPointerDown={tapGuard(onJump)}
          aria-label="跳跃"
        >
          <span>🪽</span>
          <small>跃</small>
        </button>

        <button
          type="button"
          className="arc-btn dash-btn"
          onPointerDown={tapGuard(onDash)}
          aria-label="星闪冲刺"
        >
          <span>⚡</span>
          <small>星闪</small>
        </button>

        <button
          type="button"
          className="arc-btn context-btn"
          style={{
            borderColor: hud.contextAction.accent,
            boxShadow: `0 0 18px ${hud.contextAction.accent}55`,
          }}
          onPointerDown={tapGuard(onContextAction)}
          aria-label={hud.contextAction.label}
        >
          <span>{hud.contextAction.icon}</span>
          <small>{hud.contextAction.label}</small>
        </button>

        <button
          type="button"
          className="arc-btn primary-cast-btn"
          style={{
            borderColor: hud.buildMode ? '#fde68a' : spellMeta.color,
            boxShadow: `0 0 26px ${hud.buildMode ? '#fde68a88' : spellMeta.glow + '88'}`,
          }}
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onCastStart();
          }}
          onPointerUp={(e) => {
            e.preventDefault();
            onCastEnd();
          }}
          onPointerLeave={onCastEnd}
          onPointerCancel={onCastEnd}
          aria-label={hud.buildMode ? '放置建筑' : '施放法术'}
        >
          <span className="cast-icon">{hud.buildMode ? '🏗️' : spellMeta.icon}</span>
          <small>{hud.buildMode ? '放置' : '施法'}</small>
        </button>
      </div>
    </>
  );
};
