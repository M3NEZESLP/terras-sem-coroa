import { describe, expect, it } from 'vitest';
import { GameClock, MAX_FRAME_MS } from '../src/core/clock';
import { Rng, seedRng } from '../src/core/rng';
import { createTestWorld, Simulation, TICK_RATE } from '../src/core/simulation';
import { checksum } from '../src/save/checksum';

const newSim = (seed = 42) => new Simulation(createTestWorld(seed, 24, 16));

/** Simula N quadros de tempo real com o relógio e a simulação juntos. */
function runFrames(sim: Simulation, clock: GameClock, frames: number, frameMs: number): void {
  for (let i = 0; i < frames; i++) {
    const ticks = clock.advance(frameMs);
    for (let t = 0; t < ticks; t++) sim.step();
  }
}

describe('Relógio', () => {
  it('em pausa não gera nenhum tick', () => {
    const clock = new GameClock();
    clock.setSpeed(0);
    let total = 0;
    for (let i = 0; i < 600; i++) total += clock.advance(16.67);
    expect(total).toBe(0);
  });

  it('1x gera 10 ticks por segundo real e 2x gera 20', () => {
    const one = new GameClock();
    const two = new GameClock();
    two.setSpeed(2);
    let a = 0;
    let b = 0;
    for (let i = 0; i < 100; i++) {
      a += one.advance(10);
      b += two.advance(10);
    }
    expect(a).toBe(TICK_RATE);
    expect(b).toBe(TICK_RATE * 2);
  });

  it(`descarta travadas acima de ${MAX_FRAME_MS} ms`, () => {
    const clock = new GameClock();
    expect(clock.advance(10_000)).toBe(Math.floor((MAX_FRAME_MS / 1000) * TICK_RATE));
  });
});

describe('Simulação', () => {
  it('comandos emitidos em pausa não avançam o tempo', () => {
    const sim = newSim();
    const clock = new GameClock();
    clock.setSpeed(0);
    const before = checksum(sim.snapshot());
    sim.enqueue({ type: 'move', entityId: 'char.test', x: 2, y: 2 });
    runFrames(sim, clock, 300, 16.67);
    expect(sim.tick).toBe(0);
    expect(checksum(sim.snapshot())).toBe(before);
    expect(sim.pendingCommands).toHaveLength(1);
  });

  it('o comando da pausa é aplicado no primeiro tick após despausar', () => {
    const sim = newSim();
    sim.enqueue({ type: 'move', entityId: 'char.test', x: 2, y: 2 });
    sim.step();
    expect(sim.pendingCommands).toHaveLength(0);
    expect(sim.world.entities['char.test']!.target).toEqual({ x: 2, y: 2 });
  });

  it('o personagem chega ao destino na velocidade certa', () => {
    const sim = newSim();
    const start = { ...sim.world.entities['char.test']!.pos };
    sim.enqueue({ type: 'move', entityId: 'char.test', x: start.x + 9, y: start.y });
    // 9 tiles a 2,25 tiles/s = 4 s = 40 ticks
    for (let i = 0; i < 39; i++) sim.step();
    expect(sim.world.entities['char.test']!.target).not.toBeNull();
    sim.step();
    expect(sim.world.entities['char.test']!.pos).toEqual({ x: start.x + 9, y: start.y });
    expect(sim.world.entities['char.test']!.target).toBeNull();
  });

  it('2x não muda o resultado por segundo simulado', () => {
    const order = { type: 'move' as const, entityId: 'char.test', x: 1, y: 3 };
    const a = newSim();
    const b = newSim();
    a.enqueue(order);
    b.enqueue(order);
    const clockA = new GameClock();
    const clockB = new GameClock();
    clockB.setSpeed(2);
    runFrames(a, clockA, 300, 20); // 6 s reais em 1x = 6 s de jogo
    runFrames(b, clockB, 150, 20); // 3 s reais em 2x = 6 s de jogo
    expect(a.tick).toBe(b.tick);
    expect(checksum(a.snapshot())).toBe(checksum(b.snapshot()));
  });

  it('mesma semente e mesmos comandos reproduzem o mesmo resultado', () => {
    const play = (seed: number) => {
      const sim = newSim(seed);
      sim.enqueue({ type: 'move', entityId: 'char.test', x: 3, y: 4 });
      for (let i = 0; i < 25; i++) sim.step();
      sim.enqueue({ type: 'move', entityId: 'char.test', x: 20, y: 1 });
      for (let i = 0; i < 80; i++) sim.step();
      return checksum(sim.snapshot());
    };
    expect(play(7)).toBe(play(7));
    expect(play(7)).not.toBe(play(8));
  });

  it('rejeita comando para entidade inexistente sem quebrar', () => {
    const sim = newSim();
    const events: string[] = [];
    sim.events.on((e) => events.push(e.type));
    sim.enqueue({ type: 'move', entityId: 'char.nao_existe', x: 1, y: 1 });
    sim.step();
    expect(events).toContain('command_rejected');
  });
});

describe('Aleatoriedade com semente', () => {
  it('o estado salvo continua a mesma sequência', () => {
    const rng = new Rng(seedRng(123));
    rng.next();
    rng.next();
    const saved = rng.getState();
    const expected = [rng.next(), rng.next(), rng.next()];
    const restored = new Rng(saved);
    expect([restored.next(), restored.next(), restored.next()]).toEqual(expected);
  });

  it('chance(78.5) fica perto de 78,5% em muitas tentativas', () => {
    const rng = new Rng(seedRng(1));
    let hits = 0;
    for (let i = 0; i < 100_000; i++) if (rng.chance(78.5)) hits++;
    expect(hits / 1000).toBeGreaterThan(77.5);
    expect(hits / 1000).toBeLessThan(79.5);
  });
});
