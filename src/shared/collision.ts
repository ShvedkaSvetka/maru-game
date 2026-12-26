export type Rect = {minX: number; maxX: number; minZ: number; maxZ: number};
/** top — вышыня, на якой можна стаяць; без яе прадмет суцэльны да столі. passUnder — пад ім можна прайсці. isPit — паглыбленне ў іншым прадмеце: у ім стаяць ніжэй. turn — куды кот глядзіць, калі сюды заскочыў. */
export type Obstacle = (({kind: 'box'} & Rect) | {kind: 'circle'; x: number; z: number; radius: number}) & {top?: number; passUnder?: boolean; isPit?: boolean; turn?: number};
export type Point = {x: number; z: number};

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export const isInside = (point: Point, obstacle: Obstacle) =>
  obstacle.kind === 'circle'
    ? Math.hypot(point.x - obstacle.x, point.z - obstacle.z) < obstacle.radius
    : point.x > obstacle.minX && point.x < obstacle.maxX && point.z > obstacle.minZ && point.z < obstacle.maxZ;

/** Выштурхоўвае круг з адной перашкоды па найкарацейшым шляху. */
export const pushOut = (point: Point, radius: number, obstacle: Obstacle): Point => {
  const nearest = obstacle.kind === 'circle'
    ? {x: obstacle.x, z: obstacle.z}
    : {x: clamp(point.x, obstacle.minX, obstacle.maxX), z: clamp(point.z, obstacle.minZ, obstacle.maxZ)};
  const reach = radius + (obstacle.kind === 'circle' ? obstacle.radius : 0);
  const [dx, dz] = [point.x - nearest.x, point.z - nearest.z];
  const distance = Math.hypot(dx, dz);
  if (distance >= reach) return point;
  if (distance > 1e-6) return {x: nearest.x + (dx / distance) * reach, z: nearest.z + (dz / distance) * reach};
  if (obstacle.kind === 'circle') return {x: point.x + reach, z: point.z};
  const exits = [
    {x: obstacle.minX - radius, z: point.z}, {x: obstacle.maxX + radius, z: point.z},
    {x: point.x, z: obstacle.minZ - radius}, {x: point.x, z: obstacle.maxZ + radius},
  ];
  return exits.reduce((a, b) => (Math.hypot(a.x - point.x, a.z - point.z) <= Math.hypot(b.x - point.x, b.z - point.z) ? a : b));
};

/** Становішча пасля ўсіх сутыкненняў, заўсёды ўнутры пакоя. */
export const resolve = (point: Point, radius: number, obstacles: readonly Obstacle[], area: Rect): Point => {
  let result = point;
  for (let pass = 0; pass < 3; pass++) {
    for (const obstacle of obstacles) result = pushOut(result, radius, obstacle);
    result = {x: clamp(result.x, area.minX + radius, area.maxX - radius), z: clamp(result.z, area.minZ + radius, area.maxZ - radius)};
  }
  return result;
};

/** Ці стаіць паміж двума пунктамі нешта суцэльнае да столі: сцяна, дзверы, высокая шафа. */
export const isWalledOff = (a: Point, b: Point, obstacles: readonly Obstacle[]) => {
  const walls = obstacles.filter(({top}) => top === undefined);
  const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.02);
  for (let i = 0; i <= steps; i++) {
    const p = {x: a.x + ((b.x - a.x) * i) / (steps || 1), z: a.z + ((b.z - a.z) * i) / (steps || 1)};
    if (walls.some((wall) => isInside(p, wall))) return true;
  }
  return false;
};
