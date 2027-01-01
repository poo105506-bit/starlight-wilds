import React, { useMemo, useState } from 'react';
import { STAGE_META } from '../game/heroines';
import { BiomeId, HudSnapshot, PortraitMood } from '../game/types';
import {
  CHARACTER_DOSSIERS,
  DossierCharacterId,
  REALM_CHRONICLES,
  WORLD_CODEX_PROLOGUE,
  WORLD_CODEX_SUBTITLE,
  WORLD_CODEX_TITLE,
  WORLD_COSMOLOGY_ERAS,
  WORLD_WONDERS_ARCHIVE,
} from '../game/worldLore';
import { HeroinePortrait } from './HeroinePortrait';

export interface WorldCodexModalProps {
  hud: HudSnapshot;
  onTeleportLandmark: (id: BiomeId) => void;
  onClose: () => void;
}

type CodexTab = 'eras' | 'realms' | 'fates' | 'wonders';

const TAB_ITEMS: { id: CodexTab; label: string; sub: string; accent: string }[] = [
  { id: 'eras', label: '🌌 世界纪元', sub: '四段编年史', accent: '#fde68a' },
  { id: 'realms', label: '🗺️ 四大秘境', sub: '百平方公里', accent: '#67e8f9' },
  { id: 'fates', label: '💞 人物宿命', sub: '四位羁绊者', accent: '#f472b6' },
  { id: 'wonders', label: '📜 秘境奇观', sub: '遗迹与谜团', accent: '#c084fc' },
];

function formatDistance(meters: number): string {
  if (!Number.isFinite(meters) || meters < 1) return '就在身旁';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(2)} km`;
}

function getAuroraLabel(tier: HudSnapshot['auroraTier']): string {
  if (tier === 'vow_gold') return '金边誓约极光';
  if (tier === 'romance_pink') return '绯粉心动极光';
  return '冷蓝初遇极光';
}

export const WorldCodexModal: React.FC<WorldCodexModalProps> = ({
  hud,
  onTeleportLandmark,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<CodexTab>('eras');
  const [selectedCharId, setSelectedCharId] = useState<DossierCharacterId>(hud.activeHeroineId);

  const unlockedWonderCount = useMemo(
    () => WORLD_WONDERS_ARCHIVE.filter((w) => w.checkUnlocked(hud)).length,
    [hud]
  );

  const realmDistances = useMemo(() => {
    const map: Record<BiomeId, number> = {
      glade: 0,
      sakura: 0,
      crystal: 0,
      ember: 0,
    };
    const px = hud.player.x;
    const pz = hud.player.z ?? hud.player.y;
    for (const r of REALM_CHRONICLES) {
      const fromHud = hud.landmarks?.find((lm) => lm.id === r.id);
      if (fromHud) {
        map[r.id] = fromHud.distMeters;
      } else {
        map[r.id] = Math.hypot(px - r.coordinates.x, pz - r.coordinates.z);
      }
    }
    return map;
  }, [hud.landmarks, hud.player.x, hud.player.y, hud.player.z]);

  const activeDossier = useMemo(
    () => CHARACTER_DOSSIERS.find((c) => c.id === selectedCharId) ?? CHARACTER_DOSSIERS[0],
    [selectedCharId]
  );

  const activeCharMood: PortraitMood = useMemo(() => {
    if (activeDossier.id === 'yeliuli') {
      return hud.nightTracesFound >= 2 || hud.defeatedBosses > 0 ? 'blush' : 'normal';
    }
    return hud.heroines[activeDossier.id].mood;
  }, [activeDossier.id, hud.defeatedBosses, hud.heroines, hud.nightTracesFound]);

  const handleTeleport = (id: BiomeId) => {
    onTeleportLandmark(id);
    onClose();
  };

  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
      style={{
        background: 'radial-gradient(circle at 50% 24%, rgba(56, 32, 108, 0.56), rgba(4, 7, 20, 0.78))',
        backdropFilter: 'blur(9px)',
      }}
    >
      <div
        className="drawer-card centered-card"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(760px, 95vw)',
          maxHeight: '88dvh',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          padding: '16px 18px 18px',
          background:
            'linear-gradient(165deg, rgba(16, 20, 52, 0.96) 0%, rgba(10, 13, 34, 0.97) 58%, rgba(22, 14, 42, 0.96) 100%)',
          border: '1px solid rgba(253, 230, 138, 0.34)',
          boxShadow:
            '0 22px 64px rgba(0, 0, 0, 0.72), 0 0 38px rgba(139, 92, 246, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.14)',
        }}
      >
        {/* Header */}
        <div className="drawer-header" style={{ marginBottom: 0 }}>
          <div>
            <h3
              style={{
                fontSize: 18,
                letterSpacing: '0.4px',
                background: 'linear-gradient(90deg, #fef3c7, #e9d5ff, #bae6fd)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              📜 {WORLD_CODEX_TITLE}
            </h3>
            <p className="muted-sm" style={{ marginTop: 3 }}>
              {WORLD_CODEX_SUBTITLE} · 天象：{getAuroraLabel(hud.auroraTier)}
            </p>
          </div>
          <div className="header-actions">
            <span
              className="badge-soft"
              style={{
                background: 'rgba(253, 230, 138, 0.14)',
                border: '1px solid rgba(253, 230, 138, 0.38)',
                color: '#fde68a',
                fontWeight: 700,
              }}
            >
              奇观 {unlockedWonderCount}/{WORLD_WONDERS_ARCHIVE.length}
            </span>
            <button className="icon-chip" onClick={onClose} aria-label="关闭世界图鉴">
              ✕
            </button>
          </div>
        </div>

        {/* 4 Navigation Tabs */}
        <div
          className="heroine-tabs"
          style={{
            gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
            marginBottom: 0,
            gap: 7,
          }}
        >
          {TAB_ITEMS.map((tab) => {
            const selected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                className={`heroine-tab ${selected ? 'active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
                style={{
                  borderColor: selected ? tab.accent : 'rgba(255, 255, 255, 0.12)',
                  background: selected
                    ? `linear-gradient(145deg, rgba(255, 255, 255, 0.14), rgba(30, 41, 82, 0.42))`
                    : 'rgba(255, 255, 255, 0.04)',
                  boxShadow: selected ? `0 0 18px ${tab.accent}2c` : undefined,
                  padding: '8px 6px',
                }}
              >
                <span className="tab-name" style={{ fontSize: 12.5, color: selected ? '#fff' : '#e2e8f0' }}>
                  {tab.label}
                </span>
                <span className="tab-stage" style={{ color: selected ? tab.accent : '#94a3b8' }}>
                  {tab.sub}
                </span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            touchAction: 'pan-y',
            WebkitOverflowScrolling: 'touch',
            paddingRight: 4,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          {/* TAB 1: 🌌 世界纪元 */}
          {activeTab === 'eras' && (
            <>
              <div
                style={{
                  padding: '14px 16px',
                  borderRadius: 16,
                  background:
                    'linear-gradient(135deg, rgba(88, 28, 135, 0.28), rgba(14, 116, 144, 0.22), rgba(15, 23, 42, 0.56))',
                  border: '1px solid rgba(186, 230, 253, 0.28)',
                }}
              >
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    letterSpacing: '0.8px',
                    color: '#fde68a',
                    marginBottom: 6,
                  }}
                >
                  ✦ 序卷 · 浮光箱庭与遗忘之海
                </div>
                <p style={{ margin: 0, fontSize: 13, lineHeight: 1.72, color: '#e2e8f0' }}>
                  {WORLD_CODEX_PROLOGUE}
                </p>
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: 8,
                    marginTop: 10,
                    fontSize: 11,
                    color: '#bae6fd',
                  }}
                >
                  <span className="badge-soft">第 {hud.dayCount} 昼夜</span>
                  <span className="badge-soft">星旅者 Lv.{hud.player.level}</span>
                  <span className="badge-soft">明日天象：{hud.tomorrowForecast}</span>
                </div>
              </div>

              {/* 4-Era Timeline */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, position: 'relative' }}>
                {WORLD_COSMOLOGY_ERAS.map((era, idx) => (
                  <div
                    key={era.id}
                    style={{
                      display: 'grid',
                      gridTemplateColumns: '38px 1fr',
                      gap: 12,
                      alignItems: 'stretch',
                    }}
                  >
                    {/* Timeline Spine */}
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        paddingTop: 4,
                      }}
                    >
                      <div
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: '50%',
                          display: 'grid',
                          placeItems: 'center',
                          fontWeight: 800,
                          fontSize: 13,
                          color: '#0f172a',
                          background: `radial-gradient(circle at 35% 30%, #ffffff, ${era.accentColor})`,
                          boxShadow: `0 0 18px ${era.accentColor}88`,
                          flexShrink: 0,
                        }}
                      >
                        {era.romanNumeral}
                      </div>
                      {idx < WORLD_COSMOLOGY_ERAS.length - 1 && (
                        <div
                          style={{
                            width: 2,
                            flex: 1,
                            marginTop: 6,
                            borderRadius: 99,
                            background: `linear-gradient(180deg, ${era.accentColor}aa, ${WORLD_COSMOLOGY_ERAS[idx + 1].accentColor}55)`,
                          }}
                        />
                      )}
                    </div>

                    {/* Era Card */}
                    <div
                      style={{
                        padding: '12px 14px',
                        borderRadius: 16,
                        background: 'rgba(255, 255, 255, 0.045)',
                        border: `1px solid ${era.accentColor}40`,
                        boxShadow: `inset 0 0 24px ${era.accentColor}0d`,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          flexWrap: 'wrap',
                          gap: 6,
                          marginBottom: 4,
                        }}
                      >
                        <strong style={{ fontSize: 14.5, color: era.accentColor }}>{era.name}</strong>
                        <span className="badge-soft" style={{ color: '#cbd5e1' }}>
                          {era.period}
                        </span>
                      </div>
                      <div
                        style={{
                          fontSize: 12,
                          fontStyle: 'italic',
                          color: '#fef3c7',
                          opacity: 0.92,
                          marginBottom: 8,
                          lineHeight: 1.55,
                        }}
                      >
                        {era.epigraph}
                      </div>
                      <p style={{ margin: '0 0 6px', fontSize: 12.5, lineHeight: 1.65, color: '#e2e8f0' }}>
                        {era.paragraphs[0]}
                      </p>
                      <p style={{ margin: '0 0 8px', fontSize: 12.5, lineHeight: 1.65, color: '#cbd5e1' }}>
                        {era.paragraphs[1]}
                      </p>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                        <span
                          className="badge-soft"
                          style={{
                            border: `1px solid ${era.accentColor}55`,
                            background: `${era.accentColor}16`,
                            color: era.accentColor,
                          }}
                        >
                          ✦ 纪元圣遗：{era.keyRelic}
                        </span>
                        <span className="muted-xs" style={{ margin: 0 }}>
                          {era.summary}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* TAB 2: 🗺️ 四大秘境 */}
          {activeTab === 'realms' && (
            <>
              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: 14,
                  background: 'rgba(56, 189, 248, 0.1)',
                  border: '1px solid rgba(103, 232, 249, 0.3)',
                  fontSize: 12,
                  color: '#e0f2fe',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 6,
                }}
              >
                <span>
                  🌐 全境尺度：<strong>10 km × 10 km（100 km² 连续星界）</strong>
                </span>
                <span style={{ fontVariantNumeric: 'tabular-nums', color: '#fde68a' }}>
                  当前坐标：({Math.round(hud.player.x)}m, {Math.round(hud.player.z ?? hud.player.y)}m)
                </span>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
                  gap: 10,
                }}
              >
                {REALM_CHRONICLES.map((realm) => {
                  const isCurrent = hud.player.biome === realm.id;
                  const dist = realmDistances[realm.id];
                  return (
                    <div
                      key={realm.id}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                        padding: '14px',
                        borderRadius: 18,
                        background: isCurrent
                          ? `linear-gradient(155deg, ${realm.glowColor}, rgba(15, 23, 42, 0.85))`
                          : 'rgba(255, 255, 255, 0.045)',
                        border: `1.5px solid ${isCurrent ? realm.accentColor : `${realm.accentColor}45`}`,
                        boxShadow: isCurrent ? `0 0 24px ${realm.glowColor}` : undefined,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <strong style={{ fontSize: 15.5, color: realm.accentColor }}>{realm.name}</strong>
                            {isCurrent && (
                              <span
                                className="badge-soft"
                                style={{
                                  background: 'rgba(253, 230, 138, 0.22)',
                                  border: '1px solid rgba(253, 230, 138, 0.55)',
                                  color: '#fde68a',
                                  fontWeight: 700,
                                }}
                              >
                                当前所在
                              </span>
                            )}
                          </div>
                          <div className="muted-xs" style={{ marginTop: 2 }}>
                            {realm.alias}
                          </div>
                        </div>
                        <div style={{ textAlign: 'right', flexShrink: 0 }}>
                          <div
                            style={{
                              fontSize: 12.5,
                              fontWeight: 800,
                              color: '#bae6fd',
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            {isCurrent && dist < 80 ? '足下圣域' : formatDistance(dist)}
                          </div>
                          <div className="muted-xs" style={{ fontVariantNumeric: 'tabular-nums' }}>
                            ({realm.coordinates.x}, {realm.coordinates.z})
                          </div>
                        </div>
                      </div>

                      <div
                        style={{
                          padding: '7px 10px',
                          borderRadius: 12,
                          background: 'rgba(7, 10, 26, 0.62)',
                          border: `1px solid ${realm.accentColor}38`,
                          fontSize: 12,
                        }}
                      >
                        <div style={{ color: '#fde68a', fontWeight: 700, marginBottom: 2 }}>
                          🏛️ 奇观巨构：{realm.landmarkWonder}
                        </div>
                        <div className="muted-xs" style={{ margin: 0 }}>
                          守护者：{realm.guardianHeroine} · {realm.elevationBand}
                        </div>
                        <div className="muted-xs" style={{ margin: '2px 0 0', color: realm.accentColor }}>
                          ⚡ 元素异象：{realm.elementalAnomaly}
                        </div>
                      </div>

                      <p style={{ margin: 0, fontSize: 12, fontStyle: 'italic', color: '#fef3c7', opacity: 0.92, lineHeight: 1.5 }}>
                        {realm.epigraph}
                      </p>
                      <p style={{ margin: 0, fontSize: 12.2, lineHeight: 1.62, color: '#e2e8f0' }}>
                        {realm.geography}
                      </p>
                      <p style={{ margin: 0, fontSize: 12, lineHeight: 1.58, color: '#cbd5e1' }}>
                        {realm.ancientLegend}
                      </p>
                      <div
                        style={{
                          fontSize: 11.2,
                          color: '#bae6fd',
                          background: 'rgba(14, 165, 233, 0.08)',
                          borderRadius: 10,
                          padding: '6px 9px',
                          lineHeight: 1.5,
                        }}
                      >
                        💭 秘境传闻：{realm.secretRumor}
                      </div>

                      <button
                        className="primary-glow-btn"
                        onClick={() => handleTeleport(realm.id)}
                        style={{
                          marginTop: 'auto',
                          background: `linear-gradient(135deg, ${realm.accentColor}cc, #6366f1)`,
                          borderColor: `${realm.accentColor}`,
                          boxShadow: `0 4px 16px ${realm.glowColor}`,
                        }}
                      >
                        🗺️ 空间跃迁前往
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* TAB 3: 💞 人物宿命 */}
          {activeTab === 'fates' && (
            <>
              <div
                className="heroine-tabs"
                style={{
                  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                  marginBottom: 2,
                }}
              >
                {CHARACTER_DOSSIERS.map((ch) => {
                  const selected = selectedCharId === ch.id;
                  const unlockedFate = ch.isUnlockedDeepFate(hud);
                  const subtitle =
                    ch.id === 'yeliuli'
                      ? hud.nightTracesFound >= 1
                        ? '黑羽已显'
                        : '隐匿影界'
                      : STAGE_META[hud.heroines[ch.id].stage].label;
                  return (
                    <button
                      key={ch.id}
                      className={`heroine-tab ${selected ? 'active' : ''}`}
                      onClick={() => setSelectedCharId(ch.id)}
                      style={{
                        borderColor: selected ? ch.accentColor : undefined,
                        background: selected ? `${ch.glowColor}` : 'rgba(255, 255, 255, 0.04)',
                      }}
                    >
                      <span className="tab-name" style={{ color: selected ? '#fff' : ch.accentColor }}>
                        {ch.name}
                      </span>
                      <span className="tab-stage" style={{ color: unlockedFate ? '#fde68a' : '#94a3b8' }}>
                        {subtitle}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Character Detailed Dossier Card */}
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                  padding: '15px',
                  borderRadius: 18,
                  background: `linear-gradient(150deg, ${activeDossier.glowColor}, rgba(11, 15, 36, 0.88) 46%, rgba(15, 23, 42, 0.94))`,
                  border: `1.5px solid ${activeDossier.accentColor}88`,
                }}
              >
                <div style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}>
                  <HeroinePortrait heroineId={activeDossier.id} mood={activeCharMood} size={114} />
                  <div style={{ flex: 1, minWidth: 200 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: 19, color: activeDossier.accentColor }}>
                        {activeDossier.name}
                      </strong>
                      <span
                        className="badge-soft"
                        style={{
                          background: `${activeDossier.accentColor}24`,
                          border: `1px solid ${activeDossier.accentColor}66`,
                          color: '#fff',
                        }}
                      >
                        {activeDossier.title}
                      </span>
                      <span className="badge-soft" style={{ color: '#fde68a' }}>
                        {activeDossier.getProgressText(hud)}
                      </span>
                    </div>
                    <div
                      style={{
                        fontSize: 12.5,
                        fontWeight: 700,
                        color: '#fef3c7',
                        marginTop: 5,
                      }}
                    >
                      阵营：{activeDossier.factionTitle}
                    </div>
                    <div className="muted-xs" style={{ marginTop: 2 }}>
                      {activeDossier.factionTagline}
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                      <span className="badge-soft">⚡ {activeDossier.elementLabel}</span>
                      <button
                        type="button"
                        className="badge-soft"
                        onClick={() => handleTeleport(activeDossier.originBiomeId)}
                        style={{
                          cursor: 'pointer',
                          color: '#bae6fd',
                          border: '1px solid rgba(103, 232, 249, 0.35)',
                          background: 'rgba(56, 189, 248, 0.14)',
                        }}
                      >
                        📍 {activeDossier.originLabel} · 前往
                      </button>
                    </div>
                  </div>
                </div>

                {/* Quote */}
                <p className="quote-box secret-quote" style={{ fontStyle: 'italic' }}>
                  {activeDossier.epigraph}
                </p>

                {/* Artifact */}
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 13,
                    background: 'rgba(8, 12, 30, 0.68)',
                    border: `1px solid ${activeDossier.accentColor}44`,
                  }}
                >
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#fde68a', marginBottom: 4 }}>
                    🔮 专属星遗圣物：{activeDossier.artifactName}
                  </div>
                  <p style={{ margin: 0, fontSize: 12.2, lineHeight: 1.6, color: '#e2e8f0' }}>
                    {activeDossier.artifactDesc}
                  </p>
                </div>

                {/* Public Archive */}
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 13,
                    background: 'rgba(255, 255, 255, 0.04)',
                    border: '1px solid rgba(255, 255, 255, 0.1)',
                  }}
                >
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#bae6fd', marginBottom: 4 }}>
                    📖 公开身世档案
                  </div>
                  <p style={{ margin: 0, fontSize: 12.4, lineHeight: 1.68, color: '#e2e8f0' }}>
                    {activeDossier.publicProfile}
                  </p>
                </div>

                {/* Secret Memory Entry */}
                {(() => {
                  const unlockedMem = activeDossier.isUnlockedMemory(hud);
                  return (
                    <div
                      style={{
                        padding: '10px 12px',
                        borderRadius: 13,
                        background: unlockedMem ? 'rgba(244, 114, 182, 0.09)' : 'rgba(255, 255, 255, 0.03)',
                        border: unlockedMem
                          ? '1px solid rgba(244, 114, 182, 0.4)'
                          : '1px dashed rgba(148, 163, 184, 0.35)',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          marginBottom: 4,
                        }}
                      >
                        <span style={{ fontSize: 12, fontWeight: 700, color: unlockedMem ? '#fbcfe8' : '#94a3b8' }}>
                          {unlockedMem ? '💌 尘封记忆残片（已解封）' : '🔒 尘封记忆残片（尚未解封）'}
                        </span>
                      </div>
                      <p style={{ margin: 0, fontSize: 12.3, lineHeight: 1.65, color: unlockedMem ? '#fce7f3' : '#94a3b8' }}>
                        {unlockedMem ? activeDossier.secretMemory : `提示：${activeDossier.unlockMemoryHint}`}
                      </p>
                    </div>
                  );
                })()}

                {/* Deep Fate Entry */}
                {(() => {
                  const unlockedFate = activeDossier.isUnlockedDeepFate(hud);
                  return (
                    <div
                      style={{
                        padding: '11px 13px',
                        borderRadius: 13,
                        background: unlockedFate
                          ? 'linear-gradient(135deg, rgba(253, 230, 138, 0.14), rgba(168, 85, 247, 0.14))'
                          : 'rgba(10, 14, 30, 0.5)',
                        border: unlockedFate
                          ? '1px solid rgba(253, 230, 138, 0.56)'
                          : '1px dashed rgba(148, 163, 184, 0.35)',
                      }}
                    >
                      <div style={{ fontSize: 12.5, fontWeight: 700, color: unlockedFate ? '#fde68a' : '#94a3b8', marginBottom: 4 }}>
                        {unlockedFate ? `✨ ${activeDossier.deepFateTitle}` : `🔒 ${activeDossier.deepFateTitle}（已封印）`}
                      </div>
                      <p style={{ margin: 0, fontSize: 12.4, lineHeight: 1.68, color: unlockedFate ? '#fef9c3' : '#94a3b8' }}>
                        {unlockedFate ? activeDossier.deepFateEntry : `解封条件：${activeDossier.unlockFateHint}`}
                      </p>
                    </div>
                  );
                })()}
              </div>
            </>
          )}

          {/* TAB 4: 📜 秘境奇观 */}
          {activeTab === 'wonders' && (
            <>
              {/* Live Exploration Metrics */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                  gap: 8,
                }}
              >
                {[
                  {
                    icon: '🏮',
                    label: '已点亮古灯柱',
                    value: `${hud.pillarsLitCount}/${hud.pillarsTotalCount}`,
                    color: '#fde68a',
                  },
                  {
                    icon: '🪶',
                    label: '黑羽夜迹',
                    value: `${hud.nightTracesFound}/${hud.nightTracesTotal}`,
                    color: '#e879f9',
                  },
                  {
                    icon: '🏡',
                    label: '秘境建筑',
                    value: `${hud.buildingCount}`,
                    color: '#67e8f9',
                  },
                  {
                    icon: '⚔️',
                    label: '击破巨像',
                    value: `${hud.defeatedBosses}`,
                    color: '#fb7185',
                  },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    style={{
                      padding: '10px 8px',
                      borderRadius: 14,
                      textAlign: 'center',
                      background: 'rgba(255, 255, 255, 0.045)',
                      border: `1px solid ${stat.color}38`,
                    }}
                  >
                    <div style={{ fontSize: 16 }}>{stat.icon}</div>
                    <div
                      style={{
                        fontSize: 16,
                        fontWeight: 800,
                        color: stat.color,
                        marginTop: 2,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {stat.value}
                    </div>
                    <div className="muted-xs" style={{ margin: '2px 0 0' }}>
                      {stat.label}
                    </div>
                  </div>
                ))}
              </div>

              {/* Wonders Archive Cards */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                {WORLD_WONDERS_ARCHIVE.map((wonder) => {
                  const unlocked = wonder.checkUnlocked(hud);
                  const prog = wonder.getProgress(hud);
                  const pct = Math.max(0, Math.min(100, (prog.current / Math.max(1, prog.target)) * 100));
                  return (
                    <div
                      key={wonder.id}
                      style={{
                        padding: '12px 14px',
                        borderRadius: 16,
                        background: unlocked ? 'rgba(255, 255, 255, 0.055)' : 'rgba(8, 12, 28, 0.56)',
                        border: unlocked
                          ? `1px solid ${wonder.accentColor}58`
                          : '1px dashed rgba(148, 163, 184, 0.28)',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                          flexWrap: 'wrap',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                          <span style={{ fontSize: 18, opacity: unlocked ? 1 : 0.45 }}>{wonder.icon}</span>
                          <div>
                            <strong
                              style={{
                                fontSize: 14,
                                color: unlocked ? wonder.accentColor : '#94a3b8',
                              }}
                            >
                              {wonder.title}
                            </strong>
                            <div className="muted-xs" style={{ margin: 0 }}>
                              {wonder.category} · {wonder.locationLabel}
                            </div>
                          </div>
                        </div>
                        <span
                          className="badge-soft"
                          style={{
                            color: unlocked ? '#fde68a' : '#94a3b8',
                            border: unlocked ? '1px solid rgba(253, 230, 138, 0.42)' : undefined,
                            background: unlocked ? 'rgba(253, 230, 138, 0.14)' : undefined,
                          }}
                        >
                          {unlocked ? '已解封' : '未解封'} · {prog.label}
                        </span>
                      </div>

                      <p
                        style={{
                          margin: '8px 0 6px',
                          fontSize: 12.2,
                          color: unlocked ? '#e2e8f0' : '#94a3b8',
                          lineHeight: 1.6,
                        }}
                      >
                        {wonder.summary}
                      </p>

                      {unlocked ? (
                        <div
                          style={{
                            padding: '8px 10px',
                            borderRadius: 11,
                            background: `${wonder.accentColor}12`,
                            borderLeft: `3px solid ${wonder.accentColor}`,
                            fontSize: 12.2,
                            lineHeight: 1.64,
                            color: '#f1f5f9',
                          }}
                        >
                          {wonder.chronicle}
                        </div>
                      ) : (
                        <div
                          style={{
                            padding: '7px 10px',
                            borderRadius: 10,
                            background: 'rgba(15, 23, 42, 0.65)',
                            fontSize: 11.5,
                            color: '#94a3b8',
                          }}
                        >
                          🔒 线索：{wonder.unlockHint}
                        </div>
                      )}

                      {/* Subtle Progress Bar */}
                      <div
                        style={{
                          marginTop: 8,
                          height: 4,
                          borderRadius: 99,
                          background: 'rgba(255, 255, 255, 0.1)',
                          overflow: 'hidden',
                        }}
                      >
                        <div
                          style={{
                            height: '100%',
                            width: `${unlocked ? 100 : pct}%`,
                            borderRadius: 99,
                            background: unlocked
                              ? `linear-gradient(90deg, ${wonder.accentColor}, #fde68a)`
                              : `linear-gradient(90deg, #475569, ${wonder.accentColor}88)`,
                            transition: 'width 0.3s ease',
                          }}
                        />
                      </div>

                      {wonder.biomeId && unlocked && (
                        <div style={{ marginTop: 8, display: 'flex', justifyContent: 'flex-end' }}>
                          <button
                            className="chip-btn"
                            onClick={() => handleTeleport(wonder.biomeId!)}
                            style={{
                              fontSize: 11.5,
                              borderColor: `${wonder.accentColor}66`,
                              background: `${wonder.accentColor}18`,
                            }}
                          >
                            🗺️ 前往对应秘境
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
