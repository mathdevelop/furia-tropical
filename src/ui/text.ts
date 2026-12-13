export const FONT = '"Arial Black", Impact, "Segoe UI", sans-serif';

export function outlined(
  ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number,
  fill = '#fff', align: CanvasTextAlign = 'center', stroke = '#000',
): void {
  ctx.font = `${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.lineJoin = 'round';
  ctx.lineWidth = Math.max(3, size / 7);
  ctx.strokeStyle = stroke;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}
