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
/** Pixels do mundo por ponto de desenho do personagem. */
const WORLD_PER_UNIT = CHAR_WORLD_PX / CharacterArt.HEIGHT;
/** Área de desenho de cada personagem, em pontos de desenho (cabe arma e arco). */
const AREA_W = 360;
const AREA_H = 380;
const ORIGIN_X = 180;
const ORIGIN_Y = 344;
/** Densidade de pixels da tela (celular), limitada para não pesar. */
export const PIXEL_RATIO = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
/** Movimento máximo do dedo para ainda contar como toque, e não arrasto (já na densidade da tela). */
const TAP_SLOP = 12 * PIXEL_RATIO;
const TAP_MAX_MS = 450;
const ZOOM_MIN = 0.7 * PIXEL_RATIO;
const ZOOM_MAX = 4 * PIXEL_RATIO;
/** Modo pixel art: altura do personagem em pixels de arte (o boneco é desenhado já pequeno). */
const PIXEL_ART_H = 40;
const PIXEL_SCALE = PIXEL_ART_H / CharacterArt.HEIGHT;
/** Desenho em 4x antes de reduzir, para a redução escolher bem a cor de cada pixel. */
const PIXEL_SUPERSAMPLE = 4;
/** Cor do contorno do modo pixel art. */
const OUTLINE = [28, 20, 18] as const;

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
  /** Pixels do canvas por ponto de desenho: acompanha o zoom para o boneco ficar nítido. */
  scale: number;
  pixel: boolean;
  shadow: Phaser.GameObjects.Ellipse;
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
  /** Teste visual: personagem em pixel art no tamanho real (só visual, não muda o jogo). */
  private pixelMode = false;
  private work: { big: HTMLCanvasElement; mid: HTMLCanvasElement } | null = null;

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
    return Phaser.Math.Clamp(Math.min(this.scale.width, this.scale.height) / (TILE_PX * 9), ZOOM_MIN, ZOOM_MAX);
  }

  setPixelMode(on: boolean): void {
    this.pixelMode = on;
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
      this.deps.onTapTile(tx, ty);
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
      const shadow = this.add.ellipse(0, 0, TILE_PX * 0.62, TILE_PX * 0.22, 0x000000, 0.28);
      view = { tex, img, walkTime: 0, scale: 0, pixel: false, shadow };
      this.views.set(entity.id, view);
    }
    // Desenha o boneco já no tamanho em que ele aparece na tela (1 pixel do canvas = 1 pixel da tela),
    // assim ele fica nítido em qualquer zoom. O tamanho muda em degraus para não refazer a toda hora.
    const wanted = this.pixelMode ? PIXEL_SCALE : Math.max(0.08, Math.round(WORLD_PER_UNIT * this.cameras.main.zoom * 20) / 20);
    if (wanted !== view.scale || view.pixel !== this.pixelMode) {
      view.scale = wanted;
      view.pixel = this.pixelMode;
      view.tex.setFilter(this.pixelMode ? Phaser.Textures.FilterMode.NEAREST : Phaser.Textures.FilterMode.LINEAR);
      view.shadow.setVisible(this.pixelMode);
      view.tex.setSize(Math.ceil(AREA_W * wanted), Math.ceil(AREA_H * wanted));
      view.img.setTexture(view.tex.key).setOrigin(ORIGIN_X / AREA_W, ORIGIN_Y / AREA_H);
      view.img.setScale(WORLD_PER_UNIT / wanted);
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
      if (!world.entities[id]) { view.img.destroy(); view.shadow.destroy(); this.textures.remove(view.tex); this.views.delete(id); }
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
      const drawOpts = { appearance: entity.appearance, weaponId: entity.weaponId, shieldId: entity.shieldId, facing: entity.facing, pose };
      if (view.pixel) this.drawPixel(ctx, view.tex.width, view.tex.height, drawOpts);
      else {
        ctx.setTransform(view.scale, 0, 0, view.scale, ORIGIN_X * view.scale, ORIGIN_Y * view.scale);
        this.deps.art.draw(ctx, drawOpts);
      }
      view.tex.refresh();
      const sx = (x + 0.5) * TILE_PX;
      const sy = (y + 0.5) * TILE_PX + TILE_PX * 0.35;
      // No modo pixel, prende no grid de pixels de arte para não tremer.
      const step = view.pixel ? WORLD_PER_UNIT / view.scale : 0;
      view.img.setPosition(step ? Math.round(sx / step) * step : sx, step ? Math.round(sy / step) * step : sy);
      view.img.setDepth(y);
      view.shadow.setPosition(sx, sy).setDepth(y - 0.001);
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

  /**
   * Modo pixel art: desenha o boneco grande, reduz para o tamanho real (≈40 px de altura),
   * deixa as bordas duras e põe um contorno escuro de 1 pixel. Assim ele fica nítido de longe.
   */
  private drawPixel(ctx: CanvasRenderingContext2D, w: number, h: number, opts: Parameters<CharacterArt['draw']>[1]): void {
    const ss = PIXEL_SUPERSAMPLE;
    if (!this.work) this.work = { big: document.createElement('canvas'), mid: document.createElement('canvas') };
    const { big, mid } = this.work;
    if (big.width !== w * ss || big.height !== h * ss) { big.width = w * ss; big.height = h * ss; mid.width = w * 2; mid.height = h * 2; }
    const b = big.getContext('2d')!;
    b.setTransform(1, 0, 0, 1, 0, 0);
    b.clearRect(0, 0, big.width, big.height);
    const k = PIXEL_SCALE * ss;
    b.setTransform(k, 0, 0, k, ORIGIN_X * k, ORIGIN_Y * k);
    this.deps.art.draw(b, opts);
    // Redução em degraus (4x → 2x → 1x) com média, para não perder linhas finas.
    const m = mid.getContext('2d')!;
    m.imageSmoothingEnabled = true;
    m.imageSmoothingQuality = 'high';
    m.clearRect(0, 0, mid.width, mid.height);
    m.drawImage(big, 0, 0, mid.width, mid.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(mid, 0, 0, w, h);
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    // Bordas duras: cada pixel fica cheio ou vazio; a cor perde a mistura com o transparente.
    const solid = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const a = d[i * 4 + 3]!;
      if (a >= 96) {
        solid[i] = 1;
        const f = 255 / a;
        d[i * 4] = Math.min(255, d[i * 4]! * f);
        d[i * 4 + 1] = Math.min(255, d[i * 4 + 1]! * f);
        d[i * 4 + 2] = Math.min(255, d[i * 4 + 2]! * f);
        d[i * 4 + 3] = 255;
      } else d[i * 4 + 3] = 0;
    }
    // Contorno de 1 pixel em volta de tudo que é cheio (lados, não diagonais).
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (solid[i]) continue;
        const near = (x > 0 && solid[i - 1]) || (x < w - 1 && solid[i + 1]) || (y > 0 && solid[i - w]) || (y < h - 1 && solid[i + w]);
        if (near) { d[i * 4] = OUTLINE[0]; d[i * 4 + 1] = OUTLINE[1]; d[i * 4 + 2] = OUTLINE[2]; d[i * 4 + 3] = 255; }
      }
    }
    ctx.putImageData(img, 0, 0);
  }
}
