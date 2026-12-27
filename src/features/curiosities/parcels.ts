import {CylinderGeometry, Group, Mesh, SphereGeometry} from 'three';
import type {Object3D} from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type {Obstacle} from '../../shared/collision';
import {toon} from '../art-style';
import type {CatName} from '../art-style';
import type {Extra, Trick} from '../mischief';
import {createParcel} from '../owner';
import type {Hit, Visitor} from './types';

/** Скрынка стаіць на падлозе справа ад дзвярэй. */
export const PARCEL_SPOT = {x: 0.5, z: 5.95} as const;
const TOP = 0.2;
export const PARCEL_BLOCK: Obstacle = {kind: 'box', minX: PARCEL_SPOT.x - 0.11, maxX: PARCEL_SPOT.x + 0.11, minZ: PARCEL_SPOT.z - 0.15, maxZ: PARCEL_SPOT.z + 0.15, top: TOP};

/** food — корм, toys — цацкі для катоў, mint — каціная мята, pizza — піца для хазяйкі. */
export type Cargo = 'food' | 'toys' | 'mint' | 'pizza';
type Content = {/** Колькі разоў можна ўзяць зубамі. */ portions: number; label: string; /** Што кажа кот, калі адкрыў. */ words: string; /** Што кажа кот, калі бярэ. */ bite: string};
export const CARGO: Record<Cargo, Content> = {
  food: {portions: 6, label: 'з\'есці корм', words: 'Корм!', bite: 'Ням'},
  toys: {portions: 0, label: '', words: 'Цацкі!', bite: ''},
  mint: {portions: 5, label: 'панюхаць мяту', words: 'Каціная мята!', bite: 'Мр-р-мяў!'},
  pizza: {portions: 4, label: 'украсці піцу', words: 'Піца!', bite: 'Ням-ням'},
};
const KINDS = Object.keys(CARGO) as Cargo[];

const createKibble = () => {
  const heap = new Group();
  const [brown, dark] = [toon('#a8713f'), toon('#8a5630')];
  const mound = new Mesh(new SphereGeometry(1, 22, 12), brown);
  mound.scale.set(0.135, 0.06, 0.095);
  heap.add(mound);
  for (let i = 0; i < 46; i++) {
    const [a, r] = [i * 2.4, Math.sqrt((i + 0.5) / 46)];
    const kibble = new Mesh(new SphereGeometry(0.0125, 8, 6), i % 3 ? brown : dark);
    kibble.scale.y = 0.7;
    kibble.position.set(Math.cos(a) * r * 0.128, 0.06 * Math.sqrt(Math.max(0, 1 - r * r * 0.9)), Math.sin(a) * r * 0.089);
    heap.add(kibble);
  }
  return heap;
};
const createMint = () => {
  const mint = new Group();
  const greens = ['#6fa35c', '#86b96c', '#568c4e'].map((color) => toon(color));
  for (let i = 0; i < 34; i++) {
    const [a, r] = [i * 2.4, Math.sqrt((i + 0.5) / 34)];
    const leaf = new Mesh(new SphereGeometry(1, 8, 6), greens[i % 3]);
    leaf.scale.set(0.022, 0.006, 0.013);
    leaf.position.set(Math.cos(a) * r * 0.12, 0.03 + 0.045 * (1 - r * r) + (i % 4) * 0.004, Math.sin(a) * r * 0.085);
    leaf.rotation.set(Math.sin(i) * 0.7, i, Math.cos(i * 1.7) * 0.7);
    mint.add(leaf);
  }
  return mint;
};
/** Чатыры кавалкі: іх крадуць па адным. */
const createPizza = () => {
  const pizza = new Group();
  for (let i = 0; i < 4; i++) {
    const slice = new Group();
    const [from, long] = [(i * Math.PI) / 2 + 0.03, Math.PI / 2 - 0.06];
    const crust = new Mesh(new CylinderGeometry(0.098, 0.094, 0.014, 14, 1, false, from, long), toon('#d99b52', {side: 2}));
    const cheese = new Mesh(new CylinderGeometry(0.084, 0.084, 0.018, 14, 1, false, from, long), toon('#f4c95e', {side: 2}));
    slice.add(crust, cheese);
    for (const [turn, reach] of [[0.3, 0.055], [0.72, 0.062], [0.5, 0.028]]) {
      const salami = new Mesh(new CylinderGeometry(0.013, 0.013, 0.004, 12), toon('#c04450'));
      const angle = from + long * turn;
      salami.position.set(Math.sin(angle) * reach, 0.011, Math.cos(angle) * reach);
      slice.add(salami);
    }
    pizza.add(slice);
  }
  pizza.position.y = 0.05;
  return pizza;
};

const createOpenBox = () => {
  const box = new Group();
  const add = (w: number, h: number, d: number, x: number, y: number, z: number, tilt = 0) => {
    const side = new Mesh(new RoundedBoxGeometry(w, h, d, 1, 0.003), toon('#c99a66'));
    side.position.set(x, y, z);
    side.rotation.z = tilt;
    side.castShadow = side.receiveShadow = true;
    box.add(side);
  };
  add(0.3, 0.01, 0.22, 0, 0.005, 0);
  for (const s of [-1, 1]) {
    add(0.3, 0.17, 0.01, 0, 0.09, s * 0.105);
    add(0.01, 0.17, 0.22, s * 0.145, 0.09, 0);
    add(0.1, 0.008, 0.21, s * 0.192, 0.165, 0, s * -0.35);
  }
  return box;
};

type World = {
  hit: Hit;
  /** Кот паеў. */ onEat: (name: CatName) => void;
  /** Цацкі выскокваюць са скрынкі. */ onToys: (at: {x: number; y: number; z: number}) => void;
  /** Кот нанюхаўся мяты. */ onMint: (name: CatName) => void;
  annoy: (trick: Trick, by: CatName) => void; say: (name: CatName, words: string) => void; random?: () => number;
};
/** Пасылка кур'ера. Што ў ёй, відаць толькі тады, калі адкрыеш. */
export const createParcels = ({hit, onEat, onToys, onMint, annoy, say, random = Math.random}: World) => {
  const object = new Group();
  const closed = createParcel();
  closed.position.y = 0.1;
  const box = createOpenBox();
  const inside: Partial<Record<Cargo, Object3D>> = {food: createKibble(), mint: createMint(), pizza: createPizza()};
  box.add(...Object.values(inside));
  object.add(closed, box);
  object.position.set(PARCEL_SPOT.x, 0, PARCEL_SPOT.z);
  object.rotation.y = -Math.PI / 2;
  let state: 'none' | 'closed' | 'open' = 'none';
  let cargo: Cargo = 'food';
  let left = 0;
  let eaten = 0;
  let opened = 0;
  const show = () => {
    closed.visible = state === 'closed';
    box.visible = state === 'open';
    for (const kind of KINDS) if (inside[kind]) inside[kind].visible = kind === cargo && left > 0;
    inside.food!.position.y = 0.03 + (left / CARGO.food.portions) * 0.09;
    inside.mint!.position.y = (left / CARGO.mint.portions) * 0.05;
    inside.pizza!.children.forEach((slice, i) => (slice.visible = i < left));
  };
  show();
  const isNear = ({position}: Visitor) => position.x < 0.67 && position.z > 4.6;
  return {
    object,
    get eaten() {
      return eaten;
    },
    /** Колькі пасылак адкрылі каты і хазяйка. */
    get opened() {
      return opened;
    },
    get cargo() {
      return cargo;
    },
    get isHere() {
      return state !== 'none';
    },
    /** Без падказкі, што ўнутры, змесціва выпадковае, але не тое самае, што мінулы раз. */
    deliver: (what?: Cargo) => {
      const others = KINDS.filter((kind) => kind !== cargo || state === 'none');
      cargo = what ?? others[Math.floor(random() * others.length)];
      state = 'closed';
      left = 0;
      show();
      hit('thud', 2);
    },
    /** Пасылку адкрывае хазяйка: корм яна адразу раздае. null — адкрываць няма чаго. */
    unpack: (): Cargo | null => {
      if (state !== 'closed') return null;
      state = 'open';
      opened++;
      left = cargo === 'food' ? 0 : CARGO[cargo].portions;
      show();
      hit('crack', 1);
      if (cargo === 'toys') onToys({...PARCEL_SPOT, y: TOP});
      return cargo;
    },
    get isClosed() {
      return state === 'closed';
    },
    paw: (cat: Visitor): Extra[] => (state !== 'closed' || !isNear(cat) || cat.height > 0.15 ? [] : [{at: {...PARCEL_SPOT, y: TOP}, radius: 0.13, label: 'адкрыць пасылку', isLow: true, act: () => {
      state = 'open';
      opened++;
      left = CARGO[cargo].portions;
      show();
      hit('crack', 1);
      say(cat.name, CARGO[cargo].words);
      if (cargo === 'toys') onToys({...PARCEL_SPOT, y: TOP});
      return null;
    }}]),
    teeth: (cat: Visitor): Extra[] => (state !== 'open' || left === 0 || !isNear(cat) ? [] : [{at: {...PARCEL_SPOT, y: TOP}, radius: 0.1, label: CARGO[cargo].label, isLow: true, act: () => {
      left--;
      if (cargo === 'mint') onMint(cat.name);
      else {
        onEat(cat.name);
        eaten++;
      }
      // піца была для хазяйкі
      if (cargo === 'pizza') annoy('dish', cat.name);
      if (cargo !== 'food') say(cat.name, CARGO[cargo].bite);
      show();
      return null;
    }}]),
    tidy: () => {
      state = 'none';
      left = eaten = opened = 0;
      show();
    },
  };
};
