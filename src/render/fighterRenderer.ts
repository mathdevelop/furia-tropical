import type { Fighter, Projectile } from '../types/game';
import { FH, FW, FX0, FY0, PX } from './sprites/compose';
import { drawSheetFighter } from './fighterSheet';
import { spriteFrame } from './sprites/cache';
import { selectPose } from './sprites/select';

/** Círculo "pixelado" em faixas horizontais de `s` unidades. */
export function pixelDisc(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, s: number): void {
  for (let y = -r; y < r; y += s) {
    const yy = y + s / 2;
    const half = Math.round(Math.sqrt(Math.max(0, r * r - yy * yy)) / s) * s;
    if (half > 0) ctx.fillRect(cx - half, cy + y, half * 2, s);
  }
}

/** Gradiente radial unitário da sombra (criado uma vez; escalado por lutador). */
const shadowGrads = new WeakMap<CanvasRenderingContext2D, CanvasGradient>();
function shadowFill(ctx: CanvasRenderingContext2D): CanvasGradient {
  let g = shadowGrads.get(ctx);
  if (!g) {
    g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, 'rgba(10,4,20,0.5)');
    g.addColorStop(0.6, 'rgba(10,4,20,0.34)');
    g.addColorStop(1, 'rgba(10,4,20,0)');
    shadowGrads.set(ctx, g);
  }
  return g;
}

export function drawFighter(ctx: CanvasRenderingContext2D, f: Fighter, frame: number, floorY: number): void {
  // sombra projetada suave; achata e alarga com a altura e ao cair
  const down = f.state === 'KNOCKDOWN' && f.grounded;
  const air = Math.max(0, floorY - f.y);
  const w = down ? 84 : Math.max(18, 40 - air * 0.09);
  ctx.save();
  ctx.translate(f.x, floorY + 1);
  ctx.scale(w, 7);
  ctx.fillStyle = shadowFill(ctx);
  ctx.globalAlpha = air > 0 ? Math.max(0.45, 1 - air * 0.004) : 1;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();

  const flash = (f.state === 'HITSTUN' || f.state === 'KNOCKDOWN') && f.stateFrame <= 2;
  const blink = f.invuln > 0 && f.state !== 'KNOCKDOWN' && frame % 4 < 2;

  // 1) sprite sheet externa (art/fighters/...), se houver arte para este estado
  ctx.save();
  if (blink) ctx.globalAlpha = 0.55;
  if (flash) ctx.filter = 'brightness(2.4) saturate(0.4)';
  const drawn = drawSheetFighter(ctx, f, frame);
  ctx.restore();
  if (drawn) return;

  // 2) fallback: sprite procedural
  const img = spriteFrame(f.id, selectPose(f, frame), flash);
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(f.facing, 1);
  if (blink) ctx.globalAlpha = 0.55;
  const prev = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, FX0 * PX, FY0 * PX, FW * PX, FH * PX);
  ctx.imageSmoothingEnabled = prev;
  ctx.restore();
}

const PROJ = {
  normal: ['#ffffff', '#b8ecff', '#4ab0ff', '#2448c8'],
  super: ['#fff8d0', '#ffd23a', '#ff8a1e', '#d8301a'],
} as const;

/** Brilho radial (núcleo branco -> cores do projétil -> transparente), feito uma vez por tipo. */
const GLOW = 128;
const glowCache = new Map<string, HTMLCanvasElement>();
function glowSprite(cols: readonly string[], core: boolean): HTMLCanvasElement {
  const key = cols[3] + (core ? 'c' : 'a');
  let c = glowCache.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = GLOW;
  const g = c.getContext('2d')!;
  const h = GLOW / 2;
  const grad = g.createRadialGradient(h, h, 0, h, h, h);
  if (core) {
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.32, cols[0]);
    grad.addColorStop(0.55, cols[1]);
    grad.addColorStop(0.78, cols[2]);
    grad.addColorStop(0.92, cols[3] + 'aa');
    grad.addColorStop(1, cols[3] + '00');
  } else {
    grad.addColorStop(0, cols[1] + 'cc');
    grad.addColorStop(0.45, cols[2] + '77');
    grad.addColorStop(1, cols[3] + '00');
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, GLOW, GLOW);
  glowCache.set(key, c);
  return c;
}

/** Projétil em traço HD: aura, rastro suave, núcleo luminoso e redemoinho de energia (mesmo centro/raio da hitbox). */
export function drawProjectile(ctx: CanvasRenderingContext2D, p: Projectile, frame: number): void {
  const cols = p.data.isSuper ? PROJ.super : PROJ.normal;
  const dir = Math.sign(p.vx) || 1;
  const r = p.w / 2;
  const core = glowSprite(cols, true);
  const aura = glowSprite(cols, false);
  const pulse = 1 + Math.sin(frame * 0.6) * 0.06;
  const blit = (img: HTMLCanvasElement, x: number, y: number, rx: number, ry: number, a: number): void => {
    ctx.globalAlpha = a;
    ctx.drawImage(img, x - rx, y - ry, rx * 2, ry * 2);
  };
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  // rastro: brilhos que encolhem e somem atrás do projétil
  for (let k = 6; k >= 1; k--) {
    const t = k / 7;
    const tx = p.x - dir * k * r * 0.5;
    const ty = p.y + Math.sin(frame * 0.5 + k * 1.1) * (1 + k * 0.6);
    blit(aura, tx, ty, r * (1.25 - t * 0.7), r * (1.05 - t * 0.6), (1 - t) * 0.75);
  }
  blit(aura, p.x, p.y, r * 1.7 * pulse, r * 1.45 * pulse, 0.85);
  // núcleo: levemente esticado no sentido do movimento
  blit(core, p.x + dir * r * 0.05, p.y, r * 1.12 * pulse, r * pulse, 1);
  // redemoinho: dois arcos claros girando em volta do núcleo
  ctx.globalAlpha = 0.85;
  ctx.strokeStyle = cols[0];
  ctx.lineCap = 'round';
  ctx.lineWidth = Math.max(1.5, r * 0.09);
  const spin = frame * 0.32 * dir;
  for (let i = 0; i < 2; i++) {
    const a0 = spin + i * Math.PI;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, r * 0.78, r * 0.62, 0, a0, a0 + 1.6);
    ctx.stroke();
  }
  if (p.data.isSuper) {
    // faíscas orbitando o SUPER
    for (let i = 0; i < 4; i++) {
      const a = frame * 0.35 + (i * Math.PI) / 2;
      blit(core, p.x + Math.cos(a) * r * 1.45, p.y + Math.sin(a) * r * 1.05, r * 0.24, r * 0.24, 0.95);
    }
  }
  ctx.restore();
}
