import {describe, expect, it} from 'vitest';
import {Group} from 'three';
import {pushOut} from '../../shared/collision';
import type {Obstacle, Point} from '../../shared/collision';
import {BEDS, HEIGHT, LITTERS, OBSTACLES, WALK_AREA} from '../apartment';
import {createCatState, createSleepingCat, goToBed, isOnItsOwn, stepLife} from '../cat-movement';
import {CAT_RADIUS} from '../cat-movement/cat-motion';
import {clearDistance} from '../cat-view';
import {createOwner, createOwnerBody, STATIONS} from '../owner';
import {createPlacards, REACH, SHOW} from './placard';
import type {Carrier, Mistress} from './placard';

const DT = 1 / 60;
const LITTER_AT = LITTERS.map(({minX, maxX, minZ, maxZ}) => ({x: (minX + maxX) / 2, z: (minZ + maxZ) / 2}));
const sign = () => ({object: new Group(), update: () => {}});
const HER: Mistress = {position: {x: 0.03, z: 5.12}, heading: 0, canSee: true, chore: null};
const world = () => {
  const shows: string[] = [];
  const placards = createPlacards({onShow: (name) => shows.push(name), obstacles: OBSTACLES, ceiling: HEIGHT}, {marusia: sign(), timka: sign()});
  const step = (cat: Partial<Carrier>, mistress: Partial<Mistress> = {}, isSoiled = true) => {
    const her = {...HER, ...mistress};
    const solid: Obstacle[] = [...OBSTACLES, {kind: 'circle', ...her.position, radius: 0.2}];
    return placards.step(DT, [{name: 'timka', position: LITTER_AT[1], isComing: false, isThere: false, isResting: false, ...cat}], {mistress: her, isSoiled: () => isSoiled, solid, ground: OBSTACLES, area: WALK_AREA});
  };
  return {placards, shows, step};
};

describe('плакат', () => {
  it('каля кожнага месца хазяйкі ёсць дзе сесці, і камера бачыць увесь плакат', () => {
    const bodyOf = createOwnerBody();
    for (const [name, {stand, seat, heading}] of Object.entries(STATIONS)) {
      const at = seat ?? stand;
      const solid = bodyOf({...createOwner(), position: at, place: name as keyof typeof STATIONS, seat: seat ? 1 : 0}, OBSTACLES);
      const walls: Obstacle[] = [...OBSTACLES, {kind: 'circle', ...at, radius: 0.2}];
      for (const from of LITTER_AT) {
        const placards = createPlacards({onShow: () => {}, obstacles: walls, ceiling: HEIGHT}, {marusia: sign(), timka: sign()});
        placards.give('timka', 'litter:0', true);
        placards.step(DT, [{name: 'timka', position: from, isComing: false, isThere: false, isResting: false}], {mistress: {position: at, heading, canSee: true, chore: null}, isSoiled: () => true, solid, ground: OBSTACLES, area: WALK_AREA});
        const seen = placards.placeOf('timka');
        expect(seen, name).not.toBeNull();
        const {place, view} = seen!;
        expect(solid.every((o) => pushOut(place, CAT_RADIUS, o) === place), name).toBe(true);
        expect(Math.hypot(place.x - at.x, place.z - at.z)).toBeLessThan(REACH);
        const away = {x: -Math.sin(view.angle) * Math.cos(view.pitch), y: Math.sin(view.pitch), z: -Math.cos(view.angle) * Math.cos(view.pitch)};
        const free = clearDistance(view.at, away, view.distance, walls, HEIGHT);
        expect(free, name).toBeGreaterThan(1.1);
        const eye = {x: view.at.x + away.x * free, y: view.at.y + away.y * free, z: view.at.z + away.z * free};
        const [sin, cos] = [Math.sin(seen!.heading), Math.cos(seen!.heading)];
        for (const side of [-0.24, 0.24]) {
          const edge = {x: place.x + cos * side, y: 0.68, z: place.z - sin * side};
          const [dx, dy, dz] = [eye.x - edge.x, eye.y - edge.y, eye.z - edge.z];
          const length = Math.hypot(dx, dy, dz);
          expect(clearDistance(edge, {x: dx / length, y: dy / length, z: dz / length}, length, walls, HEIGHT) / length, `${name} ${side}`).toBeGreaterThan(0.95);
        }
      }
    }
  });
  it('бяжыць, садзіцца тварам да яе, паказвае і просіць прыбраць', () => {
    const {placards, shows, step} = world();
    placards.give('timka', 'litter:1', true);
    expect(step({}).runs).toEqual(['timka']);
    expect(placards.isCarried('timka')).toBe(true);
    const {place, heading, isRun} = placards.placeOf('timka')!;
    expect(isRun).toBe(true);
    expect(Math.cos(heading - Math.atan2(HER.position.x - place.x, HER.position.z - place.z))).toBeCloseTo(1);
    // на бягу побач яшчэ не паказвае, але яна ўжо спыняецца
    for (let t = 0; t < SHOW + 1; t += DT) expect(step({position: place, isComing: true}).asked).toEqual([]);
    expect([placards.plea, shows]).toEqual(['timka', []]);
    const results = [];
    for (let t = 0; t < SHOW + 0.1; t += DT) results.push(step({position: place, isThere: true}));
    expect(shows).toEqual(['timka']);
    expect(results.flatMap(({asked}) => asked)).toEqual(['litter:1']);
    expect(results.flatMap(({freed}) => freed)).toEqual([{name: 'timka', wasAwake: true}]);
    expect([placards.placeOf('timka'), placards.plea, placards.isCarried('timka')]).toEqual([null, null, false]);
  });
  it('сапраўдны кот дабягае ад кожнага латка', () => {
    for (const from of LITTER_AT) {
      const {placards, step} = world();
      let cat = createSleepingCat(createCatState(0, 0, 0), {name: '', place: {...from, y: 0.05}, heading: 0, entrances: []});
      const friend = createSleepingCat(createCatState(0, 0, 0), BEDS.marusia[0]);
      const solid: Obstacle[] = [...OBSTACLES, {kind: 'circle', ...HER.position, radius: 0.2}];
      const beds = () => [...BEDS.timka, ...[placards.placeOf('timka')].filter((bed) => bed !== null)];
      placards.give('timka', 'litter:0', false);
      let asked: string[] = [];
      for (let t = 0; t < 20 && !asked.length; t += DT) {
        const place: Point | undefined = placards.placeOf('timka')?.place;
        const isThere = place !== undefined && cat.life.kind === 'asleep' && Math.hypot(place.x - cat.motion.position.x, place.z - cat.motion.position.z) < 0.3;
        const result = step({position: cat.motion.position, isThere, isComing: place !== undefined && !isThere && isOnItsOwn(cat)});
        asked = result.asked;
        for (const name of result.runs) if (name === 'timka') cat = goToBed(cat, beds());
        cat = stepLife(cat, {direction: {x: 0, z: 0}, act: false, jump: false}, DT, {obstacles: solid, area: WALK_AREA, beds: beds()}, friend);
      }
      expect(asked).toEqual(['litter:0']);
    }
  });
  it('перахоплены кот данясе плакат сам і застанецца стаяць', () => {
    const {placards, step} = world();
    placards.give('timka', 'floor:2', false);
    step({});
    step({isComing: true});
    step({});
    expect(placards.isCarried('timka')).toBe(true);
    const asked = [];
    for (let t = 0; t < SHOW + 0.1; t += DT) asked.push(...step({position: {x: 0.03, z: 4.3}}).asked);
    expect(asked).toEqual(['floor:2']);
  });
  it('пакуль яе няма, плакат чакае, а кот вольны', () => {
    const {placards, step} = world();
    placards.give('timka', 'litter:1', true);
    step({});
    expect(step({isComing: true}, {canSee: false}).freed).toEqual([{name: 'timka', wasAwake: true}]);
    expect([placards.placeOf('timka'), placards.isCarried('timka')]).toEqual([null, false]);
    step({isResting: true});
    expect(placards.placeOf('timka')).not.toBeNull();
  });
  it('калі ўжо чыста або яна туды ідзе, плакат не патрэбны', () => {
    for (const [mistress, isSoiled] of [[{}, false], [{chore: 'litter:1'}, true]] as const) {
      const {placards, step} = world();
      placards.give('timka', 'litter:1', false);
      step({});
      expect(step({isComing: true}, mistress, isSoiled)).toEqual({runs: [], freed: [{name: 'timka', wasAwake: false}], asked: []});
      expect(placards.placeOf('timka')).toBeNull();
    }
  });
});
