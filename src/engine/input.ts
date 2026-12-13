import type { InputFrame, PlayerId } from '../types/game';

type Action = 'left' | 'right' | 'up' | 'down' | 'lp' | 'hp' | 'lk' | 'hk' | 'guard';
type KeyMap = Readonly<Record<Action, string>>;

export const P1_KEYS: KeyMap = {
  left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS',
  lp: 'KeyG', hp: 'KeyH', lk: 'KeyB', hk: 'KeyN', guard: 'KeyF',
};
export const P2_KEYS: KeyMap = {
  left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown',
  lp: 'KeyU', hp: 'KeyI', lk: 'KeyJ', hk: 'KeyK', guard: 'KeyL',
};

const PREVENT = new Set([
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
  'F1', 'F2', 'F3', 'Backquote', 'Enter', 'Tab',
]);

export function emptyInput(): InputFrame {
  return {
    left: false, right: false, up: false, down: false, guard: false,
    lp: false, hp: false, lk: false, hk: false,
    pressed: { lp: false, hp: false, lk: false, hk: false, up: false },
  };
}

/** Teclado: estado mantido + toques "latched" consumidos a cada passo fixo. */
export class Input {
  private readonly held = new Set<string>();
  private readonly tapped = new Set<string>();

  constructor(target: Window) {
    target.addEventListener('keydown', (e) => {
      if (PREVENT.has(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.held.add(e.code);
      this.tapped.add(e.code);
    });
    target.addEventListener('keyup', (e) => {
      if (PREVENT.has(e.code)) e.preventDefault();
      this.held.delete(e.code);
    });
    target.addEventListener('blur', () => this.clear());
  }

  /** Tecla pressionada neste passo (borda de subida). */
  pressed(code: string): boolean {
    return this.tapped.has(code);
  }

  private down(code: string): boolean {
    return this.held.has(code) || this.tapped.has(code);
  }

  player(id: PlayerId): InputFrame {
    const k = id === 0 ? P1_KEYS : P2_KEYS;
    return {
      left: this.down(k.left), right: this.down(k.right),
      up: this.down(k.up), down: this.down(k.down), guard: this.down(k.guard),
      lp: this.down(k.lp), hp: this.down(k.hp), lk: this.down(k.lk), hk: this.down(k.hk),
      pressed: {
        lp: this.tapped.has(k.lp), hp: this.tapped.has(k.hp),
        lk: this.tapped.has(k.lk), hk: this.tapped.has(k.hk),
        up: this.tapped.has(k.up),
      },
    };
  }

  /** Chamar ao final de cada passo fixo. */
  endStep(): void {
    this.tapped.clear();
  }

  clear(): void {
    this.held.clear();
    this.tapped.clear();
  }
}
