import {Group} from 'three';
import type {Obstacle, Point} from '../../shared/collision';
import {BOWLS, LITTER_TOP, LITTERS} from '../apartment';
import type {CatName} from '../art-style';
import type {Bed} from '../cat-movement';
import type {Stage} from '../cat-view';
import type {Extra, Noise, Paw} from '../mischief';
import {fenceFor, findUser} from './fence';
import {createFloorMess, FLOOR_SPOTS} from './floor';
import {createBowls, createLitter, PORTIONS} from './props';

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
export type NeedPlace = Bed & {need: Need; view?: Stage};
type Kind = 'drink' | 'eat' | 'toilet';
const kindOf = (need: Need): Kind => (need === 'pee' || need === 'poo' ? 'toilet' : need);

const bowlPlace = ({x, z}: Point, name: string) => ({name, place: {x: x - 0.235, y: 0, z}, heading: Math.PI / 2, pose: 'eat' as const, view: {at: {x: x - 0.17, y: 0.2, z}, angle: 2.45, pitch: 0.42, distance: 1.05}});
const LITTER_PLACES = LITTERS.map(({minX, maxX, minZ, maxZ}, i) => {
  const [x, z] = [(minX + maxX) / 2, (minZ + maxZ) / 2];
  // у ваннай морда да дзвярэй, у гардэробнай — таксама
  return {name: 'у латку', place: {x, y: LITTER_TOP, z}, heading: i ? Math.PI / 2 : -Math.PI / 2, pose: 'squat' as const, view: {at: {x, y: 0.24, z}, angle: i ? -2.2 : 2.2, pitch: 0.45, distance: 1.15}};
});
const FLOOR_PLACES = FLOOR_SPOTS.map((at, i) => ({name: 'на падлозе', place: {...at, y: 0}, heading: i, pose: 'squat' as const}));
const PLACES = {eat: bowlPlace(BOWLS.food, 'каля міскі'), drink: bowlPlace(BOWLS.water, 'каля міскі')};

const WORDS: Record<Kind, {wants: string; goes: string; does: string; says: string}> = {
  drink: {wants: 'хоча піць: міска каля халадзільніка', goes: 'ідзе піць', does: 'п\'е ваду', says: 'Піць!'},
  eat: {wants: 'хоча есці: міска каля халадзільніка', goes: 'ідзе есці', does: 'есць', says: 'Есці!'},
  toilet: {wants: 'хоча ў туалет: латкі ў ваннай і гардэробнай', goes: 'ідзе ў туалет', does: 'у туалеце', says: 'Трэба ў латок!'},
};

/** Чым хазяйка можа заняцца: id пасля вяртаецца ў finish. */
export type Care = {id: string; at: Point; isCare: true; isUrgent?: boolean; isAsked?: boolean};

/** isBusy — кот з хазяйкай, б'ецца або гуляе: патрэба пачакае. isAwake — не спіць і не ідзе спаць. isThere — ужо стаў каля міскі ці ў латок, isComing — ідзе туды. */
export type NeedyCat = {name: CatName; position: Point; heading: number; height: number; isBusy: boolean; isAwake: boolean; isThere: boolean; isComing: boolean};
type State = {left: Record<Need, number>; wanted: Need | null; litter: number; /** Месца на падлозе, калі латкі поўныя. */ spot: number | null; /** Вольнага латка няма: у адным другі кот, а другі поўны. */ isWaiting: boolean; spent: number; wasAwake: boolean; status: string; tick: number; digs: number; /** Яго паслаў гулец: такі кот не чакае чаргі. */ isCalled: boolean; isGoing: boolean};

type World = {
  hit: (noise: Noise, force: number) => void;
  say: (name: CatName, words: string) => void;
  /** Кот зрабіў свае справы на падлозе. */
  onMess: (name: CatName) => void;
  /** Кот заграбае лапай пясок у гэтым месцы. */
  dig: (name: CatName, paw: Paw, at: Point & {y: number}) => void;
};

/** Час ад часу каты хочуць піць, есці і ў туалет. Гулец можа адвесці ката сам, інакш той пойдзе без яго. */
export const createNeeds = ({hit, say, dig, onMess}: World) => {
  const object = new Group();
  const litters = [createLitter(LITTERS[0], -1, '#6f8fa6'), createLitter(LITTERS[1], 1, '#a06f7c')];
  const bowls = createBowls();
  const floor = createFloorMess();
  object.add(bowls.object, floor.object, ...litters.map((litter) => litter.object));
  const portions = {eat: PORTIONS, drink: PORTIONS};
  const pour = (need: 'eat' | 'drink', left: number) => {
    portions[need] = left;
    bowls.show(need, left);
  };
  /** Міска пустая: кот чакае, пакуль яе напоўняць. */
  const isEmpty = (need: Need) => (need === 'eat' || need === 'drink') && portions[need] === 0;
  const isOverfull = () => litters.every(({isFull}) => isFull);
  const create = (name: CatName): State => ({left: {...FIRST[name]}, wanted: null, litter: name === 'marusia' ? 0 : 1, spot: null, isWaiting: false, spent: 0, wasAwake: false, status: '', tick: 0, digs: 0, isCalled: false, isGoing: false});
  const states: Record<CatName, State> = {marusia: create('marusia'), timka: create('timka')};
  const called = new Set<CatName>();
  let cats: readonly NeedyCat[] = [];
  /** Чыя чарга: каты ходзяць да місак і латкоў па адным. */
  let turn: CatName | null = null;
  /** Хто зараз стаіць у кожным латку, нават калі проста зайшоў, або вось-вось туды ступіць. */
  let users: (CatName | null)[] = LITTERS.map(() => null);
  let rest = 0;
  /** Што хазяйку папрасілі прыбраць, не чакаючы поўнага латка. */
  const asked = new Set<string>();

  const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
  const want = ({name, position}: NeedyCat, need: Need) => {
    const state = states[name];
    Object.assign(state, {wanted: need, isWaiting: false, spent: 0, digs: 0, tick: 0});
    if (kindOf(need) === 'toilet') pickLitter(name, position);
  };
  const friendOf = (name: CatName): CatName => (name === 'marusia' ? 'timka' : 'marusia');
  /** Другі кот хоча ў туалет і выбраў гэты латок. */
  const isPicked = (friend: State, i: number) => friend.wanted !== null && kindOf(friend.wanted) === 'toilet' && friend.spot === null && !friend.isWaiting && friend.litter === i;
  /** У гэтым латку другі кот, або ён ужо туды ідзе. */
  const isClaimed = (name: CatName, i: number) => {
    const friend = states[friendOf(name)];
    return users[i] === friendOf(name) || (isPicked(friend, i) && (friend.isGoing || friend.isCalled));
  };
  const isFree = (name: CatName, i: number) => !litters[i].isFull && !isClaimed(name, i);
  /** Бліжэйшы няпоўны латок, у якім няма другога ката. Калі поўныя абодва — чыстае месца на падлозе. */
  const pickLitter = (name: CatName, position: Point) => {
    const state = states[name];
    const friend = states[friendOf(name)];
    const isTaken = friend.wanted !== null && kindOf(friend.wanted) === 'toilet';
    const nearest = (places: readonly {place: Point}[], isOk: (i: number) => boolean) => places.map((_, i) => i).filter(isOk).sort((a, b) => distance(position, places[a].place) - distance(position, places[b].place))[0];
    const {dirty} = floor;
    state.spot = isOverfull() ? nearest(FLOOR_PLACES, (i) => !dirty.includes(i) && !(isTaken && friend.spot === i)) ?? nearest(FLOOR_PLACES, (i) => friend.spot !== i) : null;
    const free = state.spot === null ? nearest(LITTER_PLACES, (i) => isFree(name, i) && !isPicked(friend, i)) ?? nearest(LITTER_PLACES, (i) => isFree(name, i)) : undefined;
    state.isWaiting = state.spot === null && free === undefined;
    if (free !== undefined) state.litter = free;
  };
  const placeOf = (name: CatName): NeedPlace | null => {
    const {wanted, litter, spot, isWaiting} = states[name];
    if (!wanted || isWaiting || isEmpty(wanted) || (turn !== name && !states[name].isCalled)) return null;
    const place = wanted === 'eat' || wanted === 'drink' ? PLACES[wanted] : spot === null ? LITTER_PLACES[litter] : FLOOR_PLACES[spot];
    return {...place, entrances: [place.place], isInvite: true, patience: PATIENCE, need: wanted};
  };

  /** Першы той, хто ўжо ідзе, потым той, хто спіць. Кот, якім гуляюць, чаргу не займае. */
  const rank = ({isComing, isThere, isAwake, isBusy}: NeedyCat) => (isComing || isThere ? 0 : isBusy ? 3 : isAwake ? 2 : 1);
  const passTurn = (dt: number) => {
    rest = Math.max(0, rest - dt);
    const [first] = cats.filter(({name}) => states[name].wanted && !states[name].isWaiting && !isEmpty(states[name].wanted!)).sort((a, b) => rank(a) - rank(b) || Number(b.name === turn) - Number(a.name === turn));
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
      dig(name, state.digs ? 'left' : 'right', {x: position.x + Math.sin(heading) * 0.24, y: state.spot === null ? LITTER_TOP : 0.01, z: position.z + Math.cos(heading) * 0.24});
      hit('scratch', 1);
      state.digs++;
    }
  };

  /** Кот усё зрабіў: у місцы стала менш, а латок ці падлога бруднейшыя. Вяртае, дзе засталася купа. */
  const use = ({name, heading}: NeedyCat, need: Need): string | null => {
    const {litter, spot} = states[name];
    if (need === 'eat' || need === 'drink') {
      pour(need, Math.max(0, portions[need] - 1));
      return null;
    }
    const isPoo = need === 'poo';
    if (spot === null) litters[litter].soil(isPoo);
    else {
      floor.soil(spot, isPoo, heading);
      onMess(name);
    }
    return !isPoo ? null : spot === null ? `litter:${litter}` : `floor:${spot}`;
  };
  const wishOf = (need: Need, isWaiting: boolean) => {
    if (isWaiting) return 'хоча ў туалет, а латок заняты';
    if (isEmpty(need)) return need === 'eat' ? 'хоча есці, а міска пустая' : 'хоча піць, а міска пустая';
    if (kindOf(need) !== 'toilet' || litters.every(({isFull}) => !isFull)) return WORDS[kindOf(need)].wants;
    return isOverfull() ? 'хоча ў туалет, а латкі поўныя' : `хоча ў туалет: чысты латок ${litters[0].isFull ? 'у гардэробнай' : 'у ваннай'}`;
  };
  const isNearAny = (at: Point) => cats.some(({isThere, position}) => isThere && distance(position, at) < 0.45);

  return {
    object,
    placeOf,
    /** Што трэба зрабіць хазяйцы, самае важнае першым. */
    get jobs(): Care[] {
      const all: Care[] = [
        ...floor.dirty.map((i) => ({id: `floor:${i}`, at: FLOOR_SPOTS[i], isCare: true as const, isUrgent: true})),
        ...([['eat', 'food'], ['drink', 'water']] as const).filter(([need]) => portions[need] <= 1).sort(([a], [b]) => portions[a] - portions[b]).map(([, id]) => ({id, at: BOWLS[id], isCare: true as const})),
        ...LITTER_PLACES.map(({place}, i) => ({id: `litter:${i}`, at: place, isCare: true as const})).filter(({id}, i) => (litters[i].isFull || asked.has(id)) && users[i] === null),
      ].map((care) => (asked.has(care.id) ? {...care, isUrgent: true, isAsked: true} : care));
      // пакуль там кот, яна пачакае
      return all.filter(({at}) => !isNearAny(at)).sort((a, b) => Number(b.isAsked ?? false) - Number(a.isAsked ?? false));
    },
    /** Латок, у якім другі кот: зайсці туды нельга. */
    fencesFor: (name: CatName, position: Point): Obstacle[] => users.flatMap((user, i) => (user === friendOf(name) ? [fenceFor(i, position)] : [])),
    /** Ці бруднае гэтае месца: id такі ж, як у спраў хазяйкі. */
    isSoiled: (id: string) => {
      const [kind, index] = id.split(':');
      return kind === 'litter' ? !litters[Number(index)].isClean : floor.dirty.includes(Number(index));
    },
    /** Кот папрасіў прыбраць тут адразу. */
    ask: (id: string) => {
      asked.add(id);
    },
    /** Хазяйка зрабіла гэтую справу. */
    finish: (id: string) => {
      asked.delete(id);
      const [kind, index] = id.split(':');
      if (kind === 'food') pour('eat', PORTIONS);
      else if (kind === 'water') pour('drink', PORTIONS);
      else if (kind === 'litter') litters[Number(index)].clean();
      else if (kind === 'floor') floor.clean(Number(index));
    },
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
        teeth: ([['eat', BOWLS.food, 'паесці'], ['drink', BOWLS.water, 'папіць вады']] as const).filter(([need, at]) => isNear(at) && !isEmpty(need)).sort(([, a], [, b]) => distance(a, cat.position) - distance(b, cat.position))
          .map(([need, at, label]) => ({at: {...at, y: 0.13}, radius: BOWLS.radius, label, act: go(need)})),
        // калі поўныя абодва, кот пойдзе некуды побач
        paw: LITTER_PLACES.filter(({place}, i) => isNear(place) && users[i] !== friendOf(name) && (isOverfull() || (!litters[i].isFull && litters.some((_, k) => isFree(name, k))))).map(({place}) => ({at: {...place, y: LITTER_TOP}, radius: 0.16, label: isOverfull() ? 'латок поўны: зрабіць на падлозе' : 'схадзіць у туалет', act: go(left.poo < left.pee ? 'poo' : 'pee')})),
      };
    },
    /** Вяртае катоў, якія ўсё зрабілі: wasAwake — застаецца стаяць, інакш ідзе спаць; poo — дзе засталася купа. */
    step: (dt: number, seen: readonly NeedyCat[]) => {
      cats = seen;
      users = users.map((before, i) => findUser(i, cats.map((cat) => ({...cat, coming: cat.isComing && isPicked(states[cat.name], i) ? i : null})), before));
      const done: {name: CatName; wasAwake: boolean; poo: string | null}[] = [];
      for (const cat of cats) {
        const state = states[cat.name];
        for (const need of NEEDS) state.left[need] -= dt;
        // міска пустая — тым часам зробіць нешта іншае
        if ((!state.wanted || isEmpty(state.wanted)) && !cat.isBusy && !cat.isThere) {
          const [next] = NEEDS.filter((need) => state.left[need] <= 0).sort((a, b) => Number(isEmpty(a)) - Number(isEmpty(b)) || state.left[a] - state.left[b]);
          if (next && next !== state.wanted) {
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
        // пакуль кот чакаў, латкі маглі напоўніцца ці стаць чыстымі, а пакуль ішоў, туды мог зайсці другі
        if (kindOf(state.wanted) === 'toilet' && (!isGoing || (cat.isComing && state.spot === null && users[state.litter] === friendOf(cat.name)))) pickLitter(cat.name, cat.position);
        // гулец сам адвёў ката: далей ён зноў чакае чаргі
        if (state.isGoing && !isGoing) state.isCalled = false;
        state.isGoing = isGoing;
        state.status = cat.isThere ? words.does : cat.isComing ? words.goes : cat.isBusy ? '' : wishOf(state.wanted, state.isWaiting);
        if (!cat.isThere && !cat.isComing) state.wasAwake = cat.isAwake;
        if (!cat.isThere) continue;
        serve(cat, dt);
        if (state.spent < TAKES[state.wanted]) continue;
        const poo = use(cat, state.wanted);
        state.left[state.wanted] = EVERY[state.wanted];
        Object.assign(state, {wanted: null, spent: 0, status: '', isWaiting: false, isCalled: false, isGoing: false});
        rest = PAUSE;
        done.push({name: cat.name, wasAwake: state.wasAwake, poo});
      }
      passTurn(dt);
      return done;
    },
    tidy: () => {
      asked.clear();
      litters.forEach((litter) => litter.clean());
      floor.clear();
      pour('eat', PORTIONS);
      pour('drink', PORTIONS);
    },
  };
};
