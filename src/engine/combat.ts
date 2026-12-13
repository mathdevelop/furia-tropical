import type { Facing, Fighter, HitProps, MoveData, Projectile, Rect, SfxId } from '../types/game';
import { WALL_MARGIN } from './constants';
import { findHit, getActiveHitbox, getHurtboxes, projectileRect, rectsOverlap } from './collision';
import { addMeter, dealDamage, isInvulnerable, takeBlock, takeHit } from './fighter';

export type SparkKind = 'hit' | 'heavy' | 'block';

/** Efeitos colaterais do combate (áudio, hitstop, shake, faíscas). */
export interface CombatFx {
  sfx(id: SfxId): void;
  hitstop(frames: number): void;
  shake(amount: number): void;
  spark(x: number, y: number, kind: SparkKind): void;
  impact(strength: number, x: number): void;
}

export function canBlock(d: Fighter, p: HitProps): boolean {
  const ok = d.state === 'IDLE' || d.state === 'WALK' || d.state === 'CROUCH' || d.state === 'BLOCK';
  return ok && d.grounded && d.holdBack && (!p.low || d.crouching);
}

function cornered(def: Fighter, dir: Facing, arenaW: number): boolean {
  return (dir < 0 && def.x <= WALL_MARGIN + 4) || (dir > 0 && def.x >= arenaW - WALL_MARGIN - 4);
}

function resolve(
  att: Fighter, def: Fighter, p: HitProps, dir: Facing, at: Rect,
  isProj: boolean, fx: CombatFx, arenaW: number,
): void {
  const x = at.x + at.w / 2;
  const y = at.y + at.h / 2;
  const wall = !isProj && cornered(def, dir, arenaW);
  if (canBlock(def, p)) {
    dealDamage(def, p.chip, false); // chip nunca mata
    takeBlock(def, p, dir);
    addMeter(att, 3);
    addMeter(def, 4);
    fx.sfx('block');
    fx.spark(x, y, 'block');
    fx.shake(1.5);
    fx.impact(0.12, x);
    if (wall) att.vx = -dir * p.pushback * 0.9;
  } else {
    dealDamage(def, p.damage, true);
    takeHit(def, p, dir);
    addMeter(att, p.damage * 0.2);
    addMeter(def, p.damage * 0.15);
    fx.sfx(isProj ? ('isSuper' in p && p.isSuper ? 'superHit' : 'projectileHit') : p.heavy ? 'hitHeavy' : 'hitLight');
    fx.spark(x, y, p.heavy ? 'heavy' : 'hit');
    fx.shake(Math.min(14, 1.5 + p.damage * 0.09));
    fx.impact(Math.min(1, Math.max(0.2, p.damage / 190)), x);
    if (wall) att.vx = -dir * p.knockback * 0.8;
  }
  fx.hitstop(p.hitstop);
}

interface PendingHit { att: Fighter; def: Fighter; move: MoveData; box: Rect }

/** Golpes corpo a corpo, projéteis (movimento, anulação mútua) e acertos. */
export function stepCombat(
  fighters: readonly [Fighter, Fighter], projs: Projectile[], fx: CombatFx, arenaW: number,
): void {
  // 1. Coleta todos os acertos antes de aplicar (permite trocas simultâneas)
  const hits: PendingHit[] = [];
  for (const att of fighters) {
    const hb = getActiveHitbox(att, false);
    const move = att.move;
    if (!hb || !move) continue;
    const def = fighters[1 - att.id];
    if (isInvulnerable(def)) continue;
    const box = findHit(hb, def);
    if (box) hits.push({ att, def, move, box });
  }
  for (const h of hits) {
    h.att.hitConnected = true;
    resolve(h.att, h.def, h.move, h.att.facing, h.box, false, fx, arenaW);
  }

  // 2. Projéteis
  for (const p of projs) {
    p.x += p.vx;
    p.age++;
  }
  const dead = new Set<Projectile>();
  for (const p of projs) if (p.x < -80 || p.x > arenaW + 80) dead.add(p);

  for (let i = 0; i < projs.length; i++) {
    for (let j = i + 1; j < projs.length; j++) {
      const a = projs[i];
      const b = projs[j];
      if (a.owner === b.owner || !rectsOverlap(projectileRect(a), projectileRect(b))) continue;
      if (a.data.isSuper === b.data.isSuper) { dead.add(a); dead.add(b); } // se anulam
      else dead.add(a.data.isSuper ? b : a); // SUPER atravessa o projétil comum
      fx.spark((a.x + b.x) / 2, (a.y + b.y) / 2, 'block');
      fx.sfx('projectileClash');
    }
  }

  for (const p of projs) {
    if (dead.has(p)) continue;
    const def = fighters[1 - p.owner];
    if (isInvulnerable(def)) continue;
    const r = projectileRect(p);
    if (!getHurtboxes(def).some((hu) => rectsOverlap(r, hu))) continue;
    dead.add(p);
    resolve(fighters[p.owner], def, p.data, p.vx > 0 ? 1 : -1, r, true, fx, arenaW);
  }

  for (let i = projs.length - 1; i >= 0; i--) {
    if (dead.has(projs[i])) projs.splice(i, 1);
  }
}
