import type { Stage } from '../types/game';
import { rioStage } from './rio/index';
import { saoPauloStage } from './saoPaulo/index';
import { brasiliaStage } from './brasilia/index';
import { paraibaStage } from './paraiba/index';

/** Ordem do seletor: Rio, São Paulo, Brasília, Paraíba. */
export const STAGES: Stage[] = [rioStage, saoPauloStage, brasiliaStage, paraibaStage];
