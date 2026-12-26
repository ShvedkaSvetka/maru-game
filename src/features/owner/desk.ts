import type {Point} from '../../shared/collision';
import type {CatName} from '../art-style';
import type {Stage} from '../cat-view';

/** Столькі секунд кот стаіць на клавіятуры, перш чым хазяйка гэта заўважыць, і праз столькі пасля сыходу можна зноў. */
const NOTICE = 0.6;
const FORGET = 3;
/** Палавіны клавіятуры разам з лапамі ката. */
const SIZE = {x: 0.17, z: 0.27} as const;

/** Стол збоку: відаць ката на клавіятуры, хазяйку і экран. */
export const DESK_VIEW: Stage = {at: {x: -3.5, y: 1.02, z: 0.68}, angle: -2.86, pitch: 0.24, distance: 1.45};

export type Desk = {on: CatName | null; time: number; away: number; isNoticed: boolean};
export const createDesk = (): Desk => ({on: null, time: 0, away: 0, isNoticed: false});

/** Кот на клавіятуры, пакуль хазяйка працуе. keyboard — null, калі яе скінулі са стала. */
export const stepDesk = (desk: Desk, cats: readonly (Point & {name: CatName; y: number})[], keyboard: (Point & {y: number}) | null, isWorking: boolean, dt: number): Desk => {
  const cat = keyboard && isWorking ? cats.find(({x, y, z}) => Math.abs(x - keyboard.x) < SIZE.x && Math.abs(z - keyboard.z) < SIZE.z && Math.abs(y - keyboard.y) < 0.08) : undefined;
  if (!cat) {
    const away = desk.away + dt;
    return {on: null, time: 0, away, isNoticed: desk.isNoticed && away < FORGET};
  }
  const time = desk.time + dt;
  return {on: cat.name, time, away: 0, isNoticed: desk.isNoticed || time > NOTICE};
};
