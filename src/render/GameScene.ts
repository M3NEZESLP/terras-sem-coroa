import * as Phaser from 'phaser';
import type { GameClock } from '../core/clock';
import type { Simulation } from '../core/simulation';
import type { MapDef, TileDef } from '../schemas/content';

/** Tamanho de um tile na tela, em pixels. Escala gráfica separada da lógica. */
export const TILE_PX = 32;

export interface SceneDeps {
  getSim: () => Simulation;
  clock: GameClock;
  map: MapDef;
  tiles: TileDef[];
  /** Chamado a cada quadro com quantos ticks rodaram. */
  onTicks: (ticks: number) => void;
  /** Toque no mapa, em coordenadas de tile. */
  onTapTile: (x: number, y: number) => void;
}

/**
 * Só desenha o estado da simulação e captura toques.
 * Nenhuma regra do jogo mora aqui.
 */
export class GameScene extends Phaser.Scene {
  private character!: Phaser.GameObjects.Rectangle;
  private targetMarker!: Phaser.GameObjects.Arc;

  constructor(private readonly deps: SceneDeps) {
    super('game');
  }

  create(): void {
    const { map, tiles } = this.deps;
    const colors = new Map(tiles.map((t) => [t.id, Phaser.Display.Color.HexStringToColor(t.color).color]));
    const g = this.add.graphics();
    map.rows.forEach((row, y) => {
      [...row].forEach((symbol, x) => {
        const tileId = map.legend[symbol]!;
        g.fillStyle(colors.get(tileId) ?? 0xff00ff, 1);
        g.fillRect(x * TILE_PX, y * TILE_PX, TILE_PX, TILE_PX);
      });
    });
    // Grade leve para enxergar os tiles.
    g.lineStyle(1, 0x000000, 0.12);
    const width = map.rows[0]!.length;
    for (let x = 0; x <= width; x++) g.lineBetween(x * TILE_PX, 0, x * TILE_PX, map.rows.length * TILE_PX);
    for (let y = 0; y <= map.rows.length; y++) g.lineBetween(0, y * TILE_PX, width * TILE_PX, y * TILE_PX);

    this.targetMarker = this.add.circle(0, 0, 6, 0xd9a441, 0.9).setVisible(false);
    this.character = this.add.rectangle(0, 0, 20, 20, 0xefe6d8).setStrokeStyle(2, 0x1b140c);

    this.fitCamera();
    this.scale.on('resize', () => this.fitCamera());

    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
      const world = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      const tx = Math.floor(world.x / TILE_PX);
      const ty = Math.floor(world.y / TILE_PX);
      if (tx < 0 || ty < 0 || tx >= width || ty >= map.rows.length) return;
      this.deps.onTapTile(tx, ty);
    });
  }

  private fitCamera(): void {
    const { map } = this.deps;
    const worldW = map.rows[0]!.length * TILE_PX;
    const worldH = map.rows.length * TILE_PX;
    const cam = this.cameras.main;
    const topBar = document.getElementById('hud')?.offsetHeight ?? 64; // espaço da barra de botões
    const zoom = Math.min(this.scale.width / worldW, (this.scale.height - topBar) / worldH);
    cam.setZoom(zoom);
    cam.centerOn(worldW / 2, worldH / 2 - topBar / 2 / zoom);
  }

  override update(_time: number, delta: number): void {
    const ticks = this.deps.clock.advance(delta);
    this.deps.onTicks(ticks);

    const sim = this.deps.getSim();
    const entity = sim.world.entities['char.test'];
    if (!entity) return;
    // Interpolação: desenha entre a posição do tick anterior e a do atual.
    const a = this.deps.clock.alpha;
    const x = entity.prevPos.x + (entity.pos.x - entity.prevPos.x) * a;
    const y = entity.prevPos.y + (entity.pos.y - entity.prevPos.y) * a;
    this.character.setPosition((x + 0.5) * TILE_PX, (y + 0.5) * TILE_PX);

    const pending = sim.pendingCommands.at(-1);
    const target = pending?.type === 'move' ? pending : entity.target;
    this.targetMarker.setVisible(target !== null && target !== undefined);
    if (target) this.targetMarker.setPosition((target.x + 0.5) * TILE_PX, (target.y + 0.5) * TILE_PX);
  }
}
