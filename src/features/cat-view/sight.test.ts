import {describe, expect, it} from 'vitest';
import {HEIGHT, HOME, OBSTACLES} from '../apartment';
import {isInside, pushOut} from '../../shared/collision';
import {clearDistance} from './sight';

const back = (angle: number, pitch: number) => ({x: -Math.sin(angle) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(angle) * Math.cos(pitch)});

describe('камера не праходзіць праз прадметы', () => {
  const wall = [{kind: 'box' as const, minX: 1, maxX: 1.1, minZ: -5, maxZ: 5}];
  it('спыняецца перад сцяной', () => {
    expect(clearDistance({x: 0, y: 1, z: 0}, {x: 1, y: 0, z: 0}, 3, wall, 2.7)).toBeLessThan(0.95);
  });
  it('на вольным месцы адыходзіць цалкам', () => {
    expect(clearDistance({x: 0, y: 1, z: 0}, {x: -1, y: 0, z: 0}, 3, wall, 2.7)).toBe(3);
  });
  it('не вылазіць за столь', () => {
    expect(clearDistance({x: 0, y: 1, z: 0}, {x: 0, y: 1, z: 0}, 3, wall, 2.7)).toBeLessThan(1.65);
  });
  it('пад сталом вольна, а праз стальніцу нельга', () => {
    const table = [{kind: 'box' as const, minX: -1, maxX: 1, minZ: -1, maxZ: 1, top: 0.75, passUnder: true}];
    expect(clearDistance({x: 0, y: 0.4, z: 0}, {x: 1, y: 0, z: 0}, 2, table, 2.7)).toBe(2);
    expect(clearDistance({x: 0, y: 0.4, z: 0}, {x: 0, y: 1, z: 0}, 2, table, 2.7)).toBeLessThan(0.3);
  });
  it('у кватэры ніколі не апынаецца ў сцяне ці за ёй', () => {
    const walls = OBSTACLES.filter(({top}) => top === undefined);
    let checked = 0;
    for (let x = HOME.minX + 0.3; x < HOME.maxX; x += 0.4)
      for (let z = 0.3; z < HOME.maxZ; z += 0.4) {
        const at = {x, z};
        if (OBSTACLES.some((o) => pushOut(at, 0.12, o) !== at)) continue;
        for (let turn = 0; turn < 12; turn++) {
          const angle = (turn * Math.PI) / 6;
          // сярэдзіна галавы — крыху наперадзе ад цела
          const head = {x: x + Math.sin(angle) * 0.06, y: 0.45, z: z + Math.cos(angle) * 0.06};
          const away = back(angle, 0.36);
          const reach = clearDistance(head, away, 1.05, OBSTACLES, HEIGHT);
          const eye = {x: head.x + away.x * reach, z: head.z + away.z * reach};
          expect(walls.filter((o) => isInside(eye, o)), JSON.stringify({x, z, turn, reach})).toEqual([]);
          expect(isInside(eye, {kind: 'box', ...HOME})).toBe(true);
          checked++;
        }
      }
    expect(checked).toBeGreaterThan(300);
  });
});
