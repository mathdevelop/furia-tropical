import { compose, outlineOuter, rotateDown, type Cells, type Place } from './compose';
import {
  ARM_F_GUARD, ARM_HANG, ARM_JAB, ARM_PUSH, ARM_R_CHAMBER, ARM_R_GUARD, ARM_UP,
  HEAD, HEAD_HURT, LEG_F_STANCE, LEG_KICK_HIGH, LEG_KICK_MID, LEG_KNEEL_F, LEG_KNEEL_R,
  LEG_R_STANCE, LEG_STRAIGHT, LEG_SWEEP, PELVIS, TORSO, type PartDef,
} from './parts';

/**
 * Cada pose é uma montagem de peças em coordenadas de pixel (pés na origem, frente = +x).
 * Em pé: cintura (0,-22), ombros (8,-38)/(-7,-38), quadris (3,-20)/(-4,-20).
 * Agachado: cintura (0,-12), quadris em y -10, ombros em y -22 (hurtbox 'crouch').
 */
export type PoseId =
  | 'idle0' | 'idle1' | 'walk0' | 'walk1' | 'walk2' | 'jump' | 'crouch' | 'crouchBlock' | 'crouchHurt'
  | 'jab' | 'strong' | 'kickMid' | 'kickHigh' | 'crouchJab' | 'uppercut' | 'sweep' | 'jumpKick'
  | 'specialWind' | 'push' | 'block' | 'hurt' | 'down';

const P = (part: PartDef, x: number, y: number, o: Omit<Place, 'part' | 'x' | 'y'> = {}): Place => ({ part, x, y, ...o });

/** `rear` fica atrás do tronco; `guard` (braço de trás em guarda) passa na frente do peito. */
interface Upper { dx?: number; dy?: number; head?: PartDef; front?: Place; rear?: Place; guard?: Place }

/** Tronco + cabeça + braços de pé; `dx`/`dy` inclinam ou abaixam o corpo inteiro. */
function upper({ dx = 0, dy = 0, head = HEAD, front, rear, guard }: Upper, legs: Place[]): Place[] {
  const back = rear ? [rear] : [];
  const over = rear ? [] : [guard ?? P(ARM_R_GUARD, -7 + dx, -38 + dy, { inner: true })];
  return [
    ...back,
    ...legs,
    P(PELVIS, 0, -22, { inner: true }),
    P(TORSO, dx, -22 + dy, { inner: true }),
    ...over,
    P(head, dx, -41 + dy),
    front ?? P(ARM_F_GUARD, 8 + dx, -38 + dy, { inner: true }),
  ];
}

const stance = (rx = -4, fx = 3): Place[] => [P(LEG_R_STANCE, rx, -20), P(LEG_F_STANCE, fx, -20, { inner: true })];

interface Crouch { head?: PartDef; front?: Place; rear?: Place; legF?: Place; lift?: number }
function crouch({ head = HEAD, front, rear, legF, lift = 0 }: Crouch): Place[] {
  return [
    P(LEG_KNEEL_R, -4, -10),
    P(PELVIS, 0, -12, { inner: true }),
    P(TORSO, 1, -6 - lift, { inner: true, rows: [0, 11 + lift] }),
    rear ?? P(ARM_R_GUARD, -6, -22 - lift, { inner: true }),
    legF ?? P(LEG_KNEEL_F, 3, -10, { inner: true }),
    P(head, 1, -25 - lift),
    front ?? P(ARM_F_GUARD, 9, -22 - lift, { inner: true }),
  ];
}

const POSES: Readonly<Record<Exclude<PoseId, 'down'>, Place[]>> = {
  idle0: upper({}, stance()),
  idle1: upper({ dy: 1 }, stance()),
  walk0: upper({}, stance(-5, 4)),
  walk1: upper({ dy: -1 }, [P(LEG_STRAIGHT, -2, -20, { shade: -1 }), P(LEG_STRAIGHT, 2, -20, { inner: true })]),
  walk2: upper({}, [P(LEG_F_STANCE, -3, -20, { shade: -1 }), P(LEG_R_STANCE, 3, -20, { inner: true, shade: 1 })]),
  jump: upper({}, [P(LEG_KNEEL_F, -3, -18, { shade: -1 }), P(LEG_KNEEL_F, 3, -19, { inner: true })]),
  crouch: crouch({}),
  crouchBlock: crouch({ front: P(ARM_F_GUARD, 7, -24, { inner: true }), rear: P(ARM_R_GUARD, -4, -25, { inner: true }) }),
  crouchHurt: crouch({ head: HEAD_HURT, front: P(ARM_HANG, 6, -22, { inner: true }), rear: P(ARM_HANG, -8, -22, { inner: true, shade: -1 }) }),
  crouchJab: crouch({ front: P(ARM_JAB, 9, -22, { inner: true }) }),
  uppercut: crouch({ lift: 4, front: P(ARM_UP, 9, -27, { inner: true }) }),
  sweep: crouch({ legF: P(LEG_SWEEP, 3, -10, { inner: true }) }),
  jab: upper({ front: P(ARM_JAB, 8, -38, { inner: true }) }, stance()),
  strong: upper({ dx: 2, rear: P(ARM_R_CHAMBER, -5, -38), front: P(ARM_JAB, 11, -38, { inner: true }) }, stance(-5, 4)),
  kickMid: upper({ dx: -1 }, [P(LEG_STRAIGHT, -4, -20, { shade: -1 }), P(LEG_KICK_MID, 3, -20, { inner: true })]),
  kickHigh: upper({ dx: -2 }, [P(LEG_STRAIGHT, -4, -20, { shade: -1 }), P(LEG_KICK_HIGH, 3, -20, { inner: true })]),
  jumpKick: upper({ dx: -1 }, [P(LEG_KNEEL_F, -3, -18, { shade: -1 }), P(LEG_KICK_MID, 3, -19, { inner: true })]),
  specialWind: upper({ dx: -1, rear: P(ARM_R_CHAMBER, -8, -38), front: P(ARM_R_CHAMBER, 6, -38, { inner: true, shade: 1 }) }, stance(-5, 3)),
  // mão de trás (escura) logo atrás da da frente: as duas palmas empurram juntas
  push: upper({ dx: 2, guard: P(ARM_R_GUARD, -5, -38), front: P(ARM_PUSH, 5, -36, { inner: true, shade: -1 }) }, stance(-6, 5))
    .concat(P(ARM_PUSH, 10, -38, { inner: true })),
  block: upper({ dx: -1, guard: P(ARM_R_GUARD, -4, -40, { inner: true }), front: P(ARM_F_GUARD, 5, -40, { inner: true }) }, stance(-5, 2)),
  hurt: upper({ dx: -3, dy: 1, head: HEAD_HURT, rear: P(ARM_HANG, -9, -37, { shade: -1 }), front: P(ARM_HANG, 3, -37, { inner: true }) }, stance(-5, 2)),
};

/** Corpo esticado, depois girado 90°: cabeça em x≈-29, pés em x≈23, altura ≈ hurtbox 'down'. */
const LYING: Place[] = upper(
  { head: HEAD_HURT, rear: P(ARM_HANG, -8, -38, { shade: -1 }), front: P(ARM_HANG, 6, -38, { inner: true }) },
  [P(LEG_STRAIGHT, -3, -20, { shade: -1 }), P(LEG_STRAIGHT, 2, -20, { inner: true })],
);

export function buildPose(id: PoseId): Cells {
  if (id === 'down') return outlineOuter(rotateDown(compose(LYING), 24, -11));
  return outlineOuter(compose(POSES[id]));
}

export const POSE_IDS = [...Object.keys(POSES), 'down'] as PoseId[];
