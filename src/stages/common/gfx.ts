import type { Camera } from '../../types/game';
import { snap } from './pixel';

export { hash } from './pixel';

/** Cobertura horizontal do mundo desenhado (a arena vai de 0 a 1600; sobra para zoom 0,8 e shake). */
export const X0 = -300;
export const X1 = 1900;
export const FLOOR_Y = 460;
/** Resolução das camadas: 1 pixel do offscreen = 3 unidades de mundo (mesma grade dos lutadores). */
export const PIX = 1 / 3;

/**
 * Camada estática pré-renderizada (lazy) em canvas offscreen de baixa resolução, desenhada sem suavização.
 * `paint` desenha em coordenadas de mundo. `f` = fator de parallax (1 = fixa no mundo, 0 = fixa na tela).
 * Use x e y múltiplos de 3 e res = PIX para alinhar à grade de pixel art.
 */
export class Layer {
  private img: HTMLCanvasElement | null = null;

  constructor(
    private readonly x: number, private readonly y: number,
    private readonly w: number, private readonly h: number,
    private readonly f: number, private readonly res: number,
    private readonly paint: (c: CanvasRenderingContext2D) => void,
  ) {}

  /** Deslocamento horizontal de parallax, travado na grade de 3 unidades. */
  offset(cam: Camera): number {
    return snap((cam.x - 800) * (1 - this.f));
  }

  draw(ctx: CanvasRenderingContext2D, cam: Camera): void {
    if (!this.img) {
      const c = document.createElement('canvas');
      c.width = Math.ceil(this.w * this.res);
      c.height = Math.ceil(this.h * this.res);
      const g = c.getContext('2d');
      if (g) {
        g.imageSmoothingEnabled = false;
        g.scale(this.res, this.res);
        g.translate(-this.x, -this.y);
        this.paint(g);
      }
      this.img = c;
    }
    ctx.drawImage(this.img, this.x + this.offset(cam), this.y, this.img.width / this.res, this.img.height / this.res);
  }
}
