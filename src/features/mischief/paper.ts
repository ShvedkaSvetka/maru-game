import {BufferAttribute, BufferGeometry, CylinderGeometry, DoubleSide, Group, Mesh, Vector3} from 'three';
import type {Point} from '../../shared/collision';
import {toon} from '../art-style';
import type {CatName} from '../art-style';

type Spot = Point & {y: number};
/** Колькі метраў паперы ў рулоне і колькі раскручвае адзін удар лапай. */
export const ROLL = 12;
const PULL = 0.45;
/** Праз столькі метраў хвост паперы — ужо шкода. */
export const PAPER_TRICK = 2.4;
const STEP = 0.07;
const LIMIT = Math.ceil(ROLL / STEP) + 24;
const WIDTH = 0.1;
const CORE = 0.02;
const FULL = 0.056;
const LYING = 0.012;

type State = {kind: 'free'} | {kind: 'held'; by: CatName};

/**
 * Рулон на сцяне і стужка, якая з яго сцякае. Лапай яе змятаюць у кучу, а ў зубах хвост цягнецца следам за катом:
 * стужка ляжыць там, дзе ён прабег.
 */
export const createPaper = (home: Spot, heap: {minX: number; maxX: number; minZ: number; maxZ: number}) => {
  const object = new Group();
  const roll = new Mesh(new CylinderGeometry(1, 1, 0.1, 28), toon('#fbf8f3'));
  const core = new Mesh(new CylinderGeometry(CORE, CORE, 0.104, 16), toon('#a98058'));
  for (const part of [roll, core]) {
    part.rotation.z = Math.PI / 2;
    part.castShadow = true;
    part.position.set(home.x, home.y, home.z);
    object.add(part);
  }
  const geometry = new BufferGeometry();
  const positions = new BufferAttribute(new Float32Array(LIMIT * 2 * 3), 3);
  geometry.setAttribute('position', positions);
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(LIMIT * 2 * 3), 3));
  geometry.setIndex(Array.from({length: LIMIT - 1}, (_, i) => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]).flat());
  const ribbon = new Mesh(geometry, toon('#fffaf2', {side: DoubleSide}));
  ribbon.frustumCulled = false;
  ribbon.receiveShadow = ribbon.castShadow = true;
  object.add(ribbon);

  let state: State = {kind: 'free'};
  /** Дзе стужка ляжыць, ад рулона да хваста. */
  let trail: Spot[] = [];
  let used = 0;
  let spin = 0;
  let sweep = 0;
  let mouth: Spot | null = null;

  const radius = () => CORE + 0.001 + (FULL - CORE) * Math.sqrt(Math.max(0, 1 - used / ROLL));
  const front = home.z + FULL;
  const hangTo = home.y - 0.16;
  /** Адкуль стужка кладзецца на падлогу. */
  const foot = (): Spot => ({x: home.x, y: LYING, z: front + 0.03});
  const extend = (to: Spot) => {
    const from = trail.at(-1) ?? foot();
    const length = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
    if (length < STEP || used >= ROLL) return false;
    // роўныя крокі, каб стужка клалася плаўна
    const count = Math.max(1, Math.round(length / STEP));
    for (let i = 1; i <= count && used < ROLL; i++) {
      trail.push({x: from.x + ((to.x - from.x) * i) / count, y: from.y + ((to.y - from.y) * i) / count, z: from.z + ((to.z - from.z) * i) / count});
      used += length / count;
      spin += length / count / radius();
    }
    return true;
  };

  const tangent = new Vector3();
  const across = new Vector3();
  const draw = () => {
    const isTorn = used >= ROLL;
    const points: Spot[] = [];
    if (!isTorn) {
      points.push({x: home.x, y: home.y, z: home.z + radius()});
      const low = trail.length || mouth ? 0.03 : hangTo;
      for (let y = home.y - STEP; y > low; y -= STEP) points.push({x: home.x, y, z: home.z + radius()});
      if (!trail.length && !mouth) points.push({x: home.x, y: hangTo, z: home.z + radius()});
      else points.push(foot());
    }
    const lying = points.length;
    points.push(...trail);
    if (mouth) {
      const from = points.at(-1) ?? mouth;
      const length = Math.hypot(mouth.x - from.x, mouth.y - from.y, mouth.z - from.z);
      const count = Math.min(8, Math.ceil(length / STEP));
      const last = mouth;
      for (let i = 1; i <= count; i++) points.push({x: from.x + ((last.x - from.x) * i) / count, y: from.y + (last.y - from.y) * (i / count) ** 2, z: from.z + ((last.z - from.z) * i) / count});
    }
    const shown = Math.min(points.length, LIMIT);
    for (let i = 0; i < shown; i++) {
      const [p, before, after] = [points[i], points[Math.max(0, i - 1)], points[Math.min(shown - 1, i + 1)]];
      tangent.set(after.x - before.x, 0, after.z - before.z);
      if (i < lying || tangent.lengthSq() < 1e-6) across.set(1, 0, 0);
      else across.set(tangent.z, 0, -tangent.x).normalize();
      // лёгкія хвалі, каб стужка не здавалася нарысаванай на падлозе
      const wave = i >= lying ? 0.004 + Math.abs(Math.sin(i * 1.7)) * 0.012 : 0;
      for (const [k, s] of [[0, -1], [1, 1]]) positions.setXYZ(i * 2 + k, p.x + (across.x * s * WIDTH) / 2, p.y + wave * (k ? 1 : 0.6), p.z + (across.z * s * WIDTH) / 2);
    }
    positions.needsUpdate = true;
    geometry.setDrawRange(0, Math.max(0, shown - 1) * 6);
    geometry.computeVertexNormals();
    const size = radius();
    roll.visible = !isTorn;
    roll.scale.set(size, 1, size);
    roll.rotation.x = spin;
  };
  draw();

  return {
    object,
    get state() {
      return state;
    },
    /** Колькі метраў ужо раскручана. */
    get used() {
      return used;
    },
    get isEmpty() {
      return used >= ROLL;
    },
    /** За што хапаць зубамі: хвост на падлозе або край, які вісіць. */
    get end(): Spot {
      return trail.at(-1) ?? {x: home.x, y: hangTo + 0.03, z: home.z + FULL};
    },
    /** Удар лапай: рулон круціцца, папера падае ў кучу. */
    pull: () => {
      for (let left = PULL; left > 0; left -= STEP * 1.5) {
        const from = trail.at(-1) ?? foot();
        sweep += 0.75 + Math.sin(trail.length) * 0.5;
        const [x, z] = [from.x + Math.cos(sweep) * STEP * 1.5, from.z + Math.sin(sweep) * STEP * 1.5];
        const to = {x: Math.min(heap.maxX, Math.max(heap.minX, x)), y: LYING + Math.min(0.05, trail.length * 0.0007), z: Math.min(heap.maxZ, Math.max(heap.minZ, z))};
        if (!extend(to)) sweep += 1.6;
      }
      draw();
    },
    take: (by: CatName) => (state = {kind: 'held', by}),
    drop: () => {
      if (mouth) extend({x: mouth.x, y: Math.max(LYING, mouth.y - 0.29), z: mouth.z});
      state = {kind: 'free'};
      mouth = null;
      draw();
    },
    /** at — пашча ката, floor — на якой вышыні ён стаіць. */
    drag: (at: Spot, floor: number, tail: Point) => {
      mouth = {...at};
      extend({x: tail.x, y: floor + LYING, z: tail.z});
      draw();
    },
    reset: () => {
      state = {kind: 'free'};
      trail = [];
      used = spin = sweep = 0;
      mouth = null;
      draw();
    },
  };
};
