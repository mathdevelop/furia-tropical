import { preloadArt } from './art/loader';
import { WebAudioEngine } from './audio/webAudioEngine';
import { VIEW_H, VIEW_W } from './engine/constants';
import { Game } from './engine/game';
import { Input } from './engine/input';
import { startLoop } from './engine/loop';
import { renderScene } from './render/scene';
import { STAGES } from './stages';
import { showMobileNotice } from './ui/mobileNotice';

const el = document.getElementById('game');
if (!(el instanceof HTMLCanvasElement)) throw new Error('canvas #game não encontrado');
const canvas: HTMLCanvasElement = el;
const ctx = canvas.getContext('2d');
if (!ctx) throw new Error('Canvas 2D indisponível');

// arte externa opcional (art/): carrega em segundo plano; até lá vale o desenho procedural
preloadArt();

const game = new Game(STAGES, new WebAudioEngine(), new Input(window));

/** Escala 960x540 para caber na janela mantendo proporção (backing store em resolução real). */
function resize(): void {
  const dpr = window.devicePixelRatio || 1;
  const s = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = `${VIEW_W * s}px`;
  canvas.style.height = `${VIEW_H * s}px`;
  canvas.width = Math.round(VIEW_W * s * dpr);
  canvas.height = Math.round(VIEW_H * s * dpr);
}
window.addEventListener('resize', resize);
resize();

startLoop(
  () => game.update(),
  () => {
    const k = canvas.width / VIEW_W;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    renderScene(ctx, game);
  },
);

showMobileNotice();
