import {angleTo} from '../../shared/angle';
import {pushOut} from '../../shared/collision';
import type {Obstacle, Point} from '../../shared/collision';
import type {CatName} from '../art-style';
import {CAT, moveRunner} from './runner';
import type {Runner} from './runner';
import {ALONE, clamp, isPlayed, NAMES} from './types';
import type {Event, Wishes} from './types';

/** Плошча, па якой бегаюць каты і дзікі. */
export const SQUARE = {minX: -4.6, maxX: 4.6, minZ: -4.4, maxZ: 2.6} as const;
export const COLUMN = {x: 2.9, z: -3.1, radius: 0.55} as const;
export const PALM = {x: -3, z: -3, radius: 0.32} as const;
export const MERMAID = {x: 3.9, z: 0.7, radius: 0.42} as const;
/** Сметніцы: дзікі прыходзяць да іх вячэраць. */
export const BINS = [{x: -1.1, z: -3.6, radius: 0.24}, {x: 1.1, z: -1.2, radius: 0.24}, {x: -3.7, z: 0.1, radius: 0.24}, {x: 2.3, z: 1.1, radius: 0.24}] as const;
export const SOLID: readonly Obstacle[] = [COLUMN, PALM, MERMAID, ...BINS].map(({x, z, radius}) => ({kind: 'circle', x, z, radius}));

/** Лапа дастае на PAW, у скачку кот хапаецца за спіну з GRIP. */
export const PAW = 0.62;
const GRIP = 0.5;
const PAW_PAUSE = 0.35;
/** Колькі секунд кот едзе на спіне. */
export const RIDE = 2.2;
const DAZED = 1.5;
const HERD = 5;
/** Здалёк дзік чуе толькі таго, хто бяжыць. */
const EARS = {run: 1.7, sneak: 0.75} as const;
const KINDS = {
  boar: {walk: 0.8, run: 2, tired: 1.15, radius: 0.24, back: 0.42, wind: 1.7},
  piglet: {walk: 0.9, run: 2.35, tired: 1.2, radius: 0.14, back: 0.24, wind: 1.3},
} as const;
export type BoarKind = keyof typeof KINDS;

export type Hunter = Runner & {name: CatName; idle: number; /** На чыёй спіне едзе. */ on: number | null; caught: number};
/** walk — ідзе да сметніцы, eat — капаецца ў ёй, run — уцякае, caught — злоўлены, leave — бяжыць са сну. */
export type Boar = {id: number; kind: BoarKind; at: Point; heading: number; speed: number; state: 'walk' | 'eat' | 'run' | 'caught' | 'leave'; time: number; bin: number; /** Хто едзе на спіне. */ rider: CatName | null};
export type Hunt = {hunters: Hunter[]; boars: Boar[]; caught: number; next: number; wait: number; events: Event[]};

export const createHunt = (): Hunt => ({
  hunters: NAMES.map((name, i): Hunter => ({name, at: {x: i ? 0.7 : -0.7, z: 1.5}, y: 0, vy: 0, heading: Math.PI, speed: 0, rest: 0, idle: 0, on: null, caught: 0})),
  boars: [], caught: 0, next: 0, wait: 0.2, events: [],
});
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const isPrey = ({state}: Boar) => state !== 'caught' && state !== 'leave';
export const nearestBoar = ({boars}: Hunt, {at}: Hunter): Boar | null => boars.filter(isPrey).reduce<Boar | null>((best, boar) => (!best || distance(boar.at, at) < distance(best.at, at) ? boar : best), null);

const settle = (p: Point, radius: number): Point => {
  const inside = {x: clamp(p.x, SQUARE.minX, SQUARE.maxX), z: clamp(p.z, SQUARE.minZ, SQUARE.maxZ)};
  return SOLID.reduce((at, o) => pushOut(at, radius, o), inside);
};
const seize = (hunt: Hunt, hunter: Hunter, boar: Boar, isRide: boolean) => {
  Object.assign(boar, {state: 'caught', time: 0, rider: isRide ? hunter.name : null});
  if (isRide) hunter.on = boar.id;
  hunter.caught++;
  hunt.caught++;
  hunt.events.push({kind: 'caught', by: hunter.name, at: {x: boar.at.x, y: 0.4, z: boar.at.z}});
};

const stepHunter = (hunt: Hunt, hunter: Hunter, wishes: Wishes, dt: number) => {
  const wish = wishes[hunter.name];
  hunter.idle = isPlayed(wish) ? 0 : hunter.idle + dt;
  hunter.rest -= dt;
  if (hunter.on !== null) {
    const horse = hunt.boars.find(({id}) => id === hunter.on);
    // дзік падкінуў спіну, і кот саскочыў
    if (horse?.rider !== hunter.name) {
      hunter.on = null;
      hunter.vy = 2.2;
      return;
    }
    Object.assign(hunter, {at: {...horse.at}, y: KINDS[horse.kind].back, heading: horse.heading, speed: 0});
    return;
  }
  let {x, z, jump, paw} = wish;
  let pace: number = CAT.run;
  const prey = nearestBoar(hunt, hunter);
  if (hunter.idle > ALONE && prey) {
    const far = distance(prey.at, hunter.at) || 1;
    [x, z] = far > 0.4 ? [(prey.at.x - hunter.at.x) / far, (prey.at.z - hunter.at.z) / far] : [0, 0];
    pace = 1.5;
    jump = far < 0.95 && hunter.rest < -2.5;
    paw = false;
  }
  const from = {x: hunter.at.x, y: 0, z: hunter.at.z};
  if (moveRunner(hunter, {x, z, jump}, pace, (p) => settle(p, CAT.radius), dt)) hunt.events.push({kind: 'dash', by: hunter.name, at: from});
  const isUp = hunter.y > 0;
  if (!prey) return;
  const near = distance(prey.at, hunter.at) - KINDS[prey.kind].radius * 0.5;
  // скокнуў на спіну
  if (isUp && hunter.vy < 1.6 && near < GRIP) {
    Object.assign(hunter, {vy: 0});
    return void seize(hunt, hunter, prey, true);
  }
  if (paw && hunter.rest <= 0) {
    hunter.rest = PAW_PAUSE;
    if (near < PAW && !isUp) seize(hunt, hunter, prey, false);
  }
};

const stepBoar = (hunt: Hunt, boar: Boar, dt: number, random: () => number) => {
  const nature = KINDS[boar.kind];
  boar.time += dt;
  const head = (x: number, z: number, speed: number, agility = 5) => {
    const turn = angleTo(boar.heading, Math.atan2(x, z));
    boar.heading += Math.sign(turn) * Math.min(Math.abs(turn), dt * agility);
    boar.speed += (speed - boar.speed) * (1 - Math.exp(-dt * 7));
    const next = {x: boar.at.x + Math.sin(boar.heading) * boar.speed * dt, z: boar.at.z + Math.cos(boar.heading) * boar.speed * dt};
    boar.at = boar.state === 'leave' || boar.state === 'walk' ? SOLID.reduce((at, o) => pushOut(at, nature.radius, o), next) : settle(next, nature.radius);
  };
  if (boar.state === 'leave') return head(boar.at.x > 0 ? 1 : -1, -0.15, nature.run * 1.3, 7);
  if (boar.state === 'caught') {
    if (boar.rider) {
      // кот на спіне: дзік носіцца кругамі
      const turn = Math.sin(boar.time * 2.4 + boar.id) * 1.4;
      const isEdge = Math.abs(boar.at.x) > 3.7 || boar.at.z < -3.6 || boar.at.z > 1.8;
      if (isEdge) head(-boar.at.x, -1 - boar.at.z, nature.run, 6);
      else head(Math.sin(boar.heading + turn), Math.cos(boar.heading + turn), nature.run, 3);
    } else boar.speed = 0;
    if (boar.time > (boar.rider ? RIDE : DAZED)) Object.assign(boar, {state: 'leave', time: 0, rider: null});
    return;
  }
  const hunter = hunt.hunters.filter(({on}) => on === null).sort((a, b) => distance(a.at, boar.at) - distance(b.at, boar.at))[0] as Hunter | undefined;
  const near = hunter ? distance(hunter.at, boar.at) : Infinity;
  const isHeard = hunter !== undefined && near < (hunter.speed > 1.1 ? EARS.run : EARS.sneak) && !(hunter.y > 0);
  if (isHeard && boar.state !== 'run' && Math.abs(boar.at.x) < 4.7) {
    Object.assign(boar, {state: 'run', time: 0});
    hunt.events.push({kind: 'scared', by: hunter.name, at: {x: boar.at.x, y: 0.3, z: boar.at.z}});
  }
  if (boar.state === 'run' && hunter) {
    let [x, z] = [(boar.at.x - hunter.at.x) / (near || 1), (boar.at.z - hunter.at.z) / (near || 1)];
    // ад краю плошчы паварочвае ўздоўж яго
    x += Math.max(0, SQUARE.minX + 1.1 - boar.at.x) * 1.6 - Math.max(0, boar.at.x - SQUARE.maxX + 1.1) * 1.6;
    z += Math.max(0, SQUARE.minZ + 1.1 - boar.at.z) * 1.6 - Math.max(0, boar.at.z - SQUARE.maxZ + 1.1) * 1.6;
    // спачатку імчыць, потым стамляецца
    head(x, z, boar.time % (nature.wind + 1.4) < nature.wind ? nature.run : nature.tired);
    if (near > 2.6 && boar.time > 1) Object.assign(boar, {state: 'walk', time: 0, bin: Math.floor(random() * BINS.length)});
    return;
  }
  const bin = BINS[boar.bin];
  const far = distance(boar.at, bin) - bin.radius - nature.radius;
  if (far > 0.12) {
    boar.state = 'walk';
    return head(bin.x - boar.at.x, bin.z - boar.at.z, nature.walk);
  }
  head(bin.x - boar.at.x, bin.z - boar.at.z, 0);
  if (boar.state !== 'eat') Object.assign(boar, {state: 'eat', time: 0});
  if (boar.time > 6) Object.assign(boar, {state: 'walk', time: 0, bin: (boar.bin + 1 + Math.floor(random() * (BINS.length - 1))) % BINS.length});
};

/** Адзін крок сну: каты ганяюць дзікоў па плошчы, скачуць ім на спіны і катаюцца. */
export const stepHunt = (hunt: Hunt, wishes: Wishes, dt: number, random: () => number = Math.random) => {
  hunt.events = [];
  hunt.wait -= dt;
  if (hunt.wait <= 0 && hunt.boars.filter(isPrey).length < HERD) {
    hunt.wait = 1.4 + random() * 2;
    const side = random() < 0.5 ? -1 : 1;
    const at = {x: side * 6.4, z: -2.8 + random() * 3.6};
    // дзік прыходзіць з парасяткамі
    const young = random() < 0.45 ? 2 : random() < 0.5 ? 1 : 0;
    const bin = Math.floor(random() * BINS.length);
    for (let i = 0; i <= young; i++) hunt.boars.push({id: hunt.next++, kind: i ? 'piglet' : 'boar', at: {x: at.x + side * i * 0.55, z: at.z + (i % 2 ? 0.25 : -0.25) * Math.min(1, i)}, heading: -side * Math.PI / 2, speed: 0, state: 'walk', time: 0, bin, rider: null});
  }
  for (const boar of hunt.boars) stepBoar(hunt, boar, dt, random);
  // дзікі не праходзяць адзін праз аднаго
  for (const a of hunt.boars) for (const b of hunt.boars) {
    if (a.id >= b.id) continue;
    const room = KINDS[a.kind].radius + KINDS[b.kind].radius;
    const gap = distance(a.at, b.at);
    if (gap >= room || gap < 0.001) continue;
    const [x, z] = [((a.at.x - b.at.x) / gap) * (room - gap) * 0.5, ((a.at.z - b.at.z) / gap) * (room - gap) * 0.5];
    a.at = {x: a.at.x + x, z: a.at.z + z};
    b.at = {x: b.at.x - x, z: b.at.z - z};
  }
  for (const hunter of hunt.hunters) stepHunter(hunt, hunter, wishes, dt);
  const [a, b] = hunt.hunters;
  if (a.on === null && b.on === null && distance(a.at, b.at) < 0.34) {
    a.at = settle(pushOut(a.at, 0.17, {kind: 'circle', ...b.at, radius: 0.17}), CAT.radius);
  }
  hunt.boars = hunt.boars.filter(({state, at}) => !(state === 'leave' && Math.abs(at.x) > 7));
  return hunt;
};
