import type { Camera, Stage } from '../../types/game';
import { ARENA_W } from '../../engine/constants';
import { bindStageArt, FLOOR_Y } from '../common/gfx';
import { Crowd, randomLook, type Person } from '../common/people';
import { drawSpr, G, Grid, hash, INK, pxRect, snap, U } from '../common/pixel';
import { cloudSpr } from '../common/props';
import { drawBirdHd, drawFlagHd } from './flagHd';
import { congressLayer, groundLayer, horizonLayer, palaceLayer, PLAZA_TOP, skyLayer } from './paint';

// arte HD opcional: art/stages/brasilia/{sky,horizon,congress,ground,palace}.png
bindStageArt('brasilia', { sky: skyLayer, horizon: horizonLayer, congress: congressLayer, ground: groundLayer, palace: palaceLayer });

const FW = 30, FH = 21;

function flagSprite(): HTMLCanvasElement {
  const g = new Grid(FW, FH, 0, 0);
  g.r(0, 0, FW, FH, '#1a9a3a');
  for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
    if (Math.abs(x + 0.5 - 15) / 13 + Math.abs(y + 0.5 - 10.5) / 8.6 <= 1) g.p(x, y, '#ffd820');
  }
  g.e(15, 10.5, 5.2, 5.2, '#1a3a9a');
  g.r(10, 10, 11, 1, '#ffffff');
  return g.build(true, (f) => {
    // lema da faixa e estrelas na grade fina
    for (let k = 0; k < 8; k++) f.r(21 + k * 3, 19, 2, 3, '#ffffff');
    for (let k = 0; k < 8; k++) f.r(22 + k * 3, 20, 1, 1, '#1a3a9a');
    for (const [sx, sy] of [[24, 26], [30, 23], [36, 27], [28, 30], [33, 31], [39, 24]] as const) f.p(sx, sy, '#ffffff');
  }).cv;
}

export function createBrasilia(): Stage {
  let t = 0;
  let flag: HTMLCanvasElement | null = null;
  const clouds = [0, 1, 2, 3, 4].map((i) => cloudSpr(20 + (i % 3) * 8, i));
  const palette = ['#1a1c24'];
  const people: Person[] = [];
  for (let i = 0; i < 18; i++) {
    const left = i < 9;
    const x = left ? 520 - hash(i * 3.1) * 440 + (i % 2) * 6 : 1100 + hash(i * 3.1) * 420;
    const near = i % 3 !== 2;
    people.push({
      x: Math.max(30, x), y: near ? PLAZA_TOP + 14 + hash(i * 1.9) * 12 : PLAZA_TOP + 7 + hash(i * 1.9) * 3, s: near ? 1 : 0.7,
      look: randomLook(i + 70, palette, 'suit'), phase: hash(i * 7) * 6, e: 0,
    });
  }
  people.sort((a, b) => a.y - b.y);
  const crowd = new Crowd(people);

  return {
    id: 'brasilia',
    name: 'Brasília',
    width: ARENA_W,
    floorY: FLOOR_Y,
    update(dt: number): void { t += dt; crowd.update(dt); },
    onImpact(strength: number, x: number): void { crowd.impact(strength, x); },
    render(ctx: CanvasRenderingContext2D, cam: Camera): void {
      const sm = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      skyLayer.draw(ctx, cam);
      // nuvens em pixel só no céu procedural (o céu HD já traz cúmulos ilustrados)
      for (let i = 0; i < 5 && !skyLayer.hdActive(); i++) {
        const x = ((i * 520 + t * (4 + i)) % 2600) - 500;
        drawSpr(ctx, clouds[i], x, 30 + (i % 3) * 60);
      }
      // pássaros (asas alternam): traço liso com o céu HD, pixel no procedural
      const hd = skyLayer.hdActive();
      ctx.fillStyle = '#1a2a4a';
      for (let i = 0; i < 3; i++) {
        if (hd) {
          drawBirdHd(ctx, ((t * 24 + i * 260) % 1400) - 100 + (cam.x - 800) * 0.2, 120 + i * 24 + Math.sin(t * 0.8 + i) * 8, Math.sin(t * 9 + i) > 0);
          continue;
        }
        const bx = snap(((t * 24 + i * 260) % 1400) - 100 + (cam.x - 800) * 0.2);
        const by = snap(120 + i * 24 + Math.sin(t * 0.8 + i) * 8);
        const up = Math.sin(t * 9 + i) > 0 ? -U : 0;
        ctx.fillRect(bx, by, U, U);
        ctx.fillRect(bx - U, by + up, U, U); ctx.fillRect(bx + U, by + up, U, U);
        ctx.fillRect(bx - 2 * U, by + up * 2 + U * 0, U, U); ctx.fillRect(bx + 2 * U, by + up * 2, U, U);
      }
      horizonLayer.draw(ctx, cam);
      congressLayer.draw(ctx, cam);
      groundLayer.draw(ctx, cam);
      palaceLayer.draw(ctx, cam);
      // mastro e bandeira do Brasil ondulando (colunas de 1 pixel)
      const mx = 1470;
      pxRect(ctx, mx - 4.5, 189, 9, PLAZA_TOP - 186, INK);
      pxRect(ctx, mx - 3, 190.5, 6, PLAZA_TOP - 189, '#d8d8e4'); pxRect(ctx, mx - 3, 190.5, G, PLAZA_TOP - 189, '#ffffff'); pxRect(ctx, mx + 1.5, 190.5, 1.5, PLAZA_TOP - 189, '#9a9ab0');
      pxRect(ctx, mx - 4.5, 183, 9, 7.5, INK); pxRect(ctx, mx - 3, 184.5, 6, 4.5, '#ffd820'); pxRect(ctx, mx - 3, 184.5, G, G, '#fff6a0');
      if (hd) drawFlagHd(ctx, mx + 4.5, 198, t);
      flag ??= flagSprite();
      for (let sx = 0; sx < (hd ? 0 : flag.width); sx++) {
        const amp = (sx / flag.width) * 3.6;
        const dy = Math.round(Math.sin(t * 4 - sx * 0.18) * amp) * G;
        ctx.drawImage(flag, sx, 0, 1, flag.height, mx + 4.5 + sx * G, 198 + dy, G, flag.height * G);
      }
      // servidores em pixel só sem a arte HD (ela os traz no gramado/praça e diante do palácio)
      if (!(groundLayer.hdActive() && palaceLayer.hdActive())) crowd.draw(ctx, t);
      ctx.imageSmoothingEnabled = sm;
    },
  };
}

export const brasiliaStage: Stage = createBrasilia();
