import type { Instruments } from '../instruments';

/** Nota: [passo na barra, MIDI (ou deslocamento), duração em 16ªs, velocidade opcional]. */
export type Note = readonly [step: number, midi: number, len: number, vel?: number];

export interface TrackDef {
  bpm: number;
  /** Atraso das 16ªs ímpares, fração do passo (0 = reto). */
  swing: number;
  /** Compassos (16 passos cada) do loop. */
  bars: number;
  /** Chamado uma vez por passo: bar 0..bars-1, s 0..15, t = tempo absoluto, sd = duração do passo. */
  play(bar: number, s: number, t: number, sd: number, v: Instruments): void;
}

/** Padrão de bateria: X=1, x=0.75, o=0.4, .=0 (espaços ignorados; 16 passos). */
export function pat(s: string): readonly number[] {
  return [...s.replace(/ /g, '')].map((c) => (c === 'X' ? 1 : c === 'x' ? 0.75 : c === 'o' ? 0.4 : 0));
}
