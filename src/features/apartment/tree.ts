import {
  CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, Euler, Group, InstancedMesh, Matrix4, MeshBasicMaterial, Object3D, PointLight, Quaternion, SphereGeometry, TorusGeometry, Mesh, TubeGeometry, Vector3,
} from 'three';
import {NO_INK_LAYER, toon} from '../art-style';
import type {Breakage, ThingKind} from './things';

/** Цацка на галінцы. take здымае яе з ёлкі і аддае асобны прадмет, hang вешае назад. */
export type Toy = {name: string; kind: ThingKind; at: Vector3; radius: number; height: number; take: () => Object3D; hang: () => void; breaks?: Breakage};

/** Асобная гірлянда на ёлцы. Перажаваў адну лямпачку — гасне ўся. bulb — нумар лямпачкі. */
export type Chain = {name: string; bulbs: Vector3[]; /** Кот яе жуе: гірлянда міргае. null — адпусціў. */ chew: (bulb: number | null) => void; cut: (bulb: number) => void; mend: () => void};

const HEIGHT = 1.95;
const LIGHT_COLORS = ['#ffcf7a', '#ff6a5e', '#7dffb0', '#ffe9b8', '#ff9a52'].map((c) => new Color(c));
/** Гірлянда павольна мяняе настрой, як на відэа: цёплы, чырвоны, зялёны. */
const MOODS = ['#ffb86a', '#ff6a58', '#ffc98a', '#5fd8a0'].map((c) => new Color(c));

const DEAD_BULB = new Color('#4b4148');

/** Маштаб ёлкі ў кватэры. */
export const TREE_SIZE = 0.92;

/** toWall — адлегласць ад ствала да сцяны злева: цацкі ў сцяне не вешаем, іх не дастаць. */
export const createTree = (toWall: number) => {
  const tree = new Group();
  const swaying = new Group();
  tree.add(swaying);
  const place = new Object3D();
  const toys: Toy[] = [];
  /** Месца ў агульным спісе цацак вызваляецца нулявым памерам. */
  const hide = (mesh: InstancedMesh, from: number, count: number) => {
    for (let i = from; i < from + count; i++) mesh.setMatrixAt(i, new Matrix4().makeScale(0, 0, 0));
    mesh.instanceMatrix.needsUpdate = true;
  };
  const restore = (mesh: InstancedMesh, from: number, matrices: readonly Matrix4[]) => {
    matrices.forEach((matrix, i) => mesh.setMatrixAt(from + i, matrix));
    mesh.instanceMatrix.needsUpdate = true;
  };
  let seed = 3;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const radiusAt = (y: number) => 0.62 * (1 - (y - 0.22) / (HEIGHT - 0.2)) ** 0.85 + 0.03;

  const trunk = new Mesh(new CylinderGeometry(0.03, 0.05, 1.6, 10), toon('#6b4a38'));
  trunk.position.y = 0.8;
  const pot = new Mesh(new CylinderGeometry(0.2, 0.15, 0.24, 20), toon('#b98a5e'));
  pot.position.y = 0.12;
  tree.add(pot);
  swaying.add(trunk);

  const branches: {matrix: Object3D['matrix']; color: Color}[] = [];
  const tips: Vector3[] = [];
  const greens = ['#2f6b52', '#3a7d5c', '#285a4a', '#4a8d63'].map((c) => new Color(c));
  const tiers = 17;
  for (let t = 0; t < tiers; t++) {
    const y = 0.3 + (t / (tiers - 1)) * (HEIGHT - 0.42);
    const reach = radiusAt(y);
    const count = Math.max(5, Math.round(reach * 34));
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + t * 0.7 + random() * 0.18;
      const length = reach * (0.92 + random() * 0.22) + 0.06;
      const droop = 0.24 + (1 - t / tiers) * 0.12;
      const direction = new Vector3(Math.cos(angle) * Math.cos(droop), -Math.sin(droop), Math.sin(angle) * Math.cos(droop));
      place.position.copy(direction).multiplyScalar(length / 2).add(new Vector3(0, y, 0));
      place.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), direction);
      const width = 0.055 + reach * 0.09;
      place.scale.set(width, length, width);
      place.updateMatrix();
      branches.push({matrix: place.matrix.clone(), color: greens[Math.floor(random() * greens.length)]});
      tips.push(direction.clone().multiplyScalar(length * 0.86).add(new Vector3(0, y - 0.03, 0)));
    }
  }
  const boughs = new InstancedMesh(new ConeGeometry(1, 1, 7), toon('#ffffff'), branches.length);
  branches.forEach(({matrix, color}, i) => {
    boughs.setMatrixAt(i, matrix);
    boughs.setColorAt(i, color);
  });
  boughs.castShadow = boughs.receiveShadow = true;
  swaying.add(boughs);

  const pick = (every: number, offset: number) => tips.filter((_, i) => i % every === offset);
  const isOutOfWall = (p: Vector3) => p.x > 0.06 - toWall / TREE_SIZE;
  const baublePoints = pick(8, 2).filter(isOutOfWall);
  const ball = new SphereGeometry(1, 16, 12);
  const baubles = new InstancedMesh(ball, toon('#ffffff', {emissive: '#5a0f16', emissiveIntensity: 0.5}), baublePoints.length);
  const reds = ['#d8343f', '#b81f35', '#e8b45c', '#d8343f'].map((c) => new Color(c));
  baublePoints.forEach((p, i) => {
    place.position.copy(p).y -= 0.045;
    place.quaternion.identity();
    place.scale.setScalar(0.036 + (i % 3) * 0.006);
    place.updateMatrix();
    baubles.setMatrixAt(i, place.matrix);
    baubles.setColorAt(i, reds[i % reds.length]);
    const [matrix, radius] = [place.matrix.clone(), place.scale.x];
    toys.push({
      name: 'цацку', kind: 'round', at: place.position.clone(), radius, height: radius * 2,
      breaks: {kind: 'shard', color: reds[i % reds.length].getHex(), count: 9, size: radius * 0.6},
      take: () => {
        hide(baubles, i, 1);
        const single = new Mesh(ball, toon(reds[i % reds.length].getHex(), {emissive: '#5a0f16', emissiveIntensity: 0.5}));
        single.scale.setScalar(radius);
        single.castShadow = true;
        return single;
      },
      hang: () => restore(baubles, i, [matrix]),
    });
  });
  baubles.castShadow = true;
  swaying.add(baubles);

  // драўляныя сняжынкі
  const flakePoints = pick(23, 7).filter(isOutOfWall);
  const stick = new CylinderGeometry(0.007, 0.007, 0.13, 6);
  const wood = toon('#f3dcc0');
  const flakes = new InstancedMesh(stick, wood, flakePoints.length * 3);
  flakePoints.forEach((p, i) => {
    const facing = new Quaternion().setFromEuler(new Euler(0, Math.atan2(p.x, p.z), 0));
    const matrices: Matrix4[] = [];
    for (let k = 0; k < 3; k++) {
      place.position.copy(p).add(new Vector3(p.x, 0, p.z).normalize().multiplyScalar(0.04));
      place.position.y -= 0.06;
      place.quaternion.copy(facing).multiply(new Quaternion().setFromEuler(new Euler(0, 0, (k * Math.PI) / 3)));
      place.scale.setScalar(1);
      place.updateMatrix();
      flakes.setMatrixAt(i * 3 + k, place.matrix);
      matrices.push(place.matrix.clone());
    }
    toys.push({
      name: 'сняжынку', kind: 'flat', at: place.position.clone(), radius: 0.05, height: 0.014,
      take: () => {
        hide(flakes, i * 3, 3);
        const single = new Group();
        for (let k = 0; k < 3; k++) {
          const rod = new Mesh(stick, wood);
          rod.rotation.set(Math.PI / 2, 0, (k * Math.PI) / 3);
          single.add(rod);
        }
        return single;
      },
      hang: () => restore(flakes, i * 3, matrices),
    });
  });
  swaying.add(flakes);

  // бант замест зоркі
  const bow = new Group();
  for (const s of [-1, 1]) {
    const loop = new Mesh(new TorusGeometry(0.075, 0.019, 8, 20), toon('#f0dcb8'));
    loop.scale.set(1, 0.68, 1);
    loop.position.set(s * 0.075, 0.02, 0);
    loop.rotation.z = s * 0.35;
    const ribbon = new Mesh(new ConeGeometry(0.025, 0.17, 6), toon('#e3c99c'));
    ribbon.scale.z = 0.4;
    ribbon.position.set(s * 0.045, -0.08, 0.02);
    ribbon.rotation.z = s * 0.35;
    bow.add(loop, ribbon);
  }
  bow.position.set(0, HEIGHT - 0.04, 0.09);
  swaying.add(bow);
  toys.push({
    name: 'бант', kind: 'flat', at: bow.position.clone(), radius: 0.12, height: 0.05,
    take: () => {
      bow.visible = false;
      const single = new Group();
      const copy = bow.clone();
      copy.visible = true;
      copy.position.set(0, 0, 0);
      copy.rotation.x = -Math.PI / 2;
      return single.add(copy);
    },
    hang: () => (bow.visible = true),
  });

  // дзве гірлянды спіраллю: ніжняя дастаецца з падлогі, верхняя — з мэблі каля ёлкі
  const surfaceAt = (y: number) => 0.855 * (radiusAt(Math.min(HEIGHT - 0.03, y + 0.14)) * 1.03 + 0.06);
  const wireMaterial = toon('#23402f');
  const bulbPoints: Vector3[] = [];
  const strings = ([['ніжнюю гірлянду', 0.3, 0.76, 2.4, 0.6], ['верхнюю гірлянду', 0.8, 1.84, 5, 2.2]] as const).map(([name, from, to, turns, start]) => {
    const steps = turns * 40;
    const curve = new CatmullRomCurve3(Array.from({length: steps + 1}, (_, i) => {
      const t = i / steps;
      const angle = start + t * turns * Math.PI * 2;
      const y = from + t * (to - from) - Math.abs(Math.sin(angle * 4)) * 0.022;
      const reach = surfaceAt(y) + Math.sin(i * 2.3) * 0.008;
      // каля сцяны гірлянда прыціснутая да яе
      return new Vector3(Math.max(0.03 - toWall / TREE_SIZE, Math.cos(angle) * reach), y, Math.sin(angle) * reach);
    }));
    const wire = new Mesh(new TubeGeometry(curve, steps * 3, 0.0028, 5), wireMaterial);
    wire.layers.set(NO_INK_LAYER);
    swaying.add(wire);
    const count = Math.round(curve.getLength() / 0.095);
    const first = bulbPoints.length;
    for (let i = 0; i < count; i++) bulbPoints.push(curve.getPointAt((i + 0.5) / count));
    return {name, first, count, chewed: null as number | null, cutAt: null as number | null, dark: 0};
  });
  const bulbs = new InstancedMesh(new SphereGeometry(0.0145, 8, 6), new MeshBasicMaterial(), bulbPoints.length);
  bulbs.layers.set(NO_INK_LAYER);
  const placeBulb = (i: number, size: number) => {
    place.position.copy(bulbPoints[i]);
    place.quaternion.identity();
    place.scale.setScalar(size);
    place.updateMatrix();
    bulbs.setMatrixAt(i, place.matrix);
    bulbs.instanceMatrix.needsUpdate = true;
  };
  bulbPoints.forEach((_, i) => {
    placeBulb(i, 1);
    bulbs.setColorAt(i, LIGHT_COLORS[i % LIGHT_COLORS.length]);
  });
  swaying.add(bulbs);
  const chains = strings.map((string): Chain => {
    const {name, first, count} = string;
    const chew = (bulb: number | null) => {
      if (string.chewed !== null) placeBulb(first + string.chewed, 1);
      if (bulb !== null) placeBulb(first + bulb, 1.5);
      string.chewed = bulb;
    };
    return {
      name, chew, bulbs: bulbPoints.slice(first, first + count),
      cut: (bulb) => {
        chew(null);
        Object.assign(string, {cutAt: bulb, dark: 0});
      },
      mend: () => {
        chew(null);
        string.cutAt = null;
      },
    };
  });
  /** Яркасць лямпачкі: пасля ўкусу цемра разбягаецца ў абодва бакі, перад гэтым лямпачкі міргаюць. */
  const shineOf = ({cutAt, chewed, dark}: (typeof strings)[number], bulb: number, time: number) => {
    if (cutAt === null) return chewed === null || Math.sin(time * 23) + Math.sin(time * 37) > -0.9 ? 1 : 0.25;
    const left = 0.25 + Math.abs(bulb - cutAt) * 0.009 - dark;
    return left > 0.3 ? 1 : left > 0 && Math.sin(time * 60 + bulb) > 0 ? 1.6 : 0;
  };
  let level = 1.5;
  let lit = 1;

  const glow = new PointLight('#ffb86a', 1.5, 4.5, 1.4);
  glow.position.set(0.45, 1, 0.75);
  tree.add(glow);

  tree.scale.setScalar(TREE_SIZE);

  const angle = new Vector3();
  const velocity = new Vector3();
  const color = new Color();
  return {
    object: tree,
    toys,
    chains,
    /** Днём гірлянда ледзь падсвечвае пакой, увечары фарбуе яго. */
    setGlow: (next: number) => (level = next),
    /** Якая доля гірляндаў яшчэ свеціць, 0..1. */
    get lit() {
      return lit;
    },
    /** Штурхнуць ёлку: яна пахіснецца і вернецца. */
    push: (x: number, z: number) => velocity.add(new Vector3(z, 0, -x)),
    update: (dt: number, time: number) => {
      velocity.addScaledVector(angle, -60 * dt).multiplyScalar(Math.exp(-dt * 2.4));
      angle.addScaledVector(velocity, dt).clampLength(0, 0.16);
      swaying.rotation.set(angle.x, 0, angle.z);
      const mood = (time / 5) % MOODS.length;
      const from = Math.floor(mood);
      glow.color.lerpColors(MOODS[from], MOODS[(from + 1) % MOODS.length], Math.min(1, (mood - from) * 2.5));
      for (const string of strings) {
        if (string.cutAt !== null) string.dark += dt;
        for (let k = 0; k < string.count; k++) {
          const i = string.first + k;
          const shine = shineOf(string, k, time);
          if (shine === 0) bulbs.setColorAt(i, DEAD_BULB);
          else bulbs.setColorAt(i, color.copy(LIGHT_COLORS[i % LIGHT_COLORS.length]).lerp(glow.color, 0.45).multiplyScalar(shine * (1.1 + 1.5 * (0.5 + 0.5 * Math.sin(time * 1.8 + i * 1.9)))));
        }
      }
      const share = strings.filter(({cutAt, dark}) => cutAt === null || dark < 0.5).length / strings.length;
      lit += (share - lit) * (1 - Math.exp(-dt * 9));
      glow.intensity = level * lit;
      bulbs.instanceColor!.needsUpdate = true;
    },
  };
};
