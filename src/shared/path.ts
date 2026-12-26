import {pushOut} from './collision';
import type {Obstacle, Point, Rect} from './collision';

const CELL = 0.08;

type Grid = {columns: number; rows: number; free: Uint8Array};
/** Нерухомыя перашкоды не мяняюцца, таму сетку лічым адзін раз на спіс. */
const grids = new WeakMap<readonly Obstacle[], Map<string, Grid>>();
const gridOf = (radius: number, obstacles: readonly Obstacle[], area: Rect): Grid => {
  const known = grids.get(obstacles) ?? new Map<string, Grid>();
  grids.set(obstacles, known);
  const key = [radius, area.minX, area.maxX, area.minZ, area.maxZ].join();
  const cached = known.get(key);
  if (cached) return cached;
  const columns = Math.floor((area.maxX - area.minX) / CELL) + 1;
  const rows = Math.floor((area.maxZ - area.minZ) / CELL) + 1;
  const free = new Uint8Array(columns * rows).map((_, id) => {
    const p = {x: area.minX + (id % columns) * CELL, z: area.minZ + Math.floor(id / columns) * CELL};
    return Number(p.x >= area.minX + radius && p.x <= area.maxX - radius && p.z >= area.minZ + radius && p.z <= area.maxZ - radius && obstacles.every((o) => pushOut(p, radius, o) === p));
  });
  const grid = {columns, rows, free};
  known.set(key, grid);
  return grid;
};

/**
 * Шлях паміж перашкодамі: пункты павароту разам з мэтай, або null, калі прайсці нельга.
 * moving — тое, што рухаецца, напрыклад другі кот.
 */
export const findPath = (from: Point, to: Point, radius: number, obstacles: readonly Obstacle[], area: Rect, moving: readonly Obstacle[] = []): Point[] | null => {
  const {columns, rows, free: fixed} = gridOf(radius, obstacles, area);
  const pointOf = (id: number): Point => ({x: area.minX + (id % columns) * CELL, z: area.minZ + Math.floor(id / columns) * CELL});
  const isAside = (p: Point) => moving.every((o) => pushOut(p, radius, o) === p);
  const free = moving.length ? fixed.map((ok, id) => Number(ok && isAside(pointOf(id)))) : fixed;
  const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
  const nearestFree = (p: Point) => {
    let best = -1;
    let bestDistance = 0.4;
    free.forEach((ok, id) => {
      const d = ok ? distance(p, pointOf(id)) : Infinity;
      if (d < bestDistance) [best, bestDistance] = [id, d];
    });
    return best;
  };

  const [start, goal] = [nearestFree(from), nearestFree(to)];
  if (start < 0 || goal < 0) return null;
  const previous = new Int32Array(free.length).fill(-1);
  previous[start] = start;
  const queue = [start];
  for (let head = 0; head < queue.length && previous[goal] < 0; head++) {
    const id = queue[head];
    const [column, row] = [id % columns, Math.floor(id / columns)];
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const [c, r] = [column + dx, row + dz];
      const next = r * columns + c;
      if (c < 0 || r < 0 || c >= columns || r >= rows || !free[next] || previous[next] >= 0) continue;
      previous[next] = id;
      queue.push(next);
    }
  }
  if (previous[goal] < 0) return null;

  const cells = [to];
  for (let id = goal; id !== start; id = previous[id]) cells.unshift(pointOf(id));
  cells.unshift(pointOf(start));
  // выпростваем: пакідаем толькі пункты, дзе сапраўды трэба павярнуць
  const isClear = (a: Point, b: Point) => {
    const steps = Math.ceil(distance(a, b) / 0.04);
    for (let i = 1; i < steps; i++) {
      // пункт вольны, калі вольныя ўсе клеткі вакол яго
      const column = (a.x + ((b.x - a.x) * i) / steps - area.minX) / CELL;
      const row = (a.z + ((b.z - a.z) * i) / steps - area.minZ) / CELL;
      for (const r of [Math.floor(row + 1e-6), Math.ceil(row - 1e-6)]) for (const c of [Math.floor(column + 1e-6), Math.ceil(column - 1e-6)]) if (!free[r * columns + c]) return false;
    }
    return true;
  };
  const path: Point[] = [];
  let at = 0;
  while (at < cells.length - 1) {
    let next = cells.length - 1;
    while (next > at + 1 && !isClear(cells[at], cells[next])) next--;
    path.push(cells[next]);
    at = next;
  }
  return path.length ? path : [to];
};

export const pathLength = (from: Point, path: readonly Point[]) =>
  path.reduce((sum, p, i) => sum + Math.hypot(p.x - (path[i - 1] ?? from).x, p.z - (path[i - 1] ?? from).z), 0);
