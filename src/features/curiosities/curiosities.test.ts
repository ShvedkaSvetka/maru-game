import {describe, expect, it, vi} from 'vitest';
import {BASIN, OBSTACLES, obstaclesOf, OPEN_OBSTACLES, PERCH, TOILET_BOWL, WALK_AREA} from '../apartment';
import {createBalconyDoor, createToiletLid} from '../apartment/doors';
import {createCat, createCatState, stepLife} from '../cat-movement';
import type {Input} from '../cat-movement';
import {pushOut} from '../../shared/collision';
import {pickTargets} from '../mischief/paw';
import {OWNER_RADIUS} from '../owner';
import {findPath} from '../../shared/path';
import {BALCONY_HANDLE, BALCONY_STAND, createBalcony} from './balcony';
import {createBath, FILL_TIME, HEARS_AFTER} from './bath';
import {bite, createCourier, HALL, isDoorOpen, isExpected, stepCourier, VISITS} from './courier';
import type {Courier, CourierWorld} from './courier';
import {createDrops} from './drops';
import {createFishing} from './fish';
import {CHANGE, createBirds, KINDS} from './birds';
import {CARGO, createParcels} from './parcels';
import type {Cargo} from './parcels';
import type {Visitor} from './types';

const DT = 1 / 60;
const visitor = (x: number, z: number, heading: number, more: Partial<Visitor> = {}): Visitor => ({name: 'marusia', position: {x, z}, heading, height: 0, speed: 0, isFlying: false, isAsleep: false, canReach: true, isAngry: false, isStill: true, ...more});
const noise = () => {};

describe('хазяйка зачыняе балкон', () => {
  const open = () => {
    const [door, annoy, say] = [createBalconyDoor(), vi.fn(), vi.fn()];
    const balcony = createBalcony({door, hit: noise, annoy, say});
    const inside = visitor(1.5, 0.4, Math.PI);
    expect(balcony.job).toBeNull();
    balcony.offers(inside, true)[0].act();
    for (let i = 0; i < 120; i++) door.update(DT);
    return {door, annoy, say, balcony};
  };
  const [away, outside] = [visitor(-1, 3, 0), visitor(1.5, -1.2, 0)];
  it('кот адчыніў: яна злуецца, прыходзіць і зачыняе', () => {
    const {annoy, say, balcony} = open();
    expect([annoy.mock.calls, say.mock.calls.length, balcony.isOpen]).toEqual([[['door', 'marusia']], 1, true]);
    expect(balcony.job).toMatchObject({isCare: true, isUrgent: true});
    balcony.close([away]);
    expect([balcony.job, balcony.isOpen]).toEqual([null, false]);
  });
  it('ката на балконе не зачыняе: кліча дадому і прыходзіць зноў, калі ён вернецца', () => {
    const {say, balcony} = open();
    balcony.close([outside]);
    balcony.step([outside]);
    expect([balcony.isOpen, balcony.job]).toEqual([true, null]);
    expect(say).toHaveBeenLastCalledWith('owner', 'Ану дадому, холадна!');
    balcony.step([away]);
    expect(balcony.job).not.toBeNull();
    balcony.close([away]);
    expect(balcony.isOpen).toBe(false);
  });
  it('яна дацягваецца да ручкі і не стаіць там, дзе пройдзе палатно', () => {
    const solid = OPEN_OBSTACLES.map((o) => ({...o, passUnder: false}));
    const {x, z} = BALCONY_STAND;
    expect(solid.filter((o) => pushOut(BALCONY_STAND, OWNER_RADIUS, o) !== BALCONY_STAND)).toEqual([]);
    expect(findPath({x: -1.5, z: 1.85}, BALCONY_STAND, OWNER_RADIUS, solid, WALK_AREA)).not.toBeNull();
    expect(Math.hypot(x - BALCONY_HANDLE.x, z - BALCONY_HANDLE.z)).toBeLessThan(0.6);
    expect(Math.hypot(x - 2.01, z + 0.2)).toBeGreaterThan(0.95 + OWNER_RADIUS);
  });
});

describe('рыбкі ва ўнітазе', () => {
  const cat = visitor(TOILET_BOWL.x - 0.45, TOILET_BOWL.z, Math.PI / 2);
  const perched = visitor(PERCH.x, PERCH.z, PERCH.heading, {height: PERCH.y});
  it('спачатку вечка, потым рыбка каля паверхні, але толькі з унітаза', () => {
    const lid = createToiletLid();
    const fish = createFishing(lid, createDrops(), noise);
    const wait = (seconds: number) => {
      for (let i = 0; i < seconds * 60; i++) {
        lid.update(DT);
        fish.step(DT);
      }
    };
    const [open] = pickTargets(cat, fish.offers(cat, [])).right ? fish.offers(cat, []) : [];
    expect(open.label).toBe('адчыніць унітаз');
    open.act();
    wait(1);
    // з падлогі вады не відаць
    expect([fish.offers(cat, []), fish.isBelow(cat)]).toEqual([[], true]);
    let tries = 0;
    for (; fish.caught < 3 && tries < 300; tries++) {
      wait(0.1);
      const {right} = pickTargets(perched, fish.offers(perched, []));
      if (right?.label === 'злавіць рыбку') right.act();
    }
    expect(fish.caught).toBe(3);
    // пасля кожнай злоўленай астатнія хаваюцца
    expect(tries).toBeGreaterThan(20);
    fish.tidy();
    expect([fish.caught, fish.offers(cat, [])[0].label]).toEqual([0, 'адчыніць унітаз']);
  });
  it('на адчынены ўнітаз кот заскоквае з падлогі і адразу глядзіць у ваду', () => {
    const world = {obstacles: obstaclesOf(false, true), area: WALK_AREA, beds: []};
    let jumper = createCat(createCatState(1.02, 3.8, Math.PI / 2));
    for (let i = 0; i < 90; i++) jumper = stepLife(jumper, {direction: {x: 0, z: 0}, act: false, jump: i === 0}, DT, world, createCat(createCatState(-4, 2, 0)));
    expect(jumper.height).toBeCloseTo(PERCH.y);
    const {position, heading} = jumper.motion;
    expect(Math.abs(Math.sin(heading) - 1)).toBeLessThan(0.02);
    expect(createFishing(createToiletLid(), createDrops(), noise).isPerched(visitor(position.x, position.z, heading, {height: jumper.height}))).toBe(true);
    // спісы сталыя, інакш сетка шляхоў лічылася б кожны кадр
    expect(obstaclesOf(true, true)).toBe(obstaclesOf(true, true));
  });
  it('праз сцяну і калі на вечку сядзіць другі кот, не дастаць', () => {
    const fish = createFishing(createToiletLid(), createDrops(), noise);
    expect(fish.offers(visitor(1.5, 4.55, Math.PI), [])).toEqual([]);
    expect(fish.offers(cat, [visitor(TOILET_BOWL.x, TOILET_BOWL.z, 0, {name: 'timka', height: 0.43})])).toEqual([]);
  });
});

describe('галубы на балконе', () => {
  // кот ідзе да голуба на падлозе: moving — ці рухаецца ў гэты момант
  const hunt = (moving: (alert: number, time: number) => boolean) => {
    const pigeons = createBirds(noise, () => 0.5);
    const [prey] = pigeons.flock;
    let distance = 1.5;
    for (let t = 0; t < 40; t += DT) {
      const isMoving = moving(prey.alert, t);
      if (isMoving) distance -= 1.4 * DT;
      const cat = visitor(prey.at.x - distance, prey.at.z, Math.PI / 2, {speed: isMoving ? 1.4 : 0});
      pigeons.step(DT, [cat]);
      if (prey.state !== 'perched') return pigeons.caught;
      const {right} = pickTargets(cat, pigeons.offers(cat));
      if (right) right.act();
    }
    return pigeons.caught;
  };
  it('ад бегу ўзлятаюць раней, чым дацягнецца лапа', () => expect(hunt(() => true)).toBe(0));
  it('калі заміраць, пакуль птушка глядзіць, яе можна злавіць', () => {
    let isHiding = false;
    expect(hunt((alert) => {
      isHiding = isHiding ? alert > 0.05 : alert > 0.5;
      return !isHiding;
    })).toBe(1);
  });
  it('вяртаюцца, калі каля іх спакойна', () => {
    const pigeons = createBirds(noise);
    for (let i = 0; i < 60; i++) pigeons.step(DT, [visitor(1.3, -1.2, 0, {speed: 1.4})]);
    expect(pigeons.flock.some(({state}) => state !== 'perched')).toBe(true);
    for (let i = 0; i < 60 * 30; i++) pigeons.step(DT, []);
    expect(pigeons.flock.map(({state}) => state)).toEqual(['perched', 'perched', 'perched']);
  });
  it('праз адчыненыя дзверы кот выходзіць і вяртаецца, а праз зачыненыя — не', () => {
    const run = (obstacles: typeof OBSTACLES, from: {x: number; z: number}, dz: number) => {
      let cat = createCat(createCatState(from.x, from.z, dz < 0 ? Math.PI : 0));
      const input: Input = {direction: {x: 0, z: dz}, act: false, jump: false};
      for (let i = 0; i < 180; i++) cat = stepLife(cat, input, DT, {obstacles, area: WALK_AREA, beds: []}, createCat(createCatState(-5, 5, 0)));
      return cat;
    };
    expect(run(OBSTACLES, {x: 1.5, z: 1}, -1).motion.position.z).toBeGreaterThan(0);
    const out = run(OPEN_OBSTACLES, {x: 1.5, z: 1}, -1);
    expect(out.motion.position.z).toBeLessThan(-1.3);
    expect(out.motion.position.z).toBeGreaterThan(-1.71);
    expect(out.height).toBeCloseTo(0, 2);
    expect(run(OPEN_OBSTACLES, {x: 1.5, z: -1}, 1).motion.position.z).toBeGreaterThan(0.5);
  });
});

describe('чароды мяняюцца', () => {
  it('галубы адлятаюць, прылятаюць вераб\'і ці снегіры, і іх таксама ловяць', () => {
    const birds = createBirds(noise);
    expect(birds.kind).toBe('pigeon');
    const seen = new Set<string>();
    for (let i = 0; i < 60 * 1500; i += 3) {
      birds.step(DT * 3, []);
      seen.add(birds.kind);
    }
    expect([...seen].sort()).toEqual(['bullfinch', 'pigeon', 'sparrow']);
    birds.comeAs('sparrow');
    expect(birds.news).toContain('вераб');
    for (let i = 0; i < 60 * 12; i++) birds.step(DT, []);
    expect(birds.flock).toHaveLength(KINDS.sparrow.colors.length);
    const {at} = birds.flock.find((bird) => bird.at.y === 0)!;
    const {right} = pickTargets(visitor(at.x - 0.3, at.z, Math.PI / 2), birds.offers(visitor(at.x - 0.3, at.z, Math.PI / 2)));
    expect(right?.label).toBe('злавіць вераб\'я');
    right!.act();
    expect(birds.caught).toBe(1);
  });
  it('пакуль кот на балконе, чарада тая самая', () => {
    const birds = createBirds(noise);
    for (let i = 0; i < 60 * (CHANGE.least + CHANGE.more + 20); i++) birds.step(DT, [visitor(2.4, -0.4, 0)]);
    expect(birds.kind).toBe('pigeon');
  });
});

describe('пасылкі', () => {
  const at = visitor(0.2, 5.95, Math.PI / 2);
  const start = () => {
    const world = {hit: noise, onEat: vi.fn(), onToys: vi.fn(), onMint: vi.fn(), annoy: vi.fn(), say: vi.fn()};
    return {world, parcels: createParcels(world)};
  };
  it.each(Object.keys(CARGO) as Cargo[])('%s: адкрыць лапай і ўзяць усё, што ўнутры', (cargo) => {
    const {world, parcels} = start();
    parcels.deliver(cargo);
    parcels.paw(at)[0].act();
    let taken = 0;
    for (; parcels.teeth(at).length; taken++) parcels.teeth(at)[0].act();
    expect([taken, parcels.opened]).toEqual([CARGO[cargo].portions, 1]);
    expect(world.onToys).toHaveBeenCalledTimes(cargo === 'toys' ? 1 : 0);
    expect(world.onMint).toHaveBeenCalledTimes(cargo === 'mint' ? CARGO.mint.portions : 0);
    // злуецца толькі за сваю піцу
    expect(world.annoy).toHaveBeenCalledTimes(cargo === 'pizza' ? CARGO.pizza.portions : 0);
  });
  it('змесціва кожны раз іншае', () => {
    const {parcels} = start();
    let last = '';
    for (let i = 0; i < 20; i++) {
      parcels.deliver();
      expect(parcels.cargo).not.toBe(last);
      last = parcels.cargo;
    }
  });
});

describe('кур\'ер', () => {
  const run = (courier: Courier, seconds: number, world: Partial<CourierWorld> = {}) => {
    let next = courier;
    for (let i = 0; i < seconds * 60; i++) next = stepCourier(next, {isMet: true, door: 1, cats: [], ...world}, DT);
    return next;
  };
  const cat = visitor(HALL.x - 0.42, HALL.z, Math.PI / 2);
  it('звоніць, чакае хазяйку, прыносіць скрынку і сыходзіць', () => {
    const ringing = run(createCourier(), VISITS.first + 5, {isMet: false});
    expect([ringing.phase, isExpected(ringing), isDoorOpen(ringing)]).toEqual(['ring', true, false]);
    const inside = run(ringing, 6);
    expect(inside).toMatchObject({phase: 'stay', z: HALL.z, hasParcel: false});
    expect(isDoorOpen(inside)).toBe(true);
    const gone = run(inside, 22);
    expect([gone.phase, isExpected(gone), isDoorOpen(gone)]).toEqual(['away', false, false]);
    // калі не адчынілі, прыходзіць пазней
    expect(run(ringing, 80, {isMet: false}).phase).toBe('away');
  });
  it('гладзіць ката, які спакойна стаіць побач, і толькі аднаго: першая Маруся', () => {
    const inside = run(run(createCourier(), VISITS.first + 1), 6);
    const timka = visitor(HALL.x + 0.42, HALL.z, -Math.PI / 2, {name: 'timka'});
    expect(run(inside, 1, {cats: [timka, cat]}).pet).toBe('marusia');
    expect(run(inside, 1, {cats: [{...cat, isStill: false}]}).pet).toBeNull();
    // пакуль гладзіць, застаецца даўжэй
    expect(run(inside, 18, {cats: [cat]})).toMatchObject({phase: 'stay', pet: 'marusia'});
  });
  it('пасля ўкусу адразу ідзе', () => {
    const inside = run(run(createCourier(), VISITS.first + 1), 6);
    const bitten = bite(inside);
    expect(run(bitten, 1, {cats: [cat]})).toMatchObject({phase: 'stay', pet: null});
    expect(run(bitten, 2, {cats: [cat]}).phase).toBe('leave');
  });
});

describe('купанне ў мыйцы', () => {
  const onCounter = visitor(1.6, 2.5, Math.PI / 2, {height: 0.905});
  const inWater = visitor(1.98, 2.56, 0, {name: 'timka', height: BASIN.bottom});
  const start = () => {
    const annoy = vi.fn();
    const bath = createBath(createDrops(), noise, annoy);
    const run = (seconds: number, cats: Visitor[] = [], isOwnerHere = false) => {
      for (let i = 0; i < seconds * 60; i++) bath.step(DT, cats, isOwnerHere);
    };
    return {annoy, bath, run};
  };
  it('кран адкрываецца лапай са стальніцы, а не з падлогі', () => {
    const {bath, run} = start();
    expect(bath.offers(visitor(1.7, 2.05, 0))).toEqual([]);
    const {right} = pickTargets(onCounter, bath.offers(onCounter));
    expect(right?.label).toBe('адкрыць кран');
    right!.act();
    run(FILL_TIME + 0.1);
    expect(bath.level).toBe(1);
  });
  it('за купанне хазяйка злуецца адзін раз, за патоп — яшчэ', () => {
    const {annoy, bath, run} = start();
    run(3, [inWater]);
    expect(annoy).not.toHaveBeenCalled();
    bath.offers(onCounter)[0].act();
    run(FILL_TIME * 0.7, [inWater]);
    expect(annoy.mock.calls).toEqual([['bath', 'timka']]);
    run(HEARS_AFTER, [inWater]);
    // купаўся адзін, а кран адкрыў другі
    expect(annoy.mock.calls).toEqual([['bath', 'timka'], ['flood', 'marusia']]);
    expect([bath.isAlarming, bath.baths]).toEqual([true, 1]);
  });
  it('хазяйка закрывае кран, спускае ваду, і лужына высыхае', () => {
    const {bath, run} = start();
    bath.offers(onCounter)[0].act();
    run(HEARS_AFTER);
    // пакуль кот у вадзе, яна чакае
    run(2, [inWater], true);
    expect([bath.isRunning, bath.level, bath.isAlarming]).toEqual([false, 1, true]);
    run(4, [onCounter], true);
    expect([bath.level, bath.isAlarming]).toEqual([0, false]);
    run(20);
    expect(bath.spill).toBe(0);
  });
  it('кот становіцца ў мыйку і выскоквае назад', () => {
    const world = {obstacles: OBSTACLES, area: WALK_AREA, beds: []};
    const friend = createCat(createCatState(-5, 5, 0));
    let cat = {...createCat(createCatState(1.55, 2.56, Math.PI / 2)), height: 0.905};
    const go = (x: number, jump: boolean, steps: number) => {
      for (let i = 0; i < steps; i++) cat = stepLife(cat, {direction: {x, z: 0}, act: false, jump: jump && i === 0}, DT, world, friend);
    };
    while (cat.motion.position.x < 1.95) go(1, false, 1);
    go(0, false, 40);
    expect(cat.height).toBeCloseTo(BASIN.bottom, 2);
    go(0, true, 90);
    expect(cat.height).toBeCloseTo(BASIN.bottom, 2);
    while (cat.motion.position.x > 1.6) go(-1, false, 1);
    go(0, false, 40);
    expect(cat.height).toBeCloseTo(0.905, 2);
  });
});

it('з балкона ёсць дарога дадому', () => {
  const floor = OPEN_OBSTACLES.filter(({top}) => top === undefined || top > 0.14);
  expect(findPath({x: 1.4, z: -1.2}, {x: 1.5, z: 1.9}, 0.114, floor, WALK_AREA)).not.toBeNull();
  expect(findPath({x: 1.4, z: -1.2}, {x: 1.5, z: 1.9}, 0.114, OBSTACLES, WALK_AREA)).toBeNull();
});
