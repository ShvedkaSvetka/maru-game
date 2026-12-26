import {
  Bone, BufferGeometry, CatmullRomCurve3, DoubleSide, Float32BufferAttribute, Group,
  CanvasTexture, Mesh, MeshBasicMaterial, Object3D, Quaternion, Skeleton, SkinnedMesh, SphereGeometry, Sprite, SpriteMaterial, TubeGeometry, Uint16BufferAttribute, Vector2, Vector3,
} from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {skinWeights} from '../../../shared/skin-weights';
import {capsule, ellipsoid, smoothMin, surfaceNet} from '../../../shared/surface-net';
import type {NetMesh, Sdf} from '../../../shared/surface-net';
import {NO_INK_LAYER, toon} from '../render/toon';
import type {CatName} from './coats';
import {createFurMeshes, growFur} from './fur';
import {createEye, eyeCenter, EYES, furOnFace, lidRadius, NOSE, surfaceZ} from './face';
import type {FaceUniforms, Mood} from './face';
import {BONES, lower, POSES, raise, TAIL} from './poses';
import type {BoneName, PoseName} from './poses';

/** Маштаб мадэлі: да вушэй каля 43 см, як у жывой коткі. Разам з ім мяняюцца CAT_RADIUS, HEAD, BODY_HEIGHT і SHOTS камеры. */
const SIZE = 0.85;

type Limb = {bone: BoneName; a: number[]; b: number[]; ra: number; rb: number; k: number};

const SHAPE = {
  marusia: {trunk: 0.074, leg: 0.026, tail: [0.018, 0.024, 0.016], fur: 1.15, head: 0.87},
  timka: {trunk: 0.086, leg: 0.031, tail: [0.024, 0.022, 0.015], fur: 0.58, head: 0.94},
} as const;

const createLimbs = (cat: CatName): Limb[] => {
  const {trunk, leg, tail} = SHAPE[cat];
  const limbs: Limb[] = [
    {bone: 'hips', a: [0, 0.205, -0.15], b: [0, 0.2, -0.03], ra: trunk, rb: trunk * 0.97, k: 0.06},
    {bone: 'chest', a: [0, 0.2, -0.03], b: [0, 0.212, 0.1], ra: trunk * 0.97, rb: trunk * 0.96, k: 0.06},
    {bone: 'chest', a: [0, 0.24, 0.12], b: [0, 0.3, 0.17], ra: trunk * 0.72, rb: trunk * 0.62, k: 0.06},
  ];
  if (cat === 'marusia') limbs.push({bone: 'chest', a: [0, 0.225, 0.155], b: [0, 0.165, 0.15], ra: 0.068, rb: 0.045, k: 0.05});
  for (const s of [-1, 1] as const) {
    const side = s < 0 ? 'L' : 'R';
    const x = s * 0.055;
    limbs.push(
      {bone: `front${side}Up`, a: [x, 0.18, 0.12], b: [x, 0.095, 0.115], ra: leg * 1.25, rb: leg, k: 0.03},
      {bone: `front${side}Low`, a: [x, 0.095, 0.115], b: [x, 0.03, 0.12], ra: leg, rb: leg * 0.88, k: 0.02},
      {bone: `front${side}Low`, a: [x, 0.026, 0.125], b: [x, 0.025, 0.145], ra: leg * 0.92, rb: leg * 0.84, k: 0.02},
      {bone: `hind${side}Up`, a: [x * 1.08, 0.18, -0.16], b: [x * 1.15, 0.1, -0.17], ra: leg * 2.25, rb: leg * 1.35, k: 0.045},
      {bone: `hind${side}Low`, a: [x * 1.15, 0.1, -0.175], b: [x * 1.15, 0.03, -0.185], ra: leg * 1.1, rb: leg * 0.86, k: 0.02},
      {bone: `hind${side}Low`, a: [x * 1.15, 0.026, -0.18], b: [x * 1.15, 0.025, -0.15], ra: leg * 0.92, rb: leg * 0.84, k: 0.02},
    );
  }
  TAIL.forEach((bone, i) => {
    const r = (t: number) => (t < 0.5 ? tail[0] + (tail[1] - tail[0]) * t * 2 : tail[1] + (tail[2] - tail[1]) * (t - 0.5) * 2);
    limbs.push({bone, a: [0, 0.24, -0.225 - i * 0.05], b: [0, 0.24, -0.275 - i * 0.05], ra: r(i / 5), rb: r((i + 1) / 5), k: 0.02});
  });
  return limbs.map((l) => ({...l, a: [l.a[0], raise(l.a[1]), l.a[2]], b: [l.b[0], raise(l.b[1]), l.b[2]]}));
};

const createHeadSdf = (cat: CatName) => {
  const wide = cat === 'timka';
  const skull: Sdf = (px, y, z) => {
    const x = Math.abs(px);
    let d = ellipsoid(x, y, z, [0, 0.004, -0.002], wide ? [0.09, 0.079, 0.079] : [0.08, 0.073, 0.079]);
    d = smoothMin(d, ellipsoid(x, y, z, [0.045, -0.026, 0.014], wide ? [0.05, 0.046, 0.052] : [0.044, 0.036, 0.044]), 0.03);
    // пераноссе, дзве падушачкі пад вусамі, падбароддзе
    d = smoothMin(d, capsule(x, y, z, [0, 0.014, 0.066], [0, -0.026, wide ? 0.077 : 0.083], 0.014, 0.0105), 0.022);
    d = smoothMin(d, ellipsoid(x, y, z, [0.0115, -0.0425, wide ? 0.073 : 0.078], wide ? [0.0185, 0.0135, 0.019] : [0.0175, 0.0145, 0.021]), 0.012);
    d = smoothMin(d, ellipsoid(x, y, z, [0, -0.0585, wide ? 0.066 : 0.07], [0.0155, 0.0105, 0.018]), 0.007);
    return smoothMin(d, ellipsoid(x, y, z, [0, NOSE.y, wide ? 0.0868 : 0.0925], [0.0098, 0.0072, 0.0082]), 0.004);
  };
  const center = eyeCenter(cat, skull);
  const [ex, ey, ez] = center;
  const sdf: Sdf = (x, y, z) => smoothMin(skull(x, y, z), Math.hypot(Math.abs(x) - ex, y - ey, z - ez) - lidRadius(cat), 0.007);
  return {sdf, center};
};

const toGeometry = (mesh: NetMesh, coat: number[], {flows, lengths}: ReturnType<typeof growFur>) => {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(mesh.positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(mesh.normals, 3));
  geometry.setAttribute('aCoat', new Float32BufferAttribute(coat, 3));
  geometry.setAttribute('aFlow', new Float32BufferAttribute(flows, 3));
  geometry.setAttribute('aLength', new Float32BufferAttribute(lengths, 1));
  geometry.setIndex(mesh.indices);
  return geometry;
};

const createBody = (cat: CatName, bones: Map<BoneName, Bone>) => {
  const limbs = createLimbs(cat);
  const names = [...bones.keys()];
  const sdf: Sdf = (x, y, z) => limbs.reduce((d, l) => smoothMin(d, capsule(x, y, z, l.a, l.b, l.ra, l.rb), l.k), 1);
  const mesh = surfaceNet(sdf, {min: [-0.18, -0.02, -0.6], max: [0.18, 0.45, 0.27]}, 0.0085);

  const {index: skinIndex, weight: skinWeight} = skinWeights(mesh.positions, limbs, names, 0.011);

  // афарбоўка размечана да падаўжэння лап
  const coat = mesh.positions.map((value, i) => (i % 3 === 1 ? lower(value) : value));
  const {fur} = SHAPE[cat];
  const ramp = (from: number, to: number, x: number) => Math.min(1, Math.max(0, (x - from) / (to - from)));
  const growth = growFur(mesh.positions, mesh.normals, (p, n) => {
    const y = lower(p.y);
    const leg = 1 - ramp(0.12, 0.17, y);
    const tail = ramp(-0.23, -0.27, p.z) * ramp(0.15, 0.18, y);
    const front = ramp(0.1, 0.15, p.z) * (1 - leg);
    const flow = new Vector3(0, -0.5 * (1 - Math.max(0, n.y)), -1).lerp(new Vector3(p.x * 2, -1, 0.05), Math.max(leg * (1 - tail), front));
    // кароткая на лапах, доўгая на грудцы, баках і хвасце
    const length = 0.021 + front * 0.014 + tail * 0.012 - leg * (1 - tail) * 0.013 - (1 - ramp(0.03, 0.06, y)) * 0.004;
    // пад падбароддзем карацей, каб грудка не хавала рот
    const throat = front * ramp(0.225, 0.265, y);
    return {flow, length: length * fur * (1 - throat * 0.62)};
  });

  const geometry = toGeometry(mesh, coat, growth);
  geometry.setAttribute('skinIndex', new Uint16BufferAttribute(skinIndex, 4));
  geometry.setAttribute('skinWeight', new Float32BufferAttribute(skinWeight, 4));
  return createFurMeshes(cat, 'body', geometry);
};

/** Вушка — выгнуты лісток; fold загінае яго ўперад, як у складзенавухіх катоў. */
const createEarGeometry = (width: number, height: number, fold: number, start = 0.22) => {
  const [columns, rows] = [14, 16];
  const positions: number[] = [];
  const indices: number[] = [];
  let [y, z] = [0, 0];
  for (let j = 0; j <= rows; j++) {
    const v = j / rows;
    const angle = fold * Math.min(1, Math.max(0, (v - start) / 0.4));
    if (j) {
      y += (Math.cos(angle) * height) / rows;
      z += (Math.sin(angle) * height) / rows;
    }
    const half = width * Math.pow(1 - v, fold > 1 ? 0.5 : 0.7) * (1 + 0.25 * Math.sin(v * Math.PI));
    for (let i = 0; i <= columns; i++) {
      const u = (i / columns) * 2 - 1;
      const cup = -(1 - u * u) * width * 0.75 * (1 - v * 0.8);
      positions.push(u * half, y - cup * Math.sin(angle), z + cup * Math.cos(angle));
      if (i < columns && j < rows) {
        const at = j * (columns + 1) + i;
        indices.push(at, at + 1, at + columns + 2, at, at + columns + 2, at + columns + 1);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
};

/** Пухнатае вушка: звонку поўсць, унутры ружовая скура са светлымі валаскамі. */
const createEar = (cat: CatName, side: -1 | 1, face: FaceUniforms) => {
  const ear = new Group();
  const folded = cat === 'timka';
  const shape = folded ? createEarGeometry(0.031, 0.046, 2.5, 0) : createEarGeometry(0.039, 0.079, 0.12);
  if (folded) {
    ear.position.set(side * 0.056, 0.051, 0.0);
    ear.rotation.set(0.15, side * 0.3, side * -0.72);
  } else {
    ear.position.set(side * 0.049, 0.043, 0.004);
    ear.rotation.set(-0.08, side * 0.35, side * -0.3);
  }
  ear.updateMatrix();
  const points = shape.getAttribute('position');
  const normals = shape.getAttribute('normal');
  const columns = 15;
  const count = points.count;
  const data = {position: [] as number[], normal: [] as number[], aCoat: [] as number[], aFlow: [] as number[], aLength: [] as number[], aSkin: [] as number[]};
  const p = new Vector3();
  const n = new Vector3();
  for (const inner of [true, false])
    for (let i = 0; i < count; i++) {
      p.fromBufferAttribute(points, i);
      n.fromBufferAttribute(normals, i).multiplyScalar(inner ? 1 : -1);
      const u = Math.abs(((i % columns) / (columns - 1)) * 2 - 1);
      const v = Math.floor(i / columns) / 16;
      const rim = Math.max(u, v * 0.96);
      const skin = inner && !folded ? Math.max(0, 1 - Math.max(0, rim - 0.55) / 0.4) : 0;
      data.position.push(p.x, p.y, p.z);
      data.normal.push(n.x, n.y, n.z);
      const flow = new Vector3(Math.sign(p.x) * u * 0.5, 1, folded ? v * 2 : 0);
      flow.addScaledVector(n, -flow.dot(n)).normalize();
      data.aFlow.push(flow.x, flow.y, flow.z);
      data.aLength.push((inner ? 0.007 * Math.max(0, rim - 0.6) * 2.5 : 0.0075) * Math.min(1, (1 - v) * 5) * (folded ? 0.8 : 1));
      data.aSkin.push(skin);
      p.applyMatrix4(ear.matrix);
      // афарбоўка патыліцы, а не твару
      // адмоўная глыбіня — пазнака вушка для афарбоўкі, rim — блізкасць да краю
      data.aCoat.push(p.x, p.y, -0.3 - rim * 0.1);
    }
  const geometry = new BufferGeometry();
  for (const [name, values] of Object.entries(data)) geometry.setAttribute(name, new Float32BufferAttribute(values, values.length === count * 2 ? 1 : 3));
  const index = [...shape.getIndex()!.array];
  geometry.setIndex([...index, ...index.map((_, i) => count + index[i - (i % 3) + (2 - (i % 3))])]);
  ear.add(...createFurMeshes(cat, 'head', geometry, face, 6));
  if (!folded) {
    const hairs: number[] = [];
    for (let i = 0; i < 34; i++) {
      const t = i / 33;
      const x = side * (-0.03 + t * 0.05);
      const lean = side * (0.004 + ((i * 5) % 7) * 0.0022);
      const top = 0.022 + ((i * 7) % 9) * 0.0036;
      const depth = 0.001 + ((i * 3) % 4) * 0.0016;
      hairs.push(x - 0.0009, 0.002, depth - 0.006, x + 0.0009, 0.002, depth - 0.006, x + lean, top, depth + 0.004);
    }
    const tuft = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(hairs, 3));
    tuft.computeVertexNormals();
    const inside = new Mesh(tuft, toon('#eadccd', {side: DoubleSide}));
    inside.layers.set(NO_INK_LAYER);
    ear.add(inside);
  }
  return ear;
};

const createHead = (cat: CatName) => {
  const head = new Group();
  const {sdf, center} = createHeadSdf(cat);
  const mesh = surfaceNet(sdf, {min: [-0.12, -0.1, -0.11], max: [0.12, 0.11, 0.13]}, 0.0042);
  const coat = [...mesh.positions];
  const {fur} = SHAPE[cat];
  const growth = growFur(mesh.positions, mesh.normals, (p) => {
    const ax = Math.abs(p.x);
    const front = Math.min(1, Math.max(0, (p.z - 0.01) / 0.04));
    const cheek = Math.min(1, Math.max(0, (ax - 0.04) / 0.03)) * (p.y < 0.02 ? 1 : 0.3);
    const flow = new Vector3(p.x * 9, (p.y + 0.03) * 7, -0.4).add(new Vector3(0, -cheek * 0.9, -cheek * 0.5));
    return {flow, length: (0.0062 + (1 - front) * 0.0095 + cheek * (cat === 'marusia' ? 0.024 : 0.013)) * furOnFace(cat, p.x, p.y, p.z) * fur};
  });
  const face: FaceUniforms = {uLid: {value: 1}, uSmile: {value: 0}};
  const skull = createFurMeshes(cat, 'head', toGeometry(mesh, coat, growth), face);
  const eyes = ([-1, 1] as const).map((side) => createEye(cat, side, center, face));

  // цёмнае нутро, каб праз куткі вачэй не свяціўся фон
  const core = new Mesh(new SphereGeometry(1, 24, 16), new MeshBasicMaterial({color: '#1a1112'}));
  core.scale.set(0.068, 0.05, center[2] + 0.004);
  core.layers.set(NO_INK_LAYER);

  const whiskers: TubeGeometry[] = [];
  const addWhisker = (points: Vector3[]) => {
    const curve = new CatmullRomCurve3(points);
    const [steps, sides] = [12, 3];
    const tube = new TubeGeometry(curve, steps, 0.00042, sides);
    const position = tube.getAttribute('position');
    const p = new Vector3();
    for (let i = 0; i < position.count; i++) {
      const t = Math.floor(i / (sides + 1)) / steps;
      p.fromBufferAttribute(position, i).lerp(curve.getPointAt(t), t * 0.75);
      position.setXYZ(i, p.x, p.y, p.z);
    }
    whiskers.push(tube);
  };
  const droop = cat === 'timka' ? 0.028 : 0.006;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const [x, y] = [0.017 + (i % 3) * 0.0042, -0.037 - i * 0.0021];
      const reach = 0.1 + ((i * 5) % 4) * 0.014;
      addWhisker([
        new Vector3(s * x, y, surfaceZ(sdf, x, y) - 0.001),
        new Vector3(s * (x + reach * 0.5), y + 0.014 - i * 0.0062, 0.095),
        new Vector3(s * (x + reach), y + 0.012 - i * 0.0155 - droop, 0.058),
      ]);
    }
    // доўгія валаскі над вачыма
    for (const [dx, up] of [[0, 0.062], [0.006, 0.048]]) {
      const [x, y] = [EYES[cat].x - 0.006 + dx, EYES[cat].y + 0.024];
      addWhisker([new Vector3(s * x, y, surfaceZ(sdf, x, y)), new Vector3(s * (x + 0.006), y + up * 0.55, 0.092), new Vector3(s * (x + 0.024), y + up, 0.08)]);
    }
  }

  const whiskerMesh = new Mesh(mergeGeometries(whiskers), new MeshBasicMaterial({color: '#f3ead9'}));
  whiskerMesh.layers.set(NO_INK_LAYER);

  const mouth = new Object3D();
  mouth.position.set(0, NOSE.mouth, surfaceZ(sdf, 0, NOSE.mouth) + 0.004);
  head.add(mouth);

  const ears = [createEar(cat, -1, face), createEar(cat, 1, face)];
  head.add(core, ...skull, ...eyes.map(({eye}) => eye), whiskerMesh, ...ears);
  head.scale.setScalar(SHAPE[cat].head);
  const goal = new Vector2();
  /** Павекі рухаюцца плаўна, позірк час ад часу пераскоквае. */
  const updateFace = (mood: Mood, dt: number, time: number) => {
    face.uLid.value += ((mood === 'open' ? 1 : mood === 'angry' ? 0.72 : 0) - face.uLid.value) * (1 - Math.exp(-dt * 28));
    face.uSmile.value += ((mood === 'happy' ? 1 : 0) - face.uSmile.value) * (1 - Math.exp(-dt * 12));
    const glance = Math.floor(time / 1.9);
    goal.set(Math.sin(glance * 12.9) * 0.13, Math.sin(glance * 7.3) * 0.06);
    for (const {gaze} of eyes) gaze.lerp(goal, 1 - Math.exp(-dt * 22));
  };
  return {head, ears, mouth, updateFace};
};

/** Літары «Z», якія ўзлятаюць над сонным катом. */
const createSnore = () => {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d')!;
  g.font = '700 96px "Avenir Next", system-ui, sans-serif';
  g.textAlign = 'center';
  g.lineWidth = 14;
  g.lineJoin = 'round';
  g.strokeStyle = '#4a3850';
  g.fillStyle = '#fff3e2';
  g.strokeText('z', 64, 88);
  g.fillText('z', 64, 88);
  const map = new CanvasTexture(canvas);
  const letters = [0, 1, 2].map(() => new Sprite(new SpriteMaterial({map, transparent: true, opacity: 0, depthWrite: false})));
  const snore = new Group();
  snore.add(...letters);
  snore.traverse((o) => o.layers.set(NO_INK_LAYER));
  return {
    snore,
    updateSnore: (time: number, asleep: boolean) => {
      snore.visible = asleep;
      letters.forEach((letter, i) => {
        const t = (time * 0.35 + i / 3) % 1;
        letter.position.set(0.05 + Math.sin(t * 5 + i) * 0.03, 0.3 + t * 0.35, 0);
        letter.scale.setScalar(0.08 + t * 0.1);
        letter.material.opacity = Math.sin(t * Math.PI);
      });
    },
  };
};

const MEOW_TIME = 1;
const SWIPE_TIME = 0.5;
/** Праз колькі секунд пасля замаху лапа дакранаецца да рэчы. */
export const SWIPE_CONTACT = 0.2;
/** Даўжыня пярэдняй лапы і наколькі яна выцягваецца, калі кот цягнецца да рэчы. */
const LEG = 0.23;
const STRETCH = 1.75;
const LUNGE = 0.14;
/** Наколькі збоку пачынаецца замах. */
const SWEEP = 0.17;
type Spot = {x: number; y: number; z: number};

export type CatModel = {
  root: Group;
  /** Сярэдзіна галавы: каля яе стаіць камера. */
  head: Object3D;
  /** Кот паварочвае галаву туды, куды глядзіць гулец. */
  setLook: (yaw: number, pitch: number) => void;
  /** Здалёк хапае паловы слаёў поўсці. */
  setClose: (isClose: boolean) => void;
  setPose: (pose: PoseName) => void;
  /** Махнуць лапай па рэчы. at — дзе яна зараз; null — махнуць у паветры. */
  swipe: (paw: 'left' | 'right', at: Spot | null) => void;
  /** Злы кот прыціскае вушы, прыжмурваецца і пушыць хвост. */
  setAngry: (isAngry: boolean) => void;
  /** Ката гладзяць: ён жмурыцца, падстаўляе галаву і дрыжыць ад мурчання. */
  setPetted: (isPetted: boolean) => void;
  /** Пашча: у ёй вісіць хустка. */
  mouth: Object3D;
  /** Жаваць тое, што ў гэтым месцы: да высокага кот устае на заднія лапы. null — не жуе. */
  setChew: (at: Spot | null) => void;
  /** Задраць морду, пакуль гучыць «мяў». */
  meow: () => void;
  /** speed — доля найбольшай хуткасці, 0..1 */
  update: (dt: number, speed: number) => void;
};

export const createCatModel = (cat: CatName): CatModel => {
  const root = new Group();
  const rig = new Group();
  root.add(rig);
  root.scale.setScalar(SIZE);

  const bones = new Map<BoneName, Bone>();
  for (const [name, {at, parent}] of Object.entries(BONES) as [BoneName, (typeof BONES)[BoneName]][]) {
    const bone = new Bone();
    const origin = parent ? BONES[parent].at : [0, 0, 0];
    bone.position.set(at[0] - origin[0], raise(at[1]) - raise(origin[1]), at[2] - origin[2]);
    (parent ? bones.get(parent)! : rig).add(bone);
    bones.set(name, bone);
  }
  const body = createBody(cat, bones);
  rig.add(...body);
  rig.updateMatrixWorld(true);
  root.updateMatrixWorld(true);
  const skeleton = new Skeleton([...bones.values()]);
  for (const layer of body) if (layer instanceof SkinnedMesh) layer.bind(skeleton);

  const {head, ears, mouth, updateFace} = createHead(cat);
  head.position.set(...headOffset(cat));
  bones.get('head')!.add(head);
  root.traverse((o) => {
    if (o instanceof Mesh && o.layers.isEnabled(0)) o.castShadow = o.receiveShadow = true;
  });

  const {snore, updateSnore} = createSnore();
  root.add(snore);
  let swiping = 0;
  let swipe: {paw: 'left' | 'right'; at: Spot | null} = {paw: 'right', at: null};
  let isAngry = false;
  let fury = 0;
  let isPetted = false;
  let bliss = 0;
  const earTilt = ears.map((ear) => ear.rotation.x);
  let meowing = 0;
  const chewAt = new Vector3();
  let isChewing = false;
  let chewing = 0;

  const look = {yaw: 0, pitch: 0};
  let pose: PoseName = 'stand';
  let phase = Math.random() * 6;
  let time = Math.random() * 10;
  const hips = bones.get('hips')!;
  const current = {y: hips.position.y, angles: new Map<BoneName, Vector3>()};
  for (const name of bones.keys()) current.angles.set(name, new Vector3());
  const goal = new Vector3();

  const aim = new Vector3();
  const turned = new Quaternion();
  const DOWNWARD = new Vector3(0, -1, 0);
  /** Лапа выцягваецца да самой рэчы і праводзіць праз яе дугу: пачынае са свайго боку, заканчвае на другім. */
  const reachOut = (t: number) => {
    const raised = Math.min(1, Math.sin(t * Math.PI) * 1.7);
    // левая лапа ката — з боку дадатнага x мадэлі
    const [side, name] = swipe.paw === 'left' ? [1, 'frontR'] as const : [-1, 'frontL'] as const;
    const [up, low] = [bones.get(`${name}Up`)!, bones.get(`${name}Low`)!];
    if (swipe.at) root.worldToLocal(aim.copy(swipe.at));
    else aim.set(side * 0.03, 0.34, 0.5);
    const isHigh = Math.min(1, Math.max(0, (aim.y - 0.3) / 0.3));
    aim.x += side * SWEEP * Math.min(1, Math.max(-1, 1 - (t * SWIPE_TIME) / SWIPE_CONTACT));
    bones.get('chest')!.rotation.x -= (0.12 + 0.35 * isHigh) * raised;
    bones.get('head')!.rotation.x += (0.12 + 0.2 * isHigh) * raised;
    const flat = Math.hypot(aim.x, aim.z - 0.12);
    rig.position.z = Math.min(LUNGE, Math.max(0, Math.hypot(flat, aim.y - 0.25) - LEG * STRETCH)) * raised;
    up.parent!.updateWorldMatrix(true, false);
    root.localToWorld(aim);
    up.parent!.worldToLocal(aim).sub(up.position);
    const stretch = Math.min(STRETCH, Math.max(1, aim.length() / LEG));
    up.quaternion.slerp(turned.setFromUnitVectors(DOWNWARD, aim.normalize()), raised);
    up.scale.y = 1 + (stretch - 1) * raised;
    low.rotation.x *= 1 - raised;
  };

  const hold = new Vector3();
  const pivot = new Vector3();
  /** Пашча дацягваецца да лямпачкі: спачатку ўсім целам на заднія лапы, рэшту дабірае зрух. */
  const gnaw = () => {
    const back = bones.get('hips')!;
    rig.updateWorldMatrix(true, true);
    mouth.getWorldPosition(hold);
    back.getWorldPosition(pivot);
    const [ahead, up] = [Math.hypot(hold.x - pivot.x, hold.z - pivot.z), hold.y - pivot.y];
    const lift = Math.min(1, Math.max(-1, (chewAt.y - pivot.y) / Math.hypot(ahead, up)));
    const rear = Math.min(1.05, Math.max(0, Math.asin(lift) - Math.atan2(up, ahead))) * chewing;
    back.rotation.x -= rear;
    for (const side of ['L', 'R'] as const) {
      bones.get(`hind${side}Up`)!.rotation.x += rear;
      bones.get(`front${side}Up`)!.rotation.x -= rear * 0.75;
      bones.get(`front${side}Low`)!.rotation.x += rear * 0.8;
    }
    const skull = bones.get('head')!;
    skull.rotation.x += rear * 0.55 + Math.sin(time * 23) * 0.07 * chewing;
    skull.rotation.z += Math.sin(time * 11.5) * 0.13 * chewing;
    rig.updateWorldMatrix(true, true);
    mouth.getWorldPosition(hold);
    root.worldToLocal(hold);
    root.worldToLocal(pivot.copy(chewAt));
    rig.position.y = Math.min(0.05, Math.max(-0.05, pivot.y - hold.y)) * chewing;
    rig.position.z = Math.min(0.24, Math.max(-0.12, pivot.z - hold.z)) * chewing;
  };

  const update = (dt: number, speed: number) => {
    time += dt;
    phase += dt * (4 + speed * 14) * (speed > 0.02 ? 1 : 0);
    const target = POSES[pose];
    const ease = 1 - Math.exp(-dt * 9);
    const walk = pose === 'stand' ? speed : 0;
    current.y += (target.y - current.y) * ease;
    hips.position.y = current.y + Math.abs(Math.sin(phase)) * 0.008 * walk;

    for (const [name, bone] of bones) {
      const base = target.angles[name] ?? [0, 0, 0];
      goal.set(base[0], base[1], base[2]);
      const tail = TAIL.indexOf(name as (typeof TAIL)[number]);
      if (tail >= 0) {
        goal.y += Math.sin(time * (pose === 'stand' ? 1.7 : 0.9) - tail * 0.55) * (pose === 'sleep' ? 0.03 : 0.13);
        goal.x += Math.sin(time * 1.1 - tail * 0.4) * 0.04;
      }
      const eased = current.angles.get(name)!;
      eased.lerp(goal, ease);
      bone.rotation.set(eased.x, eased.y, eased.z);
    }
    // дыяганальная хада: пярэдняя левая разам з задняй правай
    const swing = (up: BoneName, low: BoneName, offset: number, bend: number) => {
      const s = Math.sin(phase + offset);
      bones.get(up)!.rotation.x += s * 0.55 * walk;
      bones.get(low)!.rotation.x += Math.max(0, Math.cos(phase + offset)) * bend * walk;
    };
    swing('frontLUp', 'frontLLow', 0, 0.8);
    swing('hindRUp', 'hindRLow', 0.35, 0.7);
    swing('frontRUp', 'frontRLow', Math.PI, 0.8);
    swing('hindLUp', 'hindLLow', Math.PI + 0.35, 0.7);
    bones.get('chest')!.rotation.y += Math.sin(phase) * 0.05 * walk;
    if (swiping > 0) {
      swiping = Math.max(0, swiping - dt);
      reachOut(1 - swiping / SWIPE_TIME);
    }
    if (meowing > 0) {
      meowing = Math.max(0, meowing - dt);
      bones.get('head')!.rotation.x -= 0.4 * Math.sin((meowing / MEOW_TIME) * Math.PI);
    }
    bones.get('head')!.rotation.x += Math.sin(phase * 2) * 0.03 * walk;
    if (pose === 'eat') bones.get('head')!.rotation.x += Math.sin(time * 9) * 0.07;
    if (pose === 'sleep') bones.get('chest')!.scale.setScalar(1 + Math.sin(time * 1.6) * 0.018);
    else {
      bones.get('chest')!.scale.setScalar(1);
      if (walk < 0.05 && pose !== 'jump' && pose !== 'eat') bones.get('head')!.rotation.y += Math.sin(time * 0.5) * 0.18;
    }
    if (pose !== 'sleep' && pose !== 'belly') {
      bones.get('head')!.rotation.y += look.yaw;
      bones.get('head')!.rotation.x += look.pitch;
    }
    chewing += ((isChewing ? 1 : 0) - chewing) * (1 - Math.exp(-dt * 10));
    if (chewing > 0.01) gnaw();
    else if (swiping === 0) rig.position.set(0, 0, 0);
    fury += ((isAngry ? 1 : 0) - fury) * ease;
    bliss += ((isPetted ? 1 : 0) - bliss) * (1 - Math.exp(-dt * 4));
    if (pose !== 'belly') {
      bones.get('head')!.rotation.x -= 0.22 * bliss;
      bones.get('head')!.rotation.z += Math.sin(time * 1.4) * 0.16 * bliss;
    }
    bones.get('chest')!.scale.multiplyScalar(1 + Math.sin(time * 70) * 0.004 * bliss);
    ears.forEach((ear, i) => {
      ear.scale.y = 1 + Math.max(0, Math.sin(time * 1.3 + i * 2) - 0.97) * -6;
      ear.rotation.x = earTilt[i] - fury * 0.95;
    });
    bones.get('tail0')!.scale.set(1 + fury * 0.8, 1 + fury * 0.8, 1);

    const blink = time % 4.2 < 0.13;
    const next: Mood = pose === 'belly' || (isPetted && pose !== 'sleep') ? 'happy' : pose === 'sleep' || blink ? 'closed' : isAngry ? 'angry' : isChewing && time % 1.1 < 0.5 ? 'happy' : 'open';
    updateFace(next, dt, time);
    updateSnore(time, pose === 'sleep' && !isPetted);
  };
  update(0, 0);
  const fine: Object3D[] = [];
  root.traverse((o) => o.userData.isFine && fine.push(o));
  const setClose = (isClose: boolean) => {
    for (const layer of fine) layer.visible = isClose;
  };
  return {
    root, head, mouth, setClose, update,
    setChew: (at) => {
      isChewing = at !== null;
      if (at) chewAt.copy(at);
    },
    setPose: (next) => (pose = next),
    swipe: (paw, at) => {
      swipe = {paw, at};
      swiping = SWIPE_TIME;
    },
    setAngry: (next) => (isAngry = next),
    setPetted: (next) => (isPetted = next),
    meow: () => (meowing = MEOW_TIME),
    setLook: (yaw, pitch) => Object.assign(look, {yaw, pitch}),
  };
};

/** Месца галавы адносна шыйнай косткі. */
const headOffset = (cat: CatName): [number, number, number] => (cat === 'timka' ? [0, 0.047, 0.048] : [0, 0.053, 0.052]);

export type {CatName, PoseName};
