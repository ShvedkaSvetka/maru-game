import {Group, Quaternion, Vector3} from 'three';
import type {Material, Object3D} from 'three';
import type {CatName} from '../art-style';
import {isWalledOff} from '../../shared/collision';
import type {Obstacle, Point, Rect} from '../../shared/collision';
import {canBite, canGrab, mouthOf, pickBulb} from './bite';
import type {Chain} from './bite';
import {createBody, nudgeByCat, pushByCat, separate, shove, stepBody} from './fall';
import type {Body} from './fall';
import {turnWith} from './loose';
import {annoy, calm, comeHome, createMood, irritate, leave, NOTICED_MESS, soothe} from './mood';
import type {Trick} from './mood';
import {createPaper, PAPER_TRICK} from './paper';
import {pickTargets} from './paw';
import type {Paw} from './paw';
import {createScarf} from './scarf';
import type {Ball, ScarfHome, Vent} from './scarf';
import {createShards} from './shards';
import type {Breakage} from './shards';
import type {Noise} from './sounds';

export type LooseThing = {name: string; kind: Body['kind']; sound: Noise; x: number; y: number; z: number; radius: number; height: number; object: Object3D; on?: LooseThing; breaks?: Breakage; isFirm?: boolean; isDesk?: boolean; /** Цацка для катоў: яе ганяюць лапай і па падлозе. */ isPlaything?: boolean};
export type HangingToy = {name: string; kind: Body['kind']; at: Vector3; radius: number; height: number; take: () => Object3D; hang: () => void; breaks?: Breakage; /** Упрыгожванне не з ёлкі: ад якога пункта яно адлятае. */ from?: Point; sound?: Noise};
/** Кот вачыма шкод. canReach — стаіць, сядзіць або ляціць, а не ляжыць і не спіць. isAngry — злуецца на другога ката. */
export type Prankster = {name: CatName; position: Point; heading: number; height: number; speed: number; isFlying: boolean; /** Заскоквае на мэблю: дзе прызямліцца, выбірае сам. */ isHopping?: boolean; isAsleep: boolean; /** Кот каля хазяйкі: яго не дастаць. */ isSafe?: boolean; canReach: boolean; isAngry: boolean};
/** Рэч з іншай фічы: act робіць сваё і вяртае, на што пасля глядзець. isLow — ката трэба паказаць зверху. */
export type Extra = {at: Point & {y: number}; radius: number; label: string; isLow?: boolean; /** Мяккае: зубамі бяруць і з падлогі. */ isSoft?: boolean; /** Пакуль яна ёсць, лапы занятыя толькі гэтым. */ isOnly?: boolean; act: () => (Point & {y: number}) | null};
export type Target = {at: Point & {y: number}; radius: number; label: string} & ({kind: 'paper'} | ({kind: 'extra'} & Extra) | {kind: 'loose'; item: Loose} | {kind: 'toy'; toy: Hung} | {kind: 'friend'});
/** Тое, што кот можа ўзяць у зубы або зрабіць з хусткай, якую ўжо трымае. */
export type Bite = {at: Point & {y: number}; radius: number; label: string} & (({kind: 'extra'} & Extra) | {kind: 'paper'} | {kind: 'dropPaper'} | {kind: 'lights'; chain: Chain; bulb: number} | {kind: 'scarf'} | {kind: 'cover'} | {kind: 'drop'});
type Chewing = {chain: Chain; bulb: number; at: Vector3; left: number; nibble: number};
type Loose = {body: Body; object: Object3D; sound: Noise; name: string; trick: Trick | null; startY: number; breaks?: Breakage; isFirm?: boolean; isPlaything?: boolean; /** Месца рэчы і тое, на чым яна ляжала. */ home?: {thing: LooseThing; on: Body | null}; /** Цацка, якая вісела. */ toy?: Hung; /** Хазяйка кладзе яе назад. */ lift?: {from: Point & {y: number}; time: number; trick: Trick}};
/** Што выйшла з удару: разбудзіў ці стукнуў ката, або за якой рэччу цяпер сачыць вачыма. */
export type Blow = {kind: 'woke' | 'hit'} | {kind: 'pushed'; follow: Point & {y: number}};
type Hung = HangingToy & {isHanging: boolean};
type World = {things: readonly LooseThing[]; toys: readonly HangingToy[]; tree: Point; obstacles: readonly Obstacle[]; area: Rect; chains: readonly Chain[]; scarf: {home: ScarfHome; material: Material}; paper: {home: Point & {y: number}; heap: Rect}; vent: Vent; /** Гірлянда пагасла ў зубах гэтага ката. */ onDark?: (name: CatName) => void; /** Шкода і той, хто яе зрабіў. */ onTrick?: (by: CatName, trick: Trick) => void; onHit: (noise: Noise, force: number) => void};

const UPRIGHT = new Quaternion();
/** Ад такога ўдару аб падлогу крохкае б'ецца: гэта каля 45 см вышыні. */
const BREAKING = 2.9;
const FLOOR = 0.05;
/** Столькі секунд рэч вяртаецца з падлогі на стол. */
const LIFT = 0.7;
/** Столькі секунд кот жуе лямпачку, пакуль гірлянда не пагасне. */
export const CHEW_TIME = 2.6;
const NIBBLE = 0.27;
/** Столькі секунд на хустцы — і гэта ўжо шкода. */
const RIDE_TIME = 0.8;
const COVER_REACH = 0.8;
/** Столькі секунд пасля прызямлення кот яшчэ асцярожны: сам скачок нічога не скідвае. */
const CAREFUL = 0.8;
/** Павольней за гэта кот не ідзе, а стаіць. */
const STANDING = 0.1;

export const createMischief = ({things, toys, tree, obstacles, area, chains, scarf: {home, material}, paper: {home: holder, heap}, vent, onHit, onDark, onTrick}: World) => {
  const object = new Group();
  const fallen = new Group();
  const shards = createShards(obstacles, area);
  const scarf = createScarf<CatName>({home, vent, material, obstacles});
  const paper = createPaper(holder, heap);
  object.add(fallen, shards.object, scarf.object, paper.object);
  // ствол ёлкі (круг) цацкам не замінае
  const walls = obstacles.filter(({kind, top}) => kind === 'box' && top === undefined);
  const hung: Hung[] = toys.map((toy) => ({...toy, isHanging: true}));
  let items: Loose[] = [];
  let fell: {name: string; isDesk: boolean}[] = [];
  let mood = createMood();
  /** Хазяйка злуецца, а шкода залічваецца кату. */
  const count = (trick: Trick, by?: CatName | null) => {
    mood = annoy(mood, trick);
    if (by) onTrick?.(by, trick);
  };
  const dead = new Set<Chain>();
  const chews = new Map<CatName, Chewing>();
  /** Колькі секунд кот на лапах пасля скачка. */
  const landed = new Map<CatName, number>();
  /** Колькі секунд кот ужо сядзіць на хустцы; Infinity — гэты палёт залічаны. */
  let ride = 0;

  const lay = () => {
    const bodies = new Map<LooseThing, Body>();
    items = things.map((thing) => {
      const body = createBody(thing, thing, thing.on ? bodies.get(thing.on) : null);
      bodies.set(thing, body);
      thing.object.quaternion.identity();
      thing.object.visible = true;
      turnWith(thing.object, body, 0);
      return {body, object: thing.object, sound: thing.sound, name: thing.name, trick: 'thing', startY: thing.y, breaks: thing.breaks, isFirm: thing.isFirm, home: {thing, on: body.on}};
    });
  };
  lay();

  /** Цацка падае з галінкі: крыху ад ёлкі і ў той бок, куды махнулі. */
  const drop = (toy: Hung, vx: number, vz: number, by: CatName): Body => {
    toy.isHanging = false;
    const single = toy.take();
    fallen.add(single);
    const from = toy.from ?? tree;
    const [dx, dz] = [toy.at.x - from.x, toy.at.z - from.z];
    const out = Math.hypot(dx, dz) || 1;
    const body = createBody({x: toy.at.x, y: toy.at.y - toy.height / 2, z: toy.at.z}, toy);
    body.by = by;
    turnWith(single, body, 0);
    shove(body, (dx / out) * 0.6 + vx, 0.7, (dz / out) * 0.6 + vz);
    items.push({body, object: single, sound: toy.sound ?? (toy.kind === 'round' ? 'bell' : 'thud'), name: toy.name, trick: null, startY: 0, breaks: toy.breaks, toy});
    count(toy.from ? 'decor' : 'toy', by);
    onHit(toy.sound ?? 'bell', 1.5);
    return body;
  };

  /** Рэч плыве з падлогі на сваё месца на стале. */
  const lift = (item: Loose, dt: number) => {
    const {body, object: model} = item;
    const {from} = item.lift!;
    const time = (item.lift!.time += dt / LIFT);
    const share = Math.min(1, time) ** 2 * (3 - 2 * Math.min(1, time));
    const {thing: home, on} = item.home!;
    Object.assign(body, {x: from.x + (home.x - from.x) * share, z: from.z + (home.z - from.z) * share, y: from.y + (home.y - from.y) * share + Math.sin(share * Math.PI) * 0.18, vx: 0, vy: 0, vz: 0, isStill: true, isTipped: false, on: null});
    model.quaternion.slerp(UPRIGHT, share);
    turnWith(model, body, 0);
    if (time < 1) return;
    // тое, на чым рэч стаяла, магло разбіцца: тады яна кладзецца ніжэй
    const isPropped = !on || items.some((other) => other.body === on);
    Object.assign(body, {x: home.x, y: home.y, z: home.z, on: isPropped ? on : null, isStill: isPropped});
    Object.assign(item, {lift: undefined, trick: item.lift!.trick, startY: home.y});
  };

  /** Крохкае разлятаецца на кавалкі; клавіятура толькі губляе клавішы. */
  const smash = (item: Loose) => {
    const {body, breaks} = item;
    if (!breaks) return;
    shards.burst(breaks, body, {x: body.vx, z: body.vz});
    item.breaks = undefined;
    count('smash', body.by);
    onHit(breaks.kind === 'shard' ? 'smash' : 'crack', 3);
    if (breaks.kind === 'key') return;
    item.object.visible = false;
    items = items.filter((other) => other !== item);
  };

  const targetsOf = (cat: Prankster, friend: Prankster, extras: readonly Extra[] = []): Record<Paw, Target | null> => {
    if (!cat.canReach) return {left: null, right: null};
    const targets: Target[] = [
      // тое, што ўжо скінутае, лапай не прапануем: па падлозе яно коціцца ад дотыку
      ...items.filter(({trick, isPlaything}) => trick || isPlaything).map((item): Target => ({kind: 'loose', item, at: item.body, radius: item.body.radius, label: `${item.isPlaything ? 'ганяць' : 'скінуць'} ${item.name}`})),
      ...hung.filter(({isHanging}) => isHanging).map((toy): Target => ({kind: 'toy', toy, at: toy.at, radius: toy.radius, label: `збіць ${toy.name}`})),
    ];
    if (!paper.isEmpty && paper.state.kind === 'free') targets.push({kind: 'paper', at: {x: holder.x, y: holder.y - 0.06, z: holder.z + 0.05}, radius: 0.07, label: 'раскруціць паперу'});
    const isFight = !friend.isAsleep && (cat.isAngry || friend.isAngry);
    // з ложка можна даць лапай і таму, хто стаіць ніжэй
    const y = Math.max(friend.height + 0.1, cat.height - friend.height < 0.6 ? cat.height : 0);
    if (!cat.isFlying && !friend.isSafe && (friend.isAsleep || isFight)) targets.push({kind: 'friend', at: {...friend.position, y}, radius: 0.16, label: isFight ? 'даць лапай' : 'разбудзіць'});
    const isNear = ({at}: Target) => Math.hypot(at.x - cat.position.x, at.z - cat.position.z) < 1;
    const near = targets.filter((target) => isNear(target) && !isWalledOff(cat.position, target.at, walls));
    if (extras.some(({isOnly}) => isOnly)) near.length = 0;
    near.push(...extras.map((extra): Target => ({kind: 'extra', ...extra})));
    // пакуль каты б'юцца, лапы занятыя адно адным, а не кубкамі
    const foe = isFight && pickTargets(cat, near.filter(({kind}) => kind === 'friend'));
    return foe && foe.left ? foe : pickTargets(cat, near);
  };

  const isOnVent = ({position, height, isFlying}: Prankster) => !isFlying && Math.abs(height - vent.top) < 0.05 && Math.hypot(position.x - vent.x, position.z - vent.z) < vent.radius + 0.02;
  const isRiding = (cat: Prankster) => scarf.state.kind === 'spread' && isOnVent(cat);

  const biteOf = (cat: Prankster, friend: Prankster, extras: readonly Extra[] = []): Bite | null => {
    if (!cat.canReach || cat.isFlying || chews.has(cat.name)) return null;
    // рыбка ў зубах: пакуль яе не аддалі ці не кінулі, іншага не ўзяць
    const only = extras.find(({isOnly}) => isOnly);
    if (only) return {kind: 'extra', ...only};
    const ahead = mouthOf(cat);
    const below = {x: ahead.x + Math.sin(cat.heading) * 0.5, y: ahead.y, z: ahead.z + Math.cos(cat.heading) * 0.5};
    if (paper.state.kind === 'held' && paper.state.by === cat.name) return {kind: 'dropPaper', at: below, radius: 0, label: 'кінуць паперу'};
    const {state} = scarf;
    if (state.kind === 'held' && state.by === cat.name) {
      const isNear = Math.hypot(vent.x - cat.position.x, vent.z - cat.position.z) < COVER_REACH && !isWalledOff(cat.position, vent, walls);
      if (isNear) return {kind: 'cover', at: {x: vent.x, y: vent.top, z: vent.z}, radius: vent.radius, label: 'накрыць увільгатняльнік'};
      return {kind: 'drop', at: below, radius: 0, label: 'кінуць хустку'};
    }
    const extra = extras.find(({at, isSoft}) => (isSoft ? canGrab : canBite)(cat, at));
    if (extra) return {kind: 'extra', ...extra};
    if (paper.state.kind === 'free' && canGrab(cat, paper.end) && !isWalledOff(cat.position, paper.end, walls)) return {kind: 'paper', at: paper.end, radius: 0.06, label: 'узяць паперу'};
    // з-пад ката хустку не выцягнуць
    if (state.kind !== 'held' && ![cat, friend].some(isRiding)) {
      const at = scarf.nearest(mouthOf(cat));
      if (canGrab(cat, at) && !isWalledOff(cat.position, at, walls)) return {kind: 'scarf', at, radius: 0.07, label: 'узяць хустку'};
    }
    const found = pickBulb(cat, chains.filter((chain) => !dead.has(chain) && ![...chews.values()].some((chewing) => chewing.chain === chain)));
    if (!found || isWalledOff(cat.position, found.chain.bulbs[found.bulb], walls)) return null;
    return {kind: 'lights', ...found, at: found.chain.bulbs[found.bulb], radius: 0.03, label: `пажаваць ${found.chain.name}`};
  };

  /** Кот адпускае лямпачку, не дажаваўшы. */
  const release = (name: CatName) => {
    chews.get(name)?.chain.chew(null);
    chews.delete(name);
  };
  const dropScarf = (name: CatName) => {
    if (scarf.state.kind === 'held' && scarf.state.by === name) scarf.drop();
    if (paper.state.kind === 'held' && paper.state.by === name) paper.drop();
  };
  /** Кожныя некалькі метраў паперы — новая шкода. */
  let unrolls = 0;
  const countPaper = (by: CatName) => {
    while (paper.used >= PAPER_TRICK * (unrolls + 1)) {
      unrolls++;
      count('paper', by);
    }
  };
  /** Рэч ужо на падлозе і не на сваім месцы. */
  const isAstray = ({trick, lift: way, home: place, toy}: Loose) => !trick && !way && (place !== undefined || toy !== undefined);
  const raise = (item: Loose) => Object.assign(item, {trick: null, lift: {from: {x: item.body.x, y: item.body.y, z: item.body.z}, time: 0, trick: item.trick ?? 'again'}});
  const stepPaper = (cats: readonly Prankster[], mouths?: Record<CatName, Point & {y: number}>) => {
    const {state} = paper;
    if (state.kind !== 'held') return;
    const cat = cats.find(({name}) => name === state.by)!;
    if (paper.isEmpty || cat.isAsleep) return paper.drop();
    // стужка кладзецца крыху ззаду: там, дзе кот ужо прайшоў
    paper.drag(mouths?.[cat.name] ?? mouthOf(cat), cat.isFlying ? 0 : cat.height, {x: cat.position.x - Math.sin(cat.heading) * 0.12, z: cat.position.z - Math.cos(cat.heading) * 0.12});
    countPaper(cat.name);
  };
  const cover = ({heading}: Prankster) => {
    scarf.spread(heading);
    ride = 0;
    onHit('whoosh', 1);
  };
  const stepChews = (dt: number) => {
    for (const [name, chewing] of chews) {
      chewing.left -= dt;
      chewing.nibble -= dt;
      if (chewing.nibble <= 0) {
        chewing.nibble = NIBBLE;
        onHit('chew', 1);
      }
      if (chewing.left > 0) continue;
      chews.delete(name);
      dead.add(chewing.chain);
      chewing.chain.cut(chewing.bulb);
      count('lights', name);
      onHit('zap', 3);
      onDark?.(name);
    }
  };
  /** mouths — дзе пашча ў мадэлі ката: там вісіць хустка. */
  const stepScarf = (dt: number, cats: readonly Prankster[], mouths?: Record<CatName, Point & {y: number}>) => {
    const {state} = scarf;
    const holder = state.kind === 'held' ? cats.find(({name}) => name === state.by) : undefined;
    // скочыў з хусткай на ўвільгатняльнік — яна адразу раскрываецца пад ім
    if (holder && isOnVent(holder)) cover(holder);
    else if (holder && !holder.canReach) scarf.drop();
    const rider = cats.find(isRiding);
    const isLoaded = rider !== undefined;
    if (isLoaded && ride < RIDE_TIME) {
      ride += dt;
      if (ride >= RIDE_TIME) {
        ride = Infinity;
        count('carpet', rider.name);
      }
    }
    const balls: Ball[] = holder ? [[-0.1, 0.19, 0.1], [0.02, 0.19, 0.1], [0.12, 0.2, 0.085]].map(([ahead, y, radius]) => ({x: holder.position.x + Math.sin(holder.heading) * ahead, y: holder.height + y, z: holder.position.z + Math.cos(holder.heading) * ahead, radius})) : [];
    scarf.step(dt, {mouth: holder ? mouths?.[holder.name] ?? mouthOf(holder) : null, balls, isLoaded});
  };

  return {
    object,
    targetsOf,
    biteOf,
    /** Зубы: узяць ці кінуць хустку, накрыць увільгатняльнік або пачаць жаваць лямпачку. */
    bite: (cat: Prankster, target: Bite) => {
      if (target.kind === 'lights') {
        const {chain, bulb} = target;
        chain.chew(bulb);
        chews.set(cat.name, {chain, bulb, at: chain.bulbs[bulb] as Vector3, left: CHEW_TIME, nibble: 0.2});
        return;
      }
      if (target.kind === 'extra') {
        onHit('chew', 1);
        return void target.act();
      }
      if (target.kind === 'paper') paper.take(cat.name);
      else if (target.kind === 'dropPaper') paper.drop();
      else if (target.kind === 'cover') return cover(cat);
      else if (target.kind === 'drop') scarf.drop();
      else scarf.take(cat.name);
      onHit('cloth', 1);
    },
    /** Лямпачка ў зубах ката, null — не жуе. */
    chewOf: (name: CatName) => chews.get(name) ?? null,
    release,
    dropScarf,
    /** У зубах хустка, папера ці лямпачка. */
    isMouthFull: (name: CatName) => chews.has(name) || [scarf.state, paper.state].some((state) => state.kind === 'held' && state.by === name),
    isRiding,
    get isCovered() {
      return scarf.state.kind === 'spread';
    },
    get mood() {
      return mood;
    },
    /** Хазяйка гладзіць ката. */
    soothe: (dt: number) => (mood = soothe(mood, dt)),
    /** Шкода з іншай фічы. */
    annoy: count,
    /** Хазяйка пайшла: пакуль яе няма, ніхто не злуецца. */
    leave: () => (mood = leave(mood)),
    /** Хазяйка вярнулася. true — з парога бачыць беспарадак. */
    comeHome: () => {
      const isMessy = mood.isAway && mood.mess >= NOTICED_MESS;
      mood = comeHome(mood);
      return isMessy;
    },
    /** Што ўпала са сталоў з мінулага разу. */
    takeFallen: () => {
      const names = fell;
      fell = [];
      return names;
    },
    /** На падлозе ляжаць рэчы з працоўнага стала. */
    get isDeskMessy() {
      return items.some((item) => item.home?.thing.isDesk && isAstray(item));
    },
    /** Хазяйка вяртае на працоўны стол усё, што не разбілася. */
    tidyDesk: () => {
      for (const item of items) if (item.home?.thing.isDesk) raise(item);
      onHit('cloth', 1);
    },
    /** Дзе каты накідалі: рэчы, цацкі, аскепкі, папера. */
    get messes(): Point[] {
      return [...items.filter((item) => isAstray(item) && item.body.isStill).map(({body: {x, z}}) => ({x, z})), ...shards.heaps, ...(paper.used > 0 && paper.state.kind !== 'held' ? [{x: holder.x, z: holder.z}] : [])];
    },
    /** Хазяйка прыбірае ўсё, да чаго дацягваецца з гэтага месца. */
    clean: (at: Point, reach: number) => {
      const isNear = ({x, z}: Point) => Math.hypot(x - at.x, z - at.z) < reach;
      for (const item of items.filter((other) => isAstray(other) && isNear(other.body))) {
        if (!item.toy) {
          raise(item);
          continue;
        }
        items = items.filter((other) => other !== item);
        item.object.removeFromParent();
        item.toy.isHanging = true;
        item.toy.hang();
      }
      shards.sweep(isNear);
      if (paper.state.kind !== 'held' && isNear(holder)) {
        paper.reset();
        unrolls = 0;
      }
      onHit('cloth', 1);
    },
    irritate: (dt: number) => (mood = irritate(mood, dt)),
    /** Колькі метраў паперы раскручана. */
    get unrolled() {
      return paper.used;
    },
    total: {toy: toys.filter(({from}) => !from).length, decor: toys.filter(({from}) => from).length, thing: things.length, lights: chains.length},
    /** Новая рэч выскоквае на падлогу: цацка з падарунка ці з пасылкі. */
    add: ({object: single, ...thing}: LooseThing, push: {x: number; y: number; z: number}) => {
      const body = createBody(thing, thing);
      fallen.add(single);
      turnWith(single, body, 0);
      shove(body, push.x, push.y, push.z);
      items.push({body, object: single, sound: thing.sound, name: thing.name, trick: null, startY: 0, breaks: thing.breaks, isPlaything: thing.isPlaything});
    },
    /** Дзе ляжыць рэч, пакуль яе не скінулі. */
    placeOf: (name: string): (Point & {y: number}) | null => items.find((item) => item.name === name && item.trick)?.body ?? null,
    /** Удар лапай: правая змятае ўлева, левая — управа. null — рэчы ўжо няма на месцы. */
    strike: ({name, heading}: Prankster, target: Target, paw: Paw, isAsleep = false): Blow | null => {
      const [fx, fz] = [Math.sin(heading), Math.cos(heading)];
      const side = paw === 'right' ? 1 : -1;
      if (target.kind === 'friend') {
        if (!isAsleep) return {kind: 'hit'};
        count('wake', name);
        return {kind: 'woke'};
      }
      if (target.kind === 'toy') return target.toy.isHanging ? {kind: 'pushed', follow: drop(target.toy, fz * 0.7 * side, -fx * 0.7 * side, name)} : null;
      if (target.kind === 'extra') {
        const follow = target.act();
        return follow && {kind: 'pushed', follow};
      }
      if (target.kind === 'paper') {
        paper.pull();
        countPaper(name);
        onHit('cloth', 1);
        return null;
      }
      const {item} = target;
      if (!items.includes(item)) return null;
      item.body.by = name;
      return {kind: 'pushed', follow: shove(item.body, fx * 1.4 + fz * 0.45 * side, 0.7, fz * 1.4 - fx * 0.45 * side)};
    },
    step: (dt: number, cats: readonly Prankster[], mouths?: Record<CatName, Point & {y: number}>) => {
      stepChews(dt);
      stepScarf(dt, cats, mouths);
      stepPaper(cats, mouths);
      for (const cat of cats) {
        if (cat.isAsleep) continue;
        const since = cat.isFlying ? 0 : (landed.get(cat.name) ?? CAREFUL) + dt;
        landed.set(cat.name, since);
        const isCareful = since < CAREFUL || cat.speed < STANDING;
        if (!cat.isFlying)
          for (const {body, isFirm, trick, lift: way} of items) {
            if ((isFirm && trick) || way) continue;
            if (isCareful && trick) nudgeByCat(body, cat, items.map((item) => item.body), obstacles);
            else if (pushByCat(body, cat)) body.by = cat.name;
          }
        // у скачку каля ёлкі кот чапляе цацкі ўсім целам, а калі заскоквае на мэблю — не
        if (cat.isFlying && !cat.isHopping)
          for (const toy of hung) {
            const {at} = toy;
            const [x, z] = [cat.position.x + Math.sin(cat.heading) * 0.12, cat.position.z + Math.cos(cat.heading) * 0.12];
            if (toy.isHanging && at.y > cat.height && at.y < cat.height + 0.42 && Math.hypot(at.x - x, at.z - z) < 0.16) drop(toy, Math.sin(cat.heading) * 0.5, Math.cos(cat.heading) * 0.5, cat.name);
          }
      }
      for (const item of items) {
        if (item.lift) {
          lift(item, dt);
          continue;
        }
        const force = stepBody(item.body, dt, obstacles, area);
        if (force) onHit(item.sound, force);
        if (item.trick && item.body.y < item.startY - 0.1) {
          count(item.trick, item.body.by);
          item.trick = null;
          fell.push({name: item.name, isDesk: item.home?.thing.isDesk === true});
        }
        turnWith(item.object, item.body, dt);
        if (force > BREAKING && item.body.y < FLOOR) smash(item);
      }
      shards.step(dt);
      separate(items.map(({body}) => body));
      mood = calm(mood, dt);
    },
    /** Усё зноў на сваіх месцах, хазяйка спакойная. */
    tidy: () => {
      fallen.clear();
      shards.clear();
      for (const name of [...chews.keys()]) release(name);
      dead.clear();
      for (const chain of chains) chain.mend();
      scarf.reset();
      paper.reset();
      unrolls = 0;
      ride = 0;
      for (const toy of hung) {
        toy.isHanging = true;
        toy.hang();
      }
      lay();
      fell = [];
      mood = {...createMood(), isAway: mood.isAway};
    },
  };
};
