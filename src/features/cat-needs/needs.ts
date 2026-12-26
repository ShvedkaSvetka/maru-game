import {Group} from 'three';
import type {Point} from '../../shared/collision';
import {BOWLS, LITTER_TOP, LITTERS} from '../apartment';
import type {CatName} from '../art-style';
import type {Bed} from '../cat-movement';
import type {Stage} from '../cat-view';
import type {Extra, Noise, Paw} from '../mischief';
import {createBowls, createLitter} from './props';

export type Need = 'drink' | 'eat' | 'pee' | 'poo';
const NEEDS: readonly Need[] = ['drink', 'eat', 'pee', 'poo'];
/** Праз колькі секунд кату зноў захочацца. */
export const EVERY: Record<Need, number> = {drink: 170, eat: 210, pee: 190, poo: 340};
/** Колькі секунд гэта займае. */
export const TAKES: Record<Need, number> = {drink: 5, eat: 7, pee: 4.5, poo: 7};
/** Калі захочацца першы раз пасля пачатку гульні. */
const FIRST: Record<CatName, Record<Need, number>> = {
  marusia: {drink: 60, pee: 125, eat: 175, poo: 250},
  timka: {pee: 30, eat: 85, drink: 140, poo: 215},
};
/** Столькі секунд кот, якога пакінуў гулец, чакае, перш чым пайсці самому. */
const PATIENCE = 20;
/** Пасля аднаго ката другі ідзе не адразу, а праз столькі секунд. */
export const PAUSE = 15;
/** За столькі секунд да канца кот пачынае заграбаць. */
const DIG_TIME = 1.7;

/** Месца, дзе кот есць, п'е ці робіць свае справы. */
export type NeedPlace = Bed & {need: Need; view: Stage};
type Kind = 'drink' | 'eat' | 'toilet';
const kindOf = (need: Need): Kind => (need === 'pee' || need === 'poo' ? 'toilet' : need);

const bowlPlace = ({x, z}: Point, name: string) => ({name, place: {x: x - 0.235, y: 0, z}, heading: Math.PI / 2, pose: 'eat' as const, view: {at: {x: x - 0.17, y: 0.2, z}, angle: 2.45, pitch: 0.42, distance: 1.05}});
const LITTER_PLACES = LITTERS.map(({minX, maxX, minZ, maxZ}, i) => {
  const [x, z] = [(minX + maxX) / 2, (minZ + maxZ) / 2];
  // у ваннай морда да дзвярэй, у гардэробнай — таксама
  return {name: 'у латку', place: {x, y: LITTER_TOP, z}, heading: i ? Math.PI / 2 : -Math.PI / 2, pose: 'squat' as const, view: {at: {x, y: 0.24, z}, angle: i ? -2.2 : 2.2, pitch: 0.45, distance: 1.15}};
});
const PLACES = {eat: bowlPlace(BOWLS.food, 'каля міскі'), drink: bowlPlace(BOWLS.water, 'каля міскі')};

const WORDS: Record<Kind, {wants: string; goes: string; does: string; says: string}> = {
  drink: {wants: 'хоча піць: міска каля халадзільніка', goes: 'ідзе піць', does: 'п\'е ваду', says: 'Піць!'},
  eat: {wants: 'хоча есці: міска каля халадзільніка', goes: 'ідзе есці', does: 'есць', says: 'Есці!'},
  toilet: {wants: 'хоча ў туалет: латкі ў ваннай і гардэробнай', goes: 'ідзе ў туалет', does: 'у туалеце', says: 'Трэба ў латок!'},
};

/** isBusy — кот з хазяйкай, б'ецца або гуляе: патрэба пачакае. isAwake — не спіць і не ідзе спаць. isThere — ужо стаў каля міскі ці ў латок, isComing — ідзе туды. */
export type NeedyCat = {name: CatName; position: Point; heading: number; height: number; isBusy: boolean; isAwake: boolean; isThere: boolean; isComing: boolean};
type State = {left: Record<Need, number>; wanted: Need | null; litter: number; spent: number; wasAwake: boolean; status: string; tick: number; digs: number; /** Яго паслаў гулец: такі кот не чакае чаргі. */ isCalled: boolean; isGoing: boolean};

type World = {
  hit: (noise: Noise, force: number) => void;
  say: (name: CatName, words: string) => void;
  /** Кот заграбае лапай пясок у гэтым месцы. */
  dig: (name: CatName, paw: Paw, at: Point & {y: number}) => void;
};

/** Час ад часу каты хочуць піць, есці і ў туалет. Гулец можа адвесці ката сам, інакш той пойдзе без яго. */
export const createNeeds = ({hit, say, dig}: World) => {
  const object = new Group();
  const litters = [createLitter(LITTERS[0], -1, '#6f8fa6'), createLitter(LITTERS[1], 1, '#a06f7c')];
  object.add(createBowls(), ...litters.map((litter) => litter.object));
  const create = (name: CatName): State => ({left: {...FIRST[name]}, wanted: null, litter: name === 'marusia' ? 0 : 1, spent: 0, wasAwake: false, status: '', tick: 0, digs: 0, isCalled: false, isGoing: false});
  const states: Record<CatName, State> = {marusia: create('marusia'), timka: create('timka')};
  const called = new Set<CatName>();
  let cats: readonly NeedyCat[] = [];
  /** Чыя чарга: каты ходзяць да місак і латкоў па адным. */
  let turn: CatName | null = null;
  let rest = 0;

  const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
  const want = ({name, position}: NeedyCat, need: Need) => {
    const state = states[name];
    Object.assign(state, {wanted: need, spent: 0, digs: 0, tick: 0});
    if (kindOf(need) !== 'toilet') return;
    // бліжэйшы латок, у якім не сядзіць другі кот
    const friend = states[name === 'marusia' ? 'timka' : 'marusia'];
    const taken = friend.wanted && kindOf(friend.wanted) === 'toilet' ? friend.litter : -1;
    [state.litter] = [0, 1].filter((i) => i !== taken).sort((a, b) => distance(position, LITTER_PLACES[a].place) - distance(position, LITTER_PLACES[b].place));
  };
  const placeOf = (name: CatName): NeedPlace | null => {
    const {wanted, litter} = states[name];
    if (!wanted || (turn !== name && !states[name].isCalled)) return null;
    const place = wanted === 'eat' || wanted === 'drink' ? PLACES[wanted] : LITTER_PLACES[litter];
    return {...place, entrances: [place.place], isInvite: true, patience: PATIENCE, need: wanted};
  };

  /** Першы той, хто ўжо ідзе, потым той, хто спіць. Кот, якім гуляюць, чаргу не займае. */
  const rank = ({isComing, isThere, isAwake, isBusy}: NeedyCat) => (isComing || isThere ? 0 : isBusy ? 3 : isAwake ? 2 : 1);
  const passTurn = (dt: number) => {
    rest = Math.max(0, rest - dt);
    const [first] = cats.filter(({name}) => states[name].wanted).sort((a, b) => rank(a) - rank(b) || Number(b.name === turn) - Number(a.name === turn));
    turn = first && (rest === 0 || rank(first) === 0) ? first.name : null;
  };

  const serve = (cat: NeedyCat, dt: number) => {
    const state = states[cat.name];
    const need = state.wanted!;
    state.spent += dt;
    state.tick -= dt;
    if (kindOf(need) !== 'toilet') {
      if (state.tick <= 0) {
        state.tick = need === 'eat' ? 0.55 : 0.42;
        hit(need === 'eat' ? 'crunch' : 'lap', 1);
      }
      return;
    }
    if (state.spent > TAKES[need] - DIG_TIME + state.digs * 0.75 && state.digs < 2) {
      const {position, heading, name} = cat;
      dig(name, state.digs ? 'left' : 'right', {x: position.x + Math.sin(heading) * 0.24, y: LITTER_TOP, z: position.z + Math.cos(heading) * 0.24});
      hit('scratch', 1);
      state.digs++;
    }
  };

  return {
    object,
    placeOf,
    /** Што кот робіць ці хоча, для падказкі ўверсе. */
    statusOf: (name: CatName) => states[name].status,
    /** Кот паеў не са сваёй міскі. */
    feed: (name: CatName) => {
      const state = states[name];
      state.left.eat = EVERY.eat;
      if (state.wanted === 'eat') state.wanted = null;
    },
    /** Каго гулец толькі што паслаў да міскі ці ў латок. */
    takeCalls: () => {
      const names = [...called];
      called.clear();
      return names;
    },
    /** Што можна зрабіць побач: зубамі — есці і піць, лапай — зайсці ў латок. */
    offersOf: (name: CatName): {paw: Extra[]; teeth: Extra[]} => {
      const cat = cats.find((other) => other.name === name);
      if (!cat || cat.height > 0.1) return {paw: [], teeth: []};
      const go = (need: Need) => () => {
        want(cat, need);
        states[name].isCalled = true;
        called.add(name);
        return null;
      };
      const isNear = (at: Point) => distance(at, cat.position) < 0.6 && !cats.some((other) => other !== cat && other.isThere && distance(other.position, at) < 0.4);
      const {left} = states[name];
      return {
        teeth: ([['eat', BOWLS.food, 'паесці'], ['drink', BOWLS.water, 'папіць вады']] as const).filter(([, at]) => isNear(at)).sort(([, a], [, b]) => distance(a, cat.position) - distance(b, cat.position))
          .map(([need, at, label]) => ({at: {...at, y: 0.13}, radius: BOWLS.radius, label, act: go(need)})),
        paw: LITTER_PLACES.filter(({place}) => isNear(place)).map(({place}) => ({at: {...place, y: LITTER_TOP}, radius: 0.16, label: 'схадзіць у туалет', act: go(left.poo < left.pee ? 'poo' : 'pee')})),
      };
    },
    /** Вяртае катоў, якія ўсё зрабілі: wasAwake — застаецца стаяць, інакш ідзе спаць. */
    step: (dt: number, seen: readonly NeedyCat[]) => {
      cats = seen;
      const done: {name: CatName; wasAwake: boolean}[] = [];
      for (const cat of cats) {
        const state = states[cat.name];
        for (const need of NEEDS) state.left[need] -= dt;
        if (!state.wanted && !cat.isBusy) {
          const [next] = NEEDS.filter((need) => state.left[need] <= 0).sort((a, b) => state.left[a] - state.left[b]);
          if (next) {
            want(cat, next);
            if (cat.isAwake) say(cat.name, WORDS[kindOf(next)].says);
          }
        }
        if (!state.wanted) {
          state.status = '';
          continue;
        }
        const words = WORDS[kindOf(state.wanted)];
        const isGoing = cat.isComing || cat.isThere;
        // гулец сам адвёў ката: далей ён зноў чакае чаргі
        if (state.isGoing && !isGoing) state.isCalled = false;
        state.isGoing = isGoing;
        state.status = cat.isThere ? words.does : cat.isComing ? words.goes : cat.isBusy ? '' : words.wants;
        if (!cat.isThere && !cat.isComing) state.wasAwake = cat.isAwake;
        if (!cat.isThere) continue;
        serve(cat, dt);
        if (state.spent < TAKES[state.wanted]) continue;
        if (kindOf(state.wanted) === 'toilet') litters[state.litter].soil(state.wanted === 'poo');
        state.left[state.wanted] = EVERY[state.wanted];
        Object.assign(state, {wanted: null, spent: 0, status: '', isCalled: false, isGoing: false});
        rest = PAUSE;
        done.push({name: cat.name, wasAwake: state.wasAwake});
      }
      passTurn(dt);
      return done;
    },
    tidy: () => litters.forEach((litter) => litter.clean()),
  };
};
