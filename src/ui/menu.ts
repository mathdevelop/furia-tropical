import { VIEW_H, VIEW_W } from '../engine/constants';
import type { CpuLevel } from '../engine/ai';
import type { Camera, Stage } from '../types/game';
import { outlined } from './text';

const OPTIONS = ['1P vs CPU', '1P vs 2P'];
const LEVEL_NAMES: Readonly<Record<CpuLevel, string>> = { easy: 'FÁCIL', normal: 'NORMAL', hard: 'DIFÍCIL' };
const LEVEL_COLORS: Readonly<Record<CpuLevel, string>> = { easy: '#7ee08a', normal: '#ffd23a', hard: '#ff6a4a' };
const STAGE_COLORS: Readonly<Record<string, string>> = {
  rio: '#3aa8ff', saopaulo: '#ff8a3a', brasilia: '#ffe27a', paraiba: '#3ddc6a',
};
const PREVIEW_CAM: Camera = { x: 800, y: 238, zoom: 0.9, shake: 0, shakeX: 0, shakeY: 0 };
const PV = { x: VIEW_W - 318, y: 236, w: 288, h: 162 };

/** Miniatura: o próprio cenário renderizado em escala reduzida e recortado. */
function drawStagePreview(ctx: CanvasRenderingContext2D, stage: Stage, color: string): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(PV.x, PV.y, PV.w, PV.h);
  ctx.clip();
  ctx.translate(PV.x, PV.y);
  const s = PV.w / VIEW_W;
  ctx.scale(s, s);
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.scale(PREVIEW_CAM.zoom, PREVIEW_CAM.zoom);
  ctx.translate(-PREVIEW_CAM.x, -PREVIEW_CAM.y);
  stage.render(ctx, PREVIEW_CAM);
  ctx.restore();
  ctx.lineWidth = 4;
  ctx.strokeStyle = color;
  ctx.strokeRect(PV.x - 2, PV.y - 2, PV.w + 4, PV.h + 4);
}

export function drawMenu(ctx: CanvasRenderingContext2D, selected: number, frame: number, stage: Stage, level: CpuLevel): void {
  const bg = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  bg.addColorStop(0, '#0b3d1e');
  bg.addColorStop(0.55, '#1d6b3a');
  bg.addColorStop(1, '#0a1f4d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  const pulse = 1 + Math.sin(frame * 0.05) * 0.02;
  ctx.save();
  ctx.translate(VIEW_W / 2, 130);
  ctx.scale(pulse, pulse);
  outlined(ctx, 'FÚRIA', 0, 0, 86, '#ffd23a');
  outlined(ctx, 'TROPICAL', 0, 78, 86, '#3ddc6a');
  ctx.restore();

  OPTIONS.forEach((opt, i) => {
    const on = i === selected;
    const y = 316 + i * 50;
    if (on && Math.floor(frame / 20) % 2 === 0) outlined(ctx, '▶', VIEW_W / 2 - 130, y, 30, '#ffd23a');
    outlined(ctx, opt, VIEW_W / 2, y, 34, on ? '#ffffff' : '#9fb8a8');
  });

  const lvColor = selected === 0 ? LEVEL_COLORS[level] : '#7f9a8a';
  outlined(ctx, `CPU: ${LEVEL_NAMES[level]}  (X muda)`, VIEW_W / 2, 406, 22, lvColor);

  const color = STAGE_COLORS[stage.id] ?? '#ffffff';
  outlined(ctx, `CENÁRIO: ◀ ${stage.name} ▶`, VIEW_W / 2, 442, 26, color);
  drawStagePreview(ctx, stage, color);

  ctx.font = '14px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#d8f0e0';
  ctx.fillText('↑/↓ ou W/S modo · ←/→ ou A/D cenário · X dificuldade · Enter confirma · ou tecle 1 / 2', VIEW_W / 2, 470);
  ctx.fillText('Defesa: segure trás · F/L: guarda (↓+F/L agachada)', VIEW_W / 2, 514);
  ctx.fillText('F1 ou ` alterna hitboxes · C alterna CPU/2P · F2 guia · M som on/off · Tab/F3 cenário na luta', VIEW_W / 2, 492);
}
