import type { Button, Fighter, InputFrame, Projectile } from '../types/game';
import { emptyInput } from './input';
import { isGroundActionable } from './fighter';
import { incomingProjectile, isThreat } from './guard';
import { createRng } from './rng';

export interface AIConfig {
  reaction: number;            // frames de atraso até reagir a uma ameaça
  blockChance: number;         // prob. de defender cada ameaça
  aggression: number;          // prob. de atacar quando no alcance
  fireballChance: number;      // prob. de soltar projétil à distância
  jumpProjectileChance: number; // prob. de pular projétil (quando não bloqueia)
  thinkInterval: number;       // frames mínimos entre decisões (+0..9 aleatórios)
  heavyRest: number;           // respiro extra (frames) após um golpe pesado
}

/**
 * Valores (antes -> depois):
 * easy:   reaction 24->30, block 0.35->0.30, aggr 0.35->0.30, fireball 0.20->0.15, jumpProj 0.10->0.08, think 40->48, heavyRest 36
 * normal: reaction 14->18, block 0.60->0.55, aggr 0.55->0.50, fireball 0.30->0.25, jumpProj 0.30->0.25, think 26->30, heavyRest 22
 * hard:   reaction  6->9,  block 0.85->0.80, aggr 0.75->0.75, fireball 0.40->0.40, jumpProj 0.50->0.45, think 14->16, heavyRest 8
 * A CPU nunca golpeia pesado duas vezes seguidas e sempre espera heavyRest após um pesado.
 */
export const AI_LEVELS = {
  easy: { reaction: 30, blockChance: 0.3, aggression: 0.3, fireballChance: 0.15, jumpProjectileChance: 0.08, thinkInterval: 48, heavyRest: 36 },
  normal: { reaction: 18, blockChance: 0.55, aggression: 0.5, fireballChance: 0.25, jumpProjectileChance: 0.25, thinkInterval: 30, heavyRest: 22 },
  hard: { reaction: 9, blockChance: 0.8, aggression: 0.75, fireballChance: 0.4, jumpProjectileChance: 0.45, thinkInterval: 16, heavyRest: 8 },
} as const satisfies Record<string, AIConfig>;

export type CpuLevel = keyof typeof AI_LEVELS;
/** Ordem do seletor do menu (tecla X). */
export const CPU_LEVELS: readonly CpuLevel[] = ['easy', 'normal', 'hard'];

interface ScriptFrame { u?: boolean; d?: boolean; f?: boolean; b?: boolean; btn?: Button }
type Intent = 'idle' | 'approach' | 'retreat' | 'guard';
const BUTTONS: readonly Button[] = ['lp', 'hp', 'lk', 'hk'];

export class CpuController {
  private rng: () => number;
  private script: ScriptFrame[] = [];
  private intent: Intent = 'idle';
  private intentLeft = 0;
  private cooldown = 0;
  private threatFrames = 0;
  private blockDecision: boolean | null = null;
  private blockHold = 0;
  private dodgeRolled = false;
  private lastHeavy = false;

  constructor(private cfg: AIConfig = AI_LEVELS.normal, private readonly seed = 20240607) {
    this.rng = createRng(seed);
  }

  setConfig(cfg: AIConfig): void {
    this.cfg = cfg;
  }

  reset(): void {
    this.rng = createRng(this.seed);
    this.script = [];
    this.intent = 'idle';
    this.intentLeft = this.cooldown = this.threatFrames = this.blockHold = 0;
    this.blockDecision = null;
    this.dodgeRolled = false;
    this.lastHeavy = false;
  }

  think(self: Fighter, opp: Fighter, projs: readonly Projectile[]): InputFrame {
    const inp = emptyInput();
    if (self.state === 'BLOCK' && self.stun > 0) {
      this.back(inp, self);
      inp.down = self.crouching;
      return inp;
    }
    if (!isGroundActionable(self)) {
      this.script = [];
      if (self.state === 'JUMP' && !self.airAttackUsed && Math.abs(opp.x - self.x) < 120 && this.rng() < 0.12) {
        this.press(inp, this.rng() < 0.5 ? 'lk' : 'hk');
      }
      return inp;
    }

    // Defesa
    const threat = isThreat(self, opp, projs);
    this.threatFrames = threat ? this.threatFrames + 1 : 0;
    if (!threat) {
      this.blockDecision = null;
      this.dodgeRolled = false;
    } else if (this.threatFrames >= this.cfg.reaction) {
      if (this.blockDecision === null) this.blockDecision = this.rng() < this.cfg.blockChance;
      if (this.blockDecision) this.blockHold = 10;
      else if (!this.dodgeRolled) {
        this.dodgeRolled = true;
        if (incomingProjectile(self, projs) && this.rng() < this.cfg.jumpProjectileChance) {
          this.script = [{ u: true }];
        }
      }
    }
    if (this.blockHold > 0) {
      this.blockHold--;
      this.back(inp, self);
      inp.down = opp.move?.low === true;
      return inp;
    }

    if (this.script.length > 0) {
      this.apply(inp, self, this.script.shift() as ScriptFrame);
      return inp;
    }

    // Intenção atual / nova decisão
    const dist = Math.abs(opp.x - self.x);
    if (this.cooldown > 0) this.cooldown--;
    if (this.intentLeft > 0) {
      this.intentLeft--;
      if (this.intent === 'approach') {
        this.fwd(inp, self);
        if (dist < 120) this.intentLeft = 0;
      } else if (this.intent === 'retreat' || this.intent === 'guard') {
        this.back(inp, self); // com ameaça por perto, a guarda de proximidade assume (sem recuar)
      }
      if (this.intentLeft > 0) return inp;
    }
    if (this.cooldown === 0) this.decide(self, projs, dist);
    return inp;
  }

  private decide(self: Fighter, projs: readonly Projectile[], dist: number): void {
    const c = this.cfg;
    const r = this.rng();
    const ownProj = projs.some((p) => p.owner === self.id);
    this.cooldown = c.thinkInterval + Math.floor(this.rng() * 10);
    if (dist > 380) {
      if (!ownProj && r < c.fireballChance) this.script = this.fireball();
      else this.setIntent('approach', 20 + Math.floor(this.rng() * 30));
    } else if (dist > 150) {
      if (r < 0.03 + 0.12 * c.aggression) this.script = [{ u: true, f: true }]; // salto de ataque
      else if (!ownProj && r < c.fireballChance * 0.3) this.script = this.fireball();
      else this.setIntent(r < 0.8 ? 'approach' : 'idle', 15 + Math.floor(this.rng() * 20));
    } else if (r < c.aggression) {
      let btn = BUTTONS[Math.floor(this.rng() * BUTTONS.length)];
      const heavy = btn === 'hp' || btn === 'hk';
      if (heavy && this.lastHeavy) btn = btn === 'hp' ? 'lp' : 'lk'; // sem pesado em sequência
      this.lastHeavy = btn === 'hp' || btn === 'hk';
      if (this.lastHeavy) this.cooldown += c.heavyRest;
      this.script = [{ btn, d: this.rng() < 0.3 }];
    } else if (r < c.aggression + 0.2) {
      this.setIntent('retreat', 12 + Math.floor(this.rng() * 16));
    } else if (r < c.aggression + 0.2 + c.blockChance * 0.2) {
      this.setIntent('guard', 14 + Math.floor(this.rng() * 14)); // postura defensiva
    } else {
      this.setIntent('idle', 8);
    }
  }

  private fireball(): ScriptFrame[] {
    const btn: Button = this.rng() < 0.5 ? 'lp' : 'hp';
    return [{ d: true }, { d: true }, { d: true }, { d: true, f: true }, { d: true, f: true }, { f: true }, { f: true, btn }];
  }

  private setIntent(i: Intent, frames: number): void {
    this.intent = i;
    this.intentLeft = frames;
  }

  private apply(inp: InputFrame, self: Fighter, s: ScriptFrame): void {
    if (s.u) inp.up = true;
    if (s.d) inp.down = true;
    if (s.f) this.fwd(inp, self);
    if (s.b) this.back(inp, self);
    if (s.btn) this.press(inp, s.btn);
  }

  private press(inp: InputFrame, b: Button): void {
    inp[b] = true;
    inp.pressed[b] = true;
  }

  private fwd(inp: InputFrame, self: Fighter): void {
    if (self.facing === 1) inp.right = true;
    else inp.left = true;
  }

  private back(inp: InputFrame, self: Fighter): void {
    if (self.facing === 1) inp.left = true;
    else inp.right = true;
  }
}
