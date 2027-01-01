import { BUILDINGS } from './buildings';
import {
  drawDetailedEnemy,
  drawDetailedHeroine,
  drawDetailedPlayer,
  drawDetailedSpiritPet,
} from './characterSprites';
import { HEROINE_MAP } from './heroines';
import { SPIRIT_PETS } from './pets';
import {
  AncientPillar,
  BuildingId,
  DynamicLight,
  EnemyEntity,
  FloatingText,
  HeroineState,
  LightningArc,
  NightTrace,
  Particle,
  PlacedBuilding,
  PlayerState,
  Projectile,
  Shockwave,
  SpellElement,
  SpiritPetState,
  TileChemistryState,
  WorldNode,
} from './types';
import { BIOME_META, getBiomeAt, isWaterTile, terrainNoise, TILE_SIZE, WORLD_SIZE, WORLD_TILES } from './worldGen';

export interface RenderContextState {
  player: PlayerState;
  activeSpellElement: SpellElement;
  heroines: HeroineState[];
  activeHeroineIds: Set<string>;
  pet: SpiritPetState;
  nodes: WorldNode[];
  buildings: PlacedBuilding[];
  pillars: AncientPillar[];
  nightTraces: NightTrace[];
  tileEffects: Map<string, TileChemistryState>;
  enemies: EnemyEntity[];
  projectiles: Projectile[];
  lightningArcs: LightningArc[];
  shockwaves: Shockwave[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  timeOfDay: number;
  isAurora: boolean;
  auroraTier: 'cold_blue' | 'romance_pink' | 'vow_gold';
  elapsed: number;
  shakeOffset: { x: number; y: number };
  buildMode: boolean;
  selectedBuilding: BuildingId;
  ceremonyActive: boolean;
  ceremonyAct: number;
  ultimateFlash: number;
  holdingHand: boolean;
}

export class LightingRenderer {
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;
  private bloomCanvas: HTMLCanvasElement;
  private bloomCtx: CanvasRenderingContext2D;

  constructor() {
    this.lightCanvas = document.createElement('canvas');
    const ctx = this.lightCanvas.getContext('2d');
    if (!ctx) throw new Error('Failed to create offscreen lightmap canvas');
    this.lightCtx = ctx;

    this.bloomCanvas = document.createElement('canvas');
    const bloomCtx = this.bloomCanvas.getContext('2d');
    if (!bloomCtx) throw new Error('Failed to create bloom canvas');
    this.bloomCtx = bloomCtx;
  }

  public render(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    state: RenderContextState
  ): void {
    const camX = state.player.x - width * 0.5 + state.shakeOffset.x;
    const camY = state.player.y - height * 0.5 + state.shakeOffset.y;

    ctx.save();
    ctx.clearRect(0, 0, width, height);

    // 1. Biome Terrain + Codex Tile Chemistry (Ice Bridges, Steam Screens, Conductive Circuits, Burning Grass, Bloom Paths)
    this.drawTerrainAndChemistry(ctx, width, height, camX, camY, state);
    this.drawBiomeAtmosphere(ctx, width, height, camX, camY, state);

    // 2. Build Mode Hologram Ghost Preview
    if (state.buildMode) {
      this.drawBuildPreview(ctx, camX, camY, state.player, state.selectedBuilding, state.elapsed);
    }

    // 3. Y-Sorted World Entities
    const drawList: { y: number; draw: () => void }[] = [];

    for (const pillar of state.pillars) {
      if (pillar.x < camX - 100 || pillar.x > camX + width + 100 || pillar.y < camY - 100 || pillar.y > camY + height + 100) {
        continue;
      }
      drawList.push({
        y: pillar.y,
        draw: () => this.drawAncientPillar(ctx, pillar, camX, camY, state.elapsed),
      });
    }

    for (const trace of state.nightTraces) {
      if (trace.collected) continue;
      if (trace.x < camX - 80 || trace.x > camX + width + 80 || trace.y < camY - 80 || trace.y > camY + height + 80) {
        continue;
      }
      drawList.push({
        y: trace.y,
        draw: () => this.drawNightTrace(ctx, trace, camX, camY, state.elapsed),
      });
    }

    for (const b of state.buildings) {
      if (b.x < camX - 180 || b.x > camX + width + 180 || b.y < camY - 180 || b.y > camY + height + 180) {
        continue;
      }
      drawList.push({
        y: b.y,
        draw: () => this.drawBuilding(ctx, b, camX, camY, state.elapsed, state.ceremonyActive && state.ceremonyAct >= 3),
      });
    }

    for (const node of state.nodes) {
      if (node.respawnTimer > 0) continue;
      if (node.handholdOnly && !state.holdingHand) continue;
      if (node.x < camX - 90 || node.x > camX + width + 90 || node.y < camY - 90 || node.y > camY + height + 90) {
        continue;
      }
      drawList.push({
        y: node.y,
        draw: () => this.drawWorldNode(ctx, node, camX, camY, state.elapsed),
      });
    }

    for (const e of state.enemies) {
      if (e.x < camX - 120 || e.x > camX + width + 120 || e.y < camY - 120 || e.y > camY + height + 120) {
        continue;
      }
      drawList.push({
        y: e.y,
        draw: () => drawDetailedEnemy(ctx, e, camX, camY, state.elapsed),
      });
    }

    drawList.push({
      y: state.pet.y,
      draw: () => drawDetailedSpiritPet(ctx, state.pet, camX, camY, state.elapsed),
    });

    for (const h of state.heroines) {
      if (h.x < camX - 120 || h.x > camX + width + 120 || h.y < camY - 120 || h.y > camY + height + 120) {
        continue;
      }
      drawList.push({
        y: h.y,
        draw: () =>
          drawDetailedHeroine(
            ctx,
            h,
            camX,
            camY,
            state.elapsed,
            state.activeHeroineIds.has(h.id),
            state.player
          ),
      });
    }

    drawList.push({
      y: state.player.y,
      draw: () =>
        drawDetailedPlayer(
          ctx,
          state.player,
          camX,
          camY,
          state.elapsed,
          state.activeSpellElement
        ),
    });

    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) item.draw();

    // 4. Additive Bloom Pass (Projectiles, Lightning, Shockwaves, Luminous Particles)
    this.drawAdditiveEffects(ctx, width, height, camX, camY, state);

    // 5. Dual-Pass Offscreen Dynamic Darkness + Personality Light Cutouts & Colored Halos
    this.drawDynamicLightmap(ctx, width, height, camX, camY, state);

    // 6. Relationship-Driven Star-Tide Aurora (Cold Blue -> Romance Pink -> Vow Gold!)
    if (state.isAurora || state.ceremonyActive) {
      this.drawAuroraOverlay(ctx, width, height, state.elapsed, state.auroraTier, state.ceremonyActive);
    }

    // 7. Heroine Live Speech Bubbles & Floating Damage/Reaction Popups
    this.drawSpeechAndFloatingText(ctx, camX, camY, state);

    // 8. Ultimate / Crit Chromatic Flash
    if (state.ultimateFlash > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const grad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        15,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.72
      );
      grad.addColorStop(0, `rgba(255, 224, 248, ${state.ultimateFlash * 0.65})`);
      grad.addColorStop(0.5, `rgba(192, 132, 252, ${state.ultimateFlash * 0.35})`);
      grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }

    // 9. Compact Translucent Minimap
    this.drawMinimap(ctx, width, height, state);

    ctx.restore();
  }

  private drawTerrainAndChemistry(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    camX: number,
    camY: number,
    state: RenderContextState
  ): void {
    const startTx = Math.max(0, Math.floor(camX / TILE_SIZE) - 1);
    const endTx = Math.min(WORLD_TILES - 1, Math.ceil((camX + width) / TILE_SIZE) + 1);
    const startTy = Math.max(0, Math.floor(camY / TILE_SIZE) - 1);
    const endTy = Math.min(WORLD_TILES - 1, Math.ceil((camY + height) / TILE_SIZE) + 1);

    ctx.fillStyle = '#070a1b';
    ctx.fillRect(0, 0, width, height);

    for (let ty = startTy; ty <= endTy; ty++) {
      for (let tx = startTx; tx <= endTx; tx++) {
        const sx = Math.floor(tx * TILE_SIZE - camX);
        const sy = Math.floor(ty * TILE_SIZE - camY);
        const wx = (tx + 0.5) * TILE_SIZE;
        const wy = (ty + 0.5) * TILE_SIZE;
        const biome = getBiomeAt(wx, wy);
        const key = `${tx},${ty}`;
        const chem = state.tileEffects.get(key);
        const water = isWaterTile(tx, ty);

        const tileNoise = terrainNoise(tx, ty);
        if (water) {
          const shimmer = 0.5 + 0.5 * Math.sin(state.elapsed * 2.4 + tx * 0.7 + ty * 0.5);
          if (chem && chem.kind === 'frozen') {
            // Walkable luminous Ice Bridge!
            ctx.fillStyle = '#7dd3fc';
            ctx.fillRect(sx, sy, TILE_SIZE + 1, TILE_SIZE + 1);
            ctx.fillStyle = 'rgba(240, 253, 255, 0.55)';
            ctx.fillRect(sx + 4, sy + 4, TILE_SIZE - 8, TILE_SIZE - 8);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(sx + 8, sy + 12);
            ctx.lineTo(sx + 34, sy + 28);
            ctx.stroke();
          } else {
            const waterBase = biome === 'sakura' ? '#2c2052' : biome === 'crystal' ? '#123f5b' : '#0d304d';
            const waterDeep = biome === 'sakura' ? '#17152f' : '#082239';
            const waterGrad = ctx.createLinearGradient(sx, sy, sx, sy + TILE_SIZE);
            waterGrad.addColorStop(0, waterBase);
            waterGrad.addColorStop(1, waterDeep);
            ctx.fillStyle = waterGrad;
            ctx.fillRect(sx, sy, TILE_SIZE + 1, TILE_SIZE + 1);
            ctx.fillStyle =
              biome === 'sakura'
                ? `rgba(255, 166, 220, ${0.12 + shimmer * 0.16})`
                : `rgba(103, 232, 249, ${0.11 + shimmer * 0.15})`;
            ctx.fillRect(sx + 4 + tileNoise * 6, sy + 12 + shimmer * 5, TILE_SIZE - 16, 2);
            ctx.fillRect(sx + 14, sy + 30 - shimmer * 4, TILE_SIZE - 25, 1.2);

            const shore = [
              !isWaterTile(tx, ty - 1),
              !isWaterTile(tx + 1, ty),
              !isWaterTile(tx, ty + 1),
              !isWaterTile(tx - 1, ty),
            ];
            ctx.strokeStyle = biome === 'sakura' ? 'rgba(255, 190, 225, 0.3)' : 'rgba(148, 235, 255, 0.26)';
            ctx.lineWidth = 1.2;
            if (shore[0]) { ctx.beginPath(); ctx.moveTo(sx + 4, sy + 2); ctx.lineTo(sx + TILE_SIZE - 4, sy + 2); ctx.stroke(); }
            if (shore[1]) { ctx.beginPath(); ctx.moveTo(sx + TILE_SIZE - 2, sy + 4); ctx.lineTo(sx + TILE_SIZE - 2, sy + TILE_SIZE - 4); ctx.stroke(); }
            if (shore[2]) { ctx.beginPath(); ctx.moveTo(sx + 4, sy + TILE_SIZE - 2); ctx.lineTo(sx + TILE_SIZE - 4, sy + TILE_SIZE - 2); ctx.stroke(); }
            if (shore[3]) { ctx.beginPath(); ctx.moveTo(sx + 2, sy + 4); ctx.lineTo(sx + 2, sy + TILE_SIZE - 4); ctx.stroke(); }
          }
        } else {
          const meta = BIOME_META[biome];
          ctx.fillStyle = tileNoise < 0.32 ? meta.groundA : tileNoise > 0.69 ? meta.groundC : meta.groundB;
          ctx.fillRect(sx, sy, TILE_SIZE + 1, TILE_SIZE + 1);
          this.drawTerrainDetails(ctx, sx, sy, tx, ty, biome, tileNoise, state.elapsed);

          // Breathing moss glow (lights up dramatically when holding hands!)
          const hash = ((tx * 73856093) ^ (ty * 19349663)) & 15;
          if (hash === 3 || hash === 11) {
            const distPlayer = Math.hypot(wx - state.player.x, wy - state.player.y);
            const handBoost = state.holdingHand && distPlayer < 240 ? 2.4 : 1.0;
            const breath = (0.55 + 0.45 * Math.sin(state.elapsed * 2.2 + tx)) * handBoost;
            ctx.fillStyle = meta.ambientGlow;
            ctx.globalAlpha = Math.min(0.85, 0.5 * breath);
            ctx.beginPath();
            ctx.arc(sx + 24, sy + 24, (4.5 + (hash % 3) * 2) * (handBoost > 1 ? 1.3 : 1), 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
          } else if (hash === 7 && biome === 'ember') {
            ctx.strokeStyle = 'rgba(255, 128, 64, 0.36)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(sx + 8, sy + 14);
            ctx.lineTo(sx + 26, sy + 25);
            ctx.lineTo(sx + 38, sy + 36);
            ctx.stroke();
          }
        }

        // Overlay Codex tile chemistry effects
        if (chem) {
          const frac = Math.min(1, chem.timer / Math.max(0.5, chem.maxTimer));
          if (chem.kind === 'burning') {
            ctx.fillStyle = `rgba(251, 146, 60, ${0.38 * frac})`;
            ctx.fillRect(sx + 4, sy + 4, TILE_SIZE - 8, TILE_SIZE - 8);
          } else if (chem.kind === 'electrified') {
            ctx.strokeStyle = `rgba(253, 224, 71, ${0.85 * frac})`;
            ctx.lineWidth = 2;
            ctx.strokeRect(sx + 5, sy + 5, TILE_SIZE - 10, TILE_SIZE - 10);
          } else if (chem.kind === 'bloom_path') {
            ctx.fillStyle = `rgba(249, 168, 212, ${0.42 * frac})`;
            ctx.beginPath();
            ctx.arc(sx + 24, sy + 24, 14, 0, Math.PI * 2);
            ctx.fill();
          } else if (chem.kind === 'gravity_stone') {
            // Steam screen or gravity crystal field
            ctx.fillStyle = `rgba(226, 232, 255, ${0.34 * frac})`;
            ctx.beginPath();
            ctx.arc(sx + 24, sy + 24, 22, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
  }

  private drawBiomeAtmosphere(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    camX: number,
    camY: number,
    state: RenderContextState,
  ): void {
    const biome = getBiomeAt(state.player.x, state.player.y);
    const meta = BIOME_META[biome];
    const night = state.timeOfDay > 0.78 || state.timeOfDay < 0.2;

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const haze = ctx.createLinearGradient(0, 0, 0, height);
    haze.addColorStop(0, night ? 'rgba(45, 54, 112, 0.17)' : 'rgba(255, 205, 170, 0.08)');
    haze.addColorStop(0.48, 'rgba(0, 0, 0, 0)');
    haze.addColorStop(1, `${meta.ambientGlow.replace('0.16', '0.08').replace('0.18', '0.08').replace('0.2', '0.08')}`);
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, width, height);

    // Slow depth bands make the world feel humid and spatial instead of flat.
    ctx.globalAlpha = 0.18;
    for (let i = 0; i < 3; i++) {
      const bandY = height * (0.2 + i * 0.24) + Math.sin(state.elapsed * 0.16 + i * 2.2) * 18;
      const band = ctx.createLinearGradient(0, bandY - 28, width, bandY + 28);
      band.addColorStop(0, 'rgba(255,255,255,0)');
      band.addColorStop(0.5, meta.ambientGlow);
      band.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = band;
      ctx.fillRect(0, bandY - 30, width, 60);
    }

    const motifColor = biome === 'glade'
      ? '#fef3a6'
      : biome === 'sakura'
        ? '#ffc2e1'
        : biome === 'crystal'
          ? '#a5f3fc'
          : '#ffad66';
    ctx.globalAlpha = night ? 0.58 : 0.32;
    for (let i = 0; i < 24; i++) {
      const seed = terrainNoise(i * 17 + 3, i * 7 + 11);
      const drift = state.elapsed * (biome === 'sakura' ? 9 : biome === 'ember' ? 4 : 2.4);
      const x = ((seed * (width + 120) + drift * (0.35 + seed)) % (width + 120)) - 60;
      const y = ((terrainNoise(i * 13 + 5, i * 23 + 1) * height) + Math.sin(state.elapsed * 0.7 + i) * 12) % height;
      const size = 1.2 + seed * 2.6;
      ctx.fillStyle = motifColor;
      if (biome === 'sakura') {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(state.elapsed * 0.7 + i);
        ctx.beginPath();
        ctx.ellipse(0, 0, size * 1.8, size * 0.7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (biome === 'crystal') {
        ctx.beginPath();
        ctx.moveTo(x, y - size * 2);
        ctx.lineTo(x + size, y);
        ctx.lineTo(x, y + size * 2);
        ctx.lineTo(x - size, y);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawSoftBloom(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    camX: number,
    camY: number,
    state: RenderContextState,
  ): void {
    const scale = 0.5;
    const bw = Math.max(64, Math.ceil(width * scale));
    const bh = Math.max(64, Math.ceil(height * scale));
    if (this.bloomCanvas.width !== bw || this.bloomCanvas.height !== bh) {
      this.bloomCanvas.width = bw;
      this.bloomCanvas.height = bh;
    }

    const bctx = this.bloomCtx;
    bctx.save();
    bctx.clearRect(0, 0, bw, bh);
    bctx.globalCompositeOperation = 'lighter';
    const addGlow = (x: number, y: number, radius: number, color: string, alpha: number) => {
      const sx = (x - camX) * scale;
      const sy = (y - camY) * scale;
      if (sx < -radius || sx > bw + radius || sy < -radius || sy > bh + radius) return;
      const gradient = bctx.createRadialGradient(sx, sy, 0, sx, sy, radius * scale);
      gradient.addColorStop(0, `rgba(255,255,255,${alpha})`);
      gradient.addColorStop(0.3, color);
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      bctx.fillStyle = gradient;
      bctx.beginPath();
      bctx.arc(sx, sy, radius * scale, 0, Math.PI * 2);
      bctx.fill();
    };

    for (const projectile of state.projectiles) {
      addGlow(projectile.x, projectile.y, projectile.radius * 5.5, projectile.glowColor, 0.34);
    }
    for (const arc of state.lightningArcs) {
      const midpoint = arc.points[Math.floor(arc.points.length / 2)];
      if (midpoint) addGlow(midpoint.x, midpoint.y, 46, arc.glowColor, 0.26);
    }
    const bloomParticleCount = Math.min(48, state.particles.length);
    for (let i = 0; i < bloomParticleCount; i++) {
      const particle = state.particles[i];
      if (particle.kind === 'smoke' || particle.kind === 'heart' || particle.kind === 'petal') continue;
      addGlow(particle.x, particle.y, particle.size * 4.2, particle.color, 0.18 * particle.alpha);
    }
    bctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.42;
    ctx.drawImage(this.bloomCanvas, 0, 0, width, height);
    ctx.restore();
  }

  private drawTerrainDetails(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    tx: number,
    ty: number,
    biome: keyof typeof BIOME_META,
    variation: number,
    elapsed: number,
  ): void {
    const drift = Math.sin(elapsed * 0.35 + tx * 0.8 + ty * 0.4) * 1.4;
    ctx.save();
    ctx.globalAlpha = 0.28 + variation * 0.22;
    ctx.lineWidth = 1.2;

    if (biome === 'glade') {
      ctx.strokeStyle = variation > 0.5 ? '#4aa889' : '#2e6c68';
      for (let i = 0; i < 3; i++) {
        const x = sx + 8 + ((variation * 31 + i * 11) % 32);
        const y = sy + 38 - i * 5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + drift, y - 8, x + 3 + drift, y - 13);
        ctx.stroke();
      }
      ctx.fillStyle = '#6ee7b7';
      ctx.beginPath();
      ctx.arc(sx + 12 + variation * 26, sy + 12 + variation * 18, 1.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (biome === 'sakura') {
      ctx.fillStyle = variation > 0.5 ? '#f9a8d4' : '#9d5b9e';
      for (let i = 0; i < 3; i++) {
        const x = sx + 7 + ((variation * 29 + i * 13) % 34);
        const y = sy + 9 + ((variation * 19 + i * 7) % 28);
        ctx.beginPath();
        ctx.ellipse(x + drift, y, 3.2, 1.5, 0.4 + i * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (biome === 'crystal') {
      ctx.strokeStyle = variation > 0.52 ? '#6ee7ff' : '#667eea';
      ctx.beginPath();
      ctx.moveTo(sx + 10, sy + 39);
      ctx.lineTo(sx + 13 + variation * 5, sy + 28);
      ctx.lineTo(sx + 17, sy + 39);
      ctx.moveTo(sx + 31, sy + 16);
      ctx.lineTo(sx + 34 + variation * 4, sy + 10);
      ctx.lineTo(sx + 37, sy + 16);
      ctx.stroke();
      ctx.fillStyle = '#d8b4fe';
      ctx.fillRect(sx + 23, sy + 29, 2, 2);
    } else {
      ctx.strokeStyle = variation > 0.5 ? '#a34832' : '#6f2930';
      ctx.beginPath();
      ctx.moveTo(sx + 7, sy + 13 + variation * 10);
      ctx.lineTo(sx + 21, sy + 20);
      ctx.lineTo(sx + 16, sy + 34);
      ctx.moveTo(sx + 35, sy + 7);
      ctx.lineTo(sx + 29, sy + 18);
      ctx.stroke();
      ctx.fillStyle = '#fb923c';
      ctx.globalAlpha *= 0.7;
      ctx.beginPath();
      ctx.arc(sx + 8 + variation * 28, sy + 8 + variation * 24, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawAncientPillar(
    ctx: CanvasRenderingContext2D,
    pillar: AncientPillar,
    camX: number,
    camY: number,
    elapsed: number
  ): void {
    const sx = pillar.x - camX;
    const sy = pillar.y - camY;
    ctx.save();
    ctx.fillStyle = '#334155';
    ctx.fillRect(sx - 10, sy - 26, 20, 38);
    ctx.strokeStyle = pillar.lit ? '#fde68a' : '#64748b';
    ctx.lineWidth = 2;
    ctx.strokeRect(sx - 10, sy - 26, 20, 38);

    if (pillar.lit) {
      const pulse = 10 + Math.sin(elapsed * 8 + pillar.x) * 2.5;
      const g = ctx.createRadialGradient(sx, sy - 32, 2, sx, sy - 32, pulse * 1.8);
      g.addColorStop(0, '#fffbeb');
      g.addColorStop(0.5, '#fb923c');
      g.addColorStop(1, 'rgba(251,146,60,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sx, sy - 32, pulse * 1.8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
      ctx.beginPath();
      ctx.arc(sx, sy - 30, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawNightTrace(
    ctx: CanvasRenderingContext2D,
    trace: NightTrace,
    camX: number,
    camY: number,
    elapsed: number
  ): void {
    const sx = trace.x - camX;
    const sy = trace.y - camY + Math.sin(elapsed * 3 + trace.x) * 4;
    ctx.save();
    // Yeliuli's light-devouring dark-edged halo!
    ctx.fillStyle = 'rgba(10, 6, 24, 0.85)';
    ctx.beginPath();
    ctx.arc(sx, sy, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, 16, elapsed * 1.8, elapsed * 1.8 + Math.PI * 1.5);
    ctx.stroke();

    // Black luminous feather silhouette
    ctx.fillStyle = '#1e1b4b';
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(sx, sy, 10, 4.5, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private drawSpiritPet(
    ctx: CanvasRenderingContext2D,
    pet: SpiritPetState,
    camX: number,
    camY: number,
    elapsed: number
  ): void {
    const def = SPIRIT_PETS[pet.id];
    const sx = pet.x - camX;
    const sy = pet.y - camY + Math.sin(elapsed * 6.5) * 3.5;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const aura = ctx.createRadialGradient(sx, sy, 2, sx, sy, 22);
    aura.addColorStop(0, '#ffffff');
    aura.addColorStop(0.45, def.glowColor);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(sx, sy, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';

    ctx.font = '18px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(def.icon, sx, sy);

    if (pet.moodTimer > 0 && pet.emote) {
      ctx.font = '13px system-ui';
      ctx.fillText(pet.emote, sx, sy - 20);
    }
    ctx.restore();
  }

  private drawBuildPreview(
    ctx: CanvasRenderingContext2D,
    camX: number,
    camY: number,
    player: PlayerState,
    selectedBuilding: BuildingId,
    elapsed: number
  ): void {
    const targetX = player.x + player.facingX * 82;
    const targetY = player.y + player.facingY * 82;
    const tx = Math.floor(targetX / TILE_SIZE);
    const ty = Math.floor(targetY / TILE_SIZE);
    const sx = tx * TILE_SIZE - camX;
    const sy = ty * TILE_SIZE - camY;
    const pulse = 0.55 + 0.35 * Math.sin(elapsed * 6);
    const def = BUILDINGS[selectedBuilding];

    ctx.save();
    ctx.strokeStyle = def.lightColor;
    ctx.lineWidth = 2.5;
    ctx.globalAlpha = pulse;
    ctx.strokeRect(sx + 2, sy + 2, TILE_SIZE - 4, TILE_SIZE - 4);
    ctx.fillStyle = def.lightColor;
    ctx.globalAlpha = 0.16;
    ctx.fillRect(sx + 2, sy + 2, TILE_SIZE - 4, TILE_SIZE - 4);
    ctx.globalAlpha = 0.3;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(sx + TILE_SIZE * 0.5, sy + TILE_SIZE * 0.5, def.lightRadius * 0.45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  private drawWorldNode(
    ctx: CanvasRenderingContext2D,
    node: WorldNode,
    camX: number,
    camY: number,
    elapsed: number
  ): void {
    const sx = node.x - camX;
    const sy = node.y - camY;
    const sway = Math.sin(elapsed * 1.9 + node.phase) * 3;
    const pulse = 0.72 + 0.28 * Math.sin(elapsed * 3.1 + node.phase);

    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 12, node.radius * 0.85, node.radius * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();

    if (node.kind === 'handhold_dew') {
      // Glowing romantic Star Dew visible ONLY when holding hands!
      const grad = ctx.createRadialGradient(sx, sy - 6, 1, sx, sy - 6, 18);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.5, '#f9a8d4');
      grad.addColorStop(1, 'rgba(244, 114, 182, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy - 6, 18 * pulse, 0, Math.PI * 2);
      ctx.fill();
    } else if (node.kind === 'moon_tree') {
      ctx.fillStyle = '#3b2b4a';
      ctx.fillRect(sx - 5, sy - 14, 10, 26);
      const grad = ctx.createRadialGradient(sx + sway, sy - 26, 4, sx + sway, sy - 24, 30);
      grad.addColorStop(0, '#9bf6e1');
      grad.addColorStop(0.6, '#14b8a6');
      grad.addColorStop(1, '#0f4c5c');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx + sway, sy - 24, 24, 0, Math.PI * 2);
      ctx.fill();
    } else if (node.kind === 'sakura_bloom') {
      ctx.fillStyle = '#4a2b3f';
      ctx.fillRect(sx - 5, sy - 14, 10, 26);
      const grad = ctx.createRadialGradient(sx + sway, sy - 26, 4, sx + sway, sy - 24, 32);
      grad.addColorStop(0, '#ffe4f4');
      grad.addColorStop(0.55, '#f472b6');
      grad.addColorStop(1, '#831843');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx + sway, sy - 26, 26, 0, Math.PI * 2);
      ctx.arc(sx + sway + 14, sy - 18, 15, 0, Math.PI * 2);
      ctx.arc(sx + sway - 13, sy - 18, 14, 0, Math.PI * 2);
      ctx.fill();
    } else if (node.kind === 'crystal_vein') {
      this.drawCrystalShard(ctx, sx, sy + 6, 12, 34, '#bae6fd', '#0284c7');
      this.drawCrystalShard(ctx, sx - 12, sy + 8, 8, 22, '#ddd6fe', '#7c3aed');
      this.drawCrystalShard(ctx, sx + 11, sy + 8, 9, 24, '#a5f3fc', '#0ea5e9');
    } else if (node.kind === 'ember_spire') {
      this.drawCrystalShard(ctx, sx, sy + 8, 13, 34, '#fef08a', '#ea580c');
      this.drawCrystalShard(ctx, sx + 10, sy + 10, 8, 22, '#fdba74', '#dc2626');
    } else {
      ctx.fillStyle = `rgba(254, 240, 138, ${0.88 * pulse})`;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + elapsed * 0.6;
        ctx.beginPath();
        ctx.ellipse(sx + Math.cos(a) * 9, sy - 6 + Math.sin(a) * 9, 6, 3, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(sx, sy - 6, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawCrystalShard(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    topColor: string,
    botColor: string
  ): void {
    const grad = ctx.createLinearGradient(x, y - h, x, y);
    grad.addColorStop(0, topColor);
    grad.addColorStop(1, botColor);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    ctx.lineTo(x + w, y - h * 0.35);
    ctx.lineTo(x + w * 0.6, y);
    ctx.lineTo(x - w * 0.6, y);
    ctx.lineTo(x - w, y - h * 0.35);
    ctx.closePath();
    ctx.fill();
  }

  private drawBuilding(
    ctx: CanvasRenderingContext2D,
    b: PlacedBuilding,
    camX: number,
    camY: number,
    elapsed: number,
    ceremonyResonate: boolean
  ): void {
    const sx = b.x - camX;
    const sy = b.y - camY;
    const pulse = 0.78 + 0.22 * Math.sin(elapsed * 4 + b.tx);

    ctx.save();
    if (ceremonyResonate) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const beam = ctx.createLinearGradient(sx, sy, sx, sy - 160);
      beam.addColorStop(0, 'rgba(253, 230, 138, 0.55)');
      beam.addColorStop(1, 'rgba(244, 114, 182, 0)');
      ctx.fillStyle = beam;
      ctx.fillRect(sx - 12, sy - 160, 24, 160);
      ctx.restore();
    }

    switch (b.type) {
      case 'campfire': {
        ctx.fillStyle = '#47362e';
        ctx.beginPath();
        ctx.ellipse(sx, sy + 6, 18, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#7c4d3a';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(sx - 13, sy + 2);
        ctx.lineTo(sx + 13, sy + 9);
        ctx.moveTo(sx + 13, sy + 2);
        ctx.lineTo(sx - 13, sy + 9);
        ctx.stroke();
        const flameH = 22 + Math.sin(elapsed * 13) * 4;
        const grad = ctx.createRadialGradient(sx, sy - 2, 2, sx, sy - 6, flameH);
        grad.addColorStop(0, '#fffbeb');
        grad.addColorStop(0.45, '#fb923c');
        grad.addColorStop(1, 'rgba(239, 68, 68, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(sx, sy - 6, flameH * 0.78, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'beacon': {
        ctx.fillStyle = '#334155';
        ctx.fillRect(sx - 12, sy + 2, 24, 12);
        ctx.fillStyle = '#64748b';
        ctx.fillRect(sx - 5, sy - 24, 10, 28);
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(sx, sy - 28, 11 * pulse, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, sy - 28, 16, elapsed, elapsed + Math.PI * 1.4);
        ctx.stroke();
        break;
      }
      case 'sakura_tree': {
        ctx.fillStyle = '#5b2c43';
        ctx.fillRect(sx - 6, sy - 16, 12, 30);
        const sway = Math.sin(elapsed * 1.7 + b.tx) * 3;
        const grad = ctx.createRadialGradient(sx + sway, sy - 30, 6, sx + sway, sy - 28, 36);
        grad.addColorStop(0, '#fff1f8');
        grad.addColorStop(0.5, '#f9a8d4');
        grad.addColorStop(1, '#be185d');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(sx + sway, sy - 28, 30, 0, Math.PI * 2);
        ctx.arc(sx + sway - 17, sy - 18, 17, 0, Math.PI * 2);
        ctx.arc(sx + sway + 17, sy - 18, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(sx + sway + 16, sy - 6, 4.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
      case 'hot_spring': {
        ctx.fillStyle = '#4c3a57';
        ctx.beginPath();
        ctx.ellipse(sx, sy + 2, 32, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        const grad = ctx.createRadialGradient(sx, sy + 2, 4, sx, sy + 2, 26);
        grad.addColorStop(0, '#fbcfe8');
        grad.addColorStop(0.55, '#67e8f9');
        grad.addColorStop(1, '#312e81');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(sx, sy + 2, 26, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(sx, sy + 2, 10 + ((elapsed * 9) % 14), 6 + ((elapsed * 9) % 14) * 0.55, 0, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
      case 'gazebo': {
        ctx.fillStyle = 'rgba(253, 230, 138, 0.16)';
        ctx.beginPath();
        ctx.ellipse(sx, sy + 8, 34, 20, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(sx - 20, sy + 10);
        ctx.lineTo(sx - 20, sy - 22);
        ctx.moveTo(sx + 20, sy + 10);
        ctx.lineTo(sx + 20, sy - 22);
        ctx.stroke();
        const roof = ctx.createLinearGradient(sx, sy - 42, sx, sy - 18);
        roof.addColorStop(0, '#fef08a');
        roof.addColorStop(1, '#ec4899');
        ctx.fillStyle = roof;
        ctx.beginPath();
        ctx.moveTo(sx, sy - 44);
        ctx.lineTo(sx + 30, sy - 18);
        ctx.lineTo(sx - 30, sy - 18);
        ctx.closePath();
        ctx.fill();
        break;
      }
      case 'turret': {
        ctx.fillStyle = '#312e81';
        ctx.beginPath();
        ctx.arc(sx, sy + 4, 16, 0, Math.PI * 2);
        ctx.fill();
        const floatY = Math.sin(elapsed * 4.5 + b.tx) * 4;
        this.drawCrystalShard(ctx, sx, sy - 4 + floatY, 10, 26, '#f5d0fe', '#7c3aed');
        break;
      }
      case 'warp_obelisk': {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(sx, sy + 8, 22, 12, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#f472b6';
        ctx.beginPath();
        ctx.arc(sx, sy - 14, 16, elapsed * 2, elapsed * 2 + Math.PI * 1.3);
        ctx.stroke();
        this.drawCrystalShard(ctx, sx, sy + 4, 9, 34, '#e0f2fe', '#0284c7');
        break;
      }
      case 'crystal_wall': {
        const grad = ctx.createLinearGradient(sx - 20, sy - 20, sx + 20, sy + 18);
        grad.addColorStop(0, '#bae6fd');
        grad.addColorStop(0.5, '#38bdf8');
        grad.addColorStop(1, '#1e3a8a');
        ctx.fillStyle = grad;
        ctx.fillRect(sx - 21, sy - 16, 42, 32);
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(sx - 20, sy - 15, 40, 30);
        break;
      }
      case 'vow_altar': {
        ctx.strokeStyle = '#f9a8d4';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(sx, sy + 10, 34, 18, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sx, sy - 14, 24, elapsed, elapsed + Math.PI * 1.6);
        ctx.stroke();
        const floatY = Math.sin(elapsed * 3) * 4;
        ctx.fillStyle = '#ff9ad5';
        ctx.beginPath();
        ctx.moveTo(sx, sy - 26 + floatY);
        ctx.lineTo(sx + 13, sy - 12 + floatY);
        ctx.lineTo(sx, sy + 2 + floatY);
        ctx.lineTo(sx - 13, sy - 12 + floatY);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(sx, sy - 12 + floatY, 4.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
    }
    ctx.restore();
  }

  private drawPlayer(
    ctx: CanvasRenderingContext2D,
    p: PlayerState,
    camX: number,
    camY: number,
    elapsed: number
  ): void {
    const sx = p.x - camX;
    const sy = p.y - camY;
    const bob = Math.hypot(p.vx, p.vy) > 10 ? Math.sin(elapsed * 14) * 2.5 : Math.sin(elapsed * 3) * 1.2;

    for (const img of p.afterimages) {
      ctx.save();
      ctx.globalAlpha = img.alpha * 0.45;
      ctx.fillStyle = img.color;
      ctx.beginPath();
      ctx.arc(img.x - camX, img.y - camY - 8, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 14, 15, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rim light silhouette pop
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.72)';
    ctx.lineWidth = 2;
    const cloak = ctx.createLinearGradient(sx, sy - 16, sx, sy + 14);
    cloak.addColorStop(0, '#38bdf8');
    cloak.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = cloak;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 14 + bob);
    ctx.lineTo(sx + 13, sy + 12 + bob);
    ctx.lineTo(sx - 13, sy + 12 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fde2d0';
    ctx.beginPath();
    ctx.arc(sx, sy - 18 + bob, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(sx, sy - 21 + bob, 10, Math.PI, Math.PI * 2);
    ctx.fill();

    const staffX = sx + p.facingX * 16;
    const staffY = sy - 8 + p.facingY * 12 + bob;
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(staffX, staffY + 12);
    ctx.lineTo(staffX, staffY - 12);
    ctx.stroke();
    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath();
    ctx.arc(staffX, staffY - 14, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawHeroine(
    ctx: CanvasRenderingContext2D,
    h: HeroineState,
    camX: number,
    camY: number,
    elapsed: number,
    isActiveCompanion: boolean,
    player: PlayerState
  ): void {
    const def = HEROINE_MAP[h.id];
    const sx = h.x - camX;
    const sy = h.y - camY;
    const bob = Math.sin(elapsed * 4.5 + h.x * 0.02) * 2.4;

    ctx.save();
    // Hand-holding luminous starlight thread!
    if (h.holdingHand && isActiveCompanion) {
      const px = player.x - camX;
      const py = player.y - camY - 4;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = def.accentColor;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.quadraticCurveTo((px + sx) * 0.5, (py + sy) * 0.5 - 14 + Math.sin(elapsed * 6) * 4, sx, sy - 4);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.restore();
    }

    // Companion aura ring with Xiyin's prism rainbow edge!
    if (def.lightSignature === 'prism_rainbow') {
      const g = ctx.createLinearGradient(sx - 18, sy, sx + 18, sy);
      g.addColorStop(0, '#67e8f9');
      g.addColorStop(0.5, '#f472b6');
      g.addColorStop(1, '#fde047');
      ctx.strokeStyle = g;
    } else {
      ctx.strokeStyle = def.accentColor;
    }
    ctx.globalAlpha = isActiveCompanion ? 0.65 : 0.28;
    ctx.lineWidth = isActiveCompanion ? 2.2 : 1.2;
    ctx.beginPath();
    ctx.ellipse(sx, sy + 13, 17, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Flowing dress + Muse's fine additive Rim Light edge so she pops cleanly on small phones!
    const dress = ctx.createLinearGradient(sx, sy - 14, sx, sy + 14);
    dress.addColorStop(0, def.accentColor);
    dress.addColorStop(1, def.secondaryColor);
    ctx.fillStyle = dress;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 13 + bob);
    ctx.lineTo(sx + 14, sy + 12 + bob);
    ctx.lineTo(sx - 14, sy + 12 + bob);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = def.glowColor;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();

    // Flowing hair
    ctx.fillStyle = h.id === 'liyue' ? '#e2d9ff' : h.id === 'feiyan' ? '#fb7185' : '#67e8f9';
    ctx.beginPath();
    ctx.ellipse(sx, sy - 14 + bob, 12, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Face
    ctx.fillStyle = '#ffe7dc';
    ctx.beginPath();
    ctx.arc(sx, sy - 18 + bob, 9, 0, Math.PI * 2);
    ctx.fill();

    // Bangs
    ctx.fillStyle = h.id === 'liyue' ? '#d8b4fe' : h.id === 'feiyan' ? '#f43f5e' : '#22d3ee';
    ctx.beginPath();
    ctx.arc(sx, sy - 21 + bob, 9.5, Math.PI, Math.PI * 2);
    ctx.fill();

    // Floating weapon/charm (Feiyan's happy bouncing sword tassel!)
    const charmX = sx + Math.cos(elapsed * (h.id === 'feiyan' ? 4.2 : 2.5)) * 16;
    const charmY = sy - 12 + Math.sin(elapsed * 3.8) * 5;
    ctx.fillStyle = def.glowColor;
    ctx.beginPath();
    ctx.arc(charmX, charmY, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '600 11px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10, 12, 30, 0.75)';
    const label = `${def.name}${h.vowed ? ' 💍' : isActiveCompanion ? ' ♥' : ''}`;
    const tw = ctx.measureText(label).width + 12;
    ctx.beginPath();
    ctx.roundRect(sx - tw * 0.5, sy - 46, tw, 17, 8);
    ctx.fill();
    ctx.fillStyle = def.accentColor;
    ctx.fillText(label, sx, sy - 34);
    ctx.restore();
  }

  private drawEnemy(
    ctx: CanvasRenderingContext2D,
    e: EnemyEntity,
    camX: number,
    camY: number,
    elapsed: number
  ): void {
    const sx = e.x - camX;
    const sy = e.y - camY;
    const hover = Math.sin(elapsed * 4 + e.phase) * 4;

    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    ctx.beginPath();
    ctx.ellipse(sx, sy + e.radius * 0.75, e.radius * 0.9, e.radius * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();

    if (e.kind === 'eclipse_boss') {
      // Dark light-devouring outer corona + purple/rose rings
      ctx.strokeStyle = 'rgba(8, 4, 20, 0.9)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(sx, sy + hover, e.radius + 10, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#ff4d8d';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(sx, sy + hover, e.radius + 15, elapsed * 1.4, elapsed * 1.4 + Math.PI * 1.4);
      ctx.stroke();

      ctx.strokeStyle = '#a78bfa';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(sx, sy + hover, e.radius + 23, -elapsed, -elapsed + Math.PI * 1.2);
      ctx.stroke();

      const body = ctx.createRadialGradient(sx, sy + hover, 6, sx, sy + hover, e.radius);
      body.addColorStop(0, e.hitFlash > 0 ? '#ffffff' : '#fef08a');
      body.addColorStop(0.45, e.hitFlash > 0 ? '#ffffff' : '#9333ea');
      body.addColorStop(1, '#1e1b4b');
      ctx.fillStyle = body;
      ctx.beginPath();
      ctx.arc(sx, sy + hover, e.radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ff4d8d';
      ctx.beginPath();
      ctx.ellipse(sx, sy + hover, 14, 7, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const grad = ctx.createRadialGradient(sx, sy + hover, 3, sx, sy + hover, e.radius);
      grad.addColorStop(0, e.hitFlash > 0 ? '#ffffff' : '#fff5f7');
      grad.addColorStop(0.5, e.hitFlash > 0 ? '#ffffff' : e.color);
      grad.addColorStop(1, '#0f172a');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy + hover, e.radius, 0, Math.PI * 2);
      ctx.fill();

      if (e.statusElement) {
        ctx.strokeStyle =
          e.statusElement === 'fire'
            ? '#fb923c'
            : e.statusElement === 'ice'
              ? '#38bdf8'
              : e.statusElement === 'lightning'
                ? '#fde047'
                : '#e879f9';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(sx, sy + hover, e.radius + 6, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    if (e.hp < e.maxHp) {
      const bw = Math.max(32, e.radius * 1.8);
      const ratio = Math.max(0, e.hp / e.maxHp);
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(sx - bw * 0.5, sy - e.radius - 16, bw, 5);
      ctx.fillStyle = e.kind === 'eclipse_boss' ? '#ff4d8d' : '#f472b6';
      ctx.fillRect(sx - bw * 0.5, sy - e.radius - 16, bw * ratio, 5);
    }
    ctx.restore();
  }

  private drawAdditiveEffects(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    camX: number,
    camY: number,
    state: RenderContextState
  ): void {
    this.drawSoftBloom(ctx, width, height, camX, camY, state);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    for (const sw of state.shockwaves) {
      const alpha = Math.max(0, sw.life / sw.maxLife);
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = alpha * 0.85;
      ctx.lineWidth = sw.lineWidth * alpha;
      ctx.beginPath();
      ctx.arc(sw.x - camX, sw.y - camY, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (const p of state.projectiles) {
      const sx = p.x - camX;
      const sy = p.y - camY;
      if (p.trail.length > 1) {
        ctx.strokeStyle = p.glowColor;
        ctx.lineCap = 'round';
        for (let i = 1; i < p.trail.length; i++) {
          const frac = i / p.trail.length;
          ctx.globalAlpha = frac * 0.65;
          ctx.lineWidth = Math.max(2, p.radius * frac * 1.4);
          ctx.beginPath();
          ctx.moveTo(p.trail[i - 1].x - camX, p.trail[i - 1].y - camY);
          ctx.lineTo(p.trail[i].x - camX, p.trail[i].y - camY);
          ctx.stroke();
        }
      }

      ctx.globalAlpha = 0.9;
      const mult = p.form === 'vortex' ? 1.85 : 2.35;
      const grad = ctx.createRadialGradient(sx, sy, 1, sx, sy, p.radius * mult);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.4, p.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy, p.radius * mult, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const arc of state.lightningArcs) {
      if (arc.points.length < 2) continue;
      const alpha = Math.max(0, arc.life / arc.maxLife);
      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = arc.glowColor;
      ctx.lineWidth = arc.width * 2.6;
      ctx.beginPath();
      ctx.moveTo(arc.points[0].x - camX, arc.points[0].y - camY);
      for (let i = 1; i < arc.points.length; i++) {
        ctx.lineTo(arc.points[i].x - camX, arc.points[i].y - camY);
      }
      ctx.stroke();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.4, arc.width * 0.8);
      ctx.stroke();
    }

    for (const pt of state.particles) {
      const sx = pt.x - camX;
      const sy = pt.y - camY;
      const alpha = Math.max(0, (pt.life / pt.maxLife) * pt.alpha);
      ctx.globalAlpha = alpha;

      if (pt.kind === 'heart') {
        ctx.fillStyle = pt.color;
        const s = pt.size;
        ctx.beginPath();
        ctx.moveTo(sx, sy + s * 0.4);
        ctx.bezierCurveTo(sx - s, sy - s * 0.4, sx - s * 0.5, sy - s * 1.1, sx, sy - s * 0.35);
        ctx.bezierCurveTo(sx + s * 0.5, sy - s * 1.1, sx + s, sy - s * 0.4, sx, sy + s * 0.4);
        ctx.fill();
      } else if (pt.kind === 'petal' || pt.kind === 'feather') {
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(pt.angle || 0);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.size * 1.4, pt.size * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (pt.kind === 'star' || pt.kind === 'firework') {
        const grad = ctx.createRadialGradient(sx, sy, 0.5, sx, sy, pt.size * 2.5);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.4, pt.color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(sx, sy, pt.size * 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(sx, sy, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  private drawDynamicLightmap(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    camX: number,
    camY: number,
    state: RenderContextState
  ): void {
    // Color-graded day / golden-hour sunset / deep blue-violet starry night (never muddy pure black!)
    const isNight = state.timeOfDay > 0.8 || state.timeOfDay < 0.18;
    const isGoldenSunsetTime = state.timeOfDay > 0.58 && state.timeOfDay < 0.78;
    // Keep the golden-hour view readable while preserving a deeper blue night.
    const darkness = state.ceremonyActive ? 0.68 : isNight ? 0.61 : isGoldenSunsetTime ? 0.3 : 0.16;

    const scale = 0.35;
    const lw = Math.max(64, Math.ceil(width * scale));
    const lh = Math.max(64, Math.ceil(height * scale));
    if (this.lightCanvas.width !== lw || this.lightCanvas.height !== lh) {
      this.lightCanvas.width = lw;
      this.lightCanvas.height = lh;
    }

    const lctx = this.lightCtx;
    lctx.save();
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, lw, lh);

    const isGoldenSunset = state.timeOfDay > 0.62 && state.timeOfDay < 0.78 && !state.ceremonyActive;
    const bgGrad = lctx.createLinearGradient(0, 0, 0, lh);
    if (isGoldenSunset) {
      bgGrad.addColorStop(0, `rgba(68, 24, 58, ${darkness})`);
      bgGrad.addColorStop(1, `rgba(110, 48, 36, ${darkness * 0.88})`);
    } else {
      bgGrad.addColorStop(0, `rgba(10, 12, 42, ${darkness})`);
      bgGrad.addColorStop(1, `rgba(20, 14, 52, ${darkness * 0.94})`);
    }
    lctx.fillStyle = bgGrad;
    lctx.fillRect(0, 0, lw, lh);

    const lights: DynamicLight[] = [
      { x: state.player.x, y: state.player.y, radius: 245, color: '#8ce9ff', intensity: 0.92, signature: 'normal' },
      { x: state.pet.x, y: state.pet.y, radius: 135, color: SPIRIT_PETS[state.pet.id].glowColor, intensity: 0.75, signature: 'normal' },
    ];

    for (const h of state.heroines) {
      const def = HEROINE_MAP[h.id];
      const breath = def.lightSignature === 'lunar_breath' ? 0.88 + Math.sin(state.elapsed * 2.6) * 0.14 : 1;
      lights.push({
        x: h.x,
        y: h.y,
        radius: (state.activeHeroineIds.has(h.id) ? 215 : 145) * breath,
        color: def.glowColor,
        intensity: 0.84,
        signature: def.lightSignature,
      });
    }

    const flicker = 0.93 + Math.sin(state.elapsed * 11) * 0.07;
    const ceremonyBoost = state.ceremonyActive && state.ceremonyAct >= 3 ? 1.4 : 1;
    for (const bld of state.buildings) {
      const def = BUILDINGS[bld.type];
      lights.push({
        x: bld.x,
        y: bld.y,
        radius: def.lightRadius * (bld.type === 'campfire' ? flicker : 1) * ceremonyBoost,
        color: def.lightColor,
        intensity: def.lightIntensity,
      });
    }

    for (const pillar of state.pillars) {
      if (pillar.lit) {
        lights.push({ x: pillar.x, y: pillar.y - 24, radius: 240, color: '#fde68a', intensity: 0.95 });
      }
    }

    for (const p of state.projectiles) {
      lights.push({
        x: p.x,
        y: p.y,
        radius: p.form === 'vortex' ? 190 : 115,
        color: p.glowColor,
        intensity: 0.78,
      });
    }

    lctx.globalCompositeOperation = 'destination-out';
    for (const lt of lights) {
      const lx = (lt.x - camX) * scale;
      const ly = (lt.y - camY) * scale;
      const lr = lt.radius * scale;
      if (lx < -lr || lx > lw + lr || ly < -lr || ly > lh + lr) continue;
      const gCut = lctx.createRadialGradient(lx, ly, 0, lx, ly, lr);
      gCut.addColorStop(0, `rgba(0,0,0,${lt.intensity})`);
      gCut.addColorStop(0.55, `rgba(0,0,0,${lt.intensity * 0.5})`);
      gCut.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = gCut;
      lctx.beginPath();
      lctx.arc(lx, ly, lr, 0, Math.PI * 2);
      lctx.fill();
    }
    lctx.restore();

    ctx.drawImage(this.lightCanvas, 0, 0, width, height);

    // Subtle colored atmospheric bloom halos (with Xiyin prism ring!)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const lt of lights) {
      const sx = lt.x - camX;
      const sy = lt.y - camY;
      if (sx < -lt.radius || sx > width + lt.radius || sy < -lt.radius || sy > height + lt.radius) continue;
      const halo = ctx.createRadialGradient(sx, sy, 0, sx, sy, lt.radius * 0.6);
      halo.addColorStop(0, lt.color);
      if (lt.signature === 'prism_rainbow') {
        halo.addColorStop(0.5, '#f472b6');
      }
      halo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.14 * lt.intensity;
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(sx, sy, lt.radius * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawAuroraOverlay(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    elapsed: number,
    tier: 'cold_blue' | 'romance_pink' | 'vow_gold',
    ceremony: boolean
  ): void {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const yBase = height * (0.11 + i * 0.09) + Math.sin(elapsed * 0.75 + i * 2) * 24;
      const grad = ctx.createLinearGradient(0, yBase - 65, width, yBase + 65);
      if (ceremony || tier === 'vow_gold') {
        grad.addColorStop(0, 'rgba(244, 114, 182, 0)');
        grad.addColorStop(0.32, 'rgba(255, 165, 224, 0.2)');
        grad.addColorStop(0.65, 'rgba(253, 224, 71, 0.2)');
        grad.addColorStop(1, 'rgba(125, 211, 252, 0)');
      } else if (tier === 'romance_pink') {
        grad.addColorStop(0, 'rgba(125, 211, 252, 0)');
        grad.addColorStop(0.35, 'rgba(244, 114, 182, 0.17)');
        grad.addColorStop(0.7, 'rgba(192, 132, 252, 0.15)');
        grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      } else {
        grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
        grad.addColorStop(0.35, 'rgba(78, 242, 201, 0.14)');
        grad.addColorStop(0.7, 'rgba(125, 211, 252, 0.14)');
        grad.addColorStop(1, 'rgba(167, 139, 250, 0)');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, yBase - 50, width, 100);
    }
    ctx.restore();
  }

  private drawSpeechAndFloatingText(
    ctx: CanvasRenderingContext2D,
    camX: number,
    camY: number,
    state: RenderContextState
  ): void {
    ctx.save();
    for (const h of state.heroines) {
      if (h.speechTimer <= 0 || !h.speechText) continue;
      const sx = h.x - camX;
      const sy = h.y - camY - 62;
      const def = HEROINE_MAP[h.id];
      ctx.globalAlpha = Math.min(1, h.speechTimer * 1.6);
      ctx.font = '600 12px system-ui, -apple-system, sans-serif';
      const tw = Math.min(256, ctx.measureText(h.speechText).width + 20);
      ctx.fillStyle = 'rgba(12, 15, 36, 0.9)';
      ctx.strokeStyle = def.accentColor;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(sx - tw * 0.5, sy - 16, tw, 26, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff5fb';
      ctx.textAlign = 'center';
      ctx.fillText(h.speechText, sx, sy + 1, 238);
    }

    ctx.textAlign = 'center';
    for (const ft of state.floatingTexts) {
      ctx.globalAlpha = Math.max(0, Math.min(1, ft.life / (ft.maxLife * 0.45)));
      ctx.font = `800 ${Math.round(14 * ft.scale)}px system-ui, -apple-system, sans-serif`;
      ctx.fillStyle = 'rgba(5, 8, 22, 0.85)';
      ctx.fillText(ft.text, ft.x - camX + 1.5, ft.y - camY + 1.5);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x - camX, ft.y - camY);
    }
    ctx.restore();
  }

  private drawMinimap(
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    state: RenderContextState
  ): void {
    const size = width < 480 ? 70 : 92;
    const mx = width - size - 10;
    const my = height < 680 ? 58 : 66;

    ctx.save();
    ctx.fillStyle = 'rgba(8, 12, 32, 0.72)';
    ctx.strokeStyle = 'rgba(165, 243, 252, 0.32)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(mx, my, size, size, 12);
    ctx.fill();
    ctx.stroke();

    ctx.globalAlpha = 0.2;
    ctx.fillStyle = '#52f2c8';
    ctx.fillRect(mx + 4, my + 4, size * 0.46, size * 0.46);
    ctx.fillStyle = '#ff96ce';
    ctx.fillRect(mx + size * 0.5, my + 4, size * 0.46, size * 0.46);
    ctx.fillStyle = '#6ee7ff';
    ctx.fillRect(mx + 4, my + size * 0.5, size * 0.46, size * 0.46);
    ctx.fillStyle = '#ff9248';
    ctx.fillRect(mx + size * 0.5, my + size * 0.5, size * 0.46, size * 0.46);
    ctx.globalAlpha = 1;

    const mapPoint = (wx: number, wy: number) => ({
      x: mx + 4 + (wx / WORLD_SIZE) * (size - 8),
      y: my + 4 + (wy / WORLD_SIZE) * (size - 8),
    });

    ctx.fillStyle = '#fde68a';
    for (const b of state.buildings) {
      const pt = mapPoint(b.x, b.y);
      ctx.fillRect(pt.x - 1.2, pt.y - 1.2, 2.4, 2.4);
    }

    for (const e of state.enemies) {
      if (e.kind === 'eclipse_boss') {
        const pt = mapPoint(e.x, e.y);
        ctx.fillStyle = '#ff4d8d';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (const h of state.heroines) {
      const pt = mapPoint(h.x, h.y);
      ctx.fillStyle = HEROINE_MAP[h.id].accentColor;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }

    const pp = mapPoint(state.player.x, state.player.y);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(pp.x, pp.y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
