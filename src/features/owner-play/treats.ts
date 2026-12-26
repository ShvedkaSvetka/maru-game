import {CylinderGeometry, Group, Mesh, SphereGeometry} from 'three';
import {isWalledOff, pushOut} from '../../shared/collision';
import type {Obstacle, Point, Rect} from '../../shared/collision';
import {findPath} from '../../shared/path';
import {bake, box, cylinder} from '../apartment';
import {toon} from '../art-style';
import type {CatName} from '../art-style';
import {CAT_RADIUS} from '../cat-movement';
import type {Bed} from '../cat-movement';
import type {Stage} from '../cat-view';
import type {Noise} from '../mischief';

export type Treat = 'fish' | 'pate' | 'chicken' | 'cream';
export const TREATS: Record<Treat, string> = {fish: 'Сушаныя рыбкі', pate: 'Паштэт', chicken: 'Курачка', cream: 'Смятанка'};
/** Колькі секунд кот есць і колькі талеркі чакаюць катоў. */
export const EATING = 6;
export const WAITING = 45;
/** Ад ката да сярэдзіны талеркі: столькі ж, колькі да міскі. */
const MUZZLE = 0.235;
/** Каты ядуць поруч, але не штурхаюцца. */
const APART = 0.44;
const RINGS = [0.66, 0.78, 0.92, 1.08];
const SIDES = 24;
const LOW = 0.14;

type Seat = {cat: Point; plate: Point; heading: number};
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

/** Два вольныя месцы вакол хазяйкі: лепей за яе спінай, адкуль прыбягаюць каты. */
export const findSeats = (at: Point, heading: number, obstacles: readonly Obstacle[], area: Rect): readonly Seat[] => {
  const floor = obstacles.filter(({top, passUnder}) => top === undefined || !(top <= LOW || passUnder));
  const isFree = (p: Point, radius: number) => p.x > area.minX + radius && p.x < area.maxX - radius && p.z > area.minZ + radius && p.z < area.maxZ - radius && obstacles.every((o) => pushOut(p, radius, o) === p);
  const seats = RINGS.flatMap((ring) => Array.from({length: SIDES}, (_, i) => {
    const turn = Math.ceil(i / 2) * (i % 2 ? 1 : -1) * ((Math.PI * 2) / SIDES);
    const angle = heading + Math.PI + turn;
    const [dx, dz] = [Math.sin(angle), Math.cos(angle)];
    const cat = {x: at.x + dx * ring, z: at.z + dz * ring};
    return {cat, plate: {x: cat.x - dx * MUZZLE, z: cat.z - dz * MUZZLE}, heading: angle + Math.PI, cost: ring + Math.abs(turn) * 0.35};
  })).filter(({cat, plate}) => isFree(cat, CAT_RADIUS) && isFree(plate, 0.07) && !isWalledOff(cat, at, obstacles)).sort((a, b) => a.cost - b.cost)
    .filter(({cat}) => findPath(at, cat, CAT_RADIUS * 0.95, floor, area) !== null);
  const pair = seats.flatMap((a, i) => seats.slice(i + 1).filter((b) => distance(a.cat, b.cat) > APART && distance(a.plate, b.plate) > 0.17).slice(0, 1).map((b) => [a, b] as const)).sort(([a, b], [c, d]) => a.cost + b.cost - c.cost - d.cost)[0];
  return pair ?? seats.slice(0, 1);
};

const COLORS: Record<Treat, readonly [string, string]> = {fish: ['#d9a25c', '#b9743f'], pate: ['#b9745f', '#8f5145'], chicken: ['#f0d3a8', '#d9a86c'], cream: ['#fffaf0', '#f1e6d2']};
/** Упакоўка на паліцы. */
export const createPack = (treat: Treat) => {
  const pack = new Group();
  const [light, dark] = COLORS[treat];
  if (treat === 'pate') pack.add(cylinder(0.05, 0.05, 0.04, [0, 0, 0], '#d9b27a'), cylinder(0.051, 0.051, 0.018, [0, 0.011, 0], '#c8323e'), cylinder(0.05, 0.05, 0.04, [0.02, 0.042, 0.01], '#d9b27a'), cylinder(0.051, 0.051, 0.018, [0.02, 0.053, 0.01], '#3d6f66'));
  else if (treat === 'cream') pack.add(cylinder(0.05, 0.042, 0.1, [0, 0, 0], '#f7f3ea'), cylinder(0.052, 0.052, 0.012, [0, 0.1, 0], '#4f7f9a'));
  else pack.add(box([0.13, 0.17, 0.055], [0, 0, 0], treat === 'fish' ? '#4f7f9a' : '#e0b04e', 0.012), box([0.085, 0.06, 0.06], [0, 0.055, 0], light, 0.01), box([0.13, 0.02, 0.06], [0, 0.155, 0], dark, 0.004));
  return bake(pack);
};
const createPortion = (treat: Treat) => {
  const portion = new Group();
  const [light, dark] = COLORS[treat].map((color) => toon(color));
  if (treat === 'fish') for (let i = 0; i < 5; i++) {
    const fish = new Group();
    const body = new Mesh(new SphereGeometry(1, 10, 8), i % 2 ? light : dark);
    body.scale.set(0.028, 0.008, 0.01);
    const tail = new Mesh(new CylinderGeometry(0.001, 0.011, 0.014, 3), body.material);
    tail.rotation.z = -Math.PI / 2;
    tail.position.x = 0.03;
    fish.add(body, tail);
    fish.position.set(Math.cos(i * 2.4) * 0.025, 0.008 + i * 0.005, Math.sin(i * 2.4) * 0.025);
    fish.rotation.y = i * 1.3;
    portion.add(fish);
  } else if (treat === 'cream') {
    const milk = new Mesh(new CylinderGeometry(0.05, 0.05, 0.008, 24), light);
    milk.position.y = 0.006;
    portion.add(milk);
  } else for (let i = 0; i < 9; i++) {
    const bit = new Mesh(new SphereGeometry(1, 9, 7), i % 3 ? light : dark);
    bit.scale.set(0.017, 0.012, 0.014);
    const r = i ? 0.028 : 0;
    bit.position.set(Math.cos(i * 0.8) * r, i ? 0.012 : 0.022, Math.sin(i * 0.8) * r);
    portion.add(bit);
  }
  return portion;
};

type Guest = {name: CatName; seat: Seat; dish: Group; spent: number; tick: number; isFed: boolean};
type World = {hit: (noise: Noise, force: number) => void; say: (name: CatName, words: string) => void; onEat: (name: CatName) => void};

/** Талеркі на падлозе: хазяйка кажа «Кушать!», а каты бягуць да іх і ядуць. */
export const createTreats = ({hit, say, onEat}: World) => {
  const object = new Group();
  let guests: Guest[] = [];
  let left = 0;
  let isServed = false;
  const called = new Set<CatName>();
  const clear = () => {
    for (const {dish} of guests) dish.removeFromParent();
    [guests, isServed] = [[], false];
  };
  const guestOf = (name: CatName) => guests.find((guest) => guest.name === name && !guest.isFed);
  return {
    object,
    get isOn() {
      return guests.length > 0;
    },
    /** Кліча катоў. Вяртае, куды хазяйцы нахіліцца з талеркамі. null — паставіць няма куды. */
    call: (treat: Treat, by: {position: Point; heading: number}, cats: readonly (Point & {name: CatName})[], obstacles: readonly Obstacle[], area: Rect): Point | null => {
      clear();
      const seats = findSeats(by.position, by.heading, obstacles, area);
      if (!seats.length) return null;
      left = WAITING;
      // кожнаму бліжэйшая талерка
      const [first, second = first] = seats;
      const [one, two] = cats;
      const isSwapped = distance(one, first.cat) + distance(two, second.cat) > distance(one, second.cat) + distance(two, first.cat);
      const pairs = (isSwapped ? [[one, second], [two, first]] : [[one, first], [two, second]]) as [Point & {name: CatName}, Seat][];
      // калі месца толькі адно, есць той, хто бліжэй
      const served = seats.length > 1 ? pairs : [...pairs].sort(([a], [b]) => distance(a, first.cat) - distance(b, first.cat)).slice(0, 1);
      for (const [{name}, seat] of served) {
        const dish = new Group();
        dish.add(cylinder(0.072, 0.05, 0.012, [0, 0, 0], name === 'marusia' ? '#e0b04e' : '#7fa6c0'));
        const portion = createPortion(treat);
        portion.position.y = 0.012;
        portion.name = 'portion';
        dish.add(portion);
        dish.position.set(seat.plate.x, 0, seat.plate.z);
        dish.visible = false;
        object.add(dish);
        guests.push({name, seat, dish, spent: 0, tick: 0, isFed: false});
        called.add(name);
      }
      const {plate} = served[0][1];
      const last = served[served.length - 1][1].plate;
      return {x: (plate.x + last.x) / 2, z: (plate.z + last.z) / 2};
    },
    /** Талеркі ўжо на падлозе. */
    serve: () => {
      if (isServed || !guests.length) return;
      isServed = true;
      for (const {dish} of guests) dish.visible = true;
      hit('clink', 1);
    },
    takeCalls: () => {
      const names = [...called];
      called.clear();
      return names;
    },
    placeOf: (name: CatName): (Bed & {view: Stage}) | null => {
      const guest = guestOf(name);
      if (!guest) return null;
      const {cat, plate, heading} = guest.seat;
      return {name: 'каля талеркі', place: {...cat, y: 0}, heading, entrances: [cat], pose: 'eat', isInvite: true, isRun: true, patience: 0.5, view: {at: {...plate, y: 0.2}, angle: heading + 0.9, pitch: 0.42, distance: 1.05}};
    },
    /** there — хто ўжо стаіць каля сваёй талеркі. Вяртае тых, хто даеў або не дачакаўся. */
    step: (dt: number, there: readonly CatName[]): CatName[] => {
      if (!guests.length) return [];
      left -= dt;
      const done: CatName[] = [];
      for (const guest of guests) {
        if (guest.isFed) continue;
        if (left <= 0) {
          guest.isFed = true;
          if (there.includes(guest.name)) done.push(guest.name);
          continue;
        }
        if (!isServed || !there.includes(guest.name)) continue;
        guest.spent += dt;
        guest.tick -= dt;
        if (guest.tick <= 0) {
          guest.tick = 0.5;
          hit('crunch', 1);
        }
        guest.dish.getObjectByName('portion')!.scale.setScalar(Math.max(0.05, 1 - guest.spent / EATING));
        if (guest.spent < EATING) continue;
        guest.isFed = true;
        onEat(guest.name);
        say(guest.name, guest.name === 'marusia' ? 'Смачна!' : 'Ням-ням!');
        done.push(guest.name);
      }
      if (guests.every(({isFed}) => isFed)) clear();
      return done;
    },
    clear,
  };
};
