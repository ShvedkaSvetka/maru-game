import {CylinderGeometry, DoubleSide, Group, LatheGeometry, Mesh, TorusGeometry, Vector2} from 'three';
import {toon} from '../../art-style';
import {PAPER, SHOWER_GLASS, SHOWER_TRAY, TOILET, TOILET_BOWL, UTILITY, VANITY} from '../layout';
import {box, createUpright, cylinder, glowing, slab, solid, tiled, withoutInk} from '../parts';
import {HEIGHT, WALLS} from '../plan';
import {addSkin} from '../shell';
import type {Shell} from '../shell';
import {createOak} from '../textures';

const STEEL = '#aeb6bb';
const DARK_GREEN = '#2c4a48';
const LIGHT = '#e6ddd0';

export const createBathroom = ({walls, stone, marble}: Shell) => {
  const bathroom = new Group();
  const tile = {map: stone, size: [1.2, 0.6]} as const;
  const grey = {map: marble, size: [1.2, 0.6]} as const;
  addSkin(walls.bathOuter, 'minX', [4.416, 5.504], tile);
  addSkin(walls.bathOuter, 'minX', [5.504, 6.304], grey);
  addSkin(walls.bathBack, 'minZ', [1.538, 2.69], grey);
  addSkin(walls.bathBack, 'minZ', [0.794, 1.442], tile);
  addSkin(walls.shower, 'maxX', [5.504, 6.304], grey);
  addSkin(walls.shower, 'minX', [5.504, 6.304], tile);
  addSkin(walls.bathToilet, 'maxZ', [0.794, 2.69], tile);
  addSkin(walls.bathHall, 'maxX', [5.264, 6.304], tile);

  // тумба з умывальнікам
  const {minX, minZ, maxZ} = VANITY;
  const middle = (minZ + maxZ) / 2;
  bathroom.add(slab(VANITY, 0.12, 0.8, DARK_GREEN), slab({...VANITY, minX: minX - 0.02}, 0.8, 0.86, '#f2eee8', 0.008));
  for (const y of [0.15, 0.48]) bathroom.add(box([0.014, 0.3, maxZ - minZ - 0.03], [minX - 0.004, y, middle], '#34565a', 0.004), box([0.02, 0.014, 0.36], [minX - 0.016, y + 0.27, middle], '#17201f', 0.004));
  const basin = new Mesh(new CylinderGeometry(0.2, 0.17, 0.012, 32), toon('#dfe3e4'));
  basin.scale.z = 1.35;
  basin.position.set(2.42, 0.862, middle);
  bathroom.add(basin, cylinder(0.02, 0.02, 0.012, [2.42, 0.866, middle], STEEL), cylinder(0.03, 0.034, 0.15, [2.6, 0.86, minZ + 0.14], '#e8c98f'), cylinder(0.034, 0.03, 0.1, [2.5, 0.86, minZ + 0.12], '#7fa39a'));
  // круглае люстэрка з падсветкай і кран са сцяны
  const face = WALLS.bathOuter.minX;
  const disc = (radius: number, depth: number, x: number, material: ReturnType<typeof toon> | ReturnType<typeof glowing>) => {
    const mesh = new Mesh(new CylinderGeometry(radius, radius, depth, 48), material);
    mesh.rotation.z = Math.PI / 2;
    mesh.position.set(x, 1.5, middle);
    return mesh;
  };
  walls.bathOuter.object.add(withoutInk(disc(0.39, 0.01, face - 0.012, glowing('#fff0d2', 1.9))), disc(0.35, 0.03, face - 0.035, toon('#a9c3cb')));
  for (const z of [middle - 0.07, middle + 0.09]) walls.bathOuter.object.add(box([0.02, 0.07, 0.07], [face - 0.012, 1.0, z], STEEL, 0.02));
  walls.bathOuter.object.add(box([0.17, 0.025, 0.025], [face - 0.09, 1.02, middle - 0.07], STEEL, 0.01), box([0.012, 0.09, 0.012], [face - 0.03, 0.95, middle + 0.09], STEEL, 0.004));

  // рушніка-сушылка з выгнутымі прутамі
  const rail = WALLS.bathToilet.maxZ;
  for (const x of [1.0, 1.42]) walls.bathToilet.object.add(cylinder(0.018, 0.018, 0.95, [x, 0.8, rail + 0.06], '#7f878c'));
  for (let i = 0; i < 6; i++) {
    const bar = new Mesh(new TorusGeometry(0.32, 0.011, 8, 16, 1.43), toon(STEEL));
    bar.rotation.set(Math.PI / 2, 0, Math.PI / 2 - 0.715);
    bar.rotation.order = 'YXZ';
    bar.position.set(1.21, 0.88 + i * 0.155, rail + 0.06 - 0.24);
    walls.bathToilet.object.add(bar);
  }
  walls.bathToilet.object.add(box([0.34, 0.42, 0.05], [1.21, 0.98, rail + 0.13], '#b5505a', 0.02));

  // душ: падыум, шкло, лейка
  bathroom.add(slab(SHOWER_TRAY, 0, 0.09, '#5f6c72', 0.006));
  const tray = tiled(1.1, 0.76, marble, [1.2, 0.6]);
  tray.rotation.x = -Math.PI / 2;
  tray.position.set(2.114, 0.096, 5.904);
  bathroom.add(tray);
  const screen = createUpright(SHOWER_GLASS);
  const pane = slab(SHOWER_GLASS, 0.1, 2.1, toon('#bfe3e8', {transparent: true, opacity: 0.22, depthWrite: false}), 0.004);
  pane.castShadow = false;
  screen.object.add(withoutInk(pane), slab({...SHOWER_GLASS, maxX: SHOWER_GLASS.minX + 0.025}, 0.1, 2.1, STEEL, 0.004), slab(SHOWER_GLASS, 2.08, 2.12, STEEL, 0.004));
  walls.bathOuter.object.add(box([0.36, 0.022, 0.022], [face - 0.18, 2.1, 5.9], STEEL, 0.008), cylinder(0.12, 0.12, 0.016, [face - 0.36, 2.07, 5.9], '#5b6368'), box([0.02, 0.1, 0.1], [face - 0.012, 1.1, 5.9], STEEL, 0.03));

  // шафа над пральнай машынай
  const utility = createUpright(UTILITY);
  const front = UTILITY.minZ;
  const cx = (UTILITY.minX + UTILITY.maxX) / 2;
  utility.object.add(slab(UTILITY, 0, HEIGHT, LIGHT, 0.006), box([0.008, 1.78, 0.006], [cx, 0.9, front - 0.002], '#8d8478', 0.002), box([0.6, 0.84, 0.014], [cx, 0.02, front - 0.006], '#f3f1ee', 0.006), box([0.56, 0.1, 0.012], [cx, 0.74, front - 0.016], '#dcdad7', 0.004));
  const door = new Mesh(new TorusGeometry(0.17, 0.026, 10, 32), toon('#c3c8cb'));
  door.position.set(cx, 0.4, front - 0.02);
  const drum = new Mesh(new CylinderGeometry(0.15, 0.15, 0.01, 32), toon('#39444c'));
  drum.rotation.x = Math.PI / 2;
  drum.position.set(cx, 0.4, front - 0.018);
  utility.object.add(door, drum);
  bathroom.add(box([0.62, 0.014, 0.4], [1.72, 0, 5.02], '#b7a99a', 0.006));
  return {object: bathroom, uprights: [screen, utility]};
};

export const createToilet = ({walls, stone}: Shell) => {
  const toilet = new Group();
  const tile = {map: stone, size: [1.2, 0.6]} as const;
  addSkin(walls.bathToilet, 'minZ', [0.794, 1.983], tile);
  addSkin(walls.kitchenToilet, 'maxZ', [0.794, 1.983], tile);
  addSkin(walls.toiletPanel, 'minX', [3.392, 4.28], {map: createOak(), size: [0.44, 2.7]});
  const {maxX, minZ, maxZ} = TOILET;
  const z = (minZ + maxZ) / 2;
  walls.toiletPanel.object.add(box([0.012, 0.16, 0.24], [maxX - 0.006, 1.0, z], '#e9e6e2', 0.006));
  // чаша пустая ўсярэдзіне: у ёй вада, а над ёй вечка з doors.ts
  const {long, wide, rim} = TOILET_BOWL;
  const profile = [[0, 0.1], [0.07, 0.1], [0.14, 0.18], [0.176, 0.3], [wide - 0.004, rim - 0.012], [wide - 0.03, rim - 0.012], [0.142, 0.34], [0.11, 0.26], [0.05, 0.22], [0, 0.215]].map(([r, y]) => new Vector2(r, y));
  const seat = [[wide - 0.056, rim - 0.012], [wide - 0.052, rim + 0.006], [wide - 0.03, rim + 0.012], [wide - 0.006, rim + 0.008], [wide, rim - 0.008]].map(([r, y]) => new Vector2(r, y));
  for (const [points, color] of [[profile, '#f4f1ec'], [seat, '#fbf8f3']] as const) {
    const part = solid(new Mesh(new LatheGeometry(points, 44), toon(color, {side: DoubleSide})));
    part.scale.x = long / wide;
    part.position.set(TOILET_BOWL.x, 0, TOILET_BOWL.z);
    toilet.add(part);
  }
  toilet.add(box([0.12, 0.3, 0.3], [maxX - 0.06, 0.1, z], '#f4f1ec', 0.03));
  // сама туалетная папера — у шкодах, тут толькі трымальнік
  walls.kitchenToilet.object.add(box([0.15, 0.012, 0.012], [PAPER.x, PAPER.y - 0.006, PAPER.z], STEEL, 0.004), box([0.012, 0.012, 0.075], [PAPER.x + 0.07, PAPER.y - 0.006, PAPER.z - 0.037], STEEL, 0.004));
  return {object: toilet, uprights: []};
};
