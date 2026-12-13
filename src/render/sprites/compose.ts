import { MATERIALS, OUTLINE, type FighterPalette } from '../palette';
import type { PartDef } from './parts';

/** Tamanho de 1 pixel do sprite em unidades de mundo. */
export const PX = 3;
/** Grade do frame em pixels: x -34..40, y -58..1 (pés na origem). */
export const FX0 = -34, FY0 = -58, FW = 75, FH = 60;

const EMPTY = 0;
export const OUT = 254;
export const WHITE = 255;
/** Código de célula: 1 + material*3 + tom (0 luz, 1 base, 2 sombra). */
const code = (m: number, tone: number): number => 1 + m * 3 + tone;
/** Decodifica material/tom de uma célula de 3 tons (usado pelo refinamento 2x). */
export const MAT_CODES = {
  material: (c: number): number => Math.floor((c - 1) / 3),
  tone: (c: number): number => (c - 1) % 3,
};

const CHARS: Readonly<Record<string, number>> = {
  S: code(0, 0), s: code(0, 1), '1': code(0, 2),
  T: code(1, 0), t: code(1, 1), '2': code(1, 2),
  P: code(2, 0), p: code(2, 1), '3': code(2, 2),
  B: code(3, 0), b: code(3, 1), '4': code(3, 2),
  G: code(4, 0), g: code(4, 1), '5': code(4, 2),
  F: code(5, 0), f: code(5, 1), '6': code(5, 2),
  H: code(6, 0), h: code(6, 1),
  o: OUT, w: WHITE,
};

export interface Place {
  part: PartDef;
  x: number; y: number;
  /** +1 clareia um tom, -1 escurece (membros do lado de trás). */
  shade?: number;
  /** Contorna a peça por cima do que já foi desenhado (separa membros do tronco). */
  inner?: boolean;
  /** Só desenha as linhas [de, até) da peça. */
  rows?: readonly [number, number];
}

export type Cells = Uint8Array;

function shadeCell(c: number, shade: number): number {
  if (!shade || c === OUT || c === WHITE) return c;
  const m = Math.floor((c - 1) / 3);
  const tone = Math.min(2, Math.max(0, ((c - 1) % 3) - shade));
  return code(m, tone);
}

function inside(x: number, y: number): boolean {
  return x >= FX0 && x < FX0 + FW && y >= FY0 && y < FY0 + FH;
}
const at = (x: number, y: number): number => (y - FY0) * FW + (x - FX0);
const N4: ReadonlyArray<readonly [number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1]];

/** Monta as peças numa grade de células (sem cor ainda). */
export function compose(places: readonly Place[]): Cells {
  const buf = new Uint8Array(FW * FH);
  for (const p of places) {
    const own = new Map<number, number>();
    const [r0, r1] = p.rows ?? [0, p.part.rows.length];
    for (let r = r0; r < r1; r++) {
      const row = p.part.rows[r];
      for (let c = 0; c < row.length; c++) {
        const v = CHARS[row[c]];
        if (v === undefined) continue;
        const x = p.x + p.part.ox + c;
        const y = p.y + p.part.oy + r;
        if (inside(x, y)) own.set(at(x, y), shadeCell(v, p.shade ?? 0));
      }
    }
    if (p.inner) {
      for (const i of own.keys()) {
        const x = (i % FW) + FX0;
        const y = Math.floor(i / FW) + FY0;
        for (const [dx, dy] of N4) {
          if (!inside(x + dx, y + dy)) continue;
          const j = at(x + dx, y + dy);
          if (!own.has(j) && buf[j] !== EMPTY) buf[j] = OUT;
        }
      }
    }
    for (const [i, v] of own) buf[i] = v;
  }
  return buf;
}

/** Gira 90° sem perdas (corpo deitado de costas, cabeça para trás): (x,y) → (y+dx, -x+dy). */
export function rotateDown(src: Cells, dx: number, dy: number): Cells {
  const out = new Uint8Array(FW * FH);
  for (let i = 0; i < src.length; i++) {
    if (src[i] === EMPTY) continue;
    const x = (i % FW) + FX0;
    const y = Math.floor(i / FW) + FY0;
    const nx = y + dx;
    const ny = -x + dy;
    if (inside(nx, ny)) out[at(nx, ny)] = src[i];
  }
  return out;
}

/** Contorno externo de 1 pixel em volta da silhueta inteira. */
export function outlineOuter(buf: Cells): Cells {
  const out = buf.slice();
  for (let i = 0; i < buf.length; i++) {
    if (buf[i] !== EMPTY) continue;
    const x = (i % FW) + FX0;
    const y = Math.floor(i / FW) + FY0;
    for (const [dx, dy] of N4) {
      if (!inside(x + dx, y + dy)) continue;
      const v = buf[at(x + dx, y + dy)];
      if (v !== EMPTY && v !== OUT) { out[i] = OUT; break; }
    }
  }
  return out;
}

const hex = (h: string): [number, number, number] => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

const mix = (a: [number, number, number], b: [number, number, number], t: number): [number, number, number] =>
  [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t)) as [number, number, number];

/** Pinta a grade refinada 2x (5 tons por material) com a paleta, ou tudo branco no flash de impacto. */
export function paint(cells: Cells, w: number, h: number, pal: FighterPalette, flash: boolean): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d');
  if (!g) return canvas;
  const lut: Array<[number, number, number]> = [];
  const ink = hex(OUTLINE);
  MATERIALS.forEach((m, mi) => {
    const [l, b, s] = pal[m].map(hex);
    [mix(l, [255, 255, 255], 0.35), l, b, s, mix(s, ink, 0.4)].forEach((rgb, t) => { lut[1 + mi * 5 + t] = rgb; });
  });
  lut[OUT] = ink;
  lut[WHITE] = [255, 255, 255];
  const img = g.createImageData(w, h);
  for (let i = 0; i < cells.length; i++) {
    const v = cells[i];
    if (v === EMPTY) continue;
    const rgb = flash && v !== OUT ? lut[WHITE] : lut[v];
    img.data.set([rgb[0], rgb[1], rgb[2], 255], i * 4);
  }
  g.putImageData(img, 0, 0);
  return canvas;
}
