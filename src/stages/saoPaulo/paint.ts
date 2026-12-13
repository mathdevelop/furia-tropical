import { Layer, PIX, X0, X1 } from '../common/gfx';
import {
  dither, ditherBands, drawGlow, drawSpr, fadeOver, G, hash, INK, pxRect, shadow, speckle, tone, U,
} from '../common/pixel';
import { fuscaSpr } from '../common/vehicles';

export const RIVER_TOP = 339;
export const ROAD_TOP = 375;
export const WALK_TOP = 435;
const W = X1 - X0;
const LAMPS = [90, 470, 1160, 1520];

interface Tint { body: string; side: string; top: string; haze: string }
const WIN = ['#ffd870', '#fff2b8', '#ff9a58', '#b8d8ff', '#ffe08a'];
const SIGNS = ['#e83030', '#30c8e8', '#f0a020', '#e850a8'];

/** Skyline em pixel art fino: prédios com janelas de 2 tons, frisos de laje, antenas, caixas d'água e letreiros; névoa em dithering. */
function skyline(c: CanvasRenderingContext2D, base: number, seed: number, minH: number, maxH: number, tint: Tint, lit: number): void {
  let x = X0;
  const ledge = tone(tint.body, 0.08);
  for (let n = 0; x < X1; n++) {
    const wc = 8 + Math.floor(hash(seed + n * 1.7) * 11);
    const w = wc * U;
    const h = Math.round((minH + hash(seed + n * 3.1) * (maxH - minH)) / U) * U;
    const top = base - h;
    pxRect(c, x, top, w, h, tint.body);
    pxRect(c, x + w - 2 * G, top, 2 * G, h, tint.side);
    pxRect(c, x + w - 3 * G, top, G, h, tone(tint.body, -0.1));
    pxRect(c, x, top, w, G, tint.top);
    pxRect(c, x, top + G, G, h - G, tone(tint.body, 0.06));
    const r = hash(seed + n);
    if (r > 0.72) {
      pxRect(c, x + w / 2 - G, top - 8 * U, G, 8 * U, tint.side); pxRect(c, x + w / 2 - G, top - 8 * U, G, G, '#ff4040');
      pxRect(c, x + w / 2 - 3 * G, top - 3 * U, 3 * G, G, tint.side);
    } else if (r > 0.5) {
      pxRect(c, x + U, top - 3 * U, 5 * U, 3 * U, tint.side); pxRect(c, x + U, top - 3 * U, 5 * U, G, tint.top);
      for (let lx = x + U + G; lx < x + 6 * U; lx += 3) pxRect(c, lx, top - 3 * U + G, G, 2 * U - G, tone(tint.side, -0.2));
      pxRect(c, x + 2 * U, top - U, G, U, INK); pxRect(c, x + 5 * U, top - U, G, U, INK);
    } else if (r > 0.4) {
      const sc = SIGNS[n % SIGNS.length];
      pxRect(c, x + U, top - 5 * U, 6 * U, 2 * U, sc); pxRect(c, x + 2 * U, top - 5 * U, 4 * U, G, '#ffffff');
      pxRect(c, x + 2 * U, top - 3 * U, G, 3 * U, tint.side); pxRect(c, x + 6 * U, top - 3 * U, G, 3 * U, tint.side);
    }
    for (let wy = top + 2 * U; wy < base - 2 * U; wy += 2 * U) {
      pxRect(c, x + G, wy - 1.5, w - 3 * G, G, ledge);
      for (let wx = x + U; wx < x + w - 3 * U; wx += 2 * U) {
        const q = hash(seed * 31 + wx * 0.37 + wy * 1.13);
        if (q < lit) {
          const wc2 = WIN[Math.floor(hash(wx + wy * 0.7) * WIN.length)];
          pxRect(c, wx, wy, U, G, wc2); pxRect(c, wx, wy + G, U, G, tone(wc2, -0.22));
        } else if (q < lit + 0.18) {
          pxRect(c, wx, wy, U, 2 * G, tone(tint.body, 0.09));
        } else {
          pxRect(c, wx, wy, U, 2 * G, tone(tint.body, -0.1));
        }
      }
    }
    x += w + (hash(seed + n * 9) > 0.7 ? U : 0);
  }
  fadeOver(c, X0, base - 42, X1 - X0, 42, tint.haze, 0.04, 0.6);
}

export const skyLayer = new Layer(X0, -702, W, 1047, 1, PIX, (c) => {
  ditherBands(c, X0, -702, W, 1047,
    ['#0c0830', '#180e46', '#2a1860', '#44226e', '#70307a', '#a64270', '#d85c60', '#f88a54', '#ffb466', '#ffd88a'], 4,
    [0.3, 0.42, 0.52, 0.62, 0.72, 0.82, 0.9, 0.95, 0.98]);
  speckle(c, X0, -702, W, 640, ['#ffffff', '#d8d0ff', '#ffe8c0'], 90, 5);
});

export const farSky = new Layer(X0, 93, W, 261, 0.3, PIX, (c) => {
  skyline(c, 351, 11, 90, 240, { body: '#4a3a7c', side: '#382c66', top: '#6a58a0', haze: '#e0605a' }, 0.3);
});
export const nearSky = new Layer(X0, 120, W, 231, 0.5, PIX, (c) => {
  skyline(c, 348, 57, 54, 168, { body: '#241e46', side: '#16122e', top: '#3c3468', haze: '#c8486a' }, 0.5);
});

export const riverLayer = new Layer(X0, 333, W, 48, 1, PIX, (c) => {
  ditherBands(c, X0, RIVER_TOP, W, 39, ['#f08a5a', '#c8607a', '#7a4a82', '#3a2c6a', '#1e1e4c', '#12163a'], 3,
    [0.12, 0.3, 0.5, 0.7, 0.88]);
  pxRect(c, X0, 333, W, 6, '#1a1030');
  dither(c, X0, 333, W, 6, null, '#3a2c5a', 0.35);
  speckle(c, X0, RIVER_TOP + 3, W, 30, ['#ffd078', '#ff9a58', '#a090ff'], 70, 9, 3);
});

function paintPavers(c: CanvasRenderingContext2D): void {
  ditherBands(c, X0, WALK_TOP + 3, W, 213, ['#a6a6b8', '#a0a0b4', '#9a9aae'], 4);
  const tones = ['#a8a8ba', '#a0a0b4', '#9c9cb0'];
  for (let r = 0, y = WALK_TOP + 3; y < 648; r++, y += 9) {
    const off = (r & 1) * 15;
    for (let x = X0 - 30 + off; x < X1; x += 30) {
      pxRect(c, x, y, 30, 9, tones[Math.floor(hash(x * 0.13 + r * 7.7) * 3)]);
      pxRect(c, x, y, 30, G, '#9090a6');
      pxRect(c, x, y, G, 9, '#9090a6');
      pxRect(c, x + G, y + G, 30 - G, G, '#b4b4c6');
    }
  }
  speckle(c, X0, WALK_TOP + 6, W, 200, ['#8a8aa0', '#b8b8c8'], 160, 21);
}

export const roadLayer = new Layer(X0, 366, W, 282, 1, PIX, (c) => {
  pxRect(c, X0, 366, W, G, INK); pxRect(c, X0, 367.5, W, G, '#c4c4d4'); pxRect(c, X0, 369, W, G, '#a8a8bc');
  pxRect(c, X0, 370.5, W, G, '#6a6a84'); pxRect(c, X0, 372, W, G, '#4a4a60'); pxRect(c, X0, 373.5, W, G, '#3a3a50');
  ditherBands(c, X0, ROAD_TOP, W, 57, ['#2c2e3e', '#31334a', '#2e3044'], 5);
  speckle(c, X0, ROAD_TOP, W, 57, ['#242634', '#444660', '#3a3c54'], 260, 3, 2);
  speckle(c, X0, ROAD_TOP, W, 57, ['#14121c'], 20, 44, 3); // manchas
  for (let x = X0 + 6; x < X1; x += 72) { pxRect(c, x, 399, 36, 2 * G, '#f0d048'); pxRect(c, x, 402, 36, G, '#8a7420'); }
  pxRect(c, X0, 429, W, G, '#8a8aa2'); pxRect(c, X0, 430.5, W, G, '#6a6a82');
  pxRect(c, X0, 432, W, G, '#3a3a50'); pxRect(c, X0, 433.5, W, G, INK); pxRect(c, X0, WALK_TOP, W, G, '#dcdce6');
  paintPavers(c);
  const a = c.globalAlpha;
  c.globalAlpha = 0.3; pxRect(c, X0, WALK_TOP + G, W, G, INK);
  c.globalAlpha = 0.14; pxRect(c, X0, WALK_TOP + 2 * G, W, G, INK);
  c.globalAlpha = a;
});

export const propsLayer = new Layer(X0, 219, W, 267, 1, PIX, (c) => {
  // guard-rail em 4 tons com postes
  pxRect(c, X0, 426, W, G, INK);
  ['#e0e0ec', '#c4c4d4', '#a8a8bc', '#7a7a92'].forEach((col, i) => pxRect(c, X0, 427.5 + i * G, W, G, col));
  pxRect(c, X0, 433.5, W, G, INK);
  for (let x = X0; x < X1; x += 60) {
    pxRect(c, x, 426, 9, 9, INK); pxRect(c, x + G, 427.5, 6, 6, '#8a8aa0'); pxRect(c, x + G, 427.5, G, 6, '#c8c8d8'); pxRect(c, x + 6, 427.5, G, 6, '#5a5a70');
  }
  // postes de luz com lâmpada acesa
  for (const x of LAMPS) {
    pxBoxPole(c, x);
    pxRect(c, x + 12, 250.5, 24, 7.5, INK);
    pxRect(c, x + 13.5, 252, 21, G, '#fff8d0'); pxRect(c, x + 13.5, 253.5, 21, G, '#ffe898'); pxRect(c, x + 13.5, 255, 21, G, '#d8a850');
    shadow(c, x + 3, WALK_TOP + 12, 30, 0.3);
    drawGlow(c, '#ffe8a0', 18, x + 24, 258, 0.5);
  }
  shadow(c, 236, 456, 150, 0.34);
  drawSpr(c, fuscaSpr('#e8c820'), 230, 453);
});

function pxBoxPole(c: CanvasRenderingContext2D, x: number): void {
  pxRect(c, x - 4.5, 246, 9, 192, INK);
  pxRect(c, x - 3, 247.5, 6, 189, '#585868');
  pxRect(c, x - 3, 247.5, G, 189, '#8a8aa4');
  pxRect(c, x + 1.5, 247.5, 1.5, 189, '#3e3e4c');
  pxRect(c, x - 4.5, 246, 40.5, 6, INK); pxRect(c, x - 3, 247.5, 37.5, 3, '#585868'); pxRect(c, x - 3, 247.5, 37.5, G, '#80809a');
  pxRect(c, x - 7.5, 432, 15, 6, INK); pxRect(c, x - 6, 433.5, 12, 3, '#585868'); // base
}
