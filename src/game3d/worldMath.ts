import * as THREE from 'three';
import { BiomeId } from '../game/types';

// 10,000m × 10,000m = 100 km² open world (~100x area of previous map!)
export const WORLD_HALF_METERS = 5000;
export const WORLD_SPAN_METERS = WORLD_HALF_METERS * 2;
export const WATER_LEVEL = 0.0;
export const CHUNK_SIZE = 64; // 64m × 64m streaming chunks

export interface WorldLandmark {
  id: BiomeId;
  name: string;
  subtitle: string;
  x: number;
  z: number;
}

export const WORLD_LANDMARKS: readonly WorldLandmark[] = [
  { id: 'glade', name: '翡翠星光幽谷', subtitle: '初始湖畔圣域 · 萤火森林', x: 0, z: 0 },
  { id: 'sakura', name: '绯樱云泉高地', subtitle: '落樱温泉群山 · 约会胜地', x: 2200, z: -2100 },
  { id: 'crystal', name: '苍穹水晶峡谷', subtitle: '高海拔晶簇峰林 · 元素秘境', x: -2400, z: 2200 },
  { id: 'ember', name: '熔岩黑曜山脉', subtitle: '火山黑曜峰顶 · 星蚀巨像', x: 2700, z: 2700 },
];

function fract(v: number): number {
  return v - Math.floor(v);
}

export function hash2D(ix: number, iz: number): number {
  return fract(Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123);
}

function valueNoise2D(x: number, z: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);

  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);

  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm2D(x: number, z: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amp * (valueNoise2D(x * freq, z * freq) * 2 - 1);
    freq *= 2.03;
    amp *= 0.5;
  }
  return value;
}

export function getBiomeWeights(x: number, z: number): Record<BiomeId, number> {
  const warpX = fbm2D(x * 0.00035, z * 0.00035, 2) * 420;
  const warpZ = fbm2D((x + 1900) * 0.00035, (z - 1300) * 0.00035, 2) * 420;
  const px = x + warpX;
  const pz = z + warpZ;

  // Compute smooth radial weights around the 4 giant biome zones
  const centers: { id: BiomeId; cx: number; cz: number; scale: number }[] = [
    { id: 'glade', cx: -200, cz: -200, scale: 1750 },
    { id: 'sakura', cx: 2300, cz: -2200, scale: 2100 },
    { id: 'crystal', cx: -2400, cz: 2300, scale: 2150 },
    { id: 'ember', cx: 2700, cz: 2700, scale: 2100 },
  ];

  const raw: Record<BiomeId, number> = { glade: 0, sakura: 0, crystal: 0, ember: 0 };
  let sum = 0;
  for (const c of centers) {
    const d = Math.hypot(px - c.cx, pz - c.cz) / c.scale;
    const w = Math.exp(-d * d * 1.45);
    raw[c.id] = w;
    sum += w;
  }
  if (sum <= 0.0001) return { glade: 1, sakura: 0, crystal: 0, ember: 0 };
  raw.glade /= sum;
  raw.sakura /= sum;
  raw.crystal /= sum;
  raw.ember /= sum;
  return raw;
}

export function getBiomeAt3D(x: number, z: number): BiomeId {
  if (Math.hypot(x, z) < 380) return 'glade';
  const w = getBiomeWeights(x, z);
  let best: BiomeId = 'glade';
  let bestVal = -1;
  for (const k of ['glade', 'sakura', 'crystal', 'ember'] as const) {
    if (w[k] > bestVal) {
      bestVal = w[k];
      best = k;
    }
  }
  return best;
}

/**
 * Continuous real-world elevation in meters across the entire 10km × 10km map.
 * Creates rolling meadows, misty valleys, lakes, terraced sakura highlands, alpine crystal cliffs, and volcanic peaks.
 */
export function getTerrainHeight(x: number, z: number): number {
  const weights = getBiomeWeights(x, z);

  // Macro continental mountain ranges (scale ~700m) + medium hills (~140m) + fine natural ground undulation (~26m)
  const macro = fbm2D(x * 0.0014, z * 0.0014, 4);
  const ridged = 1.0 - Math.abs(fbm2D(x * 0.0021 + 4.2, z * 0.0021 - 2.7, 3));
  const hills = fbm2D(x * 0.0075, z * 0.0075, 3);
  const micro = fbm2D(x * 0.036, z * 0.036, 2);

  // Biome-specific real terrain sculpting
  const gladeH = 3.5 + macro * 18 + hills * 4.5 + micro * 0.65;
  const sakuraH = 7.0 + macro * 28 + Math.sin(hills * 3.5) * 3.2 + micro * 0.6;
  const crystalH = 10.0 + ridged * ridged * 62 + hills * 8.0 + micro * 0.9;
  const emberH = 12.0 + ridged * ridged * 84 + macro * 22 + hills * 7.5 + micro * 1.1;

  let h =
    gladeH * weights.glade +
    sakuraH * weights.sakura +
    crystalH * weights.crystal +
    emberH * weights.ember;

  // Natural river channel carving through valleys
  const riverAxis = Math.sin(z * 0.0028) * 180 + Math.cos(z * 0.0009) * 260;
  const riverDist = Math.abs(x - (riverAxis + 68));
  if (riverDist < 42) {
    const t = 1 - riverDist / 42;
    h -= t * t * (h + 4.8);
  }

  // Starter Sanctuary gentle lakeside clearing at (0, 0), overlooking Mirror Lake just north at (0, -68)!
  const distSpawn = Math.hypot(x, z);
  if (distSpawn < 82) {
    const blend = Math.max(0, 1 - distSpawn / 82);
    const smooth = blend * blend * (3 - 2 * blend);
    const target = 2.8 + micro * 0.25;
    h = h * (1 - smooth) + target * smooth;
  }

  // Scenic Mirror Lake right in front of spawn so you see shimmering reflections immediately!
  const distLake = Math.hypot((x - 16) / 48, (z + 64) / 36);
  if (distLake < 1.35) {
    const t = Math.max(0, 1 - distLake / 1.35);
    h -= t * t * 6.8;
  }

  // Flatten landing pads around the 3 distant biome landmarks for smooth hiking/fast-travel!
  for (const lm of WORLD_LANDMARKS) {
    if (lm.id === 'glade') continue;
    const d = Math.hypot(x - lm.x, z - lm.z);
    if (d < 64) {
      const b = Math.max(0, 1 - d / 64);
      const s = b * b * (3 - 2 * b);
      const plateauY = lm.id === 'sakura' ? 6.5 : lm.id === 'crystal' ? 11.5 : 14.0;
      h = h * (1 - s) + (plateauY + micro * 0.3) * s;
    }
  }

  return h;
}

export function getTerrainNormal(x: number, z: number): THREE.Vector3 {
  const eps = 1.2;
  const hL = getTerrainHeight(x - eps, z);
  const hR = getTerrainHeight(x + eps, z);
  const hD = getTerrainHeight(x, z - eps);
  const hU = getTerrainHeight(x, z + eps);
  return new THREE.Vector3(hL - hR, 2 * eps, hD - hU).normalize();
}

export function isWaterAt3D(x: number, z: number): boolean {
  return getTerrainHeight(x, z) < WATER_LEVEL - 0.08;
}

/**
 * Realistic slope-, elevation-, and biome-aware ground color for PBR terrain meshes.
 */
export function sampleTerrainColor(
  x: number,
  z: number,
  height: number,
  slopeY: number,
  out: THREE.Color
): THREE.Color {
  const w = getBiomeWeights(x, z);
  const grain = (fbm2D(x * 0.08, z * 0.08, 2) + 1) * 0.5;

  // Base biome natural soil/foliage hues (realistic earth tones, not neon plastic!)
  const rBase =
    (0.18 + grain * 0.08) * w.glade +
    (0.32 + grain * 0.1) * w.sakura +
    (0.2 + grain * 0.07) * w.crystal +
    (0.16 + grain * 0.06) * w.ember;
  const gBase =
    (0.36 + grain * 0.12) * w.glade +
    (0.29 + grain * 0.09) * w.sakura +
    (0.27 + grain * 0.08) * w.crystal +
    (0.11 + grain * 0.04) * w.ember;
  const bBase =
    (0.22 + grain * 0.07) * w.glade +
    (0.31 + grain * 0.09) * w.sakura +
    (0.39 + grain * 0.1) * w.crystal +
    (0.13 + grain * 0.05) * w.ember;

  let r = rBase;
  let g = gBase;
  let b = bBase;

  // Wet sand / pebble shoreline near water level
  if (height < 1.35) {
    const shore = Math.max(0, Math.min(1, (1.35 - height) / 1.55));
    r = r * (1 - shore) + 0.48 * shore;
    g = g * (1 - shore) + 0.44 * shore;
    b = b * (1 - shore) + 0.35 * shore;
  }

  // Steep mountain cliff rock faces automatically revealed by terrain normal!
  if (slopeY < 0.84) {
    const rockAmt = Math.min(1, (0.84 - slopeY) * 4.5);
    const rockTone = 0.25 + grain * 0.14;
    r = r * (1 - rockAmt) + rockTone * (w.ember > 0.4 ? 0.9 : 1.0) * rockAmt;
    g = g * (1 - rockAmt) + rockTone * (w.ember > 0.4 ? 0.65 : 0.98) * rockAmt;
    b = b * (1 - rockAmt) + rockTone * (w.crystal > 0.4 ? 1.25 : 1.04) * rockAmt;
  }

  // High-altitude alpine snow / starlit frost peaks (> 36m)
  if (height > 34) {
    const snow = Math.min(0.88, (height - 34) / 28);
    if (w.ember > 0.45) {
      // Glowing volcanic ridge veins near summit
      r = r * (1 - snow * 0.5) + 0.65 * snow * 0.5;
      g = g * (1 - snow * 0.5) + 0.22 * snow * 0.5;
    } else {
      r = r * (1 - snow) + 0.86 * snow;
      g = g * (1 - snow) + 0.9 * snow;
      b = b * (1 - snow) + 0.96 * snow;
    }
  }

  return out.setRGB(r, g, b);
}
