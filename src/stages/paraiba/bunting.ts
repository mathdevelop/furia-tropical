import { Layer, PIX, X0, X1 } from '../common/gfx';
import { G, Grid, INK, pxRect, snap, tone, type Spr } from '../common/pixel';
import { FLAGS } from './paint';

const POLES = [40, 460, 1140, 1560];
/** Duas fileiras, abaixo da faixa do HUD mesmo com zoom máximo: [y base, flecha]. */
const ROWS: ReadonlyArray<readonly [number, number]> = [[147, 21], [180, 18]];

interface Flag { x: number; y: number; c: number; ph: number; r: number }
export const FLAG_LIST: Flag[] = [];
const cords: Array<[number, number, number, number, number]> = []; // a, b, y0, depth, row

ROWS.forEach(([y0, sag], r) => {
  const pts = [X0, ...POLES.map((px) => px + (r % 2 ? 14 : 0)), X1];
  let k = 0;
  for (let s = 0; s < pts.length - 1; s++) {
    const a = pts[s], b = pts[s + 1];
    const depth = b - a > 700 ? sag * 1.2 : sag * 0.6;
    cords.push([a, b, y0, depth, r]);
    const n = Math.floor((b - a) / 27);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n;
      FLAG_LIST.push({ x: snap(a + (b - a) * u), y: snap(y0 + 4 * depth * u * (1 - u)) + G, c: k % FLAGS.length, ph: k * 0.7 + r, r });
      k++;
    }
  }
});

/** Cordões em degraus e postes de madeira (estáticos). */
export const buntingLayer = new Layer(X0, 135, X1 - X0, 297, 1, PIX, (c) => {
  for (const [a, b, y0, depth] of cords) {
    for (let x = a; x < b; x += G) {
      const u = (x - a) / (b - a);
      pxRect(c, x, y0 + 4 * depth * u * (1 - u), G, G, '#2a1a0a');
    }
  }
  for (const px of POLES) {
    pxRect(c, px - 4.5, 138, 9, 288, INK);
    pxRect(c, px - 3, 139.5, 6, 285, '#8a5a2a');
    pxRect(c, px - 3, 139.5, G, 285, '#b88848'); pxRect(c, px - 1.5, 139.5, G, 285, '#a07038'); pxRect(c, px + 1.5, 139.5, 1.5, 285, '#5a3a18');
    for (let y = 150; y < 420; y += 18) { pxRect(c, px - G, y, 3, G, '#6a4018'); pxRect(c, px, y + 6, G, G, '#6a4018'); }
  }
});

/** Bandeirinhas triangulares na grade fina: 6 cores x 3 quadros de balanço, com dobra, costura e sombra. */
export function makeFlagSprites(): Spr[][] {
  return FLAGS.map((col) => [0, 1, 2].map((f) => {
    const g = new Grid(19, 13, 9, 0, true);
    for (let row = 0; row < 12; row++) {
      const w = Math.max(2, Math.round(14 - row * 1.15));
      const off = Math.round(((f - 1) * row) / 5);
      const x0 = 9 - (w >> 1) + off;
      g.r(x0, row, w, 1, col);
      g.p(x0, row, tone(col, 0.25)); g.p(x0 + 1, row, tone(col, 0.12));
      g.p(x0 + w - 1, row, tone(col, -0.28)); if (w > 6) g.p(x0 + w - 2, row, tone(col, -0.14));
      if (row > 2 && row % 4 === 0 && w > 5) g.p(x0 + (w >> 1), row, tone(col, 0.3));
    }
    g.r(2, 0, 15, 1, tone(col, -0.2)); g.r(2, 1, 15, 1, tone(col, 0.1)); // bainha de costura
    return g.build(true);
  }));
}
