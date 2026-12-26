import {CylinderGeometry, Group, Mesh, SphereGeometry} from 'three';
import {isInside} from '../../shared/collision';
import type {Point} from '../../shared/collision';
import {PERCH, TOILET, TOILET_BOWL} from '../apartment';
import type {Hinge} from '../apartment';
import {NO_INK_LAYER, toon} from '../art-style';
import type {CatName} from '../art-style';
import type {Extra} from '../mischief';
import type {Drops} from './drops';
import type {Hit, Visitor} from './types';

const {x: X, z: Z, rim, water: WATER} = TOILET_BOWL;
const FISH = [{color: '#ff7a1f', fin: '#ffc04a'}, {color: '#2f7fd0', fin: '#9fd8ff'}, {color: '#fff4e0', fin: '#f0452f'}] as const;
/** Рыбку відаць каля паверхні, пакуль яна не глыбей за гэта (0 — уверсе, 1 — на дне). */
const SHALLOW = 0.45;
const JUMP_TIME = 0.95;
const FEAR_TIME = 1.8;

/** Мадэль рыбкі: трэба і тут, і ў зубах ката. */
export const createFishModel = (index: number) => {
  const {color, fin} = FISH[index];
  const fish = new Group();
  const body = new Mesh(new SphereGeometry(1, 16, 12), toon(color));
  body.scale.set(0.011, 0.014, 0.027);
  const tail = new Mesh(new SphereGeometry(1, 10, 8), toon(fin));
  tail.scale.set(0.003, 0.016, 0.014);
  tail.position.z = -0.034;
  const back = new Mesh(new SphereGeometry(1, 10, 8), toon(fin));
  back.scale.set(0.003, 0.009, 0.013);
  back.position.set(0, 0.014, -0.003);
  for (const s of [-1, 1]) {
    const eye = new Mesh(new SphereGeometry(0.0032, 8, 6), toon('#26252b'));
    eye.position.set(s * 0.0085, 0.004, 0.017);
    fish.add(eye);
  }
  fish.add(body, tail, back);
  fish.scale.setScalar(1.25);
  return {object: fish, tail};
};

const isInRoom = ({position: {x, z}}: Visitor) => x > 0.75 && x < 1.99 && z > 3.39 && z < 4.29;
/** Кот на ўнітазе: на вечку або на краі чашы. */
const isPerched = ({position: {x, z}, height, isFlying}: Visitor) => !isFlying && height > 0.35 && x > PERCH.x - 0.08 && x < TOILET.maxX && z > TOILET.minZ && z < TOILET.maxZ;

/** Рыбкі ва ўнітазе: плаваюць па крузе, то ўсплываюць, то хаваюцца на дно. */
/** onCatch — рыбка трапіла ў зубы ката; false — зубы занятыя, і яна падае назад у ваду. */
export const createFishing = (lid: Hinge, drops: Drops, hit: Hit, onCatch: (by: CatName, fish: number, at: Point & {y: number}) => boolean = () => false) => {
  const object = new Group();
  const water = new Mesh(new CylinderGeometry(0.142, 0.13, 0.004, 36), toon('#7cc9e0', {transparent: true, opacity: 0.34, depthWrite: false}));
  water.scale.x = TOILET_BOWL.long / TOILET_BOWL.wide;
  water.position.set(X, WATER, Z);
  water.layers.set(NO_INK_LAYER);
  object.add(water);
  const school = FISH.map((_, i) => {
    const model = createFishModel(i);
    object.add(model.object);
    return {...model, angle: i * 2.1, dive: i === 0 ? 0 : 1, goal: i === 0 ? 0 : 1, left: 1.2 + i, jump: null as number | null, by: null as CatName | null, /** Яе забраў кот. */ isAway: false, at: {x: X, y: WATER, z: Z}};
  });
  type Fish = (typeof school)[number];
  let fear = 0;
  let caught = 0;
  let isOpen = false;

  const splash = (at: {x: number; z: number}, count: number) => {
    drops.burst({x: at.x, y: WATER + 0.01, z: at.z}, count, 1.3, WATER - 0.02);
    hit('splash', 1);
  };
  const scare = () => {
    fear = FEAR_TIME;
    for (const fish of school) if (fish.jump === null) Object.assign(fish, {goal: 1, left: FEAR_TIME + Math.random() * 1.5});
  };
  const grab = (fish: Fish, by: CatName) => () => {
    // пакуль лапа ляцела, рыбка магла нырнуць
    if (fish.jump !== null || fish.dive > SHALLOW + 0.15) {
      splash(fish.at, 8);
      scare();
      return null;
    }
    fish.jump = 0;
    fish.by = by;
    caught++;
    splash(fish.at, 18);
    scare();
    return fish.at;
  };
  const place = (fish: Fish) => {
    const {angle, dive, jump, at} = fish;
    const reach = 0.1 - dive * 0.045;
    const arc = jump === null ? 0 : Math.sin((jump / JUMP_TIME) * Math.PI);
    Object.assign(at, {x: X + Math.cos(angle) * reach * 1.25 - arc * 0.06, y: WATER - 0.008 - dive * 0.06 + arc * 0.34, z: Z + Math.sin(angle) * reach});
    fish.object.position.set(at.x, at.y, at.z);
    fish.object.rotation.set(jump === null ? 0 : (jump / JUMP_TIME - 0.5) * 2.4, -angle, 0);
  };
  school.forEach(place);

  return {
    object,
    get caught() {
      return caught;
    },
    get isOpen() {
      return isOpen;
    },
    isPerched,
    /** Кот стаіць каля адчыненага ўнітаза, але яшчэ не заскочыў. */
    isBelow: (cat: Visitor) => isOpen && cat.height < 0.2 && isInRoom(cat),
    offers: (cat: Visitor, others: readonly Visitor[]): Extra[] => {
      if (!isInRoom(cat)) return [];
      const isOn = isPerched(cat);
      if (!isOn && cat.height > 0.2) return [];
      if (!isOpen) {
        // пакуль на вечку сядзіць другі кот, яго не адкрыць
        if (others.some(({position, height}) => height > 0.3 && isInside(position, {kind: 'box', ...TOILET}))) return [];
        const edge = isOn ? {x: cat.position.x + Math.sin(cat.heading) * 0.22, z: cat.position.z + Math.cos(cat.heading) * 0.22} : {x: X - TOILET_BOWL.long + 0.04, z: Z};
        return [{at: {...edge, y: rim + 0.02}, radius: 0.06, label: 'адчыніць унітаз', isOnly: isOn, act: () => {
          isOpen = true;
          lid.setOpen(true);
          hit('thud', 1);
          return null;
        }}];
      }
      // рыбак ловяць толькі зверху: з падлогі вады не відаць
      if (!isOn || lid.share < 1) return [];
      const [fish] = school.filter(({dive, jump, isAway}) => !isAway && dive < SHALLOW && jump === null).sort((a, b) => Math.hypot(a.at.x - cat.position.x, a.at.z - cat.position.z) - Math.hypot(b.at.x - cat.position.x, b.at.z - cat.position.z));
      if (fish) return [{at: {...fish.at}, radius: 0.045, label: 'злавіць рыбку', isOnly: true, act: grab(fish, cat.name)}];
      return [{at: {x: X - 0.04, y: WATER, z: Z}, radius: 0.09, label: 'пабоўтаць лапай', isOnly: true, act: () => {
        splash({x: X - 0.04, z: Z}, 12);
        scare();
        return null;
      }}];
    },
    step: (dt: number) => {
      if (!isOpen) return;
      fear = Math.max(0, fear - dt);
      for (const fish of school) {
        if (fish.isAway) continue;
        if (fish.jump !== null) {
          fish.jump += dt;
          // на самым версе рыбку хапаюць зубы
          if (fish.by && fish.jump >= JUMP_TIME / 2) {
            fish.isAway = onCatch(fish.by, school.indexOf(fish), fish.at);
            fish.by = null;
            if (fish.isAway) {
              Object.assign(fish, {jump: null, dive: 1, goal: 1, left: 2.5});
              fish.object.visible = false;
              continue;
            }
          }
          if (fish.jump >= JUMP_TIME) {
            fish.jump = null;
            Object.assign(fish, {goal: 1, left: 2.5});
            splash(fish.at, 16);
          }
        } else {
          fish.angle += dt * (fear > 0 ? 3.4 : 0.8);
          fish.left -= dt;
          if (fish.left <= 0) Object.assign(fish, {goal: 1 - fish.goal, left: fish.goal === 1 ? 2.4 + Math.random() * 1.6 : 1.2 + Math.random() * 1.6});
          fish.dive += Math.sign(fish.goal - fish.dive) * Math.min(Math.abs(fish.goal - fish.dive), dt * 2.2);
        }
        fish.tail.rotation.y = Math.sin(fish.angle * 14) * 0.5;
        place(fish);
      }
    },
    /** Рыбка зноў у вадзе. */
    giveBack: (index: number) => {
      school[index].isAway = false;
      school[index].object.visible = true;
    },
    tidy: () => {
      for (const fish of school) {
        fish.isAway = false;
        fish.object.visible = true;
      }
      isOpen = false;
      caught = 0;
      lid.setOpen(false);
    },
  };
};
