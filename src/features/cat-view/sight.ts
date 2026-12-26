import type {Obstacle, Point} from '../../shared/collision';

export type Spot = Point & {y: number};
const STEP = 0.02;
/** Бліжэй камера да прадметаў не падыходзіць, каб не зазірнуць унутр. */
const MARGIN = 0.045;
const TABLETOP = 0.05;
/** Ад галавы да сярэдзіны спіны: далей назад праз перашкоду не шукаем, там ужо суседні пакой. */
const BODY = 0.24;

/** Памеры чытаюцца кожны раз: людзі і дзверы ў спісе рухаюцца. */
const isClose = (p: Spot, o: Obstacle) =>
  o.kind === 'circle' ? Math.hypot(p.x - o.x, p.z - o.z) < o.radius + MARGIN : p.x > o.minX - MARGIN && p.x < o.maxX + MARGIN && p.z > o.minZ - MARGIN && p.z < o.maxZ + MARGIN;

const isFree = (p: Spot, obstacles: readonly Obstacle[], ceiling: number) =>
  p.y > MARGIN && p.y < ceiling - MARGIN
  && !obstacles.some((o) => isClose(p, o) && (o.top === undefined || (p.y < o.top + MARGIN && (!o.passUnder || p.y > o.top - TABLETOP - MARGIN))));

/** Наколькі далёка камера можа адысці ад ката ў гэты бок, не праходзячы праз сцены, столь і мэблю. */
export const clearDistance = (from: Spot, away: Spot, distance: number, obstacles: readonly Obstacle[], ceiling: number) => {
  const at = (t: number) => ({x: from.x + away.x * t, y: from.y + away.y * t, z: from.z + away.z * t});
  // морда можа тырчаць у сцяну, тады пачынаем з першага вольнага месца над спінай ката
  const back = Math.min(distance, BODY);
  let start = 0;
  while (start < back && !isFree(at(start), obstacles, ceiling)) start += STEP;
  if (start >= back) return 0;
  let reach = start;
  while (reach + STEP <= distance && isFree(at(reach + STEP), obstacles, ceiling)) reach += STEP;
  return reach + STEP > distance ? distance : reach;
};
