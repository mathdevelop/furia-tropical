import type { Fighter, Projectile } from '../types/game';
import { FH, FW, FX0, FY0, PX } from './sprites/compose';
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

export function drawFighter(ctx: CanvasRenderingContext2D, f: Fighter, frame: number, floorY: number): void {
  // sombra projetada em blocos; achata e alarga com a altura e ao cair
  const down = f.state === 'KNOCKDOWN' && f.grounded;
  const air = Math.max(0, floorY - f.y);
  const w = down ? 84 : Math.max(18, 40 - air * 0.09);
  ctx.save();
  ctx.fillStyle = 'rgba(10,4,20,0.38)';
  ctx.fillRect(f.x - w, floorY - 2, w * 2, 6);
  ctx.fillRect(f.x - w * 0.7, floorY - 5, w * 1.4, 12);
  ctx.restore();

  const flash = (f.state === 'HITSTUN' || f.state === 'KNOCKDOWN') && f.stateFrame <= 2;
  const img = spriteFrame(f.id, selectPose(f, frame), flash);
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(f.facing, 1);
  if (f.invuln > 0 && f.state !== 'KNOCKDOWN' && frame % 4 < 2) ctx.globalAlpha = 0.55;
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

export function drawProjectile(ctx: CanvasRenderingContext2D, p: Projectile, frame: number): void {
  const cols = p.data.isSuper ? PROJ.super : PROJ.normal;
  const dir = Math.sign(p.vx) || 1;
  const r = p.w / 2;
  const S = 4;
  ctx.save();
  // rastro em blocos que encolhem e tremulam
  for (let k = 6; k >= 1; k--) {
    const t = k / 7;
    const s = Math.max(S, Math.round((r * (1 - t)) / S) * S);
    ctx.globalAlpha = (1 - t) * 0.85;
    ctx.fillStyle = k % 2 ? cols[2] : cols[3];
    const tx = p.x - dir * k * r * 0.62;
    const ty = p.y + Math.round(Math.sin(frame * 0.7 + k * 1.3) * (2 + k)) ;
    ctx.fillRect(Math.round((tx - s / 2) / S) * S, Math.round((ty - s / 2) / S) * S, s, s);
  }
  ctx.globalAlpha = 1;
  const pulse = 1 + Math.sin(frame * 0.6) * 0.08;
  const cx = Math.round(p.x / S) * S;
  const cy = Math.round(p.y / S) * S;
  ctx.fillStyle = '#140a18';
  pixelDisc(ctx, cx, cy, r * pulse + S, S);
  [1, 0.78, 0.55, 0.3].forEach((k, i) => {
    ctx.fillStyle = cols[3 - i];
    pixelDisc(ctx, cx + dir * (1 - k) * r * 0.35, cy, r * pulse * k, S);
  });
  if (p.data.isSuper) {
    // faíscas orbitando o SUPER
    ctx.fillStyle = cols[1];
    for (let i = 0; i < 4; i++) {
      const a = frame * 0.35 + (i * Math.PI) / 2;
      ctx.fillRect(Math.round((cx + Math.cos(a) * r * 1.5) / S) * S, Math.round((cy + Math.sin(a) * r * 1.1) / S) * S, S * 2, S * 2);
    }
  }
  ctx.restore();
}
