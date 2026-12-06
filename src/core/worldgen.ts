import type { AppearanceContent, ArchetypeDef, ClassDef, ItemDef, TestCharDef } from '../schemas/content';
import { appearanceSeed, generateNpc } from './appearance';
import { createFromClass, createNpc, createTestChar } from './character';
import type { WalkGrid } from './grid';
import { Rng, seedRng } from './rng';
import type { Appearance, Entity, Vec2, WorldState } from './world';

/** NPCs do mapa de teste (TSC-MEC-03-C + uma amostra de cada potência, TSC-DIR-03). */
export const E2_NPCS: readonly string[] = [
  'arquetipo.habitante', 'arquetipo.habitante', 'arquetipo.habitante',
  'arquetipo.viajante', 'arquetipo.viajante',
  'arquetipo.bandido', 'arquetipo.bandido',
  'arquetipo.guarda', 'arquetipo.guarda',
  'arquetipo.combatente_pacto', 'arquetipo.combatente_pacto',
];

export interface WorldContent {
  appearance: AppearanceContent;
  items: ItemDef[];
  archetypes: ArchetypeDef[];
  classes: ClassDef[];
  testChars: TestCharDef[];
}

export interface NewWorldOptions {
  seed: number;
  mapId: string;
  grid: WalkGrid;
  player: { name: string; appearance: Appearance; classId: string };
  npcArchetypes: readonly string[];
  content: WorldContent;
}

/** Sorteia tiles livres e diferentes, perto de um centro (pela semente do mundo). */
function placer(grid: WalkGrid, seed: number) {
  const place = new Rng(seedRng(seed ^ 0x1234567));
  const taken = new Set<string>();
  const freeTile = (cx: number, cy: number, radius: number): Vec2 => {
    for (let i = 0; i < 200; i++) {
      const x = cx + Math.floor(place.next() * (radius * 2 + 1)) - radius;
      const y = cy + Math.floor(place.next() * (radius * 2 + 1)) - radius;
      if (grid.walkable(x, y) && !taken.has(`${x},${y}`)) {
        taken.add(`${x},${y}`);
        return { x, y };
      }
    }
    for (let y = 0; y < grid.height; y++) for (let x = 0; x < grid.width; x++) {
      if (grid.walkable(x, y) && !taken.has(`${x},${y}`)) { taken.add(`${x},${y}`); return { x, y }; }
    }
    throw new Error('mapa sem espaço livre');
  };
  return { place, freeTile, center: { x: Math.floor(grid.width / 2), y: Math.floor(grid.height / 2) } };
}

function addNpcs(o: { seed: number; grid: WalkGrid; npcArchetypes: readonly string[]; content: WorldContent }, entities: Record<string, Entity>, p: ReturnType<typeof placer>): void {
  o.npcArchetypes.forEach((archetypeId, i) => {
    const archetype = o.content.archetypes.find((a) => a.id === archetypeId);
    if (!archetype) throw new Error(`arquétipo inexistente: ${archetypeId}`);
    const { appearance, loadout } = generateNpc(appearanceSeed(o.seed, i), archetype, o.content.appearance, o.content.items);
    const id = `npc.${String(i + 1).padStart(3, '0')}`;
    const pos = p.freeTile(p.center.x, p.center.y, 7);
    entities[id] = createNpc({ id, kind: 'npc', name: archetype.name, pos, appearance }, archetype.id, loadout, o.content.items,
      { home: { ...pos }, radius: 4, nextTick: 10 + Math.floor(p.place.next() * 40) });
  });
}

/** Partida normal: só o personagem criado pelo jogador + NPCs sorteados (TSC-MEC-04 item 8). */
export function createNewWorld(o: NewWorldOptions): WorldState {
  const p = placer(o.grid, o.seed);
  const cls = o.content.classes.find((c) => c.id === o.player.classId);
  if (!cls) throw new Error(`classe inexistente: ${o.player.classId}`);
  const entities: Record<string, Entity> = {};
  entities['char.player'] = createFromClass(
    { id: 'char.player', kind: 'player', name: o.player.name, pos: p.freeTile(p.center.x, p.center.y, 1), appearance: o.player.appearance },
    cls, o.content.items,
  );
  addNpcs(o, entities, p);
  return { mapId: o.mapId, mapWidth: o.grid.width, mapHeight: o.grid.height, seed: o.seed >>> 0, tick: 0, rng: seedRng(o.seed), entities, scenario: 'normal' };
}

/**
 * Cenário técnico (separado da partida normal): Aren, Lysa e Miran juntos,
 * para testar grupo, seleção e ordens. Nunca grava por cima do save normal.
 */
export function createTechnicalWorld(o: { seed: number; mapId: string; grid: WalkGrid; content: WorldContent }): WorldState {
  const p = placer(o.grid, o.seed);
  const entities: Record<string, Entity> = {};
  for (const t of o.content.testChars) {
    const e = createTestChar(t, p.freeTile(p.center.x, p.center.y, 2), o.content.items);
    entities[e.id] = e;
  }
  addNpcs({ ...o, npcArchetypes: ['arquetipo.bandido', 'arquetipo.saqueador', 'arquetipo.guarda', 'arquetipo.combatente_pacto'] }, entities, p);
  return { mapId: o.mapId, mapWidth: o.grid.width, mapHeight: o.grid.height, seed: o.seed >>> 0, tick: 0, rng: seedRng(o.seed), entities, scenario: 'tecnico' };
}
