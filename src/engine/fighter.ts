import type {
  Facing, Fighter, FighterContext, FighterState, HitProps, InputFrame, MoveData, PlayerId,
} from '../types/game';
import {
  JUMP_VX, JUMP_VY, LIE_FRAMES, MAX_HP, MAX_METER, TRAIL_DELAY, WAKE_INVULN, WALK_BACK, WALK_FWD,
} from './constants';
import { clearBuffer, captureInput, takeBuffered } from './actionBuffer';
import { isThreat } from './guard';
import { clearDirs, matchFireball } from './inputBuffer';
import { MOVES, pickMove } from './moves';

export const flip = (d: Facing): Facing => (d === 1 ? -1 : 1);

export function createFighter(id: PlayerId, name: string, color: string, skin: string): Fighter {
  return {
    id, name, color, skin, x: 0, y: 0, vx: 0, vy: 0, facing: id === 0 ? 1 : -1,
    grounded: true, crouching: false, holdBack: false, state: 'IDLE', stateFrame: 0, stun: 0, invuln: 0,
    move: null, moveFrame: 0, hitConnected: false, airAttackUsed: false, superCast: false,
    hp: MAX_HP, hpTrail: MAX_HP, trailDelay: 0, meter: 0, dirHistory: [],
    buffered: null, bufferAge: 0,
  };
}

export function resetFighter(f: Fighter, x: number, floorY: number, facing: Facing, resetMeter: boolean): void {
  Object.assign(f, {
    x, y: floorY, vx: 0, vy: 0, facing, grounded: true, crouching: false, holdBack: false,
    state: 'IDLE', stateFrame: 0, stun: 0, invuln: 0, move: null, moveFrame: 0, hitConnected: false,
    airAttackUsed: false, superCast: false, hp: MAX_HP, hpTrail: MAX_HP, trailDelay: 0,
  });
  if (resetMeter) f.meter = 0;
  clearDirs(f.dirHistory);
  clearBuffer(f);
}

function setState(f: Fighter, s: FighterState): void {
  if (f.state !== s) {
    f.state = s;
    f.stateFrame = 0;
  }
}

export const isInvulnerable = (f: Fighter): boolean => f.state === 'KNOCKDOWN' || f.invuln > 0;

export const isGroundActionable = (f: Fighter): boolean =>
  f.state === 'IDLE' || f.state === 'WALK' || f.state === 'CROUCH' || (f.state === 'BLOCK' && f.stun <= 0);

export function addMeter(f: Fighter, v: number): void {
  f.meter = Math.min(MAX_METER, f.meter + v);
}

export function dealDamage(f: Fighter, amount: number, lethal: boolean): void {
  f.hp = Math.max(lethal ? 0 : 1, f.hp - amount);
  f.trailDelay = TRAIL_DELAY;
}

/** Aplica o estado de acerto (HITSTUN ou KNOCKDOWN). `dir` = sentido do knockback. */
export function takeHit(f: Fighter, p: HitProps, dir: Facing): void {
  f.move = null;
  f.hitConnected = false;
  f.superCast = false;
  f.facing = flip(dir);
  f.holdBack = false;
  clearBuffer(f);
  if (p.knockdown || !f.grounded || f.hp <= 0) {
    setState(f, 'KNOCKDOWN');
    f.grounded = false;
    f.crouching = false;
    f.vy = -9;
    f.vx = dir * Math.max(2, p.knockback * 0.5);
    f.stun = -1;
  } else {
    setState(f, 'HITSTUN');
    f.stun = p.hitstun;
    f.vx = dir * p.knockback;
  }
}

export function takeBlock(f: Fighter, p: HitProps, dir: Facing): void {
  f.move = null;
  f.facing = flip(dir);
  setState(f, 'BLOCK');
  f.stun = p.blockstun;
  f.vx = dir * p.pushback;
}

function faceOpponent(f: Fighter, opp: Fighter): void {
  const d = opp.x - f.x;
  if (Math.abs(d) > 2) f.facing = d > 0 ? 1 : -1;
}

function startMove(f: Fighter, m: MoveData): void {
  f.move = m;
  f.moveFrame = 0;
  f.hitConnected = false;
  if (!m.air) {
    f.vx = 0;
    f.crouching = m.crouch;
  }
  setState(f, m.state);
}

function endMove(f: Fighter): void {
  f.move = null;
  f.superCast = false;
  if (!f.grounded) setState(f, 'JUMP');
  else setState(f, f.crouching ? 'CROUCH' : 'IDLE');
}

/** Postura de guarda sem blockstun (stun = 0): parado, vx = 0. Blockstun real vem de takeBlock. */
function enterGuard(f: Fighter): void {
  setState(f, 'BLOCK');
  f.stun = 0;
  f.vx = 0;
}

function groundLogic(f: Fighter, inp: InputFrame, rel: number, ctx: FighterContext): void {
  if (f.state === 'BLOCK' && f.stun > 0) {
    f.stun--;
    f.holdBack = rel < 0 || inp.guard;
    return;
  }
  faceOpponent(f, ctx.opponent);
  f.crouching = inp.down;
  f.holdBack = rel < 0 || inp.guard;

  // Botão de guarda: parado em BLOCK, bloqueia de qualquer lado; ataques e pulo são ignorados.
  if (inp.guard) {
    clearBuffer(f);
    enterGuard(f);
    return;
  }
  if (inp.up) {
    f.vy = JUMP_VY;
    f.vx = f.facing * rel * JUMP_VX;
    f.grounded = false;
    f.crouching = false;
    f.airAttackUsed = false;
    setState(f, 'JUMP');
    ctx.sfx('jump');
    return;
  }
  const b = takeBuffered(f);
  if (b) {
    const canFire = (b === 'lp' || b === 'hp') && matchFireball(f.dirHistory) &&
      !ctx.projectiles.some((p) => p.owner === f.id);
    if (canFire) {
      clearDirs(f.dirHistory);
      f.superCast = f.meter >= MAX_METER; // barra cheia: versão SUPER consome tudo
      if (f.superCast) f.meter = 0;
      startMove(f, MOVES.fireball);
    } else {
      startMove(f, pickMove(b, f.crouching, false));
    }
    return;
  }
  // Guarda de proximidade: segurando trás com ameaça na zona, defende já (sem recuar até o impacto).
  if (rel < 0 && isThreat(f, ctx.opponent, ctx.projectiles)) {
    enterGuard(f);
    return;
  }
  if (inp.down) {
    setState(f, 'CROUCH');
    f.vx = 0;
  } else if (rel !== 0) {
    setState(f, 'WALK');
    f.vx = f.facing * (rel > 0 ? WALK_FWD : -WALK_BACK);
  } else {
    setState(f, 'IDLE');
    f.vx = 0;
  }
}

function airLogic(f: Fighter, ctx: FighterContext): void {
  if (f.grounded) {
    f.vx = 0;
    faceOpponent(f, ctx.opponent);
    setState(f, 'IDLE');
    return;
  }
  if (f.airAttackUsed) return;
  const b = takeBuffered(f);
  if (b) {
    f.airAttackUsed = true;
    startMove(f, pickMove(b, false, true));
  }
}

function attackLogic(f: Fighter, ctx: FighterContext): void {
  const m = f.move;
  if (!m) {
    setState(f, 'IDLE');
    return;
  }
  f.moveFrame++;
  if (m.air && f.grounded && f.moveFrame > 1) {
    endMove(f);
    f.vx = 0;
    return;
  }
  if (f.moveFrame === m.startup + 1) {
    if (m.projectile) {
      const data = f.superCast && m.superProjectile ? m.superProjectile : m.projectile;
      ctx.spawnProjectile(f, data);
      ctx.sfx(data.isSuper ? 'superCast' : 'special');
    } else {
      ctx.sfx(m.heavy ? 'whiffHeavy' : 'whiff');
    }
  }
  if (f.moveFrame >= m.startup + m.active + m.recovery) endMove(f);
}

function knockdownLogic(f: Fighter, ctx: FighterContext): void {
  if (!f.grounded) return;
  if (f.stun < 0) {
    f.stun = LIE_FRAMES;
    ctx.sfx('knockdown');
    return;
  }
  if (f.hp <= 0) {
    f.stun = 1; // derrotado: permanece caído
    return;
  }
  if (--f.stun <= 0) {
    setState(f, 'IDLE');
    f.invuln = WAKE_INVULN;
  }
}

/** Um passo de lógica do lutador (chamar só fora de hitstop). */
export function updateFighter(f: Fighter, inp: InputFrame, ctx: FighterContext): void {
  f.stateFrame++;
  captureInput(f, inp);
  if (f.invuln > 0) f.invuln--;
  const rel = ((inp.right ? 1 : 0) - (inp.left ? 1 : 0)) * f.facing;

  switch (f.state) {
    case 'IDLE':
    case 'WALK':
    case 'CROUCH':
    case 'BLOCK':
      groundLogic(f, inp, rel, ctx);
      break;
    case 'JUMP':
      airLogic(f, ctx);
      break;
    case 'ATTACK_LIGHT':
    case 'ATTACK_HEAVY':
    case 'SPECIAL':
      attackLogic(f, ctx);
      break;
    case 'HITSTUN':
      if (--f.stun <= 0) setState(f, 'IDLE');
      break;
    case 'KNOCKDOWN':
      knockdownLogic(f, ctx);
      break;
  }

  // barra amarela: espera e desce suavemente até a vida atual
  if (f.hpTrail > f.hp) {
    if (f.trailDelay > 0) f.trailDelay--;
    else f.hpTrail = Math.max(f.hp, f.hpTrail - MAX_HP / 200);
  } else {
    f.hpTrail = f.hp;
  }
}
