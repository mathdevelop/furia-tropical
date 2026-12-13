/** Vozes sintetizadas reaproveitáveis (Web Audio pura). Tudo agendado por tempo absoluto `t`. */

export const mtof = (n: number): number => 440 * 2 ** ((n - 69) / 12);
const MIN = 0.0001;
let noiseOffset = 0;
let driveCurve: Float32Array<ArrayBuffer> | null = null;

/** Buffer de ruído branco único (2 s), reaproveitado por todas as vozes. */
export function createNoise(ctx: AudioContext): AudioBuffer {
  const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

/** Envelope percussivo: ataque linear curto e queda exponencial. */
export function env(ctx: AudioContext, out: AudioNode, t: number, peak: number, a: number, d: number): GainNode {
  const g = ctx.createGain();
  g.gain.setValueAtTime(MIN, t);
  g.gain.linearRampToValueAtTime(Math.max(peak, MIN), t + a);
  g.gain.exponentialRampToValueAtTime(MIN, t + a + d);
  g.connect(out);
  return g;
}

/** Envelope de nota sustentada: ataque, segura até `dur`, solta em `rel`. */
export function adsr(ctx: AudioContext, out: AudioNode, t: number, peak: number, a: number, dur: number, rel: number): GainNode {
  const g = ctx.createGain();
  const hold = Math.max(dur, a + 0.005);
  g.gain.setValueAtTime(MIN, t);
  g.gain.linearRampToValueAtTime(Math.max(peak, MIN), t + a);
  g.gain.setValueAtTime(Math.max(peak, MIN), t + hold);
  g.gain.exponentialRampToValueAtTime(MIN, t + hold + rel);
  g.connect(out);
  return g;
}

export function filt(ctx: AudioContext, type: BiquadFilterType, f: number, q: number, out: AudioNode): BiquadFilterNode {
  const b = ctx.createBiquadFilter();
  b.type = type;
  b.frequency.value = f;
  b.Q.value = q;
  b.connect(out);
  return b;
}

/** Oscilador com queda/subida de pitch opcional (f1 alcançado em `ramp`). */
export function tone(
  ctx: AudioContext, type: OscillatorType, f0: number, t: number, life: number,
  out: AudioNode, f1?: number, ramp = life,
): OscillatorNode {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== undefined) o.frequency.exponentialRampToValueAtTime(f1, t + ramp);
  o.connect(out);
  o.start(t);
  o.stop(t + life + 0.03);
  return o;
}

export function noiseBurst(ctx: AudioContext, buf: AudioBuffer, t: number, life: number, out: AudioNode): AudioBufferSourceNode {
  const s = ctx.createBufferSource();
  s.buffer = buf;
  s.loop = true;
  s.connect(out);
  noiseOffset = (noiseOffset + 0.37) % 1.6;
  s.start(t, noiseOffset);
  s.stop(t + life + 0.03);
  return s;
}

function distortion(): Float32Array<ArrayBuffer> {
  if (driveCurve) return driveCurve;
  const n = 1024;
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    c[i] = Math.tanh(x * 4.5);
  }
  driveCurve = c;
  return c;
}

export class Instruments {
  constructor(
    private readonly ctx: AudioContext,
    private readonly out: AudioNode,
    private readonly noise: AudioBuffer,
  ) {}

  kick(t: number, v = 1, deep = 1): void {
    const { ctx, out } = this;
    tone(ctx, 'sine', 155, t, 0.4, env(ctx, out, t, 0.95 * v, 0.002, 0.34 * deep), 40, 0.13);
    const hp = filt(ctx, 'highpass', 2500, 0.7, env(ctx, out, t, 0.25 * v, 0.001, 0.012));
    noiseBurst(ctx, this.noise, t, 0.02, hp);
  }

  snare(t: number, v = 1, pitch = 200): void {
    const { ctx, out } = this;
    const bp = filt(ctx, 'highpass', 1600, 0.7, env(ctx, out, t, 0.5 * v, 0.001, 0.15));
    noiseBurst(ctx, this.noise, t, 0.17, bp);
    tone(ctx, 'triangle', pitch, t, 0.1, env(ctx, out, t, 0.4 * v, 0.001, 0.08), pitch * 0.6);
  }

  clap(t: number, v = 1): void {
    const { ctx, out } = this;
    for (const o of [0, 0.011, 0.022]) {
      const bp = filt(ctx, 'bandpass', 1500, 1.2, env(ctx, out, t + o, 0.45 * v, 0.001, 0.02));
      noiseBurst(ctx, this.noise, t + o, 0.03, bp);
    }
    const tail = filt(ctx, 'bandpass', 1300, 1, env(ctx, out, t + 0.03, 0.3 * v, 0.002, 0.14));
    noiseBurst(ctx, this.noise, t + 0.03, 0.16, tail);
  }

  hat(t: number, open = false, v = 1): void {
    const { ctx, out } = this;
    const d = open ? 0.2 : 0.035;
    const hp = filt(ctx, 'highpass', 7200, 0.8, env(ctx, out, t, 0.22 * v, 0.001, d));
    noiseBurst(ctx, this.noise, t, d + 0.01, hp);
  }

  zabumba(t: number, v = 1): void {
    const { ctx, out } = this;
    const lp = filt(ctx, 'lowpass', 420, 0.8, env(ctx, out, t, 0.9 * v, 0.003, 0.2));
    tone(ctx, 'sine', 115, t, 0.24, lp, 62, 0.08);
  }

  bacalhau(t: number, v = 1): void {
    const { ctx, out } = this;
    tone(ctx, 'triangle', 420, t, 0.08, env(ctx, out, t, 0.45 * v, 0.001, 0.07), 300, 0.04);
    const bp = filt(ctx, 'bandpass', 2200, 1.5, env(ctx, out, t, 0.3 * v, 0.001, 0.04));
    noiseBurst(ctx, this.noise, t, 0.06, bp);
  }

  triangle(t: number, open: boolean, v = 1): void {
    const { ctx, out } = this;
    const d = open ? 0.32 : 0.05;
    const g = env(ctx, out, t, 0.16 * v, 0.001, d);
    const bp = filt(ctx, 'bandpass', 6500, 6, g);
    noiseBurst(ctx, this.noise, t, d + 0.01, bp);
    for (const f of [3300, 5120, 7340]) tone(ctx, 'sine', f, t, d + 0.01, g);
  }

  bass(t: number, f: number, dur: number, v = 1, type: OscillatorType = 'square', cutoff = 520): void {
    const { ctx, out } = this;
    const lp = filt(ctx, 'lowpass', cutoff, 1.2, adsr(ctx, out, t, 0.5 * v, 0.004, dur, 0.04));
    lp.frequency.setValueAtTime(cutoff * 2.2, t);
    lp.frequency.exponentialRampToValueAtTime(cutoff, t + 0.09);
    tone(ctx, type, f, t, dur + 0.06, lp);
    tone(ctx, 'sine', f, t, dur + 0.06, adsr(ctx, out, t, 0.3 * v, 0.004, dur, 0.04));
  }

  lead(t: number, f: number, dur: number, v = 1, type: OscillatorType = 'square'): void {
    const { ctx, out } = this;
    const g = adsr(ctx, out, t, 0.2 * v, 0.004, dur * 0.85, 0.05);
    tone(ctx, type, f, t, dur + 0.06, g);
    tone(ctx, type, f * 1.004, t, dur + 0.06, g);
  }

  guitar(t: number, f: number, dur: number, v = 1, cutoff = 2600): void {
    const { ctx, out } = this;
    const lp = filt(ctx, 'lowpass', cutoff, 0.8, adsr(ctx, out, t, 0.2 * v, 0.003, dur, 0.05));
    const ws = ctx.createWaveShaper();
    ws.curve = distortion();
    ws.oversample = '2x';
    ws.connect(lp);
    const pre = ctx.createGain();
    pre.gain.value = 0.5;
    pre.connect(ws);
    tone(ctx, 'sawtooth', f, t, dur + 0.08, pre);
    const o2 = tone(ctx, 'sawtooth', f * 1.006, t, dur + 0.08, pre);
    o2.detune.value = 3;
  }

  chord(t: number, notes: readonly number[], dur: number, v = 1, cutoff = 900, type: OscillatorType = 'sawtooth'): void {
    const { ctx, out } = this;
    const lp = filt(ctx, 'lowpass', cutoff, 0.7, adsr(ctx, out, t, 0.13 * v, 0.02, dur, 0.12));
    for (const n of notes) tone(ctx, type, mtof(n), t, dur + 0.16, lp);
  }

  accordion(t: number, f: number, dur: number, v = 1): void {
    const { ctx, out } = this;
    const lp = filt(ctx, 'lowpass', 3200, 0.6, adsr(ctx, out, t, 0.17 * v, 0.025, dur, 0.06));
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 5.6;
    const depth = ctx.createGain();
    depth.gain.value = 7; // cents
    lfo.connect(depth);
    lfo.start(t);
    lfo.stop(t + dur + 0.1);
    for (const det of [-7, 7]) {
      const o = tone(ctx, 'sawtooth', f, t, dur + 0.09, lp);
      o.detune.value = det;
      depth.connect(o.detune);
    }
    tone(ctx, 'square', f / 2, t, dur + 0.09, adsr(ctx, out, t, 0.05 * v, 0.025, dur, 0.06));
  }
}
