import {Group} from 'three';
import type {Obstacle} from '../../shared/collision';
import type {Hinge} from '../apartment';
import type {CatName} from '../art-style';
import type {Stage} from '../cat-view';
import type {Extra, Trick} from '../mischief';
import {createCourierFigure, createSantaFigure} from '../owner';
import type {Stroke} from '../owner';
import {createBalcony} from './balcony';
import {BATH_VIEW, createBath} from './bath';
import {bite, createCourier, HALL, isDoorOpen, isExpected, stepCourier} from './courier';
import {createDrops} from './drops';
import {createFishing} from './fish';
import {createBirds, KINDS} from './birds';
import {createParcels, PARCEL_BLOCK, PARCEL_SPOT} from './parcels';
import type {Cargo} from './parcels';
import type {Hit, Offers, Visitor} from './types';

type Spot = {x: number; y: number; z: number};
export type Speaker = CatName | 'courier' | 'owner';
type World = {
  doors: {balcony: Hinge; entrance: Hinge; lid: Hinge}; hit: Hit; annoy: (trick: Trick) => void; /** Пакуль вада льецца не туды, хазяйка злуецца ўсё мацней. */ irritate: (dt: number) => void;
  say: (speaker: Speaker, words: string) => void;
  /** Куды класці далонь, каб гладзіць гэтага ката. */
  strokeOf: (name: CatName) => Stroke;
  /** Кот паеў са скрынкі. */
  onEat: (name: CatName) => void;
  /** З пасылкі выскачылі цацкі. */
  onToys: (at: Spot) => void;
  /** Кот нанюхаўся каціной мяты. */
  onMint: (name: CatName) => void;
  /** Дзед Мароз прынёс падарункі. */
  onSanta: () => void;
  /** Злоўленая рыбка ў зубах. false — зубы занятыя. */
  onCatch: (by: CatName, fish: number, at: Spot) => boolean;
};
/** Унітаз зверху і збоку: відаць і ката на краі, і ваду з рыбкамі. */
const TOILET_VIEW: Stage = {at: {x: 1.67, y: 0.46, z: 3.84}, angle: 2.85, pitch: 1.02, distance: 0.95};
/** Калідор збоку: у кадры кот, кур'ер і хазяйка. */
const HALL_VIEW: Stage = {at: {x: -0.1, y: 0.74, z: 5.7}, angle: 1.16, pitch: 0.28, distance: 1.8};
const RING_PAUSE = 6;
const CHATTER_PAUSE = 9;
/** Як часта замест кур'ера прыходзіць Дзед Мароз. */
const SANTA_SHARE = 0.35;
/** Праз колькі секунд пасля замовы ў краме звоніць кур'ер. */
export const ORDER_TIME = 14;

/** Усё цікавае ў кватэры, за што хазяйка не злуецца, а таксама купанне ў мыйцы і адчынены балкон, за якія злуецца. */
export const createCuriosities = ({doors, hit, annoy, irritate, say, strokeOf, onEat, onCatch, onToys, onMint, onSanta}: World) => {
  const object = new Group();
  const drops = createDrops();
  const fish = createFishing(doors.lid, drops, hit, onCatch);
  const birds = createBirds(hit);
  const parcels = createParcels({hit, onEat, onToys, onMint, annoy, say});
  const bath = createBath(drops, hit, annoy);
  const balcony = createBalcony({door: doors.balcony, hit, annoy, say});
  const figures = {courier: createCourierFigure(), santa: createSantaFigure()};
  let guise: keyof typeof figures = 'courier';
  object.add(drops.object, fish.object, birds.object, parcels.object, bath.object, figures.courier.root, figures.santa.root);

  let courier = createCourier();
  /** Што замовілі ў краме. */
  let ordered: Cargo | null = null;
  let isOwnerHome = true;
  let bites = 0;
  let biter: CatName | null = null;
  let ring = 0;
  let chatter = 2;
  let bubbling = 0;
  let visitors: readonly Visitor[] = [];

  const legs = ({name, position}: Visitor): Extra[] => (courier.phase !== 'stay' || courier.ouch > 0 || position.z < 4.6 ? [] : [{at: {x: HALL.x, y: 0.3, z: courier.z}, radius: 0.12, label: guise === 'santa' ? 'укусіць Дзеда Мароза' : 'укусіць кур\'ера', act: () => {
    courier = bite(courier);
    bites++;
    biter = name;
    say('courier', guise === 'santa' ? 'Ой, вось гэта коцік!' : 'Ай!');
    return null;
  }}]);

  return {
    object,
    birds,
    parcels,
    giveFishBack: fish.giveBack,
    /** Дзе ляжыць неадкрытая пасылка. */
    get parcel(): Spot | null {
      return parcels.isClosed ? {...PARCEL_SPOT, y: PARCEL_BLOCK.top!} : null;
    },
    /** Замова ў краме: кур'ер прывязе менавіта гэта. */
    order: (cargo: Cargo) => {
      ordered = cargo;
      if (courier.phase === 'away') courier = {...courier, wait: Math.min(courier.wait, courier.time + ORDER_TIME)};
    },
    offersOf: (name: CatName): Offers => {
      const cat = visitors.find((visitor) => visitor.name === name);
      if (!cat) return {paw: [], teeth: []};
      const others = visitors.filter((visitor) => visitor !== cat);
      /** Удалае паляванне кот адзначае ўголас. */
      const cheer = (extras: Extra[]) => extras.map((extra): Extra => ({...extra, act: () => {
        const before = fish.caught + birds.caught;
        const follow = extra.act();
        if (fish.caught + birds.caught > before) say(name, name === 'marusia' ? 'Злавіла!' : 'Злавіў!');
        return follow;
      }}));
      return {paw: [...cheer(fish.offers(cat, others)), ...balcony.offers(cat, isOwnerHome), ...cheer(birds.offers(cat)), ...parcels.paw(cat), ...bath.offers(cat)], teeth: [...parcels.teeth(cat), ...legs(cat)]};
    },
    get isBalconyOpen() {
      return balcony.isOpen;
    },
    /** Адчыніць балкон без гульца: кот шкодзіць сам. */
    balconyOf: (name: CatName): Extra[] => visitors.filter((cat) => cat.name === name).flatMap((cat) => balcony.offers(cat, isOwnerHome)),
    /** Хазяйцы трэба зачыніць балкон. */
    get job() {
      return balcony.job;
    },
    closeBalcony: () => balcony.close(visitors),
    get isLidOpen() {
      return fish.isOpen;
    },
    /** Кот на ўнітазе. */
    isPerched: (name: CatName) => visitors.some((cat) => cat.name === name && fish.isPerched(cat)),
    get isWaterRunning() {
      return bath.isRunning;
    },
    /** Куды трэба хазяйцы. */
    get summons() {
      return bath.isAlarming ? ('sink' as const) : isExpected(courier) ? ('door' as const) : null;
    },
    /** Каго гладзіць кур'ер. */
    get pet() {
      return courier.pet;
    },
    /** Кур'ер у кватэры: для катоў і камеры ён цвёрды. */
    get guest() {
      return courier.phase === 'away' || courier.z > 6.3 ? null : {x: HALL.x, z: courier.z};
    },
    get blocks(): readonly Obstacle[] {
      return parcels.isHere ? [PARCEL_BLOCK] : [];
    },
    /** Гатовы кадр для сцэны, якую вачыма ката не разгледзець. */
    viewOf: (name: CatName): Stage | null => (courier.pet === name || (courier.ouch > 0 && biter === name) ? HALL_VIEW : visitors.some((cat) => cat.name === name && fish.isPerched(cat)) ? TOILET_VIEW : visitors.some((cat) => cat.name === name && cat.speed < 0.05 && bath.isIn(cat)) ? BATH_VIEW : null),
    get courierHead() {
      return figures[guise].head;
    },
    get news() {
      const {phase} = courier;
      if (visitors.some(({position}) => position.z < 0) && birds.flock.some(({state, alert}) => state === 'perched' && alert > 0.3)) return `${KINDS[birds.kind].who} глядзіць — замры!`;
      if (visitors.some(fish.isBelow)) return 'Скачы на ўнітаз: там рыбкі';
      const isSanta = guise === 'santa';
      return phase === 'ring' || phase === 'enter' ? (isSanta ? 'Дзед Мароз прыйшоў!' : 'Кур\'ер прынёс пасылку') : phase === 'stay' ? (isSanta ? 'Новыя падарункі пад ёлкай' : 'Кур\'ер у калідоры') : birds.news;
    },
    get done() {
      return {fish: fish.caught, birds: birds.caught, bites, parcels: parcels.opened};
    },
    step: (dt: number, cats: readonly Visitor[], ownerAt: string | null, {isDoorHeld = false, isOwnerBusy = false}: {/** Праз дзверы ідзе хазяйка. */ isDoorHeld?: boolean; /** Збіраецца на шпацыр або яе няма: кур'ер прыйдзе пазней. */ isOwnerBusy?: boolean} = {}) => {
      visitors = cats;
      isOwnerHome = !isOwnerBusy;
      balcony.step(cats);
      fish.step(dt);
      birds.step(dt, cats);
      const wasRunning = bath.isRunning;
      bath.step(dt, cats, ownerAt === 'sink');
      if (wasRunning && !bath.isRunning) say('owner', 'Ну во-ось!');
      if (bath.isMess) irritate(dt);
      drops.step(dt);
      const before = courier;
      if (!isOwnerBusy || courier.phase !== 'away') courier = stepCourier(courier, {isMet: ownerAt === 'door', door: doors.entrance.share, cats}, dt);
      if (ordered && before.phase === 'leave' && courier.phase === 'away') courier = {...courier, wait: ORDER_TIME};
      doors.entrance.setOpen(isDoorHeld || isDoorOpen(courier));
      if (before.phase === 'away' && courier.phase === 'ring') guise = !ordered && Math.random() < SANTA_SHARE ? 'santa' : 'courier';
      if (before.hasParcel && !courier.hasParcel) {
        if (guise === 'santa') {
          onSanta();
          hit('bell', 1.5);
        } else {
          parcels.deliver(ordered ?? undefined);
          ordered = null;
        }
      }
      if (before.phase === 'enter' && courier.phase === 'give') say('courier', guise === 'santa' ? 'Хо-хо-хо! З Новым годам!' : 'Дастаўка!');
      if (courier.phase === 'ring') {
        ring -= dt;
        if (ring <= 0) {
          ring = RING_PAUSE;
          hit('doorbell', 1);
        }
      } else ring = 0;
      // кот бачыць птушак і стракоча
      chatter -= dt;
      const hunter = cats.find((cat) => !cat.isAsleep && birds.isWatched(cat));
      if (hunter && chatter <= 0) {
        chatter = CHATTER_PAUSE;
        say(hunter.name, 'Ке-ке-ке');
      }
      bubbling -= dt;
      const bather = cats.find(bath.isIn);
      if (bather && bubbling <= 0) {
        bubbling = 4;
        say(bather.name, 'Плюх!');
      }
    },
    /** Кожны кадр: поза кур'ера. */
    update: (dt: number) => {
      const {phase, z, heading, speed, pet, ouch, hasParcel} = courier;
      for (const [name, {root}] of Object.entries(figures)) root.visible = name === guise && phase !== 'away';
      if (phase === 'away') return;
      const figure = figures[guise];
      // ад укусу падскоквае
      figure.root.position.set(HALL.x, ouch > 1.2 ? Math.sin(((ouch - 1.2) / 0.4) * Math.PI) * 0.07 : 0, z);
      figure.root.rotation.y = heading;
      figure.setParcel(hasParcel);
      figure.setPosture(hasParcel ? 'carry' : pet ? 'pet' : 'stand');
      figure.setExpression(ouch > 0 ? 'wary' : 'calm');
      figure.setLook(0, phase === 'stay' ? 0.35 : 0);
      figure.setPet(pet ? strokeOf(pet) : null);
      figure.update(dt, speed);
    },
    tidy: () => {
      fish.tidy();
      birds.tidy();
      parcels.tidy();
      bath.tidy();
      bites = 0;
      ordered = null;
      // пакуль кот на балконе, дзверы застаюцца адчыненыя
      balcony.tidy(visitors);
    },
  };
};
