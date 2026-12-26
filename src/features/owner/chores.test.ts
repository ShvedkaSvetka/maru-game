import {describe, expect, it} from 'vitest';
import {pushOut} from '../../shared/collision';
import {BOWLS, LITTERS, OBSTACLES, OPEN_OBSTACLES, WALK_AREA} from '../apartment';
import {FLOOR_SPOTS} from '../cat-needs/floor';
import {approach, CHORE, RAGE} from './chores';
import type {Job} from './chores';
import {createOwner, stepOwner} from './owner';
import type {Owner, OwnerWorld} from './owner';

const DT = 1 / 60;
const job = (id: string, x: number, z: number, more: Partial<Job> = {}): Job => ({id, at: {x, z}, isCare: true, ...more});
const LITTER_AT = LITTERS.map(({minX, maxX, minZ, maxZ}) => ({x: (minX + maxX) / 2, z: (minZ + maxZ) / 2}));
/** Гуляе з ёй, а зробленыя справы знікаюць са спіса, як у гульні. */
const live = (start: Owner, world: Partial<OwnerWorld> & {jobs: readonly Job[]}, seconds: number) => {
  let owner = start;
  let jobs = world.jobs;
  const done: string[] = [];
  let fastest = 0;
  for (let t = 0; t < seconds; t += DT) {
    const next = stepOwner(owner, {cats: [], anger: 0, isEvening: false, obstacles: OBSTACLES, area: WALK_AREA, ...world, jobs}, DT);
    if (next.chore && next.worked >= CHORE.done && owner.worked < CHORE.done) {
      const {id} = next.chore;
      done.push(id);
      jobs = jobs.filter((other) => other.id !== id);
    }
    fastest = Math.max(fastest, next.speed);
    owner = next;
  }
  return {owner, done, fastest};
};

describe('хатнія справы хазяйкі', () => {
  it('падыходзіць да місак, латкоў і кожнага месца на падлозе', () => {
    const solid = OBSTACLES.map((o) => ({...o, passUnder: false}));
    for (const at of [BOWLS.food, BOWLS.water, ...LITTER_AT, ...FLOOR_SPOTS]) {
      const stand = approach(at, {x: 0.03, z: 5.12}, 0.16, solid, WALK_AREA)!;
      expect(stand).not.toBeNull();
      expect(solid.every((o) => pushOut(stand, 0.16, o) === stand)).toBe(true);
    }
  });
  it('балкон зачыняе адразу, не чакаючы паўзы: ідзе туды проста з-за кампутара', () => {
    const {done} = live(createOwner(), {jobs: [job('door:balcony', 1.9, 0.74, {isUrgent: true})], obstacles: OPEN_OBSTACLES}, CHORE.pause - 10);
    expect(done).toEqual(['door:balcony']);
  });
  it('устае з-за кампутара, робіць справы па адной і вяртаецца працаваць', () => {
    const start = createOwner();
    // на шпацыр сёння не ідзе
    const {owner, done, fastest} = live({...start, walk: {...start.walk, since: 0}}, {jobs: [job('food', BOWLS.food.x, BOWLS.food.z), job('litter:1', LITTER_AT[1].x, LITTER_AT[1].z)]}, CHORE.pause * 2 + 50);
    expect(done).toEqual(['food', 'litter:1']);
    expect(fastest).toBeLessThan(1);
    expect(owner).toMatchObject({chore: null, place: 'work', errand: 'work', seat: 1});
  });
  it('лужыну выцірае адразу, а рэчы за катамі без лютасці не збірае', () => {
    const {done} = live(createOwner(), {jobs: [job('mess:1', -0.5, 3.6, {isCare: false}), job('floor:0', 0.1, 4.3, {isUrgent: true}), job('water', BOWLS.water.x, BOWLS.water.z)]}, CHORE.pause - 10);
    expect(done).toEqual(['floor:0']);
  });
  it('пакуль званіў кур\'ер ці кот у яе на руках, не пачынае', () => {
    const jobs = [job('floor:0', 0.1, 4.3, {isUrgent: true})];
    expect(live(createOwner(), {jobs, summons: 'door'}, 30).done).toEqual([]);
    const guest = {name: 'timka' as const, x: -3.4, z: 0.7, y: 0.77, isStill: true, isGuest: true, isIdle: true};
    expect(live(createOwner(), {jobs, cats: [guest]}, 20).done).toEqual([]);
  });
  it('дзеля просьбы ката кідае другога ката і не чакае паўзы, але кур\'ера сустракае', () => {
    const jobs = [job('food', BOWLS.food.x, BOWLS.food.z), job('litter:0', LITTER_AT[0].x, LITTER_AT[0].z, {isAsked: true})];
    const guest = {name: 'marusia' as const, x: -3.4, z: 0.7, y: 0.77, isStill: true, isGuest: true, isIdle: true};
    expect(live(createOwner(), {jobs, cats: [guest]}, CHORE.pause - 10).done).toEqual(['litter:0']);
    expect(live(createOwner(), {jobs, summons: 'door'}, 20).done).toEqual([]);
  });
  it('перад плакатам спыняецца, паварочваецца да ката і толькі потым ідзе', () => {
    const jobs = [job('litter:0', LITTER_AT[0].x, LITTER_AT[0].z, {isAsked: true})];
    const {owner: walking} = live(createOwner(), {jobs}, 5);
    expect(walking.speed).toBeGreaterThan(0);
    const cat = {name: 'timka' as const, x: walking.position.x - Math.sin(walking.heading) * 0.8, z: walking.position.z - Math.cos(walking.heading) * 0.8, y: 0, isStill: false, isGuest: false, isIdle: true};
    const {owner: looking} = live(walking, {jobs, cats: [cat], plea: 'timka'}, 2);
    expect(looking.speed).toBe(0);
    expect(looking.position).toEqual(walking.position);
    expect(Math.cos(looking.heading - Math.atan2(cat.x - looking.position.x, cat.z - looking.position.z))).toBeGreaterThan(0.99);
    expect(live(looking, {jobs}, 20).done).toEqual(['litter:0']);
  });
  it('у лютасці бяжыць і прыбірае ўсё, пачынаючы з бліжэйшага', () => {
    const jobs = [job('mess:far', 1, 1.5, {isCare: false}), job('mess:near', -4.3, 3.3, {isCare: false}), job('food', BOWLS.food.x, BOWLS.food.z)];
    const start = {...createOwner(), anger: 88};
    const {owner, done, fastest} = live(start, {jobs, anger: 95}, 30);
    expect([...done].sort()).toEqual(['food', 'mess:far', 'mess:near']);
    expect(done[0]).toBe('mess:near');
    expect(fastest).toBeCloseTo(RAGE.speed, 1);
    expect(owner).toMatchObject({isRaging: false, chore: null});
  });
  it('пачаўшы ў лютасці, даводзіць да чыстага, нават калі ўжо супакойваецца', () => {
    const jobs = [job('mess:a', -4.3, 3.3, {isCare: false}), job('mess:b', 0.1, 4.3, {isCare: false})];
    const first = live({...createOwner(), anger: 88}, {jobs, anger: 95}, 1);
    expect(first.owner.isRaging).toBe(true);
    expect(live(first.owner, {jobs, anger: 60}, 30).done).toEqual(['mess:a', 'mess:b']);
  });
  it('чаго не дастаць, прапускае', () => {
    const {owner, done} = live({...createOwner(), anger: 88}, {jobs: [job('mess:out', 40, 40, {isCare: false}), job('mess:a', -4.3, 3.3, {isCare: false})], anger: 95}, 30);
    expect(done).toEqual(['mess:a']);
    expect(owner.isRaging).toBe(false);
  });
});
