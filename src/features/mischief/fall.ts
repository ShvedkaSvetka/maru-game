import type {CatName} from '../art-style';
import {isInside, pushOut} from '../../shared/collision';
import type {Obstacle, Point, Rect} from '../../shared/collision';

/** Рэч, якая можа ссунуцца, упасці і пакаціцца. y — ніз рэчы. Лічыцца кожны крок, таму мяняецца на месцы. */
export type Body = {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  radius: number; height: number; kind: 'round' | 'tall' | 'flat';
  /** Ляжыць нерухома: такую рэч не лічым. */
  isStill: boolean;
  /** Ляжыць на іншай рэчы, пакуль тую не кранулі: мандарын у місцы. */
  on: Body | null;
  /** Высокая рэч павалілася набок. */
  isTipped: boolean;
  /** Хто крануў рэч апошнім: яму залічаць шкоду. */
  by?: CatName;
};
/** Кот для рэчаў — два кругі: тулава і галава. */
export type Pusher = {position: Point; heading: number; speed: number; height: number};

const GRAVITY = 9.8;
const ROLL = {round: 0.9, tall: 3, flat: 5} as const;
const BOUNCE = {round: 0.45, tall: 0.25, flat: 0.12} as const;
/** Удар, мацнейшы за гэты, чуваць. */
const LOUD = 0.9;
const SLOW = 0.04;
const EDGE = 0.03;
const TABLETOP = 0.05;
export const PAW_REACH = 0.62;
const CAT_HEIGHT = 0.32;

export const createBody = (at: {x: number; y: number; z: number}, shape: Pick<Body, 'radius' | 'height' | 'kind'>, on: Body | null = null): Body =>
  ({x: at.x, y: at.y, z: at.z, radius: shape.radius, height: shape.height, kind: shape.kind, vx: 0, vy: 0, vz: 0, isStill: true, on, isTipped: false});

export const shove = (body: Body, vx: number, vy: number, vz: number) => Object.assign(body, {vx, vy, vz, isStill: false, on: null});

const supportOf = (body: Body, obstacles: readonly Obstacle[]) => {
  let support = 0;
  for (const o of obstacles) if (o.top !== undefined && o.top > support && o.top <= body.y + EDGE && isInside(body, o)) support = o.top;
  return support;
};

/** Адзін крок. Вяртае сілу ўдару аб падлогу ці мэблю, 0 — без удару. */
export const stepBody = (body: Body, dt: number, obstacles: readonly Obstacle[], area: Rect): number => {
  if (body.on && !body.on.isStill) {
    // апора з'ехала: рэч крыху разганяецца ад яе сярэдзіны
    const {on} = body;
    shove(body, on.vx * 0.7 + (body.x - on.x) * 4, 0.3, on.vz * 0.7 + (body.z - on.z) * 4);
    body.by = on.by;
  }
  if (body.isStill) return 0;
  body.vy -= GRAVITY * dt;
  body.x += body.vx * dt;
  body.z += body.vz * dt;
  for (const o of obstacles) {
    const isBeside = o.top === undefined || (body.y < o.top - EDGE && !(o.passUnder && body.y + body.height < o.top - TABLETOP));
    if (!isBeside) continue;
    const free = pushOut(body, body.radius, o);
    if (free === body) continue;
    const [nx, nz] = [free.x - body.x, free.z - body.z];
    const length = Math.hypot(nx, nz) || 1;
    const into = (body.vx * nx + body.vz * nz) / length;
    if (into < 0) {
      body.vx -= (into * nx * (1 + BOUNCE[body.kind])) / length;
      body.vz -= (into * nz * (1 + BOUNCE[body.kind])) / length;
    }
    body.x = free.x;
    body.z = free.z;
  }
  body.x = Math.min(area.maxX - body.radius, Math.max(area.minX + body.radius, body.x));
  body.z = Math.min(area.maxZ - body.radius, Math.max(area.minZ + body.radius, body.z));

  // апору шукаем да зруху ўніз, каб хуткая рэч не праляцела праз стальніцу
  const support = supportOf(body, obstacles);
  body.y += body.vy * dt;
  if (body.y > support) return 0;
  const impact = -body.vy;
  body.y = support;
  if (impact > LOUD) {
    body.vy = impact * BOUNCE[body.kind];
    if (body.kind === 'tall') body.isTipped = true;
  } else body.vy = 0;
  const drag = Math.exp(-dt * ROLL[body.kind]);
  body.vx *= drag;
  body.vz *= drag;
  if (body.vy === 0 && Math.hypot(body.vx, body.vz) < SLOW) Object.assign(body, {vx: 0, vz: 0, isStill: true});
  return impact > LOUD ? impact : 0;
};

/** Рэчы не ляжаць адна ў адной: рухомая рассоўвае суседнюю. */
export const separate = (bodies: readonly Body[]) => {
  for (const a of bodies) {
    if (a.isStill) continue;
    for (const b of bodies) {
      if (a === b || b.on === a || a.y > b.y + b.height || b.y > a.y + a.height) continue;
      const [dx, dz] = [b.x - a.x, b.z - a.z];
      const distance = Math.hypot(dx, dz);
      const overlap = a.radius + b.radius - distance;
      if (overlap <= 0.001) continue;
      const [nx, nz] = distance > 1e-5 ? [dx / distance, dz / distance] : [1, 0];
      const hit = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
      a.x -= nx * overlap * 0.5;
      a.z -= nz * overlap * 0.5;
      const push = Math.max(0.1, hit * 0.6);
      shove(b, b.vx + nx * push, b.vy, b.vz + nz * push);
      b.by = a.by ?? b.by;
      b.x += nx * overlap * 0.5;
      b.z += nz * overlap * 0.5;
      if (hit > 0) {
        a.vx -= nx * hit * 0.6;
        a.vz -= nz * hit * 0.6;
      }
    }
  }
};

/** Кругі ўздоўж цела ката: наколькі наперад ад сярэдзіны і радыус. */
const TRUNK = [[-0.08, 0.08], [0.06, 0.08], [0.2, 0.07]] as const;
const isLevel = (body: Body, height: number) => body.y <= height + CAT_HEIGHT && body.y + body.height >= height + 0.005;

const NUDGE = 0.01;
/** Бліжэй да краю стала кот рэч сам не ссоўвае. */
const RIM = 0.04;
/** Кот прызямліўся або стаіць: рэчы каля яго ціха адсоўваюцца, але не падаюць. Тое, што ляжыць на рэчы, едзе разам з ёй. */
export const nudgeByCat = (body: Body, {position, heading, height}: Pusher, bodies: readonly Body[], obstacles: readonly Obstacle[]) => {
  if (!body.isStill || body.on || !isLevel(body, height)) return;
  let [dx, dz] = [0, 0];
  for (const [ahead, radius] of TRUNK) {
    const [x, z] = [body.x - position.x - Math.sin(heading) * ahead, body.z - position.z - Math.cos(heading) * ahead];
    const distance = Math.hypot(x, z) || 1;
    if (radius + body.radius - distance > 0.002) [dx, dz] = [dx + x / distance, dz + z / distance];
  }
  const length = Math.hypot(dx, dz);
  if (length < 0.05) return;
  [dx, dz] = [dx / length, dz / length];
  const isHeld = supportOf({...body, x: body.x + dx * RIM, z: body.z + dz * RIM}, obstacles) >= body.y - EDGE;
  const isBlocked = bodies.some((other) => other !== body && other.on !== body && isLevel(other, body.y) && Math.hypot(other.x - body.x - dx * NUDGE, other.z - body.z - dz * NUDGE) < Math.min(other.radius + body.radius, Math.hypot(other.x - body.x, other.z - body.z)));
  if (!isHeld || isBlocked) return;
  for (const moved of [body, ...bodies.filter(({on}) => on === body)]) Object.assign(moved, {x: moved.x + dx * NUDGE, z: moved.z + dz * NUDGE});
};

/** Кот ідзе праз рэчы і ссоўвае іх целам. Вяртае true, калі рэч кранулі. */
export const pushByCat = (body: Body, {position, heading, speed, height}: Pusher): boolean => {
  if (!isLevel(body, height)) return false;
  let isTouched = false;
  for (const [ahead, radius] of TRUNK) {
    const [cx, cz] = [position.x + Math.sin(heading) * ahead, position.z + Math.cos(heading) * ahead];
    const [dx, dz] = [body.x - cx, body.z - cz];
    const distance = Math.hypot(dx, dz);
    const overlap = radius + body.radius - distance;
    if (overlap <= 0.002) continue;
    const [nx, nz] = distance > 1e-5 ? [dx / distance, dz / distance] : [Math.sin(heading), Math.cos(heading)];
    const push = 0.2 + speed * 0.9;
    const along = body.vx * nx + body.vz * nz;
    const more = Math.max(0, push - along);
    shove(body, body.vx + nx * more, body.vy, body.vz + nz * more);
    // рэч не адскоквае ад ката ўмомант, а ад'язджае
    const shift = Math.min(overlap, 0.03);
    body.x += nx * shift;
    body.z += nz * shift;
    isTouched = true;
  }
  return isTouched;
};
