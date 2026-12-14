import { lake, river, road, props, plots, pt, dist, type P, type Prop } from '../../core/atlas/map';
import { Rng, seedRng } from '../../core/rng';
import { day, high, boat, toll, type Game } from '../../core/atlas/valley';
type C = CanvasRenderingContext2D;
const ink = '#233639',
  deep = '#143c3c',
  wood = '#98522c';
export function oval(c: C, x: number, y: number, w: number, h: number, t: string, l = 0, col = ink) {
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  paint(c, t, l, col);
}
function paint(c: C, t: string, l: number, col: string) {
  if (t) {
    c.fillStyle = t;
    c.fill();
  }
  if (l) {
    c.lineWidth = l;
    c.strokeStyle = col;
    c.stroke();
  }
}
export function box(c: C, x: number, y: number, w: number, h: number, t: string, l = 0, col = ink, r = 0) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  paint(c, t, l, col);
}
export function path(c: C, p: number[], t: string, l = 0, col = ink) {
  c.beginPath();
  c.moveTo(p[0]!, p[1]!);
  for (let i = 2; i < p.length; i += 2) c.lineTo(p[i]!, p[i + 1]!);
  if (t) c.closePath();
  paint(c, t, l, col);
}
export const line = (c: C, p: number[], l: number, t: string) => path(c, p, '', l, t);
function init(w: number, h: number) {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d')!;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  return c;
}
const unit = 42;
export function landscape() {
  const c = init(80 * unit, 60 * unit);
  c.scale(unit, unit);
  const rng = new Rng(seedRng(139)),
    r = () => rng.next();
  c.fillStyle = '#9ab65b';
  c.fillRect(0, 0, 80, 60);
  for (let j = 0; j < 1450; j++) {
    const x = r() * 80,
      y = r() * 60,
      z = r() * 4 + 1;
    const g = c.createRadialGradient(x, y, 0.1, x, y, z);
    g.addColorStop(0, r() > 0.5 ? '#fbe86265' : '#24835d88');
    g.addColorStop(1, '#74af6000');
    oval(c, x, y, z, z, g as unknown as string);
  }
  // Terrain dabs keep an irregular, readable edge on each trail.
  for (let x = 0; x < 80; x += 0.19)
    for (let y = 0; y < 60; y += 0.19) {
      if (road(x, y)) oval(c, x, y, 0.15 + r() * 0.25, 0.13 + r() * 0.16, '#d7a360');
    }
  for (let x = 0; x < 80; x += 0.16)
    for (let y = 0; y < 60; y += 0.16)
      if (road(x, y)) oval(c, x, y, 0.16 + r() * 0.13, 0.14 + r() * 0.07, '#e3b773');
  for (let i = 0; i < 32500; i++) {
    const x = r() * 80,
      y = r() * 60,
      z = 0.025 + r() * 0.09;
    if (road(x, y)) {
      oval(c, x, y, z * 1.4, z * 0.6, r() < 0.5 ? '#ad693a55' : '#ffe3a578');
    } else if (i % 4 === 0) {
      path(
        c,
        [x - z, y, x - z * 2, y - z * 2, x, y - z * 0.5, x + z, y - z * 2, x + z * 0.6, y],
        r() > 0.55 ? '#50884eb0' : '#d6db6e',
      );
      if (i % 16 === 0) {
        oval(c, x, y - 0.11, 0.052, 0.048, i % 3 === 0 ? '#fff5cd' : '#ffb522');
        oval(c, x + 0.11, y - 0.05, 0.03, 0.035, '#ffeb88');
      }
    } else oval(c, x, y, z * 1.3, z * 0.6, i % 2 ? '#39764b3d' : '#ffe58a3e');
  }
  for (const y of [29.53, 30.48]) {
    const pp: number[] = [];
    for (let x = 0; x < 80; x += 0.2) pp.push(x, y + Math.sin(x * 0.99) * 0.049);
    line(c, pp, 0.078, '#b4763b75');
  }
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 8; j++) {
      const x = 27.5 + j * 0.8,
        y = 16 + i * 0.85;
      oval(c, x, y, 0.54, 0.38, '#a7723e');
      for (let k = -1; k <= 1; k++) {
        line(c, [x, y, x + k * 0.19, y - 0.45], 0.08, '#7a8732');
        oval(c, x + k * 0.2, y - 0.43, 0.105, 0.18, '#ffd251');
      }
    }
  for (const [wid, color] of [
    [2.82, '#c89453'],
    [2.64, '#f0ce8c'],
    [2.4, '#b0e1a3'],
    [2.32, '#3dab8e'],
    [2.02, '#198f83'],
    [1.56, '#127878'],
  ] as const) {
    let p: number[] = [];
    for (let y = 0; y < 61; y += 0.12) p.push(river(y) - wid + Math.sin(y * 6) * 0.052 + r() * 0.05, y);
    for (let y = 61; y >= -0.2; y -= 0.12) p.push(river(y) + wid + Math.sin(y * 8) * 0.043 + r() * 0.05, y);
    path(c, p, color);
    oval(c, 31, 8, wid + 1.9, wid + 1.38, color);
  }
  for (let i = 0; i < 2800; i++) {
    const y = r() * 60,
      x = river(y) + r() * 4.48 - 2.24;
    if (i % 3 === 0) oval(c, x, y, 0.14 * r(), 0.5 * r(), '#04576731');
    else line(c, [x, y, x + 0.05, y + 0.04, x + 0.06, y + 0.18 * r()], r() * 0.038, '#a1f6c64b');
    if (i % 11 === 0) {
      const q = pt(31 + r() * 8 - 4, 8 + r() * 6 - 3);
      if (lake(q.x, q.y)) oval(c, q.x, q.y, 0.23, 0.034, '#ccf1d256');
    }
  }
  for (let i = 0; i < 250; i++) {
    const y = r() * 60,
      x = river(y) + (r() > 0.5 ? 1 : -1) * (2.19 + r() * 0.53);
    oval(c, x, y, 0.19, 0.11, '#405e48');
    oval(c, x, y - 0.06, 0.17, 0.099, '#bfb481');
    if (i % 3 === 0) line(c, [x - 0.1, y, x - 0.2, y - 0.37, x, y, x + 0.04, y - 0.53], 0.05, '#4a7e44');
  }
  for (const p of props)
    if (['tree', 'gold', 'house', 'mill', 'camp', 'rock'].includes(p.type)) {
      oval(c, p.x + 0.43, p.y + 0.14, 1.28 * p.scale, 0.62 * p.scale, '#123b3c43');
      oval(c, p.x, p.y, 0.53 * p.scale, 0.29 * p.scale, '#24393255');
    }
  for (let i = 0; i < 200; i++) {
    const x = 66 + r() * 10 - 5,
      y = 47 + r() * 8 - 4;
    box(c, x, y, 0.82, 0.64, '#b3a782', 0.038, '#817d61', 0.09);
  }
  for (let i = 0; i < 16; i++) {
    c.save();
    c.translate(66, 47);
    c.rotate((i * Math.PI) / 8);
    box(c, -0.48, 3, 1, 0.32, '#83669d', 0.06, '#5c4f64');
    c.restore();
  }
  return c.canvas;
}
function tree(c: C, gold: boolean, seed: number) {
  const rng = new Rng(seedRng(seed)),
    r = () => rng.next();
  const pal = gold
    ? ['#9b5222', '#cd7221', '#f49c16', '#ffc221', '#ffe367']
    : ['#16443b', '#1c6250', '#26815a', '#52a151', '#94bf5b'];
  path(
    c,
    [
      -20, 2, -8, -7, -5, -28, -17, -42, -12, -46, 0, -38, 11, -68, 17, -67, 6, -32, 29, -45, 27, -37, 7,
      -22, 8, -5, 17, 1, 2, -2, -2, 5, -9, -2,
    ],
    '#73512d',
    2,
  );
  line(c, [-6, -4, 0, -12, 0, -30, 10, -46], 2, '#b47a41');
  for (let n = 0; n < 9; n++) {
    const x = ((n % 3) - 1) * (n < 6 ? 31 : 24) + r() * 7 - 3,
      y = -44 - Math.floor(n / 3) * 19 - r() * 14,
      z = 19 + r() * 8;
    for (let k = 0; k < 3; k++) {
      const a = k === 0 ? 0 : k === 1 ? 2 : 3;
      oval(c, x - k * 2, y - k * 6, z - k * 2, z * 0.76 - k, pal[a]!, k ? 0 : 1.8);
      for (let b = 0; b < 8; b++) {
        const t = b * 0.785;
        oval(
          c,
          x + Math.cos(t) * z * 0.7 - k * 2,
          y + Math.sin(t) * z * 0.46 - k * 6,
          z * (0.26 + r() * 0.24),
          z * (0.26 + r() * 0.17),
          pal[a]!,
        );
      }
    }
    for (let i = 0; i < 9; i++)
      oval(c, x + r() * 32 - 22, y - r() * 18 - 9, r() * 5 + 1, r() * 3 + 1, pal[4]!);
  }
}
function house(c: C, type: string) {
  const mill = type === 'mill',
    w = mill ? 46 : 60;
  box(c, -w, -65, w * 2, 65, '#fff1c7', 3);
  box(c, 16, -61, w - 16, 60, '#d89a6c');
  box(c, -w, -12, w * 2, 10, '#a0683d', 1.4);
  box(c, -12, -37, 23, 36, '#583b28', 2, ink, 3);
  for (let x = -9; x < 11; x += 5) line(c, [x, -33, x, -3], 2, '#865035');
  oval(c, 5, -19, 1.9, 1.9, '#ffe488');
  for (const x of [-w * 0.63, w * 0.65]) {
    box(c, x - 10, -37, 20, 19, '#235765', 2, ink, 2);
    box(c, x - 6, -34, 12, 12, '#ffd36c');
    line(c, [x, -35, x, -21], 2, ink);
    line(c, [x - 7, -28, x + 7, -28], 2, ink);
    box(c, x - 13, -20, 26, 4, '#5d412f', 1);
  }
  box(c, -w, -65, w * 2, 20, '#70402f66');
  if (!mill) box(c, 22, -112, 16, 47, '#bcb199', 2);
  path(c, [-w - 7, -50, -w + 12, -96, w - 14, -96, w + 7, -50], '#a33d26', 3);
  for (let y = 0; y < 6; y++) {
    const l = w - 12 + y * 3;
    for (let x = -l; x < l - 3; x += 10)
      box(c, x, -94 + y * 7, 10, 10, (x + 2 * y) % 4 ? '#d76434' : '#ee8d45', 0.8, '#7f3428', 2);
  }
  line(c, [-w + 8, -96, w - 9, -96], 5, '#ffad58');
  line(c, [-w - 7, -50, w + 7, -50], 4, '#67352b');
}
export function mast(c: C, t: number) {
  c.save();
  c.translate(0, -62);
  c.rotate(t * 0.46);
  for (let i = 0; i < 4; i++) {
    c.rotate(Math.PI / 2);
    path(c, [6, 1, 24, 0, 63, 1, 63, 17, 25, 10], '#ffefd0', 1.4);
    line(c, [0, 0, 66, 0], 4, wood);
    for (let j = 30; j < 64; j += 10) line(c, [j, 0, j, 10], 1, wood);
  }
  oval(c, 0, 0, 7, 7, '#e98436', 2);
  c.restore();
}
export function cart(c: C) {
  box(c, -21, -15, 42, 14, '#9d5426', 2);
  for (let i = -1; i <= 1; i++) {
    oval(c, i * 12, -21, 8, 10, '#ffebbd', 1.5);
    line(c, [i * 12 - 3, -31, i * 12 + 3, -31], 3, wood);
  }
  for (const x of [-14, 14]) {
    oval(c, x, -2, 8, 8, '#583925', 2);
    oval(c, x, -2, 4, 4, '#d9954d');
  }
}
export function object(c: C, type: string, seed = 24) {
  switch (type) {
    case 'gold':
    case 'tree':
      tree(c, type === 'gold', seed);
      break;
    case 'house':
    case 'mill':
      house(c, type);
      break;
    case 'rock':
      path(c, [-18, 0, -20, -11, -7, -23, 8, -20, 19, -6, 12, 3], '#6c776a', 1.7);
      path(c, [-19, -10, -6, -23, 8, -20, 0, -11], '#c7c492');
      break;
    case 'bell':
      box(c, -15, -58, 6, 59, wood, 2);
      box(c, -21, -64, 48, 7, '#cb8036', 2);
      line(c, [8, -58, 8, -46], 3, ink);
      path(c, [-1, -30, 3, -45, 8, -49, 14, -46, 18, -30, 21, -26, -5, -26], '#ec9f22', 2);
      line(c, [5, -44, 2, -33], 3, '#ffe384');
      oval(c, 8, -23, 3, 3, '#8b5624', 1);
      break;
    case 'camp':
      path(c, [-58, 0, -13, -62, 22, -62, 58, 0], '#f0cd9b', 2.5);
      path(c, [-58, 0, -13, -62, 10, 0], '#b1744b', 2);
      path(c, [-42, 0, -15, -46, -4, 0], ink);
      break;
    case 'pillar':
      box(c, -11, -52, 23, 52, '#d3cca9', 2);
      box(c, 0, -51, 10, 51, '#a09b8c');
      box(c, -14, -56, 29, 8, '#c3b791', 2);
      box(c, -11, -44, 22, 7, '#335b80');
      break;
    case 'chest':
      box(c, -16, -20, 32, 21, wood, 2, ink, 3);
      box(c, -18, -22, 36, 10, '#c1772e', 2, ink, 3);
      box(c, -4, -15, 8, 9, '#ffd868', 1);
      break;
    case 'shop':
      box(c, -33, -18, 66, 18, wood, 2);
      line(c, [-30, -15, -30, -43, 30, -43, 30, -15], 4, wood);
      for (let i = -3; i <= 3; i++)
        box(c, i * 10 - 5, -51, 10, 22, i % 2 ? '#b94531' : '#fceecc', 1, ink, 2);
      for (let i = -2; i <= 2; i++) oval(c, i * 9, -19, 5, 5, i % 2 ? '#f7ae2e' : '#b13a2f', 1);
      break;
    case 'fire':
      for (let i = 0; i < 8; i++)
        oval(c, Math.sin(i * 0.79) * 15, Math.cos(i * 0.79) * 7, 6, 4, '#878477', 1);
      path(c, [-9, -3, -13, -19, -6, -13, 0, -34, 5, -13, 12, -20, 9, -3], '#e35828', 1);
      oval(c, 0, -8, 6, 9, '#ffde5d');
      break;
  }
}
const sprites = new Map<string, HTMLCanvasElement>();
export function cached(c: C, p: Prop) {
  const key = p.type + (p.seed % 4);
  let image = sprites.get(key);
  if (!image) {
    const b = init(360, 336);
    b.scale(2, 2);
    b.translate(90, 150);
    object(b, p.type, p.seed);
    image = b.canvas;
    sprites.set(key, image);
  }
  c.drawImage(image, -90, -150, 180, 168);
}
export function bridge(c: C, s: Game, t: number) {
  c.save();
  c.translate(40.5, 30);
  c.scale(1 / 32, 1 / 32);
  for (const y of [-36, 33]) {
    for (const i of [-1, 1]) {
      box(c, i * 65 - 16, y - 4, 32, 23, '#96876c', 2);
      box(c, i * 65 - 18, y - 8, 36, 12, '#d9bf8b', 2);
    }
  }
  for (const y of [-30, 25]) box(c, -88, y, 176, 6, '#694227', 2);
  for (let i = -8; i <= 8; i++) {
    if (!s.bridge && Math.abs(i) < 3) continue;
    const x = i * 10;
    box(
      c,
      x - 5,
      -36,
      11,
      73,
      i % 2 === 0 ? '#b46b36' : s.bridge ? '#e4a258' : '#c98946',
      1.6,
      '#5c3926',
      2,
    );
    for (const y of [-29, 30]) oval(c, x, y, 1.25, 1.25, ink);
    line(c, [x - 2, -24, x - 2, 12], 1, '#fde18d68');
  }
  if (!s.bridge)
    for (const i of [1, -1])
      for (let j = 0; j < 3; j++)
        path(
          c,
          [
            25 * i,
            -29 + j * 22,
            (11 + j * 3) * i,
            -23 + j * 22,
            21 * i,
            -22 + j * 22,
            17 * i,
            -18 + j * 22,
            25 * i,
            -17 + j * 22,
          ],
          '#d99c5c',
          1.3,
          '#503a26',
        );
  for (const y of [-46, 24])
    for (const i of [-1, 1]) {
      const far = s.bridge ? 0 : 35;
      box(c, i > 0 ? far : -88, y, 88 - far, 5, '#e5a960', 1.8);
      for (const x of [35, 80]) {
        box(c, x * i - 4, y - 5, 8, 18, wood, 2);
        oval(c, x * i, y - 5, 5, 3, '#edc882', 1);
      }
    }
  if (s.bridge) {
    line(c, [-91, -26, -91, -90], 4, ink);
    path(
      c,
      [-91, -89, -65, -89, -65, -52, -78, -61, -91, -52],
      s.bridge === 'Coroa' ? '#ffc627' : '#1f9789',
      2,
    );
    if (toll(s)) oval(c, -78, -74, 6, 6, '#fedc73', 1.4);
  }
  c.restore();
  if (!high(s)) {
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 8; i++) {
        const x = 38 + i * 0.69,
          y = 48 + j * 0.86 + Math.cos(i * 2) * 0.12;
        oval(c, x, y + 0.09, 0.37, 0.26, '#075e63');
        oval(c, x, y, 0.34, 0.24, '#c0b989', 0.05, '#527574');
      }
  }
  for (const x of [37, 43]) box(c, x, 40.5, 1.2, 1, '#bd7d44', 0.07);
  if (boat(s)) {
    const x = 39 + Math.sin(t * 0.57) * 1.5;
    box(c, x, 40.35, 3, 1.28, '#905634', 0.07, ink, 0.4);
    for (let j = 0; j < 7; j++) box(c, x + 0.18 + j * 0.38, 40.47, 0.36, 1, '#e4a85a', 0.03);
  }
  if (s.route.length && (s.guide || s.public || s.uses > 0)) {
    const pts = s.route.flatMap((p) => [p.x, p.y]);
    c.save();
    if (s.routeName && s.uses >= 2) {
      line(c, pts, 0.66, '#dcac67a6');
      line(c, pts, 0.38, '#f5c26a9e');
    }
    c.setLineDash([0.08, 0.44]);
    line(c, pts, 0.12, '#fff2bb');
    c.restore();
    if (s.public) {
      box(c, 35.5, 30.9, 0.14, 0.86, wood, 0.04);
      path(c, [35, 31.12, 35.9, 31.12, 36.13, 30.91, 35.9, 30.7, 35, 30.7], '#ffc040', 0.05);
    }
  }
}
export function homestead(c: C, s: Game) {
  if (s.stall) {
    c.save();
    c.translate(34, 47);
    c.scale(0.032, 0.032);
    object(c, 'shop');
    c.restore();
  }
  for (let i = 0; i < s.stock; i++) {
    const x = 16.2 + (i % 4) * 0.43,
      y = 21 - Math.floor(i / 4) * 0.52;
    oval(c, x, y, 0.235, 0.32, '#f1d592', 0.05, '#5c3926');
    box(c, x - 0.15, y - 0.34, 0.3, 0.09, '#ad552a');
  }
  for (const [i, p] of plots.entries()) {
    const id = s.building[s.plots.indexOf(i)];
    if (id === undefined) {
      box(c, p.x - 1.5, p.y - 1, 3, 1.5, '#f5db8740', 0.045, '#81774e', 0.1);
      for (const dx of [-1.4, 1.4]) box(c, p.x + dx, p.y - 0.1, 0.12, 0.65, wood, 0.04);
      continue;
    }
    c.save();
    c.translate(p.x, p.y);
    c.scale(0.03, 0.03);
    object(c, ['fire', 'house', 'camp', 'mill', 'shop', 'house', 'bell'][id]!);
    c.restore();
  }
}
