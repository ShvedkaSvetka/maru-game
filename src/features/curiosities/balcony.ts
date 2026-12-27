import type {Point} from '../../shared/collision';
import type {Hinge} from '../apartment';
import type {CatName} from '../art-style';
import type {Extra, Trick} from '../mischief';
import type {Hit, Visitor} from './types';

/** Хатняя справа хазяйкі: зачыніць балкон. */
export const BALCONY_JOB = 'door:balcony';
/** Ручка адчыненага палатна: сюды яна цягнецца, калі зачыняе. */
export const BALCONY_HANDLE = {x: 1.9, y: 1.05, z: 0.74} as const;
/** Адсюль яе не зачэпіць палатно, якое зачыняецца. */
export const BALCONY_STAND = {x: 1.6, z: 1.1} as const;

type World = {door: Hinge; hit: Hit; annoy: (trick: Trick, by: CatName) => void; say: (speaker: 'owner', words: string) => void};

/** Кот на балконе, у праёме ці там, дзе пройдзе палатно: зачыняць нельга. */
const isInWay = ({position: {x, z}}: {position: Point}) => x > 0.6 && (z < 0.2 || (z < 0.8 && x > 0.95 && x < 2.1));

/** Балконныя дзверы: каты адчыняюць лапай, хазяйка злуецца і зачыняе. */
export const createBalcony = ({door, hit, annoy, say}: World) => {
  let isOpen = false;
  /** Яна ўжо прыходзіла, але на балконе быў кот: чакае, пакуль ён вернецца. */
  let isWaiting = false;
  const set = (next: boolean) => {
    [isOpen, isWaiting] = [next, false];
    door.setOpen(next);
  };
  return {
    /** isOwnerHome — ёй ёсць што сказаць адразу. */
    offers: ({name, position: {x, z}}: Visitor, isOwnerHome: boolean): Extra[] => (isOpen || z < 0 || z > 0.75 || x < 1 || x > 2.09 ? [] : [{at: {x: Math.min(1.8, Math.max(1.36, x)), y: 0.4, z: -0.16}, radius: 0.09, label: 'адчыніць балкон', act: () => {
      set(true);
      hit('thud', 1);
      annoy('door', name);
      if (isOwnerHome) say('owner', 'Гэй! Хто адчыніў балкон?!');
      return null;
    }}]),
    /** Праём свабодны, калі палатно ўжо адышло. */
    get isOpen() {
      return isOpen && door.share > 0.6;
    },
    /** Што зрабіць хазяйцы. null — зачынена або яна чакае ката. */
    get job() {
      return isOpen && !isWaiting ? {id: BALCONY_JOB, at: {x: BALCONY_HANDLE.x, z: BALCONY_HANDLE.z}, spot: BALCONY_STAND, isCare: true, isUrgent: true} : null;
    },
    step: (cats: readonly Visitor[]) => {
      if (isWaiting && !cats.some(isInWay)) isWaiting = false;
    },
    /** Хазяйка дайшла і зачыняе. Ката на холадзе не пакіне. */
    close: (cats: readonly Visitor[]) => {
      if (!isOpen) return;
      if (cats.some(isInWay)) {
        isWaiting = true;
        return say('owner', 'Ану дадому, холадна!');
      }
      set(false);
      hit('thud', 1.2);
    },
    tidy: (cats: readonly Visitor[]) => {
      if (!cats.some(isInWay)) set(false);
    },
  };
};
