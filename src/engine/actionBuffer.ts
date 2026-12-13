import type { Button, Fighter, InputFrame } from '../types/game';

/** Janela (frames) em que um botão de ataque pressionado fica guardado até o lutador poder agir. */
export const ACTION_BUFFER = 5;

export function pressedButton(inp: InputFrame): Button | null {
  const p = inp.pressed;
  return p.lp ? 'lp' : p.hp ? 'hp' : p.lk ? 'lk' : p.hk ? 'hk' : null;
}

/** Envelhece o botão guardado e descarta quando passa da janela. */
export function tickBuffer(f: Fighter): void {
  if (f.buffered === null) return;
  if (++f.bufferAge > ACTION_BUFFER) clearBuffer(f);
}

/** Guarda a borda de subida de um botão de ataque (o mais recente substitui o anterior). */
export function bufferPress(f: Fighter, inp: InputFrame): void {
  const b = pressedButton(inp);
  if (b !== null) {
    f.buffered = b;
    f.bufferAge = 0;
  }
}

/** Chamado a cada passo, inclusive durante o hitstop (quando o lutador não é simulado). */
export function captureInput(f: Fighter, inp: InputFrame): void {
  tickBuffer(f);
  bufferPress(f, inp);
}

/** Consome o botão guardado (uma única vez, evitando golpe duplicado). */
export function takeBuffered(f: Fighter): Button | null {
  const b = f.buffered;
  clearBuffer(f);
  return b;
}

export function clearBuffer(f: Fighter): void {
  f.buffered = null;
  f.bufferAge = 0;
}
