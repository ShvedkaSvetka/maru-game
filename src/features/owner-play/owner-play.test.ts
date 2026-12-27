import {Matrix4, PerspectiveCamera} from 'three';
import {describe, expect, it} from 'vitest';
import {isInside, isWalledOff, pushOut} from '../../shared/collision';
import type {Point} from '../../shared/collision';
import {BEDS, CUPBOARD_IDS, CUPBOARDS, HOME, OBSTACLES, WALK_AREA} from '../apartment';
import type {CupboardId, Hinge} from '../apartment';
import {CAT_RADIUS, createCat, createCatState, createSleepingCat, goToBed, stepLife} from '../cat-movement';
import type {Bed, Cat} from '../cat-movement';
import {CHORE, createOwner, OWNER_RADIUS, solidOf, stepOwner} from '../owner';
import type {Owner} from '../owner';
import {findPath} from '../../shared/path';
import {addressOf, frameOf, isOutside, pageFor, realOf} from './address';
import {createCupboards, RESTOCK} from './cupboards';
import {addNote, LIMITS, loadNotes} from './notes';
import {createPlay} from './play';
import type {PlayWorld} from './play';
import {createPranks, PRANK, PRANK_PLACES} from './pranks';
import {answerOf, countWords, ENOUGH, loadReport, saveReport, typeAsCat} from './report';
import {createTreats, EATING, findSeats, WAITING} from './treats';
import {degrees, readWeather, skyOf} from './weather';
import {fitScreen} from './screen-fit';
import {videoIdOf, VIDEOS} from './videos';

const STEP = 1 / 60;
const STILL: Point = {x: 0, z: 0};
const NOBODY = {direction: STILL, act: false, jump: false};
const far = createCat(createCatState(2.2, 6, 0));
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const standing = (at: Point, heading = 0): Owner => ({...createOwner(), position: at, heading, seat: 0, errand: 'free', place: 'free', posture: 'stand'});

/** Хазяйка, якую вядзе гулец: крок за крокам, як у гульні. */
const createGame = (start: Owner, change: Partial<PlayWorld> = {}) => {
  let owner = start;
  let videos = 0;
  const play = createPlay({label: 'усе відэа', press: () => videos++});
  const run = (seconds: number, direction: Point = STILL) => {
    for (let i = 0; i < seconds / STEP; i++) {
      const world = {cats: [], jobs: [], summons: null, plan: () => null, parcel: null, ...change};
      owner = stepOwner(owner, {cats: world.cats.map((cat) => ({...cat, isStill: true, isGuest: false, isIdle: false})), anger: 0, isEvening: false, summons: world.summons, lead: play.lead(direction, undefined), obstacles: OBSTACLES, area: WALK_AREA}, STEP);
      play.step({...world, owner}, OBSTACLES);
    }
  };
  return {play, run, get owner() { return owner; }, get videos() { return videos; }};
};

describe('хазяйка слухаецца гульца', () => {
  it('ідзе па клавішах і спыняецца, калі іх адпусцілі', () => {
    const game = createGame(standing({x: -2, z: 1.9}));
    game.run(0.5, {x: 0, z: 1});
    expect(game.owner.position.z).toBeGreaterThan(2.3);
    game.run(0.1);
    expect(game.owner.speed).toBe(0);
  });

  it('устае з крэсла, калі гулец узяў яе за працай', () => {
    const game = createGame(createOwner());
    expect(game.owner.seat).toBe(1);
    game.run(2);
    expect(game.owner.seat).toBe(0);
    expect(OBSTACLES.every((o) => o.passUnder || !isInside(game.owner.position, o))).toBe(true);
  });

  it('садзіцца да тэлявізара, мяняе відэа і ўстае ад клавішы', () => {
    const game = createGame(standing({x: -1.42, z: 1.86}, Math.PI / 2));
    game.run(0.1);
    expect(game.play.deeds.right?.label).toBe('уключыць YouTube');
    game.play.press('right');
    game.run(4);
    expect(game.owner.place).toBe('tv');
    expect(game.owner.seat).toBe(1);
    game.play.press('left');
    expect(game.videos).toBe(1);
    game.run(2, {x: -1, z: 0});
    expect(game.owner.seat).toBe(0);
    expect(game.play.isFree).toBe(true);
  });

  it('клавіша, якую не адпусцілі пасля загаду, яго не скасоўвае', () => {
    const game = createGame(standing({x: -1.42, z: 1.86}, Math.PI / 2));
    game.run(0.1);
    game.play.press('right');
    game.run(0.2, {x: 0, z: 1});
    expect(game.play.isFree).toBe(false);
    game.run(0.1);
    game.run(0.1, {x: 0, z: 1});
    expect(game.play.isFree).toBe(true);
  });

  it('гладзіць ката, якога выбраў гулец', () => {
    const cat = {name: 'marusia' as const, x: -2, y: 0, z: 2.45};
    const game = createGame(standing({x: -2, z: 1.9}), {cats: [cat]});
    game.run(0.1);
    expect(game.owner.pet).toBeNull();
    const deed = [game.play.deeds.right, game.play.deeds.left].find((each) => each?.label === 'пагладзіць Марусю');
    deed!.act();
    game.run(1.5);
    expect(game.owner.pet).toBe('marusia');
  });

  it('прапануе адну прыборку, нават калі раскідана шмат', () => {
    const jobs = [{id: 'mess:1', at: {x: -2, z: 2.6}, isCare: false}, {id: 'mess:2', at: {x: -2.1, z: 2.5}, isCare: false}, {id: 'mess:3', at: {x: -1.9, z: 2.5}, isCare: false}];
    const game = createGame(standing({x: -2, z: 1.9}), {jobs, plan: (job) => ({...job, isCare: true, stand: {x: -2, z: 1.9}, heading: 0})});
    game.run(0.1);
    const {left, right} = game.play.deeds;
    expect([left, right].filter((deed) => deed?.label === 'прыбраць за катамі').length).toBe(left === right ? 2 : 1);
    [left, right].find((deed) => deed?.label === 'прыбраць за катамі')!.act();
    game.run(0.2);
    expect(game.owner.chore?.id).toMatch(/^mess/);
    game.run(CHORE.last + 0.5);
    expect(game.owner.chore).toBeNull();
    expect(game.play.isFree).toBe(true);
  });

  it('да кожнай шафы можна падысці і адчыніць яе', () => {
    for (const id of CUPBOARD_IDS) {
      const {stand, heading, name} = CUPBOARDS[id];
      expect(solidOf(OBSTACLES).every((o) => pushOut(stand, OWNER_RADIUS, o) === stand), id).toBe(true);
      expect(findPath({x: -1.42, z: 1.86}, stand, OWNER_RADIUS, solidOf(OBSTACLES), WALK_AREA), id).not.toBeNull();
      const game = createGame(standing(stand, heading));
      game.run(0.05);
      const deed = [game.play.deeds.right, game.play.deeds.left].find((each) => each?.label === `адчыніць ${name}`);
      expect(deed, id).toBeTruthy();
      deed!.act();
      game.run(1);
      expect(game.owner.worked, id).toBeGreaterThan(0.5);
    }
  });
});

describe('шафы', () => {
  const create = (random = () => 0) => {
    const found: (string | null)[] = [];
    const open = new Set<CupboardId>();
    const doors = Object.fromEntries(CUPBOARD_IDS.map((id) => [id, {setOpen: (isOpen: boolean) => (isOpen ? open.add(id) : open.delete(id))} as unknown as Hinge])) as Record<CupboardId, Hinge>;
    const cupboards = createCupboards({doors, hit: () => {}, onFind: (find) => found.push(find), random});
    const search = (id: CupboardId) => {
      const chore = {id: `open:${id}`, at: STILL, isCare: true, stand: STILL, heading: 0};
      for (let worked = 0; worked < CHORE.last; worked += STEP) cupboards.step(STEP, {chore, worked});
      cupboards.step(STEP, {chore: null, worked: 0});
    };
    return {cupboards, found, open, search};
  };

  it('знаходка бярэцца адзін раз, а потым з\'яўляецца новая', () => {
    const {cupboards, found, open, search} = create();
    const first = cupboards.findIn('fridge');
    search('fridge');
    search('fridge');
    expect(found).toEqual([first, null]);
    expect(open.size).toBe(0);
    for (let t = 0; t < RESTOCK + 1; t += 0.5) cupboards.step(0.5, {chore: null, worked: 0});
    expect(cupboards.findIn('fridge')).not.toBeNull();
  });

  it('на пачатку ў кожнай шафе сваё, а цацка толькі адна', () => {
    const {cupboards} = create();
    const finds = CUPBOARD_IDS.map(cupboards.findIn);
    expect(new Set(finds).size).toBe(CUPBOARD_IDS.length);
    expect(finds.filter((find) => find === 'mouse')).toHaveLength(1);
  });
});

/** Кот бяжыць на месца, куды яго клічуць. */
const send = (cat: Cat, name: 'marusia' | 'timka', bed: Bed, seconds: number) => {
  const beds = [...BEDS[name], bed];
  let state = goToBed(cat, beds);
  for (let i = 0; i < seconds / STEP; i++) state = stepLife(state, NOBODY, STEP, {obstacles: OBSTACLES, area: WALK_AREA, beds}, far);
  return state;
};

describe('«Кушать!»', () => {
  const spots = CUPBOARD_IDS.map((id) => CUPBOARDS[id]);
  it.each(spots)('каля шафы $id ёсць месца для абедзвюх талерак', ({stand, heading}) => {
    const seats = findSeats(stand, heading, OBSTACLES, HOME);
    expect(seats).toHaveLength(2);
    expect(distance(seats[0].cat, seats[1].cat)).toBeGreaterThan(CAT_RADIUS * 2);
    for (const {cat, plate} of seats) {
      expect(OBSTACLES.every((o) => !isInside(plate, o))).toBe(true);
      expect(isWalledOff(cat, stand, OBSTACLES)).toBe(false);
    }
  });

  it('сонны кот прыбягае, есць, і талеркі знікаюць', () => {
    const fed: string[] = [];
    const treats = createTreats({hit: () => {}, say: () => {}, onEat: (name) => fed.push(name)});
    const {stand, heading} = CUPBOARDS.fridge;
    const cats = [{name: 'marusia' as const, ...BEDS.marusia[0].place}, {name: 'timka' as const, ...BEDS.timka[0].place}];
    expect(treats.call('fish', {position: stand, heading}, cats, OBSTACLES, HOME)).not.toBeNull();
    expect(treats.takeCalls().sort()).toEqual(['marusia', 'timka']);
    expect(treats.takeCalls()).toEqual([]);
    for (const {name} of cats) {
      const bed = treats.placeOf(name)!;
      const cat = send(createSleepingCat(createCatState(0, 0, 0), BEDS[name][0]), name, bed, 20);
      expect(cat.life.kind, name).toBe('asleep');
      expect(cat.motion.activity).toBe('eat');
      expect(distance(cat.motion.position, bed.place)).toBeLessThan(0.05);
    }
    // талерак яшчэ няма — есці няма чаго
    treats.step(EATING + 1, ['marusia', 'timka']);
    expect(fed).toEqual([]);
    treats.serve();
    const done: string[] = [];
    for (let t = 0; t < EATING + 0.5; t += STEP) done.push(...treats.step(STEP, ['marusia', 'timka']));
    expect(done.sort()).toEqual(['marusia', 'timka']);
    expect(fed.sort()).toEqual(['marusia', 'timka']);
    expect(treats.isOn).toBe(false);
    expect(treats.object.children).toHaveLength(0);
  });

  it('калі кот не прыйшоў, талеркі не стаяць вечна', () => {
    const treats = createTreats({hit: () => {}, say: () => {}, onEat: () => {}});
    treats.call('pate', {position: CUPBOARDS.fridge.stand, heading: 0}, [{name: 'marusia', x: 0, z: 3}, {name: 'timka', x: 0, z: 3.5}], OBSTACLES, HOME);
    treats.serve();
    for (let t = 0; t < WAITING + 1; t += 0.1) treats.step(0.1, []);
    expect(treats.isOn).toBe(false);
  });
});

describe('каты шкодзяць самі', () => {
  it.each(PRANK_PLACES.map((place) => ({...place, spot: place.place})))('кот дабіраецца: $name', ({name, spot, heading, entrances}) => {
    const cat = send(createCat(createCatState(-1.5, 1.85, 0)), 'timka', {name, place: spot, heading, entrances, pose: 'sit', isInvite: true}, 20);
    expect(cat.life.kind).toBe('asleep');
    expect(distance(cat.motion.position, spot)).toBeLessThan(0.05);
    expect(cat.height).toBeCloseTo(spot.y, 1);
  });

  it('прыходзіць, б\'е лапай некалькі разоў і сыходзіць; без хазяйкі-гульца не шкодзіць', () => {
    const pranks = createPranks(() => 0);
    const cats = (isThere: boolean) => [{name: 'marusia' as const, isFree: false, isThere: false}, {name: 'timka' as const, isFree: !isThere, isThere}];
    for (let t = 0; t < 60; t += 0.5) expect(pranks.step(0.5, cats(false), false)).toEqual({});
    let starts: string | undefined;
    for (let t = 0; t < PRANK.first + 1 && !starts; t += 0.5) ({starts} = pranks.step(0.5, cats(false), true));
    expect(starts).toBe('timka');
    expect(pranks.placeOf('timka')).not.toBeNull();
    let swipes = 0;
    let ends: string | undefined;
    for (let t = 0; t < 10 && !ends; t += 0.1) {
      const step = pranks.step(0.1, cats(true), true);
      if (step.swipes) swipes++;
      ends = step.ends;
    }
    expect(swipes).toBe(PRANK.swipes);
    expect(ends).toBe('timka');
    expect(pranks.placeOf('timka')).toBeNull();
  });
});

const createStore = (text: string | null = null) => {
  let saved = text;
  return {getItem: () => saved, setItem: (_: string, value: string) => void (saved = value)};
};

describe('нататкі', () => {
  it('пашкоджаныя даныя не ламаюць дошку', () => {
    expect(loadNotes(createStore('{oops')).length).toBeGreaterThan(0);
    expect(loadNotes(createStore('["a", 5, null, "b"]'))).toEqual(['a', 'b']);
    expect(loadNotes(createStore('[]'))).toEqual([]);
  });

  it('пустое не дадае, доўгае абразае, больш за дошку не бярэ', () => {
    expect(addNote(['a'], '   ')).toEqual(['a']);
    expect(addNote([], 'x'.repeat(500))[0]).toHaveLength(LIMITS.length);
    const full = Array.from({length: LIMITS.count}, String);
    expect(addNote(full, 'яшчэ')).toEqual(full);
  });
});

describe('Chrome', () => {
  it.each([
    ['21vek.by', '21vek'], ['21век by', '21vek'], ['https://www.21vek.by/', '21vek'], ['garfield.by', 'garfield'], ['гарфилд by', 'garfield'], ['погода в кракове', 'weather'], ['надвор\'е ў Кракаве', 'weather'],
    ['коцікі', 'search'], ['як расчасаць ката?', 'search'], ['example.com/a', 'link'], ['https://youtu.be/8olun9Udw68', 'video'], ['youtube.com', 'link'], ['', 'start'], ['надвор\'е ў Мінску', 'search'],
  ])('%s → %s', (text, kind) => {
    expect(pageFor(text).kind).toBe(kind);
  });

  it('небяспечны адрас не робіцца спасылкай', () => {
    for (const text of ['javascript:alert(1)', 'data:text/html,hi', 'file:///etc/passwd']) expect(pageFor(text).kind).toBe('search');
    expect(addressOf(pageFor('example.com'))).toBe('https://example.com/');
  });

  it('пошук і пачатак — сапраўдны Google, сайты — сапраўдныя старонкі', () => {
    expect(frameOf(pageFor(''))).toContain('https://www.google.com/webhp');
    expect(frameOf(pageFor('коцікі & ко'))).toMatch(/^https:\/\/www\.google\.com\/search\?.*q=%D0%BA.*%26/);
    expect(frameOf(pageFor('be.wikipedia.org'))).toBe('https://be.wikipedia.org/');
    expect(realOf(pageFor('коцікі'))).toMatch(/^https:\/\/www\.google\.com\/search\?q=/);
    expect(realOf(pageFor('надвор\'е'))).toBeNull();
  });

  it.each(['21vek.by', 'garfield.by', 'youtube.com', 'https://www.google.com/maps', 'http://example.com'])('%s адкрываецца толькі ў новай укладцы', (text) => {
    expect(isOutside(pageFor(text))).toBe(true);
    expect(realOf(pageFor(text))).toMatch(/^https?:/);
  });

  it.each(['', 'коцікі', 'надвор\'е', 'example.com', 'notyoutube.com', 'https://youtu.be/8olun9Udw68'])('«%s» застаецца ў гульні', (text) => {
    expect(isOutside(pageFor(text))).toBe(false);
  });

  it('чытае адказ пра надвор\'е', () => {
    const weather = readWeather({current: {temperature_2m: -2.4, weather_code: 73, wind_speed_10m: 11.6}, daily: {time: ['2026-12-26', '2026-12-27'], weather_code: [3, 0], temperature_2m_max: [1.2, 0.4], temperature_2m_min: [-5.5, -7]}});
    expect(weather).toMatchObject({now: -2, sky: 'снег', wind: 12});
    expect(weather.days.map(({name}) => name)).toEqual(['сёння', 'нядзеля']);
    expect([skyOf(0), skyOf(95), degrees(-2), degrees(3), degrees(0)]).toEqual(['ясна', 'навальніца', '−2°', '+3°', '0°']);
  });
});

describe('справаздача', () => {
  it('лічыць словы, у тым ліку з апострафам і злучком', () => {
    expect(countWords('  Надвор\'е па-беларуску, 3 каты!  ')).toBe(4);
    expect(countWords('...')).toBe(0);
  });

  it('чарнавік і лічыльнік захоўваюцца', () => {
    const store = createStore();
    expect(loadReport(store)).toEqual({text: '', sent: 0});
    saveReport(store, {text: 'Зрабіла', sent: 2});
    expect(loadReport(store)).toEqual({text: 'Зрабіла', sent: 2});
    expect(loadReport(createStore('null'))).toEqual({text: '', sent: 0});
  });

  it('кот друкуе, і начальнік гэта заўважае', () => {
    const typed = typeAsCat('Зрабіла', 0);
    expect(typed).toMatch(/^Зрабіла ы+ $/);
    expect(answerOf(typed, 0)).toContain('кату');
    expect(answerOf('слова '.repeat(ENOUGH), 0)).not.toContain('ыыы');
  });
});

describe('YouTube', () => {
  it.each([
    'https://www.youtube.com/watch?v=8olun9Udw68&t=5s', 'youtube.com/watch?app=desktop&v=8olun9Udw68', 'https://m.youtube.com/watch?v=8olun9Udw68',
    'https://youtu.be/8olun9Udw68?si=abc', 'https://www.youtube.com/shorts/8olun9Udw68', 'https://www.youtube.com/live/8olun9Udw68', ' https://www.youtube.com/embed/8olun9Udw68 ',
  ])('пазнае відэа ў %s', (text) => {
    expect(videoIdOf(text)).toBe('8olun9Udw68');
  });

  it.each(['ёга для спіны', '', 'https://www.youtube.com/', 'https://www.youtube.com/watch?v=x"><b>', 'https://evil.com/watch?v=8olun9Udw68', 'https://youtube.com.evil.com/watch?v=8olun9Udw68', 'javascript:alert(1)'])('«%s» — не відэа', (text) => {
    expect(videoIdOf(text)).toBeNull();
  });

  it('на паліцы толькі сапраўдныя нумары без паўтораў', () => {
    for (const {id} of VIDEOS) expect(videoIdOf(`https://youtu.be/${id}`)).toBe(id);
    expect(new Set(VIDEOS.map(({id}) => id)).size).toBe(VIDEOS.length);
  });
});

describe('старонка на экране тэлявізара', () => {
  const screen = {world: new Matrix4(), width: 1.18, height: 0.66};
  const [page, view] = [{width: 1000, height: 559}, {width: 800, height: 600}];
  const cameraAt = (z: number, x = 0) => {
    const camera = new PerspectiveCamera(60, view.width / view.height, 0.03, 60);
    camera.position.set(x, 0, z);
    camera.lookAt(0, 0, 0);
    return camera;
  };
  /** Куды браўзер паставіць піксель старонкі. */
  const put = (css: string, x: number, y: number) => {
    const m = css.slice(9, -1).split(',').map(Number);
    const w = m[3] * x + m[7] * y + m[15];
    return [(m[0] * x + m[4] * y + m[12]) / w, (m[1] * x + m[5] * y + m[13]) / w];
  };

  it('сярэдзіна старонкі — у сярэдзіне экрана, левы верхні вугал — злева зверху', () => {
    const css = fitScreen(cameraAt(1.2, 0.4), screen, page, view)!;
    const [x, y] = put(css, page.width / 2, page.height / 2);
    expect([x, y]).toEqual([expect.closeTo(400, 1), expect.closeTo(300, 1)]);
    const [left, top] = put(css, 0, 0);
    expect(left).toBeLessThan(400);
    expect(top).toBeLessThan(300);
  });

  it('экран за спінай не паказвае', () => {
    const camera = cameraAt(1.2);
    camera.lookAt(0, 0, 5);
    expect(fitScreen(camera, screen, page, view)).toBeNull();
  });
});
