import * as Phaser from 'phaser';
import type { GameClock } from '../core/clock';
import type { Simulation } from '../core/simulation';
import type { Entity } from '../core/world';
import type { MapDef, TileDef } from '../schemas/content';
import type { AppearanceContent, ItemDef } from '../schemas/content';
import { CHAR_AREA, drawCharacter, type Look, type Pose } from './character/chibi';
import { resolveLook } from './character/look';

/** Tamanho de um tile na tela, em pixels. Escala gráfica separada da lógica. */
export const TILE_PX = 32;
/** Área de desenho de cada personagem, em unidades (1 unidade = 1 pixel do mundo), com folga para raças altas. */
const AREA_SCALE = 1.2;
const AREA_W = CHAR_AREA.width * AREA_SCALE;
const AREA_H = CHAR_AREA.height * AREA_SCALE;
const ORIGIN_X = CHAR_AREA.originX * AREA_SCALE;
const ORIGIN_Y = CHAR_AREA.originY * AREA_SCALE;
/** Densidade de pixels da tela (celular), limitada para não pesar. */
export const PIXEL_RATIO = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
/** Movimento máximo do dedo para ainda contar como toque, e não arrasto (já na densidade da tela). */
const TAP_SLOP = 12 * PIXEL_RATIO;
const TAP_MAX_MS = 450;
const ZOOM_MIN = 0.7 * PIXEL_RATIO;
const ZOOM_MAX = 4 * PIXEL_RATIO;
export interface SceneDeps {
  getSim: () => Simulation;
  clock: GameClock;
  map: MapDef;
  tiles: TileDef[];
  appearance: AppearanceContent;
  items: ItemDef[];
  /** Chamado a cada quadro com quantos ticks rodaram. */
  onTicks: (ticks: number) => void;
  /** Toque no mapa (não arrasto nem pinça): tile tocado e ponto exato, em tiles. */
  onTapTile: (x: number, y: number, exactX: number, exactY: number) => void;
  /** Personagem destacado (selecionado) e quem a câmera segue. */
  getSelectedId: () => string | null;
}

interface CharView {
  tex: Phaser.Textures.CanvasTexture;
  img: Phaser.GameObjects.Image;
  walkTime: number;
  /** Pixels do canvas por unidade de desenho: acompanha o zoom para o boneco ficar nítido. */
  scale: number;
  look: Look | null;
  lookKey: string;
  phase: number;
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
  private selectionRing!: Phaser.GameObjects.Ellipse;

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
    this.selectionRing = this.add.ellipse(0, 0, 28, 10).setStrokeStyle(1.6, 0xd9a441, 0.95).setVisible(false).setDepth(-400);
    const cam = this.cameras.main;
    cam.setBounds(-TILE_PX * 4, -TILE_PX * 4, (width + 8) * TILE_PX, (map.rows.length + 8) * TILE_PX);
    cam.setZoom(this.defaultZoom());
    this.input.addPointer(1); // pinça com dois dedos
    this.setupGestures();
  }

  private defaultZoom(): number {
    return Phaser.Math.Clamp(Math.min(this.scale.width, this.scale.height) / (TILE_PX * 9), ZOOM_MIN, ZOOM_MAX);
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
        cam.setZoom(Phaser.Math.Clamp((this.gesture.pinchZoom * dist) / this.gesture.pinchDist, ZOOM_MIN, ZOOM_MAX));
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
      this.deps.onTapTile(tx, ty, world.x / TILE_PX - 0.5, (world.y - TILE_PX * 0.35) / TILE_PX - 0.5);
    });
    this.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => {
      cam.setZoom(Phaser.Math.Clamp(cam.zoom * (dy > 0 ? 0.9 : 1.1), ZOOM_MIN, ZOOM_MAX));
    });
  }

  private viewFor(entity: Entity): CharView {
    let view = this.views.get(entity.id);
    if (!view) {
      const key = `char:${entity.id}`;
      if (this.textures.exists(key)) this.textures.remove(key);
      const tex = this.textures.createCanvas(key, 8, 8)!;
      tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
      const img = this.add.image(0, 0, key).setOrigin(ORIGIN_X / AREA_W, ORIGIN_Y / AREA_H);
      let phase = 0;
      for (let i = 0; i < entity.id.length; i++) phase += entity.id.charCodeAt(i) * 0.37;
      view = { tex, img, walkTime: 0, scale: 0, look: null, lookKey: '', phase };
      this.views.set(entity.id, view);
    }
    // A aparência só é traduzida de novo quando algo muda (ex.: trocou de proteção).
    const lookKey = JSON.stringify([entity.appearance, entity.armorId, entity.weaponId, entity.shieldId]);
    if (lookKey !== view.lookKey) {
      view.look = resolveLook(entity, this.deps.appearance, this.deps.items);
      view.lookKey = lookKey;
    }
    // Desenha já no tamanho em que aparece na tela (1 pixel do canvas = 1 pixel da tela):
    // as formas são vetoriais, então ficam nítidas em qualquer zoom. O tamanho muda em degraus.
    const wanted = Math.max(0.1, Math.round(this.cameras.main.zoom * 20) / 20);
    if (wanted !== view.scale) {
      view.scale = wanted;
      view.tex.setSize(Math.ceil(AREA_W * wanted), Math.ceil(AREA_H * wanted));
      view.img.setTexture(view.tex.key).setOrigin(ORIGIN_X / AREA_W, ORIGIN_Y / AREA_H);
      view.img.setScale(1 / wanted);
    }
    return view;
  }

  override update(time: number, delta: number): void {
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
      ctx.clearRect(0, 0, view.tex.width, view.tex.height);
      ctx.setTransform(view.scale, 0, 0, view.scale, ORIGIN_X * view.scale, ORIGIN_Y * view.scale);
      // Contorno com espessura mínima na tela, para continuar visível de longe.
      drawCharacter(ctx, view.look!, entity.facing, pose, time / 1000, view.phase, Math.max(1.3, 1.6 / view.scale));
      view.tex.refresh();
      const sx = (x + 0.5) * TILE_PX;
      const sy = (y + 0.5) * TILE_PX + TILE_PX * 0.35;
      view.img.setPosition(sx, sy);
      view.img.setDepth(y);
      if (entity.id === this.deps.getSelectedId()) this.selectionRing.setPosition(sx, sy).setVisible(true);
    }
    if (!this.deps.getSelectedId() || !world.entities[this.deps.getSelectedId()!]) this.selectionRing.setVisible(false);

    const selected = this.deps.getSelectedId();
    const player = (selected ? world.entities[selected] : undefined) ?? world.entities['char.player'] ?? Object.values(world.entities).find((e) => e.kind === 'player');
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
