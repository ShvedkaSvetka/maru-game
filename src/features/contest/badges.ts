import type {Catch} from '../dreams';
import type {Trick} from '../mischief';

/** Усё, за што кот атрымлівае ачкі: шкоды, здабыча ў снах і перамога ў сне. */
export type Deed = Trick | Catch | 'dream';
/** Чым цяжэй зрабіць, тым больш ачкоў. */
export const POINTS: Record<Deed, number> = {
  toy: 3, thing: 5, again: 3, smash: 2, wake: 4, lights: 10, carpet: 8, paper: 4, bath: 8, flood: 10, keyboard: 6, floor: 2, door: 5,
  gift: 6, decor: 4, confetti: 5, dish: 6, sweet: 2,
  mouse: 3, alien: 3, boar: 3, dragon: 5, dream: 10,
};
/** Дадатковыя ачкі за кожную ачыўку. */
export const BADGE_POINTS = 10;

export type Badge = {name: string; task: string; deeds: readonly Deed[]; goal: number};
/** Кожная ачыўка — адзін раз на ката. */
export const BADGES = {
  tree: {name: 'Гроза ёлкі', task: 'збіць цацкі', deeds: ['toy'], goal: 10},
  table: {name: 'Чысты стол', task: 'скінуць рэчы', deeds: ['thing', 'again'], goal: 10},
  smash: {name: 'На шчасце', task: 'разбіць рэчы', deeds: ['smash'], goal: 5},
  alarm: {name: 'Будзільнік', task: 'разбудзіць другога ката', deeds: ['wake'], goal: 3},
  lights: {name: 'Электрык', task: 'перагрызці гірлянду', deeds: ['lights'], goal: 1},
  carpet: {name: 'Дыван-самалёт', task: 'паляцець на хустцы', deeds: ['carpet'], goal: 1},
  paper: {name: 'Папяровы змей', task: 'раскруціць паперу', deeds: ['paper'], goal: 3},
  water: {name: 'Марскі воўк', task: 'купанне ці патоп', deeds: ['bath', 'flood'], goal: 2},
  desk: {name: 'Праграміст', task: 'легчы на клавіятуру', deeds: ['keyboard'], goal: 1},
  door: {name: 'Свежае паветра', task: 'адчыніць балкон', deeds: ['door'], goal: 2},
  floor: {name: 'Міма латка', task: 'справы на падлозе', deeds: ['floor'], goal: 1},
  gifts: {name: 'Не дачакаўся свята', task: 'раздзерці падарункі', deeds: ['gift'], goal: 2},
  decor: {name: 'Дызайнер', task: 'сарваць упрыгожванні', deeds: ['decor'], goal: 3},
  boom: {name: 'Салют', task: 'бахнуць хлопушку', deeds: ['confetti'], goal: 1},
  food: {name: 'Гурман', task: 'з\'есці стравы і цукеркі', deeds: ['dish', 'sweet'], goal: 5},
  mice: {name: 'Мышалоў', task: 'злавіць мышак у сне', deeds: ['mouse'], goal: 15},
  dragon: {name: 'Пераможца цмока', task: 'напужаць цмока', deeds: ['dragon'], goal: 3},
  aliens: {name: 'Касмічны кот', task: 'злавіць прышэльцаў', deeds: ['alien'], goal: 15},
  boars: {name: 'Вершнік', task: 'злавіць дзікоў', deeds: ['boar'], goal: 15},
  dreams: {name: 'Уладар сноў', task: 'перамагчы ў снах', deeds: ['dream'], goal: 3},
} as const satisfies Record<string, Badge>;
export type BadgeId = keyof typeof BADGES;
export const BADGE_IDS = Object.keys(BADGES) as BadgeId[];
