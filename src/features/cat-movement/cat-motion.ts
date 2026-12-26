import {resolve} from '../../shared/collision';
import type {Obstacle, Point, Rect} from '../../shared/collision';

export type Activity = 'stand' | 'sit' | 'belly' | 'jump' | 'sleep' | 'eat' | 'squat';
export type CatState = {position: Point; velocity: Point; heading: number; activity: Activity};

export const MAX_SPEED = 1.4;
export const CAT_RADIUS = 0.12;
export const HEAD = {ahead: 0.18, radius: 0.08} as const;

export const createCatState = (x: number, z: number, heading: number, activity: Activity = 'stand'): CatState => ({position: {x, z}, velocity: {x: 0, z: 0}, heading, activity});

/** Дзеянне па коле: стаць → сесці → легчы на спіну → устаць. */
export const nextActivity = (activity: Activity): Activity => (activity === 'stand' ? 'sit' : activity === 'sit' ? 'belly' : 'stand');

/** Кот пераступае на месцы, бо яго паварочваюць. */
export const isTurning = ({heading}: CatState, face?: number) => face !== undefined && Math.cos(face - heading) < Math.cos(0.05);

export const speedOf = ({velocity}: CatState) => Math.min(1, Math.hypot(velocity.x, velocity.z) / MAX_SPEED);

/** face — куды глядзець; без яго кот паварочваецца туды, куды бяжыць. fences — куды нельга ступіць, але можна сунуць нос. */
export const stepCat = (state: CatState, direction: Point, dt: number, obstacles: readonly Obstacle[], area: Rect, headCollides = true, face?: number, fences: readonly Obstacle[] = []): CatState => {
  const moving = Math.hypot(direction.x, direction.z) > 0.01;
  const ease = 1 - Math.exp(-dt * (moving ? 9 : 12));
  const wanted = {
    x: state.velocity.x + (direction.x * MAX_SPEED - state.velocity.x) * ease,
    z: state.velocity.z + (direction.z * MAX_SPEED - state.velocity.z) * ease,
  };
  let {heading} = state;
  if (moving || face !== undefined) {
    const turn = (face ?? Math.atan2(direction.x, direction.z)) - heading;
    heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * (face === undefined ? 10 : 16)));
  }
  const solid = fences.length ? [...fences, ...obstacles] : obstacles;
  const body = resolve({x: state.position.x + wanted.x * dt, z: state.position.z + wanted.z * dt}, CAT_RADIUS, solid, area);
  // галава тырчыць наперад: калі яна ўпіраецца, адсоўваецца ўвесь кот
  const nose = {x: body.x + Math.sin(heading) * HEAD.ahead, z: body.z + Math.cos(heading) * HEAD.ahead};
  const freeNose = headCollides ? resolve(nose, HEAD.radius, obstacles, area) : nose;
  const position = resolve({x: body.x + freeNose.x - nose.x, z: body.z + freeNose.z - nose.z}, CAT_RADIUS, solid, area);
  // хуткасць паводле сапраўднага зруху: каля сцяны кот не «бяжыць на месцы», а штуршок ад сцяны яго не разганяе
  const moved = {x: (position.x - state.position.x) / dt, z: (position.z - state.position.z) / dt};
  const limit = Math.min(1, Math.hypot(wanted.x, wanted.z) / (Math.hypot(moved.x, moved.z) || 1));
  const velocity = {x: moved.x * limit, z: moved.z * limit};
  return {position, velocity, heading, activity: moving || isTurning(state, face) ? 'stand' : state.activity};
};
