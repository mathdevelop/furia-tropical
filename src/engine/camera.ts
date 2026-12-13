import type { Camera, Fighter } from '../types/game';
import { VIEW_H, VIEW_W } from './constants';

export const MIN_ZOOM = 0.8;
export const MAX_ZOOM = 1.15;
const ZOOM_PAD = 200;
/** Distância máxima entre lutadores = o que cabe na tela com zoom mínimo. */
export const MAX_FIGHTER_DIST = VIEW_W / MIN_ZOOM - 2 * ZOOM_PAD;
const FLOOR_SCREEN_Y = 470;

export function createCamera(): Camera {
  return { x: 800, y: 260, zoom: 1, shake: 0, shakeX: 0, shakeY: 0 };
}

export function addShake(cam: Camera, amount: number): void {
  cam.shake = Math.max(cam.shake, amount);
}

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

export function updateCamera(
  cam: Camera, a: Fighter, b: Fighter, floorY: number, arenaW: number, frame: number, snap = false,
): void {
  const dist = Math.abs(a.x - b.x);
  const targetZoom = clamp(VIEW_W / (dist + 2 * ZOOM_PAD), MIN_ZOOM, MAX_ZOOM);
  const targetX = (a.x + b.x) / 2;
  const k = snap ? 1 : 0.1;
  cam.zoom += (targetZoom - cam.zoom) * k;
  cam.x += (targetX - cam.x) * (snap ? 1 : 0.15);
  const half = VIEW_W / cam.zoom / 2;
  cam.x = clamp(cam.x, half, arenaW - half);
  cam.y = floorY - (FLOOR_SCREEN_Y - VIEW_H / 2) / cam.zoom;

  cam.shake *= 0.86;
  if (cam.shake < 0.1) cam.shake = 0;
  cam.shakeX = Math.sin(frame * 2.7) * cam.shake;
  cam.shakeY = Math.cos(frame * 3.3) * cam.shake * 0.7;
}
