import type {Obstacle, Point, Rect} from '../../shared/collision';
import {LITTERS} from '../apartment';
import type {CatName} from '../art-style';
import {CAT_RADIUS} from '../cat-movement';

/** На столькі метраў ад латка трымаецца кот, калі ў ім другі. */
const MARGIN = 0.06;
/** Кот выйшаў з латка, калі адышоў ад яго на столькі: заднія лапы ўжо звонку. */
const LEFT = 0.12;
/** Кот, які ідзе ў гэты латок, займае яго на такой адлегласці: іначай двое пераступілі б парог разам. */
const NEAR = 0.3;

/** Адлегласць ад пункта да краю латка, унутры адмоўная. */
const gapTo = ({x, z}: Point, {minX, maxX, minZ, maxZ}: Rect) => {
  const [dx, dz] = [Math.max(minX - x, x - maxX), Math.max(minZ - z, z - maxZ)];
  return dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz);
};

/** coming — нумар латка, у які кот зараз ідзе. */
type Seen = {name: CatName; position: Point; height: number; coming: number | null};
/** Чый зараз гэты латок. Першы застаецца гаспадаром, пакуль не выйдзе. */
export const findUser = (index: number, cats: readonly Seen[], before: CatName | null): CatName | null => {
  const isWithin = ({position}: Seen, reach: number) => gapTo(position, LITTERS[index]) < reach;
  const stays = cats.find((cat) => cat.name === before && isWithin(cat, cat.height < 0.3 ? LEFT : MARGIN));
  return (stays ?? cats.find((cat) => cat.coming === index && isWithin(cat, NEAR)) ?? cats.find((cat) => isWithin(cat, MARGIN)))?.name ?? null;
};

/** Заняты латок для другога ката. Калі той ужо стаіць каля самага краю, яго амаль не адштурхоўвае, але і ўнутр не пускае. */
export const fenceFor = (index: number, position: Point): Obstacle => {
  const {minX, maxX, minZ, maxZ} = LITTERS[index];
  const margin = Math.min(MARGIN, Math.max(-MARGIN, gapTo(position, LITTERS[index]) - CAT_RADIUS));
  return {kind: 'box', minX: minX - margin, maxX: maxX + margin, minZ: minZ - margin, maxZ: maxZ + margin};
};
