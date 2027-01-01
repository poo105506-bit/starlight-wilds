import React from 'react';
import { BUILDING_LIST } from '../game/buildings';
import { HEROINE_MAP } from '../game/heroines';
import { BuildingId, HudSnapshot } from '../game/types';
import { RESOURCE_META } from '../game/worldGen';

interface BuildBarProps {
  hud: HudSnapshot;
  onSelectBuilding: (id: BuildingId) => void;
  onConfirmPlace: () => void;
  onToggleSandbox: () => void;
  onClose: () => void;
}

export const BuildBar: React.FC<BuildBarProps> = ({
  hud,
  onSelectBuilding,
  onConfirmPlace,
  onToggleSandbox,
  onClose,
}) => {
  const activeH = HEROINE_MAP[hud.activeHeroineId];

  return (
    <div className="build-overlay">
      {hud.buildComment && (
        <div className="build-comment-bubble" style={{ borderColor: activeH.accentColor }}>
          <strong style={{ color: activeH.accentColor }}>{activeH.name}：</strong>
          {hud.buildComment}
        </div>
      )}

      <div className="build-strip">
        <div className="build-strip-top">
          <span className="muted-xs">
            🏗️ 建造换装模式（摇杆微调落点，点“建造确认”放置或回收）
          </span>
          <div className="header-actions">
            <button className="chip-btn" onClick={onToggleSandbox}>
              {hud.sandboxMode ? '✨ 沙盒无限 ON' : '🌿 探索模式'}
            </button>
            <button className="chip-btn accent" onClick={onConfirmPlace}>
              ✨ 立即放置
            </button>
            <button className="icon-chip" onClick={onClose}>
              ✕
            </button>
          </div>
        </div>

        <div className="build-scroll">
          {BUILDING_LIST.map((b) => {
            const selected = hud.selectedBuilding === b.id;
            const costStr = hud.sandboxMode
              ? '免费'
              : Object.entries(b.cost)
                  .map(([k, v]) => `${RESOURCE_META[k as keyof typeof RESOURCE_META].icon}${v}`)
                  .join(' ');
            return (
              <button
                key={b.id}
                className={`build-item ${selected ? 'active' : ''}`}
                style={{ borderColor: selected ? b.lightColor : undefined }}
                onClick={() => onSelectBuilding(b.id)}
              >
                <span className="build-ico">{b.icon}</span>
                <span className="build-name">{b.name}</span>
                <span className="build-cost">{costStr}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
