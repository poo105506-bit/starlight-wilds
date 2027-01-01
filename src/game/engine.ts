import {
  ElementId as CoreElementId,
  EnvironmentSnapshot,
  EnvironmentSystem,
  GameEventBus,
} from '../core';
import { audioEngine } from './audioEngine';
import { BUILDINGS } from './buildings';
import {
  canTriggerNightliuliIntervention,
  getAvailableBossAttacks,
  getBossPhase,
} from './extensions/bossPhases';
import { CODEX_DIALOGUE_TEXT } from './extensions/registry';
import {
  advanceWorldEvent,
  CODEX_WORLD_EVENTS,
  createWorldEventState,
  WorldEventState,
} from './extensions/worldEvents';
import {
  buildDynamicCampfireChapter,
  buildShurabaShowdownChapter,
  computeRelationshipStage,
  HEROINE_MAP,
  HEROINES,
} from './heroines';
import { LightingRenderer } from './lightingRenderer';
import { SPIRIT_PETS } from './pets';
import { DEFAULT_SPELLS, ELEMENT_META, FORM_META, resolveElementalReaction } from './spells';
import {
  AncientPillar,
  BuildingId,
  ContextAction,
  CustomSpell,
  DailyExperienceLog,
  EnemyEntity,
  FloatingText,
  HeroineId,
  HeroineState,
  HudSnapshot,
  Inventory,
  LightningArc,
  NightTrace,
  Particle,
  PartyMode,
  PlacedBuilding,
  PlayerState,
  Projectile,
  RomanceChapter,
  SerializedGameState,
  Shockwave,
  SpellElement,
  SpiritPetId,
  SpiritPetState,
  TileChemistryState,
  VowCeremonyView,
  WorldNode,
} from './types';
import {
  generateInitialWorld,
  getBiomeAt,
  isWaterTile,
  RESOURCE_META,
  SPAWN_X,
  SPAWN_Y,
  TILE_SIZE,
  WORLD_SIZE,
  WORLD_TILES,
} from './worldGen';

function toCoreElement(el: SpellElement): CoreElementId {
  if (el === 'ice') return 'frost';
  if (el === 'arcane') return 'moon';
  return el;
}

function randomPick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onOpenChapter: (heroineId: HeroineId, chapter: RomanceChapter) => void;
  onOpenHotSpringDate: (heroineId: HeroineId) => void;
  onOpenTraceModal: (trace: NightTrace) => void;
}

export class StarlightGameEngine {
  // Codex's decoupled semantic event bus & environmental reaction system!
  public readonly eventBus = new GameEventBus();
  public readonly envSystem = new EnvironmentSystem(this.eventBus);

  private renderer = new LightingRenderer();
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private rafId: number | null = null;
  private lastFrameTs = 0;
  private elapsed = 0;
  private hudSyncTimer = 0;
  private hitStopTimer = 0;
  private slowMoScale = 1.0;

  private player: PlayerState;
  private heroines: HeroineState[];
  private activeHeroineId: HeroineId = 'liyue';
  private partyMode: PartyMode = 'single';
  private pet: SpiritPetState;

  private nodes: WorldNode[] = [];
  private buildings: PlacedBuilding[] = [];
  private pillars: AncientPillar[] = [];
  private nightTraces: NightTrace[] = [];
  private tileEffects = new Map<string, TileChemistryState>();
  private coreTileSnapshots = new Map<string, EnvironmentSnapshot>();

  private enemies: EnemyEntity[] = [];
  private projectiles: Projectile[] = [];
  private lightningArcs: LightningArc[] = [];
  private shockwaves: Shockwave[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];

  private inventory: Inventory = {
    starwood: 10,
    crystal: 8,
    sakura_petal: 6,
    ember_core: 4,
    starlight_shard: 3,
    star_dew: 2,
  };
  private spells: CustomSpell[] = DEFAULT_SPELLS.map((s) => ({ ...s }));
  private selectedSpellIndex = 0;
  private buildMode = false;
  private selectedBuilding: BuildingId = 'gazebo';
  private sandboxMode = false;

  private timeOfDay = 0.72; // Start right at Muse's glowing golden-hour sunset transitioning into starry night!
  private dayCount = 1;
  private isAurora = true;
  private tomorrowForecast = '星潮微光夜（常规掉落）';
  private defeatedBosses = 0;

  private dailyLog: DailyExperienceLog = {
    frozeIceBridge: false,
    litPillars: false,
    builtStructures: [],
    shieldedHeroine: false,
    defeatedBoss: false,
    heldHandsSeconds: 0,
    pettedSpiritCount: 0,
    companionTime: { liyue: 0, feiyan: 0, xiyin: 0 },
    lastNightTalkDay: 0,
  };

  private moveInput = { x: 0, y: 0 };
  private keysPressed = new Set<string>();
  private castingHeld = false;

  private shakeTimer = 0;
  private shakeIntensity = 0;
  private ultimateFlash = 0;
  private ambientTimer = 0;
  private toast: string | null = null;
  private toastTimer = 0;

  private ceremony: VowCeremonyView | null = null;
  private ceremonyElapsed = 0;
  private nextFireworkAt = 0;

  private callbacks: EngineCallbacks;

  constructor(callbacks: EngineCallbacks) {
    this.callbacks = callbacks;

    this.player = {
      name: '星旅者',
      x: SPAWN_X,
      y: SPAWN_Y,
      vx: 0,
      vy: 0,
      facingX: 1,
      facingY: 0,
      hp: 160,
      maxHp: 160,
      mp: 120,
      maxMp: 120,
      level: 1,
      xp: 0,
      xpToNext: 100,
      dashCooldown: 0,
      dashTimer: 0,
      castCooldown: 0,
      bondCharge: 45,
      invulnTimer: 0,
      activeTeaBuff: null,
      afterimages: [],
    };

    this.heroines = HEROINES.map((def, idx) => ({
      id: def.id,
      bondPoints: idx === 0 ? 18 : 10,
      stage: 'stranger',
      jealousy: 0,
      completedChapters: [],
      vowed: false,
      memoriesUnlocked: [],
      x: SPAWN_X + (idx - 1) * 76,
      y: SPAWN_Y - 58 + (idx === 1 ? 12 : 0),
      vx: 0,
      vy: 0,
      facing: 0,
      attackCooldown: 0,
      speechText: idx === 0 ? '「今晚的微光好温柔……要牵着我的手走走看吗？」' : '',
      speechTimer: idx === 0 ? 5.5 : 0,
      mood: 'normal',
      holdingHand: false,
      lastHandHoldAt: 0,
      hasFavoriteHomeSpot: false,
      dailyBuff: null,
    }));

    this.pet = {
      id: 'firefly_fox',
      x: SPAWN_X - 55,
      y: SPAWN_Y + 42,
      vx: 0,
      vy: 0,
      mimicHeroine: 'liyue',
      petsToday: 0,
      moodTimer: 0,
      emote: '✨',
    };

    const world = generateInitialWorld();
    this.nodes = world.nodes;
    this.buildings = world.starterBuildings;
    this.pillars = world.pillars;
    this.nightTraces = world.nightTraces;
    this.enemies = world.enemies;

    this.wireCodexEventBus();
  }

  private wireCodexEventBus(): void {
    // Subscribe to Codex's EnvironmentSystem semantic state changes
    this.eventBus.on('environment.stateChanged', (ev) => {
      const [txStr, tyStr] = ev.targetId.split(',');
      const tx = Number(txStr);
      const ty = Number(tyStr);
      if (Number.isNaN(tx) || Number.isNaN(ty)) return;
      const wx = (tx + 0.5) * TILE_SIZE;
      const wy = (ty + 0.5) * TILE_SIZE;
      const pan = this.computeStereoPan(wx);

      if (ev.reaction === 'steam-screen') {
        this.tileEffects.set(ev.targetId, {
          tx,
          ty,
          kind: 'gravity_stone',
          timer: 4.5,
          maxTimer: 4.5,
          intensity: 1,
        });
        audioEngine.playSteamHiss(pan);
        this.spawnBurst(wx, wy, '#e2e8f0', 14, 'glow');
        this.spawnFloatingText(wx, wy - 20, '🌫️ 蒸汽帷幕!', '#f1f5f9', 1.15);
      } else if (ev.reaction === 'frost-electric-loop') {
        this.tileEffects.set(ev.targetId, {
          tx,
          ty,
          kind: 'electrified',
          timer: 4.0,
          maxTimer: 4.0,
          intensity: 1,
        });
        audioEngine.playReaction(pan);
        this.spawnFloatingText(wx, wy - 20, '⚡ 霜电回路!', '#67e8f9', 1.25);
        this.shockwaves.push({
          x: wx,
          y: wy,
          radius: 10,
          maxRadius: 155,
          color: '#67e8f9',
          life: 0.42,
          maxLife: 0.42,
          lineWidth: 5,
        });
        // Damage nearby enemies along conductive circuit!
        for (const e of this.enemies) {
          if (Math.hypot(e.x - wx, e.y - wy) < 165) {
            this.damageEnemy(e, 42, 'lightning', false, 'player');
            this.spawnLightningArc(wx, wy, e.x, e.y, '#fde047', '#38bdf8');
          }
        }
      } else if (ev.reaction === 'ember-spread') {
        this.tileEffects.set(ev.targetId, {
          tx,
          ty,
          kind: 'burning',
          timer: 4.5,
          maxTimer: 4.5,
          intensity: 1,
        });
        this.spawnBurst(wx, wy, '#fb923c', 10, 'spark');
      } else if (ev.nextStates.includes('frozen') && isWaterTile(tx, ty)) {
        this.tileEffects.set(ev.targetId, {
          tx,
          ty,
          kind: 'frozen',
          timer: 14,
          maxTimer: 14,
          intensity: 1,
        });
        this.spawnBurst(wx, wy, '#7dd3fc', 10, 'star');
        if (!this.dailyLog.frozeIceBridge) {
          this.dailyLog.frozeIceBridge = true;
          this.activeHeroineSpeak('iceBridge');
          this.grantBond(this.activeHeroineId, 5, '共同踏上发光冰桥');
        }
      }
    });

    // Subscribe to Codex's CombatHitConfirmedEvent for Hit-stop + 3-layer stereo audio!
    this.eventBus.on('combat.hitConfirmed', (ev) => {
      const target = this.enemies.find((e) => e.id === ev.targetId);
      const pan = target ? this.computeStereoPan(target.x) : 0;
      const mappedEl: SpellElement =
        ev.element === 'frost' ? 'ice' : ev.element === 'moon' ? 'arcane' : ev.element;
      audioEngine.playLayeredHit(mappedEl, ev.critical, pan);
      if (ev.critical || ev.intensity >= 1.2) {
        this.hitStopTimer = Math.max(this.hitStopTimer, ev.critical ? 0.085 : 0.048);
        this.triggerShake(ev.critical ? 8 : 4.5, 0.16);
      }
    });

    // Subscribe to Codex's VowMemoryCreatedEvent for romance glow & leitmotif!
    this.eventBus.on('vow.memoryCreated', (ev) => {
      const hid = ev.heroineId as HeroineId;
      if (HEROINE_MAP[hid]) {
        audioEngine.playHeroineMotif(hid, 'full', 0);
        this.spawnBurst(this.player.x, this.player.y - 24, HEROINE_MAP[hid].accentColor, 18, 'heart');
      }
    });
  }

  public mount(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.handleResize();
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);

    this.lastFrameTs = performance.now();
    const loop = (ts: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (ts - this.lastFrameTs) / 1000));
      this.lastFrameTs = ts;
      this.update(rawDt);
      this.render();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
    this.pushHudSnapshot();
  }

  public unmount(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    audioEngine.stopHeartbeat();
  }

  private handleResize = (): void => {
    if (!this.canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.canvas.width = Math.floor(w * dpr);
    this.canvas.height = Math.floor(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    if (this.ctx) {
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'TEXTAREA') {
      return;
    }
    audioEngine.unlock();
    const k = e.key.toLowerCase();
    this.keysPressed.add(k);
    if (k === ' ') {
      e.preventDefault();
      this.castCurrentSpell();
    } else if (k === 'shift') {
      this.triggerDash();
    } else if (k === 'e') {
      this.executeContextAction();
    } else if (k === 'q') {
      this.triggerBondUltimate();
    } else if (k === '1' || k === '2' || k === '3') {
      this.selectSpell(Number(k) - 1);
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysPressed.delete(e.key.toLowerCase());
  };

  public setSlowMo(active: boolean): void {
    // Muse's 0.2x drawer slow-mo so the living world never freezes dead!
    this.slowMoScale = active ? 0.2 : 1.0;
  }

  public setMoveInput(x: number, y: number): void {
    this.moveInput.x = x;
    this.moveInput.y = y;
  }

  public setCastingHeld(held: boolean): void {
    audioEngine.unlock();
    this.castingHeld = held;
    if (held) this.castCurrentSpell();
  }

  public selectSpell(index: number): void {
    if (index < 0 || index >= this.spells.length) return;
    this.selectedSpellIndex = index;
    this.buildMode = false;
    this.pushHudSnapshot();
  }

  public updateSpellSlot(index: number, spell: CustomSpell): void {
    if (index < 0 || index >= this.spells.length) return;
    this.spells[index] = { ...spell };
    this.showToast(`法术已重铸：${spell.name}`);
    this.pushHudSnapshot();
  }

  public toggleBuildMode(force?: boolean): void {
    audioEngine.unlock();
    this.buildMode = force !== undefined ? force : !this.buildMode;
    if (this.buildMode) {
      const def = BUILDINGS[this.selectedBuilding];
      this.sayHeroine(this.activeHeroineId, def.heroinePreviewQuote[this.activeHeroineId], 'happy');
    }
    this.pushHudSnapshot();
  }

  public selectBuilding(id: BuildingId): void {
    this.selectedBuilding = id;
    this.buildMode = true;
    const def = BUILDINGS[id];
    this.sayHeroine(this.activeHeroineId, def.heroinePreviewQuote[this.activeHeroineId], 'happy');
    this.pushHudSnapshot();
  }

  public toggleSandboxMode(): void {
    this.sandboxMode = !this.sandboxMode;
    this.showToast(this.sandboxMode ? '✨ 自由创造沙盒模式已开启（无限建造与法力）' : '🌿 已切回秘境探索生存模式');
    this.pushHudSnapshot();
  }

  public setTimePreset(value: number): void {
    this.timeOfDay = value;
    this.isAurora = value >= 0.8 || value <= 0.16;
    this.pushHudSnapshot();
  }

  public setActiveHeroine(id: HeroineId): void {
    audioEngine.unlock();
    const prev = this.activeHeroineId;
    this.activeHeroineId = id;
    this.pet.mimicHeroine = id;
    // Slight realistic jealousy if you switch away right after holding hands!
    if (prev !== id) {
      const prevH = this.getHeroine(prev);
      if (prevH.holdingHand) {
        prevH.holdingHand = false;
        if (prevH.bondPoints >= 45) {
          prevH.jealousy = Math.min(100, prevH.jealousy + 12);
          prevH.mood = 'jealous';
          this.sayHeroine(prev, randomPick(HEROINE_MAP[prev].ambientLines.jealous), 'jealous');
        }
      }
    }
    audioEngine.playHeroineMotif(id, 'fragment', 0);
    const h = this.getHeroine(id);
    if (Math.hypot(h.x - this.player.x, h.y - this.player.y) > 340) {
      h.x = this.player.x - this.player.facingX * 52;
      h.y = this.player.y - this.player.facingY * 52;
    }
    this.pushHudSnapshot();
  }

  public togglePartyMode(): void {
    this.partyMode = this.partyMode === 'single' ? 'all' : 'single';
    this.showToast(this.partyMode === 'all' ? '💖 三位女主全员同行！小心触发修罗场~' : `🌙 专属同行：${HEROINE_MAP[this.activeHeroineId].name}`);
    this.pushHudSnapshot();
  }

  public setSpiritPet(id: SpiritPetId): void {
    this.pet.id = id;
    this.pet.emote = '✨';
    this.pet.moodTimer = 2.5;
    this.showToast(`星灵切换：${SPIRIT_PETS[id].icon} ${SPIRIT_PETS[id].name}（${SPIRIT_PETS[id].perk}）`);
    this.pushHudSnapshot();
  }

  public toggleHandHolding(): void {
    audioEngine.unlock();
    const h = this.getHeroine(this.activeHeroineId);
    h.holdingHand = !h.holdingHand;
    if (h.holdingHand) {
      h.lastHandHoldAt = this.elapsed;
      h.x = this.player.x - this.player.facingX * 42;
      h.y = this.player.y - this.player.facingY * 42;
      audioEngine.playHeroineMotif(h.id, 'fragment', 0.25);
      this.activeHeroineSpeak('handHold', 'blush');
      this.spawnBurst(h.x, h.y - 14, HEROINE_MAP[h.id].accentColor, 12, 'heart');
      this.grantBond(h.id, 4, '牵手漫步');
      // Subtle jealousy from other heroines if in 'all' party mode!
      if (this.partyMode === 'all') {
        for (const other of this.heroines) {
          if (other.id !== h.id && other.bondPoints >= 45) {
            other.jealousy = Math.min(100, other.jealousy + 8);
            this.sayHeroine(other.id, randomPick(HEROINE_MAP[other.id].ambientLines.jealous), 'jealous');
          }
        }
      }
    } else {
      this.showToast(`松开了${HEROINE_MAP[h.id].name}的手`);
    }
    this.pushHudSnapshot();
  }

  public petSpiritCompanion(): void {
    audioEngine.unlock();
    this.pet.petsToday += 1;
    this.dailyLog.pettedSpiritCount += 1;
    this.pet.emote = '💕';
    this.pet.moodTimer = 2.6;
    audioEngine.playHarvest(0.2);
    this.spawnBurst(this.pet.x, this.pet.y - 10, '#f9a8d4', 10, 'heart');
    const mimicText = SPIRIT_PETS[this.pet.id].mimicActions[this.activeHeroineId];
    this.showToast(mimicText);

    // Muse's hilarious jealousy: heroine gets jealous if you pet the spirit pet 3+ times!
    if (this.pet.petsToday % 3 === 0) {
      const h = this.getHeroine(this.activeHeroineId);
      h.jealousy = Math.min(100, h.jealousy + 9);
      this.activeHeroineSpeak('petJealous', 'jealous');
    }
    this.pushHudSnapshot();
  }

  public openNextChapterFor(heroineId: HeroineId): void {
    const h = this.getHeroine(heroineId);
    const def = HEROINE_MAP[heroineId];
    const next = def.chapters.find(
      (c) => !h.completedChapters.includes(c.id) && h.bondPoints >= c.requiredBond
    );
    if (next) {
      this.callbacks.onOpenChapter(heroineId, next);
      return;
    }
    // If all unlocked chapters are read, allow triggering Shuraba or Dynamic Campfire Night Talk!
    if (this.partyMode === 'all' && h.jealousy >= 20) {
      this.callbacks.onOpenChapter(heroineId, buildShurabaShowdownChapter());
    } else {
      this.callbacks.onOpenChapter(
        heroineId,
        buildDynamicCampfireChapter(heroineId, this.dailyLog, h, this.dayCount)
      );
    }
  }

  public openShurabaEvent(): void {
    this.callbacks.onOpenChapter(this.activeHeroineId, buildShurabaShowdownChapter());
  }

  public applyChapterOutcome(
    heroineId: HeroineId,
    chapterId: string,
    bondDelta: number,
    jealousyDelta: number,
    unlockBuff?: string
  ): void {
    const h = this.getHeroine(heroineId);
    if (!h.completedChapters.includes(chapterId) && !chapterId.startsWith('campfire-')) {
      h.completedChapters.push(chapterId);
    }
    h.jealousy = Math.max(0, Math.min(100, h.jealousy + jealousyDelta));
    if (unlockBuff) {
      h.dailyBuff = unlockBuff;
      if (heroineId === 'liyue') {
        this.player.maxHp = 190;
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 50);
      }
    }
    this.grantBond(heroineId, bondDelta, '剧情共鸣');

    this.eventBus.emit({
      type: 'vow.memoryCreated',
      at: Date.now(),
      memoryId: chapterId,
      heroineId,
      locationId: getBiomeAt(this.player.x, this.player.y),
      tags: ['romance', chapterId],
    });

    if (chapterId.endsWith('-ch5')) {
      this.startStarlightVowCeremony(heroineId);
    }
    this.pushHudSnapshot();
  }

  public completeDateMinigame(
    heroineId: HeroineId,
    kind: 'lantern' | 'tea' | 'heartbeat' | 'hotspring',
    resultLabel: string,
    bondGain: number
  ): void {
    const h = this.getHeroine(heroineId);
    if (kind === 'lantern') {
      this.tomorrowForecast = resultLabel;
      this.isAurora = true;
      this.spawnBurst(this.player.x, this.player.y - 40, '#fde68a', 26, 'firework');
      audioEngine.playFirework(0);
    } else if (kind === 'tea') {
      this.player.activeTeaBuff = {
        label: resultLabel,
        timer: 180,
        dmgMult: 1.25,
        manaRegen: 1.5,
      };
      this.player.hp = this.player.maxHp;
      this.player.mp = this.player.maxMp;
    } else if (kind === 'heartbeat' || kind === 'hotspring') {
      if (!h.memoriesUnlocked.includes(resultLabel)) {
        h.memoriesUnlocked.push(resultLabel);
      }
      this.inventory.starlight_shard += 2;
    }
    this.grantBond(heroineId, bondGain, resultLabel);
    this.eventBus.emit({
      type: 'vow.memoryCreated',
      at: Date.now(),
      memoryId: `${kind}-${Date.now()}`,
      heroineId,
      locationId: getBiomeAt(this.player.x, this.player.y),
      tags: [kind],
    });
    this.showToast(`💖 约会完成：${resultLabel}（+${bondGain} 羁绊）`);
    this.pushHudSnapshot();
  }

  public startStarlightVowCeremony(heroineId: HeroineId): void {
    const h = this.getHeroine(heroineId);
    h.vowed = true;
    h.stage = 'vowed';
    h.mood = 'vow';
    this.timeOfDay = 0.92;
    this.isAurora = true;
    this.ceremonyElapsed = 0;
    this.nextFireworkAt = 3.2;
    this.ceremony = {
      active: true,
      heroineId,
      act: 1,
      progress: 0,
      caption: '【起】夜幕降临，四大秘境微光同时亮起，星屑如雪……',
    };
    audioEngine.setMood('romance');
    audioEngine.startHeartbeat(74);
    this.pushHudSnapshot();
  }

  public executeContextAction(): void {
    audioEngine.unlock();
    const action = this.computeContextAction();
    if (action.type === 'build_confirm') {
      this.placeSelectedBuilding();
      return;
    }
    if (action.type === 'trace' && action.targetId) {
      const tr = this.nightTraces.find((t) => t.id === action.targetId);
      if (tr) {
        tr.collected = true;
        this.inventory.starlight_shard += 2;
        audioEngine.playHeroineMotif('yeliuli', 'full', 0);
        this.spawnBurst(tr.x, tr.y, '#c084fc', 20, 'feather');
        this.callbacks.onOpenTraceModal(tr);
        this.pushHudSnapshot();
      }
      return;
    }
    if (action.type === 'vow_ceremony') {
      const h = this.getHeroine(this.activeHeroineId);
      const ch5 = HEROINE_MAP[this.activeHeroineId].chapters[4];
      if (h.bondPoints >= 135 || this.sandboxMode) {
        this.callbacks.onOpenChapter(this.activeHeroineId, ch5);
      } else {
        this.showToast(`还需加深与${HEROINE_MAP[this.activeHeroineId].name}的羁绊（或开启沙盒体验）即可举行誓约仪式！`);
      }
      return;
    }
    if (action.type === 'hotspring_date') {
      this.callbacks.onOpenHotSpringDate(this.activeHeroineId);
      return;
    }
    if (action.type === 'campfire_talk') {
      const h = this.getHeroine(this.activeHeroineId);
      this.dailyLog.lastNightTalkDay = this.dayCount;
      this.callbacks.onOpenChapter(
        this.activeHeroineId,
        buildDynamicCampfireChapter(this.activeHeroineId, this.dailyLog, h, this.dayCount)
      );
      return;
    }
    if (action.type === 'warp') {
      this.warpToNextObelisk();
      return;
    }
    if (action.type === 'pet') {
      this.petSpiritCompanion();
      return;
    }
    this.toggleHandHolding();
  }

  public placeSelectedBuilding(): void {
    const def = BUILDINGS[this.selectedBuilding];
    const targetX = this.player.x + this.player.facingX * 82;
    const targetY = this.player.y + this.player.facingY * 82;
    const tx = Math.max(2, Math.min(WORLD_TILES - 3, Math.floor(targetX / TILE_SIZE)));
    const ty = Math.max(2, Math.min(WORLD_TILES - 3, Math.floor(targetY / TILE_SIZE)));

    if (isWaterTile(tx, ty)) {
      this.showToast('水面上无法直接建造，请先移步岸边或空地！');
      return;
    }
    const existingIdx = this.buildings.findIndex((b) => b.tx === tx && b.ty === ty);
    if (existingIdx >= 0) {
      // Dismantle existing structure on same tile!
      const removed = this.buildings[existingIdx];
      this.buildings.splice(existingIdx, 1);
      this.showToast(`已回收：${BUILDINGS[removed.type].name}`);
      audioEngine.playHarvest(0);
      this.pushHudSnapshot();
      return;
    }

    if (!this.sandboxMode) {
      for (const [res, amt] of Object.entries(def.cost)) {
        const key = res as keyof Inventory;
        if ((this.inventory[key] || 0) < (amt || 0)) {
          this.showToast(`材料不足：需要 ${RESOURCE_META[key].icon}${RESOURCE_META[key].name} ×${amt}（也可点右上开启沙盒模式自由建造）`);
          return;
        }
      }
      for (const [res, amt] of Object.entries(def.cost)) {
        const key = res as keyof Inventory;
        this.inventory[key] -= amt || 0;
      }
    }

    const bx = (tx + 0.5) * TILE_SIZE;
    const by = (ty + 0.5) * TILE_SIZE;
    this.buildings.push({
      id: `bld-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: this.selectedBuilding,
      tx,
      ty,
      x: bx,
      y: by,
      placedAt: this.elapsed,
      cooldown: 0,
    });

    this.dailyLog.builtStructures.push(this.selectedBuilding);
    audioEngine.playBuild(this.computeStereoPan(bx));
    this.spawnBurst(bx, by, def.lightColor, 20, 'star');
    this.shockwaves.push({
      x: bx,
      y: by,
      radius: 10,
      maxRadius: 95,
      color: def.lightColor,
      life: 0.4,
      maxLife: 0.4,
      lineWidth: 4,
    });

    // Muse's aesthetic home-spot evaluation: bonus bond if it matches a heroine's loved spot!
    const h = this.getHeroine(this.activeHeroineId);
    const lovedMatch = def.lovedBy === this.activeHeroineId;
    if (lovedMatch) {
      h.hasFavoriteHomeSpot = true;
      this.activeHeroineSpeak('buildGood', 'blush');
      this.grantBond(this.activeHeroineId, def.bondBonus + 10, `为她建造专属${def.name}`);
    } else {
      this.activeHeroineSpeak('buildGeneric', 'happy');
      this.grantBond(this.activeHeroineId, Math.round(def.bondBonus * 0.7), `共建家园·${def.name}`);
    }
    this.showToast(`✨ 已建成 ${def.icon} ${def.name}`);
    this.pushHudSnapshot();
  }

  public warpToNextObelisk(): void {
    const warps = this.buildings.filter((b) => b.type === 'warp_obelisk');
    if (warps.length < 2) {
      this.showToast('再建一座星门传送阵即可双向瞬移！');
      return;
    }
    // Find farthest or next warp
    warps.sort((a, b) => Math.hypot(a.x - this.player.x, a.y - this.player.y) - Math.hypot(b.x - this.player.x, b.y - this.player.y));
    const dest = warps[warps.length - 1];
    this.player.x = dest.x;
    this.player.y = dest.y + 42;
    for (const h of this.heroines) {
      if (this.getActiveCompanionIds().has(h.id)) {
        h.x = dest.x + (Math.random() - 0.5) * 64;
        h.y = dest.y + 52;
      }
    }
    this.pet.x = dest.x - 38;
    this.pet.y = dest.y + 34;
    audioEngine.playBondUltimate();
    this.spawnBurst(dest.x, dest.y, '#38bdf8', 26, 'star');
    this.showToast(`🌀 星门跃迁至：${getBiomeAt(dest.x, dest.y) === 'sakura' ? '绯樱温泉峡' : '秘境星门'}`);
    this.pushHudSnapshot();
  }

  public triggerDash(): void {
    audioEngine.unlock();
    if (this.player.dashCooldown > 0) return;
    this.player.dashCooldown = 1.0;
    this.player.dashTimer = 0.2;
    this.player.invulnTimer = 0.3;
    audioEngine.playDash();
    this.spawnBurst(this.player.x, this.player.y, '#7dd3fc', 12, 'spark');
  }

  public castCurrentSpell(): void {
    audioEngine.unlock();
    if (this.buildMode) {
      this.placeSelectedBuilding();
      return;
    }
    if (this.player.castCooldown > 0) return;
    const spell = this.spells[this.selectedSpellIndex];
    const form = FORM_META[spell.form];
    const elem = ELEMENT_META[spell.element];

    if (!this.sandboxMode && this.player.mp < form.manaCost) {
      this.showToast('法力不足，稍候恢复或饮用炼金热茶！');
      return;
    }
    if (!this.sandboxMode) {
      this.player.mp = Math.max(0, this.player.mp - form.manaCost);
    }
    this.player.castCooldown = form.cooldown;

    // Auto-aim gently toward nearest enemy within 360px for effortless mobile play!
    let aimX = this.player.facingX;
    let aimY = this.player.facingY;
    const nearest = this.findNearestEnemy(this.player.x, this.player.y, 380);
    if (nearest) {
      const dx = nearest.x - this.player.x;
      const dy = nearest.y - this.player.y;
      const dist = Math.hypot(dx, dy) || 1;
      aimX = dx / dist;
      aimY = dy / dist;
      this.player.facingX = aimX;
      this.player.facingY = aimY;
    }

    const baseAngle = Math.atan2(aimY, aimX);
    const dmgBoost =
      (this.player.activeTeaBuff ? this.player.activeTeaBuff.dmgMult : 1) *
      (this.getHeroine('feiyan').dailyBuff ? 1.15 : 1);
    const damage = Math.round(form.baseDamage * elem.damageMult * dmgBoost * (1 + (this.player.level - 1) * 0.08));

    audioEngine.playSpellCast(spell.element, 0);

    // Apply immediate world chemistry in front of player for Nova/Beam/Arcane bloom
    const frontX = this.player.x + aimX * 92;
    const frontY = this.player.y + aimY * 92;
    this.applyWorldChemistryAt(frontX, frontY, spell.element);

    if (spell.form === 'nova') {
      const count = spell.modifier === 'split' ? 14 : 9;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        this.spawnProjectile('player', spell, this.player.x, this.player.y, Math.cos(a) * 400, Math.sin(a) * 400, damage, 10, 0.55);
      }
      this.shockwaves.push({
        x: this.player.x,
        y: this.player.y,
        radius: 14,
        maxRadius: 170,
        color: elem.glow,
        life: 0.36,
        maxLife: 0.36,
        lineWidth: 6,
      });
    } else if (spell.form === 'beam') {
      const len = 360;
      const endX = this.player.x + Math.cos(baseAngle) * len;
      const endY = this.player.y + Math.sin(baseAngle) * len;
      this.spawnLightningArc(this.player.x, this.player.y - 6, endX, endY, elem.color, elem.glow, 5);
      this.applyWorldChemistryAt(this.player.x + Math.cos(baseAngle) * 180, this.player.y + Math.sin(baseAngle) * 180, spell.element);
      this.applyWorldChemistryAt(endX, endY, spell.element);

      // Hit all enemies & nodes along beam line
      for (const e of this.enemies) {
        if (this.pointToSegmentDist(e.x, e.y, this.player.x, this.player.y, endX, endY) < e.radius + 26) {
          this.damageEnemy(e, damage, spell.element, true, 'player', spell.modifier);
        }
      }
      for (const n of this.nodes) {
        if (n.respawnTimer <= 0 && this.pointToSegmentDist(n.x, n.y, this.player.x, this.player.y, endX, endY) < n.radius + 24) {
          this.hitWorldNode(n, damage);
        }
      }
      this.checkPillarIgnition(endX, endY, spell.element, 140);
    } else if (spell.form === 'vortex') {
      this.spawnProjectile(
        'player',
        spell,
        this.player.x + aimX * 26,
        this.player.y + aimY * 26,
        aimX * 190,
        aimY * 190,
        damage,
        24,
        2.1
      );
    } else {
      const count = spell.modifier === 'split' ? 3 : 1;
      const spread = 0.22;
      for (let i = 0; i < count; i++) {
        const offset = (i - (count - 1) * 0.5) * spread;
        const a = baseAngle + offset;
        const speed = spell.form === 'homing' ? 340 : 540;
        this.spawnProjectile(
          'player',
          spell,
          this.player.x + Math.cos(a) * 18,
          this.player.y + Math.sin(a) * 18,
          Math.cos(a) * speed,
          Math.sin(a) * speed,
          damage,
          spell.form === 'homing' ? 9 : 8,
          1.25
        );
      }
    }
  }

  public triggerBondUltimate(): void {
    audioEngine.unlock();
    if (!this.sandboxMode && this.player.bondCharge < 100) {
      this.showToast(`双人共鸣充能 ${Math.floor(this.player.bondCharge)}%（施法、牵手或并肩战斗可快速充能）`);
      return;
    }
    this.player.bondCharge = 0;
    const hDef = HEROINE_MAP[this.activeHeroineId];
    const h = this.getHeroine(this.activeHeroineId);
    this.ultimateFlash = 1.0;
    this.triggerShake(13, 0.42);
    audioEngine.playBondUltimate();

    this.sayHeroine(h.id, `「${hDef.bondUltimateName}——和我一起点亮夜空吧！」`, 'battle');
    this.spawnFloatingText(this.player.x, this.player.y - 54, `✨ ${hDef.bondUltimateName}!`, hDef.accentColor, 1.55);

    this.shockwaves.push({
      x: this.player.x,
      y: this.player.y,
      radius: 16,
      maxRadius: 340,
      color: hDef.accentColor,
      life: 0.65,
      maxLife: 0.65,
      lineWidth: 10,
    });
    this.spawnBurst(this.player.x, this.player.y, hDef.accentColor, 42, 'star');
    this.spawnBurst(h.x, h.y, '#f9a8d4', 16, 'heart');

    // Heroine-specific signature ultimate effects
    if (this.activeHeroineId === 'liyue') {
      this.player.hp = this.player.maxHp;
      this.player.mp = this.player.maxMp;
    } else if (this.activeHeroineId === 'xiyin') {
      this.player.mp = this.player.maxMp;
    }

    for (const e of [...this.enemies]) {
      if (Math.hypot(e.x - this.player.x, e.y - this.player.y) < 380) {
        this.damageEnemy(e, 165 + this.player.level * 18, hDef.element, true, 'player', 'chain');
        this.spawnLightningArc(h.x, h.y, e.x, e.y, hDef.accentColor, hDef.glowColor, 4.5);
      }
    }
    this.grantBond(this.activeHeroineId, 10, '双人共鸣大招');
    this.pushHudSnapshot();
  }

  private update(rawDt: number): void {
    this.elapsed += rawDt;

    if (this.hitStopTimer > 0) {
      this.hitStopTimer -= rawDt;
      return;
    }

    const dt = rawDt * this.slowMoScale;

    if (this.toastTimer > 0) {
      this.toastTimer -= rawDt;
      if (this.toastTimer <= 0) this.toast = null;
    }
    if (this.ultimateFlash > 0) {
      this.ultimateFlash = Math.max(0, this.ultimateFlash - rawDt * 2.2);
    }
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - rawDt);
    }

    // Continuous day / golden sunset / starry night cycle
    this.timeOfDay += dt * 0.0042;
    if (this.timeOfDay >= 1) {
      this.timeOfDay -= 1;
      this.dayCount += 1;
      this.isAurora = this.dayCount % 2 === 1 || this.tomorrowForecast.includes('极光');
      this.showToast(`🌅 第 ${this.dayCount} 天黎明 · ${this.tomorrowForecast}`);
    }

    // Update Starlight Vow 4-Act Ceremony choreography
    if (this.ceremony && this.ceremony.active) {
      this.updateCeremony(rawDt);
    }

    // Update player movement & ice-bridge speed boost
    this.updatePlayer(dt);
    this.updateHeroines(dt);
    this.updateSpiritPet(dt);
    this.updateTileEffects(dt);
    this.updateBuildings(dt);
    this.updateNodes(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateVfx(dt);
    this.updateAdaptiveAudio();

    if (this.castingHeld && !this.buildMode) {
      this.castCurrentSpell();
    }

    this.hudSyncTimer += rawDt;
    if (this.hudSyncTimer >= 0.12) {
      this.hudSyncTimer = 0;
      this.pushHudSnapshot();
    }
  }

  private updateCeremony(dt: number): void {
    if (!this.ceremony) return;
    this.ceremonyElapsed += dt;
    const hDef = HEROINE_MAP[this.ceremony.heroineId];

    if (this.ceremonyElapsed < 3.0) {
      this.ceremony.act = 1;
      this.ceremony.caption = '【起】夜幕低垂，四大秘境星光次第亮起，星屑如雪……';
    } else if (this.ceremonyElapsed < 6.5) {
      this.ceremony.act = 2;
      this.ceremony.caption = `【承】${hDef.name}：${hDef.vowWishLine}`;
    } else if (this.ceremonyElapsed < 11.5) {
      if (this.ceremony.act < 3) {
        audioEngine.stopHeartbeat();
        audioEngine.playVowTheme();
      }
      this.ceremony.act = 3;
      this.ceremony.caption = '【转】你亲手点亮的灯塔、樱树与营火全图呼应，漫天烟花与孔明灯海绽放！';
      if (this.ceremonyElapsed >= this.nextFireworkAt) {
        this.nextFireworkAt = this.ceremonyElapsed + 0.55;
        const fx = this.player.x + (Math.random() - 0.5) * 380;
        const fy = this.player.y - 60 + (Math.random() - 0.5) * 240;
        const color = randomPick(['#fde68a', '#f9a8d4', '#67e8f9', '#d8b4fe']);
        this.spawnBurst(fx, fy, color, 26, 'firework');
        audioEngine.playFirework((fx - this.player.x) / 240);
      }
    } else if (this.ceremonyElapsed < 15.0) {
      this.ceremony.act = 4;
      this.ceremony.caption = `【合】星纹落在彼此手背——与${hDef.name}缔结永恒「星海誓约」💍`;
    } else {
      this.ceremony = null;
      audioEngine.stopHeartbeat();
      this.showToast(`💍 星海誓约缔结完成！夜空极光已永久镶上金边！`);
    }
    if (this.ceremony) {
      this.ceremony.progress = Math.min(1, this.ceremonyElapsed / 15.0);
    }
  }

  private updatePlayer(dt: number): void {
    let ix = this.moveInput.x;
    let iy = this.moveInput.y;
    if (this.keysPressed.has('w') || this.keysPressed.has('arrowup')) iy -= 1;
    if (this.keysPressed.has('s') || this.keysPressed.has('arrowdown')) iy += 1;
    if (this.keysPressed.has('a') || this.keysPressed.has('arrowleft')) ix -= 1;
    if (this.keysPressed.has('d') || this.keysPressed.has('arrowright')) ix += 1;

    const len = Math.hypot(ix, iy);
    if (len > 0.05) {
      ix /= Math.max(1, len);
      iy /= Math.max(1, len);
      this.player.facingX = ix;
      this.player.facingY = iy;
    }

    const activeH = this.getHeroine(this.activeHeroineId);
    const curTx = Math.floor(this.player.x / TILE_SIZE);
    const curTy = Math.floor(this.player.y / TILE_SIZE);
    const onIce = this.tileEffects.get(`${curTx},${curTy}`)?.kind === 'frozen';

    // Muse's hand-holding speed nuance + ice-bridge skating boost!
    let speed = activeH.holdingHand ? 198 : 238;
    if (onIce) speed *= 1.38;
    if (this.player.dashTimer > 0) {
      speed = 560;
      this.player.dashTimer -= dt;
      this.player.afterimages.push({
        x: this.player.x,
        y: this.player.y,
        alpha: 0.9,
        color: ELEMENT_META[this.spells[this.selectedSpellIndex].element].glow,
      });
    }

    this.player.vx = ix * speed;
    this.player.vy = iy * speed;

    const nx = Math.max(96, Math.min(WORLD_SIZE - 96, this.player.x + this.player.vx * dt));
    const ny = Math.max(96, Math.min(WORLD_SIZE - 96, this.player.y + this.player.vy * dt));
    const ntx = Math.floor(nx / TILE_SIZE);
    const nty = Math.floor(ny / TILE_SIZE);

    const waterBlocked =
      isWaterTile(ntx, nty) && this.tileEffects.get(`${ntx},${nty}`)?.kind !== 'frozen';
    const wallBlocked = this.buildings.some(
      (b) => BUILDINGS[b.type].blocksMovement && b.tx === ntx && b.ty === nty
    );

    if (!waterBlocked && !wallBlocked) {
      this.player.x = nx;
      this.player.y = ny;
    }

    // Timers & regeneration
    this.player.dashCooldown = Math.max(0, this.player.dashCooldown - dt);
    this.player.castCooldown = Math.max(0, this.player.castCooldown - dt);
    this.player.invulnTimer = Math.max(0, this.player.invulnTimer - dt);

    const mpMult =
      (this.player.activeTeaBuff ? this.player.activeTeaBuff.manaRegen : 1) *
      (this.getHeroine('xiyin').dailyBuff ? 1.35 : 1);
    this.player.mp = Math.min(this.player.maxMp, this.player.mp + 14 * mpMult * dt);
    this.player.bondCharge = Math.min(100, this.player.bondCharge + (activeH.holdingHand ? 5.2 : 1.8) * dt);

    if (this.player.activeTeaBuff) {
      this.player.activeTeaBuff.timer -= dt;
      if (this.player.activeTeaBuff.timer <= 0) this.player.activeTeaBuff = null;
    }

    for (let i = this.player.afterimages.length - 1; i >= 0; i--) {
      this.player.afterimages[i].alpha -= dt * 3.8;
      if (this.player.afterimages[i].alpha <= 0) this.player.afterimages.splice(i, 1);
    }

    // Hand-holding luminous star-path & passive bond growth!
    if (activeH.holdingHand) {
      this.dailyLog.heldHandsSeconds += dt;
      if (len > 0.4 && Math.random() < dt * 7) {
        this.particles.push({
          x: this.player.x + (Math.random() - 0.5) * 18,
          y: this.player.y + 8,
          vx: (Math.random() - 0.5) * 18,
          vy: -14 - Math.random() * 14,
          size: 4,
          color: HEROINE_MAP[activeH.id].accentColor,
          alpha: 0.9,
          life: 0.9,
          maxLife: 0.9,
          kind: Math.random() < 0.3 ? 'heart' : 'star',
        });
      }
      // Auto-harvest glowing handhold-only Star Dew when walking near it together!
      for (const node of this.nodes) {
        if (node.handholdOnly && node.respawnTimer <= 0 && Math.hypot(node.x - this.player.x, node.y - this.player.y) < 58) {
          this.hitWorldNode(node, 999);
        }
      }
    }
  }

  private updateHeroines(dt: number): void {
    const activeIds = this.getActiveCompanionIds();
    this.dailyLog.companionTime[this.activeHeroineId] += dt;

    for (let idx = 0; idx < this.heroines.length; idx++) {
      const h = this.heroines[idx];
      const def = HEROINE_MAP[h.id];
      if (h.speechTimer > 0) h.speechTimer = Math.max(0, h.speechTimer - dt);
      h.attackCooldown = Math.max(0, h.attackCooldown - dt);

      const isFollowing = activeIds.has(h.id);
      if (isFollowing) {
        const angleOffset = idx * 2.1 + 1.4;
        const desiredDist = h.holdingHand ? 36 : 72;
        const tx = h.holdingHand
          ? this.player.x - this.player.facingX * 34
          : this.player.x + Math.cos(angleOffset) * desiredDist;
        const ty = h.holdingHand
          ? this.player.y - this.player.facingY * 34
          : this.player.y + Math.sin(angleOffset) * desiredDist;

        const dx = tx - h.x;
        const dy = ty - h.y;
        const dist = Math.hypot(dx, dy);

        // Muse's micro-behavior: if player dashes while holding hands, she jogs and protests!
        if (h.holdingHand && dist > 110 && h.speechTimer <= 0) {
          this.sayHeroine(h.id, randomPick(def.ambientLines.handHoldFast), 'blush');
        }
        // Muse's micro-behavior: at Daily/Vowed stage, if player hasn't held hands for a while, she casually takes your hand!
        if (
          h.id === this.activeHeroineId &&
          !h.holdingHand &&
          (h.stage === 'daily' || h.stage === 'vowed') &&
          this.elapsed - h.lastHandHoldAt > 36 &&
          dist < 100
        ) {
          h.holdingHand = true;
          h.lastHandHoldAt = this.elapsed;
          this.sayHeroine(h.id, randomPick(def.ambientLines.handHoldRegrab), 'blush');
        }

        if (dist > 14) {
          const spd = Math.min(275, dist * 4.2);
          h.x += (dx / dist) * spd * dt;
          h.y += (dy / dist) * spd * dt;
        }

        // Companion Combat Assist!
        if (h.attackCooldown <= 0) {
          const target = this.findNearestEnemy(h.x, h.y, 330);
          if (target) {
            h.attackCooldown = h.id === 'feiyan' ? 0.9 : 1.15;
            const adx = target.x - h.x;
            const ady = target.y - h.y;
            const adist = Math.hypot(adx, ady) || 1;
            const elMeta = ELEMENT_META[def.element];
            this.projectiles.push({
              id: `hproj-${Date.now()}-${Math.random()}`,
              owner: 'heroine',
              heroineId: h.id,
              element: def.element,
              form: h.id === 'liyue' ? 'homing' : 'bolt',
              x: h.x,
              y: h.y - 8,
              vx: (adx / adist) * 430,
              vy: (ady / adist) * 430,
              radius: 8,
              damage: 18 + Math.floor(h.bondPoints * 0.14),
              life: 1.1,
              maxLife: 1.1,
              color: elMeta.color,
              glowColor: def.glowColor,
              pierce: 1,
              homing: h.id === 'liyue',
              trail: [],
              hitIds: new Set(),
            });
            if (h.id === 'liyue' && this.player.hp < this.player.maxHp * 0.55) {
              this.player.hp = Math.min(this.player.maxHp, this.player.hp + 12);
              this.spawnFloatingText(this.player.x, this.player.y - 30, '+12 月光庇护', '#e9d5ff', 1.0);
            }
          }
        }
      } else {
        // Idle heroines gravitate toward their favorite sanctuary building!
        const fav = this.buildings.find((b) => b.type === def.favoriteBuilding) || this.buildings[0];
        if (fav) {
          const tx = fav.x + Math.cos(this.elapsed * 0.4 + idx * 2) * 52;
          const ty = fav.y + 32 + Math.sin(this.elapsed * 0.4 + idx * 2) * 28;
          const dx = tx - h.x;
          const dy = ty - h.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 10) {
            h.x += (dx / dist) * Math.min(90, dist * 1.6) * dt;
            h.y += (dy / dist) * Math.min(90, dist * 1.6) * dt;
          }
        }
      }

      // Personality ambient light particles (Feiyan's rising sparks!)
      if (def.lightSignature === 'ember_sparks' && Math.random() < dt * 4) {
        this.particles.push({
          x: h.x + (Math.random() - 0.5) * 18,
          y: h.y - 4,
          vx: (Math.random() - 0.5) * 14,
          vy: -24 - Math.random() * 20,
          size: 2.5,
          color: '#ff9248',
          alpha: 0.85,
          life: 0.8,
          maxLife: 0.8,
          kind: 'spark',
        });
      }
    }

    // Contextual atmospheric banter every ~14 seconds
    this.ambientTimer += dt;
    if (this.ambientTimer >= 14) {
      this.ambientTimer = 0;
      const biome = getBiomeAt(this.player.x, this.player.y);
      if (this.isAurora && (this.timeOfDay > 0.8 || this.timeOfDay < 0.16)) {
        this.activeHeroineSpeak('aurora', 'happy');
      } else if (biome === 'sakura') {
        this.activeHeroineSpeak('sakura', 'blush');
      } else if (this.timeOfDay > 0.78 || this.timeOfDay < 0.18) {
        this.activeHeroineSpeak('night', 'normal');
      } else {
        this.activeHeroineSpeak('idle', 'normal');
      }
    }
  }

  private updateSpiritPet(dt: number): void {
    if (this.pet.moodTimer > 0) this.pet.moodTimer = Math.max(0, this.pet.moodTimer - dt);
    const tx = this.player.x - this.player.facingY * 52 - this.player.facingX * 24;
    const ty = this.player.y + this.player.facingX * 52 - this.player.facingY * 24;
    const dx = tx - this.pet.x;
    const dy = ty - this.pet.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 14) {
      const spd = Math.min(240, dist * 3.5);
      this.pet.x += (dx / dist) * spd * dt;
      this.pet.y += (dy / dist) * spd * dt;
    }

    // Spirit pet gently emits sparkle trail
    if (Math.random() < dt * 4) {
      this.particles.push({
        x: this.pet.x,
        y: this.pet.y,
        vx: (Math.random() - 0.5) * 16,
        vy: -12,
        size: 3,
        color: SPIRIT_PETS[this.pet.id].glowColor,
        alpha: 0.75,
        life: 0.7,
        maxLife: 0.7,
        kind: this.pet.id === 'sakura_finch' ? 'petal' : 'star',
      });
    }
  }

  private updateTileEffects(dt: number): void {
    for (const [key, eff] of this.tileEffects.entries()) {
      eff.timer -= dt;
      if (eff.timer <= 0) {
        this.tileEffects.delete(key);
        this.coreTileSnapshots.delete(key);
      }
    }
  }

  private updateBuildings(dt: number): void {
    for (const b of this.buildings) {
      const dist = Math.hypot(b.x - this.player.x, b.y - this.player.y);
      if ((b.type === 'campfire' || b.type === 'hot_spring') && dist < 160) {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 12 * dt);
        this.player.mp = Math.min(this.player.maxMp, this.player.mp + 10 * dt);
      }
      if (b.type === 'sakura_tree' && dist < 340 && Math.random() < dt * 4) {
        this.particles.push({
          x: b.x + (Math.random() - 0.5) * 60,
          y: b.y - 36,
          vx: 14 + Math.random() * 14,
          vy: 12 + Math.random() * 12,
          size: 4.2,
          color: '#ffb7de',
          alpha: 0.85,
          life: 2.6,
          maxLife: 2.6,
          kind: 'petal',
          angle: Math.random() * Math.PI,
          spin: 1.4,
        });
      }
      if (b.type === 'turret') {
        b.cooldown = Math.max(0, (b.cooldown || 0) - dt);
        if (b.cooldown <= 0) {
          const target = this.findNearestEnemy(b.x, b.y, 320);
          if (target) {
            b.cooldown = 1.1;
            this.spawnLightningArc(b.x, b.y - 18, target.x, target.y, '#c084fc', '#38bdf8', 3);
            this.damageEnemy(target, 28, 'lightning', false, 'turret');
          }
        }
      }
    }
  }

  private updateNodes(dt: number): void {
    for (const node of this.nodes) {
      if (node.respawnTimer > 0) {
        node.respawnTimer = Math.max(0, node.respawnTimer - dt);
        if (node.respawnTimer === 0) node.hp = node.maxHp;
      }
    }
  }

  private updateEnemies(dt: number): void {
    // Check if player stands inside Codex's Steam Screen (stealth from regular enemy aggro!)
    const pKey = `${Math.floor(this.player.x / TILE_SIZE)},${Math.floor(this.player.y / TILE_SIZE)}`;
    const playerInSteam = this.tileEffects.get(pKey)?.kind === 'gravity_stone';

    for (const e of this.enemies) {
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.statusTimer > 0) {
        e.statusTimer -= dt;
        if (e.statusTimer <= 0) e.statusElement = null;
      }

      const dx = this.player.x - e.x;
      const dy = this.player.y - e.y;
      const dist = Math.hypot(dx, dy);
      const aggroRange = e.kind === 'eclipse_boss' ? 460 : playerInSteam ? 110 : 310;

      if (dist < aggroRange) {
        const slow = e.statusElement === 'ice' ? 0.55 : 1;
        if (dist > e.radius + 26) {
          e.x += (dx / dist) * e.speed * slow * dt;
          e.y += (dy / dist) * e.speed * slow * dt;
        } else if (this.player.invulnTimer <= 0) {
          this.player.hp = Math.max(0, this.player.hp - e.damage);
          this.player.invulnTimer = 0.75;
          this.dailyLog.shieldedHeroine = true;
          this.triggerShake(7, 0.2);
          audioEngine.triggerImpactFilterDip();
          this.spawnFloatingText(this.player.x, this.player.y - 30, `-${e.damage}`, '#fb7185', 1.15);
          if (this.player.hp <= 0) {
            this.respawnAtSanctuary();
          }
        }

        // Boss 4-phase state machine driven directly by Codex PR #2 bossPhases.ts!
        if (e.kind === 'eclipse_boss') {
          const hpRatio = Math.max(0, e.hp / e.maxHp);
          const bossRuntime = {
            hpRatio,
            nightliuliMemorySeen: this.nightTraces.some((t) => t.collected) || hpRatio <= 0.25,
            interventionUsed: Boolean(e.yeliuliAssisted),
          };
          const phase = getBossPhase(bossRuntime);
          const phaseNum =
            phase.id === 'awakening' ? 1 : phase.id === 'eclipse' ? 2 : phase.id === 'collapse' ? 3 : 4;
          const attacks = getAvailableBossAttacks(bossRuntime);

          if ((e.bossStage || 1) < phaseNum) {
            e.bossStage = phaseNum;
            this.showToast(`⚔️ 星蚀巨像进入阶段 ${phaseNum}（${phase.arenaState} · ${phase.musicLayer}）`);
          }

          if (canTriggerNightliuliIntervention(bossRuntime) && attacks.includes('nightliuli-intervention')) {
            e.yeliuliAssisted = true;
            audioEngine.playHeroineMotif('yeliuli', 'full', 0);
            this.spawnBurst(e.x, e.y, '#c084fc', 34, 'feather');
            this.spawnLightningArc(e.x - 170, e.y - 170, e.x, e.y, '#e879f9', '#1e1b4b', 6);
            this.damageEnemy(e, 145, 'arcane', true, 'yeliuli');
            this.spawnFloatingText(e.x, e.y - 72, '🖤 夜琉璃暗影斩盾！', '#e879f9', 1.38);
            this.showToast('🪶 夜琉璃从暗影中斩碎星蚀护盾：「别误会，我只是不想让它毁掉你们的记忆。」');
          }

          e.attackTimer -= dt;
          if (e.attackTimer <= 0) {
            const burstCount = phaseNum === 1 ? 8 : phaseNum === 2 ? 10 : phaseNum === 3 ? 13 : 16;
            e.attackTimer = Math.max(1.05, 1.95 - phaseNum * 0.22);
            for (let i = 0; i < burstCount; i++) {
              const a = (i / burstCount) * Math.PI * 2 + this.elapsed;
              this.projectiles.push({
                id: `eproj-${Date.now()}-${i}`,
                owner: 'enemy',
                element: 'arcane',
                form: 'bolt',
                x: e.x,
                y: e.y,
                vx: Math.cos(a) * (220 + phaseNum * 15),
                vy: Math.sin(a) * (220 + phaseNum * 15),
                radius: 8,
                damage: 13 + phaseNum,
                life: 2.0,
                maxLife: 2.0,
                color: '#ff4d8d',
                glowColor: '#c084fc',
                pierce: 1,
                homing: false,
                trail: [],
              });
            }
          }
        }
      } else {
        // Gentle patrol around home
        const hx = e.homeX + Math.cos(this.elapsed * 0.6 + e.phase) * 55;
        const hy = e.homeY + Math.sin(this.elapsed * 0.6 + e.phase) * 55;
        const hdx = hx - e.x;
        const hdy = hy - e.y;
        const hd = Math.hypot(hdx, hdy);
        if (hd > 6) {
          e.x += (hdx / hd) * 40 * dt;
          e.y += (hdy / hd) * 40 * dt;
        }
      }
    }
  }

  private updateProjectiles(dt: number): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.life <= 0) {
        if (p.modifier === 'echo' && p.owner === 'player') {
          this.shockwaves.push({
            x: p.x,
            y: p.y,
            radius: 10,
            maxRadius: 110,
            color: p.glowColor,
            life: 0.35,
            maxLife: 0.35,
            lineWidth: 5,
          });
          for (const e of [...this.enemies]) {
            if (Math.hypot(e.x - p.x, e.y - p.y) < 110) {
              this.damageEnemy(e, Math.round(p.damage * 0.7), p.element, false, 'player');
            }
          }
        }
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.homing && p.owner !== 'enemy') {
        const target = this.findNearestEnemy(p.x, p.y, 320);
        if (target) {
          const dx = target.x - p.x;
          const dy = target.y - p.y;
          const dist = Math.hypot(dx, dy) || 1;
          const spd = Math.hypot(p.vx, p.vy) || 350;
          p.vx += (dx / dist) * spd * 5.2 * dt;
          p.vy += (dy / dist) * spd * 5.2 * dt;
          const cur = Math.hypot(p.vx, p.vy) || 1;
          p.vx = (p.vx / cur) * spd;
          p.vy = (p.vy / cur) * spd;
        }
      }

      if (p.form === 'vortex') {
        p.vx *= 0.94;
        p.vy *= 0.94;
        for (const e of this.enemies) {
          const dx = p.x - e.x;
          const dy = p.y - e.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 175 && dist > 10) {
            e.x += (dx / dist) * 210 * dt;
            e.y += (dy / dist) * 210 * dt;
          }
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > 7) p.trail.shift();

      if (p.owner !== 'enemy') {
        // Trigger Codex EnvironmentSystem tile chemistry!
        this.applyWorldChemistryAt(p.x, p.y, p.element);
        this.checkPillarIgnition(p.x, p.y, p.element, 42);

        // Hit world harvestable nodes
        for (const node of this.nodes) {
          if (node.respawnTimer > 0 || (node.handholdOnly && !this.getHeroine(this.activeHeroineId).holdingHand)) {
            continue;
          }
          if (Math.hypot(node.x - p.x, node.y - p.y) < node.radius + p.radius + 6) {
            this.hitWorldNode(node, p.damage);
            if (p.form !== 'vortex') p.pierce -= 1;
            break;
          }
        }

        // Hit enemies
        for (const e of [...this.enemies]) {
          if (p.hitIds?.has(e.id) && p.form !== 'vortex') continue;
          if (Math.hypot(e.x - p.x, e.y - p.y) < e.radius + p.radius + 4) {
            p.hitIds?.add(e.id);
            const crit = Math.random() < 0.22;
            this.damageEnemy(e, crit ? Math.round(p.damage * 1.45) : p.damage, p.element, crit, p.owner, p.modifier);
            if (p.form !== 'vortex') p.pierce -= 1;
            if (p.pierce <= 0) break;
          }
        }

        if (p.pierce <= 0) {
          this.projectiles.splice(i, 1);
        }
      } else {
        if (this.player.invulnTimer <= 0 && Math.hypot(this.player.x - p.x, this.player.y - p.y) < 20) {
          this.player.hp = Math.max(0, this.player.hp - p.damage);
          this.player.invulnTimer = 0.55;
          this.triggerShake(5, 0.14);
          this.spawnFloatingText(this.player.x, this.player.y - 26, `-${p.damage}`, '#fb7185', 1.05);
          this.projectiles.splice(i, 1);
          if (this.player.hp <= 0) this.respawnAtSanctuary();
        }
      }
    }
  }

  private applyWorldChemistryAt(wx: number, wy: number, element: SpellElement): void {
    const tx = Math.floor(wx / TILE_SIZE);
    const ty = Math.floor(wy / TILE_SIZE);
    if (tx < 0 || ty < 0 || tx >= WORLD_TILES || ty >= WORLD_TILES) return;
    const key = `${tx},${ty}`;
    const water = isWaterTile(tx, ty);

    // Build or retrieve Codex EnvironmentSnapshot
    let snap = this.coreTileSnapshots.get(key);
    if (!snap) {
      snap = {
        id: key,
        states: water
          ? [{ state: 'wet', expiresAt: null }]
          : [{ state: 'flammable', expiresAt: null }],
      };
    }

    const res = this.envSystem.applyElement(snap, toCoreElement(element), Date.now());
    this.coreTileSnapshots.set(key, res.target);

    // Extra Muse elemental world magic: Arcane blooms night flower paths!
    if (element === 'arcane' && !water && !this.tileEffects.has(key)) {
      this.tileEffects.set(key, {
        tx,
        ty,
        kind: 'bloom_path',
        timer: 8,
        maxTimer: 8,
        intensity: 1,
      });
    }
  }

  private worldEventStates = new Map<string, WorldEventState>();

  private checkPillarIgnition(wx: number, wy: number, element: SpellElement, radius: number): void {
    if (element !== 'fire') return;
    for (const pillar of this.pillars) {
      if (pillar.lit) continue;
      if (Math.hypot(pillar.x - wx, pillar.y - wy) < radius) {
        pillar.lit = true;
        this.dailyLog.litPillars = true;
        audioEngine.playBuild(this.computeStereoPan(pillar.x));
        this.spawnBurst(pillar.x, pillar.y - 24, '#fde68a', 24, 'star');
        this.spawnFloatingText(pillar.x, pillar.y - 44, '✨ 古代星灯点亮!', '#fde68a', 1.25);

        // Advance Codex PR #2 world event chain!
        const lanternEvt = CODEX_WORLD_EVENTS[0];
        const prev = this.worldEventStates.get(lanternEvt.id) || createWorldEventState(lanternEvt.id);
        const step1 = advanceWorldEvent(lanternEvt, prev, 'ignite-lantern');
        this.worldEventStates.set(lanternEvt.id, step1.state);
        if (step1.dialogueKey && CODEX_DIALOGUE_TEXT[step1.dialogueKey]) {
          this.sayHeroine(this.activeHeroineId, CODEX_DIALOGUE_TEXT[step1.dialogueKey], 'happy');
        } else {
          this.activeHeroineSpeak('pillarsLit', 'happy');
        }
        this.grantBond(this.activeHeroineId, 8, '点亮古代星灯');

        const group = this.pillars.filter((p) => p.groupId === pillar.groupId);
        if (group.every((p) => p.lit)) {
          const step2 = advanceWorldEvent(lanternEvt, step1.state, 'follow-firefly');
          this.worldEventStates.set(lanternEvt.id, step2.state);
          if (step2.emittedMemoryId) {
            for (const h of this.heroines) {
              if (!h.memoriesUnlocked.includes(step2.emittedMemoryId)) {
                h.memoriesUnlocked.push(step2.emittedMemoryId);
              }
            }
            this.eventBus.emit({
              type: 'vow.memoryCreated',
              at: Date.now(),
              memoryId: step2.emittedMemoryId,
              heroineId: this.activeHeroineId,
              locationId: 'starlight-glade',
              tags: ['lantern-chain'],
            });
          }
          this.inventory.starlight_shard += 4;
          this.showToast('🌟 区域古灯全部点亮！解锁共享回忆并获得 ✨ 星穹碎片 ×4！');
          audioEngine.playFirework(0);
        }
      }
    }
  }

  private hitWorldNode(node: WorldNode, damage: number): void {
    node.hp -= damage;
    const meta = RESOURCE_META[node.resource];
    this.spawnBurst(node.x, node.y - 10, meta.glow, 8, 'spark');
    if (node.hp <= 0) {
      node.respawnTimer = 28;
      const qty = node.resource === 'star_dew' ? 2 : 2 + Math.floor(Math.random() * 2);
      this.inventory[node.resource] += qty;
      audioEngine.playHarvest(this.computeStereoPan(node.x));
      this.spawnFloatingText(node.x, node.y - 22, `${meta.icon} +${qty}`, meta.color, 1.1);
      if (node.handholdOnly) {
        this.grantBond(this.activeHeroineId, 6, '采获牵手专属星露');
      }
    }
  }

  private damageEnemy(
    enemy: EnemyEntity,
    amount: number,
    element: SpellElement,
    critical: boolean,
    attacker: string,
    modifier?: string
  ): void {
    enemy.hp -= amount;
    enemy.hitFlash = 0.12;
    const elMeta = ELEMENT_META[element];
    this.spawnFloatingText(
      enemy.x + (Math.random() - 0.5) * 18,
      enemy.y - enemy.radius - 8,
      critical ? `★${amount}` : `${amount}`,
      critical ? '#fde047' : elMeta.color,
      critical ? 1.25 : 1.0
    );
    this.spawnBurst(enemy.x, enemy.y, elMeta.glow, critical ? 14 : 7, 'spark');

    // Emit Codex CombatHitConfirmedEvent!
    this.eventBus.emit({
      type: 'combat.hitConfirmed',
      at: Date.now(),
      attackerId: attacker,
      targetId: enemy.id,
      element: toCoreElement(element),
      critical,
      intensity: critical ? 1.4 : 0.9,
    });

    if (modifier === 'siphon' && attacker === 'player') {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 6);
      this.player.bondCharge = Math.min(100, this.player.bondCharge + 6);
    }

    if (modifier === 'chain') {
      for (const other of this.enemies) {
        if (other.id !== enemy.id && Math.hypot(other.x - enemy.x, other.y - enemy.y) < 175) {
          this.spawnLightningArc(enemy.x, enemy.y, other.x, other.y, elMeta.color, elMeta.glow, 2.5);
          other.hp -= Math.round(amount * 0.55);
          other.hitFlash = 0.1;
          break;
        }
      }
    }

    // Elemental Combo Reactions!
    const reaction = resolveElementalReaction(enemy.statusElement, element);
    if (reaction) {
      enemy.statusElement = null;
      enemy.statusTimer = 0;
      enemy.hp -= reaction.bonusDamage;
      audioEngine.playReaction(this.computeStereoPan(enemy.x));
      this.spawnFloatingText(enemy.x, enemy.y - enemy.radius - 28, reaction.title, reaction.color, 1.35);
      this.shockwaves.push({
        x: enemy.x,
        y: enemy.y,
        radius: 12,
        maxRadius: reaction.radius,
        color: reaction.color,
        life: 0.42,
        maxLife: 0.42,
        lineWidth: 6,
      });
      this.spawnBurst(enemy.x, enemy.y, reaction.color, 20, 'star');
    } else {
      enemy.statusElement = element;
      enemy.statusTimer = 5.0;
    }

    if (enemy.hp <= 0) {
      const idx = this.enemies.findIndex((x) => x.id === enemy.id);
      if (idx >= 0) this.enemies.splice(idx, 1);
      this.onEnemyDefeated(enemy);
    }
  }

  private onEnemyDefeated(enemy: EnemyEntity): void {
    this.player.bondCharge = Math.min(100, this.player.bondCharge + (enemy.kind === 'eclipse_boss' ? 100 : 16));
    const xpGain = enemy.kind === 'eclipse_boss' ? 240 : 34;
    this.player.xp += xpGain;
    while (this.player.xp >= this.player.xpToNext) {
      this.player.xp -= this.player.xpToNext;
      this.player.level += 1;
      this.player.xpToNext = Math.round(this.player.xpToNext * 1.35);
      this.player.maxHp += 15;
      this.player.hp = this.player.maxHp;
      this.spawnFloatingText(this.player.x, this.player.y - 45, `✨ Lv.${this.player.level} 升级!`, '#fde68a', 1.4);
    }

    if (enemy.kind === 'eclipse_boss') {
      this.defeatedBosses += 1;
      this.dailyLog.defeatedBoss = true;
      this.inventory.ember_core += 8;
      this.inventory.starlight_shard += 8;
      this.spawnBurst(enemy.x, enemy.y, '#fde68a', 45, 'firework');
      audioEngine.playFirework(0);
      this.grantBond(this.activeHeroineId, 24, '合力击破星蚀巨像');
      this.showToast('🏆 星蚀巨像击破！暗处飘落一枚夜琉璃的黑羽，全员羁绊大涨！');
    } else {
      const drop: keyof Inventory =
        enemy.biome === 'crystal'
          ? 'crystal'
          : enemy.biome === 'ember'
            ? 'ember_core'
            : enemy.biome === 'sakura'
              ? 'sakura_petal'
              : 'starlight_shard';
      this.inventory[drop] += 2;
      this.grantBond(this.activeHeroineId, 3, '并肩退敌');
    }
  }

  private respawnAtSanctuary(): void {
    this.player.x = SPAWN_X;
    this.player.y = SPAWN_Y;
    this.player.hp = this.player.maxHp;
    this.player.mp = this.player.maxMp;
    this.showToast('🌙 女主用星光护盾将你平安带回了微光营地！');
    this.activeHeroineSpeak('battle', 'blush');
  }

  private updateVfx(dt: number): void {
    // Ambient fireflies & sakura petals
    const biome = getBiomeAt(this.player.x, this.player.y);
    if (this.particles.length < 150 && Math.random() < dt * 11) {
      this.particles.push({
        x: this.player.x + (Math.random() - 0.5) * 620,
        y: this.player.y + (Math.random() - 0.5) * 520,
        vx: biome === 'sakura' ? 16 : (Math.random() - 0.5) * 14,
        vy: biome === 'sakura' ? 16 : -8 - Math.random() * 12,
        size: biome === 'sakura' ? 4.2 : 2.8,
        color:
          biome === 'sakura'
            ? '#ffb7de'
            : biome === 'crystal'
              ? '#7dd3fc'
              : biome === 'ember'
                ? '#ff9248'
                : '#fde68a',
        alpha: 0.78,
        life: 3.2,
        maxLife: 3.2,
        kind: biome === 'sakura' ? 'petal' : 'star',
        angle: Math.random() * Math.PI,
        spin: 1.5,
      });
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.gravity) pt.vy += pt.gravity * dt;
      if (pt.spin) pt.angle = (pt.angle || 0) + pt.spin * dt;
    }

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      sw.radius = sw.maxRadius * (1 - sw.life / sw.maxLife);
    }

    for (let i = this.lightningArcs.length - 1; i >= 0; i--) {
      this.lightningArcs[i].life -= dt;
      if (this.lightningArcs[i].life <= 0) this.lightningArcs.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.y += ft.vy * dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  private updateAdaptiveAudio(): void {
    const biome = getBiomeAt(this.player.x, this.player.y);
    audioEngine.setBiome(biome);
    if (this.ceremony?.active) {
      audioEngine.setMood('romance');
      return;
    }
    const nearBoss = this.enemies.some(
      (e) => e.kind === 'eclipse_boss' && Math.hypot(e.x - this.player.x, e.y - this.player.y) < 460
    );
    if (nearBoss) {
      audioEngine.setMood('boss');
    } else if (biome === 'sakura' || this.getHeroine(this.activeHeroineId).holdingHand) {
      audioEngine.setMood('romance');
    } else if (this.timeOfDay > 0.78 || this.timeOfDay < 0.2) {
      audioEngine.setMood('night');
    } else {
      audioEngine.setMood('glade');
    }
  }

  private render(): void {
    if (!this.canvas || !this.ctx) return;
    const width = window.innerWidth;
    const height = window.innerHeight;
    const shakeOffset =
      this.shakeTimer > 0
        ? {
            x: (Math.random() - 0.5) * this.shakeIntensity * 2,
            y: (Math.random() - 0.5) * this.shakeIntensity * 2,
          }
        : { x: 0, y: 0 };

    this.renderer.render(this.ctx, width, height, {
      player: this.player,
      activeSpellElement: this.spells[this.selectedSpellIndex].element,
      heroines: this.heroines,
      activeHeroineIds: this.getActiveCompanionIds(),
      pet: this.pet,
      nodes: this.nodes,
      buildings: this.buildings,
      pillars: this.pillars,
      nightTraces: this.nightTraces,
      tileEffects: this.tileEffects,
      enemies: this.enemies,
      projectiles: this.projectiles,
      lightningArcs: this.lightningArcs,
      shockwaves: this.shockwaves,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      timeOfDay: this.timeOfDay,
      isAurora: this.isAurora,
      auroraTier: this.computeAuroraTier(),
      elapsed: this.elapsed,
      shakeOffset,
      buildMode: this.buildMode,
      selectedBuilding: this.selectedBuilding,
      ceremonyActive: Boolean(this.ceremony?.active),
      ceremonyAct: this.ceremony?.act || 0,
      ultimateFlash: this.ultimateFlash,
      holdingHand: this.getHeroine(this.activeHeroineId).holdingHand,
    });
  }

  private computeAuroraTier(): 'cold_blue' | 'romance_pink' | 'vow_gold' {
    if (this.heroines.some((h) => h.vowed)) return 'vow_gold';
    if (this.heroines.some((h) => h.bondPoints >= 135)) return 'romance_pink';
    return 'cold_blue';
  }

  private computeContextAction(): ContextAction {
    if (this.buildMode) {
      return {
        type: 'build_confirm',
        label: '建造确认',
        sublabel: BUILDINGS[this.selectedBuilding].name,
        icon: '✨',
        accent: '#fde68a',
      };
    }

    const nearTrace = this.nightTraces.find(
      (t) => !t.collected && Math.hypot(t.x - this.player.x, t.y - this.player.y) < 75
    );
    if (nearTrace) {
      return {
        type: 'trace',
        label: '拾取黑羽',
        sublabel: nearTrace.title,
        icon: '🪶',
        accent: '#c084fc',
        targetId: nearTrace.id,
      };
    }

    const nearVow = this.buildings.find(
      (b) => b.type === 'vow_altar' && Math.hypot(b.x - this.player.x, b.y - this.player.y) < 105
    );
    if (nearVow) {
      return {
        type: 'vow_ceremony',
        label: '星海誓约',
        sublabel: `与${HEROINE_MAP[this.activeHeroineId].name}誓约`,
        icon: '💍',
        accent: '#fde68a',
      };
    }

    const nearSpring = this.buildings.find(
      (b) => b.type === 'hot_spring' && Math.hypot(b.x - this.player.x, b.y - this.player.y) < 105
    );
    if (nearSpring) {
      return {
        type: 'hotspring_date',
        label: '温泉密语',
        sublabel: '调配香薰汤泉',
        icon: '♨️',
        accent: '#ff96ce',
      };
    }

    const nearCampfire = this.buildings.find(
      (b) => b.type === 'campfire' && Math.hypot(b.x - this.player.x, b.y - this.player.y) < 105
    );
    if (nearCampfire) {
      return {
        type: 'campfire_talk',
        label: '营火夜谈',
        sublabel: `倾听${HEROINE_MAP[this.activeHeroineId].name}`,
        icon: '🔥',
        accent: '#ff9652',
      };
    }

    const nearWarp = this.buildings.find(
      (b) => b.type === 'warp_obelisk' && Math.hypot(b.x - this.player.x, b.y - this.player.y) < 95
    );
    if (nearWarp && this.buildings.filter((b) => b.type === 'warp_obelisk').length >= 2) {
      return {
        type: 'warp',
        label: '星门跃迁',
        sublabel: '瞬移秘境',
        icon: '🌀',
        accent: '#38bdf8',
      };
    }

    if (Math.hypot(this.pet.x - this.player.x, this.pet.y - this.player.y) < 55 && Math.random() < 0.001) {
      return {
        type: 'pet',
        label: '轻抚星灵',
        sublabel: SPIRIT_PETS[this.pet.id].name,
        icon: SPIRIT_PETS[this.pet.id].icon,
        accent: '#52f2c8',
      };
    }

    const h = this.getHeroine(this.activeHeroineId);
    return {
      type: 'handhold',
      label: h.holdingHand ? '牵手漫步中' : '牵起她的手',
      sublabel: HEROINE_MAP[h.id].name,
      icon: h.holdingHand ? '💞' : '🤝',
      accent: HEROINE_MAP[h.id].accentColor,
    };
  }

  private getActiveCompanionIds(): Set<string> {
    if (this.partyMode === 'all') return new Set(['liyue', 'feiyan', 'xiyin']);
    return new Set([this.activeHeroineId]);
  }

  private getHeroine(id: HeroineId): HeroineState {
    return this.heroines.find((h) => h.id === id) || this.heroines[0];
  }

  private grantBond(id: HeroineId, delta: number, reason: string): void {
    const h = this.getHeroine(id);
    const prevStage = h.stage;
    h.bondPoints = Math.max(0, h.bondPoints + delta);
    h.stage = computeRelationshipStage(h.bondPoints, h.jealousy, h.vowed);
    if (delta > 0) {
      this.spawnFloatingText(h.x, h.y - 36, `♥ +${delta} ${reason}`, HEROINE_MAP[id].accentColor, 1.05);
    }
    if (h.stage !== prevStage) {
      audioEngine.playAffectionUp(id);
      this.showToast(`💞 与${HEROINE_MAP[id].name}的关系进入新阶段：【${h.stage === 'vowed' ? '星海誓约' : h.stage === 'confessed' ? '心意确认' : '羁绊升温'}】`);
    }
  }

  private activeHeroineSpeak(
    category: keyof HeroineState extends never ? never : keyof (typeof HEROINE_MAP)['liyue']['ambientLines'],
    mood: HeroineState['mood'] = 'normal'
  ): void {
    const lines = HEROINE_MAP[this.activeHeroineId].ambientLines[category];
    if (!lines || lines.length === 0) return;
    this.sayHeroine(this.activeHeroineId, randomPick(lines), mood);
  }

  private sayHeroine(id: HeroineId, text: string, mood: HeroineState['mood']): void {
    const h = this.getHeroine(id);
    h.speechText = text;
    h.speechTimer = 5.4;
    h.mood = mood;
    audioEngine.playHeroineMotif(id, 'fragment', this.computeStereoPan(h.x));
  }

  private spawnProjectile(
    owner: Projectile['owner'],
    spell: CustomSpell,
    x: number,
    y: number,
    vx: number,
    vy: number,
    damage: number,
    radius: number,
    life: number
  ): void {
    const elem = ELEMENT_META[spell.element];
    this.projectiles.push({
      id: `proj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      owner,
      element: spell.element,
      form: spell.form,
      modifier: spell.modifier,
      x,
      y,
      vx,
      vy,
      radius,
      damage,
      life,
      maxLife: life,
      color: elem.color,
      glowColor: elem.glow,
      pierce: spell.form === 'vortex' ? 99 : spell.modifier === 'split' ? 2 : 1,
      homing: spell.form === 'homing',
      trail: [{ x, y }],
      hitIds: new Set(),
    });
  }

  private spawnLightningArc(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: string,
    glowColor: string,
    width = 3
  ): void {
    const points = [{ x: x1, y: y1 }];
    const segments = 6;
    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      points.push({
        x: x1 + (x2 - x1) * t + (Math.random() - 0.5) * 26,
        y: y1 + (y2 - y1) * t + (Math.random() - 0.5) * 26,
      });
    }
    points.push({ x: x2, y: y2 });
    this.lightningArcs.push({ points, color, glowColor, life: 0.24, maxLife: 0.24, width });
  }

  private spawnBurst(x: number, y: number, color: string, count: number, kind: Particle['kind']): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = kind === 'firework' ? 85 + Math.random() * 195 : 40 + Math.random() * 125;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - (kind === 'heart' ? 35 : 0),
        size: kind === 'heart' ? 6.5 : 3 + Math.random() * 3,
        color,
        alpha: 0.95,
        life: kind === 'firework' ? 1.15 : 0.65 + Math.random() * 0.4,
        maxLife: kind === 'firework' ? 1.15 : 1.0,
        kind,
        gravity: kind === 'firework' ? 110 : 0,
        angle: a,
        spin: 2.2,
      });
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, scale = 1): void {
    this.floatingTexts.push({ x, y, vy: -42, text, color, scale, life: 1.15, maxLife: 1.15 });
  }

  private findNearestEnemy(x: number, y: number, maxRange: number): EnemyEntity | null {
    let best: EnemyEntity | null = null;
    let bestD = maxRange;
    for (const e of this.enemies) {
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private pointToSegmentDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
    const l2 = (x2 - x1) ** 2 + (y2 - y1) ** 2;
    if (l2 === 0) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * (x2 - x1) + (py - y1) * (y2 - y1)) / l2));
    return Math.hypot(px - (x1 + t * (x2 - x1)), py - (y1 + t * (y2 - y1)));
  }

  private computeStereoPan(worldX: number): number {
    return Math.max(-0.9, Math.min(0.9, (worldX - this.player.x) / 320));
  }

  private triggerShake(intensity: number, duration: number): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  public showToast(msg: string): void {
    this.toast = msg;
    this.toastTimer = 3.8;
    this.pushHudSnapshot();
  }

  public setPlayerName(name: string): void {
    this.player.name = name.trim().slice(0, 40) || '星旅者';
    this.pushHudSnapshot();
  }

  public exportSaveState(): SerializedGameState {
    const heroinesOut = {} as SerializedGameState['heroines'];
    for (const h of this.heroines) {
      heroinesOut[h.id] = {
        bondPoints: Math.round(h.bondPoints),
        jealousy: Math.round(h.jealousy),
        completedChapters: [...h.completedChapters],
        vowed: h.vowed,
        memoriesUnlocked: [...h.memoriesUnlocked],
      };
    }
    return {
      version: 2,
      playerName: this.player.name,
      playerX: Math.round(this.player.x),
      playerY: Math.round(this.player.y),
      level: this.player.level,
      xp: this.player.xp,
      dayCount: this.dayCount,
      timeOfDay: Number(this.timeOfDay.toFixed(3)),
      defeatedBosses: this.defeatedBosses,
      sandboxMode: this.sandboxMode,
      inventory: { ...this.inventory },
      spells: this.spells.map((s) => ({ ...s })),
      selectedSpellIndex: this.selectedSpellIndex,
      activeHeroineId: this.activeHeroineId,
      partyMode: this.partyMode,
      activePetId: this.pet.id,
      litPillarIds: this.pillars.filter((p) => p.lit).map((p) => p.id),
      collectedTraceIds: this.nightTraces.filter((t) => t.collected).map((t) => t.id),
      buildings: this.buildings.map((b) => ({ type: b.type, tx: b.tx, ty: b.ty })),
      heroines: heroinesOut,
    };
  }

  public importSaveState(data: SerializedGameState): void {
    if (!data || typeof data !== 'object') return;
    this.player.name = data.playerName || '星旅者';
    this.player.x = Math.max(96, Math.min(WORLD_SIZE - 96, data.playerX || SPAWN_X));
    this.player.y = Math.max(96, Math.min(WORLD_SIZE - 96, data.playerY || SPAWN_Y));
    this.player.level = Math.max(1, data.level || 1);
    this.player.xp = Math.max(0, data.xp || 0);
    this.dayCount = Math.max(1, data.dayCount || 1);
    this.timeOfDay = typeof data.timeOfDay === 'number' ? data.timeOfDay : 0.72;
    this.defeatedBosses = Math.max(0, data.defeatedBosses || 0);
    this.sandboxMode = Boolean(data.sandboxMode);

    if (data.inventory) {
      this.inventory = { ...this.inventory, ...data.inventory };
    }
    if (Array.isArray(data.spells) && data.spells.length === 3) {
      this.spells = data.spells.map((s) => ({ ...s }));
    }
    this.selectedSpellIndex = Math.max(0, Math.min(2, data.selectedSpellIndex || 0));
    this.activeHeroineId = data.activeHeroineId || 'liyue';
    this.partyMode = data.partyMode || 'single';
    if (data.activePetId && SPIRIT_PETS[data.activePetId]) {
      this.pet.id = data.activePetId;
    }

    if (Array.isArray(data.litPillarIds)) {
      const litSet = new Set(data.litPillarIds);
      for (const p of this.pillars) p.lit = litSet.has(p.id);
    }
    if (Array.isArray(data.collectedTraceIds)) {
      const trSet = new Set(data.collectedTraceIds);
      for (const t of this.nightTraces) t.collected = trSet.has(t.id);
    }
    if (Array.isArray(data.buildings) && data.buildings.length > 0) {
      this.buildings = data.buildings.map((b, i) => ({
        id: `loaded-${i}`,
        type: b.type,
        tx: b.tx,
        ty: b.ty,
        x: (b.tx + 0.5) * TILE_SIZE,
        y: (b.ty + 0.5) * TILE_SIZE,
        placedAt: 0,
      }));
    }
    if (data.heroines) {
      for (const h of this.heroines) {
        const saved = data.heroines[h.id];
        if (!saved) continue;
        h.bondPoints = saved.bondPoints || 0;
        h.jealousy = saved.jealousy || 0;
        h.completedChapters = Array.isArray(saved.completedChapters) ? [...saved.completedChapters] : [];
        h.vowed = Boolean(saved.vowed);
        h.memoriesUnlocked = Array.isArray(saved.memoriesUnlocked) ? [...saved.memoriesUnlocked] : [];
        h.stage = computeRelationshipStage(h.bondPoints, h.jealousy, h.vowed);
      }
    }
    this.showToast('☁️ 云端星辉存档已完整同步！');
    this.pushHudSnapshot();
  }

  private pushHudSnapshot(): void {
    const biome = getBiomeAt(this.player.x, this.player.y);
    const boss = this.enemies.find(
      (e) => e.kind === 'eclipse_boss' && Math.hypot(e.x - this.player.x, e.y - this.player.y) < 520
    );

    const heroinesSnap = {} as HudSnapshot['heroines'];
    for (const h of this.heroines) {
      const def = HEROINE_MAP[h.id];
      const next = def.chapters.find(
        (c) => !h.completedChapters.includes(c.id) && h.bondPoints >= c.requiredBond
      );
      heroinesSnap[h.id] = {
        bondPoints: Math.round(h.bondPoints),
        stage: h.stage,
        jealousy: Math.round(h.jealousy),
        completedChapters: [...h.completedChapters],
        vowed: h.vowed,
        memoriesUnlocked: [...h.memoriesUnlocked],
        hasNewChapter: Boolean(next),
        nextChapterId: next ? next.id : null,
        mood: h.mood,
        hasFavoriteHomeSpot: h.hasFavoriteHomeSpot,
        dailyBuff: h.dailyBuff,
      };
    }

    this.callbacks.onHudUpdate({
      player: {
        name: this.player.name,
        hp: Math.round(this.player.hp),
        maxHp: this.player.maxHp,
        mp: Math.round(this.player.mp),
        maxMp: this.player.maxMp,
        level: this.player.level,
        xp: this.player.xp,
        xpToNext: this.player.xpToNext,
        bondCharge: Math.round(this.player.bondCharge),
        biome,
        x: Math.round(this.player.x),
        y: Math.round(this.player.y),
        activeTeaBuff: this.player.activeTeaBuff ? this.player.activeTeaBuff.label : null,
      },
      timeOfDay: this.timeOfDay,
      dayCount: this.dayCount,
      isAurora: this.isAurora,
      auroraTier: this.computeAuroraTier(),
      tomorrowForecast: this.tomorrowForecast,
      sandboxMode: this.sandboxMode,
      inventory: { ...this.inventory },
      spells: this.spells.map((s) => ({ ...s })),
      selectedSpellIndex: this.selectedSpellIndex,
      buildMode: this.buildMode,
      selectedBuilding: this.selectedBuilding,
      buildComment: this.buildMode ? BUILDINGS[this.selectedBuilding].heroinePreviewQuote[this.activeHeroineId] : null,
      buildingCount: this.buildings.length,
      warpCount: this.buildings.filter((b) => b.type === 'warp_obelisk').length,
      pillarsLitCount: this.pillars.filter((p) => p.lit).length,
      pillarsTotalCount: this.pillars.length,
      nightTracesFound: this.nightTraces.filter((t) => t.collected).length,
      nightTracesTotal: this.nightTraces.length,
      defeatedBosses: this.defeatedBosses,
      activeHeroineId: this.activeHeroineId,
      partyMode: this.partyMode,
      holdingHand: this.getHeroine(this.activeHeroineId).holdingHand,
      activePetId: this.pet.id,
      heroines: heroinesSnap,
      contextAction: this.computeContextAction(),
      bossHud: boss
        ? { name: boss.name, hpRatio: Math.max(0, boss.hp / boss.maxHp), stage: boss.bossStage || 1 }
        : null,
      ceremony: this.ceremony ? { ...this.ceremony } : null,
      toast: this.toast,
    });
  }
}
