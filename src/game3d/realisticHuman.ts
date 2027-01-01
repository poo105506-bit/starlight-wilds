import * as THREE from 'three';
import { HEROINE_MAP } from '../game/heroines';
import { SPIRIT_PETS } from '../game/pets';
import { ELEMENT_META } from '../game/spells';
import { EnemyEntity, HeroineId, SpellElement, SpiritPetId } from '../game/types';

// ---------------------------------------------------------------------------
// Shared procedural texture caches (lightweight, allocated once for mobile WebGL)
// ---------------------------------------------------------------------------

interface FaceCropSpec {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  ellipseCx: number;
  ellipseCy: number;
  ellipseRx: number;
  ellipseRy: number;
  skinHex: string;
  warmTint: string;
  irisOuter: string;
  irisInner: string;
  lipColor: string;
  hairBase: string;
  hairSheen: string;
  hairDeep: string;
  blushColor: string;
  browColor: string;
}

/**
 * Pixel-measured face oval coordinates against the 540x720 portrait assets
 * in /public/portraits/{id}.jpg, tuned so mid-eye height aligns cleanly to the
 * 3D head equator and elliptical feathering excludes background/hair edges.
 */
const HEROINE_LOOK: Record<HeroineId, FaceCropSpec> = {
  liyue: {
    sx: 0.285,
    sy: 0.205,
    sw: 0.29,
    sh: 0.265,
    ellipseCx: 0.49,
    ellipseCy: 0.5,
    ellipseRx: 0.42,
    ellipseRy: 0.46,
    skinHex: '#e6c9ba',
    warmTint: '#f6dfd4',
    irisOuter: '#6e639e',
    irisInner: '#c4b8f0',
    lipColor: '#c97c7e',
    hairBase: '#b8aed0',
    hairSheen: '#ebe6f7',
    hairDeep: '#766b96',
    blushColor: 'rgba(235, 160, 175, 0.28)',
    browColor: '#6d627d',
  },
  feiyan: {
    sx: 0.448,
    sy: 0.23,
    sw: 0.255,
    sh: 0.27,
    ellipseCx: 0.46,
    ellipseCy: 0.49,
    ellipseRx: 0.41,
    ellipseRy: 0.45,
    skinHex: '#e2b79e',
    warmTint: '#f5d2be',
    irisOuter: '#6f3d23',
    irisInner: '#d49557',
    lipColor: '#bf6b63',
    hairBase: '#8f3126',
    hairSheen: '#cf6447',
    hairDeep: '#501814',
    blushColor: 'rgba(228, 130, 118, 0.30)',
    browColor: '#5c241c',
  },
  xiyin: {
    sx: 0.3,
    sy: 0.215,
    sw: 0.3,
    sh: 0.295,
    ellipseCx: 0.5,
    ellipseCy: 0.5,
    ellipseRx: 0.43,
    ellipseRy: 0.46,
    skinHex: '#dfbba3',
    warmTint: '#f2d4c2',
    irisOuter: '#1c5c7e',
    irisInner: '#78d5f5',
    lipColor: '#be7672',
    hairBase: '#1f4d57',
    hairSheen: '#4d929e',
    hairDeep: '#0f282f',
    blushColor: 'rgba(230, 145, 145, 0.26)',
    browColor: '#1e3236',
  },
};

const hairTextureCache = new Map<HeroineId, THREE.CanvasTexture>();
let cachedStarVeilTex: THREE.CanvasTexture | null = null;
let cachedGrimoirePageTex: THREE.CanvasTexture | null = null;
let cachedObsidianRuneTex: THREE.CanvasTexture | null = null;
let cachedEclipseSigilTex: THREE.CanvasTexture | null = null;

function getHairStrandTexture(heroineId: HeroineId): THREE.CanvasTexture {
  const cached = hairTextureCache.get(heroineId);
  if (cached) return cached;

  const look = HEROINE_LOOK[heroineId];
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const baseGrad = ctx.createLinearGradient(0, 0, 0, 256);
  baseGrad.addColorStop(0, look.hairDeep);
  baseGrad.addColorStop(0.28, look.hairBase);
  baseGrad.addColorStop(0.55, look.hairSheen);
  baseGrad.addColorStop(0.82, look.hairBase);
  baseGrad.addColorStop(1, look.hairDeep);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 256, 256);

  // Fine silky vertical hair strand lines
  for (let i = 0; i < 110; i++) {
    const x = (i / 110) * 256 + ((i * 37) % 5) * 0.4;
    const isLight = i % 3 === 0;
    ctx.strokeStyle = isLight ? 'rgba(255,255,255,0.22)' : 'rgba(15,10,28,0.20)';
    ctx.lineWidth = isLight ? 1.1 : 1.4;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + Math.sin(i) * 4, 85, x - Math.cos(i) * 4, 170, x, 256);
    ctx.stroke();
  }

  // Anisotropic glossy hair band
  const sheen = ctx.createLinearGradient(0, 82, 0, 128);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.26)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 82, 256, 46);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  hairTextureCache.set(heroineId, tex);
  return tex;
}

function getStarVeilTexture(): THREE.CanvasTexture {
  if (cachedStarVeilTex) return cachedStarVeilTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(170, 155, 225, 0.92)');
  grad.addColorStop(0.5, 'rgba(115, 102, 195, 0.72)');
  grad.addColorStop(0.88, 'rgba(220, 212, 255, 0.88)');
  grad.addColorStop(1, 'rgba(255, 250, 255, 0.96)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Scalloped hem shimmer dots
  for (let i = 0; i < 64; i++) {
    const x = ((i * 73) % 256);
    const y = ((i * 41 + 17) % 235);
    const r = i % 7 === 0 ? 2.6 : 1.3;
    ctx.fillStyle = i % 5 === 0 ? 'rgba(255, 246, 200, 0.95)' : 'rgba(245, 240, 255, 0.85)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Delicate embroidered diamond border along bottom edge
  ctx.strokeStyle = 'rgba(245, 238, 255, 0.88)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= 256; x += 16) {
    ctx.moveTo(x, 242);
    ctx.lineTo(x + 8, 230);
    ctx.lineTo(x + 16, 242);
  }
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  cachedStarVeilTex = tex;
  return tex;
}

function getGrimoirePageTexture(): THREE.CanvasTexture {
  if (cachedGrimoirePageTex) return cachedGrimoirePageTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#e7f1fa';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 3;
  ctx.strokeRect(14, 14, 228, 228);

  // Alchemy diagram circle
  ctx.strokeStyle = '#0ea5e9';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(128, 100, 48, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(128, 52);
  ctx.lineTo(170, 124);
  ctx.lineTo(86, 124);
  ctx.closePath();
  ctx.stroke();

  // Luminous script lines
  ctx.fillStyle = '#0284c7';
  for (let row = 0; row < 5; row++) {
    ctx.fillRect(36, 170 + row * 12, row === 4 ? 120 : 184, 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedGrimoirePageTex = tex;
  return tex;
}

function getObsidianRuneTexture(): THREE.CanvasTexture {
  if (cachedObsidianRuneTex) return cachedObsidianRuneTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#18112b';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle carved basalt plates
  ctx.strokeStyle = '#2d1c4d';
  ctx.lineWidth = 3;
  for (let y = 32; y < 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  // Glowing fractured magenta/violet energy veins
  ctx.strokeStyle = '#c084fc';
  ctx.lineWidth = 2.2;
  ctx.shadowColor = '#ff4d8d';
  ctx.shadowBlur = 8;
  for (let i = 0; i < 6; i++) {
    const startX = (i * 47 + 16) % 240;
    ctx.beginPath();
    ctx.moveTo(startX, 0);
    ctx.lineTo(startX + (i % 2 === 0 ? 18 : -16), 88);
    ctx.lineTo(startX + (i % 2 === 0 ? -8 : 14), 174);
    ctx.lineTo(startX + 4, 256);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  cachedObsidianRuneTex = tex;
  return tex;
}

function getEclipseSigilTexture(): THREE.CanvasTexture {
  if (cachedEclipseSigilTex) return cachedEclipseSigilTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  const glow = ctx.createRadialGradient(128, 128, 28, 128, 128, 122);
  glow.addColorStop(0, 'rgba(255, 77, 141, 0.36)');
  glow.addColorStop(0.55, 'rgba(139, 92, 246, 0.18)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(255, 110, 175, 0.85)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(128, 128, 108, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(196, 181, 253, 0.72)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(128, 128, 86, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86);
    ctx.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedEclipseSigilTex = tex;
  return tex;
}

/**
 * Draws an exquisite translucent feathered oval fallback face so frame 0 looks
 * polished and expressive immediately while /portraits/{id}.jpg streams in.
 */
function paintFallbackFace(ctx: CanvasRenderingContext2D, spec: FaceCropSpec, size: number): void {
  ctx.clearRect(0, 0, size, size);

  // Soft porcelain oval glow base
  const skinGrad = ctx.createRadialGradient(size * 0.5, size * 0.44, size * 0.08, size * 0.5, size * 0.48, size * 0.46);
  skinGrad.addColorStop(0, spec.warmTint);
  skinGrad.addColorStop(0.65, spec.skinHex);
  skinGrad.addColorStop(1, 'rgba(220, 180, 160, 0)');
  ctx.fillStyle = skinGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle rosy cheeks
  for (const sx of [0.31, 0.69]) {
    const blush = ctx.createRadialGradient(size * sx, size * 0.53, 2, size * sx, size * 0.53, size * 0.13);
    blush.addColorStop(0, spec.blushColor);
    blush.addColorStop(1, 'rgba(235, 160, 170, 0)');
    ctx.fillStyle = blush;
    ctx.beginPath();
    ctx.arc(size * sx, size * 0.53, size * 0.13, 0, Math.PI * 2);
    ctx.fill();
  }

  // Delicate arched brows
  ctx.strokeStyle = spec.browColor;
  ctx.lineWidth = size * 0.015;
  ctx.lineCap = 'round';
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(size * (0.5 + dir * 0.08), size * 0.305);
    ctx.quadraticCurveTo(size * (0.5 + dir * 0.18), size * 0.275, size * (0.5 + dir * 0.27), size * 0.315);
    ctx.stroke();
  }

  // Expressive realistic eyes
  for (const dir of [-1, 1]) {
    const ex = size * (0.5 + dir * 0.165);
    const ey = size * 0.39;
    // Sclera
    ctx.fillStyle = '#faf5f2';
    ctx.beginPath();
    ctx.ellipse(ex, ey, size * 0.068, size * 0.044, 0, 0, Math.PI * 2);
    ctx.fill();

    // Iris gradient
    const irisGrad = ctx.createRadialGradient(ex, ey + 4, 2, ex, ey, size * 0.042);
    irisGrad.addColorStop(0, spec.irisInner);
    irisGrad.addColorStop(0.7, spec.irisOuter);
    irisGrad.addColorStop(1, '#181421');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(ex, ey, size * 0.04, 0, Math.PI * 2);
    ctx.fill();

    // Pupil + catchlight
    ctx.fillStyle = '#120e1a';
    ctx.beginPath();
    ctx.arc(ex, ey, size * 0.017, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.arc(ex - dir * 6, ey - 7, size * 0.013, 0, Math.PI * 2);
    ctx.fill();

    // Upper lash arc
    ctx.strokeStyle = '#1e1620';
    ctx.lineWidth = size * 0.013;
    ctx.beginPath();
    ctx.arc(ex, ey + size * 0.012, size * 0.072, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }

  // Soft nose bridge highlight & subtle shadow
  const noseShadow = ctx.createRadialGradient(size * 0.5, size * 0.56, 2, size * 0.5, size * 0.56, size * 0.04);
  noseShadow.addColorStop(0, 'rgba(130, 82, 72, 0.24)');
  noseShadow.addColorStop(1, 'rgba(130, 82, 72, 0)');
  ctx.fillStyle = noseShadow;
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.56, size * 0.04, 0, Math.PI * 2);
  ctx.fill();

  // Gentle sculpted lips
  ctx.fillStyle = spec.lipColor;
  ctx.beginPath();
  ctx.ellipse(size * 0.5, size * 0.695, size * 0.088, size * 0.028, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(95, 38, 42, 0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(size * 0.425, size * 0.695);
  ctx.quadraticCurveTo(size * 0.5, size * 0.71, size * 0.575, size * 0.695);
  ctx.stroke();
}

/**
 * Loads /portraits/{heroineId}.jpg and blends it through a soft elliptical radial
 * alpha mask onto a warm porcelain CanvasTexture so the face dissolves seamlessly
 * into the sculpted 3D cheeks, jawline, and forehead with ZERO harsh box seam.
 */
function createFeatheredFaceTexture(heroineId: HeroineId): THREE.CanvasTexture {
  const spec = HEROINE_LOOK[heroineId];
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  paintFallbackFace(ctx, spec, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  const img = new Image();
  img.onload = () => {
    const tmp = document.createElement('canvas');
    tmp.width = size;
    tmp.height = size;
    const tctx = tmp.getContext('2d')!;

    // Crop exact measured portrait face region
    const sx = Math.floor(img.naturalWidth * spec.sx);
    const sy = Math.floor(img.naturalHeight * spec.sy);
    const sw = Math.floor(img.naturalWidth * spec.sw);
    const sh = Math.floor(img.naturalHeight * spec.sh);
    tctx.drawImage(img, sx, sy, sw, sh, 0, 0, size, size);

    // Subtle warm porcelain lift so night-lit portrait harmonizes with 3D skin lighting
    tctx.globalCompositeOperation = 'screen';
    tctx.fillStyle = 'rgba(255, 232, 218, 0.12)';
    tctx.fillRect(0, 0, size, size);

    // Gentle outer edge tint toward the heroine's porcelain base color
    tctx.globalCompositeOperation = 'source-atop';
    const edgeTint = tctx.createRadialGradient(
      size * spec.ellipseCx,
      size * spec.ellipseCy,
      size * 0.24,
      size * spec.ellipseCx,
      size * spec.ellipseCy,
      size * 0.48
    );
    edgeTint.addColorStop(0, 'rgba(255,255,255,0)');
    edgeTint.addColorStop(0.68, `${spec.skinHex}33`);
    edgeTint.addColorStop(1, `${spec.skinHex}ee`);
    tctx.fillStyle = edgeTint;
    tctx.fillRect(0, 0, size, size);

    // Soft elliptical alpha feather mask (opaque core facial features -> transparent rim)
    tctx.save();
    tctx.globalCompositeOperation = 'destination-in';
    tctx.translate(size * spec.ellipseCx, size * spec.ellipseCy);
    tctx.scale(spec.ellipseRx, spec.ellipseRy);
    const maskGrad = tctx.createRadialGradient(0, -0.02, 0.0, 0, 0, 1.0);
    maskGrad.addColorStop(0.0, 'rgba(255,255,255,1)');
    maskGrad.addColorStop(0.56, 'rgba(255,255,255,1)');
    maskGrad.addColorStop(0.72, 'rgba(255,255,255,0.82)');
    maskGrad.addColorStop(0.86, 'rgba(255,255,255,0.36)');
    maskGrad.addColorStop(0.95, 'rgba(255,255,255,0.08)');
    maskGrad.addColorStop(1.0, 'rgba(255,255,255,0)');
    tctx.fillStyle = maskGrad;
    tctx.beginPath();
    tctx.arc(0, 0, 1.02, 0, Math.PI * 2);
    tctx.fill();
    tctx.restore();

    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(tmp, 0, 0);
    tex.needsUpdate = true;
  };
  img.src = `/portraits/${heroineId}.jpg`;

  return tex;
}

function createBubbleSprite(text: string, accent: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 112;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = 'rgba(10, 14, 34, 0.86)';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(14, 14, 484, 82, 26);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fff5fb';
  ctx.font = '600 24px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const trimmed = text.length > 22 ? `${text.slice(0, 21)}…` : text;
  ctx.fillText(trimmed, 256, 56, 448);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------------------------------------------------------------------------
// Sculptural geometry helpers
// ---------------------------------------------------------------------------

/**
 * Generates a gently pleated silk skirt via LatheGeometry with radial sinusoidal
 * folds for crisp couture drapery in a single lightweight draw call.
 */
function createPleatedSkirtGeometry(
  topRadius: number,
  bottomRadius: number,
  height: number,
  pleatCount: number,
  pleatDepth: number,
  radialSegments = 28
): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 6;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    // Slight tulip-bell couture flare
    const flare = Math.pow(t, 1.18);
    const r = topRadius + (bottomRadius - topRadius) * flare;
    const y = -t * height;
    pts.push(new THREE.Vector2(r, y));
  }
  const geo = new THREE.LatheGeometry(pts, radialSegments);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = Math.min(1, Math.max(0, -y / Math.max(0.001, height)));
    const angle = Math.atan2(z, x);
    const wave = 1 + Math.sin(angle * pleatCount) * pleatDepth * Math.pow(t, 0.85);
    pos.setX(i, x * wave);
    pos.setZ(i, z * wave);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sleek tapered curved hair lock using TubeGeometry with radial taper.
 */
function createHairLockMesh(
  points: THREE.Vector3[],
  baseRadius: number,
  tipRadius: number,
  flattenZ: number,
  mat: THREE.Material,
  tubularSegments = 10,
  radialSegments = 7
): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, tubularSegments, 1, radialSegments, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const ringStride = radialSegments + 1;

  for (let s = 0; s <= tubularSegments; s++) {
    const t = s / tubularSegments;
    const center = curve.getPointAt(t);
    // Fuller mid-strand, softly pointed tip
    const radius = baseRadius * (1 - t * t) + tipRadius * (t * t) + Math.sin(t * Math.PI) * baseRadius * 0.16;
    for (let j = 0; j < ringStride; j++) {
      const idx = s * ringStride + j;
      const dx = pos.getX(idx) - center.x;
      const dy = pos.getY(idx) - center.y;
      const dz = pos.getZ(idx) - center.z;
      pos.setXYZ(idx, center.x + dx * radius, center.y + dy * radius, center.z + dz * radius * flattenZ);
    }
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

/**
 * Builds a refined egg-shaped adult female cranium with softer cheekbones & tapered chin.
 */
function createSculptedHeadGeometry(radius: number): THREE.SphereGeometry {
  const geo = new THREE.SphereGeometry(radius, 22, 18);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const ny = y / radius; // -1 chin .. +1 crown
    if (ny < 0) {
      // Gently taper jaw/chin
      const taper = 1 - Math.abs(ny) * 0.24;
      x *= taper;
      z *= 1 - Math.abs(ny) * 0.12;
      // Subtle chin contour slightly forward
      if (z > 0 && ny < -0.55) z += radius * 0.06 * (1 - Math.abs(ny + 0.85));
    } else {
      // Slightly fuller upper cranium
      x *= 1 + ny * 0.04;
    }
    pos.setXYZ(i, x * 0.91, y * 1.09, z * 0.96);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Matches the sculpted face surface contour closely so the feathered oval portrait
 * wraps seamlessly across the forehead, cheeks, and jawline with zero clipping.
 */
function createFaceMaskGeometry(radius: number): THREE.SphereGeometry {
  const geo = new THREE.SphereGeometry(
    radius,
    22,
    18,
    -Math.PI * 0.29,
    Math.PI * 0.58,
    Math.PI * 0.23,
    Math.PI * 0.58
  );
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    const ny = y / radius;
    if (ny < 0) {
      const taper = 1 - Math.abs(ny) * 0.24;
      z *= taper;
      x *= 1 - Math.abs(ny) * 0.12;
      if (x < 0 && ny < -0.55) x -= radius * 0.06 * (1 - Math.abs(ny + 0.85));
    } else {
      z *= 1 + ny * 0.04;
    }
    // Scale prior to +90deg Y rotation so axes match createSculptedHeadGeometry
    pos.setXYZ(i, x * 0.96, y * 1.09, z * 0.91);
  }
  geo.rotateY(Math.PI * 0.5);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an articulated slender female leg segment (thigh or calf) via LatheGeometry.
 */
function createThighGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.041, -0.405), // knee
    new THREE.Vector2(0.045, -0.34),
    new THREE.Vector2(0.054, -0.24),
    new THREE.Vector2(0.063, -0.14),
    new THREE.Vector2(0.071, -0.04),
    new THREE.Vector2(0.069, 0.02),
  ];
  return new THREE.LatheGeometry(pts, 14);
}

function createCalfGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.030, -0.39), // ankle
    new THREE.Vector2(0.034, -0.31),
    new THREE.Vector2(0.046, -0.20),
    new THREE.Vector2(0.053, -0.11), // sculpted calf muscle
    new THREE.Vector2(0.049, -0.04),
    new THREE.Vector2(0.042, 0.015), // knee socket
  ];
  return new THREE.LatheGeometry(pts, 14);
}

function createSculptedTorsoGeometry(): THREE.LatheGeometry {
  // Runs from lower pelvis (y=0.00) smoothly up to sloped clavicle shelf (y=0.525)
  const pts = [
    new THREE.Vector2(0.118, -0.01),
    new THREE.Vector2(0.150, 0.04), // pelvis / hip fullness
    new THREE.Vector2(0.144, 0.11),
    new THREE.Vector2(0.112, 0.19), // tapered waist
    new THREE.Vector2(0.104, 0.24), // narrowest natural waist
    new THREE.Vector2(0.118, 0.31), // ribcage
    new THREE.Vector2(0.135, 0.39), // bust line
    new THREE.Vector2(0.133, 0.45), // upper chest
    new THREE.Vector2(0.142, 0.495), // clavicle / shoulder breadth
    new THREE.Vector2(0.088, 0.525), // neck base transition
  ];
  return new THREE.LatheGeometry(pts, 18);
}

function createSlenderArmSegment(topR: number, midR: number, botR: number, length: number): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(botR, -length),
    new THREE.Vector2(botR * 1.06, -length * 0.72),
    new THREE.Vector2(midR, -length * 0.42),
    new THREE.Vector2(topR, -length * 0.1),
    new THREE.Vector2(topR * 0.88, 0.015),
  ];
  return new THREE.LatheGeometry(pts, 12);
}

// ---------------------------------------------------------------------------
// 1. Exquisite Realistic Human Heroine Rig (1.68m, 7.5-head adult proportions)
// ---------------------------------------------------------------------------

/**
 * True 1.68m Realistic Human-Proportioned (7.5-head adult anatomy) 3D Heroine Rig!
 * Stands eye-to-eye with the player's 1.72m first-person camera, with real walking gait,
 * knee articulation, breathing, eye-contact head tracking, couture layered silk garments,
 * flowing multi-strand hair/ribbons, and seamless feathered portrait face mapping.
 */
export class RealisticHeroineRig {
  public readonly root = new THREE.Group();
  public readonly headPivot = new THREE.Group();
  public readonly leftLegPivot = new THREE.Group();
  public readonly rightLegPivot = new THREE.Group();
  public readonly leftArmPivot = new THREE.Group();
  public readonly rightArmPivot = new THREE.Group();
  public readonly artifactGroup = new THREE.Group();
  public readonly auraLight: THREE.PointLight;
  public readonly heroineId: HeroineId;

  private readonly torsoGroup = new THREE.Group();
  private readonly leftKneePivot = new THREE.Group();
  private readonly rightKneePivot = new THREE.Group();
  private readonly leftElbowPivot = new THREE.Group();
  private readonly rightElbowPivot = new THREE.Group();
  private readonly hairFlow = new THREE.Group();
  private readonly ribbonPivots: THREE.Group[] = [];
  private readonly capePivot: THREE.Group | null = null;
  private readonly overskirtGroup = new THREE.Group();
  private readonly grimoirePages: THREE.Mesh[] = [];
  private readonly orbitNodes: THREE.Object3D[] = [];
  private readonly haloRings: THREE.Object3D[] = [];
  private readonly speechSprite: THREE.Sprite;
  private readonly nameSprite: THREE.Sprite;
  private readonly tmpLocalCam = new THREE.Vector3();
  private lastSpeech = '';

  constructor(heroineId: HeroineId) {
    this.heroineId = heroineId;
    const def = HEROINE_MAP[heroineId];
    const look = HEROINE_LOOK[heroineId];

    // --- Curated Couture Materials ---
    const skinMat = new THREE.MeshStandardMaterial({
      color: look.skinHex,
      roughness: 0.58,
      metalness: 0.02,
      emissive: '#2c1b18',
      emissiveIntensity: 0.09,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      map: getHairStrandTexture(heroineId),
      color: '#ffffff',
      roughness: 0.42,
      metalness: 0.14,
    });

    const clothPrimary =
      heroineId === 'liyue' ? '#241f4e' : heroineId === 'feiyan' ? '#7b172a' : '#182f5c';
    const clothSecondary =
      heroineId === 'liyue' ? '#ece7f9' : heroineId === 'feiyan' ? '#4a2920' : '#111d36';
    const clothAccent =
      heroineId === 'liyue' ? '#dfd9f4' : heroineId === 'feiyan' ? '#d9a44a' : '#58d5ee';

    const dressMat = new THREE.MeshStandardMaterial({
      color: clothPrimary,
      roughness: 0.62,
      metalness: 0.12,
      side: THREE.DoubleSide,
    });
    const secondaryMat = new THREE.MeshStandardMaterial({
      color: clothSecondary,
      roughness: 0.55,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: clothAccent,
      roughness: 0.28,
      metalness: 0.72,
    });
    const glowTrimMat = new THREE.MeshStandardMaterial({
      color: def.accentColor,
      emissive: def.glowColor,
      emissiveIntensity: heroineId === 'xiyin' ? 0.72 : 0.35,
      roughness: 0.3,
      metalness: 0.45,
    });
    const bootMat = new THREE.MeshStandardMaterial({
      color: heroineId === 'liyue' ? '#dcd5f0' : heroineId === 'feiyan' ? '#321c20' : '#1c243a',
      roughness: 0.42,
      metalness: 0.22,
    });
    const overskirtMat = new THREE.MeshStandardMaterial({
      map: heroineId === 'liyue' ? getStarVeilTexture() : undefined,
      color: heroineId === 'liyue' ? '#d9d0fb' : heroineId === 'feiyan' ? '#c82d46' : '#3a86b8',
      emissive: heroineId === 'liyue' ? '#9575f5' : heroineId === 'feiyan' ? '#991b2e' : '#0284c7',
      emissiveIntensity: 0.28,
      roughness: 0.36,
      metalness: 0.12,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const thighGeo = createThighGeometry();
    const calfGeo = createCalfGeometry();

    // --- 1. Refined Articulated Adult Legs & Tailored Heeled Boots (0.00m -> 0.87m) ---
    const buildLeg = (hipPivot: THREE.Group, kneePivot: THREE.Group, xPos: number) => {
      hipPivot.position.set(xPos, 0.87, 0);
      const stockingMat =
        heroineId === 'liyue'
          ? skinMat
          : new THREE.MeshStandardMaterial({
              color: heroineId === 'feiyan' ? '#2c1820' : '#1b2238',
              roughness: 0.65,
              metalness: 0.05,
            });
      const thigh = new THREE.Mesh(thighGeo, heroineId === 'xiyin' ? stockingMat : skinMat);
      hipPivot.add(thigh);

      // Subtle knee joint cap
      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), heroineId === 'xiyin' ? stockingMat : skinMat);
      knee.position.y = -0.395;
      hipPivot.add(knee);

      // Articulated knee pivot
      kneePivot.position.set(0, -0.40, 0);
      hipPivot.add(kneePivot);

      const calf = new THREE.Mesh(calfGeo, bootMat);
      kneePivot.add(calf);

      // Decorative boot cuff band with gold/silver trim
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.009, 6, 16), accentMat);
      cuff.rotation.x = Math.PI * 0.5;
      cuff.position.y = -0.02;
      kneePivot.add(cuff);

      // Tailored boot foot with rounded vamp and 3cm heeled sole resting at y=-0.47 (-0.87 world)
      const vamp = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.095, 5, 10), bootMat);
      vamp.rotation.x = Math.PI * 0.5;
      vamp.scale.set(1.02, 0.85, 0.82);
      vamp.position.set(0, -0.425, 0.055);
      kneePivot.add(vamp);

      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.014, 0.145), accentMat);
      sole.position.set(0, -0.452, 0.055);
      kneePivot.add(sole);

      const heel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.011, 0.046, 8), bootMat);
      heel.position.set(0, -0.44, -0.018);
      kneePivot.add(heel);

      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.022, 0.008), accentMat);
      buckle.position.set(0, -0.35, 0.036);
      kneePivot.add(buckle);

      this.root.add(hipPivot);
    };
    buildLeg(this.leftLegPivot, this.leftKneePivot, -0.088);
    buildLeg(this.rightLegPivot, this.rightKneePivot, 0.088);

    // --- 2. Sculpted Pelvis, Slender Waist, Bust, Clavicles & Couture Bodice (0.87m -> 1.40m) ---
    this.torsoGroup.position.set(0, 0.87, 0);
    this.root.add(this.torsoGroup);

    const torsoGeo = createSculptedTorsoGeometry();
    const torsoMesh = new THREE.Mesh(torsoGeo, dressMat);
    torsoMesh.scale.set(1.05, 1, 0.72);
    this.torsoGroup.add(torsoMesh);

    // Sculpted subtle bust fullness harmonized inside the bodice
    for (const side of [-1, 1]) {
      const bust = new THREE.Mesh(
        new THREE.SphereGeometry(0.069, 12, 10),
        heroineId === 'liyue' ? secondaryMat : dressMat
      );
      bust.scale.set(0.95, 0.92, 0.88);
      bust.position.set(side * 0.054, 0.39, 0.062);
      this.torsoGroup.add(bust);
    }

    // Upper chest / décolleté skin & graceful collarbone ridge
    if (heroineId === 'liyue' || heroineId === 'xiyin') {
      const chestSkin = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.118, 0.095, 14), skinMat);
      chestSkin.scale.set(1.1, 1, 0.7);
      chestSkin.position.set(0, 0.485, 0.014);
      this.torsoGroup.add(chestSkin);
    }
    const collarbone = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.008, 6, 16, Math.PI * 0.85), skinMat);
    collarbone.rotation.set(Math.PI * 0.48, 0, Math.PI * 0.08);
    collarbone.position.set(0, 0.495, 0.042);
    this.torsoGroup.add(collarbone);

    // Sloped graceful shoulder caps
    for (const side of [-1, 1]) {
      const shoulderCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.052, 10, 8),
        heroineId === 'liyue' ? skinMat : dressMat
      );
      shoulderCap.scale.set(1.12, 0.82, 0.92);
      shoulderCap.position.set(side * 0.158, 0.48, -0.002);
      this.torsoGroup.add(shoulderCap);
    }

    // Sculpted waist belt / obi sash & front centerpiece gem
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.019, 8, 24), accentMat);
    belt.rotation.x = Math.PI * 0.5;
    belt.scale.set(1.06, 0.74, 1);
    belt.position.set(0, 0.215, 0.002);
    this.torsoGroup.add(belt);

    const brooch = new THREE.Mesh(new THREE.OctahedronGeometry(0.022), glowTrimMat);
    brooch.scale.set(0.9, 1.15, 0.55);
    brooch.position.set(0, 0.218, 0.095);
    this.torsoGroup.add(brooch);

    // Layered pleated silk skirt + translucent starlight overskirt
    const skirtHeight = heroineId === 'liyue' ? 0.79 : heroineId === 'feiyan' ? 0.50 : 0.65;
    const skirtBottomR = heroineId === 'liyue' ? 0.37 : heroineId === 'feiyan' ? 0.29 : 0.31;
    const skirt = new THREE.Mesh(
      createPleatedSkirtGeometry(0.132, skirtBottomR, skirtHeight, 12, 0.055, 28),
      dressMat
    );
    skirt.scale.set(1.05, 1, 0.86);
    skirt.position.y = 0.14;
    this.torsoGroup.add(skirt);

    const skirtHem = new THREE.Mesh(new THREE.TorusGeometry(skirtBottomR * 0.99, 0.011, 6, 30), accentMat);
    skirtHem.rotation.x = Math.PI * 0.5;
    skirtHem.scale.set(1.05, 0.86, 1);
    skirtHem.position.y = 0.14 - skirtHeight;
    this.torsoGroup.add(skirtHem);

    // Translucent outer starlight chiffon overskirt
    const overskirt = new THREE.Mesh(
      createPleatedSkirtGeometry(0.145, skirtBottomR + 0.07, skirtHeight * 0.92, 10, 0.085, 28),
      overskirtMat
    );
    overskirt.scale.set(1.08, 1, 0.9);
    overskirt.position.y = 0.165;
    this.overskirtGroup.add(overskirt);
    this.torsoGroup.add(this.overskirtGroup);

    // Flowing waist sash ribbons (sway smoothly when walking!)
    const ribbonCount = heroineId === 'liyue' ? 3 : 2;
    for (let i = 0; i < ribbonCount; i++) {
      const rp = new THREE.Group();
      const spread = ribbonCount === 3 ? (i - 1) * 0.085 : (i === 0 ? -0.07 : 0.07);
      rp.position.set(spread, 0.19, -0.088);
      const ribbonLen = heroineId === 'liyue' ? 0.56 : 0.44;
      const ribbon = new THREE.Mesh(
        new THREE.BoxGeometry(0.036, ribbonLen, 0.008),
        i === 1 && ribbonCount === 3 ? accentMat : overskirtMat
      );
      ribbon.position.y = -ribbonLen * 0.5;
      rp.add(ribbon);
      const tailGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.014), accentMat);
      tailGem.position.y = -ribbonLen;
      rp.add(tailGem);
      this.ribbonPivots.push(rp);
      this.torsoGroup.add(rp);
    }

    // --- Heroine-Specific Couture Details ---
    if (heroineId === 'liyue') {
      // Pearl-embroidered halter straps matching liyue.jpg
      for (const side of [-1, 1]) {
        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.24, 0.014), accentMat);
        strap.position.set(side * 0.068, 0.46, 0.072);
        strap.rotation.z = side * 0.28;
        strap.rotation.x = -0.32;
        this.torsoGroup.add(strap);
      }
      // Translucent starry veil cloak cascading from off-shoulder drapes
      const veilPivot = new THREE.Group();
      veilPivot.position.set(0, 0.44, -0.095);
      const veil = new THREE.Mesh(
        createPleatedSkirtGeometry(0.18, 0.44, 1.05, 8, 0.09, 22),
        overskirtMat
      );
      veil.scale.set(1.1, 1, 0.36);
      veil.rotation.x = 0.12;
      veilPivot.add(veil);
      this.capePivot = veilPivot;
      this.torsoGroup.add(veilPivot);
    } else if (heroineId === 'feiyan') {
      // Cross-collar gold-edged martial jacket lapel + leather strap matching feiyan.jpg
      for (const side of [-1, 1]) {
        const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.25, 0.016), accentMat);
        lapel.position.set(side * 0.042, 0.445, 0.092);
        lapel.rotation.z = side * 0.46;
        lapel.rotation.x = -0.22;
        this.torsoGroup.add(lapel);
      }
      const crossStrap = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.42, 0.018), secondaryMat);
      crossStrap.position.set(0.01, 0.37, 0.095);
      crossStrap.rotation.z = -0.68;
      this.torsoGroup.add(crossStrap);

      // Sculpted layered leather-and-gold knightly pauldrons
      for (const side of [-1, 1]) {
        const pauldronTop = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 8), secondaryMat);
        pauldronTop.scale.set(1.12, 0.52, 0.96);
        pauldronTop.position.set(side * 0.182, 0.50, 0);
        pauldronTop.rotation.z = -side * 0.28;
        this.torsoGroup.add(pauldronTop);

        const pauldronRim = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.011, 6, 16, Math.PI), accentMat);
        pauldronRim.position.set(side * 0.188, 0.478, 0);
        pauldronRim.rotation.set(Math.PI * 0.5, 0, side > 0 ? 0 : Math.PI);
        this.torsoGroup.add(pauldronRim);

        const lowerPlate = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.064, 0.075, 10, 1, true), secondaryMat);
        lowerPlate.position.set(side * 0.20, 0.425, 0);
        lowerPlate.rotation.z = -side * 0.18;
        this.torsoGroup.add(lowerPlate);
      }

      // Flowing crimson scarf / capelet trailing behind shoulders
      const scarfPivot = new THREE.Group();
      scarfPivot.position.set(0, 0.505, -0.09);
      const scarf = new THREE.Mesh(
        createPleatedSkirtGeometry(0.11, 0.24, 0.68, 5, 0.08, 16),
        new THREE.MeshStandardMaterial({
          color: '#b01e33',
          emissive: '#7f1d1d',
          emissiveIntensity: 0.22,
          roughness: 0.55,
          side: THREE.DoubleSide,
        })
      );
      scarf.scale.set(1.12, 1, 0.34);
      scarf.rotation.x = 0.2;
      scarfPivot.add(scarf);
      this.capePivot = scarfPivot;
      this.torsoGroup.add(scarfPivot);
    } else {
      // Xiyin: midnight-sapphire scholar cloak hood mantle with cyan luminous piping!
      const hoodMantle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.135, 0.255, 0.28, 18, 1, true),
        dressMat
      );
      hoodMantle.position.set(0, 0.43, -0.02);
      this.torsoGroup.add(hoodMantle);

      const hoodPiping = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.008, 6, 28), glowTrimMat);
      hoodPiping.rotation.x = Math.PI * 0.5;
      hoodPiping.position.set(0, 0.29, -0.02);
      this.torsoGroup.add(hoodPiping);

      // Draped scholar hood resting softly behind neck
      const hoodBack = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10, 0, Math.PI, 0, Math.PI * 0.65), dressMat);
      hoodBack.rotation.set(0.35, Math.PI, 0);
      hoodBack.scale.set(1.08, 0.72, 0.86);
      hoodBack.position.set(0, 0.52, -0.09);
      this.torsoGroup.add(hoodBack);

      // Hanging prism crystal pendant matching xiyin.jpg!
      const chain = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.003, 5, 16, Math.PI), accentMat);
      chain.rotation.x = 0.6;
      chain.rotation.z = Math.PI;
      chain.position.set(0, 0.495, 0.065);
      this.torsoGroup.add(chain);

      const pendant = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.018),
        new THREE.MeshBasicMaterial({ color: '#a5f3fc' })
      );
      pendant.scale.set(0.65, 1.45, 0.65);
      pendant.position.set(0, 0.425, 0.105);
      this.torsoGroup.add(pendant);

      // Midnight cloak back drape
      const cloakPivot = new THREE.Group();
      cloakPivot.position.set(0, 0.46, -0.095);
      const cloak = new THREE.Mesh(
        createPleatedSkirtGeometry(0.16, 0.36, 0.82, 7, 0.07, 18),
        dressMat
      );
      cloak.scale.set(1.05, 1, 0.35);
      cloak.rotation.x = 0.14;
      cloakPivot.add(cloak);
      const cloakEdge = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.007, 5, 22, Math.PI), glowTrimMat);
      cloakEdge.rotation.set(Math.PI * 0.5 + 0.14, 0, Math.PI);
      cloakEdge.scale.set(1.05, 0.36, 1);
      cloakEdge.position.set(0, -0.82, -0.11);
      cloakPivot.add(cloakEdge);
      this.capePivot = cloakPivot;
      this.torsoGroup.add(cloakPivot);
    }

    // --- 3. Slender Articulated Arms, Couture Sleeves & Sculpted Hands ---
    const upperArmGeo = createSlenderArmSegment(0.036, 0.032, 0.028, 0.25);
    const forearmGeo = createSlenderArmSegment(0.028, 0.025, 0.021, 0.24);

    const buildArm = (shoulderPivot: THREE.Group, elbowPivot: THREE.Group, side: -1 | 1) => {
      shoulderPivot.position.set(side * 0.174, 0.476, 0);
      const upper = new THREE.Mesh(upperArmGeo, heroineId === 'liyue' ? skinMat : dressMat);
      shoulderPivot.add(upper);

      // Draped off-shoulder translucent sleeve band for Liyue
      if (heroineId === 'liyue') {
        const sleeveDrape = new THREE.Mesh(
          new THREE.CylinderGeometry(0.044, 0.078, 0.26, 12, 1, true),
          overskirtMat
        );
        sleeveDrape.position.set(side * 0.008, -0.15, 0);
        shoulderPivot.add(sleeveDrape);
      }

      elbowPivot.position.set(0, -0.248, 0);
      elbowPivot.rotation.x = -0.24; // gentle poised forward bend
      shoulderPivot.add(elbowPivot);

      const forearmMat = heroineId === 'feiyan' ? secondaryMat : skinMat;
      const fore = new THREE.Mesh(forearmGeo, forearmMat);
      elbowPivot.add(fore);

      const wristCuff = new THREE.Mesh(
        new THREE.TorusGeometry(0.023, 0.006, 6, 12),
        heroineId === 'xiyin' ? glowTrimMat : accentMat
      );
      wristCuff.rotation.x = Math.PI * 0.5;
      wristCuff.position.y = -0.22;
      elbowPivot.add(wristCuff);

      // Refined sculpted hand (flattened palm + finger silhouette + thumb)
      const handMat = heroineId === 'xiyin' ? secondaryMat : skinMat;
      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.068, 0.042), handMat);
      palm.position.set(0, -0.268, 0.005);
      elbowPivot.add(palm);

      const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.028, 4, 6), handMat);
      thumb.position.set(-side * 0.005, -0.262, 0.026);
      thumb.rotation.x = 0.48;
      elbowPivot.add(thumb);

      this.torsoGroup.add(shoulderPivot);
    };
    buildArm(this.leftArmPivot, this.leftElbowPivot, -1);
    buildArm(this.rightArmPivot, this.rightElbowPivot, 1);

    // Subtle poised outward arm stance
    this.leftArmPivot.rotation.z = 0.14;
    this.rightArmPivot.rotation.z = -0.14;

    // --- 4. Slender Neck + Sculpted 0.224m Head + Feathered Oval Portrait Face ---
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.048, 0.115, 12), skinMat);
    neck.position.set(0, 0.548, 0.005);
    neck.rotation.x = 0.04;
    this.torsoGroup.add(neck);

    // Sculpted high collar for Feiyan
    if (heroineId === 'feiyan') {
      const collarRing = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.045, 14, 1, true), dressMat);
      collarRing.position.set(0, 0.525, 0.005);
      this.torsoGroup.add(collarRing);
      const collarGold = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.006, 5, 16), accentMat);
      collarGold.rotation.x = Math.PI * 0.5;
      collarGold.position.set(0, 0.548, 0.005);
      this.torsoGroup.add(collarGold);
    }

    this.headPivot.position.set(0, 0.60, 0.006);
    this.torsoGroup.add(this.headPivot);

    const headBase = new THREE.Mesh(createSculptedHeadGeometry(0.105), skinMat);
    headBase.position.y = 0.105;
    this.headPivot.add(headBase);

    // Seamless feathered oval portrait face blended directly over the 3D porcelain head
    const faceMat = new THREE.MeshStandardMaterial({
      map: createFeatheredFaceTexture(heroineId),
      transparent: true,
      depthWrite: false,
      roughness: 0.54,
      metalness: 0.02,
      emissive: '#38221e',
      emissiveIntensity: 0.12,
    });
    const faceMesh = new THREE.Mesh(createFaceMaskGeometry(0.1085), faceMat);
    faceMesh.position.y = 0.105;
    this.headPivot.add(faceMesh);

    // Sculpted delicate ears & dainty drop earrings
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 6), skinMat);
      ear.scale.set(0.42, 1.08, 0.72);
      ear.position.set(side * 0.094, 0.102, -0.012);
      this.headPivot.add(ear);

      const earring = new THREE.Mesh(new THREE.OctahedronGeometry(0.009), accentMat);
      earring.position.set(side * 0.098, 0.072, -0.01);
      this.headPivot.add(earring);
    }

    // --- 5. Intricate Multi-Strand 3D Hair Framing the Face + Crown Ornaments ---
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.112, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat
    );
    hairCap.scale.set(0.95, 1.11, 1.03);
    hairCap.position.set(0, 0.112, -0.012);
    this.headPivot.add(hairCap);

    // Delicate parted layered bangs framing forehead without obscuring portrait eyes
    for (const side of [-1, 1]) {
      const bangOuter = createHairLockMesh(
        [
          new THREE.Vector3(side * 0.006, 0.215, 0.055),
          new THREE.Vector3(side * 0.056, 0.188, 0.092),
          new THREE.Vector3(side * 0.088, 0.132, 0.082),
          new THREE.Vector3(side * 0.096, 0.075, 0.052),
        ],
        0.024,
        0.008,
        0.55,
        hairMat
      );
      this.headPivot.add(bangOuter);

      // Soft cheek-framing side locks cascading gracefully beside jawline
      const sideLock = createHairLockMesh(
        [
          new THREE.Vector3(side * 0.082, 0.155, 0.048),
          new THREE.Vector3(side * 0.098, 0.075, 0.055),
          new THREE.Vector3(side * 0.088, -0.025, 0.042),
          new THREE.Vector3(side * 0.078, heroineId === 'xiyin' ? -0.085 : -0.17, 0.032),
        ],
        0.025,
        0.006,
        0.58,
        hairMat
      );
      this.headPivot.add(sideLock);
    }

    this.hairFlow.position.set(0, 0.095, -0.078);
    this.headPivot.add(this.hairFlow);

    if (heroineId === 'liyue') {
      // Braided silver crown headband + ornate silver crescent moon ornament (viewer-right side!)
      const braid = new THREE.Mesh(
        new THREE.TorusGeometry(0.104, 0.011, 6, 22, Math.PI * 1.15),
        hairMat
      );
      braid.rotation.set(-0.35, 0, Math.PI * -0.07);
      braid.position.set(0, 0.165, 0.015);
      this.headPivot.add(braid);

      const crescentGroup = new THREE.Group();
      crescentGroup.position.set(0.088, 0.175, 0.028);
      crescentGroup.rotation.set(0.18, 0.55, -0.32);
      const crescent = new THREE.Mesh(
        new THREE.TorusGeometry(0.036, 0.007, 6, 18, Math.PI * 1.45),
        accentMat
      );
      crescentGroup.add(crescent);
      const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.01, 8, 8), secondaryMat);
      pearl.position.set(-0.004, 0.008, 0.004);
      crescentGroup.add(pearl);
      this.headPivot.add(crescentGroup);

      // Lush cascading multi-strand silver-lavender waist-length back hair
      const offsets = [-0.075, -0.038, 0, 0.038, 0.075];
      offsets.forEach((ox, idx) => {
        const len = 0.44 + (idx === 2 ? 0.1 : idx === 1 || idx === 3 ? 0.06 : 0);
        const strand = createHairLockMesh(
          [
            new THREE.Vector3(ox * 0.7, 0.06, 0.0),
            new THREE.Vector3(ox * 1.15, -0.11, -0.045),
            new THREE.Vector3(ox * 1.32, -len * 0.65, -0.032),
            new THREE.Vector3(ox * 1.18, -len, -0.058),
          ],
          0.036,
          0.009,
          0.52,
          hairMat
        );
        this.hairFlow.add(strand);
      });
    } else if (heroineId === 'feiyan') {
      // High exuberant auburn ponytail tied with crimson-and-gold bow matching feiyan.jpg
      const ponyRoot = new THREE.Group();
      ponyRoot.position.set(0, 0.145, -0.03);
      const ribbonRing = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.013, 6, 14), accentMat);
      ribbonRing.rotation.x = Math.PI * 0.35;
      ponyRoot.add(ribbonRing);

      // Twin bow loops + streaming crimson ribbon tails
      for (const s of [-1, 1]) {
        const bowLoop = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.009, 6, 12), dressMat);
        bowLoop.position.set(s * 0.038, 0.016, -0.01);
        bowLoop.rotation.z = s * 0.35;
        ponyRoot.add(bowLoop);

        const bowTail = createHairLockMesh(
          [
            new THREE.Vector3(s * 0.018, 0, -0.015),
            new THREE.Vector3(s * 0.065, -0.10, -0.075),
            new THREE.Vector3(s * 0.095, -0.22, -0.12),
          ],
          0.014,
          0.005,
          0.3,
          dressMat
        );
        ponyRoot.add(bowTail);
      }

      // Layered sweeping ponytail plumes
      const plumes = [-0.042, -0.015, 0.015, 0.042];
      plumes.forEach((px, idx) => {
        const drop = 0.44 + (idx === 1 || idx === 2 ? 0.08 : 0);
        const strand = createHairLockMesh(
          [
            new THREE.Vector3(px * 0.3, 0.01, -0.01),
            new THREE.Vector3(px * 1.4, 0.07, -0.09),
            new THREE.Vector3(px * 1.9, -0.14, -0.16),
            new THREE.Vector3(px * 1.5, -drop, -0.14),
          ],
          0.038,
          0.008,
          0.62,
          hairMat
        );
        ponyRoot.add(strand);
      });
      this.hairFlow.add(ponyRoot);
    } else {
      // Xiyin: sleek wavy midnight-teal bob hugging the jawline & nape
      const bobAngles = [-1.15, -0.78, -0.4, 0, 0.4, 0.78, 1.15];
      bobAngles.forEach((a, idx) => {
        const r = 0.098;
        const sx = Math.sin(a) * r;
        const sz = -Math.cos(a) * r * 0.78 + 0.065;
        const len = 0.16 + (idx % 2 === 0 ? 0.03 : 0.0);
        const lock = createHairLockMesh(
          [
            new THREE.Vector3(sx * 0.85, 0.065, sz * 0.6),
            new THREE.Vector3(sx * 1.12, -0.025, sz - 0.018),
            new THREE.Vector3(sx * 1.16, -len * 0.85, sz + 0.005),
            new THREE.Vector3(sx * 1.06, -len, sz - 0.022),
          ],
          0.033,
          0.011,
          0.65,
          hairMat
        );
        this.hairFlow.add(lock);
      });
      // Delicate cyan prism hairpin
      const pin = new THREE.Mesh(new THREE.OctahedronGeometry(0.014), glowTrimMat);
      pin.position.set(-0.082, 0.155, 0.055);
      this.headPivot.add(pin);
    }

    // --- 6. Signature Floating 3D Artifacts ---
    this.artifactGroup.position.set(0.45, 1.34, 0.10);
    if (heroineId === 'liyue') {
      // Orbiting dual-ring celestial astrolabe halo with moonstone core & star-beads
      const outerHalo = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.009, 8, 32), accentMat);
      const innerHalo = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.007, 8, 26), glowTrimMat);
      innerHalo.rotation.x = Math.PI * 0.36;
      const orb = new THREE.Mesh(
        new THREE.SphereGeometry(0.052, 14, 14),
        new THREE.MeshBasicMaterial({ color: '#f5eeff' })
      );
      this.haloRings.push(outerHalo, innerHalo);
      this.artifactGroup.add(outerHalo, innerHalo, orb);

      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const star = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.018),
          new THREE.MeshBasicMaterial({ color: '#fde68a' })
        );
        star.position.set(Math.cos(a) * 0.185, Math.sin(a) * 0.185, 0);
        outerHalo.add(star);
      }
    } else if (heroineId === 'feiyan') {
      // Floating ember-etched knightly longsword
      const swordGroup = new THREE.Group();
      swordGroup.rotation.z = 0.24;

      const bladeMat = new THREE.MeshStandardMaterial({
        color: '#ff9b85',
        emissive: '#ff5226',
        emissiveIntensity: 0.92,
        metalness: 0.65,
        roughness: 0.18,
      });
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.78, 0.012), bladeMat);
      blade.position.y = 0.16;
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.16, 4), bladeMat);
      tip.rotation.y = Math.PI * 0.25;
      tip.scale.set(1.05, 1, 0.36);
      tip.position.y = 0.63;

      const crossguard = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.032, 0.034), accentMat);
      crossguard.position.y = -0.22;
      const guardGem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.024),
        new THREE.MeshBasicMaterial({ color: '#ff2e5f' })
      );
      guardGem.position.set(0, -0.22, 0.018);

      const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.017, 0.19, 8), secondaryMat);
      hilt.position.y = -0.33;
      const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.026), accentMat);
      pommel.position.y = -0.44;

      const emberRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.095, 0.006, 6, 20),
        new THREE.MeshBasicMaterial({ color: '#ffb36b' })
      );
      emberRing.position.y = 0.14;
      emberRing.rotation.x = Math.PI * 0.5;
      this.haloRings.push(emberRing);

      swordGroup.add(blade, tip, crossguard, guardGem, hilt, pommel, emberRing);
      this.artifactGroup.add(swordGroup);
    } else {
      // Xiyin: Floating open grimoire with animated glowing pages + orbiting prism octahedra!
      const coverMat = new THREE.MeshStandardMaterial({
        color: '#172d58',
        metalness: 0.35,
        roughness: 0.48,
      });
      const spine = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.26, 0.04), accentMat);
      spine.rotation.x = -0.42;
      this.artifactGroup.add(spine);

      const pageTex = getGrimoirePageTexture();
      const pageMat = new THREE.MeshBasicMaterial({ map: pageTex, side: THREE.DoubleSide });

      for (const s of [-1, 1]) {
        const board = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.25, 0.014), coverMat);
        board.position.set(s * 0.082, 0.015, 0.01);
        board.rotation.set(-0.42, -s * 0.32, 0);
        this.artifactGroup.add(board);

        const page = new THREE.Mesh(new THREE.PlaneGeometry(0.135, 0.225), pageMat);
        page.position.set(s * 0.072, 0.028, 0.024);
        page.rotation.set(-0.42, -s * 0.22, 0);
        this.grimoirePages.push(page);
        this.artifactGroup.add(page);
      }

      // 3 orbiting prism crystal octahedra
      const prismMat = new THREE.MeshStandardMaterial({
        color: '#a5f3fc',
        emissive: '#22d3ee',
        emissiveIntensity: 0.9,
        metalness: 0.3,
        roughness: 0.12,
      });
      for (let i = 0; i < 3; i++) {
        const prism = new THREE.Mesh(new THREE.OctahedronGeometry(0.038), prismMat);
        prism.scale.set(0.75, 1.38, 0.75);
        this.orbitNodes.push(prism);
        this.artifactGroup.add(prism);
      }
    }
    this.root.add(this.artifactGroup);

    // Subtle personality point light illuminating her face & nearby ground at night
    this.auraLight = new THREE.PointLight(def.glowColor, 1.5, 9.5, 1.8);
    this.auraLight.position.set(0, 1.48, 0.42);
    this.root.add(this.auraLight);

    // Clean 3D Nameplate Sprite above head
    const nameTex = createBubbleSprite(`${def.name} · ${def.title}`, def.accentColor);
    this.nameSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: nameTex, transparent: true, depthTest: false })
    );
    this.nameSprite.position.set(0, 1.96, 0);
    this.nameSprite.scale.set(1.15, 0.25, 1);
    this.root.add(this.nameSprite);

    // Dynamic 3D Dialogue Speech Bubble
    this.speechSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ transparent: true, depthTest: false, opacity: 0 })
    );
    this.speechSprite.position.set(0, 2.28, 0);
    this.speechSprite.scale.set(2.3, 0.5, 1);
    this.root.add(this.speechSprite);
  }

  public updateVisual(
    elapsed: number,
    moveSpeed: number,
    cameraPos: THREE.Vector3,
    speechText: string,
    speechTimer: number
  ): void {
    const walking = moveSpeed > 0.4;
    const walkBlend = Math.min(1, moveSpeed / 4.2);
    const phase = elapsed * 8.0;
    const stride = walking ? Math.sin(phase) * 0.44 * walkBlend : 0;

    // Natural articulated adult walking gait with subtle knee bend on back-swing
    this.leftLegPivot.rotation.x = stride;
    this.rightLegPivot.rotation.x = -stride;
    this.leftKneePivot.rotation.x = walking ? Math.max(0, Math.sin(phase + 0.65)) * 0.48 * walkBlend : 0;
    this.rightKneePivot.rotation.x = walking ? Math.max(0, -Math.sin(phase + 0.65)) * 0.48 * walkBlend : 0;

    // Graceful counter-swinging arms with subtle poise when idle
    const breathe = Math.sin(elapsed * 2.1);
    this.leftArmPivot.rotation.x = -stride * 0.58 + breathe * 0.025;
    this.rightArmPivot.rotation.x = stride * 0.58 - breathe * 0.025;
    this.leftArmPivot.rotation.z = 0.14 + breathe * 0.02;
    this.rightArmPivot.rotation.z = -0.14 - breathe * 0.02;
    this.leftElbowPivot.rotation.x = -0.24 - (walking ? Math.abs(stride) * 0.25 : breathe * 0.03);
    this.rightElbowPivot.rotation.x = -0.24 - (walking ? Math.abs(stride) * 0.25 : breathe * 0.03);

    // Breathing chest/shoulder lift & subtle stride bounce
    this.torsoGroup.position.y = 0.87 + (walking ? Math.abs(Math.sin(phase)) * 0.026 * walkBlend : breathe * 0.011);
    this.torsoGroup.rotation.y = walking ? Math.sin(phase) * 0.05 * walkBlend : Math.sin(elapsed * 0.7) * 0.025;
    this.torsoGroup.rotation.x = walking ? 0.055 * walkBlend : breathe * 0.012;

    // Soft flowing hair, overskirt, ribbons & cape/veil breeze sway
    const breeze = Math.sin(elapsed * 2.7);
    this.hairFlow.rotation.x = 0.05 + breeze * 0.045 + walkBlend * 0.2;
    this.hairFlow.rotation.z = Math.sin(elapsed * 1.9) * 0.035;
    this.overskirtGroup.rotation.x = walkBlend * 0.1 + breeze * 0.02;
    if (this.capePivot) {
      this.capePivot.rotation.x = 0.06 + walkBlend * 0.26 + breeze * 0.05;
    }
    for (let i = 0; i < this.ribbonPivots.length; i++) {
      this.ribbonPivots[i].rotation.x = 0.08 + walkBlend * 0.34 + Math.sin(elapsed * 3.1 + i * 0.9) * 0.07;
      this.ribbonPivots[i].rotation.z = Math.cos(elapsed * 2.3 + i * 1.1) * 0.06;
    }

    // Floating signature artifact animations (zero allocations)
    this.artifactGroup.position.y = 1.34 + Math.sin(elapsed * 2.6) * 0.075;
    this.artifactGroup.rotation.y = elapsed * (this.heroineId === 'xiyin' ? 0.6 : 0.95);
    if (this.haloRings.length === 2) {
      this.haloRings[0].rotation.z = elapsed * 0.9;
      this.haloRings[1].rotation.y = -elapsed * 1.35;
    } else if (this.haloRings.length === 1) {
      this.haloRings[0].rotation.z = elapsed * 2.4;
    }
    if (this.grimoirePages.length === 2) {
      const flap = Math.sin(elapsed * 3.4) * 0.14;
      this.grimoirePages[0].rotation.y = 0.22 + flap;
      this.grimoirePages[1].rotation.y = -0.22 - flap;
    }
    for (let i = 0; i < this.orbitNodes.length; i++) {
      const angle = elapsed * 2.1 + (i * Math.PI * 2) / this.orbitNodes.length;
      const node = this.orbitNodes[i];
      node.position.set(Math.cos(angle) * 0.16, 0.22 + Math.sin(elapsed * 3.0 + i) * 0.035, Math.sin(angle) * 0.16);
      node.rotation.y = elapsed * 2.5 + i;
    }

    // Warm eye-contact head tracking + gentle head tilt toward the player camera (zero clone alloc!)
    const distCam = this.root.position.distanceTo(cameraPos);
    if (distCam < 12) {
      this.tmpLocalCam.copy(cameraPos);
      this.root.worldToLocal(this.tmpLocalCam);
      const yaw = Math.atan2(this.tmpLocalCam.x, this.tmpLocalCam.z);
      const clampedYaw = Math.max(-0.82, Math.min(0.82, yaw));
      const pitch = Math.max(-0.26, Math.min(0.30, (this.tmpLocalCam.y - 1.56) / Math.max(1.2, distCam)));
      const tilt = clampedYaw * -0.14 + Math.sin(elapsed * 1.35) * 0.035;
      this.headPivot.rotation.y += (clampedYaw - this.headPivot.rotation.y) * 0.11;
      this.headPivot.rotation.x += (-pitch - this.headPivot.rotation.x) * 0.11;
      this.headPivot.rotation.z += (tilt - this.headPivot.rotation.z) * 0.09;
    } else {
      this.headPivot.rotation.y *= 0.92;
      this.headPivot.rotation.x *= 0.92;
      this.headPivot.rotation.z *= 0.92;
    }

    // Personality aura breathing
    if (this.heroineId === 'liyue') {
      this.auraLight.intensity = 1.3 + Math.sin(elapsed * 2.4) * 0.42;
    } else if (this.heroineId === 'feiyan') {
      this.auraLight.intensity = 1.45 + Math.sin(elapsed * 6.2) * 0.18;
    } else {
      this.auraLight.intensity = 1.35 + Math.sin(elapsed * 3.1) * 0.25;
    }

    // Dynamic 3D speech bubble update
    if (speechTimer > 0 && speechText) {
      if (speechText !== this.lastSpeech) {
        this.lastSpeech = speechText;
        const mat = this.speechSprite.material as THREE.SpriteMaterial;
        mat.map?.dispose();
        mat.map = createBubbleSprite(speechText, HEROINE_MAP[this.heroineId].accentColor);
        mat.needsUpdate = true;
      }
      (this.speechSprite.material as THREE.SpriteMaterial).opacity = Math.min(1, speechTimer * 1.8);
      this.speechSprite.visible = true;
    } else {
      this.speechSprite.visible = false;
    }
  }
}

// ---------------------------------------------------------------------------
// 2. Ornate First-Person Celestial Astrolabe Scepter & Gloved Hand
// ---------------------------------------------------------------------------

/**
 * First-person ornate Celestial Astrolabe Scepter held by a realistic slender
 * gloved forearm & hand on the lower-right of the camera.
 */
export class FirstPersonStaffView {
  public readonly group = new THREE.Group();
  private readonly outerRing = new THREE.Group();
  private readonly midRing = new THREE.Group();
  private readonly innerRing = new THREE.Group();
  private readonly coreMat: THREE.MeshBasicMaterial;
  private readonly shellMat: THREE.MeshStandardMaterial;
  private readonly runeMat: THREE.MeshBasicMaterial;
  private readonly staffLight: THREE.PointLight;
  private readonly runeSparks: THREE.Mesh[] = [];
  private readonly headAnchor = new THREE.Vector3(-0.069, 0.324, -0.153);
  private recoil = 0;
  private lastElapsed = 0;

  constructor() {
    this.group.position.set(0.35, -0.34, -0.56);

    const mithrilMat = new THREE.MeshStandardMaterial({
      color: '#221c38',
      metalness: 0.78,
      roughness: 0.26,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#f2ca70',
      metalness: 0.88,
      roughness: 0.18,
    });
    const leatherMat = new THREE.MeshStandardMaterial({
      color: '#342038',
      roughness: 0.72,
      metalness: 0.08,
    });
    const gloveMat = new THREE.MeshStandardMaterial({
      color: '#1f1930',
      roughness: 0.56,
      metalness: 0.16,
    });
    const sleeveMat = new THREE.MeshStandardMaterial({
      color: '#262152',
      roughness: 0.68,
      metalness: 0.12,
    });

    this.coreMat = new THREE.MeshBasicMaterial({ color: '#e0faff' });
    this.shellMat = new THREE.MeshStandardMaterial({
      color: '#5ce1ff',
      emissive: '#38bdf8',
      emissiveIntensity: 0.95,
      roughness: 0.12,
      metalness: 0.3,
      transparent: true,
      opacity: 0.76,
    });
    this.runeMat = new THREE.MeshBasicMaterial({ color: '#5ce1ff' });

    // --- Turned Dark-Mithril & Gold-Filigree Scepter Shaft ---
    const staffAxis = new THREE.Group();
    staffAxis.rotation.z = 0.19;
    staffAxis.rotation.x = -0.44;
    this.group.add(staffAxis);

    const shaftPts = [
      new THREE.Vector2(0.008, -0.42),
      new THREE.Vector2(0.022, -0.38), // counterweight pommel
      new THREE.Vector2(0.014, -0.32),
      new THREE.Vector2(0.017, -0.22), // ergonomic grip
      new THREE.Vector2(0.015, -0.06),
      new THREE.Vector2(0.012, 0.10),
      new THREE.Vector2(0.016, 0.22),
      new THREE.Vector2(0.028, 0.275), // flared filigree crown collar
      new THREE.Vector2(0.014, 0.295),
    ];
    const shaft = new THREE.Mesh(new THREE.LatheGeometry(shaftPts, 14), mithrilMat);
    staffAxis.add(shaft);

    // Wrapped leather grip + diagonal gold filigree rings
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.0185, 0.0195, 0.17, 12), leatherMat);
    grip.position.y = -0.14;
    staffAxis.add(grip);

    for (const ry of [-0.22, -0.14, -0.06, 0.06, 0.18, 0.26]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(ry > 0.22 ? 0.025 : 0.019, 0.0045, 6, 16), goldMat);
      band.rotation.x = Math.PI * 0.5;
      band.position.y = ry;
      staffAxis.add(band);
    }

    // Glowing elemental channel strips rising toward the astrolabe head
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.24, 0.004), this.runeMat);
      strip.position.set(Math.cos(a) * 0.016, 0.14, Math.sin(a) * 0.016);
      staffAxis.add(strip);
    }

    // Twin symmetrical crescent gold cradle prongs holding the gyroscope aloft
    for (const side of [-1, 1]) {
      const prong = new THREE.Mesh(
        new THREE.TorusGeometry(0.092, 0.0065, 6, 18, Math.PI * 0.62),
        goldMat
      );
      prong.position.set(0, 0.365, 0);
      prong.rotation.z = side > 0 ? -Math.PI * 0.46 : Math.PI * 0.84;
      prong.rotation.y = side * 0.14;
      staffAxis.add(prong);
    }

    // --- Triple Counter-Rotating Golden Astrolabe Gyroscope Rings ---
    const astrolabeRoot = new THREE.Group();
    astrolabeRoot.position.copy(this.headAnchor);
    this.group.add(astrolabeRoot);

    const outerMesh = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.0058, 8, 32), goldMat);
    this.outerRing.add(outerMesh);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const stud = new THREE.Mesh(new THREE.OctahedronGeometry(0.0095), this.runeMat);
      stud.position.set(Math.cos(a) * 0.082, Math.sin(a) * 0.082, 0);
      this.outerRing.add(stud);
    }

    const midMesh = new THREE.Mesh(new THREE.TorusGeometry(0.063, 0.0046, 8, 28), goldMat);
    midMesh.rotation.x = Math.PI * 0.42;
    this.midRing.add(midMesh);

    const innerMesh = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.0036, 6, 24), goldMat);
    innerMesh.rotation.y = Math.PI * 0.5;
    this.innerRing.add(innerMesh);

    astrolabeRoot.add(this.outerRing, this.midRing, this.innerRing);

    // Double-layered glowing faceted elemental crystal core
    const innerCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.022), this.coreMat);
    innerCrystal.scale.set(0.85, 1.32, 0.85);
    const outerCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.036), this.shellMat);
    outerCrystal.scale.set(0.82, 1.28, 0.82);
    astrolabeRoot.add(outerCrystal, innerCrystal);

    // Subtle floating rune sparks swirling around the crystal core
    for (let i = 0; i < 6; i++) {
      const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.0072), this.runeMat);
      this.runeSparks.push(spark);
      astrolabeRoot.add(spark);
    }

    // --- Realistic Slender Gloved Forearm & Curled Casting Hand anchored directly to grip ---
    const handGroup = new THREE.Group();
    handGroup.position.set(0, -0.14, 0); // exact leather grip center on staffAxis

    // Sculpted palm wrapping the outer-right back of the leather shaft
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.072, 0.030), gloveMat);
    palm.position.set(0.024, 0.0, 0.012);
    palm.rotation.y = -0.35;
    handGroup.add(palm);

    // 4 slender articulated fingers wrapped cleanly around the front of the leather grip
    for (let f = 0; f < 4; f++) {
      const fy = -0.024 + f * 0.0165;
      const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.0082, 0.032, 4, 6), gloveMat);
      finger.position.set(-0.004, fy, -0.020);
      finger.rotation.z = Math.PI * 0.5;
      finger.rotation.y = 0.28;
      handGroup.add(finger);
    }

    // Opposed thumb steadying the upper grip edge
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, 0.034, 4, 6), gloveMat);
    thumb.position.set(0.008, 0.036, 0.022);
    thumb.rotation.set(0.42, 0.35, 0.85);
    handGroup.add(thumb);

    // Slender gloved forearm & velvet cuff sleeve extending toward bottom-right edge
    const armExtension = new THREE.Group();
    armExtension.position.set(0.036, -0.018, 0.024);
    armExtension.rotation.set(0.35, -0.45, 0.22);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.036, 0.19, 10), gloveMat);
    forearm.rotation.x = Math.PI * 0.5;
    forearm.position.set(0, 0, 0.095);
    armExtension.add(forearm);

    const cuffTrim = new THREE.Mesh(new THREE.TorusGeometry(0.041, 0.0068, 6, 16), goldMat);
    cuffTrim.position.set(0, 0, 0.185);
    armExtension.add(cuffTrim);

    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.056, 0.28, 12), sleeveMat);
    sleeve.rotation.x = Math.PI * 0.5;
    sleeve.position.set(0, 0, 0.32);
    armExtension.add(sleeve);

    handGroup.add(armExtension);
    staffAxis.add(handGroup);

    // Real-time elemental point light illuminating nearby forest & heroine
    this.staffLight = new THREE.PointLight('#5ce1ff', 1.9, 13, 1.7);
    this.staffLight.position.set(-0.07, 0.33, -0.20);
    this.group.add(this.staffLight);
  }

  public triggerCastRecoil(): void {
    this.recoil = 1.0;
  }

  public update(elapsed: number, moveSpeed: number, element: SpellElement): void {
    const dt = Math.min(0.05, Math.max(0.001, elapsed - this.lastElapsed));
    this.lastElapsed = elapsed;

    const elMeta = ELEMENT_META[element];
    this.coreMat.color.set(elMeta.core);
    this.shellMat.color.set(elMeta.color);
    this.shellMat.emissive.set(elMeta.glow);
    this.runeMat.color.set(elMeta.color);
    this.staffLight.color.set(elMeta.glow);

    // Smooth exponential recoil recovery
    this.recoil *= Math.exp(-8.5 * dt);
    if (this.recoil < 0.004) this.recoil = 0;

    // Silky breathing sway + lively walk bob
    const moveFactor = Math.min(1, moveSpeed / 6);
    const swayX = Math.sin(elapsed * 1.45) * 0.006 + Math.cos(elapsed * 7.2) * moveFactor * 0.016;
    const swayY = Math.sin(elapsed * 2.15) * 0.007 - Math.abs(Math.sin(elapsed * 7.2)) * moveFactor * 0.020;

    this.group.position.set(
      0.35 + swayX,
      -0.34 + swayY + this.recoil * 0.052,
      -0.56 - this.recoil * 0.088
    );
    this.group.rotation.x = this.recoil * 0.28 + Math.sin(elapsed * 1.8) * 0.014;
    this.group.rotation.y = Math.cos(elapsed * 1.2) * 0.012 - this.recoil * 0.06;

    // Triple counter-rotating gyroscope rings (accelerating on cast!)
    const spinBoost = 1 + this.recoil * 4.5;
    this.outerRing.rotation.y = elapsed * 1.25 * spinBoost;
    this.outerRing.rotation.z = elapsed * 0.45;
    this.midRing.rotation.x = elapsed * -1.85 * spinBoost;
    this.midRing.rotation.y = Math.sin(elapsed * 1.1) * 0.6;
    this.innerRing.rotation.z = elapsed * 2.65 * spinBoost;
    this.innerRing.rotation.x = elapsed * 0.9;

    // Swirling floating rune sparks around the core
    for (let i = 0; i < this.runeSparks.length; i++) {
      const a = elapsed * (1.8 + i * 0.14) + i * ((Math.PI * 2) / this.runeSparks.length);
      const r = 0.095 + Math.sin(elapsed * 3.1 + i * 1.7) * 0.022 + this.recoil * 0.035;
      const spark = this.runeSparks[i];
      spark.position.set(
        Math.cos(a) * r,
        Math.sin(elapsed * 2.6 + i * 1.3) * 0.048,
        Math.sin(a) * r
      );
      spark.rotation.y = elapsed * 3.0 + i;
    }

    this.staffLight.intensity = 1.75 + Math.sin(elapsed * 3.8) * 0.2 + this.recoil * 2.4;
  }
}

// ---------------------------------------------------------------------------
// 3. Bespoke Sculpted Spirit Pets (facing +Z)
// ---------------------------------------------------------------------------

export function buildSpiritPet3D(petId: SpiritPetId): THREE.Group {
  const def = SPIRIT_PETS[petId];
  const g = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: def.color,
    emissive: def.glowColor,
    emissiveIntensity: 0.58,
    roughness: 0.34,
    metalness: 0.1,
  });
  const creamMat = new THREE.MeshStandardMaterial({
    color: '#fff6f0',
    emissive: def.glowColor,
    emissiveIntensity: 0.25,
    roughness: 0.45,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#1b1428' });
  const glintMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });

  if (petId === 'firefly_fox') {
    // Sleek glowing spirit fox with fluffy ruff, pointed ears, and lantern tail
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.26, 6, 12), bodyMat);
    torso.rotation.x = Math.PI * 0.5;
    torso.position.set(0, 0.38, -0.02);
    g.add(torso);

    const chestRuff = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), creamMat);
    chestRuff.scale.set(1.05, 0.9, 0.85);
    chestRuff.position.set(0, 0.42, 0.18);
    g.add(chestRuff);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 10), bodyMat);
    head.position.set(0, 0.58, 0.22);
    g.add(head);

    const snout = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.14, 8), creamMat);
    snout.rotation.x = Math.PI * 0.5;
    snout.position.set(0, 0.54, 0.36);
    g.add(snout);

    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 6), bodyMat);
      ear.position.set(s * 0.1, 0.74, 0.19);
      ear.rotation.z = -s * 0.22;
      g.add(ear);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), eyeMat);
      eye.position.set(s * 0.065, 0.60, 0.34);
      g.add(eye);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.008, 4, 4), glintMat);
      glint.position.set(s * 0.065 - 0.006, 0.608, 0.36);
      g.add(glint);
    }

    for (const sx of [-0.095, 0.095]) {
      for (const sz of [-0.14, 0.12]) {
        const paw = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.16, 4, 6), creamMat);
        paw.position.set(sx, 0.20, sz);
        g.add(paw);
      }
    }

    const tail = createHairLockMesh(
      [
        new THREE.Vector3(0, 0.42, -0.18),
        new THREE.Vector3(0, 0.58, -0.44),
        new THREE.Vector3(0, 0.80, -0.34),
      ],
      0.135,
      0.04,
      0.95,
      bodyMat
    );
    g.add(tail);

    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 10, 10),
      new THREE.MeshBasicMaterial({ color: '#d8fff4' })
    );
    orb.position.set(0, 0.87, -0.30);
    g.add(orb);
  } else if (petId === 'sakura_finch') {
    // Plump adorable cherry-blossom songbird with petal wings & crest
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), bodyMat);
    body.scale.set(0.95, 0.92, 1.12);
    body.position.set(0, 0.58, 0);
    g.add(body);

    const belly = new THREE.Mesh(new THREE.SphereGeometry(0.175, 10, 10), creamMat);
    belly.position.set(0, 0.52, 0.075);
    g.add(belly);

    const beak = new THREE.Mesh(
      new THREE.ConeGeometry(0.045, 0.11, 6),
      new THREE.MeshStandardMaterial({ color: '#fde68a', roughness: 0.4 })
    );
    beak.rotation.x = Math.PI * 0.5;
    beak.position.set(0, 0.62, 0.245);
    g.add(beak);

    const crest = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.14, 6), bodyMat);
    crest.rotation.x = -0.35;
    crest.position.set(0, 0.81, 0.06);
    g.add(crest);

    for (const s of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), bodyMat);
      wing.scale.set(0.32, 0.72, 1.45);
      wing.position.set(s * 0.22, 0.62, -0.02);
      wing.rotation.set(0.2, s * 0.3, s * 0.45);
      g.add(wing);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), eyeMat);
      eye.position.set(s * 0.095, 0.66, 0.185);
      g.add(eye);
    }

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.025, 0.26), bodyMat);
    tail.position.set(0, 0.56, -0.27);
    tail.rotation.x = 0.28;
    g.add(tail);

    const halo = new THREE.Mesh(
      new THREE.TorusGeometry(0.16, 0.012, 6, 18),
      new THREE.MeshBasicMaterial({ color: '#ffd9ec' })
    );
    halo.rotation.x = Math.PI * 0.5;
    halo.position.set(0, 0.90, 0);
    g.add(halo);
  } else if (petId === 'crystal_turtle') {
    // Sanctuary turtle crowned with a cluster of glowing hexagonal crystal spires
    const shellMat = new THREE.MeshStandardMaterial({
      color: '#1b3d6d',
      roughness: 0.42,
      metalness: 0.32,
    });
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), shellMat);
    shell.scale.set(1.0, 0.72, 1.18);
    shell.position.set(0, 0.32, -0.02);
    g.add(shell);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.022, 6, 20), bodyMat);
    rim.rotation.x = Math.PI * 0.5;
    rim.scale.set(1, 1.18, 1);
    rim.position.set(0, 0.33, -0.02);
    g.add(rim);

    // 5 glowing crystal spires erupting from the turtle shell
    const spires = [
      { x: 0, z: -0.02, h: 0.28, r: 0.075, rx: 0, rz: 0 },
      { x: -0.1, z: 0.06, h: 0.19, r: 0.05, rx: 0.2, rz: 0.35 },
      { x: 0.1, z: 0.06, h: 0.21, r: 0.05, rx: 0.18, rz: -0.35 },
      { x: -0.09, z: -0.12, h: 0.18, r: 0.045, rx: -0.22, rz: 0.3 },
      { x: 0.09, z: -0.12, h: 0.17, r: 0.045, rx: -0.25, rz: -0.28 },
    ];
    for (const sp of spires) {
      const crystal = new THREE.Mesh(new THREE.ConeGeometry(sp.r, sp.h, 6), bodyMat);
      crystal.position.set(sp.x, 0.46 + sp.h * 0.32, sp.z);
      crystal.rotation.set(sp.rx, 0, sp.rz);
      g.add(crystal);
    }

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), creamMat);
    head.position.set(0, 0.36, 0.32);
    g.add(head);
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 6), eyeMat);
      eye.position.set(s * 0.055, 0.38, 0.405);
      g.add(eye);
      for (const sz of [-0.14, 0.12]) {
        const leg = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), creamMat);
        leg.scale.set(1.2, 0.55, 1.0);
        leg.position.set(s * 0.25, 0.26, sz);
        g.add(leg);
      }
    }
  } else {
    // Ember Cat: sleek amber flame kitten with curled ember-gem tail
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.155, 0.24, 6, 12), bodyMat);
    torso.rotation.x = Math.PI * 0.5;
    torso.position.set(0, 0.36, 0);
    g.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 10), bodyMat);
    head.position.set(0, 0.54, 0.20);
    g.add(head);

    const bell = new THREE.Mesh(
      new THREE.SphereGeometry(0.036, 8, 8),
      new THREE.MeshBasicMaterial({ color: '#fde047' })
    );
    bell.position.set(0, 0.41, 0.22);
    g.add(bell);

    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.15, 4), bodyMat);
      ear.position.set(s * 0.095, 0.69, 0.19);
      ear.rotation.z = -s * 0.18;
      g.add(ear);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 6), eyeMat);
      eye.position.set(s * 0.062, 0.56, 0.33);
      g.add(eye);
    }

    for (const sx of [-0.088, 0.088]) {
      for (const sz of [-0.12, 0.12]) {
        const paw = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.15, 4, 6), creamMat);
        paw.position.set(sx, 0.18, sz);
        g.add(paw);
      }
    }

    const tail = createHairLockMesh(
      [
        new THREE.Vector3(0, 0.38, -0.18),
        new THREE.Vector3(0.04, 0.54, -0.34),
        new THREE.Vector3(-0.02, 0.74, -0.26),
      ],
      0.042,
      0.024,
      1.0,
      bodyMat
    );
    g.add(tail);

    const flameTip = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.068),
      new THREE.MeshBasicMaterial({ color: '#fef08a' })
    );
    flameTip.scale.set(0.85, 1.35, 0.85);
    flameTip.position.set(-0.02, 0.80, -0.25);
    g.add(flameTip);
  }

  return g;
}

// ---------------------------------------------------------------------------
// 4. Monumental 13m Eclipse Colossus Boss & Refined Enemies (facing +Z)
// ---------------------------------------------------------------------------

export function buildEnemy3D(enemy: EnemyEntity): THREE.Group {
  const g = new THREE.Group();

  if (enemy.kind === 'eclipse_boss') {
    // Monumental 13-meter Ancient Fallen Celestial Colossus!
    const obsidianMat = new THREE.MeshStandardMaterial({
      map: getObsidianRuneTexture(),
      color: '#22173d',
      emissive: '#4c1d95',
      emissiveIntensity: 0.48,
      metalness: 0.72,
      roughness: 0.28,
    });
    const darkGoldMat = new THREE.MeshStandardMaterial({
      color: '#d9a456',
      emissive: '#6d28d9',
      emissiveIntensity: 0.18,
      metalness: 0.86,
      roughness: 0.24,
    });
    const roseCoreMat = new THREE.MeshBasicMaterial({ color: '#ffe4ef' });
    const flareMat = new THREE.MeshStandardMaterial({
      color: '#ff4d8d',
      emissive: '#ff1f73',
      emissiveIntensity: 1.55,
      metalness: 0.25,
      roughness: 0.18,
    });
    const violetBeamMat = new THREE.MeshBasicMaterial({ color: '#b794f4' });

    // Ground hovering eclipse sigil beneath the colossus
    const sigil = new THREE.Mesh(
      new THREE.PlaneGeometry(11.5, 11.5),
      new THREE.MeshBasicMaterial({
        map: getEclipseSigilTexture(),
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    sigil.rotation.x = -Math.PI * 0.5;
    sigil.position.y = 0.25;
    g.add(sigil);

    // Shattered floating obsidian lower mantle pillars (y = 0.9 .. 4.5m)
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const shardH = 3.2 + (i % 2) * 1.1;
      const shard = new THREE.Mesh(new THREE.ConeGeometry(0.78, shardH, 5), obsidianMat);
      shard.rotation.x = Math.PI + 0.12;
      shard.rotation.z = Math.cos(a) * 0.15;
      shard.position.set(Math.cos(a) * 2.15, 2.75 + (i % 2) * 0.35, Math.sin(a) * 1.85);
      g.add(shard);
    }

    // Layered Obsidian-and-Violet Monolith Torso (y = 3.9 .. 9.6m)
    const lowerCoreHull = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 1.15, 2.8, 7), obsidianMat);
    lowerCoreHull.position.y = 4.6;
    g.add(lowerCoreHull);

    // Twin heavy armored chest rib-plates flanking the blazing heart cavity
    for (const s of [-1, 1]) {
      const chestSlab = new THREE.Mesh(new THREE.BoxGeometry(1.7, 3.8, 2.55), obsidianMat);
      chestSlab.position.set(s * 2.05, 7.25, 0.25);
      chestSlab.rotation.y = s * -0.28;
      chestSlab.rotation.z = s * -0.14;
      g.add(chestSlab);

      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.9, 2.7), darkGoldMat);
      trim.position.set(s * 1.25, 7.25, 0.45);
      trim.rotation.z = s * -0.14;
      g.add(trim);

      // Sweeping dorsal monolith wing-buttresses
      const wingTop = new THREE.Mesh(new THREE.ConeGeometry(0.85, 6.2, 4), obsidianMat);
      wingTop.position.set(s * 3.1, 8.9, -2.05);
      wingTop.rotation.set(-0.22, 0, -s * 0.62);
      g.add(wingTop);

      const wingLower = new THREE.Mesh(new THREE.ConeGeometry(0.62, 4.4, 4), obsidianMat);
      wingLower.position.set(s * 3.6, 6.4, -1.85);
      wingLower.rotation.set(-0.18, 0, -s * 0.92);
      g.add(wingLower);

      // Floating Armored Shoulder Pylons & Monolith Gauntlets
      const pylon = new THREE.Mesh(new THREE.OctahedronGeometry(1.38, 0), obsidianMat);
      pylon.scale.set(1.25, 0.95, 1.05);
      pylon.position.set(s * 4.75, 8.55, 0.15);
      g.add(pylon);

      const pylonRing = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.11, 6, 16), darkGoldMat);
      pylonRing.position.set(s * 4.75, 8.55, 0.15);
      pylonRing.rotation.x = Math.PI * 0.48;
      g.add(pylonRing);

      const pylonCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.5), flareMat);
      pylonCore.position.set(s * 4.75, 8.55, 1.25);
      g.add(pylonCore);

      const forearm = new THREE.Mesh(new THREE.ConeGeometry(0.95, 4.2, 6), obsidianMat);
      forearm.position.set(s * 5.25, 4.8, 0.95);
      forearm.rotation.set(Math.PI - 0.18, 0, s * 0.12);
      g.add(forearm);
    }

    // Blazing Fractured Starlight Heart Core right at y = 7.2m (matches engine3d projectile origin!)
    const innerCore = new THREE.Mesh(new THREE.IcosahedronGeometry(1.35, 1), roseCoreMat);
    innerCore.position.y = 7.2;
    g.add(innerCore);

    const outerCore = new THREE.Mesh(new THREE.OctahedronGeometry(2.15, 0), flareMat);
    outerCore.position.y = 7.2;
    g.add(outerCore);

    // Sculpted Obsidian Celestial Helm & Visor Slit (y = 9.9 .. 11.2m)
    const helm = new THREE.Mesh(new THREE.OctahedronGeometry(1.32, 0), obsidianMat);
    helm.scale.set(0.88, 1.32, 0.92);
    helm.position.set(0, 10.25, 0.35);
    g.add(helm);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.22, 0.26), roseCoreMat);
    visor.position.set(0, 10.35, 1.22);
    g.add(visor);

    // Hovering Obsidian Crown Shards peaking around 13.0m!
    const shardSpecs = [
      { x: 0, z: 0.1, h: 2.35, y: 12.15, rz: 0 },
      { x: -1.1, z: 0.05, h: 1.85, y: 11.85, rz: 0.22 },
      { x: 1.1, z: 0.05, h: 1.85, y: 11.85, rz: -0.22 },
      { x: -1.9, z: -0.25, h: 1.55, y: 11.35, rz: 0.42 },
      { x: 1.9, z: -0.25, h: 1.55, y: 11.35, rz: -0.42 },
      { x: -0.8, z: -0.85, h: 1.75, y: 11.75, rz: 0.15 },
      { x: 0.8, z: -0.85, h: 1.75, y: 11.75, rz: -0.15 },
    ];
    for (const sp of shardSpecs) {
      const crownShard = new THREE.Mesh(new THREE.ConeGeometry(0.28, sp.h, 4), obsidianMat);
      crownShard.position.set(sp.x, sp.y, sp.z);
      crownShard.rotation.z = sp.rz;
      g.add(crownShard);

      const tipGlow = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), flareMat);
      tipGlow.position.set(sp.x - Math.sin(sp.rz) * (sp.h * 0.45), sp.y + sp.h * 0.45, sp.z);
      g.add(tipGlow);
    }

    // Twin massive counter-rotating runic orbital rings (PRESERVED names 'ring1' & 'ring2'!)
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(5.35, 0.22, 10, 40), flareMat);
    ring1.position.y = 7.2;
    ring1.name = 'ring1';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const glyph = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.28), darkGoldMat);
      glyph.position.set(Math.cos(a) * 5.35, Math.sin(a) * 5.35, 0);
      glyph.rotation.z = a;
      ring1.add(glyph);
    }
    g.add(ring1);

    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(6.85, 0.16, 8, 44), violetBeamMat);
    ring2.position.y = 7.2;
    ring2.rotation.x = Math.PI * 0.35;
    ring2.name = 'ring2';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const spike = new THREE.Mesh(new THREE.OctahedronGeometry(0.38), darkGoldMat);
      spike.scale.set(0.7, 1.8, 0.7);
      spike.position.set(Math.cos(a) * 6.85, Math.sin(a) * 6.85, 0);
      spike.rotation.z = a + Math.PI * 0.5;
      ring2.add(spike);
    }
    g.add(ring2);

    const bossLight = new THREE.PointLight('#ff4d8d', 5.6, 48, 1.45);
    bossLight.position.set(0, 7.6, 1.2);
    g.add(bossLight);
    return g;
  }

  const mat = new THREE.MeshStandardMaterial({
    color: enemy.color,
    emissive: enemy.glowColor,
    emissiveIntensity: 0.58,
    roughness: 0.32,
    metalness: 0.38,
  });
  const coreGlowMat = new THREE.MeshBasicMaterial({ color: enemy.glowColor });

  if (enemy.kind === 'crystal_golem') {
    // Rich multi-part crystalline guardian silhouette (~3.4m tall)
    const darkRockMat = new THREE.MeshStandardMaterial({
      color: '#1f253f',
      roughness: 0.62,
      metalness: 0.25,
    });
    const torso = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), darkRockMat);
    torso.scale.set(1.15, 1.22, 0.85);
    torso.position.y = 2.05;
    g.add(torso);

    const heartCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.46), coreGlowMat);
    heartCore.position.set(0, 2.05, 0.52);
    g.add(heartCore);

    const head = new THREE.Mesh(new THREE.OctahedronGeometry(0.5), mat);
    head.scale.set(0.9, 1.15, 0.9);
    head.position.set(0, 3.05, 0.12);
    g.add(head);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.1, 0.14), coreGlowMat);
    visor.position.set(0, 3.08, 0.52);
    g.add(visor);

    // Dorsal mineral spire crest
    for (let i = -1; i <= 1; i++) {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.95 - Math.abs(i) * 0.2, 6), mat);
      spire.position.set(i * 0.48, 2.85, -0.52);
      spire.rotation.set(-0.42, 0, -i * 0.3);
      g.add(spire);
    }

    for (const s of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, 1.2, 6), darkRockMat);
      leg.position.set(s * 0.56, 0.72, 0);
      g.add(leg);

      const pauldron = new THREE.Mesh(new THREE.OctahedronGeometry(0.54), mat);
      pauldron.position.set(s * 1.25, 2.55, 0);
      g.add(pauldron);

      const fist = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), mat);
      fist.position.set(s * 1.5, 1.6, 0.35);
      g.add(fist);

      const wristHalo = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.045, 6, 16), coreGlowMat);
      wristHalo.position.set(s * 1.48, 1.98, 0.22);
      wristHalo.rotation.x = Math.PI * 0.5;
      g.add(wristHalo);
    }
    return g;
  }

  if (enemy.kind === 'ember_hound') {
    // Sleek fierce Ember Hound facing +Z
    const charMat = new THREE.MeshStandardMaterial({
      color: '#28171c',
      emissive: '#7f1d1d',
      emissiveIntensity: 0.45,
      roughness: 0.52,
      metalness: 0.28,
    });
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 1.05, 6, 10), charMat);
    torso.rotation.x = Math.PI * 0.5;
    torso.position.set(0, 1.05, 0);
    g.add(torso);

    const mane = new THREE.Mesh(new THREE.DodecahedronGeometry(0.54, 0), mat);
    mane.scale.set(0.95, 1.05, 0.88);
    mane.position.set(0, 1.22, 0.62);
    g.add(mane);

    const head = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.72, 6), charMat);
    head.rotation.x = Math.PI * 0.52;
    head.position.set(0, 1.26, 1.08);
    g.add(head);

    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 6), coreGlowMat);
      eye.position.set(s * 0.16, 1.36, 1.02);
      g.add(eye);

      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.34, 4), mat);
      ear.position.set(s * 0.21, 1.62, 0.72);
      ear.rotation.x = -0.35;
      g.add(ear);

      for (const sz of [-0.52, 0.48]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.08, 0.92, 6), charMat);
        leg.position.set(s * 0.34, 0.48, sz);
        leg.rotation.x = sz > 0 ? 0.14 : -0.18;
        g.add(leg);

        const paw = new THREE.Mesh(new THREE.OctahedronGeometry(0.11), coreGlowMat);
        paw.position.set(s * 0.34, 0.1, sz + (sz > 0 ? 0.08 : -0.08));
        g.add(paw);
      }
    }

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.95, 6), mat);
    tail.rotation.x = -0.95;
    tail.position.set(0, 1.36, -0.95);
    g.add(tail);
    return g;
  }

  // Refined ethereal celestial Wisp silhouette
  const innerCore = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.42, 1),
    new THREE.MeshBasicMaterial({ color: '#ffffff' })
  );
  innerCore.position.y = 1.55;
  g.add(innerCore);

  const outerShell = new THREE.Mesh(new THREE.OctahedronGeometry(0.76, 1), mat);
  outerShell.scale.set(0.92, 1.15, 0.92);
  outerShell.position.y = 1.55;
  g.add(outerShell);

  const halo1 = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.048, 6, 24), coreGlowMat);
  halo1.position.y = 1.55;
  halo1.rotation.x = Math.PI * 0.5;
  g.add(halo1);

  const halo2 = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.026, 6, 24), coreGlowMat);
  halo2.position.y = 1.55;
  halo2.rotation.set(Math.PI * 0.34, 0.4, 0);
  g.add(halo2);

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.85, 4), mat);
    fin.rotation.x = Math.PI;
    fin.position.set(Math.cos(a) * 0.42, 0.98, Math.sin(a) * 0.42);
    g.add(fin);
  }
  return g;
}
