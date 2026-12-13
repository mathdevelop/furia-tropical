import { Layer, PIX, X0, X1 } from '../common/gfx';
import {
  bayer, dither, ditherBands, drawSpr, fadeOver, G, hash, INK, pxBox, pxRect, speckle,
} from '../common/pixel';
import { sunSpr } from '../common/props';

export const LAWN_TOP = 384;
export const PLAZA_TOP = 423;
const WHITE = '#f4f0e4', HI = '#fffdf4', MID = '#dedacb', SHADE = '#c4bfb0', DEEP = '#9a9484';
const GLASS = '#2a4a6a', GLASS_HI = '#4a7aa0';
const W = X1 - X0;

export const skyLayer = new Layer(X0, -702, W, 1095, 1, PIX, (c) => {
  ditherBands(c, X0, -702, W, 1095, ['#1f6fd6', '#3a8ce8', '#58a8f0', '#86c6f6', '#b0dcf8', '#d8eefa', '#fff4d0'], 4,
    [0.3, 0.46, 0.6, 0.73, 0.84, 0.93]);
  drawSpr(c, sunSpr(8, '#fff6c0', '#fff4b0'), 1240, 90);
});

export const horizonLayer = new Layer(X0, 222, W, 177, 0.4, PIX, (c) => {
  // Esplanada dos Ministérios em névoa: blocos com colunata fina
  for (let x = X0; x < X1; x += 40) {
    if (x > 380 && x < 1250) continue;
    pxRect(c, x, 354, 36, 24, '#9fb4cc');
    pxRect(c, x, 354, 36, G, '#b8cadc'); pxRect(c, x, 355.5, 36, G, '#a8bcd2');
    for (let i = 0; i < 9; i++) pxRect(c, x + 3 + i * 3.5, 360, G, 15, '#86a0bc');
    pxRect(c, x + 33, 357, G, 21, '#7e98b4'); pxRect(c, x, 375, 36, G, '#8aa4c0');
  }
  // Torre de TV
  pxRect(c, 255, 234, 6, 144, '#86a0bc'); pxRect(c, 255, 234, G, 144, '#a4b8d0'); pxRect(c, 259.5, 234, G, 144, '#6a84a0');
  pxRect(c, 246, 270, 24, 6, '#86a0bc'); pxRect(c, 246, 270, 24, G, '#a4b8d0');
  pxRect(c, 249, 276, 18, 3, '#6a84a0');
  pxRect(c, 246, 372, 24, 6, '#86a0bc'); pxRect(c, 249, 340, 18, 3, '#86a0bc');
  pxRect(c, 256.5, 213, G, 21, '#86a0bc');
  pxRect(c, X0, 375, W, 12, '#9fb4cc');
  dither(c, X0, 366, W, 12, null, '#b8cadc', 0.5);
  fadeOver(c, X0, 348, W, 30, '#d0e0ee', 0.1, 0.8);
});

/** Esfera/cúpula sombreada em 5 tons (luz de cima à esquerda) com dithering sutil nas fronteiras. */
function shadeCell(lit: number, x: number, y: number): string {
  const v = lit + (bayer(x / G, y / G) - 0.5) * 0.2;
  return v > 0.6 ? HI : v > 0.22 ? WHITE : v > -0.08 ? MID : v > -0.45 ? SHADE : DEEP;
}

function paintDomes(c: CanvasRenderingContext2D): void {
  const h = G / 2;
  // Senado: cúpula convexa
  const cx = 650, cy = 330, r = 68;
  for (let y = cy - r - G; y < cy; y += G) {
    for (let x = cx - r - G; x < cx + r + G; x += G) {
      const d = Math.hypot(x + h - cx, y + h - cy);
      if (d > r + G) continue;
      if (d > r) { pxRect(c, x, y, G, G, INK); continue; }
      const nx = (x + h - cx) / r, ny = (y + h - cy) / r;
      pxRect(c, x, y, G, G, shadeCell(-nx * 0.55 - ny * 0.8 + 0.1, x, y));
    }
  }
  // Câmara: tigela côncava aberta para o céu
  const bx = 950, by = 300;
  for (let y = by; y < by + 41; y += G) {
    for (let x = bx - 87; x < bx + 87; x += G) {
      const nx = (x + h - bx) / 84, ny = (y + h - by) / 38;
      const d = nx * nx + ny * ny;
      const dOut = Math.pow((x + h - bx) / 87, 2) + Math.pow((y + h - by) / 41, 2);
      if (dOut > 1) continue;
      if (d > 1) { pxRect(c, x, y, G, G, INK); continue; }
      pxRect(c, x, y, G, G, shadeCell(-nx * 0.5 - ny * 0.55 + 0.28, x, y));
    }
  }
  for (let y = by - 15; y <= by + 15; y += G) {
    for (let x = bx - 87; x < bx + 87; x += G) {
      const dx = (x + h - bx), dy = (y + h - by);
      const dRim = (dx / 87) ** 2 + (dy / 15) ** 2;
      if (dRim > 1) continue;
      const dIn = (dx / 80) ** 2 + (dy / 11) ** 2;
      const dCore = (dx / 70) ** 2 + (dy / 7) ** 2;
      pxRect(c, x, y, G, G, dRim > (84 / 87) ** 2 && dIn > 1 ? (dy < 0 ? INK : HI) : dCore <= 1 ? '#2a323c' : dIn <= 1 ? '#4a5a6a' : INK);
      if (dIn <= 1 && dCore > 1 && dy < 0 && bayer(x / G, y / G) < 0.4) pxRect(c, x, y, G, G, '#5a6c7e');
    }
  }
}

export const congressLayer = new Layer(X0, 99, W, 303, 0.75, PIX, (c) => {
  // rampa de acesso: degraus com tampo claro e espelho escuro
  for (let i = 0; i < 5; i++) {
    const e = i * 10;
    pxRect(c, 600 - e, 372 + i * 3, 400 + 2 * e, G, i & 1 ? '#d8d2be' : '#ece6d4');
    pxRect(c, 600 - e, 373.5 + i * 3, 400 + 2 * e, G, i & 1 ? '#a8a28e' : '#bcb6a2');
  }
  pxRect(c, 556, 384, 488, G, INK);
  // lâmina horizontal (laje) com fita de janelas
  pxBox(c, 519, 334, 561, 44, WHITE);
  pxRect(c, 519, 335.5, 561, G, HI);
  pxRect(c, 519, 372, 561, 6, SHADE); dither(c, 519, 369, 561, 3, null, SHADE, 0.5);
  for (let x = 528; x < 1070; x += 12) {
    pxRect(c, x, 345, 9, 27, GLASS);
    fadeOver(c, x, 345, 9, 27, GLASS_HI, 0.55, 0.0);
    pxRect(c, x, 345, 9, G, GLASS_HI); pxRect(c, x, 345, G, 27, '#386a90');
    pxRect(c, x + 4.5, 346.5, G, 25.5, '#1a3a5a'); pxRect(c, x, 370.5, 9, G, '#8ab0c8');
  }
  pxBox(c, 501, 327, 600, 9, SHADE);
  pxRect(c, 501, 327, 600, G, HI);
  // torres gêmeas
  for (const tx of [762, 807]) {
    pxBox(c, tx, 141, 36, 198, WHITE);
    pxRect(c, tx, 141, 3, 198, HI);
    pxRect(c, tx + 24, 141, 12, 198, SHADE); dither(c, tx + 21, 141, 3, 198, null, SHADE, 0.5);
    for (let y = 150; y < 330; y += 6) {
      pxRect(c, tx + 6, y, 27, 3, GLASS); pxRect(c, tx + 6, y, 18, G, GLASS_HI);
    }
  }
  pxBox(c, 795, 195, 12, 12, SHADE); pxBox(c, 795, 261, 12, 12, SHADE);
  pxRect(c, 786, 111, G, 30, INK); pxRect(c, 825, 120, G, 21, INK);
  pxRect(c, 786, 111, G, G, '#ff4040');
  paintDomes(c);
});

export const groundLayer = new Layer(X0, 378, W, 270, 1, PIX, (c) => {
  // gramado
  ditherBands(c, X0, LAWN_TOP, W, 33, ['#a0cc68', '#8cb85a', '#78aa48', '#64a03e'], 4);
  speckle(c, X0, LAWN_TOP + 3, W, 30, ['#b4d878', '#c8e890'], 130, 5, 2);
  speckle(c, X0, LAWN_TOP + 3, W, 30, ['#4a8630', '#3c7428'], 150, 15, 2);
  speckle(c, X0, LAWN_TOP + 6, W, 24, ['#f8f0a0', '#fff8d0'], 12, 31);
  // meio-fio em 4 tons
  pxRect(c, X0, 417, W, G, INK); pxRect(c, X0, 418.5, W, G, '#ffffff'); pxRect(c, X0, 420, W, G, '#f6f6f2'); pxRect(c, X0, 421.5, W, G, '#d8d8d0');
  // piso da praça: lajotas com juntas em perspectiva, tons muito próximos
  const tones = ['#ece6d6', '#e8e2d0', '#f0eadc', '#e4decc'];
  const joint = '#cfc8b4';
  const hy: number[] = [];
  for (let i = 0; i < 9; i++) hy.push(Math.round((PLAZA_TOP + 6 + i * i * 3.2 + i * 6) / G) * G);
  let band = 0;
  for (let y = PLAZA_TOP; y < 648; y += G) {
    while (band < hy.length && y >= hy[band] + G) band++;
    if (hy.includes(y)) { pxRect(c, X0, y, W, G, joint); continue; }
    const f = 0.55 + ((y - PLAZA_TOP) / 217) * 1.05;
    let prev = X0;
    for (let j = 0; ; j++) {
      const xj = 800 + (-1200 + 90 * j - 800) * f;
      if (xj + 90 * f < X0) continue;
      const xs = Math.max(prev, xj);
      const xn = 800 + (-1200 + 90 * (j + 1) - 800) * f;
      pxRect(c, xs, y, xn - xs, G, tones[Math.floor(hash(j * 5.3 + band * 11.7) * tones.length)]);
      pxRect(c, xj, y, G, G, joint);
      prev = xn;
      if (xn > X1) break;
    }
  }
  speckle(c, X0, PLAZA_TOP + 3, W, 220, ['#d8d0bc', '#faf6ec'], 150, 63);
  // sombra do bordo do gramado
  const a = c.globalAlpha;
  c.globalAlpha = 0.18; pxRect(c, X0, 423, W, G, INK);
  c.globalAlpha = 0.1; pxRect(c, X0, 424.5, W, G, INK); c.globalAlpha = a;
});

/** Palácio (esquerda): vidro, colunas curvas com volume, laje chanfrada nas duas pontas e pilar de fechamento antes do Congresso. */
export const palaceLayer = new Layer(0, 318, 510, 123, 1, PIX, (c) => {
  const top = 330, base = 420, L = 30, R = 429;
  pxBox(c, L + 9, top + 12, R - L - 27, base - top - 12, '#1c3a56');
  for (let x = 51; x < R - 30; x += 36) {
    pxRect(c, x, top + 24, 12, base - top - 30, '#2a5276'); dither(c, x, top + 24, 12, base - top - 30, null, '#7ab4d8', 0.18);
    pxRect(c, x, top + 24, G, base - top - 30, '#4a7aa0');
    for (let y = top + 33; y < base - 9; y += 9) pxRect(c, x, y, 12, G, '#1c3a56');
  }
  // colunas curvas (largura varia: larga no topo, fina no meio, base firme)
  for (let i = 0; i < 7; i++) {
    const cx = 70 + i * 52;
    for (let y = top + 12; y < base; y += G) {
      const u = (y - (top + 12)) / (base - top - 12);
      const wu = u < 0.5 ? 24 - 18 * (u / 0.5) : 6 + 4 * ((u - 0.5) / 0.5);
      const n = Math.max(3, Math.round(wu / G));
      const x0 = Math.round((cx - (n * G) / 2) / G) * G;
      pxRect(c, x0 - G, y, (n + 2) * G, G, INK);
      pxRect(c, x0, y, n * G, G, WHITE);
      pxRect(c, x0, y, G, G, HI);
      if (n >= 6) pxRect(c, x0 + G, y, G, G, '#fbf8ee');
      pxRect(c, x0 + (n - 1) * G, y, G, G, SHADE);
      if (n >= 5) pxRect(c, x0 + (n - 2) * G, y, G, G, MID);
      if (n >= 12) pxRect(c, x0 + (n - 3) * G, y, G, G, MID);
    }
  }
  // laje com bordas chanfradas (10 linhas finas, recuo progressivo)
  const ins = [0, 1.5, 1.5, 3, 3, 4.5, 6, 6, 7.5, 9];
  for (let r = -1; r < 11; r++) {
    const y = top + r * G;
    const inset = r < 0 ? 0 : r > 9 ? 9 : ins[r];
    pxRect(c, L + inset - G, y, R - L - 2 * inset + 2 * G, G, INK);
    if (r >= 0 && r <= 9) {
      pxRect(c, L + inset, y, R - L - 2 * inset, G, r >= 8 ? SHADE : r >= 6 ? MID : WHITE);
      pxRect(c, L + inset, y, G, G, HI);
    }
  }
  pxRect(c, L + 12, top + 3, R - L - 24, G, HI);
  // cabeceira: pilar de fechamento à direita
  pxBox(c, R - 24, top + 15, 9, base - top - 15, WHITE);
  pxRect(c, R - 24, top + 15, G, base - top - 15, HI); pxRect(c, R - 18, top + 15, 3, base - top - 15, SHADE); pxRect(c, R - 19.5, top + 15, G, base - top - 15, MID);
  pxBox(c, L, base - 6, R - L, 9, SHADE);
  pxRect(c, L, base - 6, R - L, G, '#dcd6c4');
  // sombra projetada na praça
  const a = c.globalAlpha;
  c.globalAlpha = 0.2; pxRect(c, L + 6, base + 3, R - L + 24, 9, INK);
  c.globalAlpha = a;
  dither(c, L + 6, base + 12, R - L + 24, 6, null, '#b8b09c', 0.4);
});
