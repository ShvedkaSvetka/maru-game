import {PerspectiveCamera, Scene, Group} from 'three';
import {describe, expect, it, vi} from 'vitest';
import type {CatModel} from '../art-style';
import type {Dream} from './dream';
import {createDreams, NIGHT} from './dreams';
import {createFlight, SKY, stepFlight} from './flight';
import type {Alien, Flight} from './flight';
import {createHunt, RIDE, SOLID, SQUARE, stepHunt} from './hunt';
import type {Boar, Hunt} from './hunt';
import type {Wish, Wishes} from './types';

const DT = 1 / 60;
const STILL: Wish = {x: 0, z: 0, jump: false, paw: false, hiss: false};
/** Цімка трохі рухаецца, каб не паляваў сам. */
const wish = (marusia: Partial<Wish>, timka: Partial<Wish> = {jump: false, x: 0.0001}): Wishes => ({marusia: {...STILL, ...marusia}, timka: {...STILL, ...timka}});
/** Аднолькавы «выпадак» для кожнага тэста. */
const seeded = () => {
  let seed = 7;
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
};

describe('сон пра космас', () => {
  const alien = (more: Partial<Alien> = {}): Alien => ({id: 1, species: 'green', hasSaucer: false, at: {x: -0.5, y: 0.1, z: 0}, goal: {x: -0.5, y: 0.1, z: 0}, state: 'here', time: 0, tilt: 0, ...more});
  const sky = (...aliens: Alien[]): Flight => ({...createFlight(), aliens, wait: 99});

  it('лапа ловіць прышэльца побач і не дастае далёкага', () => {
    const near = stepFlight(sky(alien()), wish({paw: true}), DT);
    expect([near.caught, near.aliens[0].state]).toEqual([1, 'caught']);
    expect(stepFlight(sky(alien({at: {x: 1.5, y: 0.1, z: 0}})), wish({paw: true}), DT).caught).toBe(0);
  });

  it('з талеркай трэба два ўдары', () => {
    const flight = sky(alien({hasSaucer: true}));
    stepFlight(flight, wish({paw: true}), DT);
    expect([flight.caught, flight.aliens[0].hasSaucer]).toEqual([0, false]);
    // даганяе і б'е яшчэ раз
    for (let t = 0; t < 2.5 && flight.caught === 0; t += DT) {
      const [{at}, prey] = [flight.flyers[0], flight.aliens[0].at];
      stepFlight(flight, wish({x: Math.sign(prey.x - at.x), z: -Math.sign(prey.y - at.y), paw: true}), DT);
    }
    expect(flight.caught).toBe(1);
  });

  it('рывок хутчэйшы за палёт, а з поля не выляцець', () => {
    const fly = (jump: boolean) => {
      const flight = sky();
      stepFlight(flight, wish({x: 1, jump}), DT);
      for (let t = 0; t < 0.25; t += DT) stepFlight(flight, wish({x: 1}), DT);
      return flight.flyers[0].at.x;
    };
    expect(fly(true)).toBeGreaterThan(fly(false) + 0.5);
    const flight = sky();
    for (let t = 0; t < 5; t += DT) stepFlight(flight, wish({x: 1, z: -1}), DT);
    expect(flight.flyers[0].at).toMatchObject({x: SKY.x, y: SKY.y});
  });

  it('каты без гульца ловяць самі, але не ўсіх', () => {
    const flight = createFlight();
    const random = seeded();
    for (let t = 0; t < NIGHT.last; t += DT) stepFlight(flight, {marusia: STILL, timka: STILL}, DT, random);
    expect(flight.caught).toBeGreaterThan(5);
    expect(flight.aliens.length).toBeGreaterThan(0);
  });
});

describe('сон пра Варшаву', () => {
  const boar = (more: Partial<Boar> = {}): Boar => ({id: 1, kind: 'boar', at: {x: -0.7, z: 0.4}, heading: Math.PI, speed: 0, state: 'walk', time: 0, bin: 0, rider: null, ...more});
  const square = (...boars: Boar[]): Hunt => ({...createHunt(), boars, wait: 99});

  it('скачок на спіну: кот катаецца і саскоквае', () => {
    const hunt = square(boar({at: {x: -0.7, z: 0.75}, state: 'eat'}));
    stepHunt(hunt, wish({z: -1, jump: true}), DT);
    for (let t = 0; t < 0.6 && hunt.caught === 0; t += DT) stepHunt(hunt, wish({z: -1}), DT);
    expect([hunt.caught, hunt.hunters[0].on, hunt.boars[0].rider]).toEqual([1, 1, 'marusia']);
    for (let t = 0; t < RIDE + 1; t += DT) stepHunt(hunt, wish({x: 0.0001}), DT);
    expect(hunt.hunters[0].on).toBe(null);
    expect(hunt.boars[0]?.state ?? 'leave').toBe('leave');
  });

  it('хто бяжыць, таго дзік чуе здалёк, а хто крадзецца — не', () => {
    const listen = (speed: number) => {
      const hunt = square(boar({at: {x: -0.7, z: 0.2}}));
      hunt.hunters[0].speed = speed;
      stepHunt(hunt, wish({x: 0.0001}), DT);
      return hunt.boars[0].state;
    };
    expect(listen(2.5)).toBe('run');
    expect(listen(0)).not.toBe('run');
  });

  it('каты не выбягаюць з плошчы і не праходзяць праз сметніцы, а дзікаў хапае', () => {
    const hunt = createHunt();
    const random = seeded();
    let seen = 0;
    for (let t = 0; t < NIGHT.last; t += DT) {
      stepHunt(hunt, {marusia: STILL, timka: {...STILL, x: Math.sin(t * 0.7), z: Math.cos(t * 0.4), jump: Math.floor(t) % 3 === 0}}, DT, random);
      seen = Math.max(seen, hunt.boars.length);
      for (const {at, on} of hunt.hunters) {
        if (on !== null) continue;
        expect(at.x >= SQUARE.minX - 0.1 && at.x <= SQUARE.maxX + 0.1 && at.z >= SQUARE.minZ - 0.1 && at.z <= SQUARE.maxZ + 0.1).toBe(true);
        for (const o of SOLID) if (o.kind === 'circle') expect(Math.hypot(at.x - o.x, at.z - o.z)).toBeGreaterThan(o.radius);
      }
    }
    expect(seen).toBeGreaterThan(3);
    expect(hunt.caught).toBeGreaterThan(3);
  });
});

describe('сны', () => {
  const stage = (): Dream => ({scene: new Scene(), camera: new PerspectiveCamera(), start: vi.fn(), stop: vi.fn(), caught: 3, step: () => [], update: vi.fn()});
  const model = () => ({root: new Group()}) as unknown as CatModel;
  const create = () => createDreams({models: {marusia: model(), timka: model()}, hit: vi.fn(), say: vi.fn(), random: () => 0, stages: {wawel: stage, space: stage, warsaw: stage}});
  const wishes = wish({});

  it('ідуць па чарзе і канчаюцца самі, злоўленыя лічацца', () => {
    const dreams = create();
    dreams.start();
    expect(dreams.now?.name).toBe('wawel');
    let result = null;
    for (let t = 0; t < NIGHT.last + NIGHT.fade + 0.5 && !result; t += DT) result = dreams.step(DT, wishes);
    expect(result).toEqual({name: 'wawel', caught: 3});
    expect(dreams.done).toEqual({wawel: 3, space: 0, warsaw: 0});
    dreams.start();
    expect(dreams.now?.name).toBe('space');
  });

  it('можна прачнуцца раней', () => {
    const dreams = create();
    dreams.start();
    dreams.wake();
    for (let t = 0; t < NIGHT.fade + 0.1; t += DT) dreams.step(DT, wishes);
    expect(dreams.now).toBe(null);
  });
});
