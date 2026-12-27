import {angleTo} from '../../shared/angle';
import {isWalledOff} from '../../shared/collision';
import type {Obstacle, Point} from '../../shared/collision';
import {CUPBOARD_IDS, CUPBOARDS, DESK, POT, shelfSpot, TABLE} from '../apartment';
import type {CupboardId} from '../apartment';
import type {CatName} from '../art-style';
import type {Paw} from '../mischief';
import type {Chore, Errand, Job, Lead, Owner} from '../owner';

type Spot = Point & {y: number};
/** Што гулец загадаў хазяйцы: ісці і сесці ці стаць, зрабіць хатнюю справу або пагладзіць ката. */
export type Order = {kind: 'station'; errand: Exclude<Errand, 'free' | 'chore' | 'walk'>} | {kind: 'chore'; chore: Chore} | {kind: 'pet'; name: CatName};
/** Тое, што яна можа зрабіць побач. */
export type Deed = {label: string; at: Spot; radius: number; act: () => void};

/** Дакуль яна дацягваецца позіркам і рукой. */
export const REACH = 1.2;
/** Каб зрабіць, трэба глядзець прыкладна туды. */
const SIDE = 1.25;
/** Далей за гэта ката ўжо не пагладзіць. */
const PET_REACH = 0.9;
const LOST = 1.3;

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * Дзве самыя зручныя справы: бліжэйшая і прама перад ёй — на клавішы правай лапы, другая — левай.
 * Калі справа адна, яе робяць абедзве клавішы.
 */
export const pickDeeds = <T extends Pick<Deed, 'at'>>({position, heading}: {position: Point; heading: number}, deeds: readonly T[], walls: readonly Obstacle[]): Record<Paw, T | null> => {
  const near = deeds
    .map((deed) => ({deed, far: distance(position, deed.at), aside: distance(position, deed.at) < 0.25 ? 0 : Math.abs(angleTo(heading, Math.atan2(deed.at.x - position.x, deed.at.z - position.z)))}))
    .filter(({deed, far, aside}) => far < REACH && aside < SIDE && !isWalledOff(position, {x: position.x + (deed.at.x - position.x) * 0.55, z: position.z + (deed.at.z - position.z) * 0.55}, walls))
    .sort((a, b) => a.far + a.aside * 0.7 - b.far - b.aside * 0.7);
  const [first, second] = near;
  return {right: first?.deed ?? null, left: (second ?? first)?.deed ?? null};
};

const CALLED: Record<CatName, string> = {marusia: 'Марусю', timka: 'Цімку'};
/** Што напісана каля хатняй справы. */
const JOBS: Record<string, string> = {food: 'насыпаць корм', water: 'памяняць ваду', litter: 'пачысціць латок', floor: 'выцерці падлогу', mess: 'прыбраць за катамі', door: 'зачыніць балкон'};
/** Дзе вісіць подпіс справы: дзверы бяруць за ручку, астатняе на падлозе. */
const heightOf = (id: string) => (id.startsWith('door') ? 1.05 : 0.06);

export type PlayWorld = {
  owner: Owner;
  cats: readonly (Spot & {name: CatName})[];
  jobs: readonly Job[];
  summons: 'door' | 'sink' | null;
  /** Як падысці да хатняй справы. null — не дацягнуцца. */
  plan: (job: Job) => Chore | null;
  /** Адкрыць пасылку, калі яна ёсць. */
  parcel: {at: Spot; open: () => void} | null;
};

/** Раскіданага побач бывае шмат, а прыбірае яна ўсё за адзін раз: прапануем толькі бліжэйшае. */
const nearestMess = <T extends {id: string; at: Point}>(jobs: readonly T[], position: Point): T[] => {
  const isMess = ({id}: T) => id.startsWith('mess');
  const [first] = jobs.filter(isMess).sort((a, b) => distance(a.at, position) - distance(b.at, position));
  return jobs.filter((job) => !isMess(job) || job === first);
};

/** Гулец вядзе хазяйку: хада, справы побач і тое, што яна зараз робіць. */
export const createPlay = (tv: {/** Што клавіша лапы зробіць з тэлевізарам. */ readonly label: string; press: () => void}) => {
  let order: Order | null = null;
  /** Што зрабіць адразу пасля гэтай справы. */
  let next: Order | null = null;
  /** Клавішы руху яшчэ не адпусцілі пасля загаду: такія яго не скасоўваюць. */
  let isHeld = false;
  let deeds: Record<Paw, Deed | null> = {left: null, right: null};

  const give = (wanted: Order | null) => {
    [order, next, isHeld] = [wanted, null, true];
  };
  const go = (errand: Extract<Order, {kind: 'station'}>['errand']) => () => give({kind: 'station', errand});

  const list = ({owner, cats, jobs, summons, plan, parcel}: PlayWorld): Deed[] => {
    const {position, dish} = owner;
    const work = (job: Job) => () => {
      const chore = plan(job);
      if (chore) give({kind: 'chore', chore});
    };
    const open = (id: CupboardId): Deed => {
      const {name, stand, heading} = CUPBOARDS[id];
      const at = shelfSpot(CUPBOARDS[id]);
      return {label: `адчыніць ${name}`, at, radius: 0.13, act: () => give({kind: 'chore', chore: {id: `open:${id}`, at, isCare: true, stand, heading}})};
    };
    return [
      {label: 'уключыць YouTube', at: {x: -1.0, y: 0.55, z: 1.86}, radius: 0.2, act: go('tv')},
      {label: 'сесці за кампутар', at: {x: DESK.minX + 0.3, y: 1.05, z: 0.7}, radius: 0.2, act: go('work')},
      {label: 'нататкі', at: {x: -2.95, y: 1.16, z: 1.22}, radius: 0.14, act: go('notes')},
      {label: dish?.stage === 'eat' ? 'есці ўху' : 'сесці паесці', at: {x: 1.14, y: 0.6, z: TABLE.z - 0.04}, radius: 0.16, act: go('meal')},
      ...(dish?.stage === 'cook' ? [{label: 'варыць уху', at: {x: POT.x, y: POT.y + 0.1, z: POT.z}, radius: 0.1, act: go('cook')}] : []),
      ...(summons === 'door' ? [{label: 'адчыніць дзверы', at: {x: 0.03, y: 1.1, z: 6}, radius: 0.16, act: go('door')}] : []),
      ...(summons === 'sink' ? [{label: 'закрыць кран', at: {x: 1.98, y: 1.1, z: 2.6}, radius: 0.12, act: go('sink')}] : []),
      ...(parcel ? [{label: 'адкрыць пасылку', at: parcel.at, radius: 0.15, act: parcel.open}] : []),
      ...nearestMess(jobs, position).map((job) => ({label: JOBS[job.id.split(':')[0]] ?? 'прыбраць', at: {...job.at, y: heightOf(job.id)}, radius: 0.13, act: work(job)})),
      ...CUPBOARD_IDS.map(open),
      ...cats.filter((cat) => distance(cat, position) < PET_REACH).map(({name, x, y, z}) => ({label: `пагладзіць ${CALLED[name]}`, at: {x, y: y + 0.2, z}, radius: 0.16, act: () => give({kind: 'pet', name})})),
    ];
  };

  return {
    give,
    /** Дадаць справу пасля той, якую яна зараз робіць. */
    follow: (wanted: Order) => {
      if (order) next = wanted;
      else give(wanted);
    },
    /** Нічога не загадана: яна ходзіць па клавішах. */
    get isFree() {
      return order === null;
    },
    /** Гэтая хатняя справа загаданая зараз ці наступная. */
    isDue: (id: string) => [order, next].some((due) => due?.kind === 'chore' && due.chore.id === id),
    get deeds() {
      return deeds;
    },
    /** Клавіша лапы: зрабіць тое, што падпісана. */
    press: (paw: Paw) => deeds[paw]?.act(),
    /** Клавішы руху скасоўваюць загад: яна ўстае і ідзе. */
    lead: (direction: Point, face: number | undefined): Lead => {
      const isPressed = Math.hypot(direction.x, direction.z) > 0.01 || face !== undefined;
      if (!isPressed) isHeld = false;
      if (order && isPressed && !isHeld) order = next = null;
      if (!order) return {errand: 'free', chore: null, pet: null, direction, face};
      const still = {direction: {x: 0, z: 0}, chore: null, pet: null};
      if (order.kind === 'station') return {...still, errand: order.errand};
      return order.kind === 'chore' ? {...still, errand: 'chore', chore: order.chore} : {...still, errand: 'free', pet: order.name};
    },
    /** Пасля кроку хазяйкі: ці зробленае тое, што загадалі, і што можна зрабіць цяпер. */
    step: (world: PlayWorld, walls: readonly Obstacle[]) => {
      const {owner, summons, cats} = world;
      const isDone = order !== null && (
        order.kind === 'chore' ? owner.chore === null
          : order.kind === 'pet' ? !cats.some((cat) => order?.kind === 'pet' && cat.name === order.name && distance(cat, owner.position) < LOST)
            : (order.errand === 'door' && summons !== 'door') || (order.errand === 'sink' && summons !== 'sink') || (order.errand === 'cook' && owner.dish?.stage !== 'cook'));
      if (isDone) [order, next] = [next, null];
      if (order?.kind === 'station' && order.errand === 'tv' && owner.place === 'tv' && owner.seat === 1) {
        const video: Deed = {label: tv.label, at: {x: -2.6, y: 0.7, z: 1.5}, radius: 0.05, act: tv.press};
        deeds = {left: video, right: video};
      } else deeds = order || owner.walk.stage !== 'home' || owner.seat > 0 ? {left: null, right: null} : pickDeeds(owner, list(world), walls);
    },
    reset: () => {
      [order, next, isHeld] = [null, null, false];
      deeds = {left: null, right: null};
    },
  };
};
