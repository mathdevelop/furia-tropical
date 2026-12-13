import type { AudioEngine, SfxId } from '../types/game';
import { createNoise, Instruments } from './instruments';
import { Scheduler } from './scheduler';
import { Sfx } from './sfx';
import { TRACKS } from './tracks';

const MUSIC_LEVEL = 0.32;
const MUSIC_PAUSED = 0.08;
const SFX_LEVEL = 0.9;
const FADE_TAU = 0.1; // ~0,4 s até silêncio
const UNLOCK_EVENTS = ['keydown', 'pointerdown'] as const;

interface Graph {
  ctx: AudioContext;
  master: GainNode;
  musicBus: GainNode;
  noise: AudioBuffer;
  sfx: Sfx;
  sched: Scheduler;
}

/** Motor Web Audio: AudioContext só nasce no primeiro gesto; música/SFX antes disso ficam pendentes/ignorados. */
export class WebAudioEngine implements AudioEngine {
  private g: Graph | null = null;
  private volume = 0.8;
  private muted = false;
  private paused = false;
  private wanted: string | null = null;
  private playing: string | null = null;
  private trackGain: GainNode | null = null;
  private unlocked = false;
  private readonly onGesture = (): void => { void this.init(); };

  constructor(private readonly target: Window = window) {
    for (const e of UNLOCK_EVENTS) target.addEventListener(e, this.onGesture);
  }

  async init(): Promise<void> {
    if (this.unlocked) return;
    try {
      this.g ??= this.build();
      if (this.g.ctx.state !== 'running') await this.g.ctx.resume();
    } catch {
      return;
    }
    if (this.g.ctx.state !== 'running') return;
    this.unlocked = true;
    for (const e of UNLOCK_EVENTS) this.target.removeEventListener(e, this.onGesture);
    if (this.wanted) this.startTrack(this.wanted);
  }

  playSfx(id: SfxId): void {
    if (!this.ready() || this.muted) return;
    this.g?.sfx.play(id);
  }

  playMusic(stageId: string): void {
    this.wanted = stageId;
    if (this.ready() && this.playing !== stageId) this.startTrack(stageId);
  }

  stopMusic(): void {
    this.wanted = null;
    if (!this.g) return;
    this.fadeOutCurrent();
    this.g.sched.stop();
    this.playing = null;
  }

  setVolume(v: number): void {
    this.volume = Math.min(1, Math.max(0, v));
    this.applyMaster();
  }

  mute(m: boolean): void {
    this.muted = m;
    this.applyMaster();
  }

  setPaused(p: boolean): void {
    this.paused = p;
    if (!this.g) return;
    const { ctx, musicBus } = this.g;
    musicBus.gain.setTargetAtTime(p ? MUSIC_PAUSED : MUSIC_LEVEL, ctx.currentTime, 0.05);
  }

  private ready(): boolean {
    return this.unlocked && this.g !== null && this.g.ctx.state === 'running';
  }

  private build(): Graph {
    const ctx = new AudioContext({ latencyHint: 'interactive' });
    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : this.volume;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 12;
    comp.ratio.value = 3;
    comp.attack.value = 0.005;
    comp.release.value = 0.15;
    master.connect(comp).connect(ctx.destination);
    const musicBus = ctx.createGain();
    musicBus.gain.value = this.paused ? MUSIC_PAUSED : MUSIC_LEVEL;
    musicBus.connect(master);
    const sfxBus = ctx.createGain();
    sfxBus.gain.value = SFX_LEVEL;
    sfxBus.connect(master);
    const noise = createNoise(ctx);
    return { ctx, master, musicBus, noise, sfx: new Sfx(ctx, sfxBus, noise), sched: new Scheduler(ctx) };
  }

  private applyMaster(): void {
    if (!this.g) return;
    this.g.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.g.ctx.currentTime, 0.015);
  }

  private fadeOutCurrent(): void {
    const old = this.trackGain;
    if (!old || !this.g) return;
    old.gain.cancelScheduledValues(this.g.ctx.currentTime);
    old.gain.setTargetAtTime(0, this.g.ctx.currentTime, FADE_TAU);
    setTimeout(() => old.disconnect(), 1500);
    this.trackGain = null;
  }

  /** Crossfade: a nova trilha entra no próximo passo do sequenciador (sem cliques). */
  private startTrack(id: string): void {
    const g = this.g;
    const def = TRACKS[id];
    if (!g || !def) return;
    const now = g.ctx.currentTime;
    const at = Math.max(now + 0.03, g.sched.running ? g.sched.nextTime : 0);
    this.fadeOutCurrent();
    const tg = g.ctx.createGain();
    tg.gain.setValueAtTime(0, now);
    tg.gain.setValueAtTime(0, at);
    tg.gain.linearRampToValueAtTime(1, at + 0.3);
    tg.connect(g.musicBus);
    this.trackGain = tg;
    this.playing = id;
    g.sched.start(def, new Instruments(g.ctx, tg, g.noise), at);
  }
}
