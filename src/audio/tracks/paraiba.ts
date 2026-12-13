import { mtof } from '../instruments';
import { pat, type Note, type TrackDef } from './types';

/** Forró/baião arcade, 120 BPM, Ré mixolídio: zabumba (grave + bacalhau), triângulo contínuo, sanfona. */
const G = pat('X.....x.X.....x.');
const B = pat('..x.x.....x.x...');
const ROOTS = [38, 43, 45, 38];
const CH: readonly (readonly number[])[] = [[62, 66, 69], [62, 67, 71], [61, 64, 67, 69], [62, 66, 69]];
const M1: readonly Note[] = [[0, 78, 2], [2, 81, 2], [4, 79, 2], [6, 78, 2], [8, 76, 4], [12, 74, 2], [14, 76, 2]];
const M2: readonly Note[] = [[0, 79, 2], [2, 83, 2], [4, 81, 2], [6, 79, 2], [8, 78, 4], [12, 76, 2], [14, 78, 2]];
const M3: readonly Note[] = [[0, 81, 2], [2, 84, 2], [4, 81, 2], [6, 79, 2], [8, 78, 4], [12, 74, 4]];
const M4: readonly Note[] = [[0, 74, 2], [2, 78, 2], [4, 81, 2], [6, 86, 2], [8, 85, 2], [10, 81, 2], [12, 78, 4]];
const MEL: Readonly<Record<number, readonly Note[]>> = {
  4: M1, 5: M2, 6: M3, 7: M1, 8: M1, 9: M2, 10: M3, 11: M4, 12: M4, 13: M2, 14: M3, 15: M1,
};

export const paraiba: TrackDef = {
  bpm: 120, swing: 0.06, bars: 16,
  play(bar, s, t, sd, v) {
    const bi = bar % 4;
    if (G[s]) v.zabumba(t, G[s]);
    if (B[s] && bar >= 1) v.bacalhau(t, B[s]);
    const m = s % 4;
    v.triangle(t, m === 2, m === 0 ? 0.8 : m === 2 ? 0.9 : 0.35);
    if (s === 0 || s === 8) v.bass(t, mtof(ROOTS[bi]), sd * 3, 1, 'triangle', 700);
    else if (s === 6 || s === 14) v.bass(t, mtof(ROOTS[bi] + 7), sd * 2, 0.8, 'triangle', 700);
    if (s === 4 || s === 12) v.chord(t, CH[bi], sd * 1.5, 0.7, 2200, 'square');
    for (const [st, n, len, vel] of MEL[bar] ?? []) {
      if (st === s) v.accordion(t, mtof(n), len * sd * 0.92, vel ?? 1);
    }
  },
};
