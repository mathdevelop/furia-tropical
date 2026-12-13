import { Layer, PIX, X0, X1 } from '../common/gfx';
import { G, Grid, hash, INK, pxRect, snap, type Spr } from '../common/pixel';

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

/** Troncos texturizados (anéis, fibras, luz à esquerda) em camada estática; as copas animadas são sprites. */
export const trunkLayer = new Layer(X0, 99, X1 - X0, 330, 1, PIX, (c) => {
  for (const p of PALMS) {
    const wc = p.s > 1 ? 10 : 8;
    const steps = Math.round(p.h / 0.75);
    for (const pass of [0, 1]) {
      for (let i = 0; i <= steps; i++) {
        const [x, y] = trunkPoint(p, i / steps);
        const cx = snap(x), cy = snap(y);
        const row = Math.round(cy / G);
        const flare = i < steps * 0.04 ? 2 : 0;
        const x0 = cx - Math.floor(wc / 2) * G - flare * G;
        const n = wc + flare * 2;
        if (pass === 0) { pxRect(c, x0 - G, cy, (n + 2) * G, G, INK); continue; }
        const ring = row % 4;
        pxRect(c, x0, cy, n * G, G, ring === 0 ? '#5e4222' : ring === 1 ? '#8a6a3a' : '#7a5a30');
        pxRect(c, x0, cy, G, G, '#b89058'); pxRect(c, x0 + G, cy, G, G, '#a88048');
        pxRect(c, x0 + (n - 1) * G, cy, G, G, '#46300f'); pxRect(c, x0 + (n - 2) * G, cy, G, G, '#5a4020');
        for (let k = 2; k < n - 2; k++) if (hash(row * 1.3 + k * 7.1 + p.x) > 0.86) pxRect(c, x0 + k * G, cy, G, G, ring === 0 ? '#4a321a' : '#6a4a28');
      }
    }
  }
});

const GREENS = ['#86e870', '#3cb04a', '#2a8a3a', '#1c6a2c', '#124a20'];

/** Copa na grade fina: ráquis curvada com folíolos pendentes em 3 tons (luz de cima). `len` em células grossas. */
function crownSpr(len: number, sway: number): Spr {
  const L = len * 2;
  const W = L * 2 + 12, H = Math.round(L * 1.45) + 12;
  const cx = L + 6, cy = Math.round(L * 0.6) + 6;
  const g = new Grid(W, H, cx, cy, true);
  const fronds = 11;
  for (let i = 0; i < fronds; i++) {
    const a = -Math.PI + ((i + 0.5) / fronds) * Math.PI + sway + (i % 2 ? 0.06 : -0.06);
    const FL = L * (0.82 + (i % 3) * 0.09);
    const up = Math.sin(a) < -0.6;
    const dirx = Math.cos(a) < 0 ? -1 : 1;
    const steps = Math.round(FL * 1.3);
    for (let s = 1; s <= steps; s++) {
      const u = s / steps;
      const x = cx + Math.cos(a) * FL * u;
      const y = cy + Math.sin(a) * FL * u * 0.5 + u * u * FL * 0.5;
      g.p(x, y, up ? GREENS[1] : GREENS[2]);
      g.p(x, y + 1, GREENS[3]);
      if (s % 2 === 0 && u > 0.12) {
        const ll = Math.max(2, Math.round((1 - u * 0.55) * (up ? 5 : 8)));
        for (let j = 1; j <= ll; j++) {
          const lx = x + dirx * j * 0.45 * (up ? 0.5 : 1);
          const ly = y + j * (up ? 0.55 : 0.95);
          const tone2 = up ? (j < ll ? GREENS[0] : GREENS[1]) : (j < 3 ? GREENS[1] : j < ll ? GREENS[2] : GREENS[3]);
          g.p(lx, ly, tone2);
        }
      }
    }
  }
  g.e(cx - 3, cy + 4, 4, 4, '#5a3a14', (x, y) => (x - cx + y - cy < 2 ? '#7a5224' : '#4a2e10'));
  g.e(cx + 4, cy + 6, 4, 4, '#4a2e10', (x, y) => (x - cx + y - cy < 8 ? '#6a4420' : '#3a2208'));
  return g.build(false);
}

/** Copas pré-renderizadas: [tamanho 0=pequena,1=grande][frame de balanço 0..4]. */
export function makeCrowns(): Spr[][] {
  return [34, 44].map((len) => [0, 1, 2, 3, 4].map((k) => crownSpr(len, (k - 2) * 0.05)));
}
