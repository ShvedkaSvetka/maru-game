import {CylinderGeometry, Group, Mesh, SphereGeometry} from 'three';
import {bake, box, cylinder, glowing, TRACK, withoutInk} from '../apartment';
import {toon} from '../art-style';
import type {Extra, Prankster} from '../mischief';
import type {Spot, World} from './types';

const SPEED = 0.34;
const GAP = 0.135;
/** Цягнік сам рушыць праз столькі секунд і столькі едзе. */
export const TRIPS = {first: 12, pause: 40, last: 35} as const;
const BUMP = 0.17;

/** Пункт на авале і кірунак руху. */
const pointAt = (angle: number) => ({x: TRACK.x + Math.cos(angle) * TRACK.rx, z: TRACK.z + Math.sin(angle) * TRACK.rz, heading: Math.atan2(-Math.sin(angle) * TRACK.rx, Math.cos(angle) * TRACK.rz)});
/** На колькі радыянаў адпавядае метр дарогі ў гэтым месцы. */
const turnFor = (angle: number, metres: number) => metres / Math.hypot(Math.sin(angle) * TRACK.rx, Math.cos(angle) * TRACK.rz);

const createTrack = () => {
  const track = new Group();
  const steps = 56;
  for (let i = 0; i < steps; i++) {
    const {x, z, heading} = pointAt((i / steps) * Math.PI * 2);
    if (i % 2 === 0) {
      const tie = box([0.082, 0.006, 0.014], [x, 0.004, z], '#8a5c3d', 0.002);
      tie.rotation.y = heading;
      track.add(tie);
    }
    for (const s of [-1, 1]) {
      const rail = box([0.005, 0.007, 0.056], [x + Math.cos(heading) * s * 0.024, 0.009, z - Math.sin(heading) * s * 0.024], '#b9bcc4', 0.001);
      rail.rotation.y = heading;
      track.add(rail);
    }
  }
  return bake(track);
};
const wheels = (car: Group, along: readonly number[]) => {
  for (const z of along) for (const s of [-1, 1]) {
    const wheel = new Mesh(new CylinderGeometry(0.014, 0.014, 0.008, 16), toon('#33303a'));
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(s * 0.026, 0.029, z);
    car.add(wheel);
  }
};
const createEngine = () => {
  const engine = new Group();
  engine.add(box([0.05, 0.016, 0.125], [0, 0.03, 0], '#33303a', 0.004), box([0.056, 0.058, 0.042], [0, 0.046, -0.038], '#c8323e', 0.005), box([0.066, 0.008, 0.052], [0, 0.104, -0.038], '#2f5d57', 0.003), cylinder(0.009, 0.007, 0.036, [0, 0.082, 0.038], '#33303a'), cylinder(0.014, 0.009, 0.012, [0, 0.114, 0.038], '#e0b04e'));
  const boiler = new Mesh(new CylinderGeometry(0.023, 0.023, 0.075, 22), toon('#2f6b5a'));
  boiler.rotation.x = Math.PI / 2;
  boiler.position.set(0, 0.067, 0.022);
  boiler.castShadow = true;
  engine.add(boiler);
  wheels(engine, [-0.04, 0, 0.04]);
  bake(engine);
  const lamp = new Mesh(new SphereGeometry(0.008, 10, 8), glowing('#ffe2a0', 2));
  lamp.position.set(0, 0.07, 0.062);
  engine.add(withoutInk(lamp));
  return engine;
};
const createWagon = (color: string, load: readonly string[]) => {
  const wagon = new Group();
  wagon.add(box([0.054, 0.034, 0.1], [0, 0.032, 0], color, 0.005), box([0.012, 0.006, 0.05], [0, 0.034, 0.066], '#33303a', 0.002));
  load.forEach((paint, i) => wagon.add(box([0.03, 0.028, 0.026], [0, 0.064, -0.03 + i * 0.03], paint, 0.003)));
  wheels(wagon, [-0.03, 0.03]);
  return bake(wagon);
};

/** Цацачны цягнік вакол ёлкі: часам едзе сам, а лапай яго можна пусціць, перакуліць і паставіць назад. */
export const createTrain = ({hit, say}: World) => {
  const object = new Group();
  const cars = [createEngine(), createWagon('#e0b04e', ['#c8323e', '#f3ece2', '#3d6f66']), createWagon('#c8323e', ['#3d6f66', '#e0b04e', '#c8323e'])];
  object.add(createTrack(), ...cars);
  let state: 'still' | 'going' | 'tipped' = 'still';
  let angle = 0.35;
  let wait: number = TRIPS.first;
  let toot = 0;
  let isBlocked = false;
  /** Наколькі вагоны ўжо ляжаць на баку. */
  let tilt = 0;
  let falls = 0;
  const places = cars.map((): Spot => ({x: 0, y: 0, z: 0}));
  const pose = () => cars.forEach((car, i) => {
    const {x, z, heading} = pointAt(angle - turnFor(angle, GAP * i));
    // перакулены цягнік адлятае вонкі ад рэек
    const out = tilt * (0.05 + (i % 2) * 0.025);
    const [cos, sin] = [Math.cos(heading), Math.sin(heading)];
    const side = (x - TRACK.x) * cos - (z - TRACK.z) * sin > 0 ? 1 : -1;
    car.position.set(x + cos * out * side, tilt * 0.026, z - sin * out * side);
    car.rotation.set(0, heading + tilt * (i - 1) * 0.35, 0);
    car.rotateZ(-side * tilt * 1.45);
    Object.assign(places[i], {x: car.position.x, y: 0.05, z: car.position.z});
  });
  pose();
  return {
    object,
    get state() {
      return state;
    },
    get falls() {
      return falls;
    },
    get places(): readonly Spot[] {
      return places;
    },
    offers: (cat: Prankster): Extra[] => {
      const near = places.reduce((best, at) => (Math.hypot(at.x - cat.position.x, at.z - cat.position.z) < Math.hypot(best.x - cat.position.x, best.z - cat.position.z) ? at : best));
      return [{at: near, radius: 0.06, label: state === 'still' ? 'пусціць цягнік' : state === 'going' ? 'перакуліць цягнік' : 'паставіць цягнік', isLow: true, act: () => {
        if (state === 'going') {
          state = 'tipped';
          falls++;
          hit('crack', 1);
          say(cat.name, 'Бах!');
        } else {
          state = state === 'still' ? 'going' : 'still';
          wait = state === 'going' ? TRIPS.last : TRIPS.pause;
          hit(state === 'going' ? 'toot' : 'thud', 1);
        }
        return near;
      }}];
    },
    step: (dt: number, cats: readonly Prankster[]) => {
      const goal = state === 'tipped' ? 1 : 0;
      if (Math.abs(goal - tilt) > 0.001) tilt += (goal - tilt) * (1 - Math.exp(-dt * 11));
      if (state !== 'tipped') {
        wait -= dt;
        if (wait <= 0) {
          state = state === 'going' ? 'still' : 'going';
          wait = state === 'going' ? TRIPS.last : TRIPS.pause + Math.random() * 25;
          if (state === 'going') hit('toot', 1);
        }
      }
      toot -= dt;
      if (state === 'going') {
        // кот сеў на рэйкі: цягнік чакае і гудзе
        const ahead = pointAt(angle + turnFor(angle, 0.12));
        isBlocked = cats.some(({position, height}) => height < 0.1 && Math.hypot(position.x - ahead.x, position.z - ahead.z) < BUMP);
        if (isBlocked && toot <= 0) {
          toot = 3.5;
          hit('toot', 1);
        }
        if (!isBlocked) angle += turnFor(angle, SPEED * dt);
      }
      if (state === 'going' || Math.abs(goal - tilt) > 0.001) pose();
    },
    tidy: () => {
      state = 'still';
      wait = TRIPS.first;
      tilt = falls = 0;
      pose();
    },
  };
};
