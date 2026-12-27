import {describe, expect, it, vi} from 'vitest';
import type {Point} from '../../shared/collision';
import {HOME, HUMIDIFIER, OBSTACLES, PAPER, SCARF_HOME, THING_OBSTACLES, TREE, WALK_AREA} from '../apartment';
import {createBalconyDoor} from '../apartment/doors';
import {WALLS} from '../apartment/plan';
import {createThings} from '../apartment/things';
import {createTree} from '../apartment/tree';
import {toon} from '../art-style';
import {createCat, createCatState, goToBed, stepLife} from '../cat-movement';
import {createBalcony} from '../curiosities/balcony';
import {createMischief} from '../mischief';
import type {Prankster} from '../mischief';
import {createNewYear} from '../new-year';
import {BADGE_IDS, BADGE_POINTS, BADGES, POINTS} from './badges';
import type {BadgeId} from './badges';
import {createContest, DREAM_LEAST, TOAST} from './contest';
import {createPranks, PRANK, PRANK_PLACES} from './pranks';
import type {PrankPlace} from './pranks';

const createStore = (text: string | null = null) => {
  let saved = text;
  return {getItem: () => saved, setItem: (_: string, value: string) => void (saved = value)};
};
const progressOf = (view: {progress: number[]}, id: BadgeId) => view.progress[BADGE_IDS.indexOf(id)];

describe('лік', () => {
  it('ачкі атрымлівае толькі той, хто зрабіў', () => {
    const contest = createContest(createStore());
    contest.add('timka', 'thing');
    contest.add('timka', 'mouse');
    expect([contest.view.marusia.points, contest.view.timka.points]).toEqual([0, POINTS.thing + POINTS.mouse]);
  });

  it('ачыўка даецца адзін раз, з паведамленнем і дадатковымі ачкамі', () => {
    const onBadge = vi.fn();
    const contest = createContest(createStore(), onBadge);
    const {goal} = BADGES.smash;
    for (let i = 0; i < goal - 1; i++) contest.add('marusia', 'smash');
    expect([onBadge.mock.calls.length, contest.view.toast]).toEqual([0, null]);
    contest.add('marusia', 'smash');
    contest.add('marusia', 'smash');
    expect(onBadge).toHaveBeenCalledTimes(1);
    expect(contest.view.toast).toEqual({text: `Маруся: ачыўка «${BADGES.smash.name}»`, by: 'marusia'});
    expect(contest.view.marusia.points).toBe((goal + 1) * POINTS.smash + BADGE_POINTS);
    expect(progressOf(contest.view.marusia, 'smash')).toBe(goal);
    contest.step(TOAST + 0.1);
    expect(contest.view.toast).toBeNull();
  });

  it('тую ж ачыўку можа атрымаць і другі кот', () => {
    const contest = createContest(createStore());
    contest.add('marusia', 'lights');
    contest.add('timka', 'lights');
    expect([contest.view.marusia, contest.view.timka].map((view) => progressOf(view, 'lights'))).toEqual([1, 1]);
  });

  it('лік перажывае перазагрузку, а пашкоджаны не ламае гульню', () => {
    const store = createStore();
    const contest = createContest(store);
    contest.add('timka', 'door');
    const {points} = contest.view.timka;
    expect(createContest(store).view.timka.points).toBe(points);
    contest.reset();
    expect(createContest(store).view.timka.points).toBe(0);
    for (const broken of ['{oops', 'null', '[]', '{"marusia":5,"timka":{"door":"x","toy":-2,"hack":9}}']) {
      const {marusia, timka} = createContest(createStore(broken)).view;
      expect([marusia.points, timka.points]).toEqual([0, 0]);
    }
  });
});

describe('перамога ў сне', () => {
  it('перамагае той, хто злавіў больш', () => {
    const contest = createContest(createStore());
    expect(contest.endDream({marusia: 9, timka: 6})).toBe('Маруся 9, Цімка 6. Перамагла Маруся!');
    expect([contest.view.marusia.points, contest.view.timka.points]).toEqual([POINTS.dream, 0]);
  });

  it('за нічыю і занадта кароткі сон ачкоў няма', () => {
    const contest = createContest(createStore());
    expect(contest.endDream({marusia: 7, timka: 7})).toContain('Нічыя');
    contest.endDream({marusia: DREAM_LEAST - 1, timka: 0});
    expect(contest.view.marusia.points).toBe(0);
  });
});

/** Кватэра, у якой ёсць усе шкоды. */
const createHome = () => {
  const tree = createTree(TREE.x - WALLS.tv.maxX);
  tree.object.position.set(TREE.x, 0, TREE.z);
  tree.object.updateMatrixWorld(true);
  const toys = tree.toys.map((toy) => ({...toy, at: tree.object.localToWorld(toy.at.clone())}));
  const chains = tree.chains.map((chain) => ({...chain, bulbs: chain.bulbs.map((bulb) => tree.object.localToWorld(bulb.clone()))}));
  const tricks: string[] = [];
  const onTrick = (by: string, trick: string) => void tricks.push(`${by} ${trick}`);
  const mischief = createMischief({chains, scarf: {home: SCARF_HOME, material: toon('#1b2850')}, paper: {home: PAPER, heap: {minX: 1, maxX: 1.42, minZ: 3.5, maxZ: 3.95}}, vent: HUMIDIFIER, things: createThings(), toys, tree: TREE, obstacles: THING_OBSTACLES, area: HOME, onHit: () => {}, onTrick});
  const world = {hit: () => {}, annoy: mischief.annoy, say: () => {}};
  const newYear = createNewYear({...world, addToy: () => {}, onEat: () => {}, lamps: [], isMouthFull: () => false});
  const balcony = createBalcony({...world, door: createBalconyDoor()});
  return {tricks, mischief, newYear, balcony};
};
const far: Prankster = {name: 'marusia', position: {x: -5, z: 6}, heading: 0, height: 0, speed: 0, isFlying: false, isAsleep: true, canReach: false, isAngry: false};

describe('праграма гуляе за ката', () => {
  it.each(PRANK_PLACES.map((spot) => ({...spot, spot})))('дабіраецца і зарабляе ачкі: $name', ({spot}) => {
    const beds = [{...spot, pose: 'sit' as const, isInvite: true}];
    let cat = goToBed(createCat(createCatState(-1.5, 1.85, 0)), beds);
    for (let t = 0; t < PRANK.patience; t += 1 / 60) cat = stepLife(cat, {direction: {x: 0, z: 0}, act: false, jump: false}, 1 / 60, {obstacles: OBSTACLES, area: WALK_AREA, beds}, createCat(createCatState(2.2, 6, 0)));
    const {position, heading} = cat.motion;
    const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
    expect(cat.life.kind).toBe('asleep');
    expect(distance(position, spot.place)).toBeLessThan(0.05);
    expect(cat.height).toBeCloseTo(spot.place.y, 1);

    const {tricks, mischief, newYear, balcony} = createHome();
    const rascal: Prankster = {...far, name: 'timka', position, heading, height: cat.height, isAsleep: false, canReach: true};
    // двойчы прыйшоў на тое самае месца
    for (let i = 0; i < 2 * (spot.times ?? PRANK.times); i++) {
      const {paw, teeth} = newYear.pranksFor(rascal);
      if (spot.isMouth) {
        const bite = mischief.biteOf(rascal, far, teeth);
        if (bite) mischief.bite(rascal, bite);
      } else {
        const {left, right} = mischief.targetsOf(rascal, far, [...balcony.offers({...rascal, isStill: true}, true), ...paw]);
        const target = right ?? left;
        if (target) mischief.strike(rascal, target, right ? 'right' : 'left');
      }
      for (let t = 0; t < 3; t += 1 / 60) mischief.step(1 / 60, [far]);
    }
    expect(tricks.length).toBeGreaterThan(0);
    expect(tricks.every((trick) => trick.startsWith('timka'))).toBe(true);
  });

  const cats = (isThere: boolean) => [{name: 'marusia' as const, isFree: false, isThere: false}, {name: 'timka' as const, isFree: !isThere, isThere}];
  const startOn = (canDo: (place: PrankPlace) => boolean) => {
    const pranks = createPranks((_, place) => canDo(place), () => 0);
    let starts: string | undefined;
    for (let t = 0; t < PRANK.first + 1 && !starts; t += 0.5) ({starts} = pranks.step(0.5, cats(false), 'rival'));
    return {pranks, starts};
  };

  it('прыходзіць, шкодзіць некалькі разоў і сыходзіць', () => {
    const {pranks, starts} = startOn(() => true);
    expect([starts, pranks.placeOf('timka')?.name]).toEqual(['timka', PRANK_PLACES[0].name]);
    let count = 0;
    let ends: string | undefined;
    for (let t = 0; t < 10 && !ends; t += 0.1) {
      const step = pranks.step(0.1, cats(true), 'rival');
      if (step.acts) count++;
      ({ends} = step);
    }
    expect([count, ends, pranks.placeOf('timka')]).toEqual([PRANK.times, 'timka', null]);
  });

  it('ідзе толькі туды, дзе ёсць што рабіць', () => {
    expect(startOn(({name}) => name === 'каля балкона').pranks.placeOf('timka')?.name).toBe('каля балкона');
    expect(startOn(() => false).starts).toBeUndefined();
  });

  it('кідае шкоду, калі ката ўзяў гулец або пара спаць', () => {
    expect(startOn(() => true).pranks.step(0.1, [cats(false)[0]], 'rival')).toEqual({ends: 'timka'});
    expect(startOn(() => true).pranks.step(0.1, cats(true), null)).toEqual({ends: 'timka'});
  });

  it('калі абодвума катамі гуляюць людзі, не шкодзіць ніхто', () => {
    const pranks = createPranks(() => true, () => 0);
    for (let t = 0; t < 60; t += 0.5) expect(pranks.step(0.5, [], 'rival')).toEqual({});
  });
});
