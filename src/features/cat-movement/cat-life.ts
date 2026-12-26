import {isInside, isWalledOff, pushOut} from '../../shared/collision';
import type {Obstacle, Point, Rect} from '../../shared/collision';
import {findPath, pathLength} from '../../shared/path';
import {CAT_RADIUS, isTurning, nextActivity, stepCat} from './cat-motion';
import type {CatState} from './cat-motion';

type Place = Point & {y: number};
/** Месца для сну і пункты на падлозе, з якіх на яго заскокваюць. */
export type Bed = {name: string; place: Place; heading: number; entrances: readonly Point[]; /** Як кот там ляжыць, звычайна клубочкам. */ pose?: 'belly' | 'sit' | 'eat' | 'squat'; /** Туды кот ідзе ахвотней, чым у ложак: да хазяйкі, да міскі, у латок. */ isInvite?: boolean; /** Пакуль кот там, клавішы яго не падымаюць. */ isLocked?: boolean; /** Праз колькі секунд без клавіш ён туды пойдзе. */ patience?: number; /** Туды кот бяжыць, а не ідзе. */ isRun?: boolean};
export type World = {obstacles: readonly Obstacle[]; area: Rect; beds: readonly Bed[]; /** Куды зараз нельга ступіць толькі гэтаму кату. */ fences?: readonly Obstacle[]};
/** face — куды павярнуць морду, калі яна не супадае з кірункам руху. */
export type Input = {direction: Point; face?: number; act: boolean; jump: boolean; /** Махнуў лапай. */ paw?: boolean; /** Кот робіць гэта сам, без гульца. */ isInstinct?: boolean};

type Landing = 'awake' | 'going' | 'asleep';
type Life =
  /** fall — вертыкальная хуткасць у паветры; null, калі кот на апоры */
  | {kind: 'awake'; idle: number; fall: number | null}
  | {kind: 'going'; bed: number; path: Point[]; replan: number}
  | {kind: 'hop'; from: Place; to: Place; time: number; then: Landing; turn: number; bed: number}
  | {kind: 'asleep'; bed: number};
/**
 * naps — колькі разоў ужо клаўся спаць; isRoused — яго разбудзіў другі кот, а гулец яшчэ не кранаў.
 * grudge — колькі секунд яшчэ злуецца; rest — праз колькі секунд зможа махнуць лапай зноў.
 */
export type Cat = {motion: CatState; height: number; life: Life; naps: number; isRoused: boolean; grudge: number; rest: number};

/** Праз колькі секунд без клавіш кот ідзе спаць. Калі яго пасадзілі ці паклалі — даем пабыць даўжэй. */
export const IDLE = {standing: 30, posing: 90, roused: 15, invited: 10} as const;
/** Побач з хазяйкай кот чакае нядоўга і ладкуецца да яе. */
const EAGER = {reach: 1.4, wait: 1.5} as const;
/** Разбуджаны кот злуецца доўга, а той, каму далі лапай, — менш. */
export const GRUDGE = {roused: 7, hit: 4} as const;
/** Спачатку кот мяўкае і толькі потым б'ецца. */
const FIRST_SWAT = 0.9;
const SWAT_PAUSE = 0.75;
const HOP_TIME = 0.6;
const HOP_HEIGHT = 0.5;
const REPLAN = 0.7;
const GRAVITY = 10;
/** Вышыні скачка хапае на кухонную стальніцу (0,905 м). */
const JUMP_SPEED = 4.7;
/** Невялікую прыступку кот пераступае без скачка. */
const STEP_UP = 0.14;
const LEDGE_GRAB = 0.08;
const BODY_HEIGHT = 0.3;
/** Як далёка і высока кот сам заскоквае на мэблю. */
const JUMP_REACH = 1.3;
const JUMP_UP = 0.95;
const STILL: Point = {x: 0, z: 0};

const isWanted = ({act, jump, paw, direction, face}: Input, motion: CatState) => act || jump || paw || Math.hypot(direction.x, direction.z) > 0.01 || isTurning(motion, face);

/** Катом ніхто не гуляе: ён спіць або сам ідзе спаць, па дарозе і скача. */
export const isOnItsOwn = ({life}: Cat) => life.kind === 'asleep' || life.kind === 'going' || (life.kind === 'hop' && life.then !== 'awake');

export const createCat = (motion: CatState): Cat => ({motion, height: 0, life: {kind: 'awake', idle: 0, fall: null}, naps: 0, isRoused: false, grudge: 0, rest: 0});
export const createSleepingCat = (motion: CatState, {place, heading}: Bed, bed = 0): Cat => ({
  motion: {...motion, position: {x: place.x, z: place.z}, heading, activity: 'sleep'}, height: place.y, life: {kind: 'asleep', bed}, naps: 1, isRoused: false, grudge: 0, rest: 0,
});

/** На падлозе кот праходзіць пад сталамі і пераступае праз парогі, таму дарогу шукаем без іх. */
const floors = new WeakMap<readonly Obstacle[], Obstacle[]>();
const floorOf = (obstacles: readonly Obstacle[]) => {
  const floor = floors.get(obstacles) ?? obstacles.filter(({top, passUnder}) => top === undefined || !(top <= STEP_UP || (passUnder && top >= BODY_HEIGHT)));
  floors.set(obstacles, floor);
  return floor;
};

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
/** turn — куды кот глядзіць пасля прызямлення */
const hop = (cat: Cat, to: Place, then: Landing, turn = Math.atan2(to.x - cat.motion.position.x, to.z - cat.motion.position.z), bed = 0): Cat => ({
  ...cat,
  motion: {...cat.motion, velocity: STILL, activity: 'jump'},
  life: {kind: 'hop', from: {...cat.motion.position, y: cat.height}, to, time: 0, then, turn, bed},
});

/** Найбліжэйшае вольнае месца на падлозе, куды можна саскочыць з мэблі. */
const nearestFloor = (from: Point, obstacles: readonly Obstacle[], area: Rect): Point => {
  const isFree = (p: Point) =>
    p.x >= area.minX + CAT_RADIUS && p.x <= area.maxX - CAT_RADIUS && p.z >= area.minZ + CAT_RADIUS && p.z <= area.maxZ - CAT_RADIUS && obstacles.every((o) => pushOut(p, CAT_RADIUS, o) === p) && !isWalledOff(from, p, obstacles);
  for (let reach = 0.1; reach < 3; reach += 0.06)
    for (let i = 0; i < 24; i++) {
      const p = {x: from.x + Math.cos((i * Math.PI) / 12) * reach, z: from.z + Math.sin((i * Math.PI) / 12) * reach};
      if (isFree(p)) return p;
    }
  return from;
};

/** Куды кот заскочыць па адной клавішы: бліжэйшая паверхня перад ім, не занятая другім катом. */
const findLanding = ({motion, height}: Cat, direction: Point, obstacles: readonly Obstacle[], friend: Cat): (Place & {turn?: number}) | null => {
  const {position, heading} = motion;
  if (obstacles.some((o) => o.passUnder && height < o.top! && isInside(position, o))) return null;
  const size = Math.hypot(direction.x, direction.z);
  const facing = size > 0.01 ? {x: direction.x / size, z: direction.z / size} : {x: Math.sin(heading), z: Math.cos(heading)};
  let best: (Place & {turn?: number}) | null = null;
  let bestReach: number = JUMP_REACH;
  for (const surface of obstacles) {
    const {top} = surface;
    if (top === undefined || surface.isPit || top < height + STEP_UP || top > height + JUMP_UP || isInside(position, surface)) continue;
    const rect = surface.kind === 'box' ? surface : {minX: surface.x - surface.radius * 0.6, maxX: surface.x + surface.radius * 0.6, minZ: surface.z - surface.radius * 0.6, maxZ: surface.z + surface.radius * 0.6};
    const clamp = (value: number, min: number, max: number) => {
      const inset = Math.min(0.18, (max - min) / 2);
      return Math.min(max - inset, Math.max(min + inset, value));
    };
    // на вузкай паверхні кот становіцца ўздоўж яе, а не носам у сцяну
    const [width, depth] = [rect.maxX - rect.minX, rect.maxZ - rect.minZ];
    const isNarrow = Math.max(width, depth) > 1 && Math.min(width, depth) < 0.8;
    const turn = !isNarrow ? undefined : depth > width ? (facing.z < 0 ? Math.PI : 0) : (Math.sign(facing.x) || 1) * (Math.PI / 2);
    // калі месца занятае, кот прызямляецца крыху збоку
    for (const [dx, dz] of [[0, 0], [0, 0.45], [0, -0.45], [0.45, 0], [-0.45, 0]]) {
      const spot = {x: clamp(position.x + dx, rect.minX, rect.maxX), z: clamp(position.z + dz, rect.minZ, rect.maxZ)};
      const reach = distance(position, spot);
      const isAhead = (spot.x - position.x) * facing.x + (spot.z - position.z) * facing.z > reach * 0.35;
      const isTaken = Math.abs(friend.height - top) < 0.3 && distance(friend.motion.position, spot) < 0.38;
      if (isAhead && !isTaken && reach < bestReach && !isWalledOff(position, spot, obstacles)) [best, bestReach] = [{...spot, y: top, turn: surface.turn ?? turn}, reach];
    }
  }
  return best;
};

const stepAwake = (cat: Cat, input: Input, dt: number, obstacles: readonly Obstacle[], area: Rect, fences: readonly Obstacle[]): Cat => {
  if (cat.life.kind !== 'awake') return cat;
  const wanted = isWanted(input, cat.motion);
  const idle = wanted || cat.life.fall !== null ? 0 : cat.life.idle + dt;
  let {fall} = cat.life;
  let {height} = cat;
  if (fall === null && input.jump) fall = JUMP_SPEED;
  // з мыйкі кот выскоквае проста праз яе край
  const step = fall === null || obstacles.some((o) => o.isPit && Math.abs(height - o.top!) < 0.2 && isInside(cat.motion.position, o)) ? STEP_UP : LEDGE_GRAB;
  const blocking = obstacles.filter(({top, passUnder}) => top === undefined || (height < top - step && !(passUnder && height <= top - BODY_HEIGHT)));
  const acted = input.act && fall === null ? {...cat.motion, activity: nextActivity(cat.motion.activity)} : cat.motion;
  const motion = stepCat(acted, input.direction, dt, blocking, area, height < 0.05, input.face, fences);

  const under = obstacles.filter((o) => o.top !== undefined && isInside(motion.position, o));
  const pit = under.find((o) => o.isPit && o.top! <= height + step);
  const support = pit?.top ?? Math.max(0, ...under.map(({top}) => top!).filter((top) => top <= height + step));
  if (fall === null) {
    if (support < height - STEP_UP) fall = 0;
    else height += (support - height) * (1 - Math.exp(-dt * 25));
  }
  if (fall !== null) {
    fall -= GRAVITY * dt;
    height += fall * dt;
    // пад сталом кот б'ецца галавой і не праскоквае праз стальніцу
    const ceiling = Math.min(...under.filter(({top, passUnder}) => passUnder && cat.height < top! - step).map(({top}) => top! - BODY_HEIGHT));
    if (height > ceiling) [height, fall] = [ceiling, Math.min(0, fall)];
    if (fall <= 0 && height <= support) return {...cat, motion: {...motion, activity: 'stand'}, height: support, life: {kind: 'awake', idle, fall: null}};
    return {...cat, motion: {...motion, activity: 'jump'}, height, life: {kind: 'awake', idle, fall}};
  }
  return {...cat, motion, height, life: {kind: 'awake', idle, fall}};
};

/** Ці ляжаць кот і месца для сну побач на адной мэблі: тады саскокваць на падлогу не трэба. */
const isBeside = ({motion: {position}, height}: Cat, {place}: Bed) => height > 0.05 && Math.abs(height - place.y) < 0.35 && distance(position, place) < 1.8 && Math.abs(position.x - place.x) < 0.7;

/** Кот скача ў гэты пункт і пасля глядзіць у бок turn. */
export const leap = (cat: Cat, to: Place, turn: number): Cat => hop(cat, to, 'awake', turn);

/** Кот ідзе туды, дзе яго чакаюць, а калі такога месца няма — спаць: звычайна на ложак, кожны трэці раз — на канапу. Калі ён ужо побач з адным з месцаў, кладзецца там. */
export const goToBed = (cat: Cat, beds: readonly Bed[]): Cat => {
  const near = beds.findIndex((bed) => isBeside(cat, bed));
  const invite = beds.findIndex(({isInvite}) => isInvite);
  const bed = invite >= 0 ? invite : near >= 0 ? near : cat.naps % 3 === 2 ? 1 : 0;
  return {...cat, naps: cat.naps + (invite >= 0 ? 0 : 1), motion: {...cat.motion, activity: 'stand'}, life: {kind: 'going', bed, path: [], replan: 0}};
};

/** Соннага ката патурбавалі: ён устае злы і паварочваецца да таго, хто перашкодзіў. */
export const rouse = (cat: Cat, by: Point): Cat => {
  if (cat.life.kind !== 'asleep') return cat;
  const {position} = cat.motion;
  return {...cat, isRoused: true, grudge: GRUDGE.roused, rest: FIRST_SWAT, motion: {...cat.motion, heading: Math.atan2(by.x - position.x, by.z - position.z), activity: 'sit'}, life: {kind: 'awake', idle: 0, fall: null}};
};

/** Кату далі лапай: ён адлятае ад таго, хто ўдарыў, і сам пачынае злавацца. */
export const knock = (cat: Cat, by: Point, force: number): Cat => {
  if (cat.life.kind !== 'awake') return cat;
  const {position, velocity} = cat.motion;
  const [dx, dz] = [position.x - by.x, position.z - by.z];
  const length = Math.hypot(dx, dz) || 1;
  return {
    ...cat, grudge: Math.max(cat.grudge, GRUDGE.hit), life: {...cat.life, idle: 0},
    motion: {...cat.motion, activity: 'stand', velocity: {x: velocity.x + (dx / length) * force, z: velocity.z + (dz / length) * force}},
  };
};

export const stepLife = (state: Cat, input: Input, dt: number, world: World, friend: Cat): Cat => {
  const wanted = isWanted(input, state.motion);
  const isRoused = state.isRoused && (!wanted || input.isInstinct === true);
  const cat = {...state, isRoused, grudge: Math.max(0, state.grudge - dt), rest: input.paw ? SWAT_PAUSE : Math.max(0, state.rest - dt)};
  const {motion, life} = cat;
  const {beds, area} = world;
  const {fences = []} = world;
  const moving: Obstacle[] = Math.abs(friend.height - cat.height) < 0.35 ? [{kind: 'circle', ...friend.motion.position, radius: CAT_RADIUS * 0.8}] : [];
  const obstacles = [...world.obstacles, ...moving];

  switch (life.kind) {
    case 'asleep': {
      const bed = beds[life.bed] as Bed | undefined;
      // хазяйка села і чакае, або ўстала і месца больш няма
      if (!wanted || bed?.isLocked) return !bed || (!bed.isInvite && beds.some(({isInvite}) => isInvite)) ? goToBed(cat, beds) : cat;
      // з каленяў і канапы побач з ёй кот саскоквае на падлогу
      if (cat.height > STEP_UP && (!bed || bed.isInvite)) return hop(cat, {...nearestFloor(motion.position, [...obstacles, ...fences], area), y: 0}, 'awake');
      return stepAwake({...cat, motion: {...motion, activity: 'stand'}, life: {kind: 'awake', idle: 0, fall: null}}, {...input, act: false}, dt, obstacles, area, fences);
    }
    case 'hop': {
      const time = Math.min(1, life.time + dt / HOP_TIME);
      const {from, to} = life;
      if (time >= 1)
        return {
          ...cat,
          motion: {position: {x: to.x, z: to.z}, velocity: STILL, heading: life.turn, activity: life.then === 'asleep' ? beds[life.bed]?.pose ?? 'sleep' : 'stand'},
          height: to.y,
          life: life.then === 'asleep' ? {kind: 'asleep', bed: life.bed} : life.then === 'going' ? {kind: 'going', bed: life.bed, path: [], replan: 0} : {kind: 'awake', idle: 0, fall: null},
        };
      const ahead = Math.atan2(to.x - from.x, to.z - from.z);
      const twist = Math.atan2(Math.sin(life.turn - ahead), Math.cos(life.turn - ahead));
      const heading = ahead + twist * Math.max(0, time * 2 - 1);
      return {
        ...cat,
        motion: {...motion, position: {x: from.x + (to.x - from.x) * time, z: from.z + (to.z - from.z) * time}, heading},
        height: from.y + (to.y - from.y) * time + Math.sin(time * Math.PI) * HOP_HEIGHT,
        life: {...life, time},
      };
    }
    case 'going': {
      if (wanted) return stepAwake({...cat, life: {kind: 'awake', idle: 0, fall: null}}, input, dt, obstacles, area, fences);
      const {position} = motion;
      const bed = beds[life.bed] as Bed | undefined;
      if (!bed) return goToBed(cat, beds);
      const isBedFree = distance(friend.motion.position, bed.place) > 0.32 || friend.height < 0.3;
      if (cat.height > STEP_UP) {
        // ужо на ложку ці канапе — проста кладзецца на сваё месца, інакш спачатку саскоквае
        if (isBeside(cat, bed)) return isBedFree ? hop(cat, bed.place, 'asleep', bed.heading, life.bed) : cat;
        return hop(cat, {...nearestFloor(position, [...obstacles, ...fences], area), y: 0}, 'going', undefined, life.bed);
      }
      // месца на падлозе: проста сядае
      if (bed.place.y <= STEP_UP && distance(bed.place, position) < 0.1) {
        const turn = Math.atan2(Math.sin(bed.heading - motion.heading), Math.cos(bed.heading - motion.heading));
        // апошнія сантыметры дакрочвае, каб морда была роўна над міскай
        const left = distance(bed.place, position);
        const share = left > 0 ? Math.min(1, (dt * 0.25) / left) : 1;
        const stepped = {x: position.x + (bed.place.x - position.x) * share, z: position.z + (bed.place.z - position.z) * share};
        if (Math.abs(turn) > 0.05 || share < 1) return {...cat, motion: {...motion, position: stepped, velocity: STILL, heading: motion.heading + Math.sign(turn) * Math.min(Math.abs(turn), dt * 4)}};
        return {...cat, height: bed.place.y, motion: {...motion, position: {x: bed.place.x, z: bed.place.z}, velocity: STILL, activity: bed.pose ?? 'sleep'}, life: {kind: 'asleep', bed: life.bed}};
      }
      if (bed.place.y > STEP_UP && isBedFree && bed.entrances.some((entrance) => distance(entrance, position) < 0.12)) return hop(cat, bed.place, 'asleep', bed.heading, life.bed);
      let {path, replan} = life;
      replan -= dt;
      if (replan <= 0) {
        // шлях лічым нанова: другі кот мог перагарадзіць праход
        const routes = bed.entrances.map((entrance) => findPath(position, entrance, CAT_RADIUS * 0.95, floorOf(world.obstacles), area, [...moving, ...fences])).filter((route) => route !== null);
        path = routes.sort((a, b) => pathLength(position, a) - pathLength(position, b))[0] ?? [];
        replan = REPLAN;
      }
      while (path.length > 1 && distance(path[0], position) < 0.1) path = path.slice(1);
      const next = path[0];
      const far = next ? distance(next, position) : 0;
      const pace = bed.isRun ? 1 : 0.7;
      const direction = next && far > 0.02 ? {x: ((next.x - position.x) / far) * pace, z: ((next.z - position.z) / far) * pace} : STILL;
      const walked = stepCat(motion, direction, dt, [...floorOf(world.obstacles), ...moving], area, false, undefined, fences);
      const sill = Math.max(0, ...world.obstacles.filter((o) => o.top !== undefined && o.top <= STEP_UP && isInside(walked.position, o)).map(({top}) => top!));
      return {...cat, motion: walked, height: cat.height + (sill - cat.height) * (1 - Math.exp(-dt * 25)), life: {...life, path, replan}};
    }
    case 'awake': {
      if (input.jump && life.fall === null) {
        const landing = findLanding(cat, input.direction, world.obstacles, friend);
        if (landing) return hop(cat, landing, 'awake', landing.turn);
      }
      const next = stepAwake(cat, input, dt, obstacles, area, fences);
      if (next.life.kind !== 'awake' || wanted) return next;
      const invite = beds.find(({isInvite}) => isInvite);
      const isEager = invite && !next.isRoused && next.grudge === 0;
      const patience = isEager ? (distance(next.motion.position, invite.place) < EAGER.reach ? EAGER.wait : invite.patience ?? IDLE.invited) : next.isRoused ? IDLE.roused : next.motion.activity === 'stand' ? IDLE.standing : IDLE.posing;
      return next.life.idle > patience ? goToBed(next, beds) : next;
    }
  }
};
