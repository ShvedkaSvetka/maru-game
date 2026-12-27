import {Group} from 'three';
import {isWalledOff} from '../../shared/collision';
import type {Obstacle} from '../../shared/collision';
import {GIFTS, OBSTACLES, THING_OBSTACLES} from '../apartment';
import type {Lamp} from '../apartment';
import type {CatName} from '../art-style';
import type {Extra, Prankster} from '../mischief';
import {createBits} from './bits';
import {createCalendar} from './calendar';
import {createCrackers} from './crackers';
import {createDishes} from './dishes';
import {createGifts, createToy} from './gifts';
import {createSnowGlobe} from './snow-globe';
import {createSnowman} from './snowman';
import {createTinsel} from './tinsel';
import {createTrain} from './train';
import type {Spot, World} from './types';

const WALLS = OBSTACLES.filter(({kind, top}) => kind === 'box' && top === undefined);
const [BIG] = GIFTS;
const isBigGift = (o: Obstacle) => o.kind === 'box' && o.top === BIG.height && o.minX === BIG.x - BIG.width / 2;
/** На такой вышыні кот стаіць у раскрытай скрынцы. */
const BOX_FLOOR = 0.012;

/** Усё навагодняе, што можна раздзерці, пусціць, бахнуць, з'есці ці пацягнуць. */
export const createNewYear = ({lamps, isMouthFull, ...rest}: Omit<World, 'random'> & {random?: () => number; lamps: readonly Lamp[]; /** Зубы занятыя нечым іншым. */ isMouthFull: (name: CatName) => boolean}) => {
  const world: World = {random: Math.random, ...rest};
  const object = new Group();
  const bits = createBits(THING_OBSTACLES);
  const gifts = createGifts(world, bits);
  const train = createTrain(world);
  const globe = createSnowGlobe(world);
  const calendar = createCalendar(world);
  const snowman = createSnowman(world, bits);
  const crackers = createCrackers(world, bits);
  const dishes = createDishes(world);
  const tinsel = createTinsel(world, OBSTACLES);
  for (const part of [bits, gifts, train, globe, calendar, snowman, crackers, dishes, tinsel]) object.add(part.object);
  let visitors: readonly Prankster[] = [];
  const dark = new Set<string>();
  /** Навіна вісіць некалькі секунд. */
  let news = {text: '', left: 0};
  // спісы перашкод сталыя: ад іх лічыцца сетка шляхоў
  const opened = new WeakMap<readonly Obstacle[], readonly Obstacle[]>();

  const switches = (): Extra[] => lamps.map(({name, at, radius, setOn}) => ({at, radius, label: `${dark.has(name) ? 'уключыць' : 'выключыць'} ${name}`, act: () => {
    const isOn = dark.has(name);
    if (isOn) dark.delete(name);
    else dark.add(name);
    setOn(isOn);
    world.hit('type', 3);
    return at;
  }}));
  /** Паміж катом і рэччу няма сцяны, і яна блізка. */
  const isAtHand = (cat: Prankster) => ({at}: Extra) => Math.hypot(at.x - cat.position.x, at.z - cat.position.z) < 0.9 && !isWalledOff(cat.position, at, WALLS);
  return {
    object,
    gifts,
    train,
    crackers,
    calendar,
    dishes,
    tinsel,
    bits,
    /** Каты ходзяць праз раскрытую скрынку, а не вакол яе. */
    withOpenBox: (list: readonly Obstacle[]): readonly Obstacle[] => {
      if (!gifts.isBoxOpen) return list;
      const known = opened.get(list) ?? list.map((o) => (isBigGift(o) ? {...o, top: BOX_FLOOR} : o));
      opened.set(list, known);
      return known;
    },
    get blocks(): readonly Obstacle[] {
      return snowman.blocks;
    },
    offersOf: (name: CatName): {paw: Extra[]; teeth: Extra[]} => {
      const cat = visitors.find((visitor) => visitor.name === name);
      if (!cat) return {paw: [], teeth: []};
      const paw = [...gifts.offers(cat), ...train.offers(cat), ...globe.offers(), ...calendar.offers(cat), ...snowman.offers(cat), ...crackers.offers(cat)].filter(isAtHand(cat));
      // лямпы стаяць на тумбе ў цвёрдых блоках, іх праз сцяну не дастаць і так
      return {paw: [...paw, ...switches().filter(({at}) => Math.hypot(at.x - cat.position.x, at.z - cat.position.z) < 0.9 && cat.position.x > -2.7)], teeth: [...tinsel.teeth(cat, isMouthFull(name)), ...dishes.teeth(cat).filter(isAtHand(cat))]};
    },
    /** Навагоднія шкоды, якія кот робіць сам, без гульца. */
    pranksFor: (cat: Prankster): {paw: Extra[]; teeth: Extra[]} => ({paw: [...gifts.offers(cat), ...calendar.offers(cat), ...crackers.offers(cat)].filter(isAtHand(cat)), teeth: dishes.teeth(cat).filter(isAtHand(cat))}),
    isMouthFull: (name: CatName) => tinsel.holder === name,
    release: tinsel.release,
    /** Выпадковая цацка: з пасылкі. */
    addToy: (at: Spot, push: Spot) => world.addToy({...createToy(world.random), ...at}, push),
    /** Дзед Мароз паклаў новыя падарункі. */
    refill: () => {
      gifts.refill();
      news = {text: 'Пад ёлкай новыя падарункі', left: 12};
    },
    get news() {
      return news.left > 0 ? news.text : train.state === 'tipped' ? 'Цягнік ляжыць: пастаўце яго лапай' : '';
    },
    get done() {
      return {gifts: `${gifts.opened} з ${gifts.total}`, crackers: `${crackers.used} з ${crackers.total}`, dishes: `${dishes.eaten} з ${dishes.total}`, sweets: `${calendar.opened} з ${calendar.total}`};
    },
    step: (dt: number, cats: readonly Prankster[], mouths?: Record<CatName, Spot>) => {
      visitors = cats;
      news.left = Math.max(0, news.left - dt);
      gifts.step(dt, cats);
      train.step(dt, cats);
      globe.step(dt);
      calendar.step(dt);
      snowman.step(dt);
      crackers.step(dt);
      tinsel.step(dt, cats, mouths);
      bits.step(dt);
    },
    /** Канфеці і шматкі на падлозе. */
    get litter() {
      return bits.fallen;
    },
    sweep: bits.sweep,
    tidy: () => {
      gifts.refill();
      for (const part of [train, calendar, snowman, crackers, dishes, tinsel]) part.tidy();
      bits.clear();
      for (const {name, setOn} of lamps) if (dark.delete(name)) setOn(true);
    },
  };
};
