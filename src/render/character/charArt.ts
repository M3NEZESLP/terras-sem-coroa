/**
 * Desenho dos personagens modulares (TSC-ART-02).
 * Monta o corpo com as peças do Estúdio, pinta as cores e move mãos, pés e corpo
 * com os movimentos capturados dos vídeos. Só desenho: nenhuma regra do jogo mora aqui.
 *
 * Unidades: "pontos de desenho" do provador, com a origem no chão, entre os pés.
 */
import mannequinJson from '../../../data/char/mannequin.json';
import assetsJson from '../../../data/char/assets.json';
import walkSide from '../../../data/motions/walk_side.json';
import walkFront from '../../../data/motions/walk_front.json';
import walkBack from '../../../data/motions/walk_back.json';
import attackSide from '../../../data/motions/attack_side.json';
import attackFront from '../../../data/motions/attack_front.json';
import attackBack from '../../../data/motions/attack_back.json';
import type { Appearance, Facing } from '../../core/world';
import type { AppearanceContent, ItemDef } from '../../schemas/content';

type View = 'front' | 'back' | 'side';
type Ctx = CanvasRenderingContext2D;
type Img = HTMLImageElement | HTMLCanvasElement;
/* Os arquivos de movimento são dados medidos dos vídeos; o formato é conferido nos testes. */
/* eslint-disable @typescript-eslint/no-explicit-any */
const WALKS: Record<View, any> = { side: walkSide, front: walkFront, back: walkBack };
const ATTACKS: Record<View, any> = { side: attackSide, front: attackFront, back: attackBack };
const META: any = mannequinJson;
const MID: Record<string, number> = assetsJson.pieceMidGray;
const ITEM_VIEWS: Record<string, number> = assetsJson.itemViews;
const VIEWS: View[] = ['front', 'back', 'side'];
/** Tamanho do "pixel" das mãos e pés desenhados por código. */
const C = 3;

export type Pose =
  | { mode: 'idle' }
  | { mode: 'walk'; t: number }
  /** p: andamento do golpe, de 0 a 1. */
  | { mode: 'attack'; p: number };

export interface DrawSpec {
  appearance: Appearance;
  weaponId: string | null;
  shieldId: string | null;
  facing: Facing;
  pose: Pose;
}

const hex2rgb = (h: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
const angTo = (x0: number, y0: number, x1: number, y1: number) => (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI;

/** Lista de imagens que o desenho precisa (para carregar antes de começar). */
export function assetList(content: AppearanceContent): string[] {
  const names = new Set<string>();
  for (const vn of VIEWS) {
    names.add(`base_torso_${vn}`);
    for (const b of content.bodies) names.add(`${b.head}_${vn}`);
    for (const e of content.eyes) names.add(`${e.asset}_${vn}`);
    for (const h of content.hair) names.add(`${h.asset}_${vn}`);
    for (const o of content.outfits) names.add(`${o.asset}_${vn}`);
  }
  for (const [asset, n] of Object.entries(ITEM_VIEWS)) for (let k = 0; k < n; k++) names.add(`item_${asset}_${k}`);
  return [...names];
}

export async function loadImages(baseUrl: string, names: string[]): Promise<Map<string, HTMLImageElement>> {
  const map = new Map<string, HTMLImageElement>();
  await Promise.all(
    names.map(
      (name) =>
        new Promise<void>((resolve, reject) => {
          const img = new Image();
          img.onload = () => { map.set(name, img); resolve(); };
          img.onerror = () => reject(new Error(`imagem não encontrada: ${name}.png`));
          img.src = `${baseUrl}${name}.png`;
        }),
    ),
  );
  return map;
}

export class CharacterArt {
  private readonly cache = new Map<string, HTMLCanvasElement>();
  private readonly colors: Map<string, string>;

  constructor(
    private readonly images: Map<string, HTMLImageElement>,
    private readonly content: AppearanceContent,
    private readonly items: ItemDef[],
  ) {
    this.colors = new Map(content.colors.map((c) => [c.id, c.hex]));
  }

  /** Altura aproximada do personagem em pontos de desenho (do chão ao topo da cabeça). */
  static readonly HEIGHT = 250;

  private color(id: string, fallback: string): string {
    return this.colors.get(id) ?? fallback;
  }

  private canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    return [cv, cv.getContext('2d', { willReadFrequently: true })!];
  }

  /** Imagem da base pintada na cor de pele (mantém sombra e contorno). */
  private skinned(name: string, baseHex: string, skinHex: string): Img {
    const key = `skin:${name}:${skinHex}`;
    const hit = this.cache.get(key);
    if (hit) return hit;
    const im = this.images.get(name)!;
    const [cv, x] = this.canvas(im.width, im.height);
    x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, cv.width, cv.height);
    const tg = hex2rgb(skinHex), bs = hex2rgb(baseHex);
    for (let i = 0; i < d.data.length; i += 4) for (let k = 0; k < 3; k++) d.data[i + k] = Math.min(255, (d.data[i + k]! * tg[k]!) / bs[k]!);
    x.putImageData(d, 0, 0);
    this.cache.set(key, cv);
    return cv;
  }

  /** Peça do Estúdio: só os pixels cinza (tecido, cabelo) recebem a cor; o resto fica como está. */
  private painted(asset: string, vn: View, hex: string | null): Img | null {
    const name = `${asset}_${vn}`;
    const im = this.images.get(name);
    if (!im) return null;
    if (hex === null) return im;
    const key = `paint:${name}:${hex}`;
    const hit = this.cache.get(key);
    if (hit) return hit;
    const [cv, x] = this.canvas(im.width, im.height);
    x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, cv.width, cv.height), tg = hex2rgb(hex), mid = MID[asset] ?? 128;
    for (let i = 0; i < d.data.length; i += 4) {
      const R = d.data[i]!, G = d.data[i + 1]!, B = d.data[i + 2]!;
      if (Math.abs(R - G) > 2 || Math.abs(G - B) > 2) continue;
      const v = R / mid;
      for (let k = 0; k < 3; k++) d.data[i + k] = Math.min(255, tg[k]! * v);
    }
    x.putImageData(d, 0, 0);
    this.cache.set(key, cv);
    return cv;
  }

  /** Corpo montado (cabeça, tronco, roupa, olhos, cabelo) de uma vista. Fica guardado por aparência. */
  bodyCanvas(a: Appearance, vn: View): HTMLCanvasElement {
    const key = `body:${vn}:${JSON.stringify(a)}`;
    const hit = this.cache.get(key);
    if (hit) return hit;
    const torso = this.images.get(`base_torso_${vn}`)!;
    const [cv, x] = this.canvas(torso.width, torso.height);
    x.imageSmoothingEnabled = false;
    const info = META[vn].body;
    const skin = this.color(a.skinColorId, '#e6a97a');
    const body = this.content.bodies.find((b) => b.id === a.bodyId) ?? this.content.bodies[0]!;
    const layer = (im: Img | null) => im && x.drawImage(im, 0, 0, cv.width, cv.height);
    layer(this.skinned(`base_torso_${vn}`, info.baseColor, skin));
    const outfit = this.content.outfits.find((o) => o.id === a.outfitId);
    if (outfit) layer(this.painted(outfit.asset, vn, outfit.dyeable ? this.color(a.clothColorId, '#7a5a3a') : null));
    layer(this.skinned(`${body.head}_${vn}`, body.head.endsWith('_f') ? info.baseColorF : info.baseColor, skin));
    const eyes = this.content.eyes.find((e) => e.id === a.eyesId);
    if (eyes) layer(this.painted(eyes.asset, vn, null));
    const hair = this.content.hair.find((h) => h.id === a.hairId);
    if (hair) layer(this.painted(hair.asset, vn, this.color(a.hairColorId, '#6b3b1f')));
    this.cache.set(key, cv);
    return cv;
  }

  /** Mão ou pé liso em pixel art: forma arredondada, uma cor, contorno escuro. */
  private sprite(kind: 'hand' | 'foot' | 'side', color: string): HTMLCanvasElement {
    const key = `spr:${kind}:${color}`;
    const hit = this.cache.get(key);
    if (hit) return hit;
    const [w, h, cutL, cutR] = ({ hand: [9, 9, 2, 2], foot: [11, 7, 2, 2], side: [13, 7, 2, 3] } as const)[kind];
    const [cv, x] = this.canvas(w, h);
    const inside = (i: number, j: number) => {
      const cl = Math.max(0, cutL - Math.min(j, h - 1 - j)), cr = Math.max(0, cutR - Math.min(j, h - 1 - j));
      return i >= cl && i <= w - 1 - cr;
    };
    const [r, g, b] = hex2rgb(color);
    const shade = (k: number) => `rgb(${Math.min(255, Math.round(r * k))},${Math.min(255, Math.round(g * k))},${Math.min(255, Math.round(b * k))})`;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      if (!inside(i, j)) continue;
      const edge = !inside(i - 1, j) || !inside(i + 1, j) || j === 0 || j === h - 1 || !inside(i, j - 1) || !inside(i, j + 1);
      x.fillStyle = edge ? '#1a100a' : j >= h - 3 ? shade(0.82) : j === 1 && i <= w / 2 ? shade(1.1) : color;
      x.fillRect(i, j, 1, 1);
    }
    this.cache.set(key, cv);
    return cv;
  }

  private weapon(spec: DrawSpec) {
    const it = this.items.find((i) => i.id === spec.weaponId);
    return it && it.slot === 'arma' ? it : null;
  }

  /** Desenha o personagem com a origem em (0, 0) no chão. */
  draw(c: Ctx, spec: DrawSpec): void {
    const vn: View = spec.facing === 'left' || spec.facing === 'right' ? 'side' : spec.facing;
    c.save();
    // De perto, pixels nítidos. De longe (desenho reduzido), suaviza a redução para não serrilhar nem sumir detalhe.
    const scale = Math.abs(c.getTransform().a);
    c.imageSmoothingEnabled = scale < 0.85;
    c.imageSmoothingQuality = 'high';
    if (spec.facing === 'left') c.scale(-1, 1);
    c.fillStyle = 'rgba(0,0,0,0.22)';
    c.beginPath();
    c.ellipse(0, -3, 42, 9, 0, 0, Math.PI * 2);
    c.fill();
    if (spec.pose.mode === 'walk') this.drawWalk(c, spec, vn, spec.pose.t);
    else {
      const p = spec.pose.mode === 'attack' ? spec.pose.p : 0;
      const still = spec.pose.mode === 'idle';
      if (vn === 'side') this.drawAttackSide(c, spec, p, still);
      else this.drawAttackFrontBack(c, spec, vn, p, still);
    }
    c.restore();
  }

  private bodyImg(c: Ctx, im: Img, x: number, y: number, info: any): void {
    const p = info.pad;
    c.drawImage(im, x - p, y - p, info.w + 2 * p, info.h + 2 * p);
  }

  /** Arma na mão: o cabo na mão e a ponta para o ângulo dado (0 = direita). */
  private drawWeapon(c: Ctx, spec: DrawSpec, x: number, y: number, ang: number, U: number, vn: View, dark: boolean, rest: boolean): void {
    const it = this.weapon(spec);
    if (!it) return;
    const v = it.visual, bow = v.kind === 'arco';
    const im = this.images.get(`${v.asset}_${bow && vn !== 'side' ? 1 : 0}`);
    if (!im) return;
    const sc = (v.length * U) / im.height;
    const a = bow ? -90 : rest && v.kind === 'haste' ? -86 : ang;
    c.save();
    c.translate(x, y);
    c.rotate(((a + 90) * Math.PI) / 180);
    if (bow && vn === 'side') c.scale(-1, 1); // de lado: madeira para a frente, corda virada para o corpo
    if (dark) c.filter = 'brightness(0.6)';
    c.drawImage(im, (-im.width * sc) / 2, -v.grip * im.height * sc, im.width * sc, im.height * sc);
    c.restore();
  }

  /** Escudo: de frente mostra a face, de costas o verso, de lado fica fino. */
  private drawShield(c: Ctx, spec: DrawSpec, x: number, y: number, U: number, vn: View, dark: boolean): void {
    const it = this.items.find((i) => i.id === spec.shieldId);
    if (!it || it.slot !== 'escudo') return;
    const v = it.visual;
    const idx = vn === 'front' ? 0 : vn === 'back' ? Math.min(1, v.views - 1) : v.views > 2 ? 2 : 0;
    const im = this.images.get(`${v.asset}_${idx}`);
    if (!im) return;
    const sc = (v.length * U) / im.height, squash = vn === 'side' && v.views <= 2 ? 0.3 : 1;
    c.save();
    c.translate(x, y);
    if (dark) c.filter = 'brightness(0.6)';
    c.drawImage(im, (-im.width * sc * squash) / 2, (-im.height * sc) / 2, im.width * sc * squash, im.height * sc);
    c.restore();
  }

  private blit(c: Ctx, cv: HTMLCanvasElement, x: number, y: number, sc: number, ang = 0, dark = false): void {
    c.save();
    c.translate(x, y);
    c.rotate((ang * Math.PI) / 180);
    c.scale(sc, sc);
    if (dark) c.filter = 'brightness(0.6)';
    c.drawImage(cv, (-cv.width * C) / 2, (-cv.height * C) / 2, cv.width * C, cv.height * C);
    c.restore();
  }

  private colorsOf(spec: DrawSpec) {
    const a = spec.appearance;
    const skin = this.color(a.skinColorId, '#e6a97a');
    const dressed = a.outfitId !== null || a.hairId !== null;
    return { hand: skin, foot: dressed ? this.color(a.shoeColorId, '#5a3a22') : skin };
  }

  private drawWalk(c: Ctx, spec: DrawSpec, vn: View, t: number): void {
    const W = WALKS[vn], info = META[vn].body, f = Math.floor(t * W.fps) % W.frames;
    const U = info.h / (W.bodyBottom - W.headTop), side = vn === 'side', views = META[vn];
    const handW = Math.max(W.handD * U, views.hand0 ? views.hand0.w * 1.05 : 0);
    const footScale = (W.footD * U * (side ? 1.35 : 1.15)) / ((side ? 13 : 11) * C), handScale = handW / (9 * C);
    const fk = side ? ['footFar', 'footNear'] : ['footL', 'footR'], hk = side ? ['handFar', 'handNear'] : ['handL', 'handR'];
    const mean = (arr: number[]) => arr.reduce((p, v) => p + v, 0) / arr.length;
    const restFoot = Math.max(...fk.map((k) => mean(W.cycle[k].y)));
    const oy = -(restFoot * U + (7 * C * footScale) / 2);
    const cyc = W.cycle, home: Record<string, number> = {};
    if (!side) for (const [k, pk] of [['handL', 'hand0'], ['handR', 'hand1']] as const) {
      const hp = views[pk];
      if (hp) home[k] = hp.x + hp.w / 2 - mean(cyc[k].x) * U;
    }
    const P = (k: string): [number, number, number] => [cyc[k].x[f] * U + (home[k] ?? 0), oy + cyc[k].y[f] * U, side ? cyc[k].a[f] : 0];
    const col = this.colorsOf(spec);
    const footSpr = this.sprite(side ? 'side' : 'foot', col.foot), handSpr = this.sprite('hand', col.hand);
    const im = this.bodyCanvas(spec.appearance, vn);
    const drawBody = () => { const [bx, by] = P('body'); this.bodyImg(c, im, bx - info.w / 2, by + 0.5 * U - info.h, info); };
    let x: number, y: number, ang: number;
    if (side) {
      [x, y, ang] = P(fk[0]!); this.blit(c, footSpr, x, y, footScale, ang, true);
      [x, y] = P(hk[0]!); this.drawShield(c, spec, x, y, U, vn, true); this.blit(c, handSpr, x, y, handScale, 0, true);
      drawBody();
      [x, y, ang] = P(fk[1]!); this.blit(c, footSpr, x, y, footScale, ang);
      [x, y] = P(hk[1]!); this.drawWeapon(c, spec, x, y, 35, U, vn, false, true); this.blit(c, handSpr, x, y, handScale);
    } else {
      for (const k of fk) { [x, y] = P(k); this.blit(c, footSpr, x, y, footScale); }
      drawBody();
      const isBow = this.weapon(spec)?.visual.kind === 'arco';
      const wk = (vn === 'front') !== isBow ? 'handL' : 'handR', sk = wk === 'handL' ? 'handR' : 'handL';
      const [bx, by] = P('body');
      [x, y] = P(sk);
      if (vn === 'front') { this.blit(c, handSpr, x, y, handScale); this.drawShield(c, spec, x, y, U, vn, false); }
      else { this.drawShield(c, spec, x, y, U, vn, false); this.blit(c, handSpr, x, y, handScale); }
      [x, y] = P(wk);
      this.drawWeapon(c, spec, x, y, angTo(bx + (wk === 'handL' ? -0.25 : 0.25) * U, by - 0.35 * U, x, y), U, vn, false, true);
      this.blit(c, handSpr, x, y, handScale);
    }
  }

  private drawAttackSide(c: Ctx, spec: DrawSpec, p: number, still: boolean): void {
    const A = ATTACKS.side, info = META.side.body, W = WALKS.side, views = META.side;
    const f = Math.min(A.frames - 1, Math.floor(p * A.frames));
    const U = info.h / (W.bodyBottom - W.headTop), seq = A.seq, s0 = seq[0];
    const handW = Math.max(W.handD * U, views.hand0 ? views.hand0.w * 1.05 : 0), handScale = handW / (9 * C);
    const footScale = (W.footD * U * 1.35) / (13 * C);
    const oy = -(s0.fn[1] * U + (7 * C * footScale) / 2);
    const P = (q: number[]): [number, number] => [q[0]! * U, oy + q[1]! * U];
    const col = this.colorsOf(spec);
    let fr = seq[f];
    const bow = this.weapon(spec)?.visual.kind === 'arco';
    if (bow) {
      // arco: mão da frente segura o arco, a de trás puxa a corda e solta (disparo em 75%)
      const pull = still ? 0 : p < 0.6 ? p / 0.6 : p < 0.75 ? 1 : Math.max(0, 1 - (p - 0.75) / 0.1);
      const Ax = s0.body[0] + 0.72, Ay = s0.body[1] - 0.18;
      fr = { ...s0, A: [Ax, Ay], B: [Ax - 0.62 * pull - 0.04, Ay], swordAng: -90 };
    }
    let [x, y] = P(fr.ff);
    this.blit(c, this.sprite('side', col.foot), x, y, footScale, 0, true);
    [x, y] = P(fr.B ?? fr.A); this.drawShield(c, spec, x, y, U, 'side', true);
    if (fr.B) { [x, y] = P(fr.B); this.blit(c, this.sprite('hand', col.hand), x, y, handScale, 0, true); }
    const lean = Math.atan2(fr.head[0] - fr.body[0], -(fr.head[1] - fr.body[1])) - Math.atan2(s0.head[0] - s0.body[0], -(s0.head[1] - s0.body[1]));
    const [bx, by] = P(fr.body);
    c.save(); c.translate(bx, by + 0.5 * U); c.rotate(lean);
    this.bodyImg(c, this.bodyCanvas(spec.appearance, 'side'), -info.w / 2, -info.h, info);
    c.restore();
    [x, y] = P(fr.fn); this.blit(c, this.sprite('side', col.foot), x, y, footScale);
    [x, y] = P(fr.A);
    this.drawWeapon(c, spec, x, y, fr.swordAng, U, 'side', false, still);
    if (bow && !still) {
      const L = this.weapon(spec)!.visual.length * U, [px, py] = P(fr.B);
      c.strokeStyle = '#e8dcc0'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(x - 0.1 * L, y - 0.47 * L); c.lineTo(px, py); c.lineTo(x - 0.1 * L, y + 0.47 * L); c.stroke();
    }
    this.blit(c, this.sprite('hand', col.hand), x, y, handScale);
  }

  private drawAttackFrontBack(c: Ctx, spec: DrawSpec, vn: View, p: number, still: boolean): void {
    const A = ATTACKS[vn], W = WALKS[vn], views = META[vn], info = views.body;
    const f = Math.min(A.frames - 1, Math.floor(p * A.frames));
    const U = info.h / (W.bodyBottom - W.headTop), seq = A.seq, s0 = seq[0];
    let fr = seq[f];
    const isBow = this.weapon(spec)?.visual.kind === 'arco';
    const wk = (vn === 'front') !== isBow ? 'hL' : 'hR', sk = wk === 'hL' ? 'hR' : 'hL';
    if (isBow) {
      const pull = still ? 0 : p < 0.6 ? p / 0.6 : p < 0.75 ? 1 : 0;
      const side = wk === 'hL' ? -0.35 : 0.35;
      fr = { ...s0, [wk]: [s0.body[0] + side, s0.body[1] - 0.12], [sk]: [s0.body[0] + side * (1 - 0.6 * pull), s0.body[1] - 0.12 + 0.05 * pull] };
    }
    const handW = Math.max(W.handD * U, views.hand0 ? views.hand0.w * 1.05 : 0), handScale = handW / (9 * C);
    const footScale = (W.footD * U * 1.15) / (11 * C);
    const oy = -(Math.max(s0.fL[1], s0.fR[1]) * U + (7 * C * footScale) / 2);
    const home: Record<string, number> = {};
    for (const [k, pk] of [['hL', 'hand0'], ['hR', 'hand1']] as const) { const hp = views[pk]; home[k] = hp ? hp.x + hp.w / 2 - s0[k][0] * U : 0; }
    const P = (k: string): [number, number] => [fr[k][0] * U + (home[k] ?? 0), oy + fr[k][1] * U];
    const col = this.colorsOf(spec);
    let x: number, y: number;
    for (const k of ['fL', 'fR']) { [x, y] = P(k); this.blit(c, this.sprite('foot', col.foot), x, y, footScale); }
    const lean = Math.atan2(fr.head[0] - fr.body[0], -(fr.head[1] - fr.body[1])) - Math.atan2(s0.head[0] - s0.body[0], -(s0.head[1] - s0.body[1]));
    const [bx, by] = P('body');
    c.save(); c.translate(bx, by + 0.5 * U); c.rotate(lean);
    this.bodyImg(c, this.bodyCanvas(spec.appearance, vn), -info.w / 2, -info.h, info);
    c.restore();
    const hand = this.sprite('hand', col.hand);
    [x, y] = P(sk);
    if (vn === 'front') { this.blit(c, hand, x, y, handScale); this.drawShield(c, spec, x, y, U, vn, false); }
    else { this.drawShield(c, spec, x, y, U, vn, false); this.blit(c, hand, x, y, handScale); }
    [x, y] = P(wk);
    this.drawWeapon(c, spec, x, y, angTo(bx + (wk === 'hL' ? -0.25 : 0.25) * U, by - 0.35 * U, x, y), U, vn, false, still);
    this.blit(c, hand, x, y, handScale);
  }
}
