import type { PlayerId } from '../../types/game';
import { paletteFor } from '../palette';
import { paint, type Cells } from './compose';
import { refine, RH, RW } from './refine';
import { buildPose, type PoseId } from './poses';

const cells = new Map<PoseId, Cells>();
const canvases = new Map<string, HTMLCanvasElement>();

/** Frame pronto (montado e pintado uma única vez por paleta/flash). */
export function spriteFrame(player: PlayerId, pose: PoseId, flash: boolean): HTMLCanvasElement {
  const key = `${player}:${pose}:${flash ? 1 : 0}`;
  let c = canvases.get(key);
  if (!c) {
    let grid = cells.get(pose);
    if (!grid) { grid = refine(buildPose(pose)); cells.set(pose, grid); }
    c = paint(grid, RW, RH, paletteFor(player), flash);
    canvases.set(key, c);
  }
  return c;
}
