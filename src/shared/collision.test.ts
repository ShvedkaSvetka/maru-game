import {describe, expect, it} from 'vitest';
import {pushOut, resolve} from './collision';
import type {Obstacle} from './collision';

const sofa: Obstacle = {kind: 'box', minX: -1, maxX: 1, minZ: -1, maxZ: 1};
const area = {minX: -5, maxX: 5, minZ: -5, maxZ: 5};

describe('сутыкненні', () => {
  it('не чапае таго, хто далёка', () => expect(pushOut({x: 3, z: 0}, 0.2, sofa)).toEqual({x: 3, z: 0}));
  it('выштурхоўвае да краю прадмета', () => expect(pushOut({x: 1.1, z: 0}, 0.2, sofa).x).toBeCloseTo(1.2));
  it('выпускае з сярэдзіны прадмета', () => expect(pushOut({x: 0.9, z: 0}, 0.2, sofa).x).toBeCloseTo(1.2));
  it('абыходзіць круглую перашкоду', () => expect(pushOut({x: 0.3, z: 0}, 0.2, {kind: 'circle', x: 0, z: 0, radius: 0.3}).x).toBeCloseTo(0.5));
  it('не выпускае з пакоя', () => expect(resolve({x: 9, z: -9}, 0.2, [sofa], area)).toEqual({x: 4.8, z: -4.8}));
});
