import {Group, Mesh, SphereGeometry, TorusGeometry} from 'three';
import {bake, box, cylinder, GIFTS} from '../apartment';
import type {Thing} from '../apartment';
import {toon} from '../art-style';
import type {Extra, Prankster} from '../mischief';
import type {Bits} from './bits';
import type {World} from './types';

type Toy = Omit<Thing, 'x' | 'y' | 'z'> & {isPlaything: true};
const ball = (color: string, stripe: string): Toy => {
  const object = new Group();
  const core = new Mesh(new SphereGeometry(0.036, 20, 14), toon(color));
  const ring = new Mesh(new TorusGeometry(0.0355, 0.004, 8, 28), toon(stripe));
  core.castShadow = true;
  object.add(core, ring);
  return {name: 'мячык', kind: 'round', sound: 'thud', radius: 0.036, height: 0.072, object, isPlaything: true};
};
const mouse = (color: string): Toy => {
  const object = new Group();
  const body = new Mesh(new SphereGeometry(1, 18, 12), toon(color));
  body.scale.set(0.024, 0.02, 0.042);
  body.castShadow = true;
  const nose = new Mesh(new SphereGeometry(0.0055, 8, 6), toon('#d9707a'));
  nose.position.set(0, 0, 0.042);
  const tail = new Mesh(new TorusGeometry(0.035, 0.0028, 6, 16, Math.PI), toon('#d9707a'));
  tail.rotation.x = Math.PI / 2;
  tail.position.set(0.035, -0.012, -0.038);
  object.add(body, nose, tail);
  for (const s of [-1, 1]) {
    const ear = new Mesh(new SphereGeometry(0.011, 10, 8), toon('#e8a9ad'));
    ear.scale.z = 0.4;
    ear.position.set(s * 0.015, 0.018, 0.016);
    const eye = new Mesh(new SphereGeometry(0.0034, 6, 5), toon('#1d1a1c'));
    eye.position.set(s * 0.012, 0.006, 0.034);
    object.add(ear, eye);
  }
  return {name: 'мышку', kind: 'flat', sound: 'thud', radius: 0.035, height: 0.04, object, isPlaything: true};
};
const bell = (): Toy => {
  const object = new Group();
  const core = new Mesh(new SphereGeometry(0.03, 20, 14), toon('#e8b84c'));
  core.castShadow = true;
  const slot = new Mesh(new TorusGeometry(0.0295, 0.003, 6, 24), toon('#7a5524'));
  const loop = new Mesh(new TorusGeometry(0.009, 0.003, 6, 14), toon('#c04450'));
  loop.position.y = 0.036;
  object.add(core, slot, loop);
  return {name: 'бразготку', kind: 'round', sound: 'bell', radius: 0.031, height: 0.062, object, isPlaything: true};
};
/** Выпадковая цацка для ката. */
export const createToy = (random: () => number): Toy => [() => mouse('#9a94a6'), () => ball('#e2573f', '#fff0dc'), bell, () => mouse('#d9b48a'), () => ball('#4f9ab0', '#f0d29a')][Math.floor(random() * 5)]();

type Gift = (typeof GIFTS)[number];
/** Загорнутая скрынка, стужка і тая ж скрынка без вечка. */
const createGift = ({x, z, width: w, depth: d, height: h, color, ribbon}: Gift, isBig: boolean) => {
  const object = new Group();
  const wrapped = new Group();
  const bow = new Group();
  const open = new Group();
  wrapped.add(box([w, h, d], [0, 0, 0], color, 0.012));
  bow.add(box([w + 0.006, h + 0.006, 0.035], [0, 0, 0], ribbon, 0.004), box([0.035, h + 0.007, d + 0.006], [0, 0, 0], ribbon, 0.004));
  for (const s of [-1, 1]) {
    const loop = new Mesh(new TorusGeometry(0.035, 0.009, 6, 14), toon(ribbon));
    loop.position.set(s * 0.034, h + 0.025, 0);
    loop.rotation.z = s * 0.5;
    loop.scale.y = 0.65;
    bow.add(loop);
  }
  // у вялікай скрынцы сценкі нізкія: кот праз іх пераступае
  const wall = isBig ? 0.13 : h * 0.8;
  const card = '#c99a66';
  open.add(box([w, 0.01, d], [0, 0, 0], card, 0.002));
  for (const s of [-1, 1]) open.add(box([0.012, wall, d], [s * (w / 2 - 0.006), 0, 0], color, 0.003), box([w, wall, 0.012], [0, 0, s * (d / 2 - 0.006)], color, 0.003), box([0.012, wall - 0.004, d - 0.026], [s * (w / 2 - 0.016), 0, 0], card, 0.002), box([w - 0.026, wall - 0.004, 0.012], [0, 0, s * (d / 2 - 0.016)], card, 0.002));
  // вечка ляжыць побач, прыхіленае да скрынкі
  const lid = box([d * 0.9, 0.02, h * 0.95], [0, 0, 0], color, 0.004);
  lid.rotation.set(0.95, 0, 0);
  lid.position.set(-w * 0.1, h * 0.36, d / 2 + h * 0.3);
  open.add(lid);
  if (!isBig) open.add(cylinder(0.03, 0.03, 0.004, [0, 0.011, 0], ribbon));
  for (const part of [wrapped, open]) bake(part);
  object.add(wrapped, bow, open);
  object.position.set(x, 0, z);
  return {object, wrapped, bow, open};
};

/** Столькі ўдараў лапай трэба, каб раздзерці падарунак. */
export const TEARS = 3;
export const createGifts = ({hit, annoy, say, addToy, random}: World, bits: Bits) => {
  const object = new Group();
  const gifts = GIFTS.map((gift, i) => ({...gift, ...createGift(gift, i === 0), torn: 0}));
  const show = () => {
    for (const {wrapped, bow, open, torn} of gifts) {
      wrapped.visible = torn < TEARS;
      bow.visible = torn === 0;
      open.visible = torn >= TEARS;
    }
  };
  for (const gift of gifts) object.add(gift.object);
  show();
  const [big] = gifts;
  /** Колькі секунд кожны кот ужо сядзіць у скрынцы; -1 — ужо сказаў. */
  const seated = new Map<string, number>();

  const tear = (gift: (typeof gifts)[number], cat: Prankster) => {
    gift.torn++;
    const top = {x: gift.x, y: gift.height + 0.02, z: gift.z};
    bits.burst(top, {count: gift.torn === TEARS ? 26 : 14, force: 1.5, colors: [gift.color, gift.ribbon], size: 0.03});
    hit(gift.torn === TEARS ? 'crack' : 'cloth', 1);
    show();
    if (gift.torn < TEARS) return top;
    annoy('gift', cat.name);
    const toy = createToy(random);
    say(cat.name, `Ого, ${{мячык: 'мячык', мышку: 'мышка', бразготку: 'бразготка'}[toy.name]}!`);
    // цацка выскоквае ў бок ката, каб яе было відаць
    const [dx, dz] = [cat.position.x - gift.x, cat.position.z - gift.z];
    const away = Math.hypot(dx, dz) || 1;
    const side = random() < 0.5 ? 1 : -1;
    const [px, pz] = [dx / away * 0.5 + (dz / away) * side, dz / away * 0.5 - (dx / away) * side];
    const out = Math.max(gift.width, gift.depth) * 0.62 + toy.radius;
    const from = {x: gift.x + px * out, y: gift.height, z: gift.z + pz * out};
    addToy({...toy, ...from}, {x: px * 0.7, y: 1.5, z: pz * 0.7});
    return from;
  };
  return {
    object,
    total: gifts.length,
    get opened() {
      return gifts.filter(({torn}) => torn >= TEARS).length;
    },
    /** У раскрытую вялікую скрынку кот пераступае праз край. */
    get isBoxOpen() {
      return big.torn >= TEARS;
    },
    offers: (cat: Prankster): Extra[] => gifts.filter(({torn}) => torn < TEARS).map((gift) => ({at: {x: gift.x, y: gift.height * 0.8, z: gift.z}, radius: Math.min(gift.width, gift.depth) / 2, label: 'раздзерці падарунак', isLow: true, act: () => tear(gift, cat)})),
    step: (dt: number, cats: readonly Prankster[]) => {
      for (const {name, position, speed, isAsleep, height} of cats) {
        const isIn = big.torn >= TEARS && height < 0.1 && !isAsleep && speed < 0.05 && Math.abs(position.x - big.x) < big.width / 2 && Math.abs(position.z - big.z) < big.depth / 2;
        const before = seated.get(name) ?? 0;
        const time = !isIn ? 0 : before < 0 ? before : before + dt;
        seated.set(name, time > 0.8 ? -1 : time);
        if (time > 0.8) say(name, 'Мая скрынка!');
      }
    },
    /** Новыя падарункі замест раскрытых. */
    refill: () => {
      for (const gift of gifts) gift.torn = 0;
      show();
    },
  };
};
