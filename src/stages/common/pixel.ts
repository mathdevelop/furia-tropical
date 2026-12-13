/** Helpers de pixel art do cenário: 1 pixel = G unidades de mundo (grade fina de 1,5). */

export const G = 1.5;
/** Célula grossa antiga (2G): use para dimensionar estruturas que não devem encolher. */
export const U = 3;
export const INK = '#140a18';

/** Hash determinístico 0..1 (sem Math.random). */
export function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export const snap = (v: number): number => Math.round(v / G) * G;

/** Retângulo alinhado à grade (bordas arredondadas para múltiplos de G). */
export function pxRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string): void {
  const x0 = snap(x), y0 = snap(y), x1 = snap(x + w), y1 = snap(y + h);
  if (x1 <= x0 || y1 <= y0) return;
  c.fillStyle = col;
  c.fillRect(x0, y0, x1 - x0, y1 - y0);
}

/** Retângulo com contorno de 1 pixel. */
export function pxBox(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string, edge = INK): void {
  pxRect(c, x - G, y - G, w + 2 * G, h + 2 * G, edge);
  pxRect(c, x, y, w, h, fill);
}

const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Limiar Bayer 4x4 (0..1) para a célula (cx, cy). */
export function bayer(cx: number, cy: number): number {
  return (B4[((cy & 3) << 2) | (cx & 3)] + 0.5) / 16;
}

/** Preenche `a` (se houver) e sobrepõe `b` nas células em que Bayer < t (t 0..1). */
export function dither(
  c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, a: string | null, b: string, t: number,
): void {
  if (a) pxRect(c, x, y, w, h, a);
  if (t <= 0) return;
  if (t >= 1) { pxRect(c, x, y, w, h, b); return; }
  const cx0 = Math.round(x / G), cy0 = Math.round(y / G), nx = Math.round(w / G), ny = Math.round(h / G);
  c.fillStyle = b;
  for (let r = 0; r < ny; r++) {
    let run = -1;
    for (let k = 0; k <= nx; k++) {
      const on = k < nx && bayer(cx0 + k, cy0 + r) < t;
      if (on && run < 0) run = k;
      else if (!on && run >= 0) { c.fillRect((cx0 + run) * G, (cy0 + r) * G, (k - run) * G, G); run = -1; }
    }
  }
}

/**
 * Gradiente vertical em faixas com dithering Bayer nas fronteiras.
 * `bounds` = fim de cada faixa como fração da altura (padrão: faixas iguais); `blend` = altura da zona de mistura em células.
 */
export function ditherBands(
  c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number,
  cols: readonly string[], blend = 3, bounds?: readonly number[],
): void {
  blend *= 2; // blend em células antigas (U); a grade agora é 2x mais fina
  const n = cols.length;
  const bd = bounds ?? cols.slice(0, -1).map((_, i) => (i + 1) / n);
  const cx0 = Math.round(x / G), cy0 = Math.round(y / G), nx = Math.round(w / G), rows = Math.round(h / G);
  for (let r = 0; r < rows; r++) {
    const pos = r + 0.5;
    let i = 0;
    while (i < n - 1 && pos >= bd[i] * rows) i++;
    let j = -1, f = 0;
    for (let k = 0; k < n - 1; k++) {
      const d = pos - bd[k] * rows;
      if (Math.abs(d) < blend / 2) { j = k; f = 0.5 + d / blend; break; }
    }
    const yy = (cy0 + r) * G;
    if (j < 0) { c.fillStyle = cols[i]; c.fillRect(cx0 * G, yy, nx * G, G); continue; }
    let cur = -1, start = 0;
    for (let k = 0; k <= nx; k++) {
      const idx = k < nx ? (bayer(cx0 + k, cy0 + r) < f ? j + 1 : j) : -2;
      if (idx !== cur) {
        if (cur >= 0) { c.fillStyle = cols[cur]; c.fillRect((cx0 + start) * G, yy, (k - start) * G, G); }
        cur = idx; start = k;
      }
    }
  }
}

/** Granulação fina: ~2n pontos de 1..2*maxW pixels de largura, espalhados deterministicamente. */
export function speckle(
  c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number,
  cols: readonly string[], n: number, seed: number, maxW = 1,
): void {
  for (let i = 0; i < n * 2; i++) {
    const px = x + hash(seed + i * 1.37) * w;
    const py = y + hash(seed + i * 2.71 + 9) * h;
    pxRect(c, px, py, G * (1 + Math.floor(hash(seed + i * 5.3) * maxW * 2)), G, cols[Math.floor(hash(seed + i * 7.1) * cols.length)]);
  }
}

/** Linha em degraus (Bresenham na grade), espessura `th` células. */
export function lineCells(
  c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, col: string, th = 1,
): void {
  let ax = Math.round(x0 / G), ay = Math.round(y0 / G);
  const bx = Math.round(x1 / G), by = Math.round(y1 / G);
  const dx = Math.abs(bx - ax), dy = -Math.abs(by - ay);
  const sx = ax < bx ? 1 : -1, sy = ay < by ? 1 : -1;
  let err = dx + dy;
  c.fillStyle = col;
  for (let guard = 0; guard < 4000; guard++) {
    c.fillRect(ax * G, ay * G, G * th, G);
    if (ax === bx && ay === by) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; ax += sx; }
    if (e2 <= dx) { err += dx; ay += sy; }
  }
}

/** Mistura hex com preto (k<0) ou branco (k>0). */
export function tone(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const t = k < 0 ? 0 : 255, a = Math.abs(k);
  const m = (v: number): number => Math.round(v + (t - v) * a);
  return `rgb(${m((n >> 16) & 255)},${m((n >> 8) & 255)},${m(n & 255)})`;
}

/** Mini-sprite pronto: canvas 1px/célula fina (G unidades) + âncora (em pixels finos). */
export interface Spr { cv: HTMLCanvasElement; ax: number; ay: number }

/**
 * Grade para montar mini-sprites. Por padrão a arte é feita na grade grossa (como antes) e `build` dobra a resolução
 * com Scale2x (curvas e diagonais suaves sem borrar) + contorno de 1px fino + luz de borda opcional;
 * `detail` recebe a grade fina para desenhar rostos, frestas e brilhos. Com `fine = true` a arte já é na grade fina.
 */
export class Grid {
  private readonly cells: (string | null)[];
  constructor(readonly w: number, readonly h: number, private readonly ax = 0, private readonly ay = 0, private readonly fine = false) {
    this.cells = new Array<string | null>(w * h).fill(null);
  }

  p(x: number, y: number, col: string | null): void {
    x = Math.floor(x); y = Math.floor(y);
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.cells[y * this.w + x] = col;
  }

  get(x: number, y: number): string | null {
    return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.cells[y * this.w + x] : null;
  }

  r(x: number, y: number, w: number, h: number, col: string | null): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.p(x + i, y + j, col);
  }

  /** Elipse preenchida (centro e raios em pixels, podem ser fracionários). */
  e(cx: number, cy: number, rx: number, ry: number, col: string | null, fn?: (x: number, y: number) => string | null): void {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.p(x, y, fn ? fn(x, y) : col);
      }
    }
  }

  /** Scale2x/EPX: dobra a resolução arredondando cantos sem misturar cores. */
  private doubled(): Grid {
    const o = new Grid(this.w * 2, this.h * 2, this.ax * 2, this.ay * 2, true);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const P = this.get(x, y), A = this.get(x, y - 1), B = this.get(x + 1, y), C = this.get(x - 1, y), D = this.get(x, y + 1);
        const X = x * 2, Y = y * 2;
        o.p(X, Y, C === A && C !== D && A !== B ? A : P);
        o.p(X + 1, Y, A === B && A !== C && B !== D ? B : P);
        o.p(X, Y + 1, D === C && D !== B && C !== A ? C : P);
        o.p(X + 1, Y + 1, B === D && B !== A && D !== C ? D : P);
      }
    }
    return o;
  }

  build(outline = true, detail?: (f: Grid) => void, rim = false): Spr {
    const src = this.fine ? this : this.doubled();
    if (detail) detail(src);
    const pad = outline ? 1 : 0;
    const cv = document.createElement('canvas');
    cv.width = src.w + pad * 2; cv.height = src.h + pad * 2;
    const c = cv.getContext('2d');
    if (c) {
      for (let y = -pad; y < src.h + pad; y++) {
        for (let x = -pad; x < src.w + pad; x++) {
          let col = src.get(x, y);
          if (!col && outline && (src.get(x - 1, y) || src.get(x + 1, y) || src.get(x, y - 1) || src.get(x, y + 1))) col = INK;
          else if (col && rim) {
            if (!src.get(x, y - 1) || !src.get(x - 1, y)) col = tone(col, 0.16);
            else if (!src.get(x + 1, y) || !src.get(x, y + 1)) col = tone(col, -0.18);
          }
          if (col) { c.fillStyle = col; c.fillRect(x + pad, y + pad, 1, 1); }
        }
      }
    }
    return { cv, ax: src.ax + pad, ay: src.ay + pad };
  }
}

/** Versão espelhada horizontalmente (âncora acompanha). */
export function mirror(s: Spr): Spr {
  const cv = document.createElement('canvas');
  cv.width = s.cv.width; cv.height = s.cv.height;
  const c = cv.getContext('2d');
  if (c) { c.translate(cv.width, 0); c.scale(-1, 1); c.drawImage(s.cv, 0, 0); }
  return { cv, ax: s.cv.width - s.ax, ay: s.ay };
}

/** Desenha o sprite na grade (x, y = âncora no mundo), sem suavização. */
export function drawSpr(c: CanvasRenderingContext2D, s: Spr, x: number, y: number): void {
  c.drawImage(s.cv, snap(x) - s.ax * G, snap(y) - s.ay * G, s.cv.width * G, s.cv.height * G);
}

const glows = new Map<string, Spr>();
/** Brilho em pixels finos (anéis com dithering); `r` em pixels finos. Desenhe com globalAlpha. */
export function pixGlow(color: string, r: number): Spr {
  const key = `${color}|${r}`;
  let s = glows.get(key);
  if (!s) {
    const g = new Grid(2 * r + 1, 2 * r + 1, r, r, true);
    for (let y = 0; y <= 2 * r; y++) {
      for (let x = 0; x <= 2 * r; x++) {
        const d = Math.hypot(x - r, y - r) / (r + 0.5);
        if (d <= 1 && (d < 0.3 || bayer(x, y) < Math.pow(1 - d, 1.4))) g.p(x, y, color);
      }
    }
    s = g.build(false);
    glows.set(key, s);
  }
  return s;
}

const softGlows = new Map<string, HTMLCanvasElement>();
/** Brilho suave (degradê radial) para cenários com arte HD: mesmo `r` de drawGlow, sprite cacheado por cor/raio. */
export function drawSoftGlow(c: CanvasRenderingContext2D, color: string, r: number, x: number, y: number, a: number): void {
  const key = `${color}|${r}`;
  let cv = softGlows.get(key);
  if (!cv) {
    cv = document.createElement('canvas');
    cv.width = cv.height = Math.max(8, Math.ceil(r * G * 4));
    const g = cv.getContext('2d');
    if (g) {
      const h = cv.width / 2;
      const grd = g.createRadialGradient(h, h, 0, h, h, h);
      grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.25, 'rgba(255,255,255,0.55)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grd; g.fillRect(0, 0, cv.width, cv.height);
      g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, cv.width, cv.height);
    }
    softGlows.set(key, cv);
  }
  const prevA = c.globalAlpha, prevS = c.imageSmoothingEnabled;
  c.globalAlpha = a; c.imageSmoothingEnabled = true;
  c.drawImage(cv, x - r * G, y - r * G, r * G * 2, r * G * 2);
  c.globalAlpha = prevA; c.imageSmoothingEnabled = prevS;
}

export function drawGlow(c: CanvasRenderingContext2D, color: string, r: number, x: number, y: number, a: number): void {
  const prev = c.globalAlpha;
  c.globalAlpha = a;
  drawSpr(c, pixGlow(color, r), x, y);
  c.globalAlpha = prev;
}

/** Sombra projetada achatada (3 linhas finas, translúcida). */
export function shadow(c: CanvasRenderingContext2D, x: number, y: number, w: number, a = 0.28): void {
  const prev = c.globalAlpha;
  c.globalAlpha = a;
  pxRect(c, x - w * 0.35, y - G, w * 0.7, G, INK);
  pxRect(c, x - w / 2, y, w, G, INK);
  pxRect(c, x - w * 0.35, y + G, w * 0.7, G, INK);
  c.globalAlpha = prev;
}

/** Névoa/gradiente por cima do que já foi desenhado: dithering de `col` com densidade t0 -> t1 de cima para baixo. */
export function fadeOver(
  c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, col: string, t0: number, t1: number,
): void {
  const rows = Math.round(h / G);
  for (let r = 0; r < rows; r++) dither(c, x, y + r * G, w, G, null, col, t0 + ((t1 - t0) * (r + 0.5)) / rows);
}
