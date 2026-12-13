import { VIEW_H, VIEW_W } from '../engine/constants';

const COMPACT =
  'P1: WASD · G/H soco · B/N chute · F guarda   |   P2: Setas · U/I soco · J/K chute · L guarda   |   ↓→ + soco: projétil   |   ' +
  'F1: hitboxes · C: CPU/2P · Tab: cenário · Esc: pausa · M: mudo · F2: guia';

const FULL: readonly string[] = [
  'GUIA DE TECLAS',
  'P1: W pular · A/D andar · S agachar · G soco leve · H soco pesado · B chute leve · N chute pesado',
  'P2: Setas · U soco leve · I soco pesado · J chute leve · K chute pesado',
  'Projétil: ↓ ↘ → + soco (ou ↓ → + soco). Barra cheia = versão SUPER.',
  'Defesa: segure TRÁS (guarda automática ao perigo; ↓+trás agachado) ou F (P1) / L (P2): guarda parada; ↓+F/L agachada.',
  'Enter: confirmar · Esc: pausar · R: reiniciar (pausa/fim) · Q: menu (pausa) · M: mudo/som',
  'F1 ou ` (crase): mostrar hitboxes/hurtboxes (H é o soco pesado do P1)',
  'Tab ou F3: trocar de cenário (Rio, São Paulo, Brasília, Paraíba) · C: alternar P2 entre CPU e humano · F2: este guia',
];

export function drawKeyGuide(ctx: CanvasRenderingContext2D, expanded: boolean): void {
  ctx.textAlign = 'center';
  if (expanded) {
    const h = FULL.length * 20 + 16;
    const y = VIEW_H - 24 - h;
    ctx.fillStyle = 'rgba(0,0,0,0.78)';
    ctx.fillRect(40, y, VIEW_W - 80, h);
    ctx.font = '13px "Segoe UI", sans-serif';
    FULL.forEach((line, i) => {
      ctx.fillStyle = i === 0 ? '#ffd23a' : '#fff';
      ctx.fillText(line, VIEW_W / 2, y + 24 + i * 20);
    });
  }
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, VIEW_H - 20, VIEW_W, 20);
  ctx.font = '11px "Segoe UI", sans-serif';
  ctx.fillStyle = '#e8e8e8';
  ctx.fillText(COMPACT, VIEW_W / 2, VIEW_H - 6);
}
