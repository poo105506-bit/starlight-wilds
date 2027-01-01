import * as THREE from 'three';

const SKY_VERT = /* glsl */ `
  varying vec3 vWorldDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldDir = normalize(position);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform vec3 uTopColor;
  uniform vec3 uMidColor;
  uniform vec3 uHorizonColor;
  uniform vec3 uGroundColor;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uSunGlow;
  uniform float uMoonMode;
  uniform float uNightFactor;
  uniform float uSunsetFactor;
  uniform float uTime;
  uniform float uAuroraStrength;
  uniform vec3 uAuroraColorA;
  uniform vec3 uAuroraColorB;
  varying vec3 vWorldDir;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  // Rotated octave matrix breaks grid repetition for silky organic clouds & nebulae
  const mat2 OCT_ROT = mat2(0.80, 0.60, -0.60, 0.80);

  float fbm4(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * vnoise(p);
      p = OCT_ROT * p * 2.07 + vec2(17.1, 31.7);
      a *= 0.5;
    }
    return v;
  }

  float fbm3(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 3; i++) {
      v += a * vnoise(p);
      p = OCT_ROT * p * 2.13 + vec2(9.2, 13.4);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vWorldDir);
    vec3 sunDir = normalize(uSunDir);
    float h = dir.y;

    // Multi-stop Rayleigh atmospheric gradient
    vec3 col;
    if (h >= 0.0) {
      float lowBlend = smoothstep(0.0, 0.34, h);
      float highBlend = smoothstep(0.18, 0.92, h);
      col = mix(uHorizonColor, uMidColor, pow(lowBlend, 0.72));
      col = mix(col, uTopColor, pow(highBlend, 0.82));

      // Warm Mie horizon haze band boosted toward the sun azimuth
      float horizBand = exp(-h * 7.5);
      float sunAzimuth = max(dot(normalize(vec3(dir.x, 0.0, dir.z) + vec3(0.0001)), normalize(vec3(sunDir.x, 0.0, sunDir.z) + vec3(0.0001))), 0.0);
      vec3 mieTint = mix(uHorizonColor, uSunColor, 0.55);
      col += mieTint * horizBand * (0.14 + 0.38 * pow(sunAzimuth, 3.0)) * (0.45 + 0.7 * uSunsetFactor);
    } else {
      col = mix(uHorizonColor, uGroundColor, clamp(-h * 3.5, 0.0, 1.0));
    }

    // Subtle diagonal Milky Way starlight band & nebula wisps at twilight/night
    if (h > 0.0 && uNightFactor > 0.02) {
      vec3 mwAxis = normalize(vec3(0.54, 0.42, -0.73));
      float planeDist = dot(dir, mwAxis);
      float band = exp(-planeDist * planeDist * 14.0);
      float horizFade = smoothstep(0.02, 0.28, h);

      // Project direction onto galactic plane for seamless drifting starlight clouds
      vec3 mwU = normalize(cross(mwAxis, vec3(0.0, 1.0, 0.0)));
      vec3 mwV = cross(mwAxis, mwU);
      vec2 mwUV = vec2(dot(dir, mwU), dot(dir, mwV)) * 4.5;

      float mwCloud = fbm4(mwUV + vec2(1.4, -2.2));
      float dustRift = smoothstep(0.42, 0.68, fbm3(mwUV * 1.9 + vec2(5.1, 0.7))) * exp(-planeDist * planeDist * 70.0);

      vec3 mwColor = mix(vec3(0.18, 0.24, 0.52), vec3(0.58, 0.52, 0.78), mwCloud);
      mwColor = mix(mwColor, vec3(0.86, 0.80, 0.66), smoothstep(0.62, 0.90, mwCloud) * 0.42);
      float mwStrength = band * horizFade * uNightFactor * (0.28 + 0.52 * mwCloud) * (1.0 - 0.55 * dustRift);
      col += mwColor * mwStrength * 0.62;

      // Fine background stardust pinpricks along the galactic river
      float dustHash = hash21(floor(dir.xz / max(0.18, h + 0.14) * 180.0 + dir.y * 90.0));
      float microStar = smoothstep(0.992, 0.9998, dustHash) * (0.4 + 0.6 * sin(uTime * 2.2 + dustHash * 120.0));
      col += vec3(0.85, 0.91, 1.0) * microStar * band * horizFade * uNightFactor * 0.75;
    }

    // Crisp sun / moon disc + corona + forward Mie scattering glow
    float sunDot = max(dot(dir, sunDir), 0.0);
    float discEdge = smoothstep(0.9986, 0.9995, sunDot);
    float innerCorona = pow(sunDot, 360.0) * 1.55;
    float midGlow = pow(sunDot, 36.0) * 0.42;
    float wideScatter = pow(sunDot, 6.0) * (0.16 + 0.22 * uSunsetFactor);

    // Subtle soft lunar maria shading when rendering moon at night
    vec3 discCol = uSunColor;
    if (uMoonMode > 0.5 && discEdge > 0.01) {
      float crater = fbm3(dir.xy * 65.0 + dir.z * 32.0);
      discCol *= mix(0.76, 1.12, crater);
    }

    col += discCol * (discEdge * 1.35 + innerCorona) * uSunGlow;
    col += uSunColor * (midGlow + wideScatter) * uSunGlow * mix(1.0, 0.58, uMoonMode);

    // Overhead dual-curtain undulating 3D Aurora Borealis with vertical ray striations
    if (h > 0.04 && uAuroraStrength > 0.01) {
      vec2 skyProj = dir.xz / (h + 0.28);

      // Curtain A: broad sweeping arc across the North horizon
      float sweepA = sin(skyProj.x * 1.45 + uTime * 0.14) * 0.55 + cos(skyProj.x * 0.65 - uTime * 0.09) * 0.35;
      float bandA = exp(-pow((skyProj.y + 1.05 - sweepA * 0.55) * 1.35, 2.0));
      float raysA = pow(0.5 + 0.5 * sin(skyProj.x * 16.0 + fbm3(vec2(skyProj.x * 2.5, uTime * 0.18)) * 6.5), 2.2);
      float fineRaysA = 0.55 + 0.45 * sin(skyProj.x * 42.0 - uTime * 0.42);
      float vertFadeA = smoothstep(0.08, 0.24, h) * (1.0 - smoothstep(0.46, 0.88, h));
      float curtainA = bandA * (0.35 + 0.65 * raysA * fineRaysA) * vertFadeA;

      // Curtain B: crossing higher ribbon weaving gracefully in opposite phase
      float sweepB = cos(skyProj.x * 1.85 - skyProj.y * 0.55 + uTime * 0.17) * 0.62;
      float bandB = exp(-pow((skyProj.y + 0.35 - sweepB * 0.52) * 1.45, 2.0));
      float raysB = pow(0.5 + 0.5 * sin((skyProj.x * 1.1 - skyProj.y * 0.8) * 19.0 - uTime * 0.26 + fbm3(skyProj * 1.6) * 5.0), 2.0);
      float vertFadeB = smoothstep(0.14, 0.34, h) * (1.0 - smoothstep(0.58, 0.94, h));
      float curtainB = bandB * (0.3 + 0.7 * raysB) * vertFadeB;

      // Vertical aurora color ramp (intense edge near lower curtain, ethereal tint higher up)
      float altRamp = smoothstep(0.12, 0.62, h);
      vec3 colA = mix(uAuroraColorA, uAuroraColorB, clamp(altRamp * 0.9 + sweepA * 0.2, 0.0, 1.0));
      vec3 colB = mix(uAuroraColorB, uAuroraColorA, clamp(altRamp * 0.8 + 0.15, 0.0, 1.0));

      col += (colA * curtainA * 0.95 + colB * curtainB * 0.70) * uAuroraStrength * 0.88;
      // Gentle upper atmospheric aurora airglow wash
      col += mix(uAuroraColorA, uAuroraColorB, 0.5) * smoothstep(0.05, 0.45, h) * (1.0 - smoothstep(0.5, 0.95, h)) * 0.07 * uAuroraStrength;
    }

    // Multi-layered drifting volumetric-feel clouds (cumulus deck + high wispy cirrus)
    if (h > 0.015) {
      float cloudFade = smoothstep(0.015, 0.20, h);
      vec2 baseUV = dir.xz / (h + 0.17);

      // High wispy cirrus veil
      vec2 cirrusUV = baseUV * vec2(0.85, 2.2) + vec2(uTime * 0.0085, -uTime * 0.003);
      float cirrus = smoothstep(0.52, 0.86, fbm3(cirrusUV)) * 0.34 * cloudFade;

      // Volumetric billowing cumulus banks with directional self-shadowing
      vec2 cumUV = baseUV * 1.18 + vec2(uTime * 0.014, uTime * 0.0055);
      float nBase = fbm4(cumUV);
      float shape = smoothstep(0.46, 0.79, nBase);
      float detail = fbm3(cumUV * 2.8 - vec2(uTime * 0.01, 0.0));
      float density = clamp((shape - 0.18 * detail) * 1.25, 0.0, 1.0) * cloudFade;

      // Cheap directional derivative toward sun gives sunlit crests vs shaded undersides!
      vec2 sunStep = normalize(sunDir.xz + vec2(0.0001)) * 0.14;
      float nLit = fbm3(cumUV + sunStep);
      float lightMask = clamp(0.55 + (nBase - nLit) * 2.6, 0.0, 1.0);
      float silverLining = pow(sunDot, 12.0) * (1.0 - density * 0.55) * uSunGlow;

      // Palette transitions smoothly across Day, Sunset, and Moonlit Night
      vec3 cloudDark = mix(vec3(0.42, 0.50, 0.64), vec3(0.24, 0.18, 0.30), uSunsetFactor);
      cloudDark = mix(cloudDark, vec3(0.06, 0.09, 0.18), uNightFactor);

      vec3 cloudBright = mix(vec3(0.98, 0.99, 1.0), vec3(1.0, 0.72, 0.48), uSunsetFactor);
      cloudBright = mix(cloudBright, vec3(0.44, 0.56, 0.78), uNightFactor);

      // Nighttime aurora subtle bounce tint on cloud undersides
      cloudDark += mix(uAuroraColorA, uAuroraColorB, 0.45) * uAuroraStrength * 0.075 * uNightFactor;

      vec3 cumCol = mix(cloudDark, cloudBright, lightMask) + uSunColor * silverLining * 0.65;
      vec3 cirrusCol = mix(cloudBright * 0.88, uSunColor, 0.35 + 0.35 * uSunsetFactor);

      // Soft aerial perspective blends distant clouds right into the horizon color
      float distHaze = exp(-h * 5.2);
      cumCol = mix(cumCol, uHorizonColor, distHaze * 0.72);
      cirrusCol = mix(cirrusCol, uHorizonColor, distHaze * 0.78);

      col = mix(col, cirrusCol, cirrus * mix(0.85, 0.35, uNightFactor));
      col = mix(col, cumCol, density * mix(0.76, 0.52, uNightFactor));
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

const STAR_VERT = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  attribute float aPhase;
  uniform float uTime;
  uniform float uPixelRatio;
  varying vec3 vColor;
  varying float vTwinkle;
  varying float vHorizFade;

  void main() {
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    float dist = max(-mvPos.z, 1.0);
    vec3 dir = normalize(position);

    float twinkle = 0.66 + 0.34 * sin(uTime * (1.2 + fract(aPhase) * 2.6) + aPhase * 6.28318);
    // Brighter stars twinkle slightly more delicately
    vTwinkle = mix(twinkle, 0.82 + 0.18 * twinkle, smoothstep(5.0, 12.0, aSize));
    vColor = aColor;
    vHorizFade = smoothstep(0.05, 0.24, dir.y);

    gl_PointSize = clamp(aSize * uPixelRatio * (1800.0 / dist), 1.0, 11.0);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const STAR_FRAG = /* glsl */ `
  uniform float uOpacity;
  varying vec3 vColor;
  varying float vTwinkle;
  varying float vHorizFade;

  void main() {
    vec2 p = gl_PointCoord - vec2(0.5);
    float d = length(p);
    if (d > 0.5) discard;
    float core = exp(-d * d * 24.0);
    float halo = exp(-d * d * 6.0) * 0.42;
    float alpha = (core + halo) * vTwinkle * vHorizFade * uOpacity;
    gl_FragColor = vec4(vColor * (1.0 + core * 0.35), alpha);
  }
`;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export class DynamicSkySystem {
  public readonly group = new THREE.Group();
  public readonly sunLight: THREE.DirectionalLight;
  public readonly hemiLight: THREE.HemisphereLight;
  private readonly skyMat: THREE.ShaderMaterial;
  private readonly starMat: THREE.ShaderMaterial;
  private readonly stars: THREE.Points;
  private readonly fog: THREE.FogExp2;

  // Pre-allocated scratch objects for zero GC pressure per frame
  private readonly _sunDir = new THREE.Vector3();
  private readonly _dayTop = new THREE.Color('#1353a8');
  private readonly _dayMid = new THREE.Color('#4c96dc');
  private readonly _dayHor = new THREE.Color('#cbe9ff');
  private readonly _dayGnd = new THREE.Color('#354b44');
  private readonly _dayFog = new THREE.Color('#9ec9ea');
  private readonly _daySun = new THREE.Color('#fff9e2');
  private readonly _dayLight = new THREE.Color('#fff6e5');
  private readonly _dayHemiSky = new THREE.Color('#bfe4ff');
  private readonly _dayHemiGnd = new THREE.Color('#3b5142');

  private readonly _sunsetTop = new THREE.Color('#1d2e68');
  private readonly _sunsetMid = new THREE.Color('#7f4c76');
  private readonly _sunsetHor = new THREE.Color('#f79d69');
  private readonly _sunsetGnd = new THREE.Color('#271c2b');
  private readonly _sunsetFog = new THREE.Color('#8c5666');
  private readonly _sunsetSun = new THREE.Color('#ffd391');
  private readonly _sunsetLight = new THREE.Color('#ffbe88');
  private readonly _sunsetHemiSky = new THREE.Color('#ffd0b3');
  private readonly _sunsetHemiGnd = new THREE.Color('#312536');

  private readonly _nightTop = new THREE.Color('#04091d');
  private readonly _nightMid = new THREE.Color('#0b1636');
  private readonly _nightHor = new THREE.Color('#1a2854');
  private readonly _nightGnd = new THREE.Color('#0b1120');
  private readonly _nightFog = new THREE.Color('#131d3d');
  private readonly _nightSun = new THREE.Color('#dceaff');
  private readonly _nightLight = new THREE.Color('#b8d4ff');
  private readonly _nightHemiSky = new THREE.Color('#6482d4');
  private readonly _nightHemiGnd = new THREE.Color('#172030');

  private readonly _tmpColorA = new THREE.Color();
  private readonly _tmpColorB = new THREE.Color();

  constructor(scene: THREE.Scene) {
    this.fog = new THREE.FogExp2('#1b2544', 0.0033);
    scene.fog = this.fog;

    this.skyMat = new THREE.ShaderMaterial({
      vertexShader: SKY_VERT,
      fragmentShader: SKY_FRAG,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uTopColor: { value: new THREE.Color('#0c1738') },
        uMidColor: { value: new THREE.Color('#24386e') },
        uHorizonColor: { value: new THREE.Color('#d97a54') },
        uGroundColor: { value: new THREE.Color('#131826') },
        uSunDir: { value: new THREE.Vector3(0.4, 0.22, -0.88).normalize() },
        uSunColor: { value: new THREE.Color('#ffd39e') },
        uSunGlow: { value: 1.0 },
        uMoonMode: { value: 0.0 },
        uNightFactor: { value: 0.6 },
        uSunsetFactor: { value: 0.4 },
        uTime: { value: 0 },
        uAuroraStrength: { value: 0.5 },
        uAuroraColorA: { value: new THREE.Color('#52f2c8') },
        uAuroraColorB: { value: new THREE.Color('#f472b6') },
      },
    });

    const skyMesh = new THREE.Mesh(new THREE.SphereGeometry(2800, 48, 28), this.skyMat);
    skyMesh.frustumCulled = false;
    skyMesh.renderOrder = -10;
    this.group.add(skyMesh);

    // 2,400 multi-scale twinkling stars with realistic blackbody color temperatures
    const starCount = 2400;
    const starPos = new Float32Array(starCount * 3);
    const starSizes = new Float32Array(starCount);
    const starColors = new Float32Array(starCount * 3);
    const starPhases = new Float32Array(starCount);

    const palette = [
      new THREE.Color('#a8d1ff'), // O/B blue-white giant
      new THREE.Color('#dbeafe'), // A crisp ice-white
      new THREE.Color('#f8fafc'), // F pure white
      new THREE.Color('#fff2cc'), // G soft warm gold
      new THREE.Color('#ffd1a6'), // K pale amber
    ];
    const tmpCol = new THREE.Color();

    // Concentrate ~25% of stars gently near the diagonal Milky Way axis for astronomical richness
    const mwNormal = new THREE.Vector3(0.54, 0.42, -0.73).normalize();
    const mwU = new THREE.Vector3().crossVectors(mwNormal, new THREE.Vector3(0, 1, 0)).normalize();
    const mwV = new THREE.Vector3().crossVectors(mwNormal, mwU).normalize();
    const dirVec = new THREE.Vector3();

    for (let i = 0; i < starCount; i++) {
      const r = 2480;
      if (i < starCount * 0.28) {
        const ang = Math.random() * Math.PI * 2;
        const spread = (Math.random() - 0.5) * 0.34 + (Math.random() - 0.5) * 0.18;
        dirVec
          .set(0, 0, 0)
          .addScaledVector(mwU, Math.cos(ang))
          .addScaledVector(mwV, Math.sin(ang))
          .addScaledVector(mwNormal, spread)
          .normalize();
        if (dirVec.y < 0.05) dirVec.y = Math.abs(dirVec.y) + 0.06;
        dirVec.normalize();
      } else {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(0.05 + Math.random() * 0.95);
        dirVec.set(
          Math.sin(phi) * Math.cos(theta),
          Math.cos(phi),
          Math.sin(phi) * Math.sin(theta)
        );
      }

      starPos[i * 3] = dirVec.x * r;
      starPos[i * 3 + 1] = dirVec.y * r;
      starPos[i * 3 + 2] = dirVec.z * r;

      // Power-law star magnitude distribution (mostly tiny pinpricks, rare luminous guide stars)
      const mag = Math.pow(Math.random(), 3.2);
      starSizes[i] = 2.6 + mag * 9.8;

      const pick = Math.random();
      const colorIdx =
        pick < 0.18 ? 0 : pick < 0.44 ? 1 : pick < 0.70 ? 2 : pick < 0.88 ? 3 : 4;
      tmpCol.copy(palette[colorIdx]).multiplyScalar(0.75 + mag * 0.45);
      starColors[i * 3] = tmpCol.r;
      starColors[i * 3 + 1] = tmpCol.g;
      starColors[i * 3 + 2] = tmpCol.b;

      starPhases[i] = Math.random() * 100.0;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));
    starGeo.setAttribute('aColor', new THREE.BufferAttribute(starColors, 3));
    starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhases, 1));

    const pixelRatio = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
    this.starMat = new THREE.ShaderMaterial({
      vertexShader: STAR_VERT,
      fragmentShader: STAR_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0.75 },
        uPixelRatio: { value: pixelRatio },
      },
    });
    this.stars = new THREE.Points(starGeo, this.starMat);
    this.stars.frustumCulled = false;
    this.stars.renderOrder = -9;
    this.group.add(this.stars);

    // Real-world sun/moon lighting + sky-ground bounce light
    this.sunLight = new THREE.DirectionalLight('#ffe4c4', 2.2);
    this.sunLight.position.set(80, 95, -110);
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    this.hemiLight = new THREE.HemisphereLight('#8ec5ff', '#2a3733', 0.95);
    scene.add(this.hemiLight);

    scene.add(this.group);
  }

  public update(
    playerPos: THREE.Vector3,
    timeOfDay: number,
    elapsed: number,
    isAurora: boolean,
    auroraTier: 'cold_blue' | 'romance_pink' | 'vow_gold',
    ceremonyActive: boolean
  ): void {
    this.group.position.copy(playerPos);
    this.skyMat.uniforms.uTime.value = elapsed;
    this.starMat.uniforms.uTime.value = elapsed;

    // 0.42 = bright noon, 0.70 = twilight golden-hour / aurora blue-hour, 0.92 = deep starry night
    const angle = (timeOfDay - 0.18) * Math.PI * 2;
    const sunY = Math.sin(angle);
    this._sunDir.set(Math.cos(angle) * 0.78, sunY, -0.62).normalize();

    // Smooth atmospheric transition weights instead of hard state jumps
    const rawNight = ceremonyActive ? 1.0 : 1.0 - smoothstep(-0.24, 0.10, sunY);
    const rawDay = ceremonyActive ? 0.0 : smoothstep(0.06, 0.42, sunY);
    const sunsetFactor = ceremonyActive
      ? 0.18
      : Math.max(0, Math.min(1, 1.0 - Math.abs(sunY - 0.04) / 0.30));

    // When deep night hits, elevate an opposite silver moon high over Mirror Lake
    if (rawNight > 0.65) {
      this._sunDir.set(-Math.cos(angle) * 0.42, 0.38, -0.82).normalize();
      this.skyMat.uniforms.uMoonMode.value = smoothstep(0.65, 0.92, rawNight);
    } else {
      this._sunDir.y = Math.max(0.04, this._sunDir.y);
      this._sunDir.normalize();
      this.skyMat.uniforms.uMoonMode.value = 0.0;
    }

    this.skyMat.uniforms.uSunDir.value.copy(this._sunDir);
    this.skyMat.uniforms.uNightFactor.value = rawNight;
    this.skyMat.uniforms.uSunsetFactor.value = sunsetFactor;

    // Blend Top / Mid / Horizon / Ground / Fog cleanly: Night -> Sunset -> Day
    const blend3 = (
      target: THREE.Color,
      night: THREE.Color,
      sunset: THREE.Color,
      day: THREE.Color
    ) => {
      this._tmpColorA.copy(night).lerp(sunset, Math.max(sunsetFactor, rawDay > 0 ? 1 : 0));
      target.copy(this._tmpColorA).lerp(day, rawDay);
    };

    blend3(this.skyMat.uniforms.uTopColor.value, this._nightTop, this._sunsetTop, this._dayTop);
    blend3(this.skyMat.uniforms.uMidColor.value, this._nightMid, this._sunsetMid, this._dayMid);
    blend3(this.skyMat.uniforms.uHorizonColor.value, this._nightHor, this._sunsetHor, this._dayHor);
    blend3(this.skyMat.uniforms.uGroundColor.value, this._nightGnd, this._sunsetGnd, this._dayGnd);
    blend3(this.fog.color, this._nightFog, this._sunsetFog, this._dayFog);
    blend3(this.skyMat.uniforms.uSunColor.value, this._nightSun, this._sunsetSun, this._daySun);

    // Subtle lingering dusk ember warmth when ceremony is not overriding
    if (!ceremonyActive && rawNight > 0.3 && sunsetFactor > 0.05) {
      this._tmpColorB.copy(this._sunsetHor).lerp(this._nightHor, rawNight * 0.6);
      this.skyMat.uniforms.uHorizonColor.value.lerp(this._tmpColorB, sunsetFactor * 0.55);
    }

    this.skyMat.uniforms.uSunGlow.value = 0.68 + sunsetFactor * 0.52 + rawDay * 0.35;
    this.starMat.uniforms.uOpacity.value = Math.max(rawNight * 0.96, sunsetFactor * 0.44);

    // Lighting blend
    blend3(this.sunLight.color, this._nightLight, this._sunsetLight, this._dayLight);
    blend3(this.hemiLight.color, this._nightHemiSky, this._sunsetHemiSky, this._dayHemiSky);
    blend3(this.hemiLight.groundColor, this._nightHemiGnd, this._sunsetHemiGnd, this._dayHemiGnd);

    this.sunLight.intensity = 0.88 + sunsetFactor * 1.15 + rawDay * 1.62;
    this.hemiLight.intensity = 0.68 + sunsetFactor * 0.24 + rawDay * 0.38;

    // Tasteful atmospheric perspective: 92m Mirror Lake Sanctuary stays crystal crisp while 200m+ chunk seams soften smoothly
    this.fog.density = 0.0029 + sunsetFactor * 0.0003 + rawNight * 0.0005;

    // Aurora strength & bond-tier color
    const auroraVis = ceremonyActive
      ? 1.25
      : isAurora && rawNight > 0.25
        ? 0.42 + rawNight * 0.56
        : sunsetFactor * 0.34;
    this.skyMat.uniforms.uAuroraStrength.value = auroraVis;

    if (ceremonyActive || auroraTier === 'vow_gold') {
      this.skyMat.uniforms.uAuroraColorA.value.set('#ff8ec8');
      this.skyMat.uniforms.uAuroraColorB.value.set('#fde68a');
    } else if (auroraTier === 'romance_pink') {
      this.skyMat.uniforms.uAuroraColorA.value.set('#f472b6');
      this.skyMat.uniforms.uAuroraColorB.value.set('#a78bfa');
    } else {
      this.skyMat.uniforms.uAuroraColorA.value.set('#38bdf8');
      this.skyMat.uniforms.uAuroraColorB.value.set('#52f2c8');
    }

    // Move directional sun/moon light relative to player for crisp shadows & specular reflections
    this.sunLight.position.set(
      playerPos.x + this._sunDir.x * 160,
      playerPos.y + Math.max(38, this._sunDir.y * 160),
      playerPos.z + this._sunDir.z * 160
    );
    this.sunLight.target.position.copy(playerPos);
    this.sunLight.target.updateMatrixWorld();
  }
}
