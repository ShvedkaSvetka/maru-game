import {InstancedMesh, Matrix4, SphereGeometry} from 'three';
import type {Point} from '../../shared/collision';
import {NO_INK_LAYER, toon} from '../art-style';

type Spot = Point & {y: number};
const COUNT = 140;
const GRAVITY = 7;

/** Кроплі вады: разлятаюцца і падаюць. */
export const createDrops = () => {
  const object = new InstancedMesh(new SphereGeometry(0.008, 8, 6), toon('#cdeffb', {transparent: true, opacity: 0.85}), COUNT);
  object.frustumCulled = false;
  object.layers.set(NO_INK_LAYER);
  const drops = Array.from({length: COUNT}, () => ({x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, size: 0, floor: 0}));
  const matrix = new Matrix4();
  let next = 0;
  const draw = () => {
    drops.forEach(({x, y, z, size}, i) => object.setMatrixAt(i, matrix.makeScale(size, size * 1.25, size).setPosition(x, y, z)));
    object.instanceMatrix.needsUpdate = true;
  };
  draw();
  return {
    object,
    /** floor — на якой вышыні кропля знікае; spread — як шырока разлятаюцца. */
    burst: ({x, y, z}: Spot, count: number, force: number, floor: number, spread = 0.03) => {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const out = Math.random();
        Object.assign(drops[next], {x: x + Math.cos(angle) * spread * out, y, z: z + Math.sin(angle) * spread * out, vx: Math.cos(angle) * force * 0.45 * out, vy: force * (0.5 + Math.random() * 0.6), vz: Math.sin(angle) * force * 0.45 * out, size: 0.5 + Math.random(), floor});
        next = (next + 1) % COUNT;
      }
    },
    step: (dt: number) => {
      let isMoving = false;
      for (const drop of drops) {
        if (drop.size === 0) continue;
        isMoving = true;
        drop.vy -= GRAVITY * dt;
        drop.x += drop.vx * dt;
        drop.y += drop.vy * dt;
        drop.z += drop.vz * dt;
        if (drop.y < drop.floor) drop.size = 0;
      }
      if (isMoving) draw();
    },
  };
};
export type Drops = ReturnType<typeof createDrops>;
