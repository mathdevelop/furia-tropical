import type { SparkKind } from '../engine/combat';
import type { Fighter } from '../types/game';
import { pixelDisc } from './fighterRenderer';

export type EffectKind = SparkKind | 'dust' | 'bigDust';
export interface Effect { x: number; y: number; age: number; kind: EffectKind; dir?: number }

const LIFE: Record<EffectKind, number> = { hit: 12, heavy: 16, block: 10, dust: 18, bigDust: 28 };
const S = 4; // tamanho do "pixel" dos efeitos
const snap = (v: number): number => Math.round(v / S) * S;

export function updateEffects(list: Effect[]): void {
  for (let i = list.length - 1; i >= 0; i--) {
    if (++list[i].age > LIFE[list[i].kind]) list.splice(i, 1);
  }
}

/** Gera poeira ao andar, pular, aterrissar e cair (chamado a cada passo de simulação). */
const wasGrounded = new WeakMap<Fighter, boolean>();
export function emitDust(list: Effect[], fighters: readonly Fighter[], frame: number): void {
  for (const f of fighters) {
    const prev = wasGrounded.get(f) ?? true;
    wasGrounded.set(f, f.grounded);
    if (!prev && f.grounded) {
      if (f.state === 'KNOCKDOWN') {
        list.push({ x: f.x - 40, y: f.y, age: 0, kind: 'bigDust', dir: -1 }, { x: f.x + 40, y: f.y, age: 0, kind: 'bigDust', dir: 1 });
      } else {
        list.push({ x: f.x, y: f.y, age: 0, kind: 'dust', dir: 0 });
      }
    } else if (prev && !f.grounded) {
      list.push({ x: f.x, y: f.y, age: 0, kind: 'dust', dir: 0 });
    } else if (f.grounded && f.state === 'WALK' && (frame + f.id * 6) % 14 === 0) {
      const back = -Math.sign(f.vx) || -f.facing;
      list.push({ x: f.x + back * 14, y: f.y, age: 0, kind: 'dust', dir: back });
    }
  }
}

const SPARK = {
  hit: ['#ffffff', '#fff2a0', '#ffb020'],
  heavy: ['#ffffff', '#ffd23a', '#ff5a1e'],
  block: ['#ffffff', '#bfe6ff', '#4a9ae8'],
} as const;

function star(ctx: CanvasRenderingContext2D, r: number, rot: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = rot + (i * Math.PI) / 4;
    const rr = i % 2 ? r * 0.38 : r;
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

function drawSpark(ctx: CanvasRenderingContext2D, e: Effect, t: number): void {
  const k = e.kind as SparkKind;
  const c = SPARK[k];
  const big = k === 'heavy' ? 1.45 : 1;
  ctx.translate(snap(e.x), snap(e.y));
  if (k === 'block') {
    ctx.globalAlpha = 1 - t;
    ctx.fillStyle = c[2];
    const r = 18 + t * 26;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      ctx.fillRect(snap(Math.cos(a) * r), snap(Math.sin(a) * r * 1.2), S * 2, S * 2);
    }
    star(ctx, 16 * (1 - t), Math.PI / 4, c[1]);
    return;
  }
  const r = (t < 0.25 ? 20 + t * 120 : 50 - t * 30) * big;
  ctx.globalAlpha = t < 0.5 ? 1 : 2 - t * 2;
  const rot = (e.age % 4 < 2 ? 0 : Math.PI / 8);
  star(ctx, r, rot, c[2]);
  star(ctx, r * 0.7, rot, c[1]);
  star(ctx, r * 0.38, rot, c[0]);
  ctx.fillStyle = c[1];
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047 + 0.4;
    const d = r * (0.6 + t * 1.4);
    const s = Math.max(S, snap(S * 2 * (1 - t)));
    ctx.fillRect(snap(Math.cos(a) * d), snap(Math.sin(a) * d), s, s);
  }
}

function drawDust(ctx: CanvasRenderingContext2D, e: Effect, t: number): void {
  const big = e.kind === 'bigDust';
  const n = big ? 5 : 3;
  const spread = big ? 46 : 16;
  ctx.globalAlpha = (1 - t) * 0.85;
  for (let i = 0; i < n; i++) {
    const side = i / (n - 1) - 0.5;
    const x = e.x + (side * spread + (e.dir ?? 0) * 18) * (0.5 + t);
    const y = e.y - 6 - t * (big ? 26 : 14) - (i % 2) * 6;
    const r = (big ? 14 : 8) * (0.6 + t * 0.8);
    ctx.fillStyle = '#7a6a58';
    pixelDisc(ctx, snap(x), snap(y + 2), r, S);
    ctx.fillStyle = '#e8dcc4';
    pixelDisc(ctx, snap(x - 2), snap(y), r * 0.75, S);
  }
}

/** Efeitos de impacto e poeira em pixel art (puramente visuais). */
export function drawEffects(ctx: CanvasRenderingContext2D, list: readonly Effect[]): void {
  for (const e of list) {
    const t = e.age / LIFE[e.kind];
    ctx.save();
    if (e.kind === 'dust' || e.kind === 'bigDust') drawDust(ctx, e, t);
    else drawSpark(ctx, e, t);
    ctx.restore();
  }
}
