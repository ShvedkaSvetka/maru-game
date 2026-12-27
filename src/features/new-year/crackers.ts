import {Group} from 'three';
import {bake, box, cylinder} from '../apartment';
import type {Extra, Prankster} from '../mischief';
import type {Bits} from './bits';
import type {World} from './types';

/** Тумба пад тэлевізарам, кансоль у калідоры, падваконне ў спальні. */
const PLACES = [{x: -2.44, y: 0.46, z: 0.95, color: '#c8323e'}, {x: -1.86, y: 0.92, z: 4.69, color: '#e0b04e'}, {x: -4.62, y: 0.36, z: 0.14, color: '#4f7f9a'}] as const;
const CONFETTI = ['#ff5a5f', '#ffc857', '#4fb0c6', '#8ac879', '#f4f0e8', '#c77dff'];
const TALL = 0.12;

/** Хлопушкі: адзін удар лапай — бах, і ўсюды канфеці. Потым хазяйцы гэта прыбіраць. */
export const createCrackers = ({hit, annoy, say}: World, bits: Bits) => {
  const object = new Group();
  const crackers = PLACES.map(({x, y, z, color}) => {
    const model = new Group();
    const tube = new Group();
    tube.add(cylinder(0.026, 0.019, TALL, [0, 0, 0], color), cylinder(0.0275, 0.0275, 0.012, [0, TALL - 0.012, 0], '#f6e7c4'), cylinder(0.0235, 0.0235, 0.01, [0, 0.05, 0], '#f6e7c4'));
    bake(tube);
    const lid = cylinder(0.024, 0.024, 0.006, [0, TALL - 0.002, 0], '#fdf6ee');
    const string = box([0.004, 0.003, 0.07], [0.012, 0, 0.045], '#f6e7c4', 0.001);
    model.add(tube, lid, string);
    model.position.set(x, y, z);
    object.add(model);
    return {x, y, z, model, lid, isUsed: false, tip: 0};
  });
  const pose = ({model, lid, isUsed, tip, y}: (typeof crackers)[number]) => {
    lid.visible = !isUsed;
    model.rotation.z = tip * (Math.PI / 2);
    model.position.y = y + tip * 0.024;
  };
  return {
    object,
    total: crackers.length,
    get used() {
      return crackers.filter(({isUsed}) => isUsed).length;
    },
    offers: (cat: Prankster): Extra[] => crackers.filter(({isUsed}) => !isUsed).map((cracker) => {
      const at = {x: cracker.x, y: cracker.y + TALL * 0.55, z: cracker.z};
      return {at, radius: 0.06, label: 'бахнуць хлопушку', act: () => {
        cracker.isUsed = true;
        bits.burst({...at, y: cracker.y + TALL + 0.02}, {count: 130, force: 3.1, colors: CONFETTI, isUp: true});
        hit('pop', 1);
        annoy('confetti', cat.name);
        say(cat.name, 'Ой! Бах!');
        return {...at, y: at.y + 0.35};
      }};
    }),
    step: (dt: number) => {
      for (const cracker of crackers) {
        if (!cracker.isUsed || cracker.tip >= 1) continue;
        cracker.tip = Math.min(1, cracker.tip + dt * 3);
        pose(cracker);
      }
    },
    tidy: () => {
      for (const cracker of crackers) {
        Object.assign(cracker, {isUsed: false, tip: 0});
        pose(cracker);
      }
    },
  };
};
