import { drawSpr, Grid, mirror, tone, type Spr } from './pixel';

const GLASS = '#8fc4e0', TIRE = '#1c1c24', HUB = '#c8c8d0';

function wheel(g: Grid, cx: number, cy: number, r: number): void {
  g.e(cx, cy, r, r, TIRE);
  g.e(cx, cy, r * 0.45, r * 0.45, HUB);
}

/** Fusca clássico de lado, voltado para a direita; âncora no meio do chão. 46px (~140 unidades) de largura. */
export function fuscaSpr(color: string): Spr {
  const g = new Grid(46, 20, 23, 19);
  const hi = tone(color, 0.22), lo = tone(color, -0.22);
  g.r(3, 11, 41, 6, color);                                   // saia/corpo
  g.e(22, 11, 15, 8, color, (x, y) => (y < 5 ? hi : color));  // teto arredondado
  g.e(38, 12, 7, 4, color);                                   // capô
  g.e(6, 12, 5, 5, color);                                    // traseira
  g.r(3, 15, 41, 2, lo);
  g.r(3, 14, 41, 1, lo);
  g.e(21, 9, 11, 5, GLASS, (x, y) => (y > 10 ? g.get(x, y) : (x + y) % 7 === 0 ? '#d8f0f8' : GLASS));
  g.r(21, 4, 1, 7, color);                                    // coluna
  g.r(0, 15, 3, 2, '#d8d8e0'); g.r(43, 15, 3, 2, '#d8d8e0');  // para-choques
  g.r(43, 11, 2, 2, '#ffe680'); g.r(1, 11, 2, 2, '#d02020');
  g.e(10, 15, 5.5, 4.5, color); g.e(36, 15, 5.5, 4.5, color);
  wheel(g, 10, 16, 3.4); wheel(g, 36, 16, 3.4);
  return g.build(true, (f) => {
    const seam = tone(color, -0.35);
    f.r(60, 22, 1, 10, seam); f.r(30, 22, 1, 10, seam); f.r(60, 22, 1, 1, hi);
    f.r(54, 25, 3, 1, '#d8d8e0'); f.r(35, 25, 3, 1, '#d8d8e0');   // maçanetas
    f.r(40, 8, 1, 14, tone(color, -0.2));                         // coluna central do vidro
    f.r(28, 10, 8, 1, '#e8f8ff'); f.r(46, 10, 6, 1, '#e8f8ff');   // reflexos no vidro
    f.r(86, 22, 3, 3, '#ffe680'); f.p(87, 23, '#ffffff');         // farol
    f.r(2, 22, 3, 3, '#d02020'); f.p(2, 22, '#ff6a5a');           // lanterna
    for (const wx of [20, 72]) { f.r(wx - 1, 31, 3, 3, '#e8e8f0'); f.p(wx, 32, '#6a6a78'); f.r(wx - 4, 32, 1, 1, '#6a6a78'); f.r(wx + 4, 32, 1, 1, '#6a6a78'); }
    f.r(6, 30, 80, 1, tone(color, -0.35));                        // friso da saia
  }, true);
}

interface CarSet { r: Spr; l: Spr }
const cache = new Map<string, CarSet>();

/** Carro/caminhão de trânsito (voltado para a direita e espelhado). `big` = pista próxima. */
export function carSet(color: string, truck: boolean, big: boolean): CarSet {
  const key = `${color}${truck}${big}`;
  let set = cache.get(key);
  if (set) return set;
  const W = truck ? (big ? 48 : 36) : (big ? 30 : 22);
  const Hh = truck ? (big ? 17 : 13) : (big ? 12 : 9);
  const g = new Grid(W, Hh, W >> 1, Hh - 1);
  const hi = tone(color, 0.2), lo = tone(color, -0.25);
  const wr = big ? 2.4 : 1.9;
  if (truck) {
    const cab = Math.round(W * 0.24);
    g.r(0, 1, W - cab - 1, Hh - 5, '#e4e4ec'); g.r(0, 1, W - cab - 1, 1, '#f8f8f8'); g.r(0, Hh - 6, W - cab - 1, 1, '#a8a8b8');
    for (let x = 4; x < W - cab - 2; x += 5) g.r(x, 2, 1, Hh - 8, '#c8c8d4');
    g.r(W - cab - 1, 4, cab + 1, Hh - 8, color); g.r(W - cab - 1, 4, cab + 1, 1, hi);
    g.r(W - cab + 1, 5, cab - 2, 3, '#1a2840');
    g.r(0, Hh - 5, W, 2, lo);
  } else {
    const roofL = Math.round(W * 0.2), roofR = Math.round(W * 0.74);
    const top = Math.round(Hh * 0.18);
    g.r(0, top + 3, W, Hh - top - 6, color); g.r(1, top + 3, W - 2, 1, hi); g.r(0, Hh - 5, W, 2, lo);
    for (let r = 0; r < 3; r++) g.r(roofL + r, top + r, roofR - roofL - r * 2 + 2, 1, r === 0 ? hi : color);
    g.r(roofL + 2, top + 1, roofR - roofL - 3, 2, '#1a2840');
    g.r(Math.round(W * 0.47), top + 1, 1, 2, color);
  }
  g.r(0, Hh - 7 + (truck ? 0 : 1), 1, 2, '#d02020'); g.r(W - 1, Hh - 7 + (truck ? 0 : 1), 1, 2, '#fff0b0');
  wheel(g, truck ? 6 : W * 0.24, Hh - 3, wr); wheel(g, W * 0.76, Hh - 3, wr);
  if (truck) wheel(g, W * 0.52, Hh - 3, wr);
  const r = g.build(true, (f) => {
    const wy = (Hh - 3) * 2;
    for (const wx of truck ? [6, W * 0.52, W * 0.76] : [W * 0.24, W * 0.76]) { f.r(Math.round(wx * 2) - 1, wy - 1, 2, 2, HUB); f.p(Math.round(wx * 2), wy, '#6a6a78'); }
    f.r(W * 2 - 3, (Hh - 7 + (truck ? 0 : 1)) * 2, 2, 2, '#ffffff'); f.p(1, (Hh - 7 + (truck ? 0 : 1)) * 2, '#ff7a6a');
    if (!truck) { const t0 = Math.round(Hh * 0.18) * 2; f.r(Math.round(W * 0.2) * 2 + 4, t0 + 3, 4, 1, '#7aa0c8'); f.r(Math.round(W * 0.74) * 2 - 6, t0 + 3, 3, 1, '#7aa0c8'); }
    else f.r(2, 4, W * 2 - 4, 1, '#ffffff');
  }, true);
  set = { r, l: mirror(r) };
  cache.set(key, set);
  return set;
}

export function drawCarSpr(c: CanvasRenderingContext2D, set: CarSet, x: number, y: number, face: 1 | -1): void {
  drawSpr(c, face > 0 ? set.r : set.l, x, y);
}
