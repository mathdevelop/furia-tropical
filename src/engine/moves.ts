import type { AttackState, Button, Fighter, MoveData, ProjectileData } from '../types/game';

type Frames = [startup: number, active: number, recovery: number];
type Box = [x: number, y: number, w: number, h: number];

function move(
  id: string, state: AttackState, [startup, active, recovery]: Frames, damage: number,
  [hitstun, blockstun]: [number, number], [knockback, pushback]: [number, number],
  [x, y, w, h]: Box, o: Partial<MoveData> = {},
): MoveData {
  const heavy = state !== 'ATTACK_LIGHT';
  return {
    id, state, startup, active, recovery, damage, chip: 0, hitstun, blockstun, knockback, pushback,
    knockdown: false, low: false, heavy, hitstop: heavy ? 4 : 3,
    hitbox: { x, y, w, h }, air: false, crouch: false, ...o,
  };
}

const FIREBALL: ProjectileData = {
  damage: 70, chip: 8, hitstun: 20, blockstun: 14, knockback: 5, pushback: 6,
  knockdown: false, low: false, heavy: true, hitstop: 4,
  speed: 6.5, w: 40, h: 36, spawnX: 55, spawnY: -95, isSuper: false,
};
const SUPER: ProjectileData = {
  damage: 190, chip: 30, hitstun: 30, blockstun: 18, knockback: 10, pushback: 9,
  knockdown: true, low: false, heavy: true, hitstop: 4,
  speed: 9, w: 84, h: 72, spawnX: 60, spawnY: -95, isSuper: true,
};

// Hitbox: [x à frente do centro, y relativo aos pés (negativo = acima), largura, altura]
export const MOVES: Readonly<Record<string, MoveData>> = {
  lp: move('lp', 'ATTACK_LIGHT', [4, 3, 7], 35, [13, 9], [3, 3.5], [20, -128, 58, 26]),
  hp: move('hp', 'ATTACK_HEAVY', [9, 4, 16], 80, [20, 14], [6, 6], [18, -132, 78, 34], { knockdown: true }),
  lk: move('lk', 'ATTACK_LIGHT', [5, 3, 9], 45, [14, 10], [3.5, 4], [20, -85, 70, 30]),
  hk: move('hk', 'ATTACK_HEAVY', [11, 5, 19], 95, [22, 16], [8, 7], [20, -110, 92, 36], { knockdown: true }),
  clp: move('clp', 'ATTACK_LIGHT', [4, 3, 8], 30, [13, 9], [3, 3.5], [20, -85, 55, 24], { crouch: true }),
  chp: move('chp', 'ATTACK_HEAVY', [8, 4, 16], 75, [20, 14], [5, 6], [12, -135, 50, 90], { crouch: true, knockdown: true }),
  clk: move('clk', 'ATTACK_LIGHT', [5, 3, 9], 35, [14, 10], [3, 4], [20, -28, 70, 26], { crouch: true, low: true }),
  chk: move('chk', 'ATTACK_HEAVY', [10, 4, 22], 85, [22, 16], [7, 7], [20, -30, 100, 30], { crouch: true, low: true, knockdown: true }),
  jl: move('jl', 'ATTACK_LIGHT', [4, 10, 6], 45, [14, 10], [3, 4], [18, -90, 60, 40], { air: true }),
  jh: move('jh', 'ATTACK_HEAVY', [7, 8, 8], 85, [22, 16], [6, 6], [15, -100, 80, 60], { air: true, knockdown: true }),
  fireball: move('fireball', 'SPECIAL', [12, 2, 22], 0, [0, 0], [0, 0], [0, 0, 0, 0], {
    projectile: FIREBALL, superProjectile: SUPER,
  }),
};

export function pickMove(btn: Button, crouch: boolean, air: boolean): MoveData {
  if (air) return btn === 'lp' || btn === 'lk' ? MOVES.jl : MOVES.jh;
  return MOVES[(crouch ? 'c' : '') + btn];
}

export type MovePhase = 'startup' | 'active' | 'recovery';
export function movePhase(f: Fighter): MovePhase | null {
  const m = f.move;
  if (!m) return null;
  if (f.moveFrame <= m.startup) return 'startup';
  if (f.moveFrame <= m.startup + m.active) return 'active';
  return 'recovery';
}
