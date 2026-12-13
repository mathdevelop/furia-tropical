import type { Camera, Stage } from '../../types/game';
import { ARENA_W } from '../../engine/constants';
import { bindStageArt, FLOOR_Y, X0, X1 } from '../common/gfx';
import { Confetti } from '../common/confetti';
import { Crowd, randomLook, type Person } from '../common/people';
import { carSet, drawCarSpr } from '../common/vehicles';
import { drawGlow, drawSoftGlow, hash, pxRect, snap } from '../common/pixel';
import { drawStrip, makeStrip } from '../common/strips';
import { bridgeLayer, drawBridgeLights } from './bridge';
import { farSky, nearSky, propsLayer, riverLayer, roadLayer, skyLayer, RIVER_TOP, WALK_TOP } from './paint';

// arte HD opcional: art/stages/saopaulo/{sky,skylineFar,skylineNear,river,bridge,road,props}.png
bindStageArt('saopaulo', {
  sky: skyLayer, skylineFar: farSky, skylineNear: nearSky, river: riverLayer, bridge: bridgeLayer, road: roadLayer, props: propsLayer,
});

interface Car { x: number; lane: 0 | 1; color: string; truck: boolean; i: number; w: number }

const COLORS = ['#c02a2a', '#e8e8f0', '#2a5aa8', '#2a2a30', '#8a8a96', '#e0a020', '#2a8a5a', '#a02a8a'];

/** São Paulo: skyline densa ao entardecer, Ponte Estaiada em pixel, trânsito parado com faróis e torcida eufórica. */
export function createSaoPaulo(): Stage {
  let t = 0;
  const cars: Car[] = [];
  for (const lane of [0, 1] as const) {
    const big = lane === 1;
    let x = X0 + lane * 40;
    for (let i = 0; x < X1; i++) {
      const truck = hash(i * 5.3 + lane * 17) > 0.88;
      const w = (truck ? (big ? 48 : 36) : (big ? 30 : 22)) * 3;
      cars.push({ x: x + w / 2, lane, color: COLORS[Math.floor(hash(i * 2.9 + lane * 7) * COLORS.length)], truck, i: i + lane * 40, w });
      x += w + Math.round(w * (0.9 + Math.floor(hash(i * 1.3 + lane * 3.7) * 3) * 0.9) / 3) * 3;
    }
  }
  const glints = [makeStrip(5, 30, 1, ['#ffd078', '#ff9a58'], 0.7), makeStrip(17, 30, 1, ['#a090ff', '#ffb0d0'], 0.6), makeStrip(29, 30, 1, ['#ffe8b0', '#ffd078'], 0.6)];

  const palette = ['#e03a3a', '#f0c020', '#2a9ad8', '#f8f8f8', '#3ac060', '#e07ad0', '#f08a2a', '#7a4ae0', '#20c0b0'];
  const people: Person[] = [];
  for (let i = 0; i < 28; i++) {
    const left = i % 2 === 0;
    const near = i < 20;
    const x = left ? 20 + hash(i * 3.3) * 440 : 1130 + hash(i * 3.3) * 440;
    people.push({
      x, y: near ? WALK_TOP + 6 + hash(i * 1.9) * 8 : WALK_TOP + 3 + hash(i * 1.9) * 3, s: near ? 1 : 0.7,
      look: randomLook(i + 40, palette, 'urban'), phase: hash(i * 7) * 6, e: 0,
    });
  }
  people.sort((a, b) => a.y - b.y);
  const crowd = new Crowd(people);
  const confetti = new Confetti(palette);

  return {
    id: 'saopaulo',
    name: 'São Paulo',
    width: ARENA_W,
    floorY: FLOOR_Y,
    update(dt: number): void { t += dt; crowd.update(dt); confetti.update(dt); },
    onImpact(strength: number, x: number): void {
      crowd.impact(strength, x);
      if (strength > 0.25) confetti.burst(x < 800 ? 240 : 1350, 440, Math.round(strength * 14));
    },
    render(ctx: CanvasRenderingContext2D, cam: Camera): void {
      const sm = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      skyLayer.draw(ctx, cam);
      // estrelas piscando só no céu procedural (o céu HD já as traz)
      for (let i = 0; i < 18 && !skyLayer.hdActive(); i++) {
        if (Math.sin(t * 2 + i * 1.9) > -0.2) pxRect(ctx, X0 + hash(i * 3.7) * (X1 - X0), -90 + hash(i * 9.1) * 190, i % 4 ? 1.5 : 3, i % 4 ? 1.5 : 3, '#ffffff');
      }
      farSky.draw(ctx, cam);
      nearSky.draw(ctx, cam);
      riverLayer.draw(ctx, cam);
      for (let k = 0; k < 3; k++) {
        ctx.globalAlpha = 0.45 + 0.35 * Math.sin(t * 2.4 + k * 2.1);
        drawStrip(ctx, glints[k], X0, X1, RIVER_TOP + 9 + k * 9, -(cam.x - 800) * 0.2 + t * (6 + k * 3));
      }
      ctx.globalAlpha = 1;
      bridgeLayer.draw(ctx, cam);
      drawBridgeLights(ctx, t, bridgeLayer.offset(cam), bridgeLayer.hdActive());
      roadLayer.draw(ctx, cam);
      // trânsito engarrafado: avanço mínimo, faróis e lanternas piscando.
      // Com a avenida HD os carros já vêm pintados nela: ficam parados e só as luzes animam.
      const hdRoad = roadLayer.hdActive();
      const glow = hdRoad ? drawSoftGlow : drawGlow;
      for (const car of cars) {
        if (Math.abs(car.x - cam.x) > 780) continue;
        const big = car.lane === 1;
        const y = car.lane === 0 ? 402 : 423;
        const face = car.lane === 0 ? -1 : 1;
        const x = car.x + (hdRoad ? 0 : snap(Math.sin(t * 0.25 + car.i * 0.9) * 5));
        if (!hdRoad) drawCarSpr(ctx, carSet(car.color, car.truck, big), x, y, face);
        const half = car.w / 2;
        const ly = y - (car.truck ? 9 : 6) * (big ? 3 : 2.4);
        const brake = 0.6 + 0.4 * Math.sin(t * 2.2 + car.i * 2.1);
        const gr = big ? 8 : 6;
        glow(ctx, '#ff2a20', gr, x - face * half, ly, brake);
        glow(ctx, '#fff0b0', gr + 2, x + face * half, ly, 0.7 + 0.2 * Math.sin(t * 5 + car.i));
        ctx.globalAlpha = 0.22 * brake;
        pxRect(ctx, x - face * half - 3, y + 3, 9, 1.5, '#ff3a30');
        ctx.globalAlpha = 0.18;
        pxRect(ctx, x + face * half - 3, y + 3, 12, 1.5, '#fff0b0');
        ctx.globalAlpha = 1;
      }
      propsLayer.draw(ctx, cam);
      if (!propsLayer.hdActive()) crowd.draw(ctx, t); // a torcida HD já vem na camada de adereços
      confetti.draw(ctx);
      ctx.imageSmoothingEnabled = sm;
    },
  };
}

export const saoPauloStage: Stage = createSaoPaulo();
