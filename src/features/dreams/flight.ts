import type {CatName} from '../art-style';
import {ALONE, clamp, isPlayed, NAMES} from './types';
import type {Event, Vec, Wishes} from './types';

/** Дзе лётаюць каты: прамавугольнік перад камерай. */
export const SKY = {x: 2.6, y: 1.25} as const;
const SPEED = 2.5;
const DASH = {speed: 6, time: 0.32, pause: 0.8} as const;
/** Лапа дастае на PAW, а рывок хапае ўсё, што блізка. */
export const PAW = 0.62;
const SNATCH = 0.42;
const PAW_PAUSE = 0.3;
const ALIEN = {calm: 0.75, scared: 1.55, fear: 1.05, stay: 16} as const;
const CROWD = 5;
const DEEP = -13;
export const SPECIES = ['green', 'violet', 'pink'] as const;
export type Species = (typeof SPECIES)[number];

export type Flyer = {name: CatName; at: Vec; vx: number; vy: number; /** 1 — ляціць направа, -1 — налева. */ side: number; dash: number; rest: number; idle: number; caught: number};
/** coming — падлятае здалёк, here — лётае побач, caught — у бурбалцы, leaving — ляціць прэч. */
export type Alien = {id: number; species: Species; /** Пакуль у талерцы, трэба два ўдары. */ hasSaucer: boolean; at: Vec; goal: Vec; state: 'coming' | 'here' | 'caught' | 'leaving'; time: number; tilt: number};
export type Flight = {flyers: Flyer[]; aliens: Alien[]; caught: number; next: number; wait: number; events: Event[]};

export const createFlight = (): Flight => ({
  flyers: NAMES.map((name, i): Flyer => ({name, at: {x: i ? 0.9 : -0.9, y: i ? -0.3 : 0.1, z: 0}, vx: 0, vy: 0, side: i ? -1 : 1, dash: -DASH.pause, rest: 0, idle: 0, caught: 0})),
  aliens: [], caught: 0, next: 0, wait: 0.4, events: [],
});
const distance = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
/** Найбліжэйшы прышэлец, якога можна злавіць. */
export const nearestAlien = ({aliens}: Flight, {at}: Flyer): Alien | null =>
  aliens.filter(({state}) => state === 'here').reduce<Alien | null>((best, alien) => (!best || distance(alien.at, at) < distance(best.at, at) ? alien : best), null);

const strike = (flight: Flight, flyer: Flyer, reach: number) => {
  const alien = nearestAlien(flight, flyer);
  if (!alien || distance(alien.at, flyer.at) > reach) return;
  if (alien.hasSaucer) {
    // з талеркі ён вылятае ўбок
    alien.hasSaucer = false;
    alien.tilt = 1;
    const away = Math.sign(alien.at.x - flyer.at.x) || 1;
    alien.at.x = clamp(alien.at.x + away * 0.3, -SKY.x, SKY.x);
    flight.events.push({kind: 'hit', by: flyer.name, at: {...alien.at}});
    return;
  }
  Object.assign(alien, {state: 'caught', time: 0});
  flyer.caught++;
  flight.caught++;
  flight.events.push({kind: 'caught', by: flyer.name, at: {...alien.at}});
};

/** Адзін крок сну: каты лётаюць, прышэльцы прылятаюць, хаваюцца і трапляюць у лапы. */
export const stepFlight = (flight: Flight, wishes: Wishes, dt: number, random: () => number = Math.random) => {
  flight.events = [];
  for (const flyer of flight.flyers) {
    const wish = wishes[flyer.name];
    flyer.idle = isPlayed(wish) ? 0 : flyer.idle + dt;
    let [x, y, jump, paw] = [wish.x, -wish.z, wish.jump, wish.paw];
    let pace = SPEED;
    if (flyer.idle > ALONE) {
      // сам палюе павольней, каб гульцу таксама хапіла
      const prey = nearestAlien(flight, flyer);
      const goal = prey?.at ?? {x: Math.sin(flyer.idle * 0.5) * 1.4, y: Math.cos(flyer.idle * 0.7) * 0.5, z: 0};
      const far = Math.hypot(goal.x - flyer.at.x, goal.y - flyer.at.y) || 1;
      [x, y] = far > 0.3 ? [(goal.x - flyer.at.x) / far, (goal.y - flyer.at.y) / far] : [0, 0];
      pace = 1.2;
      paw = prey !== null && far < 0.45 && flyer.rest < -1.4;
      jump = false;
    }
    flyer.dash -= dt;
    flyer.rest -= dt;
    if (jump && flyer.dash < -DASH.pause) {
      flyer.dash = DASH.time;
      const push = Math.hypot(x, y) ? {x, y} : {x: flyer.side, y: 0};
      flyer.vx = push.x * DASH.speed;
      flyer.vy = push.y * DASH.speed;
      flight.events.push({kind: 'dash', by: flyer.name, at: {...flyer.at}});
    }
    if (flyer.dash <= 0) {
      const ease = 1 - Math.exp(-dt * 6);
      flyer.vx += (x * pace - flyer.vx) * ease;
      flyer.vy += (y * pace - flyer.vy) * ease;
    }
    if (Math.abs(flyer.vx) > 0.25) flyer.side = Math.sign(flyer.vx);
    flyer.at.x = clamp(flyer.at.x + flyer.vx * dt, -SKY.x, SKY.x);
    flyer.at.y = clamp(flyer.at.y + flyer.vy * dt, -SKY.y, SKY.y);
    if (flyer.dash > 0) strike(flight, flyer, SNATCH);
    if (paw && flyer.rest <= 0) {
      flyer.rest = PAW_PAUSE;
      strike(flight, flyer, PAW);
    }
  }
  // каты не ляцяць адзін праз аднаго
  const [a, b] = flight.flyers;
  const gap = Math.hypot(a.at.x - b.at.x, a.at.y - b.at.y);
  if (gap < 0.5) {
    const [nx, ny] = gap > 0.01 ? [(a.at.x - b.at.x) / gap, (a.at.y - b.at.y) / gap] : [0, 1];
    for (const [flyer, s] of [[a, 1], [b, -1]] as const) {
      flyer.at.x = clamp(flyer.at.x + (nx * s * (0.5 - gap)) / 2, -SKY.x, SKY.x);
      flyer.at.y = clamp(flyer.at.y + (ny * s * (0.5 - gap)) / 2, -SKY.y, SKY.y);
    }
  }

  const somewhere = (): Vec => ({x: (random() * 2 - 1) * SKY.x * 0.92, y: (random() * 2 - 1) * SKY.y * 0.9, z: 0});
  flight.wait -= dt;
  if (flight.wait <= 0 && flight.aliens.filter(({state}) => state !== 'caught' && state !== 'leaving').length < CROWD) {
    flight.wait = 0.9 + random() * 1.4;
    const goal = somewhere();
    flight.aliens.push({id: flight.next, species: SPECIES[Math.floor(random() * SPECIES.length)], hasSaucer: random() < 0.42, at: {x: goal.x * 2.4, y: goal.y * 2 + 1.5, z: DEEP}, goal, state: 'coming', time: 0, tilt: 0});
    flight.next++;
  }
  for (const alien of flight.aliens) {
    alien.time += dt;
    alien.tilt = Math.max(0, alien.tilt - dt * 1.4);
    const {at, goal, state} = alien;
    if (state === 'coming') {
      const ease = 1 - Math.exp(-dt * 1.7);
      for (const key of ['x', 'y', 'z'] as const) at[key] += (goal[key] - at[key]) * ease;
      if (Math.abs(at.z) < 0.12) Object.assign(alien, {state: 'here', time: 0, at: {...at, z: 0}});
      continue;
    }
    if (state === 'caught') {
      at.y += dt * (0.35 + alien.time * 0.5);
      at.z += dt * 0.25;
      continue;
    }
    if (state === 'leaving') {
      at.y += dt * alien.time * 3;
      at.z -= dt * 6;
      continue;
    }
    // уцякае ад бліжэйшага ката, але хутка траціць яго з вачэй
    const hunter = flight.flyers.reduce((best, flyer) => (distance(flyer.at, at) < distance(best.at, at) ? flyer : best));
    const near = distance(hunter.at, at);
    let [dx, dy] = [goal.x - at.x, goal.y - at.y];
    let pace: number = ALIEN.calm;
    if (near < ALIEN.fear) {
      const swerve = Math.sin(alien.time * 3 + alien.id) * 0.8;
      [dx, dy] = [(at.x - hunter.at.x) / (near || 1), (at.y - hunter.at.y) / (near || 1)];
      [dx, dy] = [dx - dy * swerve, dy + dx * swerve];
      // ад краю поля адварочвае ў сярэдзіну
      if (Math.abs(at.x) > SKY.x * 0.9) dx = -Math.sign(at.x) * 0.7;
      if (Math.abs(at.y) > SKY.y * 0.88) dy = -Math.sign(at.y) * 0.7;
      pace = alien.hasSaucer ? ALIEN.scared * 0.85 : ALIEN.scared;
    } else if (Math.hypot(dx, dy) < 0.15) alien.goal = somewhere();
    const long = Math.hypot(dx, dy) || 1;
    at.x = clamp(at.x + (dx / long) * pace * dt, -SKY.x, SKY.x);
    at.y = clamp(at.y + (dy / long) * pace * dt, -SKY.y, SKY.y);
    if (alien.time > ALIEN.stay) Object.assign(alien, {state: 'leaving', time: 0});
  }
  flight.aliens = flight.aliens.filter(({state, time}) => !((state === 'caught' && time > 1.6) || (state === 'leaving' && time > 2.4)));
  return flight;
};
