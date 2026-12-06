import type { RngState } from './rng';

/** Posição em tiles (unidades lógicas, nunca pixels). */
export interface Vec2 {
  x: number;
  y: number;
}

/** Para onde o personagem está virado. A esquerda é a direita espelhada no desenho. */
export type Facing = 'front' | 'back' | 'left' | 'right';

/**
 * Aparência: só IDs de dados (TSC-DIR-03, TSC-MEC-03-C). Não dá atributos
 * e nunca é sorteada de novo ao carregar. O tronco não fica aqui: ele mostra
 * a proteção equipada (Entity.armorId).
 */
export interface Appearance {
  raceId: string;
  skinColorId: string;
  eyesId: string;
  hairId: string | null;
  hairColorId: string;
  /** Cor do tecido: pinta só as partes de pano, nunca metal ou couro. */
  clothColorId: string;
  /** Peça de cabeça cosmética (capuz, chapéu, faixa, elmo). */
  headgearId: string | null;
  headgearColorId: string | null;
  /** Faixa de potência desenhada sobre qualquer proteção. */
  insigniaId: string | null;
}

/** Atributos fundamentais (TSC-MEC-01). */
export interface Attributes {
  for: number;
  agi: number;
  vig: number;
  men: number;
}

export interface AbilitySlots {
  /** Habilidades que o personagem conhece. */
  known: string[];
  /** Três espaços equipáveis (null = vazio). */
  equipped: (string | null)[];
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
  /** Proteção do tronco equipada (ela é o que aparece no corpo). */
  armorId: string | null;
  weaponId: string | null;
  shieldId: string | null;
  /** Classe de origem (TSC-MEC-04). Só registro; nunca limita nada. */
  originClassId: string | null;
  /** Atributos atuais. null = personagem anterior à E2 (ainda sem atributos). */
  attributes: Attributes | null;
  hp: number | null;
  mana: number | null;
  abilities: AbilitySlots;
  /** IDs de itens carregados (16 espaços na TSC-MEC-01). */
  inventory: string[];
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
  /** Partida normal ou cenário técnico de testes (este nunca grava no save normal). */
  scenario: 'normal' | 'tecnico';
}

/** Aparência padrão (humano com cabelo e olhos simples). */
export const DEFAULT_APPEARANCE: Appearance = {
  raceId: 'raca.humano',
  skinColorId: 'cor.pele_media',
  eyesId: 'olhos.oval',
  hairId: 'cabelo.topete',
  hairColorId: 'cor.cabelo_castanho',
  clothColorId: 'cor.tecido_marrom',
  headgearId: null,
  headgearColorId: null,
  insigniaId: null,
};

export const EMPTY_ABILITIES = (): AbilitySlots => ({ known: [], equipped: [null, null, null] });
