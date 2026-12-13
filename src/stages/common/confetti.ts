import { hash, pxRect } from './pixel';

interface Bit { x: number; y: number; vx: number; vy: number; life: number; col: string }

/** Confete em pixels (pool fixo, sem Math.random): estoura nos impactos. */
export class Confetti {
  private readonly bits: Bit[] = [];
  private seed = 1;
  constructor(private readonly palette: readonly string[], private readonly max = 36) {}

  burst(x: number, y: number, n: number): void {
    for (let i = 0; i < n; i++) {
      this.seed++;
      const bit: Bit = {
        x: x + (hash(this.seed) - 0.5) * 160, y,
        vx: (hash(this.seed * 1.7) - 0.5) * 120, vy: -(120 + hash(this.seed * 2.3) * 170),
        life: 1.1 + hash(this.seed * 3.1) * 0.8, col: this.palette[this.seed % this.palette.length],
      };
      if (this.bits.length < this.max) this.bits.push(bit);
      else this.bits[this.seed % this.max] = bit;
    }
  }

  update(dt: number): void {
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i];
      b.life -= dt; b.vy += 340 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.life <= 0) this.bits.splice(i, 1);
    }
  }

  draw(c: CanvasRenderingContext2D): void {
    for (const b of this.bits) pxRect(c, b.x, b.y, 3, 3, b.col);
  }
}
