import * as Phaser from 'phaser';
import type { GameClock } from '../core/clock';
import type { Simulation } from '../core/simulation';
import type { Entity } from '../core/world';
import type { MapDef, TileDef } from '../schemas/content';
import { CharacterArt, type Pose } from './character/charArt';

/** Tamanho de um tile na tela, em pixels. Escala gráfica separada da lógica. */
export const TILE_PX = 32;
/** Altura do personagem no mundo, em pixels (≈ 1,7 tile). */
const CHAR_WORLD_PX = 56;
/** Canvas de cada personagem: desenhado em meia escala do provador. */
const DRAW_SCALE = 0.5;
const CANVAS_W = 180;
const CANVAS_H = 190;
const ORIGIN_X = 90;
const ORIGIN_Y = 172;
/** Movimento máximo do dedo (px de tela) para ainda contar como toque, e não arrasto. */
const TAP_SLOP = 12;
const TAP_MAX_MS = 450;

export interface SceneDeps {
  getSim: () => Simulation;
  clock: GameClock;
  map: MapDef;
  tiles: TileDef[];
  art: CharacterArt;
  /** Chamado a cada quadro com quantos ticks rodaram. */
  onTicks: (ticks: number) => void;
  /** Toque no mapa (não arrasto nem pinça), em coordenadas de tile. */
  onTapTile: (x: number, y: number) => void;
}

interface CharView {
  tex: Phaser.Textures.CanvasTexture;
  img: Phaser.GameObjects.Image;
  walkTime: number;
}

/**
 * Só desenha o estado da simulação e captura toques.
 * Nenhuma regra do jogo mora aqui.
 */
export class GameScene extends Phaser.Scene {
  private views = new Map<string, CharView>();
  private targetMarker!: Phaser.GameObjects.Arc;
  private gesture: { downX: number; downY: number; downTime: number; moved: boolean; pinchDist: number; pinchZoom: number } | null = null;
  private followPlayer = true;

  constructor(private readonly deps: SceneDeps) {
    super('game');
  }

  create(): void {
    const { map, tiles } = this.deps;
    const colors = new Map(tiles.map((t) => [t.id, Phaser.Display.Color.HexStringToColor(t.color).color]));
    const g = this.add.graphics().setDepth(-1000);
    map.rows.forEach((row, y) => {
      [...row].forEach((symbol, x) => {
        g.fillStyle(colors.get(map.legend[symbol]!) ?? 0xff00ff, 1);
        g.fillRect(x * TILE_PX, y * TILE_PX, TILE_PX, TILE_PX);
      });
    });
    g.lineStyle(1, 0x000000, 0.1);
    const width = map.rows[0]!.length;
    for (let x = 0; x <= width; x++) g.lineBetween(x * TILE_PX, 0, x * TILE_PX, map.rows.length * TILE_PX);
    for (let y = 0; y <= map.rows.length; y++) g.lineBetween(0, y * TILE_PX, width * TILE_PX, y * TILE_PX);

    this.targetMarker = this.add.circle(0, 0, 5, 0xd9a441, 0.9).setVisible(false).setDepth(-500);
    const cam = this.cameras.main;
    cam.setBounds(-TILE_PX * 4, -TILE_PX * 4, (width + 8) * TILE_PX, (map.rows.length + 8) * TILE_PX);
    cam.setZoom(this.defaultZoom());
    this.input.addPointer(1); // pinça com dois dedos
    this.setupGestures();
  }

  private defaultZoom(): number {
    return Phaser.Math.Clamp(Math.min(this.scale.width, this.scale.height) / (TILE_PX * 9), 0.6, 3);
  }

  /** Volta a câmera para o personagem do jogador. */
  centerOnPlayer(): void {
    this.followPlayer = true;
  }

  /**
   * Gestos de câmera separados das ordens:
   * - arrastar com um dedo move a câmera;
   * - pinça com dois dedos (ou roda do mouse) dá zoom;
   * - só um toque curto e parado vira ordem de movimento.
   */
  private setupGestures(): void {
    const cam = this.cameras.main;
    const pointers = () => [this.input.pointer1, this.input.pointer2].filter((p) => p?.isDown);
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const down = pointers();
      if (down.length >= 2) {
        const [a, b] = down as [Phaser.Input.Pointer, Phaser.Input.Pointer];
        this.gesture = { downX: p.x, downY: p.y, downTime: p.downTime, moved: true, pinchDist: Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y), pinchZoom: cam.zoom };
      } else {
        this.gesture = { downX: p.x, downY: p.y, downTime: p.downTime, moved: false, pinchDist: 0, pinchZoom: cam.zoom };
      }
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.gesture || !p.isDown) return;
      const down = pointers();
      if (down.length >= 2 && this.gesture.pinchDist > 0) {
        const [a, b] = down as [Phaser.Input.Pointer, Phaser.Input.Pointer];
        const dist = Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y);
        cam.setZoom(Phaser.Math.Clamp((this.gesture.pinchZoom * dist) / this.gesture.pinchDist, 0.5, 4));
        return;
      }
      if (Math.hypot(p.x - this.gesture.downX, p.y - this.gesture.downY) > TAP_SLOP) this.gesture.moved = true;
      if (this.gesture.moved) {
        this.followPlayer = false;
        cam.scrollX -= (p.x - p.prevPosition.x) / cam.zoom;
        cam.scrollY -= (p.y - p.prevPosition.y) / cam.zoom;
      }
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      const gesture = this.gesture;
      if (pointers().length === 0) this.gesture = null;
      if (!gesture || gesture.moved || gesture.pinchDist > 0 || p.upTime - gesture.downTime > TAP_MAX_MS) return;
      const world = cam.getWorldPoint(p.x, p.y);
      const tx = Math.floor(world.x / TILE_PX);
      const ty = Math.floor(world.y / TILE_PX);
      const { map } = this.deps;
      if (tx < 0 || ty < 0 || tx >= map.rows[0]!.length || ty >= map.rows.length) return;
      this.followPlayer = true;
      this.deps.onTapTile(tx, ty);
    });
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => {
      cam.setZoom(Phaser.Math.Clamp(cam.zoom * (dy > 0 ? 0.9 : 1.1), 0.5, 4));
    });
  }

  private viewFor(entity: Entity): CharView {
    let view = this.views.get(entity.id);
    if (!view) {
      const key = `char:${entity.id}`;
      if (this.textures.exists(key)) this.textures.remove(key);
      const tex = this.textures.createCanvas(key, CANVAS_W, CANVAS_H)!;
      tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
      const img = this.add.image(0, 0, key).setOrigin(ORIGIN_X / CANVAS_W, ORIGIN_Y / CANVAS_H);
      img.setScale(CHAR_WORLD_PX / (CharacterArt.HEIGHT * DRAW_SCALE));
      view = { tex, img, walkTime: 0 };
      this.views.set(entity.id, view);
    }
    return view;
  }

  override update(_time: number, delta: number): void {
    const ticks = this.deps.clock.advance(delta);
    this.deps.onTicks(ticks);

    const sim = this.deps.getSim();
    const world = sim.world;
    const a = this.deps.clock.alpha;
    const now = sim.tick + a;

    // Personagens que não existem mais (ex.: depois de carregar outro save).
    for (const [id, view] of this.views) {
      if (!world.entities[id]) { view.img.destroy(); this.textures.remove(view.tex); this.views.delete(id); }
    }

    for (const entity of Object.values(world.entities)) {
      const view = this.viewFor(entity);
      // Interpolação: desenha entre a posição do tick anterior e a do atual.
      const x = entity.prevPos.x + (entity.pos.x - entity.prevPos.x) * a;
      const y = entity.prevPos.y + (entity.pos.y - entity.prevPos.y) * a;
      const moving = entity.path.length > 0 || entity.pos.x !== entity.prevPos.x || entity.pos.y !== entity.prevPos.y;
      const running = this.deps.clock.speed > 0;
      if (moving && running) view.walkTime += (delta / 1000) * this.deps.clock.speed;
      let pose: Pose = { mode: 'idle' };
      if (entity.action) pose = { mode: 'attack', p: Phaser.Math.Clamp((now - entity.action.startTick) / entity.action.durationTicks, 0, 0.999) };
      else if (moving) pose = { mode: 'walk', t: view.walkTime };

      const ctx = view.tex.getContext();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.setTransform(DRAW_SCALE, 0, 0, DRAW_SCALE, ORIGIN_X, ORIGIN_Y);
      this.deps.art.draw(ctx, { appearance: entity.appearance, weaponId: entity.weaponId, shieldId: entity.shieldId, facing: entity.facing, pose });
      view.tex.refresh();
      view.img.setPosition((x + 0.5) * TILE_PX, (y + 0.5) * TILE_PX + TILE_PX * 0.35);
      view.img.setDepth(y);
    }

    const player = world.entities['char.player'] ?? Object.values(world.entities).find((e) => e.kind === 'player');
    if (player) {
      const target = player.target;
      this.targetMarker.setVisible(target !== null);
      if (target) this.targetMarker.setPosition((target.x + 0.5) * TILE_PX, (target.y + 0.5) * TILE_PX);
      if (this.followPlayer) {
        const px = (player.prevPos.x + (player.pos.x - player.prevPos.x) * a + 0.5) * TILE_PX;
        const py = (player.prevPos.y + (player.pos.y - player.prevPos.y) * a + 0.5) * TILE_PX;
        const cam = this.cameras.main;
        cam.centerOn(cam.midPoint.x + (px - cam.midPoint.x) * 0.15, cam.midPoint.y + (py - cam.midPoint.y) * 0.15);
      }
    }
  }
}
