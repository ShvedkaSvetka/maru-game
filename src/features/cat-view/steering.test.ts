import {describe, expect, it} from 'vitest';
import {HOME, OBSTACLES} from '../apartment';
import {createCat, createCatState, stepLife} from '../cat-movement';
import type {Cat} from '../cat-movement';
import {angleTo} from '../../shared/angle';
import {steer} from './steering';
import type {Steering} from './steering';

const DT = 1 / 60;
const FAR = createCat(createCatState(-5, 3.6, 0));
const BED = {name: '', place: {x: 0, y: 0, z: 0}, heading: 0, entrances: []};
const run = (keys: {x: number; z: number}, seconds: number, heading = Math.PI) => {
  let cat: Cat = createCat(createCatState(0, 4.6, heading));
  let steering: Steering = {yaw: heading, spin: 0};
  for (let i = 0; i < seconds / DT; i++) {
    const steered = steer(steering, keys, cat.life.kind === 'awake', cat.motion.heading, DT);
    steering = steered.steering;
    cat = stepLife(cat, {direction: steered.direction, face: steered.face, act: false, jump: false}, DT, {obstacles: OBSTACLES, area: HOME, beds: [BED]}, FAR);
  }
  return {cat, steering};
};

describe('кіраванне вачыма ката', () => {
  it('«уверх» — бяжыць туды, куды глядзіць', () => {
    const {cat} = run({x: 0, z: -1}, 0.5);
    expect(cat.motion.position.z).toBeLessThan(4.2);
    expect(cat.motion.position.x).toBeCloseTo(0, 2);
  });
  it('«уніз» — адыходзіць задам і не разварочваецца', () => {
    const {cat} = run({x: 0, z: 1}, 0.8);
    expect(cat.motion.position.z).toBeGreaterThan(4.8);
    expect(Math.abs(angleTo(cat.motion.heading, Math.PI))).toBeLessThan(0.01);
  });
  it('«управа» — паварочваецца ўправа на месцы', () => {
    const {cat, steering} = run({x: 1, z: 0}, 0.5);
    // тварам да вокнаў, правы бок — кухня
    expect(Math.sin(cat.motion.heading)).toBeGreaterThan(0.6);
    expect(Math.hypot(cat.motion.position.x, cat.motion.position.z - 4.6)).toBeLessThan(0.05);
    expect(Math.abs(angleTo(cat.motion.heading, steering.yaw))).toBeLessThan(0.2);
  });
  it('паварот устае ката з месца, а без клавіш ён застаецца сядзець', () => {
    const sitting = createCat(createCatState(0, 4.6, 0, 'sit'));
    const world = {obstacles: OBSTACLES, area: HOME, beds: [BED]};
    const idle = steer({yaw: 0, spin: 0}, {x: 0, z: 0}, true, 0, DT);
    expect(stepLife(sitting, {...idle, act: false, jump: false}, DT, world, FAR).motion.activity).toBe('sit');
    expect(stepLife(sitting, {direction: {x: 0, z: 0}, face: 0.3, act: false, jump: false}, DT, world, FAR).motion.activity).toBe('stand');
  });
  it('любая клавіша будзіць соннага ката', () => {
    for (const keys of [{x: 1, z: 0}, {x: 0, z: 1}, {x: 0, z: -1}]) {
      const {direction} = steer({yaw: 0, spin: 0}, keys, false, 0, DT);
      expect(Math.hypot(direction.x, direction.z)).toBeGreaterThan(0.5);
    }
  });
});
