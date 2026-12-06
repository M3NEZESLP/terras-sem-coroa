import type { RngState } from './rng';

/** Posição em tiles (unidades lógicas, nunca pixels). */
export interface Vec2 {
  x: number;
  y: number;
}

/** Para onde o personagem está virado. A esquerda é a direita espelhada no desenho. */
export type Facing = 'front' | 'back' | 'left' | 'right';

/**
 * Aparência: só IDs de dados (TSC-ART-02). Não dá atributos (TSC-MEC-03-B)
 * e nunca é sorteada de novo ao carregar.
 */
export interface Appearance {
  bodyId: string;
  skinColorId: string;
  eyesId: string;
  hairId: string | null;
  hairColorId: string;
  outfitId: string | null;
  clothColorId: string;
  shoeColorId: string;
}

/** Ação só visual na E1 (sem dano). O combate de verdade chega na E2. */
export interface VisualAction {
  type: 'attack_visual';
  startTick: number;
  durationTicks: number;
}

/** NPC que passeia perto de casa enquanto não há nada para fazer. */
export interface Wander {
  home: Vec2;
  radius: number;
  nextTick: number;
}

export interface Entity {
  id: string;
  kind: 'player' | 'npc';
  name: string;
  /** Tipo de NPC (ex.: "arquetipo.bandido"); null para o jogador. */
  archetypeId: string | null;
  /** Referência a conteúdo de dados (ex.: "posture.defensive"). */
  postureId: string;
  pos: Vec2;
  /** Posição no tick anterior, usada só para interpolar o desenho. */
  prevPos: Vec2;
  /** Destino final da ordem atual. */
  target: Vec2 | null;
  /** Próximos tiles do caminho até o destino. */
  path: Vec2[];
  /** Velocidade em tiles por segundo. */
  speed: number;
  facing: Facing;
  appearance: Appearance;
  weaponId: string | null;
  shieldId: string | null;
  action: VisualAction | null;
  wander: Wander | null;
}

/**
 * Estado completo do mundo. É exatamente isto que vai para o save.
 * Nunca guarda definições de conteúdo, só IDs.
 */
export interface WorldState {
  mapId: string;
  mapWidth: number;
  mapHeight: number;
  /** Semente do mundo. A aparência dos NPCs sai dela, separada do sorteio de combate. */
  seed: number;
  tick: number;
  rng: RngState;
  entities: Record<string, Entity>;
}

/** Aparência padrão (manequim vestido com roupa comum). */
export const DEFAULT_APPEARANCE: Appearance = {
  bodyId: 'corpo.masculino',
  skinColorId: 'cor.pele_media',
  eyesId: 'olhos.oval',
  hairId: 'cabelo.topete',
  hairColorId: 'cor.cabelo_castanho',
  outfitId: 'visual.roupa_comum',
  clothColorId: 'cor.tecido_marrom',
  shoeColorId: 'cor.sapato_marrom',
};
