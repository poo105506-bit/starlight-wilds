import * as THREE from 'three';
import {
  ElementId as CoreElementId,
  EnvironmentSnapshot,
  EnvironmentSystem,
  GameEventBus,
} from '../core';
import { audioEngine } from '../game/audioEngine';
import { BUILDINGS } from '../game/buildings';
import {
  canTriggerNightliuliIntervention,
  getAvailableBossAttacks,
  getBossPhase,
} from '../game/extensions/bossPhases';
import { CODEX_DIALOGUE_TEXT } from '../game/extensions/registry';
import {
  advanceWorldEvent,
  CODEX_WORLD_EVENTS,
  createWorldEventState,
  WorldEventState,
} from '../game/extensions/worldEvents';
import {
  buildDynamicCampfireChapter,
  buildShurabaShowdownChapter,
  computeRelationshipStage,
  HEROINE_MAP,
  HEROINES,
} from '../game/heroines';
import { SPIRIT_PETS } from '../game/pets';
import { DEFAULT_SPELLS, ELEMENT_META, FORM_META, resolveElementalReaction } from '../game/spells';
import {
  AncientPillar,
  BiomeId,
  BuildingId,
  ContextAction,
  CustomSpell,
  DailyExperienceLog,
  DateMinigameType,
  EnemyEntity,
  HeroineId,
  HeroineState,
  HudSnapshot,
  Inventory,
  NightTrace,
  PartyMode,
  PlacedBuilding,
  PlayerState,
  ResourceId,
  RomanceChapter,
  SerializedGameState,
  SpellElement,
  SpellForm,
  SpellModifier,
  SpiritPetId,
  SpiritPetState,
  VowCeremonyView,
  WorldNode,
} from '../game/types';
import { BIOME_META, RESOURCE_META } from '../game/worldGen';
import { StreamingWorld3D } from './chunkWorld';
import { GrandMonuments3D } from './monuments';
import {
  buildEnemy3D,
  buildSpiritPet3D,
  FirstPersonStaffView,
  RealisticHeroineRig,
} from './realisticHuman';
import { DynamicSkySystem } from './skySystem';
import { VfxSystem3D } from './vfxSystem';
import {
  getBiomeAt3D,
  getTerrainHeight,
  isWaterAt3D,
  WATER_LEVEL,
  WORLD_HALF_METERS,
  WORLD_LANDMARKS,
} from './worldMath';
import {
  buildAncientPillar3D,
  buildNightTrace3D,
  buildResourceNode3D,
  buildStructure3D,
} from './worldProps';

function toCoreElement(el: SpellElement): CoreElementId {
  if (el === 'ice') return 'frost';
  if (el === 'arcane') return 'moon';
  return el;
}

function randomPick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export interface EngineCallbacks3D {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onOpenChapter: (heroineId: HeroineId, chapter: RomanceChapter) => void;
  onOpenHotSpringDate: (heroineId: HeroineId) => void;
  onOpenTraceModal: (trace: NightTrace) => void;
}

interface Projectile3D {
  id: string;
  owner: 'player' | 'heroine' | 'turret' | 'enemy' | 'yeliuli';
  heroineId?: HeroineId;
  element: SpellElement;
  form: SpellForm;
  modifier?: SpellModifier;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  radius: number;
  damage: number;
  life: number;
  maxLife: number;
  color: string;
  glowColor: string;
  homing: boolean;
  mesh: THREE.Group;
  trailTimer: number;
  hitIds: Set<string>;
}

interface Vortex3D {
  pos: THREE.Vector3;
  element: SpellElement;
  color: string;
  life: number;
  maxLife: number;
  tickTimer: number;
  mesh: THREE.Group;
}

interface EchoBlast3D {
  pos: THREE.Vector3;
  color: string;
  element: SpellElement;
  damage: number;
  delay: number;
}

interface BuildingInstance3D {
  data: PlacedBuilding;
  z: number;
  mesh: THREE.Group;
}

interface PillarInstance3D {
  data: AncientPillar;
  z: number;
  mesh: THREE.Group;
}

interface TraceInstance3D {
  data: NightTrace;
  z: number;
  mesh: THREE.Group;
}

interface NodeInstance3D {
  data: WorldNode;
  z: number;
  mesh: THREE.Group;
}

interface EnemyInstance3D {
  data: EnemyEntity;
  z: number;
  homeZ: number;
  mesh: THREE.Group;
}

const EYE_HEIGHT = 1.72; // True realistic human eye height in meters!
const BASE_WALK_SPEED = 8.4; // Brisk open-world exploration stride (m/s)
const SPRINT_DASH_SPEED = 24.0;
const JUMP_VELOCITY = 7.8;
const GRAVITY = -19.0;

/**
 * Full 3D First-Person 100 km² (10,000m × 10,000m) Realistic Open-World Engine
 * Powered by streaming multi-biome terrain, 1.68m articulated human heroines,
 * high-craft 3D VFX & dynamic lighting, and Codex elemental & boss systems.
 */
export class StarlightGameEngine3D {
  public readonly eventBus = new GameEventBus();
  public readonly envSystem = new EnvironmentSystem(this.eventBus);

  private canvas: HTMLCanvasElement | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(68, 16 / 9, 0.12, 3200);

  private sky!: DynamicSkySystem;
  private world!: StreamingWorld3D;
  private monuments!: GrandMonuments3D;
  private vfx!: VfxSystem3D;
  private staffView = new FirstPersonStaffView();

  private heroineRigs = new Map<HeroineId, RealisticHeroineRig>();
  private petMesh: THREE.Group | null = null;
  private buildPreviewGroup: THREE.Group | null = null;
  private buildPreviewType: BuildingId | null = null;
  private dynamicRoot = new THREE.Group();

  private rafId: number | null = null;
  private lastFrameTs = 0;
  private elapsed = 0;
  private hudSyncTimer = 0;
  private slowMoScale = 1.0;
  private resizeHandler: (() => void) | null = null;
  private keyDownHandler: ((e: KeyboardEvent) => void) | null = null;
  private keyUpHandler: ((e: KeyboardEvent) => void) | null = null;

  // First-person camera & 3D spatial state (player.x = X, playerZ = Z in meters!)
  private player: PlayerState;
  private playerZ = 0;
  private playerHeightY = 2.8;
  private playerVelY = 0;
  private grounded = true;
  private yaw = 0; // 0 = looking North (-Z), straight at heroines + Mirror Lake + mountains!
  private pitch = -0.04;
  private crosshairTarget: string | null = null;
  private shakeTimer = 0;
  private shakeIntensity = 0;

  private heroines: HeroineState[];
  private heroineZ: Record<HeroineId, number> = { liyue: -5.2, feiyan: -5.8, xiyin: -7.2 };
  private activeHeroineId: HeroineId = 'liyue';
  private partyMode: PartyMode = 'all'; // Show all 3 realistic heroines alive in the 3D glade from frame 1!
  private pet: SpiritPetState;
  private petZ = -3.4;

  private buildings: BuildingInstance3D[] = [];
  private pillars: PillarInstance3D[] = [];
  private traces: TraceInstance3D[] = [];
  private nodes: NodeInstance3D[] = [];
  private enemies: EnemyInstance3D[] = [];
  private projectiles: Projectile3D[] = [];
  private vortexes: Vortex3D[] = [];
  private echoBlasts: EchoBlast3D[] = [];
  private coreCellSnapshots = new Map<string, EnvironmentSnapshot>();

  private lanternEventState: WorldEventState = createWorldEventState(CODEX_WORLD_EVENTS[0].id);
  private featherEventState: WorldEventState = createWorldEventState(CODEX_WORLD_EVENTS[1].id);
  private unlockedWorldMemories = new Set<string>();
  private bossInterventionTriggered = false;

  private inventory: Inventory = {
    starwood: 12,
    crystal: 10,
    sakura_petal: 8,
    ember_core: 5,
    starlight_shard: 4,
    star_dew: 3,
  };
  private spells: CustomSpell[] = DEFAULT_SPELLS.map((s) => ({ ...s }));
  private selectedSpellIndex = 0;
  private buildMode = false;
  private selectedBuilding: BuildingId = 'gazebo';
  private sandboxMode = false;

  private timeOfDay = 0.7; // Golden sunset lighting into starry aurora night!
  private dayCount = 1;
  private isAurora = true;
  private tomorrowForecast = '星潮微光夜（全秘境光尘增幅）';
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
  private ambientTimer = 0;
  private toast: string | null = null;
  private toastTimer = 0;

  private ceremony: VowCeremonyView | null = null;
  private ceremonyElapsed = 0;
  private nextFireworkAt = 0;
  private nextLanternAt = 0;

  private callbacks: EngineCallbacks3D;

  constructor(callbacks: EngineCallbacks3D) {
    this.callbacks = callbacks;

    this.playerHeightY = getTerrainHeight(0, 0);
    this.player = {
      name: '星旅者',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      facingX: 0,
      facingY: -1,
      hp: 180,
      maxHp: 180,
      mp: 140,
      maxMp: 140,
      level: 1,
      xp: 0,
      xpToNext: 100,
      dashCooldown: 0,
      dashTimer: 0,
      castCooldown: 0,
      bondCharge: 55,
      invulnTimer: 0,
      activeTeaBuff: null,
      afterimages: [],
    };

    const initialPos: Record<HeroineId, { x: number; z: number; speech: string }> = {
      liyue: {
        x: -2.2,
        z: -5.2,
        speech: '「今晚的山谷与湖面好温柔……要牵着我的手走走看吗？」',
      },
      feiyan: {
        x: 2.5,
        z: -5.8,
        speech: '「这片百平方公里秘境够宽敞！想去哪座峰顶试剑，我随时奉陪！」',
      },
      xiyin: {
        x: 0.2,
        z: -7.4,
        speech: '「观测完毕——前方镜湖可以直接用霜晶凝冰滑行，试试看？」',
      },
    };

    this.heroines = HEROINES.map((def, idx) => ({
      id: def.id,
      bondPoints: idx === 0 ? 22 : 14,
      stage: 'stranger',
      jealousy: 0,
      completedChapters: [],
      vowed: false,
      memoriesUnlocked: [],
      x: initialPos[def.id].x,
      y: initialPos[def.id].z,
      vx: 0,
      vy: 0,
      facing: 0,
      attackCooldown: 0,
      speechText: initialPos[def.id].speech,
      speechTimer: idx === 0 ? 6.5 : 4.2,
      mood: 'normal',
      holdingHand: false,
      lastHandHoldAt: 0,
      hasFavoriteHomeSpot: false,
      dailyBuff: null,
    }));

    this.pet = {
      id: 'firefly_fox',
      x: -3.2,
      y: -3.4,
      vx: 0,
      vy: 0,
      mimicHeroine: 'liyue',
      petsToday: 0,
      moodTimer: 0,
      emote: '✨',
    };

    this.setupSceneGraph();
    this.populateInitial3DWorld();
    this.wireCodexEventBus();
  }

  private setupSceneGraph(): void {
    this.camera.rotation.order = 'YXZ';
    this.camera.add(this.staffView.group);
    this.scene.add(this.camera);
    this.scene.add(this.dynamicRoot);

    this.sky = new DynamicSkySystem(this.scene);
    this.world = new StreamingWorld3D(this.scene);
    this.monuments = new GrandMonuments3D(this.scene);
    this.vfx = new VfxSystem3D(this.scene);

    // Mount all 3 true-proportion 1.68m realistic human heroine rigs
    for (const h of this.heroines) {
      const rig = new RealisticHeroineRig(h.id);
      const hz = this.heroineZ[h.id];
      rig.root.position.set(h.x, getTerrainHeight(h.x, hz), hz);
      rig.root.lookAt(0, rig.root.position.y, 0);
      this.heroineRigs.set(h.id, rig);
      this.dynamicRoot.add(rig.root);
    }

    this.rebuildPetMesh();
  }

  private rebuildPetMesh(): void {
    if (this.petMesh) {
      this.dynamicRoot.remove(this.petMesh);
    }
    this.petMesh = buildSpiritPet3D(this.pet.id);
    this.petMesh.position.set(this.pet.x, getTerrainHeight(this.pet.x, this.petZ), this.petZ);
    this.dynamicRoot.add(this.petMesh);
  }

  private populateInitial3DWorld(): void {
    // 1. Scenic Starter Sanctuary Structures right in view of Mirror Lake!
    this.addBuildingInternal('campfire', 4.4, -6.2, false);
    this.addBuildingInternal('gazebo', -7.2, -10.4, false);
    this.addBuildingInternal('sakura_tree', 10.5, -13.2, false);
    this.addBuildingInternal('hot_spring', -14.5, -15.5, false);
    this.addBuildingInternal('beacon', 14.2, -24.0, false);
    this.addBuildingInternal('vow_altar', -12.0, -28.0, false);
    this.addBuildingInternal('warp_obelisk', 8.5, 6.0, false);

    // Also place scenic Landmark Warp Obelisks & Campfires at the 3 distant km-scale landmarks!
    for (const lm of WORLD_LANDMARKS) {
      if (lm.id === 'glade') continue;
      this.addBuildingInternal('warp_obelisk', lm.x + 8, lm.z + 6, false);
      this.addBuildingInternal('campfire', lm.x - 5, lm.z - 6, false);
      if (lm.id === 'sakura') {
        this.addBuildingInternal('hot_spring', lm.x + 4, lm.z - 12, false);
        this.addBuildingInternal('sakura_tree', lm.x - 10, lm.z - 11, false);
      }
    }

    // 2. Ancient Stone Lantern Pillars along the Mirror Lake shoreline (ignite with spells!)
    const pillarCoords: { id: string; x: number; z: number; biome: BiomeId }[] = [
      { id: 'p-1', x: -7, z: -26, biome: 'glade' },
      { id: 'p-2', x: 6, z: -29, biome: 'glade' },
      { id: 'p-3', x: 20, z: -28, biome: 'glade' },
      { id: 'p-4', x: 34, z: -31, biome: 'glade' },
      { id: 'p-5', x: 2214, z: -2118, biome: 'sakura' },
      { id: 'p-6', x: -2385, z: 2184, biome: 'crystal' },
    ];
    for (const p of pillarCoords) {
      const data: AncientPillar = {
        id: p.id,
        groupId: p.biome,
        x: p.x,
        y: p.z,
        lit: false,
        biome: p.biome,
      };
      const mesh = buildAncientPillar3D(false);
      mesh.position.set(p.x, getTerrainHeight(p.x, p.z), p.z);
      this.dynamicRoot.add(mesh);
      this.pillars.push({ data, z: p.z, mesh });
    }

    // 3. Yeliuli Obsidian Shadow Feather Traces across the 100 km² open world
    const traceDefs: { id: string; x: number; z: number; title: string; whisper: string }[] = [
      {
        id: 'trace-1',
        x: 18,
        z: -16,
        title: '湖畔暗羽 · 序章残响',
        whisper: '「别把我的黑羽弄脏了。你们点亮的灯火，在千米外的火山顶也能看见。」——夜琉璃',
      },
      {
        id: 'trace-2',
        x: -26,
        z: -34,
        title: '林隙暗羽 · 温柔窃贼',
        whisper: '「她笑着说要帮璃月保管最怕遗忘的那一页星卷，却悄悄留下了这根微温的黑羽。」',
      },
      {
        id: 'trace-3',
        x: 2216,
        z: -2090,
        title: '绯樱暗羽 · 云泉留影',
        whisper: '「温泉雾气太浓，连我也不小心多看了一会儿你们并肩的背影。」——夜琉璃',
      },
      {
        id: 'trace-4',
        x: -2382,
        z: 2215,
        title: '晶峡暗羽 · 星蚀密钥',
        whisper: '「熔岩峰顶那尊十三米高的星蚀巨像，弱点在血量跌破四分之一时——到那时我会出手。」',
      },
      {
        id: 'trace-5',
        x: 2678,
        z: 2682,
        title: '黑曜暗羽 · 最终约定',
        whisper: '「如果你们真的能斩破星蚀……下一次，我愿意走到星光下，不再藏在影子里。」',
      },
    ];
    for (const tr of traceDefs) {
      const data: NightTrace = {
        id: tr.id,
        x: tr.x,
        y: tr.z,
        collected: false,
        title: tr.title,
        whisper: tr.whisper,
      };
      const mesh = buildNightTrace3D();
      mesh.position.set(tr.x, getTerrainHeight(tr.x, tr.z), tr.z);
      this.dynamicRoot.add(mesh);
      this.traces.push({ data, z: tr.z, mesh });
    }

    // 4. Harvestable Glowing 3D Resource Nodes around spawn & every landmark
    const spawnNodeRing = (cx: number, cz: number, biome: BiomeId, count: number) => {
      const pool: ResourceId[] =
        biome === 'sakura'
          ? ['sakura_petal', 'star_dew', 'starwood']
          : biome === 'crystal'
            ? ['crystal', 'starlight_shard', 'star_dew']
            : biome === 'ember'
              ? ['ember_core', 'starlight_shard', 'crystal']
              : ['starwood', 'crystal', 'sakura_petal', 'star_dew'];

      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + 0.35;
        const dist = 22 + (i % 4) * 14;
        const nx = cx + Math.cos(ang) * dist;
        const nz = cz + Math.sin(ang) * dist;
        if (isWaterAt3D(nx, nz)) continue;
        const res = pool[i % pool.length];
        const data: WorldNode = {
          id: `node-${biome}-${i}`,
          kind: res === 'crystal' ? 'crystal_vein' : res === 'sakura_petal' ? 'sakura_bloom' : 'star_flower',
          resource: res,
          x: nx,
          y: nz,
          hp: 40,
          maxHp: 40,
          radius: 1.4,
          respawnTimer: 0,
          phase: i * 0.9,
        };
        const mesh = buildResourceNode3D(res);
        mesh.position.set(nx, getTerrainHeight(nx, nz), nz);
        this.dynamicRoot.add(mesh);
        this.nodes.push({ data, z: nz, mesh });
      }
    };
    spawnNodeRing(0, 0, 'glade', 12);
    spawnNodeRing(2200, -2100, 'sakura', 10);
    spawnNodeRing(-2400, 2200, 'crystal', 10);
    spawnNodeRing(2700, 2700, 'ember', 10);

    // 5. 3D Enemies & Colossal 13-Meter Eclipse Boss!
    // Put 4 scenic skirmish wisps ~48m-70m away from starter plaza so players can immediately test 3D spell combat!
    const enemySpecs: {
      id: string;
      kind: EnemyEntity['kind'];
      name: string;
      x: number;
      z: number;
      hp: number;
      biome: BiomeId;
    }[] = [
      { id: 'e-glade-1', kind: 'wisp', name: '星影幽灵', x: 42, z: -26, hp: 95, biome: 'glade' },
      { id: 'e-glade-2', kind: 'wisp', name: '月蚀游灵', x: 54, z: -18, hp: 105, biome: 'glade' },
      { id: 'e-glade-3', kind: 'crystal_golem', name: '林渊晶傀', x: -46, z: -38, hp: 180, biome: 'glade' },
      { id: 'e-sakura-1', kind: 'wisp', name: '落樱幻灵', x: 2238, z: -2125, hp: 140, biome: 'sakura' },
      { id: 'e-sakura-2', kind: 'crystal_golem', name: '绯晶守卫', x: 2170, z: -2142, hp: 230, biome: 'sakura' },
      { id: 'e-crystal-1', kind: 'crystal_golem', name: '苍穹晶巨傀', x: -2365, z: 2168, hp: 270, biome: 'crystal' },
      { id: 'e-crystal-2', kind: 'wisp', name: '雷晶游魂', x: -2432, z: 2176, hp: 165, biome: 'crystal' },
      { id: 'e-ember-1', kind: 'ember_hound', name: '熔岩猎犬', x: 2672, z: 2668, hp: 220, biome: 'ember' },
      { id: 'e-ember-2', kind: 'ember_hound', name: '灰烬炎狼', x: 2736, z: 2674, hp: 220, biome: 'ember' },
      {
        id: 'eclipse-boss',
        kind: 'eclipse_boss',
        name: '星蚀巨像 · 永夜守望者',
        x: 2700,
        z: 2652,
        hp: 1200,
        biome: 'ember',
      },
    ];

    for (const sp of enemySpecs) {
      const isBoss = sp.kind === 'eclipse_boss';
      const color = isBoss
        ? '#ff4d8d'
        : sp.kind === 'crystal_golem'
          ? '#67e8f9'
          : sp.kind === 'ember_hound'
            ? '#fb923c'
            : '#c084fc';
      const data: EnemyEntity = {
        id: sp.id,
        kind: sp.kind,
        name: sp.name,
        x: sp.x,
        y: sp.z,
        vx: 0,
        vy: 0,
        radius: isBoss ? 5.2 : sp.kind === 'crystal_golem' ? 1.7 : 1.3,
        hp: sp.hp,
        maxHp: sp.hp,
        speed: isBoss ? 3.8 : sp.kind === 'ember_hound' ? 6.2 : 4.2,
        damage: isBoss ? 22 : 11,
        color,
        glowColor: color,
        biome: sp.biome,
        homeX: sp.x,
        homeY: sp.z,
        attackTimer: 1.5,
        statusElement: null,
        statusTimer: 0,
        hitFlash: 0,
        phase: Math.random() * Math.PI * 2,
        bossStage: isBoss ? 1 : undefined,
        yeliuliAssisted: false,
      };
      const mesh = buildEnemy3D(data);
      mesh.position.set(sp.x, getTerrainHeight(sp.x, sp.z), sp.z);
      this.dynamicRoot.add(mesh);
      this.enemies.push({ data, z: sp.z, homeZ: sp.z, mesh });
    }
  }

  private wireCodexEventBus(): void {
    this.eventBus.on('environment.stateChanged', (ev) => {
      const [gxStr, gzStr] = ev.targetId.split(',');
      const gx = Number(gxStr);
      const gz = Number(gzStr);
      if (Number.isNaN(gx) || Number.isNaN(gz)) return;
      const wx = gx * 5.5;
      const wz = gz * 5.5;
      const wy = Math.max(WATER_LEVEL, getTerrainHeight(wx, wz));
      const pos = new THREE.Vector3(wx, wy, wz);

      if (ev.reaction === 'steam-screen') {
        this.vfx.spawnSteamScreen(pos);
        this.vfx.spawnFlashLight(pos, '#e2e8f0', 4.0, 0.5);
        audioEngine.playSteamHiss(0);
        this.showToast('💨 蒸汽迷雾！炽焰与水域发生剧烈蒸腾反应！');
      } else if (ev.reaction === 'frost-electric-loop') {
        this.vfx.spawnShockwave(pos, '#67e8f9', 14, 0.5);
        this.vfx.spawnLightning3D(
          pos.clone().add(new THREE.Vector3(0, 7, 0)),
          pos,
          '#fde047',
          0.35
        );
        audioEngine.playReaction(0);
        this.damageEnemiesInRadius(pos, 15, 55, 'lightning');
        this.showToast('⚡ 超导水面雷环！星雷沿霜晶水域连锁炸裂！');
      } else if (ev.reaction === 'ember-spread') {
        this.vfx.spawnBurst(pos.clone().add(new THREE.Vector3(0, 0.6, 0)), '#ff7b3b', 14, 6, 0.7, 3);
        this.vfx.spawnFlashLight(pos, '#ff7b3b', 4.5, 0.4);
      }
    });
  }

  public mount(canvas: HTMLCanvasElement): void {
    this.canvas = canvas;
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(1.75, window.devicePixelRatio || 1));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    const resize = () => {
      if (!this.renderer) return;
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h, false);
    };
    resize();
    this.resizeHandler = resize;
    window.addEventListener('resize', resize);

    // Desktop keyboard first-person controls
    this.keyDownHandler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const code = e.code;
      this.keysPressed.add(code);
      if (code === 'Space') {
        e.preventDefault();
        this.triggerJump();
      } else if (code === 'ShiftLeft' || code === 'ShiftRight') {
        this.triggerDash();
      } else if (code === 'KeyE' || code === 'KeyF') {
        this.executeContextAction();
      } else if (code === 'KeyQ') {
        this.triggerBondUltimate();
      } else if (code === 'KeyB') {
        this.toggleBuildMode();
      } else if (code === 'Digit1') {
        this.selectSpell(0);
      } else if (code === 'Digit2') {
        this.selectSpell(1);
      } else if (code === 'Digit3') {
        this.selectSpell(2);
      }
    };
    this.keyUpHandler = (e: KeyboardEvent) => {
      this.keysPressed.delete(e.code);
    };
    window.addEventListener('keydown', this.keyDownHandler);
    window.addEventListener('keyup', this.keyUpHandler);

    // Stream initial chunks around (0, 0) immediately so frame 1 is complete!
    this.world.update(0, 0, 0, false);
    this.emitHudSnapshot();

    this.lastFrameTs = performance.now();
    const loop = (ts: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (ts - this.lastFrameTs) / 1000));
      this.lastFrameTs = ts;
      this.tick(rawDt * this.slowMoScale);
      this.render();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public unmount(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.resizeHandler) {
      window.removeEventListener('resize', this.resizeHandler);
      this.resizeHandler = null;
    }
    if (this.keyDownHandler) {
      window.removeEventListener('keydown', this.keyDownHandler);
      this.keyDownHandler = null;
    }
    if (this.keyUpHandler) {
      window.removeEventListener('keyup', this.keyUpHandler);
      this.keyUpHandler = null;
    }
    this.renderer?.dispose();
    this.renderer = null;
  }

  public setSlowMo(active: boolean): void {
    this.slowMoScale = active ? 0.2 : 1.0;
    audioEngine.setRomanceDucking(active);
  }

  public setMoveInput(x: number, y: number): void {
    this.moveInput.x = x;
    this.moveInput.y = y;
  }

  public rotateLook(dx: number, dy: number): void {
    const sensitivity = 0.0046;
    this.yaw -= dx * sensitivity;
    this.pitch = Math.max(-1.18, Math.min(1.22, this.pitch - dy * sensitivity));
  }

  public triggerJump(): void {
    audioEngine.unlock();
    if (!this.grounded) return;
    this.grounded = false;
    this.playerVelY = JUMP_VELOCITY;
    audioEngine.playDash();
  }

  public setCastingHeld(held: boolean): void {
    audioEngine.unlock();
    this.castingHeld = held;
    if (held) {
      if (this.buildMode) {
        this.placeSelectedBuilding();
      } else {
        this.castCurrentSpell();
      }
    }
  }

  public selectSpell(index: number): void {
    audioEngine.unlock();
    if (index >= 0 && index < this.spells.length) {
      this.selectedSpellIndex = index;
      this.showToast(`✨ 已切换法术：${this.spells[index].name}`);
      this.emitHudSnapshot();
    }
  }

  public updateSpellSlot(index: number, spell: CustomSpell): void {
    if (index >= 0 && index < this.spells.length) {
      this.spells[index] = { ...spell };
      this.showToast(`🔮 法术工坊刻印完成：${spell.name}`);
      this.emitHudSnapshot();
    }
  }

  public toggleBuildMode(force?: boolean): void {
    audioEngine.unlock();
    this.buildMode = typeof force === 'boolean' ? force : !this.buildMode;
    this.syncBuildPreviewMesh();
    if (this.buildMode) {
      this.showToast('🏗️ 建造模式：转动视角瞄准地面，点「放置」即刻落成真实3D建筑！');
    }
    this.emitHudSnapshot();
  }

  public selectBuilding(id: BuildingId): void {
    audioEngine.unlock();
    this.selectedBuilding = id;
    this.syncBuildPreviewMesh();
    this.emitHudSnapshot();
  }

  public toggleSandboxMode(): void {
    audioEngine.unlock();
    this.sandboxMode = !this.sandboxMode;
    this.showToast(
      this.sandboxMode
        ? '✨ 自由沙盒模式已开启：无限魔力、零消耗建造、共鸣随时可释放！'
        : '🌿 已恢复标准秘境探索模式'
    );
    this.emitHudSnapshot();
  }

  public setTimePreset(time: number): void {
    this.timeOfDay = ((time % 1) + 1) % 1;
    this.emitHudSnapshot();
  }

  public setActiveHeroine(id: HeroineId): void {
    audioEngine.unlock();
    if (this.activeHeroineId !== id) {
      for (const h of this.heroines) {
        h.holdingHand = false;
      }
      this.activeHeroineId = id;
      const def = HEROINE_MAP[id];
      audioEngine.playHeroineMotif(id, 'fragment');
      this.speakHeroine(id, `「交给我吧，${def.stageNicknames[this.getHeroine(id).stage]}。」`, 'happy');
      this.emitHudSnapshot();
    }
  }

  public togglePartyMode(): void {
    audioEngine.unlock();
    this.partyMode = this.partyMode === 'all' ? 'single' : 'all';
    this.showToast(
      this.partyMode === 'all'
        ? '💞 三位女主全员同行！小心修罗场醋意值哦~'
        : `🌙 已切换为与${HEROINE_MAP[this.activeHeroineId].name}二人独行`
    );
    this.emitHudSnapshot();
  }

  public setSpiritPet(id: SpiritPetId): void {
    audioEngine.unlock();
    this.pet.id = id;
    this.rebuildPetMesh();
    this.showToast(`🐾 已召唤星灵伙伴：${SPIRIT_PETS[id].name}`);
    this.emitHudSnapshot();
  }

  public toggleHandHolding(): void {
    audioEngine.unlock();
    const h = this.getHeroine(this.activeHeroineId);
    const def = HEROINE_MAP[h.id];
    h.holdingHand = !h.holdingHand;
    if (h.holdingHand) {
      h.lastHandHoldAt = this.elapsed;
      h.mood = 'blush';
      audioEngine.playAffectionUp(h.id);
      this.addBond(h.id, 4);
      this.speakHeroine(h.id, randomPick(def.ambientLines.handHold), 'blush');
      // Subtle jealousy from other heroines if nearby in party mode
      if (this.partyMode === 'all') {
        for (const other of this.heroines) {
          if (other.id !== h.id) {
            other.jealousy = Math.min(100, other.jealousy + 6);
            other.stage = computeRelationshipStage(other.bondPoints, other.jealousy, other.vowed);
          }
        }
      }
      this.showToast(`🤝 你牵起了${def.name}的手，星光丝带在你们指尖流淌！`);
    } else {
      h.mood = 'normal';
      this.showToast(`你轻轻松开了${def.name}的手。`);
    }
    this.emitHudSnapshot();
  }

  public petSpiritCompanion(): void {
    audioEngine.unlock();
    this.pet.petsToday += 1;
    this.dailyLog.pettedSpiritCount += 1;
    const h = this.getHeroine(this.activeHeroineId);
    const def = HEROINE_MAP[h.id];
    this.addBond(h.id, 3);
    audioEngine.playHarvest(0);
    if (this.petMesh) {
      this.vfx.spawnBurst(this.petMesh.position.clone().add(new THREE.Vector3(0, 0.9, 0)), '#f9a8d4', 12, 4, 0.5, 1.5);
    }
    this.speakHeroine(h.id, randomPick(def.ambientLines.petJealous), 'happy');
    this.showToast(`🐾 摸了摸${SPIRIT_PETS[this.pet.id].name}！${def.name}嘴角微微上扬。`);
    this.emitHudSnapshot();
  }

  public openNextChapterFor(id: HeroineId): void {
    const h = this.getHeroine(id);
    const def = HEROINE_MAP[id];
    const nextChap = def.chapters.find((c) => !h.completedChapters.includes(c.id));
    if (!nextChap) {
      const campfire = buildDynamicCampfireChapter(id, this.dailyLog, h, this.dayCount);
      this.callbacks.onOpenChapter(id, campfire);
      return;
    }
    if (h.bondPoints < nextChap.requiredBond && !this.sandboxMode) {
      this.showToast(
        `💗 需要与${def.name}羁绊达到 ${nextChap.requiredBond}（当前 ${Math.floor(h.bondPoints)}），牵手/建造/约会可快速提升！`
      );
      return;
    }
    this.callbacks.onOpenChapter(id, nextChap);
  }

  public openShurabaEvent(): void {
    audioEngine.unlock();
    const shuraba = buildShurabaShowdownChapter();
    this.callbacks.onOpenChapter(this.activeHeroineId, shuraba);
  }

  public applyChapterOutcome(
    heroineId: HeroineId,
    chapterId: string,
    bondDelta: number,
    jealousyDelta = 0,
    unlockBuff?: string
  ): void {
    const h = this.getHeroine(heroineId);
    if (!h.completedChapters.includes(chapterId)) {
      h.completedChapters.push(chapterId);
    }
    this.addBond(heroineId, Math.max(4, bondDelta));
    if (jealousyDelta !== 0) {
      h.jealousy = Math.max(0, Math.min(100, h.jealousy + jealousyDelta));
    }
    if (unlockBuff) {
      h.dailyBuff = unlockBuff;
    }
    h.stage = computeRelationshipStage(h.bondPoints, h.jealousy, h.vowed);
    audioEngine.playAffectionUp(heroineId);
    this.showToast(`💞 ${HEROINE_MAP[heroineId].name}羁绊 +${Math.max(4, bondDelta)}！`);
    this.emitHudSnapshot();
  }

  public completeDateMinigame(
    heroineId: HeroineId,
    _mode: DateMinigameType,
    buffLabel: string,
    bondGain: number
  ): void {
    const h = this.getHeroine(heroineId);
    this.addBond(heroineId, bondGain);
    h.dailyBuff = buffLabel;
    this.player.activeTeaBuff = {
      label: buffLabel,
      timer: 180,
      dmgMult: 1.25,
      manaRegen: 1.6,
    };
    const rig = this.heroineRigs.get(heroineId);
    if (rig) {
      this.vfx.spawnSkyLantern(rig.root.position.clone().add(new THREE.Vector3(0, 2.2, 0)), '#fde68a');
      this.vfx.spawnBurst(rig.root.position.clone().add(new THREE.Vector3(0, 1.5, 0)), '#f9a8d4', 18, 5, 0.65, 1.2);
    }
    audioEngine.playAffectionUp(heroineId);
    this.showToast(`💖 约会圆满！获得祝福「${buffLabel}」与羁绊 +${bondGain}`);
    this.emitHudSnapshot();
  }

  public startStarlightVowCeremony(heroineId: HeroineId): void {
    audioEngine.unlock();
    const h = this.getHeroine(heroineId);
    const def = HEROINE_MAP[heroineId];
    if (h.bondPoints < 80 && !this.sandboxMode) {
      this.showToast(`💍 与${def.name}的羁绊需达到 80 才能开启星海誓约仪式（或先开启沙盒模式体验）！`);
      return;
    }
    this.ceremonyElapsed = 0;
    this.nextFireworkAt = 0.6;
    this.nextLanternAt = 0.3;
    this.ceremony = {
      active: true,
      heroineId,
      act: 1,
      progress: 0,
      caption: `星潮渐起，${def.name}缓步走到你身前，百公里山海的灯火同时为你俩点亮……`,
    };
    const vowPos = new THREE.Vector3(this.player.x, getTerrainHeight(this.player.x, this.playerZ) + 0.14, this.playerZ);
    this.vfx.spawnMagicCircle(vowPos, def.accentColor, 8.5, 4.2, true);
    this.vfx.spawnMagicCircle(vowPos.clone().add(new THREE.Vector3(0, 0.25, 0)), '#fde68a', 5.2, 4.0, true);
    audioEngine.playVowTheme();
    this.emitHudSnapshot();
  }

  public executeContextAction(): void {
    audioEngine.unlock();
    const action = this.computeContextAction();
    switch (action.type) {
      case 'build_confirm':
        this.placeSelectedBuilding();
        break;
      case 'vow_ceremony':
        this.startStarlightVowCeremony(this.activeHeroineId);
        break;
      case 'hotspring_date':
        this.callbacks.onOpenHotSpringDate(this.activeHeroineId);
        break;
      case 'campfire_talk': {
        const h = this.getHeroine(this.activeHeroineId);
        this.dayCount += 1;
        this.dailyLog.lastNightTalkDay = this.dayCount;
        this.player.hp = this.player.maxHp;
        this.player.mp = this.player.maxMp;
        const chapter = buildDynamicCampfireChapter(this.activeHeroineId, this.dailyLog, h, this.dayCount);
        this.callbacks.onOpenChapter(this.activeHeroineId, chapter);
        break;
      }
      case 'warp':
        this.warpToNextObelisk();
        break;
      case 'trace': {
        const tr = this.traces.find((t) => t.data.id === action.targetId && !t.data.collected);
        if (tr) {
          this.collectNightTrace(tr);
        }
        break;
      }
      case 'pet':
        this.petSpiritCompanion();
        break;
      case 'handhold':
      default:
        this.toggleHandHolding();
        break;
    }
  }

  public placeSelectedBuilding(): void {
    audioEngine.unlock();
    const def = BUILDINGS[this.selectedBuilding];
    if (!this.sandboxMode) {
      for (const [k, need] of Object.entries(def.cost)) {
        const rk = k as ResourceId;
        if ((this.inventory[rk] || 0) < (need || 0)) {
          this.showToast(`素材不足：需要 ${RESOURCE_META[rk].icon}${RESOURCE_META[rk].name} ×${need}`);
          return;
        }
      }
      for (const [k, need] of Object.entries(def.cost)) {
        const rk = k as ResourceId;
        this.inventory[rk] -= need || 0;
      }
    }

    const pt = this.getBuildPreviewCoords();
    this.addBuildingInternal(this.selectedBuilding, pt.x, pt.z, true);
    audioEngine.playBuild(0);

    const groundY = getTerrainHeight(pt.x, pt.z);
    const pos = new THREE.Vector3(pt.x, groundY + 1.2, pt.z);
    this.vfx.spawnMagicCircle(new THREE.Vector3(pt.x, groundY + 0.14, pt.z), def.lightColor, 5.4, 1.5, true);
    this.vfx.spawnShockwave(pos, def.lightColor, 9, 0.55);
    this.vfx.spawnBurst(pos, def.lightColor, 20, 6.5, 0.7, 2.2);
    this.vfx.spawnFlashLight(pos, def.lightColor, 5.5, 0.6);

    if (!this.dailyLog.builtStructures.includes(this.selectedBuilding)) {
      this.dailyLog.builtStructures.push(this.selectedBuilding);
    }

    const h = this.getHeroine(this.activeHeroineId);
    const hDef = HEROINE_MAP[h.id];
    const isLoved = def.lovedBy === h.id;
    const bonus = isLoved ? def.bondBonus + 10 : Math.max(4, Math.floor(def.bondBonus * 0.55));
    this.addBond(h.id, bonus);
    if (isLoved) h.hasFavoriteHomeSpot = true;
    this.speakHeroine(h.id, def.heroinePreviewQuote[h.id], isLoved ? 'blush' : 'happy');
    this.showToast(`🏗️ 已建造「${def.name}」！${hDef.name}羁绊 +${bonus}`);
    this.emitHudSnapshot();
  }

  public warpToNextObelisk(): void {
    audioEngine.unlock();
    const obelisks = this.buildings.filter((b) => b.data.type === 'warp_obelisk');
    if (obelisks.length <= 1) {
      // Fall back to cycling across the 4 major 100 km² landmarks!
      const curBiome = getBiomeAt3D(this.player.x, this.playerZ);
      const idx = WORLD_LANDMARKS.findIndex((l) => l.id === curBiome);
      const next = WORLD_LANDMARKS[(idx + 1) % WORLD_LANDMARKS.length];
      this.teleportToLandmark(next.id);
      return;
    }
    let nearestIdx = 0;
    let bestD = Infinity;
    obelisks.forEach((ob, idx) => {
      const d = Math.hypot(ob.data.x - this.player.x, ob.z - this.playerZ);
      if (d < bestD) {
        bestD = d;
        nearestIdx = idx;
      }
    });
    const dest = obelisks[(nearestIdx + 1) % obelisks.length];
    this.teleportPlayerTo(dest.data.x + 3.2, dest.z + 3.2, `🌀 星门跃迁成功！已抵达 (${Math.round(dest.data.x)}m, ${Math.round(dest.z)}m)`);
  }

  public teleportToLandmark(id: BiomeId): void {
    audioEngine.unlock();
    const lm = WORLD_LANDMARKS.find((l) => l.id === id);
    if (!lm) return;
    this.teleportPlayerTo(lm.x, lm.z, `🗺️ 空间跃迁至「${lm.name}」— ${lm.subtitle}`);
  }

  private teleportPlayerTo(tx: number, tz: number, toastMsg: string): void {
    this.player.x = tx;
    this.player.y = tz;
    this.playerZ = tz;
    this.playerHeightY = Math.max(WATER_LEVEL + 0.5, getTerrainHeight(tx, tz));
    this.playerVelY = 0;
    this.grounded = true;

    // Bring heroines & spirit pet smoothly beside you at the new kilometer-scale landmark!
    const offsets = [
      { dx: -2.4, dz: -4.8 },
      { dx: 2.5, dz: -5.2 },
      { dx: 0.2, dz: -6.4 },
    ];
    this.heroines.forEach((h, idx) => {
      const ox = tx + offsets[idx].dx;
      const oz = tz + offsets[idx].dz;
      h.x = ox;
      h.y = oz;
      this.heroineZ[h.id] = oz;
      const rig = this.heroineRigs.get(h.id);
      if (rig) {
        rig.root.position.set(ox, getTerrainHeight(ox, oz), oz);
        rig.root.lookAt(tx, rig.root.position.y, tz);
      }
    });
    this.pet.x = tx - 3.0;
    this.petZ = tz - 3.0;
    this.pet.y = this.petZ;
    this.petMesh?.position.set(this.pet.x, getTerrainHeight(this.pet.x, this.petZ), this.petZ);

    this.world.update(tx, tz, this.elapsed, this.isNightNow());
    const pVec = new THREE.Vector3(tx, this.playerHeightY + 1.4, tz);
    this.vfx.spawnShockwave(pVec, '#38bdf8', 12, 0.55);
    this.vfx.spawnBurst(pVec, '#67e8f9', 26, 8, 0.75, 1.5);
    this.vfx.spawnFlashLight(pVec, '#38bdf8', 6.5, 0.55);
    audioEngine.playReaction(0);
    this.showToast(toastMsg);
    this.emitHudSnapshot();
  }

  public triggerDash(): void {
    audioEngine.unlock();
    if (this.player.dashCooldown > 0) return;
    this.player.dashTimer = 0.24;
    this.player.dashCooldown = 0.85;
    this.player.invulnTimer = 0.3;
    audioEngine.playDash();
    const pos = this.getPlayerWorldPos();
    this.vfx.spawnShockwave(pos.clone().add(new THREE.Vector3(0, -1.2, 0)), '#67e8f9', 5.5, 0.32);
    this.vfx.spawnBurst(pos, '#a5f3fc', 12, 6, 0.45, 0.5);
  }

  public castCurrentSpell(): void {
    audioEngine.unlock();
    if (this.player.castCooldown > 0) return;
    const spell = this.spells[this.selectedSpellIndex];
    const elMeta = ELEMENT_META[spell.element];
    const formMeta = FORM_META[spell.form];

    if (!this.sandboxMode && this.player.mp < formMeta.manaCost) {
      this.showToast('✨ 魔力恢复中……');
      return;
    }
    if (!this.sandboxMode) {
      this.player.mp = Math.max(0, this.player.mp - formMeta.manaCost);
    }
    this.player.castCooldown = formMeta.cooldown;
    this.staffView.triggerCastRecoil();
    audioEngine.playSpellCast(spell.element, 0);

    const teaMult = this.player.activeTeaBuff ? this.player.activeTeaBuff.dmgMult : 1.0;
    const dmg = Math.round(formMeta.baseDamage * elMeta.damageMult * teaMult * (1 + (this.player.level - 1) * 0.14));

    const staffTip = this.getStaffTipWorldPos();
    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward).normalize();

    this.vfx.spawnFlashLight(staffTip, elMeta.glow, 4.8, 0.28);
    this.vfx.spawnBurst(staffTip, elMeta.color, 8, 4.5, 0.42, 1.0);

    if (spell.form === 'nova') {
      const center = this.getPlayerWorldPos().add(new THREE.Vector3(0, -0.5, 0));
      const groundC = new THREE.Vector3(center.x, getTerrainHeight(center.x, center.z) + 0.16, center.z);
      this.vfx.spawnMagicCircle(groundC, elMeta.color, 9.5, 1.4, true);
      this.vfx.spawnShockwave(center, elMeta.color, 18, 0.55);
      this.vfx.spawnShockwave(center.clone().add(new THREE.Vector3(0, 0.8, 0)), elMeta.glow, 12, 0.4);
      this.vfx.spawnBurst(center.clone().add(new THREE.Vector3(0, 0.9, 0)), elMeta.color, 34, 12, 0.85, 2.5);
      this.vfx.spawnFlashLight(center, elMeta.glow, 8.0, 0.55);
      this.triggerScreenShake(0.18, 0.08);
      this.damageEnemiesInRadius(center, 18, dmg * 1.15, spell.element, spell.modifier);
      this.interactEnvironmentAt(center, spell.element);
      this.harvestNodesInRadius(center, 16, dmg);
      return;
    }

    if (spell.form === 'beam') {
      const beamLen = 48;
      const endPos = staffTip.clone().addScaledVector(forward, beamLen);
      // Clip to ground if aiming downward
      for (let dist = 4; dist <= beamLen; dist += 2.5) {
        const probe = staffTip.clone().addScaledVector(forward, dist);
        const gh = Math.max(WATER_LEVEL, getTerrainHeight(probe.x, probe.z));
        if (probe.y <= gh + 0.25) {
          endPos.copy(probe);
          endPos.y = gh + 0.2;
          break;
        }
      }
      // Twin layered 3D lightning + radiant core beam + impact magic circle!
      this.vfx.spawnLightning3D(staffTip, endPos, elMeta.color, 0.34);
      this.vfx.spawnMagicCircle(endPos, elMeta.glow, 4.8, 1.1, true);
      this.vfx.spawnShockwave(endPos, elMeta.color, 8.5, 0.42);
      this.vfx.spawnBurst(endPos, elMeta.glow, 22, 8.5, 0.72, 2.8);
      this.triggerScreenShake(0.14, 0.06);

      // Hit enemies, pillars, nodes along the 3D beam segment
      const segVec = endPos.clone().sub(staffTip);
      const segLen = Math.max(0.1, segVec.length());
      const segDir = segVec.clone().divideScalar(segLen);
      for (const e of this.enemies) {
        if (e.data.hp <= 0) continue;
        const eCenter = e.mesh.position.clone().add(new THREE.Vector3(0, e.data.kind === 'eclipse_boss' ? 6.5 : 1.6, 0));
        const proj = eCenter.clone().sub(staffTip).dot(segDir);
        if (proj > 0 && proj < segLen + e.data.radius) {
          const closest = staffTip.clone().addScaledVector(segDir, proj);
          if (closest.distanceTo(eCenter) < e.data.radius + 2.2) {
            this.hitEnemy(e, dmg * 1.25, spell.element, spell.modifier);
          }
        }
      }
      this.interactEnvironmentAt(endPos, spell.element);
      this.harvestNodesInRadius(endPos, 8, dmg);
      if (spell.modifier === 'echo') {
        this.echoBlasts.push({ pos: endPos.clone(), color: elMeta.glow, element: spell.element, damage: dmg * 0.7, delay: 0.42 });
      }
      return;
    }

    if (spell.form === 'vortex') {
      const targetPos = staffTip.clone().addScaledVector(forward, 15);
      targetPos.y = Math.max(WATER_LEVEL + 1.2, getTerrainHeight(targetPos.x, targetPos.z) + 1.8);
      this.spawnVortex3D(targetPos, spell.element, elMeta.color);
      this.vfx.spawnMagicCircle(
        new THREE.Vector3(targetPos.x, getTerrainHeight(targetPos.x, targetPos.z) + 0.16, targetPos.z),
        elMeta.glow,
        7.2,
        2.8,
        true
      );
      this.vfx.spawnShockwave(targetPos, elMeta.glow, 11, 0.5);
      this.interactEnvironmentAt(targetPos, spell.element);
      return;
    }

    // Bolt / Homing 3D Luminous Projectiles!
    const count = spell.modifier === 'split' ? 3 : 1;
    const spreadStep = 0.11;
    for (let i = 0; i < count; i++) {
      const angleOffset = (i - (count - 1) / 2) * spreadStep;
      const dir = forward.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), angleOffset).normalize();
      this.spawnProjectile3D({
        owner: 'player',
        element: spell.element,
        form: spell.form,
        modifier: spell.modifier,
        origin: staffTip.clone(),
        dir,
        speed: spell.form === 'homing' ? 28 : 42,
        damage: count > 1 ? Math.round(dmg * 0.75) : dmg,
        color: elMeta.color,
        glowColor: elMeta.glow,
      });
    }
  }

  public triggerBondUltimate(): void {
    audioEngine.unlock();
    if (!this.sandboxMode && this.player.bondCharge < 100) {
      this.showToast(`💫 双人星海共鸣蓄力中（${Math.floor(this.player.bondCharge)}%）`);
      return;
    }
    this.player.bondCharge = 0;
    const hDef = HEROINE_MAP[this.activeHeroineId];
    const center = this.getPlayerWorldPos();
    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward);
    const impact = center.clone().addScaledVector(forward, 16);
    impact.y = Math.max(WATER_LEVEL + 0.5, getTerrainHeight(impact.x, impact.z));

    audioEngine.playBondUltimate();
    this.triggerScreenShake(0.45, 0.16);
    this.vfx.spawnMagicCircle(impact.clone().add(new THREE.Vector3(0, 0.18, 0)), hDef.accentColor, 14.5, 3.0, true);
    this.vfx.spawnMagicCircle(impact.clone().add(new THREE.Vector3(0, 0.45, 0)), '#fde68a', 8.5, 2.6, true);
    this.vfx.spawnFlashLight(impact.clone().add(new THREE.Vector3(0, 5, 0)), hDef.glowColor, 12, 0.9);
    this.vfx.spawnShockwave(impact, hDef.accentColor, 28, 0.8);
    this.vfx.spawnShockwave(impact.clone().add(new THREE.Vector3(0, 2, 0)), '#fde68a', 20, 0.65);
    this.vfx.spawnBurst(impact.clone().add(new THREE.Vector3(0, 3, 0)), hDef.accentColor, 48, 16, 1.15, 2.2);

    // 3 Blazing Celestial Meteor Strikes + 5 Sky-Piercing Starlight Pillars!
    for (let m = 0; m < 3; m++) {
      const ma = (m / 3) * Math.PI * 2 + 0.4;
      const mp = impact.clone().add(new THREE.Vector3(Math.cos(ma) * 6.5, 0, Math.sin(ma) * 6.5));
      mp.y = Math.max(WATER_LEVEL + 0.2, getTerrainHeight(mp.x, mp.z));
      this.vfx.spawnMeteorStrike(mp, m === 0 ? '#fde68a' : hDef.accentColor);
    }
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const p = impact.clone().add(new THREE.Vector3(Math.cos(a) * 9, 0, Math.sin(a) * 9));
      this.vfx.spawnLightning3D(p.clone().add(new THREE.Vector3(0, 28, 0)), p, hDef.accentColor, 0.55);
      this.vfx.spawnSkyLantern(p.clone().add(new THREE.Vector3(0, 1.2, 0)), hDef.glowColor);
    }

    this.player.hp = Math.min(this.player.maxHp, this.player.hp + 55);
    this.damageEnemiesInRadius(impact, 32, 260, hDef.element, 'chain');
    this.addBond(this.activeHeroineId, 6);
    this.speakHeroine(this.activeHeroineId, `「${hDef.bondUltimateName}——和我一起点亮这片星海吧！」`, 'vow');
    this.showToast(`💫 释放双人终极共鸣：${hDef.bondUltimateName}！`);
    this.emitHudSnapshot();
  }

  public showToast(message: string): void {
    this.toast = message;
    this.toastTimer = 3.6;
  }

  public setPlayerName(name: string): void {
    const clean = name.trim().slice(0, 16);
    if (clean) {
      this.player.name = clean;
      this.emitHudSnapshot();
    }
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
      version: 3,
      playerName: this.player.name,
      playerX: Math.round(this.player.x),
      playerY: Math.round(this.playerZ),
      level: this.player.level,
      xp: Math.round(this.player.xp),
      dayCount: this.dayCount,
      timeOfDay: this.timeOfDay,
      defeatedBosses: this.defeatedBosses,
      sandboxMode: this.sandboxMode,
      inventory: { ...this.inventory },
      spells: this.spells.map((s) => ({ ...s })),
      selectedSpellIndex: this.selectedSpellIndex,
      activeHeroineId: this.activeHeroineId,
      partyMode: this.partyMode,
      activePetId: this.pet.id,
      litPillarIds: this.pillars.filter((p) => p.data.lit).map((p) => p.data.id),
      collectedTraceIds: this.traces.filter((t) => t.data.collected).map((t) => t.data.id),
      buildings: this.buildings.map((b) => ({
        type: b.data.type,
        tx: Math.round(b.data.x),
        ty: Math.round(b.z),
      })),
      heroines: heroinesOut,
    };
  }

  public importSaveState(data: SerializedGameState): void {
    this.player.name = data.playerName || '星旅者';
    this.player.level = Math.max(1, data.level || 1);
    this.player.xp = data.xp || 0;
    this.dayCount = Math.max(1, data.dayCount || 1);
    this.timeOfDay = typeof data.timeOfDay === 'number' ? data.timeOfDay : 0.7;
    this.defeatedBosses = data.defeatedBosses || 0;
    this.sandboxMode = Boolean(data.sandboxMode);
    if (data.inventory) this.inventory = { ...this.inventory, ...data.inventory };
    if (Array.isArray(data.spells) && data.spells.length > 0) {
      this.spells = data.spells.map((s) => ({ ...s }));
    }
    this.selectedSpellIndex = Math.min(this.spells.length - 1, Math.max(0, data.selectedSpellIndex || 0));
    if (data.activeHeroineId) this.activeHeroineId = data.activeHeroineId;
    if (data.partyMode) this.partyMode = data.partyMode;
    if (data.activePetId) {
      this.pet.id = data.activePetId;
      this.rebuildPetMesh();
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

    // Restore lit pillars & traces
    const litSet = new Set(data.litPillarIds || []);
    for (const p of this.pillars) {
      p.data.lit = litSet.has(p.data.id);
      this.updatePillarVisual(p);
    }
    const traceSet = new Set(data.collectedTraceIds || []);
    for (const tr of this.traces) {
      tr.data.collected = traceSet.has(tr.data.id);
      tr.mesh.visible = !tr.data.collected;
    }

    // Rebuild buildings cleanly if save came from v3 (3D meter coords)
    if (data.version >= 3 && Array.isArray(data.buildings) && data.buildings.length > 0) {
      for (const b of this.buildings) {
        this.dynamicRoot.remove(b.mesh);
      }
      this.buildings = [];
      for (const b of data.buildings) {
        this.addBuildingInternal(b.type, b.tx, b.ty, false);
      }
      this.teleportPlayerTo(
        Math.max(-WORLD_HALF_METERS + 25, Math.min(WORLD_HALF_METERS - 25, data.playerX || 0)),
        Math.max(-WORLD_HALF_METERS + 25, Math.min(WORLD_HALF_METERS - 25, data.playerY || 0)),
        '☁️ 已恢复云端星海存档！'
      );
    } else {
      this.teleportPlayerTo(0, 0, '☁️ 已从云端同步羁绊与素材至全新 100 km² 3D 秘境！');
    }
  }

  // ==================== Core Frame Simulation ====================

  private tick(dt: number): void {
    this.elapsed += dt;

    // Gentle real-world day-night cycle (~8 min full cycle)
    if (!this.ceremony?.active) {
      this.timeOfDay = (this.timeOfDay + dt * 0.0022) % 1;
    }

    if (this.toastTimer > 0) {
      this.toastTimer = Math.max(0, this.toastTimer - dt);
      if (this.toastTimer === 0) this.toast = null;
    }

    // Update cooldowns & mana regen
    this.player.dashCooldown = Math.max(0, this.player.dashCooldown - dt);
    this.player.dashTimer = Math.max(0, this.player.dashTimer - dt);
    this.player.castCooldown = Math.max(0, this.player.castCooldown - dt);
    this.player.invulnTimer = Math.max(0, this.player.invulnTimer - dt);
    if (this.player.activeTeaBuff) {
      this.player.activeTeaBuff.timer -= dt;
      if (this.player.activeTeaBuff.timer <= 0) this.player.activeTeaBuff = null;
    }
    const regenRate = (this.sandboxMode ? 60 : 11) * (this.player.activeTeaBuff?.manaRegen || 1);
    this.player.mp = Math.min(this.player.maxMp, this.player.mp + regenRate * dt);
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1.8 * dt);

    if (this.castingHeld && !this.buildMode && this.player.castCooldown <= 0) {
      this.castCurrentSpell();
    }

    this.updatePlayerMovement(dt);
    this.updateHeroinesAndPet(dt);
    this.updateProjectilesAndVortexes(dt);
    this.updateEnemies(dt);
    this.updateWorldObjects(dt);
    this.updateCeremony(dt);
    this.updateCrosshairTarget();

    // Update streaming 100 km² 3D world, sky, VFX & first-person staff
    const playerWorldPos = this.getPlayerWorldPos();
    const isNight = this.isNightNow();
    const biome = getBiomeAt3D(this.player.x, this.playerZ);

    this.world.update(this.player.x, this.playerZ, this.elapsed, isNight);
    this.monuments.update(this.elapsed);
    this.sky.update(
      playerWorldPos,
      this.timeOfDay,
      this.elapsed,
      this.isAurora,
      this.computeAuroraTier(),
      Boolean(this.ceremony?.active)
    );
    this.vfx.update(dt, this.elapsed, playerWorldPos, BIOME_META[biome].accent);

    const horizontalSpeed = Math.hypot(this.player.vx, this.player.vy);
    const activeSpell = this.spells[this.selectedSpellIndex];
    this.staffView.update(this.elapsed, horizontalSpeed, activeSpell.element);

    // Update live 3D holographic building preview
    if (this.buildMode) {
      this.syncBuildPreviewMesh();
      if (this.buildPreviewGroup) {
        const pt = this.getBuildPreviewCoords();
        this.buildPreviewGroup.position.set(pt.x, getTerrainHeight(pt.x, pt.z), pt.z);
        this.buildPreviewGroup.rotation.y = this.yaw;
      }
    } else if (this.buildPreviewGroup) {
      this.buildPreviewGroup.visible = false;
    }

    // Update music mood & biome
    const activeBoss = this.getActiveBossNearby();
    audioEngine.setBiome(biome);
    if (this.ceremony?.active) {
      audioEngine.setMood('romance');
    } else if (activeBoss) {
      audioEngine.setMood('boss');
    } else if (this.getHeroine(this.activeHeroineId).holdingHand) {
      audioEngine.setMood('romance');
    } else if (isNight) {
      audioEngine.setMood('night');
    } else {
      audioEngine.setMood('glade');
    }

    // Periodic ambient heroine dialogue
    this.ambientTimer += dt;
    if (this.ambientTimer > 15 && !this.ceremony?.active) {
      this.ambientTimer = 0;
      const h = this.getHeroine(this.activeHeroineId);
      const def = HEROINE_MAP[h.id];
      const pool = h.holdingHand
        ? def.ambientLines.handHold
        : isNight && this.isAurora
          ? def.ambientLines.aurora
          : biome === 'sakura'
            ? def.ambientLines.sakura
            : def.ambientLines.idle;
      this.speakHeroine(h.id, randomPick(pool), h.holdingHand ? 'blush' : 'normal');
    }

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.1) {
      this.hudSyncTimer = 0;
      this.emitHudSnapshot();
    }
  }

  private updatePlayerMovement(dt: number): void {
    // Combine virtual joystick + keyboard WASD / Arrows
    let ix = this.moveInput.x;
    let iy = this.moveInput.y;
    if (this.keysPressed.has('KeyW') || this.keysPressed.has('ArrowUp')) iy -= 1;
    if (this.keysPressed.has('KeyS') || this.keysPressed.has('ArrowDown')) iy += 1;
    if (this.keysPressed.has('KeyA')) ix -= 1;
    if (this.keysPressed.has('KeyD')) ix += 1;
    if (this.keysPressed.has('ArrowLeft')) this.yaw += 1.9 * dt;
    if (this.keysPressed.has('ArrowRight')) this.yaw -= 1.9 * dt;

    const mag = Math.hypot(ix, iy);
    if (mag > 1) {
      ix /= mag;
      iy /= mag;
    }

    // Camera-relative horizontal forward & right vectors
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    const forwardX = -sinY;
    const forwardZ = -cosY;
    const rightX = cosY;
    const rightZ = -sinY;

    const onIce = this.vfx.hasIceBridgeAt(this.player.x, this.playerZ);
    const inShallowWater = !onIce && isWaterAt3D(this.player.x, this.playerZ);
    const speedMult = this.player.dashTimer > 0 ? SPRINT_DASH_SPEED : onIce ? 13.5 : inShallowWater ? 5.0 : BASE_WALK_SPEED;

    let moveX = rightX * ix + forwardX * -iy;
    let moveZ = rightZ * ix + forwardZ * -iy;
    if (this.player.dashTimer > 0 && Math.hypot(moveX, moveZ) < 0.15) {
      moveX = forwardX;
      moveZ = forwardZ;
    }

    this.player.vx = moveX * speedMult;
    this.player.vy = moveZ * speedMult;
    this.player.x = Math.max(
      -WORLD_HALF_METERS + 20,
      Math.min(WORLD_HALF_METERS - 20, this.player.x + this.player.vx * dt)
    );
    this.playerZ = Math.max(
      -WORLD_HALF_METERS + 20,
      Math.min(WORLD_HALF_METERS - 20, this.playerZ + this.player.vy * dt)
    );
    this.player.y = this.playerZ;
    this.player.facingX = forwardX;
    this.player.facingY = forwardZ;

    // Ground & Jump physics
    const terrainY = getTerrainHeight(this.player.x, this.playerZ);
    const floorY = onIce
      ? Math.max(terrainY, WATER_LEVEL + 0.2)
      : Math.max(terrainY, WATER_LEVEL - 0.55);

    if (!this.grounded || this.playerHeightY > floorY + 0.05) {
      this.playerVelY += GRAVITY * dt;
      this.playerHeightY += this.playerVelY * dt;
      if (this.playerHeightY <= floorY) {
        this.playerHeightY = floorY;
        this.playerVelY = 0;
        this.grounded = true;
      }
    } else {
      this.playerHeightY += (floorY - this.playerHeightY) * Math.min(1, dt * 16);
      this.grounded = true;
    }

    // Dynamic FOV kick during Star-Dash + subtle realistic head-bob while walking!
    const targetFov = this.player.dashTimer > 0 ? 77 : onIce ? 72 : 68;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 10);
      this.camera.updateProjectionMatrix();
    }

    const walkSpd = Math.hypot(this.player.vx, this.player.vy);
    const bobOffset = this.grounded && walkSpd > 0.8 ? Math.sin(this.elapsed * 9.2) * 0.055 : 0;

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      shakeX = (Math.random() - 0.5) * this.shakeIntensity;
      shakeY = (Math.random() - 0.5) * this.shakeIntensity;
    }

    this.camera.position.set(
      this.player.x + shakeX,
      this.playerHeightY + EYE_HEIGHT + bobOffset + shakeY,
      this.playerZ
    );
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  private updateHeroinesAndPet(dt: number): void {
    const camPos = this.camera.position;
    const sinY = Math.sin(this.yaw);
    const cosY = Math.cos(this.yaw);
    const forwardX = -sinY;
    const forwardZ = -cosY;
    const rightX = cosY;
    const rightZ = -sinY;

    let holdingActive = false;
    const handStart = this.camera.localToWorld(new THREE.Vector3(-0.34, -0.32, -0.52));

    this.heroines.forEach((h, idx) => {
      const rig = this.heroineRigs.get(h.id);
      if (!rig) return;

      const visible = this.partyMode === 'all' || h.id === this.activeHeroineId;
      rig.root.visible = visible;
      if (!visible) return;

      if (h.speechTimer > 0) h.speechTimer = Math.max(0, h.speechTimer - dt);
      if (h.attackCooldown > 0) h.attackCooldown = Math.max(0, h.attackCooldown - dt);

      const isActive = h.id === this.activeHeroineId;
      if (isActive) {
        this.dailyLog.companionTime[h.id] += dt;
      }

      // Compute graceful target slot around player
      let tx: number;
      let tz: number;
      if (this.ceremony?.active && this.ceremony.heroineId === h.id) {
        // Stand face-to-face right in front of you during the 4-Act Starlight Vow Ceremony!
        tx = this.player.x + forwardX * 2.8;
        tz = this.playerZ + forwardZ * 2.8;
      } else if (isActive && h.holdingHand) {
        // Walk intimately beside your left shoulder so you can glance slightly left and see her holding hands!
        tx = this.player.x - rightX * 1.15 + forwardX * 1.35;
        tz = this.playerZ - rightZ * 1.15 + forwardZ * 1.35;
        holdingActive = true;
        this.dailyLog.heldHandsSeconds += dt;
        if (Math.random() < dt * 0.45) {
          this.addBond(h.id, 1);
        }
        const handEnd = rig.root.position.clone().add(new THREE.Vector3(0, 1.02, 0));
        this.vfx.updateHandRibbon(true, handStart, handEnd, HEROINE_MAP[h.id].accentColor, this.elapsed);
      } else {
        // Keep natural scenic formation near you (never crowding your face!)
        const slotAngle = this.yaw + (isActive ? 0.6 : idx === 1 ? -0.75 : 1.35);
        const followDist = isActive ? 4.4 : 6.2 + idx * 0.8;
        const distNow = Math.hypot(h.x - this.player.x, this.heroineZ[h.id] - this.playerZ);
        if (distNow > 5.5 || distNow < 2.2) {
          tx = this.player.x - Math.sin(slotAngle) * followDist;
          tz = this.playerZ - Math.cos(slotAngle) * followDist;
        } else {
          tx = h.x;
          tz = this.heroineZ[h.id];
        }
      }

      const dx = tx - h.x;
      const dz = tz - this.heroineZ[h.id];
      const dist = Math.hypot(dx, dz);
      let moveSpd = 0;

      if (dist > 38) {
        // Catch-up warp if player fast-sprinted far down a mountain
        h.x = tx;
        this.heroineZ[h.id] = tz;
      } else if (dist > 0.35) {
        const spd = Math.min(12.5, Math.max(3.6, dist * 2.2));
        h.x += (dx / dist) * spd * dt;
        this.heroineZ[h.id] += (dz / dist) * spd * dt;
        moveSpd = spd;
        const targetYaw = Math.atan2(dx, dz);
        rig.root.rotation.y = this.lerpAngle(rig.root.rotation.y, targetYaw, dt * 8);
      } else {
        // Smoothly face the player when standing still nearby!
        const lookYaw = Math.atan2(this.player.x - h.x, this.playerZ - this.heroineZ[h.id]);
        rig.root.rotation.y = this.lerpAngle(rig.root.rotation.y, lookYaw, dt * 4.5);
      }

      h.y = this.heroineZ[h.id];
      const groundY = Math.max(WATER_LEVEL + 0.05, getTerrainHeight(h.x, this.heroineZ[h.id]));
      rig.root.position.set(h.x, groundY, this.heroineZ[h.id]);
      rig.updateVisual(this.elapsed, moveSpd, camPos, h.speechText, h.speechTimer);

      // Autonomous Heroine 3D Combat Support!
      if (h.attackCooldown <= 0 && !this.ceremony?.active) {
        const nearestEnemy = this.findNearestEnemy(rig.root.position, 28);
        if (nearestEnemy) {
          h.attackCooldown = 2.1;
          const def = HEROINE_MAP[h.id];
          const elMeta = ELEMENT_META[def.element];
          const start = rig.root.position.clone().add(new THREE.Vector3(0, 1.45, 0));
          const target = nearestEnemy.mesh.position.clone().add(new THREE.Vector3(0, 1.8, 0));
          const dir = target.sub(start).normalize();
          this.spawnProjectile3D({
            owner: 'heroine',
            heroineId: h.id,
            element: def.element,
            form: 'homing',
            origin: start,
            dir,
            speed: 26,
            damage: 24 + Math.floor(h.bondPoints * 0.2),
            color: elMeta.color,
            glowColor: elMeta.glow,
          });
        }
      }
    });

    if (!holdingActive) {
      this.vfx.updateHandRibbon(false, handStart, handStart, '#f9a8d4', this.elapsed);
    }

    // Update 3D Spirit Pet bouncing joyfully nearby
    if (this.petMesh) {
      const targetX = this.player.x + rightX * 2.4 - forwardX * 1.4;
      const targetZ = this.playerZ + rightZ * 2.4 - forwardZ * 1.4;
      const pdx = targetX - this.pet.x;
      const pdz = targetZ - this.petZ;
      const pdist = Math.hypot(pdx, pdz);
      if (pdist > 30) {
        this.pet.x = targetX;
        this.petZ = targetZ;
      } else if (pdist > 0.6) {
        const spd = Math.min(10, pdist * 2.4);
        this.pet.x += (pdx / pdist) * spd * dt;
        this.petZ += (pdz / pdist) * spd * dt;
        this.petMesh.rotation.y = Math.atan2(pdx, pdz);
      }
      this.pet.y = this.petZ;
      const py = Math.max(WATER_LEVEL + 0.1, getTerrainHeight(this.pet.x, this.petZ));
      this.petMesh.position.set(this.pet.x, py + Math.abs(Math.sin(this.elapsed * 4.5)) * 0.28, this.petZ);
    }
  }

  private spawnProjectile3D(cfg: {
    owner: Projectile3D['owner'];
    heroineId?: HeroineId;
    element: SpellElement;
    form: SpellForm;
    modifier?: SpellModifier;
    origin: THREE.Vector3;
    dir: THREE.Vector3;
    speed: number;
    damage: number;
    color: string;
    glowColor: string;
  }): void {
    const group = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(cfg.owner === 'enemy' ? 0.38 : 0.26, 10, 10),
      new THREE.MeshBasicMaterial({ color: '#ffffff' })
    );
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.vfx.glowTexture,
        color: cfg.color,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    halo.scale.set(1.65, 1.65, 1);
    group.add(core, halo);
    group.position.copy(cfg.origin);
    this.dynamicRoot.add(group);

    this.projectiles.push({
      id: `proj-${Math.random().toString(36).slice(2, 8)}`,
      owner: cfg.owner,
      heroineId: cfg.heroineId,
      element: cfg.element,
      form: cfg.form,
      modifier: cfg.modifier,
      pos: cfg.origin.clone(),
      vel: cfg.dir.clone().multiplyScalar(cfg.speed),
      radius: cfg.owner === 'enemy' ? 0.7 : 0.95,
      damage: cfg.damage,
      life: 2.3,
      maxLife: 2.3,
      color: cfg.color,
      glowColor: cfg.glowColor,
      homing: cfg.form === 'homing',
      mesh: group,
      trailTimer: 0,
      hitIds: new Set(),
    });
  }

  private spawnVortex3D(pos: THREE.Vector3, element: SpellElement, color: string): void {
    const g = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 16, 14),
      new THREE.MeshBasicMaterial({ color: '#1e103d' })
    );
    const ring1 = new THREE.Mesh(
      new THREE.TorusGeometry(2.4, 0.12, 8, 28),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending })
    );
    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(3.5, 0.08, 8, 28),
      new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending })
    );
    ring2.rotation.x = Math.PI * 0.45;
    const light = new THREE.PointLight(color, 5.2, 22, 1.5);
    g.add(core, ring1, ring2, light);
    g.position.copy(pos);
    this.dynamicRoot.add(g);

    this.vortexes.push({
      pos: pos.clone(),
      element,
      color,
      life: 3.6,
      maxLife: 3.6,
      tickTimer: 0,
      mesh: g,
    });
  }

  private updateProjectilesAndVortexes(dt: number): void {
    const playerPos = this.getPlayerWorldPos();

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;

      // Homing curvature toward nearest enemy
      if (p.homing && p.owner !== 'enemy') {
        const target = this.findNearestEnemy(p.pos, 32);
        if (target) {
          const desired = target.mesh.position
            .clone()
            .add(new THREE.Vector3(0, target.data.kind === 'eclipse_boss' ? 6.5 : 1.6, 0))
            .sub(p.pos)
            .normalize();
          const spd = p.vel.length();
          p.vel.lerp(desired.multiplyScalar(spd), Math.min(1, dt * 6.5));
        }
      }

      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);

      // Trail bloom sparks
      p.trailTimer += dt;
      if (p.trailTimer > 0.045) {
        p.trailTimer = 0;
        this.vfx.spawnBurst(p.pos, p.color, 1, 1.2, 0.36, 0);
      }

      let destroy = p.life <= 0;

      // Terrain / Water impact check!
      const gh = getTerrainHeight(p.pos.x, p.pos.z);
      const hitWater = p.pos.y <= WATER_LEVEL + 0.2 && isWaterAt3D(p.pos.x, p.pos.z);
      const hitGround = p.pos.y <= gh + 0.15;
      if (hitWater || hitGround) {
        destroy = true;
        const hitPt = p.pos.clone();
        hitPt.y = Math.max(WATER_LEVEL + 0.1, gh + 0.15);
        this.vfx.spawnBurst(hitPt, p.color, 12, 6, 0.55, 2.6);
        this.vfx.spawnFlashLight(hitPt, p.glowColor, 3.8, 0.25);
        if (p.owner !== 'enemy') {
          this.interactEnvironmentAt(hitPt, p.element);
          this.harvestNodesInRadius(hitPt, 4.5, p.damage);
        }
      }

      // Entity collision check
      if (!destroy) {
        if (p.owner === 'enemy') {
          if (p.pos.distanceTo(playerPos) < 1.35 && this.player.invulnTimer <= 0) {
            destroy = true;
            this.player.hp = Math.max(10, this.player.hp - p.damage);
            this.player.invulnTimer = 0.45;
            this.triggerScreenShake(0.18, 0.09);
            this.vfx.spawnBurst(p.pos, '#fb7185', 14, 6, 0.6, 2);
          }
        } else {
          // Check enemies
          for (const e of this.enemies) {
            if (e.data.hp <= 0 || p.hitIds.has(e.data.id)) continue;
            const eCenter = e.mesh.position
              .clone()
              .add(new THREE.Vector3(0, e.data.kind === 'eclipse_boss' ? 6.5 : 1.6, 0));
            if (p.pos.distanceTo(eCenter) < e.data.radius + p.radius + 0.6) {
              p.hitIds.add(e.data.id);
              this.hitEnemy(e, p.damage, p.element, p.modifier);
              if (p.modifier === 'echo') {
                this.echoBlasts.push({
                  pos: eCenter.clone(),
                  color: p.glowColor,
                  element: p.element,
                  damage: Math.round(p.damage * 0.7),
                  delay: 0.42,
                });
              }
              destroy = true;
              break;
            }
          }

          // Check resource nodes directly
          if (!destroy) {
            for (const n of this.nodes) {
              if (n.data.respawnTimer > 0) continue;
              if (p.pos.distanceTo(n.mesh.position.clone().add(new THREE.Vector3(0, 1.0, 0))) < 2.2) {
                this.damageNode(n, p.damage);
                destroy = true;
                break;
              }
            }
          }

          // Check ancient pillars
          if (!destroy) {
            for (const pil of this.pillars) {
              if (pil.data.lit) continue;
              if (p.pos.distanceTo(pil.mesh.position.clone().add(new THREE.Vector3(0, 3.6, 0))) < 2.6) {
                this.ignitePillar(pil);
                destroy = true;
                break;
              }
            }
          }
        }
      }

      if (destroy) {
        this.dynamicRoot.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    // Update active 3D Gravity/Elemental Vortexes
    for (let i = this.vortexes.length - 1; i >= 0; i--) {
      const v = this.vortexes[i];
      v.life -= dt;
      v.tickTimer += dt;
      v.mesh.rotation.y += dt * 4.5;
      v.mesh.rotation.z += dt * 1.8;
      if (v.tickTimer >= 0.42) {
        v.tickTimer = 0;
        this.vfx.spawnBurst(v.pos, v.color, 6, 4.5, 0.5, -0.5);
        for (const e of this.enemies) {
          if (e.data.hp <= 0) continue;
          const dist = e.mesh.position.distanceTo(v.pos);
          if (dist < 16) {
            // Pull non-boss enemies smoothly toward singularity!
            if (e.data.kind !== 'eclipse_boss' && dist > 1.8) {
              const pull = v.pos.clone().sub(e.mesh.position).normalize();
              e.data.x += pull.x * 2.4;
              e.z += pull.z * 2.4;
            }
            this.hitEnemy(e, 18, v.element);
          }
        }
      }
      if (v.life <= 0) {
        this.vfx.spawnShockwave(v.pos, v.color, 13, 0.45);
        this.dynamicRoot.remove(v.mesh);
        this.vortexes.splice(i, 1);
      }
    }

    // Update delayed Echo Blasts
    for (let i = this.echoBlasts.length - 1; i >= 0; i--) {
      const eb = this.echoBlasts[i];
      eb.delay -= dt;
      if (eb.delay <= 0) {
        this.vfx.spawnShockwave(eb.pos, eb.color, 10, 0.45);
        this.vfx.spawnBurst(eb.pos, eb.color, 18, 7.5, 0.72, 2.0);
        this.vfx.spawnFlashLight(eb.pos, eb.color, 5.5, 0.35);
        audioEngine.playReaction(0);
        this.damageEnemiesInRadius(eb.pos, 10, eb.damage, eb.element);
        this.echoBlasts.splice(i, 1);
      }
    }
  }

  private interactEnvironmentAt(pos: THREE.Vector3, element: SpellElement): void {
    // Check nearby ancient lantern pillars to ignite!
    for (const pil of this.pillars) {
      if (!pil.data.lit && pil.mesh.position.distanceTo(pos) < 8.5) {
        this.ignitePillar(pil);
      }
    }

    // Ice Bridge creation on lakes & rivers!
    const onWater = isWaterAt3D(pos.x, pos.z);
    const gx = Math.round(pos.x / 5.5);
    const gz = Math.round(pos.z / 5.5);
    const cellKey = `${gx},${gz}`;

    if (element === 'ice' && onWater) {
      this.vfx.spawnIceBridgeSlab(cellKey, gx * 5.5, gz * 5.5, WATER_LEVEL);
      this.vfx.spawnShockwave(new THREE.Vector3(gx * 5.5, WATER_LEVEL + 0.15, gz * 5.5), '#5ce1ff', 6.5, 0.4);
      if (!this.dailyLog.frozeIceBridge) {
        this.dailyLog.frozeIceBridge = true;
        this.addBond(this.activeHeroineId, 5);
        const hDef = HEROINE_MAP[this.activeHeroineId];
        this.speakHeroine(this.activeHeroineId, randomPick(hDef.ambientLines.iceBridge), 'happy');
        this.showToast('❄️ 湖面凝结发光3D冰桥！可以直接走上去高速滑行！');
      }
    }

    // Feed Codex's decoupled EnvironmentSystem for cross-element reactions (steam-screen / frost-electric-loop / ember-spread)!
    let snap: EnvironmentSnapshot = this.coreCellSnapshots.get(cellKey) ?? {
      id: cellKey,
      states: [{ state: onWater ? 'wet' : 'flammable', expiresAt: null }],
    };
    const res = this.envSystem.applyElement(snap, toCoreElement(element), this.elapsed);
    this.coreCellSnapshots.set(cellKey, res.target);
  }

  private ignitePillar(pil: PillarInstance3D): void {
    if (pil.data.lit) return;
    pil.data.lit = true;
    this.updatePillarVisual(pil);
    const topPos = pil.mesh.position.clone().add(new THREE.Vector3(0, 4.1, 0));
    this.vfx.spawnMagicCircle(pil.mesh.position.clone().add(new THREE.Vector3(0, 0.16, 0)), '#fde68a', 5.0, 1.8, true);
    this.vfx.spawnShockwave(topPos, '#fde68a', 11, 0.55);
    this.vfx.spawnBurst(topPos, '#fde68a', 24, 8, 0.78, 1.4);
    this.vfx.spawnSkyLantern(topPos, '#fde68a');
    audioEngine.playReaction(0);
    this.inventory.starlight_shard += 1;

    // Advance Codex's world event chain!
    const adv = advanceWorldEvent(CODEX_WORLD_EVENTS[0], this.lanternEventState, 'ignite-lantern');
    this.lanternEventState = adv.state;
    if (adv.dialogueKey && CODEX_DIALOGUE_TEXT[adv.dialogueKey]) {
      this.speakHeroine('liyue', CODEX_DIALOGUE_TEXT[adv.dialogueKey], 'happy');
    }
    this.dailyLog.litPillars = true;
    this.addBond(this.activeHeroineId, 6);
    this.showToast('🏮 古星灯柱已点亮！获得 ✨ 星穹碎片 ×1');
  }

  private updatePillarVisual(pil: PillarInstance3D): void {
    const brazier = pil.mesh.getObjectByName('brazier') as THREE.Mesh | undefined;
    if (brazier) {
      (brazier.material as THREE.MeshBasicMaterial).color.set(pil.data.lit ? '#fde68a' : '#475569');
    }
    const light = pil.mesh.getObjectByName('light') as THREE.PointLight | undefined;
    if (light) {
      light.intensity = pil.data.lit ? 4.2 : 0;
    }
  }

  private hitEnemy(
    e: EnemyInstance3D,
    baseDamage: number,
    element: SpellElement,
    modifier?: SpellModifier
  ): void {
    if (e.data.hp <= 0) return;

    const ePos = e.mesh.position.clone().add(new THREE.Vector3(0, e.data.kind === 'eclipse_boss' ? 6.5 : 1.6, 0));
    let totalDamage = baseDamage;
    let isReaction = false;

    const reaction = resolveElementalReaction(e.data.statusElement, element);
    if (reaction) {
      isReaction = true;
      totalDamage += reaction.bonusDamage;
      e.data.statusElement = null;
      e.data.statusTimer = 0;
      this.vfx.spawnMagicCircle(e.mesh.position.clone().add(new THREE.Vector3(0, 0.16, 0)), reaction.color, 6.2, 1.1, true);
      this.vfx.spawnShockwave(ePos, reaction.color, 13, 0.5);
      this.vfx.spawnBurst(ePos, reaction.color, 28, 11, 0.85, 2.0);
      this.vfx.spawnFlashLight(ePos, reaction.color, 7.5, 0.45);
      audioEngine.playReaction(0);
      this.showToast(`${reaction.title} 造成 ${totalDamage} 爆发伤害！`);
    } else {
      e.data.statusElement = element;
      e.data.statusTimer = 6.0;
      this.vfx.spawnBurst(ePos, ELEMENT_META[element].color, 12, 6, 0.55, 2.4);
      audioEngine.playLayeredHit(element, false, 0);
    }

    e.data.hp = Math.max(0, e.data.hp - totalDamage);
    e.data.hitFlash = 0.22;
    this.player.bondCharge = Math.min(100, this.player.bondCharge + (modifier === 'siphon' ? 12 : 6));

    if (modifier === 'siphon') {
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + 8);
    }

    // Chain 3D jagged lightning to nearby enemies!
    if (modifier === 'chain') {
      let chains = 0;
      for (const other of this.enemies) {
        if (other === e || other.data.hp <= 0 || chains >= 2) continue;
        const oPos = other.mesh.position.clone().add(new THREE.Vector3(0, 1.8, 0));
        if (oPos.distanceTo(ePos) < 18) {
          chains += 1;
          this.vfx.spawnLightning3D(ePos, oPos, ELEMENT_META[element].color, 0.28);
          other.data.hp = Math.max(0, other.data.hp - Math.round(baseDamage * 0.55));
          if (other.data.hp <= 0) this.onEnemyDefeated(other);
        }
      }
    }

    // Eclipse Boss Codex Phase & Nightliuli Intervention check!
    if (e.data.kind === 'eclipse_boss' && e.data.hp > 0) {
      const hpRatio = e.data.hp / e.data.maxHp;
      const bossRuntime = {
        hpRatio,
        nightliuliMemorySeen: this.traces.some((t) => t.data.collected) || this.unlockedWorldMemories.size > 0,
        interventionUsed: this.bossInterventionTriggered,
      };
      const phase = getBossPhase(bossRuntime);
      e.data.bossStage =
        phase.id === 'awakening' ? 1 : phase.id === 'eclipse' ? 2 : phase.id === 'collapse' ? 3 : 4;

      if (canTriggerNightliuliIntervention(bossRuntime)) {
        this.bossInterventionTriggered = true;
        e.data.yeliuliAssisted = true;
        e.data.hp = Math.max(1, e.data.hp - 220);
        this.vfx.spawnMeteorStrike(e.mesh.position.clone(), '#c084fc');
        this.vfx.spawnLightning3D(ePos.clone().add(new THREE.Vector3(0, 32, 0)), ePos, '#a855f7', 0.65);
        this.vfx.spawnShockwave(ePos, '#c084fc', 24, 0.7);
        this.vfx.spawnBurst(ePos, '#c084fc', 42, 14, 1.0, 1.5);
        audioEngine.playHeroineMotif('yeliuli', 'full');
        this.showToast('🪶 夜琉璃黑羽天降助阵！「别死了，我还等着看你们的星海誓约呢。」');
      }
    }

    if (e.data.hp <= 0) {
      this.onEnemyDefeated(e);
    } else if (isReaction) {
      this.triggerScreenShake(0.16, 0.07);
    }
  }

  private onEnemyDefeated(e: EnemyInstance3D): void {
    const pos = e.mesh.position.clone().add(new THREE.Vector3(0, 2.0, 0));
    e.mesh.visible = false;
    this.vfx.spawnShockwave(pos, e.data.color, e.data.kind === 'eclipse_boss' ? 30 : 10, 0.65);
    this.vfx.spawnBurst(pos, e.data.color, e.data.kind === 'eclipse_boss' ? 54 : 24, 11, 0.85, 2.0);
    this.vfx.spawnFlashLight(pos, e.data.color, 8, 0.6);

    const xpGain = e.data.kind === 'eclipse_boss' ? 180 : 34;
    this.player.xp += xpGain;
    if (this.player.xp >= this.player.xpToNext) {
      this.player.xp -= this.player.xpToNext;
      this.player.level += 1;
      this.player.xpToNext = Math.round(this.player.xpToNext * 1.35);
      this.player.maxHp += 20;
      this.player.hp = this.player.maxHp;
      this.player.maxMp += 15;
      this.player.mp = this.player.maxMp;
      this.showToast(`🎉 升级至 Lv.${this.player.level}！生命与魔力上限全面提升！`);
    }

    if (e.data.kind === 'eclipse_boss') {
      this.defeatedBosses += 1;
      this.dailyLog.defeatedBoss = true;
      this.inventory.starlight_shard += 6;
      this.inventory.ember_core += 6;
      this.addBond(this.activeHeroineId, 18);
      audioEngine.playFirework(0);
      this.showToast('🏆 击败 13m 星蚀巨像！掉落大量 ✨ 星穹碎片与炽焰核心！');
    } else {
      this.inventory.crystal += 2;
      this.inventory.ember_core += 1;
      this.addBond(this.activeHeroineId, 2);
    }

    // Respawn enemy smoothly after 35s so the open world always stays rich
    window.setTimeout(() => {
      e.data.hp = e.data.maxHp;
      e.data.x = e.data.homeX;
      e.z = e.homeZ;
      e.data.y = e.homeZ;
      e.mesh.position.set(e.data.x, getTerrainHeight(e.data.x, e.z), e.z);
      e.mesh.visible = true;
    }, 35000);
  }

  private updateEnemies(dt: number): void {
    const playerPos = this.getPlayerWorldPos();

    for (const e of this.enemies) {
      if (e.data.hp <= 0) continue;

      if (e.data.statusTimer > 0) {
        e.data.statusTimer -= dt;
        if (e.data.statusTimer <= 0) e.data.statusElement = null;
      }

      const dist = Math.hypot(this.player.x - e.data.x, this.playerZ - e.z);
      const isBoss = e.data.kind === 'eclipse_boss';

      // Animate floating rings / bobbing
      if (isBoss) {
        const r1 = e.mesh.getObjectByName('ring1');
        const r2 = e.mesh.getObjectByName('ring2');
        if (r1) r1.rotation.z = this.elapsed * 0.85;
        if (r2) r2.rotation.y = -this.elapsed * 1.1;
      }

      // Only simulate AI when within 120m of player (blazing fast for 100 km² map!)
      if (dist > 120) continue;

      const aggroRange = isBoss ? 68 : 32;
      if (dist < aggroRange && dist > (isBoss ? 12 : 4.2)) {
        const dx = this.player.x - e.data.x;
        const dz = this.playerZ - e.z;
        e.data.x += (dx / dist) * e.data.speed * dt;
        e.z += (dz / dist) * e.data.speed * dt;
        e.data.y = e.z;
      }

      const gy = getTerrainHeight(e.data.x, e.z);
      const bob = isBoss ? Math.sin(this.elapsed * 1.6) * 0.45 : Math.sin(this.elapsed * 3.2 + e.data.phase) * 0.22;
      e.mesh.position.set(e.data.x, gy + bob, e.z);
      e.mesh.lookAt(this.player.x, gy + bob, this.playerZ);

      // Ranged attacks
      if (dist < (isBoss ? 56 : 24)) {
        e.data.attackTimer -= dt;
        if (e.data.attackTimer <= 0) {
          if (isBoss) {
            const avail = getAvailableBossAttacks({
              hpRatio: e.data.hp / e.data.maxHp,
              nightliuliMemorySeen: this.traces.some((t) => t.data.collected),
              interventionUsed: this.bossInterventionTriggered,
            });
            e.data.attackTimer = avail.includes('starfall-overload') ? 1.8 : 2.6;
            const origin = e.mesh.position.clone().add(new THREE.Vector3(0, 7.2, 0));
            const dir = playerPos.clone().sub(origin).normalize();
            // Boss launches 3-way eclipse orbs!
            for (const ang of [-0.14, 0, 0.14]) {
              this.spawnProjectile3D({
                owner: 'enemy',
                element: 'gravity',
                form: 'bolt',
                origin,
                dir: dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ang),
                speed: 22,
                damage: e.data.damage,
                color: '#ff4d8d',
                glowColor: '#a855f7',
              });
            }
          } else {
            e.data.attackTimer = 2.9;
            const origin = e.mesh.position.clone().add(new THREE.Vector3(0, 1.6, 0));
            const dir = playerPos.clone().sub(origin).normalize();
            this.spawnProjectile3D({
              owner: 'enemy',
              element: 'arcane',
              form: 'bolt',
              origin,
              dir,
              speed: 17,
              damage: e.data.damage,
              color: e.data.color,
              glowColor: e.data.glowColor,
            });
          }
        }
      }
    }
  }

  private updateWorldObjects(dt: number): void {
    // Animate placed buildings (spinning crystals, crackling campfire flames, turret defense!)
    for (const b of this.buildings) {
      const spin = b.mesh.getObjectByName('spin');
      if (spin) {
        spin.rotation.y += dt * 1.6;
      }
      const flame = b.mesh.getObjectByName('flame');
      if (flame) {
        const s = 0.88 + Math.sin(this.elapsed * 14 + b.data.x) * 0.16;
        flame.scale.set(s, 0.9 + Math.cos(this.elapsed * 11) * 0.18, s);
      }
      if (b.data.type === 'turret') {
        b.data.cooldown = Math.max(0, (b.data.cooldown || 0) - dt);
        if (b.data.cooldown <= 0) {
          const target = this.findNearestEnemy(b.mesh.position, 28);
          if (target) {
            b.data.cooldown = 1.6;
            const start = b.mesh.position.clone().add(new THREE.Vector3(0, 2.5, 0));
            const end = target.mesh.position.clone().add(new THREE.Vector3(0, 1.8, 0));
            this.vfx.spawnLightning3D(start, end, '#a78bfa', 0.25);
            this.hitEnemy(target, 28, 'lightning');
          }
        }
      }
    }

    // Rotate & auto-pickup nearby Night Traces
    for (const tr of this.traces) {
      if (tr.data.collected) continue;
      tr.mesh.rotation.y += dt * 1.4;
      tr.mesh.position.y = getTerrainHeight(tr.data.x, tr.z) + Math.sin(this.elapsed * 2.5) * 0.2;
      if (Math.hypot(tr.data.x - this.player.x, tr.z - this.playerZ) < 2.8) {
        this.collectNightTrace(tr);
      }
    }

    // Animate & respawn Resource Nodes
    for (const n of this.nodes) {
      if (n.data.respawnTimer > 0) {
        n.data.respawnTimer -= dt;
        if (n.data.respawnTimer <= 0) {
          n.data.hp = n.data.maxHp;
          n.mesh.visible = true;
        }
      } else {
        n.mesh.rotation.y += dt * 1.1;
      }
    }
  }

  private collectNightTrace(tr: TraceInstance3D): void {
    if (tr.data.collected) return;
    tr.data.collected = true;
    tr.mesh.visible = false;
    this.inventory.starlight_shard += 2;
    this.vfx.spawnMagicCircle(tr.mesh.position.clone().add(new THREE.Vector3(0, 0.16, 0)), '#c084fc', 4.0, 1.3, true);
    this.vfx.spawnBurst(tr.mesh.position.clone().add(new THREE.Vector3(0, 1.2, 0)), '#c084fc', 24, 7, 0.7, 1.2);
    audioEngine.playHeroineMotif('yeliuli', 'fragment');

    const adv = advanceWorldEvent(CODEX_WORLD_EVENTS[1], this.featherEventState, 'collect-black-feather');
    this.featherEventState = adv.state;
    if (adv.emittedMemoryId) {
      this.unlockedWorldMemories.add(adv.emittedMemoryId);
    }
    this.callbacks.onOpenTraceModal(tr.data);
    this.emitHudSnapshot();
  }

  private harvestNodesInRadius(pos: THREE.Vector3, radius: number, dmg: number): void {
    for (const n of this.nodes) {
      if (n.data.respawnTimer > 0) continue;
      if (n.mesh.position.distanceTo(pos) <= radius) {
        this.damageNode(n, dmg);
      }
    }
  }

  private damageNode(n: NodeInstance3D, dmg: number): void {
    if (n.data.respawnTimer > 0) return;
    n.data.hp -= dmg;
    const pos = n.mesh.position.clone().add(new THREE.Vector3(0, 1.0, 0));
    const meta = RESOURCE_META[n.data.resource];
    this.vfx.spawnBurst(pos, meta.color, 10, 5, 0.5, 2.2);
    audioEngine.playHarvest(0);
    if (n.data.hp <= 0) {
      n.data.respawnTimer = 28;
      n.mesh.visible = false;
      this.inventory[n.data.resource] += 3;
      this.showToast(`✨ 采集到 ${meta.icon}${meta.name} ×3`);
    }
  }

  private updateCeremony(dt: number): void {
    if (!this.ceremony?.active) return;
    this.ceremonyElapsed += dt;
    const h = this.getHeroine(this.ceremony.heroineId);
    const def = HEROINE_MAP[h.id];
    const pPos = this.getPlayerWorldPos();

    if (this.ceremonyElapsed < 4) {
      this.ceremony.act = 1;
      this.ceremony.caption = `夜幕垂落，金粉极光铺满百公里苍穹——${def.name}在你身前轻轻握住了你的双手。`;
    } else if (this.ceremonyElapsed < 8) {
      this.ceremony.act = 2;
      this.ceremony.caption = `漫山星灯升空化作银河，与你们共同建造的每一盏灯火遥相呼应……`;
      if (this.ceremonyElapsed >= this.nextLanternAt) {
        this.nextLanternAt = this.ceremonyElapsed + 0.32;
        const ang = Math.random() * Math.PI * 2;
        const dist = 5 + Math.random() * 14;
        const lx = pPos.x + Math.cos(ang) * dist;
        const lz = pPos.z + Math.sin(ang) * dist;
        this.vfx.spawnSkyLantern(
          new THREE.Vector3(lx, getTerrainHeight(lx, lz) + 1.2, lz),
          Math.random() > 0.5 ? '#fde68a' : def.accentColor
        );
      }
    } else if (this.ceremonyElapsed < 12.5) {
      this.ceremony.act = 3;
      this.ceremony.caption = `「${def.vowWishLine}」`;
      if (this.ceremonyElapsed >= this.nextFireworkAt) {
        this.nextFireworkAt = this.ceremonyElapsed + 0.72;
        const forward = new THREE.Vector3();
        this.camera.getWorldDirection(forward);
        const fwPos = pPos
          .clone()
          .addScaledVector(forward, 18 + Math.random() * 14)
          .add(new THREE.Vector3((Math.random() - 0.5) * 18, 9 + Math.random() * 8, (Math.random() - 0.5) * 12));
        const col = randomPick([def.accentColor, '#fde68a', '#67e8f9', '#f472b6']);
        this.vfx.spawnBurst(fwPos, col, 36, 13, 1.0, 2.2);
        this.vfx.spawnFlashLight(fwPos, col, 10, 0.55);
        audioEngine.playFirework((Math.random() - 0.5) * 1.4);
      }
    } else if (this.ceremonyElapsed < 16) {
      this.ceremony.act = 4;
      this.ceremony.caption = `💍 星海誓约缔结成功！你与${def.name}成为永恒伴侣，可前往星海契约榜铭刻誓言！`;
    } else {
      h.vowed = true;
      this.addBond(h.id, 30);
      this.ceremony = null;
      this.showToast(`💍 你与${def.name}完成了星海誓约仪式！极光将永为你俩绽放！`);
      this.emitHudSnapshot();
      return;
    }
    this.ceremony.progress = Math.min(1, this.ceremonyElapsed / 16);
  }

  private updateCrosshairTarget(): void {
    const origin = this.camera.position;
    const forward = new THREE.Vector3();
    this.camera.getWorldDirection(forward).normalize();

    let bestLabel: string | null = null;
    let bestScore = 0.965; // ~15 deg cone around center crosshair

    const testCandidate = (pos: THREE.Vector3, maxDist: number, label: string) => {
      const to = pos.clone().sub(origin);
      const dist = to.length();
      if (dist < 0.8 || dist > maxDist) return;
      const dot = to.divideScalar(dist).dot(forward);
      if (dot > bestScore) {
        bestScore = dot;
        bestLabel = `${label} · ${Math.round(dist)}m`;
      }
    };

    for (const h of this.heroines) {
      const rig = this.heroineRigs.get(h.id);
      if (!rig || !rig.root.visible) continue;
      const def = HEROINE_MAP[h.id];
      testCandidate(rig.root.position.clone().add(new THREE.Vector3(0, 1.45, 0)), 22, `${def.name} · ${def.title}`);
    }
    for (const e of this.enemies) {
      if (e.data.hp <= 0) continue;
      const pct = Math.ceil((e.data.hp / e.data.maxHp) * 100);
      testCandidate(
        e.mesh.position.clone().add(new THREE.Vector3(0, e.data.kind === 'eclipse_boss' ? 6.5 : 1.6, 0)),
        e.data.kind === 'eclipse_boss' ? 110 : 48,
        `${e.data.name} (${pct}%)`
      );
    }
    for (const pil of this.pillars) {
      if (pil.data.lit) continue;
      testCandidate(pil.mesh.position.clone().add(new THREE.Vector3(0, 3.6, 0)), 32, '🏮 古代星灯柱 · 施法点亮');
    }
    for (const tr of this.traces) {
      if (tr.data.collected) continue;
      testCandidate(tr.mesh.position.clone().add(new THREE.Vector3(0, 1.3, 0)), 24, `🪶 ${tr.data.title}`);
    }
    for (const n of this.nodes) {
      if (n.data.respawnTimer > 0) continue;
      const meta = RESOURCE_META[n.data.resource];
      testCandidate(n.mesh.position.clone().add(new THREE.Vector3(0, 1.0, 0)), 22, `${meta.icon} ${meta.name}`);
    }
    for (const b of this.buildings) {
      testCandidate(b.mesh.position.clone().add(new THREE.Vector3(0, 1.8, 0)), 18, `${BUILDINGS[b.data.type].icon} ${BUILDINGS[b.data.type].name}`);
    }

    this.crosshairTarget = bestLabel;
  }

  private render(): void {
    this.renderer?.render(this.scene, this.camera);
  }

  // ==================== Helpers ====================

  private addBuildingInternal(type: BuildingId, x: number, z: number, _animate: boolean): void {
    const mesh = buildStructure3D(type, false);
    mesh.position.set(x, getTerrainHeight(x, z), z);
    this.dynamicRoot.add(mesh);
    const data: PlacedBuilding = {
      id: `b-${Math.random().toString(36).slice(2, 8)}`,
      type,
      tx: Math.round(x),
      ty: Math.round(z),
      x,
      y: z,
      placedAt: this.elapsed,
      cooldown: 0,
    };
    this.buildings.push({ data, z, mesh });
  }

  private syncBuildPreviewMesh(): void {
    if (!this.buildMode) {
      if (this.buildPreviewGroup) this.buildPreviewGroup.visible = false;
      return;
    }
    if (this.buildPreviewType !== this.selectedBuilding || !this.buildPreviewGroup) {
      if (this.buildPreviewGroup) {
        this.dynamicRoot.remove(this.buildPreviewGroup);
      }
      this.buildPreviewGroup = buildStructure3D(this.selectedBuilding, true);
      this.buildPreviewType = this.selectedBuilding;
      this.dynamicRoot.add(this.buildPreviewGroup);
    }
    this.buildPreviewGroup.visible = true;
  }

  private getBuildPreviewCoords(): { x: number; z: number } {
    const dist = 7.5;
    return {
      x: this.player.x - Math.sin(this.yaw) * dist,
      z: this.playerZ - Math.cos(this.yaw) * dist,
    };
  }

  private getPlayerWorldPos(): THREE.Vector3 {
    return new THREE.Vector3(this.player.x, this.playerHeightY + EYE_HEIGHT, this.playerZ);
  }

  private getStaffTipWorldPos(): THREE.Vector3 {
    return this.camera.localToWorld(new THREE.Vector3(0.28, -0.04, -0.75));
  }

  private getHeroine(id: HeroineId): HeroineState {
    return this.heroines.find((h) => h.id === id) || this.heroines[0];
  }

  private addBond(id: HeroineId, delta: number): void {
    const h = this.getHeroine(id);
    h.bondPoints = Math.min(300, h.bondPoints + delta);
    h.stage = computeRelationshipStage(h.bondPoints, h.jealousy, h.vowed);
  }

  private speakHeroine(id: HeroineId, text: string, mood: HeroineState['mood']): void {
    const h = this.getHeroine(id);
    h.speechText = text;
    h.speechTimer = 5.5;
    h.mood = mood;
  }

  private findNearestEnemy(from: THREE.Vector3, maxRange: number): EnemyInstance3D | null {
    let best: EnemyInstance3D | null = null;
    let bestD = maxRange;
    for (const e of this.enemies) {
      if (e.data.hp <= 0) continue;
      const d = e.mesh.position.distanceTo(from);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private damageEnemiesInRadius(
    center: THREE.Vector3,
    radius: number,
    damage: number,
    element: SpellElement,
    modifier?: SpellModifier
  ): void {
    for (const e of this.enemies) {
      if (e.data.hp <= 0) continue;
      if (e.mesh.position.distanceTo(center) <= radius + e.data.radius) {
        this.hitEnemy(e, damage, element, modifier);
      }
    }
  }

  private getActiveBossNearby(): EnemyInstance3D | null {
    for (const e of this.enemies) {
      if (e.data.kind === 'eclipse_boss' && e.data.hp > 0) {
        if (Math.hypot(e.data.x - this.player.x, e.z - this.playerZ) < 120) {
          return e;
        }
      }
    }
    return null;
  }

  private isNightNow(): boolean {
    return this.timeOfDay >= 0.78 || this.timeOfDay < 0.22;
  }

  private computeAuroraTier(): 'cold_blue' | 'romance_pink' | 'vow_gold' {
    if (this.heroines.some((h) => h.vowed)) return 'vow_gold';
    if (this.heroines.some((h) => h.bondPoints >= 90)) return 'romance_pink';
    return 'cold_blue';
  }

  private triggerScreenShake(duration: number, intensity: number): void {
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  private lerpAngle(a: number, b: number, t: number): number {
    let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * Math.min(1, t);
  }

  private computeContextAction(): ContextAction {
    if (this.buildMode) {
      return {
        type: 'build_confirm',
        label: '放置',
        sublabel: BUILDINGS[this.selectedBuilding].name,
        icon: '🏗️',
        accent: '#fde68a',
      };
    }

    // Check nearby traces
    for (const tr of this.traces) {
      if (!tr.data.collected && Math.hypot(tr.data.x - this.player.x, tr.z - this.playerZ) < 7) {
        return {
          type: 'trace',
          label: '残响',
          sublabel: tr.data.title,
          icon: '🪶',
          accent: '#c084fc',
          targetId: tr.data.id,
        };
      }
    }

    // Check nearby interactive buildings
    for (const b of this.buildings) {
      const dist = Math.hypot(b.data.x - this.player.x, b.z - this.playerZ);
      if (b.data.type === 'vow_altar' && dist < 8) {
        return { type: 'vow_ceremony', label: '誓约', sublabel: '星海誓约仪式', icon: '💍', accent: '#fde68a' };
      }
      if (b.data.type === 'hot_spring' && dist < 7.5) {
        return { type: 'hotspring_date', label: '温泉', sublabel: '温泉密语', icon: '♨️', accent: '#f9a8d4' };
      }
      if (b.data.type === 'campfire' && dist < 6.5) {
        return { type: 'campfire_talk', label: '夜谈', sublabel: '营火夜谈', icon: '🔥', accent: '#fb923c' };
      }
      if (b.data.type === 'warp_obelisk' && dist < 7) {
        return { type: 'warp', label: '跃迁', sublabel: '星门传送', icon: '🌀', accent: '#38bdf8' };
      }
    }

    const h = this.getHeroine(this.activeHeroineId);
    const hDef = HEROINE_MAP[h.id];
    return {
      type: 'handhold',
      label: h.holdingHand ? '松手' : '牵手',
      sublabel: hDef.name,
      icon: h.holdingHand ? '💗' : '🤝',
      accent: hDef.accentColor,
    };
  }

  private emitHudSnapshot(): void {
    const heroinesSnap = {} as HudSnapshot['heroines'];
    for (const h of this.heroines) {
      const def = HEROINE_MAP[h.id];
      const nextChap = def.chapters.find((c) => !h.completedChapters.includes(c.id)) || null;
      const hasNew = Boolean(nextChap && (h.bondPoints >= nextChap.requiredBond || this.sandboxMode));
      heroinesSnap[h.id] = {
        bondPoints: Math.floor(h.bondPoints),
        stage: h.stage,
        jealousy: Math.floor(h.jealousy),
        completedChapters: [...h.completedChapters],
        vowed: h.vowed,
        memoriesUnlocked: [...h.memoriesUnlocked],
        hasNewChapter: hasNew,
        nextChapterId: nextChap ? nextChap.id : null,
        mood: h.mood,
        hasFavoriteHomeSpot: h.hasFavoriteHomeSpot,
        dailyBuff: h.dailyBuff,
      };
    }

    // Compass heading in degrees: 0 = N (-Z), 90 = E (+X), 180 = S (+Z), 270 = W (-X)
    const headingDeg = ((Math.round((-this.yaw * 180) / Math.PI) % 360) + 360) % 360;
    const biome = getBiomeAt3D(this.player.x, this.playerZ);

    const landmarks = WORLD_LANDMARKS.map((lm) => {
      const dx = lm.x - this.player.x;
      const dz = lm.z - this.playerZ;
      const distMeters = Math.round(Math.hypot(dx, dz));
      const bearingDeg = ((Math.round((Math.atan2(dx, -dz) * 180) / Math.PI) % 360) + 360) % 360;
      return {
        id: lm.id,
        name: lm.name,
        subtitle: lm.subtitle,
        distMeters,
        bearingDeg,
      };
    });

    const activeBoss = this.getActiveBossNearby();
    const activeH = this.getHeroine(this.activeHeroineId);

    this.callbacks.onHudUpdate({
      player: {
        name: this.player.name,
        hp: Math.round(this.player.hp),
        maxHp: this.player.maxHp,
        mp: Math.round(this.player.mp),
        maxMp: this.player.maxMp,
        level: this.player.level,
        xp: Math.round(this.player.xp),
        xpToNext: this.player.xpToNext,
        bondCharge: Math.round(this.player.bondCharge),
        biome,
        x: Math.round(this.player.x),
        y: Math.round(this.playerZ),
        z: Math.round(this.playerZ),
        yaw: this.yaw,
        headingDeg,
        elevation: Math.round(this.playerHeightY),
        crosshairTarget: this.crosshairTarget,
        activeTeaBuff: this.player.activeTeaBuff?.label || null,
      },
      landmarks,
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
      warpCount: this.buildings.filter((b) => b.data.type === 'warp_obelisk').length,
      pillarsLitCount: this.pillars.filter((p) => p.data.lit).length,
      pillarsTotalCount: this.pillars.length,
      nightTracesFound: this.traces.filter((t) => t.data.collected).length,
      nightTracesTotal: this.traces.length,
      defeatedBosses: this.defeatedBosses,
      activeHeroineId: this.activeHeroineId,
      partyMode: this.partyMode,
      holdingHand: activeH.holdingHand,
      activePetId: this.pet.id,
      heroines: heroinesSnap,
      contextAction: this.computeContextAction(),
      bossHud: activeBoss
        ? {
            name: activeBoss.data.name,
            hpRatio: Math.max(0, activeBoss.data.hp / activeBoss.data.maxHp),
            stage: activeBoss.data.bossStage || 1,
          }
        : null,
      ceremony: this.ceremony ? { ...this.ceremony } : null,
      toast: this.toast,
    });
  }
}
