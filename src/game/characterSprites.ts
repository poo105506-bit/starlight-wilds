import { HEROINE_MAP } from './heroines';
import { SPIRIT_PETS } from './pets';
import { ELEMENT_META } from './spells';
import {
  EnemyEntity,
  HeroineState,
  PlayerState,
  SpellElement,
  SpiritPetState,
} from './types';

function drawEllipseShadow(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number): void {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 6, 18, 0.48)';
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Detailed multi-layer anime-fantasy Hero (Starlight Traveler) sprite
 * Features: stride legs, flowing starry cape, scarf tails, layered hair with highlight,
 * blinking eyes, directional flip/lean, and elemental crystal staff.
 */
export function drawDetailedPlayer(
  ctx: CanvasRenderingContext2D,
  p: PlayerState,
  camX: number,
  camY: number,
  elapsed: number,
  activeElement: SpellElement
): void {
  const sx = p.x - camX;
  const sy = p.y - camY;
  const speed = Math.hypot(p.vx, p.vy);
  const moving = speed > 14;
  const stride = moving ? Math.sin(elapsed * 13) : 0;
  const bob = moving ? Math.abs(Math.sin(elapsed * 13)) * -3.5 : Math.sin(elapsed * 3.1) * 1.6;
  const dir = p.facingX < -0.15 ? -1 : 1;
  const lean = moving ? Math.max(-0.14, Math.min(0.14, p.vx / 1800)) : 0;
  const elMeta = ELEMENT_META[activeElement];

  // Dash luminous trail silhouettes
  for (const img of p.afterimages) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = img.alpha * 0.42;
    const gx = img.x - camX;
    const gy = img.y - camY - 12;
    const grad = ctx.createRadialGradient(gx, gy, 2, gx, gy, 22);
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.5, img.color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(gx, gy, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawEllipseShadow(ctx, sx, sy + 18, 17, 7.5);

  ctx.save();
  ctx.translate(sx, sy + bob);
  ctx.rotate(lean);

  // 1. Flowing Starry Cloak (behind body)
  const cloakWave = Math.sin(elapsed * (moving ? 11 : 3.5)) * (moving ? 5 : 2.2);
  const cloakGrad = ctx.createLinearGradient(0, -12, 0, 18);
  cloakGrad.addColorStop(0, '#1e3a8a');
  cloakGrad.addColorStop(0.65, '#1e1b4b');
  cloakGrad.addColorStop(1, '#312e81');
  ctx.fillStyle = cloakGrad;
  ctx.beginPath();
  ctx.moveTo(-9 * dir, -10);
  ctx.quadraticCurveTo(-18 * dir + cloakWave * 0.5, 4, -15 * dir + cloakWave, 15);
  ctx.lineTo(13 * dir + cloakWave * 0.4, 15);
  ctx.quadraticCurveTo(15 * dir, 3, 9 * dir, -10);
  ctx.closePath();
  ctx.fill();
  // Gold cloak trim
  ctx.strokeStyle = 'rgba(253, 230, 138, 0.72)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // 2. Animated Striding Boots & Legs
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.roundRect(-6.5, 7 + stride * 3.8, 5, 10, 2.5);
  ctx.roundRect(1.5, 7 - stride * 3.8, 5, 10, 2.5);
  ctx.fill();
  // Boot gold cuffs
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(-6.5, 11 + stride * 3.8, 5, 1.8);
  ctx.fillRect(1.5, 11 - stride * 3.8, 5, 1.8);

  // 3. Fitted Astral Tunic & Belt
  const tunicGrad = ctx.createLinearGradient(0, -12, 0, 11);
  tunicGrad.addColorStop(0, '#f8fafc');
  tunicGrad.addColorStop(0.55, '#bae6fd');
  tunicGrad.addColorStop(1, '#38bdf8');
  ctx.fillStyle = tunicGrad;
  ctx.beginPath();
  ctx.moveTo(-8, -10);
  ctx.lineTo(8, -10);
  ctx.lineTo(10, 10);
  ctx.lineTo(-10, 10);
  ctx.closePath();
  ctx.fill();

  // Sash & glowing star brooch
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-9, 2, 18, 3.2);
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(0, 3.6, 2.6, 0, Math.PI * 2);
  ctx.fill();

  // Fluttering sky-blue scarf tail
  ctx.strokeStyle = '#67e8f9';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-2 * dir, -9);
  ctx.quadraticCurveTo(-14 * dir, -4 + cloakWave * 0.4, -18 * dir + cloakWave, 4);
  ctx.stroke();

  // 4. Anime Head & Layered Hair
  ctx.fillStyle = '#ffe5d4';
  ctx.beginPath();
  ctx.ellipse(0, -21, 10.5, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Back hair spikes
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(0, -23.5, 11.6, Math.PI * 0.9, Math.PI * 2.1);
  ctx.lineTo(11, -16);
  ctx.lineTo(7, -21);
  ctx.lineTo(-7, -21);
  ctx.lineTo(-11, -16);
  ctx.closePath();
  ctx.fill();

  // Eyes (with subtle periodic blink)
  const blinking = Math.sin(elapsed * 1.4) > 0.97;
  const eyeOffsetX = dir * 1.5;
  if (blinking) {
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-5.5 + eyeOffsetX, -20);
    ctx.lineTo(-2 + eyeOffsetX, -20);
    ctx.moveTo(2 + eyeOffsetX, -20);
    ctx.lineTo(5.5 + eyeOffsetX, -20);
    ctx.stroke();
  } else {
    for (const ex of [-3.8 + eyeOffsetX, 3.8 + eyeOffsetX]) {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(ex, -19.8, 2.1, 2.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(ex, -19.2, 1.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 0.6, -20.8, 0.85, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Layered bangs + cyan-white anime hair sheen
  ctx.fillStyle = '#25334a';
  ctx.beginPath();
  ctx.moveTo(-11, -23);
  ctx.quadraticCurveTo(-7, -33, 0, -33);
  ctx.quadraticCurveTo(8, -33, 11, -23);
  ctx.lineTo(8, -21);
  ctx.lineTo(4, -26);
  ctx.lineTo(0, -21);
  ctx.lineTo(-4, -26);
  ctx.lineTo(-8, -21);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(125, 211, 252, 0.72)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, -26, 7.2, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();

  // 5. Elemental Astral Staff (orbits smoothly toward facing vector & glows with selected spell element!)
  const staffAngle = Math.atan2(p.facingY, p.facingX);
  const stX = Math.cos(staffAngle) * 16;
  const stY = Math.sin(staffAngle) * 8 - 4;
  ctx.save();
  ctx.translate(stX, stY);
  ctx.rotate(dir * 0.22);

  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(0, 15);
  ctx.lineTo(0, -15);
  ctx.stroke();

  // Crescent finial
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -18, 6, 0.3, Math.PI * 1.7);
  ctx.stroke();

  // Floating elemental crystal core
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const orb = ctx.createRadialGradient(0, -18, 1, 0, -18, 11);
  orb.addColorStop(0, '#ffffff');
  orb.addColorStop(0.45, elMeta.color);
  orb.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = orb;
  ctx.beginPath();
  ctx.arc(0, -18, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();

  ctx.restore();
}

/**
 * Distinct handcrafted multi-layer anime-fantasy sprites for Liyue, Feiyan & Xiyin!
 */
export function drawDetailedHeroine(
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
  const speed = Math.hypot(h.vx, h.vy);
  const moving = speed > 12;
  const stride = moving ? Math.sin(elapsed * 12) : 0;
  const bob = moving ? Math.abs(Math.sin(elapsed * 12)) * -3.2 : Math.sin(elapsed * 3.4 + h.x * 0.02) * 1.8;
  const dir = player.x - h.x < -8 ? -1 : 1;
  const sway = Math.sin(elapsed * 3.2 + h.x * 0.04) * 3.2;

  // Hand-holding luminous starlight thread between fingertips!
  if (h.holdingHand && isActiveCompanion) {
    const px = player.x - camX;
    const py = player.y - camY - 2;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = def.accentColor;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.quadraticCurveTo((px + sx) * 0.5, (py + sy) * 0.5 - 12 + Math.sin(elapsed * 6) * 3.5, sx, sy - 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  // Ground shadow + signature aura ring
  drawEllipseShadow(ctx, sx, sy + 18, 16, 7);
  ctx.save();
  if (def.lightSignature === 'prism_rainbow') {
    const g = ctx.createLinearGradient(sx - 20, sy, sx + 20, sy);
    g.addColorStop(0, '#67e8f9');
    g.addColorStop(0.5, '#f472b6');
    g.addColorStop(1, '#fde047');
    ctx.strokeStyle = g;
  } else {
    ctx.strokeStyle = def.accentColor;
  }
  ctx.globalAlpha = isActiveCompanion ? 0.62 : 0.25;
  ctx.lineWidth = isActiveCompanion ? 2 : 1.2;
  ctx.beginPath();
  ctx.ellipse(sx, sy + 16, 19, 8.5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(sx, sy + bob);

  // 1. Character-Specific Flowing Back Hair
  if (h.id === 'liyue') {
    // Waist-length silky silver-violet flowing hair
    const hairGrad = ctx.createLinearGradient(0, -32, 0, 16);
    hairGrad.addColorStop(0, '#efeaff');
    hairGrad.addColorStop(0.55, '#d8b4fe');
    hairGrad.addColorStop(1, '#9d7bea');
    ctx.fillStyle = hairGrad;
    ctx.beginPath();
    ctx.moveTo(-12, -24);
    ctx.quadraticCurveTo(-18 + sway * 0.5, -2, -14 + sway, 14);
    ctx.quadraticCurveTo(0, 10, 14 + sway, 14);
    ctx.quadraticCurveTo(18 + sway * 0.5, -2, 12, -24);
    ctx.closePath();
    ctx.fill();
  } else if (h.id === 'feiyan') {
    // High fiery crimson ponytail + fluttering twin gold-edged ribbons!
    const bounce = Math.sin(elapsed * 7.5) * 3.2;
    const hairGrad = ctx.createLinearGradient(0, -34, 0, 10);
    hairGrad.addColorStop(0, '#fda4af');
    hairGrad.addColorStop(0.5, '#f43f5e');
    hairGrad.addColorStop(1, '#9f1239');
    ctx.fillStyle = hairGrad;
    // Dynamic high ponytail swaying opposite facing direction
    ctx.beginPath();
    ctx.moveTo(-6 * dir, -28);
    ctx.quadraticCurveTo(-22 * dir, -26 + bounce, -20 * dir + sway, -2 + bounce);
    ctx.quadraticCurveTo(-12 * dir, -8, -8 * dir, -20);
    ctx.closePath();
    ctx.fill();
    // Twin red-gold ribbons
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-8 * dir, -28);
    ctx.quadraticCurveTo(-16 * dir, -20 + bounce, -19 * dir, -10 + bounce);
    ctx.stroke();
  } else {
    // Xiyin: playful wavy aqua-teal bob hair
    const hairGrad = ctx.createLinearGradient(0, -30, 0, 0);
    hairGrad.addColorStop(0, '#cffafe');
    hairGrad.addColorStop(0.5, '#22d3ee');
    hairGrad.addColorStop(1, '#0e7490');
    ctx.fillStyle = hairGrad;
    ctx.beginPath();
    ctx.ellipse(0, -18, 13.5, 13.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Animated Legs & Boots
  ctx.fillStyle = '#ffe5d4';
  ctx.fillRect(-5.2, 7 + stride * 3, 3.8, 7);
  ctx.fillRect(1.6, 7 - stride * 3, 3.8, 7);
  ctx.fillStyle = h.id === 'liyue' ? '#f8fafc' : h.id === 'feiyan' ? '#881337' : '#155e75';
  ctx.beginPath();
  ctx.roundRect(-5.8, 11 + stride * 3, 4.8, 6.5, 2);
  ctx.roundRect(1.2, 11 - stride * 3, 4.8, 6.5, 2);
  ctx.fill();

  // 3. Signature Layered Dresses + Rim Light!
  if (h.id === 'liyue') {
    const dress = ctx.createLinearGradient(0, -12, 0, 14);
    dress.addColorStop(0, '#ffffff');
    dress.addColorStop(0.45, '#e9d5ff');
    dress.addColorStop(1, '#6d28d9');
    ctx.fillStyle = dress;
    ctx.beginPath();
    ctx.moveTo(-7, -10);
    ctx.lineTo(7, -10);
    ctx.quadraticCurveTo(15, 2, 15 + sway * 0.3, 13);
    ctx.quadraticCurveTo(0, 16, -15 + sway * 0.3, 13);
    ctx.quadraticCurveTo(-15, 2, -7, -10);
    ctx.closePath();
    ctx.fill();
    // Golden celestial ribbon sash
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-8, -1);
    ctx.quadraticCurveTo(0, 4, 8, -1);
    ctx.stroke();
  } else if (h.id === 'feiyan') {
    const armorDress = ctx.createLinearGradient(0, -12, 0, 12);
    armorDress.addColorStop(0, '#fb7185');
    armorDress.addColorStop(0.55, '#be123c');
    armorDress.addColorStop(1, '#4c0519');
    ctx.fillStyle = armorDress;
    ctx.beginPath();
    ctx.moveTo(-7.5, -10);
    ctx.lineTo(7.5, -10);
    ctx.lineTo(13, 11);
    ctx.lineTo(0, 8);
    ctx.lineTo(-13, 11);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fdba74';
    ctx.lineWidth = 1.7;
    ctx.stroke();
    // White sash & gold flame emblem
    ctx.fillStyle = '#fff7ed';
    ctx.fillRect(-7.5, -1, 15, 3);
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(0, 0.5, 2.8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Xiyin alchemist capelet & pleated teal skirt + bow
    const dress = ctx.createLinearGradient(0, -12, 0, 12);
    dress.addColorStop(0, '#e0f2fe');
    dress.addColorStop(0.5, '#0891b2');
    dress.addColorStop(1, '#164e63');
    ctx.fillStyle = dress;
    ctx.beginPath();
    ctx.moveTo(-8, -10);
    ctx.lineTo(8, -10);
    ctx.lineTo(14, 11);
    ctx.lineTo(-14, 11);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // Pink alchemist bow at collar
    ctx.fillStyle = '#f472b6';
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(-5, -11);
    ctx.lineTo(-5, -5);
    ctx.closePath();
    ctx.moveTo(0, -8);
    ctx.lineTo(5, -11);
    ctx.lineTo(5, -5);
    ctx.closePath();
    ctx.fill();
  }

  // 4. Expressive Anime Face + Eyes + Blush
  ctx.fillStyle = '#ffeadf';
  ctx.beginPath();
  ctx.ellipse(0, -21, 10, 9.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Warm cheek blush when holding hands, blushing, or vowed!
  if (h.holdingHand || h.mood === 'blush' || h.mood === 'vow' || h.mood === 'jealous') {
    ctx.fillStyle = 'rgba(251, 113, 133, 0.5)';
    ctx.beginPath();
    ctx.ellipse(-5.5, -17.8, 2.6, 1.4, 0, 0, Math.PI * 2);
    ctx.ellipse(5.5, -17.8, 2.6, 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Expressive anime eyes with dual highlight
  const eyeColor = h.id === 'liyue' ? '#8b5cf6' : h.id === 'feiyan' ? '#f59e0b' : '#06b6d4';
  const blinking = Math.sin(elapsed * 1.3 + h.id.length) > 0.965;
  if (blinking || h.mood === 'happy') {
    ctx.strokeStyle = '#1e1b4b';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.arc(-3.7, -19.5, 2.5, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(3.7, -19.5, 2.5, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  } else {
    for (const ex of [-3.7, 3.7]) {
      ctx.fillStyle = '#1e1b4b';
      ctx.beginPath();
      ctx.ellipse(ex, -20, 2.3, 3.0, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = eyeColor;
      ctx.beginPath();
      ctx.arc(ex, -19.4, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 0.7, -21, 0.95, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Front hair bangs + crown/accessories
  ctx.fillStyle = h.id === 'liyue' ? '#d8b4fe' : h.id === 'feiyan' ? '#f43f5e' : '#22d3ee';
  ctx.beginPath();
  ctx.moveTo(-11, -22);
  ctx.quadraticCurveTo(-8, -33, 0, -33);
  ctx.quadraticCurveTo(8, -33, 11, -22);
  ctx.lineTo(7, -21);
  ctx.lineTo(3.5, -26);
  ctx.lineTo(0, -21);
  ctx.lineTo(-3.5, -26);
  ctx.lineTo(-7, -21);
  ctx.closePath();
  ctx.fill();

  // Hair angel-ring specular sheen
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, -26.5, 6.8, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();

  // Signature headgear
  if (h.id === 'liyue') {
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(7, -30, 3.6, 0.4, Math.PI * 1.75);
    ctx.fill();
  } else if (h.id === 'feiyan') {
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.moveTo(-10, -27);
    ctx.lineTo(-14, -33);
    ctx.lineTo(-6, -30);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#f472b6';
    ctx.beginPath();
    ctx.moveTo(8, -31);
    ctx.lineTo(12, -27);
    ctx.lineTo(8, -23);
    ctx.lineTo(4, -27);
    ctx.closePath();
    ctx.fill();
  }

  // 5. Floating Signature Weapon / Artifact beside her!
  const wx = dir * 18;
  const wy = -8 + Math.sin(elapsed * 3.5) * 4;
  ctx.save();
  ctx.translate(wx, wy);
  if (h.id === 'liyue') {
    // Floating Lunar Lantern
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (h.id === 'feiyan') {
    // Blazing Phoenix Blade
    ctx.rotate(-0.55 * dir);
    const blade = ctx.createLinearGradient(0, -14, 0, 12);
    blade.addColorStop(0, '#fef08a');
    blade.addColorStop(0.5, '#fb7185');
    blade.addColorStop(1, '#dc2626');
    ctx.fillStyle = blade;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(3, 6);
    ctx.lineTo(-3, 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(-5, 5, 10, 2.4);
  } else {
    // Floating Crystal Grimoire
    ctx.fillStyle = '#164e63';
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(-6, -5, 12, 10, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f472b6';
    ctx.beginPath();
    ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Nameplate + bond symbol
  ctx.font = '600 11px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  const label = `${def.name}${h.vowed ? ' 💍' : isActiveCompanion ? ' ♥' : ''}`;
  const tw = ctx.measureText(label).width + 14;
  ctx.fillStyle = 'rgba(10, 13, 34, 0.78)';
  ctx.beginPath();
  ctx.roundRect(-tw * 0.5, -52, tw, 18, 9);
  ctx.fill();
  ctx.strokeStyle = `${def.accentColor}88`;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = def.accentColor;
  ctx.fillText(label, 0, -39.5);

  ctx.restore();
}

/**
 * Hand-drawn luminous vector Spirit Pets (NO system emojis on canvas!)
 */
export function drawDetailedSpiritPet(
  ctx: CanvasRenderingContext2D,
  pet: SpiritPetState,
  camX: number,
  camY: number,
  elapsed: number
): void {
  const def = SPIRIT_PETS[pet.id];
  const sx = pet.x - camX;
  const sy = pet.y - camY + Math.sin(elapsed * 5.8) * 3.5;
  const wag = Math.sin(elapsed * 10) * 5;

  drawEllipseShadow(ctx, sx, pet.y - camY + 12, 10, 4.5);

  ctx.save();
  ctx.translate(sx, sy);

  // Soft outer luminous halo
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 20);
  halo.addColorStop(0, '#ffffff');
  halo.addColorStop(0.4, def.glowColor);
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (pet.id === 'firefly_fox') {
    // Fluffy glowing tail
    ctx.fillStyle = def.glowColor;
    ctx.beginPath();
    ctx.ellipse(-11, 2 + wag * 0.3, 8, 4.5, -0.4, 0, Math.PI * 2);
    ctx.fill();
    // Fox body & cute pointed ears
    ctx.fillStyle = '#e6fffa';
    ctx.beginPath();
    ctx.ellipse(0, 2, 8.5, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-6, -3);
    ctx.lineTo(-9, -12);
    ctx.lineTo(-1, -5);
    ctx.moveTo(6, -3);
    ctx.lineTo(9, -12);
    ctx.lineTo(1, -5);
    ctx.fill();
  } else if (pet.id === 'sakura_finch') {
    // Glowing pink wings flapping
    const flap = Math.sin(elapsed * 16) * 5;
    ctx.fillStyle = '#fbcfe8';
    ctx.beginPath();
    ctx.ellipse(-9, -2 + flap * 0.4, 7, 3.5, -0.5, 0, Math.PI * 2);
    ctx.ellipse(9, -2 + flap * 0.4, 7, 3.5, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff1f8';
    ctx.beginPath();
    ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(0, 1);
    ctx.lineTo(3, 3.5);
    ctx.lineTo(-3, 3.5);
    ctx.closePath();
    ctx.fill();
  } else if (pet.id === 'crystal_turtle') {
    // Faceted crystal dome shell
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(0, 1, 9.5, Math.PI, Math.PI * 2);
    ctx.lineTo(9.5, 5);
    ctx.lineTo(-9.5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(4, -2);
    ctx.lineTo(-4, -2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.arc(10, 2, 4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Ember Cat with flame-tipped tail & cat ears
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-7, 2);
    ctx.quadraticCurveTo(-15, -4 + wag * 0.4, -12, -10);
    ctx.stroke();
    ctx.fillStyle = '#ffedd5';
    ctx.beginPath();
    ctx.arc(0, 1, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-6, -4);
    ctx.lineTo(-8, -11);
    ctx.lineTo(-2, -6);
    ctx.moveTo(6, -4);
    ctx.lineTo(8, -11);
    ctx.lineTo(2, -6);
    ctx.fill();
  }

  // Cute sparkling eyes
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(-2.8, 0.5, 1.4, 0, Math.PI * 2);
  ctx.arc(2.8, 0.5, 1.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Detailed multi-part Enemies & Towering Eclipse Colossus Boss!
 */
export function drawDetailedEnemy(
  ctx: CanvasRenderingContext2D,
  e: EnemyEntity,
  camX: number,
  camY: number,
  elapsed: number
): void {
  const sx = e.x - camX;
  const sy = e.y - camY;
  const hover = Math.sin(elapsed * 3.8 + e.phase) * 4.5;
  const flash = e.hitFlash > 0;

  drawEllipseShadow(ctx, sx, sy + e.radius * 0.85, e.radius * 0.92, e.radius * 0.42);

  ctx.save();
  ctx.translate(sx, sy + hover);

  if (e.kind === 'eclipse_boss') {
    // Rotating Triple Eclipse Rune Rings + Floating Armored Shoulders + Black-Hole Core!
    ctx.strokeStyle = 'rgba(8, 4, 24, 0.92)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 10, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#ff4d8d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 16, elapsed * 1.5, elapsed * 1.5 + Math.PI * 1.4);
    ctx.stroke();

    ctx.strokeStyle = '#a78bfa';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 25, -elapsed * 1.1, -elapsed * 1.1 + Math.PI * 1.2);
    ctx.stroke();

    // Floating Armored Gauntlets
    const armY = Math.sin(elapsed * 3) * 8;
    for (const side of [-1, 1]) {
      ctx.fillStyle = flash ? '#ffffff' : '#312e81';
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(side * (e.radius + 18), -16 + armY * side);
      ctx.lineTo(side * (e.radius + 32), 6 + armY * side);
      ctx.lineTo(side * (e.radius + 10), 22 + armY * side);
      ctx.lineTo(side * (e.radius + 2), 0 + armY * side);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Main Celestial Armor Hull
    const hull = ctx.createRadialGradient(0, -6, 6, 0, 0, e.radius);
    hull.addColorStop(0, flash ? '#ffffff' : '#fef08a');
    hull.addColorStop(0.4, flash ? '#ffffff' : '#7e22ce');
    hull.addColorStop(1, '#1e1b4b');
    ctx.fillStyle = hull;
    ctx.beginPath();
    ctx.moveTo(0, -e.radius - 6);
    ctx.lineTo(e.radius, -10);
    ctx.lineTo(e.radius * 0.72, e.radius);
    ctx.lineTo(-e.radius * 0.72, e.radius);
    ctx.lineTo(-e.radius, -10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f472b6';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Glowing Eclipse Slit Eye
    ctx.fillStyle = '#09071a';
    ctx.beginPath();
    ctx.ellipse(0, -4, 18, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff4d8d';
    ctx.beginPath();
    ctx.ellipse(0, -4, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, -4, 3.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'crystal_golem') {
    // Faceted Floating Crystal Guardian
    ctx.fillStyle = flash ? '#ffffff' : '#1e3a8a';
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(18, -8);
    ctx.lineTo(12, 18);
    ctx.lineTo(-12, 18);
    ctx.lineTo(-18, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Floating prism fists
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(-22, Math.sin(elapsed * 5) * 4, 6, 0, Math.PI * 2);
    ctx.arc(22, -Math.sin(elapsed * 5) * 4, 6, 0, Math.PI * 2);
    ctx.fill();
    // Visor glow
    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(-8, -8, 16, 4);
  } else if (e.kind === 'ember_hound') {
    // Blazing Shadow Beast with Flame Mane
    const body = ctx.createRadialGradient(0, 0, 3, 0, 0, 20);
    body.addColorStop(0, flash ? '#ffffff' : '#fef08a');
    body.addColorStop(0.55, '#ef4444');
    body.addColorStop(1, '#450a0a');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(-18, -8);
    ctx.lineTo(-10, -20);
    ctx.lineTo(0, -11);
    ctx.lineTo(10, -20);
    ctx.lineTo(18, -8);
    ctx.lineTo(14, 14);
    ctx.lineTo(-14, 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(-5, -4, 2.5, 0, Math.PI * 2);
    ctx.arc(5, -4, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Spirit Fox / Luminescent Shadow Wisp with flowing tail wisps
    ctx.fillStyle = flash ? '#ffffff' : e.color;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius * 0.88, 0, Math.PI * 2);
    ctx.fill();
    // Fox/Spirit Ears
    ctx.beginPath();
    ctx.moveTo(-11, -7);
    ctx.lineTo(-14, -21);
    ctx.lineTo(-3, -12);
    ctx.moveTo(11, -7);
    ctx.lineTo(14, -21);
    ctx.lineTo(3, -12);
    ctx.fill();
    // Glowing Spirit Eyes
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(-4.5, -2, 2.4, 3.2, 0, 0, Math.PI * 2);
    ctx.ellipse(4.5, -2, 2.4, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Elemental combo primer ring
  if (e.statusElement) {
    ctx.strokeStyle = ELEMENT_META[e.statusElement].color;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 7, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Crisp HP bar if damaged
  if (e.hp < e.maxHp) {
    const bw = Math.max(36, e.radius * 1.9);
    const ratio = Math.max(0, e.hp / e.maxHp);
    ctx.fillStyle = 'rgba(5, 8, 22, 0.78)';
    ctx.beginPath();
    ctx.roundRect(-bw * 0.5, -e.radius - 20, bw, 6, 3);
    ctx.fill();
    ctx.fillStyle = e.kind === 'eclipse_boss' ? '#ff4d8d' : '#f472b6';
    ctx.beginPath();
    ctx.roundRect(-bw * 0.5, -e.radius - 20, bw * ratio, 6, 3);
    ctx.fill();
  }

  ctx.restore();
}
