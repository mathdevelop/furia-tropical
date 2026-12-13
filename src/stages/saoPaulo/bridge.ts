import { Layer, PIX, X0, X1 } from '../common/gfx';
import { drawGlow, G, lineCells, pxRect, INK, snap } from '../common/pixel';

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
  for (let x = BRIDGE_X - 1200; x < X1; x += 240) { pxRect(c, x - 9, 336, 18, 42, INK); pxRect(c, x - 6, 339, 12, 39, '#3a3858'); pxRect(c, x - 6, 339, G, 39, '#5a5878'); }
  // cabos em leque
  for (let i = 0; i < 11; i++) {
    const ay = 96 + i * 11;
    const ax = 30 - i * 0.9;
    const d = 64 + i * 36;
    for (const sd of [-1, 1]) {
      lineCells(c, BRIDGE_X + sd * ax * (i % 2 ? 1 : -1), ay, BRIDGE_X + sd * d, 330, CABLES[i % CABLES.length]);
    }
  }
  // tabuleiro
  pxRect(c, X0, 327, W, 15, INK);
  pxRect(c, X0, 330, W, G, '#b4b2cc'); pxRect(c, X0, 333, W, G, '#8280a0'); pxRect(c, X0, 336, W, G, '#4a4868');
  for (let x = X0; x < X1; x += 36) pxRect(c, x, 330, G, G, '#6a6888');
  // mastro: contorno, corpo em 3 tons
  for (const sd of [1, -1] as const) {
    for (let u = 0; u <= 1; u += 0.003) {
      const [x, y] = leg(u, sd);
      pxRect(c, snap(x) - 3 * G, snap(y) - G, 7 * G, 3 * G, INK);
    }
  }
  for (const sd of [1, -1] as const) {
    for (let u = 0; u <= 1; u += 0.003) {
      const [x, y] = leg(u, sd);
      const cx = snap(x);
      pxRect(c, cx - 2 * G, snap(y), G, G, '#e0def4');
      pxRect(c, cx - G, snap(y), G, G, '#b8b6d0');
      pxRect(c, cx + 2 * G, snap(y), G, G, '#6a688a');
      pxRect(c, cx + G, snap(y), G, G, '#8a88aa');
    }
  }
  pxRect(c, BRIDGE_X + 30, 78, 9, 9, INK);
});

/** Parte animada da ponte: LED do mastro em arco-íris, brilho e luz de aviso. */
export function drawBridgeLights(ctx: CanvasRenderingContext2D, t: number, ox: number): void {
  const hue = (t * 14) % 360;
  const seg = 14;
  for (let i = 0; i < LEDS.length; i++) {
    if (i % 2) continue;
    const [x, y] = LEDS[i];
    ctx.fillStyle = `hsl(${(hue + Math.floor(i / seg) * 18) % 360},85%,68%)`;
    ctx.fillRect(snap(x + ox) - G, snap(y), G, G);
  }
  drawGlow(ctx, `hsl(${hue},85%,60%)`, 14, BRIDGE_X + ox, 210, 0.3);
  drawGlow(ctx, '#ff3030', 5, BRIDGE_X + 34 + ox, 81, 0.55 + Math.sin(t * 4) * 0.4);
}
