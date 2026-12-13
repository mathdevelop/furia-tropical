import { Layer, PIX, X0, X1 } from '../common/gfx';
import { dither, ditherBands, drawSpr, G, Grid, hash, INK, pxRect, shadow, speckle, tone, type Spr } from '../common/pixel';
import { sunSpr } from '../common/props';

export const SEA_TOP = 300;
export const SAND_TOP = 390;
export const FLAGS = ['#e8302a', '#ffd22a', '#2a7ae8', '#2ab85a', '#f08a1e', '#e85ab0'] as const;
const W = X1 - X0;

export const skyLayer = new Layer(X0, -702, W, 1002, 1, PIX, (c) => {
  ditherBands(c, X0, -702, W, 1002, ['#1a58c8', '#2c72dc', '#4a9aec', '#7ac0f2', '#b0dcf2', '#ffe4a0', '#ffc880', '#ffa468'], 4,
    [0.3, 0.46, 0.6, 0.72, 0.82, 0.9, 0.96]);
  drawSpr(c, sunSpr(11, '#fff2b0', '#ffe8a0'), 1260, 231);
});

export const seaLayer = new Layer(X0, 267, W, 126, 0.7, PIX, (c) => {
  // falésia do Cabo Branco, à esquerda: estratos horizontais, sulcos de erosão e topo com vegetação
  const strata = ['#d8683a', '#e07848', '#c85a30', '#e89060', '#d0623a'];
  for (let x = X0; x < 450; x += G) {
    const top = Math.round((SEA_TOP - 18 - Math.sin(x / 90) * 10 - hash(Math.floor(x / 15)) * 4) / G) * G;
    const gx = Math.floor(x / G);
    const gully = hash(gx * 0.31) > 0.86;
    for (let y = top; y < SEA_TOP; y += G) {
      const row = Math.floor((y - top) / 4.5);
      let col = strata[Math.floor(hash(row * 3.7 + 1) * strata.length)];
      if (x > 300) col = tone(col, -0.2);
      if (gully || hash(gx * 1.7 + y * 0.9) > 0.93) col = tone(col, -0.18);
      else if (hash(gx * 2.9 + y * 0.4) > 0.95) col = tone(col, 0.18);
      pxRect(c, x, y, G, G, col);
    }
    pxRect(c, x, top, G, G, '#8a3a1c');
    const gr = hash(gx * 0.9);
    pxRect(c, x, top - 4.5, G, 3, gr > 0.5 ? '#4a9a5a' : '#3a8a4a'); pxRect(c, x, top - 6, G, G, gr > 0.7 ? '#8ae088' : '#6ac070');
    pxRect(c, x, top - 1.5, G, G, '#2e6a3c');
  }
  dither(c, X0, SEA_TOP - 9, 750, 9, null, '#e8c8b0', 0.4);
  ditherBands(c, X0, SEA_TOP, W, 93, ['#a0f0dc', '#5ee0cc', '#26cab8', '#14b0b0', '#0e94aa', '#0a7ea8'], 3);
  pxRect(c, X0, SEA_TOP - 3, W, 3, '#e8f8f4');
  pxRect(c, X0, SEA_TOP - 1.5, W, G, '#c4f0e8');
  // velas distantes no horizonte: mastro, pano triangular e casco
  for (const x of [640, 930]) {
    pxRect(c, x, SEA_TOP - 13.5, G, 12, INK);
    for (let r = 0; r < 8; r++) pxRect(c, x + G, SEA_TOP - 12 + r * G, G * (1 + Math.round(r * 0.8)), G, r < 4 ? '#ffffff' : '#dfe8f0');
    pxRect(c, x - 3, SEA_TOP - 1.5, 12, G, '#6a4a22');
  }
});

export const sandLayer = new Layer(X0, 387, W, 261, 1, PIX, (c) => {
  ditherBands(c, X0, SAND_TOP, W, 258, ['#fbe6b0', '#f6dea6', '#f0d498', '#ead08c', '#e4c47e', '#dfba74'], 5);
  pxRect(c, X0, SAND_TOP, W, G, '#cdb67e'); pxRect(c, X0, SAND_TOP + G, W, G, '#dcc690');
  speckle(c, X0, SAND_TOP + 9, W, 230, ['#fff6d4', '#fffbe8'], 220, 4, 2);
  speckle(c, X0, SAND_TOP + 9, W, 230, ['#c8a064', '#b88c50'], 200, 24, 2);
  speckle(c, X0, SAND_TOP + 12, W, 120, ['#ffffff', '#f4a8a0', '#e8d0f0'], 18, 66);
  const a = c.globalAlpha;
  c.globalAlpha = 0.12; pxRect(c, X0, 463, W, 3, INK); c.globalAlpha = a;
});

function barracaSpr(): Spr {
  const g = new Grid(54, 42, 27, 42);
  for (let r = 0; r < 18; r++) {
    const hw = Math.round(2 + r * 1.55);
    for (let x = 27 - hw; x <= 27 + hw; x++) {
      const k = (x + r) % 4 === 0 ? '#a8761c' : (x - r) % 5 === 0 ? '#f0c860' : '#d8a83a';
      g.p(x, r + 3, r > 14 ? tone(k, -0.12) : k);
    }
  }
  for (let x = 1; x < 53; x += 2) g.p(x, 21, '#a8761c');
  g.r(8, 22, 38, 20, '#8a5a2a');
  for (let x = 9; x < 46; x += 4) g.r(x, 22, 1, 18, '#6a4018');
  g.r(8, 22, 38, 3, '#4a2a10');
  g.r(5, 22, 3, 20, '#6a4018'); g.r(46, 22, 3, 20, '#6a4018');
  for (let i = 0; i < 6; i++) { g.r(12 + i * 6, 26, 3, 5, FLAGS[i]); g.r(13 + i * 6, 31, 1, 2, '#f8f0c8'); }
  g.r(4, 33, 46, 3, '#c8883a'); g.r(4, 33, 46, 1, '#f0b860');
  g.r(10, 36, 34, 6, '#6a4018');
  return g.build(true, (f) => {
    for (let x = 18; x < 90; x += 8) f.r(x, 46, 1, 3, '#4a2a10');
    f.r(10, 60, 88, 1, '#5a3410'); f.r(10, 70, 88, 1, '#8a5a2a');
  }, true);
}

export const barracaLayer = new Layer(246, 297, 168, 135, 1, PIX, (c) => {
  shadow(c, 345, 429, 150, 0.3);
  drawSpr(c, barracaSpr(), 330, 429);
});

function jangadaSpr(): Spr {
  const g = new Grid(28, 26, 13, 26);
  g.r(10, 3, 2, 17, '#6a4a22');
  for (let y = 4; y < 19; y++) {
    const w = Math.round((y - 3) * 0.95);
    for (let x = 0; x < w; x++) g.p(12 + x, y, x === w - 1 ? '#c8c8d0' : '#f2f2f2');
  }
  g.r(14, 10, 8, 2, '#e8302a');
  g.r(0, 20, 28, 3, '#c8a060'); g.r(1, 23, 26, 2, '#a88040'); g.r(0, 20, 28, 1, '#e8c888');
  g.r(0, 21, 2, 3, '#8a5a2a'); g.r(26, 21, 2, 3, '#8a5a2a');
  for (let x = 4; x < 26; x += 5) g.p(x, 21, '#8a6a36');
  return g.build(true, (f) => {
    f.r(30, 14, 1, 22, '#b8b8c8'); f.r(30, 24, 14, 1, '#c8c8d0'); f.r(30, 30, 10, 1, '#c8c8d0');
    f.r(2, 42, 52, 1, '#f0d8a0'); for (let x = 6; x < 52; x += 7) f.r(x, 46, 1, 2, '#6a4a22');
  }, true);
}
export const makeJangada = jangadaSpr;
