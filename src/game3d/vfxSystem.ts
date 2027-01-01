import * as THREE from 'three';
import { getTerrainNormal } from './worldMath';

function createSoftGlowTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 2, half, half, half - 4);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.14, 'rgba(255,255,255,0.92)');
  grad.addColorStop(0.32, 'rgba(255,255,255,0.58)');
  grad.addColorStop(0.6, 'rgba(255,255,255,0.18)');
  grad.addColorStop(0.84, 'rgba(255,255,255,0.04)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createStarFlareTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size * 0.5;
  const cy = size * 0.5;

  // Soft outer diffraction halo
  const halo = ctx.createRadialGradient(cx, cy, 1, cx, cy, size * 0.42);
  halo.addColorStop(0, 'rgba(255,255,255,1)');
  halo.addColorStop(0.12, 'rgba(255,255,255,0.78)');
  halo.addColorStop(0.28, 'rgba(255,255,255,0.18)');
  halo.addColorStop(0.6, 'rgba(255,255,255,0.04)');
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Subtle secondary 45-degree micro rays
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(Math.PI * 0.25);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI * 0.5);
    const rg = ctx.createLinearGradient(0, 0, size * 0.28, 0);
    rg.addColorStop(0, 'rgba(255,255,255,0.68)');
    rg.addColorStop(0.38, 'rgba(255,255,255,0.2)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(0, -4.5);
    ctx.lineTo(size * 0.28, 0);
    ctx.lineTo(0, 4.5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Razor-crisp 4-point primary cinema lens spikes
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI * 0.5);
    const rayLen = size * 0.48;
    const rg = ctx.createLinearGradient(0, 0, rayLen, 0);
    rg.addColorStop(0, 'rgba(255,255,255,1)');
    rg.addColorStop(0.22, 'rgba(255,255,255,0.85)');
    rg.addColorStop(0.6, 'rgba(255,255,255,0.26)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(0, -10.5);
    ctx.quadraticCurveTo(rayLen * 0.16, -2.1, rayLen, 0);
    ctx.quadraticCurveTo(rayLen * 0.16, 2.1, 0, 10.5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // White-hot pinpoint core
  const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, 18);
  core.addColorStop(0, 'rgba(255,255,255,1)');
  core.addColorStop(0.5, 'rgba(255,255,255,0.95)');
  core.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(cx, cy, 18, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createMagicCircleTexture(): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size * 0.5;
  const cy = size * 0.5;

  // Faint luminous backdrop wash for cohesive additive radiance
  const wash = ctx.createRadialGradient(cx, cy, 8, cx, cy, size * 0.48);
  wash.addColorStop(0, 'rgba(255,255,255,0.28)');
  wash.addColorStop(0.32, 'rgba(255,255,255,0.08)');
  wash.addColorStop(0.75, 'rgba(255,255,255,0.12)');
  wash.addColorStop(0.92, 'rgba(255,255,255,0.03)');
  wash.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.shadowColor = 'rgba(255,255,255,0.9)';
  ctx.shadowBlur = 8;

  const drawCircle = (r: number, lw: number, alpha = 1, dash?: number[]) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineWidth = lw;
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  };

  // Concentric celestial rings
  drawCircle(236, 3.2, 0.96);
  drawCircle(224, 1.4, 0.72);
  drawCircle(200, 2.6, 0.92);
  drawCircle(186, 1.2, 0.65, [10, 6]);
  drawCircle(142, 2.1, 0.85);
  drawCircle(118, 1.1, 0.6);
  drawCircle(54, 1.8, 0.82);

  // 72 fine astrolabe degree tick marks between outer rings
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const isMajor = i % 6 === 0;
    const isMid = i % 3 === 0;
    const r0 = isMajor ? 200 : isMid ? 206 : 212;
    const r1 = 224;
    ctx.lineWidth = isMajor ? 2.4 : 1.0;
    ctx.globalAlpha = isMajor ? 0.95 : 0.6;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.stroke();
  }

  // Stylized geometric rune band between r=186 and r=200
  ctx.globalAlpha = 0.86;
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    const kind = i % 4;
    ctx.beginPath();
    if (kind === 0) {
      // Twin chevron rune
      ctx.moveTo(154, -8);
      ctx.lineTo(170, 0);
      ctx.lineTo(154, 8);
      ctx.moveTo(164, -5);
      ctx.lineTo(176, 0);
      ctx.lineTo(164, 5);
    } else if (kind === 1) {
      // Diamond sigil
      ctx.moveTo(165, -7);
      ctx.lineTo(175, 0);
      ctx.lineTo(165, 7);
      ctx.lineTo(155, 0);
      ctx.closePath();
    } else if (kind === 2) {
      // Crescent-arc rune
      ctx.arc(165, 0, 7, -Math.PI * 0.65, Math.PI * 0.65);
      ctx.moveTo(155, 0);
      ctx.lineTo(177, 0);
    } else {
      // Starlight staff glyph
      ctx.moveTo(153, -6);
      ctx.lineTo(176, 6);
      ctx.moveTo(153, 6);
      ctx.lineTo(176, -6);
      ctx.moveTo(164.5, -8);
      ctx.lineTo(164.5, 8);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Interlocking Hexagram (Star of Astral Resonance)
  const hexR = 142;
  const drawPolygon = (sides: number, radius: number, rot: number, lw: number, alpha = 1) => {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineWidth = lw;
    ctx.beginPath();
    for (let i = 0; i <= sides; i++) {
      const a = rot + (i / sides) * Math.PI * 2;
      const px = Math.cos(a) * radius;
      const py = Math.sin(a) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  };

  drawPolygon(3, hexR, -Math.PI * 0.5, 3.0, 0.96);
  drawPolygon(3, hexR, Math.PI * 0.5, 3.0, 0.96);
  // Inscribed subtle rotated hexagram echo
  drawPolygon(6, hexR * 0.83, 0, 1.3, 0.6);
  drawPolygon(4, 118, Math.PI * 0.25, 1.4, 0.55);
  drawPolygon(4, 118, 0, 1.4, 0.55);

  // Vertex starlight medallions & cardinal mini-circles
  for (let i = 0; i < 6; i++) {
    const a = -Math.PI * 0.5 + (i / 6) * Math.PI * 2;
    const vx = Math.cos(a) * hexR;
    const vy = Math.sin(a) * hexR;
    ctx.save();
    ctx.translate(vx, vy);
    ctx.globalAlpha = 0.95;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Connecting outer ray
    const outerA = a;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(Math.cos(outerA) * (hexR + 12), Math.sin(outerA) * (hexR + 12));
    ctx.lineTo(Math.cos(outerA) * 236, Math.sin(outerA) * 236);
    ctx.stroke();
  }

  // 12 lunar nodes on the outer perimeter
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const nx = Math.cos(a) * 236;
    const ny = Math.sin(a) * 236;
    ctx.globalAlpha = 0.95;
    ctx.beginPath();
    ctx.arc(nx, ny, i % 2 === 0 ? 5.2 : 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Center 4-point astral compass star
  ctx.globalAlpha = 0.98;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? 44 : 11;
    const a = -Math.PI * 0.5 + (i / 8) * Math.PI * 2;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createHeartSparkTexture(): THREE.CanvasTexture {
  const size = 64;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.translate(size * 0.5, size * 0.52);
  ctx.shadowColor = 'rgba(255,255,255,0.95)';
  ctx.shadowBlur = 7;
  ctx.fillStyle = 'rgba(255,255,255,0.96)';
  ctx.beginPath();
  ctx.moveTo(0, 14);
  ctx.bezierCurveTo(-22, -2, -24, -22, -10, -22);
  ctx.bezierCurveTo(-3, -22, 0, -14, 0, -10);
  ctx.bezierCurveTo(0, -14, 3, -22, 10, -22);
  ctx.bezierCurveTo(24, -22, 22, -2, 0, 14);
  ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

function createVerticalHaloTexture(): THREE.CanvasTexture {
  const w = 16;
  const h = 64;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.26)');
  g.addColorStop(0.88, 'rgba(255,255,255,0.92)');
  g.addColorStop(1, 'rgba(255,255,255,0.18)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

interface BurstParticle3D {
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  gravity: number;
  baseScale: number;
  spinSpeed?: number;
}

interface SkyLantern3D {
  group: THREE.Group;
  bodyMat: THREE.MeshStandardMaterial;
  coreMat: THREE.MeshBasicMaterial;
  auraMat: THREE.SpriteMaterial;
  flareMat: THREE.SpriteMaterial;
  auraSprite: THREE.Sprite;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  phase: number;
  baseX: number;
  baseZ: number;
}

interface Shockwave3D {
  outer: THREE.Mesh;
  inner: THREE.Mesh;
  halo: THREE.Mesh;
  life: number;
  maxLife: number;
  maxScale: number;
  baseY: number;
}

interface MagicCircle3D {
  group: THREE.Group;
  primaryMat: THREE.MeshBasicMaterial;
  secondaryMat: THREE.MeshBasicMaterial;
  primaryMesh: THREE.Mesh;
  secondaryMesh: THREE.Mesh;
  coreSprite: THREE.Sprite;
  coreMat: THREE.SpriteMaterial;
  life: number;
  maxLife: number;
  targetRadius: number;
  spinSpeed: number;
}

interface MeteorStrike3D {
  group: THREE.Group;
  startPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  color: string;
  elapsed: number;
  duration: number;
  trailTimer: number;
  headMat: THREE.MeshBasicMaterial;
  tailMat: THREE.MeshBasicMaterial;
  flareMat: THREE.SpriteMaterial;
}

interface Beam3D {
  objects: (THREE.Mesh | THREE.Line)[];
  life: number;
  maxLife: number;
  baseOpacities: number[];
}

interface IceSlab3D {
  key: string;
  mesh: THREE.Mesh;
  life: number;
}

interface SteamCloud3D {
  sprite: THREE.Sprite;
  life: number;
  maxLife: number;
  riseSpeed: number;
}

interface TempLight3D {
  light: THREE.PointLight;
  life: number;
  maxLife: number;
  baseIntensity: number;
}

/**
 * Cinema-Grade 3D VFX Engine:
 * - 3 procedural crisp CanvasTextures: soft HDR glow, 4-point lens star flare, celestial magic circle
 * - Rotating luminous rune magic circles & sky-piercing meteor strikes
 * - Volumetric forked 3D lightning bolts with white-hot core & plasma shell
 * - Dual concentric shockwave rings + vertical rising light halos
 * - True 3D faceted sky lanterns with flickering warm cores & additive bloom auras
 * - Dual-braided hand-holding starlight ribbon with gliding pearl beads & drifting heart/star sparkles
 * - Dynamic pooled PointLights, walkable 3D ice bridges, and volumetric steam screens
 */
export class VfxSystem3D {
  public readonly root = new THREE.Group();
  public readonly glowTexture: THREE.CanvasTexture;
  public readonly starFlareTexture: THREE.CanvasTexture;
  public readonly magicCircleTexture: THREE.CanvasTexture;

  private readonly heartSparkTexture: THREE.CanvasTexture;
  private readonly haloTexture: THREE.CanvasTexture;

  // Shared geometries to avoid GPU allocation churn during busy spell fights
  private readonly shockOuterGeo: THREE.RingGeometry;
  private readonly shockInnerGeo: THREE.RingGeometry;
  private readonly shockHaloGeo: THREE.CylinderGeometry;
  private readonly magicPlaneGeo: THREE.PlaneGeometry;
  private readonly lanternBodyGeo: THREE.CylinderGeometry;
  private readonly lanternRimGeo: THREE.TorusGeometry;
  private readonly lanternCoreGeo: THREE.OctahedronGeometry;
  private readonly meteorCoreGeo: THREE.SphereGeometry;
  private readonly meteorTailGeo: THREE.ConeGeometry;

  private particles: BurstParticle3D[] = [];
  private lanterns: SkyLantern3D[] = [];
  private shockwaves: Shockwave3D[] = [];
  private magicCircles: MagicCircle3D[] = [];
  private meteors: MeteorStrike3D[] = [];
  private beams: Beam3D[] = [];
  private iceSlabs = new Map<string, IceSlab3D>();
  private steamClouds: SteamCloud3D[] = [];
  private tempLights: TempLight3D[] = [];
  private ambientSprites: { sprite: THREE.Sprite; offset: THREE.Vector3; phase: number; isStar: boolean }[] = [];

  // Hand-holding luminous starlight ribbon (core + braided silk + gliding beads)
  private handRibbonGroup = new THREE.Group();
  private handRibbonCore: THREE.Line;
  private handRibbonCorePos: Float32Array;
  private handRibbonSilk: THREE.Line;
  private handRibbonSilkPos: Float32Array;
  private handRibbonBeads: THREE.Sprite[] = [];
  private lastRibbonSparkTime = -999;

  constructor(scene: THREE.Scene) {
    this.glowTexture = createSoftGlowTexture();
    this.starFlareTexture = createStarFlareTexture();
    this.magicCircleTexture = createMagicCircleTexture();
    this.heartSparkTexture = createHeartSparkTexture();
    this.haloTexture = createVerticalHaloTexture();

    this.shockOuterGeo = new THREE.RingGeometry(0.7, 1.0, 48);
    this.shockOuterGeo.rotateX(-Math.PI * 0.5);
    this.shockInnerGeo = new THREE.RingGeometry(0.84, 0.99, 48);
    this.shockInnerGeo.rotateX(-Math.PI * 0.5);
    this.shockHaloGeo = new THREE.CylinderGeometry(0.92, 1.0, 1.0, 36, 1, true);
    this.magicPlaneGeo = new THREE.PlaneGeometry(2, 2);

    this.lanternBodyGeo = new THREE.CylinderGeometry(0.32, 0.22, 0.72, 6, 1, false);
    this.lanternRimGeo = new THREE.TorusGeometry(0.24, 0.028, 6, 6);
    this.lanternRimGeo.rotateX(Math.PI * 0.5);
    this.lanternCoreGeo = new THREE.OctahedronGeometry(0.14, 0);

    this.meteorCoreGeo = new THREE.SphereGeometry(0.55, 12, 12);
    this.meteorTailGeo = new THREE.ConeGeometry(0.72, 7.2, 10, 1, true);
    this.meteorTailGeo.translate(0, -3.6, 0);
    this.meteorTailGeo.rotateX(Math.PI);

    // 4 pooled dynamic flash PointLights for silky mobile 60fps spell & explosion lighting
    for (let i = 0; i < 4; i++) {
      const light = new THREE.PointLight('#ffffff', 0, 32, 1.5);
      this.root.add(light);
      this.tempLights.push({ light, life: 0, maxLife: 0.4, baseIntensity: 0 });
    }

    // 58 atmospheric drifting fireflies & twinkling 4-point starlight motes
    for (let i = 0; i < 58; i++) {
      const isStar = i % 4 === 0;
      const mat = new THREE.SpriteMaterial({
        map: isStar ? this.starFlareTexture : this.glowTexture,
        color: '#fde68a',
        transparent: true,
        opacity: isStar ? 0.65 : 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      const s = isStar ? 0.34 + Math.random() * 0.34 : 0.26 + Math.random() * 0.42;
      sp.scale.set(s, s, 1);
      this.root.add(sp);
      this.ambientSprites.push({
        sprite: sp,
        offset: new THREE.Vector3(
          (Math.random() - 0.5) * 34,
          0.6 + Math.random() * 7.8,
          (Math.random() - 0.5) * 34
        ),
        phase: Math.random() * Math.PI * 2,
        isStar,
      });
    }

    // 3D Hand-Holding Luminous Starlight Ribbon curving between first-person hand and heroine
    const segs = 18;
    this.handRibbonCorePos = new Float32Array(segs * 3);
    const coreGeo = new THREE.BufferGeometry();
    coreGeo.setAttribute('position', new THREE.BufferAttribute(this.handRibbonCorePos, 3));
    const coreMat = new THREE.LineBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.handRibbonCore = new THREE.Line(coreGeo, coreMat);
    this.handRibbonGroup.add(this.handRibbonCore);

    this.handRibbonSilkPos = new Float32Array(segs * 3);
    const silkGeo = new THREE.BufferGeometry();
    silkGeo.setAttribute('position', new THREE.BufferAttribute(this.handRibbonSilkPos, 3));
    const silkMat = new THREE.LineBasicMaterial({
      color: '#f9a8d4',
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.handRibbonSilk = new THREE.Line(silkGeo, silkMat);
    this.handRibbonGroup.add(this.handRibbonSilk);

    for (let i = 0; i < 6; i++) {
      const mat = new THREE.SpriteMaterial({
        map: i % 2 === 0 ? this.starFlareTexture : this.glowTexture,
        color: i % 2 === 0 ? '#ffffff' : '#f9a8d4',
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const bead = new THREE.Sprite(mat);
      bead.scale.set(0.18, 0.18, 1);
      this.handRibbonGroup.add(bead);
      this.handRibbonBeads.push(bead);
    }

    this.handRibbonGroup.visible = false;
    this.root.add(this.handRibbonGroup);

    scene.add(this.root);
  }

  public spawnFlashLight(pos: THREE.Vector3, color: string, intensity = 5.5, duration = 0.45): void {
    const slot = this.tempLights.reduce((a, b) => (a.life < b.life ? a : b));
    slot.light.position.copy(pos);
    slot.light.color.set(color);
    slot.light.intensity = intensity;
    slot.baseIntensity = intensity;
    slot.life = duration;
    slot.maxLife = duration;
  }

  public spawnBurst(
    pos: THREE.Vector3,
    color: string,
    count = 16,
    speed = 6.5,
    scale = 0.65,
    gravity = 4.0
  ): void {
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 340) break;

      // Blend radial HDR blooms, crisp 4-point cinema star flares, and white-hot inner core sparks
      const isTrailSingle = count <= 2;
      const roll = Math.random();
      let tex = this.glowTexture;
      let tint = color;
      let szMult = 0.68 + Math.random() * 0.72;
      let spdMult = 0.42 + Math.random() * 0.85;
      let spinSpeed = 0;
      let lifeMin = 0.48;
      let lifeSpan = 0.56;

      if (!isTrailSingle && roll < 0.24) {
        // White-hot inner core spark
        tex = this.starFlareTexture;
        tint = '#ffffff';
        szMult = 0.42 + Math.random() * 0.42;
        spdMult = 0.75 + Math.random() * 0.65;
        spinSpeed = (Math.random() - 0.5) * 6;
        lifeMin = 0.24;
        lifeSpan = 0.26;
      } else if (roll < 0.54) {
        // Crisp colored 4-point lens sparkle
        tex = this.starFlareTexture;
        tint = color;
        szMult = 0.65 + Math.random() * 0.62;
        spinSpeed = (Math.random() - 0.5) * 4.5;
        lifeMin = 0.42;
        lifeSpan = 0.48;
      } else {
        // Soft additive bloom halo orb
        tex = this.glowTexture;
        tint = color;
      }

      const mat = new THREE.SpriteMaterial({
        map: tex,
        color: tint,
        transparent: true,
        opacity: 0.96,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.copy(pos);
      const sz = scale * szMult;
      sprite.scale.set(sz, sz, 1);
      if (spinSpeed !== 0) {
        mat.rotation = Math.random() * Math.PI * 2;
      }
      this.root.add(sprite);

      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const spd = speed * spdMult;
      const life = lifeMin + Math.random() * lifeSpan;
      this.particles.push({
        sprite,
        vel: new THREE.Vector3(
          Math.sin(phi) * Math.cos(theta) * spd,
          Math.abs(Math.cos(phi)) * spd + (isTrailSingle ? 0.35 : 1.35),
          Math.sin(phi) * Math.sin(theta) * spd
        ),
        life,
        maxLife: life,
        gravity,
        baseScale: sz,
        spinSpeed,
      });
    }
  }

  public spawnMagicCircle(
    pos: THREE.Vector3,
    color: string,
    radius = 4.5,
    duration = 1.4,
    tiltToNormal = false
  ): void {
    const group = new THREE.Group();
    group.position.set(pos.x, pos.y + 0.16, pos.z);

    if (tiltToNormal) {
      const normal = getTerrainNormal(pos.x, pos.z);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
      group.quaternion.copy(q);
    } else {
      group.rotation.x = -Math.PI * 0.5;
    }

    const primaryMat = new THREE.MeshBasicMaterial({
      map: this.magicCircleTexture,
      color,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const primaryMesh = new THREE.Mesh(this.magicPlaneGeo, primaryMat);
    group.add(primaryMesh);

    const secondaryMat = new THREE.MeshBasicMaterial({
      map: this.magicCircleTexture,
      color: '#ffffff',
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const secondaryMesh = new THREE.Mesh(this.magicPlaneGeo, secondaryMat);
    secondaryMesh.position.z = 0.08;
    secondaryMesh.scale.set(0.66, 0.66, 1);
    secondaryMesh.rotation.z = Math.PI * 0.25;
    group.add(secondaryMesh);

    const coreMat = new THREE.SpriteMaterial({
      map: this.glowTexture,
      color,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const coreSprite = new THREE.Sprite(coreMat);
    coreSprite.scale.set(radius * 0.9, radius * 0.9, 1);
    group.add(coreSprite);

    group.scale.set(0.18, 0.18, 0.18);
    this.root.add(group);

    this.magicCircles.push({
      group,
      primaryMat,
      secondaryMat,
      primaryMesh,
      secondaryMesh,
      coreSprite,
      coreMat,
      life: duration,
      maxLife: duration,
      targetRadius: radius,
      spinSpeed: 0.72 + Math.random() * 0.45,
    });
  }

  public spawnMeteorStrike(targetPos: THREE.Vector3, color: string): void {
    const startOffsetAngle = Math.random() * Math.PI * 2;
    const horizDist = 11 + Math.random() * 7;
    const startPos = new THREE.Vector3(
      targetPos.x + Math.cos(startOffsetAngle) * horizDist,
      targetPos.y + 36,
      targetPos.z + Math.sin(startOffsetAngle) * horizDist
    );

    const duration = 0.48;
    // Celestial target reticle telegraph right before meteor impact
    this.spawnMagicCircle(targetPos, color, 5.2, duration + 0.25, true);

    const group = new THREE.Group();
    group.position.copy(startPos);

    const headMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const headMesh = new THREE.Mesh(this.meteorCoreGeo, headMat);
    group.add(headMesh);

    const tailMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const tailMesh = new THREE.Mesh(this.meteorTailGeo, tailMat);
    group.add(tailMesh);

    const flareMat = new THREE.SpriteMaterial({
      map: this.starFlareTexture,
      color: '#ffffff',
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const flare = new THREE.Sprite(flareMat);
    flare.scale.set(4.6, 4.6, 1);
    group.add(flare);

    const dir = new THREE.Vector3().subVectors(targetPos, startPos).normalize();
    group.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);

    this.root.add(group);
    this.meteors.push({
      group,
      startPos,
      targetPos: targetPos.clone(),
      color,
      elapsed: 0,
      duration,
      trailTimer: 0,
      headMat,
      tailMat,
      flareMat,
    });
  }

  public spawnSkyLantern(pos: THREE.Vector3, color = '#fde68a'): void {
    if (this.lanterns.length > 28) {
      const oldest = this.lanterns.shift();
      if (oldest) {
        this.disposeLantern(oldest);
      }
    }

    const group = new THREE.Group();
    group.position.copy(pos);

    const bodyMat = new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 1.45,
      transparent: true,
      opacity: 0.92,
      roughness: 0.55,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const body = new THREE.Mesh(this.lanternBodyGeo, bodyMat);
    group.add(body);

    const rimMat = new THREE.MeshBasicMaterial({
      color: '#78350f',
      transparent: true,
      opacity: 0.85,
    });
    const topRim = new THREE.Mesh(this.lanternRimGeo, rimMat);
    topRim.position.y = 0.35;
    topRim.scale.set(1.3, 1.3, 1.3);
    group.add(topRim);

    const botRim = new THREE.Mesh(this.lanternRimGeo, rimMat);
    botRim.position.y = -0.35;
    botRim.scale.set(0.92, 0.92, 0.92);
    group.add(botRim);

    const coreMat = new THREE.MeshBasicMaterial({
      color: '#fffbeb',
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const core = new THREE.Mesh(this.lanternCoreGeo, coreMat);
    core.position.y = -0.14;
    group.add(core);

    const auraMat = new THREE.SpriteMaterial({
      map: this.glowTexture,
      color,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const auraSprite = new THREE.Sprite(auraMat);
    auraSprite.scale.set(2.8, 3.0, 1);
    group.add(auraSprite);

    const flareMat = new THREE.SpriteMaterial({
      map: this.starFlareTexture,
      color: '#fff7ed',
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const flareSprite = new THREE.Sprite(flareMat);
    flareSprite.position.y = -0.18;
    flareSprite.scale.set(1.4, 1.4, 1);
    group.add(flareSprite);

    this.root.add(group);
    const maxLife = 6.8 + Math.random() * 1.4;
    this.lanterns.push({
      group,
      bodyMat,
      coreMat,
      auraMat,
      flareMat,
      auraSprite,
      vel: new THREE.Vector3((Math.random() - 0.5) * 1.1, 3.2 + Math.random() * 1.9, (Math.random() - 0.5) * 1.1),
      life: maxLife,
      maxLife,
      phase: Math.random() * Math.PI * 2,
      baseX: pos.x,
      baseZ: pos.z,
    });
  }

  public spawnShockwave(pos: THREE.Vector3, color: string, maxRadius = 8, duration = 0.45): void {
    const baseY = pos.y + 0.24;

    const outerMat = new THREE.MeshBasicMaterial({
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const outer = new THREE.Mesh(this.shockOuterGeo, outerMat);
    outer.position.set(pos.x, baseY, pos.z);
    this.root.add(outer);

    const innerMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const inner = new THREE.Mesh(this.shockInnerGeo, innerMat);
    inner.position.set(pos.x, baseY + 0.08, pos.z);
    this.root.add(inner);

    const haloMat = new THREE.MeshBasicMaterial({
      map: this.haloTexture,
      color,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.46,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const halo = new THREE.Mesh(this.shockHaloGeo, haloMat);
    halo.position.set(pos.x, baseY + 0.7, pos.z);
    this.root.add(halo);

    this.shockwaves.push({
      outer,
      inner,
      halo,
      life: duration,
      maxLife: duration,
      maxScale: maxRadius,
      baseY,
    });
  }

  public spawnLightning3D(start: THREE.Vector3, end: THREE.Vector3, color = '#fde047', duration = 0.24): void {
    const pts: THREE.Vector3[] = [];
    const segs = 11;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = new THREE.Vector3().lerpVectors(start, end, t);
      if (i > 0 && i < segs) {
        p.x += (Math.random() - 0.5) * 1.45;
        p.y += (Math.random() - 0.5) * 1.15;
        p.z += (Math.random() - 0.5) * 1.45;
      }
      pts.push(p);
    }

    const objects: (THREE.Mesh | THREE.Line)[] = [];
    const baseOpacities: number[] = [];

    const mainCurve = new THREE.CatmullRomCurve3(pts);

    // 1. Wider colored plasma outer arc tube
    const outerGeo = new THREE.TubeGeometry(mainCurve, 22, 0.24, 6, false);
    const outerMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const outerMesh = new THREE.Mesh(outerGeo, outerMat);
    this.root.add(outerMesh);
    objects.push(outerMesh);
    baseOpacities.push(0.62);

    // 2. Crisp white-hot inner core bolt tube
    const coreGeo = new THREE.TubeGeometry(mainCurve, 22, 0.085, 5, false);
    const coreMat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    this.root.add(coreMesh);
    objects.push(coreMesh);
    baseOpacities.push(0.98);

    // 3. 2 branching forked sub-bolts jutting out mid-air
    const boltDir = new THREE.Vector3().subVectors(end, start).normalize();
    for (let f = 0; f < 2; f++) {
      const originIdx = 2 + Math.floor(Math.random() * (segs - 4));
      const forkStart = pts[originIdx].clone();
      const perp = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)
        .cross(boltDir)
        .normalize();
      if (perp.lengthSq() < 0.01) perp.set(1, 0, 0);
      const forkLen = 2.4 + Math.random() * 2.8;
      const forkEnd = forkStart
        .clone()
        .addScaledVector(perp, forkLen * (f === 0 ? 1 : -1))
        .addScaledVector(boltDir, forkLen * 0.55);

      const forkPts: THREE.Vector3[] = [];
      for (let j = 0; j <= 4; j++) {
        const ft = j / 4;
        const fp = new THREE.Vector3().lerpVectors(forkStart, forkEnd, ft);
        if (j > 0 && j < 4) {
          fp.x += (Math.random() - 0.5) * 0.9;
          fp.y += (Math.random() - 0.5) * 0.7;
          fp.z += (Math.random() - 0.5) * 0.9;
        }
        forkPts.push(fp);
      }

      const forkGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(forkPts), 8, 0.075, 4, false);
      const forkMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const forkMesh = new THREE.Mesh(forkGeo, forkMat);
      this.root.add(forkMesh);
      objects.push(forkMesh);
      baseOpacities.push(0.78);

      const forkLineGeo = new THREE.BufferGeometry().setFromPoints(forkPts);
      const forkLineMat = new THREE.LineBasicMaterial({
        color: '#ffffff',
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const forkLine = new THREE.Line(forkLineGeo, forkLineMat);
      this.root.add(forkLine);
      objects.push(forkLine);
      baseOpacities.push(0.92);
    }

    this.beams.push({ objects, life: duration, maxLife: duration, baseOpacities });
    this.spawnFlashLight(end, color, 6.2, 0.28);

    // Impact starburst & white-hot sparks at strike point
    this.spawnBurst(end, color, 8, 5.2, 0.58, 2.2);
    if (this.particles.length <= 340) {
      const flareMat = new THREE.SpriteMaterial({
        map: this.starFlareTexture,
        color: '#ffffff',
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const flare = new THREE.Sprite(flareMat);
      flare.position.copy(end);
      flare.scale.set(2.8, 2.8, 1);
      this.root.add(flare);
      this.particles.push({
        sprite: flare,
        vel: new THREE.Vector3(0, 0.2, 0),
        life: 0.22,
        maxLife: 0.22,
        gravity: 0,
        baseScale: 2.8,
        spinSpeed: 4,
      });
    }
  }

  public spawnIceBridgeSlab(key: string, x: number, z: number, waterLevel: number): void {
    const existing = this.iceSlabs.get(key);
    if (existing) {
      existing.life = 18;
      return;
    }
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 0.28, 5.6),
      new THREE.MeshStandardMaterial({
        color: '#bae6fd',
        emissive: '#38bdf8',
        emissiveIntensity: 0.58,
        transparent: true,
        opacity: 0.86,
        roughness: 0.14,
      })
    );
    mesh.position.set(x, waterLevel + 0.06, z);
    this.root.add(mesh);
    this.iceSlabs.set(key, { key, mesh, life: 18 });
  }

  public hasIceBridgeAt(x: number, z: number): boolean {
    const gx = Math.round(x / 5.5);
    const gz = Math.round(z / 5.5);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const slab = this.iceSlabs.get(`${gx + dx},${gz + dz}`);
        if (slab && Math.abs(slab.mesh.position.x - x) < 3.1 && Math.abs(slab.mesh.position.z - z) < 3.1) {
          return true;
        }
      }
    }
    return false;
  }

  public spawnSteamScreen(pos: THREE.Vector3): void {
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.glowTexture,
        color: '#e2e8f0',
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.position.set(pos.x + (Math.random() - 0.5) * 4.5, pos.y + 1.2 + Math.random() * 1.6, pos.z + (Math.random() - 0.5) * 4.5);
      sp.scale.set(4.5, 4.0, 1);
      this.root.add(sp);
      this.steamClouds.push({ sprite: sp, life: 4.5, maxLife: 4.5, riseSpeed: 0.45 + Math.random() * 0.35 });
    }
  }

  public updateHandRibbon(visible: boolean, start: THREE.Vector3, end: THREE.Vector3, color: string, elapsed: number): void {
    this.handRibbonGroup.visible = visible;
    if (!visible) return;

    (this.handRibbonSilk.material as THREE.LineBasicMaterial).color.set(color);

    const segs = 18;
    for (let i = 0; i < segs; i++) {
      const t = i / (segs - 1);
      const arch = Math.sin(t * Math.PI) * 0.28;
      const swayA = Math.sin(elapsed * 5.2 + t * 6.5) * 0.055 * Math.sin(t * Math.PI);
      const swayB = Math.cos(elapsed * 4.8 + t * 7.2) * 0.065 * Math.sin(t * Math.PI);

      const bx = THREE.MathUtils.lerp(start.x, end.x, t);
      const by = THREE.MathUtils.lerp(start.y, end.y, t) + arch;
      const bz = THREE.MathUtils.lerp(start.z, end.z, t);

      this.handRibbonCorePos[i * 3] = bx + swayA * 0.45;
      this.handRibbonCorePos[i * 3 + 1] = by + Math.sin(elapsed * 6.4 + t * 5) * 0.03;
      this.handRibbonCorePos[i * 3 + 2] = bz;

      this.handRibbonSilkPos[i * 3] = bx - swayB;
      this.handRibbonSilkPos[i * 3 + 1] = by + Math.sin(elapsed * 7.2 + t * 9) * 0.065;
      this.handRibbonSilkPos[i * 3 + 2] = bz + swayA;
    }

    this.handRibbonCore.geometry.attributes.position.needsUpdate = true;
    this.handRibbonSilk.geometry.attributes.position.needsUpdate = true;

    // Luminous starlight beads flowing smoothly along the bond ribbon
    for (let i = 0; i < this.handRibbonBeads.length; i++) {
      const bead = this.handRibbonBeads[i];
      const t = (elapsed * 0.42 + i / this.handRibbonBeads.length) % 1;
      const arch = Math.sin(t * Math.PI) * 0.28;
      const bx = THREE.MathUtils.lerp(start.x, end.x, t) + Math.sin(elapsed * 5 + t * 6.5) * 0.04;
      const by = THREE.MathUtils.lerp(start.y, end.y, t) + arch + Math.sin(elapsed * 6 + t * 5) * 0.04;
      const bz = THREE.MathUtils.lerp(start.z, end.z, t);
      bead.position.set(bx, by, bz);
      const pulse = (0.72 + 0.35 * Math.sin(elapsed * 8 + i * 1.4)) * (0.65 + 0.35 * Math.sin(t * Math.PI));
      const base = i % 2 === 0 ? 0.24 : 0.2;
      bead.scale.set(base * pulse, base * pulse, 1);
      (bead.material as THREE.SpriteMaterial).color.set(i % 2 === 0 ? '#ffffff' : color);
    }

    // Subtle floating heart & star sparkles drifting gracefully off the ribbon
    if (elapsed < this.lastRibbonSparkTime) {
      this.lastRibbonSparkTime = elapsed;
    }
    if (elapsed - this.lastRibbonSparkTime > 0.14 && this.particles.length < 320) {
      this.lastRibbonSparkTime = elapsed;
      const t = 0.18 + Math.random() * 0.64;
      const sx = THREE.MathUtils.lerp(start.x, end.x, t);
      const sy = THREE.MathUtils.lerp(start.y, end.y, t) + Math.sin(t * Math.PI) * 0.28;
      const sz = THREE.MathUtils.lerp(start.z, end.z, t);
      const isHeart = Math.random() < 0.42;
      const mat = new THREE.SpriteMaterial({
        map: isHeart ? this.heartSparkTexture : this.starFlareTexture,
        color: isHeart ? '#f9a8d4' : color,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.position.set(sx + (Math.random() - 0.5) * 0.16, sy, sz + (Math.random() - 0.5) * 0.16);
      const baseSz = isHeart ? 0.22 + Math.random() * 0.12 : 0.2 + Math.random() * 0.14;
      sp.scale.set(baseSz, baseSz, 1);
      this.root.add(sp);
      this.particles.push({
        sprite: sp,
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.45, 0.72 + Math.random() * 0.45, (Math.random() - 0.5) * 0.45),
        life: 0.95,
        maxLife: 0.95,
        gravity: -0.15,
        baseScale: baseSz,
        spinSpeed: isHeart ? 0 : (Math.random() - 0.5) * 3.5,
      });
    }
  }

  private disposeLantern(l: SkyLantern3D): void {
    this.root.remove(l.group);
    const seen = new Set<THREE.Material>();
    l.group.traverse((child) => {
      if (child instanceof THREE.Mesh || child instanceof THREE.Sprite) {
        const mat = child.material;
        if (Array.isArray(mat)) {
          mat.forEach((m) => seen.add(m));
        } else {
          seen.add(mat);
        }
      }
    });
    seen.forEach((m) => m.dispose());
  }

  public update(dt: number, elapsed: number, playerPos: THREE.Vector3, biomeAccent: string): void {
    // Update drifting 3D ambient fireflies & twinkling star motes around player
    for (const a of this.ambientSprites) {
      const mat = a.sprite.material as THREE.SpriteMaterial;
      mat.color.set(a.isStar ? '#fef3c7' : biomeAccent);
      const rx = playerPos.x + a.offset.x + Math.sin(elapsed * 0.65 + a.phase) * 1.9;
      const ry = playerPos.y + a.offset.y - 1.5 + Math.cos(elapsed * 0.85 + a.phase) * 0.95;
      const rz = playerPos.z + a.offset.z + Math.cos(elapsed * 0.58 + a.phase) * 1.9;
      a.sprite.position.set(rx, ry, rz);
      mat.opacity = 0.36 + 0.46 * (0.5 + 0.5 * Math.sin(elapsed * (a.isStar ? 3.2 : 2.1) + a.phase));
      if (a.isStar) {
        mat.rotation = elapsed * 0.5 + a.phase;
      }
    }

    for (const tl of this.tempLights) {
      if (tl.life > 0) {
        tl.life = Math.max(0, tl.life - dt);
        tl.light.intensity = tl.baseIntensity * (tl.life / tl.maxLife);
      }
    }

    // Update burst & sparkle particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.root.remove(p.sprite);
        (p.sprite.material as THREE.SpriteMaterial).dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.sprite.position.addScaledVector(p.vel, dt);
      const frac = p.life / p.maxLife;
      const mat = p.sprite.material as THREE.SpriteMaterial;
      mat.opacity = Math.min(1, frac * 1.35);
      if (p.spinSpeed) {
        mat.rotation += p.spinSpeed * dt;
      }
      const sz = p.baseScale * (0.35 + 0.65 * frac);
      p.sprite.scale.set(sz, sz, 1);
    }

    // Update true 3D floating sky lanterns with gentle sway & flickering warm aura
    for (let i = this.lanterns.length - 1; i >= 0; i--) {
      const l = this.lanterns[i];
      l.life -= dt;
      if (l.life <= 0) {
        this.disposeLantern(l);
        this.lanterns.splice(i, 1);
        continue;
      }
      l.baseX += l.vel.x * dt;
      l.baseZ += l.vel.z * dt;
      l.group.position.x = l.baseX + Math.sin(elapsed * 1.1 + l.phase) * 0.65;
      l.group.position.y += l.vel.y * dt;
      l.group.position.z = l.baseZ + Math.cos(elapsed * 0.9 + l.phase) * 0.65;
      l.group.rotation.y += dt * 0.45;
      l.group.rotation.z = Math.sin(elapsed * 1.6 + l.phase) * 0.08;

      const frac = l.life / l.maxLife;
      const fade = frac < 0.22 ? frac / 0.22 : Math.min(1, (1 - frac) / 0.06);
      const flicker = 0.88 + 0.14 * Math.sin(elapsed * 11 + l.phase * 3.1) + 0.06 * Math.cos(elapsed * 19 + l.phase);

      l.bodyMat.emissiveIntensity = 1.45 * flicker;
      l.bodyMat.opacity = 0.92 * fade;
      l.coreMat.opacity = 0.96 * fade;
      l.auraMat.opacity = 0.72 * flicker * fade;
      l.flareMat.opacity = 0.5 * flicker * fade;
      const auraS = 2.75 + 0.35 * flicker;
      l.auraSprite.scale.set(auraS, auraS * 1.08, 1);
    }

    // Update dual concentric shockwaves + vertical rising light halo
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      s.life -= dt;
      if (s.life <= 0) {
        this.root.remove(s.outer);
        this.root.remove(s.inner);
        this.root.remove(s.halo);
        (s.outer.material as THREE.Material).dispose();
        (s.inner.material as THREE.Material).dispose();
        (s.halo.material as THREE.Material).dispose();
        this.shockwaves.splice(i, 1);
        continue;
      }
      const prog = 1 - s.life / s.maxLife;
      const ease = 1 - Math.pow(1 - prog, 2.2);
      const outerSc = 0.45 + ease * s.maxScale;
      const innerSc = 0.32 + Math.pow(prog, 0.72) * (s.maxScale * 0.86);

      s.outer.scale.set(outerSc, outerSc, outerSc);
      (s.outer.material as THREE.MeshBasicMaterial).opacity = (1 - prog) * 0.9;

      s.inner.scale.set(innerSc, innerSc, innerSc);
      (s.inner.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - prog * 1.15) * 0.92;

      const haloH = 0.6 + ease * (s.maxScale * 0.34);
      s.halo.scale.set(outerSc * 0.96, haloH, outerSc * 0.96);
      s.halo.position.y = s.baseY + haloH * 0.46;
      (s.halo.material as THREE.MeshBasicMaterial).opacity = (1 - prog) * 0.42;
    }

    // Update rotating luminous celestial magic circles
    for (let i = this.magicCircles.length - 1; i >= 0; i--) {
      const mc = this.magicCircles[i];
      mc.life -= dt;
      if (mc.life <= 0) {
        this.root.remove(mc.group);
        mc.primaryMat.dispose();
        mc.secondaryMat.dispose();
        mc.coreMat.dispose();
        this.magicCircles.splice(i, 1);
        continue;
      }
      const prog = 1 - mc.life / mc.maxLife;
      const expandEase = 1 - Math.pow(1 - Math.min(1, prog * 2.2), 3);
      const scaleVal = mc.targetRadius * (0.22 + 0.78 * expandEase);
      mc.group.scale.set(scaleVal, scaleVal, scaleVal);
      mc.primaryMesh.rotation.z += mc.spinSpeed * dt;
      mc.secondaryMesh.rotation.z -= mc.spinSpeed * 1.45 * dt;

      let alpha = 1;
      if (prog < 0.14) alpha = prog / 0.14;
      else if (prog > 0.64) alpha = (1 - prog) / 0.36;

      mc.primaryMat.opacity = 0.92 * alpha;
      mc.secondaryMat.opacity = 0.65 * alpha;
      mc.coreMat.opacity = 0.42 * alpha;
    }

    // Update falling celestial meteor strikes
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.elapsed += dt;
      const t = Math.min(1, m.elapsed / m.duration);
      const easeT = t * t * (0.65 + 0.35 * t);
      m.group.position.lerpVectors(m.startPos, m.targetPos, easeT);

      m.trailTimer -= dt;
      if (m.trailTimer <= 0) {
        m.trailTimer = 0.032;
        this.spawnBurst(m.group.position, m.color, 2, 2.2, 0.52, -0.4);
      }

      if (t >= 1) {
        this.root.remove(m.group);
        m.headMat.dispose();
        m.tailMat.dispose();
        m.flareMat.dispose();
        this.meteors.splice(i, 1);

        // Explosive starlight impact choreography!
        const impactUp = m.targetPos.clone().add(new THREE.Vector3(0, 0.85, 0));
        this.spawnMagicCircle(m.targetPos, m.color, 7.6, 1.55, true);
        this.spawnShockwave(m.targetPos, m.color, 13.5, 0.64);
        this.spawnBurst(impactUp, m.color, 28, 12.8, 0.95, 3.6);
        this.spawnBurst(impactUp, '#ffffff', 12, 9.5, 0.72, 2.2);
        this.spawnFlashLight(impactUp, '#fff7ed', 10.5, 0.68);
        this.spawnLightning3D(m.targetPos.clone().add(new THREE.Vector3(0, 22, 0)), m.targetPos, m.color, 0.28);
      }
    }

    // Update volumetric lightning bolts & beams
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life -= dt;
      if (b.life <= 0) {
        for (const obj of b.objects) {
          this.root.remove(obj);
          obj.geometry.dispose();
          (obj.material as THREE.Material).dispose();
        }
        this.beams.splice(i, 1);
        continue;
      }
      const frac = b.life / b.maxLife;
      for (let j = 0; j < b.objects.length; j++) {
        const mat = b.objects[j].material as THREE.MeshBasicMaterial | THREE.LineBasicMaterial;
        mat.opacity = b.baseOpacities[j] * frac;
      }
    }

    for (const [key, slab] of this.iceSlabs.entries()) {
      slab.life -= dt;
      if (slab.life <= 0) {
        this.root.remove(slab.mesh);
        slab.mesh.geometry.dispose();
        (slab.mesh.material as THREE.Material).dispose();
        this.iceSlabs.delete(key);
      } else if (slab.life < 3) {
        (slab.mesh.material as THREE.MeshStandardMaterial).opacity = (slab.life / 3) * 0.85;
      }
    }

    for (let i = this.steamClouds.length - 1; i >= 0; i--) {
      const st = this.steamClouds[i];
      st.life -= dt;
      if (st.life <= 0) {
        this.root.remove(st.sprite);
        (st.sprite.material as THREE.SpriteMaterial).dispose();
        this.steamClouds.splice(i, 1);
        continue;
      }
      st.sprite.position.y += st.riseSpeed * dt;
      (st.sprite.material as THREE.SpriteMaterial).opacity = (st.life / st.maxLife) * 0.45;
    }
  }
}
