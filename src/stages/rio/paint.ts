import { PIX, FLOOR_Y, X0, X1, Layer } from '../common/gfx';
import {
  dither, ditherBands, G, Grid, hash, INK, pxRect, speckle, drawSpr, shadow, tone, type Spr,
} from '../common/pixel';
import { orelhaoSpr, sunSpr, umbrellaSpr } from '../common/props';

export const HORIZON = 330;
export const SAND_TOP = 390;
export const WALK_TOP = 429;
const W = X1 - X0;

/** Perfil de morros distantes (topo y em coordenadas de mundo) ou null. */
function hillTop(x: number): number | null {
  if (x < 700) return 292 - Math.sin((x + 300) / 160) * 18 - hash(Math.floor(x / 30)) * 6;
  if (x < 1500) return null;
  const pts: ReadonlyArray<readonly [number, number]> = [[1500, 330], [1560, 250], [1640, 236], [1700, 262], [1900, 300]];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    if (x >= ax && x <= bx) return ay + ((by - ay) * (x - ax)) / (bx - ax);
  }
  return null;
}

/** Morro Dois Irmãos: vegetação em clusters, rocha exposta na face iluminada, topo arredondado. */
function paintPeak(c: CanvasRenderingContext2D, cx: number, w: number, h: number): void {
  const veg = ['#163c2c', '#245c40', '#34804f', '#52a468', '#74c484'];
  const rock = ['#c4bca4', '#9a9482', '#70705f'];
  for (let x = cx - w; x <= cx + w; x += G) {
    const dx = (x - cx) / w;
    const top = Math.round((HORIZON - h * Math.pow(Math.max(0, 1 - dx * dx), 0.7)) / G) * G;
    for (let y = top; y < HORIZON; y += G) {
      const depth = (y - top) / G;
      const gx = Math.floor(x / G), gy = Math.floor(y / G);
      const cluster = hash(Math.floor(gx / 2) * 3.1 + Math.floor(gy / 2) * 5.7);
      let col: string;
      const rocky = depth < 22 && depth > 1 && dx > -0.2 && dx < 0.5 && hash(gx * 2.3 + Math.floor(gy / 5) * 7.9) > 0.42;
      if (depth < 1) col = '#0c2a22';
      else if (rocky) {
        const lit = -dx * 1.4 + (hash(gx * 0.7) - 0.5) * 1.1;
        col = rock[lit > 0.35 ? 0 : lit > -0.25 ? 1 : 2];
      } else {
        const v = 1.7 - dx * 1.1 + (cluster - 0.5) * 2.4 + (depth < 3 ? 0.7 : 0) - Math.max(0, depth - 14) * 0.03;
        col = veg[Math.max(0, Math.min(4, Math.round(v)))];
      }
      c.fillStyle = col;
      c.fillRect(x, y, G, G);
    }
  }
}

function paintFar(c: CanvasRenderingContext2D): void {
  // morros distantes, em névoa
  for (let x = X0; x < X1; x += G) {
    const t = hillTop(x);
    if (t === null) continue;
    const top = Math.round(t / G) * G;
    pxRect(c, x, top, G, HORIZON - top, '#7aa8c4');
    pxRect(c, x, top, G, G, '#a4cce0');
  }
  dither(c, X0, HORIZON - 21, 700 - X0, 21, '#7aa8c4', '#a4cce0', 0.4);
  dither(c, 1500, HORIZON - 21, X1 - 1500, 21, '#7aa8c4', '#a4cce0', 0.4);
  paintPeak(c, 1290, 100, 135);
  paintPeak(c, 1130, 78, 100);
  pxRect(c, 1030, HORIZON - 3, 360, 3, '#163c2c');
  // cidade distante
  for (let x = X0; x < X1; x += 15) {
    if (x > 980 && x < 1400) continue;
    const hh = G * (2 + Math.floor(hash(x * 0.37) * 5));
    pxRect(c, x, HORIZON - hh, 12, hh, hash(x) > 0.5 ? '#e4eef4' : '#c8dae6');
    pxRect(c, x + 9, HORIZON - hh, 3, hh, '#a4bccc');
    pxRect(c, x, HORIZON - hh, 12, G, '#ffffff');
    for (let wy = HORIZON - hh + 6; wy < HORIZON - 3; wy += 6) pxRect(c, x + 3, wy, 3, 3, '#7aa8c4');
  }
  // mar em faixas com dithering
  ditherBands(c, X0, HORIZON, W, 66, ['#74d0e8', '#46b8e0', '#2c9ad4', '#1e80c6', '#136ab2', '#0e5aa2'], 3);
}

export const skyLayer = new Layer(X0, -702, W, 1035, 1, PIX, (c) => {
  ditherBands(c, X0, -702, W, 1035, ['#1c5cc0', '#2f7fd8', '#4aa0e6', '#74c0f0', '#a4daf4', '#d4eef2', '#fff0c0'], 4,
    [0.22, 0.4, 0.56, 0.7, 0.82, 0.92]);
  drawSpr(c, sunSpr(10, '#fff6c0', '#fff0a0'), 420, 150);
});

export const farLayer = new Layer(X0, 222, W, 177, 0.55, PIX, paintFar);

function paintWalk(c: CanvasRenderingContext2D): void {
  const rows = Math.round((648 - WALK_TOP) / G);
  const edges: number[] = [];
  for (let acc = -12, k = 0, hg = 3; acc < rows + 14; k++, hg = 3 + Math.floor(k * 0.8)) { edges.push(acc); acc += hg; }
  const bandOf = (ry: number): number => {
    let b = 0;
    while (b + 1 < edges.length && edges[b + 1] <= ry) b++;
    return b;
  };
  const nx = Math.round(W / G);
  for (let ry = 0; ry < rows; ry++) {
    let cur = '', start = 0;
    for (let k = 0; k <= nx; k++) {
      let col = '';
      if (k < nx) {
        const x = X0 + k * G;
        const b0 = bandOf(ry);
        const amp = 1 + Math.floor(b0 * 0.5), len = 90 + b0 * 22;
        const s = Math.round(amp * Math.sin((x / len) * Math.PI * 2 + b0 * 1.3));
        const dark = (bandOf(ry - s) & 1) === 0;
        const n = hash(k * 3.1 + ry * 1.7);
        col = dark ? (n < 0.05 ? '#4c4a58' : n > 0.96 ? '#34323e' : '#403e4a') : (n < 0.06 ? '#e0dcc8' : n > 0.95 ? '#f8f4e8' : '#f0ece0');
      }
      if (col !== cur) {
        if (cur) { c.fillStyle = cur; c.fillRect(X0 + start * G, WALK_TOP + ry * G, (k - start) * G, G); }
        cur = col; start = k;
      }
    }
  }
}

function paintGround(c: CanvasRenderingContext2D): void {
  // areia: faixas com dither + granulação e linha de areia molhada
  ditherBands(c, X0, SAND_TOP, W, 27, ['#f9e6ae', '#f2d79a', '#ecc884', '#e4b872'], 4);
  pxRect(c, X0, SAND_TOP, W, G, '#d8c088');
  speckle(c, X0, SAND_TOP + 6, W, 18, ['#fff2cc', '#fff8e0'], 180, 11, 2);
  speckle(c, X0, SAND_TOP + 6, W, 21, ['#c8985a', '#b88a4c'], 150, 29, 2);
  speckle(c, X0, SAND_TOP + 9, W, 15, ['#ffffff', '#f0a0a0'], 14, 77);
  // toalhas
  for (const [x, col] of [[600, '#e03a3a'], [760, '#2a9ad8'], [1180, '#f0c020']] as const) {
    pxRect(c, x, 399, 21, 9, col); pxRect(c, x + 3, 399, 3, 9, '#f8f8f8'); pxRect(c, x + 12, 399, 3, 9, '#f8f8f8'); pxRect(c, x, 408, 21, 3, tone(col, -0.3));
  }
  // mureta de concreto
  pxRect(c, X0, 417, W, G, INK);
  pxRect(c, X0, 420, W, G, '#d8d3c2'); pxRect(c, X0, 423, W, G, '#b4ae9c'); pxRect(c, X0, 426, W, G, '#8a8678');
  for (let x = X0 + 18; x < X1; x += 54) pxRect(c, x, 423, G, 6, '#6a6658');
  speckle(c, X0, 420, W, 9, ['#a09a88', '#e8e4d4'], 70, 5);
  paintWalk(c);
  // sombra da mureta no calçadão
  const a = c.globalAlpha;
  c.globalAlpha = 0.3; pxRect(c, X0, WALK_TOP, W, G, INK);
  c.globalAlpha = 0.16; pxRect(c, X0, WALK_TOP + G, W, G, INK);
  c.globalAlpha = a;
  // junta clara onde pisam os lutadores (sem competir com eles)
  c.globalAlpha = 0.18; pxRect(c, X0, FLOOR_Y + G, W, G, '#ffffff'); c.globalAlpha = a;
}

function barracaSpr(): Spr {
  const g = new Grid(46, 30, 23, 30);
  g.r(3, 14, 40, 16, '#f4efe0'); g.r(40, 14, 3, 16, '#d0c8b0'); g.r(3, 26, 40, 4, '#d8d0b8');
  for (let x = 1; x < 46; x += 3) g.r(x, 10, 3, 5, (Math.floor(x / 3) & 1) ? '#d02a2a' : '#f8f8f8');
  g.r(1, 14, 44, 1, '#8a1a1a');
  g.r(8, 18, 12, 7, '#1a3a5a'); g.r(9, 19, 10, 3, '#2a9ad8'); g.r(9, 22, 10, 2, '#1a6aa8'); g.r(7, 25, 14, 1, '#8a8678');
  g.r(25, 18, 12, 7, '#4a2a10'); g.r(26, 19, 10, 5, '#f0b020');
  for (let x = 27; x < 36; x += 3) g.r(x, 21, 2, 3, '#d02a2a');
  g.r(25, 25, 12, 1, '#8a8678');
  return g.build();
}

export const propsLayer = new Layer(X0, 291, W, 156, 1, PIX, (c) => {
  const bar = barracaSpr();
  shadow(c, 228, 420, 150); drawSpr(c, bar, 210, 420);
  drawSpr(c, umbrellaSpr(24, '#d02a2a', '#f8f8f8'), 210, 342);
  shadow(c, 480, 414, 66); drawSpr(c, umbrellaSpr(11, '#2a9ad8', '#f8f8f8'), 470, 414);
  shadow(c, 1020, 414, 60); drawSpr(c, umbrellaSpr(10, '#f0b020', '#f8f8f8'), 1010, 414);
  shadow(c, 1482, 438, 54, 0.32); drawSpr(c, orelhaoSpr(), 1470, 438);
});

export const groundLayer = new Layer(X0, 381, W, 267, 1, PIX, paintGround);
