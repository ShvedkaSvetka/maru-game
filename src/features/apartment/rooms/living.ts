import {
  ExtrudeGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry, PointLight, Shape, SphereGeometry, TorusGeometry,
} from 'three';
import type {Point} from '../../../shared/collision';
import {toon} from '../../art-style';
import {CHAIRS, CHAISE, CONSOLE, SOFA, TABLE} from '../layout';
import {box, cloth, curtain, cylinder, glowing, slab, solid, tiled, withoutInk} from '../parts';
import {HEIGHT, WALLS} from '../plan';
import {addSkin, BLACK} from '../shell';
import type {Shell} from '../shell';
import {createGingham, createOak, createRug} from '../textures';

const createSofa = () => {
  const sofa = new Group();
  const {width: w, depth: d} = SOFA;
  const fabric = '#dccbb6';
  const pillow = '#e8dac7';
  sofa.add(box([w - 0.03, 0.24, d - 0.03], [0, 0.07, 0], '#c9b59d', 0.05), box([0.26, 0.7, d], [w / 2 - 0.13, 0.07, 0], fabric, 0.1), box([w, 0.5, 0.2], [0, 0.07, -d / 2 + 0.1], fabric, 0.09), box([w, 0.5, 0.2], [0, 0.07, d / 2 - 0.1], fabric, 0.09));
  for (const s of [-1, 1]) sofa.add(box([w - 0.24, 0.17, (d - 0.4) / 2 - 0.01], [-0.12, 0.29, (s * (d - 0.4)) / 4], pillow, 0.06), box([0.2, 0.42, (d - 0.44) / 2], [w / 2 - 0.32, 0.42, (s * (d - 0.42)) / 4], pillow, 0.09));
  const cushion = box([0.13, 0.36, 0.36], [0, 0.46, -0.72], '#b5505a', 0.06);
  cushion.rotation.set(0.1, 0.35, 0.35);
  sofa.add(cushion);
  sofa.position.set(SOFA.x, 0, SOFA.z);
  // кароткі бок і плед, на якім спіць Цімка
  const {minX, maxX, minZ, maxZ} = CHAISE;
  const gingham = createGingham();
  const plaid = toon('#ffffff', {map: gingham});
  const group = new Group();
  group.add(
    sofa, slab({minX, maxX: maxX + 0.1, minZ, maxZ}, 0.07, 0.31, '#c9b59d', 0.05), slab({minX, maxX: maxX + 0.06, minZ, maxZ}, 0.29, 0.46, pillow, 0.06),
    slab({minX: minX - 0.012, maxX: maxX + 0.1, minZ: minZ + 0.12, maxZ: maxZ - 0.1}, 0.445, 0.475, plaid, 0.012), slab({minX: minX - 0.022, maxX: minX - 0.004, minZ: minZ + 0.12, maxZ: maxZ - 0.1}, 0.24, 0.47, plaid, 0.008),
  );
  for (const [x, z] of [[minX + 0.06, minZ + 0.06], [minX + 0.06, maxZ - 0.06], [-1.1, SOFA.z - 1.18], [-0.26, SOFA.z - 1.18], [-0.26, SOFA.z + 1.18], [-1.1, SOFA.z + 1.18]]) group.add(cylinder(0.022, 0.016, 0.08, [x, 0, z], '#8d6a4c'));
  return group;
};

const createDining = () => {
  const dining = new Group();
  const wood = '#a9794f';
  const top = '#b98a5e';
  dining.add(cylinder(TABLE.radius, TABLE.radius - 0.02, 0.035, [TABLE.x, 0.72, TABLE.z], top));
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    dining.add(cylinder(0.03, 0.02, 0.72, [TABLE.x + Math.cos(a) * 0.3, 0, TABLE.z + Math.sin(a) * 0.3], wood));
  }
  for (const {x, z, turn} of CHAIRS) {
    const chair = new Group();
    chair.add(box([0.42, 0.03, 0.4], [0, 0.43, 0], top, 0.014));
    for (const [dx, dz] of [[-0.17, -0.16], [0.17, -0.16], [-0.18, 0.16], [0.18, 0.16]]) chair.add(cylinder(0.017, 0.013, dz > 0 ? 0.7 : 0.43, [dx, 0, dz], wood));
    const back = solid(new Mesh(new TorusGeometry(0.21, 0.026, 10, 24, Math.PI), toon(top)));
    back.rotation.x = Math.PI / 2;
    back.position.set(0, 0.7, 0.05);
    chair.add(back);
    chair.position.set(x, 0, z);
    chair.rotation.y = turn;
    dining.add(chair);
  }
  return dining;
};

/** Чорнае кола з дымчатымі шарамі на двух прутах. */
const createChandelier = () => {
  const chandelier = new Group();
  const y = 1.92;
  const ring = new Mesh(new TorusGeometry(0.33, 0.012, 8, 40), toon(BLACK));
  ring.rotation.x = Math.PI / 2;
  chandelier.add(ring);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const [px, py, pz] = [Math.cos(a) * 0.39, i % 2 ? 0.05 : -0.04, Math.sin(a) * 0.39];
    const globe = new Mesh(new SphereGeometry(0.074, 18, 14), new MeshBasicMaterial({color: '#d9a868', transparent: true, opacity: 0.36, depthWrite: false}));
    const bulb = new Mesh(new SphereGeometry(0.024, 10, 8), glowing('#ffd58c', 2.2));
    globe.position.set(px, py, pz);
    bulb.position.set(px, py, pz);
    chandelier.add(withoutInk(globe), withoutInk(bulb), cylinder(0.02, 0.02, 0.04, [Math.cos(a) * 0.335, py - 0.02, Math.sin(a) * 0.335], '#9a7a48'));
  }
  for (const s of [-1, 1]) {
    const rod = cylinder(0.005, 0.005, HEIGHT - y, [s * 0.17, 0, 0], BLACK);
    rod.rotation.z = s * 0.4;
    chandelier.add(rod);
  }
  chandelier.position.set(TABLE.x, y, TABLE.z);
  chandelier.traverse((o) => (o.castShadow = false));
  return chandelier;
};

/** Лямпа, якую кот выключае лапай. name — у вінавальным склоне. */
export type Lamp = {name: string; at: Point & {y: number}; radius: number; setOn: (isOn: boolean) => void};
const createStarLamp = () => {
  const lamp = new Group();
  const shape = new Shape();
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 ? 0.095 : i % 4 === 0 ? 0.29 : 0.23;
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  shape.closePath();
  const star = new Mesh(new ExtrudeGeometry(shape, {depth: 0.03, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.05, bevelSegments: 1}), toon('#ffd9a0', {emissive: '#ff9a48', emissiveIntensity: 0.8}));
  star.position.set(0, 0.5, 0);
  lamp.add(star, cylinder(0.009, 0.009, 0.3, [0, 0, 0.02], '#f2ebe4'), cylinder(0.07, 0.08, 0.02, [0, 0, 0.02], '#f2ebe4'));
  const light = new PointLight('#ff9d55', 2, 4, 1.5);
  light.position.set(0.25, 0.5, 0.3);
  lamp.add(light);
  lamp.rotation.y = 0.5;
  const setOn = (isOn: boolean) => {
    star.material.emissiveIntensity = isOn ? 0.8 : 0.04;
    light.intensity = isOn ? 2 : 0;
  };
  return {lamp, setOn};
};

const createTvCorner = () => {
  const corner = new Group();
  const lamps: Lamp[] = [];
  const {x, z, width, depth} = CONSOLE;
  corner.add(box([width, 0.36, depth], [x, 0.1, z], '#bd9367'), box([width - 0.08, 0.1, depth - 0.1], [x - 0.03, 0, z], '#7a5a4a'));
  for (let i = 0; i < 3; i++) corner.add(box([0.012, 0.29, depth / 3 - 0.03], [x + width / 2 + 0.002, 0.135, z - depth / 2 + (depth / 3) * (i + 0.5)], '#c9a174', 0.004));
  const star = createStarLamp();
  star.lamp.position.set(x + 0.02, 0.46, 0.42);
  corner.add(star.lamp);
  lamps.push({name: 'зорку', at: {x: x + 0.1, y: 0.86, z: 0.46}, radius: 0.16, setOn: star.setOn});
  // домік-свяцільнік
  const house = new Shape();
  house.moveTo(-0.07, 0).lineTo(0.07, 0).lineTo(0.07, 0.11).lineTo(0, 0.18).lineTo(-0.07, 0.11);
  const home = new Mesh(new ExtrudeGeometry(house, {depth: 0.06, bevelEnabled: false}), toon('#7a4f38'));
  const shine = glowing('#ffd27a', 1.8);
  const lit = shine.color.clone();
  const windowLight = new Mesh(new PlaneGeometry(0.09, 0.08), shine);
  windowLight.position.set(0, 0.055, 0.061);
  const homeGroup = new Group();
  homeGroup.add(home, withoutInk(windowLight));
  homeGroup.position.set(x, 0.46, 2.2);
  homeGroup.rotation.y = 0.9;
  corner.add(homeGroup);
  lamps.push({name: 'домік', at: {x: x + 0.05, y: 0.55, z: 2.2}, radius: 0.07, setOn: (isOn) => shine.color.set(isOn ? lit : '#4a3a34')});
  const rug = tiled(1, 1.55, createRug(), [1, 1.55]);
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(-1.74, 0.008, 1.2);
  corner.add(rug);
  return {corner, lamps};
};

export const createLiving = ({walls, openings}: Shell) => {
  const living = new Group();
  const {corner, lamps} = createTvCorner();
  living.add(createSofa(), createDining(), createChandelier(), corner);

  // сцяна з тэлевізарам: дубовая панэль каля акна і дзве цёмныя рыскі
  const oak = {map: createOak(), size: [0.62, 2.7]} as const;
  addSkin(walls.tv, 'maxX', [0, 1.29], oak);
  addSkin(walls.tvCorner, 'maxZ', [-2.694, -2.574], oak);
  for (const name of ['livingBalcony', 'kitchenBalcony'] as const) {
    const {minX, maxX} = openings[name].rect;
    addSkin(openings[name], 'maxZ', [minX, maxX], oak, [2.52, HEIGHT]);
  }
  const face = WALLS.tv.maxX;
  for (const z of [2.35, 2.55]) walls.tv.object.add(box([0.012, HEIGHT, 0.014], [face + 0.004, 0, z], BLACK, 0.002));
  walls.tv.object.add(box([0.045, 0.72, 1.24], [face + 0.03, 0.92, 1.5], '#17171f'), box([0.01, 0.66, 1.18], [face + 0.055, 0.95, 1.5], '#2b2f4a', 0.003));

  // шторы, цюль і высокая батарэя
  const drape = cloth('#b09a8b');
  const sheer = cloth('#fff4ea', {transparent: true, opacity: 0.4, depthWrite: false});
  const between = walls.betweenBalconies.object;
  const main = curtain(1.2, 2.58, 13, 0.03, drape);
  main.position.set(-0.52, 1.33, 0.1);
  const net = curtain(0.55, 2.58, 6, 0.024, sheer);
  net.position.set(-1.36, 1.33, 0.07);
  net.castShadow = false;
  openings.livingBalcony.object.add(withoutInk(net));
  between.add(main, box([1.75, 0.03, 0.04], [-0.8, 2.63, 0.09], '#efe6dd'));
  for (let i = 0; i < 9; i++) between.add(cylinder(0.018, 0.018, 1.55, [0.28 + i * 0.052, 0.18, 0.06], '#f6efe8'));
  between.add(box([0.5, 0.045, 0.05], [0.488, 0.2, 0.06], '#f6efe8'), box([0.5, 0.045, 0.05], [0.488, 1.66, 0.06], '#f6efe8'));
  const blind = curtain(0.95, 0.44, 2, 0.02, cloth('#ffffff', {map: createGingham()}));
  blind.position.set(1.606, 2.31, 0.05);
  openings.kitchenBalcony.object.add(blind);
  return {object: living, uprights: [], lamps};
};
