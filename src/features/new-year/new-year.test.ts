import {describe, expect, it, vi} from 'vitest';
import {BEDS, DISHES, GIFTS, obstaclesOf, SNOWMAN, WALK_AREA} from '../apartment';
import {createCat, createCatState, stepLife} from '../cat-movement';
import type {Extra, Prankster} from '../mischief';
import {canBite} from '../mischief/bite';
import {pickTargets} from '../mischief/paw';
import {findPath} from '../../shared/path';
import {createDecor} from './decor';
import {PORTIONS} from './dishes';
import {TEARS} from './gifts';
import {createNewYear} from './new-year';

const DT = 1 / 60;
const cat = (x: number, z: number, heading: number, more: Partial<Prankster> = {}): Prankster => ({name: 'marusia', position: {x, z}, heading, height: 0, speed: 0, isFlying: false, isAsleep: false, canReach: true, isAngry: false, ...more});
const start = () => {
  const lamp = {name: 'зорку', at: {x: -2.38, y: 0.86, z: 0.46}, radius: 0.16, setOn: vi.fn()};
  const world = {hit: vi.fn(), annoy: vi.fn(), say: vi.fn(), addToy: vi.fn(), onEat: vi.fn(), lamps: [lamp], isMouthFull: () => false, random: () => 0.4};
  const game = createNewYear(world);
  const run = (cats: Prankster[], seconds = DT) => {
    for (let t = 0; t < seconds; t += DT) game.step(DT, cats);
  };
  /** Кот б'е тое, што яму падказваюць. */
  const strike = (by: Prankster) => {
    run([by]);
    const target = pickTargets(by, game.offersOf(by.name).paw).left as Extra | null;
    target?.act();
    return target?.label;
  };
  const bite = (by: Prankster) => {
    run([by]);
    const target = game.offersOf(by.name).teeth.find(({at, isOnly}) => isOnly || canBite(by, at) || at.y < 0.1);
    target?.act();
    return target?.label;
  };
  return {game, world, lamp, run, strike, bite};
};

describe('навагодняя кватэра', () => {
  it('падарунак раздзіраюць за тры ўдары, з яго выскоквае цацка, хазяйка злуецца адзін раз', () => {
    const {game, world, strike} = start();
    const [big] = GIFTS;
    const by = cat(big.x + 0.45, big.z, -Math.PI / 2);
    for (let i = 0; i < TEARS; i++) expect(strike(by)).toBe('раздзерці падарунак');
    expect([game.gifts.opened, world.addToy.mock.calls.length]).toEqual([1, 1]);
    expect(world.annoy.mock.calls).toEqual([['gift', 'marusia']]);
    const [toy] = world.addToy.mock.calls[0];
    expect(toy.isPlaything).toBe(true);
    // цацка не застаецца ўнутры скрынкі
    expect(Math.abs(toy.x - big.x) > big.width / 2 || Math.abs(toy.z - big.z) > big.depth / 2).toBe(true);
    game.refill();
    expect(game.gifts.opened).toBe(0);
  });
  it('у раскрытую вялікую скрынку кот заходзіць, а закрытую абыходзіць', () => {
    const {game, world, run} = start();
    const [big] = GIFTS;
    const walk = () => {
      let walker = createCat(createCatState(big.x + 0.6, big.z, -Math.PI / 2));
      const list = game.withOpenBox(obstaclesOf(false, false));
      for (let i = 0; i < 200 && walker.motion.position.x > big.x; i++) walker = stepLife(walker, {direction: {x: -1, z: 0}, act: false, jump: false}, DT, {obstacles: list, area: WALK_AREA, beds: []}, createCat(createCatState(1, 1, 0)));
      return walker.motion.position.x - big.x;
    };
    expect(walk()).toBeGreaterThan(big.width / 2);
    while (!game.gifts.isBoxOpen) game.gifts.offers(cat(0, 0, 0))[0].act();
    expect(walk()).toBeLessThan(0.05);
    expect(game.withOpenBox(obstaclesOf(false, false))).toBe(game.withOpenBox(obstaclesOf(false, false)));
    run([cat(big.x, big.z, 0)], 1);
    expect(world.say).toHaveBeenLastCalledWith('marusia', 'Мая скрынка!');
  });
  it('цягнік едзе, перакульваецца ад лапы і вяртаецца на рэйкі', () => {
    const {game, run} = start();
    const from = {...game.train.places[0]};
    const byTrain = () => {
      const {x, z} = game.train.places[0];
      return cat(x + 0.35, z, -Math.PI / 2);
    };
    const by = byTrain();
    run([by]);
    // побач падарунак: ён пад адной лапай, а цягнік пад другой
    const launch = Object.values(pickTargets(by, game.offersOf('marusia').paw)).find((extra) => (extra as Extra | null)?.label === 'пусціць цягнік') as Extra;
    launch.act();
    run([], 3);
    expect(Math.hypot(game.train.places[0].x - from.x, game.train.places[0].z - from.z)).toBeGreaterThan(0.3);
    game.train.offers(byTrain())[0].act();
    run([], 60);
    expect([game.train.state, game.train.falls]).toEqual(['tipped', 1]);
    game.train.offers(byTrain())[0].act();
    expect(game.train.state).toBe('still');
  });
  it('цягнік чакае, пакуль кот сядзіць на рэйках', () => {
    const {game, run} = start();
    game.train.offers(cat(0, 0, 0))[0].act();
    run([], 1);
    const {x, z} = game.train.places[0];
    run([cat(x, z, 0)], 3);
    expect(Math.hypot(game.train.places[0].x - x, game.train.places[0].z - z)).toBeLessThan(0.02);
  });
  it('каляндар адчыняецца па адным акенцы, потым падказкі няма', () => {
    const {game, world, strike} = start();
    const by = cat(0.3, 3.14, Math.PI / 2);
    for (let i = 0; i < game.calendar.total; i++) expect(strike(by)).toBe('адчыніць акенца');
    expect(strike(by)).toBeUndefined();
    expect(world.onEat).toHaveBeenCalledTimes(game.calendar.total);
  });
  it('снегавік разбураецца па частках і больш не замінае', () => {
    const {game, strike} = start();
    const by = cat(SNOWMAN.x - 0.45, SNOWMAN.z, Math.PI / 2);
    expect(game.blocks).toHaveLength(1);
    expect([strike(by), strike(by), strike(by)]).toEqual(['збіць морквіну', 'збіць галаву', 'разваліць снегавіка']);
    expect(game.blocks).toHaveLength(0);
    game.tidy();
    expect(game.blocks).toHaveLength(1);
  });
  it('хлопушка бахае адзін раз, а канфеці ляжаць, пакуль не прыбяруць', () => {
    const {game, world, run, strike} = start();
    const by = cat(-2.05, 0.95, -Math.PI / 2);
    expect(strike(by)).toBe('бахнуць хлопушку');
    run([], 12);
    expect(game.bits.shown).toBeGreaterThan(100);
    expect(world.annoy.mock.calls).toEqual([['confetti', 'marusia']]);
    game.tidy();
    expect([game.bits.shown, game.crackers.used]).toEqual([0, 0]);
  });
  it('стравы кот есць, стоячы на стальніцы', () => {
    const {game, world, bite} = start();
    const {x, y, z} = DISHES[0];
    expect(bite(cat(x + 0.1, z - 0.4, 0))).toBeUndefined();
    for (let i = 0; i < PORTIONS; i++) expect(bite(cat(x + 0.1, z - 0.3, 0, {height: y}))).toBe('з\'есці салату');
    expect(game.dishes.eaten).toBe(1);
    expect(world.annoy.mock.calls).toEqual([['dish', 'marusia']]);
  });
  it('мішура цягнецца следам за катом і застаецца там, дзе яе кінулі', () => {
    const {game, bite, run} = start();
    expect(bite(cat(0, 4.05, Math.PI))).toBe('узяць мішуру');
    expect(game.isMouthFull('marusia')).toBe(true);
    for (let i = 0; i < 240; i++) run([cat(-i * 0.005, 5.1, -Math.PI / 2)]);
    const middle = game.tinsel.nodes.reduce((sum, {x}) => sum + x / game.tinsel.nodes.length, 0);
    expect(middle).toBeLessThan(-0.5);
    expect(bite(cat(-1.2, 5.1, -Math.PI / 2))).toBe('кінуць мішуру');
    run([], 3);
    expect(game.tinsel.nodes.every(({y}) => y < 0.1)).toBe(true);
    // нітка не расцягнулася
    const long = game.tinsel.nodes.slice(1).reduce((sum, p, i) => sum + Math.hypot(p.x - game.tinsel.nodes[i].x, p.y - game.tinsel.nodes[i].y, p.z - game.tinsel.nodes[i].z), 0);
    expect(long).toBeLessThan(2.4);
  });
  it('зорку-лямпу лапа выключае і ўключае', () => {
    const {lamp, strike} = start();
    const by = cat(-2.4, 0.8, Math.PI, {height: 0.46});
    const labels = [strike(by), strike(by)];
    expect(labels).toEqual(['выключыць зорку', 'уключыць зорку']);
    expect(lamp.setOn.mock.calls).toEqual([[false], [true]]);
  });
  it('упрыгожванні дастаюцца лапай, да кожнага можна падысці', () => {
    const list = obstaclesOf(false, false).filter(({top}) => top === undefined || top > 0.14);
    for (const {name, at, radius, from} of createDecor().toys) {
      const away = {x: at.x - from!.x, z: at.z - from!.z};
      const height = name === 'папяровую сняжынку' ? 0.36 : 0;
      const stand = {x: at.x + away.x * 0.5, z: at.z + away.z * 0.5};
      const near = height ? {x: at.x, z: 0.55} : stand;
      expect(findPath(BEDS.marusia[0].entrances[0], near, 0.114, list, WALK_AREA)).not.toBeNull();
      const by = height ? {position: {x: at.x + 0.15, z: 0.2}, heading: Math.PI + 0.7, height} : {position: stand, heading: Math.atan2(-away.x, -away.z), height};
      expect(pickTargets(by, [{at, radius}]).left).not.toBeNull();
    }
  });
});
