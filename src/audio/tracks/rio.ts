import { mtof } from '../instruments';
import { pat, type Note, type TrackDef } from './types';

/** Funk carioca 16-bit, 130 BPM, Fá menor: tamborzão sintético, baixo pulsante, lead arcade. */
const K = pat('X..x..x...x.....');
const KF = pat('X..x..x...x.x.xx'); // variação de virada
const S = pat('....x..x....x.o.');
const H = [0.5, 0.2, 0.35, 0.2];
const ROOTS = [41, 41, 37, 39, 41, 41, 37, 36, 41, 41, 37, 39, 44, 43, 39, 36];
const BASS: readonly Note[] = [[0, 0, 2], [3, 0, 2], [6, 12, 1, 0.7], [7, 0, 1], [10, 0, 2], [12, 7, 2], [14, 12, 1, 0.6]];

const L1: readonly Note[] = [[0, 84, 2], [3, 84, 1], [4, 87, 2], [8, 84, 2], [11, 82, 1], [12, 80, 4]];
const L2: readonly Note[] = [[0, 82, 2], [3, 82, 1], [4, 84, 2], [8, 80, 2], [10, 77, 2], [12, 80, 2], [14, 82, 2]];
const L3: readonly Note[] = [[0, 87, 1], [2, 84, 1], [4, 87, 2], [8, 89, 2], [10, 87, 2], [12, 84, 4]];
const L4: readonly Note[] = [[0, 84, 2], [2, 82, 2], [4, 80, 2], [6, 77, 2], [8, 80, 6]];
const L5: readonly Note[] = [[0, 77, 2], [6, 80, 2], [10, 77, 2]];
const LEAD: Readonly<Record<number, readonly Note[]>> = {
  4: L1, 5: L2, 6: L1, 7: L4, 8: L5, 9: L5, 10: L5, 11: L5, 12: L3, 13: L2, 14: L3, 15: L4,
};

export const rio: TrackDef = {
  bpm: 130, swing: 0, bars: 16,
  play(bar, s, t, sd, v) {
    const fill = bar % 8 === 7;
    const k = (fill ? KF : K)[s];
    if (k) v.kick(t, k, 1.2);
    if (S[s]) v.clap(t, S[s]);
    if (fill && s >= 12 && s % 2 === 0) v.snare(t, 0.5);
    v.hat(t, s === 14 && bar % 2 === 1, H[s % 4]);
    const root = ROOTS[bar];
    for (const [st, off, len, vel] of BASS) {
      if (st === s) v.bass(t, mtof(root + off), len * sd, vel ?? 1, 'square', 480);
    }
    for (const [st, m, len, vel] of LEAD[bar] ?? []) {
      if (st === s) v.lead(t, mtof(m), len * sd, vel ?? 1, 'square');
    }
  },
};
