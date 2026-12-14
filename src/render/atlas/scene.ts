import { places, dist, pt, river, props, type P } from '../../core/atlas/map';
import {
  type Game,
  type Actor,
  jobs,
  content,
  villagers,
  enemyNames,
  dayLength,
  price,
  high,
  boat,
} from '../../core/atlas/valley';
import { landscape, bridge, homestead, cart, cached, mast, line, box, oval, path } from './land';
import { drawCharacter, type Look } from '../character/chibi';
import { resolveLook } from '../character/look';
import { DEFAULT_APPEARANCE, type Appearance } from '../../core/world';

const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
export function look(name: string, appearance: Appearance, role: number, armor = false) {
  const j = jobs[role]!;
  return resolveLook(
    {
      id: name,
      appearance,
      weaponId: j.weaponId,
      armorId: armor ? 'armadura.malha' : j.armorId,
      shieldId: j.shieldId,
    },
    content.appearance,
    content.items,
  );
}
function local(i: number) {
  const j = i + 1,
    race = content.appearance.races[[0, 3, 2, 3, 1, 2, 0, 0, 0, 1, 3, 2][j]!]!;
  const appearance = {
    ...DEFAULT_APPEARANCE,
    raceId: race.id,
    skinColorId: race.skins[1]!,
    hairId: 'cabelo.' + ['coque', 'franja', 'coque', 'topete', 'longo'][j % 5],
    clothColorId:
      'cor.' + ['tecido_turquesa', 'tecido_azul', 'tecido_creme', 'tecido_vermelho', 'tecido_palha'][j % 5],
    headgearId: i === -1 ? 'cabeca.chapeu' : i === 2 ? 'cabeca.elmo' : i >= 7 ? 'cabeca.capuz' : null,
    headgearColorId: i === -1 ? 'cor.tecido_palha' : 'cor.tecido_escuro',
    insigniaId: i === 2 ? 'insignia.coroa' : i === 3 ? 'insignia.pacto' : null,
  };
  const l = look('local' + j, appearance, i === 2 ? 0 : i >= 7 ? (i === 9 ? 1 : 0) : 2);
  if (i < 7) {
    l.weapon = null;
    l.shield = null;
  }
  if (i === -1) {
    l.cloth = '#a63a25';
    l.head!.color = '#eeb044';
  }
  return l;
}
const locals = Array.from({ length: 12 }, (_, n) => local(n - 1));
export function portrait(cv: HTMLCanvasElement, l: Look, z = 3) {
  const c = cv.getContext('2d')!;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, cv.width, cv.height);
  c.translate(cv.width / 2, cv.height * 0.89);
  c.scale(z, z);
  drawCharacter(c, l, 'front', { mode: 'idle' }, 0, 0);
}
type C = CanvasRenderingContext2D;
function label(c: C, x: number, y: number, name: string, color = '#fff7d3', bg = '#123438ec', size = 13) {
  c.font = '800 ' + size + 'px "Nunito Sans Variable", sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const w = c.measureText(name).width + 16;
  box(c, x - w / 2, y - 11, w, 22, bg, 1, '#edd69d88', 8);
  c.fillStyle = color;
  c.fillText(name, x, y + 0.5);
}
export function mapPaint(
  cv: HTMLCanvasElement,
  s: Game,
  terrain: HTMLCanvasElement,
  focus = false,
  points: P[] = [],
  route: P[] = [],
) {
  const c = cv.getContext('2d')!,
    u = cv.width / (focus ? 34 : 80);
  c.save();
  c.scale(u, u);
  if (focus) c.translate(-24, -21);
  c.drawImage(terrain, 0, 0, 80, 60);
  for (const p of props) {
    if (p.type === 'tree' || p.type === 'gold')
      oval(c, p.x, p.y, 0.89, 0.83, p.type === 'gold' ? '#f7b22a' : '#34714c');
    if (p.type === 'house') box(c, p.x - 1, p.y - 1, 2, 2, '#be643d');
  }
  if (s.bridge) line(c, [37, 30, 44, 30], 1.6, '#a35d36');
  if (boat(s)) line(c, [37, 41, 44, 41], 1.2, '#874727');
  if (!high(s)) line(c, [37, 49, 44, 49], 1.2, '#e3d4a4');
  const trail = focus ? route : s.route;
  if (trail.length) {
    line(
      c,
      trail.flatMap((p) => [p.x, p.y]),
      0.81,
      '#075354',
    );
    line(
      c,
      trail.flatMap((p) => [p.x, p.y]),
      0.39,
      '#ffe373',
    );
  }
  for (const [i, p] of places.entries()) {
    if (focus && i > 2) continue;
    oval(c, p.x, p.y, focus ? 0.56 : 1.26, focus ? 0.56 : 1.26, '#fbe39a', 0.31, '#143435');
    c.save();
    c.scale(1 / u, 1 / u);
    const dx = focus
      ? 0
      : i === 2
        ? -41
        : i === 8
          ? 25
          : i === 3
            ? -25
            : i === 12
              ? 23
              : i === 4
                ? -24
                : i === 0
                  ? 13
                  : 0;
    label(
      c,
      p.x * u + dx,
      p.y * u - (focus ? 20 : i === 4 ? -28 : 26),
      focus ? ['Dita', 'Moinho', 'Raso'][i]! : p.name,
      '#fff',
      '#123638f5',
      focus ? 19 : 20,
    );
    c.restore();
  }
  for (const [i, p] of points.entries()) {
    oval(c, p.x, p.y, 0.7, 0.7, '#ffdc71', 0.13, '#143333');
    c.fillStyle = '#112f34';
    c.font = 'bold 1px sans-serif';
    c.textAlign = 'center';
    c.fillText('' + (i + 1), p.x, p.y + 0.33);
  }
  if (!focus) oval(c, s.hero.x, s.hero.y, 0.92, 0.92, '#01c8de', 0.37, '#fff');
  c.restore();
}

export class Scene {
  land = landscape();
  scale = 44;
  cam = pt(35, 30);
  follow = true;
  ratio = 1;
  w = 0;
  h = 0;
  c: C;
  private taps: { p: P; id: string; r: number }[] = [];
  constructor(
    public cv: HTMLCanvasElement,
    public action: (p: P, id: string) => void,
  ) {
    this.c = cv.getContext('2d', { alpha: false })!;
    const pts = new Map<number, P>();
    let moved = false,
      start = pt(0, 0),
      space = 0,
      initial = 1;
    const gap = () => dist([...pts.values()][0]!, [...pts.values()][1]!);
    cv.onpointerdown = (e) => {
      cv.setPointerCapture(e.pointerId);
      start = pt(e.clientX, e.clientY);
      pts.set(e.pointerId, start);
      moved = pts.size > 1;
      if (moved) {
        space = gap();
        initial = this.scale;
      }
    };
    cv.onpointermove = (e) => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      const q = pt(e.clientX, e.clientY);
      pts.set(e.pointerId, q);
      if (pts.size > 1) this.scale = clamp((initial * gap()) / Math.max(1, space), 19, 78);
      else if (moved || dist(q, start) > 7) {
        moved = true;
        this.follow = false;
        this.cam.x = clamp(this.cam.x + (p.x - q.x) / this.scale, 0, 80);
        this.cam.y = clamp(this.cam.y + (p.y - q.y) / this.scale, 0, 60);
      }
    };
    cv.onpointercancel = (e) => pts.delete(e.pointerId);
    cv.onpointerup = (e) => {
      if (!pts.delete(e.pointerId) || moved) return;
      const pos = pt(e.clientX, e.clientY);
      const chosen = this.taps
        .filter((t) => dist(t.p, pos) < t.r)
        .sort((a, b) => dist(a.p, pos) - dist(b.p, pos))[0];
      this.action(
        pt(
          Math.round(this.cam.x + (pos.x - this.w / 2) / this.scale),
          Math.round(this.cam.y + (pos.y - this.h / 2) / this.scale),
        ),
        chosen?.id ?? '',
      );
    };
    cv.onwheel = (e) => {
      e.preventDefault();
      this.scale = clamp(this.scale * Math.exp(-e.deltaY * 0.0013), 19, 78);
    };
    this.scale = clamp(Math.min(innerWidth / 11, innerHeight / 15), 31, 55);
  }
  render(s: Game, alpha: number, t: number) {
    const c = this.c,
      cv = this.cv,
      w = (this.w = cv.clientWidth),
      h = (this.h = cv.clientHeight),
      ratio = Math.min(2, devicePixelRatio);
    if (cv.width !== Math.round(w * ratio) || cv.height !== Math.round(h * ratio)) {
      cv.width = Math.round(w * ratio);
      cv.height = Math.round(h * ratio);
    }
    const z = (this.scale = Math.max(this.scale, w / 79, h / 59));
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.lineCap = 'round';
    c.lineJoin = 'round';
    const hero = s.hero;
    const xy = (a: Actor) => pt(a.old.x + (a.x - a.old.x) * alpha, a.old.y + (a.y - a.old.y) * alpha);
    if (this.follow) {
      const focus = xy(hero),
        near = dist(hero, pt(34, 31)) < 3 ? Math.max(0, 1 - dist(hero, pt(34, 31)) / 3) : 0;
      this.cam.x += (focus.x + near * 2.35 - this.cam.x) * 0.14;
      this.cam.y += (focus.y - 0.45 - this.cam.y) * 0.14;
    }
    this.cam.x = clamp(this.cam.x, w / (2 * z), 80 - w / (2 * z));
    this.cam.y = clamp(this.cam.y, h / (2 * z), 60 - h / (2 * z));
    const dx = w / 2 - this.cam.x * z,
      dy = h / 2 - this.cam.y * z;
    const screen = (p: P) => pt(dx + p.x * z, dy + p.y * z);
    const visible = (p: P) =>
      Math.abs(p.x - this.cam.x) < w / (2 * z) + 3 && Math.abs(p.y - this.cam.y) < h / (2 * z) + 6;
    this.taps = [];
    c.save();
    c.translate(dx, dy);
    c.scale(z, z);
    c.drawImage(this.land, 0, 0, 80, 60);
    for (let i = 0; i < 390; i++) {
      const y = (i * 3.357 + t * (0.65 + (i % 7) * 0.12)) % 62;
      const x = river(y) + Math.cos(i * 37.29) * 2;
      if (!visible({ x, y })) continue;
      line(c, [x - 0.1, y, x, y + 0.03, x + 0.09, y + 0.01], 0.034, '#ddffdc99');
    }
    bridge(c, s, t);
    homestead(c, s);
    if (hero.path.length) {
      const end = hero.path.at(-1)!;
      c.save();
      c.setLineDash([0.015, 0.35]);
      line(c, [hero.x, hero.y, ...hero.path.flatMap((p) => [p.x, p.y])], 0.105, '#fffdda');
      c.restore();
      oval(c, end.x, end.y, 0.39, 0.23, '#f4f4ba80', 0.065, '#fff7cf');
    }
    const layers: { y: number; draw: () => void }[] = [];
    const overlay: (() => void)[] = [];
    for (const p of props) {
      if (!visible(p) || (s.box && p.type === 'chest')) continue;
      layers.push({
        y: p.y,
        draw: () => {
          c.save();
          c.translate(p.x, p.y);
          c.scale(p.scale / 32, p.scale / 32);
          if (Math.abs(hero.x - p.x) < 1.8 && hero.y < p.y && hero.y > p.y - 3.9) c.globalAlpha = 0.32;
          cached(c, p);
          if (p.type === 'mill') mast(c, t);
          c.restore();
        },
      });
      if (p.type === 'chest') this.taps.push({ p: screen(p), id: 'chest', r: 32 });
    }
    const pawn = (a: Actor, l: Look, id: string, name: string, hp?: number) => {
      if (!visible(a)) return;
      const p = xy(a),
        pos = screen(p),
        isHero = a === hero;
      layers.push({
        y: isHero ? 100 : p.y + 0.04,
        draw: () => {
          c.save();
          c.translate(p.x, p.y);
          c.scale(1 / 30, 1 / 30);
          if (isHero) {
            oval(c, 0, 0, 17, 7, '#2dcba888', 2.4, '#ffffcc');
            c.shadowColor = '#ffffd488';
            c.shadowBlur = 4;
          }
          if (id === 'enemy3') {
            oval(c, 0, 1, 14, 4, '#31224a77');
            c.translate(0, Math.sin(t * 3) * 4);
            path(c, [0, -4, -16, -32, -13, -51, -8, -41, 0, -64, 8, -42, 14, -52, 17, -31], '#563380', 2);
            oval(c, 0, -32, 11, 14, '#342344');
            for (const x of [-5, 5]) oval(c, x, -34, 2, 3, '#ffdfff');
            oval(c, 0, -21, 4 + Math.sin(t * 5), 4 + Math.sin(t * 5), '#e8caff');
          } else {
            if (a.hit > 0) c.globalAlpha = 0.65;
            drawCharacter(
              c,
              l,
              a.face,
              a.swing
                ? { mode: 'attack', p: 1 - a.swing / 10 }
                : a.path.length
                  ? { mode: 'walk', t }
                  : { mode: 'idle' },
              t,
              a.x,
            );
          }
          if (a === s.traders[0] && s.traders[0]!.wheels) {
            c.translate(a.face === 'left' ? 30 : -30, -1);
            cart(c);
          }
          c.restore();
        },
      });
      if (!isHero) {
        this.taps.push({ p: pt(pos.x, pos.y - z * 0.8), id, r: Math.max(25, z * 0.85) });
        if (name)
          overlay.push(() => {
            const y = pos.y - z * 1.78;
            label(
              c,
              pos.x,
              y,
              name,
              id.startsWith('enemy') ? '#ffc3a4' : '#fff4ce',
              id.startsWith('enemy') ? '#542c28ed' : '#123438ed',
            );
            this.taps.push({ p: pt(pos.x, y), id, r: 26 });
            if (hp !== undefined) {
              box(c, pos.x - 20, y + 14, 40, 4, '#261b1b');
              box(c, pos.x - 20, y + 14, 40 * hp, 4, '#fd7560');
            }
          });
      } else
        overlay.push(() => {
          const y = pos.y - z * 1.8 + Math.sin(t * 3) * 2;
          path(c, [pos.x - 7, y, pos.x + 7, y, pos.x, y + 8], '#ffda5b', 1.7, '#633b1e');
        });
    };
    for (const [i, p] of s.people.entries()) {
      if (i === 0 && s.traders[1]!.leg) continue;
      pawn(
        p,
        locals[i + 1]!,
        i < 2 ? 'praca' : i === 2 ? 'ponte' : i === 3 ? 'cais' : i === 4 && s.stall ? 'raso' : 'vila',
        (i < 4 && !s.recruit[i]) || (i === 4 && s.stall) ? villagers[i]! : '',
      );
    }
    for (const [i, d] of s.traders.entries())
      if (!i || d.leg) pawn(d, locals[i]!, i ? 'trader1' : 'trader0', d.name);
    for (const [i, e] of s.enemies.entries())
      if (e.hp > 0) pawn(e, locals[i + 8]!, 'enemy' + i, enemyNames[i]!, e.hp / e.max);
    pawn(hero, look(s.name, s.appearance, s.role, s.armor), 'hero', '');
    layers.sort((a, b) => a.y - b.y).forEach((l) => l.draw());
    const effect = (from: Actor, to: Actor, magic: boolean) => {
      const a = xy(from),
        b = xy(to);
      if (!from.swing || (!visible(a) && !visible(b))) return;
      const p = 1 - from.swing / 10,
        x = a.x + (b.x - a.x) * p,
        y = a.y + (b.y - a.y) * p - 0.77 - 0.42 * Math.sin(Math.PI * p);
      const light = magic ? '#ad8eff' : '#ffba56';
      line(c, [x - 0.16 * (b.x - a.x), y - 0.16 * (b.y - a.y), x, y], 0.12, light);
      oval(c, x, y, 0.135, 0.135, '#fff5b0', 0.07, light);
      if (to.hit) oval(c, b.x, b.y - 0.79, 0.68 - p * 0.24, 0.68 - p * 0.24, '', 0.06, '#fff49f');
    };
    const target = s.enemies[s.target] ?? s.enemies.find((e) => e.hit && e.chase);
    if (target) effect(hero, target, s.role === 2);
    for (const [i, e] of s.enemies.entries()) if (e.chase && e.swing) effect(e, hero, i === 3);
    c.restore();
    const phase = (s.tick % dayLength) / dayLength;
    const night = clamp((phase - 0.63) * 5, 0, 1) * clamp((1 - phase) * 12, 0, 1);
    if (night > 0) {
      box(c, 0, 0, w, h, 'rgba(19,23,72,' + night * 0.53 + ')');
      for (const p of [
        ...props.filter((p) => ['house', 'mill', 'fire', 'bell'].includes(p.type) && visible(p)),
        hero,
      ]) {
        const a = screen(p),
          g = c.createRadialGradient(a.x, a.y, 0, a.x, a.y, 2.9 * z);
        g.addColorStop(0, '#ffcb527c');
        g.addColorStop(1, '#ffbf4f00');
        c.fillStyle = g;
        c.fillRect(a.x - 3 * z, a.y - 3 * z, 6 * z, 6 * z);
      }
    }
    for (let i = 0; i < 38; i++) {
      const x = (i * 73.89 + t * 9) % w,
        y = (i * 139.6 + 12 * t + 20 * Math.cos(t + i)) % h;
      oval(c, x, y, 2.5, 1.6, night > 0.5 ? '#ffe175' : '#ffdc53a0');
    }
    for (const p of places) {
      if (!visible(p) || ['vale.ponte', 'vale.acampa'].includes(p.id)) continue;
      const { x, y } = screen(p),
        id = p.id.slice(5);
      const ay = y + (id === 'praca' || id === 'raso' ? z : 0);
      if (dist(p, s.hero) > 2.5) {
        label(c, x, ay, p.name, '#fff6cc', '#25412ee0', 12);
        this.taps.push({ p: pt(x, ay), id, r: 40 });
      }
    }
    const marker = (p: P, y: number, labelText: string, id: string) => {
      if (!visible(p)) return;
      const pos = screen(p),
        cy = pos.y + z * y;
      label(c, pos.x, cy, labelText, '#ffde87', '#322a21eb', 13);
      this.taps.push({ p: pt(pos.x, cy), id, r: 29 });
    };
    if (s.routeName) marker(pt(36, 44), -0.35, s.routeName, 'journal');
    if (s.stall) marker(pt(34, 47), -1.8, 'Banca de Rosa', 'raso');
    marker(pt(17, 21), 0.8, s.stock ? 'Pão • ' + price(s.stock) + ' moedas' : 'Sem pão', 'vila');
    for (const draw of overlay) draw();
  }
}
