import {CylinderGeometry, Group, Mesh, SphereGeometry, TorusGeometry} from 'three';
import {toon} from '../../art-style';
import {carved} from '../cupboards';
import {BED, CLOSET, CUPBOARDS, DESK, DESK_CHAIR, NIGHTSTAND, SILL, STOOL} from '../layout';
import {box, cloth, createUpright, curtain, cylinder, glowing, slab, solid, tiled, withoutInk} from '../parts';
import {HEIGHT, SILL_HEIGHT, WALLS} from '../plan';
import {BLACK} from '../shell';
import type {Shell} from '../shell';
import {createQuilt} from '../textures';

const VELVET = '#cdbdb0';
const OAK = '#b98a5c';

const createBed = () => {
  const bed = new Group();
  const {minX, maxX, minZ, maxZ} = BED;
  const depth = maxZ - minZ;
  bed.add(slab({minX, maxX, minZ, maxZ}, 0.03, 0.34, VELVET, 0.04));
  // узгалоўе з мяккіх квадратаў
  const columns = 4;
  for (let c = 0; c < columns; c++) for (let row = 0; row < 2; row++) bed.add(box([0.13, 0.42, depth / columns - 0.006], [maxX - 0.06, 0.3 + row * 0.42, minZ + (depth / columns) * (c + 0.5)], VELVET, 0.05));
  // сцёганае пакрывала звісае з краёў
  const quilt = createQuilt();
  const size = [0.34, 0.34] as const;
  const [from, to] = [minX - 0.015, maxX - 0.13];
  bed.add(slab({minX: from + 0.012, maxX: to, minZ: minZ - 0.004, maxZ: maxZ + 0.004}, 0.26, 0.505, '#a9a4ae', 0.05));
  const cover = tiled(to - from - 0.06, depth - 0.06, quilt, size);
  cover.rotation.x = -Math.PI / 2;
  cover.position.set((from + to) / 2, 0.509, (minZ + maxZ) / 2);
  bed.add(cover);
  for (const s of [-1, 1]) {
    const side = tiled(to - from - 0.08, 0.2, quilt, size);
    side.rotation.y = s > 0 ? 0 : Math.PI;
    side.position.set((from + to) / 2, 0.36, s > 0 ? maxZ + 0.008 : minZ - 0.008);
    bed.add(side);
  }
  const foot = tiled(depth - 0.08, 0.2, quilt, size);
  foot.rotation.y = -Math.PI / 2;
  foot.position.set(from + 0.008, 0.36, (minZ + maxZ) / 2);
  bed.add(foot);
  // падушкі пад пакрывалам і складзены плед на ўзгалоўі
  for (const s of [-1, 1]) bed.add(box([0.4, 0.1, 0.6], [maxX - 0.36, 0.47, (minZ + maxZ) / 2 + s * 0.35], '#b3adb7', 0.05));
  bed.add(box([0.17, 0.34, 0.36], [maxX - 0.06, 0.82, maxZ - 0.24], '#8f8997', 0.03));
  return bed;
};

const createDesk = () => {
  const desk = new Group();
  const {maxX, minZ, maxZ} = DESK;
  const middle = (minZ + maxZ) / 2;
  desk.add(slab(DESK, 0.735, 0.77, OAK, 0.015), box([0.09, 0.7, 0.14], [-3.12, 0.03, middle], BLACK), box([0.62, 0.035, 0.09], [-3.18, 0, middle], BLACK), box([0.5, 0.03, 0.8], [-3.12, 0.7, middle], BLACK));
  // манітор; клавіятура, кубак і кнігі — у things.ts
  desk.add(box([0.04, 0.36, 0.62], [maxX - 0.16, 0.9, middle], '#17171f', 0.012), box([0.006, 0.32, 0.58], [maxX - 0.183, 0.92, middle], '#31476a', 0.002), box([0.03, 0.16, 0.05], [maxX - 0.14, 0.77, middle], '#8d9099'), box([0.18, 0.012, 0.24], [maxX - 0.17, 0.77, middle], '#8d9099'));
  // крэсла на колцах
  const chair = new Group();
  chair.add(box([0.44, 0.07, 0.44], [0, 0.39, 0], '#d6cabc', 0.03), box([0.06, 0.5, 0.4], [-0.24, 0.48, 0], '#d6cabc', 0.03), cylinder(0.025, 0.025, 0.3, [0, 0.09, 0], '#c7ccd0'));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const leg = box([0.25, 0.025, 0.035], [Math.cos(a) * 0.13, 0.08, Math.sin(a) * 0.13], '#c7ccd0', 0.01);
    leg.rotation.y = -a;
    const wheel = solid(new Mesh(new CylinderGeometry(0.03, 0.03, 0.03, 14), toon(BLACK)));
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(Math.cos(a) * 0.25, 0.03, Math.sin(a) * 0.25);
    chair.add(leg, wheel);
  }
  chair.position.set(DESK_CHAIR.x, 0, DESK_CHAIR.z);
  desk.add(chair);
  return desk;
};

/** Люстра: пяць белых шароў на чорным коле. */
const createChandelier = () => {
  const chandelier = new Group();
  const y = 1.95;
  const ring = new Mesh(new TorusGeometry(0.26, 0.014, 8, 36, Math.PI * 1.5), toon(BLACK));
  ring.rotation.x = Math.PI / 2;
  chandelier.add(ring, cylinder(0.006, 0.006, HEIGHT - y, [0, 0, 0], BLACK));
  for (const [a, dy, r] of [[0.1, -0.09, 0.1], [1.2, 0.07, 0.085], [2.4, -0.06, 0.085], [3.5, 0.03, 0.1], [4.6, -0.02, 0.09]]) {
    const globe = new Mesh(new SphereGeometry(r, 20, 16), toon('#f6f1ea', {emissive: '#ffe2b8', emissiveIntensity: 0.35}));
    globe.position.set(Math.cos(a) * 0.3, dy, Math.sin(a) * 0.3);
    chandelier.add(globe);
  }
  chandelier.position.set(-4.284, y, 2.1);
  chandelier.traverse((o) => (o.castShadow = false));
  return chandelier;
};

export const createBedroom = ({walls, openings}: Shell) => {
  const bedroom = new Group();
  bedroom.add(createBed(), createDesk(), createChandelier());
  // тумбачка
  const {minX, minZ, maxZ} = NIGHTSTAND;
  bedroom.add(slab(NIGHTSTAND, 0.03, 0.46, '#a39d98'), box([0.012, 0.18, 0.36], [minX - 0.003, 0.25, (minZ + maxZ) / 2], '#b7b1ab', 0.004));
  // зэдлік
  const {x, z, size} = STOOL;
  bedroom.add(box([size, 0.035, size], [x, 0.415, z], OAK));
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) bedroom.add(box([0.035, 0.42, 0.035], [x + sx * (size / 2 - 0.03), 0, z + sz * (size / 2 - 0.03)], OAK));
  // падваконне
  bedroom.add(slab({...SILL, minX: SILL.minX - 0.04, maxX: SILL.maxX + 0.04, minZ: -0.2}, SILL_HEIGHT - 0.035, SILL_HEIGHT, '#c08b54', 0.01));
  for (let i = 0; i < 5; i++) walls.bedroomCorner.object.add(cylinder(0.024, 0.024, 1.75, [-5.69 + i * 0.066, 0.2, 0.08], '#f6efe8'));
  walls.bedroomCorner.object.add(box([0.34, 0.05, 0.06], [-5.558, 0.22, 0.08], '#f6efe8'), box([0.34, 0.05, 0.06], [-5.558, 1.87, 0.08], '#f6efe8'));
  const drape = curtain(0.72, 2.58, 9, 0.035, cloth('#bba898'));
  drape.position.set(-3.94, 1.33, 0.31);
  // без цені: столі няма, і карніз кідаў бы паласу на ложак
  const rail = box([1.9, 0.03, 0.04], [-4.4, 2.63, 0.3], '#efe6dd');
  rail.castShadow = false;
  openings.bedroomWindow.object.add(drape, rail);

  // чорная палічка з падсветкай над сталом
  const face = WALLS.tv.minX;
  walls.tv.object.add(slab({minX: face - 0.3, maxX: face, minZ: 0.62, maxZ: 1.36}, 1.5, 1.93, '#33323a', 0.008), box([0.012, 0.4, 0.34], [face - 0.302, 1.515, 1.18], '#45434d', 0.004), box([0.012, 0.18, 0.34], [face - 0.302, 1.73, 0.81], '#17171c', 0.002), box([0.012, 0.16, 0.34], [face - 0.302, 1.525, 0.81], '#17171c', 0.002));
  const strip = new Mesh(new CylinderGeometry(0.008, 0.008, 0.7, 6), glowing('#ffdca6', 1.6));
  strip.rotation.x = Math.PI / 2;
  strip.position.set(face - 0.15, 1.49, 0.99);
  walls.tv.object.add(withoutInk(strip));

  // высокая шафа
  const closet = createUpright(CLOSET);
  const front = CLOSET.minZ;
  closet.object.add(...carved(CLOSET, 0, HEIGHT, CUPBOARDS.closet, '#c6baa9'));
  const door = (CLOSET.maxX - CLOSET.minX) / 4;
  for (let i = 1; i < 4; i++) closet.object.add(box([0.008, HEIGHT - 0.04, 0.006], [CLOSET.minX + door * i, 0.02, front - 0.002], '#5d564f', 0.002));
  closet.object.add(box([CLOSET.maxX - CLOSET.minX - 0.02, 0.008, 0.006], [(CLOSET.minX + CLOSET.maxX) / 2, 2.05, front - 0.002], '#5d564f', 0.002));
  for (const i of [1, 3.06]) closet.object.add(box([0.025, 0.95, 0.03], [CLOSET.minX + door * i, 0.12, front - 0.015], BLACK, 0.006));
  return {object: bedroom, uprights: [closet]};
};
