import type {
  AudioEngine, Camera, Fighter, FighterContext, MatchState, Projectile, Stage, Winner,
} from '../types/game';
import { AI_LEVELS, CPU_LEVELS, CpuController, type CpuLevel } from './ai';
import { addShake, createCamera, updateCamera } from './camera';
import { stepCombat, type CombatFx } from './combat';
import { ARENA_W, ROUND_SECONDS, STEP, WINS_NEEDED } from './constants';
import { createFighter, resetFighter, updateFighter } from './fighter';
import { captureInput } from './actionBuffer';
import { emptyInput, type Input } from './input';
import { pushDir, relativeDir } from './inputBuffer';
import { integrateFighter, resolveBodies } from './physics';
import { emitDust, updateEffects, type Effect } from '../render/effects';

const INTRO_FRAMES = 100;
const KO_BANNER = 100;
const ROUND_END_FRAMES = 200;

export interface Announcement { text: string; sub?: string; age: number }

/** Orquestra partida: rounds, timer, hitstop, entradas e passo de simulação fixo. */
export class Game {
  readonly state: MatchState = {
    screen: 'MENU', phase: 'INTRO', phaseFrame: 0, frame: 0, round: 1, timer: ROUND_SECONDS * 60,
    wins: [0, 0], paused: false, hitstop: 0, p2Cpu: true, debug: false, showGuide: false,
    menuIndex: 0, stageIndex: 0, result: null, roundWinner: null, matchWinner: null,
  };
  readonly fighters: [Fighter, Fighter] = [
    createFighter(0, 'P1', '#e8503a', '#e0ac86'),
    createFighter(1, 'P2', '#2f86e0', '#8d5a3b'),
  ];
  readonly projectiles: Projectile[] = [];
  readonly effects: Effect[] = [];
  readonly camera: Camera = createCamera();
  readonly cpu = new CpuController();
  private readonly fx: CombatFx;

  get stage(): Stage { return this.stages[this.state.stageIndex]; }

  /** Mute global (tecla M) e contador de destaque do indicador (frames). */
  muted = false;
  muteFlash = 0;
  /** Dificuldade da CPU escolhida no menu (tecla X), salva no localStorage. */
  cpuLevel: CpuLevel = 'normal';

  setCpuLevel(level: CpuLevel): void {
    this.cpuLevel = level;
    this.cpu.setConfig(AI_LEVELS[level]);
    try { localStorage.setItem('furia.cpuLevel', level); } catch { /* sem storage */ }
  }

  /** Troca de cenário (circular); a trilha do novo cenário entra com crossfade. */
  setStage(index: number): void {
    const n = this.stages.length;
    this.state.stageIndex = ((index % n) + n) % n;
    this.audio.playMusic(this.stage.id);
  }
  private readonly ctxs: [FighterContext, FighterContext];

  constructor(
    readonly stages: readonly Stage[],
    private readonly audio: AudioEngine,
    private readonly input: Input,
  ) {
    this.fx = {
      sfx: (id) => this.audio.playSfx(id),
      hitstop: (n) => { this.state.hitstop = Math.max(this.state.hitstop, n); },
      shake: (a) => addShake(this.camera, a),
      spark: (x, y, kind) => { this.effects.push({ x, y, age: 0, kind }); },
      impact: (strength, x) => { this.stage.onImpact?.(strength, x); },
    };
    const make = (opponent: Fighter): FighterContext => ({
      opponent,
      projectiles: this.projectiles,
      sfx: this.fx.sfx,
      spawnProjectile: (owner, data) => {
        this.projectiles.push({
          owner: owner.id, x: owner.x + owner.facing * data.spawnX, y: owner.y + data.spawnY,
          vx: owner.facing * data.speed, w: data.w, h: data.h, age: 0, data,
        });
      },
    });
    this.ctxs = [make(this.fighters[1]), make(this.fighters[0])];
    try { this.muted = localStorage.getItem('furia.muted') === '1'; } catch { /* sem storage */ }
    this.audio.mute(this.muted);
    try {
      const lv = localStorage.getItem('furia.cpuLevel');
      if (lv && (CPU_LEVELS as readonly string[]).includes(lv)) this.setCpuLevel(lv as CpuLevel);
    } catch { /* sem storage */ }
    this.audio.playMusic(this.stage.id); // pendente até o primeiro gesto
  }

  /** Um passo fixo de 1/60 s. */
  update(): void {
    this.step();
    this.input.endStep();
  }

  announcement(): Announcement | null {
    const s = this.state;
    switch (s.phase) {
      case 'INTRO':
        return s.phaseFrame < 60 ? { text: `ROUND ${s.round}`, age: s.phaseFrame } : { text: 'LUTE!', age: s.phaseFrame - 60 };
      case 'ROUND_END':
        if (s.phaseFrame < KO_BANNER) return { text: s.result === 'KO' ? 'K.O.' : 'TEMPO!', age: s.phaseFrame };
        return { text: winnerText(s.roundWinner), age: s.phaseFrame - KO_BANNER };
      case 'MATCH_END':
        return { text: winnerText(s.matchWinner), sub: 'Enter para jogar de novo / Esc para menu', age: s.phaseFrame };
      default:
        return null;
    }
  }

  private step(): void {
    const s = this.state;
    const inp = this.input;
    s.frame++;
    if (this.muteFlash > 0) this.muteFlash--;
    if (inp.pressed('KeyM')) this.toggleMute();
    if (inp.pressed('F1') || inp.pressed('Backquote')) s.debug = !s.debug;
    if (inp.pressed('F2')) s.showGuide = !s.showGuide;
    if (inp.pressed('KeyC')) {
      s.p2Cpu = !s.p2Cpu;
      s.menuIndex = s.p2Cpu ? 0 : 1;
      this.cpu.reset();
    }
    if (s.screen === 'MENU') {
      this.stepMenu();
      return;
    }
    if (inp.pressed('Tab') || inp.pressed('F3')) this.setStage(s.stageIndex + 1);
    if (s.paused) {
      if (inp.pressed('Escape') || inp.pressed('Enter')) this.setPaused(false);
      else if (inp.pressed('KeyR')) this.startMatch(s.p2Cpu);
      else if (inp.pressed('KeyQ')) this.toMenu();
      return;
    }
    if (s.phase === 'MATCH_END') {
      if (inp.pressed('Enter') || inp.pressed('KeyR')) { this.startMatch(s.p2Cpu); return; }
      if (inp.pressed('Escape')) { this.toMenu(); return; }
    } else if (inp.pressed('Escape')) {
      this.setPaused(true);
      return;
    }
    this.stage.update(STEP);
    this.stepSim();
  }

  private stepMenu(): void {
    const s = this.state;
    const inp = this.input;
    this.stage.update(STEP); // anima o preview do menu
    if (inp.pressed('ArrowLeft') || inp.pressed('KeyA') || inp.pressed('Tab')) {
      this.setStage(s.stageIndex + (inp.pressed('Tab') ? 1 : -1));
      this.audio.playSfx('menuMove');
    }
    if (inp.pressed('ArrowRight') || inp.pressed('KeyD')) { this.setStage(s.stageIndex + 1); this.audio.playSfx('menuMove'); }
    if (inp.pressed('ArrowUp') || inp.pressed('ArrowDown') || inp.pressed('KeyW') || inp.pressed('KeyS')) {
      s.menuIndex = 1 - s.menuIndex;
      this.audio.playSfx('menuMove');
    }
    if (inp.pressed('KeyX')) {
      this.setCpuLevel(CPU_LEVELS[(CPU_LEVELS.indexOf(this.cpuLevel) + 1) % CPU_LEVELS.length]);
      this.audio.playSfx('menuMove');
    }
    if (inp.pressed('Digit1') || inp.pressed('Numpad1')) s.menuIndex = 0;
    else if (inp.pressed('Digit2') || inp.pressed('Numpad2')) s.menuIndex = 1;
    else if (!inp.pressed('Enter')) return;
    this.audio.playSfx('menuSelect');
    this.startMatch(s.menuIndex === 0);
  }

  private startMatch(cpu: boolean): void {
    const s = this.state;
    Promise.resolve(this.audio.init()).catch(() => undefined);
    s.screen = 'MATCH';
    s.p2Cpu = cpu;
    this.setPaused(false);
    s.wins = [0, 0];
    s.round = 1;
    s.matchWinner = null;
    for (const f of this.fighters) f.meter = 0;
    this.beginRound(true);
    this.audio.playMusic(this.stage.id);
  }

  private toMenu(): void {
    this.state.screen = 'MENU';
    this.setPaused(false);
    this.audio.playMusic(this.stage.id);
  }

  private setPaused(p: boolean): void {
    this.state.paused = p;
    this.audio.setPaused?.(p);
  }

  private toggleMute(): void {
    this.muted = !this.muted;
    this.muteFlash = 90;
    this.audio.mute(this.muted);
    try { localStorage.setItem('furia.muted', this.muted ? '1' : '0'); } catch { /* sem storage */ }
  }

  private beginRound(resetMeter: boolean): void {
    const s = this.state;
    const [a, b] = this.fighters;
    resetFighter(a, ARENA_W / 2 - 160, this.stage.floorY, 1, resetMeter);
    resetFighter(b, ARENA_W / 2 + 160, this.stage.floorY, -1, resetMeter);
    this.projectiles.length = 0;
    this.effects.length = 0;
    s.timer = ROUND_SECONDS * 60;
    s.phase = 'INTRO';
    s.phaseFrame = 0;
    s.hitstop = 0;
    s.result = null;
    s.roundWinner = null;
    this.cpu.reset();
    updateCamera(this.camera, a, b, this.stage.floorY, ARENA_W, s.frame, true);
  }

  private stepSim(): void {
    const s = this.state;
    const [a, b] = this.fighters;
    updateEffects(this.effects);

    if (s.hitstop > 0) {
      s.hitstop--; // hitstop: congela lutadores, projéteis e timer
      if (s.phase === 'FIGHT') { // mas continua capturando botões para o buffer
        captureInput(a, this.input.player(0));
        if (!s.p2Cpu) captureInput(b, this.input.player(1));
      }
    } else {
      const live = s.phase === 'FIGHT';
      const i0 = live ? this.input.player(0) : emptyInput();
      const i1 = !live ? emptyInput() : s.p2Cpu ? this.cpu.think(b, a, this.projectiles) : this.input.player(1);
      pushDir(a.dirHistory, relativeDir(i0, a.facing));
      pushDir(b.dirHistory, relativeDir(i1, b.facing));
      updateFighter(a, i0, this.ctxs[0]);
      updateFighter(b, i1, this.ctxs[1]);
      stepCombat(this.fighters, this.projectiles, this.fx, ARENA_W);
      integrateFighter(a, this.stage.floorY);
      integrateFighter(b, this.stage.floorY);
      resolveBodies(a, b, ARENA_W);
      emitDust(this.effects, this.fighters, s.frame);
      this.advancePhase();
    }
    updateCamera(this.camera, a, b, this.stage.floorY, ARENA_W, s.frame);
  }

  private advancePhase(): void {
    const s = this.state;
    s.phaseFrame++;
    switch (s.phase) {
      case 'INTRO':
        if (s.phaseFrame === 60) this.audio.playSfx('roundStart');
        if (s.phaseFrame >= INTRO_FRAMES) { s.phase = 'FIGHT'; s.phaseFrame = 0; }
        break;
      case 'FIGHT':
        if (s.timer > 0) s.timer--;
        this.checkRoundEnd();
        break;
      case 'ROUND_END':
        if (s.phaseFrame === KO_BANNER) this.audio.playSfx('roundEnd');
        if (s.phaseFrame >= ROUND_END_FRAMES) this.afterRound();
        break;
      case 'MATCH_END':
        break;
    }
  }

  /** K.O. ou tempo esgotado. Empate: ambos ganham 1 ponto de round. */
  private checkRoundEnd(): void {
    const s = this.state;
    const [a, b] = this.fighters;
    const ko = a.hp <= 0 || b.hp <= 0;
    if (!ko && s.timer > 0) return;
    s.result = ko ? 'KO' : 'TIME';
    s.roundWinner = a.hp === b.hp ? 'DRAW' : a.hp > b.hp ? 0 : 1;
    if (s.roundWinner === 'DRAW') { s.wins[0]++; s.wins[1]++; } else s.wins[s.roundWinner]++;
    s.phase = 'ROUND_END';
    s.phaseFrame = 0;
    this.audio.playSfx(ko ? 'ko' : 'roundEnd');
  }

  private afterRound(): void {
    const s = this.state;
    const [w0, w1] = s.wins;
    if (w0 >= WINS_NEEDED || w1 >= WINS_NEEDED) {
      s.phase = 'MATCH_END';
      s.phaseFrame = 0;
      s.matchWinner = w0 >= WINS_NEEDED && w1 >= WINS_NEEDED ? 'DRAW' : w0 > w1 ? 0 : 1;
    } else {
      s.round++;
      this.beginRound(false);
    }
  }
}

function winnerText(w: Winner): string {
  return w === 'DRAW' || w === null ? 'EMPATE' : `P${w + 1} VENCE`;
}
