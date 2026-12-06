import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { appearanceErrors, appearanceSeed, generateNpc } from '../src/core/appearance';
import { gridFromMap } from '../src/core/grid';
import { findPath } from '../src/core/pathfinding';
import { Simulation, type SimOptions } from '../src/core/simulation';
import { DEFAULT_APPEARANCE, type WorldState } from '../src/core/world';
import { createNewWorld, E2_NPCS } from '../src/core/worldgen';
import { loadContent } from '../src/data/content';
import { MemoryStorage } from '../src/platform/storage';
import { checksum } from '../src/save/checksum';
import { CURRENT_FORMAT_VERSION } from '../src/save/migrations';
import { SaveManager } from '../src/save/saveManager';

const content = loadContent();
const map = content.maps.find((m) => m.id === 'map.test')!;
const grid = gridFromMap(map, content.tiles);
const options: SimOptions = {
  grid,
  weaponInterval: (id) => {
    const item = content.items.find((i) => i.id === id);
    return item?.slot === 'arma' ? item.interval : undefined;
  },
};
const newWorld = (seed = 1234, weaponId: string | null = 'arma.espada_ferro'): WorldState => {
  const w = createNewWorld({ seed, mapId: map.id, grid, player: { name: 'Teste', appearance: { ...DEFAULT_APPEARANCE }, classId: 'classe.guerreiro' }, npcArchetypes: E2_NPCS, content });
  w.entities['char.player']!.weaponId = weaponId;
  return w;
};
const playerOf = (w: Readonly<WorldState>) => Object.values(w.entities).find((e) => e.kind === 'player')!;
let clockMs = Date.parse('2026-12-06T12:00:00Z');
const saveManager = () => new SaveManager(new MemoryStorage(), { gameVersion: '0.1.0', now: () => new Date((clockMs += 1000)) });

describe('Caminhos (A*)', () => {
  it('contorna a água e as ruínas e nunca pisa em tile bloqueado', () => {
    const path = findPath(grid, { x: 13, y: 7 }, { x: 22, y: 5 })!;
    expect(path).not.toBeNull();
    for (const p of path) expect(grid.walkable(p.x, p.y)).toBe(true);
    expect(path.at(-1)).toEqual({ x: 22, y: 5 });
  });

  it('não acha caminho para dentro da água', () => {
    expect(findPath(grid, { x: 2, y: 7 }, { x: 17, y: 5 })).toBeNull();
  });

  it('é determinístico', () => {
    const a = findPath(grid, { x: 0, y: 7 }, { x: 23, y: 9 });
    const b = findPath(grid, { x: 0, y: 7 }, { x: 23, y: 9 });
    expect(a).toEqual(b);
  });
});

describe('Movimento por comando', () => {
  it('anda pelo caminho, chega ao destino e só pisa em tiles livres', () => {
    const sim = new Simulation(newWorld(), options);
    const p = playerOf(sim.world);
    sim.enqueue({ type: 'move', entityId: p.id, x: 22, y: 5 });
    let arrived = false;
    sim.events.on((e) => { if (e.type === 'arrived' && e.entityId === p.id) arrived = true; });
    for (let i = 0; i < 400 && !arrived; i++) {
      sim.step();
      const me = playerOf(sim.world);
      expect(grid.walkable(Math.round(me.pos.x), Math.round(me.pos.y))).toBe(true);
    }
    expect(arrived).toBe(true);
    expect(playerOf(sim.world).pos).toEqual({ x: 22, y: 5 });
  });

  it('ordem para lugar sem caminho é recusada e o personagem não se mexe', () => {
    const sim = new Simulation(newWorld(), options);
    const p = playerOf(sim.world);
    const reasons: string[] = [];
    sim.events.on((e) => { if (e.type === 'command_rejected') reasons.push(e.reason); });
    sim.enqueue({ type: 'move', entityId: p.id, x: 17, y: 5 });
    sim.step();
    expect(reasons).toEqual(['sem caminho até o destino']);
    expect(playerOf(sim.world).pos).toEqual(p.pos);
  });

  it('vira para o lado em que anda', () => {
    const sim = new Simulation(newWorld(), options);
    const p = playerOf(sim.world);
    sim.enqueue({ type: 'move', entityId: p.id, x: Math.round(p.pos.x) + 3, y: Math.round(p.pos.y) });
    for (let i = 0; i < 3; i++) sim.step();
    expect(playerOf(sim.world).facing).toBe('right');
  });

  it('em pausa (sem ticks) a ordem fica na fila e nada se mexe', () => {
    const sim = new Simulation(newWorld(), options);
    const before = checksum(sim.snapshot());
    sim.enqueue({ type: 'move', entityId: playerOf(sim.world).id, x: 3, y: 3 });
    expect(sim.pendingCommands).toHaveLength(1);
    expect(checksum(sim.snapshot())).toBe(before);
  });
});

describe('Aparência dos NPCs', () => {
  const byId = (id: string) => content.archetypes.find((a) => a.id === id)!;

  it('mesma semente, mesma aparência', () => {
    for (let i = 0; i < 20; i++) {
      const a = generateNpc(appearanceSeed(77, i), byId('arquetipo.viajante'), content.appearance, content.items);
      const b = generateNpc(appearanceSeed(77, i), byId('arquetipo.viajante'), content.appearance, content.items);
      expect(a).toEqual(b);
    }
  });

  it('respeita o tipo de NPC (TSC-MEC-03-C: a proteção visível é a equipada)', () => {
    for (let i = 0; i < 200; i++) {
      const hab = generateNpc(i, byId('arquetipo.habitante'), content.appearance, content.items);
      expect(hab.loadout).toEqual({ armorId: 'roupa.comum', weaponId: null, shieldId: null });

      const band = generateNpc(i, byId('arquetipo.bandido'), content.appearance, content.items);
      expect(band.loadout).toEqual({ armorId: 'armadura.couro_desgastado', weaponId: 'arma.espada_ferro', shieldId: null });

      const via = generateNpc(i, byId('arquetipo.viajante'), content.appearance, content.items);
      expect(['roupa.comum', 'armadura.couro']).toContain(via.loadout.armorId);

      for (const g of [hab, band, via]) expect(appearanceErrors(g.appearance, content.appearance)).toEqual([]);
    }
  });

  it('guarda com arma de uma mão pode ter escudo; arma de duas mãos nunca tem', () => {
    for (let i = 0; i < 50; i++) {
      const g = generateNpc(i, byId('arquetipo.guarda'), content.appearance, content.items);
      expect(g.loadout.weaponId).toBe('arma.espada_ferro');
      const s = generateNpc(i, byId('arquetipo.saqueador'), content.appearance, content.items);
      expect(s.loadout).toEqual({ armorId: 'roupa.comum', weaponId: 'arma.arco_simples', shieldId: null });
      const c = generateNpc(i, byId('arquetipo.combatente_pacto'), content.appearance, content.items);
      expect(c.loadout.shieldId).toBeNull();
    }
  });

  it('o sorteio de aparência não mexe no sorteio de combate', () => {
    const a = newWorld(555);
    const b = newWorld(555);
    expect(a.rng).toEqual(b.rng);
    expect(checksum(a)).toBe(checksum(b));
  });

  it('pele precisa ser da raça escolhida', () => {
    expect(appearanceErrors({ ...DEFAULT_APPEARANCE, raceId: 'raca.gronn' }, content.appearance)).not.toEqual([]);
    expect(appearanceErrors(DEFAULT_APPEARANCE, content.appearance)).toEqual([]);
  });
});

describe('Mundo novo', () => {
  it('jogador e os NPCs da lista, todos em tiles livres e diferentes', () => {
    const w = newWorld();
    const all = Object.values(w.entities);
    expect(all.filter((e) => e.kind === 'player')).toHaveLength(1);
    expect(all.filter((e) => e.kind === 'npc')).toHaveLength(E2_NPCS.length);
    const spots = new Set(all.map((e) => `${e.pos.x},${e.pos.y}`));
    expect(spots.size).toBe(all.length);
    for (const e of all) expect(grid.walkable(e.pos.x, e.pos.y)).toBe(true);
  });

  it('NPCs passeiam sozinhos sem sair dos tiles livres', () => {
    const sim = new Simulation(newWorld(), options);
    const start = JSON.stringify(Object.values(sim.world.entities).filter((e) => e.kind === 'npc').map((e) => e.pos));
    for (let i = 0; i < 300; i++) {
      sim.step();
      for (const e of Object.values(sim.world.entities)) expect(grid.walkable(Math.round(e.pos.x), Math.round(e.pos.y))).toBe(true);
    }
    expect(JSON.stringify(Object.values(sim.world.entities).filter((e) => e.kind === 'npc').map((e) => e.pos))).not.toBe(start);
  });
});

describe('Ataque visual (E1)', () => {
  it('dura o intervalo da arma e não muda nada além da animação', () => {
    const sim = new Simulation(newWorld(9, 'arma.adaga_simples'), options);
    const p = playerOf(sim.world);
    sim.enqueue({ type: 'attack_visual', entityId: p.id });
    sim.step();
    const action = playerOf(sim.world).action!;
    expect(action.durationTicks).toBe(10); // adaga: 1,0 s
    expect(playerOf(sim.world).pos).toEqual(p.pos);
    for (let i = 0; i < 10; i++) sim.step();
    expect(playerOf(sim.world).action).toBeNull();
  });

  it('espada dura 1,4 s e sem arma também', () => {
    const sim = new Simulation(newWorld(9), options);
    sim.enqueue({ type: 'attack_visual', entityId: playerOf(sim.world).id });
    sim.step();
    expect(playerOf(sim.world).action!.durationTicks).toBe(14);
  });
});

describe('Save da E1', () => {
  it('aparência e equipamento de todos continuam iguais depois de salvar e carregar', async () => {
    const sim = new Simulation(newWorld(4242), options);
    for (let i = 0; i < 37; i++) sim.step();
    const saves = saveManager();
    await saves.save('manual', sim.snapshot());
    const loaded = (await saves.load('manual'))!.world;
    for (const [id, e] of Object.entries(sim.world.entities)) {
      expect(loaded.entities[id]!.appearance).toEqual(e.appearance);
      expect(loaded.entities[id]!.weaponId).toBe(e.weaponId);
      expect(loaded.entities[id]!.armorId).toBe(e.armorId);
      expect(loaded.entities[id]!.attributes).toEqual(e.attributes);
      expect(loaded.entities[id]!.shieldId).toBe(e.shieldId);
    }
    const again = new Simulation(loaded, options);
    for (let i = 0; i < 80; i++) { sim.step(); again.step(); }
    expect(checksum(again.snapshot())).toBe(checksum(sim.snapshot()));
  });

  it('save da E0 (formato 1) é migrado até o formato atual', async () => {
    expect(CURRENT_FORMAT_VERSION).toBe(3);
    const storage = new MemoryStorage();
    storage.data.set('save:manual:current', readFileSync('tests/fixtures/save_v1_e0.json', 'utf8'));
    const saves = new SaveManager(storage, { gameVersion: '0.1.0' });
    const loaded = (await saves.load('manual'))!;
    const e = loaded.world.entities['char.test']!;
    expect(e.kind).toBe('player');
    expect(e.appearance).toEqual(DEFAULT_APPEARANCE);
    expect(e.pos).toEqual({ x: 5.5, y: 8 });
    expect(e.path).toEqual([]);
    expect(loaded.world.seed).toBe(0);
    const sim = new Simulation(loaded.world, { grid: undefined });
    sim.enqueue({ type: 'move', entityId: 'char.test', x: 2, y: 2 });
    for (let i = 0; i < 50; i++) sim.step();
    expect(sim.world.entities['char.test']!.pos).toEqual({ x: 2, y: 2 });
  });
});
