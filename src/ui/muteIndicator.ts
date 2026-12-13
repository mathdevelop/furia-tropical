import { VIEW_H, VIEW_W } from '../engine/constants';

/** Ícone discreto de alto-falante no canto inferior direito; fica visível por ~1,5 s ao alternar. */
export function drawMuteIndicator(ctx: CanvasRenderingContext2D, muted: boolean, flash: number): void {
  const alpha = Math.min(1, 0.3 + (flash / 90) * 1.4);
  const x = VIEW_W - 44;
  const y = VIEW_H - 38;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = muted ? '#ff8a7a' : '#ffffff';
  ctx.strokeStyle = ctx.fillStyle;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x, y - 3); ctx.lineTo(x + 4, y - 3); ctx.lineTo(x + 9, y - 7);
  ctx.lineTo(x + 9, y + 7); ctx.lineTo(x + 4, y + 3); ctx.lineTo(x, y + 3);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  if (muted) {
    ctx.moveTo(x + 12, y - 4); ctx.lineTo(x + 19, y + 4);
    ctx.moveTo(x + 19, y - 4); ctx.lineTo(x + 12, y + 4);
  } else {
    ctx.arc(x + 9, y, 6, -0.9, 0.9);
    ctx.moveTo(x + 9 + 10 * Math.cos(-0.8), y + 10 * Math.sin(-0.8));
    ctx.arc(x + 9, y, 10, -0.8, 0.8);
  }
  ctx.stroke();
  ctx.font = '10px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('M', x + 23, y + 4);
  ctx.restore();
}
