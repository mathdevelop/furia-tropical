import { drawSpr, Grid, mirror, shadow, snap, tone, type Spr } from './pixel';
import type { Look } from './people';

const W = 29, H = 30, CX = 14;
const SHOE = '#2a2030';

function musicianSpr(kind: 'cavaquinho' | 'sanfona', l: Look, foot: number, arm: number): Spr {
  const g = new Grid(W, H, CX, H);
  const X = (d: number): number => CX + d;
  // pernas + sapatos (pé direito bate)
  g.r(X(-4), 22, 4, 6, l.pants); g.r(X(1), 22 - foot, 4, 6, tone(l.pants, -0.22));
  g.r(X(-5), 28, 6, 2, SHOE); g.r(X(1), 28 - foot, 6, 2, SHOE);
  // tronco
  g.r(X(-5), 11, 11, 11, l.shirt);
  g.r(X(-5), 11, 2, 11, tone(l.shirt, 0.2)); g.r(X(4), 11, 2, 11, tone(l.shirt, -0.28));
  g.r(X(-5), 21, 11, 1, tone(l.pants, 0.05));
  // cabeça
  g.r(X(-3), 5, 7, 6, l.skin); g.r(X(3), 5, 1, 6, tone(l.skin, -0.14));
  g.r(X(-3), 5, 1, 3, l.hair); g.r(X(3), 5, 1, 3, l.hair);
  g.p(X(-1), 7, '#1a1020'); g.p(X(1), 7, '#1a1020');
  g.r(X(-1), 9, 3, 1, '#7a2a1a');
  if (l.hat === 'straw') {
    g.r(X(-2), 1, 5, 3, '#e8c860'); g.r(X(-2), 3, 5, 1, '#c0302a'); g.r(X(-5), 4, 11, 1, '#c8a040');
  } else {
    g.r(X(-2), 1, 5, 3, '#f2f2f2'); g.r(X(-2), 3, 5, 1, '#3a3a4a'); g.r(X(-5), 4, 11, 1, '#d8d8d0');
  }
  if (kind === 'cavaquinho') {
    g.e(X(4), 17, 3.5, 3.5, '#8a5224', (x, y) => (x - X(4) + y - 17 < -1 ? '#a8682c' : '#7a4a1e'));
    g.p(X(4), 17, '#1a0e08'); g.p(X(5), 17, '#1a0e08');
    for (let i = 0; i < 7; i++) g.r(X(6) + i, 14 - Math.round(i * 0.7), 1, 2, '#c58a42');
    g.r(X(13), 8, 2, 3, '#4a2a10');
    g.r(X(4), 12, 3, 2, l.shirt); g.r(X(6), 11, 5, 2, l.skin); // braço do trastes
    g.r(X(3), 14, 2, 3, l.shirt); g.r(X(3), 16 + arm, 3, 2, l.skin); // braço que palheta
  } else {
    const open = arm;
    const hw = 7 + open;
    g.r(X(-3), 11, 1, 3, '#222'); g.r(X(3), 11, 1, 3, '#222');
    g.r(X(-hw), 14, hw * 2 + 1, 8, '#b8201c');
    for (let x = -hw + 3; x < hw - 2; x += 2) g.r(X(x), 14, 1, 8, '#f2e6c8');
    g.r(X(-hw), 14, 3, 8, '#222'); g.r(X(hw - 2), 14, 3, 8, '#222');
    for (let y = 15; y < 21; y += 2) g.p(X(hw - 1), y, '#f8f8f8');
    g.r(X(-hw - 1), 17, 2, 3, l.skin); g.r(X(hw + 1), 17, 2, 3, l.skin);
  }
  return g.build(true, (f) => {
    // rosto e detalhes na grade fina
    f.p(25, 14, '#ffffff'); f.p(26, 14, '#1a1020'); f.p(29, 14, '#ffffff'); f.p(30, 14, '#1a1020');
    f.r(24, 12, 3, 1, l.hair); f.r(29, 12, 3, 1, l.hair);
    f.p(28, 16, tone(l.skin, -0.2)); f.r(26, 19, 3, 1, '#7a2a1a'); f.p(25, 18, tone(l.skin, -0.12));
    if (kind === 'cavaquinho') { f.r(20, 40, 18, 1, tone(l.shirt, -0.2)); f.r(20, 26, 1, 12, tone(l.shirt, 0.3)); }
    f.r(20, 44, 18, 1, tone(l.pants, 0.2)); // cinto
  }, true);
}

/** Músico animado: 'cavaquinho' (sambista, bate o pé e palheta) ou 'sanfona' (fole abre e fecha). */
export class Musician {
  private readonly cache = new Map<string, Spr>();
  constructor(private readonly kind: 'cavaquinho' | 'sanfona', private readonly look: Look, private readonly face: 1 | -1) {}

  private frame(foot: number, arm: number): Spr {
    const key = `${foot}${arm}`;
    let s = this.cache.get(key);
    if (!s) {
      s = musicianSpr(this.kind, this.look, foot, arm);
      if (this.face < 0) s = mirror(s);
      this.cache.set(key, s);
    }
    return s;
  }

  draw(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, e: number): void {
    const beat = Math.sin(t * 8);
    const hop = beat > 0 ? snap(beat * (3 + e * 9)) : 0;
    const arm = this.kind === 'cavaquinho'
      ? (Math.sin(t * 16) > 0 ? 1 : 0)
      : Math.max(0, Math.min(3, Math.round(1.5 + Math.sin(t * 5 + e) * 1.5 + e)));
    shadow(ctx, x, y, 15 * 3, 0.3);
    drawSpr(ctx, this.frame(beat > 0.5 ? 1 : 0, arm), x, y - hop);
  }
}

const C = '#d89a4a', D = '#a8662a', LT = '#f0d4a0';

function dogSpr(tail: number, bark: number): Spr {
  const g = new Grid(27, 23, 12, 23);
  // rabo
  if (tail === 0) g.r(1, 17, 3, 2, D);
  else if (tail === 1) { g.r(1, 14, 3, 2, D); g.r(0, 16, 2, 2, D); } else { g.r(2, 10, 2, 5, D); g.r(3, 8, 2, 3, D); }
  // corpo e patas
  g.e(8.5, 16, 7, 5.5, C, (x, y) => (y > 18 ? tone(C, -0.16) : y < 13 ? tone(C, 0.1) : C));
  g.e(5.5, 19, 3, 3, D); g.r(3, 21, 5, 2, LT);
  g.r(11, 17, 3, 6, C); g.r(11, 21, 4, 2, LT); g.r(12, 17, 1, 3, tone(C, 0.12));
  g.r(12, 11, 2, 2, LT);
  // pescoço e cabeça
  g.r(12, 10, 4, 6, C);
  g.e(16, 8, 5, 4.5, C, (x, y) => (y < 6 ? tone(C, 0.12) : C));
  g.r(19, 8, 6, 4, LT); g.r(23, 8, 2, 2, '#2a1810');
  g.p(18, 6, '#1a1020'); g.p(19, 6, '#1a1020');
  g.r(11, 4, 3, 7, D); g.r(11, 9, 2, 3, tone(D, -0.12));
  if (bark) { g.r(20, 12, 4, 2, '#c02020'); g.r(20, 14, 3, 1, LT); }
  return g.build(true, (f) => {
    f.p(37, 12, '#ffffff'); f.p(38, 12, '#1a1020'); f.p(37, 13, '#1a1020'); // olho com brilho
    f.r(47, 16, 3, 3, '#2a1810'); f.p(47, 16, '#7a7a8a'); // focinho
    f.r(24, 28, 1, 6, tone(C, -0.22)); f.r(28, 30, 1, 5, tone(C, -0.22)); f.r(20, 26, 1, 4, tone(C, 0.2)); // pelagem
    f.r(24, 38, 1, 4, tone(C, -0.22)); f.r(30, 36, 1, 4, tone(C, 0.2));
    f.r(26, 42, 8, 1, LT); f.r(22, 44, 3, 2, LT); // patas claras
  }, true);
}

/** Cachorro caramelo sentado: rabo abana, pula e late (boca aberta) quando empolgado. */
export class Dog {
  private readonly cache = new Map<string, Spr>();
  constructor(private readonly face: 1 | -1) {}

  private frame(tail: number, bark: number): Spr {
    const key = `${tail}${bark}`;
    let s = this.cache.get(key);
    if (!s) {
      s = dogSpr(tail, bark);
      if (this.face < 0) s = mirror(s);
      this.cache.set(key, s);
    }
    return s;
  }

  draw(ctx: CanvasRenderingContext2D, x: number, y: number, t: number, e: number): void {
    const jump = e > 0.05 ? Math.abs(Math.sin(t * 11)) * 30 * e : 0;
    const wag = Math.floor(((Math.sin(t * (8 + e * 14)) + 1) * 1.5)) % 3;
    shadow(ctx, x, y, 24 * 3, 0.28 - Math.min(0.12, jump * 0.004));
    drawSpr(ctx, this.frame(wag, e > 0.3 && Math.sin(t * 14) > 0 ? 1 : 0), x, y - jump);
  }
}
