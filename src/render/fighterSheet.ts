import type { Fighter, PlayerId } from '../types/game';
import { artImage, artJson } from '../art/loader';

/**
 * Sprite sheets externas por lutador: `art/fighters/<p1|p2|shared>/sheet.json` + imagem.
 * Cada animação é uma linha do sheet (quadros da esquerda para a direita). Se faltar o sheet,
 * a imagem ainda não carregou ou a animação do estado não existe, retorna false e o
 * renderizador procedural desenha aquele frame. A âncora é o centro dos pés, em (f.x, f.y),
 * o mesmo ponto das hurtboxes/hitboxes.
 */
interface AnimDef { row: number; frames: number; fps?: number; loop?: boolean }
interface SheetMeta {
  image?: string;
  frameWidth: number; frameHeight: number;
  anchorX: number; anchorY: number;
  scale?: number;
  facing?: 'right' | 'left';
  smoothing?: boolean;
  animations: Record<string, AnimDef>;
}
interface Sheet { dir: string; meta: SheetMeta }

/** Unidades de mundo por pixel do sheet quando `scale` não é informado (arte desenhada em 2x). */
const DEFAULT_SCALE = 0.5;
const LOOPS = new Set(['idle', 'walk', 'walkBack']);
const DIRS: Record<PlayerId, readonly string[]> = { 0: ['p1', 'shared'], 1: ['p2', 'shared'] };

const warned = new Set<string>();
function warnOnce(msg: string): void {
  if (warned.has(msg)) return;
  warned.add(msg);
  console.warn(`[arte] ${msg}`);
}

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function validMeta(dir: string, raw: unknown): SheetMeta | null {
  const m = raw as Partial<SheetMeta> | null;
  if (!m || typeof m !== 'object') return null;
  const ok = num(m.frameWidth) && num(m.frameHeight) && num(m.anchorX) && num(m.anchorY)
    && m.frameWidth > 0 && m.frameHeight > 0 && !!m.animations && typeof m.animations === 'object';
  if (!ok) {
    warnOnce(`fighters/${dir}/sheet.json precisa de frameWidth, frameHeight, anchorX, anchorY e animations; sheet ignorado.`);
    return null;
  }
  return m as SheetMeta;
}

const sheets = new Map<PlayerId, Sheet | null>();
function sheetFor(id: PlayerId): Sheet | null {
  if (!sheets.has(id)) {
    let found: Sheet | null = null;
    for (const dir of DIRS[id]) {
      const raw = artJson(`fighters/${dir}/sheet.json`);
      if (raw === undefined) continue;
      const meta = validMeta(dir, raw);
      if (meta) { found = { dir, meta }; break; }
    }
    sheets.set(id, found);
  }
  return sheets.get(id) ?? null;
}

interface Choice { names: readonly string[]; t: number; sync?: number; reverse?: string }

/** Momento em que cada lutador tocou o chão no knockdown (para a animação `down` começar do 1º quadro). */
const landedAt = new Map<PlayerId, number>();

function base(f: Fighter, frame: number): Choice {
  if (!f.grounded) return { names: ['jump'], t: f.stateFrame };
  if (f.crouching) return { names: ['crouch'], t: f.stateFrame };
  return { names: ['idle'], t: frame };
}

/** Estado do motor -> animações candidatas (na ordem de preferência). */
function choose(f: Fighter, frame: number): Choice {
  if (f.state !== 'KNOCKDOWN' || !f.grounded) landedAt.delete(f.id);
  switch (f.state) {
    case 'WALK':
      return f.vx * f.facing >= 0 ? { names: ['walk'], t: frame } : { names: ['walkBack'], t: frame, reverse: 'walk' };
    case 'JUMP': return { names: ['jump'], t: f.stateFrame };
    case 'CROUCH': return { names: ['crouch'], t: f.stateFrame };
    case 'BLOCK': return { names: f.crouching ? ['crouchBlock', 'block'] : ['block'], t: f.stateFrame };
    case 'HITSTUN': return { names: f.crouching && f.grounded ? ['crouchHurt', 'hurt'] : ['hurt'], t: f.stateFrame };
    case 'KNOCKDOWN': {
      if (!f.grounded) return { names: ['knockdown', 'hurt'], t: f.stateFrame };
      if (!landedAt.has(f.id)) landedAt.set(f.id, f.stateFrame);
      return { names: ['down'], t: f.stateFrame - (landedAt.get(f.id) ?? 0) };
    }
    case 'ATTACK_LIGHT':
    case 'ATTACK_HEAVY':
    case 'SPECIAL': {
      const m = f.move;
      if (!m) return base(f, frame);
      const names = m.id === 'fireball' ? (f.superCast ? ['super', 'special'] : ['special']) : [m.id];
      return { names, t: f.moveFrame, sync: m.startup + m.active + m.recovery };
    }
    default:
      return base(f, frame);
  }
}

/**
 * Desenha o lutador pelo sheet. Retorna false (sem desenhar nada) quando não há arte para este
 * lutador/estado, e o chamador usa o sprite procedural.
 */
export function drawSheetFighter(ctx: CanvasRenderingContext2D, f: Fighter, frame: number): boolean {
  const sheet = sheetFor(f.id);
  if (!sheet) return false;
  const { meta, dir } = sheet;
  const img = artImage(`fighters/${dir}/${meta.image ?? 'sheet.png'}`);
  if (!img) return false;

  const c = choose(f, frame);
  let name = c.names.find((n) => meta.animations[n]);
  let reverse = false;
  if (!name && c.reverse && meta.animations[c.reverse]) { name = c.reverse; reverse = true; }
  if (!name) return false;
  const a = meta.animations[name];
  const fw = meta.frameWidth, fh = meta.frameHeight;
  if (!num(a.row) || !num(a.frames) || a.frames < 1 || (a.row + 1) * fh > img.naturalHeight || a.frames * fw > img.naturalWidth) {
    warnOnce(`animação "${name}" de fighters/${dir} sai dos limites da imagem (${img.naturalWidth}x${img.naturalHeight}); usando o procedural.`);
    return false;
  }

  let i: number;
  if (c.sync !== undefined && a.fps === undefined) {
    // golpes: os quadros cobrem startup + active + recovery do frame data
    i = Math.min(a.frames - 1, Math.floor((Math.max(0, c.t) / c.sync) * a.frames));
  } else {
    const raw = Math.floor((Math.max(0, c.t) * (a.fps ?? 10)) / 60);
    i = (a.loop ?? LOOPS.has(name)) ? raw % a.frames : Math.min(raw, a.frames - 1);
  }
  if (reverse) i = a.frames - 1 - i;

  const s = num(meta.scale) && meta.scale > 0 ? meta.scale : DEFAULT_SCALE;
  ctx.translate(f.x, f.y);
  ctx.scale(f.facing * (meta.facing === 'left' ? -1 : 1), 1);
  ctx.imageSmoothingEnabled = meta.smoothing ?? true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, i * fw, a.row * fh, fw, fh, -meta.anchorX * s, -meta.anchorY * s, fw * s, fh * s);
  return true;
}
