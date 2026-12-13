/** Bandeira do Brasil em traço liso para o cenário com arte HD: desenhada uma vez (cache) e ondulada em fatias finas. */
const FW = 90, FH = 63, S = 3; // mesmo tamanho da bandeira em pixel (30x21 células de 3 unidades)
let cache: HTMLCanvasElement | null = null;

function build(): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = FW * S; cv.height = Math.round(FH * S);
  const g = cv.getContext('2d');
  if (!g) return cv;
  g.scale(S, S);
  g.fillStyle = '#1a9a3a'; g.fillRect(0, 0, FW, FH);
  const ix = FW * 0.085, iy = FH * 0.12, cx = FW / 2, cy = FH / 2, r = FH * 0.25;
  g.fillStyle = '#ffd820';
  g.beginPath(); g.moveTo(cx, iy); g.lineTo(FW - ix, cy); g.lineTo(cx, FH - iy); g.lineTo(ix, cy); g.closePath(); g.fill();
  g.fillStyle = '#1a3a9a';
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  g.save();
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip();
  g.strokeStyle = '#ffffff'; g.lineWidth = FH * 0.055;
  g.beginPath(); g.arc(cx - r * 0.25, cy + r * 2, r * 2.15, -Math.PI * 0.7, -Math.PI * 0.22); g.stroke();
  g.fillStyle = '#ffffff';
  for (const [sx, sy, sr] of [[-0.35, 0.35, 0.07], [0.1, 0.5, 0.06], [0.45, 0.3, 0.07], [-0.1, 0.7, 0.05], [0.3, 0.65, 0.05], [0.6, 0.05, 0.05], [-0.55, 0.05, 0.05]]) {
    g.beginPath(); g.arc(cx + sx * r, cy + sy * r, sr * r, 0, Math.PI * 2); g.fill();
  }
  g.restore();
  return cv;
}

/** (x, y) = canto superior esquerdo junto ao mastro. A onda cresce para a ponta solta, como na versão em pixel. */
export function drawFlagHd(ctx: CanvasRenderingContext2D, x: number, y: number, t: number): void {
  cache ??= build();
  const prevS = ctx.imageSmoothingEnabled, prevA = ctx.globalAlpha;
  ctx.imageSmoothingEnabled = true;
  const step = 2; // fatias de 2 px do cache (2/3 de unidade)
  for (let px = 0; px < cache.width; px += step) {
    const ux = px / S;
    const ph = t * 4 - ux * 0.12;
    const dy = Math.sin(ph) * (ux / FW) * 5.4;
    ctx.globalAlpha = prevA;
    ctx.drawImage(cache, px, 0, step, cache.height, x + ux, y + dy, step / S + 0.06, FH);
    const k = Math.cos(ph) * (ux / FW);
    if (k < -0.05) { // dobras na sombra
      ctx.globalAlpha = prevA * Math.min(0.28, -k * 0.35);
      ctx.fillStyle = '#0a1a10';
      ctx.fillRect(x + ux, y + dy, step / S + 0.06, FH);
    }
  }
  ctx.globalAlpha = prevA;
  ctx.imageSmoothingEnabled = prevS;
}

/** Pássaro em traço liso (asas em V que batem). */
export function drawBirdHd(ctx: CanvasRenderingContext2D, x: number, y: number, up: boolean): void {
  const w = up ? -4 : 2;
  ctx.strokeStyle = '#1a2a4a'; ctx.lineWidth = 1.3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 7, y + w);
  ctx.quadraticCurveTo(x - 3.5, y - 2 + w * 0.2, x, y);
  ctx.quadraticCurveTo(x + 3.5, y - 2 + w * 0.2, x + 7, y + w);
  ctx.stroke();
}
