import type { Game } from '../engine/game';
import { VIEW_H, VIEW_W } from '../engine/constants';
import { drawArtProgress } from '../ui/artProgress';
import { drawHud } from '../ui/hud';
import { drawKeyGuide } from '../ui/keyGuide';
import { drawMenu } from '../ui/menu';
import { drawMuteIndicator } from '../ui/muteIndicator';
import { drawDebug } from './debugOverlay';
import { drawEffects } from './effects';
import { drawFighter, drawProjectile } from './fighterRenderer';

/** Desenha um frame completo em coordenadas lógicas 960x540. */
export function renderScene(ctx: CanvasRenderingContext2D, game: Game): void {
  const s = game.state;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  if (s.screen === 'MENU') {
    drawMenu(ctx, s.menuIndex, s.frame, game.stage, game.cpuLevel);
    drawArtProgress(ctx);
    drawKeyGuide(ctx, s.showGuide);
    drawMuteIndicator(ctx, game.muted, game.muteFlash);
    return;
  }

  const cam = game.camera;
  const stage = game.stage;
  ctx.save();
  ctx.translate(VIEW_W / 2 + cam.shakeX, VIEW_H / 2 + cam.shakeY);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  stage.render(ctx, cam);
  for (const f of game.fighters) drawFighter(ctx, f, s.frame, stage.floorY);
  for (const p of game.projectiles) drawProjectile(ctx, p, s.frame);
  drawEffects(ctx, game.effects);
  stage.renderForeground?.(ctx, cam);
  if (s.debug) drawDebug(ctx, game);
  ctx.restore();

  drawHud(ctx, game);
  drawKeyGuide(ctx, s.showGuide);
  drawMuteIndicator(ctx, game.muted, game.muteFlash);
}
