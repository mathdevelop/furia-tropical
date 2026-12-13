import type { Fighter, PlayerId } from '../types/game';
import type { Game } from '../engine/game';
import { MAX_HP, MAX_METER, VIEW_H, VIEW_W } from '../engine/constants';
import { outlined } from './text';

const BAR_W = 360;
const BAR_H = 24;
const BAR_Y = 30;
const METER_W = 220;

/** Barra ancorada na borda externa; o dano "abre" do lado do centro. */
const anchored = (side: PlayerId, x: number, w: number, ratio: number): number =>
  side === 0 ? x : x + w - w * ratio;

function lifeBar(ctx: CanvasRenderingContext2D, f: Fighter, side: PlayerId, frame: number): void {
  const x = side === 0 ? 40 : VIEW_W - 40 - BAR_W;
  ctx.fillStyle = '#12060a';
  ctx.fillRect(x - 3, BAR_Y - 3, BAR_W + 6, BAR_H + 6);
  ctx.fillStyle = '#5a1010';
  ctx.fillRect(x, BAR_Y, BAR_W, BAR_H);

  const rTrail = f.hpTrail / MAX_HP;
  ctx.fillStyle = '#ffd21f';
  ctx.fillRect(anchored(side, x, BAR_W, rTrail), BAR_Y, BAR_W * rTrail, BAR_H);

  const r = Math.max(0, f.hp) / MAX_HP;
  const low = r < 0.25;
  const g = ctx.createLinearGradient(0, BAR_Y, 0, BAR_Y + BAR_H);
  g.addColorStop(0, low ? '#ff7a6a' : '#7dff8a');
  g.addColorStop(1, low && frame % 30 < 15 ? '#7a0c0c' : low ? '#c01818' : '#1fae45');
  ctx.fillStyle = g;
  ctx.fillRect(anchored(side, x, BAR_W, r), BAR_Y, BAR_W * r, BAR_H);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fillRect(anchored(side, x, BAR_W, r), BAR_Y, BAR_W * r, BAR_H / 2.5);
  ctx.strokeStyle = '#f2f2f2';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, BAR_Y, BAR_W, BAR_H);
}

function meterBar(ctx: CanvasRenderingContext2D, f: Fighter, side: PlayerId, frame: number): void {
  const x = side === 0 ? 40 : VIEW_W - 40 - METER_W;
  const y = BAR_Y + BAR_H + 8;
  const full = f.meter >= MAX_METER;
  const r = f.meter / MAX_METER;
  ctx.fillStyle = '#10131f';
  ctx.fillRect(x - 2, y - 2, METER_W + 4, 14);
  ctx.fillStyle = full ? (frame % 16 < 8 ? '#ffe36a' : '#ffb020') : '#3a7bd5';
  ctx.fillRect(anchored(side, x, METER_W, r), y, METER_W * r, 10);
  ctx.strokeStyle = '#cfd6e8';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, METER_W, 10);
  if (full) outlined(ctx, 'SUPER', x + METER_W / 2, y + 9, 12, '#fff');
}

function pips(ctx: CanvasRenderingContext2D, wins: number, side: PlayerId): void {
  for (let i = 0; i < 2; i++) {
    const cx = side === 0 ? 40 + METER_W + 22 + i * 20 : VIEW_W - 40 - METER_W - 22 - i * 20;
    ctx.beginPath();
    ctx.arc(cx, BAR_Y + BAR_H + 13, 7, 0, Math.PI * 2);
    ctx.fillStyle = i < wins ? '#ffd23a' : 'rgba(0,0,0,0.5)';
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function announce(ctx: CanvasRenderingContext2D, text: string, age: number, sub?: string): void {
  const k = 1 + Math.max(0, 1 - age / 8) * 0.8;
  ctx.save();
  ctx.translate(VIEW_W / 2, 250);
  ctx.scale(k, k);
  outlined(ctx, text, 0, 0, 84, '#ffd23a');
  ctx.restore();
  if (sub) outlined(ctx, sub, VIEW_W / 2, 310, 26, '#ffffff');
}

function overlay(ctx: CanvasRenderingContext2D, alpha: number): void {
  ctx.fillStyle = `rgba(0,0,0,${alpha})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
}

export function drawHud(ctx: CanvasRenderingContext2D, game: Game): void {
  const s = game.state;
  const [a, b] = game.fighters;

  lifeBar(ctx, a, 0, s.frame);
  lifeBar(ctx, b, 1, s.frame);
  meterBar(ctx, a, 0, s.frame);
  meterBar(ctx, b, 1, s.frame);
  pips(ctx, s.wins[0], 0);
  pips(ctx, s.wins[1], 1);
  outlined(ctx, '1P', 40, 24, 16, '#ff8a70', 'left');
  outlined(ctx, s.p2Cpu ? 'CPU' : '2P', VIEW_W - 40, 24, 16, s.p2Cpu ? '#ffd23a' : '#7fb8ff', 'right');

  const secs = Math.ceil(s.timer / 60);
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(VIEW_W / 2 - 36, 18, 72, 52);
  outlined(ctx, String(secs).padStart(2, '0'), VIEW_W / 2, 60, 40, secs <= 10 ? '#ff6a5a' : '#ffffff');
  outlined(ctx, `ROUND ${s.round}`, VIEW_W / 2, 84, 12, '#d8d8d8');

  const ann = game.announcement();
  if (s.phase === 'MATCH_END') overlay(ctx, 0.45);
  if (ann) announce(ctx, ann.text, ann.age, ann.sub);

  if (s.paused) {
    overlay(ctx, 0.65);
    outlined(ctx, 'PAUSA', VIEW_W / 2, 220, 72, '#ffffff');
    outlined(ctx, 'Esc / Enter: continuar', VIEW_W / 2, 280, 22, '#ffd23a');
    outlined(ctx, 'R: reiniciar partida', VIEW_W / 2, 314, 22, '#ffffff');
    outlined(ctx, 'Q: menu', VIEW_W / 2, 348, 22, '#ffffff');
  }
}
