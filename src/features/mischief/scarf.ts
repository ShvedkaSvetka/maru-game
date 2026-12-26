import {BufferAttribute, Mesh, PlaneGeometry} from 'three';
import type {Material} from 'three';
import {isInside, pushOut} from '../../shared/collision';
import type {Obstacle, Point} from '../../shared/collision';

type Spot = Point & {y: number};
export type Vent = Point & {radius: number; top: number};
export type ScarfHome = Point & {turn: number};
/** lying — ляжыць, дзе кінулі; held — у зубах; spread — на ўвільгатняльніку, яе надзімае паветра. */
export type ScarfState<Name extends string = string> = {kind: 'lying'} | {kind: 'held'; by: Name} | {kind: 'spread'; turn: number};
/** Тулава ката, праз якое тканіна не праходзіць. */
export type Ball = Spot & {radius: number};
type Wind = {mouth: Spot | null; balls: readonly Ball[]; isLoaded: boolean};

/** Пунктаў тканіны ўздоўж аднаго боку. */
const SIDE_POINTS = 17;
const COUNT = SIDE_POINTS * SIDE_POINTS;
const SIZE = 0.92;
const PASSES = 4;
const GRAVITY = 9.8;
const SKIN = 0.009;
/** Столькі крокаў без руху — і тканіну больш не лічым. */
const CALM_STEPS = 40;
const MIDDLE = (COUNT - 1) / 2;

/** Ніткі паміж пунктамі: суседнія, па дыяганалі і праз адзін, каб хустка не складалася ў гармонік. */
const createThreads = () => {
  const threads: {a: number; b: number; length: number; pull: number}[] = [];
  const step = SIZE / (SIDE_POINTS - 1);
  for (const [dx, dz, pull] of [[1, 0, 1], [0, 1, 1], [1, 1, 0.7], [1, -1, 0.7], [2, 0, 0.25], [0, 2, 0.25]])
    for (let row = 0; row < SIDE_POINTS; row++)
      for (let column = 0; column < SIDE_POINTS; column++) {
        const [c, r] = [column + dx, row + dz];
        if (c >= SIDE_POINTS || r < 0 || r >= SIDE_POINTS) continue;
        threads.push({a: row * SIDE_POINTS + column, b: r * SIDE_POINTS + c, length: Math.hypot(dx, dz) * step, pull});
      }
  return threads;
};

/** Шаўковая хустка: сетка пунктаў на нітках. Яе можна насіць у зубах, кінуць або накрыць ёю ўвільгатняльнік. */
export const createScarf = <Name extends string>({home, vent, material, obstacles}: {home: ScarfHome; vent: Vent; material: Material; obstacles: readonly Obstacle[]}) => {
  const geometry = new PlaneGeometry(SIZE, SIZE, SIDE_POINTS - 1, SIDE_POINTS - 1);
  const object = new Mesh(geometry, material);
  object.castShadow = object.receiveShadow = true;
  object.frustumCulled = false;
  const threads = createThreads();
  const flat = Array.from({length: COUNT}, (_, i) => ({x: ((i % SIDE_POINTS) / (SIDE_POINTS - 1) - 0.5) * SIZE, z: (Math.floor(i / SIDE_POINTS) / (SIDE_POINTS - 1) - 0.5) * SIZE}));
  const now = new Float32Array(COUNT * 3);
  const before = new Float32Array(COUNT * 3);
  const attribute = geometry.attributes.position as BufferAttribute;
  let state: ScarfState<Name> = {kind: 'lying'};
  let time = 0;
  let calm = 0;
  let load = 0;
  /** Наколькі хустка ўжо расправілася на ўвільгатняльніку. */
  let opened = 0;

  const draw = () => {
    (attribute.array as Float32Array).set(now);
    attribute.needsUpdate = true;
    geometry.computeVertexNormals();
  };

  /** Дзе быў бы пункт хусткі, якую раздзьмула паветра. */
  const blown = (i: number, turn: number): Spot => {
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const x = flat[i].x * cos + flat[i].z * sin;
    const z = flat[i].z * cos - flat[i].x * sin;
    const reach = Math.hypot(x, z);
    const angle = Math.atan2(z, x);
    const loose = Math.min(1, Math.max(0, (reach - vent.radius * 0.95) / 0.25));
    const gust = 1 + (1 - load) * 0.35;
    const wave = loose * gust * (0.042 * Math.sin(reach * 15 - time * 8 + Math.sin(angle * 2 + time * 0.7) * 2) + 0.03 * Math.sin(time * 4.6 + angle * 3));
    // без ката паветра надзімае купал, а пад катом сярэдзіна ляжыць роўна
    const dome = (1 - load) * 0.12 * Math.exp(-((reach / 0.24) ** 2));
    const corner = Math.max(0, reach - 0.47) * 0.95;
    return {x: vent.x + x * 0.97, y: vent.top + 0.006 + loose * 0.05 + wave + dome - corner, z: vent.z + z * 0.97};
  };

  const collide = (i: number, near: readonly Obstacle[]) => {
    const k = i * 3;
    if (now[k + 1] < SKIN) {
      now[k + 1] = SKIN;
      // па падлозе тканіна не слізгае
      before[k] += (now[k] - before[k]) * 0.6;
      before[k + 2] += (now[k + 2] - before[k + 2]) * 0.6;
    }
    for (const o of near) {
      const {top} = o;
      if (top !== undefined && now[k + 1] >= top + SKIN) continue;
      if (o.passUnder && now[k + 1] < top! - 0.05) continue;
      const point = {x: now[k], z: now[k + 2]};
      if (!isInside(point, o)) continue;
      if (top !== undefined && before[k + 1] > top - 0.05) {
        now[k + 1] = top + SKIN;
        before[k] = now[k];
        before[k + 2] = now[k + 2];
        continue;
      }
      const free = pushOut(point, SKIN, o);
      now[k] = free.x;
      now[k + 2] = free.z;
    }
  };

  const pinTo = (i: number, {x, y, z}: Spot, share = 1) => {
    now[i * 3] += (x - now[i * 3]) * share;
    now[i * 3 + 1] += (y - now[i * 3 + 1]) * share;
    now[i * 3 + 2] += (z - now[i * 3 + 2]) * share;
  };

  const step = (dt: number, {mouth, balls, isLoaded}: Wind) => {
    if (state.kind === 'lying' && calm > CALM_STEPS) return;
    time += dt;
    load += ((isLoaded ? 1 : 0) - load) * (1 - Math.exp(-dt * 7));
    opened = state.kind === 'spread' ? Math.min(1, opened + dt / 0.7) : 0;
    const damping = state.kind === 'spread' ? 0.93 : 0.975;
    for (let i = 0; i < COUNT * 3; i++) {
      const moved = (now[i] - before[i]) * damping;
      before[i] = now[i];
      now[i] += moved - (i % 3 === 1 ? GRAVITY * dt * dt : 0);
    }
    const spread = state.kind === 'spread' ? state : null;
    if (spread) for (let i = 0; i < COUNT; i++) pinTo(i, blown(i, spread.turn), 0.02 + 0.14 * opened);

    const middle = {x: now[MIDDLE * 3], z: now[MIDDLE * 3 + 2]};
    const near = spread ? [] : obstacles.filter((o) => pushOut(middle, SIZE * 0.75, o) !== middle);
    for (let pass = 0; pass < PASSES; pass++) {
      for (const {a, b, length, pull} of threads) {
        const [i, j] = [a * 3, b * 3];
        const [dx, dy, dz] = [now[j] - now[i], now[j + 1] - now[i + 1], now[j + 2] - now[i + 2]];
        const distance = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
        // сціснуць тканіну лягчэй, чым расцягнуць
        const share = ((distance - length) / distance) * 0.5 * pull * (distance < length ? 0.5 : 1);
        now[i] += dx * share;
        now[i + 1] += dy * share;
        now[i + 2] += dz * share;
        now[j] -= dx * share;
        now[j + 1] -= dy * share;
        now[j + 2] -= dz * share;
      }
      if (state.kind === 'held' && mouth) pinTo(MIDDLE, mouth);
    }
    for (let i = 0; i < COUNT; i++) {
      if (spread) {
        // пад лапамі ката тканіна прыціснутая да рашоткі
        if (load > 0.5 && opened === 1 && Math.hypot(flat[i].x, flat[i].z) < vent.radius * 0.8) pinTo(i, blown(i, spread.turn));
        continue;
      }
      for (const ball of state.kind === 'held' ? balls : []) {
        const [dx, dy, dz] = [now[i * 3] - ball.x, now[i * 3 + 1] - ball.y, now[i * 3 + 2] - ball.z];
        const distance = Math.hypot(dx, dy, dz) || 1e-6;
        if (distance < ball.radius) pinTo(i, {x: ball.x + (dx / distance) * ball.radius, y: ball.y + (dy / distance) * ball.radius, z: ball.z + (dz / distance) * ball.radius});
      }
      collide(i, near);
    }
    if (state.kind === 'held' && mouth) pinTo(MIDDLE, mouth);
    let fastest = 0;
    for (let i = 0; i < COUNT * 3; i++) fastest = Math.max(fastest, Math.abs(now[i] - before[i]));
    calm = fastest < 0.0011 ? calm + 1 : 0;
    draw();
  };

  // кінутая хустка сама кладзецца складкамі на падлакотнік
  const [cos, sin] = [Math.cos(home.turn), Math.sin(home.turn)];
  flat.forEach(({x, z}, i) => {
    const under = Math.max(0, ...obstacles.filter((o) => o.top !== undefined && isInside(home, o)).map(({top}) => top!));
    before.set([home.x + (x * cos + z * sin) * 0.86, under + 0.05 + 0.03 * Math.sin(x * 19) * Math.cos(z * 13), home.z + (z * cos - x * sin) * 0.86], i * 3);
  });
  now.set(before);
  for (let i = 0; i < 260; i++) step(1 / 60, {mouth: null, balls: [], isLoaded: false});
  const settled = now.slice();
  calm = CALM_STEPS + 1;

  return {
    object,
    step,
    get state() {
      return state;
    },
    /** Бліжэйшы да пашчы край хусткі. */
    nearest: (from: Spot): Spot => {
      let best = {x: now[0], y: now[1], z: now[2]};
      let reach = Infinity;
      for (let i = 0; i < COUNT; i++) {
        const distance = Math.hypot(now[i * 3] - from.x, now[i * 3 + 1] - from.y, now[i * 3 + 2] - from.z);
        if (distance < reach) [reach, best] = [distance, {x: now[i * 3], y: now[i * 3 + 1], z: now[i * 3 + 2]}];
      }
      return best;
    },
    take: (by: Name) => {
      state = {kind: 'held', by};
      calm = 0;
    },
    drop: () => {
      state = {kind: 'lying'};
      calm = 0;
    },
    spread: (turn: number) => {
      state = {kind: 'spread', turn};
      opened = 0;
      calm = 0;
    },
    reset: () => {
      state = {kind: 'lying'};
      now.set(settled);
      before.set(settled);
      calm = CALM_STEPS + 1;
      draw();
    },
  };
};
