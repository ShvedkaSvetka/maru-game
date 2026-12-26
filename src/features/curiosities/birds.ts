import {ConeGeometry, CylinderGeometry, Group, Mesh, SphereGeometry, Vector3} from 'three';
import type {Point} from '../../shared/collision';
import {FAN} from '../apartment';
import {toon} from '../art-style';
import type {Extra} from '../mischief';
import type {Hit, Visitor} from './types';

type Spot = Point & {y: number};
const RAIL = 1.005;
/** Дзе птушкі садзяцца: на падлозе балкона, на парэнчах і на кандыцыянеры. */
const SPOTS: readonly Spot[] = [
  {x: 1.2, y: 0, z: -1.38}, {x: 1.55, y: 0, z: -1.02}, {x: 0.75, y: 0, z: -1.32},
  {x: 1, y: RAIL, z: -1.74}, {x: 1.5, y: RAIL, z: -1.74}, {x: 2.05, y: RAIL, z: -1.74}, {x: 2.3, y: FAN.top, z: -1.18},
];
/** Далей за гэта птушка ката не баіцца, а бліжэй заўважае кожны хуткі рух. */
const WARY = 1.9;
const FLIGHT_TIME = 1.5;
const AWAY = {least: 6, most: 11} as const;
/** Праз колькі секунд чарада змяняецца іншай: least і яшчэ да more. */
export const CHANGE = {least: 70, more: 50} as const;

type Palette = {body: string; chest: string; collar: string; throat: string; head: string; cheek: string; wing: string; bar: string; tail: string; leg: string; beak: string; eye: string};
export type BirdKind = 'pigeon' | 'sparrow' | 'bullfinch';
type Kind = {
  size: number; colors: readonly Partial<Palette>[]; palette: Palette; /** Як часта прылятае. */ weight: number; voice: 'coo' | 'chirp';
  /** Злавіць каго; хто глядзіць; хто прыляцеў. */ whom: string; who: string; arrived: string; /** Скача, а не ходзіць. */ isHopping: boolean;
};
export const KINDS: Record<BirdKind, Kind> = {
  pigeon: {
    size: 1, weight: 3, voice: 'coo', whom: 'голуба', who: 'Голуб', arrived: 'На балкон прыляцелі галубы', isHopping: false,
    palette: {body: '#8d98ab', chest: '#8d98ab', collar: '#8b7aa6', throat: '#6f9a94', head: '#76829a', cheek: '#76829a', wing: '#a3acbb', bar: '#4d5666', tail: '#4d5666', leg: '#d9705f', beak: '#4f4a58', eye: '#d9632f'},
    colors: [{}, {body: '#a5adbb', chest: '#a5adbb'}, {body: '#747f94', chest: '#747f94'}],
  },
  sparrow: {
    size: 0.6, weight: 4, voice: 'chirp', whom: 'вераб\'я', who: 'Верабей', arrived: 'На балкон прыляцелі вераб\'і', isHopping: true,
    palette: {body: '#c9b494', chest: '#d8c7ab', collar: '#3b302c', throat: '#3b302c', head: '#8a5a38', cheek: '#e6d9c4', wing: '#97633a', bar: '#4a3527', tail: '#5d4532', leg: '#b98a6a', beak: '#4a4038', eye: '#1d1a1c'},
    colors: [{}, {head: '#7d6a55', throat: '#d8c7ab', collar: '#d8c7ab'}, {wing: '#8a5832'}, {head: '#7d6a55', throat: '#d8c7ab', collar: '#d8c7ab', wing: '#a1764c'}, {body: '#bfa886'}],
  },
  bullfinch: {
    size: 0.68, weight: 2, voice: 'chirp', whom: 'снегіра', who: 'Снягір', arrived: 'На балкон прыляцелі снегіры', isHopping: true,
    palette: {body: '#8c97a8', chest: '#e2573f', collar: '#e2573f', throat: '#e2573f', head: '#22222a', cheek: '#e2573f', wing: '#7f8b9e', bar: '#f0ece6', tail: '#22222a', leg: '#6d5a55', beak: '#22222a', eye: '#0f0f14'},
    colors: [{}, {}, {chest: '#c9a794', collar: '#c9a794', throat: '#c9a794', cheek: '#c9a794', body: '#a3937f'}],
  },
};

const createBird = ({size, isHopping}: Kind, paint: Palette) => {
  const object = new Group();
  const part = (radius: [number, number, number], at: [number, number, number], color: string, parent: Group = object) => {
    const mesh = new Mesh(new SphereGeometry(1, 18, 12), toon(color));
    mesh.scale.set(...radius);
    mesh.position.set(...at);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };
  part([0.057, 0.063, 0.08], [0, 0.102, 0], paint.body).rotation.x = -0.35;
  // у малых птушак грудка круглейшая і іншага колеру
  if (isHopping) part([0.054, 0.058, 0.055], [0, 0.103, 0.026], paint.chest);
  part([0.03, 0.012, 0.045], [0, 0.082, -0.085], paint.tail).rotation.x = isHopping ? -0.25 : 0.2;
  const neck = new Group();
  neck.position.set(0, isHopping ? 0.122 : 0.13, isHopping ? 0.045 : 0.055);
  part([0.036, 0.03, 0.036], [0, 0, 0], paint.collar, neck);
  part([0.028, 0.036, 0.029], [0, 0.024, 0.006], paint.throat, neck);
  // галава буйнейшая адносна цела
  const head = new Group();
  head.position.set(0, 0.06, 0.016);
  head.scale.setScalar(isHopping ? 1.5 : 1);
  part([0.023, 0.023, 0.025], [0, 0, 0], paint.head, head);
  if (isHopping) for (const s of [-1, 1]) part([0.012, 0.012, 0.014], [s * 0.012, -0.006, 0.008], paint.cheek, head);
  else part([0.006, 0.005, 0.007], [0, 0.003, 0.024], '#f1ece4', head);
  const beak = new Mesh(new ConeGeometry(isHopping ? 0.007 : 0.0055, 0.019, 8), toon(paint.beak));
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, -0.003, 0.03);
  head.add(beak);
  for (const s of [-1, 1]) part([0.005, 0.005, 0.005], [s * 0.02, 0.006, 0.01], paint.eye, head);
  neck.add(head);
  object.add(neck);
  const wings = [-1, 1].map((s) => {
    const wing = new Group();
    wing.position.set(s * 0.044, 0.122, 0.015);
    part([0.013, 0.04, 0.068], [s * 0.009, -0.018, -0.028], paint.wing, wing);
    for (const back of [-0.03, -0.058]) part([0.0135, 0.03, 0.008], [s * 0.0105, -0.02, back], paint.bar, wing);
    object.add(wing);
    return wing;
  });
  for (const s of [-1, 1]) {
    const leg = new Mesh(new CylinderGeometry(0.004, 0.004, 0.05, 6), toon(paint.leg));
    leg.position.set(s * 0.02, 0.025, 0.005);
    object.add(leg);
  }
  object.scale.setScalar(size);
  return {object, neck, wings};
};
const createFeather = () => {
  const feather = new Mesh(new SphereGeometry(1, 10, 6), toon('#cfd6e2'));
  feather.scale.set(0.01, 0.002, 0.034);
  return feather;
};

/**
 * Птушкі на балконе: галубы, вераб'і ці снегіры, па чарзе і выпадкова. Пужае іх не сам кот, а яго рух: калі падкрадацца кароткімі крокамі і заміраць,
 * пакуль птушка глядзіць, можна падысці на адлегласць лапы.
 */
export const createBirds = (hit: Hit, random: () => number = Math.random) => {
  const object = new Group();
  const from = new Vector3();
  const to = new Vector3();
  const createFlock = (kind: BirdKind) => KINDS[kind].colors.map((colors, i) => {
    const model = createBird(KINDS[kind], {...KINDS[kind].palette, ...colors});
    object.add(model.object);
    const spot: Spot = SPOTS[[0, 3, 1, 5, 2][i]];
    return {...model, spot, state: 'perched' as 'perched' | 'leaving' | 'away' | 'coming', time: 0, alert: 0, heading: i * 2, at: {...spot}, far: {x: spot.x, y: 4, z: -8}, peck: i * 1.3};
  });
  const flocks = {pigeon: createFlock('pigeon'), sparrow: createFlock('sparrow'), bullfinch: createFlock('bullfinch')};
  for (const bird of [...flocks.sparrow, ...flocks.bullfinch]) {
    bird.state = 'away';
    bird.object.visible = false;
  }
  type Bird = (typeof flocks.pigeon)[number];
  let kind: BirdKind = 'pigeon';
  let flock = flocks[kind];
  /** Праз колькі секунд чарада паляціць і прыляціць іншая. */
  let untilChange: number = CHANGE.least + random() * CHANGE.more;
  /** Колькі секунд пісаць, хто прыляцеў. */
  let news = 0;
  let feathers: {mesh: Mesh; age: number}[] = [];
  let caught = 0;
  let voice = 4;

  const fly = (bird: Bird, isLoud = true) => {
    Object.assign(bird, {state: 'leaving', time: 0, alert: 0, far: {x: bird.spot.x + (random() - 0.5) * 5, y: 3.4 + random(), z: -8}});
    if (isLoud) hit('flap', 1);
  };
  const catchIt = (bird: Bird) => () => {
    if (bird.state !== 'perched') return null;
    caught++;
    // птушка цэлая: у лапах застаюцца толькі пёры
    for (let i = 0; i < 4; i++) {
      const mesh = createFeather();
      mesh.position.set(bird.at.x + (random() - 0.5) * 0.12, bird.at.y + 0.2 + random() * 0.15, bird.at.z + (random() - 0.5) * 0.12);
      object.add(mesh);
      feathers.push({mesh, age: random() * 3});
    }
    fly(bird);
    return bird.at;
  };
  const pickNext = (): BirdKind => {
    const others = (Object.keys(KINDS) as BirdKind[]).filter((name) => name !== kind);
    let left = random() * others.reduce((sum, name) => sum + KINDS[name].weight, 0);
    return others.find((name) => (left -= KINDS[name].weight) < 0) ?? others[0];
  };
  const comeAs = (next: BirdKind) => {
    for (const bird of flock) {
      bird.state = 'away';
      bird.object.visible = false;
    }
    kind = next;
    flock = flocks[next];
    untilChange = CHANGE.least + random() * CHANGE.more;
    news = 7;
    // прылятаюць не разам, а адна за адной
    for (const bird of flock) Object.assign(bird, {state: 'away', time: AWAY.least - 0.5 - random() * 2.5});
  };
  const ease = (t: number) => t * t * (3 - 2 * t);

  return {
    object,
    get flock(): readonly {at: Spot; alert: number; state: string}[] {
      return flock;
    },
    get kind() {
      return kind;
    },
    /** Хто толькі што прыляцеў. */
    get news() {
      return news > 0 ? KINDS[kind].arrived : '';
    },
    comeAs,
    get caught() {
      return caught;
    },
    offers: (cat: Visitor): Extra[] => (cat.position.z > -0.3 ? [] : flock.filter(({state}) => state === 'perched').map((bird) => ({at: {x: bird.at.x, y: bird.at.y + 0.1 * KINDS[kind].size, z: bird.at.z}, radius: 0.08 * KINDS[kind].size, label: `злавіць ${KINDS[kind].whom}`, isLow: bird.at.y < cat.height + 0.1, act: catchIt(bird)}))),
    /** Кот на балконе заміраў і цікуе птушак. */
    isWatched: (cat: Visitor) => cat.position.z < 0.2 && cat.speed < 0.05 && flock.some(({at, state}) => state === 'perched' && Math.hypot(at.x - cat.position.x, at.z - cat.position.z) < 1.5),
    step: (dt: number, cats: readonly Visitor[]) => {
      const outside = cats.filter(({position}) => position.z < 0);
      news = Math.max(0, news - dt);
      untilChange -= dt;
      // пакуль кот палюе, чарада не мяняецца
      const isChanging = untilChange < 0 && !outside.length;
      if (isChanging) {
        for (const bird of flock) if (bird.state === 'perched') fly(bird, false);
        if (flock.every(({state}) => state === 'away')) comeAs(pickNext());
      }
      voice -= dt;
      if (voice <= 0) {
        voice = (KINDS[kind].voice === 'chirp' ? 2.5 : 5) + random() * 6;
        if (cats.some(({position}) => position.z < 1.2 && position.x > 0.6) && flock.some(({state}) => state === 'perched')) hit(KINDS[kind].voice, 1);
      }
      const {isHopping} = KINDS[kind];
      for (const bird of flock) {
        let hop = 0;
        bird.time += dt;
        const {state, time, spot, far, at, neck, wings} = bird;
        if (state === 'perched') {
          Object.assign(at, spot);
          let noise = 0;
          for (const cat of outside) {
            const distance = Math.hypot(cat.position.x - at.x, cat.position.z - at.z);
            const near = Math.max(0, 1 - distance / WARY);
            noise += cat.isFlying ? near * 4.2 : cat.speed > 0.05 ? cat.speed * near * 4 : 0;
            // скочыў проста на птушку
            if (cat.isFlying && distance < 0.34 && Math.abs(cat.height - at.y) < 0.5) {
              catchIt(bird)();
              break;
            }
          }
          if (bird.state !== 'perched') continue;
          bird.alert = Math.max(0, bird.alert + (noise > 0 ? noise : -0.45) * dt);
          if (bird.alert > 1) fly(bird);
          // насцярожаная птушка выцягвае шыю, спакойны дзяўбе
          const isWary = bird.alert > 0.3;
          bird.peck += dt;
          const dip = !isWary && at.y === 0 && bird.peck % 3.4 < 1.1 ? Math.abs(Math.sin(bird.peck * 8)) : 0;
          neck.rotation.x = dip * 1.5;
          // верабей не ходзіць, а падскоквае
          if (isHopping && !isWary && bird.peck % 2.3 > 1.7) hop = Math.abs(Math.sin(((bird.peck % 2.3) - 1.7) * 10.5)) * 0.035;
          neck.scale.y = isWary ? 1.25 : 1;
          neck.rotation.y = isWary ? 0 : Math.sin(bird.peck * 0.9) * 0.6;
          if (isWary && outside.length) bird.heading = Math.atan2(outside[0].position.x - at.x, outside[0].position.z - at.z);
        } else if (state === 'leaving' || state === 'coming') {
          const t = ease(Math.min(1, time / FLIGHT_TIME));
          from.set(spot.x, spot.y, spot.z).lerp(to.set(far.x, far.y, far.z), state === 'leaving' ? t : 1 - t);
          Object.assign(at, {x: from.x, y: from.y + Math.sin(t * Math.PI) * 0.7, z: from.z});
          const sign = state === 'leaving' ? 1 : -1;
          bird.heading = Math.atan2((far.x - spot.x) * sign, (far.z - spot.z) * sign);
          neck.rotation.set(0, 0, 0);
          if (time >= FLIGHT_TIME) Object.assign(bird, {state: state === 'leaving' ? 'away' : 'perched', time: state === 'leaving' ? -random() * (AWAY.most - AWAY.least) : 0});
        } else if (time > AWAY.least && !isChanging) {
          const free = SPOTS.filter((s) => flock.every((other) => other === bird || other.spot !== s) && outside.every(({position}) => Math.hypot(position.x - s.x, position.z - s.z) > 1.1));
          if (free.length) Object.assign(bird, {state: 'coming', time: 0, spot: free[Math.floor(random() * free.length)]});
        }
        const isFlying = bird.state === 'leaving' || bird.state === 'coming';
        bird.object.visible = bird.state !== 'away';
        bird.object.position.set(at.x, at.y + hop, at.z);
        bird.object.rotation.y = bird.heading;
        wings.forEach((wing, i) => {
          const s = i ? 1 : -1;
          wing.rotation.z = isFlying ? s * (1.5 + Math.sin(bird.time * (isHopping ? 40 : 26)) * 0.9) : 0;
          wing.scale.y = isFlying ? 3.4 : 1;
        });
      }
      feathers = feathers.filter((feather) => {
        feather.age += dt;
        const {position, rotation} = feather.mesh;
        if (position.y > 0.01) {
          position.y = Math.max(0.008, position.y - dt * 0.16);
          position.x += Math.sin(feather.age * 3) * dt * 0.09;
          rotation.set(Math.sin(feather.age * 3) * 0.5, feather.age, Math.cos(feather.age * 2.4) * 0.4);
        }
        if (feather.age < 40) return true;
        object.remove(feather.mesh);
        return false;
      });
    },
    tidy: () => {
      for (const {mesh} of feathers) object.remove(mesh);
      feathers = [];
      caught = 0;
    },
  };
};
