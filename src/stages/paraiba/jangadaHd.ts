/** Jangada em traço liso para o mar HD: mesmo tamanho e âncora do sprite em pixel (pé do casco em (x, y)), desenhada uma vez. */
const S = 4;
const LX = -44, LY = -80, LW = 94, LH = 84;
const OUT = '#2a1a0a';
let cache: HTMLCanvasElement | null = null;

function build(): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = LW * S; cv.height = LH * S;
  const g = cv.getContext('2d');
  if (!g) return cv;
  g.scale(S, S); g.translate(-LX, -LY);
  g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = OUT; g.lineWidth = 0.9;
  // vela triangular com faixa vermelha e leve barriga
  const sail = new Path2D();
  sail.moveTo(-3, -67); sail.quadraticCurveTo(14, -44, 40, -21); sail.lineTo(-3, -21); sail.closePath();
  const sg = g.createLinearGradient(-3, 0, 40, 0);
  sg.addColorStop(0, '#ffffff'); sg.addColorStop(1, '#dde4ec');
  g.fillStyle = sg; g.fill(sail);
  g.save(); g.clip(sail);
  g.fillStyle = '#e8302a'; g.fillRect(-4, -48, 50, 6);
  g.fillStyle = 'rgba(40,60,90,0.12)'; g.fillRect(-4, -30, 50, 9);
  g.restore();
  g.stroke(sail);
  // mastro e retranca
  g.fillStyle = '#7a5226'; g.fillRect(-8.5, -70, 4.5, 52); g.strokeRect(-8.5, -70, 4.5, 52);
  g.fillStyle = '#a87a3e'; g.fillRect(-8, -69.5, 1.3, 51);
  g.lineWidth = 1.6; g.strokeStyle = '#6a4a22';
  g.beginPath(); g.moveTo(-5, -21); g.lineTo(42, -21); g.stroke();
  g.lineWidth = 0.9; g.strokeStyle = OUT;
  // casco: toras paralelas
  const hull = new Path2D();
  hull.roundRect(-39, -18, 84, 16, 3);
  const hg = g.createLinearGradient(0, -18, 0, -2);
  hg.addColorStop(0, '#ecc888'); hg.addColorStop(0.5, '#c8a060'); hg.addColorStop(1, '#94702e');
  g.fillStyle = hg; g.fill(hull);
  g.save(); g.clip(hull);
  g.strokeStyle = 'rgba(90,60,20,0.7)'; g.lineWidth = 0.6;
  for (const y of [-14.5, -11, -7.5, -4.5]) { g.beginPath(); g.moveTo(-39, y); g.lineTo(45, y); g.stroke(); }
  g.fillStyle = '#7a4a1e'; g.fillRect(-39, -18, 4, 16); g.fillRect(41, -18, 4, 16);
  g.restore();
  g.strokeStyle = OUT; g.lineWidth = 0.9; g.stroke(hull);
  g.fillStyle = '#8a5a2a'; g.fillRect(14, -23, 10, 5); g.strokeRect(14, -23, 10, 5); // banco
  // espuma na linha d'água
  g.fillStyle = 'rgba(255,255,255,0.75)';
  g.beginPath(); g.ellipse(3, -1.5, 46, 2.4, 0, 0, Math.PI * 2); g.fill();
  return cv;
}

export function drawJangadaHd(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  cache ??= build();
  const prev = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(cache, x + LX, y + LY, LW, LH);
  ctx.imageSmoothingEnabled = prev;
}
