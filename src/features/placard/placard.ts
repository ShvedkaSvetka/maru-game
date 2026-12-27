import {Group} from 'three';
import {angleTo} from '../../shared/angle';
import {isWalledOff, pushOut} from '../../shared/collision';
import type {Obstacle, Point, Rect} from '../../shared/collision';
import {findPath} from '../../shared/path';
import {CHAIRS} from '../apartment';
import type {CatName} from '../art-style';
import {CAT_RADIUS} from '../cat-movement';
import type {Bed} from '../cat-movement';
import {clearDistance} from '../cat-view';
import type {Stage} from '../cat-view';
import {CLOSEUP} from './closeup';
import {createSign} from './sign';

/** Колькі секунд кот паказвае плакат, пакуль хазяйка не пойдзе прыбіраць: пакуль ён буйна на экране. */
export const SHOW = CLOSEUP;
/** З такой адлегласці яна бачыць плакат. */
export const REACH = 1.25;
/** Столькі секунд без клавіш кот, якога перахапіў гулец, чакае, перш чым пабегчы далей. */
const PATIENCE = 2;
/** Хазяйка адышла далей за гэта: кот шукае новае месца, але не часцей чым раз на столькі секунд. */
const MOVED = 0.25;
const SEEK_PAUSE = 0.5;
const RINGS = [0.7, 0.82, 0.95, 1.1];
const SIDES = 24;
const LOW = 0.14;
/** Кадр: плакат і хазяйка, з гэтых бакоў ад яе позірку на ката. Надпіс ёсць і ззаду. */
const VIEW = {pitches: [0.25, 0.6], distance: 1.75, /** Бліжэй надпіс не змяшчаецца ў кадр. */ least: 1.1, sides: [0.45, -0.45, 0.8, -0.8, 2.3, -2.3, 2.65, -2.65]} as const;

/** Спінкі крэслаў вышэйшыя за сядзенні і засланяюць надпіс. */
const CHAIR_BACKS: Obstacle[] = CHAIRS.map(({x, z}) => ({kind: 'circle', x, z, radius: 0.24, top: 0.8}));

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

/** Для дарогі нізкае і сталы не перашкода: кот пераступае і праходзіць пад імі. Сетка шляхоў лічыцца ад спіса, таму ён сталы. */
const floors = new WeakMap<readonly Obstacle[], Obstacle[]>();
const floorOf = (obstacles: readonly Obstacle[]) => {
  const floor = floors.get(obstacles) ?? obstacles.filter(({top, passUnder}) => top === undefined || !(top <= LOW || passUnder));
  floors.set(obstacles, floor);
  return floor;
};

/** Столькі лепшых месцаў параўноўваем паводле кадра. */
const CHOICES = 9;
/** Дзе кату можна сесці з плакатам: лепей проста перад хазяйкай і блізка. solid — усё цвёрдае разам з ёй, ground — нерухомае. */
const findSpots = (to: Point, heading: number, solid: readonly Obstacle[], ground: readonly Obstacle[], area: Rect): (Point & {cost: number})[] => {
  const isFree = (p: Point) => p.x > area.minX + CAT_RADIUS && p.x < area.maxX - CAT_RADIUS && p.z > area.minZ + CAT_RADIUS && p.z < area.maxZ - CAT_RADIUS && solid.every((o) => pushOut(p, CAT_RADIUS, o) === p) && !isWalledOff(p, to, ground);
  const spots = RINGS.flatMap((ring) => Array.from({length: SIDES}, (_, i) => {
    const turn = angleTo(0, (i * Math.PI * 2) / SIDES);
    return {x: to.x + Math.sin(heading + turn) * ring, z: to.z + Math.cos(heading + turn) * ring, cost: ring + Math.abs(turn) * 0.35};
  })).filter(isFree).sort((a, b) => a.cost - b.cost);
  // раўнамерна з усіх бакоў, а не толькі сама блізкія
  const every = Math.max(1, Math.floor(spots.length / CHOICES));
  return spots.filter((_, i) => i % every === 0);
};

/** isComing — бяжыць з плакатам, isThere — сеў перад хазяйкай, isResting — спіць ці ідзе па іншай справе: тады плаката не відаць. */
export type Carrier = {name: CatName; position: Point; isComing: boolean; isThere: boolean; isResting: boolean};
/** canSee — яна дома і мае час паглядзець; chore — што яна ўжо прыбірае. */
export type Mistress = {position: Point; heading: number; canSee: boolean; chore: string | null};
export type PlacardWorld = {mistress: Mistress; isSoiled: (mess: string) => boolean; solid: readonly Obstacle[]; ground: readonly Obstacle[]; area: Rect};
type Seat = {place: Point; heading: number; view: Stage; /** Дзе тады стаяла хазяйка. */ by: Point};
type Notice = {mess: string; wasAwake: boolean; seat: Seat | null; isNew: boolean; isGoing: boolean; isVisible: boolean; isNear: boolean; hasMeowed: boolean; shown: number; pause: number; status: string};
type World = {/** Кот падняў плакат перад хазяйкай. */ onShow: (name: CatName) => void; /** Што засланяе камеру. */ obstacles: readonly Obstacle[]; ceiling: number};

/** Кот, які пакакаў, бяжыць да хазяйкі з плакатам, каб яна прыбрала. */
export const createPlacards = ({onShow, obstacles, ceiling}: World, signs = {marusia: createSign(), timka: createSign()}) => {
  const object = new Group();
  object.add(signs.marusia.object, signs.timka.object);
  const notices = new Map<CatName, Notice>();
  const walls = [...obstacles, ...CHAIR_BACKS];

  /** Адкуль плакат, ката і хазяйку нішто не засланяе, і лепей прама на надпіс. */
  const viewOf = (place: Point, by: Point): {view: Stage; score: number} => {
    const at = {x: place.x * 0.75 + by.x * 0.25, y: 0.6, z: place.z * 0.75 + by.z * 0.25};
    const toCat = Math.atan2(place.x - by.x, place.z - by.z);
    const {pitches, distance: far, least, sides} = VIEW;
    const near = walls.filter((o) => pushOut(at, far + 0.5, o) !== at);
    // абодва краі шыльды, кот і хазяйка
    const edge = {x: Math.cos(toCat) * 0.24, z: -Math.sin(toCat) * 0.24};
    const targets = [{x: place.x + edge.x, y: 0.68, z: place.z + edge.z, worth: 1.5}, {x: place.x - edge.x, y: 0.68, z: place.z - edge.z, worth: 1.5}, {...place, y: 0.2, worth: 1}, {...by, y: 1.1, worth: 0.4}];
    const [best] = pitches.flatMap((pitch) => sides.map((side) => {
      const angle = toCat + side;
      const away = {x: -Math.sin(angle) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(angle) * Math.cos(pitch)};
      const free = clearDistance(at, away, far, near, ceiling);
      if (free < least) return {angle, pitch, score: free - least};
      const eye = {x: at.x + away.x * free, y: at.y + away.y * free, z: at.z + away.z * free};
      const seen = targets.reduce((sum, {x, y, z, worth}) => {
        const [dx, dy, dz] = [eye.x - x, eye.y - y, eye.z - z];
        const length = Math.hypot(dx, dy, dz) || 1;
        return sum + (worth * clearDistance({x, y, z}, {x: dx / length, y: dy / length, z: dz / length}, length, near, ceiling)) / length;
      }, 0);
      // упрытык да шыльды нічога не прачытаеш
      return {angle, pitch, score: (seen + 2) * (free / far) - Math.abs(Math.sin(side)) * 0.8 - pitch * 0.5};
    })).sort((a, b) => b.score - a.score);
    return {view: {at, angle: best.angle, pitch: best.pitch, distance: far}, score: best.score};
  };
  const seek = (from: Point, {mistress: {position, heading}, solid, ground, area}: PlacardWorld): Seat | null => {
    const best = findSpots(position, heading, solid, ground, area).map(({x, z, cost}) => {
      const {view, score} = viewOf({x, z}, position);
      return {place: {x, z}, view, score: score - cost * 1.5};
    }).sort((a, b) => b.score - a.score).find(({place}) => findPath(from, place, CAT_RADIUS * 0.95, floorOf(ground), area) !== null);
    return best ? {place: best.place, view: best.view, heading: Math.atan2(position.x - best.place.x, position.z - best.place.z), by: {...position}} : null;
  };

  return {
    object,
    /** Кот пакакаў тут. wasAwake — потым застанецца стаяць, інакш пойдзе спаць. */
    give: (name: CatName, mess: string, wasAwake: boolean) => {
      notices.set(name, {mess, wasAwake, seat: null, isNew: true, isGoing: false, isVisible: false, isNear: false, hasMeowed: false, shown: 0, pause: 0, status: ''});
    },
    /** Плакат у зубах: іншага імі не ўзяць. */
    isCarried: (name: CatName) => notices.get(name)?.isVisible === true,
    /** Хто зараз паказвае плакат хазяйцы. */
    get plea(): CatName | null {
      return [...notices].find(([, {isNear}]) => isNear)?.[0] ?? null;
    },
    placeOf: (name: CatName): (Bed & {view: Stage}) | null => {
      const seat = notices.get(name)?.seat;
      if (!seat) return null;
      const {place, heading, view} = seat;
      return {name: 'перад хазяйкай', place: {...place, y: 0}, heading, entrances: [place], pose: 'sit', isInvite: true, isRun: true, patience: PATIENCE, view};
    },
    statusOf: (name: CatName) => notices.get(name)?.status ?? '',
    /** runs — каму бегчы, freed — хто больш не патрэбны каля хазяйкі, asked — што яе папрасілі прыбраць. */
    step: (dt: number, cats: readonly Carrier[], world: PlacardWorld) => {
      const {mistress, isSoiled, ground} = world;
      const runs: CatName[] = [];
      const freed: {name: CatName; wasAwake: boolean}[] = [];
      const asked: string[] = [];
      for (const cat of cats) {
        const {name, position, isComing, isThere, isResting} = cat;
        const notice = notices.get(name);
        if (!notice) continue;
        const isGoing = isComing || isThere;
        // гулец перахапіў ката: потым той застанецца стаяць
        if (notice.isGoing && !isGoing && !isResting) notice.wasAwake = true;
        notice.isGoing = isGoing;
        const free = () => {
          if (isGoing) freed.push({name, wasAwake: notice.wasAwake});
        };
        // яна ўжо туды ідзе; але пакуль стаіць перад плакатам, няхай даглядзіць
        if (!isSoiled(notice.mess) || (mistress.chore === notice.mess && !notice.isNear)) {
          free();
          notices.delete(name);
          continue;
        }
        if (!mistress.canSee) {
          free();
          Object.assign(notice, {seat: null, isGoing: false, isVisible: false, isNear: false, shown: 0, pause: 0, status: ''});
          continue;
        }
        notice.isVisible = isGoing || notice.isNew || !isResting;
        notice.isNear = notice.isVisible && distance(position, mistress.position) < REACH && !isWalledOff(position, mistress.position, ground);
        notice.status = isThere ? 'паказвае плакат хазяйцы' : isComing ? 'бяжыць да хазяйкі з плакатам' : notice.isVisible ? 'трымае плакат для хазяйкі' : '';
        // прабягаючы міма, яшчэ не паказвае
        notice.shown = notice.isNear && !isComing ? notice.shown + dt : 0;
        if (notice.shown > 0 && !notice.hasMeowed) {
          notice.hasMeowed = true;
          onShow(name);
        }
        if (notice.shown > SHOW) {
          asked.push(notice.mess);
          free();
          notices.delete(name);
          continue;
        }
        notice.pause -= dt;
        const {seat} = notice;
        if (notice.pause > 0 || (seat && distance(seat.by, mistress.position) < MOVED) || (isThere && notice.isNear)) continue;
        notice.pause = SEEK_PAUSE;
        notice.seat = seek(position, world);
        if (notice.seat && (notice.isNew || isThere)) runs.push(name);
        else if (!notice.seat) free();
        notice.isNew = false;
      }
      return {runs, freed, asked};
    },
    /** Кожны кадр: плакат едзе разам з мордай. */
    update: (dt: number, mouths: Record<CatName, Point & {y: number}>, headingOf: (name: CatName) => number) => {
      for (const name of ['marusia', 'timka'] as const) {
        const notice = notices.get(name);
        signs[name].update(dt, notice?.isVisible === true, (notice?.shown ?? 0) > 0, mouths[name], headingOf(name));
      }
    },
    reset: () => notices.clear(),
  };
};
