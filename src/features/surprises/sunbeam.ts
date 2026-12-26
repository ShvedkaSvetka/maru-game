import {AdditiveBlending, Mesh, MeshBasicMaterial, PlaneGeometry} from 'three';
import type {Texture} from 'three';
import type {Point, Rect} from '../../shared/collision';
import {NO_INK_LAYER} from '../art-style';
import type {Extra, Noise, Prankster} from '../mischief';

/** Вольная падлога, дзе скача зайчык: гасцёўня, калідор, спальня, кухня. */
export const FIELDS: readonly Rect[] = [
  {minX: -0.9, maxX: 0.4, minZ: 3.35, maxZ: 4.35}, {minX: -1.8, maxX: 0.25, minZ: 4.95, maxZ: 5.5}, {minX: -5.4, maxX: -4.6, minZ: 3.15, maxZ: 3.95}, {minX: 1, maxX: 1.6, minZ: 1.2, maxZ: 2},
];
const SPEED = 2.1;
/** Столькі секунд ён скача і столькі разоў даецца злавіць. */
export const SUNBEAM = {last: 32, catches: 5} as const;
/** Кот падышоў бліжэй — зайчык можа ўцячы. */
const SCARE = 0.34;

/** Сонечны зайчык: на момант спыняецца, і тады яго можна накрыць лапай. */
export const createSunbeam = (glow: Texture | null, hit: (noise: Noise, force: number) => void, random: () => number) => {
  const object = new Mesh(new PlaneGeometry(0.42, 0.42), new MeshBasicMaterial({map: glow, color: '#ffe6a0', transparent: true, blending: AdditiveBlending, depthWrite: false}));
  object.material.color.multiplyScalar(2.2);
  object.rotation.x = -Math.PI / 2;
  object.layers.set(NO_INK_LAYER);
  object.visible = false;
  let field: Rect | null = null;
  let left = 0;
  let caught = 0;
  let total = 0;
  let rest = 0;
  const at = {x: 0, y: 0.015, z: 0};
  let goal: Point = {x: 0, z: 0};

  const pick = ({minX, maxX, minZ, maxZ}: Rect): Point => ({x: minX + random() * (maxX - minX), z: minZ + random() * (maxZ - minZ)});
  /** Скача далей ад таго месца, дзе ён зараз. */
  const flee = () => {
    if (!field) return;
    const spots = [pick(field), pick(field), pick(field)];
    const reach = (p: Point) => Math.hypot(p.x - at.x, p.z - at.z);
    goal = spots.reduce((far, p) => (reach(p) > reach(far) ? p : far));
    rest = 0.7 + random() * 1.2;
  };
  const stop = () => {
    field = null;
    object.visible = false;
  };
  return {
    object,
    at: at as Readonly<typeof at>,
    get isHere() {
      return field !== null;
    },
    get caught() {
      return total;
    },
    /** З'яўляецца там, дзе ёсць кот. */
    appear: (cats: readonly Prankster[]) => {
      const free = cats.filter(({isAsleep}) => !isAsleep);
      const near = (f: Rect) => Math.min(...free.map(({position: {x, z}}) => Math.hypot(x - (f.minX + f.maxX) / 2, z - (f.minZ + f.maxZ) / 2)));
      if (!free.length) return false;
      field = [...FIELDS].sort((a, b) => near(a) - near(b))[0];
      [left, caught] = [SUNBEAM.last, 0];
      Object.assign(at, pick(field));
      flee();
      object.visible = true;
      return true;
    },
    stop,
    offers: ({position, height}: Prankster): Extra[] => (!field || height > 0.1 || Math.hypot(at.x - position.x, at.z - position.z) > 1 ? [] : [{at: {...at}, radius: 0.13, label: 'злавіць зайчыка', isLow: true, act: () => {
      caught++;
      total++;
      hit('bell', 1);
      flee();
      if (caught >= SUNBEAM.catches) stop();
      return at;
    }}]),
    step: (dt: number, cats: readonly Prankster[]) => {
      if (!field) return;
      left -= dt;
      if (left < 0) return stop();
      const [dx, dz] = [goal.x - at.x, goal.z - at.z];
      const away = Math.hypot(dx, dz);
      if (away > 0.01) {
        const move = Math.min(away, SPEED * dt);
        at.x += (dx / away) * move;
        at.z += (dz / away) * move;
      } else {
        rest -= dt;
        // ад кота, які бяжыць, уцякае раней
        const isScared = cats.some(({position, speed}) => speed > 0.9 && Math.hypot(position.x - at.x, position.z - at.z) < SCARE);
        if (rest < 0 || isScared) flee();
      }
      const shimmer = 1 + Math.sin(left * 17) * 0.06;
      object.scale.set(shimmer, shimmer * 0.86, 1);
      object.position.set(at.x, at.y + 0.004, at.z);
      object.material.opacity = Math.min(1, left, SUNBEAM.last - left + 0.2);
    },
    tidy: () => {
      stop();
      total = 0;
    },
  };
};
