import type { Fighter, Hitbox, Hurtbox, Projectile, Rect } from '../types/game';
import { movePhase } from './moves';

type Posture = 'stand' | 'crouch' | 'air' | 'down';
type Part = Hurtbox['part'];

const HURT: Record<Posture, ReadonlyArray<readonly [Part, Rect]>> = {
  stand: [
    ['head', { x: -16, y: -155, w: 32, h: 32 }],
    ['torso', { x: -24, y: -123, w: 48, h: 58 }],
    ['legs', { x: -22, y: -65, w: 44, h: 65 }],
  ],
  crouch: [
    ['head', { x: -16, y: -105, w: 32, h: 30 }],
    ['torso', { x: -26, y: -75, w: 52, h: 40 }],
    ['legs', { x: -26, y: -35, w: 52, h: 35 }],
  ],
  air: [
    ['head', { x: -16, y: -150, w: 32, h: 30 }],
    ['torso', { x: -24, y: -120, w: 48, h: 55 }],
    ['legs', { x: -22, y: -65, w: 44, h: 55 }],
  ],
  // Deitado no chão (KNOCKDOWN): corpo horizontal centrado em x, cabeça para trás.
  down: [
    ['head', { x: -88, y: -34, w: 30, h: 30 }],
    ['torso', { x: -58, y: -36, w: 66, h: 36 }],
    ['legs', { x: 8, y: -30, w: 74, h: 30 }],
  ],
};
const PUSH: Record<Posture, Rect> = {
  stand: { x: -24, y: -150, w: 48, h: 150 },
  crouch: { x: -24, y: -95, w: 48, h: 95 },
  air: { x: -24, y: -140, w: 48, h: 110 },
  down: { x: -30, y: -32, w: 60, h: 32 },
};

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function intersection(a: Rect, b: Rect): Rect {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  return { x, y, w: Math.min(a.x + a.w, b.x + b.w) - x, h: Math.min(a.y + a.h, b.y + b.h) - y };
}

/** Converte caixa relativa (voltada para a direita) para mundo, espelhando por facing. */
function toWorld(f: Fighter, r: Rect): Rect {
  return { x: f.facing === 1 ? f.x + r.x : f.x - r.x - r.w, y: f.y + r.y, w: r.w, h: r.h };
}

function posture(f: Fighter): Posture {
  if (!f.grounded) return 'air';
  if (f.state === 'KNOCKDOWN') return 'down';
  return f.crouching ? 'crouch' : 'stand';
}

export function getHurtboxes(f: Fighter): Hurtbox[] {
  return HURT[posture(f)].map(([part, r]) => ({ ...toWorld(f, r), owner: f.id, part }));
}

export function getPushbox(f: Fighter): Rect {
  return toWorld(f, PUSH[posture(f)]);
}

/** Hitbox só existe na fase active. `ignoreConnected` serve ao debug. */
export function getActiveHitbox(f: Fighter, ignoreConnected: boolean): Hitbox | null {
  const m = f.move;
  if (!m || m.state === 'SPECIAL' || movePhase(f) !== 'active') return null;
  if (f.hitConnected && !ignoreConnected) return null;
  return { ...toWorld(f, m.hitbox), owner: f.id, moveId: m.id };
}

export function projectileRect(p: Projectile): Rect {
  return { x: p.x - p.w / 2, y: p.y - p.h / 2, w: p.w, h: p.h };
}

/** Região de contato entre `box` e o primeiro hurtbox do defensor, ou null. */
export function findHit(box: Rect, def: Fighter): Rect | null {
  for (const hu of getHurtboxes(def)) {
    if (rectsOverlap(box, hu)) return intersection(box, hu);
  }
  return null;
}
