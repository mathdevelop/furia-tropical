import { Layer, PIX, X0, X1 } from '../common/gfx';
import { drawGlow, drawSoftGlow, G, lineCells, pxRect, INK, snap } from '../common/pixel';

const LEG = ['#f4f2ff', '#e0def4', '#e0def4', '#cfcde8', '#b8b6d0', '#b8b6d0', '#a09eba', '#8a88aa', '#8a88aa', '#6a688a', '#6a688a', '#4e4c6c'];

export const BRIDGE_X = 1010;
const W = X1 - X0;
const CABLES = ['#f0c8f8', '#c8d8ff', '#ffe0b8', '#d8f0ff'];

/** Ponto do mastro em X (perna A: base esquerda -> topo direito; perna B espelhada). */
function leg(u: number, sd: 1 | -1): [number, number] {
  const a = 1 - u;
  const x = a * a * (-44 * sd) + 2 * a * u * (-6 * sd) + u * u * (34 * sd);
  const y = a * a * 336 + 2 * a * u * 220 + u * u * 84;
  return [BRIDGE_X + x, y];
}

const LEDS: Array<[number, number]> = [];
for (const sd of [1, -1] as const) for (let u = 0; u <= 1; u += 0.012) LEDS.push(leg(u, sd));

/** Ponte Estaiada: mastro em X, cabos em degraus de 1 pixel, tabuleiro e pilares (parallax 0,6). */
export const bridgeLayer = new Layer(X0, 78, W, 306, 0.6, PIX, (c) => {
  // pilares sob o tabuleiro
  for (let x = BRIDGE_X - 1200; x < X1; x += 240) {
    pxRect(c, x - 9, 336, 18, 42, INK); pxRect(c, x - 7.5, 337.5, 15, 40.5, '#3a3858');
    pxRect(c, x - 7.5, 337.5, G, 40.5, '#6a6888'); pxRect(c, x - 6, 337.5, G, 40.5, '#5a5878'); pxRect(c, x + 4.5, 337.5, 3, 40.5, '#26243e');
    for (let y = 345; y < 376; y += 9) pxRect(c, x - 6, y, 10.5, G, '#2e2c48');
  }
  // cabos em leque
  for (let i = 0; i < 16; i++) {
    const ay = 96 + i * 7.5;
    const ax = 30 - i * 0.6;
    const d = 64 + i * 24;
    for (const sd of [-1, 1]) {
      lineCells(c, BRIDGE_X + sd * ax * (i % 2 ? 1 : -1), ay, BRIDGE_X + sd * d, 330, CABLES[i % CABLES.length]);
    }
  }
  // tabuleiro
  pxRect(c, X0, 327, W, 15, INK);
  ['#dcdaf0', '#c4c2dc', '#b4b2cc', '#9c9ab8', '#8280a0', '#6a6888', '#4a4868'].forEach((col, i) => pxRect(c, X0, 328.5 + i * G, W, G, col));
  pxRect(c, X0, 339, W, G, '#2a2840');
  // mastro: contorno fino, corpo em 12 colunas de 1 pixel (luz à esquerda)
  for (const sd of [1, -1] as const) {
    for (let u = 0; u <= 1; u += 0.003) {
      const [x, y] = leg(u, sd);
      pxRect(c, snap(x) - 10.5, snap(y) - G, 21, 4.5, INK);
    }
  }
  for (const sd of [1, -1] as const) {
    for (let u = 0; u <= 1; u += 0.003) {
      const [x, y] = leg(u, sd);
      const cx = snap(x) - 9;
      for (let k = 0; k < 12; k++) pxRect(c, cx + k * G, snap(y), G, G, LEG[k]);
    }
  }
  pxRect(c, BRIDGE_X + 30, 78, 9, 9, INK);
});

/** Parte animada da ponte: LED do mastro em arco-íris, brilho e luz de aviso (`soft`: brilho suave para a ponte HD). */
export function drawBridgeLights(ctx: CanvasRenderingContext2D, t: number, ox: number, soft = false): void {
  const glow = soft ? drawSoftGlow : drawGlow;
  const hue = (t * 14) % 360;
  const seg = 14;
  for (let i = 0; i < LEDS.length; i++) {
    if (i % 2) continue;
    const [x, y] = LEDS[i];
    ctx.fillStyle = `hsl(${(hue + Math.floor(i / seg) * 18) % 360},85%,68%)`;
    ctx.fillRect(snap(x + ox) - G, snap(y), 2 * G, G);
  }
  // matiz quantizado: o brilho é um sprite em cache, não pode ser recriado a cada frame
  glow(ctx, `hsl(${Math.floor(hue / 15) * 15},85%,60%)`, 28, BRIDGE_X + ox, 210, 0.3);
  glow(ctx, '#ff3030', 10, BRIDGE_X + 34 + ox, 81, 0.55 + Math.sin(t * 4) * 0.4);
}
