import { Layer, PIX, X0, X1 } from '../common/gfx';
import { G, Grid, INK, pxRect, snap, type Spr } from '../common/pixel';

export interface Palm { x: number; h: number; lean: number; s: number; phase: number }
export const PALMS: readonly Palm[] = [
  { x: 60, h: 300, lean: 40, s: 1.1, phase: 0 }, { x: 470, h: 230, lean: -30, s: 0.85, phase: 2 },
  { x: 1170, h: 240, lean: 34, s: 0.85, phase: 4 }, { x: 1500, h: 310, lean: -44, s: 1.1, phase: 1 },
];
const BASE_Y = 420;

export function palmTop(p: Palm): [number, number] {
  return [p.x + p.lean, BASE_Y - p.h];
}

function trunkPoint(p: Palm, u: number): [number, number] {
  const [tx, ty] = palmTop(p);
  const a = 1 - u;
  return [a * a * p.x + 2 * a * u * (p.x - p.lean * 0.2) + u * u * tx, a * a * BASE_Y + 2 * a * u * (BASE_Y - p.h * 0.55) + u * u * ty];
}

/** Troncos texturizados (anéis, luz à esquerda) em camada estática; as copas animadas são sprites. */
export const trunkLayer = new Layer(X0, 99, X1 - X0, 330, 1, PIX, (c) => {
  for (const p of PALMS) {
    const wc = p.s > 1 ? 5 : 4;
    const steps = Math.round(p.h / 1.5);
    for (const pass of [0, 1]) {
      for (let i = 0; i <= steps; i++) {
        const [x, y] = trunkPoint(p, i / steps);
        const cx = snap(x), cy = snap(y);
        const row = Math.round(cy / G);
        const flare = i < steps * 0.04 ? 1 : 0;
        const x0 = cx - Math.floor(wc / 2) * G - flare * G;
        const n = wc + flare * 2;
        if (pass === 0) { pxRect(c, x0 - G, cy, (n + 2) * G, G, INK); continue; }
        pxRect(c, x0, cy, n * G, G, '#7a5a30');
        pxRect(c, x0, cy, G, G, '#a88048');
        pxRect(c, x0 + (n - 1) * G, cy, G, G, '#523818');
        if (row % 3 === 0) { pxRect(c, x0 + G, cy, (n - 2) * G, G, '#5e4222'); pxRect(c, x0, cy, G, G, '#8a6838'); }
        else if (row % 3 === 1 && (row & 1)) pxRect(c, x0 + G * 2, cy, G, G, '#6a4a28');
      }
    }
  }
});

const GREENS = ['#74d860', '#3cb04a', '#2a8a3a', '#1c6a2c'];

function crownSpr(len: number, sway: number): Spr {
  const W = len * 2 + 6, H = Math.round(len * 1.45) + 6;
  const cx = len + 3, cy = Math.round(len * 0.6) + 3;
  const g = new Grid(W, H, cx, cy);
  const fronds = 9;
  for (let i = 0; i < fronds; i++) {
    const a = -Math.PI + ((i + 0.5) / fronds) * Math.PI + sway + (i % 2 ? 0.07 : -0.07);
    const L = len * (0.82 + (i % 3) * 0.09);
    const up = Math.sin(a) < -0.6;
    for (let u = 0.04; u <= 1; u += 0.02) {
      const x = cx + Math.cos(a) * L * u;
      const y = cy + Math.sin(a) * L * u * 0.5 + u * u * L * 0.5;
      const col = u < 0.35 ? GREENS[1] : (i % 2 ? GREENS[1] : GREENS[2]);
      g.p(x, y, up ? GREENS[0] : col);
      g.p(x, y + 1, GREENS[2]);
      if (u < 0.7) { g.p(x, y - 1, up ? GREENS[1] : GREENS[2]); g.p(x, y + 2, GREENS[3]); }
      if (u > 0.2 && Math.round(u * 50) % 2 === 0) {
        const lx = u * 0.1 * L;
        g.p(x + (Math.cos(a) < 0 ? -1 : 1) * 0, y + 2 + (u > 0.6 ? 1 : 0), GREENS[3]);
        g.p(x, y + 3 + ((i + Math.round(u * 50)) % 2), lx > 1 ? GREENS[2] : GREENS[3]);
      }
    }
  }
  g.e(cx - 1.5, cy + 2, 2, 2, '#5a3a14'); g.e(cx + 2, cy + 3, 2, 2, '#4a2e10');
  return g.build();
}

/** Copas pré-renderizadas: [tamanho 0=pequena,1=grande][frame de balanço 0..4]. */
export function makeCrowns(): Spr[][] {
  return [34, 44].map((len) => [0, 1, 2, 3, 4].map((k) => crownSpr(len, (k - 2) * 0.05)));
}
