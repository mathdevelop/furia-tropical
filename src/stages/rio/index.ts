import type { Camera, Stage } from '../../types/game';
import { ARENA_W } from '../../engine/constants';
import { bindStageArt, FLOOR_Y, X0, X1 } from '../common/gfx';
import { Crowd, randomLook, type Person } from '../common/people';
import { Musician } from '../common/performers';
import { drawSpr, hash, snap } from '../common/pixel';
import { cloudSpr } from '../common/props';
import { drawStrip, makeStrip } from '../common/strips';
import { farLayer, propsLayer, SAND_TOP, skyLayer, groundLayer } from './paint';

// arte HD opcional: art/stages/rio/{sky,far,props,ground}.png
bindStageArt('rio', { sky: skyLayer, far: farLayer, props: propsLayer, ground: groundLayer });

/** Calçadão de Copacabana: ondas portuguesas, mar animado, Dois Irmãos, barraca, sambista e orelhão — tudo na grade 16 bits. */
export function createRio(): Stage {
  let t = 0;
  let samba = 0;
  const clouds = [0, 1, 2, 3, 4, 5].map((i) => cloudSpr(16 + (i % 3) * 8, i));
  const waves = [0, 1, 2, 3, 4, 5].map((k) => makeStrip(31 + k * 17, 30, 2, ['#ffffff', '#c8ecf8'], 0.5 + k * 0.07));
  const foam = [makeStrip(91, 30, 3, ['#ffffff'], 0.85), makeStrip(133, 30, 2, ['#d8f0f8', '#ffffff'], 0.8)];
  const palette = ['#e03a3a', '#f0c020', '#2a9ad8', '#f8f8f8', '#3ac060'];
  const people: Person[] = [];
  // plateia na areia, só nas laterais (fora da faixa central onde pisam os lutadores)
  for (let i = 0; i < 10; i++) {
    const left = i % 2 === 0;
    people.push({ x: left ? 320 + hash(i * 4.3) * 240 : 1210 + hash(i * 4.3) * 210, y: 408 + hash(i) * 4, s: 0.62, look: randomLook(i + 3, palette, 'urban'), phase: hash(i * 9) * 6, e: 0 });
  }
  const crowd = new Crowd(people);
  const sambista = new Musician('cavaquinho', { skin: '#a8683c', hair: '#101010', shirt: '#f4f4f0', pants: '#2a6aa8' }, -1);

  return {
    id: 'rio',
    name: 'Rio de Janeiro',
    width: ARENA_W,
    floorY: FLOOR_Y,
    update(dt: number): void {
      t += dt;
      crowd.update(dt);
      samba = Math.max(0, samba - dt * 0.5);
    },
    onImpact(strength: number, x: number): void {
      crowd.impact(strength, x);
      samba = Math.min(1, samba + strength);
    },
    render(ctx: CanvasRenderingContext2D, cam: Camera): void {
      const sm = ctx.imageSmoothingEnabled;
      ctx.imageSmoothingEnabled = false;
      skyLayer.draw(ctx, cam);
      // nuvens em pixel só no céu procedural (o céu HD já traz nuvens ilustradas)
      for (let i = 0; i < 6 && !skyLayer.hdActive(); i++) {
        const x = ((i * 380 + t * (6 + i * 1.5)) % 2400) - 400 + (cam.x - 800) * 0.2;
        drawSpr(ctx, clouds[i], x, 60 + (i % 3) * 51 + 24);
      }
      farLayer.draw(ctx, cam);
      // ondas em pixel: cristas rolando em velocidades diferentes (parallax igual ao do mar)
      const off = farLayer.offset(cam);
      for (let k = 0; k < 6; k++) {
        ctx.globalAlpha = 0.3 + k * 0.1;
        drawStrip(ctx, waves[k], X0, X1, 339 + k * 9 + snap(Math.sin(t * 0.8 + k) * 3), -off + t * (14 + k * 6) * (k & 1 ? -1 : 1));
      }
      ctx.globalAlpha = 1;
      groundLayer.draw(ctx, cam);
      // espuma avançando e recuando sobre a areia molhada
      const roll = snap(Math.sin(t * 0.9) * 5);
      ctx.globalAlpha = 0.9;
      drawStrip(ctx, foam[0], X0, X1, SAND_TOP - 9 + roll, -off * 0.6 + t * 9);
      ctx.globalAlpha = 0.6;
      drawStrip(ctx, foam[1], X0, X1, SAND_TOP - 15 + roll, -off * 0.6 - t * 12);
      ctx.globalAlpha = 1;
      propsLayer.draw(ctx, cam);
      // plateia e sambista em pixel só sem a camada HD de props (que já os traz ilustrados)
      if (!propsLayer.hdActive()) {
        crowd.draw(ctx, t);
        sambista.draw(ctx, 1290, 436, t, samba);
      }
      ctx.imageSmoothingEnabled = sm;
    },
  };
}

export const rioStage: Stage = createRio();
