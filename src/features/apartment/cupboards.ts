import {CylinderGeometry, Group, Mesh} from 'three';
import type {Rect} from '../../shared/collision';
import {toon} from '../art-style';
import {createHinge} from './doors';
import type {Hinge} from './doors';
import {around, CUPBOARD_IDS, CUPBOARDS} from './layout';
import type {Cupboard, CupboardId} from './layout';
import {bake, box, cylinder, slab} from './parts';
import type {Size} from './parts';

const BLACK = '#26252b';
const BRASS = '#d9b27a';
const STEEL = '#8d959b';
/** Наколькі шырока адчыняюцца дзверы. */
const ANGLE = 1.75;

/** Высокая шафа з нішай за дзверкай. */
export const carved = (r: Rect, y0: number, y1: number, {hole, bottom, top}: Cupboard, color: string) => [
  ...around(r, hole).map((part) => slab(part, y0, y1, color, 0.001)), slab(hole, y0, bottom, color, 0.001), slab(hole, top, y1, color, 0.001),
];

type Look = {color: string; handle: {color: string; size: Size; /** Адлегласць ад краю дзверкі і ніз ручкі. */ inset: number; y: number}};
const LOOKS: Record<CupboardId, Look> = {
  closet: {color: '#c6baa9', handle: {color: BLACK, size: [0.025, 0.95, 0.03], inset: 0.03, y: 0.12}},
  hall: {color: '#e2d8ca', handle: {color: BLACK, size: [0.024, 0.95, 0.03], inset: 0.056, y: 0.75}},
  fridge: {color: '#c4cacf', handle: {color: STEEL, size: [0.02, 0.5, 0.03], inset: 0.04, y: 0.9}},
  counter: {color: '#386371', handle: {color: BRASS, size: [0.3, 0.014, 0.02], inset: 0.25, y: 0.78}},
  wall: {color: '#e4dacb', handle: {color: BRASS, size: [0.014, 0.12, 0.02], inset: 0.04, y: 1.55}},
};

/** Палатно ў каардынатах завесаў: зачыненае ляжыць роўна па фасадзе. */
const createLeaf = (id: CupboardId) => {
  const {side, leaf, hole}: Cupboard = CUPBOARDS[id];
  const {color, handle} = LOOKS[id];
  const width = leaf.to - leaf.from;
  const way = leaf.hinge === 'from' ? 1 : -1;
  const object = new Group();
  /** along — адлегласць ад завесаў, out — наперад ад фасада. */
  const add = (long: number, high: number, deep: number, along: number, y: number, out: number, paint: string, radius = 0.004) =>
    object.add(side === 'minZ' ? box([long, high, deep], [way * along, y, -out], paint, radius) : box([deep, high, long], [-out, y, way * along], paint, radius));
  add(width - 0.006, leaf.y1 - leaf.y0, 0.018, width / 2, leaf.y0, 0.004, color);
  const [long, high, deep] = handle.size;
  add(long, high, deep, width - handle.inset, handle.y, 0.024, handle.color, 0.006);
  if (id === 'fridge') {
    for (const [along, y, paint] of [[0.18, 1.5, '#d8343f'], [0.33, 1.56, '#f0d29a'], [0.28, 1.4, '#3a7d5c']] as const) add(0.05, 0.05, 0.012, along, y, 0.018, paint);
    // паліцы на дзверцы з бутэлькамі
    for (const y of [0.95, 1.4]) {
      add(width - 0.1, 0.05, 0.07, width / 2, y, -0.045, '#eef3f5');
      for (const [along, paint] of [[0.16, '#f3efe6'], [0.27, '#d98b45'], [0.38, '#8fb7a0']] as const) add(0.055, 0.15, 0.05, along, y + 0.03, -0.045, paint, 0.02);
    }
  }
  bake(object);
  const at = leaf.hinge === 'from' ? leaf.from : leaf.to;
  // ад завесаў палатно адыходзіць у пакой, а не ў шафу
  const turn = side === 'minZ' ? way * ANGLE : -way * ANGLE;
  return createHinge(object, side === 'minZ' ? [at, 0, hole.minZ] : [hole.minX, 0, at], 'y', turn, 1.9);
};

/** Што заўсёды ляжыць унутры: адзенне, скрынкі, посуд, прадукты. */
const createInside = (id: CupboardId) => {
  const inside = new Group();
  const {hole, bottom, top, shelf}: Cupboard = CUPBOARDS[id];
  const {minX, maxX, minZ, maxZ} = hole;
  const [x, z] = [(minX + maxX) / 2, (minZ + maxZ) / 2];
  const lining = {closet: '#a89a88', hall: '#c9bdac', fridge: '#eaf2f5', counter: '#5d7f86', wall: '#c9bdac'}[id];
  const back = id === 'counter' || id === 'wall' ? {...hole, minX: maxX - 0.006} : {...hole, minZ: maxZ - 0.006};
  const board = (y: number) => inside.add(slab(id === 'counter' || id === 'wall' ? {...hole, minX: minX + 0.03} : {...hole, minZ: minZ + 0.03}, y - 0.018, y, id === 'fridge' ? '#d3e2e8' : '#d3bfa4', 0.002));
  inside.add(slab(back, bottom, top, lining, 0.001));
  if (shelf - bottom > 0.05) board(shelf);
  if (id === 'closet' || id === 'hall') {
    board(shelf + 0.42);
    const rod = new Mesh(new CylinderGeometry(0.01, 0.01, maxX - minX, 8), toon('#8d9099'));
    rod.rotation.z = Math.PI / 2;
    rod.position.set(x, shelf - 0.09, z);
    inside.add(rod);
    const colors = id === 'closet' ? ['#8c5a5e', '#4d6b73', '#e4dacb', '#6e6272', '#b98a5c'] : ['#3b4a5a', '#b5505a', '#7c8a72', '#c9b79c', '#5d7f73'];
    colors.forEach((color, i) => inside.add(box([0.05, 0.62 + (i % 3) * 0.09, 0.36], [minX + 0.05 + ((maxX - minX - 0.1) / 4) * i, shelf - 0.74 - (i % 3) * 0.09, z + 0.03], color, 0.022)));
    for (const [i, color] of ['#c9b79c', '#d6a9a0'].entries()) inside.add(box([0.17, 0.08 + i * 0.03, 0.24], [x + (i ? 0.1 : -0.09), shelf + 0.42, z], color, 0.03));
    inside.add(box([0.3, 0.17, 0.2], [x, shelf + 0.62, z + 0.05], '#c49a6c', 0.008), box([0.14, 0.09, 0.2], [x - 0.09, bottom, z], '#8a5a3c', 0.03), box([0.14, 0.09, 0.2], [x + 0.09, bottom, z], '#35363f', 0.03));
  } else if (id === 'fridge') {
    for (const y of [1.0, 1.52, 1.76]) board(y);
    inside.add(cylinder(0.09, 0.08, 0.1, [x - 0.12, 1.52, z], '#c04450'), cylinder(0.05, 0.05, 0.16, [x + 0.14, 1.52, z - 0.08], '#f3efe6'), box([0.2, 0.06, 0.13], [x + 0.06, 1.76, z - 0.06], '#f0c96a', 0.01));
    for (const [i, color] of ['#7fa65c', '#e07a3a', '#c8323e', '#7fa65c'].entries()) inside.add(cylinder(0.035, 0.03, 0.06, [x - 0.17 + i * 0.11, 0.84, z - 0.12], color));
    inside.add(cylinder(0.11, 0.1, 0.07, [x + 0.02, 1.0, z - 0.04], '#7fa6a0'));
  } else if (id === 'counter') {
    for (const [dz, color, r] of [[-0.11, '#aeb6bb', 0.095], [0.1, '#c04450', 0.08]] as const) inside.add(cylinder(r, r, 0.12, [x - 0.08, bottom, z + dz], color), cylinder(r + 0.006, r + 0.006, 0.012, [x - 0.08, bottom + 0.12, z + dz], STEEL));
    inside.add(box([0.12, 0.2, 0.1], [x + 0.08, shelf, z + 0.14], '#e0b04e', 0.01));
  } else {
    board(1.84);
    for (let i = 0; i < 4; i++) inside.add(cylinder(0.036, 0.03, 0.08, [minX + 0.1, 1.84, minZ + 0.08 + i * 0.105], ['#a92f3c', '#f2e8de', '#7fa6a0', '#e0b04e'][i]));
    for (const [i, color] of ['#e4dacb', '#d9793f'].entries()) inside.add(box([0.08, 0.17, 0.08], [maxX - 0.08, shelf, minZ + 0.1 + i * 0.28], color, 0.008));
  }
  return bake(inside);
};

/** Шафы, якія можна адчыніць: дзверкі на завесах і тое, што за імі. */
export const createCupboards = () => {
  const object = new Group();
  const doors = Object.fromEntries(CUPBOARD_IDS.map((id) => [id, createLeaf(id)])) as Record<CupboardId, Hinge>;
  for (const id of CUPBOARD_IDS) object.add(createInside(id), doors[id].object);
  return {object, doors};
};
