import { brasilia } from './brasilia';
import { paraiba } from './paraiba';
import { rio } from './rio';
import { saopaulo } from './saopaulo';
import type { TrackDef } from './types';

export const TRACKS: Readonly<Record<string, TrackDef>> = { rio, saopaulo, brasilia, paraiba };
