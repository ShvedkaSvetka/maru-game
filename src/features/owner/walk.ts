import {angleTo} from '../../shared/angle';
import type {Point} from '../../shared/collision';
import {STATIONS} from './stations';

/** Праз колькі секунд першы шпацыр і як часта потым; колькі яна апранаецца, гуляе і распранаецца. */
export const WALKS = {first: 95, every: 230, dress: 3, away: 75, undress: 2.6} as const;
/** Пляцоўка за дзвярыма: там яе ўжо не відаць. */
export const LANDING = {x: 0.03, z: 7.7} as const;
const SPEED = 0.85;
const TURN_SPEED = 3.2;

/** home — дома, dress — ідзе да дзвярэй і апранаецца, out — выходзіць, away — яе няма, back — заходзіць, undress — распранаецца. */
export type Walk = {stage: 'home' | 'dress' | 'out' | 'away' | 'back' | 'undress'; /** Колькі секунд ідзе гэты этап. */ time: number; /** Колькі секунд пасля мінулага шпацыру. */ since: number};
export type Walker = {position: Point; heading: number; speed: number; walk: Walk};
export const createWalk = (): Walk => ({stage: 'home', time: 0, since: WALKS.every - WALKS.first});

/** Апранутая: ад сярэдзіны збораў да вяртання дадому. */
export const isDressed = ({stage, time}: Walk) => stage === 'out' || stage === 'away' || stage === 'back' || (stage === 'dress' && time > WALKS.dress * 0.45) || (stage === 'undress' && time < WALKS.undress * 0.55);
/** Яе няма ў кватэры: ніхто не бачыць, што робяць каты. */
export const isOut = ({stage}: Walk) => stage === 'out' || stage === 'away' || stage === 'back';
/** Дзверы адчыненыя, пакуль яна праз іх праходзіць. */
export const isDoorHeld = ({stage}: Walk, z: number) => (stage === 'out' && z < 7.4) || (stage === 'back');

/** Калі пара на шпацыр і нічога не замінае, пачынае збірацца. */
export const planWalk = (walk: Walk, isFree: boolean, dt: number): Walk => {
  if (walk.stage !== 'home') return walk;
  const since = walk.since + dt;
  return since > WALKS.every && isFree ? {stage: 'dress', time: 0, since} : {...walk, since};
};

/** Збіраецца, выходзіць, гуляе і вяртаецца. isAtDoor — яна дайшла да дзвярэй і нічым не занятая. */
export const stepWalk = <T extends Walker>(walker: T, {isAtDoor, door}: {isAtDoor: boolean; door: number}, dt: number): T => {
  const {walk, position, heading} = walker;
  const next = (stage: Walk['stage']): T => ({...walker, speed: 0, walk: {...walk, stage, time: 0}});
  const time = walk.time + dt;
  const wait = {...walker, speed: 0, walk: {...walk, time}};
  const go = (z: number): T => {
    const turn = angleTo(heading, z > position.z ? 0 : Math.PI);
    const turned = heading + Math.sign(turn) * Math.min(Math.abs(turn), TURN_SPEED * dt);
    // чакае, пакуль дзверы адчыняцца; прайшоўшы іх, больш не чакае
    const isShut = door < 0.8 && (z > position.z ? position.z < 6.4 : position.z > 6.4);
    if (Math.abs(turn) > 0.5 || isShut) return {...wait, heading: turned};
    const left = z - position.z;
    const step = Math.sign(left) * Math.min(Math.abs(left), SPEED * dt);
    return {...wait, heading: turned, speed: Math.abs(step) / dt, position: {x: position.x, z: position.z + step}};
  };
  switch (walk.stage) {
    case 'home': return walker;
    case 'dress': return !isAtDoor ? walker : time > WALKS.dress ? next('out') : wait;
    case 'out': return position.z === LANDING.z ? next('away') : go(LANDING.z);
    case 'away': return time > WALKS.away ? next('back') : wait;
    case 'back': return position.z === STATIONS.walk.stand.z ? next('undress') : go(STATIONS.walk.stand.z);
    case 'undress': return time > WALKS.undress ? {...walker, speed: 0, walk: {stage: 'home', time: 0, since: 0}} : wait;
  }
};
