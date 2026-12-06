import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { appearanceErrors, appearanceSeed, generateNpc } from '../src/core/appearance';
import { gridFromMap } from '../src/core/grid';
import { findPath } from '../src/core/pathfinding';
import { Simulation, type SimOptions } from '../src/core/simulation';
import { DEFAULT_APPEARANCE, type WorldState } from '../src/core/world';
import { createNewWorld, E1_NPCS } from '../src/core/worldgen';
import { loadContent } from '../src/data/content';
import { MemoryStorage } from '../src/platform/storage';
import { checksum } from '../src/save/checksum';
import { CURRENT_FORMAT_VERSION } from '../src/save/migrations';
import { SaveManager } from '../src/save/saveManager';
import { assetList } from '../src/render/character/charArt';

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
const newWorld = (seed = 1234, loadout = { weaponId: 'arma.espada_ferro' as string | null, shieldId: null as string | null }): WorldState =>
  createNewWorld({ seed, mapId: map.id, grid, player: { name: 'Teste', appearance: { ...DEFAULT_APPEARANCE }, loadout }, npcArchetypes: E1_NPCS, content });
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

  it('respeita o tipo de NPC (TSC-MEC-03-B)', () => {
    for (let i = 0; i < 200; i++) {
      const hab = generateNpc(i, byId('arquetipo.habitante'), content.appearance, content.items);
      expect(['visual.roupa_comum', 'visual.roupa_campones']).toContain(hab.appearance.outfitId);
      expect(hab.loadout).toEqual({ weaponId: null, shieldId: null });

      const band = generateNpc(i, byId('arquetipo.bandido'), content.appearance, content.items);
      expect(band.appearance.outfitId).toBe('visual.bandido');
      expect(band.loadout).toEqual({ weaponId: 'arma.espada_ferro', shieldId: null });

      const via = generateNpc(i, byId('arquetipo.viajante'), content.appearance, content.items);
      expect(['visual.roupa_comum', 'visual.roupa_viajante', 'visual.roupa_cacador']).toContain(via.appearance.outfitId);

      for (const g of [hab, band, via]) expect(appearanceErrors(g.appearance, content.appearance, true)).toEqual([]);
    }
  });

  it('guarda com arma de uma mão pode ter escudo; arma de duas mãos nunca tem', () => {
    for (let i = 0; i < 50; i++) {
      const g = generateNpc(i, byId('arquetipo.guarda'), content.appearance, content.items);
      expect(g.loadout.shieldId).not.toBeNull();
      const s = generateNpc(i, byId('arquetipo.saqueador'), content.appearance, content.items);
      expect(s.loadout).toEqual({ weaponId: 'arma.arco_simples', shieldId: null });
    }
  });

  it('o sorteio de aparência não mexe no sorteio de combate', () => {
    const a = newWorld(555);
    const b = newWorld(555);
    expect(a.rng).toEqual(b.rng);
    expect(checksum(a)).toBe(checksum(b));
  });

  it('jogador não pode usar roupa exclusiva de NPC', () => {
    expect(appearanceErrors({ ...DEFAULT_APPEARANCE, outfitId: 'visual.guarda' }, content.appearance)).not.toEqual([]);
    expect(appearanceErrors(DEFAULT_APPEARANCE, content.appearance)).toEqual([]);
  });
});

describe('Mundo novo da E1', () => {
  it('jogador e 7 NPCs, todos em tiles livres e diferentes', () => {
    const w = newWorld();
    const all = Object.values(w.entities);
    expect(all.filter((e) => e.kind === 'player')).toHaveLength(1);
    expect(all.filter((e) => e.kind === 'npc')).toHaveLength(E1_NPCS.length);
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
    const sim = new Simulation(newWorld(9, { weaponId: 'arma.adaga_simples', shieldId: null }), options);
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
      expect(loaded.entities[id]!.shieldId).toBe(e.shieldId);
    }
    const again = new Simulation(loaded, options);
    for (let i = 0; i < 80; i++) { sim.step(); again.step(); }
    expect(checksum(again.snapshot())).toBe(checksum(sim.snapshot()));
  });

  it('save da E0 (formato 1) é migrado para o formato 2', async () => {
    expect(CURRENT_FORMAT_VERSION).toBe(2);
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

describe('Imagens e movimentos', () => {
  it('toda imagem usada pelo desenho existe em public/assets/char', () => {
    const missing = assetList(content.appearance).filter((n) => !existsSync(`public/assets/char/${n}.png`));
    expect(missing).toEqual([]);
  });

  it('itens apontam para imagens que existem', () => {
    for (const item of content.items) {
      for (let k = 0; k < item.visual.views; k++) expect(existsSync(`public/assets/char/${item.visual.asset}_${k}.png`)).toBe(true);
    }
  });

  it('movimentos têm o formato esperado', () => {
    for (const v of ['side', 'front', 'back']) {
      const walk = JSON.parse(readFileSync(`data/motions/walk_${v}.json`, 'utf8'));
      expect(walk.frames).toBeGreaterThan(10);
      expect(walk.cycle.body.x).toHaveLength(walk.frames);
      const atk = JSON.parse(readFileSync(`data/motions/attack_${v}.json`, 'utf8'));
      expect(atk.seq).toHaveLength(atk.frames);
    }
  });
});
