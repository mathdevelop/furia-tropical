import { VIEW_H } from '../engine/constants';
import { artProgress } from '../art/loader';

/** Linha discreta no menu enquanto a arte externa (art/) carrega. Sem arte, não desenha nada. */
export function drawArtProgress(ctx: CanvasRenderingContext2D): void {
  const { loaded, failed, total } = artProgress();
  if (total === 0 || loaded + failed >= total) return;
  ctx.save();
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText(`Carregando arte HD ${loaded}/${total}…`, 12, VIEW_H - 30);
  ctx.restore();
}
