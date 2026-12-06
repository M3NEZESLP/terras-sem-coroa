import type { AppearanceContent, ArchetypeDef, ItemDef } from '../schemas/content';
import { appearanceSeed, generateNpc, type Loadout } from './appearance';
import type { WalkGrid } from './grid';
import { Rng, seedRng } from './rng';
import type { Appearance, Entity, Vec2, WorldState } from './world';

/** NPCs do mapa de teste da E1 (TSC-MEC-03-B: habitante, viajante, bandido). */
export const E1_NPCS: readonly string[] = [
  'arquetipo.habitante', 'arquetipo.habitante', 'arquetipo.habitante',
  'arquetipo.viajante', 'arquetipo.viajante',
  'arquetipo.bandido', 'arquetipo.bandido',
];

export interface NewWorldOptions {
  seed: number;
  mapId: string;
  grid: WalkGrid;
  player: { name: string; appearance: Appearance; loadout: Loadout };
  npcArchetypes: readonly string[];
  content: { appearance: AppearanceContent; items: ItemDef[]; archetypes: ArchetypeDef[] };
}

/** Cria um mundo novo: jogador no centro e NPCs sorteados (posição e aparência pela semente). */
export function createNewWorld(o: NewWorldOptions): WorldState {
  const place = new Rng(seedRng(o.seed ^ 0x1234567));
  const taken = new Set<string>();
  const freeTile = (cx: number, cy: number, radius: number): Vec2 => {
    for (let i = 0; i < 200; i++) {
      const x = cx + Math.floor(place.next() * (radius * 2 + 1)) - radius;
      const y = cy + Math.floor(place.next() * (radius * 2 + 1)) - radius;
      if (o.grid.walkable(x, y) && !taken.has(`${x},${y}`)) {
        taken.add(`${x},${y}`);
        return { x, y };
      }
    }
    for (let y = 0; y < o.grid.height; y++) for (let x = 0; x < o.grid.width; x++) {
      if (o.grid.walkable(x, y) && !taken.has(`${x},${y}`)) { taken.add(`${x},${y}`); return { x, y }; }
    }
    throw new Error('mapa sem espaço livre');
  };
  const center = { x: Math.floor(o.grid.width / 2), y: Math.floor(o.grid.height / 2) };
  const entity = (id: string, kind: Entity['kind'], name: string, archetypeId: string | null, pos: Vec2, appearance: Appearance, loadout: Loadout): Entity => ({
    id, kind, name, archetypeId, postureId: 'posture.defensive',
    pos: { ...pos }, prevPos: { ...pos }, target: null, path: [], speed: kind === 'player' ? 2.25 : 1.6,
    facing: 'front', appearance, weaponId: loadout.weaponId, shieldId: loadout.shieldId, action: null,
    wander: kind === 'npc' ? { home: { ...pos }, radius: 4, nextTick: 10 + Math.floor(place.next() * 40) } : null,
  });

  const entities: Record<string, Entity> = {};
  entities['char.player'] = entity('char.player', 'player', o.player.name, null, freeTile(center.x, center.y, 1), o.player.appearance, o.player.loadout);
  o.npcArchetypes.forEach((archetypeId, i) => {
    const archetype = o.content.archetypes.find((a) => a.id === archetypeId);
    if (!archetype) throw new Error(`arquétipo inexistente: ${archetypeId}`);
    const { appearance, loadout } = generateNpc(appearanceSeed(o.seed, i), archetype, o.content.appearance, o.content.items);
    const id = `npc.${String(i + 1).padStart(3, '0')}`;
    entities[id] = entity(id, 'npc', archetype.name, archetype.id, freeTile(center.x, center.y, 7), appearance, loadout);
  });

  return {
    mapId: o.mapId,
    mapWidth: o.grid.width,
    mapHeight: o.grid.height,
    seed: o.seed >>> 0,
    tick: 0,
    rng: seedRng(o.seed),
    entities,
  };
}
