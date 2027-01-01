import React from 'react';
import { HEROINE_MAP, HEROINES, STAGE_META } from '../game/heroines';
import { SPIRIT_PET_LIST } from '../game/pets';
import { DateMinigameType, HeroineId, HudSnapshot, SpiritPetId } from '../game/types';
import { HeroinePortrait } from './HeroinePortrait';

interface HeroineDrawerProps {
  hud: HudSnapshot;
  onSelectHeroine: (id: HeroineId) => void;
  onToggleParty: () => void;
  onOpenStory: (id: HeroineId) => void;
  onOpenShuraba: () => void;
  onStartDate: (id: HeroineId, mode: DateMinigameType) => void;
  onSelectPet: (id: SpiritPetId) => void;
  onPetSpirit: () => void;
  onClose: () => void;
}

export const HeroineDrawer: React.FC<HeroineDrawerProps> = ({
  hud,
  onSelectHeroine,
  onToggleParty,
  onOpenStory,
  onOpenShuraba,
  onStartDate,
  onSelectPet,
  onPetSpirit,
  onClose,
}) => {
  const activeDef = HEROINE_MAP[hud.activeHeroineId];
  const activeState = hud.heroines[hud.activeHeroineId];
  const stageInfo = STAGE_META[activeState.stage];

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <div className="bottom-drawer" onClick={(e) => e.stopPropagation()}>
        <div className="drawer-handle" />
        <div className="drawer-header">
          <div>
            <h3>💞 星海羁绊 · 女主与星灵</h3>
            <p className="muted-sm">
              关系由共同经历推进 · 极光进度：{hud.auroraTier === 'vow_gold' ? '金边誓约' : hud.auroraTier === 'romance_pink' ? '绯粉心动' : '冷蓝初遇'}
            </p>
          </div>
          <div className="header-actions">
            <button className="chip-btn" onClick={onToggleParty}>
              {hud.partyMode === 'all' ? '💖 三人同行' : '🌙 专属同行'}
            </button>
            <button className="icon-chip" onClick={onClose}>
              ✕
            </button>
          </div>
        </div>

        {/* Heroine Tabs */}
        <div className="heroine-tabs">
          {HEROINES.map((h) => {
            const st = hud.heroines[h.id];
            const selected = hud.activeHeroineId === h.id;
            return (
              <button
                key={h.id}
                className={`heroine-tab ${selected ? 'active' : ''}`}
                style={{ borderColor: selected ? h.accentColor : undefined }}
                onClick={() => onSelectHeroine(h.id)}
              >
                <span className="tab-name">{h.name}</span>
                <span className="tab-stage" style={{ color: STAGE_META[st.stage].color }}>
                  {STAGE_META[st.stage].label}
                </span>
                {st.hasNewChapter && <span className="new-dot">新剧情</span>}
              </button>
            );
          })}
        </div>

        {/* Active Heroine Card */}
        <div className="heroine-profile-card">
          <HeroinePortrait heroineId={activeDef.id} mood={activeState.mood} size={102} />
          <div className="heroine-meta">
            <div className="heroine-name-line">
              <strong style={{ color: activeDef.accentColor }}>{activeDef.name}</strong>
              <span className="badge-soft">{activeDef.title}</span>
              <span className="badge-soft" style={{ color: stageInfo.color }}>
                {stageInfo.label} ({activeState.bondPoints})
              </span>
            </div>
            <p className="muted-xs">{activeDef.coreContrast}</p>
            <p className="heroine-quote">{activeDef.tagline}</p>
            <div className="meta-tags">
              <span>称呼：{activeDef.stageNicknames[activeState.stage]}</span>
              <span>爱巢心仪：{activeDef.favoriteSpotName} {activeState.hasFavoriteHomeSpot ? '✅' : '○'}</span>
              {activeState.jealousy >= 18 && <span className="jealous-tag">💢 吃醋值 {activeState.jealousy}</span>}
              {activeState.dailyBuff && <span className="buff-tag">✨ {activeState.dailyBuff}</span>}
            </div>
          </div>
        </div>

        {/* Romance Actions: Story, Shuraba & 3 System-Linked Dates */}
        <div className="romance-action-grid">
          <button className="primary-glow-btn" onClick={() => onOpenStory(activeDef.id)}>
            📖 {activeState.hasNewChapter ? '开启下一章恋爱剧情' : '开启营火心语夜谈'}
          </button>
          <button className="secondary-btn" onClick={onOpenShuraba}>
            ⚡ 全员修罗场名场面
          </button>
        </div>

        <div className="mini-label">浪漫约会互动（全部联动真实增益与天象）</div>
        <div className="date-grid">
          <button className="pill-card" onClick={() => onStartDate(activeDef.id, 'lantern')}>
            🏮 共放星灯
          </button>
          <button className="pill-card" onClick={() => onStartDate(activeDef.id, 'tea')}>
            🍵 合力烹茶
          </button>
          <button className="pill-card" onClick={() => onStartDate(activeDef.id, 'heartbeat')}>
            💓 心跳节拍
          </button>
          <button className="pill-card" onClick={() => onStartDate(activeDef.id, 'hotspring')}>
            ♨️ 温泉调配
          </button>
        </div>

        {/* Spirit Pets Section */}
        <div className="mini-label">发光星灵伙伴（会模仿女主小动作，摸太多小心女主吃醋！）</div>
        <div className="pet-row">
          {SPIRIT_PET_LIST.map((pet) => (
            <button
              key={pet.id}
              className={`pill-card ${hud.activePetId === pet.id ? 'active' : ''}`}
              onClick={() => onSelectPet(pet.id)}
            >
              {pet.icon} {pet.name}
            </button>
          ))}
          <button className="chip-btn" onClick={onPetSpirit}>
            ✋ 摸摸头
          </button>
        </div>
      </div>
    </div>
  );
};
