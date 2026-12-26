import {isWalledOff} from '../../shared/collision';
import type {Obstacle, Point} from '../../shared/collision';
import type {Cat, Input} from './cat-life';

/** Каты б'юцца на адлегласці лапы: далей злы кот падбягае, бліжэй адступае, каб не стаяць галава ў галаву. */
const NEAR = 0.58;
const CLOSE = 0.68;
const SWAT_REACH = 0.8;
/** Далей злы кот не гоніцца, толькі глядзіць услед. */
const CHASE = 2.2;
const CHASE_SPEED = 0.8;
const BACK_SPEED = -0.6;
const STILL: Point = {x: 0, z: 0};

/** Ці дастане адзін кот лапай да другога: з ложка можна даць і таму, хто стаіць на падлозе. */
export const canSwat = (cat: Cat, foe: Cat) => {
  const [a, b] = [cat.motion.position, foe.motion.position];
  const drop = cat.height - foe.height;
  return Math.hypot(a.x - b.x, a.z - b.z) < SWAT_REACH && drop < 0.6 && drop > -0.35;
};

/** Злы кот, якім ніхто не гуляе, сам падбягае да крыўдзіцеля і махае лапай. null — злосці няма. */
export const fightBack = (cat: Cat, foe: Cat, obstacles: readonly Obstacle[]): Input | null => {
  if (!cat.isRoused || cat.grudge === 0 || cat.life.kind !== 'awake' || foe.life.kind === 'asleep') return null;
  const [from, to] = [cat.motion.position, foe.motion.position];
  const [dx, dz] = [to.x - from.x, to.z - from.z];
  const distance = Math.hypot(dx, dz) || 1;
  const isChasing = distance > CLOSE && distance < CHASE && foe.height < cat.height + 0.35 && !isWalledOff(from, to, obstacles);
  const pace = isChasing ? CHASE_SPEED : distance < NEAR ? BACK_SPEED : 0;
  return {
    direction: pace ? {x: (dx / distance) * pace, z: (dz / distance) * pace} : STILL,
    face: Math.atan2(dx, dz), act: false, jump: false, paw: cat.rest === 0 && canSwat(cat, foe), isInstinct: true,
  };
};
