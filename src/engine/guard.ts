import type { Fighter, Projectile } from '../types/game';

/** Margem (unidades) somada ao alcance do golpe inimigo para definir a zona de guarda de proximidade. */
export const GUARD_MARGIN = 40;
/** Distância horizontal máxima de um projétil inimigo (vindo na direção do lutador) que ativa a guarda. */
export const GUARD_PROJ_RANGE = 260;

/** Projétil inimigo vindo na direção do lutador, a menos de `range` unidades. */
export function incomingProjectile(
  f: Fighter, projs: readonly Projectile[], range = GUARD_PROJ_RANGE,
): Projectile | null {
  for (const p of projs) {
    const dx = f.x - p.x;
    if (p.owner !== f.id && Math.sign(p.vx) === Math.sign(dx) && Math.abs(dx) < range) return p;
  }
  return null;
}

/** Golpe corpo a corpo inimigo em startup/active (ainda sem acertar) com o lutador dentro de alcance + GUARD_MARGIN. */
export function meleeThreat(f: Fighter, opp: Fighter): boolean {
  const m = opp.move;
  if (!m || m.state === 'SPECIAL' || opp.hitConnected) return false;
  if (opp.moveFrame > m.startup + m.active) return false;
  return Math.abs(opp.x - f.x) <= m.hitbox.x + m.hitbox.w + GUARD_MARGIN;
}

/** Ameaça que aciona a guarda de proximidade: golpe na zona ou projétil chegando. */
export function isThreat(f: Fighter, opp: Fighter, projs: readonly Projectile[]): boolean {
  return meleeThreat(f, opp) || incomingProjectile(f, projs) !== null;
}
