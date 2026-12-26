import {Group, Mesh, PointLight, TorusGeometry} from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {toon} from '../../art-style';
import {around, BASIN, COUNTER_X, COUNTER_Z, FRIDGE, OVENS} from '../layout';
import {box, createUpright, cylinder, glowing, slab, withoutInk} from '../parts';
import {HEIGHT} from '../plan';
import {addSkin} from '../shell';
import type {Shell} from '../shell';
import {createTileFloor} from '../textures';

const GREEN = '#2f5560';
const FRONT = '#386371';
const BRASS = '#d9b27a';
const TOP = 0.905;

export const createKitchen = ({walls}: Shell) => {
  const kitchen = new Group();
  const right = 2.69;
  const back = 2.864;
  // высокая шафа з мікрахвалеўкай і духоўкай
  const ovens = createUpright(OVENS);
  const x = OVENS.minX;
  ovens.object.add(
    slab(OVENS, 0, HEIGHT, GREEN),
    box([0.02, 0.6, 0.58], [x - 0.004, 0.62, 0.36], '#1c232b'), box([0.02, 0.38, 0.58], [x - 0.004, 1.25, 0.36], '#232c35'), box([0.012, 0.24, 0.34], [x - 0.012, 1.32, 0.29], '#3b4853'),
    box([0.035, 0.02, 0.5], [x - 0.03, 1.13, 0.36], '#c7ccd0'), box([0.012, 0.34, 0.44], [x - 0.012, 0.7, 0.36], '#33404a'), box([0.012, 0.5, 0.62], [x - 0.003, 0.08, 0.35], FRONT, 0.004), box([0.012, 0.96, 0.62], [x - 0.003, 1.68, 0.35], FRONT, 0.004),
  );
  // халадзільнік пад шафкай
  const fridge = createUpright(FRIDGE);
  const [fx, fz] = [(FRIDGE.minX + FRIDGE.maxX) / 2, FRIDGE.minZ];
  fridge.object.add(
    slab(FRIDGE, 0, HEIGHT, GREEN), box([0.6, 1.98, 0.02], [fx, 0.03, fz - 0.004], '#c4cacf', 0.01), box([0.6, 0.012, 0.024], [fx, 0.78, fz - 0.004], '#8d959b', 0.002),
    box([0.02, 0.5, 0.03], [fx + 0.26, 0.9, fz - 0.03], '#8d959b'), box([0.62, 0.6, 0.012], [fx, 2.06, fz - 0.003], FRONT, 0.004),
  );
  // магніты і малюнак
  for (const [dx, y, color] of [[-0.12, 1.5, '#d8343f'], [0.03, 1.56, '#f0d29a'], [-0.02, 1.4, '#3a7d5c']] as const) fridge.object.add(box([0.05, 0.05, 0.012], [fx + dx, y, fz - 0.018], color, 0.004));

  // ніжнія шафы літарай «Г» са стальніцай
  const side = {minX: COUNTER_X + 0.03, maxX: right, minZ: 0.69, maxZ: back};
  const short = {minX: FRIDGE.maxX, maxX: COUNTER_X + 0.05, minZ: COUNTER_Z + 0.03, maxZ: back};
  // пад мыйкай шафы ніжэйшыя, а ў стальніцы выразаная дзірка
  const under = BASIN.bottom - 0.02;
  kitchen.add(slab(side, 0, under, GREEN), slab(short, 0, under, GREEN));
  for (const r of [...around(side, BASIN), ...around({...short, maxX: side.minX}, BASIN)]) kitchen.add(slab(r, under, 0.86, GREEN, 0.001));
  for (const r of [...around({...side, minX: COUNTER_X}, BASIN), ...around({...short, minZ: COUNTER_Z, maxX: COUNTER_X}, BASIN)]) kitchen.add(slab(r, 0.86, TOP, '#e9dfd3', 0.001));
  for (let i = 0; i < 3; i++) kitchen.add(box([0.016, 0.76, 0.5], [side.minX - 0.004, 0.06, 0.96 + i * 0.52], FRONT), box([0.02, 0.014, 0.3], [side.minX - 0.02, 0.78, 0.96 + i * 0.52], BRASS));
  for (let i = 0; i < 2; i++) kitchen.add(box([0.33, 0.76, 0.016], [1.53 + i * 0.36, 0.06, short.minZ - 0.004], FRONT), box([0.2, 0.014, 0.02], [1.53 + i * 0.36, 0.78, short.minZ - 0.02], BRASS));
  // пліта
  const hobX = 2.38;
  kitchen.add(box([0.46, 0.012, 0.56], [hobX, TOP, 1.2], '#20242b'));
  for (const [dx, dz] of [[-0.11, -0.13], [0.11, -0.13], [-0.11, 0.13], [0.11, 0.13]]) {
    const ring = new Mesh(new TorusGeometry(0.075, 0.006, 6, 24), toon('#77808c'));
    ring.rotation.x = Math.PI / 2;
    ring.position.set(hobX + dx, 0.92, 1.2 + dz);
    kitchen.add(ring);
  }
  // мыйка з кранам
  const steel = '#aeb6bb';
  const inner = {minX: BASIN.minX + 0.012, maxX: BASIN.maxX - 0.012, minZ: BASIN.minZ + 0.012, maxZ: BASIN.maxZ - 0.012};
  kitchen.add(slab(BASIN, under, BASIN.bottom, '#8d979e', 0.002), cylinder(0.026, 0.026, 0.003, [1.98, BASIN.bottom, 2.56], '#59636b'));
  for (const r of around(BASIN, inner)) kitchen.add(slab(r, BASIN.bottom - 0.01, TOP + 0.004, steel, 0.001));
  kitchen.add(cylinder(0.014, 0.014, 0.26, [1.98, TOP, 2.79], '#c7ccd0'), box([0.016, 0.016, 0.075], [2.0, 1.0, 2.76], '#c7ccd0', 0.006));
  const spout = new Mesh(new TorusGeometry(0.07, 0.012, 8, 16, Math.PI), toon('#c7ccd0'));
  spout.rotation.y = Math.PI / 2;
  spout.position.set(1.98, TOP + 0.26, 2.72);
  kitchen.add(spout);

  // фартух і верхнія шафы вісяць на сценах
  const terrazzo = {map: createTileFloor(), size: [0.6, 0.6]} as const;
  addSkin(walls.kitchenOuter, 'minX', [0.69, back], terrazzo, [0.9, 1.5]);
  addSkin(walls.kitchenToilet, 'minZ', [FRIDGE.maxX, right], terrazzo, [0.9, 1.5]);
  const light = '#e4dacb';
  walls.kitchenOuter.object.add(slab({minX: 2.37, maxX: right, minZ: 0.69, maxZ: back}, 1.5, HEIGHT, light));
  walls.kitchenToilet.object.add(slab({minX: FRIDGE.maxX, maxX: 2.38, minZ: 2.544, maxZ: back}, 1.5, HEIGHT, light));
  for (let i = 1; i < 4; i++) walls.kitchenOuter.object.add(box([0.006, 1.16, 0.008], [2.368, 1.52, 0.69 + i * 0.52], '#a99d8e', 0.002));
  walls.kitchenOuter.object.add(box([0.006, 0.008, 2.1], [2.368, 2.14, 1.76], '#a99d8e', 0.002));
  const strip = new Mesh(new RoundedBoxGeometry(0.03, 0.015, 2, 1, 0.005), glowing('#ffd9a0', 1.7));
  strip.position.set(2.45, 1.49, 1.72);
  walls.kitchenOuter.object.add(withoutInk(strip));
  const shine = new PointLight('#ffcf94', 0.5, 1.8, 1.4);
  shine.position.set(2.25, 1.4, 1.8);
  kitchen.add(shine);
  return {object: kitchen, uprights: [ovens, fridge]};
};
