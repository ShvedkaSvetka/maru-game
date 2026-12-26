import type {Vector3} from 'three';
import type {Point} from '../../shared/collision';

type Spot = Point & {y: number};
export type Chain = {name: string; bulbs: readonly Vector3[]; chew: (bulb: number | null) => void; cut: (bulb: number) => void; mend: () => void};
export type Muzzle = {position: Point; heading: number; height: number};

/** Як далёка пашча дастае ад сярэдзіны ката і наколькі вышэй за лапы: да высокага кот устае на заднія лапы. */
const NEAR = 0.18;
const FAR = 0.52;
const LOW = 0.12;
const HIGH = 0.58;
/** Вышыня пашчы ў спакойнай позе і яе вынас наперад. */
const MOUTH = {y: 0.3, ahead: 0.32} as const;

export const mouthOf = ({position, heading, height}: Muzzle): Spot => ({x: position.x + Math.sin(heading) * MOUTH.ahead, y: height + MOUTH.y, z: position.z + Math.cos(heading) * MOUTH.ahead});

/** Ці дастане кот зубамі: перад мордай, не занадта далёка і не за спінай. */
export const canBite = ({position, heading, height}: Muzzle, at: Spot) => isAhead(position, heading, at, NEAR) && at.y > height + LOW && at.y < height + HIGH;
/** Мяккую хустку кот падымае і з падлогі, і сцягвае з увільгатняльніка. */
export const canGrab = ({position, heading, height}: Muzzle, at: Spot) => isAhead(position, heading, at, 0) && at.y > height - 0.1 && at.y < height + 0.85;
const isAhead = (position: Point, heading: number, at: Point, near: number) => {
  const [dx, dz] = [at.x - position.x, at.z - position.z];
  const flat = Math.hypot(dx, dz);
  return flat < FAR && flat >= near && dx * Math.sin(heading) + dz * Math.cos(heading) > flat * 0.6;
};

/** Бліжэйшая да пашчы лямпачка сярод гірляндаў, якія яшчэ свецяць. */
export const pickBulb = <T extends Chain>(cat: Muzzle, chains: readonly T[]): {chain: T; bulb: number} | null => {
  const mouth = mouthOf(cat);
  let best: {chain: T; bulb: number} | null = null;
  let reach = Infinity;
  for (const chain of chains)
    chain.bulbs.forEach((at, bulb) => {
      const distance = Math.hypot(at.x - mouth.x, at.y - mouth.y, at.z - mouth.z);
      if (distance < reach && canBite(cat, at)) [best, reach] = [{chain, bulb}, distance];
    });
  return best;
};
