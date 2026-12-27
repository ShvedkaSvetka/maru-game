import {describe, expect, it} from 'vitest';
import {HOME, HUMIDIFIER, OBSTACLES, PAPER, SCARF_HOME, TABLE, THING_OBSTACLES, TREE, WALK_AREA} from '../apartment';
import {createCat, createCatState, stepLife} from '../cat-movement';
import {toon} from '../art-style';
import type {CatName} from '../art-style';
import {createThings} from '../apartment/things';
import {WALLS} from '../apartment/plan';
import {createTree} from '../apartment/tree';
import {isInside, pushOut} from '../../shared/collision';
import {CHEW_TIME, createMischief} from './mischief';
import type {Prankster} from './mischief';
import {annoy, calm, createMood, irritate, nameMood} from './mood';
import type {Trick} from './mood';
import {PAPER_TRICK, ROLL} from './paper';
import {pickTargets} from './paw';
import {createScarf} from './scarf';

const cat = (x: number, z: number, heading: number, height = 0, more: Partial<Prankster> = {}): Prankster => ({name: 'marusia', position: {x, z}, heading, height, speed: 0, isFlying: false, isAsleep: false, canReach: true, isAngry: false, ...more});
const far = cat(-5, 6, 0, 0, {name: 'timka', isAsleep: true, canReach: false});
const HEAP = {minX: 1, maxX: 1.42, minZ: 3.5, maxZ: 3.95};
const create = (onTrick?: (by: CatName, trick: Trick) => void) => {
  const tree = createTree(TREE.x - WALLS.tv.maxX);
  tree.object.position.set(TREE.x, 0, TREE.z);
  tree.object.updateMatrixWorld(true);
  const toys = tree.toys.map((toy) => ({...toy, at: tree.object.localToWorld(toy.at.clone())}));
  const chains = tree.chains.map((chain) => ({...chain, bulbs: chain.bulbs.map((bulb) => tree.object.localToWorld(bulb.clone()))}));
  return createMischief({chains, scarf: {home: SCARF_HOME, material: toon('#1b2850')}, paper: {home: PAPER, heap: HEAP}, vent: HUMIDIFIER, things: createThings(), toys, tree: TREE, obstacles: THING_OBSTACLES, area: HOME, onHit: () => {}, onTrick});
};
const wait = (mischief: ReturnType<typeof create>, seconds: number) => {
  for (let i = 0; i < seconds * 60; i++) mischief.step(1 / 60, [far]);
};

/** Кот заскоквае з падлогі на мэблю і крыху стаіць, з кожнага боку. Вяртае, колькі было скачкоў і недавольства. */
const jumpAround = (targets: {x: number; z: number}[]) => {
  const mischief = create();
  let jumps = 0;
  const angry: string[] = [];
  const floor = OBSTACLES.filter((o) => !o.passUnder && !(o.top !== undefined && o.top <= 0.14));
  for (const {x, z} of targets)
    for (let i = 0; i < 24; i++)
      for (const reach of [0.5, 0.75, 1]) {
        const angle = (i * Math.PI) / 12;
        const from = {x: x + Math.sin(angle) * reach, z: z + Math.cos(angle) * reach};
        if (from.x < WALK_AREA.minX + 0.12 || from.z < WALK_AREA.minZ + 0.12 || floor.some((o) => pushOut(from, 0.12, o) !== from)) continue;
        mischief.tidy();
        let jumper = createCat(createCatState(from.x, from.z, angle + Math.PI));
        const sleeper = createCat(createCatState(-5, 6, 0));
        for (let t = 0; t < 120; t++) {
          jumper = stepLife(jumper, {direction: {x: 0, z: 0}, act: false, jump: t === 0}, 1 / 60, {obstacles: OBSTACLES, area: WALK_AREA, beds: []}, sleeper);
          const {motion, height, life} = jumper;
          mischief.step(1 / 60, [cat(motion.position.x, motion.position.z, motion.heading, height, {isFlying: motion.activity === 'jump', isHopping: life.kind === 'hop'}), far]);
        }
        if (jumper.height < 0.3) continue;
        jumps++;
        if (mischief.mood.anger > 0) angry.push(`${from.x.toFixed(2)} ${from.z.toFixed(2)}`);
      }
  return {jumps, angry};
};

describe('аўтар шкоды', () => {
  it('рэч залічаная таму, хто яе скінуў, разам з тым, што яна збіла', () => {
    const tricks: string[] = [];
    const mischief = create((by, trick) => tricks.push(`${by} ${trick}`));
    const prankster = cat(0.46, 0.52, 0, 0.755, {name: 'timka'});
    for (let i = 0; i < 20; i++) {
      const {left, right} = mischief.targetsOf(prankster, far);
      const target = right ?? left;
      if (target) mischief.strike(prankster, target, right ? 'right' : 'left');
      wait(mischief, 0.6);
    }
    expect(tricks.length).toBeGreaterThan(3);
    expect(tricks).toHaveLength(Object.values(mischief.mood.done).reduce((sum, count) => sum + count, 0));
    expect(tricks.every((trick) => trick.startsWith('timka'))).toBe(true);
  });
});

describe('шкоды', () => {
  it('сам скачок на стол, канапу ці стальніцу нічога не скідвае і хазяйку не злуе', () => {
    const {jumps, angry} = jumpAround([{x: -3.3, z: 0.7}, {x: TABLE.x, z: TABLE.z}, {x: -0.9, z: 1.5}, {x: -1.4, z: 2.4}, {x: -2.95, z: 3.1}, {x: 2.3, z: 1.8}]);
    expect(jumps).toBeGreaterThan(60);
    expect(angry).toEqual([]);
  });
  it('кожную рэч са сталоў можна скінуць лапай', () => {
    const mischief = create();
    // кот ходзіць па сталах і раз за разам б'е ў адзін бок, потым у другі
    const tops = THING_OBSTACLES.filter((o) => o.top !== undefined && createThings().some(({x, y, z}) => Math.abs(y - o.top!) < 0.06 && isInside({x, z}, o)));
    for (let round = 0; round < 8; round++) {
      const heading = (round * Math.PI) / 4;
      for (let pass = 0; pass < 6; pass++)
        for (const top of tops) {
          const r = top.kind === 'box' ? top : {minX: top.x - 0.3, maxX: top.x + 0.3, minZ: top.z - 0.3, maxZ: top.z + 0.3};
          for (let x = r.minX + 0.05; x < r.maxX; x += 0.2)
            for (let z = r.minZ + 0.05; z < r.maxZ; z += 0.2) {
              const prankster = cat(x, z, heading, top.top);
              const target = mischief.targetsOf(prankster, far).right;
              if (target?.kind === 'loose') mischief.strike(prankster, target, 'right');
              wait(mischief, 0.1);
            }
        }
    }
    expect(mischief.mood.done.thing).toBe(mischief.total.thing);
  });
  it('да кожнай цацкі кот дастае з падлогі, у скачку або з тумбы', () => {
    const mischief = create();
    let last = -1;
    while (mischief.mood.done.toy !== last) {
      last = mischief.mood.done.toy;
      for (let i = 0; i < 16; i++)
        for (const reach of [0.3, 0.6, 0.85])
          for (let height = 0; height <= 1.3; height += 0.1) {
            const angle = (i * Math.PI) / 8;
            const prankster = cat(TREE.x + Math.sin(angle) * reach, TREE.z + Math.cos(angle) * reach, angle + Math.PI, height);
            const target = mischief.targetsOf(prankster, far).left;
            if (target?.kind === 'toy') mischief.strike(prankster, target, 'left');
          }
    }
    expect(last).toBe(mischief.total.toy);
    mischief.tidy();
    expect(mischief.mood).toEqual(createMood());
  });
  it('збітая цацка падае на падлогу і больш не лічыцца', () => {
    const mischief = create();
    const prankster = cat(TREE.x + 0.75, TREE.z, -Math.PI / 2);
    const target = mischief.targetsOf(prankster, far).right!;
    const blow = mischief.strike(prankster, target, 'right');
    expect(mischief.strike(prankster, target, 'left')).toBeNull();
    wait(mischief, 4);
    expect(mischief.mood.done.toy).toBe(1);
    expect(blow?.kind === 'pushed' && blow.follow.y).toBeLessThan(0.3);
  });
  it('праз сцяну лапа не дастае, а без катоў нічога не падае', () => {
    const mischief = create();
    // за сцяной ад ёлкі — тумбачка ў спальні
    expect(mischief.targetsOf(cat(-2.55, 3.11, -Math.PI / 2, 0.3), far).left?.kind).not.toBe('loose');
    wait(mischief, 3);
    expect(mischief.mood).toMatchObject({anger: 0, done: {toy: 0, thing: 0}});
  });
  it('соннага ката можна разбудзіць, а бадзёрага не', () => {
    const mischief = create();
    const friend = cat(-4.3, 1.85, 0, 0.52, {isAsleep: true, canReach: false});
    const prankster = cat(-4.7, 1.85, Math.PI / 2, 0.52);
    const target = mischief.targetsOf(prankster, friend).left;
    expect(target).toMatchObject({kind: 'friend', label: 'разбудзіць'});
    expect(mischief.strike(prankster, target!, 'left', true)).toEqual({kind: 'woke'});
    expect(mischief.targetsOf(prankster, {...friend, isAsleep: false})).toEqual({left: null, right: null});
  });
  it('ката каля хазяйкі не разбудзіць і не ўдарыць', () => {
    const mischief = create();
    const prankster = cat(-4.7, 1.85, Math.PI / 2, 0.52, {isAngry: true});
    for (const isAsleep of [true, false]) expect(mischief.targetsOf(prankster, cat(-4.3, 1.85, 0, 0.52, {isAsleep, isSafe: true}))).toEqual({left: null, right: null});
  });
  it('злому кату можна даць здачы, нават калі побач ляжаць рэчы', () => {
    const mischief = create();
    const prankster = cat(0.46, 0.55, 0, 0.755);
    const angry = cat(0.46, 1, Math.PI, 0.755, {isAngry: true});
    const {left, right} = mischief.targetsOf(prankster, angry);
    expect([left?.label, right?.label]).toEqual(['даць лапай', 'даць лапай']);
    expect(mischief.strike(prankster, right!, 'right')).toEqual({kind: 'hit'});
    expect(mischief.mood.anger).toBe(0);
  });
  it('скінутае з працоўнага стала хазяйка вяртае на месца, і гэта можна скінуць зноў', () => {
    const mischief = create();
    const place = mischief.placeOf('мышку')!;
    const home = {x: place.x, y: place.y, z: place.z};
    const knock = () => {
      for (let i = 0; i < 12 && mischief.placeOf('мышку'); i++) {
        const at = mischief.placeOf('мышку')!;
        const item = cat(at.x, at.z - 0.3, 0, 0.77);
        const target = mischief.targetsOf(item, far).left ?? mischief.targetsOf(item, far).right;
        if (target?.label === 'скінуць мышку') mischief.strike(item, target, 'left');
        wait(mischief, 1.5);
      }
    };
    knock();
    expect(mischief.isDeskMessy).toBe(true);
    expect(mischief.takeFallen()).toContainEqual({name: 'мышку', isDesk: true});
    const {thing} = mischief.mood.done;
    mischief.tidyDesk();
    wait(mischief, 1);
    expect(mischief.isDeskMessy).toBe(false);
    expect(mischief.placeOf('мышку')).toMatchObject(home);
    knock();
    // другі раз яна злуецца, але ў табліцы рэч ужо палічаная
    expect([mischief.mood.done.thing, mischief.mood.done.again > 0]).toEqual([thing, true]);
  });
  it('хазяйка вешае цацкі, вяртае рэчы і змятае аскепкі толькі побач з сабой', () => {
    const mischief = create();
    const knock = (name: string) => {
      const item = createThings().find((thing) => thing.name === name)!;
      const at = cat(item.x, item.z - 0.15, 0, item.y);
      const {left, right} = mischief.targetsOf(at, far);
      const target = [left, right].find((each) => each?.kind === 'loose' && each.item.name === name)!;
      mischief.strike(at, target, 'left');
      wait(mischief, 3);
    };
    expect(mischief.messes).toEqual([]);
    knock('кубак');
    const [heap] = mischief.messes;
    expect(heap).toBeDefined();
    mischief.clean({x: heap.x + 3, z: heap.z}, 1);
    expect(mischief.messes).toContainEqual(heap);
    for (let i = 0; i < 6 && mischief.messes.length; i++) mischief.clean(mischief.messes[0], 1);
    wait(mischief, 1);
    expect(mischief.messes).toEqual([]);
  });
  it('цацка, якую хазяйка павесіла назад, зноў вісіць на ёлцы', () => {
    const mischief = create();
    const toyFor = (x: number) => Object.values(mischief.targetsOf(cat(x, TREE.z + 0.6, Math.PI), far)).find((each) => each?.kind === 'toy');
    const x = [-0.4, -0.2, 0, 0.2, 0.4].map((side) => TREE.x + side).find((side) => toyFor(side))!;
    const at = cat(x, TREE.z + 0.6, Math.PI);
    const target = toyFor(x);
    mischief.strike(at, target!, 'left');
    wait(mischief, 4);
    const {anger} = mischief.mood;
    expect(mischief.messes).toHaveLength(1);
    mischief.clean(mischief.messes[0], 1);
    expect(mischief.messes).toEqual([]);
    expect(mischief.mood.anger).toBe(anger);
    expect(toyFor(x)?.label).toBe(target!.label);
  });
  it('кубак са стала разбіваецца, мандарын не, а клавіятура губляе клавішы', () => {
    const fall = (name: string) => {
      const mischief = create();
      const item = createThings().find((thing) => thing.name === name)!;
      const {left, right} = mischief.targetsOf(cat(item.x, item.z - 0.15, 0, item.y), far);
      const target = [left, right].find((found) => found?.label === `скінуць ${name}`);
      if (target?.kind !== 'loose') throw new Error(`лапа не дастае: ${name}`);
      // рэч зляцела са стала на вольную падлогу
      Object.assign(target.item.body, {x: 0.2, z: 3.7, isStill: false, on: null});
      wait(mischief, 3);
      return [mischief.mood.done.smash, target.item.object.visible];
    };
    expect(fall('мандарын')).toEqual([0, true]);
    expect(fall('кубак')).toEqual([1, false]);
    expect(fall('клавіятуру')).toEqual([1, true]);
  });
});

describe('гірлянда ў зубах', () => {
  /** Адкуль кот дастае да гірлянды: з падлогі і з мэблі, на якой ёсць дзе стаяць. */
  const findSpot = (mischief: ReturnType<typeof create>, name: string, tops: readonly number[]) => {
    for (const height of tops)
      for (let x = TREE.x - 0.4; x < TREE.x + 1; x += 0.05)
        for (let z = TREE.z - 1; z < TREE.z + 1; z += 0.05) {
          const under = Math.max(0, ...OBSTACLES.filter((o) => o.top !== undefined && isInside({x, z}, o)).map(({top}) => top!));
          if (under !== height || OBSTACLES.some((o) => o.top === undefined && isInside({x, z}, o))) continue;
          const prankster = cat(x, z, Math.atan2(TREE.x - x, TREE.z - z), height);
          const bite = mischief.biteOf(prankster, far);
          if (bite?.kind === 'lights' && bite.label.includes(name)) return {prankster, bite};
        }
    throw new Error(`не дастаць: ${name}`);
  };
  it('ніжняя гасне, калі яе дажаваць з падлогі, верхняя — з канапы', () => {
    const mischief = create();
    for (const [name, tops, done] of [['ніжнюю', [0], 1], ['верхнюю', [0.46], 2]] as const) {
      const {prankster, bite} = findSpot(mischief, name, tops);
      mischief.bite(prankster, bite);
      wait(mischief, CHEW_TIME - 0.3);
      expect(mischief.mood.done.lights).toBe(done - 1);
      wait(mischief, 0.5);
      expect(mischief.mood.done.lights).toBe(done);
      expect(mischief.biteOf(prankster, far)?.kind).not.toBe('lights');
    }
    mischief.tidy();
    expect(findSpot(mischief, 'ніжнюю', [0]).bite.kind).toBe('lights');
  });
  it('калі кот адпусціў лямпачку раней, гірлянда свеціць далей', () => {
    const mischief = create();
    const {prankster, bite} = findSpot(mischief, 'ніжнюю', [0]);
    mischief.bite(prankster, bite);
    wait(mischief, 1);
    mischief.release('marusia');
    wait(mischief, 4);
    expect(mischief.mood.done.lights).toBe(0);
  });
});

describe('хустка', () => {
  const byArm = cat(SCARF_HOME.x, SCARF_HOME.z + 0.42, Math.PI);
  const onVent = cat(HUMIDIFIER.x, HUMIDIFIER.z, Math.PI, HUMIDIFIER.top);
  const steps = (mischief: ReturnType<typeof create>, prankster: Prankster, seconds: number) => {
    for (let i = 0; i < seconds * 60; i++) mischief.step(1 / 60, [prankster, far]);
  };
  const take = () => {
    const mischief = create();
    const bite = mischief.biteOf(byArm, far);
    expect(bite).toMatchObject({kind: 'scarf', label: 'узяць хустку'});
    mischief.bite(byArm, bite!);
    return mischief;
  };
  it('з хусткай у зубах кот скача на ўвільгатняльнік, і яна раскрываецца пад ім', () => {
    const mischief = take();
    steps(mischief, byArm, 0.5);
    expect(mischief.isCovered).toBe(false);
    steps(mischief, onVent, 2);
    expect([mischief.isCovered, mischief.isRiding(onVent), mischief.mood.done.carpet]).toEqual([true, true, 1]);
    steps(mischief, onVent, 5);
    expect(mischief.mood.done.carpet).toBe(1);
  });
  it('з падлогі хусткай можна накрыць увільгатняльнік, а з-пад ката яе не выцягнуць', () => {
    const mischief = take();
    const beside = cat(HUMIDIFIER.x, HUMIDIFIER.z + 0.45, Math.PI);
    mischief.bite(beside, mischief.biteOf(beside, far)!);
    steps(mischief, beside, 1.5);
    expect([mischief.isCovered, mischief.mood.done.carpet]).toEqual([true, 0]);
    expect(mischief.biteOf(beside, far)?.kind).toBe('scarf');
    expect(mischief.biteOf(beside, {...onVent, name: 'timka'})).toBeNull();
  });
  it('далёка ад увільгатняльніка хустку можна кінуць на падлогу, і яна там ляжыць', () => {
    const mischief = take();
    const inHall = cat(0, 5.3, 0);
    steps(mischief, inHall, 0.5);
    const bite = mischief.biteOf(inHall, far);
    expect(bite?.kind).toBe('drop');
    mischief.bite(inHall, bite!);
    steps(mischief, far, 3);
    const again = mischief.biteOf(inHall, far);
    expect(again?.kind === 'scarf' && again.at.y).toBeLessThan(0.1);
  });
  it('хустка не расцягваецца і не правальваецца', () => {
    const scarf = createScarf<'marusia'>({home: SCARF_HOME, vent: HUMIDIFIER, material: toon('#1b2850'), obstacles: OBSTACLES});
    const read = () => scarf.object.geometry.attributes.position.array as Float32Array;
    const check = () => {
      const p = read();
      expect([...p].every(Number.isFinite)).toBe(true);
      expect(Math.min(...[...p].filter((_, i) => i % 3 === 1))).toBeGreaterThan(0);
      const corners = [0, 16, 272, 288].map((i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]]);
      expect(Math.hypot(...corners[0].map((v, k) => v - corners[3][k]))).toBeLessThan(1.5);
    };
    check();
    scarf.take('marusia');
    for (let i = 0; i < 300; i++) {
      scarf.step(1 / 60, {mouth: {x: -0.8 + i * 0.012, y: 0.3, z: 3.6}, balls: [], isLoaded: false});
      if (i % 30 === 0) check();
    }
    scarf.spread(0.4);
    for (let i = 0; i < 300; i++) scarf.step(1 / 60, {mouth: null, balls: [], isLoaded: true});
    check();
    // краі лунаюць вышэй за ўвільгатняльнік
    const ys = [...read()].filter((_, i) => i % 3 === 1);
    expect(Math.max(...ys)).toBeGreaterThan(HUMIDIFIER.top + 0.05);
  });
});

describe('лапа', () => {
  const at = (x: number, y: number, z: number) => ({at: {x, y, z}, radius: 0.03});
  const reacher = {position: {x: 0, z: 0}, heading: 0, height: 0};
  it('кожная лапа бярэ рэч са свайго боку, а адну рэч б\'юць абедзве', () => {
    // кот глядзіць уздоўж z, таму злева ад яго дадатны x
    const [onLeft, onRight] = [at(0.15, 0.1, 0.3), at(-0.2, 0.1, 0.3)];
    expect(pickTargets(reacher, [onRight, onLeft])).toEqual({left: onLeft, right: onRight});
    expect(pickTargets(reacher, [onLeft])).toEqual({left: onLeft, right: onLeft});
  });
  it('дастае бліжэйшае перад катом, а не за спінай і не з падлогі на стол', () => {
    const [near, distant, behind, high] = [at(0, 0.1, 0.3), at(0, 0.1, 0.45), at(0, 0.1, -0.2), at(0, 0.8, 0.2)];
    expect(pickTargets(reacher, [behind, high, distant, near]).left).toBe(near);
    expect(pickTargets(reacher, [behind, high])).toEqual({left: null, right: null});
  });
});

describe('недавольства хазяйкі', () => {
  it('вада злуе ўсё мацней, але не да лютасці', () => {
    let mood = createMood();
    for (let i = 0; i < 60; i++) mood = irritate(mood, 1);
    expect(nameMood(mood)).toBe('злуецца');
    const furious = {...mood, anger: 95};
    expect(irritate(furious, 1).anger).toBe(95);
  });
  it('ад пабудкі амаль не расце, ад рэчаў расце, а потым спадае', () => {
    expect(annoy(createMood(), 'wake').anger).toBeLessThan(annoy(createMood(), 'thing').anger / 2);
    let mood = createMood();
    for (let i = 0; i < 30; i++) mood = annoy(mood, 'thing');
    expect([mood.anger, nameMood(mood)]).toEqual([100, 'у лютасці']);
    expect(calm(mood, 5).anger).toBe(100);
    expect(calm(calm(mood, 9), 10).anger).toBeLessThan(100);
  });
});

describe('туалетная папера', () => {
  const near = cat(PAPER.x, PAPER.z + 0.42, Math.PI);
  it('ад лапы раскручваецца ў кучу каля рулона, і хазяйка злуецца', () => {
    const mischief = create();
    for (let i = 0; i < 6; i++) {
      const {right} = mischief.targetsOf(near, far);
      expect(right).toMatchObject({kind: 'paper'});
      mischief.strike(near, right!, 'right');
    }
    expect(mischief.unrolled).toBeGreaterThan(PAPER_TRICK);
    expect(mischief.mood.done.paper).toBe(1);
    mischief.tidy();
    expect([mischief.unrolled, mischief.mood.anger]).toEqual([0, 0]);
  });
  it('у зубах цягнецца за катом, пакуль рулон не скончыцца', () => {
    const mischief = create();
    const bite = mischief.biteOf(near, far);
    expect(bite).toMatchObject({kind: 'paper'});
    mischief.bite(near, bite!);
    // кот бяжыць з санвузла ў калідор і далей
    let last = near;
    for (let i = 0; i < 60 * 20; i++) {
      last = cat(PAPER.x - i * 0.012, PAPER.z + 0.42, -Math.PI / 2);
      mischief.step(1 / 60, [last, far]);
      if (i === 60) expect(mischief.biteOf(last, far)).toMatchObject({kind: 'dropPaper'});
    }
    expect(mischief.unrolled).toBeGreaterThan(ROLL - 0.1);
    expect(mischief.mood.done.paper).toBe(5);
    expect(mischief.biteOf(last, far)).toBeNull();
    expect(mischief.targetsOf(near, far).right?.kind).not.toBe('paper');
  });
});
