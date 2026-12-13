import type { Fighter } from '../types/game';
import { GRAVITY, WALL_MARGIN } from './constants';
import { MAX_FIGHTER_DIST } from './camera';
import { getPushbox, rectsOverlap } from './collision';

export function integrateFighter(f: Fighter, floorY: number): void {
  f.x += f.vx;
  if (f.grounded) {
    f.y = floorY;
    if (f.state !== 'WALK' && f.state !== 'JUMP') f.vx *= 0.82; // atrito (knockback/pushback)
    return;
  }
  f.vy += GRAVITY;
  f.y += f.vy;
  if (f.y >= floorY && f.vy > 0) {
    f.y = floorY;
    f.vy = 0;
    f.grounded = true;
  }
}

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const atWall = (f: Fighter, arenaW: number): boolean =>
  f.x <= WALL_MARGIN + 0.001 || f.x >= arenaW - WALL_MARGIN - 0.001;

function clampArena(f: Fighter, arenaW: number): void {
  f.x = clamp(f.x, WALL_MARGIN, arenaW - WALL_MARGIN);
}

/** Outward speed: quanto o lutador se afasta do oponente. */
const outward = (f: Fighter, other: Fighter): number => (f.x < other.x ? -f.vx : f.vx);

/** Limites da arena, empurrão entre corpos e distância máxima (limitada pela câmera). */
export function resolveBodies(a: Fighter, b: Fighter, arenaW: number): void {
  clampArena(a, arenaW);
  clampArena(b, arenaW);

  if (rectsOverlap(getPushbox(a), getPushbox(b))) {
    const minDist = (getPushbox(a).w + getPushbox(b).w) / 2;
    const overlap = minDist - Math.abs(a.x - b.x);
    const dir = a.x < b.x ? -1 : a.x > b.x ? 1 : a.id === 0 ? -1 : 1; // direção em que A é empurrado
    if (overlap > 0) {
      a.x += dir * overlap / 2;
      b.x -= dir * overlap / 2;
      clampArena(a, arenaW);
      clampArena(b, arenaW);
      const rem = minDist - Math.abs(a.x - b.x);
      if (rem > 0.01) {
        if (atWall(a, arenaW)) b.x -= dir * rem;
        else a.x += dir * rem;
        clampArena(a, arenaW);
        clampArena(b, arenaW);
      }
    }
  }

  const excess = Math.abs(a.x - b.x) - MAX_FIGHTER_DIST;
  if (excess > 0) {
    const toward = a.x < b.x ? 1 : -1; // sentido de A em direção a B
    const oa = outward(a, b);
    const ob = outward(b, a);
    if (oa > ob + 0.1) a.x += toward * excess;
    else if (ob > oa + 0.1) b.x -= toward * excess;
    else { a.x += toward * excess / 2; b.x -= toward * excess / 2; }
  }
}
