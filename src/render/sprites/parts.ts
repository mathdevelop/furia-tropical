/**
 * Peças de pixel art desenhadas à mão (voltadas para a direita, luz vinda de cima/frente).
 * Cada caractere é um pixel: material + tom (luz / base / sombra). '.' = vazio.
 *   pele  S s 1 | regata T t 2 | bermuda P p 3 | bandana/faixa B b 4
 *   luva  G g 5 | tênis  F f 6 | cabelo  H h   | o = contorno | w = branco
 * O contorno externo é gerado na composição; aqui só há linhas internas intencionais.
 * `ox`/`oy` = posição do 1º pixel em relação à âncora da peça (ombro, quadril, cintura...).
 */
export interface PartDef { readonly ox: number; readonly oy: number; readonly rows: readonly string[] }

/** Tronco com regata, âncora = centro da cintura. */
export const TORSO: PartDef = { ox: -9, oy: -19, rows: [
  '..1sssssssssSSSSS...',
  '1122tttsssSSTTTTTSSS',
  '1122ttttssSTTTTTTSSS',
  '11222ttttsTTTTTTTSSS',
  '11222ttttt2TTTTTTTS.',
  '.1222ttttt2tTTTTTTS.',
  '.12222tttt2ttTTTTTS.',
  '.12222222tt22222TTS.',
  '..2222ttttttttTTTT..',
  '..2222tttttttTTTT...',
  '..222tttt22ttTTTT...',
  '..222ttttttttTTT....',
  '...222tttttttTTT....',
  '...222ttt22ttTTT....',
  '...222tttttttTTT....',
  '...222ttttttTTT.....',
  '...2222tttttTTT.....',
  '...4bbbbbbbbBBB.....',
  '...44bbbbbbbbBB.....',
] };

/** Cabeça com bandana (pontas para trás), âncora = base do pescoço. */
export const HEAD: PartDef = { ox: -7, oy: -12, rows: [
  '.....hhhhhH.....',
  '...hhhhhhhHHH...',
  '...hhhhhhHHHHh..',
  '..BbbbbbbbBBBBb.',
  '.b4bbbbbbbbbBBb.',
  'b44h1sssssSSSSs.',
  '4b.h11sssSSoSss.',
  '...h11sssSSSSSS.',
  '....11sssSSSS1..',
  '....111sssss11..',
  '.....111sss1....',
  '......111sS.....',
  '......1ssS......',
  '......1sS.......',
] };

/** Mesma cabeça com olho fechado e boca aberta (dano). */
export const HEAD_HURT: PartDef = { ...HEAD, rows: HEAD.rows.map((r, i) =>
  i === 6 ? '4b.h11sssSS1Sss.' : i === 9 ? '....111ssso11..' : r) };

/** Bermuda (assento), âncora = centro da cintura. */
export const PELVIS: PartDef = { ox: -7, oy: 0, rows: [
  '3pppppppppPPPPP',
  '33ppppppppPPPPP',
  '33pppppp3pPPPPP',
  '333pppp33ppPPP.',
  '.33ppp3.3ppPP..',
  '..33p3...3pP...',
] };

// ---------- pernas (âncora = quadril) ----------
export const LEG_F_STANCE: PartDef = { ox: -3, oy: 0, rows: [
  '3pppppPP',
  '3ppppppPP',
  '.3ppppppPP',
  '.33pppppPP',
  '..33ppppPPP',
  '..33pppppPP',
  '...33ppppPP',
  '...333pppPPP',
  '....3333ppP',
  '....1ssSS',
  '....1sssSS',
  '....11ssS',
  '....11ssS',
  '....11ssS',
  '...11sss',
  '...11ssS',
  '...11ssS',
  '..6ffffFF',
  '..66fffffFF',
  '..666666ff',
] };

export const LEG_R_STANCE: PartDef = { ox: -9, oy: 0, rows: [
  '.......33ppp',
  '......333ppp',
  '......33ppp',
  '.....333ppp',
  '.....333pp',
  '....333pp',
  '....333pp',
  '...333pp',
  '...3333p',
  '...111s',
  '..111s',
  '..111s',
  '..11ss',
  '.111s',
  '.111s',
  '.11ss',
  '.11s',
  '666ff',
  '6666fff',
  '666666',
] };

export const LEG_STRAIGHT: PartDef = { ox: -3, oy: 0, rows: [
  '3ppppPP',
  '3ppppPP',
  '33pppPP',
  '33pppPP',
  '.3pppPP',
  '.3pppP',
  '.33ppP',
  '.33ppP',
  '.3333p',
  '.1ssS',
  '.1ssS',
  '.1ssS',
  '.11sS',
  '.11s',
  '.11s',
  '.11sS',
  '.11sS',
  '6fffFF',
  '6ffffFF',
  '666666',
] };

/** Agachado: coxa à frente, canela vertical (base do pé = quadril + 10). */
export const LEG_KNEEL_F: PartDef = { ox: -2, oy: -3, rows: [
  '..ppppPPPP',
  '.3ppppppPPP',
  '33pppppppPP1sS',
  '33pppppppp31sSS',
  '.333ppppp331ssS',
  '..33333333.11sS',
  '...........11sS',
  '...........11sS',
  '...........11sS',
  '...........11ss',
  '..........11ssS',
  '..........6ffffFF',
  '.........66fffffFF',
  '.........6666666',
] };

export const LEG_KNEEL_R: PartDef = { ox: -12, oy: -2, rows: [
  '..........33pp',
  '.........333ppp',
  '........3333pp',
  '.......3333pp',
  '......3333pp',
  '.....3333pp',
  '.....33333p',
  '...1111ss',
  '..111sss',
  '.111ss',
  '6ffF1s',
  '6fffF',
  '66666',
] };

/** Chute médio horizontal (sola à frente). */
export const LEG_KICK_MID: PartDef = { ox: -2, oy: -7, rows: [
  '....................6fFF',
  '....................6ffFF',
  '..............1sssSS6ffFF',
  '.....pppPPPP1sssSSSS6ffFF',
  '..pppppppPPPP11ssSSS66fff',
  '3ppppppppppPP1sssss1666ff',
  '33pppppppppp3311111.6666',
  '333ppppppp33',
  '.333pppp333',
  '..33333',
] };

/** Chute alto em diagonal. */
export const LEG_KICK_HIGH: PartDef = { ox: -2, oy: -14, rows: [
  '............................fFF',
  '...........................6ffFF',
  '......................1sSS6fffFF',
  '....................1ssSSS66fff',
  '..................11sssSS666',
  '................11sssSSS',
  '..............11sssSSS',
  '...........pPPP1ssSS',
  '.........ppPPPPP1s',
  '.......pppPPPPP',
  '.....ppppPPPPP',
  '...3ppppPPPPP',
  '.33ppppPPPP',
  '333ppppPPP',
  '333pppPP',
  '3333ppP',
  '.33333',
] };

/** Rasteira rente ao chão. */
export const LEG_SWEEP: PartDef = { ox: -2, oy: -2, rows: [
  'ppPP',
  '3pppPPP',
  '33pppppPP',
  '.333pppppPP',
  '..3333pppppPP',
  '....33333ppppP',
  '......333333p1sSS',
  '..........3311ssSSSSSSSSSS6fF',
  '............111ssssssssss6ffFF',
  '.............1111111111116fffF',
  '..........................666f',
  '..........................6666',
] };

// ---------- braços (âncora = ombro) ----------
export const ARM_F_GUARD: PartDef = { ox: -3, oy: -8, rows: [
  '.........gGGg',
  '........gGGGGg',
  '........ggGGGg',
  '........gggGGg',
  '........55gggg',
  '.........555g',
  '..1sS....bbB',
  '.1ssSS...sSS',
  '11sssSS..sSSS',
  '11sssSS..1sSS',
  '11ssssS..1sSS',
  '.11sssSS.1ssS',
  '..11sssS.1ssS',
  '...11ssSS1ssS',
  '....11ssS1ssS',
  '.....111ss1sS',
  '......1111ss',
  '.......111',
] };

export const ARM_R_GUARD: PartDef = { ox: -3, oy: -2, rows: [
  '..11s',
  '.111ss',
  '11111s',
  '1111ss',
  '.1111s',
  '.1111s.....ggg',
  '.11111....gggGg',
  '..1111....ggggg',
  '..1111sssss5ggg',
  '..111sssssS55g',
  '...111111115',
  '....1111',
] };

export const ARM_JAB: PartDef = { ox: -3, oy: -4, rows: [
  '..1SS..........ggGGg',
  '.1sSSSs...ssS.gggGGGg',
  '11ssSSSSSSSSSbgggggGg',
  '11sssssSSSSSSbggggggg',
  '111ssssssssssb5ggggg5',
  '.1111ss11sss1b55555g',
  '..1111111111..5555',
] };

export const ARM_R_CHAMBER: PartDef = { ox: -6, oy: -2, rows: [
  '.....11s',
  '....1111s',
  '...11111s',
  '...11111',
  '...1111s',
  '..11111',
  '..1111s',
  '.11111',
  '.1111s',
  '.11111ss.gGg',
  '..111111sgggg',
  '...1111115ggg',
  '.......555',
] };

export const ARM_PUSH: PartDef = { ox: -3, oy: -3, rows: [
  '..1sS',
  '.1ssSSS',
  '11sssSSSS',
  '111ssssSSSSS',
  '.1111sssssSSSS',
  '...1111ssssssSSb',
  '.....111111sssSbgGG',
  '........1111111bgGGg',
  '..............bggggg',
  '...............5555g',
  '................55',
] };

export const ARM_UP: PartDef = { ox: -2, oy: -14, rows: [
  '......gGGg',
  '.....gGGGGg',
  '.....ggGGGg',
  '.....gggGgg',
  '......55gg',
  '......bbB',
  '.....1sSS',
  '.....1sSS',
  '....1ssS',
  '....1ssSS',
  '...11ssS',
  '...1sssS',
  '..11ssSS',
  '.11sssSS',
  '111ssSS',
  '.11sssS',
  '..111s',
] };

export const ARM_HANG: PartDef = { ox: -3, oy: -2, rows: [
  '..1sS',
  '.1ssSS',
  '11sssS',
  '11sssS',
  '.11ssS',
  '.11ssS',
  '.11ss',
  '11sss',
  '11ssS',
  '11ss',
  '11ss',
  '1sss',
  '5ggG',
  '5ggg',
  '.55',
] };
