import { mtof } from '../instruments';
import { pat, type Note, type TrackDef } from './types';

/** Boom bap, 90 BPM, Lá menor: bumbo seco, caixa no 2 e 4, chimbal swingado, acordes graves e baixo. */
const K1 = pat('X.....x.x.....x.');
const K2 = pat('X.....x...x.x...');
const S = pat('....X.......X..o');
const H = pat('x.o.xooox.o.xoo.');
const CH: readonly (readonly number[])[] = [
  [57, 60, 64, 67], [53, 57, 60, 64], [50, 53, 57, 60], [52, 56, 59, 62],
];
const ROOTS = [45, 41, 38, 40];
const BASS: readonly Note[] = [[0, 0, 3], [6, 0, 2, 0.8], [10, 7, 2, 0.8], [14, 0, 2, 0.7]];
const M1: readonly Note[] = [[2, 76, 2], [6, 72, 2], [10, 74, 2], [13, 69, 3]];
const M2: readonly Note[] = [[0, 72, 2], [4, 76, 2], [7, 79, 2], [11, 76, 2], [14, 74, 2]];
const M3: readonly Note[] = [[2, 79, 3], [6, 76, 2], [10, 74, 2], [12, 72, 4]];
const MEL: Readonly<Record<number, readonly Note[]>> = { 8: M1, 9: M2, 10: M1, 11: M3, 12: M2, 13: M1, 14: M2, 15: M3 };

export const saopaulo: TrackDef = {
  bpm: 90, swing: 0.2, bars: 16,
  play(bar, s, t, sd, v) {
    const k = (bar % 2 === 0 ? K1 : K2)[s];
    if (k) v.kick(t, k, 0.6);
    if (S[s]) v.snare(t, S[s] * (s === 15 ? 0.7 : 1), 230);
    if (H[s]) v.hat(t, s === 10 && bar % 4 === 3, H[s] * (bar >= 4 ? 1 : 0.7));
    const ch = CH[bar % 4];
    if (s === 0) v.chord(t, ch, sd * 6, 1, 700);
    if (s === 10) v.chord(t, ch, sd * 3, 0.7, 700);
    const root = ROOTS[bar % 4];
    for (const [st, off, len, vel] of BASS) {
      if (st === s) v.bass(t, mtof(root + off), len * sd, vel ?? 1, 'sawtooth', 340);
    }
    for (const [st, m, len, vel] of MEL[bar] ?? []) {
      if (st === s) v.lead(t, mtof(m), len * sd, vel ?? 1, 'triangle');
    }
  },
};
