import type {Point} from '../../shared/collision';
import type {CatName} from '../art-style';
import type {Bed} from '../cat-movement';

/** Калі гуляюць хазяйкай, каты шкодзяць зрэдку, каб яна паспявала прыбіраць. Супраць гульца-ката праграма гуляе на поўную, але часам кот паспявае і паспаць. */
export type Pace = 'calm' | 'rival';
export const PRANK = {first: 14, calm: {least: 26, most: 44}, rival: {least: 12, most: 38}, /** Колькі разоў б'е лапай. */ times: 3, /** Паміж ударамі. */ pause: 1, /** Столькі чакаем, пакуль кот дойдзе. */ patience: 25} as const;

/** isMouth — працуе зубамі, а не лапай, times — колькі разоў, rest — колькі яшчэ пабыць пасля апошняга. */
export type PrankPlace = {name: string; place: Point & {y: number}; heading: number; entrances: readonly Point[]; isMouth?: boolean; times?: number; rest?: number};
/** Дзе каты шкодзяць, пакуль імі ніхто не гуляе. */
export const PRANK_PLACES: readonly PrankPlace[] = [
  {name: 'на стале', place: {x: 0.46, y: 0.755, z: 0.52}, heading: 0, entrances: [{x: 0.4, z: 0.24}]},
  {name: 'на стальніцы', place: {x: 2.4, y: 0.905, z: 1.65}, heading: -0.8, entrances: [{x: 1.92, z: 1.56}]},
  {name: 'на пісьмовым стале', place: {x: -3.3, y: 0.77, z: 0.96}, heading: 0, entrances: [{x: -3.72, z: 1.2}]},
  {name: 'каля туалетнай паперы', place: {x: 1.24, y: 0, z: 3.72}, heading: Math.PI - 0.35, entrances: [{x: 1.24, z: 3.72}]},
  {name: 'каля балкона', place: {x: 1.5, y: 0, z: 0.36}, heading: Math.PI, entrances: [{x: 1.5, z: 0.36}]},
  {name: 'каля ёлкі', place: {x: -1.78, y: 0, z: 3.22}, heading: -Math.PI / 2, entrances: [{x: -1.78, z: 3.22}]},
  {name: 'каля гірлянды', place: {x: -1.72, y: 0, z: 3.2}, heading: -Math.PI / 2, entrances: [{x: -1.72, z: 3.2}], isMouth: true, times: 1, rest: 3},
  {name: 'каля падарункаў', place: {x: -1.5, y: 0, z: 3.34}, heading: 0, entrances: [{x: -1.5, z: 3.34}]},
  {name: 'каля календара', place: {x: 0.2, y: 0, z: 3.14}, heading: Math.PI / 2, entrances: [{x: 0.2, z: 3.14}]},
  {name: 'каля хлопушкі', place: {x: -2, y: 0, z: 0.95}, heading: -Math.PI / 2, entrances: [{x: -2, z: 0.95}], times: 1},
  {name: 'каля страў', place: {x: 2.4, y: 0.905, z: 1.98}, heading: 0, entrances: [{x: 1.92, z: 1.98}], isMouth: true, times: 4},
];

/** isFree — кот нічым не заняты, isThere — ужо на месцы. */
export type Rascal = {name: CatName; isFree: boolean; isThere: boolean};

/** Каты без гульца шкодзяць самі: каб хазяйцы было што прыбіраць, а гульцу — з кім спаборнічаць. canDo — ці ёсць там яшчэ што рабіць. */
export const createPranks = (canDo: (name: CatName, place: PrankPlace) => boolean, random: () => number = Math.random) => {
  let wait: number = PRANK.first;
  let last: CatName = 'marusia';
  let current: {name: CatName; place: PrankPlace; time: number; done: number; isStarted: boolean} | null = null;
  const stop = (pace: Pace = 'calm') => {
    current = null;
    const {least, most} = PRANK[pace];
    wait = least + random() * (most - least);
  };
  return {
    placeOf: (name: CatName): Bed | null => {
      if (current?.name !== name) return null;
      const {name: title, place, heading, entrances} = current.place;
      return {name: title, place, heading, entrances, pose: 'sit', isInvite: true, patience: 1};
    },
    /** cats — толькі тыя, кім ніхто не гуляе; pace — null, калі шкодзіць няма калі. Вяртае, хто пачаў ісці, хто што робіць і хто скончыў. */
    step: (dt: number, cats: readonly Rascal[], pace: Pace | null): {starts?: CatName; acts?: {name: CatName; place: PrankPlace}; ends?: CatName} => {
      if (!current) {
        if (!pace) return {};
        wait -= dt;
        // па чарзе; калі адзін заняты, ідзе другі
        const cat = [...cats].sort((a) => (a.name === last ? 1 : -1)).find(({isFree}) => isFree);
        if (wait > 0 || !cat) return {};
        const places = PRANK_PLACES.filter((place) => canDo(cat.name, place));
        if (!places.length) {
          stop(pace);
          return {};
        }
        last = cat.name;
        current = {name: cat.name, place: places[Math.floor(random() * places.length)], time: 0, done: 0, isStarted: false};
        return {starts: cat.name};
      }
      const {name, place} = current;
      const {times = PRANK.times, rest = 0} = place;
      const cat = cats.find((other) => other.name === name);
      current.time += dt;
      if (cat?.isThere && !current.isStarted) [current.isStarted, current.time] = [true, 0];
      const isLost = !cat || (current.isStarted ? !cat.isThere : current.time > PRANK.patience);
      if (isLost || !pace || (current.done >= times && current.time > PRANK.pause * (times + 1) + rest)) {
        stop(pace ?? undefined);
        return {ends: name};
      }
      if (!current.isStarted || current.done >= times || current.time < PRANK.pause * (current.done + 1)) return {};
      current.done++;
      return {acts: {name, place}};
    },
    reset: () => stop(),
  };
};
