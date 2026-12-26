import {angleTo} from '../../shared/angle';
import type {CatName} from '../art-style';
import {pickFavourite} from '../owner';
import type {Visitor} from './types';

/** Праз колькі секунд пасля пачатку гульні прыходзіць першы раз і як часта потым. */
export const VISITS = {first: 40, every: 150} as const;
/** Дзе ён стаіць: у калідоры каля дзвярэй і на пляцоўцы. */
export const HALL = {x: 0.03, z: 5.82} as const;
const LANDING_Z = 7.7;
/** Колькі чакае за дзвярыма, колькі стаіць у калідоры і колькі гладзіць найдаўжэй, секунды. */
const PATIENCE = 70;
const STAY = 14;
const LONGEST = 32;
const GIVE_TIME = 1.7;
const WALK_SPEED = 0.8;
const PET_REACH = 0.62;
const PET_DELAY = 0.7;
const OUCH_TIME = 1.6;

/** away — яго няма, ring — звоніць, enter — заходзіць, give — ставіць скрынку, stay — стаіць і гладзіць, leave — ідзе. */
type Phase = 'away' | 'ring' | 'enter' | 'give' | 'stay' | 'leave';
export type Courier = {phase: Phase; time: number; wait: number; z: number; heading: number; speed: number; pet: CatName | null; beside: number; /** Колькі секунд яшчэ баліць. */ ouch: number; hasParcel: boolean};
export const createCourier = (): Courier => ({phase: 'away', time: 0, wait: VISITS.first, z: LANDING_Z, heading: Math.PI, speed: 0, pet: null, beside: 0, ouch: 0, hasParcel: true});

export type CourierWorld = {/** Хазяйка стаіць каля дзвярэй. */ isMet: boolean; /** 0..1 — наколькі адчыненыя дзверы. */ door: number; cats: readonly Visitor[]};

const enter = (courier: Courier, phase: Phase): Courier => ({...courier, phase, time: 0, speed: 0});
const walk = (courier: Courier, goal: number, dt: number): Courier => {
  const left = goal - courier.z;
  const step = Math.sign(left) * Math.min(Math.abs(left), WALK_SPEED * dt);
  return {...courier, z: courier.z + step, speed: Math.abs(step) / dt};
};

export const stepCourier = (state: Courier, {isMet, door, cats}: CourierWorld, dt: number): Courier => {
  const courier = {...state, time: state.time + dt, speed: 0, ouch: Math.max(0, state.ouch - dt)};
  switch (courier.phase) {
    case 'away':
      return courier.time > courier.wait ? enter({...courier, z: LANDING_Z, heading: Math.PI, hasParcel: true}, 'ring') : courier;
    case 'ring':
      if (isMet) return enter(courier, 'enter');
      return courier.time > PATIENCE ? {...enter(courier, 'away'), wait: VISITS.every} : courier;
    case 'enter': {
      if (door < 0.8) return courier;
      const next = walk(courier, HALL.z, dt);
      return next.z === HALL.z ? enter(next, 'give') : next;
    }
    case 'give':
      if (courier.time > GIVE_TIME) return enter(courier, 'stay');
      return courier.time > GIVE_TIME / 2 ? {...courier, hasParcel: false} : courier;
    case 'stay': {
      const near = courier.ouch > 0 ? undefined : pickFavourite(cats.filter((cat) => cat.isStill && !cat.isAsleep && cat.height < 0.5 && Math.hypot(cat.position.x - HALL.x, cat.position.z - courier.z) < PET_REACH), courier.pet, courier.beside);
      const beside = near ? (courier.pet && courier.pet !== near.name ? 0 : courier.beside) + dt : 0;
      const pet = near && beside > PET_DELAY ? near.name : null;
      const goal = near ? Math.atan2(near.position.x - HALL.x, near.position.z - courier.z) : Math.PI;
      const turn = angleTo(courier.heading, goal);
      const next = {...courier, pet, beside, heading: courier.heading + Math.sign(turn) * Math.min(Math.abs(turn), dt * 2.4)};
      const isDone = state.ouch > 0 && courier.ouch === 0;
      return isDone || next.time > (pet ? LONGEST : STAY) ? {...enter(next, 'leave'), pet: null, beside: 0} : next;
    }
    case 'leave': {
      const turn = angleTo(courier.heading, 0);
      const next = {...courier, heading: courier.heading + Math.sign(turn) * Math.min(Math.abs(turn), dt * 2.8)};
      if (Math.abs(turn) > 0.5) return next;
      const gone = walk(next, LANDING_Z, dt);
      return gone.z === LANDING_Z ? {...enter(gone, 'away'), wait: VISITS.every} : gone;
    }
  }
};

/** Кот укусіў за нагу: ён адхопліваецца і хутка сыходзіць. */
export const bite = (courier: Courier): Courier => (courier.phase === 'stay' ? {...courier, ouch: OUCH_TIME, pet: null, beside: 0} : courier);
/** Пакуль ён побач, хазяйка стаіць каля дзвярэй. */
export const isExpected = ({phase, z}: Courier) => phase !== 'away' && !(phase === 'leave' && z > 6.6);
/** Дзверы адчыненыя, пакуль ён заходзіць, стаіць і выходзіць. */
export const isDoorOpen = ({phase, z}: Courier) => ['enter', 'give', 'stay'].includes(phase) || (phase === 'leave' && z < 7.3);
