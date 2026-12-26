import {BoxGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight, Fog, Group, HemisphereLight, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, PointLight, Scene, SphereGeometry, TorusGeometry} from 'three';
import type {Texture} from 'three';
import {bake, box, cylinder, withoutInk} from '../apartment';
import {NO_INK_LAYER, toon} from '../art-style';
import type {CatModel, CatName} from '../art-style';
import {createBoar} from './boar';
import type {Dream} from './dream';
import {BINS, COLUMN, createHunt, MERMAID, nearestBoar, PALM, PAW, stepHunt} from './hunt';
import {createHalo, createMark, createSky, createSparks, createSpecks, createWindows, isLit} from './scenery';
import type {Pane} from './scenery';
import {NAMES, perCat} from './types';

const SNOW = '#e9eefb';
/** Палац стаіць далёка, таму меншы, чым каля плошчы. */
const PALACE = 0.43;
/** Палац культуры і навукі: прыступкі, шпіль і гадзіннік. */
const createPalace = (panes: Pane[], [px, pz]: readonly [number, number], glow: Texture | null) => {
  const palace = new Group();
  palace.scale.setScalar(PALACE);
  const stone = '#c9b7a6';
  const pale = '#dccbb8';
  // [шырыня, вышыня, глыбіня, ніз]
  const tiers = [[13, 2.6, 5, 0], [8.4, 3.8, 4.4, 0], [4.4, 5.6, 3.8, 0], [3.3, 12.6, 3.1, 0], [2.7, 1.2, 2.6, 12.6], [2.1, 1.1, 2, 13.8], [1.3, 0.9, 1.3, 14.9]] as const;
  tiers.forEach(([w, h, d, y], i) => palace.add(box([w, h, d], [0, y, 0], i % 2 ? pale : stone, 0.05)));
  for (const s of [-1, 1]) {
    // бакавыя вежы і атыкі
    palace.add(box([1.5, 4.9, 1.9], [s * 5.4, 0, 0.6], pale, 0.04), box([1.1, 0.6, 1.4], [s * 5.4, 4.9, 0.6], stone, 0.04));
    for (const [x, y] of [[1.5, 12.6], [1.2, 13.8], [2, 5.6], [3.9, 3.8]]) palace.add(cylinder(0.02, 0.13, 0.75, [s * x, y, 1.2], stone));
    palace.add(cylinder(0.02, 0.16, 1, [s * 5.4, 5.5, 0.6], stone));
  }
  palace.add(cylinder(0.16, 0.5, 1.2, [0, 15.8, 0], stone), cylinder(0.02, 0.12, 4.2, [0, 17, 0], '#b89f78'));
  bake(palace);
  const clock = withoutInk(new Mesh(new CylinderGeometry(0.82, 0.82, 0.04, 40), new MeshBasicMaterial({color: new Color('#fff3cf').multiplyScalar(1.25)})));
  clock.rotation.x = Math.PI / 2;
  clock.position.set(0, 11.4, 1.6);
  const hands = new Group();
  for (const [turn, long] of [[0.06, 0.62], [-0.18, 0.42]]) {
    const hand = new Mesh(new BoxGeometry(0.07, long, 0.02), new MeshBasicMaterial({color: '#2c2440'}));
    hand.geometry.translate(0, long / 2, 0);
    hand.rotation.z = turn;
    hands.add(hand);
  }
  hands.position.set(0, 11.4, 1.65);
  palace.add(clock, withoutInk(hands));
  const halo = createHalo(glow, '#c58cff', 13, 0.4);
  halo.position.set(0, 9, -1.8);
  const tip = createHalo(glow, '#ff8f8f', 1.6, 0.8);
  tip.position.set(0, 21.2, 0);
  palace.add(halo, tip);
  let n = 0;
  const wall = (columns: number, rows: number, w: number, from: number, to: number, z: number, x = 0) => {
    for (let c = 0; c < columns; c++) for (let r = 0; r < rows; r++) panes.push({x: px + (x + ((c + 0.5) / columns - 0.5) * w) * PALACE, y: (from + ((r + 0.5) / rows) * (to - from)) * PALACE, z: pz + z * PALACE + 0.02, w: (w / columns) * 0.42 * PALACE, h: ((to - from) / rows) * 0.62 * PALACE, turn: 0, isLit: isLit(n++, 0.32)});
  };
  wall(6, 15, 3.1, 0.6, 10.2, 1.96 - 0.05 + 0.02);
  for (const s of [-1, 1]) {
    wall(4, 6, 1.9, 0.5, 3.6, 2.23, s * 3.1);
    wall(4, 4, 2.1, 0.4, 2.4, 2.53, s * 5.2);
  }
  palace.position.set(px, 0, pz);
  return palace;
};

const FRONTS = ['#d98a4e', '#b9524a', '#e3bd62', '#7fa08a', '#d9a08c', '#8b7fb5', '#e0cfa8', '#c4694f'];
/** Каменіцы Старога горада: рознакаляровыя, з дахамі ў снезе. */
const createTownHouses = (panes: Pane[]) => {
  const town = new Group();
  let z = -13;
  for (let i = 0; i < 8; i++) {
    const wide = 1.75 + ((i * 0.37) % 0.6);
    const tall = 3.7 + ((i * 1.31) % 1.5);
    const color = FRONTS[i];
    const [x, mid] = [-7.4, z + wide / 2];
    town.add(box([1.8, tall, wide], [x, 0, mid], color, 0.02), box([1.96, 0.1, wide + 0.08], [x, tall, mid], '#f3e6d0', 0.02), box([1.86, 0.08, wide], [x, 1.08, mid], '#f3e6d0', 0.02));
    // шчыт з прыступкамі або востры дах
    if (i % 3 === 1) for (let k = 0; k < 3; k++) town.add(box([0.3, 0.42, wide * (0.8 - k * 0.24)], [x + 0.78, tall + 0.1 + k * 0.4, mid], color, 0.02));
    const roof = new Mesh(new CylinderGeometry(0.01, 0.74, 1, 4, 1), toon(SNOW));
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.75, 0.85 + (i % 2) * 0.3, wide * 0.96);
    roof.position.set(x, tall + 0.5, mid);
    roof.castShadow = true;
    town.add(roof, box([0.22, 0.7, 0.22], [x - 0.3, tall + 0.5, mid + wide * 0.25], '#8a5a4a', 0.02));
    const door = box([0.06, 0.82, 0.42], [x + 0.9, 0, mid], ['#5a3a34', '#2f5d57', '#7a3440'][i % 3], 0.02);
    town.add(door);
    for (let r = 0; r < Math.floor((tall - 1.2) / 0.85); r++) for (let c = 0; c < 3; c++) {
      const at = {y: 1.62 + r * 0.85, z: mid + (c - 1) * wide * 0.29};
      town.add(box([0.05, 0.62, 0.36], [x + 0.9, at.y - 0.31, at.z], '#f6ecd9', 0.01));
      panes.push({x: x + 0.932, y: at.y, z: at.z, w: 0.26, h: 0.5, turn: Math.PI / 2, isLit: isLit(i * 31 + r * 7 + c, 0.62)});
    }
    z += wide + 0.02;
  }
  return bake(town);
};
/** Шкляныя вежы цэнтра: адна са шпілем, другая як ветразь. */
const createTowers = (panes: Pane[]) => {
  const towers = new Group();
  let n = 90;
  for (const [x, z, w, h, d, color, isSail] of [[9.5, -17, 2.6, 15, 2.6, '#43538c', false], [13.4, -14, 2.4, 11.5, 2.4, '#38628f', true], [-10.5, -20, 2.8, 12, 2.4, '#51508f', false], [16.5, -20, 3, 13, 3, '#4c4a86', false], [-14.5, -17, 2.6, 9, 2.6, '#3f5c8a', false]] as const) {
    towers.add(box([w, h, d], [x, 0, z], color, 0.04));
    if (isSail) for (let k = 0; k < 5; k++) towers.add(box([w * (0.86 - k * 0.17), 0.62, d], [x + w * (0.07 + k * 0.085), h + k * 0.6, z], color, 0.03));
    else towers.add(box([w * 0.7, 0.8, d * 0.7], [x, h, z], color, 0.03));
    if (x === 9.5) towers.add(cylinder(0.03, 0.14, 5.5, [x + 0.6, h + 0.8, z], '#cfd6ee'));
    for (let c = 0; c < 5; c++) for (let r = 0; r < Math.floor(h / 0.62); r++) panes.push({x: x + ((c + 0.5) / 5 - 0.5) * w * 0.92, y: 0.5 + r * 0.62, z: z + d / 2 + 0.02, w: (w / 5) * 0.62, h: 0.34, turn: 0, isLit: isLit(n++, 0.36)});
  }
  return bake(towers);
};
/** Чырвона-жоўты варшаўскі трамвай. */
const createTram = (glow: Texture | null) => {
  const tram = new Group();
  const body = new Group();
  for (const [i, z] of [[0, -1.75], [1, 1.75]] as const) {
    body.add(box([1, 0.62, 3.3], [0, 0.22, z], '#d63a3a', 0.08), box([1.02, 0.14, 3.32], [0, 0.72, z], '#f7c948', 0.03), box([0.98, 0.5, 3.26], [0, 0.86, z], '#d63a3a', 0.06), box([1, 0.12, 3.28], [0, 1.36, z], '#f7c948', 0.05), box([0.84, 0.07, 3], [0, 1.48, z], SNOW, 0.03), box([0.7, 0.16, 2.6], [0, 0.08, z], '#33303a', 0.03));
    if (i) body.add(box([0.7, 0.9, 0.24], [0, 0.35, 0], '#33303a', 0.03));
  }
  tram.add(bake(body));
  const lit = new MeshBasicMaterial({color: new Color('#ffe3a0').multiplyScalar(1.3)});
  const panes = new Group();
  for (const s of [-1, 1]) for (let i = 0; i < 10; i++) {
    const pane = new Mesh(new BoxGeometry(0.02, 0.36, 0.46), lit);
    pane.position.set(s * 0.495, 1.1, -3.05 + i * 0.62 + (i > 4 ? 0.52 : 0));
    panes.add(pane);
  }
  const front = new Mesh(new BoxGeometry(0.76, 0.4, 0.02), lit);
  front.position.set(0, 1.1, 3.4);
  tram.add(withoutInk(panes.add(front)));
  for (const s of [-1, 1]) {
    const lamp = createHalo(glow, '#ffe9b0', 0.9, 0.8);
    lamp.position.set(s * 0.3, 0.45, 3.5);
    tram.add(lamp);
  }
  return tram;
};
/** Калона Жыгімонта: кароль з крыжам і шабляй. */
const createColumn = () => {
  const column = new Group();
  const bronze = '#7f9a84';
  column.add(box([0.95, 0.18, 0.95], [0, 0, 0], '#b9a99b', 0.02), box([0.72, 0.5, 0.72], [0, 0.18, 0], '#cdbdac', 0.03), box([0.84, 0.09, 0.84], [0, 0.68, 0], '#b9a99b', 0.02), cylinder(0.17, 0.2, 3, [0, 0.77, 0], '#d1a898'), cylinder(0.25, 0.17, 0.16, [0, 3.77, 0], '#b9a99b'), box([0.44, 0.09, 0.44], [0, 3.93, 0], '#cdbdac', 0.02));
  const king = new Group();
  king.add(cylinder(0.075, 0.15, 0.36, [0, 0, 0], bronze), cylinder(0.09, 0.08, 0.17, [0, 0.33, 0], bronze));
  const head = new Mesh(new SphereGeometry(0.06, 16, 12), toon(bronze));
  head.position.y = 0.56;
  king.add(head, cylinder(0.062, 0.05, 0.04, [0, 0.6, 0], '#e0b04e'), cylinder(0.011, 0.011, 0.95, [-0.17, 0, 0.05], '#e0b04e'), box([0.2, 0.026, 0.026], [-0.17, 0.78, 0.05], '#e0b04e', 0.004));
  const saber = box([0.022, 0.42, 0.02], [0.19, 0.14, 0.06], '#e0b04e', 0.004);
  saber.rotation.z = -0.65;
  king.add(saber);
  king.position.y = 4.02;
  king.scale.setScalar(1.15);
  return bake(column.add(king));
};
/** Пальма з ронда дэ Голя, у снезе і гірляндах. */
const createPalm = () => {
  const palm = new Group();
  const plain = new Group();
  for (let i = 0; i < 9; i++) plain.add(cylinder(0.075 - i * 0.002, 0.096 - i * 0.002, 0.29, [0, 0.12 + i * 0.27, 0], i % 2 ? '#8f6b4c' : '#a27c58'));
  plain.add(cylinder(0.42, 0.5, 0.16, [0, 0, 0], '#cdd6ea'));
  for (let i = 0; i < 11; i++) {
    const leaf = new Group();
    const angle = (i / 11) * Math.PI * 2 + (i % 2) * 0.2;
    // ліст з трох звёнаў, што звісае
    let [r, y] = [0.05, 0];
    for (let k = 0; k < 4; k++) {
      const drop = 0.32 - k * 0.36 - (i % 2) * 0.16;
      const piece = box([0.17 - k * 0.026, 0.022, 0.33], [0, 0, 0], k % 2 ? '#3f8a5c' : '#4c9a68', 0.008);
      piece.position.set(0, y + Math.sin(drop) * 0.15, r + Math.cos(drop) * 0.15);
      piece.rotation.x = -drop;
      leaf.add(piece);
      if (k < 2) {
        const snow = box([0.11, 0.02, 0.26], [0, 0, 0], SNOW, 0.008);
        snow.position.set(0, piece.position.y + 0.02, piece.position.z);
        snow.rotation.x = -drop;
        leaf.add(snow);
      }
      r += Math.cos(drop) * 0.29;
      y += Math.sin(drop) * 0.29;
    }
    leaf.position.y = 2.62;
    leaf.rotation.y = angle;
    plain.add(leaf);
  }
  palm.add(bake(plain));
  const bulbs = new Group();
  for (let i = 0; i < 26; i++) {
    const bulb = new Mesh(new SphereGeometry(0.022, 8, 6), new MeshBasicMaterial({color: new Color(['#ffd86a', '#ff8f7a', '#8fe0ff'][i % 3]).multiplyScalar(1.6)}));
    bulb.position.set(Math.cos(i * 0.85) * 0.115, 0.25 + i * 0.09, Math.sin(i * 0.85) * 0.115);
    bulbs.add(bulb);
  }
  return palm.add(withoutInk(bulbs));
};
/** Варшаўская сірэнка са шчытом і мячом. */
const createMermaid = () => {
  const statue = new Group();
  const bronze = '#8fae9c';
  statue.add(cylinder(0.36, 0.44, 0.34, [0, 0, 0], '#b9a99b'), cylinder(0.4, 0.4, 0.05, [0, 0.34, 0], SNOW));
  const ball = (r: number, at: readonly [number, number, number], squash: readonly [number, number, number], color = bronze) => {
    const mesh = new Mesh(new SphereGeometry(r, 18, 14), toon(color));
    mesh.position.set(...at);
    mesh.scale.set(...squash);
    mesh.castShadow = true;
    statue.add(mesh);
  };
  // хвост скручаны вакол пастамента
  for (let i = 0; i < 12; i++) {
    const a = i * 0.3 - 0.4;
    ball(0.13 - i * 0.0075, [Math.sin(a) * 0.17, 0.48 + (i > 8 ? (i - 8) * 0.06 : 0), -Math.cos(a) * 0.16], [1, 0.85, 1]);
  }
  for (const s of [-1, 1]) {
    const fin = new Mesh(new ConeGeometry(0.07, 0.2, 8), toon(bronze));
    fin.scale.z = 0.4;
    fin.position.set(0.02 + s * 0.06, 0.8, 0.2);
    fin.rotation.z = -s * 0.7 + Math.PI;
    statue.add(fin);
  }
  ball(0.12, [0, 0.66, -0.06], [0.85, 1.3, 0.75]);
  ball(0.11, [0, 0.84, -0.05], [0.95, 0.9, 0.72]);
  ball(0.075, [0, 1.03, -0.04], [0.9, 1.05, 0.95]);
  ball(0.088, [0, 1.04, -0.07], [1, 1.1, 0.9], '#7f9a84');
  const arm = cylinder(0.026, 0.03, 0.34, [0, 0, 0], bronze);
  arm.position.set(-0.17, 1.02, -0.03);
  arm.rotation.z = 0.55;
  const sword = box([0.026, 0.62, 0.014], [-0.27, 1.16, -0.03], '#e8d9a8', 0.004);
  sword.rotation.z = -0.2;
  const shield = cylinder(0.19, 0.19, 0.035, [0, 0, 0], '#e0b04e');
  shield.rotation.x = Math.PI / 2;
  shield.position.set(0.17, 0.78, 0.1);
  statue.add(arm, sword, shield);
  return bake(statue);
};
const createBins = () => {
  const bins = new Group();
  BINS.forEach(({x, z}, i) => {
    bins.add(cylinder(0.2, 0.17, 0.42, [x, 0, z], ['#3f7f5e', '#d9a53c', '#3f6fa0', '#3f7f5e'][i]), cylinder(0.22, 0.22, 0.035, [x, 0.42, z], '#2f3447'), cylinder(0.16, 0.2, 0.05, [x, 0.455, z], SNOW));
    // смецце побач: дзікі ўжо пакапаліся
    for (const [dx, dz, color] of [[0.3, 0.12, '#c9566a'], [-0.25, 0.22, '#e3bd62'], [0.05, 0.33, '#8fb0d9']] as const) {
      const scrap = box([0.1, 0.05, 0.08], [x + dx, 0.005, z + dz], color, 0.015);
      scrap.rotation.y = dx * 9;
      bins.add(scrap);
    }
  });
  return bake(bins);
};
/** Вялікая ёлка на плошчы і заснежаныя елкі вакол. */
const createFirs = (glow: Texture | null) => {
  const firs = new Group();
  const plain = new Group();
  const plant = (x: number, z: number, size: number) => {
    plain.add(cylinder(0.12 * size, 0.15 * size, 0.5 * size, [x, 0, z], '#6b4a3a'));
    for (let k = 0; k < 5; k++) for (const [color, wide, lift] of [['#2f6f58', 1, 0], [SNOW, 0.62, 0.17]] as const) {
      const cone = new Mesh(new ConeGeometry((1.25 - k * 0.22) * size * wide, 1.1 * size * wide, 18), toon(color));
      cone.position.set(x, (0.85 + k * 0.68 + lift) * size + (1 - wide) * 0.2 * size, z);
      cone.castShadow = true;
      plain.add(cone);
    }
  };
  const [bx, bz, big] = [-1.7, -9.5, 1.15];
  plant(bx, bz, big);
  for (const [x, z, size] of [[4.4, -10.5, 0.55], [2.9, -13, 0.7], [-4.6, -11.5, 0.6], [-3.8, -15, 0.75], [4.9, -7.6, 0.42]]) plant(x, z, size);
  firs.add(bake(plain));
  const bulbs = new Group();
  for (let i = 0; i < 90; i++) {
    const t = i / 90;
    const bulb = new Mesh(new SphereGeometry(0.05, 8, 6), new MeshBasicMaterial({color: new Color(['#ffd86a', '#ff7f7a', '#8fe0ff', '#b9ff9a'][i % 4]).multiplyScalar(1.6)}));
    const wide = (1.3 - t * 1.12) * big;
    bulb.position.set(bx + Math.cos(i * 0.62) * wide, (0.5 + t * 3.4) * big, bz + Math.sin(i * 0.62) * wide);
    bulbs.add(bulb);
  }
  const star = createHalo(glow, '#ffe08a', 1.5, 0.9);
  star.position.set(bx, 4.25 * big, bz);
  return firs.add(withoutInk(bulbs), star);
};
const createLamps = (glow: Texture | null) => {
  const lamps = new Group();
  const posts = new Group();
  for (const [x, z] of [[-5, -5.4], [-5, 0.8], [5, -5.4], [5.05, -1.4]]) {
    posts.add(cylinder(0.03, 0.055, 2.1, [x, 0, z], '#2c2f45'), cylinder(0.1, 0.12, 0.12, [x, 0, z], '#2c2f45'), cylinder(0.03, 0.12, 0.09, [x, 2.36, z], '#2c2f45'));
    const bulb = withoutInk(new Mesh(new SphereGeometry(0.105, 16, 12), new MeshBasicMaterial({color: new Color('#ffdf9e').multiplyScalar(1.5)})));
    bulb.position.set(x, 2.22, z);
    const halo = createHalo(glow, '#ffb65c', 2.6, 0.45);
    halo.position.copy(bulb.position);
    lamps.add(bulb, halo);
  }
  return lamps.add(bake(posts));
};

/** Сон пра Варшаву: зімовая плошча, дзікі каля сметніц і каты, якія на іх палююць. */
export const createWarsaw = (glow: Texture | null, models: Record<CatName, CatModel>): Dream => {
  const scene = new Scene();
  scene.fog = new Fog('#7a5a9c', 16, 70);
  const camera = new PerspectiveCamera(50, 1, 0.1, 90);
  camera.layers.enable(NO_INK_LAYER);
  const moonlight = new DirectionalLight('#cfd8ff', 2.1);
  moonlight.position.set(5, 9, 5.5);
  moonlight.castShadow = true;
  moonlight.shadow.mapSize.set(2048, 2048);
  Object.assign(moonlight.shadow.camera, {left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 26});
  Object.assign(moonlight.shadow, {bias: -0.0006, normalBias: 0.02, radius: 1.6});
  const warm = new PointLight('#ffb765', 9, 12, 1.2);
  warm.position.set(-4.6, 2.4, -1.5);
  scene.add(new HemisphereLight('#a9b2f2', '#8a7396', 1.75), moonlight, warm, createSky(70, [[1, '#141338'], [0.5, '#2a2465'], [0.18, '#6a4a9c'], [0.03, '#e08aa0'], [-0.05, '#f4b48a'], [-1, '#5a4a8c']]));

  const ground = new Mesh(new PlaneGeometry(60, 60), toon('#d3dcf3'));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const paving = new Group();
  // расчышчаная брукаванка сярэдзіны плошчы
  for (let i = 0; i < 9; i++) for (let k = 0; k < 7; k++) {
    const color = ['#a9adc9', '#b5b7d1', '#9fa5c4'][(i * 5 + k * 3) % 3];
    paving.add(box([1.06, 0.012, 1.0], [(i - 4) * 1.09, 0, -4.1 + k * 1.03], color, 0.004));
  }
  for (const s of [-1, 1]) paving.add(box([0.05, 0.03, 44], [6.6 + s * 0.36, 0, -12], '#6c7392', 0.004));
  for (let i = 0; i < 30; i++) paving.add(box([1.3, 0.014, 0.16], [6.6, 0, 8 - i * 0.9], '#8a84a3', 0.004));
  for (let i = 0; i < 16; i++) {
    const pile = new Mesh(new SphereGeometry(0.4 + ((i * 0.37) % 0.35), 18, 10), toon('#eaf0ff'));
    pile.scale.y = 0.38;
    pile.position.set(i % 2 ? -5.4 : 5.35, 0, -7 + i * 0.75);
    pile.receiveShadow = true;
    paving.add(pile);
  }
  scene.add(bake(paving));

  const panes: Pane[] = [];
  const tram = createTram(glow);
  const [column, palm, mermaid] = [createColumn(), createPalm(), createMermaid()];
  column.position.set(COLUMN.x, 0, COLUMN.z);
  palm.position.set(PALM.x, 0, PALM.z);
  mermaid.position.set(MERMAID.x, 0, MERMAID.z);
  scene.add(createPalace(panes, [0.4, -30], glow), createTownHouses(panes), createTowers(panes), createWindows(panes), tram, column, palm, mermaid, createBins(), createLamps(glow), createFirs(glow));
  const moon = withoutInk(new Mesh(new SphereGeometry(2.3, 36, 24), new MeshBasicMaterial({color: new Color('#fff1cf').multiplyScalar(1.05), fog: false})));
  moon.position.set(-13, 19, -40);
  const shine = createHalo(glow, '#ffe6b8', 17, 0.35);
  shine.position.copy(moon.position);
  const stars = createSpecks(glow, 260, 0.4, ['#ffffff', '#ffe9c8'], (i) => [((i * 0.754) % 1 - 0.5) * 90, 9 + ((i * 0.569) % 1) * 38, -45]);
  const snow = createSpecks(glow, 420, 0.075, ['#ffffff'], () => [(Math.random() - 0.5) * 16, Math.random() * 6, -9 + Math.random() * 13]);
  const sparks = createSparks(glow);
  const marks = perCat(createMark);
  for (const name of NAMES) marks[name].rotation.x = -Math.PI / 2;
  scene.add(moon, shine, stars.points, snow.points, sparks.points, marks.marusia, marks.timka);
  // аблачынкі снегу з-пад лап
  const puff = new Mesh(new TorusGeometry(1, 0.2, 6, 20), new MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: 0}));
  puff.rotation.x = -Math.PI / 2;
  scene.add(withoutInk(puff));

  let hunt = createHunt();
  let time = 0;
  const focus = {x: 0, z: 0, wide: 0};
  const figures = new Map<number, ReturnType<typeof createBoar>>();
  return {
    scene, camera,
    start: () => {
      hunt = createHunt();
      Object.assign(focus, {x: 0, z: 0, wide: 0});
    },
    stop: () => {
      for (const {object} of figures.values()) scene.remove(object);
      figures.clear();
    },
    get caught() {
      return hunt.caught;
    },
    step: (wishes, dt) => {
      stepHunt(hunt, wishes, dt);
      for (const hunter of hunt.hunters) {
        if (hunter.rest < 0.34) continue;
        const prey = nearestBoar(hunt, hunter);
        const isNear = prey && Math.hypot(prey.at.x - hunter.at.x, prey.at.z - hunter.at.z) < 0.9;
        models[hunter.name].swipe(Math.random() < 0.5 ? 'left' : 'right', isNear ? {x: prey.at.x, y: 0.3, z: prey.at.z} : null);
      }
      for (const {kind, at} of hunt.events) {
        if (kind === 'caught') sparks.burst({...at, y: 0.6}, 30, 1.9);
        if (kind !== 'dash') continue;
        puff.position.set(at.x, 0.03, at.z);
        puff.scale.setScalar(0.12);
      }
      return hunt.events;
    },
    update: (dt) => {
      time += dt;
      sparks.update(dt);
      snow.move((at, i) => {
        at[i] += Math.sin(time * 0.8 + i) * dt * 0.12;
        at[i + 1] -= dt * (0.45 + (i % 7) * 0.05);
        if (at[i + 1] < 0) at[i + 1] += 6;
      });
      puff.scale.setScalar(Math.min(0.5, puff.scale.x + dt * 1.1));
      puff.material.opacity = Math.max(0, 0.45 - puff.scale.x * 1.4);
      // трамвай праязджае раз на 22 секунды
      const run = time % 22;
      tram.position.set(6.6, 0, -34 + run * 4.4);
      for (const {name, at, y, heading, speed, on} of hunt.hunters) {
        const {root, setPose, setAngry, setPetted, setChew, setClose, setLook, update} = models[name];
        root.position.set(at.x, y + (on === null ? 0.012 : Math.abs(Math.sin(time * 14)) * 0.05), at.z);
        root.rotation.set(0, heading, 0, 'YXZ');
        setClose(true);
        setPose(on !== null ? 'sit' : y > 0 ? 'jump' : 'stand');
        setAngry(false);
        setPetted(on !== null);
        setChew(null);
        setLook(0, 0);
        update(dt, on === null && y === 0 ? speed : 0);
      }
      for (const {id, kind, at, heading, speed, state, rider, time: age} of hunt.boars) {
        const figure = figures.get(id) ?? createBoar(kind, kind === 'boar' && id % 3 === 0);
        if (!figures.has(id)) {
          figures.set(id, figure);
          figure.object.traverse((o) => {
            if (o instanceof Mesh) o.castShadow = o.receiveShadow = true;
          });
          scene.add(figure.object);
        }
        const isDazed = state === 'caught' && !rider;
        figure.object.position.set(at.x, 0.012 + (isDazed ? Math.max(0, Math.sin(Math.min(1, age * 4) * Math.PI)) * 0.14 : 0), at.z);
        figure.object.rotation.y = heading;
        figure.pose(dt, speed, state === 'eat', isDazed);
      }
      for (const [id, {object}] of figures) {
        if (hunt.boars.some((boar) => boar.id === id)) continue;
        scene.remove(object);
        figures.delete(id);
      }
      for (const hunter of hunt.hunters) {
        const prey = hunter.on === null ? nearestBoar(hunt, hunter) : null;
        const mark = marks[hunter.name];
        mark.visible = prey !== null && Math.hypot(prey.at.x - hunter.at.x, prey.at.z - hunter.at.z) < PAW + 0.45;
        if (prey) mark.position.set(prey.at.x, 0.05, prey.at.z);
        mark.scale.setScalar((prey?.kind === 'piglet' ? 0.3 : 0.48) + Math.sin(time * 8) * 0.015 + (hunter.name === 'timka' ? 0.06 : 0));
      }
      const [a, b] = hunt.hunters;
      const ease = dt === 0 ? 1 : 1 - Math.exp(-dt * 3);
      const wide = Math.hypot(a.at.x - b.at.x, (a.at.z - b.at.z) * 1.3);
      focus.x += ((a.at.x + b.at.x) / 2 - focus.x) * ease;
      focus.z += ((a.at.z + b.at.z) / 2 - focus.z) * ease;
      focus.wide += (wide - focus.wide) * ease;
      const back = (3.5 + focus.wide * 0.42) / Math.min(1, Math.max(0.6, camera.aspect));
      camera.position.set(focus.x * 0.8, 1.05 + back * 0.27, focus.z + back);
      // глядзіць амаль уздоўж плошчы: над дахамі відаць Палац
      camera.lookAt(focus.x * 0.8, camera.position.y - 2.05, focus.z + back - 9);
    },
  };
};
