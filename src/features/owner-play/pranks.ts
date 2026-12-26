import type {Point} from '../../shared/collision';
import type {CatName} from '../art-style';
import type {Bed} from '../cat-movement';

/** Праз колькі секунд каты ўпершыню нашкодзяць самі і як часта потым. */
export const PRANK = {first: 14, least: 26, most: 44, /** Колькі разоў б'е лапай. */ swipes: 3, /** Паміж ударамі. */ pause: 1, /** Столькі чакаем, пакуль кот дойдзе. */ patience: 25} as const;

type Place = {name: string; place: Point & {y: number}; heading: number; entrances: readonly Point[]};
/** Дзе каты шкодзяць, пакуль імі ніхто не гуляе: стол, стальніца, пісьмовы стол, туалетная папера, ёлка, балконныя дзверы. */
export const PRANK_PLACES: readonly Place[] = [
  {name: 'на стале', place: {x: 0.46, y: 0.755, z: 0.52}, heading: 0, entrances: [{x: 0.4, z: 0.24}]},
  {name: 'на стальніцы', place: {x: 2.36, y: 0.905, z: 1.58}, heading: 0, entrances: [{x: 1.92, z: 1.56}]},
  {name: 'на пісьмовым стале', place: {x: -3.3, y: 0.77, z: 0.96}, heading: 0, entrances: [{x: -3.72, z: 1.2}]},
  {name: 'каля туалетнай паперы', place: {x: 1.24, y: 0, z: 3.72}, heading: Math.PI - 0.35, entrances: [{x: 1.24, z: 3.72}]},
  {name: 'каля балкона', place: {x: 1.5, y: 0, z: 0.36}, heading: Math.PI, entrances: [{x: 1.5, z: 0.36}]},
  {name: 'каля ёлкі', place: {x: -1.78, y: 0, z: 3.22}, heading: -Math.PI / 2, entrances: [{x: -1.78, z: 3.22}]},
];

/** isFree — кот нічым не заняты, isThere — ужо на месцы. */
export type Rascal = {name: CatName; isFree: boolean; isThere: boolean};

/** Каты без гульца самі крыху шкодзяць, каб хазяйцы было што прыбіраць. */
export const createPranks = (random: () => number = Math.random) => {
  let wait: number = PRANK.first;
  let last: CatName = 'marusia';
  let current: {name: CatName; place: Place; time: number; swipes: number; isStarted: boolean} | null = null;
  const stop = () => {
    current = null;
    wait = PRANK.least + random() * (PRANK.most - PRANK.least);
  };
  return {
    placeOf: (name: CatName): Bed | null => (current?.name === name ? {...current.place, pose: 'sit', isInvite: true, patience: 1} : null),
    /** isOn — гуляюць хазяйкай. Вяртае, хто пачаў ісці, хто б'е лапай і хто скончыў. */
    step: (dt: number, cats: readonly Rascal[], isOn: boolean): {starts?: CatName; swipes?: CatName; ends?: CatName} => {
      if (!current) {
        if (!isOn) return {};
        wait -= dt;
        // па чарзе; калі адзін заняты, ідзе другі
        const cat = [...cats].sort((a) => (a.name === last ? 1 : -1)).find(({isFree}) => isFree);
        if (wait > 0 || !cat) return {};
        last = cat.name;
        current = {name: cat.name, place: PRANK_PLACES[Math.floor(random() * PRANK_PLACES.length)], time: 0, swipes: 0, isStarted: false};
        return {starts: cat.name};
      }
      const {name} = current;
      const cat = cats.find((other) => other.name === name)!;
      current.time += dt;
      if (cat.isThere && !current.isStarted) [current.isStarted, current.time] = [true, 0];
      const isLost = current.isStarted ? !cat.isThere : current.time > PRANK.patience;
      if (isLost || !isOn || current.swipes >= PRANK.swipes && current.time > PRANK.pause * (PRANK.swipes + 1)) {
        stop();
        return {ends: name};
      }
      if (!current.isStarted || current.swipes >= PRANK.swipes || current.time < PRANK.pause * (current.swipes + 1)) return {};
      current.swipes++;
      return {swipes: name};
    },
    reset: stop,
  };
};
