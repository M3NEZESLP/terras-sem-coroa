import type { Command } from './commands';
import { EventBus } from './events';
import { Rng, seedRng } from './rng';
import type { Entity, WorldState } from './world';

/** Passos fixos da simulação. */
export const TICK_RATE = 10;
export const TICK_SECONDS = 1 / TICK_RATE;

/**
 * Núcleo da simulação em TypeScript puro. Não conhece o Phaser.
 * O tempo só avança quando step() é chamado.
 */
export class Simulation {
  readonly events = new EventBus();
  private queue: Command[] = [];
  private rng: Rng;

  constructor(private state: WorldState) {
    this.rng = new Rng(state.rng);
  }

  /** Tempo simulado em segundos. */
  get timeSeconds(): number {
    return this.state.tick * TICK_SECONDS;
  }

  get tick(): number {
    return this.state.tick;
  }

  get pendingCommands(): readonly Command[] {
    return this.queue;
  }

  /** Leitura do estado (para desenhar). Não altere o retorno. */
  get world(): Readonly<WorldState> {
    return this.state;
  }

  /** Enfileira um comando. Não mexe no tempo nem no estado. */
  enqueue(command: Command): void {
    this.queue.push(command);
  }

  /** Avança exatamente um tick. */
  step(): void {
    const tick = this.state.tick + 1;
    const commands = this.queue;
    this.queue = [];
    for (const command of commands) this.apply(command, tick);

    for (const id of Object.keys(this.state.entities).sort()) {
      const entity = this.state.entities[id]!;
      entity.prevPos = { x: entity.pos.x, y: entity.pos.y };
      this.move(entity, tick);
    }

    this.state.tick = tick;
    this.state.rng = this.rng.getState();
  }

  /** Cópia profunda do estado, pronta para salvar. */
  snapshot(): WorldState {
    this.state.rng = this.rng.getState();
    return structuredClone(this.state);
  }

  private apply(command: Command, tick: number): void {
    switch (command.type) {
      case 'move': {
        const entity = this.state.entities[command.entityId];
        if (!entity) {
          this.events.emit({ type: 'command_rejected', tick, command: command.type, reason: 'entidade inexistente' });
          return;
        }
        const x = clamp(command.x, 0, this.state.mapWidth - 1);
        const y = clamp(command.y, 0, this.state.mapHeight - 1);
        entity.target = { x, y };
        this.events.emit({ type: 'command_applied', tick, command: command.type, entityId: entity.id });
        return;
      }
    }
  }

  /** Movimento em linha reta. Caminhos (A*) chegam na E1. */
  private move(entity: Entity, tick: number): void {
    if (!entity.target) return;
    const dx = entity.target.x - entity.pos.x;
    const dy = entity.target.y - entity.pos.y;
    const dist = Math.hypot(dx, dy);
    const stepLen = entity.speed * TICK_SECONDS;
    if (dist <= stepLen) {
      entity.pos = { x: entity.target.x, y: entity.target.y };
      entity.target = null;
      this.events.emit({ type: 'arrived', tick, entityId: entity.id, x: entity.pos.x, y: entity.pos.y });
      return;
    }
    entity.pos = { x: entity.pos.x + (dx / dist) * stepLen, y: entity.pos.y + (dy / dist) * stepLen };
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Mundo inicial da E0: um personagem de teste no mapa de teste. */
export function createTestWorld(seed: number, mapWidth: number, mapHeight: number): WorldState {
  const start = { x: Math.floor(mapWidth / 2), y: Math.floor(mapHeight / 2) };
  return {
    mapId: 'map.test',
    mapWidth,
    mapHeight,
    tick: 0,
    rng: seedRng(seed),
    entities: {
      'char.test': {
        id: 'char.test',
        postureId: 'posture.defensive',
        pos: { ...start },
        prevPos: { ...start },
        target: null,
        speed: 2.25,
      },
    },
  };
}
