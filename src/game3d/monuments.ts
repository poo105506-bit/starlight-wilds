import * as THREE from 'three';
import { getTerrainHeight, WATER_LEVEL } from './worldMath';

const BEAM_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying float vWorldDist;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDist = distance(cameraPosition, wp.xyz);
    vec4 mvPos = viewMatrix * wp;
    vViewPos = -mvPos.xyz;
    vNormalView = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const BEAM_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  uniform float uOpacity;
  uniform float uSwirlSpeed;
  uniform float uIsVortex;
  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;
  varying float vWorldDist;

  void main() {
    vec3 V = normalize(vViewPos);
    // Soft cylindrical edge falloff so beam never shows hard mesh silhouettes
    float edgeSoft = pow(abs(dot(normalize(vNormalView), V)), 1.65);

    // Rising energy wisps / vortex helical bands
    float angle = vUv.x * 6.28318;
    float spiral = sin(angle * (uIsVortex > 0.5 ? 4.0 : 2.0) - vUv.y * (uIsVortex > 0.5 ? 24.0 : 10.0) + uTime * uSwirlSpeed) * 0.5 + 0.5;
    float pulse = 0.78 + 0.22 * sin(uTime * 1.4 - vUv.y * 6.0);

    // Gentle fade at bottom base and vanish smoothly high in the clouds
    float vFade = smoothstep(0.0, 0.14, vUv.y) * (1.0 - smoothstep(0.32, 1.0, vUv.y));
    // Soft distance attenuation so distant beams don't pop at the clip plane
    float distFade = 1.0 - smoothstep(1400.0, 2950.0, vWorldDist);

    vec3 col = mix(uColorA, uColorB, clamp(vUv.y * 1.15 + spiral * 0.25, 0.0, 1.0));
    float energy = (0.45 + 0.55 * spiral) * pulse;
    if (uIsVortex > 0.5) {
      float coreBand = sin(angle * 7.0 + vUv.y * 32.0 - uTime * uSwirlSpeed * 1.6) * 0.5 + 0.5;
      energy = 0.35 + 0.65 * pow(spiral * 0.6 + coreBand * 0.4, 1.3);
    }

    float alpha = edgeSoft * vFade * energy * uOpacity * distFade;
    gl_FragColor = vec4(col * (1.0 + edgeSoft * 0.4), alpha);
  }
`;

function createSkyBeamMaterial(
  colorA: string,
  colorB: string,
  opacity: number,
  swirlSpeed = 1.4,
  isVortex = false
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: BEAM_VERT,
    fragmentShader: BEAM_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
      uOpacity: { value: opacity },
      uSwirlSpeed: { value: swirlSpeed },
      uIsVortex: { value: isVortex ? 1.0 : 0.0 },
    },
  });
}

function sampleFootprint(cx: number, cz: number, radius: number): { centerY: number; minY: number; maxY: number } {
  const centerY = getTerrainHeight(cx, cz);
  let minY = centerY;
  let maxY = centerY;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const h = getTerrainHeight(cx + Math.cos(a) * radius, cz + Math.sin(a) * radius);
    if (h < minY) minY = h;
    if (h > maxY) maxY = h;
  }
  return { centerY, minY, maxY };
}

interface SpinTarget {
  obj: THREE.Object3D;
  rx: number;
  ry: number;
  rz: number;
  baseX: number;
  baseY: number;
  baseZ: number;
}

interface PulseTarget {
  mat: THREE.MeshStandardMaterial;
  baseIntensity: number;
  amp: number;
  speed: number;
  phase: number;
}

interface FloatTarget {
  obj: THREE.Object3D;
  baseY: number;
  amp: number;
  speed: number;
  phase: number;
}

interface OrbitLantern {
  obj: THREE.Object3D;
  radius: number;
  baseY: number;
  angle0: number;
  orbitSpeed: number;
  bobPhase: number;
}

export class GrandMonuments3D {
  public readonly root = new THREE.Group();
  private readonly beamMaterials: THREE.ShaderMaterial[] = [];
  private readonly spinTargets: SpinTarget[] = [];
  private readonly pulseTargets: PulseTarget[] = [];
  private readonly floatTargets: FloatTarget[] = [];
  private readonly lanterns: OrbitLantern[] = [];

  constructor(scene: THREE.Scene) {
    this.buildLakeSanctuary();
    this.buildGrandCrimsonTorii();
    this.buildAetherCrystalCathedral();
    this.buildObsidianEclipseRing();
    scene.add(this.root);
  }

  private addSpin(obj: THREE.Object3D, rx: number, ry: number, rz: number): void {
    this.spinTargets.push({
      obj,
      rx,
      ry,
      rz,
      baseX: obj.rotation.x,
      baseY: obj.rotation.y,
      baseZ: obj.rotation.z,
    });
  }

  private addPulse(mat: THREE.MeshStandardMaterial, baseIntensity: number, amp: number, speed: number, phase = 0): void {
    this.pulseTargets.push({ mat, baseIntensity, amp, speed, phase });
  }

  private addFloat(obj: THREE.Object3D, amp: number, speed: number, phase = 0): void {
    this.floatTargets.push({ obj, baseY: obj.position.y, amp, speed, phase });
  }

  /**
   * 1. 翡翠星光幽谷 — 星穹水门神殿遗迹 (Celestial Starlight Arch & Lake Sanctuary)
   * Seated at (14, -92) across Mirror Lake — the iconic frame-1 vista from spawn (0, 0)!
   */
  private buildLakeSanctuary(): void {
    const cx = 14;
    const cz = -92;
    const { centerY, minY } = sampleFootprint(cx, cz, 16);
    const deckY = Math.max(centerY + 0.15, WATER_LEVEL + 0.95);
    const footBottomY = Math.min(minY, WATER_LEVEL) - 5.5;
    const foundationH = deckY - footBottomY;

    const group = new THREE.Group();
    group.position.set(cx, 0, cz);

    const marbleMat = new THREE.MeshStandardMaterial({
      color: '#edf2f7',
      roughness: 0.42,
      metalness: 0.08,
    });
    const warmStoneMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      roughness: 0.68,
      metalness: 0.05,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#f2c86c',
      emissive: '#9c6e18',
      emissiveIntensity: 0.25,
      roughness: 0.24,
      metalness: 0.88,
    });
    const lanternCoreMat = new THREE.MeshStandardMaterial({
      color: '#fef3c7',
      emissive: '#fbbf24',
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    const starCoreMat = new THREE.MeshStandardMaterial({
      color: '#e0f2fe',
      emissive: '#7dd3fc',
      emissiveIntensity: 1.6,
      roughness: 0.12,
      metalness: 0.25,
    });
    this.addPulse(lanternCoreMat, 1.45, 0.35, 1.8, 0.4);
    this.addPulse(starCoreMat, 1.55, 0.45, 1.5, 1.2);

    // Submerged stepped marble foundation descending deep below Mirror Lake bed
    const subBase = new THREE.Mesh(
      new THREE.CylinderGeometry(17.5, 19.8, foundationH, 24),
      warmStoneMat
    );
    subBase.position.y = footBottomY + foundationH * 0.5;
    group.add(subBase);

    const upperDeck = new THREE.Mesh(
      new THREE.CylinderGeometry(15.2, 16.5, 0.85, 24),
      marbleMat
    );
    upperDeck.position.y = deckY + 0.42;
    group.add(upperDeck);

    // Inlaid golden compass halo ring flush on the sanctuary marble floor
    const floorRing = new THREE.Mesh(new THREE.TorusGeometry(9.6, 0.24, 8, 48), goldMat);
    floorRing.rotation.x = Math.PI / 2;
    floorRing.position.y = deckY + 0.88;
    group.add(floorRing);

    // Front grand water-facing marble staircase plunging smoothly into Mirror Lake
    for (let s = 0; s < 6; s++) {
      const stepW = 10.5 + s * 0.9;
      const step = new THREE.Mesh(
        new THREE.BoxGeometry(stepW, 0.46, 2.2),
        s % 2 === 0 ? marbleMat : warmStoneMat
      );
      step.position.set(0, deckY + 0.62 - s * 0.34, 13.8 + s * 1.45);
      group.add(step);
    }

    // Twin towering 24m fluted white-marble & gilded main archway pillars (18m clear span!)
    const pillarOffsetX = 9.4;
    const pillarH = 22.0;
    const addMainPillar = (px: number) => {
      const pg = new THREE.Group();
      pg.position.set(px, deckY + 0.85, 0);

      // Stepped classical plinth pedestal
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.2, 4.4), marbleMat);
      plinth.position.y = 1.1;
      pg.add(plinth);
      const trimLow = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.38, 4.7), goldMat);
      trimLow.position.y = 2.3;
      pg.add(trimLow);

      // Towering fluted shaft
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(1.42, 1.72, pillarH - 4.2, 12),
        marbleMat
      );
      shaft.position.y = 2.4 + (pillarH - 4.2) * 0.5;
      pg.add(shaft);

      // Decorative vertical gilded ribs around main columns
      for (let r = 0; r < 4; r++) {
        const ang = (r / 4) * Math.PI * 2 + Math.PI * 0.25;
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.24, pillarH - 5.2, 0.24), goldMat);
        rib.position.set(Math.cos(ang) * 1.54, 2.4 + (pillarH - 4.2) * 0.5, Math.sin(ang) * 1.54);
        pg.add(rib);
      }

      // Gilded mid-collar bands
      for (const h of [8.5, 15.2]) {
        const band = new THREE.Mesh(new THREE.TorusGeometry(1.66 - h * 0.01, 0.16, 8, 24), goldMat);
        band.rotation.x = Math.PI / 2;
        band.position.y = h;
        pg.add(band);
      }

      // Ornate capital crown
      const cap = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.5, 4.6), marbleMat);
      cap.position.y = pillarH - 0.75;
      pg.add(cap);
      const capGold = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.42, 5.0), goldMat);
      capGold.position.y = pillarH + 0.18;
      pg.add(capGold);

      // Crown pinnacle spire + luminous beacon orb
      const spire = new THREE.Mesh(new THREE.ConeGeometry(1.2, 4.6, 8), goldMat);
      spire.position.y = pillarH + 3.2;
      pg.add(spire);
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.8, 0), lanternCoreMat);
      orb.position.y = pillarH + 6.1;
      pg.add(orb);
      this.addFloat(orb, 0.35, 1.6, px * 0.2);

      group.add(pg);
    };

    addMainPillar(-pillarOffsetX);
    addMainPillar(pillarOffsetX);

    // Towering classical arched lintel & gilded entablature spanning the twin pillars (total ~25.5m)
    const upperArch = new THREE.Mesh(
      new THREE.TorusGeometry(9.4, 1.08, 10, 40, Math.PI),
      marbleMat
    );
    upperArch.position.y = deckY + 14.8;
    group.add(upperArch);

    const archGoldTrim = new THREE.Mesh(
      new THREE.TorusGeometry(10.45, 0.28, 8, 40, Math.PI),
      goldMat
    );
    archGoldTrim.position.y = deckY + 14.8;
    group.add(archGoldTrim);

    const lintelMain = new THREE.Mesh(new THREE.BoxGeometry(24.8, 1.45, 4.2), marbleMat);
    lintelMain.position.y = deckY + 23.8;
    group.add(lintelMain);

    const lintelGold = new THREE.Mesh(new THREE.BoxGeometry(25.8, 0.4, 4.6), goldMat);
    lintelGold.position.y = deckY + 24.7;
    group.add(lintelGold);

    const crownCrest = new THREE.Mesh(new THREE.OctahedronGeometry(1.65, 0), goldMat);
    crownCrest.scale.set(1.2, 1.7, 0.55);
    crownCrest.position.y = deckY + 27.6;
    group.add(crownCrest);

    // Flanking curved wing colonnade (3 slender classical pillars on each side)
    for (const side of [-1, 1]) {
      for (let i = 1; i <= 3; i++) {
        const ang = (i / 3.8) * (Math.PI * 0.48);
        const wx = side * (11.8 + Math.sin(ang) * 4.8);
        const wz = -Math.cos(ang) * 4.2 + 5.8;
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.78, 10.6, 10), marbleMat);
        col.position.set(wx, deckY + 6.1, wz);
        group.add(col);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.55, 1.9), goldMat);
        cap.position.set(wx, deckY + 11.55, wz);
        group.add(cap);
        const brazier = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), lanternCoreMat);
        brazier.position.set(wx, deckY + 12.25, wz);
        group.add(brazier);
      }
    }

    // Huge slowly rotating golden Astrolabe Ring Assembly suspended inside the 24m arch!
    const astrolabe = new THREE.Group();
    astrolabe.position.set(0, deckY + 13.6, 0);

    const astroRing1 = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.34, 10, 56), goldMat);
    this.addSpin(astroRing1, 0.08, 0.28, 0.04);
    astrolabe.add(astroRing1);

    const astroRing2 = new THREE.Mesh(new THREE.TorusGeometry(5.1, 0.26, 10, 48), goldMat);
    astroRing2.rotation.x = Math.PI * 0.35;
    this.addSpin(astroRing2, -0.22, 0.14, 0.18);
    astrolabe.add(astroRing2);

    const astroRing3 = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.18, 8, 40), starCoreMat);
    astroRing3.rotation.y = Math.PI * 0.4;
    this.addSpin(astroRing3, 0.32, -0.35, 0.12);
    astrolabe.add(astroRing3);

    const heartDiamond = new THREE.Mesh(new THREE.OctahedronGeometry(1.55, 0), starCoreMat);
    heartDiamond.scale.set(0.85, 1.45, 0.85);
    this.addSpin(heartDiamond, 0, 0.65, 0);
    this.addFloat(heartDiamond, 0.38, 1.25, 0);
    astrolabe.add(heartDiamond);

    group.add(astrolabe);

    // Welcoming lakeside stone star-lantern bollards curving into Mirror Lake shallow waters
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const bx = side * (6.2 + i * 2.1);
        const bz = 17.5 + i * 6.5;
        const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 4.8, 8), warmStoneMat);
        stand.position.set(bx, WATER_LEVEL + 0.5, bz);
        group.add(stand);
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.1, 0.76), lanternCoreMat);
        lamp.position.set(bx, WATER_LEVEL + 3.4, bz);
        group.add(lamp);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.7, 4), marbleMat);
        roof.rotation.y = Math.PI * 0.25;
        roof.position.set(bx, WATER_LEVEL + 4.3, bz);
        group.add(roof);
      }
    }

    // Warm golden-starlight vertical sky-beam rising gently toward the aurora!
    const beamMat = createSkyBeamMaterial('#fde68a', '#7dd3fc', 0.24, 0.9, false);
    this.beamMaterials.push(beamMat);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 1.4, 175, 20, 1, true), beamMat);
    beam.position.y = deckY + 87.5;
    group.add(beam);

    this.root.add(group);
  }

  /**
   * 2. 绯樱云泉高地 — 千本绯樱云顶大鸟居 (Grand Crimson Torii & Cloud Shrine)
   * Seated at (2200, -2145), 45m straight North of the Sakura landmark pad.
   */
  private buildGrandCrimsonTorii(): void {
    const cx = 2200;
    const cz = -2145;
    const { centerY, minY } = sampleFootprint(cx, cz, 20);
    const baseY = centerY + 0.1;
    const footBottomY = minY - 6.0;
    const baseH = baseY - footBottomY;

    const group = new THREE.Group();
    group.position.set(cx, 0, cz);

    const vermilionMat = new THREE.MeshStandardMaterial({
      color: '#c81e1e',
      emissive: '#4c0519',
      emissiveIntensity: 0.14,
      roughness: 0.34,
      metalness: 0.15,
    });
    const darkRoofMat = new THREE.MeshStandardMaterial({
      color: '#1e2430',
      roughness: 0.56,
      metalness: 0.28,
    });
    const stoneMat = new THREE.MeshStandardMaterial({
      color: '#6b7280',
      roughness: 0.88,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#f5c762',
      emissive: '#92400e',
      emissiveIntensity: 0.22,
      roughness: 0.24,
      metalness: 0.85,
    });
    const shojiMat = new THREE.MeshStandardMaterial({
      color: '#fff1d6',
      emissive: '#fb923c',
      emissiveIntensity: 0.95,
      roughness: 0.5,
    });
    const lanternMat = new THREE.MeshStandardMaterial({
      color: '#ffe4e6',
      emissive: '#fb7185',
      emissiveIntensity: 1.45,
      roughness: 0.35,
    });
    this.addPulse(lanternMat, 1.35, 0.35, 1.9, 0.8);

    // Broad terraced shrine stone platform & anchored foundation
    const podium = new THREE.Mesh(new THREE.BoxGeometry(30, baseH, 34), stoneMat);
    podium.position.set(0, footBottomY + baseH * 0.5, -6);
    group.add(podium);

    // Grand Front Staircase descending toward player approach
    for (let i = 0; i < 6; i++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.55, 2.2), stoneMat);
      step.position.set(0, baseY - 0.15 - i * 0.35, 11.5 + i * 1.4);
      group.add(step);
    }

    // Build authentic curved O-Torii helper (reused for Grand 20m gate + smaller senbon approach gates!)
    const buildToriiGate = (width: number, height: number, thick: number, zPos: number, yOff: number) => {
      const tg = new THREE.Group();
      tg.position.set(0, yOff, zPos);

      for (const side of [-1, 1]) {
        const px = side * (width * 0.5);
        // Dark granite kamebara base
        const kame = new THREE.Mesh(new THREE.CylinderGeometry(thick * 1.28, thick * 1.48, height * 0.14, 12), darkRoofMat);
        kame.position.set(px, height * 0.07, 0);
        tg.add(kame);

        // Tall tapered vermilion pillar
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(thick * 0.82, thick * 1.05, height * 0.94, 12), vermilionMat);
        pillar.position.set(px, height * 0.47, 0);
        tg.add(pillar);

        // Gilded collar ring
        const collar = new THREE.Mesh(new THREE.CylinderGeometry(thick * 0.98, thick * 1.02, height * 0.04, 12), goldMat);
        collar.position.set(px, height * 0.72, 0);
        tg.add(collar);
      }

      // Lower crossbeam (nuki)
      const nuki = new THREE.Mesh(new THREE.BoxGeometry(width * 1.38, thick * 1.15, thick * 0.82), vermilionMat);
      nuki.position.y = height * 0.76;
      tg.add(nuki);

      // Gilded central shrine plaque (gakuzuka)
      const plaque = new THREE.Mesh(new THREE.BoxGeometry(thick * 2.1, height * 0.16, thick * 0.95), darkRoofMat);
      plaque.position.y = height * 0.86;
      tg.add(plaque);
      const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(thick * 2.35, height * 0.18, thick * 0.78), goldMat);
      plaqueFrame.position.y = height * 0.86;
      tg.add(plaqueFrame);

      // Upper lintel (shimaki) + gracefully upturned curved roof cap (kasagi)
      const shimaki = new THREE.Mesh(new THREE.BoxGeometry(width * 1.46, thick * 1.05, thick * 1.28), vermilionMat);
      shimaki.position.y = height * 0.96;
      tg.add(shimaki);

      const kasagiCenter = new THREE.Mesh(new THREE.BoxGeometry(width * 1.56, thick * 0.92, thick * 1.72), darkRoofMat);
      kasagiCenter.position.y = height * 1.01;
      tg.add(kasagiCenter);

      // Upturned flared eaves curving skyward at left/right tips
      for (const side of [-1, 1]) {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(width * 0.28, thick * 0.85, thick * 1.74), darkRoofMat);
        wing.position.set(side * (width * 0.88), height * 1.045, 0);
        wing.rotation.z = side * 0.28;
        tg.add(wing);

        const tipGold = new THREE.Mesh(new THREE.BoxGeometry(thick * 0.55, thick * 0.9, thick * 1.8), goldMat);
        tipGold.position.set(side * (width * 1.01), height * 1.085, 0);
        tipGold.rotation.z = side * 0.28;
        tg.add(tipGold);
      }

      group.add(tg);
    };

    // Monumental 20m Grand O-Torii Gateway!
    buildToriiGate(14.5, 19.2, 1.05, 8.0, baseY);

    // Three cascading Senbon-style approach Torii gates leading inward!
    buildToriiGate(8.2, 9.8, 0.52, 2.0, baseY);
    buildToriiGate(8.2, 9.8, 0.52, -2.0, baseY);
    buildToriiGate(8.2, 9.8, 0.52, -5.8, baseY);

    // Elevated Sakura Cloud Shrine Pavilion behind the Grand Torii
    const pav = new THREE.Group();
    pav.position.set(0, baseY + 1.8, -14.5);

    const pavBase = new THREE.Mesh(new THREE.BoxGeometry(15.5, 2.0, 12.0), stoneMat);
    pavBase.position.y = -0.9;
    pav.add(pavBase);

    // Crimson veranda deck + railing corners
    const deck = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.55, 11.2), vermilionMat);
    deck.position.y = 0.25;
    pav.add(deck);

    // Warm glowing shoji sanctuary hall
    const hall = new THREE.Mesh(new THREE.BoxGeometry(10.8, 5.2, 7.6), shojiMat);
    hall.position.y = 3.1;
    pav.add(hall);

    // Timber frame pillars around the shoji hall
    for (const sx of [-5.5, -1.8, 1.8, 5.5]) {
      for (const sz of [-3.9, 3.9]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 5.8, 8), vermilionMat);
        col.position.set(sx, 3.2, sz);
        pav.add(col);
      }
    }

    // Sweeping two-tier upturned pagoda sanctuary roof
    const lowerRoof = new THREE.Mesh(new THREE.ConeGeometry(12.2, 3.6, 4), darkRoofMat);
    lowerRoof.rotation.y = Math.PI * 0.25;
    lowerRoof.scale.set(1.22, 1.0, 0.94);
    lowerRoof.position.y = 7.4;
    pav.add(lowerRoof);

    const upperBody = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.8, 4.8), vermilionMat);
    upperBody.position.y = 9.0;
    pav.add(upperBody);

    const upperRoof = new THREE.Mesh(new THREE.ConeGeometry(8.2, 3.8, 4), darkRoofMat);
    upperRoof.rotation.y = Math.PI * 0.25;
    upperRoof.scale.set(1.18, 1.0, 0.9);
    upperRoof.position.y = 11.9;
    pav.add(upperRoof);

    const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.42, 4.6, 8), goldMat);
    finial.position.y = 15.6;
    pav.add(finial);
    group.add(pav);

    // 16 floating warm paper lanterns drifting gently around the Torii & Cloud Shrine!
    for (let i = 0; i < 16; i++) {
      const lg = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.38, 0.95, 10), lanternMat);
      lg.add(body);
      const capT = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 0.14, 10), goldMat);
      capT.position.y = 0.52;
      lg.add(capT);
      const capB = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.14, 10), goldMat);
      capB.position.y = -0.52;
      lg.add(capB);

      const angle0 = (i / 16) * Math.PI * 2;
      const radius = 9.5 + (i % 3) * 4.2;
      const ly = baseY + 5.5 + (i % 4) * 2.8;
      lg.position.set(Math.cos(angle0) * radius, ly, -3.5 + Math.sin(angle0) * radius);
      group.add(lg);
      this.lanterns.push({
        obj: lg,
        radius,
        baseY: ly,
        angle0,
        orbitSpeed: (i % 2 === 0 ? 1 : -1) * (0.06 + (i % 3) * 0.025),
        bobPhase: i * 0.9,
      });
    }

    // Soft rose-gold sakura sky beacon rising above the pavilion spire
    const beamMat = createSkyBeamMaterial('#f9a8d4', '#fde68a', 0.22, 1.1, false);
    this.beamMaterials.push(beamMat);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 1.2, 185, 18, 1, true), beamMat);
    beam.position.set(0, baseY + 94, -14.5);
    group.add(beam);

    this.root.add(group);
  }

  /**
   * 3. 苍穹水晶峡谷 — 以太晶塔大教堂 (Aether Crystal Spire Cathedral)
   * Seated at (-2400, 2155), 45m straight North of the Crystal landmark pad.
   */
  private buildAetherCrystalCathedral(): void {
    const cx = -2400;
    const cz = 2155;
    const { centerY, minY } = sampleFootprint(cx, cz, 22);
    const baseY = centerY + 0.2;
    const footBottomY = minY - 8.0;
    const baseH = baseY - footBottomY;

    const group = new THREE.Group();
    group.position.set(cx, 0, cz);

    const slateMat = new THREE.MeshStandardMaterial({
      color: '#2d3b52',
      roughness: 0.65,
      metalness: 0.2,
    });
    const silverMarbleMat = new THREE.MeshStandardMaterial({
      color: '#cbd5e1',
      roughness: 0.38,
      metalness: 0.22,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#f4cd71',
      emissive: '#8f6514',
      emissiveIntensity: 0.28,
      roughness: 0.22,
      metalness: 0.9,
    });
    const crystalOuterMat = new THREE.MeshStandardMaterial({
      color: '#67e8f9',
      emissive: '#0284c7',
      emissiveIntensity: 0.72,
      roughness: 0.12,
      metalness: 0.35,
      transparent: true,
      opacity: 0.80,
    });
    const crystalCoreMat = new THREE.MeshStandardMaterial({
      color: '#e0f2fe',
      emissive: '#38bdf8',
      emissiveIntensity: 1.85,
      roughness: 0.1,
    });
    this.addPulse(crystalOuterMat, 0.72, 0.22, 1.3, 0.0);
    this.addPulse(crystalCoreMat, 1.85, 0.55, 1.8, 0.7);

    // Octagonal cathedral slate & silver-marble podium
    const basePlat = new THREE.Mesh(new THREE.CylinderGeometry(20.5, 24.0, baseH, 8), slateMat);
    basePlat.position.y = footBottomY + baseH * 0.5;
    group.add(basePlat);

    const upperOct = new THREE.Mesh(new THREE.CylinderGeometry(16.0, 17.8, 2.2, 8), silverMarbleMat);
    upperOct.position.y = baseY + 1.1;
    group.add(upperOct);

    // Towering 38m central translucent hexagonal Aether Crystal Spire!
    const buildHexSpire = (radius: number, height: number): THREE.Group => {
      const sg = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.62, radius, height * 0.72, 6), crystalOuterMat);
      shaft.position.y = height * 0.36;
      sg.add(shaft);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.62, height * 0.28, 6), crystalOuterMat);
      tip.position.y = height * 0.86;
      sg.add(tip);
      // Glowing inner core filament spine
      const core = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.18, radius * 0.3, height * 0.76, 6), crystalCoreMat);
      core.position.y = height * 0.4;
      sg.add(core);
      return sg;
    };

    const mainSpire = buildHexSpire(4.3, 38.0);
    mainSpire.position.y = baseY + 1.6;
    group.add(mainSpire);

    // 6 leaning secondary crystal buttresses radiating outward like a quartz cathedral
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const dist = 8.4;
      const h = i % 2 === 0 ? 25.0 : 18.0;
      const sec = buildHexSpire(i % 2 === 0 ? 2.45 : 1.95, h);
      sec.position.set(Math.cos(ang) * dist, baseY + 1.5, Math.sin(ang) * dist);
      sec.rotation.z = -Math.cos(ang) * 0.16;
      sec.rotation.x = Math.sin(ang) * 0.16;
      group.add(sec);

      // Gothic-celestial stone flying buttress pier framing each crystal!
      const pier = new THREE.Mesh(new THREE.BoxGeometry(2.1, 14.5, 2.1), silverMarbleMat);
      pier.position.set(Math.cos(ang) * 14.8, baseY + 8.0, Math.sin(ang) * 14.8);
      pier.rotation.y = -ang;
      group.add(pier);

      const arch = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.35, 1.35), silverMarbleMat);
      arch.position.set(Math.cos(ang) * 11.4, baseY + 13.8, Math.sin(ang) * 11.4);
      arch.rotation.y = -ang;
      arch.rotation.z = 0.34;
      group.add(arch);

      const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), goldMat);
      finial.position.set(Math.cos(ang) * 14.8, baseY + 16.4, Math.sin(ang) * 14.8);
      group.add(finial);
    }

    // Two massive inclined counter-rotating golden celestial rings encircling the 38m spire!
    const ringOuter = new THREE.Group();
    ringOuter.position.y = baseY + 22.5;
    ringOuter.rotation.x = 0.48;
    ringOuter.rotation.z = 0.32;
    const roMesh = new THREE.Mesh(new THREE.TorusGeometry(18.5, 0.52, 10, 64), goldMat);
    ringOuter.add(roMesh);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const node = new THREE.Mesh(new THREE.OctahedronGeometry(0.85, 0), crystalCoreMat);
      node.position.set(Math.cos(a) * 18.5, Math.sin(a) * 18.5, 0);
      ringOuter.add(node);
    }
    this.addSpin(ringOuter, 0, 0.16, 0.08);
    group.add(ringOuter);

    const ringInner = new THREE.Group();
    ringInner.position.y = baseY + 22.5;
    ringInner.rotation.x = -0.56;
    ringInner.rotation.z = -0.44;
    const riMesh = new THREE.Mesh(new THREE.TorusGeometry(13.2, 0.42, 10, 56), goldMat);
    ringInner.add(riMesh);
    this.addSpin(ringInner, 0.08, -0.24, -0.1);
    group.add(ringInner);

    // 6 floating prism shards hovering majestically around the upper crystal crown
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.5;
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(1.4, 0), crystalOuterMat);
      shard.scale.set(0.55, 2.2, 0.55);
      shard.position.set(Math.cos(a) * 10.6, baseY + 32.5 + (i % 2) * 3.5, Math.sin(a) * 10.6);
      group.add(shard);
      this.addFloat(shard, 1.35, 1.15, i * 1.1);
      this.addSpin(shard, 0, 0.55, 0);
    }

    // Towering luminous sapphire-cyan aether sky-beam
    const beamMat = createSkyBeamMaterial('#38bdf8', '#c4b5fd', 0.28, 1.6, false);
    this.beamMaterials.push(beamMat);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 2.2, 210, 20, 1, true), beamMat);
    beam.position.y = baseY + 120;
    group.add(beam);

    this.root.add(group);
  }

  /**
   * 4. 熔岩黑曜山脉 — 永夜星蚀黑曜圣坛 (Obsidian Eclipse Monolith Ring)
   * Seated at (2700, 2652) framing the 34m-radius Eclipse Colossus Boss arena!
   */
  private buildObsidianEclipseRing(): void {
    const cx = 2700;
    const cz = 2652;
    const ringRadius = 34;
    const { centerY } = sampleFootprint(cx, cz, ringRadius);
    const arenaY = centerY;

    const group = new THREE.Group();
    group.position.set(cx, 0, cz);

    const obsidianMat = new THREE.MeshStandardMaterial({
      color: '#14111c',
      roughness: 0.24,
      metalness: 0.62,
    });
    const basaltMat = new THREE.MeshStandardMaterial({
      color: '#251c29',
      roughness: 0.85,
      metalness: 0.14,
    });
    const runeMat = new THREE.MeshStandardMaterial({
      color: '#f43f5e',
      emissive: '#e11d48',
      emissiveIntensity: 1.75,
      roughness: 0.2,
    });
    const violetRuneMat = new THREE.MeshStandardMaterial({
      color: '#c084fc',
      emissive: '#7e22ce',
      emissiveIntensity: 1.45,
      roughness: 0.25,
    });
    const eclipseVoidMat = new THREE.MeshBasicMaterial({
      color: '#07040d',
    });
    this.addPulse(runeMat, 1.65, 0.55, 2.1, 0.0);
    this.addPulse(violetRuneMat, 1.35, 0.45, 1.7, 1.5);

    // Subtle inlaid crimson-violet ritual circle etched around the boss arena edge (center kept wide open!)
    const ritualRing = new THREE.Mesh(new THREE.TorusGeometry(ringRadius - 1.2, 0.28, 6, 72), runeMat);
    ritualRing.rotation.x = Math.PI / 2;
    ritualRing.position.y = arenaY + 0.16;
    group.add(ritualRing);

    const innerRitual = new THREE.Mesh(new THREE.TorusGeometry(19.5, 0.16, 6, 64), violetRuneMat);
    innerRitual.rotation.x = Math.PI / 2;
    innerRitual.position.y = arenaY + 0.14;
    group.add(innerRitual);

    // 8 towering 28m slanted obsidian monolith obelisks arranged in a 34m-radius ring!
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const mx = Math.cos(ang) * ringRadius;
      const mz = Math.sin(ang) * ringRadius;
      const localGround = getTerrainHeight(cx + mx, cz + mz);

      const ob = new THREE.Group();
      ob.position.set(mx, localGround - 1.5, mz);
      // Face monolith inward toward center and tilt ominously inward (~9 degrees)
      ob.lookAt(cx, localGround - 1.5, cz);
      ob.rotateX(0.15);

      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 4.2, 4.2, 6), basaltMat);
      plinth.position.y = 2.1;
      ob.add(plinth);

      // Towering tapered 28m obsidian shaft
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 2.75, 24.0, 4), obsidianMat);
      shaft.rotation.y = Math.PI * 0.25;
      shaft.position.y = 14.5;
      ob.add(shaft);

      // Glowing crimson-violet energy rune spine running up the inner face
      const vRune = new THREE.Mesh(new THREE.BoxGeometry(0.42, 20.5, 0.25), i % 2 === 0 ? runeMat : violetRuneMat);
      vRune.position.set(0, 14.2, 1.52);
      ob.add(vRune);

      // Horizontal glowing collar runes
      for (const rh of [7.5, 13.5, 19.5]) {
        const w = 3.55 - (rh / 24) * 1.65;
        const hRune = new THREE.Mesh(new THREE.BoxGeometry(w, 0.36, w), i % 2 === 0 ? violetRuneMat : runeMat);
        hRune.position.y = rh;
        ob.add(hRune);
      }

      // Fractured floating capstone obelisk shard hovering above each 28m monolith!
      const cap = new THREE.Mesh(new THREE.OctahedronGeometry(1.85, 0), obsidianMat);
      cap.scale.set(0.82, 2.25, 0.82);
      cap.position.y = 29.8;
      ob.add(cap);
      this.addFloat(cap, 0.9, 1.35, i * 0.78);
      this.addSpin(cap, 0, 0.38 * (i % 2 === 0 ? 1 : -1), 0);

      group.add(ob);

      // Low volcanic ember altar brazier between monoliths (outside combat line!)
      const bAng = ang + Math.PI / 8;
      const bx = Math.cos(bAng) * (ringRadius + 1.5);
      const bz = Math.sin(bAng) * (ringRadius + 1.5);
      const bGround = getTerrainHeight(cx + bx, cz + bz);
      const brazier = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.75, 2.4, 6), basaltMat);
      brazier.position.set(bx, bGround + 0.9, bz);
      group.add(brazier);
      const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), runeMat);
      flame.position.set(bx, bGround + 2.6, bz);
      group.add(flame);
      this.addFloat(flame, 0.32, 2.2, i * 1.0);
    }

    // Floating fractured Eclipse Halo suspended 34m directly over the arena!
    const eclipseCenter = new THREE.Group();
    eclipseCenter.position.y = arenaY + 34.0;

    const voidCore = new THREE.Mesh(new THREE.SphereGeometry(5.6, 20, 16), eclipseVoidMat);
    eclipseCenter.add(voidCore);

    const coronaA = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.65, 10, 48), runeMat);
    this.addSpin(coronaA, 0.25, 0.32, 0.14);
    eclipseCenter.add(coronaA);

    const coronaB = new THREE.Mesh(new THREE.TorusGeometry(11.4, 0.55, 8, 56), violetRuneMat);
    coronaB.rotation.x = Math.PI * 0.4;
    this.addSpin(coronaB, -0.18, -0.26, 0.22);
    eclipseCenter.add(coronaB);

    const outerObRing = new THREE.Mesh(new THREE.TorusGeometry(15.5, 0.9, 6, 48), obsidianMat);
    outerObRing.rotation.x = -0.35;
    this.addSpin(outerObRing, 0.1, 0.14, -0.08);
    eclipseCenter.add(outerObRing);

    group.add(eclipseCenter);

    // Ominous swirling dark-violet & crimson sky vortex pillar rising into the heavens!
    const vortexMat = createSkyBeamMaterial('#6b21a8', '#f43f5e', 0.36, 2.2, true);
    this.beamMaterials.push(vortexMat);
    const vortexOuter = new THREE.Mesh(new THREE.CylinderGeometry(14.0, 4.2, 225, 24, 1, true), vortexMat);
    vortexOuter.position.y = arenaY + 125;
    group.add(vortexOuter);

    const vortexCoreMat = createSkyBeamMaterial('#9333ea', '#09040f', 0.32, -3.1, true);
    this.beamMaterials.push(vortexCoreMat);
    const vortexInner = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 2.0, 220, 18, 1, true), vortexCoreMat);
    vortexInner.position.y = arenaY + 122;
    group.add(vortexInner);

    this.root.add(group);
  }

  public update(elapsed: number): void {
    // Update sky-beams and dark-violet vortex shaders
    for (let i = 0; i < this.beamMaterials.length; i++) {
      this.beamMaterials[i].uniforms.uTime.value = elapsed;
    }

    // Smoothly rotate celestial astrolabe & eclipse rings
    for (let i = 0; i < this.spinTargets.length; i++) {
      const t = this.spinTargets[i];
      t.obj.rotation.set(
        t.baseX + elapsed * t.rx,
        t.baseY + elapsed * t.ry,
        t.baseZ + elapsed * t.rz
      );
    }

    // Gently pulse monument crystals, runes & lantern glow
    for (let i = 0; i < this.pulseTargets.length; i++) {
      const p = this.pulseTargets[i];
      p.mat.emissiveIntensity = p.baseIntensity + Math.sin(elapsed * p.speed + p.phase) * p.amp;
    }

    // Gentle levitation for capstones, prism shards & crown orbs
    for (let i = 0; i < this.floatTargets.length; i++) {
      const f = this.floatTargets[i];
      f.obj.position.y = f.baseY + Math.sin(elapsed * f.speed + f.phase) * f.amp;
    }

    // Orbit floating shrine paper lanterns around the Grand Crimson Torii & Cloud Shrine
    for (let i = 0; i < this.lanterns.length; i++) {
      const l = this.lanterns[i];
      const ang = l.angle0 + elapsed * l.orbitSpeed;
      l.obj.position.x = Math.cos(ang) * l.radius;
      l.obj.position.z = -3.5 + Math.sin(ang) * l.radius;
      l.obj.position.y = l.baseY + Math.sin(elapsed * 1.4 + l.bobPhase) * 0.55;
    }
  }
}
