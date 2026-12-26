import {CylinderGeometry, Group, Mesh, SphereGeometry, TorusGeometry} from 'three';
import {toon} from '../../art-style';
import {HALL_CLOSET, HALL_CLOSET_SIDE, HALL_SHELF, PARCEL, POUF, RACK, RACK_SIDE} from '../layout';
import {box, createUpright, cylinder, slab, solid} from '../parts';
import {HEIGHT, WALLS} from '../plan';
import {addSkin, BLACK} from '../shell';
import type {Shell} from '../shell';
import {createOak} from '../textures';

const CLOSET = '#e2d8ca';
const LINE = '#7d746a';

export const createHall = ({walls}: Shell) => {
  const hall = new Group();
  // белыя шафы з доўгімі чорнымі ручкамі
  const back = createUpright(HALL_CLOSET);
  back.object.add(slab(HALL_CLOSET, 0, HEIGHT, CLOSET, 0.006), box([0.008, HEIGHT - 0.04, 0.006], [-1.54, 0.02, HALL_CLOSET.minZ - 0.002], LINE, 0.002), box([0.024, 0.95, 0.03], [-1.6, 0.75, HALL_CLOSET.minZ - 0.015], BLACK, 0.006), box([0.024, 0.95, 0.03], [-1.48, 0.75, HALL_CLOSET.minZ - 0.015], BLACK, 0.006));
  const side = createUpright(HALL_CLOSET_SIDE);
  side.object.add(slab(HALL_CLOSET_SIDE, 0, HEIGHT, CLOSET, 0.006), box([0.006, HEIGHT - 0.04, 0.008], [HALL_CLOSET_SIDE.maxX + 0.002, 0.02, 5.15], LINE, 0.002), box([0.03, 0.95, 0.024], [HALL_CLOSET_SIDE.maxX + 0.015, 0.75, 5.08], BLACK, 0.006));
  // дубовая панэль з гаплікамі, парасон, пуф
  addSkin(walls.hallBack, 'minZ', [-0.99, -0.52], {map: createOak(), size: [0.62, 2.7]});
  const wall = WALLS.hallBack.minZ;
  for (const x of [-0.9, -0.76, -0.62]) walls.hallBack.object.add(box([0.02, 0.05, 0.06], [x, 1.62, wall - 0.035], BLACK, 0.006));
  walls.hallBack.object.add(cylinder(0.035, 0.008, 0.6, [-0.9, 1.03, wall - 0.06], '#3b3a44'), box([0.2, 0.34, 0.07], [-0.66, 1.3, wall - 0.07], '#b5505a', 0.03));
  hall.add(slab(POUF, 0, 0.42, '#c7b9a8', 0.06));

  // цёмна-сіняя кансоль за перагародкай, сухацветы
  hall.add(slab(HALL_SHELF, 0.74, 0.92, '#33525f', 0.008), cylinder(0.05, 0.04, 0.16, [-0.95, 0.92, 4.69], '#2f2e36'));
  // ножкі: калі перагародка апушчаная, кансоль не вісіць у паветры
  for (const x of [HALL_SHELF.minX + 0.03, HALL_SHELF.maxX - 0.03]) hall.add(box([0.024, 0.74, 0.16], [x, 0, 4.69], BLACK, 0.004));
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9;
    const twig = cylinder(0.004, 0.004, 0.34, [-0.95 + Math.cos(a) * 0.05, 1.05, 4.69 + Math.sin(a) * 0.03], '#8a6b4c');
    twig.rotation.set(Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.3);
    const bloom = solid(new Mesh(new SphereGeometry(0.028, 10, 8), toon(i % 2 ? '#d9b27a' : '#c77a5a')));
    bloom.position.set(-0.95 + Math.cos(a) * 0.12, 1.38 + (i % 3) * 0.04, 4.69 + Math.sin(a) * 0.05);
    hall.add(twig, bloom);
  }
  hall.add(box([0.12, 0.02, 0.09], [-1.4, 0.92, 4.69], '#c99a66'), box([0.05, 0.015, 0.03], [-1.6, 0.92, 4.7], '#d9b27a'));

  // люстэрка каля ўваходу, дыванок, боты
  const mirror = WALLS.bathHall.minX;
  walls.bathHall.object.add(box([0.02, 2.4, 0.9], [mirror - 0.011, 0.12, 5.8], BLACK, 0.004), box([0.008, 2.35, 0.85], [mirror - 0.022, 0.145, 5.8], '#b9d3da', 0.002));
  hall.add(box([0.78, 0.016, 0.46], [0.03, 0, 6.02], '#6d6670', 0.006));
  for (const [x, z, turn] of [[-0.3, 6.12, 0.1], [-0.19, 6.1, -0.12]]) {
    const boot = new Group();
    boot.add(box([0.09, 0.09, 0.25], [0, 0, 0], '#8a5a3c', 0.035), box([0.085, 0.24, 0.1], [0, 0.03, 0.07], '#8a5a3c', 0.035), box([0.095, 0.04, 0.11], [0, 0.24, 0.07], '#efe2cc', 0.018));
    boot.position.set(x, 0.01, z);
    boot.rotation.y = turn;
    hall.add(boot);
  }
  return {object: hall, uprights: [back, side]};
};

/** Вешалкі з адзеннем, скрынкі, доўгае люстэрка. */
export const createWardrobe = ({walls}: Shell) => {
  const wardrobe = new Group();
  const colors = ['#8c5a5e', '#c9b79c', '#4d6b73', '#e4dacb', '#6e6272', '#b98a5c', '#3b4a5a', '#d6a9a0', '#7c8a72'];
  const wood = '#d3bfa4';
  const main = createUpright(RACK);
  const side = createUpright(RACK_SIDE);
  const {minX, maxX, minZ, maxZ} = RACK;
  const z = (minZ + maxZ) / 2 + 0.04;
  main.object.add(slab({minX, maxX, minZ: maxZ - 0.02, maxZ}, 0, 2.25, wood, 0.004), slab({minX, maxX, minZ, maxZ}, 2.2, 2.25, wood, 0.004), slab({minX, maxX, minZ, maxZ}, 0.02, 0.07, wood, 0.004), slab({minX, maxX, minZ, maxZ}, 1.82, 1.86, wood, 0.004));
  for (let i = 0; i <= 3; i++) main.object.add(box([0.03, 2.2, 0.53], [minX + 0.02 + ((maxX - minX - 0.04) / 3) * i, 0.02, (minZ + maxZ) / 2], wood, 0.004));
  const rod = new Mesh(new CylinderGeometry(0.012, 0.012, maxX - minX - 0.05, 10), toon('#8d9099'));
  rod.rotation.z = Math.PI / 2;
  rod.position.set((minX + maxX) / 2, 1.74, z);
  main.object.add(rod);
  for (let i = 0; i < 30; i++) {
    if (i % 10 === 0) continue;
    const length = 0.75 + ((i * 7) % 5) * 0.09;
    main.object.add(box([0.05, length, 0.4], [minX + 0.02 + ((maxX - minX - 0.04) / 30) * i, 1.7 - length, z], colors[(i * 5) % colors.length], 0.022));
  }
  for (let i = 0; i < 6; i++) main.object.add(box([0.36, 0.24, 0.38], [minX + 0.26 + i * 0.46, 1.86, z], i % 2 ? '#e4dacb' : '#c9b79c', 0.012), box([0.3, 0.1, 0.22], [minX + 0.26 + i * 0.46, 0.07, z], colors[(i * 2 + 1) % colors.length], 0.03));
  // паліцы збоку
  const r = RACK_SIDE;
  side.object.add(slab({...r, maxX: r.minX + 0.02}, 0, 2.25, wood, 0.004));
  for (let i = 0; i < 6; i++) {
    side.object.add(slab(r, 0.02 + i * 0.44, 0.05 + i * 0.44, wood, 0.004));
    if (i < 5) for (const k of [0, 1]) side.object.add(box([0.34, 0.14 + ((i + k) % 3) * 0.06, 0.32], [(r.minX + r.maxX) / 2, 0.05 + i * 0.44, r.minZ + 0.23 + k * 0.4], colors[(i * 3 + k * 4) % colors.length], 0.03));
  }
  for (const at of [r.minZ + 0.012, r.maxZ - 0.012]) side.object.add(box([0.48, 2.25, 0.02], [(r.minX + r.maxX) / 2, 0, at], wood, 0.004));
  // люстэрка ў чорнай раме
  const wall = WALLS.bedroomWardrobe.maxZ;
  walls.bedroomWardrobe.object.add(box([0.9, 2.05, 0.02], [-4.62, 0.12, wall + 0.012], BLACK, 0.004), box([0.85, 2, 0.008], [-4.62, 0.145, wall + 0.024], '#b9d3da', 0.002));
  // скрынка з ёлачнымі цацкамі: на ёй можна сядзець
  const [px, pz] = [(PARCEL.minX + PARCEL.maxX) / 2, (PARCEL.minZ + PARCEL.maxZ) / 2];
  wardrobe.add(slab(PARCEL, 0, 0.32, '#c49a6c', 0.008), box([0.06, 0.004, 0.41], [px, 0.318, pz], '#e6d3b0', 0.001));
  const garland = new Mesh(new TorusGeometry(0.09, 0.022, 8, 20), toon('#c8323e'));
  garland.rotation.x = Math.PI / 2;
  garland.position.set(-3.5, 0.022, 5.45);
  wardrobe.add(garland);
  return {object: wardrobe, uprights: [main, side]};
};
