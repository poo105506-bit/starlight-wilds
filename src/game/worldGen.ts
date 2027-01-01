import {
  AncientPillar,
  BiomeId,
  EnemyEntity,
  NightTrace,
  PlacedBuilding,
  ResourceId,
  WorldNode,
} from './types';

export const TILE_SIZE = 48;
// A larger playable space gives each biome a readable approach and a real sense of distance.
export const WORLD_TILES = 128;
export const WORLD_SIZE = WORLD_TILES * TILE_SIZE;
export const SPAWN_X = Math.floor(WORLD_TILES * 0.44) * TILE_SIZE;
export const SPAWN_Y = Math.floor(WORLD_TILES * 0.46) * TILE_SIZE;

export const BIOME_META: Record<
  BiomeId,
  {
    name: string;
    subtitle: string;
    groundA: string;
    groundB: string;
    groundC: string;
    accent: string;
    ambientGlow: string;
    boundHeroine: string;
  }
> = {
  glade: {
    name: '微光萤火林',
    subtitle: '翡翠苔藓与萤火流光 · 璃月祈愿圣域',
    groundA: '#0f252e',
    groundB: '#14303a',
    groundC: '#1b3e42',
    accent: '#52f2c8',
    ambientGlow: 'rgba(130, 248, 206, 0.16)',
    boundHeroine: '璃月',
  },
  sakura: {
    name: '绯樱温泉峡',
    subtitle: '落樱雾气与灯笼橙暖 · 绯炎淬炼秘境',
    groundA: '#261832',
    groundB: '#311e40',
    groundC: '#43234b',
    accent: '#ff96ce',
    ambientGlow: 'rgba(255, 150, 206, 0.18)',
    boundHeroine: '绯炎',
  },
  crystal: {
    name: '晶穹秘矿谷',
    subtitle: '紫晶青碧与彩虹折射 · 汐音调配实验室',
    groundA: '#131a3a',
    groundB: '#1b244e',
    groundC: '#243b63',
    accent: '#6ee7ff',
    ambientGlow: 'rgba(110, 231, 255, 0.18)',
    boundHeroine: '汐音',
  },
  ember: {
    name: '烬焰星辰废墟',
    subtitle: '墨黑熔金与星蚀裂隙 · 夜琉璃暗影痕迹',
    groundA: '#1f121e',
    groundB: '#2b1624',
    groundC: '#43202a',
    accent: '#ff9248',
    ambientGlow: 'rgba(255, 146, 72, 0.2)',
    boundHeroine: '夜琉璃（影子）',
  },
};

export const RESOURCE_META: Record<
  ResourceId,
  { name: string; color: string; glow: string; icon: string }
> = {
  starwood: { name: '星光木', color: '#7be8c4', glow: '#34d399', icon: '🌿' },
  crystal: { name: '星辉晶', color: '#7cd4ff', glow: '#38bdf8', icon: '💎' },
  sakura_petal: { name: '绯樱蜜瓣', color: '#ff9ad5', glow: '#f472b6', icon: '🌸' },
  ember_core: { name: '炽焰晶核', color: '#ff9652', glow: '#fb923c', icon: '🔥' },
  starlight_shard: { name: '星穹碎片', color: '#fde68a', glow: '#facc15', icon: '✨' },
  star_dew: { name: '牵手星露', color: '#fbcfe8', glow: '#f472b6', icon: '💧' },
};

function hash2D(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export interface BiomeRegionCenter {
  biome: BiomeId;
  x: number;
  y: number;
  radius: number;
}

const BIOME_REGIONS: readonly BiomeRegionCenter[] = [
  { biome: 'glade', x: 0.43, y: 0.46, radius: 0.34 },
  { biome: 'sakura', x: 0.76, y: 0.24, radius: 0.31 },
  { biome: 'crystal', x: 0.23, y: 0.73, radius: 0.32 },
  { biome: 'ember', x: 0.77, y: 0.77, radius: 0.31 },
];

export function terrainNoise(tx: number, ty: number): number {
  return hash2D(tx * 1.37 + 11, ty * 1.91 + 7);
}

export function getBiomeAt(x: number, y: number): BiomeId {
  const nx = Math.max(0, Math.min(1, x / WORLD_SIZE));
  const ny = Math.max(0, Math.min(1, y / WORLD_SIZE));
  const warpX = Math.sin(ny * 9.1 + 0.8) * 0.035 + Math.sin(ny * 21.0) * 0.012;
  const warpY = Math.cos(nx * 8.2 - 0.4) * 0.035 + Math.sin(nx * 18.0) * 0.012;
  const px = nx + warpX;
  const py = ny + warpY;

  if (Math.hypot(x - SPAWN_X, y - SPAWN_Y) < 720) return 'glade';

  let best = BIOME_REGIONS[0];
  let bestScore = Number.POSITIVE_INFINITY;
  for (const region of BIOME_REGIONS) {
    const dx = (px - region.x) / region.radius;
    const dy = (py - region.y) / region.radius;
    const localNoise = (terrainNoise(Math.floor(nx * 32), Math.floor(ny * 32)) - 0.5) * 0.06;
    const score = dx * dx + dy * dy + localNoise;
    if (score < bestScore) {
      best = region;
      bestScore = score;
    }
  }
  return best.biome;
}

export function isWaterTile(tx: number, ty: number): boolean {
  const wx = (tx + 0.5) * TILE_SIZE;
  const wy = (ty + 0.5) * TILE_SIZE;

  // A winding stream connects the sanctuary to the eastern valley. The noise on its banks
  // prevents the shoreline from looking like a rectangle while keeping collision stable.
  const streamCenterX = SPAWN_X + 245 + Math.sin((wy - SPAWN_Y) / 250) * 82;
  const streamWidth = 43 + terrainNoise(tx, ty) * 18;
  if (wy > SPAWN_Y - 430 && wy < SPAWN_Y + 1_520 && Math.abs(wx - streamCenterX) < streamWidth) {
    return true;
  }

  // The spring and mirror lake use elliptical basins with a lightly irregular shore.
  const springX = WORLD_SIZE * 0.74;
  const springY = WORLD_SIZE * 0.24;
  const springDist = ((wx - springX) / 235) ** 2 + ((wy - springY) / 145) ** 2;
  if (springDist < 1 + (terrainNoise(tx, ty) - 0.5) * 0.12) return true;

  const lakeX = WORLD_SIZE * 0.22;
  const lakeY = WORLD_SIZE * 0.26;
  const lakeDist = ((wx - lakeX) / 250) ** 2 + ((wy - lakeY) / 178) ** 2;
  if (lakeDist < 1 + (terrainNoise(tx + 13, ty - 5) - 0.5) * 0.1) return true;

  return false;
}

export interface GeneratedWorld {
  nodes: WorldNode[];
  starterBuildings: PlacedBuilding[];
  pillars: AncientPillar[];
  nightTraces: NightTrace[];
  enemies: EnemyEntity[];
  bossAnchor: { x: number; y: number };
  sakuraSpringAnchor: { x: number; y: number };
}

export function generateInitialWorld(): GeneratedWorld {
  const nodes: WorldNode[] = [];
  const enemies: EnemyEntity[] = [];

  const sakuraSpringAnchor = {
    x: WORLD_SIZE * 0.72,
    y: WORLD_SIZE * 0.28 + 225,
  };
  const bossAnchor = {
    x: WORLD_SIZE * 0.76,
    y: WORLD_SIZE * 0.76,
  };

  const spawnTx = Math.round(SPAWN_X / TILE_SIZE);
  const spawnTy = Math.round(SPAWN_Y / TILE_SIZE);

  // Welcoming starter sanctuary so the very first frame glows with life and romance
  const starterBuildings: PlacedBuilding[] = [
    {
      id: 'starter-campfire',
      type: 'campfire',
      tx: spawnTx,
      ty: spawnTy - 2,
      x: (spawnTx + 0.5) * TILE_SIZE,
      y: (spawnTy - 2 + 0.5) * TILE_SIZE,
      placedAt: 0,
    },
    {
      id: 'starter-sakura',
      type: 'sakura_tree',
      tx: spawnTx - 3,
      ty: spawnTy - 3,
      x: (spawnTx - 3 + 0.5) * TILE_SIZE,
      y: (spawnTy - 3 + 0.5) * TILE_SIZE,
      placedAt: 0,
    },
    {
      id: 'starter-beacon',
      type: 'beacon',
      tx: spawnTx + 3,
      ty: spawnTy - 3,
      x: (spawnTx + 3 + 0.5) * TILE_SIZE,
      y: (spawnTy - 3 + 0.5) * TILE_SIZE,
      placedAt: 0,
    },
    {
      id: 'starter-warp-home',
      type: 'warp_obelisk',
      tx: spawnTx - 4,
      ty: spawnTy + 2,
      x: (spawnTx - 4 + 0.5) * TILE_SIZE,
      y: (spawnTy + 2 + 0.5) * TILE_SIZE,
      placedAt: 0,
    },
    {
      id: 'starter-warp-sakura',
      type: 'warp_obelisk',
      tx: Math.round(sakuraSpringAnchor.x / TILE_SIZE),
      ty: Math.round(sakuraSpringAnchor.y / TILE_SIZE),
      x: (Math.round(sakuraSpringAnchor.x / TILE_SIZE) + 0.5) * TILE_SIZE,
      y: (Math.round(sakuraSpringAnchor.y / TILE_SIZE) + 0.5) * TILE_SIZE,
      placedAt: 0,
    },
    {
      id: 'starter-hotspring',
      type: 'hot_spring',
      tx: Math.round(sakuraSpringAnchor.x / TILE_SIZE) + 3,
      ty: Math.round(sakuraSpringAnchor.y / TILE_SIZE),
      x: (Math.round(sakuraSpringAnchor.x / TILE_SIZE) + 3.5) * TILE_SIZE,
      y: (Math.round(sakuraSpringAnchor.y / TILE_SIZE) + 0.5) * TILE_SIZE,
      placedAt: 0,
    },
  ];

  // Ancient Starlight Pillars (ignite with Fire spells to trigger Liyue awe + unlock starlight secret!)
  const pillars: AncientPillar[] = [
    { id: 'pillar-glade-1', groupId: 'glade', x: SPAWN_X - 240, y: SPAWN_Y - 290, lit: false, biome: 'glade' },
    { id: 'pillar-glade-2', groupId: 'glade', x: SPAWN_X + 20, y: SPAWN_Y - 340, lit: false, biome: 'glade' },
    { id: 'pillar-glade-3', groupId: 'glade', x: SPAWN_X + 220, y: SPAWN_Y - 270, lit: false, biome: 'glade' },
    { id: 'pillar-sakura-1', groupId: 'sakura', x: sakuraSpringAnchor.x - 180, y: sakuraSpringAnchor.y + 80, lit: false, biome: 'sakura' },
    { id: 'pillar-crystal-1', groupId: 'crystal', x: WORLD_SIZE * 0.28, y: WORLD_SIZE * 0.72, lit: false, biome: 'crystal' },
    { id: 'pillar-ember-1', groupId: 'ember', x: bossAnchor.x - 240, y: bossAnchor.y - 160, lit: false, biome: 'ember' },
  ];

  // Phase 1 Night Shadow Traces (Yeliuli — 4th heroine fate foreshadowing!)
  const nightTraces: NightTrace[] = [
    {
      id: 'trace-feather-1',
      x: SPAWN_X + 390,
      y: SPAWN_Y - 120,
      collected: false,
      title: '漆黑星羽 · 残响 I',
      whisper: '「……原来有人能把冰冷的星火，燃得这么暖。可惜，我偷走的记忆里没有这种温度。」——署名：夜琉璃',
    },
    {
      id: 'trace-feather-2',
      x: sakuraSpringAnchor.x + 210,
      y: sakuraSpringAnchor.y - 120,
      collected: false,
      title: '绯樱焦痕 · 残响 II',
      whisper: '「别靠星蚀废墟太近。如果你也像他们一样忘了自己是谁，我会……很困扰的。」——暗处留下的黑羽',
    },
    {
      id: 'trace-feather-3',
      x: WORLD_SIZE * 0.3,
      y: WORLD_SIZE * 0.68,
      collected: false,
      title: '晶碎低语 · 残响 III',
      whisper: '「她偷走记忆并不是为了毁灭，而是为了在星蚀吞没之前，记住“活着”的感觉。」——汐音的解析便签',
    },
    {
      id: 'trace-feather-4',
      x: bossAnchor.x - 210,
      y: bossAnchor.y + 190,
      collected: false,
      title: '星蚀契印 · 残响 IV',
      whisper: '「下一次见面，我不会再躲在巨像的阴影后面了。等我，笨蛋。」——夜琉璃（Phase 2 命运线伏笔）',
    },
  ];

  // Resource nodes + handhold-only luminous Star Dew!
  let nodeIdx = 0;
  for (let ty = 4; ty < WORLD_TILES - 4; ty += 3) {
    for (let tx = 4; tx < WORLD_TILES - 4; tx += 3) {
      const r = hash2D(tx, ty);
      if (r < 0.76) continue;
      if (isWaterTile(tx, ty)) continue;

      const x = (tx + 0.3 + hash2D(tx + 9, ty) * 0.4) * TILE_SIZE;
      const y = (ty + 0.3 + hash2D(tx, ty + 13) * 0.4) * TILE_SIZE;

      if (Math.hypot(x - SPAWN_X, y - SPAWN_Y) < 250) continue;
      if (Math.hypot(x - bossAnchor.x, y - bossAnchor.y) < 320) continue;

      const biome = getBiomeAt(x, y);
      const rareRoll = hash2D(tx * 3, ty * 7);

      let kind: WorldNode['kind'] = 'moon_tree';
      let resource: ResourceId = 'starwood';
      let radius = 22;
      let maxHp = 42;
      let handholdOnly = false;

      if (rareRoll > 0.91) {
        kind = 'handhold_dew';
        resource = 'star_dew';
        radius = 15;
        maxHp = 20;
        handholdOnly = true;
      } else if (rareRoll > 0.83) {
        kind = 'star_flower';
        resource = 'starlight_shard';
        radius = 16;
        maxHp = 32;
      } else if (biome === 'glade') {
        kind = rareRoll > 0.62 ? 'crystal_vein' : 'moon_tree';
        resource = kind === 'crystal_vein' ? 'crystal' : 'starwood';
      } else if (biome === 'sakura') {
        kind = 'sakura_bloom';
        resource = 'sakura_petal';
        radius = 24;
      } else if (biome === 'crystal') {
        kind = 'crystal_vein';
        resource = 'crystal';
        radius = 20;
        maxHp = 55;
      } else {
        kind = 'ember_spire';
        resource = 'ember_core';
        radius = 21;
        maxHp = 60;
      }

      nodes.push({
        id: `node-${nodeIdx++}`,
        kind,
        resource,
        x,
        y,
        hp: maxHp,
        maxHp,
        radius,
        respawnTimer: 0,
        phase: hash2D(tx + 17, ty + 5) * Math.PI * 2,
        handholdOnly,
      });
    }
  }

  // Place 3 guaranteed handhold-only star dew flowers near starter sanctuary so holding hands immediately feels magical!
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2 + 0.6;
    nodes.push({
      id: `node-starter-dew-${i}`,
      kind: 'handhold_dew',
      resource: 'star_dew',
      x: SPAWN_X + Math.cos(angle) * 210,
      y: SPAWN_Y + Math.sin(angle) * 210,
      hp: 20,
      maxHp: 20,
      radius: 15,
      respawnTimer: 0,
      phase: i * 1.4,
      handholdOnly: true,
    });
  }

  // Roaming creatures
  let enemyIdx = 0;
  for (let i = 0; i < 38; i++) {
    const rx = hash2D(i * 11, 31);
    const ry = hash2D(19, i * 17);
    const x = (0.08 + rx * 0.84) * WORLD_SIZE;
    const y = (0.08 + ry * 0.84) * WORLD_SIZE;
    if (Math.hypot(x - SPAWN_X, y - SPAWN_Y) < 480) continue;
    if (Math.hypot(x - bossAnchor.x, y - bossAnchor.y) < 350) continue;
    if (isWaterTile(Math.floor(x / TILE_SIZE), Math.floor(y / TILE_SIZE))) continue;

    const biome = getBiomeAt(x, y);
    if (biome === 'crystal') {
      enemies.push({
        id: `enemy-${enemyIdx++}`,
        kind: 'crystal_golem',
        name: '晶穹魔像',
        x,
        y,
        vx: 0,
        vy: 0,
        radius: 22,
        hp: 145,
        maxHp: 145,
        speed: 82,
        damage: 13,
        color: '#60a5fa',
        glowColor: '#38bdf8',
        biome,
        homeX: x,
        homeY: y,
        attackTimer: 1.5,
        statusElement: null,
        statusTimer: 0,
        hitFlash: 0,
        phase: rx * Math.PI * 2,
      });
    } else if (biome === 'ember') {
      enemies.push({
        id: `enemy-${enemyIdx++}`,
        kind: 'ember_hound',
        name: '烬焰猎魂',
        x,
        y,
        vx: 0,
        vy: 0,
        radius: 19,
        hp: 120,
        maxHp: 120,
        speed: 128,
        damage: 15,
        color: '#fb7185',
        glowColor: '#f97316',
        biome,
        homeX: x,
        homeY: y,
        attackTimer: 1.2,
        statusElement: null,
        statusTimer: 0,
        hitFlash: 0,
        phase: ry * Math.PI * 2,
      });
    } else {
      enemies.push({
        id: `enemy-${enemyIdx++}`,
        kind: 'wisp',
        name: biome === 'sakura' ? '绯雾灵狐' : '幽影萤灵',
        x,
        y,
        vx: 0,
        vy: 0,
        radius: 16,
        hp: 82,
        maxHp: 82,
        speed: 102,
        damage: 9,
        color: biome === 'sakura' ? '#f472b6' : '#a78bfa',
        glowColor: biome === 'sakura' ? '#fb7185' : '#818cf8',
        biome,
        homeX: x,
        homeY: y,
        attackTimer: 1.6,
        statusElement: null,
        statusTimer: 0,
        hitFlash: 0,
        phase: rx * Math.PI * 2,
      });
    }
  }

  // World Boss: Eclipse Colossus (with Yeliuli phase intervention!)
  enemies.push({
    id: 'boss-eclipse-colossus',
    kind: 'eclipse_boss',
    name: '星蚀巨像 · Eclipse Colossus',
    x: bossAnchor.x,
    y: bossAnchor.y,
    vx: 0,
    vy: 0,
    radius: 44,
    hp: 960,
    maxHp: 960,
    speed: 76,
    damage: 22,
    color: '#c084fc',
    glowColor: '#ff4d8d',
    biome: 'ember',
    homeX: bossAnchor.x,
    homeY: bossAnchor.y,
    attackTimer: 1.9,
    statusElement: null,
    statusTimer: 0,
    hitFlash: 0,
    phase: 0,
    bossStage: 1,
    yeliuliAssisted: false,
  });

  return {
    nodes,
    starterBuildings,
    pillars,
    nightTraces,
    enemies,
    bossAnchor,
    sakuraSpringAnchor,
  };
}
