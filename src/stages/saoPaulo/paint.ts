import { Layer, PIX, X0, X1 } from '../common/gfx';
import {
  dither, ditherBands, drawGlow, drawSpr, fadeOver, G, hash, INK, pxRect, shadow, speckle, tone,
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

/** Skyline em pixel art: prédios com janelas variadas, antenas, caixas d'água e letreiros; névoa em dithering. */
function skyline(c: CanvasRenderingContext2D, base: number, seed: number, minH: number, maxH: number, tint: Tint, lit: number): void {
  let x = X0;
  for (let n = 0; x < X1; n++) {
    const wc = 8 + Math.floor(hash(seed + n * 1.7) * 11);
    const w = wc * G;
    const h = Math.round((minH + hash(seed + n * 3.1) * (maxH - minH)) / G) * G;
    const top = base - h;
    pxRect(c, x, top, w, h, tint.body);
    pxRect(c, x + w - 2 * G, top, 2 * G, h, tint.side);
    pxRect(c, x, top, w, G, tint.top);
    const r = hash(seed + n);
    if (r > 0.72) { pxRect(c, x + w / 2 - G, top - 8 * G, G, 8 * G, tint.side); pxRect(c, x + w / 2 - G, top - 8 * G, G, G, '#ff4040'); }
    else if (r > 0.5) { pxRect(c, x + G, top - 3 * G, 5 * G, 3 * G, tint.side); pxRect(c, x + G, top - 3 * G, 5 * G, G, tint.top); }
    else if (r > 0.4) {
      const sc = SIGNS[n % SIGNS.length];
      pxRect(c, x + G, top - 5 * G, 6 * G, 2 * G, sc); pxRect(c, x + 2 * G, top - 5 * G, 4 * G, G, '#ffffff');
      pxRect(c, x + 2 * G, top - 3 * G, G, 3 * G, tint.side);
    }
    for (let wy = top + 2 * G; wy < base - 2 * G; wy += 3 * G) {
      for (let wx = x + G; wx < x + w - 3 * G; wx += 2 * G) {
        const q = hash(seed * 31 + wx * 0.37 + wy * 1.13);
        if (q < lit) pxRect(c, wx, wy, G, 2 * G, WIN[Math.floor(hash(wx + wy * 0.7) * WIN.length)]);
        else if (q < lit + 0.18) pxRect(c, wx, wy, G, 2 * G, tone(tint.body, 0.09));
      }
    }
    x += w + (hash(seed + n * 9) > 0.7 ? G : 0);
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
  for (let r = 0, y = WALK_TOP + 3; y < 648; r++, y += 12) {
    const off = (r & 1) * 18;
    for (let x = X0 - 36 + off; x < X1; x += 36) {
      pxRect(c, x, y, 36, 12, tones[Math.floor(hash(x * 0.13 + r * 7.7) * 3)]);
      pxRect(c, x, y, 36, G, '#9090a6');
      pxRect(c, x, y, G, 12, '#9090a6');
    }
  }
  speckle(c, X0, WALK_TOP + 6, W, 200, ['#8a8aa0', '#b8b8c8'], 160, 21);
}

export const roadLayer = new Layer(X0, 366, W, 282, 1, PIX, (c) => {
  pxRect(c, X0, 366, W, G, INK); pxRect(c, X0, 369, W, G, '#a8a8bc'); pxRect(c, X0, 372, W, G, '#6a6a84');
  ditherBands(c, X0, ROAD_TOP, W, 57, ['#2c2e3e', '#31334a', '#2e3044'], 5);
  speckle(c, X0, ROAD_TOP, W, 57, ['#242634', '#444660', '#3a3c54'], 260, 3, 2);
  speckle(c, X0, ROAD_TOP, W, 57, ['#14121c'], 20, 44, 3); // manchas
  for (let x = X0 + 6; x < X1; x += 72) { pxRect(c, x, 399, 36, G, '#e8c840'); pxRect(c, x, 402, 36, G, '#8a7420'); }
  pxRect(c, X0, 429, W, G, '#6a6a82');
  pxRect(c, X0, 432, W, G, INK); pxRect(c, X0, WALK_TOP, W, G, '#dcdce6');
  paintPavers(c);
  const a = c.globalAlpha;
  c.globalAlpha = 0.25; pxRect(c, X0, WALK_TOP + G, W, G, INK);
  c.globalAlpha = a;
});

export const propsLayer = new Layer(X0, 219, W, 267, 1, PIX, (c) => {
  // guard-rail
  pxRect(c, X0, 426, W, 9, INK); pxRect(c, X0, 429, W, G, '#c4c4d4'); pxRect(c, X0, 432, W, G, '#7a7a92');
  for (let x = X0; x < X1; x += 60) { pxRect(c, x, 426, 9, 9, INK); pxRect(c, x + G, 426, G, 6, '#9a9aaa'); }
  // postes de luz com lâmpada acesa
  for (const x of LAMPS) {
    pxBoxPole(c, x);
    pxRect(c, x + 12, 252, 24, 9, INK); pxRect(c, x + 15, 252, 18, G, '#fff4c0'); pxRect(c, x + 15, 255, 18, G, '#ffd878');
    shadow(c, x + 3, WALK_TOP + 12, 30, 0.3);
    drawGlow(c, '#ffe8a0', 9, x + 24, 258, 0.5);
  }
  shadow(c, 236, 456, 150, 0.34);
  drawSpr(c, fuscaSpr('#e8c820'), 230, 453);
});

function pxBoxPole(c: CanvasRenderingContext2D, x: number): void {
  pxRect(c, x - 6, 246, 12, 192, INK);
  pxRect(c, x - 3, 249, 6, 186, '#585868');
  pxRect(c, x - 3, 249, G, 186, '#80809a');
  pxRect(c, x - 6, 246, 42, 9, INK); pxRect(c, x - 3, 249, 36, G, '#585868');
}
