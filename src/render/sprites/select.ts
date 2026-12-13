import type { Fighter } from '../../types/game';
import type { PoseId } from './poses';

const ATTACK_POSE: Readonly<Record<string, PoseId>> = {
  lp: 'jab', hp: 'strong', lk: 'kickMid', hk: 'kickHigh',
  clp: 'crouchJab', chp: 'uppercut', clk: 'sweep', chk: 'sweep',
  jl: 'jumpKick', jh: 'jumpKick', fireball: 'push',
};

function basePose(f: Fighter, frame: number): PoseId {
  if (!f.grounded) return 'jump';
  if (f.crouching) return 'crouch';
  return Math.floor((frame + f.id * 17) / 32) % 2 ? 'idle1' : 'idle0';
}

/** Pose do golpe: aparece 2 frames antes do active e segura ~60% da recuperação. */
function attackPose(f: Fighter, frame: number): PoseId {
  const m = f.move;
  if (!m) return basePose(f, frame);
  const mf = f.moveFrame;
  const strike = ATTACK_POSE[m.id] ?? 'jab';
  if (mf < m.startup - 1) return m.id === 'fireball' ? 'specialWind' : basePose(f, frame);
  if (mf <= m.startup + m.active + m.recovery * 0.6) return strike;
  return basePose(f, frame);
}

const WALK: readonly PoseId[] = ['walk0', 'walk1', 'walk2', 'walk1'];

export function selectPose(f: Fighter, frame: number): PoseId {
  switch (f.state) {
    case 'WALK': {
      const step = Math.floor(frame / 7);
      const fwd = f.vx * f.facing >= 0;
      return WALK[((fwd ? step : -step) % 4 + 4) % 4];
    }
    case 'JUMP': return 'jump';
    case 'CROUCH': return 'crouch';
    case 'BLOCK': return f.crouching ? 'crouchBlock' : 'block';
    case 'HITSTUN': return f.crouching && f.grounded ? 'crouchHurt' : 'hurt';
    case 'KNOCKDOWN': return f.grounded ? 'down' : 'hurt';
    case 'ATTACK_LIGHT':
    case 'ATTACK_HEAVY':
    case 'SPECIAL':
      return attackPose(f, frame);
    default:
      return basePose(f, frame);
  }
}
