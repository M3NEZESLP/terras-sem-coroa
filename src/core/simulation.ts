import type { Command } from './commands';
import { EventBus } from './events';
import { openGrid, type WalkGrid } from './grid';
import { findPath } from './pathfinding';
import { Rng, seedRng } from './rng';
import { DEFAULT_APPEARANCE, EMPTY_ABILITIES, type Entity, type Facing, type WorldState } from './world';

/** Passos fixos da simulação. */
export const TICK_RATE = 10;
export const TICK_SECONDS = 1 / TICK_RATE;

/** Intervalo do golpe sem arma, em segundos. */
export const UNARMED_INTERVAL = 1.4;

export interface SimOptions {
  /** Onde dá para andar. Sem grade, o mapa todo é livre (como na E0). */
  grid?: WalkGrid;
  /** Intervalo de ataque da arma, em segundos (vem de data/items.json). */
  weaponInterval?: (weaponId: string) => number | undefined;
}

/**
 * Núcleo da simulação em TypeScript puro. Não conhece o Phaser.
 * O tempo só avança quando step() é chamado.
 */
export class Simulation {
  readonly events = new EventBus();
  private queue: Command[] = [];
  private rng: Rng;
  private readonly grid: WalkGrid;

  constructor(private state: WorldState, private readonly options: SimOptions = {}) {
    this.rng = new Rng(state.rng);
    this.grid = options.grid ?? openGrid(state.mapWidth, state.mapHeight);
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
      if (entity.action && tick >= entity.action.startTick + entity.action.durationTicks) entity.action = null;
      if (entity.kind === 'npc') this.wander(entity, tick);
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
    const entity = this.state.entities[command.entityId];
    if (!entity) {
      this.events.emit({ type: 'command_rejected', tick, command: command.type, reason: 'entidade inexistente' });
      return;
    }
    switch (command.type) {
      case 'move': {
        const x = clamp(Math.round(command.x), 0, this.state.mapWidth - 1);
        const y = clamp(Math.round(command.y), 0, this.state.mapHeight - 1);
        if (!this.order(entity, x, y)) {
          this.events.emit({ type: 'command_rejected', tick, command: command.type, reason: 'sem caminho até o destino' });
          return;
        }
        this.events.emit({ type: 'command_applied', tick, command: command.type, entityId: entity.id });
        return;
      }
      case 'attack_visual': {
        if (entity.action) return; // um golpe por vez
        const seconds = (entity.weaponId && this.options.weaponInterval?.(entity.weaponId)) || UNARMED_INTERVAL;
        const durationTicks = Math.max(1, Math.round(seconds * TICK_RATE));
        entity.action = { type: 'attack_visual', startTick: tick, durationTicks };
        entity.path = [];
        entity.target = null;
        this.events.emit({ type: 'attack_visual', tick, entityId: entity.id, durationTicks });
        return;
      }
    }
  }

  /** Calcula o caminho até (x, y). Devolve false se não houver caminho. */
  private order(entity: Entity, x: number, y: number): boolean {
    // Se estiver entre dois tiles, parte do tile para onde já está indo.
    const from = entity.path[0] ?? { x: Math.round(entity.pos.x), y: Math.round(entity.pos.y) };
    const path = findPath(this.grid, from, { x, y });
    if (path === null) return false;
    const onTile = entity.pos.x === from.x && entity.pos.y === from.y;
    entity.path = onTile ? path : [from, ...path];
    entity.target = { x, y };
    return true;
  }

  /** NPC parado escolhe, de tempos em tempos, um lugar perto de casa para ir. */
  private wander(entity: Entity, tick: number): void {
    const w = entity.wander;
    if (!w || entity.path.length > 0 || entity.action || tick < w.nextTick) return;
    w.nextTick = tick + 20 + Math.floor(this.rng.next() * 60);
    const x = w.home.x + Math.floor(this.rng.next() * (w.radius * 2 + 1)) - w.radius;
    const y = w.home.y + Math.floor(this.rng.next() * (w.radius * 2 + 1)) - w.radius;
    if (!this.grid.walkable(x, y)) return;
    this.order(entity, x, y);
  }

  /** Anda pelo caminho, tile a tile, na velocidade do personagem. */
  private move(entity: Entity, tick: number): void {
    let budget = entity.speed * TICK_SECONDS;
    while (budget > 1e-9 && entity.path.length > 0) {
      const next = entity.path[0]!;
      const dx = next.x - entity.pos.x;
      const dy = next.y - entity.pos.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 1e-9) entity.facing = facingOf(dx, dy);
      if (dist <= budget) {
        entity.pos = { x: next.x, y: next.y };
        entity.path.shift();
        budget -= dist;
      } else {
        entity.pos = { x: entity.pos.x + (dx / dist) * budget, y: entity.pos.y + (dy / dist) * budget };
        budget = 0;
      }
    }
    if (entity.path.length === 0 && entity.target) {
      entity.target = null;
      this.events.emit({ type: 'arrived', tick, entityId: entity.id, x: entity.pos.x, y: entity.pos.y });
    }
  }
}

/** Direção do desenho a partir do movimento (o eixo maior decide). */
export function facingOf(dx: number, dy: number): Facing {
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'front' : 'back';
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Mundo mínimo de teste: um personagem no meio de um mapa livre. */
export function createTestWorld(seed: number, mapWidth: number, mapHeight: number): WorldState {
  const start = { x: Math.floor(mapWidth / 2), y: Math.floor(mapHeight / 2) };
  return {
    mapId: 'map.test',
    mapWidth,
    mapHeight,
    seed,
    tick: 0,
    rng: seedRng(seed),
    entities: {
      'char.test': {
        id: 'char.test',
        kind: 'player',
        name: 'Viajante',
        archetypeId: null,
        postureId: 'posture.defensive',
        pos: { ...start },
        prevPos: { ...start },
        target: null,
        path: [],
        speed: 2.25,
        facing: 'front',
        appearance: { ...DEFAULT_APPEARANCE },
        armorId: 'roupa.comum',
        weaponId: null,
        shieldId: null,
        originClassId: null,
        attributes: null,
        hp: null,
        mana: null,
        abilities: EMPTY_ABILITIES(),
        inventory: [],
        action: null,
        wander: null,
      },
    },
    scenario: 'normal',
  };
}
