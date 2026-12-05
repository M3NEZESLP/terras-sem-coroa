import type { RngState } from './rng';

/** Posição em tiles (unidades lógicas, nunca pixels). */
export interface Vec2 {
  x: number;
  y: number;
}

export interface Entity {
  id: string;
  /** Referência a conteúdo de dados (ex.: "posture.defensive"). */
  postureId: string;
  pos: Vec2;
  /** Posição no tick anterior, usada só para interpolar o desenho. */
  prevPos: Vec2;
  target: Vec2 | null;
  /** Velocidade em tiles por segundo. */
  speed: number;
}

/**
 * Estado completo do mundo. É exatamente isto que vai para o save.
 * Nunca guarda definições de conteúdo, só IDs.
 */
export interface WorldState {
  mapId: string;
  mapWidth: number;
  mapHeight: number;
  tick: number;
  rng: RngState;
  entities: Record<string, Entity>;
}
