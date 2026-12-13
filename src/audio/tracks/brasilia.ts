import { mtof } from '../instruments';
import { pat, type Note, type TrackDef } from './types';

/** Rock nacional 80/90, 135 BPM, Mi menor: bateria reta, baixo em colcheias, riff de guitarra com drive. */
const K = pat('X.......X.......');
const KF = pat('X.......X.x.x...');
const S = pat('....X.......X...');
const ROOTS = [40, 36, 43, 38]; // Em C G D (baixo)
const GT = [52, 48, 55, 50]; // raiz da guitarra
const RIFF: readonly Note[] = [[0, 0, 2, 1], [2, 0, 1, 0.6], [4, 0, 2, 0.8], [6, 3, 1, 0.7], [8, 0, 2, 1], [10, 0, 1, 0.6], [12, 7, 2, 0.8], [14, 5, 1, 0.7]];
const LD1: readonly Note[] = [[0, 71, 4], [6, 74, 2], [8, 76, 4], [12, 74, 2], [14, 71, 2]];
const LD2: readonly Note[] = [[0, 72, 4], [4, 76, 2], [8, 79, 4], [12, 76, 4]];
const LD3: readonly Note[] = [[0, 74, 3], [4, 71, 2], [8, 74, 2], [10, 76, 2], [12, 79, 4]];
const LD4: readonly Note[] = [[0, 76, 6], [8, 74, 2], [10, 71, 2], [12, 69, 4]];
const LEAD: Readonly<Record<number, readonly Note[]>> = { 4: LD1, 5: LD2, 6: LD3, 7: LD4, 12: LD1, 13: LD2, 14: LD3, 15: LD4 };

export const brasilia: TrackDef = {
  bpm: 135, swing: 0, bars: 16,
  play(bar, s, t, sd, v) {
    const fill = bar % 4 === 3;
    const k = (fill ? KF : K)[s];
    if (k) v.kick(t, k, 0.8);
    if (S[s]) v.snare(t, 1, 210);
    if (fill && s >= 14) v.snare(t, 0.6, 170);
    if (s % 2 === 0) v.hat(t, s === 14 && bar % 2 === 1, s % 4 === 0 ? 0.9 : 0.6);
    if (s === 0 && bar % 4 === 0) v.hat(t, true, 0.8); // crash improvisado
    const bi = bar % 4;
    if (s % 2 === 0) v.bass(t, mtof(ROOTS[bi]), sd * 1.8, s % 4 === 0 ? 1 : 0.8, 'sawtooth', 600);
    const chorus = bar >= 4 && bar < 8 || bar >= 12;
    if (!chorus) {
      for (const [st, off, len, vel] of RIFF) {
        if (st !== s) continue;
        const f = mtof(GT[bi] + off);
        v.guitar(t, f, len * sd * 0.9, vel ?? 1, 2200);
        if (off === 0) v.guitar(t, f * 1.4983, len * sd * 0.9, (vel ?? 1) * 0.8, 2200);
      }
    } else {
      if (s === 0 || s === 8) {
        const f = mtof(GT[bi]);
        v.guitar(t, f, sd * 7, 0.8, 1800);
        v.guitar(t, f * 1.4983, sd * 7, 0.7, 1800);
      }
      for (const [st, m, len, vel] of LEAD[bar] ?? []) {
        if (st === s) v.guitar(t, mtof(m), len * sd, (vel ?? 1) * 0.9, 3400);
      }
    }
  },
};
