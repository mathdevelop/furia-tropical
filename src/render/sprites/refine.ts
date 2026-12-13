import { FH, FW, MAT_CODES, OUT, WHITE, type Cells } from './compose';

/**
 * Refinamento 2x dos frames: Scale2x (EPX) arredonda curvas e diagonais, o contorno volta a 1 subpixel,
 * e cada material passa de 3 para 5 tons (brilho de borda em cima/esquerda, sombra profunda embaixo/direita).
 * Saída: grade (2·FW)x(2·FH) com códigos de 5 tons (ver `tone5`).
 */
export const RW = FW * 2;
export const RH = FH * 2;
const EMPTY = 0;

/** Código de 5 tons: 1 + material*5 + tom (0 brilho, 1 luz, 2 base, 3 sombra, 4 sombra profunda). */
export const tone5 = (m: number, t: number): number => 1 + m * 5 + t;
const isBody = (v: number): boolean => v !== EMPTY && v !== OUT && v !== WHITE;

function scale2x(src: Cells): Cells {
  const out = new Uint8Array(RW * RH);
  const g = (x: number, y: number): number => (x < 0 || y < 0 || x >= FW || y >= FH ? EMPTY : src[y * FW + x]);
  for (let y = 0; y < FH; y++) {
    for (let x = 0; x < FW; x++) {
      const p = g(x, y);
      const a = g(x, y - 1), b = g(x + 1, y), c = g(x - 1, y), d = g(x, y + 1);
      let e0 = p, e1 = p, e2 = p, e3 = p;
      // Contornos e olhos nunca são "arredondados" para dentro: linhas finas internas não viram tracejado.
      if (p !== OUT && p !== WHITE && c === a && c !== d && a !== b) e0 = a;
      if (p !== OUT && p !== WHITE && a === b && a !== c && b !== d) e1 = b;
      if (p !== OUT && p !== WHITE && d === c && d !== b && c !== a) e2 = c;
      if (p !== OUT && p !== WHITE && b === d && b !== a && d !== c) e3 = d;
      const o = (2 * y) * RW + 2 * x;
      out[o] = e0; out[o + 1] = e1; out[o + RW] = e2; out[o + RW + 1] = e3;
    }
  }
  return out;
}

const DIRS: ReadonlyArray<readonly [number, number]> = [[-1, 0], [0, -1], [1, 0], [0, 1]];

/** Contornos dobrados pelo upscale voltam a 1 subpixel (lado de fora preservado; linhas internas ficam com 1). */
function thinOutline(src: Cells): Cells {
  const out = src.slice();
  const g = (x: number, y: number): number => (x < 0 || y < 0 || x >= RW || y >= RH ? EMPTY : src[y * RW + x]);
  for (let y = 0; y < RH; y++) {
    for (let x = 0; x < RW; x++) {
      if (src[y * RW + x] !== OUT) continue;
      for (const [dx, dy] of DIRS) {
        const toward = g(x + dx, y + dy);
        if (!isBody(toward) || g(x - dx, y - dy) !== OUT) continue;
        const beyond = g(x - 2 * dx, y - 2 * dy);
        // Borda externa: afina (vira corpo). Linha interna entre dois corpos: o lado esquerdo/de cima vira
        // sombra do material vizinho (linha de 1px + meia-sombra), o outro lado continua contorno.
        if (!isBody(beyond)) { out[y * RW + x] = toward; break; }
        if (dx < 0 || dy < 0) { out[y * RW + x] = 1 + MAT_CODES.material(toward) * 3 + 2; break; }
      }
    }
  }
  return out;
}

/** Converte para 5 tons e aplica luz de borda (luz vinda de cima/esquerda). */
function light(src: Cells): Cells {
  const out = new Uint8Array(src.length);
  const g = (x: number, y: number): number => (x < 0 || y < 0 || x >= RW || y >= RH ? EMPTY : src[y * RW + x]);
  const edge = (v: number): boolean => v === EMPTY || v === OUT;
  for (let y = 0; y < RH; y++) {
    for (let x = 0; x < RW; x++) {
      const v = src[y * RW + x];
      if (!isBody(v)) { out[y * RW + x] = v; continue; }
      const m = MAT_CODES.material(v);
      let t = MAT_CODES.tone(v) + 1; // 3 tons → posições 1..3 da rampa de 5
      const lit = edge(g(x, y - 1)) || edge(g(x - 1, y));
      const dark = edge(g(x, y + 1)) || edge(g(x + 1, y));
      if (lit && !dark && t <= 2) t -= 1;
      else if (dark && !lit && t >= 2) t += 1;
      out[y * RW + x] = tone5(m, t);
    }
  }
  return out;
}

/** Fecha falhas do contorno externo nos degraus diagonais (vazio encostado em corpo vira contorno). */
function sealOutline(src: Cells): Cells {
  const out = src.slice();
  for (let y = 0; y < RH; y++) {
    for (let x = 0; x < RW; x++) {
      if (src[y * RW + x] !== EMPTY) continue;
      for (const [dx, dy] of DIRS) {
        const nx = x + dx, ny = y + dy;
        if (nx >= 0 && ny >= 0 && nx < RW && ny < RH && isBody(src[ny * RW + nx])) { out[y * RW + x] = OUT; break; }
      }
    }
  }
  return out;
}

export function refine(cells: Cells): Cells {
  return light(sealOutline(thinOutline(scale2x(cells))));
}
