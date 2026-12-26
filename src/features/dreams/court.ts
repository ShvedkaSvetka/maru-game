import {angleTo} from '../../shared/angle';
import {pushOut} from '../../shared/collision';
import type {Obstacle, Point} from '../../shared/collision';
import type {CatName} from '../art-style';
import {CAT, moveRunner} from './runner';
import type {Runner} from './runner';
import {ALONE, clamp, isPlayed, NAMES} from './types';
import type {Event, Wishes} from './types';

/** Двор Вавеля, па якім бегаюць каты. */
export const COURT = {minX: -4.6, maxX: 4.6, minZ: -4.1, maxZ: 2.6} as const;
/** Пячора цмока: скала і месца перад уваходам. */
export const DEN = {x: -4.4, z: -4.2, radius: 1.25, door: {x: -3.35, z: -3.15}} as const;
export const WELL = {x: 2.5, z: -2, radius: 0.46} as const;
export const CART = {x: 3.8, z: 0.9, radius: 0.5} as const;
export const FIR = {x: -3.9, z: 1.1, radius: 0.34} as const;
const ROCK: Obstacle = {kind: 'circle', x: DEN.x, z: DEN.z, radius: DEN.radius};
const THINGS: readonly Obstacle[] = [WELL, CART, FIR].map(({x, z, radius}) => ({kind: 'circle', x, z, radius}));
export const SOLID: readonly Obstacle[] = [ROCK, ...THINGS];
/** Сыр і абаранкі: да іх бягуць мышкі. */
export const SNACKS = [{x: -1.4, z: -2.5}, {x: 0.7, z: -0.7}, {x: -2.1, z: 0.6}, {x: 2.5, z: 1.4}, {x: 1.1, z: -3.2}] as const;
/** Норы ў мурах; turn — куды нара глядзіць. */
export const HOLES = [
  {x: -1.9, z: -4.4, turn: 0}, {x: 0.4, z: -4.4, turn: 0}, {x: 3.3, z: -4.4, turn: 0},
  {x: 4.9, z: -1.2, turn: -Math.PI / 2}, {x: 4.9, z: 2, turn: -Math.PI / 2}, {x: -4.9, z: -1, turn: Math.PI / 2}, {x: -4.9, z: 2.1, turn: Math.PI / 2},
] as const;

/** Лапа дастае на PAW, у скачку кот прыціскае мышку з GRIP. */
export const PAW = 0.55;
const GRIP = 0.4;
const PAW_PAUSE = 0.35;
/** reach — як блізка трэба пашыпець, last — колькі кот выгінаецца, pause — калі можна зноў. */
export const HISS = {reach: 2.3, last: 0.7, pause: 1.1} as const;
/** Колькі секунд кот чхае ад дыму. */
export const SNEEZE = 1.1;
const MOUSE = {walk: 1.05, run: 2.1, tired: 1.45, wind: 1.1, radius: 0.08, dazed: 1.2} as const;
/** Адкуль мышка чуе небяспеку. */
const EARS = {run: 1.3, sneak: 0.55, dragon: 1.5, hiss: 1.5} as const;
/** Колькі мышак вылазіць, калі цмока няма і калі ён побач. */
const CROWD = {calm: 7, dragon: 3} as const;
/** first і den — праз колькі секунд выходзіць, breath — колькі набірае паветра, flee — колькі бегае ад катоў. */
export const DRAGON = {radius: 0.42, walk: 0.85, run: 2.2, first: 5, den: 9, near: 1.35, breath: 1, blow: 0.6, reach: 1.9, calm: 4, shock: 0.45, flee: 4.5} as const;

export type Hunter = Runner & {name: CatName; idle: number; caught: number; /** Колькі засталося да наступнага шыпення. */ hiss: number; sneeze: number};
/** out — бяжыць да сыру, eat — грызе, run — уцякае ў нару, caught — злоўленая. */
export type Mouse = {id: number; at: Point; heading: number; speed: number; state: 'out' | 'eat' | 'run' | 'caught'; time: number; snack: number; hole: number};
/** walk — ходзіць, puff — набірае паветра і дзьме, shock — падскочыў, flee — уцякае ад катоў, home — бяжыць у пячору. */
export type Dragon = {at: Point; heading: number; speed: number; state: 'den' | 'walk' | 'puff' | 'shock' | 'flee' | 'home'; time: number; /** Колькі яшчэ не чапае катоў. */ calm: number; snack: number};
export type Court = {hunters: Hunter[]; mice: Mouse[]; dragon: Dragon; caught: number; scares: number; next: number; wait: number; events: Event[]};

export const createCourt = (): Court => ({
  hunters: NAMES.map((name, i): Hunter => ({name, at: {x: i ? 0.7 : -0.7, z: 1.7}, y: 0, vy: 0, heading: Math.PI, speed: 0, rest: 0, idle: 0, caught: 0, hiss: 0, sneeze: 0})),
  mice: [], dragon: {at: {x: DEN.x, z: DEN.z}, heading: Math.PI / 4, speed: 0, state: 'den', time: DRAGON.den - DRAGON.first, calm: 0, snack: 0},
  caught: 0, scares: 0, next: 0, wait: 0.2, events: [],
});
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const nearest = <T extends {at: Point}>(items: readonly T[], at: Point) => items.reduce<T | null>((best, item) => (!best || distance(item.at, at) < distance(best.at, at) ? item : best), null);
export const nearestMouse = ({mice}: Court, {at}: Hunter) => nearest(mice.filter(({state}) => state !== 'caught'), at);
export const isOut = ({state}: Dragon) => state !== 'den';
/** Ці спалохаецца цмок, калі пашыпець зараз. */
export const canScare = ({dragon}: Court, {at}: Hunter) => (dragon.state === 'walk' || dragon.state === 'puff') && distance(dragon.at, at) < HISS.reach;

const settle = (p: Point, radius: number, solid = SOLID): Point =>
  solid.reduce((at, o) => pushOut(at, radius, o), {x: clamp(p.x, COURT.minX, COURT.maxX), z: clamp(p.z, COURT.minZ, COURT.maxZ)});
/** Нара, да якой мышка паспее раней за ката. */
const pickHole = ({at}: Mouse, danger: Point) =>
  HOLES.reduce((best, hole, i) => {
    const cost = (h: Point) => distance(h, at) - Math.min(2.5, distance(h, danger)) * 0.9;
    return cost(hole) < cost(HOLES[best]) ? i : best;
  }, 0);
const flee = (court: Court, mouse: Mouse, danger: Point, by: CatName) => {
  Object.assign(mouse, {state: 'run', time: 0, hole: pickHole(mouse, danger)});
  court.events.push({kind: 'scared', by, at: {x: mouse.at.x, y: 0.1, z: mouse.at.z}});
};
const seize = (court: Court, hunter: Hunter, mouse: Mouse) => {
  Object.assign(mouse, {state: 'caught', time: 0, speed: 0});
  hunter.caught++;
  court.caught++;
  court.events.push({kind: 'caught', by: hunter.name, at: {x: mouse.at.x, y: 0.15, z: mouse.at.z}});
};
const hissAt = (court: Court, hunter: Hunter) => {
  const {dragon} = court;
  hunter.hiss = HISS.pause;
  court.events.push({kind: 'hiss', by: hunter.name, at: {...hunter.at, y: 0.2}});
  for (const mouse of court.mice) if ((mouse.state === 'out' || mouse.state === 'eat') && distance(mouse.at, hunter.at) < EARS.hiss) flee(court, mouse, hunter.at, hunter.name);
  if (isOut(dragon) && distance(dragon.at, hunter.at) < HISS.reach) hunter.heading = Math.atan2(dragon.at.x - hunter.at.x, dragon.at.z - hunter.at.z);
  if (!canScare(court, hunter)) return;
  Object.assign(dragon, {state: 'shock', time: 0, speed: 0});
  court.scares++;
  // цмок пабег, і мышкі адразу вылазяць
  court.wait = 0.6;
  court.events.push({kind: 'fright', by: hunter.name, at: {...dragon.at, y: 1.2}});
};

const stepHunter = (court: Court, hunter: Hunter, wishes: Wishes, dt: number) => {
  const wish = wishes[hunter.name];
  const {dragon} = court;
  hunter.idle = isPlayed(wish) ? 0 : hunter.idle + dt;
  hunter.rest -= dt;
  hunter.hiss = Math.max(0, hunter.hiss - dt);
  hunter.sneeze = Math.max(0, hunter.sneeze - dt);
  const isSneezing = hunter.sneeze > 0;
  let {x, z, jump, paw, hiss} = wish;
  let pace: number = CAT.run;
  const prey = nearestMouse(court, hunter);
  if (hunter.idle > ALONE) {
    const far = prey ? distance(prey.at, hunter.at) || 1 : 0;
    [x, z] = prey && far > 0.3 ? [(prey.at.x - hunter.at.x) / far, (prey.at.z - hunter.at.z) / far] : [0, 0];
    pace = 1.5;
    jump = prey !== null && far < 0.9 && hunter.rest < -2.5;
    paw = false;
    // цмок ужо набраў паветра: без гульца кот бароніцца сам
    hiss = dragon.state === 'puff' && dragon.time > DRAGON.breath * 0.7 && dragon.time < DRAGON.breath && nearest(court.hunters, dragon.at) === hunter;
  }
  if (isSneezing) [x, z, jump, paw, hiss] = [0, 0, false, false, false];
  if (hiss && hunter.hiss === 0) hissAt(court, hunter);
  const isArched = hunter.hiss > HISS.pause - HISS.last;
  const from = {x: hunter.at.x, y: 0, z: hunter.at.z};
  const place = (p: Point) => {
    const at = settle(p, CAT.radius);
    return isOut(dragon) ? settle(pushOut(at, CAT.radius, {kind: 'circle', ...dragon.at, radius: DRAGON.radius}), CAT.radius) : at;
  };
  if (moveRunner(hunter, isArched ? {x: 0, z: 0, jump: false} : {x, z, jump}, pace, place, dt)) court.events.push({kind: 'dash', by: hunter.name, at: from});
  if (!prey) return;
  const near = distance(prey.at, hunter.at);
  const isUp = hunter.y > 0;
  if (isUp && hunter.vy < 1.6 && near < GRIP) return seize(court, hunter, prey);
  if (paw && hunter.rest <= 0) {
    hunter.rest = PAW_PAUSE;
    if (near < PAW && !isUp) seize(court, hunter, prey);
  }
};

const turnTo = (body: {at: Point; heading: number; speed: number}, x: number, z: number, speed: number, agility: number, dt: number): Point => {
  const turn = angleTo(body.heading, Math.atan2(x, z));
  body.heading += Math.sign(turn) * Math.min(Math.abs(turn), dt * agility);
  body.speed += (speed - body.speed) * (1 - Math.exp(-dt * 8));
  return {x: body.at.x + Math.sin(body.heading) * body.speed * dt, z: body.at.z + Math.cos(body.heading) * body.speed * dt};
};

const stepMouse = (court: Court, mouse: Mouse, dt: number, random: () => number) => {
  mouse.time += dt;
  if (mouse.state === 'caught') return;
  const go = (to: Point, speed: number, agility = 9) => {
    mouse.at = SOLID.reduce((at, o) => pushOut(at, MOUSE.radius, o), turnTo(mouse, to.x - mouse.at.x, to.z - mouse.at.z, speed, agility, dt));
  };
  const hunter = nearest(court.hunters, mouse.at)!;
  const near = distance(hunter.at, mouse.at);
  if (mouse.state === 'run') {
    const hole = HOLES[mouse.hole];
    // кот перад носам: мышка віляе ўбок
    const dodge = Math.max(0, 1 - near / 0.9) * 0.9;
    const to = {x: hole.x + ((mouse.at.x - hunter.at.x) / (near || 1)) * dodge, z: hole.z + ((mouse.at.z - hunter.at.z) / (near || 1)) * dodge};
    return go(to, mouse.time < MOUSE.wind ? MOUSE.run : MOUSE.tired, 12);
  }
  const isCatHeard = near < (hunter.speed > 1.1 ? EARS.run : EARS.sneak) && hunter.y === 0;
  const isDragonNear = isOut(court.dragon) && distance(court.dragon.at, mouse.at) < EARS.dragon;
  // толькі вылезла з нары: яшчэ не агледзелася
  if (mouse.time > 0.5 && (isCatHeard || isDragonNear)) return flee(court, mouse, isCatHeard ? hunter.at : court.dragon.at, hunter.name);
  const snack = SNACKS[mouse.snack];
  if (mouse.state === 'eat') {
    go(snack, 0);
    if (mouse.time > 4) Object.assign(mouse, {state: 'out', time: 0.5, snack: (mouse.snack + 1 + Math.floor(random() * (SNACKS.length - 1))) % SNACKS.length});
    return;
  }
  if (distance(mouse.at, snack) < 0.2) return void Object.assign(mouse, {state: 'eat', time: 0.5});
  // дробненька перабягае і прыслухоўваецца
  go(snack, Math.sin(mouse.time * 4 + mouse.id * 2) > -0.5 ? MOUSE.walk : 0.05);
};

const stepDragon = (court: Court, dt: number, random: () => number) => {
  const {dragon, hunters} = court;
  dragon.time += dt;
  dragon.calm -= dt;
  const be = (state: Dragon['state']) => Object.assign(dragon, {state, time: 0});
  const go = (x: number, z: number, speed: number, agility: number, solid = SOLID) => {
    dragon.at = settle(turnTo(dragon, x, z, speed, agility, dt), DRAGON.radius, solid);
  };
  const cat = nearest(hunters, dragon.at)!;
  const [x, z] = [cat.at.x - dragon.at.x, cat.at.z - dragon.at.z];
  const near = Math.hypot(x, z) || 1;
  switch (dragon.state) {
    case 'den':
      Object.assign(dragon, {at: {x: DEN.x, z: DEN.z}, heading: Math.PI / 4, speed: 0});
      if (dragon.time > DRAGON.den) Object.assign(dragon, {state: 'walk', time: 0, calm: 1.5, snack: Math.floor(random() * SNACKS.length)});
      return;
    case 'walk': {
      // выходзіць праз уваход, потым скала для яго суцэльная
      if (distance(dragon.at, DEN) < DEN.radius + DRAGON.radius + 0.05) return go(DEN.door.x - DEN.x, DEN.door.z - DEN.z, DRAGON.walk, 5, THINGS);
      if (dragon.calm > 0) {
        const snack = SNACKS[dragon.snack];
        if (distance(dragon.at, snack) < 0.5) dragon.snack = (dragon.snack + 1) % SNACKS.length;
        return go(snack.x - dragon.at.x, snack.z - dragon.at.z, DRAGON.walk, 2.5);
      }
      if (near < DRAGON.near) be('puff');
      return go(x, z, DRAGON.walk, 3);
    }
    case 'puff': {
      const wasFull = dragon.time - dt >= DRAGON.breath;
      if (!wasFull) go(x, z, 0, 1.6);
      if (!wasFull && dragon.time >= DRAGON.breath) {
        court.events.push({kind: 'puff', by: cat.name, at: {...dragon.at, y: 0.6}});
        for (const hunter of hunters) {
          const [dx, dz] = [hunter.at.x - dragon.at.x, hunter.at.z - dragon.at.z];
          if (Math.hypot(dx, dz) > DRAGON.reach || Math.abs(angleTo(dragon.heading, Math.atan2(dx, dz))) > 0.6 || hunter.y > 0) continue;
          hunter.sneeze = SNEEZE;
          hunter.at = settle({x: hunter.at.x + Math.sin(dragon.heading) * 0.35, z: hunter.at.z + Math.cos(dragon.heading) * 0.35}, CAT.radius);
          court.events.push({kind: 'singed', by: hunter.name, at: {...hunter.at, y: 0.3}});
        }
      }
      if (dragon.time > DRAGON.breath + DRAGON.blow) Object.assign(be('walk'), {calm: DRAGON.calm});
      return;
    }
    case 'shock':
      dragon.speed = 0;
      if (dragon.time > DRAGON.shock) be('flee');
      return;
    case 'flee': {
      // ад абодвух катоў адразу, а ад муроў паварочвае ўздоўж іх
      let [awayX, awayZ] = [0, 0];
      for (const {at} of hunters) {
        const far = distance(at, dragon.at) || 0.1;
        awayX += (dragon.at.x - at.x) / far ** 2;
        awayZ += (dragon.at.z - at.z) / far ** 2;
      }
      const push = Math.hypot(awayX, awayZ) || 1;
      const edge = 1.3;
      awayX = awayX / push + (Math.max(0, COURT.minX + edge - dragon.at.x) - Math.max(0, dragon.at.x - COURT.maxX + edge)) * 1.5;
      awayZ = awayZ / push + (Math.max(0, COURT.minZ + edge - dragon.at.z) - Math.max(0, dragon.at.z - COURT.maxZ + edge)) * 1.5;
      go(awayX, awayZ, DRAGON.run, 5);
      if (dragon.time > DRAGON.flee) be('home');
      return;
    }
    case 'home': {
      const isAtDoor = distance(dragon.at, DEN) < DEN.radius + DRAGON.radius + 0.35;
      const to = isAtDoor ? DEN : DEN.door;
      go(to.x - dragon.at.x, to.z - dragon.at.z, DRAGON.run, 7, isAtDoor ? THINGS : SOLID);
      if (distance(dragon.at, DEN) < 0.75) be('den');
    }
  }
};

/** Адзін крок сну: каты ловяць мышак, а цмока адганяюць шыпеннем. */
export const stepCourt = (court: Court, wishes: Wishes, dt: number, random: () => number = Math.random) => {
  court.events = [];
  court.wait -= dt;
  const isScary = court.dragon.state === 'walk' || court.dragon.state === 'puff';
  if (court.wait <= 0 && court.mice.filter(({state}) => state !== 'caught').length < (isScary ? CROWD.dragon : CROWD.calm)) {
    court.wait = isScary ? 1.6 + random() * 2 : 0.5 + random() * 0.9;
    // вылазіць там, дзе няма ката
    const free = HOLES.map((hole, i) => ({hole, i})).filter(({hole}) => court.hunters.every(({at}) => distance(at, hole) > 1.4));
    const {hole, i} = free[Math.floor(random() * free.length)];
    court.mice.push({id: court.next++, at: {x: hole.x, z: hole.z}, heading: hole.turn, speed: 0, state: 'out', time: 0, snack: Math.floor(random() * SNACKS.length), hole: i});
  }
  stepDragon(court, dt, random);
  for (const mouse of court.mice) stepMouse(court, mouse, dt, random);
  for (const hunter of court.hunters) stepHunter(court, hunter, wishes, dt);
  const [a, b] = court.hunters;
  if (distance(a.at, b.at) < 0.34) a.at = settle(pushOut(a.at, 0.17, {kind: 'circle', ...b.at, radius: 0.17}), CAT.radius);
  court.mice = court.mice.filter(({state, time, at, hole}) => (state === 'caught' ? time < MOUSE.dazed : state !== 'run' || distance(at, HOLES[hole]) > 0.16));
  return court;
};
