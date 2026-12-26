import {BoxGeometry, Color, ConeGeometry, Group, IcosahedronGeometry, LatheGeometry, Mesh, MeshBasicMaterial, SphereGeometry, TorusGeometry, Vector2} from 'three';
import type {Texture} from 'three';
import {bake, box, cylinder, withoutInk} from '../apartment';
import {toon} from '../art-style';
import {CART, DEN, FIR, HOLES, SNACKS, WELL} from './court';
import {createHalo, isLit} from './scenery';
import type {Pane} from './scenery';

type Spot = [number, number, number];
export const SNOW = '#e9eefb';
const LIME = '#efe2c6';
const STONE = '#d9c8ac';
const BRICK = '#b8604a';
const RUST = '#9a4a3c';
const TILE = '#a8573c';
const COPPER = '#6fb3a0';
const GOLD = '#f0c04e';

/** Дах над скрынкай: ridge — доля даўжыні, якую займае вільчык (0 — шацёр, 1 — двухсхільны). */
const roof = ([w, h, d]: Spot, ridge: number, [x, y, z]: Spot, color: string, isAcross = false) => {
  const geometry = new BoxGeometry(1, 1, 1);
  const {position} = geometry.attributes;
  for (let i = 0; i < position.count; i++) if (position.getY(i) > 0) {
    position.setX(i, position.getX(i) * (isAcross ? 0.001 : Math.max(0.001, ridge)));
    position.setZ(i, position.getZ(i) * (isAcross ? Math.max(0.001, ridge) : 0.001));
  }
  geometry.scale(w, h, d);
  geometry.computeVertexNormals();
  const mesh = new Mesh(geometry, toon(color));
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
};
/** Дах, прысыпаны снегам каля вільчыка. */
const snowyRoof = (size: Spot, ridge: number, [x, y, z]: Spot, color: string, isAcross = false) => {
  const [w, h, d] = size;
  const part = 0.5;
  const top = isAcross ? [w * part, ridge + (1 - ridge) * part] as const : [w * (ridge + (1 - ridge) * part), 1] as const;
  const long = isAcross ? d * top[1] : d * part;
  return [roof(size, ridge, [x, y, z], color, isAcross), roof([top[0] * 1.05, h * part * 1.04, long * 1.05], ridge / (ridge + (1 - ridge) * part || 1), [x, y + h * (1 - part) + 0.03, z], SNOW, isAcross)];
};
/** Барочны шлем вежы: цыбуліна, ліхтар і шпіль. */
const helmet = (wide: number, tall: number, [x, y, z]: Spot, color = COPPER) => {
  const profile = [[1, 0], [1.02, 0.05], [0.78, 0.13], [0.72, 0.2], [0.8, 0.27], [0.7, 0.36], [0.36, 0.44], [0.3, 0.47], [0.3, 0.6], [0.4, 0.62], [0.38, 0.68], [0.16, 0.76], [0.07, 0.8], [0.03, 1], [0, 1]];
  const mesh = new Mesh(new LatheGeometry(profile.map(([r, h]) => new Vector2(r * wide, h * tall)), 20), toon(color));
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  const ball = new Mesh(new SphereGeometry(wide * 0.09, 12, 10), toon(GOLD));
  ball.position.set(x, y + tall, z);
  return [mesh, ball];
};
const addPanes = (panes: Pane[], [x, y, z]: Spot, [w, h]: readonly [number, number], columns: number, rows: number, share: number, size: readonly [number, number] = [0.42, 0.6]) => {
  for (let c = 0; c < columns; c++) for (let r = 0; r < rows; r++) panes.push({x: x + ((c + 0.5) / columns - 0.5) * w, y: y + ((r + 0.5) / rows) * h, z, w: (w / columns) * size[0], h: (h / rows) * size[1], turn: 0, isLit: isLit(panes.length * 3 + c * 7 + r, share)});
};

/** Вавельскі сабор: вежа Жыгімонта, гадзіннікавая вежа, вежа Срэбных званоў і залатая капліца. */
export const createCathedral = (panes: Pane[], [px, pz]: readonly [number, number], glow: Texture | null) => {
  const cathedral = new Group();
  const plain = new Group();
  // неф з гатычным шчытом
  plain.add(box([3.4, 2.5, 5], [0, 0, -1], LIME, 0.03), ...snowyRoof([3.5, 1.5, 5.1], 1, [0, 2.5, -1], '#6d5a63', true));
  plain.add(box([1.9, 3.3, 0.5], [0, 0, 1.55], LIME, 0.03), roof([1.9, 1.15, 0.5], 1, [0, 3.3, 1.55], LIME, true), box([5.4, 1.5, 3.4], [0, 0, -0.8], STONE, 0.03), box([5.5, 0.1, 3.5], [0, 1.5, -0.8], SNOW, 0.03));
  for (const s of [-1, 1]) plain.add(box([0.2, 3.5, 0.3], [s * 0.95, 0, 1.72], STONE, 0.02), roof([0.24, 0.5, 0.34], 0, [s * 0.95, 3.5, 1.72], STONE));
  plain.add(box([0.7, 1.15, 0.12], [0, 0, 1.8], '#4a3032', 0.04));
  const rose = new Mesh(new TorusGeometry(0.42, 0.06, 10, 28), toon(STONE));
  rose.position.set(0, 2.5, 1.82);
  plain.add(rose);
  const tower = (x: number, z: number, wide: number, stone: number, brick: number, cap: number) => {
    plain.add(box([wide, stone, wide], [x, 0, z], LIME, 0.03), box([wide * 0.96, brick, wide * 0.96], [x, stone, z], BRICK, 0.03), box([wide * 1.1, 0.12, wide * 1.1], [x, stone + brick, z], STONE, 0.02), box([wide * 1.04, 0.09, wide * 1.04], [x, stone, z], STONE, 0.02), ...helmet(wide * 0.56, cap, [x, stone + brick + 0.12, z]));
    addPanes(panes, [px + x, stone + brick * 0.3, pz + z + wide / 2 + 0.005], [wide * 0.72, brick * 0.55], 2, 1, 1, [0.5, 0.9]);
  };
  tower(-2.55, 0.6, 1.25, 1.5, 2.1, 2.1);
  tower(2.35, -0.6, 1.3, 2, 2.75, 3);
  tower(3.55, 0.7, 0.95, 1.1, 1.5, 1.6);
  for (const s of [-1, 1]) for (const k of [-1, 1]) plain.add(roof([0.2, 0.55, 0.2], 0, [2.35 + s * 0.55, 4.87, -0.6 + k * 0.55], COPPER));
  // капліца Жыгімонта: купал са шчырага золата
  plain.add(box([1.25, 1.35, 1.25], [-1.25, 0, 2.1], LIME, 0.03), cylinder(0.5, 0.55, 0.42, [-1.25, 1.35, 2.1], STONE));
  const dome = new Mesh(new SphereGeometry(0.53, 26, 16, 0, Math.PI * 2, 0, Math.PI / 2), toon(GOLD));
  dome.position.set(-1.25, 1.77, 2.1);
  dome.scale.y = 1.08;
  plain.add(dome, cylinder(0.1, 0.12, 0.26, [-1.25, 2.3, 2.1], LIME), cylinder(0.01, 0.13, 0.24, [-1.25, 2.56, 2.1], GOLD));
  cathedral.add(bake(plain));
  addPanes(panes, [px - 1.25, 0.45, pz + 2.735], [0.9, 0.6], 2, 1, 1);
  addPanes(panes, [px, 1.25, pz + 1.81], [1.3, 0.7], 2, 1, 1, [0.35, 1]);
  const shine = new MeshBasicMaterial({color: new Color('#ffdf9a').multiplyScalar(1.25)});
  for (const [x, y, z, r] of [[0, 2.5, 1.82, 0.38], [2.35, 4.35, 0.075, 0.33]]) {
    const disc = withoutInk(new Mesh(new SphereGeometry(r, 26, 12), shine));
    disc.scale.z = 0.05;
    disc.position.set(x, y, z);
    cathedral.add(disc);
  }
  for (const [turn, long] of [[0.5, 0.26], [2.2, 0.18]]) {
    const hand = withoutInk(new Mesh(new BoxGeometry(0.035, long, 0.01), new MeshBasicMaterial({color: '#2c2440'})));
    hand.geometry.translate(0, long / 2, 0);
    hand.position.set(2.35, 4.35, 0.105);
    hand.rotation.z = turn;
    cathedral.add(hand);
  }
  // зялёная падсветка вежаў, як уначы ў Кракаве
  for (const [x, y, size, color] of [[-2.55, 4.6, 3.2, '#7fffd6'], [2.35, 6, 3.6, '#7fffd6']] as const) {
    const halo = createHalo(glow, color, size, 0.2);
    halo.position.set(x, y, -1.4);
    cathedral.add(halo);
  }
  cathedral.position.set(px, 0, pz);
  return cathedral;
};

const BAY = 0.86;
/** Крыло палаца з трыма паверхамі аркад, як на рэнесансавым двары. */
export const createArcades = (panes: Pane[], [px, pz]: readonly [number, number], bays: number) => {
  const wing = new Group();
  const wide = bays * BAY;
  const floors = [[0, 1.12], [1.22, 1.02], [2.34, 1.3]] as const;
  wing.add(box([wide + 0.3, 3.75, 1.4], [0, 0, -1.3], '#c99a72', 0.02), box([wide + 0.5, 0.12, 2.2], [0, 3.66, -0.85], STONE, 0.02), ...snowyRoof([wide + 0.9, 1.35, 2.7], 0.86, [0, 3.76, -0.85], TILE));
  floors.forEach(([y, tall], floor) => {
    if (floor) wing.add(box([wide + 0.24, 0.1, 0.86], [0, y - 0.1, -0.2], LIME, 0.02), box([wide + 0.1, 0.05, 0.05], [0, y + 0.27, 0.14], LIME, 0.01));
    // на трэцім паверсе калоны тонкія і высокія, без арак
    for (let i = 0; i <= bays; i++) {
      const x = (i - bays / 2) * BAY;
      const post = floor === 2 ? tall : tall * 0.6;
      wing.add(cylinder(floor === 2 ? 0.038 : 0.052, floor === 2 ? 0.05 : 0.066, post, [x, y, 0.1], LIME), box([0.17, 0.06, 0.17], [x, y + post - 0.03, 0.1], STONE, 0.01), box([0.16, 0.07, 0.16], [x, y, 0.1], STONE, 0.01));
      if (floor === 2) wing.add(cylinder(0.07, 0.07, 0.12, [x, y + tall * 0.5, 0.1], STONE));
      if (floor === 2 || i === bays) continue;
      const arch = new Mesh(new TorusGeometry(BAY / 2 - 0.02, 0.055, 8, 18, Math.PI), toon(LIME));
      arch.position.set(x + BAY / 2, y + post, 0.1);
      arch.castShadow = true;
      wing.add(arch);
      if (floor === 1) for (let k = 1; k < 5; k++) wing.add(cylinder(0.014, 0.018, 0.26, [x + (k * BAY) / 5, y, 0.14], LIME));
    }
    addPanes(panes, [px, y + 0.26, pz - 0.58], [wide, 0.66], bays, 1, 0.75, [0.4, 0.95]);
  });
  // фрыз пад дахам
  for (let i = 0; i < bays * 2; i++) wing.add(box([0.26, 0.17, 0.03], [((i + 0.5) / (bays * 2) - 0.5) * wide, 3.42, -0.58], ['#c2574a', '#4f8f86', '#d9a441'][i % 3], 0.01));
  for (const x of [-0.3, 0.12, 0.34]) wing.add(box([0.3, 0.8, 0.3], [x * wide, 4.4, -1.2], BRICK, 0.02), box([0.36, 0.08, 0.36], [x * wide, 5.2, -1.2], SNOW, 0.02));
  wing.position.set(px, 0, pz);
  return bake(wing);
};
/** Абарончыя вежы і белыя корпусы замка на заднім плане. */
export const createTowers = (panes: Pane[]) => {
  const towers = new Group();
  towers.add(box([7, 3.4, 2], [-0.5, 0, -21], LIME, 0.03), ...snowyRoof([7.2, 1.5, 2.3], 0.9, [-0.5, 3.4, -21], TILE), box([6, 3, 2], [-13, 0, -20], LIME, 0.03), ...snowyRoof([6.2, 1.4, 2.3], 0.85, [-13, 3, -20], TILE));
  addPanes(panes, [-0.5, 0.7, -19.98], [6.4, 2.4], 9, 2, 0.6);
  addPanes(panes, [-13, 0.7, -18.98], [5.2, 2], 7, 2, 0.6);
  for (const [x, z, wide, tall, cap] of [[2.4, -17.5, 1.7, 5.4, 1.5], [12.2, -14, 2, 5.2, 1.7], [-16.8, -18, 1.8, 4.7, 1.5]] as const) {
    towers.add(box([wide, tall, wide], [x, 0, z], BRICK, 0.03), box([wide * 1.12, 0.5, wide * 1.12], [x, tall, z], RUST, 0.03), ...snowyRoof([wide * 1.3, cap, wide * 1.3], 0, [x, tall + 0.5, z], TILE), cylinder(0.012, 0.03, 0.5, [x, tall + 0.45 + cap, z], GOLD));
    for (let r = 0; r < 5; r++) towers.add(box([wide * 1.02, 0.05, wide * 1.02], [x, tall * (0.15 + r * 0.18), z], STONE, 0.01));
    addPanes(panes, [x, 1, z + wide / 2 + 0.03], [wide * 0.8, tall - 1.4], 2, 4, 0.6, [0.32, 0.45]);
  }
  return bake(towers);
};
/** Цагляныя муры двара, а ў іх норы. */
export const createWalls = (glow: Texture | null) => {
  const walls = new Group();
  const plain = new Group();
  const wall = (long: number, tall: number, [x, y, z]: Spot, isSide: boolean) => {
    const size = (l: number, h: number, thick: number): Spot => (isSide ? [thick, h, l] : [l, h, thick]);
    plain.add(box(size(long, tall, 0.36), [x, y, z], BRICK, 0.02), box(size(long + 0.04, 0.09, 0.46), [x, tall, z], STONE, 0.02), box(size(long, 0.07, 0.4), [x, tall + 0.08, z], SNOW, 0.03), box(size(long, 0.14, 0.44), [x, 0, z], STONE, 0.02));
    // асобныя цагліны трохі іншага колеру
    for (let i = 0; i < long * 5; i++) {
      const at = ((i * 0.618) % 1 - 0.5) * (long - 0.3);
      const up = 0.2 + ((i * 0.381) % 1) * (tall - 0.35);
      const brick = box(size(0.17, 0.065, 0.02), isSide ? [x - Math.sign(x) * 0.18, up, z + at] : [x + at, up, z + 0.18], i % 2 ? '#c9745a' : RUST, 0.006);
      brick.castShadow = false;
      plain.add(brick);
    }
  };
  wall(10.3, 0.78, [0, 0, -4.68], false);
  wall(8.6, 0.62, [-5.16, 0, -0.4], true);
  wall(8.6, 0.62, [5.16, 0, -0.4], true);
  for (const [x, z] of [[-5.16, -4.68], [5.16, -4.68], [-5.16, 3.9], [5.16, 3.9]]) plain.add(box([0.62, 1.05, 0.62], [x, 0, z], BRICK, 0.02), box([0.72, 0.1, 0.72], [x, 1.05, z], STONE, 0.02), ...snowyRoof([0.74, 0.42, 0.74], 0, [x, 1.15, z], TILE));
  walls.add(bake(plain));
  const dark = new MeshBasicMaterial({color: '#2a1720'});
  for (const {x, z, turn} of HOLES) {
    const hole = new Group();
    const mouth = new Mesh(new SphereGeometry(0.15, 22, 14), dark);
    mouth.scale.set(1, 1.15, 0.12);
    mouth.position.set(0, 0.09, 0);
    const arch = new Mesh(new TorusGeometry(0.165, 0.034, 8, 22, Math.PI), toon(STONE));
    arch.position.set(0, 0.1, 0.01);
    for (const s of [-1, 1]) hole.add(box([0.068, 0.12, 0.06], [s * 0.165, 0, 0.01], STONE, 0.01));
    const light = createHalo(glow, '#ffb65c', 0.5, 0.35);
    light.position.set(0, 0.12, 0.08);
    hole.add(mouth, arch, light);
    // нара стаіць на самай сцяне, а мышка вылазіць крыху перад ёй
    hole.position.set(x - Math.sin(turn) * 0.09, 0, z - Math.cos(turn) * 0.09);
    hole.rotation.y = turn;
    walls.add(hole);
  }
  return walls;
};
/** Смочая яма: скала з чорным уваходам, адкуль свеціць агонь. */
export const createDen = (glow: Texture | null) => {
  const den = new Group();
  const plain = new Group();
  const turn = Math.atan2(DEN.door.x - DEN.x, DEN.door.z - DEN.z);
  const rock = (r: number, at: Spot, squash: Spot, color: string, spin: number) => {
    const mesh = new Mesh(new IcosahedronGeometry(r, 1), toon(color));
    mesh.position.set(...at);
    mesh.scale.set(...squash);
    mesh.rotation.y = spin;
    mesh.castShadow = mesh.receiveShadow = true;
    plain.add(mesh);
  };
  rock(1.15, [0, 0.62, -0.45], [1.1, 1.1, 0.85], '#8f8a9c', 0.4);
  rock(0.62, [-0.98, 0.5, 0.18], [1, 1.35, 1], '#9d97a8', 1.1);
  rock(0.62, [0.98, 0.45, 0.18], [1, 1.3, 1], '#85809a', 2.3);
  rock(0.62, [0, 1.66, 0.12], [1.75, 0.6, 1.15], '#9d97a8', 0.9);
  rock(0.3, [-1.15, 0.12, 0.85], [1.2, 0.8, 1], '#85809a', 0.2);
  rock(0.24, [1.2, 0.1, 0.9], [1.2, 0.8, 1], '#9d97a8', 1.7);
  rock(0.66, [0, 1.93, 0.02], [1.5, 0.32, 0.95], SNOW, 0.5);
  rock(0.5, [-0.98, 1.2, 0.08], [0.95, 0.3, 0.9], SNOW, 0.5);
  rock(0.5, [0.98, 1.1, 0.08], [0.95, 0.3, 0.9], SNOW, 1.5);
  den.add(bake(plain));
  const mouth = new Mesh(new SphereGeometry(0.72, 30, 20), new MeshBasicMaterial({color: '#23131f'}));
  mouth.scale.set(0.88, 1.18, 0.3);
  mouth.position.set(0, 0.6, 0.62);
  den.add(withoutInk(mouth));
  const fire = createHalo(glow, '#ff8a3c', 1.4, 0.5);
  fire.position.set(0, 0.5, 0.95);
  den.add(fire);
  den.position.set(DEN.x, 0, DEN.z);
  den.rotation.y = turn;
  return {object: den, fire};
};
/** Студня, вазок з абаранкамі, ёлка, сыр і ліхтары. */
export const createYard = (glow: Texture | null) => {
  const yard = new Group();
  const plain = new Group();
  const well = new Group();
  well.add(cylinder(0.42, 0.45, 0.42, [0, 0, 0], '#b9ad9e'), cylinder(0.47, 0.47, 0.07, [0, 0.42, 0], STONE), cylinder(0.33, 0.33, 0.02, [0, 0.485, 0], '#35507a'), cylinder(0.03, 0.03, 0.86, [0, 0, 0], '#7a5238'));
  const beam = well.children[3];
  beam.rotation.z = Math.PI / 2;
  beam.position.set(0, 1.02, 0);
  for (const s of [-1, 1]) well.add(box([0.075, 0.9, 0.075], [s * 0.38, 0.4, 0], '#7a5238', 0.01));
  well.add(...snowyRoof([1.1, 0.42, 0.95], 0.9, [0, 1.24, 0], TILE), cylinder(0.09, 0.07, 0.15, [0, 0.66, 0], '#a87a4c'), cylinder(0.008, 0.008, 0.22, [0, 0.8, 0], '#e9d9b0'));
  well.position.set(WELL.x, 0, WELL.z);
  // блакітны вазок, з якіх у Кракаве прадаюць абаранкі
  const cart = new Group();
  cart.add(box([0.86, 0.42, 0.52], [0, 0.2, 0], '#4f8fc9', 0.03), box([0.9, 0.05, 0.56], [0, 0.62, 0], '#fbf6ee', 0.02), ...snowyRoof([1.14, 0.26, 0.86], 0.85, [0, 1.24, 0], '#d8343f'));
  for (const s of [-1, 1]) {
    cart.add(box([0.035, 0.6, 0.035], [s * 0.4, 0.65, 0.22], '#fbf6ee', 0.008), box([0.035, 0.6, 0.035], [s * 0.4, 0.65, -0.22], '#fbf6ee', 0.008));
    const wheel = new Mesh(new TorusGeometry(0.17, 0.03, 8, 22), toon('#3b3346'));
    wheel.position.set(s * 0.26, 0.19, 0.29);
    cart.add(wheel);
  }
  const ring = (x: number, y: number, z: number, size: number, tilt: number, color: string) => {
    const pretzel = new Mesh(new TorusGeometry(size, size * 0.36, 8, 18), toon(color));
    pretzel.position.set(x, y, z);
    pretzel.rotation.set(tilt, 0, x * 3);
    pretzel.castShadow = true;
    return pretzel;
  };
  for (let i = 0; i < 18; i++) cart.add(ring(-0.3 + (i % 6) * 0.12, 0.69 + Math.floor(i / 6) * 0.055, 0.12 - Math.floor(i / 6) * 0.09, 0.062, Math.PI / 2 - 0.3, ['#c98a45', '#d9a45c', '#b8763a'][i % 3]));
  for (let i = 0; i < 5; i++) cart.add(ring(-0.28 + i * 0.14, 1.06, 0.25, 0.055, 0, '#c98a45'));
  cart.position.set(CART.x, 0, CART.z);
  cart.rotation.y = -0.5;
  // сыр і абаранкі на снезе
  SNACKS.forEach(({x, z}, i) => {
    const snack = new Group();
    snack.add(cylinder(0.17, 0.18, 0.018, [0, 0, 0], '#b98a5a'));
    if (i % 2) for (let k = 0; k < 3; k++) snack.add(ring(-0.05 + k * 0.05, 0.035 + k * 0.03, k * 0.02 - 0.02, 0.056, Math.PI / 2 - 0.15, '#c98a45'));
    else {
      snack.add(roof([0.2, 0.13, 0.17], 1, [0, 0.018, 0], '#f7cf52', true));
      for (const [a, b, c, r] of [[0.03, 0.06, 0.086, 0.017], [-0.035, 0.045, 0.086, 0.013], [0.0, 0.1, 0.086, 0.01]]) {
        const pit = new Mesh(new SphereGeometry(r, 10, 8), toon('#d9a52f'));
        pit.position.set(a, b, c);
        pit.scale.z = 0.3;
        snack.add(pit);
      }
    }
    snack.position.set(x, 0.012, z);
    snack.rotation.y = i * 1.3 - 0.5;
    plain.add(snack);
  });
  // ёлка
  const fir = new Group();
  fir.add(cylinder(0.07, 0.09, 0.3, [0, 0, 0], '#6b4a3a'));
  for (let k = 0; k < 4; k++) for (const [color, wide, lift] of [['#2f6f58', 1, 0], [SNOW, 0.6, 0.1]] as const) {
    const cone = new Mesh(new ConeGeometry((0.62 - k * 0.13) * wide, 0.55 * wide, 18), toon(color));
    cone.position.y = 0.45 + k * 0.33 + lift + (1 - wide) * 0.08;
    cone.castShadow = true;
    fir.add(cone);
  }
  fir.position.set(FIR.x, 0, FIR.z);
  plain.add(well, cart, fir);
  for (const [x, z] of [[-1.9, -4.2], [4.55, -3.9], [-4.75, 0.2], [4.75, 0.2]]) plain.add(cylinder(0.026, 0.05, 1.55, [x, 0, z], '#2c2f45'), cylinder(0.02, 0.11, 0.1, [x, 1.78, z], '#2c2f45'), cylinder(0.08, 0.05, 0.05, [x, 1.53, z], '#2c2f45'));
  yard.add(bake(plain));
  const lamp = new MeshBasicMaterial({color: new Color('#ffdf9e').multiplyScalar(1.5)});
  for (const [x, z] of [[-1.9, -4.2], [4.55, -3.9], [-4.75, 0.2], [4.75, 0.2]]) {
    const bulb = withoutInk(new Mesh(new SphereGeometry(0.085, 16, 12), lamp));
    bulb.position.set(x, 1.67, z);
    const halo = createHalo(glow, '#ffb65c', 1.9, 0.42);
    halo.position.copy(bulb.position);
    yard.add(bulb, halo);
  }
  for (let i = 0; i < 34; i++) {
    const t = i / 34;
    const bulb = withoutInk(new Mesh(new SphereGeometry(0.026, 8, 6), new MeshBasicMaterial({color: new Color(['#ffd86a', '#ff7f7a', '#8fe0ff', '#b9ff9a'][i % 4]).multiplyScalar(1.6)})));
    const wide = 0.62 - t * 0.5;
    bulb.position.set(FIR.x + Math.cos(i * 0.9) * wide, 0.35 + t * 1.3, FIR.z + Math.sin(i * 0.9) * wide);
    yard.add(bulb);
  }
  const star = createHalo(glow, '#ffe08a', 0.7, 0.9);
  star.position.set(FIR.x, 1.95, FIR.z);
  return yard.add(star);
};
