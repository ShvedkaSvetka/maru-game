import {angleTo} from '../../shared/angle';
import {resolve} from '../../shared/collision';
import type {Obstacle, Point, Rect} from '../../shared/collision';
import type {CatName} from '../art-style';
import type {Chore} from './chores';
import type {Errand} from './stations';

/** Хазяйку вядзе гулец. errand — куды ён яе паслаў, free — ходзіць па клавішах. chore — хатняя справа, pet — каго пагладзіць. face — куды глядзець, калі гэта не кірунак руху. */
export type Lead = {errand: Errand; chore: Chore | null; pet: CatName | null; direction: Point; face?: number};

/** Хуткасць, з якой яе вядзе гулец, м/с: крыху хутчэй, чым яна ходзіць сама. */
export const LEAD_SPEED = 1.35;
const TURN = 12;

type Walker = {position: Point; heading: number; speed: number};
/** Крок па клавішах: праз мэблю і сцены не праходзіць. */
export const stroll = <T extends Walker>(walker: T, {direction, face}: Pick<Lead, 'direction' | 'face'>, radius: number, obstacles: readonly Obstacle[], area: Rect, dt: number): T => {
  const {position, heading} = walker;
  const isMoving = Math.hypot(direction.x, direction.z) > 0.01;
  const goal = face ?? (isMoving ? Math.atan2(direction.x, direction.z) : heading);
  const turned = heading + angleTo(heading, goal) * (1 - Math.exp(-dt * TURN));
  if (!isMoving) return {...walker, heading: turned, speed: 0};
  const next = resolve({x: position.x + direction.x * LEAD_SPEED * dt, z: position.z + direction.z * LEAD_SPEED * dt}, radius, obstacles, area);
  return {...walker, heading: turned, position: next, speed: Math.min(LEAD_SPEED, Math.hypot(next.x - position.x, next.z - position.z) / dt)};
};
