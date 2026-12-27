import {describe, expect, it} from 'vitest';
import {pushOut} from './collision';
import type {Obstacle, Point} from './collision';
import {findPath} from './path';

const AREA = {minX: -2, maxX: 2, minZ: -2, maxZ: 2};
const RADIUS = 0.1;
/** Сцяна праз увесь пакой з праходам справа. */
const WALL: Obstacle = {kind: 'box', minX: -2, maxX: 1.2, minZ: -0.1, maxZ: 0.1};
const person = (x: number, z: number): Obstacle => ({kind: 'circle', x, z, radius: 0.2});
const [FROM, TO]: Point[] = [{x: -1, z: -1}, {x: -1, z: 1}];

describe('пошук шляху', () => {
  it('абыходзіць і мэблю, і чалавека', () => {
    const list = [WALL, person(-1, -0.6)];
    const path = findPath(FROM, TO, RADIUS, list, AREA)!;
    expect(path.at(-1)).toEqual(TO);
    expect(Math.max(...path.map(({x}) => x))).toBeGreaterThan(1.2);
    for (const point of path) for (const obstacle of list) expect(pushOut(point, RADIUS, obstacle)).toBe(point);
  });

  it('чалавек пайшоў — старое месца зноў вольнае, новае занятае', () => {
    const inGap = [WALL, person(1.6, 0)];
    expect(findPath(FROM, TO, RADIUS, inGap, AREA)).toBeNull();
    expect(findPath(FROM, TO, RADIUS, [WALL, person(-1.6, 1.6)], AREA)).not.toBeNull();
    expect(findPath(FROM, TO, RADIUS, [WALL, person(1.6, 0)], AREA)).toBeNull();
  });

  it('для шырэйшага праход свой', () => {
    expect(findPath(FROM, TO, RADIUS, [WALL], AREA)).not.toBeNull();
    expect(findPath(FROM, TO, 0.45, [WALL], AREA)).toBeNull();
  });

  it('клеткі мэблі не лічыць нанова, калі чалавек зрушыўся', () => {
    let reads = 0;
    const counted: Obstacle = {
      ...WALL,
      get minX() {
        reads++;
        return -2;
      },
    };
    findPath(FROM, TO, RADIUS, [counted, person(0, 1)], AREA);
    const first = reads;
    findPath(FROM, TO, RADIUS, [counted, person(0.1, 1)], AREA);
    expect(first).toBeGreaterThan(0);
    expect(reads).toBe(first);
  });
});
