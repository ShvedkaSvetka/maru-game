import {describe, expect, it} from 'vitest';
import {BEDS, OBSTACLES, WALK_AREA} from '../apartment/layout';
import {createCat, createSleepingCat, GRUDGE, IDLE, knock, rouse, stepLife} from './cat-life';
import type {Cat, Input} from './cat-life';
import {createCatState} from './cat-motion';
import {canSwat, fightBack} from './quarrel';

const world = {obstacles: OBSTACLES, area: WALK_AREA, beds: BEDS.timka};
const friend = createSleepingCat(createCatState(0, 0, 0), BEDS.marusia[1], 1);
const none: Input = {direction: {x: 0, z: 0}, act: false, jump: false};
const live = (cat: Cat, input: Input, seconds: number, other = friend) => {
  let next = cat;
  for (let i = 0; i < seconds * 60; i++) next = stepLife(next, input, 1 / 60, world, other);
  return next;
};

describe('сон на ложку і канапе', () => {
  it.each([[0.3, 3.6], [0.1, 0.5], [1.85, 0.4], [1.7, 1.9], [-2.3, 4.1], [-1.8, 0.5], [-2.4, 2.8], [0.46, 0.8], [-4.4, 3.4], [-4.5, 5.3], [1.8, 5], [1.2, 3.8], [-0.2, 5.6], [-5.4, 0.6]])('кот без гульца даходзіць да ложка з (%f, %f)', (x, z) => {
    const cat = live(createCat(createCatState(x, z, 0)), none, IDLE.standing + 25);
    expect(cat.life.kind).toBe('asleep');
    expect(cat.height).toBe(BEDS.timka[0].place.y);
    expect(cat.motion.activity).toBe('sleep');
  });
  it('не засынае, пакуль ім гуляюць, і не ходзіць следам', () => {
    const start = createCat(createCatState(0.3, 3.7, 0));
    const waiting = live(start, none, IDLE.standing - 1, createCat(createCatState(-1.5, 3.3, 0)));
    expect(waiting.life.kind).toBe('awake');
    expect(waiting.motion.position).toEqual(start.motion.position);
  });
  it('пасаджаны кот чакае даўжэй', () => {
    const sitting = stepLife(createCat(createCatState(0.3, 3.7, 0)), {...none, act: true}, 1 / 60, world, friend);
    expect(live(sitting, none, IDLE.posing - 1).motion.activity).toBe('sit');
  });
  it('прачынаецца ад клавішы руху і саскоквае з канапы', () => {
    const cat = live(createSleepingCat(createCatState(0, 0, 0), BEDS.timka[1], 1), {...none, direction: {x: -1, z: 0}}, 0.8);
    expect(cat.life.kind).toBe('awake');
    expect(cat.height).toBe(0);
    expect(cat.motion.position.x).toBeLessThan(-1.3);
  });
  it('звычайна спіць на ложку, кожны трэці раз — на канапе', () => {
    const places = [0, 1, 2, 3].map((naps) => live({...createCat(createCatState(-1.9, 3.96, 0)), naps}, none, IDLE.standing + 20)).map(({life}) => life);
    expect(places).toEqual([0, 0, 1, 0].map((bed) => ({kind: 'asleep', bed})));
  });
  it('патурбаваны кот устае, глядзіць на крыўдзіцеля і праз некалькі секунд зноў кладзецца', () => {
    const sleeping = createSleepingCat(createCatState(0, 0, 0), BEDS.timka[0]);
    const {x, z} = sleeping.motion.position;
    const roused = rouse(sleeping, {x: x + 1, z});
    expect([roused.life.kind, roused.isRoused]).toEqual(['awake', true]);
    expect(roused.motion.heading).toBeCloseTo(Math.PI / 2);
    expect(live(roused, none, IDLE.roused + 2).life).toEqual({kind: 'asleep', bed: 0});
    expect(live(roused, {...none, direction: {x: -1, z: 0}}, 0.1).isRoused).toBe(false);
  });
  it('гулец перахоплівае ката па дарозе да канапы', () => {
    const going = live(createCat(createCatState(1.7, 1.9, 0)), none, IDLE.standing + 0.5);
    expect(going.life.kind).toBe('going');
    expect(live(going, {...none, direction: {x: 1, z: 0}}, 0.1).life.kind).toBe('awake');
  });
});

describe('бойка', () => {
  /** Злы кот б'ецца сам, а крыўдзіцель стаіць на месцы. */
  const quarrel = (foe: Cat, seconds: number) => {
    let cat = rouse(createSleepingCat(createCatState(0, 0, 0), BEDS.timka[0]), foe.motion.position);
    let swats = 0;
    for (let i = 0; i < seconds * 60; i++) {
      const input = fightBack(cat, foe, OBSTACLES) ?? none;
      if (input.paw) swats++;
      cat = stepLife(cat, input, 1 / 60, world, foe);
    }
    return {cat, swats};
  };
  const {x, z} = BEDS.timka[0].place;
  it('разбуджаны кот спачатку мяўкае, потым некалькі разоў б\'е лапай і супакойваецца', () => {
    const foe = {...createCat(createCatState(x - 0.45, z, 0)), height: 0.52};
    expect(quarrel(foe, 0.5).swats).toBe(0);
    expect(quarrel(foe, GRUDGE.roused).swats).toBeGreaterThan(4);
    const {cat} = quarrel(foe, GRUDGE.roused + 1);
    expect([cat.grudge, cat.isRoused, fightBack(cat, foe, OBSTACLES)]).toEqual([0, true, null]);
  });
  it('саскоквае за крыўдзіцелем з ложка, але не лезе праз сцяну', () => {
    const near = createCat(createCatState(-4.4, 3.5, 0));
    const {cat, swats} = quarrel(near, 4);
    expect([cat.height, canSwat(cat, near)]).toEqual([0, true]);
    expect(swats).toBeGreaterThan(0);
    expect(quarrel(createCat(createCatState(-1.9, 1.2, 0)), 4).cat.height).toBe(0.52);
  });
  it('ад удару кот адлятае і злуецца сам, а гулец перахоплівае злога ката', () => {
    const hit = live(knock(createCat(createCatState(0, 3.6, 0)), {x: -1, z: 3.6}, 2.6), none, 0.5);
    expect(hit.motion.position.x).toBeGreaterThan(0.12);
    expect(hit.grudge).toBeGreaterThan(0);
    const roused = rouse(createSleepingCat(createCatState(0, 0, 0), BEDS.timka[0]), {x: 0, z: 0});
    expect(live(roused, {...none, direction: {x: -1, z: 0}}, 0.1).isRoused).toBe(false);
  });
});

describe('скачок', () => {
  const jumpFrom = (x: number, z: number, direction: {x: number; z: number}, run: number, start?: Cat) => {
    const leap = stepLife(start ?? createCat(createCatState(x, z, Math.atan2(direction.x, direction.z))), {direction, act: false, jump: true}, 1 / 60, world, friend);
    return live(live(leap, {...none, direction}, run), none, 1);
  };
  it('на месцы падскоквае і вяртаецца на падлогу', () => {
    const leap = stepLife(createCat(createCatState(0.2, 3.6, 0)), {...none, jump: true}, 1 / 60, world, friend);
    expect(live(leap, none, 0.45).height).toBeGreaterThan(1);
    const landed = live(leap, none, 1.2);
    expect([landed.height, landed.motion.activity]).toEqual([0, 'stand']);
  });
  it.each([
    ['канапу', -1.7, 1.5, {x: 1, z: 0}, 0.72, 0.46],
    ['стол', 0.46, 0.25, {x: 0, z: 1}, 0.5, 0.755],
    ['крэсла', 0.46, 2.05, {x: 0, z: -1}, 0.62, 0.46],
    ['стальніцу', 1.7, 2.3, {x: 1, z: 0}, 0.75, 0.905],
    ['тумбу', -1.7, 1.2, {x: -1, z: 0}, 0.62, 0.46],
  ])('заскоквае на %s', (_, x, z, direction, run, height) => expect(jumpFrom(x, z, direction, run).height).toBeCloseTo(height, 2));
  it('не праскоквае праз стальніцу стала знізу', () => {
    const leap = stepLife(createCat(createCatState(0.46, 0.8, 0)), {...none, jump: true}, 1 / 60, world, friend);
    expect(live(leap, none, 0.4).height).toBeLessThan(0.3);
    expect(live(leap, none, 1).height).toBe(0);
  });
  it.each([['стала', 0.46, 0.82, 0.755], ['стальніцы', 2.4, 1.5, 0.905], ['тумбы', -2.49, 1.5, 0.46]])('з %s сам спускаецца і ідзе спаць', (_, x, z, height) => {
    const cat = live({...createCat(createCatState(x, z, 0)), height}, none, IDLE.standing + 25);
    expect(cat.life.kind).toBe('asleep');
  });
  it.each([
    ['канапу', -1.5, 1.2, Math.PI / 2, 0.46],
    ['стол', 0.46, 0.2, 0, 0.755],
    ['крэсла', 0.46, 2.0, Math.PI, 0.46],
    ['стальніцу', 1.75, 2.3, Math.PI / 2, 0.905],
    ['тумбу', -2, 1.5, -Math.PI / 2, 0.46],
    ['ложак', -4.4, 3.3, Math.PI, 0.52],
    ['падваконне', -4.5, 0.7, Math.PI, 0.36],
    ['умывальнік', 1.8, 5, Math.PI / 2, 0.86],
    ['пуф', -0.7, 5.4, 0, 0.42],
  ])('з месца па адной клавішы трапляе на %s', (_, x, z, heading, height) => {
    const leap = stepLife(createCat(createCatState(x, z, heading)), {...none, jump: true}, 1 / 60, world, friend);
    const cat = live(leap, none, 1);
    expect(cat.height).toBeCloseTo(height, 2);
    expect(cat.life.kind).toBe('awake');
  });
  it('не прызямляецца на соннага ката', () => {
    const {place} = BEDS.marusia[1];
    const leap = stepLife(createCat(createCatState(-1.5, place.z, Math.PI / 2)), {...none, jump: true}, 1 / 60, world, friend);
    const cat = live(leap, none, 1);
    expect(cat.height).toBeCloseTo(0.46, 2);
    expect(Math.hypot(cat.motion.position.x - place.x, cat.motion.position.z - place.z)).toBeGreaterThan(0.35);
  });
  it('не заскоквае праз сцяну на мэблю суседняга пакоя', () => {
    // за сцяной тумба пад тэлевізарам, кот стаіць каля яе ў спальні
    const wardrobeSide = createCat(createCatState(-3.03, 3.2, Math.PI / 2));
    const cat = live(stepLife(wardrobeSide, {...none, jump: true}, 1 / 60, world, friend), none, 1);
    expect(cat.motion.position.x).toBeLessThan(-2.822);
    const fromDesk = {...createCat(createCatState(-3.1, 0.7, Math.PI / 2)), height: 0.77};
    expect(live(stepLife(fromDesk, {...none, jump: true}, 1 / 60, world, friend), none, 1).motion.position.x).toBeLessThan(-2.822);
  });
  it('з мэблі каля сцяны саскоквае ў свой пакой', () => {
    const cat = live({...createCat(createCatState(-3, 0.7, 0)), height: 0.77}, none, IDLE.standing + 1);
    expect(cat.motion.position.x).toBeLessThan(-2.822);
    expect(cat.height).toBeLessThan(0.77);
  });
});
