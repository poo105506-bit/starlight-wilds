import React, { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { BuildBar } from './components/BuildBar';
import { CloudSaveModal } from './components/CloudSaveModal';
import { DateMinigameModal } from './components/DateMinigameModal';
import { HeroineDrawer } from './components/HeroineDrawer';
import { RomanceModal } from './components/RomanceModal';
import { SpellForgeModal } from './components/SpellForgeModal';
import { VirtualControls } from './components/VirtualControls';
import { WorldCodexModal } from './components/WorldCodexModal';
import { auth, signInWithGooglePopup } from './firebase';
import { audioEngine } from './game/audioEngine';
import { StarlightGameEngine3D } from './game3d/engine3d';
import { HEROINE_MAP, STAGE_META } from './game/heroines';
import {
  DateMinigameType,
  HeroineId,
  HudSnapshot,
  NightTrace,
  RomanceChapter,
  VowChronicleRecord,
} from './game/types';
import { BIOME_META, RESOURCE_META } from './game/worldGen';
import {
  loadGameFromCloud,
  publishVowChronicle,
  saveGameToCloud,
  subscribePublicVowChronicles,
} from './services/cloudSave';

type ActiveOverlay = 'none' | 'heroines' | 'spells' | 'cloud' | 'codex';

const CARDINAL_DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;

function formatHeading(rawDeg?: number): { cardinal: string; deg: number } {
  const deg = ((Math.round(rawDeg ?? 0) % 360) + 360) % 360;
  const cardinal = CARDINAL_DIRS[Math.round(deg / 45) % 8];
  return { cardinal, deg };
}

function formatDistanceMeters(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)}m`;
  return `${(meters / 1000).toFixed(1)}km`;
}

export const App: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<StarlightGameEngine3D | null>(null);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [overlay, setOverlay] = useState<ActiveOverlay>('none');
  const [activeChapter, setActiveChapter] = useState<{
    heroineId: HeroineId;
    chapter: RomanceChapter;
  } | null>(null);
  const [activeDate, setActiveDate] = useState<{
    heroineId: HeroineId;
    mode: DateMinigameType;
  } | null>(null);
  const [activeTrace, setActiveTrace] = useState<NightTrace | null>(null);
  const [muted, setMuted] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [chronicles, setChronicles] = useState<VowChronicleRecord[]>([]);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudStatus, setCloudStatus] = useState<string | null>(null);
  const [authFallbackNeeded, setAuthFallbackNeeded] = useState(false);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    audioEngine.unlock();
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      } else {
        engineRef.current?.showToast('提示：在 Safari 点底部分享 →「添加到主屏幕」即可全屏沉浸游玩！');
      }
    } catch {
      engineRef.current?.showToast('提示：可将本页添加到手机主屏幕，获得无地址栏全屏体验！');
    }
    setMenuOpen(false);
  };

  useEffect(() => {
    const engine = new StarlightGameEngine3D({
      onHudUpdate: (snap) => setHud(snap),
      onOpenChapter: (heroineId, chapter) => {
        setOverlay('none');
        setActiveChapter({ heroineId, chapter });
      },
      onOpenHotSpringDate: (heroineId) => {
        setOverlay('none');
        setActiveDate({ heroineId, mode: 'hotspring' });
      },
      onOpenTraceModal: (trace) => {
        setActiveTrace(trace);
      },
    });
    engineRef.current = engine;
    if (canvasRef.current) {
      engine.mount(canvasRef.current);
    }
    return () => {
      engine.unmount();
    };
  }, []);

  // Muse's 0.2x slow-mo whenever a drawer/modal opens so the luminous world stays alive!
  useEffect(() => {
    const slowed = overlay !== 'none' || Boolean(activeChapter) || Boolean(activeDate) || Boolean(activeTrace);
    engineRef.current?.setSlowMo(slowed);
  }, [overlay, activeChapter, activeDate, activeTrace]);

  // Attach Firestore snapshot strictly inside onAuthStateChanged (zero unauthenticated reads!)
  useEffect(() => {
    let unsubChronicles: (() => void) | null = null;
    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      unsubChronicles?.();
      unsubChronicles = null;
      if (!currentUser) {
        setChronicles([]);
        return;
      }
      unsubChronicles = subscribePublicVowChronicles(
        (items) => setChronicles(items),
        (errMsg) => setCloudStatus(`契约榜加载提示：${errMsg}`)
      );
    });
    return () => {
      unsubChronicles?.();
      unsubAuth();
    };
  }, []);

  const handleAuthError = (err: unknown) => {
    const msg = err instanceof Error ? err.message : String(err);
    if (
      msg.includes('popup-blocked') ||
      msg.includes('popup-closed-by-user') ||
      msg.includes('cancelled-popup-request') ||
      msg.includes('unauthorized-domain')
    ) {
      setAuthFallbackNeeded(true);
    }
    setCloudStatus(`提示：${msg}`);
  };

  const handleSignIn = async () => {
    setCloudBusy(true);
    setCloudStatus(null);
    try {
      await signInWithGooglePopup();
      setAuthFallbackNeeded(false);
      setCloudStatus('✅ 登录成功！现在可以同步云端存档与星海契约榜。');
    } catch (err) {
      handleAuthError(err);
    } finally {
      setCloudBusy(false);
    }
  };

  const handleSaveCloud = async () => {
    if (!engineRef.current) return;
    setCloudBusy(true);
    setCloudStatus(null);
    try {
      const ts = await saveGameToCloud(engineRef.current.exportSaveState());
      setCloudStatus(`✅ 云端存档成功（${new Date(ts).toLocaleTimeString()}）`);
      engineRef.current.showToast('☁️ 进度已安全同步至云端！');
    } catch (err) {
      handleAuthError(err);
    } finally {
      setCloudBusy(false);
    }
  };

  const handleLoadCloud = async () => {
    if (!engineRef.current) return;
    setCloudBusy(true);
    setCloudStatus(null);
    try {
      const loaded = await loadGameFromCloud();
      if (!loaded) {
        setCloudStatus('云端还没有存档，先点击“保存当前进度到云端”吧！');
      } else {
        engineRef.current.importSaveState(loaded.state);
        setCloudStatus(`✅ 已读取云端存档（第 ${loaded.dayCount} 天 · ${loaded.buildingCount} 座建筑）`);
      }
    } catch (err) {
      handleAuthError(err);
    } finally {
      setCloudBusy(false);
    }
  };

  const handlePublishVow = async (vowMessage: string) => {
    if (!hud) return;
    setCloudBusy(true);
    setCloudStatus(null);
    try {
      const activeDef = HEROINE_MAP[hud.activeHeroineId];
      const activeSt = hud.heroines[hud.activeHeroineId];
      await publishVowChronicle({
        playerName: hud.player.name,
        heroineId: hud.activeHeroineId,
        heroineName: activeDef.name,
        bondTitle: STAGE_META[activeSt.stage].label,
        vowMessage,
        affection: activeSt.bondPoints,
        buildingCount: hud.buildingCount,
      });
      setCloudStatus(`💍 已将你与${activeDef.name}的誓约铭刻进星海契约榜！`);
      audioEngine.playFirework(0);
    } catch (err) {
      handleAuthError(err);
    } finally {
      setCloudBusy(false);
    }
  };

  const cycleSkyTime = () => {
    audioEngine.unlock();
    if (!hud || !engineRef.current) return;
    // Toggle seamlessly between Golden Sunset -> Aurora Starry Night -> Dawn Morning!
    if (hud.timeOfDay > 0.6 && hud.timeOfDay < 0.8) {
      engineRef.current.setTimePreset(0.92);
      engineRef.current.showToast('🌌 已切换至：星潮极光夜');
    } else if (hud.timeOfDay >= 0.8 || hud.timeOfDay < 0.2) {
      engineRef.current.setTimePreset(0.42);
      engineRef.current.showToast('☀️ 已切换至：微光白昼');
    } else {
      engineRef.current.setTimePreset(0.7);
      engineRef.current.showToast('🌅 已切换至：90秒金色日落');
    }
  };

  const toggleMute = () => {
    audioEngine.unlock();
    const next = !muted;
    setMuted(next);
    audioEngine.setMuted(next);
  };

  const activeHeroineDef = hud ? HEROINE_MAP[hud.activeHeroineId] : null;
  const activeHeroineState = hud ? hud.heroines[hud.activeHeroineId] : null;
  const biomeMeta = hud ? BIOME_META[hud.player.biome] : null;
  const heading = hud ? formatHeading(hud.player.headingDeg) : null;
  const posX = hud ? Math.round(hud.player.x) : 0;
  const posZ = hud ? Math.round(hud.player.z ?? hud.player.y) : 0;
  const elev = hud ? Math.round(hud.player.elevation ?? 0) : 0;

  return (
    <div
      className="game-root"
      onPointerDown={() => {
        audioEngine.unlock();
        if (menuOpen) setMenuOpen(false);
      }}
    >
      <canvas ref={canvasRef} className="game-canvas" />

      {/* Minimal Anti-Mis-Tap Top Status Strip */}
      {hud && activeHeroineDef && activeHeroineState && biomeMeta && (
        <header className="top-slim-bar">
          <div className="top-left-cluster non-interactive">
            <div className="vital-bars">
              <div className="bar-row">
                <span className="lvl-pill">Lv.{hud.player.level}</span>
                <div className="bar-track">
                  <div
                    className="bar-fill hp"
                    style={{ width: `${Math.min(100, (hud.player.hp / hud.player.maxHp) * 100)}%` }}
                  />
                </div>
                <div className="bar-track mp">
                  <div
                    className="bar-fill mp"
                    style={{ width: `${Math.min(100, (hud.player.mp / hud.player.maxMp) * 100)}%` }}
                  />
                </div>
              </div>
              <div className="location-line">
                <span style={{ color: biomeMeta.accent }}>{biomeMeta.name}</span>
                <span>· D{hud.dayCount}</span>
                <span>{hud.timeOfDay > 0.8 || hud.timeOfDay < 0.2 ? '🌌' : hud.timeOfDay > 0.62 ? '🌅' : '☀️'}</span>
              </div>
            </div>
          </div>

          <div
            className="top-right-tools"
            onPointerDown={(e) => {
              audioEngine.unlock();
              e.stopPropagation();
            }}
          >
            <button
              type="button"
              className="hud-icon-btn romance-btn"
              style={{ borderColor: activeHeroineDef.accentColor }}
              onClick={() => {
                setMenuOpen(false);
                setOverlay(overlay === 'heroines' ? 'none' : 'heroines');
              }}
              aria-label="女主羁绊"
            >
              <span>💞</span>
              {activeHeroineState.hasNewChapter && <i className="pulse-dot" />}
            </button>
            <button
              type="button"
              className={`hud-icon-btn ${overlay === 'spells' ? 'active' : ''}`}
              onClick={() => {
                setMenuOpen(false);
                setOverlay(overlay === 'spells' ? 'none' : 'spells');
              }}
              aria-label="法术工坊"
            >
              ✨
            </button>
            <button
              type="button"
              className={`hud-icon-btn ${overlay === 'codex' ? 'active' : ''}`}
              onClick={() => {
                setMenuOpen(false);
                setOverlay(overlay === 'codex' ? 'none' : 'codex');
              }}
              aria-label="星海编年史世界观图鉴"
            >
              📜
            </button>
            <button
              type="button"
              className={`hud-icon-btn ${hud.buildMode ? 'active' : ''}`}
              onClick={() => {
                setMenuOpen(false);
                engineRef.current?.toggleBuildMode();
              }}
              aria-label="自由建造"
            >
              🏗️
            </button>
            <button
              type="button"
              className={`hud-icon-btn ${menuOpen ? 'active' : ''}`}
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="更多功能"
            >
              ☰
            </button>
          </div>

          {menuOpen && (
            <div
              className="menu-popover"
              onPointerDown={(e) => {
                audioEngine.unlock();
                e.stopPropagation();
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className="popover-item accent"
                onClick={() => {
                  setMenuOpen(false);
                  setOverlay('codex');
                }}
              >
                📜 《星海编年史》宏大世界观图鉴
              </button>
              <div className="popover-divider" />
              {hud.landmarks && hud.landmarks.length > 0 && (
                <>
                  <div className="popover-section-label">🗺️ 瞬移四大秘境 (100 km²)</div>
                  <div className="landmark-grid">
                    {hud.landmarks.map((lm) => (
                      <button
                        key={lm.id}
                        type="button"
                        className={`landmark-btn ${hud.player.biome === lm.id ? 'current' : ''}`}
                        onClick={() => {
                          engineRef.current?.teleportToLandmark(lm.id);
                          setMenuOpen(false);
                        }}
                      >
                        <span className="landmark-name">{lm.name}</span>
                        <span className="landmark-meta">
                          <span className="landmark-sub">{lm.subtitle}</span>
                          <span className="landmark-dist">{formatDistanceMeters(lm.distMeters)}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                  <div className="popover-divider" />
                </>
              )}
              <button type="button" className="popover-item" onClick={toggleFullscreen}>
                {isFullscreen ? '🗗 退出全屏' : '⛶ 全屏沉浸游玩'}
              </button>
              <button
                type="button"
                className="popover-item"
                onClick={() => {
                  toggleMute();
                  setMenuOpen(false);
                }}
              >
                {muted ? '🔇 开启音乐与音效' : '🎵 静音开关'}
              </button>
              <button
                type="button"
                className="popover-item"
                onClick={() => {
                  cycleSkyTime();
                  setMenuOpen(false);
                }}
              >
                🌌 切换日落 / 极光 / 白昼
              </button>
              <button
                type="button"
                className="popover-item"
                onClick={() => {
                  engineRef.current?.toggleSandboxMode();
                  setMenuOpen(false);
                }}
              >
                {hud.sandboxMode ? '✨ 沙盒无限模式：开' : '🌿 开启自由创造沙盒'}
              </button>
              <button
                type="button"
                className="popover-item accent"
                onClick={() => {
                  setMenuOpen(false);
                  setOverlay('cloud');
                }}
              >
                ☁️ 云端存档 & 星海契约榜
              </button>
            </div>
          )}
        </header>
      )}

      {/* Top-Center First-Person Compass & World Coordinates Pill */}
      {hud && heading && (
        <div className="compass-pill" aria-label="罗盘与坐标">
          <span className="compass-dir">
            {heading.cardinal} {heading.deg}°
          </span>
          <span className="compass-sep">|</span>
          <span className="compass-coords">
            X {posX} / Z {posZ} · 海拔 {elev}m
          </span>
          <span className="compass-scale-badge">100 km²</span>
        </div>
      )}

      {/* Compact Resource Ribbon shown cleanly only during Build Mode */}
      {hud && hud.buildMode && (
        <div className="resource-micro-bar">
          {(['starwood', 'crystal', 'sakura_petal', 'ember_core', 'starlight_shard', 'star_dew'] as const).map(
            (key) => (
              <span key={key} className="res-chip">
                {RESOURCE_META[key].icon}
                {hud.inventory[key]}
              </span>
            )
          )}
        </div>
      )}

      {/* Eclipse Colossus Boss Bar */}
      {hud?.bossHud && (
        <div className="boss-bar-wrap">
          <div className="boss-title">
            ⚔️ {hud.bossHud.name} · 阶段 {hud.bossHud.stage}
          </div>
          <div className="boss-track">
            <div className="boss-fill" style={{ width: `${hud.bossHud.hpRatio * 100}%` }} />
          </div>
        </div>
      )}

      {/* 4-Act Starlight Vow Ceremony Cinema Banner */}
      {hud?.ceremony?.active && (
        <div className="ceremony-banner">
          <div className="ceremony-act">✨ 星海誓约仪式 · 第 {hud.ceremony.act} 幕 ✨</div>
          <p>{hud.ceremony.caption}</p>
        </div>
      )}

      {/* Toast Notification */}
      {hud?.toast && <div className="toast-pill">{hud.toast}</div>}

      {/* Build Mode In-World Bar */}
      {hud?.buildMode && overlay === 'none' && (
        <BuildBar
          hud={hud}
          onSelectBuilding={(id) => engineRef.current?.selectBuilding(id)}
          onConfirmPlace={() => engineRef.current?.placeSelectedBuilding()}
          onToggleSandbox={() => engineRef.current?.toggleSandboxMode()}
          onClose={() => engineRef.current?.toggleBuildMode(false)}
        />
      )}

      {/* Mobile Touch Floating Joystick + First-Person Look Pad + Arc Action Keys */}
      {hud && overlay === 'none' && !activeChapter && !activeDate && !activeTrace && (
        <VirtualControls
          hud={hud}
          onMove={(x, y) => engineRef.current?.setMoveInput(x, y)}
          onLook={(dx, dy) => engineRef.current?.rotateLook(dx, dy)}
          onJump={() => engineRef.current?.triggerJump()}
          onCastStart={() => engineRef.current?.setCastingHeld(true)}
          onCastEnd={() => engineRef.current?.setCastingHeld(false)}
          onDash={() => engineRef.current?.triggerDash()}
          onContextAction={() => engineRef.current?.executeContextAction()}
          onBondUltimate={() => engineRef.current?.triggerBondUltimate()}
          onSelectSpell={(idx) => engineRef.current?.selectSpell(idx)}
        />
      )}

      {/* Drawers (0.2x Slow-Mo Live Background) */}
      {hud && overlay === 'heroines' && (
        <HeroineDrawer
          hud={hud}
          onSelectHeroine={(id) => engineRef.current?.setActiveHeroine(id)}
          onToggleParty={() => engineRef.current?.togglePartyMode()}
          onOpenStory={(id) => engineRef.current?.openNextChapterFor(id)}
          onOpenShuraba={() => engineRef.current?.openShurabaEvent()}
          onStartDate={(id, mode) => {
            setOverlay('none');
            setActiveDate({ heroineId: id, mode });
          }}
          onSelectPet={(id) => engineRef.current?.setSpiritPet(id)}
          onPetSpirit={() => engineRef.current?.petSpiritCompanion()}
          onClose={() => setOverlay('none')}
        />
      )}

      {hud && overlay === 'spells' && (
        <SpellForgeModal
          spells={hud.spells}
          selectedIndex={hud.selectedSpellIndex}
          activeHeroineId={hud.activeHeroineId}
          onUpdateSpell={(idx, sp) => engineRef.current?.updateSpellSlot(idx, sp)}
          onSelectSlot={(idx) => engineRef.current?.selectSpell(idx)}
          onClose={() => setOverlay('none')}
        />
      )}

      {hud && overlay === 'cloud' && (
        <CloudSaveModal
          hud={hud}
          user={user}
          chronicles={chronicles}
          busy={cloudBusy}
          statusMsg={cloudStatus}
          authFallbackNeeded={authFallbackNeeded}
          onSignIn={handleSignIn}
          onSignOut={() => signOut(auth)}
          onSaveCloud={handleSaveCloud}
          onLoadCloud={handleLoadCloud}
          onPublishVow={handlePublishVow}
          onUpdatePlayerName={(name) => engineRef.current?.setPlayerName(name)}
          onClose={() => setOverlay('none')}
        />
      )}

      {hud && overlay === 'codex' && (
        <WorldCodexModal
          hud={hud}
          onTeleportLandmark={(id) => {
            engineRef.current?.teleportToLandmark(id);
            setOverlay('none');
          }}
          onClose={() => setOverlay('none')}
        />
      )}

      {/* Interactive Romance Visual Novel Theater */}
      {hud && activeChapter && (
        <RomanceModal
          heroineId={activeChapter.heroineId}
          chapter={activeChapter.chapter}
          playerName={hud.player.name}
          onComplete={(hid, cid, bondDelta, jealousyDelta, unlockBuff) =>
            engineRef.current?.applyChapterOutcome(hid, cid, bondDelta, jealousyDelta, unlockBuff)
          }
          onClose={() => setActiveChapter(null)}
        />
      )}

      {/* System-Linked Romance Date Mini-Games */}
      {activeDate && (
        <DateMinigameModal
          heroineId={activeDate.heroineId}
          mode={activeDate.mode}
          onFinish={(hid, kind, label, gain) =>
            engineRef.current?.completeDateMinigame(hid, kind, label, gain)
          }
          onClose={() => setActiveDate(null)}
        />
      )}

      {/* Yeliuli Phase 1 Shadow Feather Clue Modal */}
      {activeTrace && (
        <div className="modal-backdrop" onClick={() => setActiveTrace(null)}>
          <div className="drawer-card centered-card trace-card" onClick={(e) => e.stopPropagation()}>
            <h3>🪶 {activeTrace.title}</h3>
            <p className="quote-box">{activeTrace.whisper}</p>
            <p className="muted-xs">已收集星蚀残响 · 奖励 ✨ 星穹碎片 ×2</p>
            <button className="primary-glow-btn" onClick={() => setActiveTrace(null)}>
              收进星海记忆
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
