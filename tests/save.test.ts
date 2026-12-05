import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { createTestWorld, Simulation } from '../src/core/simulation';
import { IndexedDbStorage, MemoryStorage, type KeyValueStorage } from '../src/platform/storage';
import { checksum } from '../src/save/checksum';
import { migrate } from '../src/save/migrations';
import { SaveManager } from '../src/save/saveManager';

const world = () => createTestWorld(99, 24, 16);
let clockMs = Date.parse('2026-12-05T12:00:00Z');
const manager = (storage: KeyValueStorage = new MemoryStorage(), extra = {}) =>
  new SaveManager(storage, { gameVersion: '0.0.1', now: () => new Date((clockMs += 1000)), ...extra });

describe('Salvamento', () => {
  it('ida e volta: salvar e carregar devolve o mesmo estado', async () => {
    const sim = new Simulation(world());
    sim.enqueue({ type: 'move', entityId: 'char.test', x: 2, y: 3 });
    for (let i = 0; i < 17; i++) sim.step();
    const saves = manager();
    await saves.save('manual', sim.snapshot());
    const loaded = await saves.load('manual');
    expect(loaded?.source).toBe('current');
    expect(checksum(loaded!.world)).toBe(checksum(sim.snapshot()));
  });

  it('continuar do save produz o mesmo futuro que não ter salvo', async () => {
    const a = new Simulation(world());
    a.enqueue({ type: 'move', entityId: 'char.test', x: 20, y: 2 });
    for (let i = 0; i < 10; i++) a.step();
    const saves = manager();
    await saves.save('manual', a.snapshot());
    const b = new Simulation((await saves.load('manual'))!.world);
    for (let i = 0; i < 30; i++) {
      a.step();
      b.step();
    }
    expect(checksum(b.snapshot())).toBe(checksum(a.snapshot()));
  });

  it('guarda o save anterior a cada nova gravação', async () => {
    const storage = new MemoryStorage();
    const saves = manager(storage);
    const first = new Simulation(world());
    await saves.save('manual', first.snapshot());
    first.step();
    await saves.save('manual', first.snapshot());
    expect(storage.data.has('save:manual:current')).toBe(true);
    expect(storage.data.has('save:manual:previous')).toBe(true);
    expect(storage.data.has('save:manual:tmp')).toBe(false);
  });

  it('falha na gravação mantém o último save válido', async () => {
    const storage = new MemoryStorage();
    const saves = manager(storage);
    const sim = new Simulation(world());
    await saves.save('manual', sim.snapshot());
    const good = checksum(sim.snapshot());

    sim.step();
    storage.failPut = (key) => key.endsWith(':tmp');
    await expect(saves.save('manual', sim.snapshot())).rejects.toThrow();
    expect(checksum((await saves.load('manual'))!.world)).toBe(good);
  });

  it('falha ao promover a gravação ainda deixa um save válido', async () => {
    const storage = new MemoryStorage();
    const saves = manager(storage);
    const sim = new Simulation(world());
    await saves.save('manual', sim.snapshot());
    const good = checksum(sim.snapshot());

    sim.step();
    storage.failPut = (key) => key.endsWith(':current');
    await expect(saves.save('manual', sim.snapshot())).rejects.toThrow();
    storage.failPut = null;
    expect(checksum((await saves.load('manual'))!.world)).toBe(good);
  });

  it('save atual corrompido: carrega o anterior', async () => {
    const storage = new MemoryStorage();
    const saves = manager(storage);
    const sim = new Simulation(world());
    await saves.save('manual', sim.snapshot());
    const older = checksum(sim.snapshot());
    sim.step();
    await saves.save('manual', sim.snapshot());

    const text = storage.data.get('save:manual:current')!;
    storage.data.set('save:manual:current', text.replace('"tick":1', '"tick":999'));
    const loaded = await saves.load('manual');
    expect(loaded?.source).toBe('previous');
    expect(checksum(loaded!.world)).toBe(older);
  });

  it('texto que não é save é recusado', async () => {
    const storage = new MemoryStorage();
    storage.data.set('save:manual:current', '{"qualquer":"coisa"}');
    expect(await manager(storage).load('manual')).toBeNull();
  });

  it('loadLatest escolhe o save mais recente entre manual e automático', async () => {
    const saves = manager();
    const sim = new Simulation(world());
    await saves.save('manual', sim.snapshot());
    sim.step();
    await saves.save('auto', sim.snapshot());
    const latest = await saves.loadLatest();
    expect(latest?.slot).toBe('auto');
    expect(latest?.world.tick).toBe(1);
  });

  it('IDs aposentados são trocados ao carregar', async () => {
    const storage = new MemoryStorage();
    await manager(storage).save('manual', world());
    const saves = manager(storage, { redirects: { 'posture.defensive': 'posture.guard' } });
    expect((await saves.load('manual'))!.world.entities['char.test']!.postureId).toBe('posture.guard');
  });

  it('funciona com IndexedDB real (simulado em memória)', async () => {
    const saves = manager(new IndexedDbStorage());
    await saves.save('manual', world());
    expect((await saves.load('manual'))?.world.mapId).toBe('map.test');
  });
});

describe('Migrações', () => {
  const table = {
    1: (d: unknown) => ({ ...(d as object), addedInV2: true }),
    2: (d: unknown) => ({ ...(d as object), addedInV3: 'ok' }),
  };

  it('aplica a cadeia v1 → v2 → v3', () => {
    expect(migrate({ base: 1 }, 1, 3, table)).toEqual({ base: 1, addedInV2: true, addedInV3: 'ok' });
  });

  it('recusa save de versão mais nova', () => {
    expect(() => migrate({}, 4, 3, table)).toThrow(/mais nova/);
  });

  it('acusa migração faltando', () => {
    expect(() => migrate({}, 1, 4, table)).toThrow(/sem migração/);
  });
});
