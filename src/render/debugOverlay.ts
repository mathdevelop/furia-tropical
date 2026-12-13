import type { Fighter, Rect } from '../types/game';
import type { Game } from '../engine/game';
import { getActiveHitbox, getHurtboxes, getPushbox, projectileRect } from '../engine/collision';
import { movePhase } from '../engine/moves';

function fillRect(ctx: CanvasRenderingContext2D, r: Rect, fill: string, stroke: string): void {
  ctx.fillStyle = fill;
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(r.x, r.y, r.w, r.h);
}

function label(f: Fighter): string {
  const m = f.move;
  if (!m) return `${f.state} f${f.stateFrame}`;
  const total = m.startup + m.active + m.recovery;
  return `${f.state} ${m.id} ${movePhase(f)} ${f.moveFrame}/${total}`;
}

/** Hurtboxes (verde P1 / azul P2), pushbox (amarelo), hitboxes ativas (vermelho) e estado. */
export function drawDebug(ctx: CanvasRenderingContext2D, game: Game): void {
  for (const f of game.fighters) {
    const hurt = f.id === 0 ? 'rgba(40,255,90,0.3)' : 'rgba(70,130,255,0.35)';
    const edge = f.id === 0 ? '#28ff5a' : '#4682ff';
    for (const hu of getHurtboxes(f)) fillRect(ctx, hu, hurt, edge);
    const pb = getPushbox(f);
    ctx.strokeStyle = '#ffe600';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(pb.x, pb.y, pb.w, pb.h);
    ctx.setLineDash([]);
    const hb = getActiveHitbox(f, true);
    if (hb) fillRect(ctx, hb, 'rgba(255,40,40,0.45)', '#ff2828');

    const z = game.camera.zoom;
    ctx.font = `bold ${Math.round(12 / z)}px monospace`;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#000';
    ctx.fillText(label(f), f.x + 1, f.y - 176 / 1 + 1);
    ctx.fillStyle = '#fff';
    ctx.fillText(label(f), f.x, f.y - 176);
  }
  for (const p of game.projectiles) fillRect(ctx, projectileRect(p), 'rgba(255,40,40,0.45)', '#ff2828');
}
