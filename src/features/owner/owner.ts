import {angleTo} from '../../shared/angle';
import type {Obstacle, Point, Rect} from '../../shared/collision';
import {findPath} from '../../shared/path';
import {TABLE} from '../apartment';
import type {CatName} from '../art-style';
import {pickFavourite} from './attention';
import {CHORE, pickChore, RAGE} from './chores';
import type {Chore, Job} from './chores';
import type {Expression} from './face';
import type {Posture} from './figure';
import {LEAD_SPEED, stroll} from './lead';
import type {Lead} from './lead';
import {STATIONS} from './stations';
import type {Errand, Station} from './stations';
import {createWalk, isOut, planWalk, stepWalk, WALKS} from './walk';
import type {Walk} from './walk';

/**
 * isStill — кот не бяжыць, не шкодзіць і не злуецца, таму яго можна пагладзіць.
 * isGuest — прыйшоў па запрашэнні і ўладкаваўся; isIdle — ім ніхто не гуляе, можа прыйсці сам.
 */
export type SeenCat = Point & {name: CatName; y: number; isStill: boolean; isGuest: boolean; isIdle: boolean};
export type OwnerWorld = {cats: readonly SeenCat[]; /** Шкала хазяйкі ад 0 да 100. */ anger: number; isEvening: boolean; /** Нешта тэрміновае: кур'ер званіў ці бяжыць вада. */ summons?: 'door' | 'sink' | null; /** Толькі што з працоўнага стала нешта ўпала. */ hasFallen?: boolean; /** Рэчы з працоўнага стала ляжаць на падлозе. */ isDeskMessy?: boolean; /** На клавіятуры кот або яна на падлозе: друкаваць няма на чым. */ isKeyboardTaken?: boolean; /** Хатнія справы, самая важная першая. */ jobs?: readonly Job[]; /** Гэты кот побач паказвае ёй плакат: яна спыняецца і глядзіць. */ plea?: CatName | null; /** 0..1 — наколькі адчыненыя ўваходныя дзверы. */ door?: number; /** Яе вядзе гулец: сама яна спраў не выбірае. */ lead?: Lead; obstacles: readonly Obstacle[]; area: Rect};

/** Колькі секунд удзень яна працуе за кампутарам, накрывае на стол і есць. Увечары глядзіць тэлявізар. */
export const DURATION = {work: 110, table: 25, meal: 45} as const;
type Task = keyof typeof DURATION;
const NEXT: Record<Task, Task> = {work: 'table', table: 'meal', meal: 'work'};
/** Як часта Цімка просіць расчасаць, колькі мяўкае і колькі яго чэшуць, секунды. */
export const BRUSHING = {every: 90, ask: 5, last: 14, patience: 60} as const;
/** Як часта Цімка прыходзіць на клавіятуру, колькі там сядзіць і колькі яна чакае, пакуль дойдзе, секунды. */
export const VISITING = {every: 200, first: 25, last: 28, patience: 40} as const;
/** Колькі секунд Маруся ляжыць ля тэлявізара, недаступная для клавіш, і праз колькі прыходзіць зноў. */
export const CUDDLE = {last: 60, pause: 90} as const;
/** Рэчы ўпалі з працоўнага стала: колькі секунд яна сварыцца, колькі збірае і калі рэчы вяртаюцца на стол. */
export const TIDYING = {scold: 3.5, pick: 2.6, lift: 4.6, /** Куды яна нахіляецца: паміж сталом і ложкам. */ heading: -0.5} as const;
/** Колькі секунд варыцца і колькі яна есць уху. */
export const SOUP = {cook: 24, eat: 40} as const;
/** Колькі секунд яна глядзіць на вінаватага пасля шкоды. */
export const ALERT_TIME = 6;
export const PET_DELAY = 0.7;

const EYES = 1.55;
/** Здалёк яна заўважае ката, толькі калі нешта пачула. */
const NOTICE = 2.6;
const HEAR = 6;
/** Дакуль яна дацягваецца да ката. */
const PET_REACH = 0.64;
const DESK_REACH = 0.72;
/** Калі яна ўжо злуецца, не гладзіць і не чэша. */
const PET_ANGER = 30;
const HEAD_TURN = 1.05;
const TURN_SPEED = 2.6;
const WALK_SPEED = 0.85;
export const OWNER_RADIUS = 0.16;
const RADIUS = OWNER_RADIUS;
/** Дакуль яна дацягваецца да ката, калі гулец просіць яго пагладзіць. */
const LEAD_REACH = 0.95;
const SIT_TIME = 1.1;

export type Owner = {
  position: Point; heading: number; speed: number;
  /** Куды ідзе, дзе знаходзіцца і колькі секунд занятая. */
  errand: Errand; place: Errand; busy: number; path: Point[];
  /** Дзённая справа і колькі секунд на яе ўжо пайшло: пасля кур'ера ці вады яна да яе вяртаецца. */
  task: Task; spent: number;
  /** 0 — стаіць, 1 — сядзіць. */
  seat: number;
  yaw: number; pitch: number; alert: number; anger: number; posture: Posture; expression: Expression;
  /** Каго гладзіць або чэша, і колькі секунд кот стаіць побач. */
  pet: CatName | null; beside: number;
  /** Цімка просіць расчасаць: since — колькі часу пасля мінулага разу, call — колькі ідзе ці чакае, waited — колькі сядзіць побач. */
  since: number; call: number | null; waited: number; isBrushing: boolean;
  /** Цімка на клавіятуры: sinceVisit — колькі часу пасля мінулага разу, visit — колькі ідзе туды, stayed — колькі ўжо сядзіць. */
  sinceVisit: number; visit: number | null; stayed: number;
  /** Маруся ля тэлявізара: колькі секунд ужо ляжыць, а адмоўнае — колькі засталося да наступнага разу. */
  cuddle: number;
  /** Уха з рыбкі, якую прынёс кот: spent — колькі секунд яе вараць ці ядуць. */
  dish: {stage: 'cook' | 'eat'; spent: number} | null;
  walk: Walk;
  /** Колькі секунд яна сварыцца і збірае рэчы каля працоўнага стала. null — там парадак. */
  mess: number | null;
  /** Хатняя справа, колькі секунд яна яе робіць, колькі часу пасля мінулай і да чаго яна не дацягнулася. */
  chore: Chore | null; worked: number; sinceChore: number; skipped: readonly string[];
  /** У лютасці: бегае і прыбірае за катамі, пакуль не стане чыста. */
  isRaging: boolean;
};
export const createOwner = (task: Task = 'work'): Owner => ({
  position: STATIONS[task].seat ?? STATIONS[task].stand, heading: STATIONS[task].heading, speed: 0, errand: task, place: task, busy: 0, path: [], task, spent: 0, seat: STATIONS[task].seat ? 1 : 0,
  yaw: 0, pitch: 0, alert: 0, anger: 0, posture: task === 'table' ? 'busy' : task, expression: 'calm', pet: null, beside: 0, since: BRUSHING.every - 25, call: null, waited: 0, isBrushing: false,
  sinceVisit: VISITING.every - VISITING.first, visit: null, stayed: 0, cuddle: 0, dish: null, walk: createWalk(), mess: null,
  chore: null, worked: 0, sinceChore: 0, skipped: [], isRaging: false,
});
/** Кот аддаў ёй рыбку: яна больш не сварыцца, а шпацыр пачакае. Калі ўха ўжо варыцца, рыбка ідзе ў тую ж каструлю. */
export const takeFish = (owner: Owner): Owner => ({...owner, alert: 0, mess: null, walk: owner.walk.stage === 'dress' ? {stage: 'home', time: 0, since: WALKS.every - WALKS.first} : owner.walk, dish: owner.dish?.stage === 'cook' ? owner.dish : {stage: 'cook', spent: 0}});

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const faceOf = (anger: number, isAlert: boolean): Expression => (anger >= PET_ANGER ? 'angry' : isAlert || anger >= 5 ? 'wary' : 'calm');

/** Пад сталамі чалавек не ходзіць, таму для яе яны суцэльныя. */
const solids = new WeakMap<readonly Obstacle[], Obstacle[]>();
/** Кожны прадмет ператвараем адзін раз: па ім пошук шляху пазнае, што мэбля тая самая. */
const solidThings = new WeakMap<Obstacle, Obstacle>();
const solidThing = (obstacle: Obstacle) => {
  const known = solidThings.get(obstacle) ?? {...obstacle, passUnder: false};
  solidThings.set(obstacle, known);
  return known;
};
export const solidOf = (obstacles: readonly Obstacle[]) => {
  const known = solids.get(obstacles) ?? obstacles.map(solidThing);
  solids.set(obstacles, known);
  return known;
};

/** Што яна робіць далей. Пакуль злуецца на шкоду ці Цімка просіць яго расчасаць, спраў не мяняе. */
const pickErrand = ({errand, task, call, alert, dish, walk, chore}: Owner, isEvening: boolean, summons: Errand | null, lead?: Lead): Errand => {
  if (isOut(walk)) return 'walk';
  // распранаецца, а потым слухаецца
  if (lead) return walk.stage !== 'home' ? 'walk' : lead.errand === 'chore' && !chore ? 'free' : lead.errand;
  if (alert > 0) return errand;
  if (summons) return summons;
  if (chore) return 'chore';
  if (walk.stage !== 'home') return 'walk';
  if (dish) return dish.stage === 'cook' ? 'cook' : 'meal';
  if (isEvening) return 'tv';
  if (call !== null) return errand;
  return task;
};
/** Зварыла — ідзе есці. Пасля ўхі абедаць ужо не трэба, таму вяртаецца да працы. */
const stepDish = (owner: Owner, dt: number): Owner => {
  const {dish, place, errand, seat, alert, task} = owner;
  if (!dish || alert > 0 || place !== errand || place !== (dish.stage === 'cook' ? 'cook' : 'meal') || (dish.stage === 'eat' && seat < 1)) return owner;
  const spent = dish.spent + dt;
  if (spent < SOUP[dish.stage]) return {...owner, dish: {...dish, spent}};
  if (dish.stage === 'cook') return {...owner, dish: {stage: 'eat', spent: 0}};
  return task === 'work' ? {...owner, dish: null} : {...owner, dish: null, task: 'work', spent: 0};
};
/** Час справы ідзе, толькі пакуль яна сапраўды ёй занятая. Пакуль яе вядзе гулец, справы дня чакаюць. */
const stepTask = (owner: Owner, isLed: boolean, dt: number): Owner => {
  const {task, place, errand, call, visit, alert, dish} = owner;
  if (dish) return stepDish(owner, dt);
  if (isLed) return owner;
  if (owner.mess !== null) return owner;
  if (place !== task || errand !== task || alert > 0) return owner;
  const spent = owner.spent + dt;
  return spent > DURATION[task] && call === null && visit === null ? {...owner, task: NEXT[task], spent: 0} : {...owner, spent};
};

/** Са стала, за якім яна працуе, нешта скінулі: устае, сварыцца на ката і збірае рэчы. Так жа збірае, калі вярнулася да працы, а рэчы ляжаць. */
const stepMess = ({mess, place, errand, seat, alert}: Owner, {hasFallen, isDeskMessy}: OwnerWorld, dt: number): number | null => {
  if (place !== 'work' || errand !== 'work') return null;
  if (hasFallen) return mess !== null && mess < TIDYING.scold ? mess : 0;
  if (mess === null) return isDeskMessy && alert === 0 ? TIDYING.scold : null;
  const time = seat === 0 ? mess + dt : mess;
  return time > TIDYING.scold + TIDYING.pick ? null : time;
};

/** Дзе яна цяпер спынілася: у хатняй справы месца кожны раз сваё. */
const stationOf = ({place, chore, position, heading}: Owner): Station => (place !== 'chore' && place !== 'free' ? STATIONS[place] : (place === 'chore' && chore) || {stand: position, heading});
const isArrived = ({place, errand, chore, position}: Owner) => place === errand && (errand !== 'chore' || (chore !== null && distance(position, chore.stand) < 0.05));

/** Хатнія справы: бярэ наступную, калі вольная, а ў лютасці — адну за адной, і больш нічога не робіць. */
const stepChore = (state: Owner, {jobs = [], obstacles, area, cats, summons, lead, plea}: OwnerWorld, dt: number): Owner => {
  // справу выбраў гулец; новая пачынаецца нанова
  const owner = lead ? {...state, chore: lead.chore, worked: lead.chore && lead.chore.id === state.chore?.id ? state.worked : 0} : state;
  const {chore, seat, alert, walk} = owner;
  const isFurious = !lead && (owner.isRaging || owner.anger >= RAGE.from);
  if (lead && !chore) return {...owner, sinceChore: owner.sinceChore + dt, isRaging: false};
  if (chore) {
    const isWorking = owner.errand === 'chore' && isArrived(owner) && seat === 0 && alert === 0;
    const worked = isWorking ? owner.worked + dt * (owner.isRaging ? RAGE.haste : 1) : owner.worked;
    return worked < CHORE.last ? {...owner, worked, isRaging: isFurious} : {...owner, chore: null, worked: 0, sinceChore: 0, skipped: []};
  }
  const sinceChore = owner.sinceChore + dt;
  const canStart = alert === 0 && owner.mess === null && !summons && !plea && walk.stage === 'home';
  const isFree = canStart && !owner.dish && owner.call === null && owner.visit === null && !owner.pet && !cats.some(({isGuest}) => isGuest);
  // дзеля просьбы ката кідае і абед, і каструлю, і другога ката
  const asked = canStart ? jobs.filter(({id, isAsked}) => isAsked && !owner.skipped.includes(id)) : [];
  if (!isFurious && !isFree && !asked.length) return {...owner, sinceChore};
  const ready = isFurious ? jobs : asked.length ? asked : sinceChore > CHORE.pause ? jobs : jobs.filter(({isUrgent}) => isUrgent);
  if (!ready.length) return {...owner, sinceChore, skipped: jobs.length ? owner.skipped : [], isRaging: false};
  const next = pickChore(ready, isFurious, owner.skipped, owner.position, RADIUS, solidOf(obstacles), area);
  // да нечага не дацягнулася — на наступным кроку паспрабуе іншае
  const isStuck = !next.chore && next.skipped === owner.skipped;
  return {...owner, ...next, worked: 0, sinceChore, isRaging: isFurious && !isStuck};
};

/** Устае, ідзе, садзіцца. */
const move = (owner: Owner, {obstacles, area, lead, plea}: OwnerWorld, dt: number): Owner => {
  const {errand, seat, position, heading} = owner;
  const station = stationOf(owner);
  const face = (goal: number, speed = TURN_SPEED) => {
    const turn = angleTo(heading, goal);
    return {heading: heading + Math.sign(turn) * Math.min(Math.abs(turn), speed * dt), isFacing: Math.abs(turn) < 0.5};
  };
  const settle = (next: number): Owner => {
    const t = next * next * (3 - 2 * next);
    const to = station.seat ?? station.stand;
    return {...owner, seat: next, speed: 0, position: {x: station.stand.x + (to.x - station.stand.x) * t, z: station.stand.z + (to.z - station.stand.z) * t}, heading: face(station.heading).heading};
  };
  // спачатку ўстае, а потым ідзе па клавішах
  if (errand === 'free') return seat > 0 ? settle(Math.max(0, seat - dt / SIT_TIME)) : stroll({...owner, place: 'free', path: [], busy: 0}, lead ?? {direction: {x: 0, z: 0}}, RADIUS, solidOf(obstacles), area, dt);
  if (isArrived(owner)) {
    if (!station.seat) return {...owner, speed: 0};
    if (owner.mess !== null) return seat > 0 ? settle(Math.max(0, seat - dt / SIT_TIME)) : {...owner, speed: 0};
    if (owner.alert > 0 && seat === 0) return {...owner, speed: 0};
    return Math.abs(angleTo(heading, station.heading)) > 0.05 && seat === 0 ? {...owner, speed: 0, heading: face(station.heading).heading} : settle(Math.min(1, seat + dt / SIT_TIME));
  }
  if (seat > 0) return settle(Math.max(0, seat - dt / SIT_TIME));
  // перад ёй кот з плакатам: спыняецца паглядзець
  if (owner.alert > 0 || (plea && !lead && !owner.isRaging)) return {...owner, speed: 0};
  const goal = errand === 'chore' ? owner.chore!.stand : STATIONS[errand].stand;
  let path = owner.path.length ? owner.path : findPath(position, goal, RADIUS, solidOf(obstacles), area) ?? [goal];
  while (path.length > 1 && distance(path[0], position) < 0.06) path = path.slice(1);
  const [next] = path;
  const left = distance(next, position);
  if (path.length === 1 && left < 0.03) return {...owner, position: goal, place: errand, busy: 0, path: [], speed: 0};
  const turned = face(Math.atan2(next.x - position.x, next.z - position.z), TURN_SPEED * (owner.isRaging || lead ? 3.2 : 1.7));
  const step = turned.isFacing ? Math.min(left, (owner.isRaging ? RAGE.speed : lead ? LEAD_SPEED : WALK_SPEED) * dt) : 0;
  return {...owner, path, heading: turned.heading, speed: step / dt, position: {x: position.x + ((next.x - position.x) / (left || 1)) * step, z: position.z + ((next.z - position.z) / (left || 1)) * step}};
};

/** Цімка час ад часу прыходзіць, каб яго расчасалі. */
const askForBrush = (owner: Owner, timka: SeenCat | undefined, dt: number): Owner => {
  const since = owner.since + dt;
  const isReady = owner.place === 'table' && owner.errand === 'table' && owner.alert === 0 && owner.anger < PET_ANGER;
  const stop = {...owner, call: null, waited: 0, isBrushing: false};
  // пакуль яна гладзіць Марусю, Цімка чакае
  const isTaken = owner.pet === 'marusia';
  if (owner.call === null) return isReady && !isTaken && since > BRUSHING.every && timka?.isIdle ? {...owner, since, call: 0} : {...owner, since};
  const call = owner.call + dt;
  // ім пачалі гуляць, яна раззлавалася або ён так і не дайшоў
  if (!isReady || !timka || !(timka.isIdle || timka.isGuest) || (!timka.isGuest && call > BRUSHING.patience)) return {...stop, since: BRUSHING.every / 2};
  const waited = !timka.isGuest ? 0 : isTaken && !owner.isBrushing ? Math.min(BRUSHING.ask, owner.waited + dt) : owner.waited + dt;
  return waited > BRUSHING.ask + BRUSHING.last ? {...stop, since: 0} : {...owner, since, call, waited, isBrushing: waited > BRUSHING.ask};
};

/** Часам, пакуль яна працуе, Цімка сам прыходзіць і садзіцца на клавіятуру. */
const comeToDesk = (owner: Owner, timka: SeenCat | undefined, isFree: boolean, dt: number): Owner => {
  const sinceVisit = owner.sinceVisit + dt;
  const isReady = owner.place === 'work' && owner.errand === 'work' && owner.seat === 1 && owner.alert === 0 && owner.anger < PET_ANGER;
  if (owner.visit === null) return isReady && isFree && sinceVisit > VISITING.every && timka?.isIdle ? {...owner, sinceVisit, visit: 0} : {...owner, sinceVisit};
  const visit = owner.visit + dt;
  const stop = {...owner, visit: null, stayed: 0};
  // ім пачалі гуляць, яна ўстала або ён не дайшоў
  if (!isReady || !timka || !(timka.isIdle || timka.isGuest) || (!timka.isGuest && visit > VISITING.patience)) return {...stop, sinceVisit: VISITING.every / 2};
  const stayed = timka.isGuest ? owner.stayed + dt : 0;
  return stayed > VISITING.last ? {...stop, sinceVisit: 0} : {...owner, sinceVisit, visit, stayed};
};

/** Вечар доўгі, таму ля тэлявізара Маруся ляжыць не ўвесь час: інакш ёю нельга было б гуляць. */
const stepCuddle = (owner: Owner, marusia: SeenCat | undefined, dt: number): number => {
  const {cuddle, place, errand} = owner;
  if (cuddle < 0) return Math.min(0, cuddle + dt);
  if (place !== 'tv' || errand !== 'tv' || !marusia?.isGuest) return 0;
  return cuddle + dt > CUDDLE.last ? -CUDDLE.pause : cuddle + dt;
};

export const stepOwner = (state: Owner, world: OwnerWorld, dt: number): Owner => {
  const {cats, anger, lead} = world;
  // за дзвярыма яна нічога не бачыць і не чуе
  if (isOut(state.walk)) return {...stepWalk(state, {isAtDoor: true, door: world.door ?? 1}, dt), errand: 'walk', place: 'walk', path: [], seat: 0, anger, alert: 0, mess: null, chore: null, worked: 0, isRaging: false, pet: null, beside: 0, yaw: 0, pitch: 0, posture: 'stand', expression: 'calm'};
  // калі яе вядзе гулец, і ў лютасці не стаіць і не сварыцца, а бяжыць прыбіраць
  const alert = state.isRaging || lead ? 0 : anger > state.anger + 0.5 ? ALERT_TIME : Math.max(0, state.alert - dt);
  const mess = state.isRaging || lead ? null : stepMess({...state, alert}, world, dt);
  const isAlert = mess === null ? alert > 0 : mess < TIDYING.scold;
  const isPicking = mess !== null && !isAlert;
  const timka = cats.find(({name}) => name === 'timka');
  const chored = stepChore({...state, alert, mess, anger}, world, dt);
  const asked = stepTask(comeToDesk(askForBrush({...chored, busy: state.busy + dt}, timka, dt), timka, !world.isKeyboardTaken, dt), lead !== undefined, dt);
  // на шпацыр ідзе, калі нікога не гладзіць, нічога не варыць і не злуецца
  const isFree = !lead && !world.plea && !isAlert && !isPicking && !world.summons && anger < PET_ANGER && !state.pet && !asked.chore && !asked.dish && asked.call === null && asked.visit === null && state.place === state.errand && !cats.some(({isGuest}) => isGuest);
  asked.walk = lead && asked.walk.stage === 'dress' ? {...asked.walk, stage: 'home', time: 0} : planWalk(asked.walk, isFree, dt);
  const errand = pickErrand(asked, world.isEvening, world.summons ?? null, lead);
  const moved = move({...asked, errand, path: errand === asked.errand && asked.chore === state.chore ? asked.path : []}, world, dt);
  const owner = stepWalk(moved, {isAtDoor: moved.place === 'walk' && errand === 'walk' && !isAlert, door: world.door ?? 1}, dt);
  const {position, seat} = owner;
  const {heading: ahead, seat: chair} = stationOf(owner);
  /** Каго гладзіць, выбраў гулец. */
  const wish = errand === 'free' && seat === 0 ? lead?.pet ?? null : null;
  const isStanding = errand === 'free' ? wish !== null : isArrived(owner) && !chair;
  // хатняя справа: рукі занятыя, глядзіць на яе, а не на катоў
  const isChoring = errand === 'chore' && isStanding && !isAlert;

  const reach = (cat: SeenCat) => distance(cat, position);
  const guest = cats.find((cat) => cat.isGuest && reach(cat) < 1);
  // за кампутарам дастае толькі да ката на стале
  const isAtDesk = owner.place === 'work' && errand === 'work' && seat === 1;
  // кур'ер ці вада важнейшыя, каля пліты рукі занятыя; пад сталом ката не дастаць
  const canPet = (cat: SeenCat) => errand === 'free' || errand === 'notes' ? wish === cat.name && reach(cat) < LEAD_REACH : !world.summons && errand !== 'walk' && errand !== 'chore' && ((isStanding && owner.place !== 'cook') || (isAtDesk && cat.y > 0.6)) && !isAlert && anger < PET_ANGER && (cat.isStill || (isAtDesk && cat.isGuest)) && reach(cat) < (isAtDesk ? DESK_REACH : PET_REACH) && (cat.y > 0.5 || distance(cat, TABLE) > TABLE.radius);
  const near = pickFavourite(cats.filter(canPet), state.pet, state.beside);
  // новы кот пачынае чакаць нанова
  const beside = near ? (state.pet && state.pet !== near.name ? 0 : state.beside) + dt : 0;
  // за сталом гладзіць левай рукой, пакуль правая з лыжкай, а Цімку чакае, пакуль ён папросіць
  const isSeatedWith = guest !== undefined && seat === 1 && guest.name === 'marusia' && !isAlert;
  const pet = isSeatedWith ? 'marusia' : owner.isBrushing ? 'timka' : near && beside > PET_DELAY ? near.name : null;

  const [closest] = cats.filter((cat) => reach(cat) < (isAlert ? HEAR : NOTICE)).sort((a, b) => reach(a) - reach(b));
  const isWalking = owner.speed > 0;
  const plea = isChoring || isPicking || lead ? undefined : cats.find(({name}) => name === world.plea);
  const seen = plea ?? guest ?? near ?? closest;
  const toCat = seen ? Math.atan2(seen.x - position.x, seen.z - position.z) : owner.heading;
  // на шкоду і да ката, якога гладзіць, паварочваецца ўся, а так толькі зірне
  const isTurning = seat === 0 && !isWalking && (isStanding || isAlert || isPicking || plea !== undefined);
  const turn = isTurning ? angleTo(owner.heading, isPicking ? TIDYING.heading : isAlert || plea || near || (guest && isStanding && !isChoring) ? toCat : isStanding ? ahead : STATIONS.table.heading) : 0;
  const heading = owner.heading + Math.sign(turn) * Math.min(Math.abs(turn), TURN_SPEED * dt);
  const yaw = seen ? angleTo(heading, toCat) : 0;
  // да тэлявізара і на талерку глядзіць часцей, чым на ката побач
  const isDistracted = seat > 0 && !isAlert && !plea && owner.busy % 9 > 3;
  const isLooking = seen !== undefined && !isPicking && !isChoring && !isDistracted && !isWalking && (isAlert || plea !== undefined || pet !== null || Math.abs(yaw) < HEAD_TURN);
  const eyes = EYES - seat * 0.36;
  return {
    ...owner, heading, beside, pet, cuddle: stepCuddle(owner, cats.find(({name}) => name === 'marusia'), dt),
    yaw: isLooking ? Math.max(-HEAD_TURN, Math.min(HEAD_TURN, yaw)) : 0,
    pitch: isLooking ? Math.min(0.55, Math.atan2(eyes - seen.y - 0.2, reach(seen))) : 0,
    posture: seat > 0 ? (owner.place === 'work' ? (world.isKeyboardTaken ? 'tv' : 'work') : owner.place === 'tv' ? 'tv' : 'meal') : isWalking || !isTurning || (plea && !isAlert) ? 'stand' : isAlert ? 'cross' : pet || isPicking || isChoring ? 'pet' : owner.place === 'door' || owner.place === 'free' || owner.place === 'notes' ? 'stand' : owner.place === 'walk' ? 'busy' : owner.place === 'cook' ? 'cook' : owner.place === 'sink' && anger >= PET_ANGER ? 'cross' : 'busy',
    expression: pet ? 'calm' : faceOf(anger, isAlert),
  };
};

/** Дзе яна зараз цвёрдая для катоў. Пакуль яна стаіць ці сядзіць на месцы, спіс той самы: ад яго лічыцца сетка шляхоў. */
export const createOwnerBody = () => {
  let last: {key: string; fixed: readonly Obstacle[]; obstacles: readonly Obstacle[]} | null = null;
  /** fixed — нерухомае ў кватэры, guest — яшчэ адзін чалавек, blocks — скрынка на падлозе. */
  return ({position: {x, z}, place, seat}: Owner, fixed: readonly Obstacle[], guest: Point | null = null, blocks: readonly Obstacle[] = []) => {
    const key = [x, z, guest?.x, guest?.z, ...blocks.map((block) => (block.kind === 'box' ? block.minX : block.x))].map((value) => value?.toFixed(3)).join();
    if (last?.key === key && last.fixed === fixed) return last.obstacles;
    const legs: Obstacle[] = place === 'tv' && seat > 0.5 ? [{kind: 'circle', x: x - 0.42, z, radius: 0.12}] : [];
    if (guest) legs.push({kind: 'circle', x: guest.x, z: guest.z, radius: 0.19});
    last = {key, fixed, obstacles: [...fixed, {kind: 'circle', x, z, radius: 0.2 - seat * 0.04}, ...legs, ...blocks]};
    return last.obstacles;
  };
};
