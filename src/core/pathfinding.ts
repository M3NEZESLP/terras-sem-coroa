import type { WalkGrid } from './grid';
import type { Vec2 } from './world';

const DIRS: readonly [number, number, number][] = [
  [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
  [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2],
];

/**
 * A* em tiles, com diagonais sem cortar quina.
 * Devolve os tiles a percorrer (sem o de partida) ou null se não houver caminho.
 * Determinístico: empates são resolvidos sempre na mesma ordem.
 */
export function findPath(grid: WalkGrid, from: Vec2, to: Vec2, maxNodes = 4000): Vec2[] | null {
  const sx = Math.round(from.x), sy = Math.round(from.y);
  const tx = Math.round(to.x), ty = Math.round(to.y);
  if (!grid.walkable(tx, ty)) return null;
  if (sx === tx && sy === ty) return [];
  const key = (x: number, y: number) => y * grid.width + x;
  const h = (x: number, y: number) => {
    const dx = Math.abs(x - tx), dy = Math.abs(y - ty);
    return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
  };
  const g = new Map<number, number>([[key(sx, sy), 0]]);
  const came = new Map<number, number>();
  const open: { k: number; x: number; y: number; f: number; order: number }[] = [{ k: key(sx, sy), x: sx, y: sy, f: h(sx, sy), order: 0 }];
  const closed = new Set<number>();
  let order = 1;
  while (open.length > 0) {
    let best = 0;
    for (let i = 1; i < open.length; i++) {
      const a = open[i]!, b = open[best]!;
      if (a.f < b.f - 1e-9 || (Math.abs(a.f - b.f) <= 1e-9 && a.order < b.order)) best = i;
    }
    const cur = open.splice(best, 1)[0]!;
    if (closed.has(cur.k)) continue;
    if (cur.x === tx && cur.y === ty) {
      const path: Vec2[] = [];
      let k = cur.k;
      while (k !== key(sx, sy)) {
        path.push({ x: k % grid.width, y: Math.floor(k / grid.width) });
        k = came.get(k)!;
      }
      return path.reverse();
    }
    closed.add(cur.k);
    if (closed.size > maxNodes) return null;
    for (const [dx, dy, cost] of DIRS) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!grid.walkable(nx, ny)) continue;
      if (dx !== 0 && dy !== 0 && (!grid.walkable(cur.x + dx, cur.y) || !grid.walkable(cur.x, cur.y + dy))) continue;
      const nk = key(nx, ny);
      if (closed.has(nk)) continue;
      const ng = g.get(cur.k)! + cost;
      if (ng < (g.get(nk) ?? Infinity) - 1e-9) {
        g.set(nk, ng);
        came.set(nk, cur.k);
        open.push({ k: nk, x: nx, y: ny, f: ng + h(nx, ny), order: order++ });
      }
    }
  }
  return null;
}
