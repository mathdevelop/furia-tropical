import { G, hash, snap } from './pixel';

/** Faixa de ondas/brilhos tileável: traços (dashes) em slots fixos, para rolar na horizontal sem emenda. */
export function makeStrip(
  seed: number, slots: number, rows: number, cols: readonly string[], density: number,
): HTMLCanvasElement {
  const slotW = 14;
  const cv = document.createElement('canvas');
  cv.width = slots * slotW; cv.height = rows;
  const c = cv.getContext('2d');
  if (c) {
    for (let s = 0; s < slots; s++) {
      if (hash(seed + s * 3.7) > density) continue;
      const len = 4 + Math.floor(hash(seed + s * 1.9) * 7);
      const off = Math.floor(hash(seed + s * 5.1) * (slotW - len));
      const row = Math.floor(hash(seed + s * 8.3) * rows);
      c.fillStyle = cols[Math.floor(hash(seed + s * 2.3) * cols.length)];
      c.fillRect(s * slotW + off, row, len, 1);
      if (len > 7 && rows > 1) c.fillRect(s * slotW + off + 2, Math.min(rows - 1, row + 1), len - 4, 1);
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
