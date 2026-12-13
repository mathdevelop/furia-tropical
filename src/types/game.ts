/** Contratos compartilhados do jogo. Coordenadas: x = centro, y = pés (y cresce para baixo). */

export type PlayerId = 0 | 1;
export type Facing = 1 | -1;
export type Button = 'lp' | 'hp' | 'lk' | 'hk';

export type FighterState =
  | 'IDLE' | 'WALK' | 'JUMP' | 'CROUCH'
  | 'ATTACK_LIGHT' | 'ATTACK_HEAVY' | 'SPECIAL'
  | 'BLOCK' | 'HITSTUN' | 'KNOCKDOWN';
export type AttackState = 'ATTACK_LIGHT' | 'ATTACK_HEAVY' | 'SPECIAL';

export interface Rect { x: number; y: number; w: number; h: number }
/** Caixa de golpe ativa, em coordenadas de mundo. */
export interface Hitbox extends Rect { owner: PlayerId; moveId: string }
/** Caixa vulnerável, em coordenadas de mundo. */
export interface Hurtbox extends Rect { owner: PlayerId; part: 'head' | 'torso' | 'legs' }

/** Propriedades de impacto comuns a golpes corpo a corpo e projéteis. */
export interface HitProps {
  damage: number;
  chip: number;       // dano ao ser bloqueado
  hitstun: number;    // frames
  blockstun: number;  // frames
  knockback: number;  // velocidade horizontal ao acertar
  pushback: number;   // velocidade horizontal ao bloquear
  knockdown: boolean;
  low: boolean;       // precisa ser bloqueado agachado
  heavy: boolean;
  hitstop: number;    // frames de pausa (3 leve, 4 pesado/especial)
}

export interface ProjectileData extends HitProps {
  speed: number; w: number; h: number;
  spawnX: number; spawnY: number; // relativo ao lutador (spawnX na direção do facing)
  isSuper: boolean;
}

/** Frame data. `hitbox` é relativo aos pés, voltado para a direita (x à frente, y negativo = acima). */
export interface MoveData extends HitProps {
  id: string;
  state: AttackState;
  startup: number; active: number; recovery: number;
  hitbox: Rect;
  air: boolean;
  crouch: boolean;
  projectile?: ProjectileData;
  superProjectile?: ProjectileData;
}

export interface ButtonSet { lp: boolean; hp: boolean; lk: boolean; hk: boolean }
export interface InputFrame extends ButtonSet {
  left: boolean; right: boolean; up: boolean; down: boolean;
  /** Botão dedicado de guarda (mantido). */
  guard: boolean;
  /** Bordas de subida (pressionado neste frame). */
  pressed: ButtonSet & { up: boolean };
}

export interface Fighter {
  id: PlayerId;
  name: string;
  color: string;
  skin: string;
  x: number; y: number; vx: number; vy: number;
  facing: Facing;
  grounded: boolean;
  crouching: boolean;
  holdBack: boolean;
  state: FighterState;
  stateFrame: number;
  stun: number;       // hitstun/blockstun restante; em KNOCKDOWN: -1 no ar, depois tempo no chão
  invuln: number;
  move: MoveData | null;
  moveFrame: number;
  hitConnected: boolean;
  airAttackUsed: boolean;
  superCast: boolean;
  hp: number;
  hpTrail: number;    // barra amarela (dano retardado)
  trailDelay: number;
  meter: number;
  dirHistory: number[]; // direções relativas ao lado (notação numpad)
  buffered: Button | null; // botão de ataque guardado (ver actionBuffer.ts)
  bufferAge: number;
}

export interface Projectile {
  owner: PlayerId;
  x: number; y: number; vx: number; w: number; h: number;
  age: number;
  data: ProjectileData;
}

export interface Camera {
  x: number; y: number; zoom: number;
  shake: number; shakeX: number; shakeY: number;
}

export type Winner = PlayerId | 'DRAW' | null;
export interface MatchState {
  screen: 'MENU' | 'MATCH';
  phase: 'INTRO' | 'FIGHT' | 'ROUND_END' | 'MATCH_END';
  phaseFrame: number;
  frame: number;
  round: number;
  timer: number;      // frames restantes
  wins: [number, number];
  paused: boolean;
  hitstop: number;
  p2Cpu: boolean;
  debug: boolean;
  showGuide: boolean;
  menuIndex: number;
  stageIndex: number;
  result: 'KO' | 'TIME' | null;
  roundWinner: Winner;
  matchWinner: Winner;
}

/** Serviços que o fighter usa sem conhecer o Game. */
export interface FighterContext {
  opponent: Fighter;
  projectiles: readonly Projectile[];
  spawnProjectile(owner: Fighter, data: ProjectileData): void;
  sfx(id: SfxId): void;
}

/** Plug-in de cenário (Etapa 2). O ctx já chega em coordenadas de mundo (câmera aplicada). */
export interface Stage {
  id: string;
  name: string;
  width: number;
  floorY: number;
  update(dt: number): void;
  render(ctx: CanvasRenderingContext2D, camera: Camera): void;
  renderForeground?(ctx: CanvasRenderingContext2D, camera: Camera): void;
  /** Golpe conectou (ou foi bloqueado): strength 0..1 (~dano/pesado), x = posição do impacto no mundo. */
  onImpact?(strength: number, x: number): void;
}

export type SfxId =
  | 'hitLight' | 'hitHeavy' | 'block' | 'whiff' | 'special' | 'superCast'
  | 'projectileHit' | 'jump' | 'knockdown' | 'ko' | 'roundStart' | 'roundEnd'
  | 'whiffHeavy' | 'superHit' | 'projectileClash' | 'menuMove' | 'menuSelect';

/** Plug-in de áudio (Etapa 2). */
export interface AudioEngine {
  init(): Promise<void> | void;
  playSfx(id: SfxId): void;
  playMusic(stageId: string): void;
  stopMusic(): void;
  setVolume(v: number): void;
  mute(m: boolean): void;
  /** Pausa: abaixa a música (duck). */
  setPaused?(p: boolean): void;
}
