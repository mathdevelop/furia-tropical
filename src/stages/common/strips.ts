import { G, hash, snap } from './pixel';

/** Faixa de ondas/brilhos tileável (grade fina): traços finos em slots fixos, para rolar na horizontal sem emenda. */
export function makeStrip(
  seed: number, slots: number, rows: number, cols: readonly string[], density: number,
): HTMLCanvasElement {
  const slotW = 28;
  const h = rows * 2;
  const cv = document.createElement('canvas');
  cv.width = slots * slotW; cv.height = h;
  const c = cv.getContext('2d');
  if (c) {
    for (let s = 0; s < slots; s++) {
      if (hash(seed + s * 3.7) > density) continue;
      const len = 8 + Math.floor(hash(seed + s * 1.9) * 14);
      const off = Math.floor(hash(seed + s * 5.1) * (slotW - len));
      const row = Math.floor(hash(seed + s * 8.3) * h);
      c.fillStyle = cols[Math.floor(hash(seed + s * 2.3) * cols.length)];
      // crista com pontas afinadas: miolo cheio, bordas um pixel mais curtas na linha de baixo
      c.fillRect(s * slotW + off, row, len, 1);
      if (len > 14 && h > 1) c.fillRect(s * slotW + off + 3, Math.min(h - 1, row + 1), len - 6, 1);
      if (len > 18 && h > 2) c.fillRect(s * slotW + off + 7, Math.min(h - 1, row + 2), len - 14, 1);
    }
  }
  return cv;
}

/** Desenha a faixa repetida cobrindo [x0, x1) com deslocamento `scroll` (em unidades de mundo). */
export function drawStrip(
  ctx: CanvasRenderingContext2D, strip: HTMLCanvasElement, x0: number, x1: number, y: number, scroll: number,
): void {
  const pw = strip.width * G;
  let x = x0 - (((snap(scroll) % pw) + pw) % pw);
  const dy = snap(y);
  for (; x < x1; x += pw) ctx.drawImage(strip, x, dy, pw, strip.height * G);
}
