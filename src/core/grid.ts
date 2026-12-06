import type { MapDef, TileDef } from '../schemas/content';

/** Onde dá para andar. Vem do mapa (dados), não vai para o save. */
export interface WalkGrid {
  width: number;
  height: number;
  walkable(x: number, y: number): boolean;
}

export function gridFromMap(map: MapDef, tiles: TileDef[]): WalkGrid {
  const walk = new Map(tiles.map((t) => [t.id, t.walkable]));
  const rows = map.rows;
  const height = rows.length;
  const width = rows[0]!.length;
  const cells = rows.map((row) => [...row].map((symbol) => walk.get(map.legend[symbol] ?? '') ?? false));
  return {
    width,
    height,
    walkable: (x, y) => x >= 0 && y >= 0 && x < width && y < height && cells[y]![x]!,
  };
}

/** Grade toda livre, usada quando não há mapa (testes antigos da E0). */
export function openGrid(width: number, height: number): WalkGrid {
  return { width, height, walkable: (x, y) => x >= 0 && y >= 0 && x < width && y < height };
}
