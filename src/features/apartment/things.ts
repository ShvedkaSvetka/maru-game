import {CylinderGeometry, Group, Mesh, SphereGeometry} from 'three';
import type {Object3D} from 'three';
import {toon} from '../art-style';
import {COUNTER_X, DESK, NIGHTSTAND, TABLE} from './layout';
import {bake, box, cylinder, solid} from './parts';

/** round — коціцца, tall — валіцца набок, flat — ляжыць плазам. */
export type ThingKind = 'round' | 'tall' | 'flat';
/** Як рэч б'ецца аб падлогу: аскепкі, крошкі, кавалкі або клавішы, што выскокваюць. */
export type Breakage = {kind: 'shard' | 'crumb' | 'chunk' | 'key'; color: string | number; count: number; size: number};
/** Лёгкая рэч, якую кот можа скінуць. name — у вінавальным склоне, для падказкі. Пункт адліку object — сярэдзіна рэчы, y — яе ніз. */
export type Thing = {name: string; kind: ThingKind; sound: 'clink' | 'thud' | 'bell'; x: number; y: number; z: number; radius: number; height: number; object: Object3D; on?: Thing; breaks?: Breakage; /** Кот наступае на яе, а не штурхае целам. */ isFirm?: boolean; /** Ляжыць на працоўным стале хазяйкі. */ isDesk?: boolean};

const thing = (props: Omit<Thing, 'object'>, ...parts: Object3D[]): Thing => {
  const object = new Group();
  const inner = new Group();
  inner.add(...parts);
  inner.position.y = -props.height / 2;
  object.add(inner);
  object.position.set(props.x, props.y + props.height / 2, props.z);
  return {...props, object: bake(object)};
};

/** Усё, што ляжыць на сталах, стальніцы і тумбачцы. */
export const createThings = (): Thing[] => {
  const top = 0.755;
  const {x: tx, z: tz} = TABLE;
  const cup = (x: number, y: number, z: number, color: string) =>
    thing({name: 'кубак', kind: 'tall', sound: 'clink', x, y, z, radius: 0.036, height: 0.078, breaks: {kind: 'shard', color, count: 9, size: 0.024}}, cylinder(0.036, 0.03, 0.078, [0, 0, 0], color), cylinder(0.029, 0.029, 0.002, [0, 0.077, 0], '#5b3a2c'));

  const bowl = thing({name: 'міску', kind: 'flat', sound: 'clink', x: tx - 0.1, y: top, z: tz - 0.05, radius: 0.12, height: 0.06, breaks: {kind: 'shard', color: '#f2e8de', count: 14, size: 0.042}}, cylinder(0.13, 0.07, 0.06, [0, 0, 0], '#f2e8de'));
  const mandarins = [[-0.05, 0, 0], [0.05, 0, 0.02], [0, 0, -0.06], [0, 0.055, 0]].map(([dx, dy, dz]) => {
    const fruit = solid(new Mesh(new SphereGeometry(0.043, 16, 12), toon('#f08a32')));
    fruit.position.y = 0.043;
    return thing({name: 'мандарын', kind: 'round', sound: 'thud', x: bowl.x + dx, y: 0.787 + dy, z: bowl.z + dz, radius: 0.043, height: 0.086, on: bowl}, fruit, cylinder(0.006, 0.006, 0.006, [0, 0.082, 0], '#4a7a3c'));
  });
  const plate = thing({name: 'талерку', kind: 'flat', sound: 'clink', x: tx + 0.13, y: top, z: tz - 0.22, radius: 0.085, height: 0.014, breaks: {kind: 'shard', color: '#dfe7e4', count: 11, size: 0.036}}, cylinder(0.09, 0.06, 0.014, [0, 0, 0], '#dfe7e4'));
  const cookies = [[-0.03, 0.01], [0.032, -0.012]].map(([dx, dz]) =>
    thing({name: 'пернік', kind: 'flat', sound: 'thud', x: plate.x + dx, y: top + 0.014, z: plate.z + dz, radius: 0.03, height: 0.014, on: plate, breaks: {kind: 'crumb', color: '#b9743f', count: 10, size: 0.014}}, cylinder(0.03, 0.03, 0.012, [0, 0, 0], '#b9743f'), cylinder(0.018, 0.018, 0.014, [0, 0, 0], '#fff0dc')));
  const candle = thing({name: 'свечку', kind: 'tall', sound: 'thud', x: tx - 0.2, y: top, z: tz + 0.2, radius: 0.032, height: 0.13, breaks: {kind: 'chunk', color: '#c04450', count: 4, size: 0.026}}, cylinder(0.028, 0.03, 0.12, [0, 0, 0], '#c04450'), cylinder(0.003, 0.003, 0.014, [0, 0.118, 0], '#35284a'));

  // пісьмовы стол
  const {minX, maxX, minZ, maxZ} = DESK;
  const middle = (minZ + maxZ) / 2;
  const keys = [0, 1, 2, 3].map((row) => box([0.024, 0.006, 0.39], [-0.045 + row * 0.03, 0.017, 0], '#bdb8b4', 0.002));
  const keyboard = thing({name: 'клавіятуру', isFirm: true, kind: 'flat', sound: 'thud', x: minX + 0.16, y: 0.77, z: middle, radius: 0.1, height: 0.022, breaks: {kind: 'key', color: '#bdb8b4', count: 14, size: 0.018}}, box([0.14, 0.018, 0.42], [0, 0, 0], '#e9e6e2', 0.006), ...keys);
  const mouse = thing({name: 'мышку', kind: 'flat', sound: 'thud', x: minX + 0.24, y: 0.77, z: middle - 0.31, radius: 0.04, height: 0.022}, box([0.1, 0.022, 0.06], [0, 0, 0], '#e9e6e2', 0.01));
  const lower = thing({name: 'кнігу', kind: 'flat', sound: 'thud', x: maxX - 0.2, y: 0.77, z: minZ + 0.2, radius: 0.12, height: 0.022}, box([0.2, 0.022, 0.28], [0, 0, 0], '#d9c08c', 0.004));
  const upper = thing({name: 'кнігу', kind: 'flat', sound: 'thud', x: maxX - 0.2, y: 0.792, z: minZ + 0.21, radius: 0.12, height: 0.022, on: lower}, box([0.19, 0.022, 0.26], [0, 0, 0], '#5f7f8c', 0.004));

  // загатоўкі да свята на кухні
  const board = thing({name: 'дошку', kind: 'flat', sound: 'thud', x: COUNTER_X + 0.29, y: 0.905, z: 1.86, radius: 0.16, height: 0.02}, box([0.3, 0.02, 0.42], [0, 0, 0], '#c99a66'));
  const meat = solid(new Mesh(new CylinderGeometry(0.035, 0.035, 0.26, 16), toon('#c4545a')));
  meat.rotation.x = Math.PI / 2;
  meat.position.y = 0.035;
  const sausage = thing({name: 'каўбасу', kind: 'flat', sound: 'thud', x: board.x, y: 0.925, z: board.z, radius: 0.06, height: 0.07, on: board}, meat);

  // тумбачка каля ложка
  const nightZ = NIGHTSTAND.minZ + 0.13;
  const clock = thing({name: 'будзільнік', kind: 'flat', sound: 'bell', x: -2.95, y: 0.46, z: nightZ, radius: 0.08, height: 0.1, breaks: {kind: 'chunk', color: '#efebe5', count: 7, size: 0.024}}, box([0.1, 0.1, 0.14], [0, 0, 0], '#efebe5'), box([0.006, 0.05, 0.1], [-0.051, 0.025, 0], '#33323a', 0.002));
  const cream = thing({name: 'скрыначку', kind: 'flat', sound: 'thud', x: -3.08, y: 0.46, z: NIGHTSTAND.maxZ - 0.1, radius: 0.045, height: 0.03}, box([0.1, 0.03, 0.06], [0, 0, 0], '#f0e6cf'));

  const mug = cup(minX + 0.2, 0.77, maxZ - 0.18, '#c8323e');
  for (const own of [keyboard, mouse, mug, lower, upper]) own.isDesk = true;
  return [
    bowl, ...mandarins, plate, ...cookies, candle, cup(tx + 0.2, top, tz + 0.12, '#a92f3c'), cup(tx + 0.12, top, tz + 0.24, '#f2e8de'),
    keyboard, mouse, mug, lower, upper, board, sausage, clock, cream,
  ];
};
