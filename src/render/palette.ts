import type { PlayerId } from '../types/game';

/** Rampa de 3 tons [luz, base, sombra] por material. */
export type Ramp = readonly [string, string, string];

export interface FighterPalette {
  skin: Ramp; top: Ramp; pants: Ramp; band: Ramp; glove: Ramp; shoe: Ramp; hair: Ramp;
}

/** Ordem dos materiais usada pelos sprites (ver sprites/parts.ts). */
export const MATERIALS = ['skin', 'top', 'pants', 'band', 'glove', 'shoe', 'hair'] as const;

export const OUTLINE = '#140a18';

export const PALETTES: readonly FighterPalette[] = [
  // P1 "Brasa": regata vermelha, bermuda verde, bandana e luvas amarelas, tênis brancos
  {
    skin: ['#f6c8a0', '#e0a070', '#a8683e'],
    top: ['#ff6e4e', '#e0402e', '#98221a'],
    pants: ['#3cc46a', '#1c8e44', '#0e5428'],
    band: ['#fff07a', '#ffd23a', '#c08e12'],
    glove: ['#fff07a', '#ffd23a', '#c08e12'],
    shoe: ['#ffffff', '#dcd8d0', '#948e84'],
    hair: ['#5a3418', '#2a1608', '#160a04'],
  },
  // P2 / CPU "Maré": regata azul, bermuda laranja, bandana verde, faixas brancas, tênis marinho
  {
    skin: ['#b47a52', '#8a5636', '#56321e'],
    top: ['#64b0ff', '#2a7ee8', '#174592'],
    pants: ['#ffb84a', '#f28a12', '#a4520a'],
    band: ['#86f4a4', '#3ddc6a', '#1a8a40'],
    glove: ['#ffffff', '#dcd8d0', '#948e84'],
    shoe: ['#4a5490', '#262e5c', '#121630'],
    hair: ['#3a2418', '#140a06', '#080402'],
  },
];

export const paletteFor = (id: PlayerId): FighterPalette => PALETTES[id] ?? PALETTES[0];
