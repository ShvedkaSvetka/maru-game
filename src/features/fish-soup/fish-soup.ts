import {Group, Vector3} from 'three';
import {isWalledOff} from '../../shared/collision';
import type {Point} from '../../shared/collision';
import {OBSTACLES, POT} from '../apartment';
import type {CatName} from '../art-style';
import type {Stage} from '../cat-view';
import {createFishModel} from '../curiosities';
import type {Hit} from '../curiosities';
import {mouthOf} from '../mischief';
import type {Extra, Prankster} from '../mischief';
import {createPot} from './pot';

type Spot = Point & {y: number};
/** Хазяйка вачыма рыбкі. canTake — яна дома; isAtStove — стаіць каля пліты. */
export type Cook = {position: Point; canTake: boolean; isAtStove: boolean};
type World = {
  hit: Hit;
  /** Рыбка вяртаецца ва ўнітаз. */
  onGone: (fish: number) => void;
  /** Кот над вадой: адтуль рыбка падае назад. */
  isOverWater: (name: CatName) => boolean;
  /** У зубах ужо хустка, папера ці лямпачка. */
  isMouthFull: (name: CatName) => boolean;
};

/** Пліта збоку: хазяйка, апалонік і ўха ў каструлі. */
const STOVE_VIEW: Stage = {at: {x: 2.2, y: 1.14, z: 1.26}, angle: -0.42, pitch: 0.46, distance: 0.95};
const WATCH_REACH = 1.6;
/** Хазяйка бярэ рыбку, калі кот столькі секунд каля яе або рыбка столькі ляжыць побач. */
export const TAKE = {reach: 1.1, time: 0.25} as const;
const FLIGHT = 0.5;
/** Каструля сама лічыцца перашкодай, але глядзець на яе не замінае. */
const FLOOR_WALLS = OBSTACLES.filter((o) => o.kind === 'box');
const PICK_REACH = 0.5;
/** Праз столькі секунд рыбка з падлогі ці з каструлі зноў плавае. */
export const RETURN = {floor: 40, pot: 45} as const;
const GRAVITY = 7;
const BUBBLE = 2.2;

type State =
  | {kind: 'held'; by: CatName; beside: number}
  | {kind: 'floor'; by: CatName; ground: number; fall: number; time: number}
  | {kind: 'flight'; from: Spot; time: number}
  | {kind: 'hand'}
  | {kind: 'dive'; time: number}
  | {kind: 'cooked'; time: number};

/** Злоўленая рыбка: у зубах ката, потым у руцэ хазяйкі і ва ўсе. */
export const createFishSoup = ({hit, onGone, isOverWater, isMouthFull}: World, pot = createPot()) => {
  const object = new Group();
  object.add(pot.object);
  let items: {fish: number; model: ReturnType<typeof createFishModel>; at: Spot; turn: number; state: State}[] = [];
  let gift: CatName | null = null;
  let isCooking = false;
  let bubble = 0;
  let time = 0;
  const hand = new Vector3();

  type Item = (typeof items)[number];
  const heldBy = (name: CatName) => items.find(({state}) => state.kind === 'held' && state.by === name);
  const remove = (item: Item) => {
    object.remove(item.model.object);
    items = items.filter((other) => other !== item);
    onGone(item.fish);
  };
  const drop = (item: Item, cat: Prankster) => {
    if (isOverWater(cat.name)) {
      hit('splash', 1);
      return remove(item);
    }
    const reach = 0.14;
    Object.assign(item.at, {x: cat.position.x + Math.sin(cat.heading) * reach, z: cat.position.z + Math.cos(cat.heading) * reach});
    item.state = {kind: 'floor', by: cat.name, ground: cat.height + 0.012, fall: 0, time: 0};
  };
  const isNear = (at: Point, cook: Cook) => cook.canTake && Math.hypot(at.x - cook.position.x, at.z - cook.position.z) < TAKE.reach && !isWalledOff(at, cook.position, OBSTACLES);
  const give = (item: Item, by: CatName) => {
    item.state = {kind: 'flight', from: {...item.at}, time: 0};
    gift = by;
  };

  return {
    object,
    get isCarried() {
      return items.some(({state}) => state.kind === 'held');
    },
    isHolding: (name: CatName) => heldBy(name) !== undefined,
    /** Рыбка выскачыла з вады проста ў зубы. false — зубы занятыя. */
    take: (by: CatName, fish: number, at: Spot) => {
      if (heldBy(by) || isMouthFull(by)) return false;
      const model = createFishModel(fish);
      model.object.scale.setScalar(2);
      object.add(model.object);
      items.push({fish, model, at: {...at}, turn: 0, state: {kind: 'held', by, beside: 0}});
      return true;
    },
    /** Каму хазяйка вінна ўху: адзін раз пасля кожнай рыбкі. */
    takeGift: () => {
      const by = gift;
      gift = null;
      return by;
    },
    /** Кот побач глядзіць, як варыцца ўха. */
    viewOf: ({position}: Prankster): Stage | null => (isCooking && Math.hypot(position.x - POT.x, position.z - POT.z) < WATCH_REACH && !isWalledOff(position, STOVE_VIEW.at, FLOOR_WALLS) ? STOVE_VIEW : null),
    release: (cat: Prankster) => {
      const item = heldBy(cat.name);
      if (item) drop(item, cat);
    },
    /** Што зробяць зубы: аддаць, кінуць або падняць рыбку. */
    /** Рыбка ў зубах гэтага ката. */
    isHeld: (name: CatName) => heldBy(name) !== undefined,
    teeth: (cat: Prankster, cook: Cook): Extra[] => {
      const held = heldBy(cat.name);
      if (held) {
        const isGift = isNear(cat.position, cook);
        return [{at: mouthOf(cat), radius: 0, label: isGift ? 'аддаць рыбку' : 'кінуць рыбку', isOnly: true, act: () => {
          if (isGift) give(held, cat.name);
          else drop(held, cat);
          return null;
        }}];
      }
      if (isMouthFull(cat.name)) return [];
      const lying = items.find(({at, state}) => state.kind === 'floor' && Math.abs(at.y - cat.height) < 0.3 && Math.hypot(at.x - cat.position.x, at.z - cat.position.z) < PICK_REACH && !isWalledOff(cat.position, at, OBSTACLES));
      return lying ? [{at: lying.at, radius: 0.06, label: 'узяць рыбку', isOnly: true, isLow: true, act: () => {
        lying.state = {kind: 'held', by: cat.name, beside: 0};
        return null;
      }}] : [];
    },
    /** isBoiling — яна зараз варыць. */
    step: (dt: number, cats: readonly Prankster[], cook: Cook, isBoiling: boolean) => {
      time += dt;
      isCooking = isBoiling && cook.isAtStove;
      pot.setOpen(isCooking);
      bubble -= dt;
      if (isCooking && bubble <= 0) {
        bubble = BUBBLE;
        hit('lap', 1);
      }
      for (const item of [...items]) {
        const {state, at} = item;
        if (state.kind === 'held') {
          const cat = cats.find(({name}) => name === state.by)!;
          Object.assign(at, mouthOf(cat));
          item.turn = cat.heading + Math.PI / 2;
          state.beside = isNear(cat.position, cook) ? state.beside + dt : 0;
          if (state.beside > TAKE.time) give(item, state.by);
          else if (cat.isAsleep) drop(item, cat);
        } else if (state.kind === 'floor') {
          state.time += dt;
          state.fall += GRAVITY * dt;
          at.y = Math.max(state.ground, at.y - state.fall * dt);
          // кінутую каля яе рыбку хазяйка падымае сама
          if (at.y === state.ground && state.time > TAKE.time && isNear(at, cook)) give(item, state.by);
          else if (state.time > RETURN.floor) remove(item);
        } else if (state.kind === 'cooked') {
          state.time += dt;
          if (state.time > RETURN.pot) remove(item);
        } else if (state.kind === 'hand') {
          if (cook.isAtStove) item.state = {kind: 'dive', time: 0};
        } else {
          state.time += dt;
          if (state.time < FLIGHT) continue;
          if (state.kind === 'dive') hit('splash', 1);
          item.state = state.kind === 'flight' ? {kind: 'hand'} : {kind: 'cooked', time: 0};
        }
      }
    },
    /** Кожны кадр: рыбка едзе разам з мадэллю. mouths — пашчы катоў, palm — далонь хазяйкі ў каардынатах сцэны. */
    update: (mouths: Record<CatName, Spot>, palm: Spot) => {
      pot.update(time);
      hand.set(palm.x, palm.y - 0.04, palm.z);
      for (const {model, at, turn, state} of items) {
        const {object: fish, tail} = model;
        fish.visible = state.kind !== 'cooked';
        tail.rotation.y = Math.sin(time * 16) * 0.5;
        fish.rotation.set(0, turn, 0);
        if (state.kind === 'held') fish.position.copy(mouths[state.by]);
        else if (state.kind === 'floor') {
          // на падлозе ляжыць на баку і трапечацца
          const flop = Math.max(0, Math.sin(time * 9)) * Math.max(0, 1 - state.time / 8);
          fish.position.set(at.x, at.y + flop * 0.03, at.z);
          fish.rotation.set(0, turn, Math.PI / 2 - flop * 0.6);
        } else if (state.kind === 'flight') {
          const t = Math.min(1, state.time / FLIGHT);
          fish.position.set(state.from.x, state.from.y, state.from.z).lerp(hand, t);
          fish.position.y += Math.sin(t * Math.PI) * 0.1;
        } else {
          // у руцэ вісіць галавой уніз
          fish.rotation.set(Math.PI / 2, 0, turn);
          fish.position.copy(hand);
          if (state.kind === 'dive') {
            const t = Math.min(1, state.time / FLIGHT);
            fish.position.lerp(palmToPot, t);
            fish.position.y += Math.sin(t * Math.PI) * 0.12;
          }
        }
      }
    },
    tidy: () => {
      for (const {model} of items) object.remove(model.object);
      items = [];
      gift = null;
    },
  };
};
const palmToPot = new Vector3(POT.x, POT.y + 0.08, POT.z);
