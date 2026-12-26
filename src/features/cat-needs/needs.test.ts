import {describe, expect, it} from 'vitest';
import {BEDS, BOWLS, LITTER_TOP, LITTERS, OBSTACLES, WALK_AREA} from '../apartment';
import type {CatName} from '../art-style';
import {createCatState, createSleepingCat, goToBed, isOnItsOwn, stepLife} from '../cat-movement';
import type {Cat} from '../cat-movement';
import {CAT_RADIUS} from '../cat-movement/cat-motion';
import {findPath} from '../../shared/path';
import {FLOOR_SPOTS} from './floor';
import {createNeeds, EVERY, PAUSE, TAKES} from './needs';
import type {NeedyCat} from './needs';
import {LITTER_LIMIT, PORTIONS} from './props';

const DT = 1 / 60;
const NAMES: readonly CatName[] = ['marusia', 'timka'];
const world = () => {
  const log: string[] = [];
  const needs = createNeeds({hit: (noise) => log.push(noise), say: (name, words) => log.push(`${name}: ${words}`), dig: (name, paw) => log.push(`${name} ${paw}`), onMess: (name) => log.push(`${name} на падлозе`)});
  return {needs, log};
};
const seen = (name: CatName, more: Partial<NeedyCat> = {}): NeedyCat => ({name, position: {x: 0, z: 4}, heading: 0, height: 0, isBusy: false, isAwake: true, isThere: false, isComing: false, ...more});

describe('патрэбы катоў', () => {
  it('кожны кот з часам хоча есці, піць, папісаць і пакакаць', () => {
    const {needs} = world();
    const met = {marusia: new Set<string>(), timka: new Set<string>()};
    for (let t = 0; t < EVERY.poo + 100; t += DT) {
      const cats = NAMES.map((name) => seen(name, {isThere: needs.placeOf(name) !== null}));
      for (const name of NAMES) {
        const place = needs.placeOf(name);
        if (place) met[name].add(place.need);
      }
      needs.step(DT, cats);
    }
    for (const name of NAMES) expect([...met[name]].sort()).toEqual(['drink', 'eat', 'pee', 'poo']);
  });
  it('заняты кот нічога не просіць, а вольны кажа, чаго хоча', () => {
    const {needs, log} = world();
    const wait = (isBusy: boolean, seconds: number) => {
      for (let t = 0; t < seconds; t += DT) needs.step(DT, [seen('timka', {isBusy})]);
    };
    wait(true, 40);
    expect(needs.placeOf('timka')).toBeNull();
    wait(false, 0.1);
    expect(needs.placeOf('timka')).toMatchObject({need: 'pee', pose: 'squat'});
    expect(needs.statusOf('timka')).toContain('латкі ў ваннай');
    expect(log).toEqual(['timka: Трэба ў латок!']);
  });
  it('гулец вядзе ката сам: каля міскі — зубамі, каля латка — лапай', () => {
    const {needs, log} = world();
    needs.step(DT, [seen('marusia', {position: {x: 0.3, z: 2.4}, heading: Math.PI / 2})]);
    const [eat] = needs.offersOf('marusia').teeth;
    expect(eat.label).toBe('паесці');
    eat.act();
    expect(needs.takeCalls()).toEqual(['marusia']);
    expect(needs.placeOf('marusia')?.need).toBe('eat');
    let done: {name: CatName; wasAwake: boolean}[] = [];
    for (let t = 0; t < TAKES.eat + 0.1; t += DT) done = [...done, ...needs.step(DT, [seen('marusia', {isThere: true, isAwake: false})])];
    expect(done).toHaveLength(1);
    expect(log).toContain('crunch');
    expect(needs.placeOf('marusia')).toBeNull();
    needs.step(DT, [seen('marusia', {position: {x: 1.3, z: 4.6}})]);
    expect(needs.offersOf('marusia').paw.map(({label}) => label)).toEqual(['схадзіць у туалет']);
  });
  it('у туалеце кот заграбае пясок, і два каты не лезуць у адзін латок', () => {
    const {needs, log} = world();
    const position = {x: 1.4, z: 4.9};
    needs.step(DT, [seen('marusia', {position}), seen('timka', {position})]);
    needs.offersOf('marusia').paw[0].act();
    needs.offersOf('timka').paw[0].act();
    const [a, b] = NAMES.map((name) => needs.placeOf(name)!.place);
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(3);
    for (let t = 0; t < TAKES.poo + 0.1; t += DT) needs.step(DT, [seen('marusia', {isThere: needs.placeOf('marusia') !== null})]);
    expect(log.filter((line) => line.startsWith('marusia '))).toEqual(['marusia right', 'marusia left']);
  });
  it.each(['eat', 'drink', 'pee'] as const)('кот без гульца сам даходзіць і робіць сваё (%s)', (need) => {
    for (const name of NAMES) {
      const {needs} = world();
      let cat: Cat = createSleepingCat(createCatState(0, 0, 0), BEDS[name][0]);
      const friend = createSleepingCat(createCatState(0, 0, 0), BEDS[name][1], 1);
      while (needs.placeOf(name)?.need !== need) needs.step(DT, [seen(name, {isThere: needs.placeOf(name) !== null})]);
      let isDone = false;
      for (let t = 0; t < 45 && !isDone; t += DT) {
        const wish = needs.placeOf(name);
        const beds = [...BEDS[name], ...(wish ? [wish] : [])];
        cat = stepLife(cat, {direction: {x: 0, z: 0}, act: false, jump: false}, DT, {obstacles: OBSTACLES, area: WALK_AREA, beds}, friend);
        const {position, heading} = cat.motion;
        const isThere = cat.life.kind === 'asleep' && wish !== null && Math.hypot(position.x - wish.place.x, position.z - wish.place.z) < 0.05;
        if (isThere) expect([cat.motion.activity, cat.height]).toEqual(need === 'pee' ? ['squat', LITTER_TOP] : ['eat', 0]);
        const [done] = needs.step(DT, [seen(name, {position, heading, height: cat.height, isAwake: !isOnItsOwn(cat), isThere, isComing: cat.life.kind === 'going'})]);
        if (!done) continue;
        isDone = true;
        cat = goToBed(cat, BEDS[name]);
      }
      expect(isDone).toBe(true);
      for (let t = 0; t < 30; t += DT) cat = stepLife(cat, {direction: {x: 0, z: 0}, act: false, jump: false}, DT, {obstacles: OBSTACLES, area: WALK_AREA, beds: BEDS[name]}, friend);
      expect(cat.life.kind).toBe('asleep');
      expect(cat.height).toBeGreaterThan(0.3);
    }
  });
  it('латкі стаяць у розных пакоях', () => {
    expect(LITTERS).toHaveLength(2);
    expect(LITTERS[0].minX - LITTERS[1].maxX).toBeGreaterThan(3);
  });
});

describe('чарга да місак і латкоў', () => {
  it('каты ходзяць па адным, і паміж імі ёсць паўза', () => {
    const {needs} = world();
    let last: {name: CatName; end: number} | null = null;
    let visits = 0;
    let going: CatName | null = null;
    for (let t = 0; t < 900; t += DT) {
      // абодва спяць: хто мае месца, той адразу ідзе
      const places = NAMES.filter((name) => needs.placeOf(name) !== null);
      expect(places.length).toBeLessThan(2);
      const [name = null] = places;
      if (name && name !== going) {
        visits++;
        if (last && last.name !== name) expect(t - last.end).toBeGreaterThan(PAUSE - 0.1);
      }
      if (!name && going) last = {name: going, end: t};
      going = name;
      needs.step(DT, NAMES.map((cat) => seen(cat, {isAwake: false, isThere: cat === name})));
    }
    expect(visits).toBeGreaterThan(20);
  });
  it('кот, якім гуляюць, чаргу не займае', () => {
    const {needs} = world();
    for (let t = 0; t < 100; t += DT) needs.step(DT, [seen('marusia'), seen('timka', {isAwake: false, isThere: needs.placeOf('timka') !== null})]);
    expect(needs.statusOf('marusia')).toContain('хоча піць');
    let isGone = false;
    for (let t = 0; t < 60; t += DT) {
      isGone ||= needs.placeOf('timka') !== null;
      needs.step(DT, [seen('marusia'), seen('timka', {isAwake: false, isThere: needs.placeOf('timka') !== null})]);
    }
    expect(isGone).toBe(true);
  });
});

describe('міскі пусцеюць, латкі перапаўняюцца', () => {
  /** Гулец прыводзіць ката і дае яму ўсё зрабіць. */
  const visit = (needs: ReturnType<typeof world>['needs'], kind: 'teeth' | 'paw', position: {x: number; z: number}) => {
    needs.step(DT, [seen('timka', {position, isBusy: true})]);
    const [offer] = needs.offersOf('timka')[kind];
    if (!offer) return false;
    offer.act();
    const place = needs.placeOf('timka');
    for (let t = 0; t < TAKES.poo + 0.1; t += DT) needs.step(DT, [seen('timka', {position, isBusy: true, isThere: needs.placeOf('timka') !== null})]);
    return place!;
  };
  const LITTER_AT = LITTERS.map(({minX, maxX, minZ, maxZ}) => ({x: (minX + maxX) / 2, z: (minZ + maxZ) / 2}));
  const fill = (needs: ReturnType<typeof world>['needs']) => {
    for (const at of LITTER_AT) for (let i = 0; i < LITTER_LIMIT; i++) expect(visit(needs, 'paw', at)).toMatchObject({name: 'у латку'});
  };
  const idsOf = (needs: ReturnType<typeof world>['needs']) => {
    needs.step(DT, [seen('timka', {isBusy: true})]);
    return needs.jobs.map(({id}) => id);
  };

  it('з пустой міскі не паясі, пакуль хазяйка не насыпле', () => {
    const {needs} = world();
    const at = {x: BOWLS.food.x, z: BOWLS.food.z - 0.45};
    for (let i = 0; i < PORTIONS; i++) expect(visit(needs, 'teeth', at)).toMatchObject({need: 'eat'});
    expect(visit(needs, 'teeth', at)).toBe(false);
    expect(idsOf(needs)).toEqual(['food']);
    needs.finish('food');
    expect(idsOf(needs)).toEqual([]);
    expect(visit(needs, 'teeth', at)).toMatchObject({need: 'eat'});
  });
  it('поўны адзін латок — кот ідзе ў другі, поўныя абодва — на падлогу', () => {
    const {needs, log} = world();
    fill(needs);
    expect(idsOf(needs)).toEqual(['litter:0', 'litter:1']);
    expect(log.some((line) => line.endsWith('на падлозе'))).toBe(false);
    const place = visit(needs, 'paw', LITTER_AT[0]);
    expect(place).toMatchObject({name: 'на падлозе', place: {y: 0}});
    expect(log).toContain('timka на падлозе');
    const [first] = idsOf(needs);
    expect(first).toMatch(/^floor:/);
    needs.finish(first);
    needs.finish('litter:1');
    expect(idsOf(needs)).toEqual(['litter:0']);
    expect(visit(needs, 'paw', LITTER_AT[1])).toMatchObject({name: 'у латку'});
  });
  it('калі латок пачысцілі, кот, які чакаў, ідзе ўжо ў яго', () => {
    const {needs} = world();
    fill(needs);
    for (let t = 0; t < EVERY.poo && needs.placeOf('marusia')?.need !== 'pee'; t += DT) needs.step(DT, [seen('marusia', {isThere: ['eat', 'drink'].includes(needs.placeOf('marusia')?.need ?? '')})]);
    expect(needs.placeOf('marusia')).toMatchObject({name: 'на падлозе'});
    needs.finish('litter:0');
    needs.step(DT, [seen('marusia')]);
    expect(needs.placeOf('marusia')).toMatchObject({name: 'у латку'});
  });
  it('купу ў латку можна папрасіць прыбраць, не чакаючы, пакуль ён напоўніцца', () => {
    const {needs} = world();
    const left: (string | null)[] = [];
    // адзін раз у туалет, потым побач з місакамі
    for (let t = 0; t < EVERY.poo && !left.some((poo) => poo); t += DT)
      left.push(...needs.step(DT, [seen('timka', {isThere: needs.placeOf('timka') !== null})]).map(({poo}) => poo));
    // пасля місак і «малой» справы купы няма
    expect(left.length).toBeGreaterThan(1);
    expect(left.filter((poo) => poo)).toHaveLength(1);
    const id = left.at(-1)!;
    expect(id).toMatch(/^litter:/);
    expect(needs.isSoiled(id)).toBe(true);
    expect(idsOf(needs)).not.toContain(id);
    needs.ask(id);
    expect(needs.jobs[0]).toMatchObject({id, isAsked: true, isUrgent: true});
    needs.finish(id);
    expect(needs.isSoiled(id)).toBe(false);
    expect(idsOf(needs)).not.toContain(id);
  });
  it('пустая міска не замінае хадзіць у туалет', () => {
    const {needs} = world();
    const at = {x: BOWLS.water.x, z: BOWLS.water.z + 0.45};
    for (let i = 0; i < PORTIONS; i++) visit(needs, 'teeth', at);
    const met = new Set<string>();
    for (let t = 0; t < 500; t += DT) {
      const place = needs.placeOf('marusia');
      if (place) met.add(place.need);
      needs.step(DT, [seen('marusia', {isThere: place !== null})]);
    }
    expect([...met].sort()).toEqual(['eat', 'pee', 'poo']);
    expect(needs.statusOf('marusia')).toContain('міска пустая');
  });
  it('на кожнае месца на падлозе кот можа дайсці', () => {
    for (const at of FLOOR_SPOTS) expect(findPath({x: 0, z: 4}, at, CAT_RADIUS, OBSTACLES.filter(({top}) => top === undefined || top > 0.14), WALK_AREA)).not.toBeNull();
  });
});
