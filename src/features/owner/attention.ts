import type {CatName} from '../art-style';

/** Колькі секунд чалавек гладзіць Цімку, нават калі побач ужо чакае Маруся. */
export const TURN_TIME = 6;

/**
 * Увага толькі аднаму кату: пакуль чалавек заняты адным, другі чакае.
 * Калі падышлі абодва, першая Маруся; Цімку, якога ўжо гладзяць, яна не перабівае адразу.
 */
export const pickFavourite = <T extends {name: CatName}>(near: readonly T[], current: CatName | null, spent: number): T | undefined => {
  const busy = near.find(({name}) => name === current);
  if (busy && spent < TURN_TIME) return busy;
  return near.find(({name}) => name === 'marusia') ?? near[0];
};
