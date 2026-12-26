import {BackSide, CylinderGeometry, Group, Mesh, MeshBasicMaterial, PlaneGeometry, TorusGeometry} from 'three';
import type {Object3D, Texture} from 'three';
import type {Rect} from '../../shared/collision';
import {toon} from '../art-style';
import {box, createUpright, paintedBox, slab, tiled, withoutInk} from './parts';
import type {Upright} from './parts';
import {DOOR_HEIGHT, DOOR_LEAVES, HEIGHT, HOME, OPENINGS, roomAt, ROOMS, SILL_HEIGHT, WALLS} from './plan';
import type {OpeningName, RoomName, WallName} from './plan';
import {createQuarter} from './quarter';
import {createGreyTile, createMarble, createRibs, createStone, createTileFloor, createWoodFloor} from './textures';

const PAINT: Record<RoomName, string> = {living: '#d8c9b5', hall: '#dcd1c2', bedroom: '#b6afa4', wardrobe: '#d6cdbf', bathroom: '#cdc2b2', toilet: '#cdc2b2'};
export const GREEN = '#3b7867';
const OUTSIDE = '#8b8894';
const CAP = '#f3e9dc';
const WHITE = '#f1ebe3';
export const BLACK = '#26252b';
/** Да гэтага z сцяна насупраць ложка зялёная. */
const GREEN_TO = 3.17;
const WINDOW_TOP = 2.52;

type Side = 'minX' | 'maxX' | 'minZ' | 'maxZ';
const SIDES: Side[] = ['minX', 'maxX', 'minZ', 'maxZ'];
const sideRoom = (r: Rect, side: Side) => {
  const [x, z] = [(r.minX + r.maxX) / 2, (r.minZ + r.maxZ) / 2];
  const gap = 0.03;
  return roomAt({minX: {x: r.minX - gap, z}, maxX: {x: r.maxX + gap, z}, minZ: {x, z: r.minZ - gap}, maxZ: {x, z: r.maxZ + gap}}[side]);
};
const facesOf = (r: Rect) => {
  const color = (side: Side) => {
    const room = sideRoom(r, side);
    if (!room) return OUTSIDE;
    return room === 'bedroom' && r.maxZ <= 0 ? GREEN : PAINT[room];
  };
  return {minX: color('minX'), maxX: color('maxX'), minZ: color('minZ'), maxZ: color('maxZ'), top: CAP};
};

/** Накладка на сцяну: шпон, плітка або іншы колер. from–to — адрэзак уздоўж сцяны. */
export const addSkin = (upright: Upright, side: Side, [from, to]: readonly [number, number], look: string | {map: Texture; size: readonly [number, number]}, [y0, y1]: readonly [number, number] = [0, HEIGHT]) => {
  const r = upright.rect;
  const skin = typeof look === 'string' ? new Mesh(new PlaneGeometry(to - from, y1 - y0), toon(look)) : tiled(to - from, y1 - y0, look.map, look.size);
  skin.receiveShadow = true;
  const [middle, height, out] = [(from + to) / 2, (y0 + y1) / 2, 0.005];
  skin.rotation.y = {minX: -Math.PI / 2, maxX: Math.PI / 2, minZ: Math.PI, maxZ: 0}[side];
  if (side === 'minX' || side === 'maxX') skin.position.set(r[side] + (side === 'maxX' ? out : -out), height, middle);
  else skin.position.set(middle, height, r[side] + (side === 'maxZ' ? out : -out));
  upright.object.add(skin);
};

/** Белы плінтус з боку жылых пакояў. */
const skirting = (r: Rect) =>
  SIDES.filter((side) => ['living', 'hall', 'bedroom', 'wardrobe'].includes(sideRoom(r, side) ?? '')).map((side) => {
    const t = 0.014;
    const strip = {minX: {...r, maxX: r.minX, minX: r.minX - t}, maxX: {...r, minX: r.maxX, maxX: r.maxX + t}, minZ: {...r, maxZ: r.minZ, minZ: r.minZ - t}, maxZ: {...r, minZ: r.maxZ, maxZ: r.maxZ + t}}[side];
    return slab(strip, 0, 0.09, WHITE, 0.004);
  });

const createWall = (rect: Rect) => {
  const upright = createUpright(rect);
  upright.object.add(paintedBox(rect, 0, HEIGHT, facesOf(rect)), ...skirting(rect));
  return upright;
};

const glass = (width: number, height: number, x: number, y: number, z: number) => {
  const pane = new Mesh(new PlaneGeometry(width, height), toon('#a9b8ff', {transparent: true, opacity: 0.09, depthWrite: false}));
  pane.position.set(x, y, z);
  return withoutInk(pane);
};

const createOpening = (name: OpeningName): Upright => {
  const {kind, rect: r} = OPENINGS[name];
  const [width, depth] = [r.maxX - r.minX, r.maxZ - r.minZ];
  const [x, z] = [(r.minX + r.maxX) / 2, (r.minZ + r.maxZ) / 2];
  if (kind === 'screen') {
    const upright = createUpright(r);
    const ribs = tiled(width, HEIGHT - 0.06, createRibs(), [0.035, 1]);
    Object.assign(ribs.material, {transparent: true, opacity: 0.5, side: 2, depthWrite: false});
    ribs.position.set(x, HEIGHT / 2, r.minZ + 0.02);
    const bar = (w: number, h: number, bx: number, y: number) => box([w, h, 0.045], [bx, y, r.minZ + 0.02], BLACK, 0.004);
    upright.object.add(withoutInk(ribs), bar(width, 0.045, x, 0), bar(width, 0.045, x, HEIGHT - 0.045), bar(0.045, HEIGHT, r.minX + 0.022, 0), bar(0.045, HEIGHT, r.maxX - 0.022, 0));
    return upright;
  }
  if (kind === 'window' || kind === 'balcony') {
    const low = kind === 'window' ? SILL_HEIGHT : 0.06;
    const upright = createUpright(r);
    const faces = facesOf(r);
    const bottom = kind === 'window' ? paintedBox(r, 0, low, faces) : slab(r, 0, low, WHITE, 0.01);
    const depthAt = r.maxZ - 0.2;
    const bar = (w: number, h: number, bx: number, y: number) => box([w, h, 0.09], [bx, y, depthAt], WHITE, 0.01);
    upright.object.add(bottom, paintedBox(r, WINDOW_TOP, HEIGHT, faces), bar(width, 0.07, x, WINDOW_TOP - 0.07));
    // адхоны
    for (const side of [r.minX + 0.006, r.maxX - 0.006]) upright.object.add(box([0.012, WINDOW_TOP - low, depth], [side, low, z], WHITE, 0.004));
    const [transom, split] = name === 'bedroomWindow' ? [1.02, x] : [2.02, name === 'livingBalcony' ? r.minX + width * 0.62 : null];
    for (const post of [r.minX + 0.04, r.maxX - 0.04, ...(split ? [split] : [])]) upright.object.add(bar(0.075, WINDOW_TOP - low, post, low));
    // палатно кухонных дзвярэй адчыняецца асобна, гл. doors.ts
    const isDoor = name === 'kitchenBalcony';
    const from = isDoor ? transom : low;
    upright.object.add(bar(width, 0.07, x, transom), glass(width, WINDOW_TOP - from, x, (WINDOW_TOP + from) / 2, depthAt));
    if (!isDoor) upright.object.add(bar(width, 0.07, x, low), box([0.02, 0.13, 0.05], [(split ?? r.minX + 0.08) - 0.04, 1.05, depthAt + 0.06], '#d9d4cc'));
    return upright;
  }
  // дзверы: белыя ліштвы, над імі сцяна
  const upright = createUpright(r);
  upright.object.add(paintedBox(r, DOOR_HEIGHT, HEIGHT, facesOf(r)));
  const alongX = width > depth;
  const trim = 0.07;
  const grown = alongX ? {...r, minZ: r.minZ - 0.012, maxZ: r.maxZ + 0.012} : {...r, minX: r.minX - 0.012, maxX: r.maxX + 0.012};
  const [min, max] = alongX ? (['minX', 'maxX'] as const) : (['minZ', 'maxZ'] as const);
  upright.object.add(
    slab({...grown, [max]: r[min] + 0.02, [min]: r[min] - trim + 0.02}, 0, DOOR_HEIGHT + trim, WHITE, 0.004),
    slab({...grown, [min]: r[max] - 0.02, [max]: r[max] + trim - 0.02}, 0, DOOR_HEIGHT + trim, WHITE, 0.004),
    slab({...grown, [min]: r[min] - trim + 0.02, [max]: r[max] + trim - 0.02}, DOOR_HEIGHT, DOOR_HEIGHT + trim, WHITE, 0.004),
  );
  return upright;
};

const createLeaf = (r: Rect) => {
  const upright = createUpright(r);
  const alongX = r.maxX - r.minX > r.maxZ - r.minZ;
  upright.object.add(slab(r, 0.01, DOOR_HEIGHT - 0.02, '#f4efe8', 0.006));
  // ручка на канцы, далёкім ад завесаў; у ванных завесы з розных бакоў
  const isFar = r === DOOR_LEAVES.bath || r === DOOR_LEAVES.wardrobe;
  for (const s of [-1, 1]) {
    const [cx, cz] = [(r.minX + r.maxX) / 2, (r.minZ + r.maxZ) / 2];
    upright.object.add(alongX
      ? box([0.13, 0.018, 0.02], [r.minX + 0.12, 1, cz + s * 0.045], BLACK, 0.004)
      : box([0.02, 0.018, 0.13], [cx + s * 0.045, 1, isFar ? r.maxZ - 0.12 : r.minZ + 0.12], BLACK, 0.004));
    for (const at of [0.2, 0.25]) {
      upright.object.add(alongX
        ? box([0.006, DOOR_HEIGHT - 0.1, 0.004], [r.minX + at, 0.04, cz + s * 0.021], '#d8d0c6', 0.001)
        : box([0.004, DOOR_HEIGHT - 0.1, 0.006], [cx + s * 0.021, 0.04, isFar ? r.maxZ - at : r.minZ + at], '#d8d0c6', 0.001));
    }
  }
  return upright;
};

const createFloors = () => {
  const floors = new Group();
  const lay = (r: Rect, map: Texture, size: readonly [number, number], y: number, isTurned = false) => {
    const floor = isTurned ? tiled(r.maxZ - r.minZ, r.maxX - r.minX, map, size) : tiled(r.maxX - r.minX, r.maxZ - r.minZ, map, size);
    floor.rotation.set(-Math.PI / 2, 0, isTurned ? Math.PI / 2 : 0);
    floor.position.set((r.minX + r.maxX) / 2, y, (r.minZ + r.maxZ) / 2);
    floors.add(floor);
  };
  const outer: Rect = {minX: HOME.minX - 0.3, maxX: HOME.maxX + 0.3, minZ: -0.3, maxZ: HOME.maxZ + 0.3};
  floors.add(slab(outer, -0.35, -0.012, '#6d6670', 0.02));
  lay(outer, createWoodFloor(), [1.05, 1.6], 0);
  const kitchenTile = createTileFloor();
  lay({minX: 0.664, maxX: 2.69, minZ: -0.3, maxZ: 2.864}, kitchenTile, [0.6, 0.6], 0.003);
  const grey = createGreyTile();
  lay({minX: -2.694, maxX: 0.73, minZ: 4.48, maxZ: 6.4}, grey, [1.2, 0.6], 0.003, true);
  const marble = createMarble();
  const stone = createStone();
  lay({...ROOMS.bathroom.rects[0], minX: 0.73}, stone, [1.2, 0.6], 0.003);
  lay({...ROOMS.toilet.rects[0], minX: 0.73}, marble, [1.2, 0.6], 0.003);
  // чорны профіль паміж паркетам і пліткай
  floors.add(box([0.014, 0.006, 2.864], [0.664, 0, 1.432], BLACK, 0.002), box([1.26, 0.006, 0.014], [0.034, 0, 4.48], BLACK, 0.002));
  return {floors, stone, marble};
};

/** Столь відаць толькі знізу: зверху праз яе глядзім на ўсю кватэру. Цень не кідае, каб сонца свяціла ў пакоі. */
const createCeiling = () => {
  const ceiling = new Mesh(new PlaneGeometry(HOME.maxX - HOME.minX + 0.1, HOME.maxZ - HOME.minZ + 0.1), toon('#f2ebe0', {emissive: '#7d746c', emissiveIntensity: 0.8}));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set((HOME.minX + HOME.maxX) / 2, HEIGHT, (HOME.minZ + HOME.maxZ) / 2);
  return ceiling;
};

/** Краявід вакол усёй кватэры. Люстраны паўтор хавае шво. */
const createView = (map: Texture) => {
  map.repeat.x = 2;
  const view = new Mesh(new CylinderGeometry(13, 13, 16, 96, 1, true, Math.PI / 2), new MeshBasicMaterial({map, side: BackSide, transparent: true, depthWrite: false}));
  view.position.set(-1.55, 1.6, 2.4);
  view.renderOrder = -1;
  return withoutInk(view);
};

/** Балкон: злева зашклёная лоджыя, справа адкрытая частка з кандыцыянерам. */
const createBalcony = () => {
  const balcony = new Group();
  const [far, near] = [-1.74, -0.3];
  const dark = '#4a4a58';
  balcony.add(slab({minX: -3.25, maxX: 2.99, minZ: far - 0.1, maxZ: near}, -0.3, -0.004, '#b9b4bd', 0.01), slab({minX: -3.25, maxX: -2.95, minZ: far - 0.1, maxZ: near}, -0.03, HEIGHT, '#a7a3ab', 0.01), slab({minX: 2.69, maxX: 2.99, minZ: far - 0.1, maxZ: near}, -0.03, HEIGHT, '#a7a3ab', 0.01));
  for (const x of [-2.9, -2.02, -1.13, -0.16]) balcony.add(box([0.07, HEIGHT, 0.07], [x, -0.03, far], WHITE, 0.01));
  for (const y of [-0.03, 0.98, HEIGHT - 0.1]) balcony.add(box([2.8, 0.07, 0.07], [-1.53, y, far], WHITE, 0.01));
  // касая шкляная сцяна
  const slope = new Group();
  const length = Math.hypot(0.95, far - near);
  for (const y of [-0.03, 0.98, HEIGHT - 0.1]) slope.add(box([length, 0.06, 0.06], [0, y, 0], WHITE, 0.01));
  slope.add(box([0.07, HEIGHT, 0.07], [length / 2, -0.03, 0], WHITE, 0.01));
  slope.position.set(0.32, 0, (far + near) / 2);
  slope.rotation.y = Math.atan2(near - far, -0.95);
  balcony.add(slope);
  for (let x = 0; x < 2.65; x += 0.13) balcony.add(box([0.018, 0.98, 0.018], [x, 0, far], dark, 0.004));
  balcony.add(box([2.8, 0.05, 0.05], [1.28, 0.98, far], dark, 0.01));
  const fan = new Group();
  fan.add(box([0.78, 0.56, 0.3], [0, 0.32, 0], '#ecebe8', 0.03), box([0.5, 0.32, 0.03], [0, 0, 0], dark));
  for (const radius of [0.06, 0.12, 0.18, 0.23]) {
    const ring = new Mesh(new TorusGeometry(radius, 0.006, 6, 28), toon('#8d9099'));
    ring.position.set(-0.1, 0.6, 0.155);
    fan.add(ring);
  }
  fan.position.set(2.2, 0, -1.2);
  fan.rotation.y = -0.5;
  balcony.add(fan);
  // сушылка з бялізнай
  for (const s of [-1, 1]) balcony.add(box([0.02, 0.95, 0.02], [-1.4 + s * 0.4, 0, -1], WHITE, 0.004), box([0.02, 0.02, 0.5], [-1.4 + s * 0.4, 0.93, -1], WHITE, 0.004));
  for (let i = 0; i < 5; i++) balcony.add(box([0.8, 0.008, 0.008], [-1.4, 0.94, -1.2 + i * 0.1], WHITE, 0.002));
  balcony.add(box([0.26, 0.42, 0.02], [-1.55, 0.53, -1.1], '#5d4a4a', 0.008), box([0.2, 0.3, 0.02], [-1.22, 0.64, -0.9], '#6f8f9c', 0.008));
  return balcony;
};

export type Shell = {
  object: Group;
  walls: Record<WallName, Upright>;
  openings: Record<OpeningName, Upright>;
  leaves: Upright[];
  views: {day: Object3D; evening: Object3D};
  stone: Texture;
  marble: Texture;
  balcony: Group;
};
export const createShell = (): Shell => {
  const object = new Group();
  const walls = Object.fromEntries(Object.entries(WALLS).map(([name, rect]) => [name, createWall(rect)])) as Record<WallName, Upright>;
  const openings = Object.fromEntries((Object.keys(OPENINGS) as OpeningName[]).map((name) => [name, createOpening(name)])) as Record<OpeningName, Upright>;
  const leaves = Object.values(DOOR_LEAVES).map(createLeaf);
  // зялёныя сцены спальні каля акна
  addSkin(walls.tv, 'minX', [0, 1.395], GREEN);
  addSkin(walls.bedroomOuter, 'maxX', [0, GREEN_TO], GREEN);
  for (const z of [1.6, 1.77]) walls.bedroomOuter.object.add(box([0.008, HEIGHT, 0.014], [HOME.minX + 0.006, 0, z], '#24443e', 0.002));
  const {floors, stone, marble} = createFloors();
  const views = {evening: createView(createQuarter('evening')), day: createView(createQuarter('day'))};
  const balcony = createBalcony();
  object.add(floors, createCeiling(), balcony, views.evening, views.day);
  return {object, walls, openings, leaves, views, stone, marble, balcony};
};
