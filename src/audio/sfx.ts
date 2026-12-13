import type { SfxId } from '../types/game';
import { env, filt, mtof, noiseBurst, tone } from './instruments';

/** Efeitos de combate sintetizados. Variação de pitch determinística por chamada. */
export class Sfx {
  private n = 0;

  constructor(
    private readonly ctx: AudioContext,
    private readonly out: AudioNode,
    private readonly noise: AudioBuffer,
  ) {}

  play(id: SfxId): void {
    const { ctx, out } = this;
    const t = ctx.currentTime + 0.005;
    const p = 1 + (((this.n++ * 7) % 5) - 2) * 0.035;
    switch (id) {
      case 'hitLight': this.hit(t, p, 0.6); break;
      case 'hitHeavy': this.hit(t, p, 1); break;
      case 'block': this.metal(t, 1, 0.5); break;
      case 'whiff': this.swish(t, 800, 2600, 0.13, 0.16, p); break;
      case 'whiffHeavy': this.swish(t, 450, 1800, 0.22, 0.26, p); break;
      case 'special':
        tone(ctx, 'sawtooth', 280, t, 0.28, env(ctx, out, t, 0.22, 0.01, 0.26), 900, 0.25);
        this.swish(t, 600, 3000, 0.25, 0.2, 1);
        break;
      case 'superCast':
        tone(ctx, 'sawtooth', 160, t, 0.6, env(ctx, out, t, 0.3, 0.02, 0.58), 1500, 0.5);
        tone(ctx, 'square', 320, t, 0.6, env(ctx, out, t, 0.14, 0.02, 0.58), 3000, 0.5);
        this.swish(t, 300, 4000, 0.55, 0.3, 1);
        for (const [i, f] of [1046, 1568, 2093].entries()) {
          tone(ctx, 'sine', f, t + 0.3 + i * 0.05, 0.3, env(ctx, out, t + 0.3 + i * 0.05, 0.1, 0.005, 0.28));
        }
        break;
      case 'projectileHit':
        tone(ctx, 'square', 650 * p, t, 0.18, env(ctx, out, t, 0.28, 0.001, 0.17), 140, 0.15);
        this.boom(t, 0.5, 0.18);
        break;
      case 'superHit':
        this.hit(t, 0.8, 1);
        this.boom(t, 1, 0.5);
        tone(ctx, 'sawtooth', 500, t, 0.35, env(ctx, out, t, 0.3, 0.001, 0.33), 60, 0.3);
        tone(ctx, 'sine', 2400, t, 0.2, env(ctx, out, t, 0.12, 0.001, 0.18), 600, 0.15);
        break;
      case 'projectileClash':
        this.metal(t, 1.3, 0.55);
        tone(ctx, 'sawtooth', 1200, t, 0.2, env(ctx, out, t, 0.18, 0.001, 0.19), 150, 0.18);
        break;
      case 'jump':
        tone(ctx, 'sine', 240 * p, t, 0.14, env(ctx, out, t, 0.14, 0.005, 0.13), 520 * p, 0.12);
        break;
      case 'knockdown':
        this.boom(t, 1, 0.4);
        tone(ctx, 'sine', 100, t, 0.45, env(ctx, out, t, 0.7, 0.002, 0.42), 32, 0.35);
        break;
      case 'ko': this.ko(t); break;
      case 'roundStart': this.jingle(t, [72, 76, 79, 84], 0.07, 0.4, 'square'); break;
      case 'roundEnd': this.jingle(t, [79, 76, 72, 67], 0.09, 0.45, 'triangle'); break;
      case 'menuMove':
        tone(ctx, 'square', 880, t, 0.05, env(ctx, out, t, 0.1, 0.001, 0.045));
        break;
      case 'menuSelect':
        tone(ctx, 'square', 660, t, 0.05, env(ctx, out, t, 0.12, 0.001, 0.045));
        tone(ctx, 'square', 990, t + 0.06, 0.12, env(ctx, out, t + 0.06, 0.12, 0.001, 0.11));
        break;
    }
  }

  private hit(t: number, p: number, w: number): void {
    const { ctx, out } = this;
    const bp = filt(ctx, 'bandpass', 1500 * p, 0.8, env(ctx, out, t, 0.55 * w, 0.001, 0.05 + 0.1 * w));
    noiseBurst(ctx, this.noise, t, 0.05 + 0.1 * w, bp);
    tone(ctx, 'sine', (120 + 40 * (1 - w)) * p, t, 0.25, env(ctx, out, t, 0.8 * w, 0.001, 0.1 + 0.15 * w), 38, 0.1);
    tone(ctx, 'square', 210 * p, t, 0.1, env(ctx, out, t, 0.2 * w, 0.001, 0.08), 70, 0.08);
  }

  private boom(t: number, w: number, d: number): void {
    const { ctx, out } = this;
    const lp = filt(ctx, 'lowpass', 900, 0.7, env(ctx, out, t, 0.6 * w, 0.002, d));
    noiseBurst(ctx, this.noise, t, d, lp);
    tone(ctx, 'sine', 90, t, d, env(ctx, out, t, 0.7 * w, 0.002, d), 30, d * 0.8);
  }

  private swish(t: number, f0: number, f1: number, dur: number, peak: number, p: number): void {
    const { ctx, out } = this;
    const bp = filt(ctx, 'bandpass', f0 * p, 1.4, env(ctx, out, t, peak, dur * 0.4, dur * 0.6));
    bp.frequency.exponentialRampToValueAtTime(f1 * p, t + dur);
    noiseBurst(ctx, this.noise, t, dur, bp);
  }

  /** Impacto metálico: parciais inarmônicos + brilho de ruído. */
  private metal(t: number, k: number, v: number): void {
    const { ctx, out } = this;
    const g = env(ctx, out, t, 0.16 * v, 0.001, 0.14);
    for (const f of [820, 1230, 1790, 2430, 3100]) tone(ctx, 'square', f * k, t, 0.15, g);
    const hp = filt(ctx, 'highpass', 4000, 0.8, env(ctx, out, t, 0.3 * v, 0.001, 0.05));
    noiseBurst(ctx, this.noise, t, 0.06, hp);
    tone(ctx, 'sine', 140, t, 0.1, env(ctx, out, t, 0.35 * v, 0.001, 0.08), 80, 0.08);
  }

  /** Impacto forte + descida de pitch com ecos. */
  private ko(t: number): void {
    const { ctx, out } = this;
    this.hit(t, 0.8, 1);
    this.boom(t, 1, 0.7);
    for (let i = 0; i < 3; i++) {
      const s = t + i * 0.16;
      const a = 0.4 / (i + 1);
      tone(ctx, 'sawtooth', 420, s, 0.9, env(ctx, out, s, a, 0.005, 0.85), 45, 0.85);
      tone(ctx, 'square', 210, s, 0.9, env(ctx, out, s, a * 0.5, 0.005, 0.85), 30, 0.85);
    }
  }

  private jingle(t: number, notes: readonly number[], gap: number, last: number, type: OscillatorType): void {
    const { ctx, out } = this;
    notes.forEach((m, i) => {
      const s = t + i * gap;
      const d = i === notes.length - 1 ? last : gap * 1.2;
      tone(ctx, type, mtof(m), s, d, env(ctx, out, s, 0.2, 0.004, d));
      if (i === notes.length - 1) tone(ctx, type, mtof(m - 12), s, d, env(ctx, out, s, 0.15, 0.004, d));
    });
  }
}
