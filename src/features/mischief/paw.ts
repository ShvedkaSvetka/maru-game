import type {Point} from '../../shared/collision';
import {PAW_REACH} from './fall';

export type Paw = 'left' | 'right';
export const PAWS: readonly Paw[] = ['left', 'right'];
type Spot = Point & {y: number};
export type Reacher = {position: Point; heading: number; height: number};
/** Наколькі ніжэй і вышэй за лапы кот дастае: угору ён выцягваецца. */
const DOWN = 0.14;
const UP = 0.62;
/** Рэч амаль роўна перад мордай зручная для абедзвюх лап. */
const MIDDLE = 0.06;

/**
 * Да чаго кот дастане кожнай лапай: бліжэйшае перад ім з боку гэтай лапы, а не за спінай.
 * Калі дастаць можна толькі адну рэч, яе б'юць абедзве лапы.
 */
export const pickTargets = <T extends {at: Spot; radius: number}>({position, heading, height}: Reacher, targets: readonly T[]): Record<Paw, T | null> => {
  const [fx, fz] = [Math.sin(heading), Math.cos(heading)];
  const near: {target: T; effort: number; side: number}[] = [];
  for (const target of targets) {
    const {at, radius} = target;
    if (at.y < height - DOWN || at.y > height + UP) continue;
    const [dx, dz] = [at.x - position.x, at.z - position.z];
    const flat = Math.hypot(dx, dz);
    const reach = flat - radius;
    if (reach > PAW_REACH || (dx * fx + dz * fz < flat * 0.2 && flat > 0.1)) continue;
    // тое, што высока або збоку, бярэм, калі ніжэй і перад мордай нічога няма; side > 0 — справа ад морды
    const aside = flat > 0.1 ? 1 - (dx * fx + dz * fz) / flat : 0;
    near.push({target, effort: reach + Math.max(0, at.y - height - 0.3) * 0.5 + aside * 0.3, side: dz * fx - dx * fz});
  }
  if (!near.length) return {left: null, right: null};
  near.sort((a, b) => a.effort - b.effort);
  const [first, ...rest] = near;
  const handy: Paw = first.side > 0 ? 'right' : 'left';
  const spare = rest.find(({side}) => (handy === 'right' ? side < MIDDLE : side > -MIDDLE)) ?? first;
  return handy === 'right' ? {right: first.target, left: spare.target} : {left: first.target, right: spare.target};
};
