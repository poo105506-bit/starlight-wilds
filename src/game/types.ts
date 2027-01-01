export type BiomeId = 'glade' | 'sakura' | 'crystal' | 'ember';

export type ResourceId =
  | 'starwood'
  | 'crystal'
  | 'sakura_petal'
  | 'ember_core'
  | 'starlight_shard'
  | 'star_dew';

export type Inventory = Record<ResourceId, number>;

export type SpellElement = 'fire' | 'ice' | 'lightning' | 'arcane' | 'gravity';
export type SpellForm = 'bolt' | 'nova' | 'homing' | 'beam' | 'vortex';
export type SpellModifier = 'split' | 'chain' | 'echo' | 'siphon';

export interface CustomSpell {
  id: string;
  name: string;
  element: SpellElement;
  form: SpellForm;
  modifier: SpellModifier;
}

export type BuildingId =
  | 'campfire'
  | 'beacon'
  | 'sakura_tree'
  | 'hot_spring'
  | 'gazebo'
  | 'turret'
  | 'warp_obelisk'
  | 'crystal_wall'
  | 'vow_altar';

export interface PlacedBuilding {
  id: string;
  type: BuildingId;
  tx: number;
  ty: number;
  x: number;
  y: number;
  placedAt: number;
  cooldown?: number;
}

export type TileEffectKind = 'burning' | 'frozen' | 'electrified' | 'bloom_path' | 'gravity_stone';

export interface TileChemistryState {
  tx: number;
  ty: number;
  kind: TileEffectKind;
  timer: number;
  maxTimer: number;
  intensity: number;
}

export interface AncientPillar {
  id: string;
  groupId: string;
  x: number;
  y: number;
  lit: boolean;
  biome: BiomeId;
}

export interface NightTrace {
  id: string;
  x: number;
  y: number;
  collected: boolean;
  title: string;
  whisper: string;
}

export interface WorldNode {
  id: string;
  kind: 'moon_tree' | 'crystal_vein' | 'sakura_bloom' | 'ember_spire' | 'star_flower' | 'handhold_dew';
  resource: ResourceId;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  radius: number;
  respawnTimer: number;
  phase: number;
  handholdOnly?: boolean;
}

export type HeroineId = 'liyue' | 'feiyan' | 'xiyin';

export type RelationshipStage =
  | 'stranger'
  | 'curious'
  | 'favor'
  | 'jealous'
  | 'confessed'
  | 'daily'
  | 'vowed';

export type PortraitMood = 'normal' | 'happy' | 'blush' | 'jealous' | 'battle' | 'vow';

export type SpiritPetId = 'firefly_fox' | 'crystal_turtle' | 'sakura_finch' | 'ember_cat';

export interface SpiritPetState {
  id: SpiritPetId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  mimicHeroine: HeroineId;
  petsToday: number;
  moodTimer: number;
  emote: string;
}

export interface RomanceChoice {
  label: string;
  bondDelta: number;
  jealousyDelta?: number;
  replySpeaker: 'heroine' | 'narrator';
  replyMood: PortraitMood;
  replyText: string;
  unlockBuff?: string;
  bonusHeartBurst?: boolean;
}

export interface RomanceDialogueLine {
  speaker: 'heroine' | 'player' | 'narrator' | 'yeliuli' | HeroineId;
  speakerName?: string;
  mood?: PortraitMood;
  text: string;
  heartbeat?: boolean;
  choices?: RomanceChoice[];
}

export interface RomanceChapter {
  id: string;
  chapterNumber: number;
  title: string;
  subtitle: string;
  requiredBond: number;
  sceneBackdrop: 'glade_night' | 'campfire' | 'sakura_spring' | 'aurora_ridge' | 'vow_altar';
  rewardText: string;
  isJealousyScene?: boolean;
  lines: RomanceDialogueLine[];
}

export interface HeroineDefinition {
  id: HeroineId;
  name: string;
  title: string;
  archetype: string;
  coreContrast: string;
  tagline: string;
  accentColor: string;
  glowColor: string;
  secondaryColor: string;
  lightSignature: 'lunar_breath' | 'ember_sparks' | 'prism_rainbow';
  element: SpellElement;
  favoriteResource: ResourceId;
  secondFavoriteResource: ResourceId;
  favoriteBuilding: BuildingId;
  favoriteSpotName: string;
  bondUltimateName: string;
  bondUltimateDesc: string;
  vowWishLine: string;
  stageNicknames: Record<RelationshipStage, string>;
  ambientLines: {
    night: string[];
    aurora: string[];
    sakura: string[];
    campfire: string[];
    buildGood: string[];
    buildGeneric: string[];
    iceBridge: string[];
    pillarsLit: string[];
    battle: string[];
    handHold: string[];
    handHoldFast: string[];
    handHoldRegrab: string[];
    petJealous: string[];
    jealous: string[];
    idle: string[];
  };
  chapters: RomanceChapter[];
}

export interface HeroineState {
  id: HeroineId;
  bondPoints: number;
  stage: RelationshipStage;
  jealousy: number;
  completedChapters: string[];
  vowed: boolean;
  memoriesUnlocked: string[];
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  attackCooldown: number;
  speechText: string;
  speechTimer: number;
  mood: PortraitMood;
  holdingHand: boolean;
  lastHandHoldAt: number;
  hasFavoriteHomeSpot: boolean;
  dailyBuff: string | null;
}

export interface DailyExperienceLog {
  frozeIceBridge: boolean;
  litPillars: boolean;
  builtStructures: BuildingId[];
  shieldedHeroine: boolean;
  defeatedBoss: boolean;
  heldHandsSeconds: number;
  pettedSpiritCount: number;
  companionTime: Record<HeroineId, number>;
  lastNightTalkDay: number;
}

export interface EnemyEntity {
  id: string;
  kind: 'wisp' | 'crystal_golem' | 'ember_hound' | 'eclipse_boss';
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  color: string;
  glowColor: string;
  biome: BiomeId;
  homeX: number;
  homeY: number;
  attackTimer: number;
  statusElement: SpellElement | null;
  statusTimer: number;
  hitFlash: number;
  phase: number;
  bossStage?: number;
  yeliuliAssisted?: boolean;
}

export interface Projectile {
  id: string;
  owner: 'player' | 'heroine' | 'turret' | 'enemy' | 'yeliuli';
  heroineId?: HeroineId;
  element: SpellElement;
  form: SpellForm;
  modifier?: SpellModifier;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  life: number;
  maxLife: number;
  color: string;
  glowColor: string;
  pierce: number;
  homing: boolean;
  trail: { x: number; y: number }[];
  hasSplit?: boolean;
  hitIds?: Set<string>;
}

export interface LightningArc {
  points: { x: number; y: number }[];
  color: string;
  glowColor: string;
  life: number;
  maxLife: number;
  width: number;
}

export interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  life: number;
  maxLife: number;
  lineWidth: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  kind: 'spark' | 'glow' | 'petal' | 'heart' | 'ring' | 'smoke' | 'star' | 'firework' | 'feather';
  gravity?: number;
  spin?: number;
  angle?: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface DynamicLight {
  x: number;
  y: number;
  radius: number;
  color: string;
  intensity: number;
  signature?: 'normal' | 'lunar_breath' | 'ember_sparks' | 'prism_rainbow' | 'eclipse_ring';
}

export interface PlayerState {
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  level: number;
  xp: number;
  xpToNext: number;
  dashCooldown: number;
  dashTimer: number;
  castCooldown: number;
  bondCharge: number; // 0..100
  invulnTimer: number;
  activeTeaBuff: { label: string; timer: number; dmgMult: number; manaRegen: number } | null;
  afterimages: { x: number; y: number; alpha: number; color: string }[];
}

export type PartyMode = 'single' | 'all';

export type ContextActionType =
  | 'handhold'
  | 'campfire_talk'
  | 'hotspring_date'
  | 'vow_ceremony'
  | 'warp'
  | 'pet'
  | 'trace'
  | 'build_confirm';

export interface ContextAction {
  type: ContextActionType;
  label: string;
  sublabel: string;
  icon: string;
  accent: string;
  targetId?: string;
}

export interface VowCeremonyView {
  active: boolean;
  heroineId: HeroineId;
  act: 1 | 2 | 3 | 4;
  progress: number;
  caption: string;
}

export type DateMinigameType = 'lantern' | 'tea' | 'heartbeat' | 'hotspring';

export interface HudSnapshot {
  player: {
    name: string;
    hp: number;
    maxHp: number;
    mp: number;
    maxMp: number;
    level: number;
    xp: number;
    xpToNext: number;
    bondCharge: number;
    biome: BiomeId;
    x: number;
    y: number;
    z?: number;
    yaw?: number;
    headingDeg?: number;
    elevation?: number;
    crosshairTarget?: string | null;
    activeTeaBuff: string | null;
  };
  landmarks?: {
    id: BiomeId;
    name: string;
    subtitle: string;
    distMeters: number;
    bearingDeg: number;
  }[];
  timeOfDay: number;
  dayCount: number;
  isAurora: boolean;
  auroraTier: 'cold_blue' | 'romance_pink' | 'vow_gold';
  tomorrowForecast: string;
  sandboxMode: boolean;
  inventory: Inventory;
  spells: CustomSpell[];
  selectedSpellIndex: number;
  buildMode: boolean;
  selectedBuilding: BuildingId;
  buildComment: string | null;
  buildingCount: number;
  warpCount: number;
  pillarsLitCount: number;
  pillarsTotalCount: number;
  nightTracesFound: number;
  nightTracesTotal: number;
  defeatedBosses: number;
  activeHeroineId: HeroineId;
  partyMode: PartyMode;
  holdingHand: boolean;
  activePetId: SpiritPetId;
  heroines: Record<
    HeroineId,
    {
      bondPoints: number;
      stage: RelationshipStage;
      jealousy: number;
      completedChapters: string[];
      vowed: boolean;
      memoriesUnlocked: string[];
      hasNewChapter: boolean;
      nextChapterId: string | null;
      mood: PortraitMood;
      hasFavoriteHomeSpot: boolean;
      dailyBuff: string | null;
    }
  >;
  contextAction: ContextAction;
  bossHud: { name: string; hpRatio: number; stage: number } | null;
  ceremony: VowCeremonyView | null;
  toast: string | null;
}

export interface SerializedGameState {
  version: number;
  playerName: string;
  playerX: number;
  playerY: number;
  level: number;
  xp: number;
  dayCount: number;
  timeOfDay: number;
  defeatedBosses: number;
  sandboxMode: boolean;
  inventory: Inventory;
  spells: CustomSpell[];
  selectedSpellIndex: number;
  activeHeroineId: HeroineId;
  partyMode: PartyMode;
  activePetId: SpiritPetId;
  litPillarIds: string[];
  collectedTraceIds: string[];
  buildings: { type: BuildingId; tx: number; ty: number }[];
  heroines: Record<
    HeroineId,
    {
      bondPoints: number;
      jealousy: number;
      completedChapters: string[];
      vowed: boolean;
      memoriesUnlocked: string[];
    }
  >;
}

export interface VowChronicleRecord {
  id: string;
  ownerId: string;
  playerName: string;
  heroineId: HeroineId;
  heroineName: string;
  bondTitle: string;
  vowMessage: string;
  affection: number;
  buildingCount: number;
  isPublic: boolean;
  createdAt: string;
}
