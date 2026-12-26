import {BoxGeometry, Color, InstancedMesh, MeshToonMaterial, Object3D} from 'three';
import {isInside} from '../../shared/collision';
import type {Obstacle, Point} from '../../shared/collision';
import {NO_INK_LAYER, toon} from '../art-style';

type Spot = Point & {y: number};
const COUNT = 640;
const GRAVITY = 5;
export type Burst = {count: number; force: number; colors: readonly string[]; /** Праз колькі секунд знікне; без гэтага ляжыць, пакуль не прыбяруць. */ life?: number; size?: number; /** Толькі ўверх, а не ва ўсе бакі. */ isUp?: boolean};

/** Лёгкія дробязі: канфеці, шматкі паперы, снег. Кружацца ў паветры і кладуцца на падлогу ці мэблю. */
export const createBits = (obstacles: readonly Obstacle[]) => {
  const object = new InstancedMesh(new BoxGeometry(1, 0.12, 0.7), toon('#ffffff') as MeshToonMaterial, COUNT);
  object.frustumCulled = false;
  object.layers.set(NO_INK_LAYER);
  const stands = obstacles.filter(({top}) => top !== undefined);
  const bits = Array.from({length: COUNT}, () => ({x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, size: 0, spin: 0, left: Infinity, isFlying: false}));
  const place = new Object3D();
  const color = new Color();
  let next = 0;
  const draw = (i: number) => {
    const {x, y, z, size, spin, isFlying, left} = bits[i];
    place.position.set(x, y, z);
    place.rotation.set(isFlying ? spin * 2.3 : 0, spin, isFlying ? spin * 1.7 : 0);
    place.scale.setScalar(size * Math.min(1, left));
    place.updateMatrix();
    object.setMatrixAt(i, place.matrix);
  };
  bits.forEach((_, i) => {
    draw(i);
    object.setColorAt(i, color.set('#ffffff'));
  });
  const floorAt = (bit: Spot) => stands.reduce((floor, o) => (o.top! > floor && o.top! <= bit.y + 0.05 && isInside(bit, o) ? o.top! : floor), 0);
  return {
    object,
    /** Колькі шматкоў зараз бачна. */
    get shown() {
      return bits.filter(({size}) => size > 0).length;
    },
    burst: ({x, y, z}: Spot, {count, force, colors, life = Infinity, size = 0.016, isUp = false}: Burst) => {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const out = Math.sqrt(Math.random()) * force * (isUp ? 0.42 : 0.7);
        Object.assign(bits[next], {x, y, z, vx: Math.cos(angle) * out, vy: force * (isUp ? 0.8 + Math.random() * 0.7 : 0.3 + Math.random() * 0.6), vz: Math.sin(angle) * out, size: size * (0.7 + Math.random() * 0.6), spin: Math.random() * 6, left: life * (0.7 + Math.random() * 0.3), isFlying: true});
        object.setColorAt(next, color.set(colors[i % colors.length]));
        next = (next + 1) % COUNT;
      }
      object.instanceColor!.needsUpdate = true;
    },
    step: (dt: number) => {
      let isChanged = false;
      bits.forEach((bit, i) => {
        if (bit.size === 0 || (!bit.isFlying && bit.left === Infinity)) return;
        isChanged = true;
        bit.left -= dt;
        if (bit.left <= 0) bit.size = 0;
        if (bit.isFlying) {
          const drag = Math.exp(-dt * 1.9);
          bit.vy = Math.max(-0.75, bit.vy - GRAVITY * dt);
          bit.vx *= drag;
          bit.vz *= drag;
          bit.spin += dt * 5;
          bit.x += (bit.vx + Math.sin(bit.spin) * 0.08) * dt;
          bit.y += bit.vy * dt;
          bit.z += bit.vz * dt;
          const floor = bit.vy < 0 && bit.y < 1.2 ? floorAt(bit) : -1;
          if (bit.y < floor + 0.004) Object.assign(bit, {y: floor + 0.004 + (i % 5) * 0.0006, isFlying: false});
        }
        draw(i);
      });
      if (isChanged) object.instanceMatrix.needsUpdate = true;
    },
    /** Дзе на падлозе ляжыць хоць адзін шматок, які сам не знікне. */
    get fallen(): Point | null {
      const bit = bits.find(({size, isFlying, left, y}) => size > 0 && !isFlying && left === Infinity && y < 0.05);
      return bit ? {x: bit.x, z: bit.z} : null;
    },
    /** Змесці шматкі вакол гэтага месца. */
    sweep: (at: Point, reach: number) => {
      bits.forEach((bit, i) => {
        if (bit.size === 0 || Math.hypot(bit.x - at.x, bit.z - at.z) > reach) return;
        Object.assign(bit, {size: 0, isFlying: false, left: Infinity});
        draw(i);
      });
      object.instanceMatrix.needsUpdate = true;
    },
    clear: () => {
      bits.forEach((bit, i) => {
        Object.assign(bit, {size: 0, isFlying: false, left: Infinity});
        draw(i);
      });
      object.instanceMatrix.needsUpdate = true;
    },
  };
};
export type Bits = ReturnType<typeof createBits>;
