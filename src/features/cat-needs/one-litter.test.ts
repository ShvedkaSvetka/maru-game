import {describe, expect, it} from 'vitest';
import {pushOut} from '../../shared/collision';
import type {Point} from '../../shared/collision';
import {BEDS, LITTER_TOP, LITTERS, OBSTACLES, WALK_AREA} from '../apartment';
import type {CatName} from '../art-style';
import {CAT_RADIUS, createCat, createCatState, createSleepingCat, goToBed, isOnItsOwn, stepLife} from '../cat-movement';
import type {Cat} from '../cat-movement';
import {createNeeds} from './needs';
import type {NeedyCat} from './needs';
import {LITTER_LIMIT} from './props';

const DT = 1 / 60;
/** Колькі хвілін гуляе выпадковы гулец і з якога ліку пачынае: доўгую праверку можна запусціць праз MINUTES=30 SEED=5. */
const MINUTES = Number(import.meta.env.MINUTES ?? 6);
const SEED = Number(import.meta.env.SEED ?? 7);
const NAMES: readonly CatName[] = ['marusia', 'timka'];
const other = (name: CatName): CatName => (name === 'marusia' ? 'timka' : 'marusia');
const CENTERS = LITTERS.map(({minX, maxX, minZ, maxZ}) => ({x: (minX + maxX) / 2, z: (minZ + maxZ) / 2}));
const isIn = ({x, z}: Point, i: number) => x > LITTERS[i].minX && x < LITTERS[i].maxX && z > LITTERS[i].minZ && z < LITTERS[i].maxZ;
const create = () => createNeeds({hit: () => {}, say: () => {}, dig: () => {}, onMess: () => {}});
const seen = (name: CatName, more: Partial<NeedyCat> = {}): NeedyCat => ({name, position: {x: 0, z: 4}, heading: 0, height: 0, isBusy: false, isAwake: true, isThere: false, isComing: false, ...more});
type Needs = ReturnType<typeof create>;

/** Кот робіць у гэты латок столькі разоў, каб той стаў поўным. */
const fill = (needs: Needs, i: number) => {
  for (let k = 0; k < LITTER_LIMIT; k++) {
    needs.step(DT, [seen('timka', {position: CENTERS[i], isBusy: true})]);
    needs.offersOf('timka').paw[0].act();
    while (needs.placeOf('timka')) needs.step(DT, [seen('timka', {position: CENTERS[i], isBusy: true, isThere: true})]);
  }
  needs.takeCalls();
};
describe('адзін латок — адзін кот', () => {
  it('калі ў латку проста стаіць другі кот, ідзе ў іншы', () => {
    for (const i of [0, 1]) {
      const needs = create();
      for (let t = 0; t < 400 && needs.placeOf('marusia')?.pose !== 'squat'; t += DT) needs.step(DT, [seen('marusia', {position: {x: CENTERS[i].x, z: CENTERS[i].z - 0.5}, isThere: needs.placeOf('marusia') !== null}), seen('timka', {position: CENTERS[i], isBusy: true})]);
      expect(needs.placeOf('marusia')!.place).toMatchObject(CENTERS[1 - i]);
    }
  });
  it('адзін поўны, а ў другім кот — чакае, пакуль той выйдзе', () => {
    const needs = create();
    fill(needs, 1);
    const inside = seen('timka', {position: CENTERS[0], isBusy: true});
    let t = 0;
    for (; t < 400 && !needs.statusOf('marusia').includes('заняты'); t += DT) {
      expect(needs.placeOf('marusia')?.pose).not.toBe('squat');
      needs.step(DT, [seen('marusia', {isThere: needs.placeOf('marusia') !== null}), inside]);
    }
    expect(t).toBeLessThan(400);
    for (let wait = 0; wait < 30; wait += DT) needs.step(DT, [seen('marusia'), inside]);
    expect(needs.placeOf('marusia')).toBeNull();
    // гульцу каля занятага латка нічога не прапануецца
    needs.step(DT, [seen('marusia', {position: {x: 1.8, z: 4.2}}), inside]);
    expect(needs.offersOf('marusia').paw).toEqual([]);
    for (let wait = 0; wait < 0.1; wait += DT) needs.step(DT, [seen('marusia'), seen('timka', {isBusy: true})]);
    expect(needs.placeOf('marusia')?.place).toMatchObject(CENTERS[0]);
  });
  it('пакуль кот ішоў, у латок зайшоў другі — паварочвае да іншага', () => {
    const needs = create();
    const position = {x: 1.6, z: 4.25};
    needs.step(DT, [seen('marusia', {position}), seen('timka', {isBusy: true})]);
    needs.offersOf('marusia').paw[0].act();
    expect(needs.placeOf('marusia')?.place).toMatchObject(CENTERS[0]);
    for (let k = 0; k < 3; k++) needs.step(DT, [seen('marusia', {isComing: true}), seen('timka', {position: CENTERS[0], isBusy: true})]);
    expect(needs.placeOf('marusia')?.place).toMatchObject(CENTERS[1]);
  });
  it('у заняты латок нельга ні зайсці, ні заскочыць, і ката не адкідвае', () => {
    const tried = [0, 0];
    for (const [i, center] of CENTERS.entries()) for (let side = 0; side < 8; side++) for (const jump of [false, true]) {
      const needs = create();
      const angle = (side * Math.PI) / 4;
      const from = {x: center.x + Math.sin(angle) * 0.55, z: center.z + Math.cos(angle) * 0.55};
      // з гэтага боку сцяна ці шафа
      if (OBSTACLES.some((o) => (o.top === undefined || o.top > 0.14) && pushOut(from, CAT_RADIUS, o) !== from)) continue;
      tried[i]++;
      const direction = {x: -Math.sin(angle), z: -Math.cos(angle)};
      const user = createSleepingCat(createCatState(0, 0, 0), {name: '', place: {...center, y: LITTER_TOP}, heading: 0, entrances: []});
      let cat = createCat(createCatState(from.x, from.z, angle + Math.PI));
      for (let t = 0; t < 2; t += DT) {
        needs.step(DT, [seen('marusia', {position: center, isBusy: true}), seen('timka', {position: cat.motion.position, height: cat.height, isBusy: true})]);
        const before = cat.motion.position;
        cat = stepLife(cat, {direction, act: false, jump: jump && t < DT}, DT, {obstacles: OBSTACLES, area: WALK_AREA, beds: BEDS.timka, fences: needs.fencesFor('timka', before)}, user);
        expect(Math.hypot(cat.motion.position.x - before.x, cat.motion.position.z - before.z)).toBeLessThan(0.1);
        // пераскочыць над латком на тумбу можна
        expect(cat.height < 0.3 && isIn(cat.motion.position, i)).toBe(false);
      }
    }
    expect(Math.min(...tried)).toBeGreaterThan(3);
  });
  it.each([0, 1])('за доўгую гульню ў латку ніколі не бывае двух катоў, і ніхто не застаецца без туалета (поўны латок: %s)', (full) => {
    const needs = create();
    fill(needs, full);
    const cats: Record<CatName, Cat> = {marusia: createSleepingCat(createCatState(0, 0, 0), BEDS.marusia[0]), timka: createCat(createCatState(0, 4, 0))};
    let seed = SEED + full;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let direction = {x: 0, z: 0};
    const visits = {marusia: 0, timka: 0};
    const end = MINUTES * 3600;
    for (let step = 0; step < end + 480 * 60 && !(step > end && visits.marusia > 0); step++) {
      // нарэшце гулец адышоў: цяпер Маруся мусіць схадзіць
      if (step === end) [cats.timka, visits.marusia] = [createCat(createCatState(0, 4, 0)), 0];
      // гулец бегае вакол вольнага латка і раз-пораз спыняецца, часам у самім латку
      if (step >= end) direction = {x: 0, z: 0};
      else if (step % 90 === 0) {
        const {position} = cats.timka.motion;
        const goal = {x: CENTERS[1 - full].x + (random() - 0.5) * 1.2, z: CENTERS[1 - full].z + (random() - 0.5) * 1.2};
        const far = Math.hypot(goal.x - position.x, goal.z - position.z) || 1;
        direction = random() < 0.5 ? {x: 0, z: 0} : {x: (goal.x - position.x) / far, z: (goal.z - position.z) / far};
        const [offer] = needs.offersOf('timka').paw;
        if (offer && random() < 0.1) offer.act();
      }
      if (step % (240 * 60) === 0) needs.finish(`litter:${1 - full}`);
      for (const name of needs.takeCalls()) [cats[name], direction] = [goToBed(cats[name], [...BEDS[name], needs.placeOf(name)!]), {x: 0, z: 0}];
      const isThere = (name: CatName) => {
        const [place, {life, motion: {position}}] = [needs.placeOf(name), cats[name]];
        return place !== null && life.kind === 'asleep' && life.bed === 2 && Math.hypot(place.place.x - position.x, place.place.z - position.z) < 0.3;
      };
      const done = needs.step(DT, NAMES.map((name) => {
        const {motion: {position, heading}, height, life} = cats[name];
        return {name, position, heading, height, isBusy: false, isAwake: !isOnItsOwn(cats[name]), isThere: isThere(name), isComing: needs.placeOf(name) !== null && life.kind === 'going' && life.bed === 2};
      }));
      for (const {name} of done) {
        visits[name]++;
        cats[name] = goToBed(cats[name], BEDS[name]);
      }
      for (const name of NAMES) {
        const {position} = cats[name].motion;
        const place = needs.placeOf(name);
        cats[name] = stepLife(cats[name], {direction: name === 'timka' ? direction : {x: 0, z: 0}, act: false, jump: false}, DT, {obstacles: OBSTACLES, area: WALK_AREA, beds: place ? [...BEDS[name], place] : BEDS[name], fences: needs.fencesFor(name, position)}, cats[other(name)]);
      }
      for (const i of [0, 1]) if (NAMES.every((name) => cats[name].height < 0.3 && isIn(cats[name].motion.position, i))) throw new Error(`двое ў латку ${i} на ${(step * DT).toFixed(1)} с`);
    }
    expect(visits.marusia).toBe(1);
  }, 60000);
});
