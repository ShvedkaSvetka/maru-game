import {describe, expect, it} from 'vitest';
import {HOME, THING_OBSTACLES} from '../apartment';
import {isInside} from '../../shared/collision';
import {createBody, pushByCat, separate, shove, stepBody} from './fall';
import type {Body} from './fall';

const DT = 1 / 60;
const table = [{kind: 'circle' as const, x: 0, z: 0, radius: 0.43, top: 0.755, passUnder: true}];
const area = {minX: -5, maxX: 5, minZ: -5, maxZ: 5};
const run = (body: Body, seconds: number, obstacles = table as Parameters<typeof stepBody>[2], room = area) => {
  const hits: number[] = [];
  for (let i = 0; i < seconds * 60; i++) {
    const hit = stepBody(body, DT, obstacles, room);
    if (hit) hits.push(hit);
  }
  return hits;
};
const cup = {radius: 0.036, height: 0.078, kind: 'tall'} as const;
const ball = {radius: 0.043, height: 0.086, kind: 'round'} as const;

describe('падзенне рэчаў', () => {
  it('ляжыць, пакуль не кранулі', () => {
    const body = createBody({x: 0.1, y: 0.755, z: 0}, cup);
    expect(run(body, 1)).toEqual([]);
    expect(body).toMatchObject({x: 0.1, y: 0.755, isStill: true});
  });
  it('з краю стала падае на падлогу са стукам, кубак валіцца набок', () => {
    const body = createBody({x: 0.35, y: 0.755, z: 0}, cup);
    shove(body, 1.2, 0, 0);
    expect(Math.max(...run(body, 4))).toBeGreaterThan(3);
    expect(body).toMatchObject({y: 0, isTipped: true, isStill: true});
    expect(body.x).toBeGreaterThan(0.46);
  });
  it('шар коціцца далей за плоскую рэч', () => {
    const reach = (kind: Body['kind']) => {
      const body = createBody({x: 0, y: 0, z: 0}, {...ball, kind});
      shove(body, 1, 0, 0);
      run(body, 5, []);
      return body.x;
    };
    expect(reach('round')).toBeGreaterThan(reach('flat') * 3);
  });
  it('мандарын выкочваецца, калі зрушылі міску', () => {
    const bowl = createBody({x: 0, y: 0.755, z: 0}, {radius: 0.12, height: 0.06, kind: 'flat'});
    const fruit = createBody({x: 0.05, y: 0.787, z: 0}, ball, bowl);
    stepBody(fruit, DT, table, area);
    expect(fruit.isStill).toBe(true);
    shove(bowl, 1, 0, 0);
    stepBody(fruit, DT, table, area);
    expect([fruit.isStill, fruit.on]).toEqual([false, null]);
  });
  it('рэчы рассоўваюць адна адну', () => {
    const [a, b] = [createBody({x: 0, y: 0, z: 0}, ball), createBody({x: 0.05, y: 0, z: 0}, ball)];
    shove(a, 0.5, 0, 0);
    for (let i = 0; i < 60; i++) {
      for (const body of [a, b]) stepBody(body, DT, [], area);
      separate([a, b]);
    }
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.08);
  });
  it('кот ссоўвае рэч перад сабой, але толькі на сваёй вышыні', () => {
    const body = createBody({x: 0, y: 0, z: 0.25}, ball);
    expect(pushByCat(body, {position: {x: 0, z: 0}, heading: 0, speed: 1.4, height: 0.755})).toBe(false);
    expect(pushByCat(body, {position: {x: 0, z: 0}, heading: 0, speed: 1.4, height: 0})).toBe(true);
    expect(body.vz).toBeGreaterThan(1);
  });
  it('у кватэры нічога не залятае ў сцены', () => {
    const walls = THING_OBSTACLES.filter(({top}) => top === undefined);
    for (const [x, z, y] of [[0.46, 0.82, 0.755], [-2.24, 3.7, 1.2], [-3.3, 0.4, 0.77], [2.36, 1.86, 0.905], [1.5, 5, 0]])
      for (let i = 0; i < 16; i++) {
        const body = createBody({x, y, z}, ball);
        shove(body, Math.cos((i * Math.PI) / 8) * 3, 1, Math.sin((i * Math.PI) / 8) * 3);
        run(body, 8, THING_OBSTACLES, HOME);
        expect(walls.filter((wall) => isInside(body, wall))).toEqual([]);
        expect(body.isStill).toBe(true);
      }
  });
});
