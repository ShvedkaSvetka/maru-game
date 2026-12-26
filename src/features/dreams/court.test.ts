import {describe, expect, it} from 'vitest';
import {COURT, createCourt, DEN, DRAGON, HISS, SOLID, stepCourt} from './court';
import type {Court, Dragon, Mouse} from './court';
import {NIGHT} from './dreams';
import type {Wish, Wishes} from './types';

const DT = 1 / 60;
const STILL: Wish = {x: 0, z: 0, jump: false, paw: false, hiss: false};
/** Цімка трохі рухаецца, каб не гуляў сам. */
const wish = (marusia: Partial<Wish> = {}): Wishes => ({marusia: {...STILL, x: 0.0001, ...marusia}, timka: {...STILL, x: 0.0001}});
const seeded = (seed = 7) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const mouse = (more: Partial<Mouse> = {}): Mouse => ({id: 1, at: {x: -0.7, z: 1.3}, heading: 0, speed: 0, state: 'eat', time: 1, snack: 0, hole: 0, ...more});
const court = (mice: Mouse[] = [], dragon: Partial<Dragon> = {}): Court => {
  const start = createCourt();
  return {...start, mice, wait: 99, dragon: {...start.dragon, time: -99, ...dragon}};
};
/** Цмок стаіць перад Марусяй. */
const facing = (z: number, more: Partial<Dragon> = {}) => court([], {at: {x: -0.7, z}, heading: 0, state: 'walk', time: 0, calm: 9, ...more});
const run = (scene: Court, seconds: number, wishes: Wishes = wish(), random = seeded()) => {
  const kinds: string[] = [];
  for (let t = 0; t < seconds; t += DT) kinds.push(...stepCourt(scene, wishes, DT, random).events.map(({kind}) => kind));
  return kinds;
};

describe('мышкі на Вавелі', () => {
  it('лапа ловіць мышку побач, а далёкую не дастае', () => {
    expect(stepCourt(court([mouse()]), wish({paw: true}), DT).caught).toBe(1);
    expect(stepCourt(court([mouse({at: {x: -0.7, z: 0.6}})]), wish({paw: true}), DT).caught).toBe(0);
  });
  it('скачок даганяе мышку', () => {
    const scene = court([mouse({at: {x: -0.7, z: 0.7}})]);
    stepCourt(scene, wish({z: -1, jump: true}), DT);
    run(scene, 0.6, wish({z: -1}));
    expect(scene.caught).toBe(1);
  });
  it('ад таго, хто бяжыць, уцякае ў нару, а ад ціхага не', () => {
    const listen = (speed: number) => {
      const scene = court([mouse({at: {x: -0.7, z: 0.6}})]);
      scene.hunters[0].speed = speed;
      return stepCourt(scene, wish(), DT).mice[0].state;
    };
    expect([listen(2.5), listen(0)]).toEqual(['run', 'eat']);
    const scene = court([mouse({at: {x: 0.4, z: -3.6}, state: 'run', time: 0, hole: 1})]);
    run(scene, 1.5);
    expect([scene.mice.length, scene.caught]).toEqual([0, 0]);
  });
});

describe('кракаўскі цмок', () => {
  it('ад шыпення побач падскоквае, бяжыць ад катоў і хаваецца ў пячоры', () => {
    const scene = facing(0.3);
    expect(run(scene, DT, wish({hiss: true}))).toEqual(expect.arrayContaining(['hiss', 'fright']));
    expect([scene.dragon.state, scene.scares]).toEqual(['shock', 1]);
    run(scene, DRAGON.shock + 1.2);
    const [cat] = scene.hunters;
    expect(Math.hypot(scene.dragon.at.x - cat.at.x, scene.dragon.at.z - cat.at.z)).toBeGreaterThan(2);
    run(scene, 9);
    expect(scene.dragon).toMatchObject({state: 'den', at: {x: DEN.x, z: DEN.z}});
  });
  it('здалёк не палохаецца, а другі раз запар не лічыцца', () => {
    const far = facing(1.7 - HISS.reach - 0.5);
    expect(run(far, DT, wish({hiss: true}))).not.toContain('fright');
    const scene = facing(0.3);
    run(scene, 3, wish({hiss: true}));
    expect(scene.scares).toBe(1);
  });
  it('дзьме на ката, а кот, які паспеў пашыпець, не чхае', () => {
    const slow = facing(0.5, {state: 'puff'});
    expect(run(slow, DRAGON.breath + 0.1)).toEqual(expect.arrayContaining(['puff', 'singed']));
    expect(slow.hunters[0].sneeze).toBeGreaterThan(0);
    const brave = facing(0.5, {state: 'puff', time: 0.5});
    expect(run(brave, 1.5, wish({hiss: true}))).not.toContain('singed');
  });
  it('пакуль цмок побач, мышак менш', () => {
    const count = (state: Dragon['state']) => {
      let sum = 0;
      const scene = {...court([], {state, calm: 99}), wait: 0};
      const random = seeded();
      for (let t = 0; t < 25; t += DT) sum += stepCourt(scene, wish(), DT, random).mice.length;
      return sum;
    };
    expect(count('den')).toBeGreaterThan(count('walk') * 1.4);
  });
});

it.each([3, 11, 29])('увесь сон без гульца: каты на двары, мышкі ловяцца, цмок палохаецца (выпадак %i)', (seed) => {
  const scene = createCourt();
  const random = seeded(seed);
  for (let t = 0; t < NIGHT.last; t += DT) {
    stepCourt(scene, {marusia: STILL, timka: STILL}, DT, random);
    for (const {at} of scene.hunters) {
      expect(at.x >= COURT.minX - 0.2 && at.x <= COURT.maxX + 0.2 && at.z >= COURT.minZ - 0.2 && at.z <= COURT.maxZ + 0.2).toBe(true);
      for (const o of SOLID) if (o.kind === 'circle') expect(Math.hypot(at.x - o.x, at.z - o.z)).toBeGreaterThan(o.radius);
    }
  }
  expect(scene.caught).toBeGreaterThan(3);
  expect(scene.caught).toBeLessThan(45);
  expect(scene.scares).toBeGreaterThan(0);
});
