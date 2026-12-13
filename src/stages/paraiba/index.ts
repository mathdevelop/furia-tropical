import type { Camera, Stage } from '../../types/game';
import { ARENA_W } from '../../engine/constants';
import { bindStageArt, FLOOR_Y, X0, X1 } from '../common/gfx';
import { Crowd, randomLook, type Person } from '../common/people';
import { Dog, Musician } from '../common/performers';
import { drawSpr, hash, snap } from '../common/pixel';
import { cloudSpr } from '../common/props';
import { drawStrip, makeStrip } from '../common/strips';
import { buntingLayer, FLAG_LIST, makeFlagSprites } from './bunting';
import { barracaLayer, makeJangada, sandLayer, SAND_TOP, seaLayer, skyLayer } from './paint';
import { drawJangadaHd } from './jangadaHd';
import { makeCrowns, palmTop, PALMS, trunkLayer } from './palms';

// arte HD opcional: art/stages/paraiba/{sky,sea,sand,barraca,trunks,bunting}.png
bindStageArt('paraiba', { sky: skyLayer, sea: seaLayer, sand: sandLayer, barraca: barracaLayer, trunks: trunkLayer, bunting: buntingLayer });

/** Orla da Paraíba: mar verde-azulado, falésia, coqueiros, jangada, bandeirinhas e forró — em pixel art. */
export function createParaiba(): Stage {
  let t = 0;
  let dogE = 0;
  let accE = 0;
  const clouds = [0, 1, 2, 3].map((i) => cloudSpr(18 + (i % 3) * 8, i + 3));
  const crowns = makeCrowns();
  const flagSprites = makeFlagSprites();
  const jangada = makeJangada();
  const waves = [0, 1, 2, 3, 4, 5].map((k) => makeStrip(7 + k * 13, 30, 2, ['#ffffff', '#d0fff4'], 0.5 + k * 0.07));
  const foam = [makeStrip(61, 30, 3, ['#ffffff'], 0.85), makeStrip(97, 30, 2, ['#d8fff8', '#ffffff'], 0.8)];
  const palette = ['#e03a3a', '#f0c020', '#2a9ad8', '#3ac060', '#f08a2a', '#e85ab0'];
  const people: Person[] = [];
  for (let i = 0; i < 10; i++) {
    const left = i % 2 === 0; // recuada perto da linha d'água e nas laterais, fora da faixa de luta
    people.push({ x: left ? 40 + hash(i * 4.1) * 440 : 1120 + hash(i * 4.1) * 440, y: 400 + hash(i) * 6, s: 0.55, look: randomLook(i + 90, palette, 'festa'), phase: hash(i * 9) * 6, e: 0 });
  }
  const crowd = new Crowd(people);
  const sanfoneiro = new Musician('sanfona', { skin: '#8a5a38', hair: '#1a1010', shirt: '#2a7ae8', pants: '#3a3a4a', hat: 'straw' }, -1);
  const dog = new Dog(1);

  return {
    id: 'paraiba',
    name: 'Paraíba',
    width: ARENA_W,
    floorY: FLOOR_Y,
    update(dt: number): void {
      t += dt;
      crowd.update(dt);
      dogE = Math.max(0, dogE - dt * 0.7);
      accE = Math.max(0, accE - dt * 0.6);
    },
    onImpact(strength: number, x: number): void {
      crowd.impact(strength, x);
      dogE = Math.min(1, dogE + strength * 1.6);
      accE = Math.min(1, accE + strength);
    },
    render(ctx: CanvasRenderingContext2D, cam: Camera): void {
      const sm = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      skyLayer.draw(ctx, cam);
      // nuvens, copas, plateia, sanfoneiro, cachorro e bandeirinhas em pixel só sem a arte HD equivalente
      if (!skyLayer.hdActive()) for (let i = 0; i < 4; i++) drawSpr(ctx, clouds[i], ((i * 620 + t * (5 + i)) % 2600) - 500 + (cam.x - 800) * 0.15, 150 + (i % 2) * 36);
      seaLayer.draw(ctx, cam);
      const off = seaLayer.offset(cam);
      for (let k = 0; k < 6; k++) {
        ctx.globalAlpha = 0.28 + k * 0.1;
        drawStrip(ctx, waves[k], X0, X1, 312 + k * 11 + snap(Math.sin(t * 0.9 + k) * 3), -off + t * (12 + k * 5) * (k & 1 ? -1 : 1));
      }
      ctx.globalAlpha = 1;
      const jx = 1010 + off + Math.sin(t * 0.15) * 40, jy = 354 + Math.sin(t * 1.6) * 2.5;
      if (seaLayer.hdActive()) drawJangadaHd(ctx, jx, jy);
      else drawSpr(ctx, jangada, jx, jy);
      sandLayer.draw(ctx, cam);
      const roll = snap(Math.sin(t * 1.1) * 4);
      ctx.globalAlpha = 0.92;
      drawStrip(ctx, foam[0], X0, X1, SAND_TOP - 9 + roll, -off * 0.5 + t * 8);
      ctx.globalAlpha = 0.6;
      drawStrip(ctx, foam[1], X0, X1, SAND_TOP - 15 + roll, -off * 0.5 - t * 11);
      ctx.globalAlpha = 1;
      trunkLayer.draw(ctx, cam);
      const hdPalms = trunkLayer.hdActive();
      for (const p of hdPalms ? [] : PALMS) {
        const [tx, ty] = palmTop(p);
        const frame = Math.round(2 + Math.sin(t * 1.4 + p.phase) * 2);
        drawSpr(ctx, crowns[p.s > 1 ? 1 : 0][Math.max(0, Math.min(4, frame))], tx, ty);
      }
      barracaLayer.draw(ctx, cam);
      if (!hdPalms) crowd.draw(ctx, t);
      if (!sandLayer.hdActive()) {
        sanfoneiro.draw(ctx, 1290, 438, t, accE);
        dog.draw(ctx, 150, 447, t, dogE);
      }
      // bandeirinhas (sempre abaixo da faixa do HUD)
      buntingLayer.draw(ctx, cam);
      for (const f of buntingLayer.hdActive() ? [] : FLAG_LIST) {
        if (Math.abs(f.x - cam.x) > 720) continue;
        const frame = Math.max(0, Math.min(2, Math.floor((Math.sin(t * 2.4 + f.ph) + 1) * 1.5)));
        drawSpr(ctx, flagSprites[f.c][frame], f.x, f.y);
      }
      ctx.imageSmoothingEnabled = sm;
    },
  };
}

export const paraibaStage: Stage = createParaiba();
