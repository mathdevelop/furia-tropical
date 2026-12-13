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

/** Pessoa em pixel art na grade fina. pose: 0 parado, 1 respiração, 2/3 vibrando (braços para cima, alternando). */
function personSpr(l: Look, big: boolean, pose: number): Spr {
  const bw = big ? 14 : 10, hw = big ? 9 : 7, hh = big ? 10 : 8;
  const th = big ? 11 : 8, lh = big ? 9 : 6, ah = big ? 8 : 6, aw = big ? 3 : 2;
  const m = aw + 3, W = bw + m * 2, H = ah + hh + 1 + th + lh + 2;
  const g = new Grid(W, H, W >> 1, H - 1, true);
  const x0 = m;
  const bob = pose === 1 ? 1 : 0;
  const cheer = pose >= 2;
  const yH = ah + bob, yT = yH + hh + 1, yL = yT + th;
  const lw = (bw - 2) >> 1;
  const hi = (c: string): string => tone(c, 0.2), lo = (c: string): string => tone(c, -0.26);
  // pernas: tom claro à esquerda, escuro à direita, vinco no joelho, sapato com brilho
  const legs = (xl: number, col: string, dark: boolean): void => {
    g.r(xl, yL, lw, lh, col);
    g.r(xl, yL, 1, lh, dark ? col : hi(col));
    g.r(xl + lw - 1, yL, 1, lh, lo(col));
    g.r(xl, yL + (lh >> 1), lw, 1, lo(col));
    g.r(xl - 1, H - 4, lw + 2, 3, SHOE); g.r(xl - 1, H - 4, lw + 2, 1, '#4a4058');
  };
  legs(x0, l.pants, false); legs(x0 + bw - lw, tone(l.pants, -0.12), true);
  g.r(x0 + lw, yL, bw - 2 * lw, 2, lo(l.pants));
  // tronco com 3 tons e barra
  g.r(x0, yT, bw, th, l.shirt);
  g.r(x0, yT, 2, th, hi(l.shirt)); g.r(x0 + bw - 3, yT, 3, th, lo(l.shirt));
  g.r(x0, yT + th - 1, bw, 1, lo(l.shirt));
  if (l.stripe) for (let y = yT + 2; y < yT + th - 1; y += 3) g.r(x0 + 1, y, bw - 2, 1, l.stripe);
  const cx = x0 + (bw >> 1);
  g.r(cx - 1, yT - 1, 3, 2, tone(l.skin, -0.1));
  if (l.suit) {
    g.r(cx - 2, yT, 4, th - 3, '#f2f2f2');
    g.r(x0 + 2, yT, 2, th - 3, tone(l.shirt, 0.3)); g.r(x0 + bw - 4, yT, 2, th - 3, tone(l.shirt, 0.3));
    g.r(cx - 1, yT + 1, 2, 2, l.tie ?? '#c00');
    g.r(cx - 1, yT + 3, 2, th - 6, tone(l.tie ?? '#c00', -0.2));
  }
  // braços com manga, mão e sombra
  const sleeve = l.suit ? l.shirt : tone(l.shirt, 0.05);
  const arm = (xa: number, top: number, bottom: number, left: boolean): void => {
    for (let y = top; y < bottom; y++) {
      const sl = cheer ? y > bottom - 4 : y < top + 4;
      const c = sl ? sleeve : l.skin;
      g.r(xa, y, aw, 1, left ? c : (sl ? lo(c) : tone(c, -0.14)));
      if (left && aw > 1) g.p(xa, y, sl ? hi(sleeve) : hi(l.skin));
    }
    if (l.suit) g.r(xa, cheer ? bottom - 5 : bottom - 3, aw, 1, '#f2f2f2');
  };
  if (cheer) {
    const top0 = pose === 2 ? 0 : 2, top1 = pose === 2 ? 2 : 0;
    arm(x0 - aw, top0, yT + 3, true); arm(x0 + bw, top1, yT + 3, false);
  } else {
    arm(x0 - aw, yT, yL - 1, true); arm(x0 + bw, yT, yL - 1, false);
  }
  // cabeça: pele em 2 tons, orelhas, rosto
  const hx = x0 + ((bw - hw) >> 1);
  g.r(hx, yH, hw, hh, l.skin);
  g.r(hx + hw - 2, yH + 2, 2, hh - 2, tone(l.skin, -0.14));
  g.r(hx, yH + hh - 2, hw, 2, tone(l.skin, -0.06));
  g.p(hx - 1, yH + (hh >> 1) + 1, tone(l.skin, -0.1)); g.p(hx + hw, yH + (hh >> 1) + 1, tone(l.skin, -0.2));
  const hs = l.hairStyle ?? 0;
  const hrows = big ? 3 : 2;
  if (hs !== 2) {
    g.r(hx, yH, hw, hrows, l.hair); g.r(hx + 1, yH, hw - 2, 1, hi(l.hair));
    g.r(hx, yH + hrows, 1, 2, l.hair); g.r(hx + hw - 1, yH + hrows, 1, 2, lo(l.hair));
  } else {
    g.r(hx + 1, yH, hw - 2, 1, hi(l.skin)); g.p(hx + 2, yH + 1, hi(l.skin));
  }
  if (hs === 1) { g.r(hx - 1, yH + 1, 2, hh, l.hair); g.r(hx + hw - 1, yH + 1, 2, hh, lo(l.hair)); }
  const ey = yH + (big ? 5 : 4);
  if (l.shades) {
    g.r(hx + 1, ey, hw - 2, 1, '#0c0c14'); g.r(hx + 1, ey + 1, 2, 1, '#1c1c2c'); g.r(hx + hw - 3, ey + 1, 2, 1, '#1c1c2c');
    g.p(hx + 2, ey, '#5a6a8a');
  } else {
    g.p(hx + 1, ey, '#f4f0f0'); g.p(hx + 2, ey, '#1a1020');
    g.p(hx + hw - 3, ey, '#1a1020'); g.p(hx + hw - 2, ey, '#f4f0f0');
    if (hs !== 2) { g.p(hx + 1, ey - 1, l.hair); g.p(hx + 2, ey - 1, l.hair); g.p(hx + hw - 3, ey - 1, l.hair); g.p(hx + hw - 2, ey - 1, l.hair); }
  }
  g.p(hx + (hw >> 1), ey + 2, tone(l.skin, -0.2)); // nariz
  const my = yH + hh - 2;
  if (cheer) { g.r(hx + (hw >> 1) - 1, my - 1, 3, 2, '#5a1010'); g.r(hx + (hw >> 1) - 1, my - 1, 3, 1, '#f8f0f0'); }
  else g.r(hx + (hw >> 1) - 1, my, 3, 1, '#8a3a2a');
  if (l.hat === 'cap') {
    g.r(hx - 1, yH - 1, hw + 2, hrows, '#d02a2a'); g.r(hx, yH - 1, hw, 1, '#f05a4a');
    g.r(hx + hw, yH + hrows - 2, 4, 2, '#a01818'); g.p(hx + (hw >> 1), yH - 2, '#f8f8f8');
  }
  if (l.hat === 'straw') {
    g.r(hx, yH - 2, hw, hrows + 1, '#e8c860'); g.r(hx, yH + hrows - 2, hw, 1, '#c0302a');
    g.r(hx - 3, yH + hrows - 1, hw + 6, 2, '#c8a040'); g.r(hx - 3, yH + hrows - 1, hw + 6, 1, '#f0d880');
  }
  return g.build(true);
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
