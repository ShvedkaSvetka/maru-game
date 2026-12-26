import {describe, expect, it} from 'vitest';
import {OBSTACLES, WALK_AREA} from '../apartment/layout';
import {createCatState, HEAD, MAX_SPEED, nextActivity, speedOf, stepCat} from './cat-motion';
import type {CatState} from './cat-motion';
import {readDirection} from './keys';

const walk = (state: CatState, x: number, z: number, seconds: number) => {
  let next = state;
  for (let i = 0; i < seconds * 60; i++) next = stepCat(next, {x, z}, 1 / 60, OBSTACLES, WALK_AREA);
  return next;
};

describe('рух катоў', () => {
  it('разганяецца да найбольшай хуткасці і паварочваецца ў бок руху', () => {
    const cat = walk(createCatState(-1.4, 3.6, 0), 1, 0, 1);
    expect(cat.velocity.x).toBeCloseTo(MAX_SPEED, 1);
    expect(cat.heading).toBeCloseTo(Math.PI / 2, 1);
  });
  it('спыняецца, калі клавішы адпушчаныя', () => expect(speedOf(walk(walk(createCatState(-0.6, 3.6, 0), 1, 0, 0.5), 0, 0, 1))).toBeLessThan(0.01));
  it('не засоўвае галаву ў канапу і не бяжыць на месцы', () => {
    const cat = walk(createCatState(-0.68, 3.6, 0), 0, -1, 3);
    expect(cat.position.z).toBeGreaterThanOrEqual(1.5 + 2.55 / 2 + HEAD.ahead + HEAD.radius - 0.01);
    expect(speedOf(cat)).toBeLessThan(0.01);
  });
  it('застаецца ў кватэры ў любым кірунку', () => {
    for (let a = 0; a < 16; a++) {
      const {position} = walk(createCatState(0.2, 3.4, 0), Math.cos((a * Math.PI) / 8), Math.sin((a * Math.PI) / 8), 6);
      expect(position.x).toBeGreaterThanOrEqual(WALK_AREA.minX);
      expect(position.x).toBeLessThanOrEqual(WALK_AREA.maxX);
      expect(position.z).toBeGreaterThanOrEqual(WALK_AREA.minZ);
      expect(position.z).toBeLessThanOrEqual(WALK_AREA.maxZ);
    }
  });
  it.each([['сцяну з тэлевізарам ў спальню', -2.3, 1.4, -1, 0], ['сцяну кухні ў санвузел', 1.7, 2, 0, 1], ['зачыненыя дзверы балкона', 1.6, 0.5, 0, -1], ['уваходныя дзверы', 0, 5.6, 0, 1]])('не праходзіць праз %s', (_, x, z, dx, dz) => {
    const {position} = walk(createCatState(x, z, 0), dx, dz, 4);
    const inside = {minX: -2.694, maxX: 2.69, minZ: 0, maxZ: 6.304};
    expect(position.x).toBeGreaterThan(inside.minX);
    expect(position.z).toBeGreaterThan(inside.minZ);
    expect(position.z).toBeLessThan(x === 1.7 ? 2.864 : inside.maxZ);
  });
  it('праходзіць праз дзверы ў спальню', () => expect(walk(createCatState(-1.9, 3.96, -Math.PI / 2), -1, 0, 2).position.x).toBeLessThan(-3.2));
  it('мяняе позы па коле, а рух падымае ката', () => {
    expect([nextActivity('stand'), nextActivity('sit'), nextActivity('belly')]).toEqual(['sit', 'belly', 'stand']);
    expect(walk(createCatState(0, 3.6, 0, 'belly'), 1, 0, 0.1).activity).toBe('stand');
  });
  it.each([['WASD', 'KeyW', 'KeyD'], ['стрэлкі', 'ArrowUp', 'ArrowRight'], ['іх разам', 'KeyW', 'ArrowRight']])('чытае %s', (_, up, right) => {
    const {x, z} = readDirection(new Set([up, right]));
    expect([x, z]).toEqual([expect.closeTo(Math.SQRT1_2), expect.closeTo(-Math.SQRT1_2)]);
  });
  it('дзве клавішы аднаго кірунку не паскараюць, а астатнія ката не рухаюць', () => {
    expect(readDirection(new Set(['KeyW', 'ArrowUp']))).toEqual({x: 0, z: -1});
    expect(readDirection(new Set(['KeyQ', 'Space', 'KeyC']))).toEqual({x: 0, z: 0});
  });
});
