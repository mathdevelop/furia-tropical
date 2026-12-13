import { STEP } from './constants';

const MAX_FRAME_DT = 0.1; // evita espiral da morte após aba em segundo plano

/** Loop com acumulador de passo fixo (1/60 s). Retorna função para parar. */
export function startLoop(update: () => void, render: () => void): () => void {
  let last = performance.now();
  let acc = 0;
  let raf = 0;
  const frame = (now: number): void => {
    const dt = Math.min((now - last) / 1000, MAX_FRAME_DT);
    last = now;
    acc += dt;
    while (acc >= STEP) {
      update();
      acc -= STEP;
    }
    render();
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}
