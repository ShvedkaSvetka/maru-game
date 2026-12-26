import {CylinderGeometry, DoubleSide, Group, LatheGeometry, Mesh, SphereGeometry, Vector2} from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type {Rect} from '../../shared/collision';
import {BOWLS, LITTER_TOP} from '../apartment';
import {toon} from '../art-style';

const solid = (mesh: Mesh) => {
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
};
const slab = (w: number, h: number, d: number, x: number, y: number, z: number, color: string, radius = 0.008) => {
  const mesh = solid(new Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(radius, Math.min(w, h, d) / 2.1)), toon(color)));
  mesh.position.set(x, y + h / 2, z);
  return mesh;
};
/** Бачныя кучкі ў адным латку: старыя саступаюць месца новым. */
const HEAPS = 4;
/** Столькі разоў у латок ходзяць, пакуль ён не стане поўным. */
export const LITTER_LIMIT = 3;

/** Латок з пяском і шуфлікам. enter — з якога канца нізкі бок: 1 — справа па x, -1 — злева. */
export const createLitter = (r: Rect, enter: 1 | -1, color: string) => {
  const object = new Group();
  const [w, d] = [r.maxX - r.minX, r.maxZ - r.minZ];
  const wall = 0.016;
  object.add(slab(w, 0.02, d, 0, 0, 0, color), slab(w - 0.03, 0.026, d - 0.03, 0, 0.02, 0, '#d9d2c4', 0.004));
  for (const s of [-1, 1]) {
    object.add(slab(w, 0.13, wall, 0, 0, s * (d - wall) / 2, color), slab(wall, s === enter ? 0.065 : 0.13, d, s * (w - wall) / 2, 0, 0, color));
  }
  // крупінкі пяску
  for (let i = 0; i < 70; i++) {
    const grain = new Mesh(new SphereGeometry(0.006 + (i % 3) * 0.002, 6, 5), toon(i % 4 ? '#e8e2d6' : '#b9b0a0'));
    grain.position.set((((i * 0.618) % 1) - 0.5) * (w - 0.07), LITTER_TOP - 0.004, (((i * 0.367) % 1) - 0.5) * (d - 0.07));
    object.add(grain);
  }
  const scoop = new Group();
  scoop.add(slab(0.1, 0.012, 0.085, 0, 0, 0, '#e0a24e'), slab(0.12, 0.014, 0.022, 0.105, 0.004, 0, '#e0a24e'));
  scoop.position.set(enter * -(w / 2 + 0.09), 0.002, 0.03);
  scoop.rotation.y = Math.PI / 2;
  object.add(scoop);
  object.position.set((r.minX + r.maxX) / 2, 0, (r.minZ + r.maxZ) / 2);

  const heaps = new Group();
  object.add(heaps);
  let count = 0;
  return {
    object,
    get isFull() {
      return count >= LITTER_LIMIT;
    },
    get isClean() {
      return count === 0;
    },
    /** Пасля ката застаецца загорнуты пясок. */
    soil: (isPoo: boolean) => {
      const heap = new Group();
      const mound = solid(new Mesh(new SphereGeometry(1, 16, 8), toon(isPoo ? '#cfc6b4' : '#c2b79f')));
      mound.scale.set(0.05, 0.018, 0.04);
      heap.add(mound);
      if (isPoo) for (const [x, z] of [[0.012, 0.008], [-0.016, -0.004]]) {
        const bit = solid(new Mesh(new SphereGeometry(1, 10, 8), toon('#7a5638')));
        bit.scale.set(0.019, 0.011, 0.012);
        bit.position.set(x, 0.013, z);
        heap.add(bit);
      }
      heap.position.set(-0.14 + (count % HEAPS) * 0.09, LITTER_TOP - 0.004, count % 2 ? 0.08 : -0.08);
      count++;
      heaps.add(heap);
      if (heaps.children.length > HEAPS) heaps.remove(heaps.children[0]);
    },
    clean: () => {
      heaps.clear();
      count = 0;
    },
  };
};

/** Столькі разоў каты ядуць і п'юць, пакуль міска не спусцее. */
export const PORTIONS = 4;
/** Дзве міскі на дыванку: корм і вада. */
export const createBowls = () => {
  const object = new Group();
  const {food, water, radius, height} = BOWLS;
  object.add(slab(0.2, 0.006, 0.52, food.x, 0, (food.z + water.z) / 2, '#5f8f88', 0.003));
  const profile = [[0, 0.008], [radius * 0.7, 0.008], [radius * 0.92, height], [radius, height], [radius * 0.98, 0.004], [0, 0.004]].map(([r, y]) => new Vector2(r, y + 0.004));
  const bowlAt = ({x, z}: {x: number; z: number}, color: string) => {
    const bowl = solid(new Mesh(new LatheGeometry(profile, 36), toon(color, {side: DoubleSide})));
    bowl.position.set(x, 0, z);
    object.add(bowl);
  };
  bowlAt(food, '#e58a6b');
  bowlAt(water, '#f2eee6');
  const kibbles = Array.from({length: 40}, (_, i) => {
    const [a, r] = [i * 2.4, Math.sqrt((i + 0.5) / 40)];
    const kibble = new Mesh(new SphereGeometry(0.0095, 8, 6), toon(i % 3 ? '#a8713f' : '#8a5630'));
    kibble.scale.y = 0.7;
    kibble.position.set(food.x + Math.cos(a) * r * 0.05, 0.034 + (1 - r) * 0.012, food.z + Math.sin(a) * r * 0.05);
    object.add(kibble);
    return kibble;
  });
  const pool = new Mesh(new CylinderGeometry(radius * 0.86, radius * 0.86, 0.003, 32), toon('#8fd3e6'));
  pool.position.set(water.x, 0.042, water.z);
  object.add(pool);
  /** left — колькі порцый засталося: корму менш, вада ніжэй. */
  const show = (need: 'eat' | 'drink', left: number) => {
    const share = left / PORTIONS;
    if (need === 'eat') return kibbles.forEach((kibble, i) => (kibble.visible = i < Math.ceil(kibbles.length * share)));
    pool.visible = left > 0;
    pool.scale.set(0.8 + share * 0.2, 1, 0.8 + share * 0.2);
    pool.position.y = 0.018 + share * 0.024;
  };
  return {object, show};
};
