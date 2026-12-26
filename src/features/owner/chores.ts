import {isWalledOff, pushOut} from '../../shared/collision';
import type {Obstacle, Point, Rect} from '../../shared/collision';
import {findPath} from '../../shared/path';

/** Хатняя справа: насыпаць корм, памяняць ваду, пачысціць латок, выцерці падлогу, зачыніць балкон або прыбраць за катамі. */
export type Job = {id: string; at: Point; /** Клопат пра катоў: робіць заўсёды. Астатняе прыбірае толькі ў лютасці. */ isCare: boolean; /** Не чакае паўзы паміж справамі. */ isUrgent?: boolean; /** Папрасіў кот: дзеля гэтага яна кідае сваю справу. */ isAsked?: boolean; /** Дзе стаць, калі нельга абы-дзе побач. */ spot?: Point};
/** Дзе яна для гэтага стане. */
export type Chore = Job & {stand: Point; heading: number};

/** Колькі секунд доўжыцца справа, на якой секундзе яна зробленая і колькі адпачыць да наступнай. */
export const CHORE = {last: 3.4, done: 2.5, pause: 45} as const;
/** З якой злосці пачынаецца лютасць, як хутка тады бегае і ў колькі разоў спрытней прыбірае. */
export const RAGE = {from: 90, speed: 2.1, haste: 1.7} as const;

const REACHES = [0.4, 0.5, 0.6, 0.75, 0.9, 1.05];
const SIDES = 16;

/** Найбліжэйшае да рэчы вольнае месца, куды яна дойдзе. null — не падабрацца. */
export const approach = (at: Point, from: Point, radius: number, obstacles: readonly Obstacle[], area: Rect): Point | null => {
  const isFree = (p: Point) =>
    p.x >= area.minX + radius && p.x <= area.maxX - radius && p.z >= area.minZ + radius && p.z <= area.maxZ - radius && obstacles.every((o) => pushOut(p, radius, o) === p) && !isWalledOff(p, at, obstacles);
  const distance = (p: Point) => Math.hypot(p.x - from.x, p.z - from.z);
  for (const reach of REACHES) {
    const ring = Array.from({length: SIDES}, (_, i) => ({x: at.x + Math.sin((i * Math.PI * 2) / SIDES) * reach, z: at.z + Math.cos((i * Math.PI * 2) / SIDES) * reach}));
    const [best] = ring.filter(isFree).sort((a, b) => distance(a) - distance(b));
    if (best && findPath(from, best, radius, obstacles, area)) return best;
  }
  return null;
};

/** Наступная справа: звычайна першая са спіса, у лютасці — бліжэйшая. skipped — куды яна не дацягнулася. */
export const pickChore = (jobs: readonly Job[], isRaging: boolean, skipped: readonly string[], from: Point, radius: number, obstacles: readonly Obstacle[], area: Rect): {chore: Chore | null; skipped: readonly string[]} => {
  const distance = ({at}: Job) => Math.hypot(at.x - from.x, at.z - from.z);
  const open = jobs.filter(({id, isCare}) => (isRaging || isCare) && !skipped.includes(id));
  const job = isRaging ? [...open].sort((a, b) => distance(a) - distance(b))[0] : open[0];
  if (!job) return {chore: null, skipped};
  const stand = job.spot ?? approach(job.at, from, radius, obstacles, area);
  return stand ? {chore: {...job, stand, heading: Math.atan2(job.at.x - stand.x, job.at.z - stand.z)}, skipped} : {chore: null, skipped: [...skipped, job.id]};
};
