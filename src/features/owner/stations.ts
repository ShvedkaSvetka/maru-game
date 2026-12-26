import type {Point} from '../../shared/collision';
import type {CatName} from '../art-style';
import type {Bed} from '../cat-movement';
import type {Stage} from '../cat-view';
import {DESK_VIEW} from './desk';

/** work — працуе за кампутарам, table — накрывае на стол, meal — есць, tv — глядзіць тэлявізар, door — сустракае кур'ера, sink — закрывае кран, cook — варыць уху, walk — ідзе на шпацыр, chore — хатняя справа: месца кожны раз іншае, notes — чытае нататкі каля кампутара, free — ходзіць, куды вядзе гулец. */
export type Errand = 'work' | 'table' | 'meal' | 'tv' | 'door' | 'sink' | 'cook' | 'walk' | 'chore' | 'notes' | 'free';
/** Справы са сталым месцам. */
export type StationName = Exclude<Errand, 'chore' | 'free'>;
export type Station = {stand: Point; heading: number; /** Дзе сядзіць, калі гэта не стоячы занятак. */ seat?: Point};
export const STATIONS: Record<StationName, Station> = {
  // у спальні, тварам да манітора
  work: {stand: {x: -3.8, z: 1.18}, heading: Math.PI / 2, seat: {x: -3.86, z: 0.7}},
  // за сталом, тварам да калідора
  table: {stand: {x: 0.93, z: 0.35}, heading: -Math.PI / 4},
  meal: {stand: {x: 1.16, z: 0.37}, heading: -Math.PI / 2, seat: {x: 1.2, z: 0.78}},
  tv: {stand: {x: -1.42, z: 1.86}, heading: -Math.PI / 2, seat: {x: -0.84, z: 1.86}},
  door: {stand: {x: 0.03, z: 5.12}, heading: 0},
  walk: {stand: {x: 0.03, z: 5.12}, heading: 0},
  sink: {stand: {x: 1.88, z: 2.05}, heading: 0.15},
  // дошка на сцяне за сталом, злева ад манітора
  notes: {stand: {x: -3.78, z: 1.2}, heading: Math.PI / 2},
  // каструля справа ад яе, пад правай рукой
  cook: {stand: {x: 1.83, z: 1.2}, heading: Math.PI / 2},
};

/** Куды прыходзіць кот: да яе на канапу, на калені або пасядзець побач, каб расчасалі. */
export type GuestPlace = Bed & {/** Адкуль камера глядзіць на іх абодвух. Без яго бок выбірае сама камера. */ view?: Stage};
export const GUEST_PLACES = {
  tv: {name: 'каля хазяйкі', place: {x: -0.9, y: 0.46, z: 1.36}, heading: 0.12, entrances: [{x: -1.45, z: 1.36}], pose: 'belly', isInvite: true, isLocked: true, view: {at: {x: -0.95, y: 0.72, z: 1.62}, angle: 1.05, pitch: 0.35, distance: 1.54}},
  meal: {name: 'у хазяйкі на каленях', place: {x: 1, y: 0.61, z: 0.76}, heading: 0.2, entrances: [{x: 1.16, z: 0.36}, {x: 1.16, z: 1.16}], isInvite: true, isLocked: true, view: {at: {x: 1.02, y: 0.84, z: 0.78}, angle: 2.58, pitch: 0.36, distance: 1.4}},
  // тварам да хазяйкі, спінай да экрана
  keyboard: {name: 'на клавіятуры', place: {x: -3.4, y: 0.77, z: 0.7}, heading: -Math.PI / 2, entrances: [{x: -3.72, z: 1.2}], pose: 'sit', isInvite: true, isLocked: true, view: DESK_VIEW},
  brush: {name: 'каля хазяйкі', place: {x: 1.42, y: 0, z: 0.44}, heading: -1.75, entrances: [{x: 1.42, z: 0.44}], pose: 'sit', isInvite: true, view: {at: {x: 1.2, y: 0.66, z: 0.42}, angle: -2.76, pitch: 0.3, distance: 1.7}},
} as const satisfies Record<string, GuestPlace>;

/** Хто і куды зараз прыходзіць. Маруся — калі яна ўжо села, Цімка — расчасацца або пасядзець на клавіятуры. */
export const inviteOf = (name: CatName, {place, errand, seat, call, visit, cuddle}: {place: Errand; errand: Errand; seat: number; call: number | null; visit: number | null; cuddle: number}): GuestPlace | null => {
  if (name === 'timka') return call !== null ? GUEST_PLACES.brush : visit !== null ? GUEST_PLACES.keyboard : null;
  // належалася ля тэлявізара: крыху пагуляе і прыйдзе зноў
  if (place === 'tv' && cuddle < 0) return null;
  return place === errand && seat === 1 && (place === 'tv' || place === 'meal') ? GUEST_PLACES[place] : null;
};
