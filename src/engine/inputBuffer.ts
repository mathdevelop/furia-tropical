import type { Facing, InputFrame } from '../types/game';

export const BUFFER_FRAMES = 15;

/** Direção relativa ao lado do lutador em notação numpad (6 = frente, 4 = trás, 2 = baixo). */
export function relativeDir(inp: InputFrame, facing: Facing): number {
  const rel = ((inp.right ? 1 : 0) - (inp.left ? 1 : 0)) * facing;
  if (inp.down) return rel > 0 ? 3 : rel < 0 ? 1 : 2;
  if (inp.up) return rel > 0 ? 9 : rel < 0 ? 7 : 8;
  return rel > 0 ? 6 : rel < 0 ? 4 : 5;
}

export function pushDir(history: number[], dir: number): void {
  history.push(dir);
  if (history.length > BUFFER_FRAMES) history.shift();
}

export function clearDirs(history: number[]): void {
  history.length = 0;
}

/** ↓ ↘ → (ou ↓ → sem diagonal) dentro da janela do buffer; sem direções "para trás" no meio. */
export function matchFireball(h: readonly number[]): boolean {
  for (let a = 0; a < h.length; a++) {
    if (h[a] !== 2) continue;
    for (let b = a + 1; b < h.length; b++) {
      const d = h[b];
      if (d === 6) return true;
      if (d !== 2 && d !== 3 && d !== 5) break;
    }
  }
  return false;
}
