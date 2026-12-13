import type { Camera } from '../../types/game';
import { artImageAny } from '../../art/loader';
import { snap } from './pixel';

export { hash } from './pixel';

/** Cobertura horizontal do mundo desenhado (a arena vai de 0 a 1600; sobra para zoom 0,8 e shake). */
export const X0 = -300;
export const X1 = 1902;
export const FLOOR_Y = 460;
/** Resolução das camadas: 1 pixel do offscreen = 1,5 unidade de mundo (grade fina). */
export const PIX = 2 / 3;

/**
 * Camada estática pré-renderizada (lazy) em canvas offscreen de baixa resolução, desenhada sem suavização.
 * `paint` desenha em coordenadas de mundo. `f` = fator de parallax (1 = fixa no mundo, 0 = fixa na tela).
 * Use x, y, w, h múltiplos de 3 e res = PIX para alinhar à grade de pixel art.
 */
export class Layer {
  private img: HTMLCanvasElement | null = null;
  private art: string | null = null;

  constructor(
    private readonly x: number, private readonly y: number,
    private readonly w: number, private readonly h: number,
    private readonly f: number, private readonly res: number,
    private readonly paint: (c: CanvasRenderingContext2D) => void,
  ) {}

  /** Deslocamento horizontal de parallax, travado na grade de 1,5 unidade. */
  offset(cam: Camera): number {
    return snap((cam.x - 800) * (1 - this.f));
  }

  /**
   * Liga a camada a `art/stages/<key>.png|.webp|.jpg`. Quando a imagem existe e já carregou, ela é
   * esticada sobre o mesmo retângulo de mundo (x, y, w, h), com suavização, no lugar do desenho procedural.
   */
  useArt(key: string): this {
    this.art = key;
    LAYER_TARGETS.set(key, { x: this.x, y: this.y, w: this.w, h: this.h, parallax: this.f });
    return this;
  }

  /** true quando a arte HD desta camada existe e já carregou (para esconder sprites procedurais que ela substitui). */
  hdActive(): boolean {
    return this.art !== null && artImageAny(`stages/${this.art}`) !== null;
  }

  draw(ctx: CanvasRenderingContext2D, cam: Camera): void {
    const hd = this.art ? artImageAny(`stages/${this.art}`) : null;
    if (hd) {
      const prev = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(hd, this.x + (cam.x - 800) * (1 - this.f), this.y, this.w, this.h);
      ctx.imageSmoothingEnabled = prev;
      return;
    }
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
    ctx.drawImage(this.img, this.x + this.offset(cam), this.y, this.w, this.h);
  }
}

/** Retângulos de mundo das camadas que aceitam arte HD (chave -> área), para documentação/ferramentas. */
export const LAYER_TARGETS = new Map<string, { x: number; y: number; w: number; h: number; parallax: number }>();

/** Liga as camadas de um cenário a `art/stages/<stageId>/<nome>.png`. */
export function bindStageArt(stageId: string, layers: Record<string, Layer>): void {
  for (const [name, layer] of Object.entries(layers)) layer.useArt(`${stageId}/${name}`);
}
