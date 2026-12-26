import {ConeGeometry, Color, InstancedMesh, Object3D, Vector3} from 'three';
import {isInside, pushOut} from '../../shared/collision';
import type {Obstacle} from '../../shared/collision';
import {toon} from '../art-style';
import type {CatName} from '../art-style';
import {mouthOf} from '../mischief';
import type {Extra, Prankster} from '../mischief';
import type {Spot, World} from './types';

const NODES = 34;
const LINK = 0.062;
/** Іголак мішуры на адзін пункт. */
const SPIKES = 15;
const SKIN = 0.022;
const GRAB = 0.5;
const CALM_STEPS = 40;
/** Мішура кінутая хвалямі на падлогу гасцёўні. */
const HOME = Array.from({length: NODES}, (_, i): Spot => ({x: -0.62 + i * 0.045, y: SKIN, z: 3.72 + Math.sin(i * 0.72) * 0.062}));

/** Доўгая мішура: яе хапаюць зубамі за любое месца і цягнуць па ўсёй кватэры. */
export const createTinsel = ({hit}: World, obstacles: readonly Obstacle[]) => {
  const object = new InstancedMesh(new ConeGeometry(0.0042, 0.034, 3), toon('#ffffff', {emissive: '#6a3a10', emissiveIntensity: 0.4}), NODES * SPIKES);
  object.frustumCulled = false;
  object.castShadow = true;
  const color = new Color();
  for (let i = 0; i < NODES * SPIKES; i++) object.setColorAt(i, color.set(['#f2c14e', '#ffe08a', '#d99a2b', '#d8343f'][Math.floor(i / SPIKES / 4) % 2 && i % 3 === 0 ? 3 : i % 3]));
  const now = HOME.map((p) => ({...p}));
  const before = HOME.map((p) => ({...p}));
  let held: {by: CatName; node: number} | null = null;
  let calm = CALM_STEPS + 1;

  const place = new Object3D();
  const along = new Vector3();
  const out = new Vector3();
  const side = new Vector3();
  const up = new Vector3(0, 1, 0);
  const draw = () => {
    for (let n = 0; n < NODES; n++) {
      const [a, b] = [now[n], now[Math.min(NODES - 1, n + 1)]];
      along.set(b.x - a.x, b.y - a.y, b.z - a.z);
      if (along.lengthSq() < 1e-8) along.set(1, 0, 0);
      const step = along.length();
      along.normalize();
      side.crossVectors(along, up);
      if (side.lengthSq() < 0.01) side.set(1, 0, 0);
      side.normalize();
      for (let k = 0; k < SPIKES; k++) {
        const angle = k * 2.4 + n;
        const t = (k / SPIKES) * step;
        out.copy(side).applyAxisAngle(along, angle).addScaledVector(along, 0.25).normalize();
        place.position.set(a.x, a.y, a.z).addScaledVector(along, t).addScaledVector(out, 0.013);
        place.quaternion.setFromUnitVectors(up, out);
        place.updateMatrix();
        object.setMatrixAt(n * SPIKES + k, place.matrix);
      }
    }
    object.instanceMatrix.needsUpdate = true;
  };
  draw();

  const collide = (i: number) => {
    const p = now[i];
    if (p.y < SKIN) {
      p.y = SKIN;
      before[i].x += (p.x - before[i].x) * 0.35;
      before[i].z += (p.z - before[i].z) * 0.35;
    }
    for (const o of obstacles) {
      const {top} = o;
      if (top !== undefined && p.y >= top + SKIN) continue;
      if (o.passUnder && p.y < top! - 0.05) continue;
      if (!isInside(p, o)) continue;
      if (top !== undefined && before[i].y > top - 0.05) {
        p.y = top + SKIN;
        before[i].x += (p.x - before[i].x) * 0.35;
        before[i].z += (p.z - before[i].z) * 0.35;
        continue;
      }
      Object.assign(p, pushOut(p, SKIN, o));
    }
  };
  const release = (name: CatName) => {
    if (held?.by === name) held = null;
  };
  return {
    object,
    get holder() {
      return held?.by ?? null;
    },
    nodes: now as readonly Spot[],
    release,
    teeth: (cat: Prankster, isMouthFull: boolean): Extra[] => {
      if (held?.by === cat.name) return [{at: mouthOf(cat), radius: 0, label: 'кінуць мішуру', isOnly: true, act: () => {
        release(cat.name);
        return null;
      }}];
      if (held || isMouthFull) return [];
      const mouth = mouthOf(cat);
      const distance = ({x, y, z}: Spot) => Math.hypot(x - mouth.x, z - mouth.z) + Math.abs(y - cat.height) * 0.6;
      const node = now.reduce((best, p, i) => (distance(p) < distance(now[best]) ? i : best), 0);
      const at = now[node];
      const isNear = Math.hypot(at.x - cat.position.x, at.z - cat.position.z) < GRAB && Math.abs(at.y - cat.height) < 0.4;
      return isNear ? [{at, radius: 0.05, label: 'узяць мішуру', isSoft: true, act: () => {
        held = {by: cat.name, node};
        calm = 0;
        hit('cloth', 1);
        return null;
      }}] : [];
    },
    step: (dt: number, cats: readonly Prankster[], mouths?: Record<CatName, Spot>) => {
      const cat = held && cats.find(({name}) => name === held!.by);
      if (cat?.isAsleep) held = null;
      if (!held && calm > CALM_STEPS) return;
      let fastest = 0;
      for (let i = 0; i < NODES; i++) {
        const [p, last] = [now[i], before[i]];
        const [dx, dy, dz] = [(p.x - last.x) * 0.96, (p.y - last.y) * 0.96, (p.z - last.z) * 0.96];
        Object.assign(last, p);
        p.x += dx;
        p.y += dy - 9.8 * dt * dt;
        p.z += dz;
      }
      const mouth = held && cat ? mouths?.[held.by] ?? mouthOf(cat) : null;
      for (let pass = 0; pass < 9; pass++) {
        if (held && mouth) Object.assign(now[held.node], {x: mouth.x, y: mouth.y, z: mouth.z});
        for (let i = 0; i < NODES - 1; i++) {
          const [a, b] = [now[i], now[i + 1]];
          const [dx, dy, dz] = [b.x - a.x, b.y - a.y, b.z - a.z];
          const long = Math.hypot(dx, dy, dz) || 1e-6;
          if (long <= LINK) continue;
          const share = ((long - LINK) / long) * 0.5;
          a.x += dx * share;
          a.y += dy * share;
          a.z += dz * share;
          b.x -= dx * share;
          b.y -= dy * share;
          b.z -= dz * share;
        }
      }
      for (let i = 0; i < NODES; i++) {
        if (held?.node !== i) collide(i);
        fastest = Math.max(fastest, Math.hypot(now[i].x - before[i].x, now[i].y - before[i].y, now[i].z - before[i].z));
      }
      calm = fastest < 0.0015 ? calm + 1 : 0;
      draw();
    },
    tidy: () => {
      held = null;
      HOME.forEach((p, i) => {
        Object.assign(now[i], p);
        Object.assign(before[i], p);
      });
      calm = CALM_STEPS + 1;
      draw();
    },
  };
};
