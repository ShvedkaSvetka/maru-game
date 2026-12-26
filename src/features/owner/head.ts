import {BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, SphereGeometry, TorusGeometry, Vector3} from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {capsule, ellipsoid, smoothMin, surfaceNet} from '../../shared/surface-net';
import type {Sdf} from '../../shared/surface-net';
import {toon} from '../art-style';
import {FACE, paintFace} from './face';
import type {Expression} from './face';

/** Галава: авал з мяккімі шчокамі. Нуль — сярэдзіна галавы, z — наперад. */
const skullSdf: Sdf = (px, y, z) => {
  const x = Math.abs(px);
  let d = ellipsoid(x, y, z, [0, 0.026, -0.014], [0.0745, 0.086, 0.092]);
  d = smoothMin(d, ellipsoid(x, y, z, [0, -0.032, 0.012], [0.0595, 0.064, 0.066]), 0.035);
  d = smoothMin(d, ellipsoid(x, y, z, [0.034, -0.026, 0.044], [0.028, 0.03, 0.028]), 0.03);
  d = smoothMin(d, ellipsoid(x, y, z, [0, -0.083, 0.05], [0.021, 0.014, 0.017]), 0.03);
  return d;
};
const headSdf: Sdf = (px, y, z) => {
  const x = Math.abs(px);
  let d = skullSdf(px, y, z);
  d = smoothMin(d, capsule(x, y, z, [0, 0.01, 0.0735], [0, -0.026, 0.0885], 0.0055, 0.0085), 0.02);
  d = smoothMin(d, ellipsoid(x, y, z, [0.0072, -0.0325, 0.081], [0.0062, 0.0052, 0.0075]), 0.007);
  d = smoothMin(d, ellipsoid(x, y, z, [0, -0.0585, 0.0725], [0.02, 0.0085, 0.0088]), 0.012);
  // вушы
  return smoothMin(d, ellipsoid(x, y, z, [0.078, -0.006, -0.008], [0.0065, 0.027, 0.0165]), 0.007);
};

const createSkin = () => {
  const mesh = surfaceNet(headSdf, {min: [-0.1, -0.12, -0.12], max: [0.1, 0.125, 0.115]}, 0.0042);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(mesh.positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(mesh.normals, 3));
  const uv: number[] = [];
  for (let i = 0; i < mesh.positions.length; i += 3) {
    const [x, y, z] = mesh.positions.slice(i, i + 3);
    // патыліца бярэ чысты колер скуры з краю малюнка
    uv.push(z > 0.02 ? x / FACE.width + 0.5 : 0.01, (y - FACE.bottom) / FACE.height);
  }
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setIndex(mesh.indices);
  return geometry;
};

const CENTER = new Vector3(0, 0.022, -0.012);
/** Пункт на скуры галавы ў гэтым кірунку. */
const onScalp = (direction: Vector3, lift: number) => {
  let reach = 0.06;
  for (let i = 0; i < 24; i++) reach -= skullSdf(CENTER.x + direction.x * reach, CENTER.y + direction.y * reach, CENTER.z + direction.z * reach);
  return CENTER.clone().addScaledVector(direction, reach + lift);
};
/** azimuth: 0 — твар, дадатны — да яе левага вуха; elevation — угору ад сярэдзіны галавы, у градусах. */
const toward = (azimuth: number, elevation: number) => {
  const [a, e] = [(azimuth * Math.PI) / 180, (elevation * Math.PI) / 180];
  return new Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
};

type Lock = {from: Vector3; to: Vector3; width: number; lift: number; flick: number; color: string};
/** Пасма: плоская стужка з завостраным канцом, якая ляжыць на галаве. */
const createLock = ({from, to, width, lift, flick, color}: Lock) => {
  const [steps, sides] = [14, 6];
  const angle = from.angleTo(to);
  const spine = Array.from({length: steps + 1}, (_, i) => {
    const t = i / steps;
    const direction = from.clone().multiplyScalar(Math.sin((1 - t) * angle)).addScaledVector(to, Math.sin(t * angle)).normalize();
    return {point: onScalp(direction, lift * Math.sin(Math.min(1, t * 1.25 + 0.12) * Math.PI) + 0.004 + flick * t ** 4), direction};
  });
  const positions: number[] = [];
  const indices: number[] = [];
  spine.forEach(({point, direction}, i) => {
    const t = i / steps;
    const along = spine[Math.min(steps, i + 1)].point.clone().sub(spine[Math.max(0, i - 1)].point).normalize();
    const across = new Vector3().crossVectors(along, direction).normalize();
    const out = new Vector3().crossVectors(across, along).normalize();
    const half = width * (0.55 + 0.45 * Math.sin(Math.min(1, t * 1.5) * Math.PI * 0.5)) * Math.max(0, 1 - t ** 2.6) ** 0.7;
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const p = point.clone().addScaledVector(across, Math.cos(a) * half).addScaledVector(out, Math.sin(a) * half * 0.5);
      positions.push(p.x, p.y, p.z);
      if (i === steps) continue;
      const [here, next] = [i * sides + k, i * sides + ((k + 1) % sides)];
      indices.push(here, here + sides, next, next, here + sides, next + sides);
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  // ля каранёў пасма цямнейшая
  const [root, tip] = [new Color('#b8976a'), new Color(color)];
  geometry.setAttribute('color', new Float32BufferAttribute(Array.from({length: positions.length / 3}, (_, i) => root.clone().lerp(tip, Math.min(1, 0.25 + (Math.floor(i / sides) / steps) * 1.4)).toArray()).flat(), 3));
  return geometry;
};

const GOLD = ['#dcc39b', '#e3cda9', '#e9d6b5'];
/** Кароткая светлая стрыжка: чубок на бок, адкрытыя вушы, коратка на патыліцы. */
const createHair = () => {
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const spread = (size: number) => (random() - 0.5) * size;
  const locks: Lock[] = [];
  const crown = (azimuth: number) => toward(165 + azimuth * 0.12, 74).lerp(toward(azimuth, 84), 0.45).normalize();
  // патыліца і бакі ў тры слаі, верхні карацейшы
  for (const [layer, share] of [[0, 1], [1, 0.74], [2, 0.5]] as const) {
    const count = 40 - layer * 6;
    for (let i = 0; i < count; i++) {
      const azimuth = 52 + (i / (count - 1)) * 256;
      const side = Math.abs(azimuth - 180);
      // спераду вуха — кароткі віск, над вухам — выраз, ззаду — да шыі
      const low = side > 112 ? -6 : side > 96 ? 4 : side > 74 ? 12 : side > 60 ? -26 : -42;
      const tip = 78 - (78 - low) * share;
      locks.push({from: crown(azimuth), to: toward(azimuth + spread(7), tip + spread(6)), width: 0.0092 + random() * 0.003, lift: 0.009 + layer * 0.007, flick: random() * 0.003, color: GOLD[Math.floor(random() * 3)]});
    }
  }
  // чубок: ад прабору злева, праз лоб, да правага віска; ніжнія пасмы даўжэйшыя
  for (const [reach, lift] of [[0, 0.012], [6, 0.018], [15, 0.024], [30, 0.027]])
    for (let i = 0; i < 24; i++) {
      const t = i / 23;
      const from = toward(78 - t * 30 + spread(6), 48 + t * 34);
      // злева лоб адкрыты, справа чубок спускаецца амаль да брыва
      const to = toward(12 - t * 98 + spread(7), 34 - Math.sin(t * Math.PI * 0.5) * 24 + reach + spread(6));
      locks.push({from, to, width: 0.0095 + random() * 0.004, lift, flick: random() * 0.005, color: GOLD[(i * 2 + Math.floor(random() * 2)) % 3]});
    }
  const hair = new Mesh(mergeGeometries(locks.map(createLock)), toon('#ffffff', {vertexColors: true}));
  return [createHairBase('#d3b88c'), hair];
};
const createShell = (sdf: Sdf, color: string, bottom = -0.085, wide = 1) => {
  const net = surfaceNet(sdf, {min: [-0.115 * wide, bottom, -0.14 * wide], max: [0.115 * wide, 0.15 * wide, 0.12 * wide]}, 0.006);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(net.positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(net.normals, 3));
  geometry.setIndex(net.indices);
  return new Mesh(geometry, toon(color));
};
/** Аснова валасоў, каб паміж пасмамі не прасвечвала скура. */
const createHairBase = (color: string) => createShell((x, y, z) => {
  const line = z > 0 ? 0.078 - Math.abs(x) * 0.45 : z > -0.03 ? 0.035 : -0.055 + (z + 0.09) * 0.5;
  return Math.max(skullSdf(x, y, z) - 0.0045, line - y);
}, color);
/** Вязаная шапка з пампонам і цёмныя валасы з-пад яе. */
const createBeanie = () => {
  const edge = (z: number) => 0.045 + z * 0.12;
  const pompom = new Mesh(new SphereGeometry(0.03, 18, 14), toon('#f3dfb4'));
  pompom.position.set(0, 0.146, -0.02);
  return [
    createHairBase('#3b2b29'),
    createShell((x, y, z) => Math.max(skullSdf(x, y, z) - 0.0135 - Math.max(0, y - 0.08) * 0.16, edge(z) - y), '#3f7f78'),
    createShell((x, y, z) => Math.max(skullSdf(x, y, z) - 0.0195 - Math.sin(Math.atan2(x, z) * 34) * 0.0012, edge(z) - 0.006 - y, y - edge(z) - 0.032), '#f3dfb4'),
    pompom,
  ];
};

/** Шапка хазяйкі для шпацыру: шырокая, каб схаваць валасы. */
export const createWalkingHat = () => {
  const hat = new Group();
  const edge = (z: number) => 0.052 + z * 0.3;
  const pompom = new Mesh(new SphereGeometry(0.033, 18, 14), toon('#f6e7cf'));
  pompom.position.set(0, 0.168, -0.02);
  hat.add(
    createShell((x, y, z) => Math.max(skullSdf(x, y, z) - 0.03 - Math.max(0, y - 0.06) * 0.12, edge(z) - y), '#c9505c', -0.085, 1.5),
    createShell((x, y, z) => Math.max(skullSdf(x, y, z) - 0.037 - Math.sin(Math.atan2(x, z) * 34) * 0.0014, edge(z) - 0.008 - y, y - edge(z) - 0.036), '#f6e7cf', -0.085, 1.5),
    pompom,
  );
  return hat;
};
/** Чырвоная шапка з белым футрам і барада Дзеда Мароза. */
const createSantaHat = () => {
  const edge = (z: number) => 0.045 + z * 0.12;
  const hat = '#c8323e';
  const fur = '#f6f0e8';
  const tail = new Mesh(new TorusGeometry(0.075, 0.034, 14, 20, Math.PI * 0.62), toon(hat));
  tail.position.set(0.055, 0.115, -0.03);
  tail.rotation.set(0, 0.35, 0.15);
  tail.scale.set(1, 0.9, 0.9);
  const pompom = new Mesh(new SphereGeometry(0.03, 18, 14), toon(fur));
  pompom.position.set(0.128, 0.105, -0.045);
  const beard: Sdf = (px, y, z) => {
    const x = Math.abs(px);
    const curls = Math.sin(px * 150) * Math.sin(y * 130) * 0.0016;
    const long = smoothMin(ellipsoid(x, y, z, [0, -0.095, 0.062], [0.056, 0.062, 0.034]), ellipsoid(x, y, z, [0.05, -0.055, 0.03], [0.026, 0.05, 0.03]), 0.03);
    // рот застаецца адкрыты
    return Math.max(long + curls, 0.012 - Math.hypot(x * 0.55, y + 0.058) + Math.max(0, 0.07 - z));
  };
  return [
    createHairBase('#f1ece4'),
    createShell((x, y, z) => Math.max(skullSdf(x, y, z) - 0.015 - Math.max(0, y - 0.08) * 0.3, edge(z) - y), hat),
    createShell((x, y, z) => Math.max(skullSdf(x, y, z) - 0.024 - Math.sin(Math.atan2(x, z) * 21) * Math.sin(y * 160) * 0.002, edge(z) - 0.008 - y, y - edge(z) - 0.034), fur),
    createShell(beard, fur, -0.18), tail, pompom,
  ];
};

export type Person = 'owner' | 'courier' | 'santa';
/** Галава хазяйкі, кур'ера ці Дзеда Мароза. Твар мяняецца маляванымі карцінкамі. */
export const createHead = (person: Person) => {
  const head = new Group();
  const faces = new Map<string, ReturnType<typeof paintFace>>();
  const faceOf = (expression: Expression, isBlinking: boolean) => {
    const key = `${expression}${isBlinking}`;
    const known = faces.get(key) ?? paintFace(expression, isBlinking);
    faces.set(key, known);
    return known;
  };
  for (const expression of ['calm', 'wary', 'angry'] as const) for (const isBlinking of [false, true]) faceOf(expression, isBlinking);
  const material = toon('#ffffff', {map: faceOf('calm', false)});
  head.add(new Mesh(createSkin(), material), ...{owner: createHair, courier: createBeanie, santa: createSantaHat}[person]());
  const gold = toon('#d9a441');
  for (const s of person === 'owner' ? [-1, 1] : []) {
    const at = [s * 0.0815, -0.033, -0.005] as const;
    const ring = new Mesh(new TorusGeometry(0.0062, 0.0014, 6, 16), gold);
    ring.position.set(at[0], at[1] - 0.006, at[2]);
    ring.rotation.y = Math.PI / 2 - s * 0.4;
    const stud = new Mesh(new SphereGeometry(0.0021, 8, 6), gold);
    stud.position.set(...at);
    head.add(ring, stud);
  }
  return {head, setFace: (expression: Expression, isBlinking: boolean) => (material.map = faceOf(expression, isBlinking))};
};
