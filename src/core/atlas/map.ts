import { findPath } from '../pathfinding';
import { Rng, seedRng } from '../rng';
import { placesSchema } from '../../schemas/vale';
import pts from '../../../data/vale.json';
import type { Vec2 } from '../world';

export const places = placesSchema.parse(pts);
export const loc = (s: string) => places.find((p) => p.id === 'vale.' + s)!;
export type P = Vec2;
export const pt = (x: number, y: number): P => ({ x, y });
export const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.y - b.y);
export const width = 80,
  height = 60;
export type Prop = P & { type: string; scale: number; seed: number };
export const props: Prop[] = [];
const blocked = new Set<number>();
const rng = new Rng(seedRng(612));
function add(type: string, x: number, y: number, scale = 1, r = 0) {
  props.push({ type, x, y, scale, seed: rng.nextUint32() });
  for (let i = -r; i <= r; i++) for (let j = -r; j <= 0; j++) blocked.add((y + j) * 80 + x + i);
}
export const river = (y: number) =>
  40.5 +
  1.4 *
    Math.sin((y - 30) * 0.19) *
    Math.min(1, Math.abs(y - 30) / 6, Math.abs(y - 49) / 5, Math.abs(y - 41) / 4);
export const lake = (x: number, y: number) => Math.hypot((x - 31) / 4.2, (y - 8) / 3.7) < 1;
export function road(x: number, y: number) {
  return (
    Math.abs(y - 30) < 1.48 ||
    (x < 39 &&
      ((Math.abs(x - 20) < 1.4 && y >= 19 && y <= 48) ||
        (Math.abs(y - 21) < 1 && x >= 12 && x <= 31) ||
        (Math.abs(x - 13) < 1 && y >= 11 && y <= 21) ||
        (Math.abs(x - 30) < 1 && y >= 12 && y <= 21) ||
        (y > 20 && y < 31 && Math.abs(x - y + 1) < 1.45) ||
        (x >= 19 && x <= 37 && Math.abs(y - (47 - (x - 20) * 0.34)) < 1.15))) ||
    (x >= 53 && x <= 72 && Math.abs(y - (30 - (x - 53) * 0.32)) < 1) ||
    (x > 45 && y >= 30 && y <= 46 && Math.abs(x - 53 - (y - 30) * 0.43) < 1.25)
  );
}
export const plots = [pt(13, 44), pt(18, 43), pt(24, 42), pt(27, 48), pt(22, 52), pt(16, 52), pt(11, 50)];
for (const [x, y] of [
  [17, 19],
  [21, 18],
  [26, 18],
  [15, 25],
  [25, 28],
  [11, 22],
  [33, 27],
  [55, 28],
  [71, 22],
])
  add('house', x!, y!, 1, 1);
add('mill', 52, 28, 1.2, 1);
add('shop', 18, 23);
add('shop', 24, 23);
add('bell', 37, 32);
add('camp', 59, 13, 1, 1);
add('camp', 67, 11, 1, 1);
add('camp', 69, 17, 1, 1);
add('fire', 63, 15);
add('chest', 68, 18);
add('bell', 17, 47);
for (const [x, y] of [
  [62, 44],
  [67, 42],
  [71, 46],
  [69, 51],
  [63, 51],
])
  add('pillar', x!, y!);
for (const [x, y] of [
  [35, 26],
  [30, 35],
  [46, 26],
  [48, 34],
  [34, 43],
  [15, 41],
  [23, 15],
  [58, 31],
])
  add('gold', x!, y!, 1.14);
for (let y = 0; y < height; y++)
  for (let x = 0; x < width; x++) {
    if (
      lake(x, y) ||
      Math.abs(x - river(y)) < 3 ||
      road(x, y) ||
      places.some((p) => dist(p, { x, y }) < 2.4) ||
      (x > 31 && x <= 38 && y >= 30 && y <= 35) ||
      (x >= 49 && x < 56 && y >= 30 && y <= 34) ||
      (x > 31 && x < 39 && y >= 45 && y <= 51)
    )
      continue;
    const edge = x < 2 || y < 2 || x > 77 || y > 57;
    if (
      !edge &&
      ((x > 7 && x < 30 && y >= 39 && y < 55) ||
        (x > 26 && x < 35 && y > 16 && y < 23) ||
        (x > 56 && x < 73 && y > 8 && y < 20) ||
        (x > 59 && x < 74 && y > 39 && y < 54) ||
        props.some((p) => dist(p, { x, y }) < (p.type === 'house' ? 3.5 : 1.8)))
    )
      continue;
    const forest = (x < 16 && y < 18) || (x > 47 && x < 54 && y > 33 && y < 45);
    if (edge || rng.next() < (forest ? 0.56 : 0.095)) {
      add(rng.next() < 0.21 ? 'rock' : rng.next() < 0.18 ? 'gold' : 'tree', x, y, 0.68 + rng.next() * 0.56);
    }
  }
export type Water = { bridge: boolean; boat: boolean; high: boolean };
export function grid(w: Water) {
  return {
    width,
    height,
    walkable: (x: number, y: number) => {
      if (x < 2 || x >= 78 || y < 2 || y >= 58 || blocked.has(y * 80 + x) || lake(x, y)) return false;
      if (Math.abs(x - river(y)) > 2.32) return true;
      return (
        (w.bridge && Math.abs(y - 30) <= 1) || (w.boat && y === 41) || (!w.high && Math.abs(y - 49) <= 1)
      );
    },
  };
}
export function trace(w: Water, from: P, points: P[]) {
  const path: P[] = [];
  const g = grid(w);
  for (const q of points) {
    const part = findPath(g, from, q, 5000);
    if (!part) return null;
    path.push(...part);
    from = q;
  }
  return path;
}
export const shore = loc('ponte'),
  mill = loc('moinho');
export function shortcut(stops: P[] = []) {
  const path = trace({ bridge: false, boat: false, high: false }, shore, [...stops, mill]);
  if (!path || path.length > 108 || path.some((p) => p.y < 22 || p.y > 54 || p.x < 25 || p.x > 57))
    return null;
  return [pt(36, 30), ...path];
}
