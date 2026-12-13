import { bayer, Grid, INK, tone, type Spr } from './pixel';

/** Orelhão: cúpula em ovo laranja, interior escuro com o aparelho, haste e base. ~33px de altura. */
export function orelhaoSpr(): Spr {
  const g = new Grid(17, 36, 8, 36);
  const O = '#f08a1e', Y = '#ffd23a', R = '#b8480e';
  g.r(6, 20, 5, 14, '#8a8a92'); g.r(6, 20, 1, 14, '#b4b4be'); g.r(10, 20, 1, 14, '#5a5a66');
  g.r(2, 33, 13, 3, '#5a5a66'); g.r(2, 33, 13, 1, '#8a8a92');
  g.e(8.5, 11, 8, 10.5, O, (x, y) => {
    const dx = (x - 8.5) / 8, dy = (y - 11) / 10.5;
    const lit = -dx * 0.6 - dy * 0.8;
    if (lit > 0.45) return Y;
    if (lit < -0.35) return bayer(x, y) < 0.5 ? R : tone(O, -0.18);
    return O;
  });
  g.e(8.5, 14, 5.5, 7, '#2a1608');
  g.r(4, 7, 9, 2, Y); g.r(4, 7, 9, 1, '#fff2a8');
  g.r(7, 10, 3, 7, '#c8c8d0'); g.r(7, 10, 1, 7, '#f0f0f8'); g.r(7, 15, 3, 1, '#2a2a34');
  g.r(5, 18, 7, 1, '#4a4a54');
  return g.build(true, (f) => {
    // teclado, visor, brilho da cúpula e luz de borda (grade fina)
    for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) f.p(14 + i * 2, 38 + j * 2, '#d8d8e0');
    f.r(14, 21, 5, 2, '#3a5a3a'); f.p(14, 21, '#7ac07a');
    f.r(7, 5, 4, 1, '#fff8c8'); f.r(5, 8, 1, 3, '#fff8c8'); f.r(6, 6, 1, 2, '#fff8c8');
    f.r(24, 30, 1, 10, '#7a2a0a');
  }, true);
}

/** Guarda-sol de praia: copa listrada com franja, nervuras e haste única que vai da ponta até a areia (âncora = pé da haste). */
export function umbrellaSpr(r: number, a: string, b: string): Spr {
  const h = Math.round(r * 0.5), W = r * 2 + 1, H = h + r + 2;
  const g = new Grid(W, H, r, H);
  g.r(r, 1, 1, H - 1, '#e8e8e8');
  g.e(r + 0.5, h, r, h + 0.5, null, (x, y) => {
    if (y > h - 1) return null;
    const col = (Math.floor(x / 3) & 1) ? a : b;
    return y < h - Math.round(h * 0.6) ? tone(col, 0.18) : col;
  });
  g.r(0, h - 1, W, 1, null);
  for (let x = 0; x < W; x += 3) g.r(x, h, 3, 1, (Math.floor(x / 3) & 1) ? tone(a, -0.15) : tone(b, -0.15));
  g.r(0, h, 1, 1, null); g.r(W - 1, h, 1, 1, null);
  return g.build(true, (f) => {
    const cx = r * 2 + 1;
    f.r(cx - 1, 0, 2, 2, '#d8d8e0'); // ponteira
    f.r(cx - 1, h * 2 + 2, 1, f.h - h * 2 - 2, '#ffffff'); f.r(cx, h * 2 + 2, 1, f.h - h * 2 - 2, '#a8a8b4');
    for (let x = 0; x < f.w; x += 6) f.p(x + 3, h * 2 - 3, tone(a, 0.35)); // brilho da copa
    for (let x = 2; x < f.w - 2; x += 6) f.p(x, h * 2 + 1, INK); // franja
  }, true);
}

/** Nuvem pixelada (formas achatadas, base sombreada). */
export function cloudSpr(w: number, seed: number): Spr {
  const g = new Grid(w, 9, 0, 9);
  const puffs = Math.max(2, Math.floor(w / 8));
  for (let i = 0; i < puffs; i++) {
    const cx = 4 + (i * (w - 8)) / Math.max(1, puffs - 1);
    const ry = 2 + ((i * 7 + seed) % 3);
    g.e(cx, 7 - ry + 1, 4.5, ry, '#ffffff');
  }
  g.r(2, 6, w - 4, 2, '#ffffff');
  g.r(2, 8, w - 4, 1, '#c8dcec');
  for (let x = 2; x < w - 2; x++) if (x % 2 === 0) g.p(x, 7, '#dce9f4');
  return g.build(false);
}

/** Disco solar com halo em dithering fino (âncora no centro); `r` em células grossas (U). */
export function sunSpr(r: number, core: string, halo: string): Spr {
  const r2 = r * 2, R = Math.round(r2 * 2.1), S = R * 2 + 1;
  const g = new Grid(S, S, R, R, true);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const d = Math.hypot(x - R, y - R);
      if (d <= r2) g.p(x, y, d < r2 * 0.55 ? '#ffffff' : core);
      else if (d <= R && bayer(x, y) < Math.pow(1 - (d - r2) / (R - r2), 1.6) * 0.8) g.p(x, y, halo);
    }
  }
  return g.build(false);
}
