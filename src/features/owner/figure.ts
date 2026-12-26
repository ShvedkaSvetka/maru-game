import {Bone, BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, Matrix4, Mesh, MeshToonMaterial, Quaternion, Skeleton, SkinnedMesh, SphereGeometry, TorusGeometry, Uint16BufferAttribute, Vector3} from 'three';
import type {Object3D} from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {skinWeights} from '../../shared/skin-weights';
import {capsule, ellipsoid, smoothMin, surfaceNet} from '../../shared/surface-net';
import type {Bounds, Sdf} from '../../shared/surface-net';
import {POT} from '../apartment';
import {toon} from '../art-style';
import type {Expression} from './face';
import {createHead, createWalkingHat} from './head';
import type {Person} from './head';

type Side = 'L' | 'R';
type BoneName = 'hips' | 'spine' | 'chest' | 'neck' | 'head' | `${'arm' | 'fore' | 'hand' | 'thigh' | 'shin' | 'foot'}${Side}`;
type Triple = [number, number, number];

/** Рост каля 1,66 м. L — яе левы бок, x > 0, твар глядзіць уздоўж z. */
const BONES = {
  hips: {at: [0, 0.93, 0]},
  spine: {at: [0, 1.04, 0], parent: 'hips'},
  chest: {at: [0, 1.2, 0], parent: 'spine'},
  neck: {at: [0, 1.4, -0.012], parent: 'chest'},
  head: {at: [0, 1.485, 0], parent: 'neck'},
  ...Object.fromEntries((['L', 'R'] as const).flatMap((side) => {
    const s = side === 'L' ? 1 : -1;
    return [
      [`arm${side}`, {at: [s * 0.15, 1.338, -0.008], parent: 'chest'}],
      [`fore${side}`, {at: [s * 0.217, 1.085, -0.012], parent: `arm${side}`}],
      [`hand${side}`, {at: [s * 0.238, 0.862, 0.012], parent: `fore${side}`}],
      [`thigh${side}`, {at: [s * 0.082, 0.89, 0], parent: 'hips'}],
      [`shin${side}`, {at: [s * 0.088, 0.485, 0.006], parent: `thigh${side}`}],
      [`foot${side}`, {at: [s * 0.09, 0.075, -0.012], parent: `shin${side}`}],
    ];
  })),
} as Record<BoneName, {at: Triple; parent?: BoneName}>;
const NAMES = Object.keys(BONES) as BoneName[];

type Limb = {bone: BoneName; a: Triple; b: Triple; ra: number; rb: number; k: number};
/** Частка цела з абодвух бакоў адразу. */
const both = (create: (side: Side, s: 1 | -1) => Limb[]) => [...create('L', 1), ...create('R', -1)];
const blend = (limbs: readonly Limb[]): Sdf => (x, y, z) => limbs.reduce((d, l) => smoothMin(d, capsule(x, y, z, l.a, l.b, l.ra, l.rb), l.k), 1);

/** Стан пад кашуляй: плечы, грудзі, талія, клубы. */
const SHIRT: Limb[] = [
  {bone: 'chest', a: [-0.086, 1.318, -0.012], b: [0.086, 1.318, -0.012], ra: 0.07, rb: 0.07, k: 0.05},
  {bone: 'chest', a: [-0.056, 1.225, 0.024], b: [0.056, 1.225, 0.024], ra: 0.09, rb: 0.09, k: 0.05},
  {bone: 'spine', a: [-0.046, 1.08, 0.004], b: [0.046, 1.08, 0.004], ra: 0.092, rb: 0.092, k: 0.06},
  {bone: 'hips', a: [-0.062, 0.93, -0.004], b: [0.062, 0.93, -0.004], ra: 0.108, rb: 0.108, k: 0.06},
  {bone: 'hips', a: [-0.068, 0.83, -0.004], b: [0.068, 0.83, -0.004], ra: 0.112, rb: 0.112, k: 0.06},
];
/** Рукавы закасаныя вышэй за локаць; з целам яны зрастаюцца толькі каля пляча. */
const SLEEVES = both((side, s): Limb[] => [
  {bone: `arm${side}`, a: [s * 0.15, 1.338, -0.01], b: [s * 0.212, 1.115, -0.014], ra: 0.052, rb: 0.047, k: 0.012},
  {bone: `fore${side}`, a: [s * 0.218, 1.085, -0.014], b: [s * 0.223, 1.035, -0.008], ra: 0.047, rb: 0.05, k: 0.02},
]);
const TROUSERS: Limb[] = [
  {bone: 'hips', a: [-0.06, 0.925, -0.004], b: [0.06, 0.925, -0.004], ra: 0.1, rb: 0.1, k: 0.05},
  ...both((side, s): Limb[] => [
    {bone: `thigh${side}`, a: [s * 0.078, 0.86, 0], b: [s * 0.086, 0.5, 0.006], ra: 0.084, rb: 0.063, k: 0.02},
    {bone: `shin${side}`, a: [s * 0.086, 0.485, 0.006], b: [s * 0.09, 0.09, -0.01], ra: 0.063, rb: 0.06, k: 0.03},
  ]),
];
const NECK: Limb[] = [
  {bone: 'neck', a: [0, 1.375, -0.014], b: [0, 1.5, 0.002], ra: 0.046, rb: 0.041, k: 0.03},
  {bone: 'chest', a: [-0.05, 1.315, -0.004], b: [0.05, 1.315, -0.004], ra: 0.066, rb: 0.066, k: 0.035},
];
const handLimbs = (side: Side, s: 1 | -1): Limb[] => {
  const finger = (x: number, z: number, length: number, r: number): Limb[] => [
    {bone: `hand${side}`, a: [x, 0.792, z], b: [x - s * 0.002, 0.792 - length * 0.55, z + 0.007], ra: r, rb: r * 0.94, k: 0.006},
    {bone: `hand${side}`, a: [x - s * 0.002, 0.792 - length * 0.55, z + 0.007], b: [x - s * 0.011, 0.792 - length, z + 0.012], ra: r * 0.94, rb: r * 0.76, k: 0.004},
  ];
  const x = s * 0.24;
  return [
    {bone: `fore${side}`, a: [s * 0.2235, 1.012, -0.005], b: [s * 0.237, 0.875, 0.01], ra: 0.033, rb: 0.0245, k: 0.02},
    {bone: `hand${side}`, a: [x, 0.85, 0.004], b: [x, 0.802, 0.002], ra: 0.021, rb: 0.018, k: 0.02},
    {bone: `hand${side}`, a: [x, 0.85, 0.022], b: [x, 0.802, 0.032], ra: 0.02, rb: 0.017, k: 0.02},
    ...finger(x, -0.012, 0.055, 0.0078), ...finger(x, 0.006, 0.07, 0.0085), ...finger(x, 0.0235, 0.074, 0.0087), ...finger(x, 0.041, 0.066, 0.0084),
    {bone: `hand${side}`, a: [x - s * 0.006, 0.838, 0.036], b: [x - s * 0.014, 0.79, 0.058], ra: 0.0115, rb: 0.0085, k: 0.012},
  ];
};

/** Форма частак цела аднолькавая ў хазяйкі і кур'ера, таму лічыцца адзін раз. */
type Part = 'shirt' | 'legs' | 'neck' | 'hands';
const createPart = (part: Part, sdf: Sdf, limbs: readonly Limb[], bounds: Bounds, step: number, softness = 0.02) => {
  const mesh = surfaceNet(sdf, bounds, step);
  const {index, weight} = skinWeights(mesh.positions, limbs, NAMES, softness);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(mesh.positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(mesh.normals, 3));
  geometry.setAttribute('skinIndex', new Uint16BufferAttribute(index, 4));
  geometry.setAttribute('skinWeight', new Float32BufferAttribute(weight, 4));
  geometry.setIndex(mesh.indices);
  return {part, geometry};
};

const SKIN = '#f0c9ae';
const NAVY = '#2c3757';
// складкі тканіны: каля локцяў, на таліі і пад каленямі
const folds = (y: number, x: number, z: number, depth: number) => Math.sin(y * 62 + x * 31 + Math.sin(z * 24) * 1.4) * depth;
const [torso, sleeves, throat] = [SHIRT, SLEEVES, NECK].map(blend);
/** Кашуля без разрэзу: па ёй кладзецца каўнер. */
const cloth: Sdf = (x, y, z) => {
  // рукаў пераходзіць у плячо мякка, а ніжэй застаецца асобна ад боку
  const d = smoothMin(torso(x, y, z), sleeves(x, y, z), 0.006 + 0.05 * Math.min(1, Math.max(0, (y - 1.24) / 0.08)));
  return d + folds(y, x, z, 0.0016) * (Math.abs(x) > 0.15 || y < 1.12 ? 1.5 : 0.5);
};
const shirt: Sdf = (x, y, z) => {
  // V-падобны каўнер: разрэз спераду і адтуліна вакол шыі
  const hole = Math.max(cloth(x, y, z), -capsule(x, y, z, [0, 1.385, -0.012], [0, 1.6, 0.004], 0.05, 0.056));
  const notch = Math.max(Math.abs(x) - (y - 1.268) * 0.4, -z + 0.01);
  // ніз кашулі роўны, па баках карацейшы
  return Math.max(hole, -notch, 0.79 + Math.abs(x) * 0.28 - y);
};

const createParts = () => {
  const trousers = blend(TROUSERS);
  // пад кашуляй скура ляжыць глыбей за тканіну, каб нідзе не вылазіла
  const neck: Sdf = (x, y, z) => Math.max(throat(x, y, z), cloth(x, y, z) + (z < 0.02 && y < 1.4 ? 0.022 : 0.007) - Math.max(0, y - 1.31) ** 2 * 6);
  const legs: Sdf = (x, y, z) => Math.max(trousers(x, y, z) + folds(y * 0.7, x, z, 0.0013) * (y < 0.6 ? 1.6 : 0.6), 0.085 - y, y - 0.97);
  const hands = ([['L', 1], ['R', -1]] as const).map(([side, s]) => {
    const limbs = handLimbs(side, s);
    return createPart('hands', blend(limbs), limbs, {min: [s > 0 ? 0.17 : -0.29, 0.69, -0.065], max: [s > 0 ? 0.29 : -0.17, 1.115, 0.09]}, 0.0052, 0.012);
  });
  return [
    createPart('shirt', shirt, [...SHIRT, ...SLEEVES], {min: [-0.3, 0.76, -0.17], max: [0.3, 1.45, 0.17]}, 0.0098),
    createPart('legs', legs, TROUSERS, {min: [-0.21, 0.04, -0.14], max: [0.21, 0.99, 0.14]}, 0.0115, 0.03),
    createPart('neck', neck, NECK, {min: [-0.14, 1.23, -0.11], max: [0.14, 1.53, 0.09]}, 0.009),
    ...hands,
  ];
};

let parts: ReturnType<typeof createParts> | null = null;
type Outfit = Record<Part, string> & {shoe: string; sock: string; person: Person};
const OUTFITS: Record<Person, Outfit> = {
  owner: {person: 'owner', shirt: NAVY, legs: '#d6bd9c', neck: SKIN, hands: SKIN, shoe: '#b5505a', sock: '#efe6da'},
  // зімовая куртка, цёмныя штаны і рукавіцы
  courier: {person: 'courier', shirt: '#d9793f', legs: '#3d4459', neck: SKIN, hands: '#454b60', shoe: '#4b3a36', sock: '#3d4459'},
  santa: {person: 'santa', shirt: '#c8323e', legs: '#a92f3c', neck: SKIN, hands: '#f6f0e8', shoe: '#3b3036', sock: '#f6f0e8'},
};
const createLayers = (outfit: Outfit) => {
  parts ??= createParts();
  return parts.map(({part, geometry}) => {
    const layer = new SkinnedMesh(geometry, toon(outfit[part]));
    layer.frustumCulled = false;
    return layer;
  });
};
/** Шалік вакол шыі, маланка на куртцы і тэрмасумка за спінай. У Дзеда Мароза — белае футра, пояс і мех. */
const createGear = (isSanta: boolean) => {
  const gear = new Group();
  const wool = toon(isSanta ? '#f6f0e8' : '#e8d9b8');
  for (const [y, reach] of [[1.4, 0.066], [1.437, 0.06]] as const) {
    const loop = new Mesh(new TorusGeometry(reach, 0.031, 12, 30), wool);
    loop.rotation.x = Math.PI / 2 + 0.12;
    loop.position.set(0, y, -0.002);
    gear.add(loop);
  }
  const block = (w: number, h: number, d: number, x: number, y: number, z: number, color: string) => {
    const mesh = new Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(0.02, w / 2.2, d / 2.2)), toon(color));
    mesh.position.set(x, y, z);
    gear.add(mesh);
  };
  /** Паласа спераду, якая кладзецца на куртку. */
  const band = (x: number, from: number, to: number, width: number, thick: number, color: string) => {
    const [columns, positions, indices] = [16, [] as number[], [] as number[]];
    for (let i = 0; i <= columns; i++) {
      const y = from + ((to - from) * i) / columns;
      for (const s of [-1, 1]) {
        let z = 0;
        while (z < 0.2 && cloth(x + (s * width) / 2, y, z) < thick) z += 0.001;
        positions.push(x + (s * width) / 2, y, z);
      }
      if (i < columns) indices.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const geometry = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    gear.add(new Mesh(geometry, toon(color, {side: DoubleSide})));
  };
  if (isSanta) {
    band(0, 0.84, 1.38, 0.05, 0.016, '#f6f0e8');
    band(0, 0.985, 1.035, 0.3, 0.013, '#3b3036');
    band(0, 0.98, 1.04, 0.06, 0.022, '#e0b04e');
    const sack = new Mesh(new SphereGeometry(1, 24, 18), toon('#8f5b3c'));
    sack.scale.set(0.2, 0.25, 0.15);
    sack.position.set(-0.03, 1.13, -0.205);
    const knot = new Mesh(new TorusGeometry(0.045, 0.016, 10, 20), toon('#e0b04e'));
    knot.rotation.x = Math.PI / 2;
    knot.position.set(-0.03, 1.36, -0.19);
    const neck = new Mesh(new SphereGeometry(1, 16, 12), toon('#8f5b3c'));
    neck.scale.set(0.06, 0.06, 0.05);
    neck.position.set(-0.03, 1.4, -0.19);
    gear.add(sack, knot, neck);
    return gear;
  }
  band(0.045, 1.2, 1.4, 0.055, 0.014, '#e8d9b8');
  band(0, 0.84, 1.36, 0.012, 0.005, '#f3dfb4');
  block(0.4, 0.42, 0.26, 0, 1.16, -0.25, '#3f7f78');
  block(0.41, 0.05, 0.27, 0, 1.24, -0.25, '#f3dfb4');
  for (const s of [-1, 1]) band(s * 0.095, 1.12, 1.375, 0.034, 0.007, '#3f7f78');
  return gear;
};
/** Скрынка з кормам: на ёй намаляваная лапка. */
export const createParcel = () => {
  const parcel = new Group();
  const card = new Mesh(new RoundedBoxGeometry(0.3, 0.2, 0.22, 2, 0.01), toon('#c99a66'));
  const tape = new Mesh(new RoundedBoxGeometry(0.05, 0.204, 0.224, 1, 0.004), toon('#ead7b0'));
  tape.position.x = 0.09;
  parcel.add(card, tape);
  for (const [x, y, r] of [[-0.05, -0.015, 0.026], [-0.085, 0.02, 0.012], [-0.062, 0.036, 0.012], [-0.036, 0.036, 0.012], [-0.014, 0.02, 0.012]]) {
    const pad = new Mesh(new SphereGeometry(r, 12, 8), toon('#6b4630'));
    pad.scale.z = 0.12;
    pad.position.set(x, y, 0.111);
    parcel.add(pad);
  }
  return parcel;
};

/** Каўнер адкладваецца ад шыі на кашулю, спераду два вострыя краі. Яшчэ планка і гузікі. */
const createCollar = () => {
  const collar = new Group();
  const [columns, rows] = [44, 6];
  const opening = 0.42;
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= columns; i++) {
    const angle = opening + (i / columns) * (Math.PI * 2 - opening * 2);
    const front = Math.min(angle, Math.PI * 2 - angle) - opening;
    const [dx, dz] = [Math.sin(angle), Math.cos(angle)];
    const [top, low] = [1.424 - 0.02 * Math.exp(-((front / 0.7) ** 2)), 1.37 + 0.01 * dx * dx - 0.085 * Math.exp(-((front / 0.3) ** 2))];
    for (let j = 0; j <= rows; j++) {
      const t = j / rows;
      const y = top + (low - top) * t;
      // не бліжэй за тканіну кашулі і шыю
      let reach = 0.052 + t * 0.018;
      while (reach < 0.16 && (cloth(dx * reach, y, dz * reach - 0.01) < 0.004 + t * 0.003 || throat(dx * reach, y, dz * reach - 0.01) < 0.004)) reach += 0.002;
      positions.push(dx * reach, y, dz * reach - 0.01);
      if (i === columns || j === rows) continue;
      const at = i * (rows + 1) + j;
      indices.push(at, at + 1, at + rows + 1, at + 1, at + rows + 2, at + rows + 1);
    }
  }
  const geometry = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  collar.add(new Mesh(geometry, toon('#36436a', {side: DoubleSide})));
  const pearl = toon('#e9e4da');
  for (const y of [1.24, 1.16, 1.08, 1, 0.92]) {
    let z = 0.08;
    while (cloth(0, y, z) < 0.0005) z += 0.001;
    const button = new Mesh(new SphereGeometry(0.0056, 10, 8), pearl);
    button.scale.z = 0.5;
    button.position.set(0, y, z);
    collar.add(button);
  }
  return collar;
};

const createSlipper = (s: number, {shoe, sock}: Outfit) => {
  const slipper = new Group();
  const shape: Sdf = (x, y, z) => Math.max(smoothMin(ellipsoid(x, y, z, [0, 0.036, 0.075], [0.05, 0.043, 0.085]), ellipsoid(x, y, z, [0, 0.03, -0.045], [0.041, 0.036, 0.062]), 0.05), 0.012 - y);
  const net = surfaceNet(shape, {min: [-0.07, 0, -0.13], max: [0.07, 0.1, 0.18]}, 0.0075);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(net.positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(net.normals, 3));
  geometry.setIndex(net.indices);
  const sole = new Mesh(new CylinderGeometry(0.052, 0.05, 0.014, 26), toon('#efe3d2'));
  sole.scale.z = 2.65;
  sole.position.set(0, 0.008, 0.018);
  const ankle = new Mesh(new CylinderGeometry(0.034, 0.036, 0.1, 18), toon(sock));
  ankle.position.set(0, 0.085, -0.04);
  slipper.add(new Mesh(geometry, toon(shoe)), sole, ankle);
  slipper.rotation.y = s * 0.12;
  return slipper;
};

const createBrush = () => {
  const brush = new Group();
  const pad = new Mesh(new CylinderGeometry(0.032, 0.03, 0.016, 20), toon('#c9875a'));
  pad.scale.z = 1.5;
  const bristles = new Mesh(new CylinderGeometry(0.026, 0.028, 0.016, 20), toon('#f3ede4'));
  bristles.scale.z = 1.5;
  bristles.position.y = -0.015;
  const handle = new Mesh(new CylinderGeometry(0.009, 0.011, 0.1, 10), toon('#c9875a'));
  handle.rotation.x = Math.PI / 2;
  handle.position.z = -0.085;
  brush.add(pad, bristles, handle);
  // шчацінне глядзіць туды ж, куды далонь, ручка — да запясця
  brush.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(new Vector3(0, 0, 1), new Vector3(-1, 0, 0), new Vector3(0, -1, 0)));
  return brush;
};
const createSpoon = () => {
  const spoon = new Group();
  const steel = toon('#cfd4dc');
  const stem = new Mesh(new CylinderGeometry(0.0035, 0.003, 0.13, 8), steel);
  const scoop = new Mesh(new SphereGeometry(0.016, 14, 8), steel);
  scoop.scale.set(0.8, 1.3, 0.35);
  stem.position.y = -0.045;
  scoop.position.y = -0.12;
  spoon.add(stem, scoop);
  return spoon;
};
const createBowl = () => {
  const bowl = new Group();
  const side = new Mesh(new CylinderGeometry(0.085, 0.045, 0.05, 28), toon('#7fa6a0'));
  side.position.y = 0.025;
  const soup = new Mesh(new CylinderGeometry(0.076, 0.076, 0.004, 28), toon('#d98b45'));
  soup.position.y = 0.0495;
  // уха: залаты булён, морква і зеляніна
  const fishSoup = new Group();
  const broth = new Mesh(new CylinderGeometry(0.076, 0.076, 0.005, 28), toon('#eebd5c'));
  fishSoup.add(broth);
  for (const [color, x, z] of [['#f08a35', 0.03, 0.02], ['#5f9a4a', -0.02, 0.035], ['#fff0c4', -0.035, -0.02], ['#5f9a4a', 0.02, -0.035], ['#f08a35', -0.005, -0.005]] as const) {
    const bit = new Mesh(new CylinderGeometry(0.01, 0.01, 0.008, 12), toon(color));
    bit.position.set(x, 0, z);
    fishSoup.add(bit);
  }
  fishSoup.position.y = 0.0495;
  bowl.add(side, soup, fishSoup);
  bowl.position.set(BOWL.x, BOWL.y, BOWL.z);
  bowl.visible = false;
  const setFishSoup = (isFish: boolean) => {
    fishSoup.visible = isFish;
    soup.visible = !isFish;
  };
  setFishSoup(false);
  return {bowl, setFishSoup};
};

export type Posture = 'stand' | 'carry' | 'busy' | 'cross' | 'pet' | 'tv' | 'meal' | 'work' | 'cook';
/** Паварот вакол x: адмоўны падымае канечнасць наперад. */
const POSTURES: Record<Posture, Partial<Record<BoneName, Triple>>> = {
  stand: {armL: [0.04, 0, 0.04], armR: [0.04, 0, -0.04], foreL: [-0.24, 0, 0], foreR: [-0.24, 0, 0]},
  // скрынка ў руках
  carry: {armL: [-0.5, 0, 0.06], armR: [-0.5, 0, -0.06], foreL: [-0.86, 0, -0.3], foreR: [-0.86, 0, 0.3]},
  // рукі над стальніцай ці сталом
  busy: {spine: [0.07, 0, 0], head: [0.12, 0, 0], armL: [-0.42, 0, 0.06], armR: [-0.42, 0, -0.06], foreL: [-1.12, 0, -0.42], foreR: [-1.12, 0, 0.42], handL: [0.25, 0, 0], handR: [0.25, 0, 0]},
  // нахіл і правую руку лічыць bendTo: яны залежаць ад таго, дзе кот
  pet: {armL: [-0.35, 0, 0.12], foreL: [-1.05, 0, -0.3]},
  // адкінулася на спінку канапы, рукі на каленях
  tv: {spine: [-0.16, 0, 0], chest: [-0.06, 0, 0], head: [0.16, 0, 0], armL: [-0.32, 0, 0.1], armR: [-0.32, 0, -0.1], foreL: [-0.95, 0, -0.4], foreR: [-0.95, 0, 0.4]},
  // за кампутарам: рукі на клавіятуры
  work: {spine: [0.06, 0, 0], head: [0.04, 0, 0]},
  // мяшае ў каструлі правай рукой, левая на стальніцы
  cook: {spine: [0.1, 0, 0], head: [0.14, 0, 0], armL: [-0.42, 0, 0.1], foreL: [-1, 0, -0.35], handL: [0.2, 0, 0]},
  meal: {spine: [0.08, 0, 0], head: [0.1, 0, 0], armL: [-0.3, 0, 0.12], foreL: [-1.15, 0, -0.5]},
  // рукі ў бокі: так яна глядзіць на шкоду
  cross: {armL: [0.3, 0, 0.5], armR: [0.3, 0, -0.5], foreL: [-0.62, 0, -1.3], foreR: [-0.62, 0, 1.3], handL: [0, 0, 0.6], handR: [0, 0, -0.6]},
};

type Spot = {x: number; y: number; z: number};
export type Stroke = {from: Spot; to: Spot};
const DOWN = new Vector3(0, -1, 0);
const WRIST = 0.75;
const lengthOf = (a: BoneName, b: BoneName) => new Vector3(...BONES[a].at).distanceTo(new Vector3(...BONES[b].at));
const [THIGH, SHIN, ARM, FOREARM] = [lengthOf('thighL', 'shinL'), lengthOf('shinL', 'footL'), lengthOf('armR', 'foreR'), lengthOf('foreR', 'handR')];
/** Вышыня клубоў, калі яна сядзіць на канапе ці крэсле. */
const SEAT_HIPS = 0.575;
/** Міска стаіць на стале толькі падчас абеду. */
const BOWL = {x: 0.79, y: 0.755, z: 0.76} as const;
/** Вугал трохвугольніка насупраць стараны c. */
const corner = (a: number, b: number, c: number) => Math.acos(Math.min(1, Math.max(-1, (a * a + b * b - c * c) / (2 * a * b))));
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export type PersonFigure = {
  root: Group;
  head: Object3D;
  setPosture: (posture: Posture) => void;
  setExpression: (expression: Expression) => void;
  /** Куды павярнуць галаву адносна цела. */
  setLook: (yaw: number, pitch: number) => void;
  /** Гладзіць ад галавы да хваста, пункты ў каардынатах сцэны. null — выпрастацца. */
  setPet: (stroke: Stroke | null, hand?: Side) => void;
  /** 0 — стаіць, 1 — сядзіць. */
  setSeat: (seat: number) => void;
  /** Апранута для вуліцы: паліто, шапка, шалік і боты. */
  setOutdoor: (isOutdoor: boolean) => void;
  /** Шчотка ў руцэ. */
  setBrush: (hasBrush: boolean) => void;
  /** Скрынка з кормам у руках. */
  setParcel: (hasParcel: boolean) => void;
  /** Міска з лыжкай; міска стаіць у каардынатах сцэны. */
  bowl: Group;
  /** У місцы ўха, а не звычайны суп. */
  setFishSoup: (isFish: boolean) => void;
  /** Правая далонь: у ёй яна нясе рыбку. */
  palm: Object3D;
  /** speed — метраў за секунду. */
  update: (dt: number, speed: number) => void;
};

const createFigure = (outfit: Outfit): PersonFigure => {
  const isOwner = outfit.person === 'owner';
  const root = new Group();
  const bones = new Map<BoneName, Bone>();
  for (const name of NAMES) {
    const {at, parent} = BONES[name];
    const bone = new Bone();
    const from = parent ? BONES[parent].at : [0, 0, 0];
    bone.position.set(at[0] - from[0], at[1] - from[1], at[2] - from[2]);
    (parent ? bones.get(parent)! : root).add(bone);
    bones.set(name, bone);
  }
  root.updateMatrixWorld(true);
  const skeleton = new Skeleton(NAMES.map((name) => bones.get(name)!));
  for (const layer of createLayers(outfit)) {
    root.add(layer);
    layer.bind(skeleton);
  }
  /** Прадмет, зроблены ў каардынатах цела, едзе разам з косткай. */
  const attach = (name: BoneName, object: Object3D) => {
    const {at} = BONES[name];
    object.position.sub(new Vector3(...at));
    bones.get(name)!.add(object);
  };
  attach('chest', isOwner ? createCollar() : createGear(outfit.person === 'santa'));
  for (const [side, s] of [['L', 1], ['R', -1]] as const) {
    const slipper = createSlipper(s, outfit);
    slipper.position.set(BONES[`foot${side}`].at[0], 0, 0.02);
    attach(`foot${side}`, slipper);
  }
  const {head, setFace} = createHead(outfit.person);
  head.scale.setScalar(1.05);
  head.position.set(0, 1.556, 0.022);
  attach('head', head);
  const warm: Object3D[] = [];
  if (isOwner) {
    const hat = createWalkingHat();
    head.add(hat);
    const scarf = new Group();
    for (const [y, reach] of [[1.386, 0.072], [1.42, 0.066]] as const) {
      const loop = new Mesh(new TorusGeometry(reach, 0.031, 12, 30), toon('#e9c46a'));
      loop.rotation.x = Math.PI / 2 + 0.12;
      loop.position.set(0, y, -0.002);
      scarf.add(loop);
    }
    const end = new Mesh(new RoundedBoxGeometry(0.075, 0.24, 0.022, 2, 0.01), toon('#e9c46a'));
    end.position.set(0.05, 1.27, 0.128);
    end.rotation.set(-0.12, 0, 0.08);
    scarf.add(end);
    attach('chest', scarf);
    warm.push(hat, scarf);
    for (const item of warm) item.visible = false;
  }
  /** Хатнія колеры адзення і тыя, што для вуліцы. */
  const COAT = {[outfit.shirt]: '#5d7f73', [outfit.shoe]: '#6b4636'};
  const dyed: {material: MeshToonMaterial; home: string}[] = [];
  root.traverse((o) => {
    if (!(o instanceof Mesh) || !(o.material instanceof MeshToonMaterial) || warm.some((item) => item === o.parent)) return;
    const home = Object.keys(COAT).find((color) => o.material.color.equals(new Color(color)));
    if (home) dyed.push({material: o.material, home});
  });
  let isOutdoor = false;
  root.traverse((o) => {
    if (o instanceof Mesh) o.castShadow = o.receiveShadow = true;
  });

  const parcel = createParcel();
  parcel.visible = false;
  parcel.position.set(0, 1.02, 0.31);
  attach('chest', parcel);
  const brush = createBrush();
  const spoon = createSpoon();
  const ladle = createSpoon();
  ladle.scale.setScalar(1.6);
  for (const prop of [brush, spoon, ladle]) {
    prop.visible = false;
    prop.position.set(0.012, -0.075, 0.022);
    bones.get('handR')!.add(prop);
  }
  // пальцы ляжаць на спінцы шчоткі
  brush.position.set(0.027, -0.1, 0.012);
  const {bowl, setFishSoup} = createBowl();
  let posture: Posture = 'stand';
  let expression: Expression = 'calm';
  const look = {yaw: 0, pitch: 0};
  const eased = {yaw: 0, pitch: 0, walk: 0};
  const current = new Map(NAMES.map((name) => [name, new Vector3()]));
  const goal = new Vector3();
  let phase = 0;
  let time = 0;

  const stroke = {from: new Vector3(), to: new Vector3()};
  let hand: Side = 'R';
  let seat = 0;
  let isPetting = false;
  let bent = 0;
  const palm = new Vector3();
  const elbow = new Vector3();
  const shoulder = new Vector3();
  const rest = new Vector3();
  const solved = new Quaternion();
  /** Павярнуць костку так, каб наступная за ёй глядзела на пункт у каардынатах фігуры. */
  const pointBone = (name: BoneName, next: BoneName, at: Vector3, amount: number) => {
    const bone = bones.get(name)!;
    bone.parent!.updateWorldMatrix(true, false);
    root.localToWorld(at);
    bone.parent!.worldToLocal(at).sub(bone.position).normalize();
    bone.quaternion.slerp(solved.setFromUnitVectors(rest.copy(bones.get(next)!.position).normalize(), at), amount);
  };
  const [along, inward, across] = [new Vector3(), new Vector3(), new Vector3()];
  const [grip, wrist] = [new Quaternion(), new Quaternion()];
  const basis = new Matrix4();
  /** Далонню ўніз, пальцамі ў бок fingers. Рука круціцца ад локця, а не адным запясцем, як у жывога чалавека. */
  const layPalm = (side: Side, fingers: Vector3, amount: number) => {
    const s = side === 'L' ? 1 : -1;
    along.copy(fingers).normalize();
    // запясце не ломіцца: далонь адхіляецца ад перадплечча не больш чым на WRIST
    root.worldToLocal(bones.get(`hand${side}`)!.getWorldPosition(across)).sub(root.worldToLocal(bones.get(`fore${side}`)!.getWorldPosition(inward))).normalize();
    const bend = along.angleTo(across);
    if (bend > WRIST) along.lerp(across, (bend - WRIST) / bend).normalize();
    inward.copy(DOWN).addScaledVector(along, -DOWN.dot(along)).normalize();
    // у спакойнай руцэ пальцы ўніз, далонь да цела, вялікі палец наперад
    across.crossVectors(along, inward).multiplyScalar(-s);
    basis.makeBasis(inward.multiplyScalar(-s), along.negate(), across);
    const [fore, hand] = [bones.get(`fore${side}`)!, bones.get(`hand${side}`)!];
    grip.setFromRotationMatrix(basis).premultiply(root.getWorldQuaternion(solved));
    fore.updateWorldMatrix(true, false);
    wrist.copy(fore.getWorldQuaternion(solved).invert()).multiply(grip);
    // доля павароту вакол самога перадплечча
    const axis = rest.copy(hand.position).normalize();
    const twist = 2 * Math.atan2(wrist.x * axis.x + wrist.y * axis.y + wrist.z * axis.z, wrist.w);
    fore.quaternion.multiply(solved.setFromAxisAngle(axis, Math.atan2(Math.sin(twist), Math.cos(twist)) * 0.65 * amount));
    fore.updateWorldMatrix(true, false);
    wrist.copy(fore.getWorldQuaternion(solved).invert()).multiply(grip);
    hand.quaternion.slerp(wrist, amount);
  };
  /** Рука цягнецца запясцем да пункта (каардынаты фігуры), пальцы глядзяць у бок fingers. */
  const reachFor = (side: Side, at: Vector3, fingers: Vector3, amount: number, isFlat = true) => {
    root.updateMatrixWorld(true);
    root.worldToLocal(bones.get(`arm${side}`)!.getWorldPosition(shoulder));
    elbow.copy(at).sub(shoulder);
    const reach = Math.min(elbow.length(), (ARM + FOREARM) * 0.995);
    elbow.normalize();
    const angle = corner(ARM, reach, FOREARM);
    // локаць глядзіць уніз і назад, толькі крыху ўбок
    const out = rest.set(side === 'R' ? -0.55 : 0.55, -0.75, -0.6);
    out.addScaledVector(elbow, -out.dot(elbow)).normalize();
    elbow.multiplyScalar(Math.cos(angle)).addScaledVector(out, Math.sin(angle)).multiplyScalar(ARM).add(shoulder);
    pointBone(`arm${side}`, `fore${side}`, elbow, amount);
    pointBone(`fore${side}`, `hand${side}`, shoulder.copy(at), amount);
    if (isFlat) return layPalm(side, fingers, amount);
    const hand = bones.get(`hand${side}`)!;
    hand.parent!.updateWorldMatrix(true, false);
    shoulder.copy(fingers).transformDirection(root.matrixWorld).applyQuaternion(hand.parent!.getWorldQuaternion(solved).invert());
    hand.quaternion.slerp(solved.setFromUnitVectors(DOWN, shoulder.normalize()), amount * 0.9);
  };
  const fingers = new Vector3();
  /** Прысесці, нахіліцца і весці далонню па спіне ката. Калі сядзіць сама, рухаецца толькі рука. */
  const bendTo = () => {
    // уніз па спіне павольна, назад — над поўсцю
    const cycle = (time * 0.62) % 1;
    const along = cycle < 0.68 ? cycle / 0.68 : 1 - (cycle - 0.68) / 0.32;
    root.worldToLocal(palm.copy(stroke.from).lerp(shoulder.copy(stroke.to), along * along * (3 - 2 * along)));
    if (cycle > 0.68) palm.y += Math.sin(((cycle - 0.68) / 0.32) * Math.PI) * 0.07;
    const bend = bent * (1 - seat);
    const drop = clamp((0.75 - palm.y) * 0.8, 0, 0.34) * bend;
    const lean = clamp(0.25 + (1 - palm.y) * 1.45, 0.15, 1.2) * bend;
    bones.get('hips')!.position.y -= drop;
    bones.get('spine')!.rotation.x += lean * 0.6;
    bones.get('chest')!.rotation.x += lean * 0.4;
    // калені разведзеныя, каб кот змясціўся паміж імі
    const leg = THIGH + SHIN - drop;
    const [lift, fold] = drop > 0.001 ? [corner(THIGH, leg, SHIN), Math.PI - corner(THIGH, SHIN, leg)] : [0, 0];
    for (const [side, s] of [['L', 1], ['R', -1]] as const) {
      bones.get(`thigh${side}`)!.rotation.x -= lift;
      bones.get(`thigh${side}`)!.rotation.z += s * drop * 0.9;
      bones.get(`shin${side}`)!.rotation.x += fold;
      bones.get(`foot${side}`)!.rotation.x += lift - fold;
      bones.get(`foot${side}`)!.rotation.z -= s * drop * 0.9;
    }
    // на поўсці ляжыць сярэдзіна далоні або шчацінне, запясце ззаду і вышэй
    const isRight = hand === 'R';
    fingers.set(isRight ? 0.25 : -0.25, -0.42, 1).normalize();
    palm.addScaledVector(fingers, -0.09);
    palm.y += brush.visible ? 0.055 : 0.02;
    reachFor(hand, palm, fingers, bent);
    // другой рукой абапіраецца на калена
    if (lean < 0.3) return;
    const [spare, s] = isRight ? ['L', 1] as const : ['R', -1] as const;
    root.updateMatrixWorld(true);
    root.worldToLocal(bones.get(`shin${spare}`)!.getWorldPosition(palm)).lerp(root.worldToLocal(bones.get(`thigh${spare}`)!.getWorldPosition(shoulder)), 0.3);
    palm.y += 0.085;
    reachFor(spare, palm, fingers.set(-s * 0.35, -0.5, 1).normalize(), Math.min(1, (lean - 0.3) / 0.25) * bent);
  };
  const mouthAt = new Vector3();
  /** Лыжка: з міскі да рота і назад. */
  const eat = () => {
    const cycle = (time % 4.6) / 4.6;
    const raised = cycle < 0.25 ? 0 : cycle < 0.45 ? (cycle - 0.25) / 0.2 : cycle < 0.62 ? 1 : cycle < 0.85 ? 1 - (cycle - 0.62) / 0.23 : 0;
    const t = raised * raised * (3 - 2 * raised);
    root.updateMatrixWorld(true);
    root.worldToLocal(bones.get('head')!.getWorldPosition(mouthAt));
    // рот каля 0,02 м вышэй за аснову галавы, рука спыняецца перад ім
    mouthAt.add(shoulder.set(-0.09, -0.05, 0.19));
    root.worldToLocal(palm.set(BOWL.x, BOWL.y, BOWL.z)).add(shoulder.set(-0.09 + Math.sin(time * 5) * 0.012 * (1 - t), 0.13, -0.09));
    palm.lerp(mouthAt, t);
    reachFor('R', palm, fingers.set(0.75, -0.1 + t * 0.25, 0.65 - t * 0.5).normalize(), seat, false);
  };
  /** Апалонік ходзіць па крузе ў каструлі. */
  const stir = () => {
    root.updateMatrixWorld(true);
    fingers.set(0.05, -0.94, 0.34).normalize();
    // чарпак у супе, а рука на даўжыню апалоніка вышэй
    root.worldToLocal(palm.set(POT.x + Math.sin(time * 2.4) * 0.025, POT.y + 0.06, POT.z + 0.045 + Math.cos(time * 2.4) * 0.025)).addScaledVector(fingers, -0.28);
    reachFor('R', palm, fingers, 1, false);
  };
  /** Кісці над клавіятурай, пальцы перабіраюць клавішы; часам адна рука бярэ мышку. */
  const type = () => {
    const isResting = Math.sin(time * 0.5) > 0.75;
    for (const [side, s] of [['L', 1], ['R', -1]] as const) {
      const tap = isResting ? 0 : Math.max(0, Math.sin(time * 9 + (s > 0 ? 0 : 1.9))) * 0.012;
      reachFor(side, palm.set(s * 0.1 + Math.sin(time * 1.3 + s) * 0.012, 0.835 + tap, 0.36), fingers.set(-s * 0.12, -0.28 + tap * 6, 1).normalize(), seat);
    }
  };
  /** Калені і сцёгны, калі яна сядзіць. */
  const sit = () => {
    bones.get('hips')!.position.y -= (BONES.hips.at[1] - SEAT_HIPS) * seat;
    for (const [side, s] of [['L', 1], ['R', -1]] as const) {
      bones.get(`thigh${side}`)!.rotation.x -= 1.46 * seat;
      bones.get(`thigh${side}`)!.rotation.z += s * 0.06 * seat;
      bones.get(`shin${side}`)!.rotation.x += 1.42 * seat;
      bones.get(`foot${side}`)!.rotation.x += 0.04 * seat;
    }
  };

  const update = (dt: number, speed: number) => {
    time += dt;
    const ease = 1 - Math.exp(-dt * 7);
    eased.walk += (Math.min(1, speed / 0.9) - eased.walk) * ease;
    // крок каля 1,1 м на поўны цыкл
    phase += (dt * speed * Math.PI * 2) / 1.12;
    const {walk} = eased;
    for (const [name, bone] of bones) {
      const base = POSTURES[posture][name] ?? [0, 0, 0];
      const angles = current.get(name)!;
      angles.lerp(goal.set(...base), ease);
      bone.rotation.set(angles.x, angles.y, angles.z);
    }
    const turn = (name: BoneName, x: number, y = 0, z = 0) => {
      const {rotation} = bones.get(name)!;
      rotation.set(rotation.x + x, rotation.y + y, rotation.z + z);
    };
    for (const [side, offset, s] of [['L', 0, 1], ['R', Math.PI, -1]] as const) {
      const step = Math.sin(phase + offset);
      const lifted = Math.max(0, Math.cos(phase + offset));
      turn(`thigh${side}`, -step * 0.42 * walk - lifted * 0.16 * walk);
      turn(`shin${side}`, (lifted * 0.72 + 0.06) * walk);
      turn(`foot${side}`, (step * 0.24 - lifted * 0.24) * walk);
      turn(`arm${side}`, step * 0.34 * walk);
      turn(`fore${side}`, -0.16 * walk);
      if (posture === 'busy') {
        turn(`fore${side}`, Math.sin(time * 5.2 + offset) * 0.1, 0, Math.sin(time * 2.6 + offset) * 0.12 * s);
        turn(`hand${side}`, Math.sin(time * 5.2 + offset + 1) * 0.16);
      }
    }
    const breath = Math.sin(time * 1.5);
    turn('chest', breath * 0.008, -Math.sin(phase) * 0.09 * walk);
    turn('hips', 0, Math.sin(phase) * 0.07 * walk, (Math.sin(time * 0.45) * 0.012) * (1 - walk));
    bones.get('hips')!.position.y = BONES.hips.at[1] - (0.012 + Math.abs(Math.sin(phase)) * 0.016) * walk;
    eased.yaw += (look.yaw - eased.yaw) * ease;
    eased.pitch += (look.pitch - eased.pitch) * ease;
    turn('neck', eased.pitch * 0.4, eased.yaw * 0.4);
    turn('head', eased.pitch * 0.6 + breath * 0.006, eased.yaw * 0.6, Math.sin(time * 0.6) * 0.015);
    bent += ((isPetting ? 1 : 0) - bent) * (1 - Math.exp(-dt * 4));
    if (seat > 0) sit();
    // рукі ляжаць на сцёгнах, пакуль не занятыя
    if (posture === 'tv' || posture === 'meal') for (const [side, s] of [['L', 1], ['R', -1]] as const) if (posture === 'tv' || side === 'L') reachFor(side, palm.set(s * 0.115, 0.635, 0.26), fingers.set(-s * 0.25, -0.12, 1).normalize(), seat);
    if (posture === 'work') type();
    ladle.visible = posture === 'cook';
    if (ladle.visible) stir();
    if (bent > 0.005) bendTo();
    const isEating = posture === 'meal' && seat > 0.9;
    bowl.visible = spoon.visible = isEating;
    if (isEating) eat();
    setFace(expression, time % 3.9 < 0.13);
  };
  update(0, 0);
  return {
    root,
    setOutdoor: (next) => {
      if (next === isOutdoor) return;
      isOutdoor = next;
      for (const item of warm) item.visible = next;
      for (const {material, home} of dyed) material.color.set(next ? COAT[home] : home);
    }, head, update,
    setPosture: (next) => (posture = next),
    setExpression: (next) => (expression = next),
    setLook: (yaw, pitch) => Object.assign(look, {yaw, pitch}),
    setSeat: (next) => (seat = next * next * (3 - 2 * next)),
    setBrush: (hasBrush) => (brush.visible = hasBrush),
    setParcel: (hasParcel) => (parcel.visible = hasParcel),
    bowl, setFishSoup, palm: bones.get('handR')!,
    setPet: (next, side = 'R') => {
      hand = side;
      isPetting = next !== null;
      if (!next) return;
      stroke.from.copy(next.from);
      stroke.to.copy(next.to);
    },
  };
};
export const createOwnerFigure = () => createFigure(OUTFITS.owner);
export const createCourierFigure = () => createFigure(OUTFITS.courier);
export const createSantaFigure = () => createFigure(OUTFITS.santa);
