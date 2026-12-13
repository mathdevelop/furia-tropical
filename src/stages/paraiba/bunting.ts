import { Layer, PIX, X0, X1 } from '../common/gfx';
import { G, Grid, INK, pxBox, pxRect, snap, type Spr } from '../common/pixel';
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
    pxBox(c, px - 3, 138, 6, 288, '#8a5a2a', INK);
    pxRect(c, px - 3, 138, G, 288, '#b88848');
    for (let y = 150; y < 420; y += 18) pxRect(c, px, y, G, G, '#6a4018');
  }
});

/** Bandeirinhas triangulares: 6 cores x 3 quadros de balanço. */
export function makeFlagSprites(): Spr[][] {
  const widths = [6, 6, 4, 4, 2, 2];
  return FLAGS.map((col) => [0, 1, 2].map((f) => {
    const g = new Grid(9, 6, 4, 0);
    widths.forEach((w, row) => {
      const off = Math.round(((f - 1) * row) / 3);
      g.r(4 - (w >> 1) + off, row, w, 1, col);
    });
    g.r(1, 0, 7, 1, col);
    return g.build(false);
  }));
}
