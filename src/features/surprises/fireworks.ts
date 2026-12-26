import {AdditiveBlending, BufferAttribute, BufferGeometry, Color, Points, PointsMaterial} from 'three';
import type {Texture} from 'three';
import {NO_INK_LAYER} from '../art-style';
import type {Noise} from '../mischief';

const BURSTS = 7;
const SPARKS = 90;
const LIFE = 2.2;
/** Колькі секунд ідзе салют. */
export const SHOW_TIME = 16;
const COLORS = ['#ffcf6a', '#ff6a5e', '#7dffc0', '#8fc8ff', '#ff9ae0', '#fff3d0'];

/** Салют над кварталам: відаць з усіх вокнаў і з балкона. */
export const createFireworks = (glow: Texture | null, hit: (noise: Noise, force: number) => void, random: () => number) => {
  const positions = new Float32Array(BURSTS * SPARKS * 3);
  const colors = new Float32Array(BURSTS * SPARKS * 3);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  const object = new Points(geometry, new PointsMaterial({map: glow, size: 0.3, vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false}));
  object.frustumCulled = false;
  object.layers.set(NO_INK_LAYER);
  object.visible = false;
  const bursts = Array.from({length: BURSTS}, () => ({age: LIFE, x: 0, y: 0, z: 0, size: 1, color: new Color()}));
  /** Кірункі іскраў: роўна па сферы. */
  const rays = Array.from({length: SPARKS}, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / SPARKS;
    const r = Math.sqrt(1 - y * y);
    return [Math.cos(i * 2.4) * r, y, Math.sin(i * 2.4) * r];
  });
  let left = 0;
  let pause = 0;
  let next = 0;
  const draw = () => {
    bursts.forEach(({age, x, y, z, size, color}, b) => {
      const reach = size * (1 - Math.exp(-age * 2.6));
      const shine = Math.max(0, 1 - age / LIFE) ** 1.4 * 1.9;
      rays.forEach(([dx, dy, dz], i) => {
        const k = (b * SPARKS + i) * 3;
        positions[k] = x + dx * reach;
        positions[k + 1] = y + dy * reach - age * age * 0.16;
        positions[k + 2] = z + dz * reach;
        const flicker = shine * (age > LIFE * 0.6 && (i + Math.floor(age * 20)) % 3 ? 0.3 : 1);
        colors[k] = color.r * flicker;
        colors[k + 1] = color.g * flicker;
        colors[k + 2] = color.b * flicker;
      });
    });
    geometry.attributes.position.needsUpdate = geometry.attributes.color.needsUpdate = true;
  };
  return {
    object,
    get isOn() {
      return left > 0;
    },
    start: () => {
      left = SHOW_TIME;
      pause = 0;
      object.visible = true;
    },
    stop: () => {
      left = 0;
      object.visible = false;
      for (const burst of bursts) burst.age = LIFE;
    },
    step: (dt: number) => {
      if (!object.visible) return;
      left = Math.max(0, left - dt);
      pause -= dt;
      if (left > 0 && pause <= 0) {
        pause = 0.35 + random() * 0.75;
        const burst = bursts[next];
        next = (next + 1) % BURSTS;
        Object.assign(burst, {age: 0, x: -7 + random() * 11, y: 2.6 + random() * 3, z: -6.4 - random() * 2, size: 0.9 + random() * 1.1});
        burst.color.set(COLORS[Math.floor(random() * COLORS.length)]);
        hit('boom', 1);
      }
      for (const burst of bursts) burst.age = Math.min(LIFE, burst.age + dt);
      if (left === 0 && bursts.every(({age}) => age >= LIFE)) object.visible = false;
      draw();
    },
  };
};
