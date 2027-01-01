import * as THREE from 'three';
import {
  CHUNK_SIZE,
  getBiomeAt3D,
  getTerrainHeight,
  getTerrainNormal,
  hash2D,
  sampleTerrainColor,
  WATER_LEVEL,
} from './worldMath';

// Keep random trees, boulders, and grass clear of the 4 Grand Monuments
const MONUMENT_CLEARANCES = [
  { x: 14, z: -92, r: 22 }, // Celestial Starlight Arch & Lake Sanctuary
  { x: 2200, z: -2145, r: 25 }, // Grand Crimson Torii & Cloud Shrine
  { x: -2400, z: 2155, r: 28 }, // Aether Crystal Spire Cathedral
  { x: 2700, z: 2652, r: 42 }, // Obsidian Eclipse Monolith Ring (34m arena)
] as const;

function isInsideMonumentClearance(x: number, z: number): boolean {
  for (let i = 0; i < MONUMENT_CLEARANCES.length; i++) {
    const m = MONUMENT_CLEARANCES[i];
    const dx = x - m.x;
    const dz = z - m.z;
    if (dx * dx + dz * dz < m.r * m.r) return true;
  }
  return false;
}

function mergeSimpleGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const nonIndexed: THREE.BufferGeometry[] = [];
  let totalVerts = 0;

  for (const raw of geos) {
    const g = raw.index ? raw.toNonIndexed() : raw.clone();
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      const uvs = new Float32Array(g.attributes.position.count * 2);
      g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    }
    totalVerts += g.attributes.position.count;
    nonIndexed.push(g);
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  let offset = 0;
  for (const g of nonIndexed) {
    const posArr = g.attributes.position.array as Float32Array;
    const normArr = g.attributes.normal.array as Float32Array;
    const uvArr = g.attributes.uv.array as Float32Array;
    const count = g.attributes.position.count;
    positions.set(posArr, offset * 3);
    normals.set(normArr, offset * 3);
    uvs.set(uvArr, offset * 2);
    offset += count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return merged;
}

function createNaturalGroundTextures(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  // Neutral-light albedo base so vertexColors from sampleTerrainColor stay true & rich
  ctx.fillStyle = '#cfcfcf';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#e0e0e0';
  rCtx.fillRect(0, 0, size, size);

  const drawWrappedCircle = (
    c: CanvasRenderingContext2D,
    x: number,
    y: number,
    r: number,
    style: string
  ) => {
    c.fillStyle = style;
    for (let ox = -size; ox <= size; ox += size) {
      for (let oy = -size; oy <= size; oy += size) {
        const cx = x + ox;
        const cy = y + oy;
        if (cx + r < 0 || cx - r > size || cy + r < 0 || cy - r > size) continue;
        c.beginPath();
        c.arc(cx, cy, r, 0, Math.PI * 2);
        c.fill();
      }
    }
  };

  // Broad seamless humus/soil/moss patches
  for (let i = 0; i < 160; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 14 + Math.random() * 44;
    const light = 178 + Math.floor(Math.random() * 58);
    drawWrappedCircle(ctx, x, y, r, `rgba(${light},${light},${light},0.16)`);
    const bVal = 110 + Math.floor(Math.random() * 40);
    drawWrappedCircle(bCtx, x, y, r, `rgba(${bVal},${bVal},${bVal},0.14)`);
  }

  // Fine mineral grain & soil clods
  for (let i = 0; i < 8500; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const w = 1 + Math.random() * 2.4;
    const v = 160 + Math.floor(Math.random() * 88);
    ctx.fillStyle = `rgba(${v},${v},${v},0.34)`;
    ctx.fillRect(x, y, w, w);

    const bv = 95 + Math.floor(Math.random() * 120);
    bCtx.fillStyle = `rgba(${bv},${bv},${bv},0.32)`;
    bCtx.fillRect(x, y, w, w);
  }

  // Small weathered pebbles with subtle contact shadow & smoother roughness
  for (let i = 0; i < 380; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const rx = 1.6 + Math.random() * 4.2;
    const v = 195 + Math.floor(Math.random() * 52);
    drawWrappedCircle(ctx, x + 1, y + 1.2, rx * 1.05, 'rgba(95,95,95,0.22)');
    drawWrappedCircle(ctx, x, y, rx, `rgba(${v},${v},${v},0.48)`);
    drawWrappedCircle(bCtx, x, y, rx, 'rgba(215,215,215,0.42)');
    drawWrappedCircle(rCtx, x, y, rx * 0.9, 'rgba(145,145,145,0.45)');
  }

  // Crisp overlapping micro grass-blade & moss fibers for first-person tactile detail
  for (let i = 0; i < 1900; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const dx = (Math.random() - 0.5) * 9;
    const dy = -4 - Math.random() * 10;
    const bright = 185 + Math.floor(Math.random() * 68);
    ctx.strokeStyle = `rgba(${bright},${bright},${bright},0.22)`;
    ctx.lineWidth = 0.9 + Math.random() * 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx, y + dy);
    ctx.stroke();

    bCtx.strokeStyle = 'rgba(205,205,205,0.26)';
    bCtx.lineWidth = 1.1;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x + dx, y + dy);
    bCtx.stroke();
  }

  const configure = (c: HTMLCanvasElement, isColor: boolean) => {
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 16);
    tex.anisotropy = 4;
    if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  return {
    map: configure(colorCanvas, true),
    bumpMap: configure(bumpCanvas, false),
    roughnessMap: configure(roughCanvas, false),
  };
}

function buildLayeredPineCanopyGeo(): THREE.BufferGeometry {
  // 3-tier natural evergreen spruce/pine canopy with slight organic rotation between tiers
  const lower = new THREE.ConeGeometry(2.7, 3.0, 9, 1);
  lower.translate(0, 3.4, 0);

  const mid = new THREE.ConeGeometry(2.1, 3.1, 9, 1);
  mid.rotateY(0.35);
  mid.translate(0, 5.15, 0);

  const upper = new THREE.ConeGeometry(1.38, 2.9, 8, 1);
  upper.rotateY(0.72);
  upper.translate(0, 6.85, 0);

  const tip = new THREE.ConeGeometry(0.68, 1.85, 7, 1);
  tip.translate(0, 8.2, 0);

  const merged = mergeSimpleGeometries([lower, mid, upper, tip]);
  lower.dispose();
  mid.dispose();
  upper.dispose();
  tip.dispose();

  // Gently droop skirt normals outward for softer sunlit volume
  const norm = merged.attributes.normal;
  const v = new THREE.Vector3();
  for (let i = 0; i < norm.count; i++) {
    v.set(norm.getX(i), norm.getY(i) * 0.72 + 0.34, norm.getZ(i)).normalize();
    norm.setXYZ(i, v.x, v.y, v.z);
  }
  return merged;
}

function buildSakuraTrunkGeo(): THREE.BufferGeometry {
  const main = new THREE.CylinderGeometry(0.19, 0.42, 4.4, 8);
  main.rotateZ(0.08);
  main.translate(0.12, 2.15, 0);

  const branchL = new THREE.CylinderGeometry(0.11, 0.19, 2.7, 6);
  branchL.rotateZ(0.62);
  branchL.translate(-0.75, 4.1, 0.25);

  const branchR = new THREE.CylinderGeometry(0.1, 0.18, 2.5, 6);
  branchR.rotateZ(-0.58);
  branchR.rotateY(0.45);
  branchR.translate(0.88, 3.95, -0.2);

  const merged = mergeSimpleGeometries([main, branchL, branchR]);
  main.dispose();
  branchL.dispose();
  branchR.dispose();
  return merged;
}

function buildSakuraCrownGeo(): THREE.BufferGeometry {
  // Multi-cluster asymmetrical blossoming cherry canopy
  const specs = [
    { x: 0.0, y: 5.75, z: 0.0, sx: 2.35, sy: 1.35, sz: 2.15 },
    { x: -1.45, y: 4.95, z: 0.55, sx: 1.65, sy: 1.05, sz: 1.55 },
    { x: 1.52, y: 4.78, z: -0.35, sx: 1.72, sy: 1.08, sz: 1.52 },
    { x: 0.32, y: 5.1, z: 1.25, sx: 1.55, sy: 0.98, sz: 1.48 },
    { x: -0.45, y: 5.2, z: -1.2, sx: 1.62, sy: 1.02, sz: 1.42 },
  ];
  const parts: THREE.BufferGeometry[] = [];
  for (const s of specs) {
    const g = new THREE.IcosahedronGeometry(1.0, 1);
    g.scale(s.sx, s.sy, s.sz);
    g.translate(s.x, s.y, s.z);
    parts.push(g);
  }
  const merged = mergeSimpleGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

function buildBoulderGeo(): THREE.BufferGeometry {
  const g = new THREE.DodecahedronGeometry(1.15, 1);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const warp = 0.84 + 0.24 * Math.sin(x * 2.7 + z * 1.9) * Math.cos(y * 2.1 - x);
    pos.setXYZ(i, x * warp, Math.max(-0.55, y * warp * 0.78), z * warp);
  }
  g.computeVertexNormals();
  return g;
}

function buildGrassTuftGeo(): THREE.BufferGeometry {
  // 3 intersecting arched tapered grass blades (ultra-low tri count, lush silhouette from all angles)
  const parts: THREE.BufferGeometry[] = [];
  const angles = [0, Math.PI / 3, (Math.PI * 2) / 3];
  for (let a = 0; a < angles.length; a++) {
    const g = new THREE.PlaneGeometry(0.62, 0.78, 1, 2);
    g.translate(0, 0.39, 0);
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = y / 0.78;
      // Taper blade softly toward tip + gentle organic arch
      const widthScale = 1.0 - t * 0.72;
      pos.setX(i, pos.getX(i) * widthScale);
      pos.setZ(i, t * t * 0.16 * (a % 2 === 0 ? 1 : -1));
    }
    g.rotateY(angles[a]);
    g.computeVertexNormals();
    parts.push(g);
  }
  const merged = mergeSimpleGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

function buildWildflowerTuftGeo(): THREE.BufferGeometry {
  // 3 delicate star-blossom heads clustered above meadow grass height
  const parts: THREE.BufferGeometry[] = [];
  const offsets = [
    { x: 0.0, y: 0.62, z: 0.0, r: 0.17 },
    { x: -0.24, y: 0.50, z: 0.16, r: 0.14 },
    { x: 0.22, y: 0.54, z: -0.18, r: 0.13 },
  ];
  for (const o of offsets) {
    const blossom = new THREE.OctahedronGeometry(o.r, 0);
    blossom.scale(1.1, 0.42, 1.1);
    blossom.translate(o.x, o.y, o.z);
    parts.push(blossom);

    const stem = new THREE.PlaneGeometry(0.04, o.y);
    stem.translate(o.x, o.y * 0.5, o.z);
    parts.push(stem);
  }
  const merged = mergeSimpleGeometries(parts);
  parts.forEach((p) => p.dispose());
  return merged;
}

const WATER_VERT = /* glsl */ `
  uniform float uTime;
  varying vec3 vWorldPos;
  varying float vWaveHeight;

  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    float w1 = sin(wp.x * 0.18 + uTime * 1.15) * 0.085;
    float w2 = cos(wp.z * 0.23 - uTime * 0.92 + wp.x * 0.09) * 0.065;
    float w3 = sin((wp.x * 0.42 - wp.z * 0.37) + uTime * 1.65) * 0.032;
    float waveY = w1 + w2 + w3;
    wp.y += waveY;
    vWorldPos = wp.xyz;
    vWaveHeight = waveY;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const WATER_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uDeepColor;
  uniform vec3 uShallowColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uSkyTopColor;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform float uNightFactor;
  uniform float uFogDensity;
  varying vec3 vWorldPos;
  varying float vWaveHeight;

  // Analytic dual-frequency wave normal perturbation for crisp specular glints & reflections
  vec3 computeWaterNormal(vec2 p, float t) {
    float dx = 0.0;
    float dz = 0.0;

    // Swell layer
    float a1 = p.x * 0.21 + p.y * 0.12 + t * 1.25;
    dx += cos(a1) * 0.048;
    dz += cos(a1) * 0.028;

    float a2 = -p.x * 0.15 + p.y * 0.29 - t * 1.05;
    dx += cos(a2) * -0.036;
    dz += cos(a2) * 0.068;

    // Fine shimmering capillary ripples
    float b1 = p.x * 0.78 - p.y * 0.56 + t * 2.15;
    dx += cos(b1) * 0.042;
    dz += cos(b1) * -0.030;

    float b2 = p.x * 1.15 + p.y * 1.32 - t * 2.85;
    dx += cos(b2) * 0.032;
    dz += cos(b2) * 0.036;

    return normalize(vec3(-dx, 1.0, -dz));
  }

  void main() {
    vec3 N = computeWaterNormal(vWorldPos.xz, uTime);
    vec3 toCam = cameraPosition - vWorldPos;
    float dist = length(toCam);
    vec3 V = toCam / max(dist, 0.001);
    vec3 L = normalize(uSunDir);

    // Schlick Fresnel sky-reflection at grazing first-person viewing angles
    float NdotV = max(dot(N, V), 0.0);
    float fresnel = 0.04 + 0.96 * pow(1.0 - NdotV, 4.0);

    // Reflected sky gradient (horizon sunset glow -> upper sky zenith / starry aurora tint)
    vec3 R = reflect(-V, N);
    float skyElev = clamp(R.y, 0.0, 1.0);
    vec3 skyReflect = mix(uHorizonColor, uSkyTopColor, pow(skyElev, 0.55));

    // Faint aurora shimmer reflected across Mirror Lake at twilight/night
    float auroraBand = sin(R.x * 6.5 + uTime * 0.35) * cos(R.z * 4.5 - uTime * 0.25);
    skyReflect += mix(vec3(0.28, 0.92, 0.78), vec3(0.95, 0.52, 0.78), 0.5 + 0.5 * auroraBand)
      * uNightFactor * smoothstep(0.05, 0.45, skyElev) * (0.14 + 0.12 * max(0.0, auroraBand));

    // Deep vs shallow translucent water tint
    vec3 waterBody = mix(uDeepColor, uShallowColor, clamp(0.45 + vWaveHeight * 1.8, 0.0, 1.0));
    vec3 col = mix(waterBody, skyReflect, clamp(fresnel * 0.88, 0.0, 0.92));

    // Glittering sun/moon specular reflection path dancing across ripples
    vec3 H = normalize(L + V);
    float NdotH = max(dot(N, H), 0.0);
    float sunGlintTight = pow(NdotH, 320.0) * 1.85;
    float sunGlintBroad = pow(NdotH, 28.0) * 0.26;
    col += uSunColor * (sunGlintTight + sunGlintBroad) * mix(1.0, 0.78, uNightFactor);

    // Subtle crest foam sparkle
    float crest = smoothstep(0.11, 0.18, vWaveHeight + abs(N.x) * 0.05);
    col = mix(col, mix(uHorizonColor, vec3(0.95, 0.98, 1.0), 0.5), crest * 0.16);

    // Seamless atmospheric fog blend matching scene.fog.density
    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
    col = mix(col, uHorizonColor, clamp(fogFactor, 0.0, 1.0));

    float alpha = mix(0.76, 0.97, clamp(fresnel * 0.95 + fogFactor * 0.35, 0.0, 1.0));
    gl_FragColor = vec4(col, alpha);
  }
`;

const ALPINE_VERT = /* glsl */ `
  varying vec3 vLocalPos;
  varying vec3 vNormalDir;
  varying float vElevNorm;
  uniform float uMaxHeight;
  void main() {
    vLocalPos = position;
    vNormalDir = normalize(normal);
    vElevNorm = clamp((position.y + 45.0) / max(uMaxHeight, 1.0), 0.0, 1.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const ALPINE_FRAG = /* glsl */ `
  uniform vec3 uHorizonColor;
  uniform vec3 uRockColor;
  uniform vec3 uSnowColor;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform float uHazeStrength;
  uniform float uNightFactor;
  varying vec3 vLocalPos;
  varying vec3 vNormalDir;
  varying float vElevNorm;

  void main() {
    vec3 N = normalize(vNormalDir);
    vec3 L = normalize(uSunDir);
    float ndl = max(dot(N, L), 0.0);

    // Realistic slope- & elevation-gated alpine snow caps
    float ridgeNoise = sin(vLocalPos.x * 0.015 + vLocalPos.z * 0.012) * 0.08;
    float snowLine = smoothstep(0.50 + ridgeNoise, 0.72 + ridgeNoise, vElevNorm);
    float steepRock = smoothstep(0.32, 0.72, abs(N.y));
    float snowAmt = clamp(snowLine * (0.45 + 0.55 * steepRock) + smoothstep(0.84, 0.95, vElevNorm) * 0.45, 0.0, 1.0);

    vec3 baseCol = mix(uRockColor, uSnowColor, snowAmt);
    vec3 lit = baseCol * (mix(0.46, 0.30, uNightFactor) + ndl * mix(0.75, 0.38, uNightFactor));
    lit += uSunColor * pow(ndl, 3.0) * snowAmt * mix(0.32, 0.14, uNightFactor);

    // Ethereal valley mist blends mountain base softly into horizon sky!
    float valleyMist = pow(1.0 - vElevNorm, 1.9);
    float finalHaze = clamp(uHazeStrength + valleyMist * 0.85, 0.0, 0.94);
    vec3 col = mix(lit, uHorizonColor, finalHaze);

    gl_FragColor = vec4(col, 1.0);
  }
`;

const GRASS_VERT = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vTint;
  varying float vDist;

  void main() {
    vUv = uv;
    vec3 localPos = position;

    #ifdef USE_INSTANCING
      vec4 instOrigin = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      float swayPhase = instOrigin.x * 0.17 + instOrigin.z * 0.21;
      float sway = (sin(uTime * 1.65 + swayPhase) * 0.11 + sin(uTime * 2.9 + swayPhase * 1.7) * 0.04) * uv.y * uv.y;
      localPos.x += sway;
      localPos.z += sway * 0.45;
      vec4 wp = modelMatrix * instanceMatrix * vec4(localPos, 1.0);
    #else
      vec4 wp = modelMatrix * vec4(localPos, 1.0);
    #endif

    #ifdef USE_INSTANCING_COLOR
      vTint = instanceColor;
    #else
      vTint = vec3(0.42, 0.68, 0.36);
    #endif

    vDist = distance(cameraPosition, wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const GRASS_FRAG = /* glsl */ `
  uniform vec3 uHorizonColor;
  uniform vec3 uSunColor;
  uniform float uFogDensity;
  uniform float uNightFactor;
  uniform float uGlowBoost;
  varying vec2 vUv;
  varying vec3 vTint;
  varying float vDist;

  void main() {
    // Root ambient occlusion -> sunlit/luminous tip
    float ao = mix(0.42, 1.18, smoothstep(0.0, 0.92, vUv.y));
    vec3 col = vTint * ao;
    col += uSunColor * smoothstep(0.5, 1.0, vUv.y) * mix(0.18, 0.04, uNightFactor);
    col *= mix(1.0, 0.56 + uGlowBoost, uNightFactor);

    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * vDist * vDist);
    col = mix(col, uHorizonColor, clamp(fogFactor, 0.0, 1.0));
    gl_FragColor = vec4(col, 1.0);
  }
`;

const WATERFALL_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const WATERFALL_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColor;
  uniform vec3 uHorizonColor;
  varying vec2 vUv;

  void main() {
    float streamA = sin(vUv.x * 18.0) * 0.5 + 0.5;
    float flow = fract(vUv.y * 3.5 + uTime * 0.55);
    float streak = smoothstep(0.0, 0.4, sin((vUv.y * 16.0 + uTime * 4.2) + streamA * 3.0) * 0.5 + 0.5);
    float edgeFade = smoothstep(0.0, 0.25, vUv.x) * (1.0 - smoothstep(0.75, 1.0, vUv.x));
    float bottomMist = smoothstep(0.0, 0.42, vUv.y);
    float topSoft = 1.0 - smoothstep(0.92, 1.0, vUv.y);

    vec3 col = mix(uHorizonColor, uColor * (0.85 + 0.45 * streak + 0.15 * flow), bottomMist);
    float alpha = edgeFade * bottomMist * topSoft * (0.48 + 0.28 * streak);
    gl_FragColor = vec4(col, alpha);
  }
`;

interface FloatingIslandEntry {
  group: THREE.Group;
  baseY: number;
  phase: number;
  ring?: THREE.Object3D;
}

interface TerrainChunk {
  key: string;
  cx: number;
  cz: number;
  group: THREE.Group;
  dispose: () => void;
}

export class StreamingWorld3D {
  public readonly root = new THREE.Group();
  private readonly sceneRef: THREE.Scene;
  private cachedSunLight: THREE.DirectionalLight | null = null;
  private readonly chunks = new Map<string, TerrainChunk>();
  private readonly terrainMat: THREE.MeshStandardMaterial;
  private readonly pineTrunkGeo: THREE.BufferGeometry;
  private readonly sakuraTrunkGeo: THREE.BufferGeometry;
  private readonly trunkMat: THREE.MeshStandardMaterial;
  private readonly pineCanopyGeo: THREE.BufferGeometry;
  private readonly crownGeo: THREE.BufferGeometry;
  private readonly rockGeo: THREE.BufferGeometry;
  private readonly crystalGeo: THREE.OctahedronGeometry;
  private readonly grassGeo: THREE.BufferGeometry;
  private readonly flowerGeo: THREE.BufferGeometry;
  private readonly pineMat: THREE.MeshStandardMaterial;
  private readonly sakuraMat: THREE.MeshStandardMaterial;
  private readonly rockMat: THREE.MeshStandardMaterial;
  private readonly crystalMat: THREE.MeshStandardMaterial;
  private readonly emberCrystalMat: THREE.MeshStandardMaterial;
  private readonly grassMat: THREE.ShaderMaterial;
  private readonly flowerMat: THREE.ShaderMaterial;
  private readonly waterMesh: THREE.Mesh;
  private readonly waterMat: THREE.ShaderMaterial;
  private readonly horizonGroup = new THREE.Group();
  private readonly alpineNearMat: THREE.ShaderMaterial;
  private readonly alpineFarMat: THREE.ShaderMaterial;
  private readonly floatingIslands: FloatingIslandEntry[] = [];
  private readonly waterfallMats: THREE.ShaderMaterial[] = [];
  private readonly skyTopScratch = new THREE.Color('#1353a8');
  private readonly sunDirScratch = new THREE.Vector3(0.4, 0.35, -0.84).normalize();
  private readonly nightSkyTop = new THREE.Color('#091331');
  private readonly daySkyTop = new THREE.Color('#1d65bc');
  private lastCenterKey = '';

  constructor(scene: THREE.Scene) {
    this.sceneRef = scene;
    const { map: groundTex, bumpMap: groundBump, roughnessMap: groundRough } =
      createNaturalGroundTextures();

    this.terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: groundTex,
      bumpMap: groundBump,
      bumpScale: 0.14,
      roughnessMap: groundRough,
      roughness: 0.94,
      metalness: 0.03,
    });

    // Shared reusable high-craft geometries for crisp mobile InstancedMesh streaming
    this.pineTrunkGeo = new THREE.CylinderGeometry(0.16, 0.38, 4.0, 8);
    this.pineTrunkGeo.translate(0, 1.95, 0);
    this.sakuraTrunkGeo = buildSakuraTrunkGeo();
    this.trunkMat = new THREE.MeshStandardMaterial({
      color: '#4a3225',
      roughness: 0.96,
    });

    this.pineCanopyGeo = buildLayeredPineCanopyGeo();
    // Neutral-light base color so per-instance setColorAt hue variations shine cleanly
    this.pineMat = new THREE.MeshStandardMaterial({
      color: '#d8e8dc',
      roughness: 0.86,
      metalness: 0.02,
    });

    this.crownGeo = buildSakuraCrownGeo();
    this.sakuraMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#6e2048',
      emissiveIntensity: 0.16,
      roughness: 0.78,
    });

    this.rockGeo = buildBoulderGeo();
    this.rockMat = new THREE.MeshStandardMaterial({
      color: '#d8dde6',
      roughness: 0.92,
      metalness: 0.04,
    });

    this.crystalGeo = new THREE.OctahedronGeometry(1.0, 0);
    this.crystalGeo.scale(0.55, 2.25, 0.55);
    this.crystalGeo.translate(0, 1.5, 0);
    this.crystalMat = new THREE.MeshStandardMaterial({
      color: '#7dd3fc',
      emissive: '#0ea5e9',
      emissiveIntensity: 0.7,
      roughness: 0.18,
      metalness: 0.32,
    });

    this.emberCrystalMat = new THREE.MeshStandardMaterial({
      color: '#fb923c',
      emissive: '#ea580c',
      emissiveIntensity: 0.9,
      roughness: 0.32,
    });

    // Wind-animated instanced wild grass & luminous wildflower tufts
    this.grassGeo = buildGrassTuftGeo();
    this.grassMat = new THREE.ShaderMaterial({
      vertexShader: GRASS_VERT,
      fragmentShader: GRASS_FRAG,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uHorizonColor: { value: new THREE.Color('#1a2854') },
        uSunColor: { value: new THREE.Color('#ffd9a0') },
        uFogDensity: { value: 0.0033 },
        uNightFactor: { value: 0.5 },
        uGlowBoost: { value: 0.0 },
      },
    });

    this.flowerGeo = buildWildflowerTuftGeo();
    this.flowerMat = new THREE.ShaderMaterial({
      vertexShader: GRASS_VERT,
      fragmentShader: GRASS_FRAG,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uHorizonColor: { value: new THREE.Color('#1a2854') },
        uSunColor: { value: new THREE.Color('#fff0c8') },
        uFogDensity: { value: 0.0033 },
        uNightFactor: { value: 0.5 },
        uGlowBoost: { value: 0.42 }, // Soft magical night wildflower glow
      },
    });

    // Photorealistic Fresnel sky-reflecting water shader following player
    this.waterMat = new THREE.ShaderMaterial({
      vertexShader: WATER_VERT,
      fragmentShader: WATER_FRAG,
      transparent: true,
      uniforms: {
        uTime: { value: 0 },
        uDeepColor: { value: new THREE.Color('#0a2f52') },
        uShallowColor: { value: new THREE.Color('#247a9e') },
        uHorizonColor: { value: new THREE.Color('#24335c') },
        uSkyTopColor: { value: new THREE.Color('#0a1536') },
        uSunColor: { value: new THREE.Color('#ffe0b5') },
        uSunDir: { value: new THREE.Vector3(0.4, 0.32, -0.85).normalize() },
        uNightFactor: { value: 0.4 },
        uFogDensity: { value: 0.0033 },
      },
    });
    const waterGeo = new THREE.PlaneGeometry(540, 540, 72, 72);
    waterGeo.rotateX(-Math.PI / 2);
    this.waterMesh = new THREE.Mesh(waterGeo, this.waterMat);
    this.waterMesh.position.y = WATER_LEVEL;
    this.root.add(this.waterMesh);

    // Layered 360° snow-capped alpine mountain ridges (fog: false, blended in shader!)
    this.alpineNearMat = new THREE.ShaderMaterial({
      vertexShader: ALPINE_VERT,
      fragmentShader: ALPINE_FRAG,
      side: THREE.BackSide,
      fog: false,
      uniforms: {
        uHorizonColor: { value: new THREE.Color('#1c2748') },
        uRockColor: { value: new THREE.Color('#2c3a54') },
        uSnowColor: { value: new THREE.Color('#cbd8ec') },
        uSunColor: { value: new THREE.Color('#ffd3a8') },
        uSunDir: { value: new THREE.Vector3(0.4, 0.35, -0.84).normalize() },
        uHazeStrength: { value: 0.28 },
        uNightFactor: { value: 0.4 },
        uMaxHeight: { value: 230 },
      },
    });

    this.alpineFarMat = new THREE.ShaderMaterial({
      vertexShader: ALPINE_VERT,
      fragmentShader: ALPINE_FRAG,
      side: THREE.BackSide,
      fog: false,
      uniforms: {
        uHorizonColor: { value: new THREE.Color('#1c2748') },
        uRockColor: { value: new THREE.Color('#26324d') },
        uSnowColor: { value: new THREE.Color('#dbe8f8') },
        uSunColor: { value: new THREE.Color('#ffd3a8') },
        uSunDir: { value: new THREE.Vector3(0.4, 0.35, -0.84).normalize() },
        uHazeStrength: { value: 0.44 },
        uNightFactor: { value: 0.4 },
        uMaxHeight: { value: 360 },
      },
    });

    const buildAlpineRing = (
      radius: number,
      heightBase: number,
      amp: number,
      phase: number,
      segs: number,
      mat: THREE.ShaderMaterial
    ) => {
      const geo = new THREE.CylinderGeometry(radius, radius + 140, 320, segs, 6, true);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const yRaw = pos.getY(i);
        const yNorm = (yRaw + 160) / 320; // 0 = base, 1 = ridge crest
        const ang = Math.atan2(pos.getZ(i), pos.getX(i));

        // Sharp ridged harmonic peaks resembling real alpine ranges
        const r1 = 1.0 - Math.abs(Math.sin(ang * 4.0 + phase));
        const r2 = 1.0 - Math.abs(Math.cos(ang * 9.0 + phase * 1.7));
        const r3 = Math.sin(ang * 17.0 - phase * 0.8) * 0.5 + 0.5;
        const r4 = Math.cos(ang * 29.0 + phase * 2.3) * 0.5 + 0.5;
        const crestH = heightBase + (r1 * 0.52 + r2 * 0.28 + r3 * 0.13 + r4 * 0.07) * amp;

        const outY = -55 + yNorm * (crestH + 55);
        // Sculpt gentle slope flare down into the foothills
        const flare = 1.0 + (1.0 - yNorm) * 0.08 + Math.sin(ang * 11.0 + phase) * 0.025 * (1.0 - yNorm);
        pos.setXYZ(i, pos.getX(i) * flare, outY, pos.getZ(i) * flare);
      }
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      return mesh;
    };

    this.horizonGroup.add(buildAlpineRing(1560, 75, 165, 0.4, 144, this.alpineNearMat));
    this.horizonGroup.add(buildAlpineRing(1750, 125, 255, 1.9, 160, this.alpineFarMat));

    // 3 Distant Monumental Floating Celestial Star-Islands (~1,100m out in the sky!)

    const islandSpecs = [
      {
        x: -360,
        y: 235,
        z: -1040,
        scale: 1.18,
        topColor: '#365864',
        rockColor: '#2c334a',
        ringColor: '#f4d37d',
        fallColor: '#8be8ff',
        phase: 0.0,
      },
      {
        x: 920,
        y: 268,
        z: -620,
        scale: 0.96,
        topColor: '#6d4a66',
        rockColor: '#312b42',
        ringColor: '#ffb7d5',
        fallColor: '#ffcee8',
        phase: 2.1,
      },
      {
        x: -870,
        y: 210,
        z: 670,
        scale: 1.05,
        topColor: '#2a556e',
        rockColor: '#202b47',
        ringColor: '#7dd3fc',
        fallColor: '#7ae8ff',
        phase: 4.2,
      },
    ];

    for (const spec of islandSpecs) {
      const ig = new THREE.Group();
      ig.position.set(spec.x, spec.y, spec.z);

      const underMat = new THREE.MeshStandardMaterial({
        color: spec.rockColor,
        roughness: 0.88,
        fog: false,
      });
      const topMat = new THREE.MeshStandardMaterial({
        color: spec.topColor,
        emissive: spec.topColor,
        emissiveIntensity: 0.14,
        roughness: 0.8,
        fog: false,
      });
      const spireMat = new THREE.MeshStandardMaterial({
        color: '#e5e7eb',
        emissive: spec.ringColor,
        emissiveIntensity: 0.35,
        roughness: 0.35,
        metalness: 0.5,
        fog: false,
      });

      // Jagged inverted floating bedrock cone
      const hullGeo = new THREE.ConeGeometry(78 * spec.scale, 130 * spec.scale, 9);
      hullGeo.rotateX(Math.PI);
      const hullPos = hullGeo.attributes.position;
      for (let i = 0; i < hullPos.count; i++) {
        const y = hullPos.getY(i);
        const x = hullPos.getX(i);
        const z = hullPos.getZ(i);
        const crag = 0.85 + 0.25 * Math.sin(x * 0.08 + z * 0.07);
        hullPos.setXYZ(i, x * crag, y + (y < -40 ? -15 * Math.abs(Math.sin(x)) : 0), z * crag);
      }
      hullGeo.computeVertexNormals();
      const hull = new THREE.Mesh(hullGeo, underMat);
      hull.position.y = -60 * spec.scale;
      ig.add(hull);

      // Terraced upper meadow/sanctuary plateau
      const capGeo = new THREE.CylinderGeometry(74 * spec.scale, 82 * spec.scale, 16 * spec.scale, 10);
      const cap = new THREE.Mesh(capGeo, topMat);
      cap.position.y = 6 * spec.scale;
      ig.add(cap);

      // Distant glowing citadel spire crowning the star-island
      const spire = new THREE.Mesh(
        new THREE.ConeGeometry(13 * spec.scale, 76 * spec.scale, 6),
        spireMat
      );
      spire.position.y = 50 * spec.scale;
      ig.add(spire);

      // Orbiting tilted celestial halo ring
      const ringGeo = new THREE.TorusGeometry(98 * spec.scale, 1.8 * spec.scale, 6, 48);
      const ringMat = new THREE.MeshBasicMaterial({
        color: spec.ringColor,
        transparent: true,
        opacity: 0.72,
        fog: false,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI * 0.42;
      ring.rotation.z = spec.phase * 0.25;
      ring.position.y = 14 * spec.scale;
      ig.add(ring);

      // Cascading luminous star-waterfall ribbon falling downward into mist
      const wfMat = new THREE.ShaderMaterial({
        vertexShader: WATERFALL_VERT,
        fragmentShader: WATERFALL_FRAG,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        fog: false,
        uniforms: {
          uTime: { value: 0 },
          uColor: { value: new THREE.Color(spec.fallColor) },
          uHorizonColor: { value: new THREE.Color('#283b6e') },
        },
      });
      this.waterfallMats.push(wfMat);
      const fallGeo = new THREE.PlaneGeometry(18 * spec.scale, 250 * spec.scale);
      const fallA = new THREE.Mesh(fallGeo, wfMat);
      fallA.position.set(16 * spec.scale, -120 * spec.scale, 58 * spec.scale);
      fallA.lookAt(0, -120 * spec.scale, 0);
      ig.add(fallA);

      // Two smaller orbiting rock satellites
      for (let s = 0; s < 2; s++) {
        const sat = new THREE.Mesh(
          new THREE.DodecahedronGeometry(14 * spec.scale, 0),
          underMat
        );
        const ang = spec.phase + s * 2.6;
        sat.position.set(Math.cos(ang) * 112 * spec.scale, -18 * spec.scale + s * 28, Math.sin(ang) * 86 * spec.scale);
        ig.add(sat);
      }

      this.horizonGroup.add(ig);
      this.floatingIslands.push({ group: ig, baseY: spec.y, phase: spec.phase, ring });
    }

    this.root.add(this.horizonGroup);
    scene.add(this.root);
  }

  public update(playerX: number, playerZ: number, elapsed: number, isNight: boolean): void {
    const fog = this.sceneRef.fog as THREE.FogExp2 | null;
    const nightAmt = isNight ? 1.0 : 0.0;

    // Cache directional sun/moon light direction without allocations
    if (!this.cachedSunLight) {
      for (let i = 0; i < this.sceneRef.children.length; i++) {
        const child = this.sceneRef.children[i];
        if ((child as THREE.DirectionalLight).isDirectionalLight) {
          this.cachedSunLight = child as THREE.DirectionalLight;
          break;
        }
      }
    }
    if (this.cachedSunLight) {
      this.sunDirScratch
        .copy(this.cachedSunLight.position)
        .sub(this.cachedSunLight.target.position)
        .normalize();
      this.waterMat.uniforms.uSunColor.value.copy(this.cachedSunLight.color);
      this.alpineNearMat.uniforms.uSunColor.value.copy(this.cachedSunLight.color);
      this.alpineFarMat.uniforms.uSunColor.value.copy(this.cachedSunLight.color);
      this.grassMat.uniforms.uSunColor.value.copy(this.cachedSunLight.color);
    } else {
      this.waterMat.uniforms.uSunColor.value.set(isNight ? '#a5d8ff' : '#ffd8a8');
    }

    if (fog) {
      this.waterMat.uniforms.uHorizonColor.value.copy(fog.color);
      this.waterMat.uniforms.uFogDensity.value = fog.density;
      this.alpineNearMat.uniforms.uHorizonColor.value.copy(fog.color);
      this.alpineFarMat.uniforms.uHorizonColor.value.copy(fog.color);
      this.grassMat.uniforms.uHorizonColor.value.copy(fog.color);
      this.grassMat.uniforms.uFogDensity.value = fog.density;
      this.flowerMat.uniforms.uHorizonColor.value.copy(fog.color);
      this.flowerMat.uniforms.uFogDensity.value = fog.density;
      for (let i = 0; i < this.waterfallMats.length; i++) {
        this.waterfallMats[i].uniforms.uHorizonColor.value.copy(fog.color);
      }
    }

    this.skyTopScratch.copy(isNight ? this.nightSkyTop : this.daySkyTop);
    this.waterMat.uniforms.uTime.value = elapsed;
    this.waterMat.uniforms.uSkyTopColor.value.copy(this.skyTopScratch);
    this.waterMat.uniforms.uSunDir.value.copy(this.sunDirScratch);
    this.waterMat.uniforms.uNightFactor.value = nightAmt;

    this.alpineNearMat.uniforms.uSunDir.value.copy(this.sunDirScratch);
    this.alpineFarMat.uniforms.uSunDir.value.copy(this.sunDirScratch);
    this.alpineNearMat.uniforms.uNightFactor.value = nightAmt;
    this.alpineFarMat.uniforms.uNightFactor.value = nightAmt;

    this.grassMat.uniforms.uTime.value = elapsed;
    this.grassMat.uniforms.uNightFactor.value = nightAmt;
    this.flowerMat.uniforms.uTime.value = elapsed;
    this.flowerMat.uniforms.uNightFactor.value = nightAmt;
    this.sakuraMat.emissiveIntensity = isNight ? 0.30 : 0.14;
    for (let i = 0; i < this.waterfallMats.length; i++) {
      this.waterfallMats[i].uniforms.uTime.value = elapsed;
    }

    this.waterMesh.position.set(
      Math.round(playerX / 16) * 16,
      WATER_LEVEL,
      Math.round(playerZ / 16) * 16
    );
    this.horizonGroup.position.set(playerX, 0, playerZ);

    // Gentle levitation & ring rotation on the 3 distant floating Celestial Star-Islands
    for (let i = 0; i < this.floatingIslands.length; i++) {
      const fi = this.floatingIslands[i];
      fi.group.position.y = fi.baseY + Math.sin(elapsed * 0.22 + fi.phase) * 9.0;
      if (fi.ring) {
        fi.ring.rotation.z = fi.phase * 0.25 + elapsed * 0.045;
      }
    }

    const ccx = Math.floor(playerX / CHUNK_SIZE);
    const ccz = Math.floor(playerZ / CHUNK_SIZE);
    const centerKey = `${ccx},${ccz}`;
    if (centerKey === this.lastCenterKey) return;
    this.lastCenterKey = centerKey;

    const radius = 2; // 5x5 = 25 chunks = 320m x 320m detailed active real terrain around player
    const keep = new Set<string>();

    for (let dz = -radius; dz <= radius; dz++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const cx = ccx + dx;
        const cz = ccz + dz;
        const key = `${cx},${cz}`;
        keep.add(key);
        if (!this.chunks.has(key)) {
          const chunk = this.buildChunk(cx, cz);
          this.chunks.set(key, chunk);
          this.root.add(chunk.group);
        }
      }
    }

    for (const [key, chunk] of this.chunks.entries()) {
      if (!keep.has(key)) {
        this.root.remove(chunk.group);
        chunk.dispose();
        this.chunks.delete(key);
      }
    }
  }

  private buildChunk(cx: number, cz: number): TerrainChunk {
    const group = new THREE.Group();
    const disposables: THREE.BufferGeometry[] = [];

    const segs = 24;
    const geo = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, segs, segs);
    geo.rotateX(-Math.PI / 2);

    const baseX = (cx + 0.5) * CHUNK_SIZE;
    const baseZ = (cz + 0.5) * CHUNK_SIZE;
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const tmpColor = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const wx = baseX + pos.getX(i);
      const wz = baseZ + pos.getZ(i);
      const h = getTerrainHeight(wx, wz);
      pos.setY(i, h);
    }
    geo.computeVertexNormals();

    const norm = geo.attributes.normal;
    for (let i = 0; i < pos.count; i++) {
      const wx = baseX + pos.getX(i);
      const wz = baseZ + pos.getZ(i);
      const h = pos.getY(i);
      const slopeY = norm.getY(i);
      sampleTerrainColor(wx, wz, h, slopeY, tmpColor);
      colors[i * 3] = tmpColor.r;
      colors[i * 3 + 1] = tmpColor.g;
      colors[i * 3 + 2] = tmpColor.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    disposables.push(geo);

    const terrainMesh = new THREE.Mesh(geo, this.terrainMat);
    terrainMesh.position.set(baseX, 0, baseZ);
    group.add(terrainMesh);

    const pineMatrices: THREE.Matrix4[] = [];
    const pineColors: THREE.Color[] = [];
    const sakuraMatrices: THREE.Matrix4[] = [];
    const sakuraColors: THREE.Color[] = [];
    const rockMatrices: THREE.Matrix4[] = [];
    const rockColors: THREE.Color[] = [];
    const crystalMatrices: THREE.Matrix4[] = [];
    const emberMatrices: THREE.Matrix4[] = [];
    const grassMatrices: THREE.Matrix4[] = [];
    const grassColors: THREE.Color[] = [];
    const flowerMatrices: THREE.Matrix4[] = [];
    const flowerColors: THREE.Color[] = [];

    const dummy = new THREE.Object3D();

    // Scatter layered 3D forests, sakura groves, boulders & glowing crystal formations
    const propCount = 28;
    for (let i = 0; i < propCount; i++) {
      const rx = hash2D(cx * 37 + i * 13, cz * 29 + 5);
      const rz = hash2D(cx * 19 + 7, cz * 41 + i * 17);
      const wx = cx * CHUNK_SIZE + rx * CHUNK_SIZE;
      const wz = cz * CHUNK_SIZE + rz * CHUNK_SIZE;

      // Keep starter sanctuary plaza & Mirror Lake vista corridor clean
      if (Math.hypot(wx, wz) < 22) continue;
      if (Math.abs(wx - 10) < 20 && wz < 4 && wz > -85) continue;
      if (isInsideMonumentClearance(wx, wz)) continue;

      const wy = getTerrainHeight(wx, wz);
      if (wy < WATER_LEVEL + 0.65) continue;

      const normal = getTerrainNormal(wx, wz);
      const biome = getBiomeAt3D(wx, wz);
      const scale = 0.78 + hash2D(i * 7 + cx, cz * 11) * 0.76;
      const rotY = rx * Math.PI * 2;
      const hueVar = hash2D(cx * 13 + i * 5, cz * 31 + 3);
      const tiltX = (hash2D(i * 3 + cx, cz * 23) - 0.5) * 0.08;
      const tiltZ = (hash2D(i * 11 + cx, cz * 17) - 0.5) * 0.08;

      dummy.position.set(wx, wy - 0.16, wz);
      dummy.rotation.set(tiltX, rotY, tiltZ);

      if (normal.y < 0.8 || i % 6 === 0) {
        dummy.scale.set(scale * 1.15, scale * (0.72 + hueVar * 0.25), scale * 1.1);
        dummy.updateMatrix();
        rockMatrices.push(dummy.matrix.clone());
        const rCol = new THREE.Color();
        if (biome === 'ember') rCol.setRGB(0.28 + hueVar * 0.1, 0.24 + hueVar * 0.06, 0.26 + hueVar * 0.06);
        else if (biome === 'crystal') rCol.setRGB(0.36 + hueVar * 0.12, 0.44 + hueVar * 0.12, 0.58 + hueVar * 0.14);
        else if (biome === 'sakura') rCol.setRGB(0.50 + hueVar * 0.12, 0.46 + hueVar * 0.1, 0.49 + hueVar * 0.1);
        else rCol.setRGB(0.38 + hueVar * 0.14, 0.41 + hueVar * 0.13, 0.44 + hueVar * 0.12);
        rockColors.push(rCol);
      } else if (biome === 'sakura') {
        dummy.scale.setScalar(scale * 1.06);
        dummy.updateMatrix();
        sakuraMatrices.push(dummy.matrix.clone());
        sakuraColors.push(
          new THREE.Color().setHSL(0.92 + (hueVar - 0.5) * 0.06, 0.62 + hueVar * 0.2, 0.78 + hueVar * 0.14)
        );
      } else if (biome === 'crystal') {
        dummy.scale.setScalar(scale * 1.15);
        dummy.updateMatrix();
        if (i % 3 === 0) {
          pineMatrices.push(dummy.matrix.clone());
          pineColors.push(new THREE.Color().setHSL(0.46 + hueVar * 0.08, 0.42, 0.26 + hueVar * 0.14));
        } else {
          crystalMatrices.push(dummy.matrix.clone());
        }
      } else if (biome === 'ember') {
        dummy.scale.setScalar(scale * 1.25);
        dummy.updateMatrix();
        if (i % 2 === 0) {
          emberMatrices.push(dummy.matrix.clone());
        } else {
          rockMatrices.push(dummy.matrix.clone());
          rockColors.push(new THREE.Color().setRGB(0.24 + hueVar * 0.08, 0.21 + hueVar * 0.06, 0.23 + hueVar * 0.06));
        }
      } else {
        dummy.scale.setScalar(scale * 1.1);
        dummy.updateMatrix();
        if (i === 5 || i === 19) {
          sakuraMatrices.push(dummy.matrix.clone());
          sakuraColors.push(
            new THREE.Color().setHSL(0.93 + (hueVar - 0.5) * 0.05, 0.68, 0.80 + hueVar * 0.12)
          );
        } else {
          pineMatrices.push(dummy.matrix.clone());
          pineColors.push(
            new THREE.Color().setHSL(0.37 + (hueVar - 0.5) * 0.08, 0.44 + hueVar * 0.16, 0.20 + hueVar * 0.14)
          );
        }
      }
    }

    // Scatter lush wind-swaying wild grass & luminous wildflower tufts across meadows!
    const grassCount = 72;
    for (let i = 0; i < grassCount; i++) {
      const rx = hash2D(cx * 53 + i * 23, cz * 43 + 11);
      const rz = hash2D(cx * 29 + 19, cz * 61 + i * 31);
      const wx = cx * CHUNK_SIZE + rx * CHUNK_SIZE;
      const wz = cz * CHUNK_SIZE + rz * CHUNK_SIZE;

      if (Math.hypot(wx, wz) < 8.5) continue;
      if (isInsideMonumentClearance(wx, wz)) continue;

      const wy = getTerrainHeight(wx, wz);
      if (wy < WATER_LEVEL + 0.35 || wy > 34) continue;

      const biome = getBiomeAt3D(wx, wz);
      if (biome === 'ember') continue;

      const normal = getTerrainNormal(wx, wz);
      if (normal.y < 0.82) continue;

      const vHash = hash2D(i * 19 + cx, cz * 7);
      const gScale = 0.72 + vHash * 0.75;
      dummy.position.set(wx, wy - 0.06, wz);
      dummy.rotation.set(0, rx * Math.PI * 2, 0);
      dummy.scale.set(gScale, gScale * (0.85 + rz * 0.55), gScale);
      dummy.updateMatrix();
      grassMatrices.push(dummy.matrix.clone());

      const gCol = new THREE.Color();
      if (biome === 'sakura') gCol.setHSL(0.24 + vHash * 0.08, 0.36, 0.36 + vHash * 0.16);
      else if (biome === 'crystal') gCol.setHSL(0.47 + vHash * 0.06, 0.42, 0.38 + vHash * 0.15);
      else gCol.setHSL(0.27 + (vHash - 0.5) * 0.08, 0.48, 0.32 + vHash * 0.18);
      grassColors.push(gCol);

      // Every ~4th tuft sprouts delicate luminous meadow wildflowers!
      if (i % 4 === 0) {
        dummy.scale.setScalar(0.85 + vHash * 0.45);
        dummy.updateMatrix();
        flowerMatrices.push(dummy.matrix.clone());
        const fCol = new THREE.Color();
        if (biome === 'sakura') {
          fCol.set(vHash > 0.45 ? '#fbcfe8' : '#fef3c7');
        } else if (biome === 'crystal') {
          fCol.set(vHash > 0.45 ? '#bae6fd' : '#c4b5fd');
        } else {
          fCol.set(vHash > 0.65 ? '#fde68a' : vHash > 0.32 ? '#e0f2fe' : '#f9a8d4');
        }
        flowerColors.push(fCol);
      }
    }

    const addInstanced = (
      baseGeo: THREE.BufferGeometry,
      mat: THREE.Material,
      mats: THREE.Matrix4[],
      cols?: THREE.Color[]
    ) => {
      if (mats.length === 0) return;
      const mesh = new THREE.InstancedMesh(baseGeo, mat, mats.length);
      for (let idx = 0; idx < mats.length; idx++) {
        mesh.setMatrixAt(idx, mats[idx]);
        if (cols && cols[idx]) {
          mesh.setColorAt(idx, cols[idx]);
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (cols && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      group.add(mesh);
    };

    if (pineMatrices.length > 0) {
      addInstanced(this.pineTrunkGeo, this.trunkMat, pineMatrices);
      addInstanced(this.pineCanopyGeo, this.pineMat, pineMatrices, pineColors);
    }
    if (sakuraMatrices.length > 0) {
      addInstanced(this.sakuraTrunkGeo, this.trunkMat, sakuraMatrices);
      addInstanced(this.crownGeo, this.sakuraMat, sakuraMatrices, sakuraColors);
    }
    addInstanced(this.rockGeo, this.rockMat, rockMatrices, rockColors);
    addInstanced(this.crystalGeo, this.crystalMat, crystalMatrices);
    addInstanced(this.crystalGeo, this.emberCrystalMat, emberMatrices);
    addInstanced(this.grassGeo, this.grassMat, grassMatrices, grassColors);
    addInstanced(this.flowerGeo, this.flowerMat, flowerMatrices, flowerColors);

    return {
      key: `${cx},${cz}`,
      cx,
      cz,
      group,
      dispose: () => {
        disposables.forEach((g) => g.dispose());
      },
    };
  }
}
