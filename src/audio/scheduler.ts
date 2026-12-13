import type { Instruments } from './instruments';
import type { TrackDef } from './tracks/types';

const TICK_MS = 25;
const AHEAD = 0.12;
const AHEAD_HIDDEN = 1.2; // abas em segundo plano têm timers limitados a ~1 s

interface Run { track: TrackDef; inst: Instruments; step: number; next: number }

/** Sequenciador com lookahead: agenda 16ªs por `ctx.currentTime`, independente do rAF/hitstop. */
export class Scheduler {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private run: Run | null = null;

  constructor(private readonly ctx: AudioContext) {}

  /** Próximo tempo de passo ainda não agendado (para alinhar trocas de trilha). */
  get nextTime(): number {
    return this.run ? this.run.next : 0;
  }

  get running(): boolean {
    return this.run !== null;
  }

  start(track: TrackDef, inst: Instruments, at: number): void {
    this.run = { track, inst, step: 0, next: at };
    if (this.timer === null) this.tick();
  }

  stop(): void {
    this.run = null;
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
  }

  private readonly tick = (): void => {
    const r = this.run;
    if (!r) { this.timer = null; return; }
    const now = this.ctx.currentTime;
    if (r.next < now - 0.25) r.next = now + 0.05; // ressincroniza após travada longa
    const sd = 60 / r.track.bpm / 4;
    const horizon = now + (document.hidden ? AHEAD_HIDDEN : AHEAD);
    const total = r.track.bars * 16;
    while (r.next < horizon) {
      const i = r.step;
      const swing = i & 1 ? r.track.swing * sd : 0;
      r.track.play(Math.floor(i / 16), i % 16, r.next + swing, sd, r.inst);
      r.step = (i + 1) % total;
      r.next += sd;
    }
    this.timer = setTimeout(this.tick, TICK_MS);
  };
}
