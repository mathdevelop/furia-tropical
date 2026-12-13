import { drawSpr, Grid, hash, shadow, tone, type Spr } from './pixel';

export interface Look {
  skin: string; shirt: string; pants: string; hair: string;
  hat?: 'cap' | 'straw'; tie?: string; suit?: boolean;
  hairStyle?: 0 | 1 | 2; stripe?: string; shades?: boolean;
}

export interface Person { x: number; y: number; s: number; look: Look; phase: number; e: number; frames?: Spr[] }

const SKINS = ['#f0c8a0', '#d89c6c', '#a8683c', '#7a4a2a', '#5a3620'];
const HAIR = ['#1a1010', '#3a2414', '#101010', '#6a4a22', '#c8a040'];
const SHOE = '#2a2030';

export function randomLook(seed: number, palette: readonly string[], mode: 'urban' | 'suit' | 'festa'): Look {
  const pick = <T,>(a: readonly T[], k: number): T => a[Math.floor(hash(seed * 7.3 + k) * a.length) % a.length];
  const look: Look = {
    skin: pick(SKINS, 1), hair: pick(HAIR, 2),
    shirt: pick(palette, 3), pants: mode === 'suit' ? '#14161c' : pick(['#243a6a', '#2a2a30', '#5a4a3a', '#3a5a4a', '#e8e0d0'], 4),
    hairStyle: (Math.floor(hash(seed + 21) * 3) % 3) as 0 | 1 | 2,
  };
  if (mode === 'suit') {
    look.suit = true;
    look.shirt = pick(['#16181f', '#232838', '#2a2a2a', '#3a3a44'], 5);
    look.tie = pick(['#c0392b', '#2c6fd0', '#e8c020', '#1a9a3a'], 6);
    if (hash(seed + 13) > 0.8) look.shades = true;
  } else {
    if (hash(seed + 15) > 0.6) look.stripe = pick(['#f8f8f8', '#101820', '#f0c020'], 7);
    if (hash(seed + 17) > 0.85) look.shades = true;
  }
  if (mode === 'urban' && hash(seed + 9) > 0.65) look.hat = 'cap';
  if (mode === 'festa' && hash(seed + 11) > 0.35) look.hat = 'straw';
  return look;
}

/** Pessoa em pixel art. pose: 0 parado, 1 respiração, 2/3 vibrando (braços para cima, alternando). */
function personSpr(l: Look, big: boolean, pose: number): Spr {
  const bw = big ? 7 : 5, hw = big ? 5 : 4, lh = big ? 5 : 3, th = big ? 6 : 4, ah = big ? 4 : 3, aw = big ? 2 : 1;
  const m = 4, W = bw + m * 2, H = ah + hw + th + lh;
  const g = new Grid(W, H, W >> 1, H);
  const x0 = m;
  const bob = pose === 1 ? 1 : 0;
  const yH = ah + bob, yT = yH + hw, yL = ah + hw + th;
  const lw = (bw - 1) >> 1;
  const cheer = pose >= 2;
  g.r(x0, yL, lw, lh, l.pants); g.r(x0 + bw - lw, yL, lw, lh, tone(l.pants, -0.25));
  g.r(x0, H - 1, lw, 1, SHOE); g.r(x0 + bw - lw, H - 1, lw, 1, SHOE);
  // tronco
  g.r(x0, yT, bw, yL - yT, l.shirt);
  g.r(x0, yT, 1, yL - yT, tone(l.shirt, 0.22)); g.r(x0 + bw - 1, yT, 1, yL - yT, tone(l.shirt, -0.28));
  if (l.stripe) for (let y = yT + 1; y < yL; y += 2) g.r(x0 + 1, y, bw - 2, 1, l.stripe);
  const cx = x0 + (bw >> 1);
  if (l.suit) {
    g.r(cx - 1, yT, 3, 2, '#f2f2f2');
    for (let y = yT + 1; y < yL - 1; y++) g.p(cx, y, l.tie ?? '#c00');
  }
  // braços
  const sleeve = l.suit ? l.shirt : tone(l.shirt, 0.05);
  const arm = (xa: number, top: number): void => {
    const bottom = cheer ? yT + 2 : yL - 1;
    for (let y = top; y < bottom; y++) {
      const col = l.suit
        ? (cheer ? (y <= top ? l.skin : sleeve) : (y >= bottom - 1 ? l.skin : sleeve))
        : (y >= yT && y < yT + 2 ? sleeve : l.skin);
      g.r(xa, y, aw, 1, col);
    }
  };
  if (cheer) { arm(x0 - aw, pose === 2 ? 0 : 1); arm(x0 + bw, pose === 2 ? 1 : 0); }
  else { arm(x0 - aw, yT); arm(x0 + bw, yT); }
  // cabeça
  const hx = x0 + ((bw - hw) >> 1);
  g.r(hx, yH, hw, hw, l.skin); g.r(hx + hw - 1, yH, 1, hw, tone(l.skin, -0.14));
  const hs = l.hairStyle ?? 0;
  if (hs !== 2) g.r(hx, yH, hw, big ? 2 : 1, l.hair);
  else g.r(hx + 1, yH, hw - 2, 1, tone(l.skin, 0.2));
  if (hs === 1) { g.r(hx, yH, 1, hw + 1, l.hair); g.r(hx + hw - 1, yH, 1, hw + 1, l.hair); }
  const ey = yH + (big ? 3 : 2);
  if (l.shades) g.r(hx, ey, hw, 1, '#0c0c14');
  else { g.p(hx + 1, ey, '#1a1020'); g.p(hx + hw - 2, ey, '#1a1020'); }
  if (cheer) g.r(hx + (hw >> 1), yH + hw - 1, 1, 1, '#7a1c1c');
  if (l.hat === 'cap') { g.r(hx, yH - 1, hw, 2, '#d02a2a'); g.r(hx + hw, yH + 1, 2, 1, '#a01818'); }
  if (l.hat === 'straw') { g.r(hx + 1, yH - 1, hw - 2, 2, '#e8c860'); g.r(hx - 2, yH + 1, hw + 4, 1, '#c8a040'); }
  return g.build();
}

function buildFrames(l: Look, big: boolean): Spr[] {
  return [0, 1, 2, 3].map((k) => personSpr(l, big, k));
}

/** `e` (0..1) = empolgação: pula e ergue os braços. */
export function drawPerson(ctx: CanvasRenderingContext2D, p: Person, t: number): void {
  const big = p.s >= 0.9;
  p.frames ??= buildFrames(p.look, big);
  const cheer = p.e > 0.15;
  const idx = cheer ? 2 + (Math.floor(t * (6 + p.e * 4) + p.phase) & 1) : (Math.sin(t * 2.2 + p.phase) > 0.4 ? 1 : 0);
  const jump = p.e > 0.05 ? Math.abs(Math.sin(t * 10 + p.phase)) * p.e * (big ? 24 : 16) : 0;
  shadow(ctx, p.x, p.y, (big ? 9 : 7) * 3, 0.26 - Math.min(0.12, jump * 0.006));
  drawSpr(ctx, p.frames[idx], p.x, p.y - jump);
}

/** Plateia: reage a `impact` com salto e braços erguidos, mais forte perto do ponto de impacto. */
export class Crowd {
  constructor(readonly people: Person[]) {}

  impact(strength: number, x: number): void {
    for (const p of this.people) {
      const w = Math.min(1, strength * 1.25) * Math.max(0.55, 1 - Math.abs(p.x - x) / 1200);
      if (w > p.e) p.e = Math.min(1, w);
    }
  }

  update(dt: number): void {
    for (const p of this.people) p.e = Math.max(0, p.e - dt * 0.45);
  }

  draw(ctx: CanvasRenderingContext2D, t: number): void {
    for (const p of this.people) drawPerson(ctx, p, t);
  }
}
