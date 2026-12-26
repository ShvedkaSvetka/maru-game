import {describe, expect, it} from 'vitest';
import {BEDS, OBSTACLES, WALK_AREA} from '../apartment';
import type {CatName} from '../art-style';
import {createCat, createCatState, createSleepingCat, isOnItsOwn, stepLife} from '../cat-movement';
import type {Cat} from '../cat-movement';
import {pushOut} from '../../shared/collision';
import {findPath} from '../../shared/path';
import {createDesk, stepDesk} from './desk';
import {ALERT_TIME, BRUSHING, createOwner as createAnyOwner, createOwnerBody, CUDDLE, DURATION, PET_DELAY, SOUP, stepOwner, takeFish, TIDYING, VISITING} from './owner';
import type {Owner, SeenCat} from './owner';
import {GUEST_PLACES, inviteOf, STATIONS} from './stations';

/** У гэтых тэстах яна не ходзіць на шпацыр: пра яго walk.test.ts. */
const createOwner = (task?: Owner['task']): Owner => ({...createAnyOwner(task), walk: {stage: 'home', time: 0, since: -Infinity}});
const HOME = STATIONS.table;
const cat = (x: number, z: number, more: Partial<SeenCat> = {}): SeenCat => ({name: 'marusia', x, y: 0, z, isStill: true, isGuest: false, isIdle: false, ...more});
const NEAR = cat(0, 1.4);
const BEHIND = cat(2, 0.35);
const FAR = cat(0.1, 4.5);
const BESIDE = cat(1.4, 0.3);
const DT = 1 / 60;
const run = (owner: Owner, world: {cats: SeenCat[]; anger: number; isEvening?: boolean}, seconds: number) => {
  let next = owner;
  for (let t = 0; t < seconds; t += DT) next = stepOwner(next, {isEvening: false, obstacles: OBSTACLES, area: WALK_AREA, ...world}, DT);
  return next;
};

/** Хазяйка і абодва каты разам, як у гульні, але без гульца. */
const liveTogether = (start: Record<CatName, Cat>, isEvening: boolean, seconds: number, task: Owner['task'], isDone: (owner: Owner, cats: Record<CatName, Cat>) => boolean = () => false) => {
  let owner = createOwner(task);
  const cats = {...start};
  const bodyOf = createOwnerBody();
  const bedsOf = (name: CatName) => [...BEDS[name], ...[inviteOf(name, owner)].filter((bed) => bed !== null)];
  for (let t = 0; t < seconds && !isDone(owner, cats); t += DT) {
    const obstacles = bodyOf(owner, OBSTACLES);
    for (const name of ['marusia', 'timka'] as const) cats[name] = stepLife(cats[name], {direction: {x: 0, z: 0}, act: false, jump: false}, DT, {obstacles, area: WALK_AREA, beds: bedsOf(name)}, cats[name === 'marusia' ? 'timka' : 'marusia']);
    const seen = (['marusia', 'timka'] as const).map((name): SeenCat => {
      const {motion, height, life} = cats[name];
      return {name, ...motion.position, y: height, isStill: false, isIdle: isOnItsOwn(cats[name]), isGuest: life.kind === 'asleep' && Boolean((bedsOf(name)[life.bed] as {isInvite?: boolean} | undefined)?.isInvite)};
    });
    owner = stepOwner(owner, {cats: seen, anger: 0, isEvening, obstacles: OBSTACLES, area: WALK_AREA}, DT);
  }
  return {owner, cats};
};
const ASLEEP = {marusia: createSleepingCat(createCatState(0, 0, 0), BEDS.marusia[0]), timka: createSleepingCat(createCatState(0, 0, 0), BEDS.timka[0])};

describe('хазяйка каля стала', () => {
  it('без шкоды накрывае на стол і толькі зіркае на блізкага ката', () => {
    const owner = run(createOwner('table'), {cats: [NEAR], anger: 0}, 2);
    expect(owner).toMatchObject({heading: HOME.heading, posture: 'busy', expression: 'calm'});
    expect(owner.pitch).toBeGreaterThan(0.3);
    expect(run(createOwner('table'), {cats: [FAR], anger: 0}, 2)).toMatchObject({yaw: 0, pitch: 0});
  });
  it('пасля шкоды паварочваецца да вінаватага, рукі ў бокі, а потым вяртаецца да стала', () => {
    const alert = run(createOwner('table'), {cats: [BEHIND], anger: 7}, 2);
    expect(alert).toMatchObject({posture: 'cross', expression: 'wary'});
    expect(alert.heading).toBeCloseTo(Math.PI / 2, 1);
    const calm = run(alert, {cats: [BEHIND], anger: 7}, ALERT_TIME + 2);
    expect(calm.posture).toBe('busy');
    expect(calm.heading).toBeCloseTo(HOME.heading, 2);
  });
  it('твар адпавядае шкале', () => {
    const faces = [0, 10, 45].map((anger) => run({...createOwner('table'), anger}, {cats: [], anger}, 1).expression);
    expect(faces).toEqual(['calm', 'wary', 'angry']);
  });
  it('гладзіць ката, які спыніўся побач, і зноў бярэцца за справу, калі ён пайшоў', () => {
    expect(run(createOwner('table'), {cats: [BESIDE], anger: 0}, PET_DELAY / 2).pet).toBeNull();
    const petting = run({...createOwner('table'), anger: 12}, {cats: [BESIDE], anger: 12}, 2);
    expect(petting).toMatchObject({pet: 'marusia', posture: 'pet', expression: 'calm'});
    expect(petting.heading).toBeCloseTo(Math.atan2(BESIDE.x - HOME.stand.x, BESIDE.z - HOME.stand.z), 2);
    expect(run(petting, {cats: [{...BESIDE, isStill: false}], anger: 12}, DT)).toMatchObject({pet: null, posture: 'busy'});
  });
  it('займаецца толькі адным катом: першая Маруся, а Цімку, якога ўжо гладзяць, не кідае адразу', () => {
    const timka = cat(1.3, 0.1, {name: 'timka'});
    expect(run(createOwner('table'), {cats: [timka, BESIDE], anger: 0}, 2).pet).toBe('marusia');
    const busy = run(createOwner('table'), {cats: [timka], anger: 0}, 2);
    expect(busy.pet).toBe('timka');
    expect(run(busy, {cats: [timka, BESIDE], anger: 0}, 2).pet).toBe('timka');
    const later = run(busy, {cats: [timka, BESIDE], anger: 0}, 8);
    expect(later.pet).toBe('marusia');
    expect(run(later, {cats: [timka, BESIDE], anger: 0}, 10).pet).toBe('marusia');
  });
  it('пакуль гладзіць Марусю, Цімку не чэша, а потым бярэ шчотку', () => {
    const timka = cat(1.42, 0.44, {name: 'timka', isStill: false, isGuest: true});
    const asking = {...createOwner('table'), call: 1};
    const petting = run(asking, {cats: [BESIDE, timka], anger: 0}, 12);
    expect(petting).toMatchObject({pet: 'marusia', isBrushing: false});
    const brushing = run(petting, {cats: [{...BESIDE, isStill: false}, timka], anger: 0}, 1);
    expect(brushing).toMatchObject({pet: 'timka', isBrushing: true});
    expect(run(brushing, {cats: [BESIDE, timka], anger: 0}, 5).pet).toBe('timka');
  });
  it('не гладзіць, калі злуецца, калі кот далёка або пад сталом', () => {
    expect(run({...createOwner('table'), anger: 45}, {cats: [BESIDE], anger: 45}, 2).pet).toBeNull();
    expect(run(createOwner('table'), {cats: [NEAR], anger: 0}, 2).pet).toBeNull();
    expect(run(createOwner('table'), {cats: [cat(0.6, 0.7)], anger: 0}, 2).pet).toBeNull();
    expect(run(createOwner('table'), {cats: [cat(0.6, 0.7, {y: 0.755})], anger: 0}, 2).pet).toBe('marusia');
  });
});

describe('справы хазяйкі', () => {
  it('удзень працуе за кампутарам, накрывае на стол, есць і вяртаецца да працы, а ўвечары сядае да тэлявізара', () => {
    const table = run(createOwner(), {cats: [], anger: 0}, DURATION.work + 20);
    expect(table).toMatchObject({place: 'table', seat: 0, posture: 'busy'});
    const meal = run(table, {cats: [], anger: 0}, DURATION.table + 4);
    expect(meal).toMatchObject({place: 'meal', seat: 1, posture: 'meal'});
    expect(run(meal, {cats: [], anger: 0}, DURATION.meal + 17)).toMatchObject({place: 'work', seat: 1, posture: 'work', position: STATIONS.work.seat});
    const tv = run(createOwner(), {cats: [], anger: 0, isEvening: true}, 17);
    expect(tv).toMatchObject({place: 'tv', seat: 1, posture: 'tv', position: STATIONS.tv.seat});
    expect(run(tv, {cats: [], anger: 0}, 17)).toMatchObject({place: 'work', posture: 'work'});
  });
  it.each(['door', 'sink'] as const)('кідае справы і ідзе, калі яе клічуць (%s), а потым вяртаецца', (summons) => {
    let owner = createOwner();
    for (let i = 0; i < 17 * 60; i++) owner = stepOwner(owner, {cats: [], anger: 0, isEvening: false, summons, obstacles: OBSTACLES, area: WALK_AREA}, DT);
    expect(owner).toMatchObject({place: summons, position: STATIONS[summons].stand, speed: 0});
    expect(Math.cos(owner.heading - STATIONS[summons].heading)).toBeCloseTo(1, 2);
    // кот побач, але зараз не да яго
    const beside = cat(owner.position.x + 0.3, owner.position.z, {y: summons === 'sink' ? 0.905 : 0});
    let busy = owner;
    for (let i = 0; i < 5 * 60; i++) busy = stepOwner(busy, {cats: [beside], anger: 0, isEvening: false, summons, obstacles: OBSTACLES, area: WALK_AREA}, DT);
    expect(busy.pet).toBeNull();
    expect(run(owner, {cats: [], anger: 0}, 17).place).toBe('work');
  });
  it('ходзіць паміж мэбляй, а не праз яе', () => {
    let owner = createOwner();
    for (let i = 0; i < 15 * 60; i++) {
      owner = stepOwner(owner, {cats: [], anger: 0, isEvening: true, obstacles: OBSTACLES, area: WALK_AREA}, DT);
      if (owner.seat === 0) expect(OBSTACLES.filter((o) => pushOut(owner.position, 0.12, o) !== owner.position)).toEqual([]);
    }
  });
  it('нідзе не перагароджвае катам дарогу да ложка', () => {
    for (const {stand, seat} of Object.values(STATIONS)) {
      const obstacles = [...OBSTACLES, {kind: 'circle' as const, ...(seat ?? stand), radius: 0.2}];
      for (const from of [{x: 1.5, z: 0.4}, {x: 1.7, z: 1.9}, {x: 0.1, z: 0.25}]) expect(findPath(from, BEDS.marusia[0].entrances[0], 0.114, obstacles, WALK_AREA)).not.toBeNull();
    }
  });
  it('кот на клавіятуры: гэта заўважае праз імгненне, адзін раз, і потым гладзіць яго за сталом', () => {
    const keyboard = {x: -3.38, y: 0.77, z: 0.7};
    const marusia = {name: 'marusia' as const, x: -3.4, y: 0.77, z: 0.66};
    let desk = createDesk();
    let times = 0;
    const live = (cats: (typeof marusia)[], isWorking: boolean, seconds: number) => {
      for (let i = 0; i < seconds * 60; i++) {
        const next = stepDesk(desk, cats, keyboard, isWorking, DT);
        if (next.isNoticed && !desk.isNoticed) times++;
        desk = next;
      }
    };
    live([marusia], false, 2);
    expect([desk.on, times]).toEqual([null, 0]);
    live([marusia], true, 5);
    live([], true, 1);
    live([marusia], true, 1);
    expect([desk.on, times]).toEqual(['marusia', 1]);
    live([], true, 4);
    live([marusia], true, 1);
    expect(times).toBe(2);
    expect(run(createOwner(), {cats: [cat(marusia.x, marusia.z, {y: 0.77})], anger: 0}, 2)).toMatchObject({pet: 'marusia', place: 'work', seat: 1});
    expect(run(createOwner(), {cats: [cat(-3.4, 1.3)], anger: 0}, 2).pet).toBeNull();
  });
});

describe('уха', () => {
  const none = {cats: [], anger: 0};
  it('з рыбкай ідзе да пліты, варыць, есць і вяртаецца да працы', () => {
    let owner = run(takeFish(createOwner()), none, 25);
    expect(owner).toMatchObject({place: 'cook', posture: 'cook', dish: {stage: 'cook'}});
    // каля пліты рукі занятыя
    expect(run(owner, {cats: [cat(1.4, 1.3)], anger: 0}, 2)).toMatchObject({pet: null, posture: 'cook'});
    owner = run(owner, none, SOUP.cook + 12);
    expect(owner).toMatchObject({place: 'meal', posture: 'meal', dish: {stage: 'eat'}});
    owner = run(owner, none, SOUP.eat + 25);
    expect(owner).toMatchObject({place: 'work', dish: null});
  });
  it('рыбку бярэ, нават калі злуецца або збіраецца на шпацыр', () => {
    const angry = run(createOwner('table'), {cats: [BESIDE], anger: 40}, 1);
    expect(angry.alert).toBeGreaterThan(0);
    expect(run(takeFish(angry), {cats: [], anger: 40}, 12).place).toBe('cook');
    const leaving: Owner = {...createOwner('table'), walk: {stage: 'dress', time: 1, since: 0}};
    expect(run(takeFish(leaving), {cats: [], anger: 0}, 12)).toMatchObject({place: 'cook', walk: {stage: 'home'}});
  });
  it('з працоўнага стала нешта скінулі: устае, сварыцца, збірае рэчы і сядае працаваць', () => {
    const world = {isEvening: false, obstacles: OBSTACLES, area: WALK_AREA, cats: [cat(-3.2, 1, {y: 0.77})], anger: 7};
    let owner = stepOwner(createOwner('work'), {...world, hasFallen: true, isDeskMessy: true}, DT);
    const seen: string[] = [];
    let isDeskMessy = true;
    for (let t = 0; t < 14; t += DT) {
      owner = stepOwner(owner, {...world, isDeskMessy}, DT);
      if ((owner.mess ?? 0) > TIDYING.lift) isDeskMessy = false;
      if (seen.at(-1) !== owner.posture) seen.push(owner.posture);
    }
    expect(seen).toEqual(['work', 'cross', 'pet', 'stand', 'work']);
    expect(owner).toMatchObject({seat: 1, mess: null, place: 'work'});
  });
  it('увечары пасля ўхі вяртаецца да тэлявізара, а другая рыбка не пачынае варку нанова', () => {
    const evening = {...none, isEvening: true};
    const cooking = run(takeFish(createOwner('table')), evening, 12);
    expect(cooking.place).toBe('cook');
    expect(takeFish(cooking).dish).toEqual(cooking.dish);
    expect(run(cooking, evening, SOUP.cook + SOUP.eat + 40)).toMatchObject({place: 'tv', dish: null});
  });
});

describe('каты прыходзяць да хазяйкі', () => {
  it('увечары Маруся кладзецца каля яе на спіну, і хазяйка яе гладзіць', () => {
    const {owner, cats} = liveTogether(ASLEEP, true, 50, 'work', ({pet}) => pet === 'marusia');
    expect(owner).toMatchObject({place: 'tv', pet: 'marusia'});
    expect(cats.marusia).toMatchObject({height: GUEST_PLACES.tv.place.y, motion: {activity: 'belly'}});
  });
  it('калі хазяйка есць, Маруся скручваецца ў яе на каленях, а потым вяртаецца ў ложак', () => {
    const start = {...ASLEEP, marusia: createCat(createCatState(1.6, 1.6, 0))};
    const {cats} = liveTogether(start, false, 160, 'table', ({pet, place}) => pet === 'marusia' && place === 'meal');
    expect(cats.marusia).toMatchObject({height: GUEST_PLACES.meal.place.y, motion: {activity: 'sleep'}});
  });
  it('клавішы не падымаюць Марусю ні ля тэлявізара, ні з каленяў, а калі месца скончылася, ёю зноў гуляюць', () => {
    const press = {direction: {x: -1, z: 0}, act: true, jump: true, paw: true};
    for (const place of [GUEST_PLACES.tv, GUEST_PLACES.meal]) {
      const world = {obstacles: OBSTACLES, area: WALK_AREA};
      let marusia = createSleepingCat(createCatState(0, 0, 0), place, 2);
      for (let i = 0; i < 120; i++) marusia = stepLife(marusia, press, DT, {...world, beds: [...BEDS.marusia, place]}, ASLEEP.timka);
      expect(marusia).toMatchObject({life: {kind: 'asleep', bed: 2}, height: place.place.y});
      for (let i = 0; i < 60; i++) marusia = stepLife(marusia, {...press, direction: {x: i < 5 ? -1 : 0, z: 0}, act: false, jump: false, paw: false}, DT, {...world, beds: BEDS.marusia}, ASLEEP.timka);
      expect(marusia).toMatchObject({life: {kind: 'awake'}, height: 0});
    }
  });
  it('увечары Маруся ляжыць хвіліну, сыходзіць і праз некаторы час прыходзіць зноў', () => {
    const left = liveTogether(ASLEEP, true, 200, 'work', ({cuddle}) => cuddle < 0);
    expect(left.owner.cuddle).toBeLessThan(0);
    expect(inviteOf('marusia', left.owner)).toBeNull();
    const again = run(left.owner, {cats: [], anger: 0, isEvening: true}, CUDDLE.pause + 1);
    expect(inviteOf('marusia', again)).toBe(GUEST_PLACES.tv);
  });
  it('пакуль яна працуе, Цімка сам садзіцца на клавіятуру, яна яго гладзіць, а потым ён ідзе спаць', () => {
    const visiting = liveTogether(ASLEEP, false, 100, 'work', ({pet}) => pet === 'timka');
    expect(visiting.owner).toMatchObject({place: 'work', pet: 'timka', expression: 'calm'});
    expect(visiting.cats.timka).toMatchObject({height: GUEST_PLACES.keyboard.place.y, motion: {activity: 'sit'}});
    const {x, z} = visiting.cats.timka.motion.position;
    expect(stepDesk(createDesk(), [{name: 'timka', x, z, y: 0.77}], {x: -3.38, y: 0.77, z: 0.7}, true, DT).on).toBe('timka');
    const after = liveTogether(ASLEEP, false, VISITING.first + 25 + VISITING.last + 5, 'work');
    expect(after.owner).toMatchObject({visit: null, place: 'work'});
    expect(after.cats.timka.height < 0.6).toBe(true);
  });
  it('з клавіятуры Цімку клавішамі не забраць, пакуль ён сам не сыдзе', () => {
    const press = {direction: {x: -1, z: 0}, act: true, jump: true, paw: true};
    const world = {obstacles: OBSTACLES, area: WALK_AREA};
    let timka = createSleepingCat(createCatState(0, 0, 0), GUEST_PLACES.keyboard, 2);
    for (let i = 0; i < 60; i++) timka = stepLife(timka, press, DT, {...world, beds: [...BEDS.timka, GUEST_PLACES.keyboard]}, ASLEEP.marusia);
    expect(timka).toMatchObject({life: {kind: 'asleep', bed: 2}, height: GUEST_PLACES.keyboard.place.y});
    for (let i = 0; i < 60; i++) timka = stepLife(timka, i > 5 ? {...press, direction: {x: 0, z: 0}, act: false, jump: false, paw: false} : press, DT, {...world, beds: BEDS.timka}, ASLEEP.marusia);
    expect(timka.life.kind).toBe('awake');
  });
  it('Цімка прыходзіць прасіць, каб яго расчасалі, і пасля гэтага ідзе спаць', () => {
    const asking = liveTogether(ASLEEP, false, 74, 'table', ({waited}) => waited > 1);
    expect(asking.owner).toMatchObject({isBrushing: false, place: 'table'});
    expect(asking.cats.timka).toMatchObject({height: 0, motion: {activity: 'sit'}});
    const brushing = liveTogether(ASLEEP, false, 74, 'table', ({isBrushing}) => isBrushing);
    expect(brushing.owner).toMatchObject({isBrushing: true, pet: 'timka'});
    const after = liveTogether(ASLEEP, false, 25 + 15 + BRUSHING.ask + BRUSHING.last + 30, 'table');
    expect(after.owner.call).toBeNull();
    expect(['going', 'asleep']).toContain(after.cats.timka.life.kind);
  });
});
