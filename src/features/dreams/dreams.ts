import type {PerspectiveCamera, Scene, Texture} from 'three';
import {createGlow} from '../apartment';
import type {CatModel, CatName} from '../art-style';
import type {Noise} from '../mischief';
import type {Dream} from './dream';
import {createSpace} from './space';
import {createWarsaw} from './warsaw';
import {createWawel} from './wawel';
import type {Event, Wishes} from './types';

export type DreamName = 'wawel' | 'space' | 'warsaw';
/** Каго кот злавіў ці напужаў у сне. */
export type Catch = 'mouse' | 'alien' | 'boar' | 'dragon';
const PREY: Record<DreamName, Catch> = {wawel: 'mouse', space: 'alien', warsaw: 'boar'};
/** У такой чарзе сняцца. */
const ORDER: readonly DreamName[] = ['wawel', 'space', 'warsaw'];
/** Колькі секунд сніцца сон і колькі ён праяўляецца ці растае. */
export const NIGHT = {last: 80, fade: 0.9} as const;
/** mouth — што робяць зубы, пуста — у гэтым сне нічога. tip — падказка пад клавішамі. */
export const TITLES: Record<DreamName, {title: string; prey: string; moves: string; jump: string; mouth: string; tip: string}> = {
  wawel: {title: 'Сон пра Вавель', prey: 'Мышкі', moves: 'бегчы', jump: 'скочыць на мышку', mouth: 'шыпець', tip: 'Мышкі баяцца цмока. Падыдзіце і пашыпіце на яго!'},
  space: {title: 'Сон пра космас', prey: 'Прышэльцы', moves: 'ляцець', jump: 'рывок', mouth: '', tip: ''},
  warsaw: {title: 'Сон пра Варшаву', prey: 'Дзікі', moves: 'бегчы', jump: 'скочыць на спіну', mouth: '', tip: ''},
};
const WORDS: Record<DreamName, readonly string[]> = {wawel: ['Ёсць мышка!', 'Папалася!', 'Пі-пі!', 'Спрытны я кот!'], space: ['Ёсць прышэлец!', 'Бі-біп!', 'Мой!', 'Трымаю!'], warsaw: ['Но-о-о!', 'Ёсць дзік!', 'Хрю!', 'Пракаці!']};

type Sound = readonly [Noise, number];
const HOOF: Partial<Record<Event['kind'], Sound>> = {dash: ['whoosh', 1], scared: ['grunt', 0.6], caught: ['grunt', 1]};
const SOUNDS: Record<DreamName, Partial<Record<Event['kind'], Sound>>> = {
  wawel: {dash: ['whoosh', 1], scared: ['squeak', 0.7], caught: ['squeak', 1.2], hiss: ['hiss', 1], fright: ['yelp', 1], puff: ['fire', 1]},
  space: {dash: ['zoom', 1], hit: ['clink', 1], caught: ['pop', 1]},
  warsaw: HOOF,
};

type World = {models: Record<CatName, CatModel>; hit: (noise: Noise, force: number) => void; say: (who: CatName, words: string) => void; onCatch?: (by: CatName, prey: Catch) => void; glow?: Texture | null; random?: () => number; /** У тэстах — без сцэн. */ stages?: Record<DreamName, () => Dream>};

/** Сны катоў. Пакуль сон ідзе, кватэра стаіць нерухома, а мадэлі катоў жывуць у сцэне сну. */
export const createDreams = ({models, hit, say, onCatch, random = Math.random, glow, stages}: World) => {
  const paint = () => (glow === undefined ? (glow = createGlow()) : glow);
  const create = stages ?? {wawel: () => createWawel(paint(), models), space: () => createSpace(paint(), models), warsaw: () => createWarsaw(paint(), models)};
  const built = new Map<DreamName, Dream>();
  /** Сцэна будуецца адзін раз. Каты пераходзяць у яе з кватэры. */
  const enter = (name: DreamName) => {
    const dream = built.get(name) ?? create[name]();
    built.set(name, dream);
    dream.start();
    dream.scene.add(models.marusia.root, models.timka.root);
    dream.update(0);
    return dream;
  };
  let current: {name: DreamName; dream: Dream; time: number; /** Хто колькі злавіў. */ tally: Record<CatName, number>; /** Праз колькі секунд растане. */ ending: number | null} | null = null;
  let last: DreamName | null = null;
  /** Злоўлена ва ўсіх снах. */
  let done: Record<DreamName, number> = {wawel: 0, space: 0, warsaw: 0};
  let scares = 0;
  return {
    /** Да пачатку гульні: будуе ўсе сны і малюе кожны раз, каб потым сон пачынаўся без паўзы. */
    prepare: (draw: (scene: Scene, camera: PerspectiveCamera) => void) => {
      const homes = [models.marusia, models.timka].map(({root}) => ({root, home: root.parent, position: root.position.clone(), rotation: root.rotation.clone()}));
      for (const name of ORDER) {
        const dream = enter(name);
        draw(dream.scene, dream.camera);
        dream.stop();
      }
      for (const {root, home, position, rotation} of homes) {
        root.removeFromParent();
        home?.add(root);
        root.position.copy(position);
        root.rotation.copy(rotation);
      }
    },
    get now() {
      return current && {name: current.name, scene: current.dream.scene, camera: current.dream.camera, caught: current.dream.caught, tally: current.tally, scares: current.dream.scares ?? 0, left: Math.max(0, NIGHT.last - current.time), ...TITLES[current.name]};
    },
    get done() {
      return done;
    },
    /** Колькі разоў напужалі цмока ва ўсіх снах. */
    get scares() {
      return scares;
    },
    /** 1 — толькі пачынаецца або ўжо растае, 0 — відаць цалкам. */
    get haze() {
      if (!current) return 0;
      return Math.max(0, 1 - current.time / NIGHT.fade, current.ending === null ? 0 : 1 - current.ending / NIGHT.fade);
    },
    /** Сны ідуць па чарзе, першы — Вавель. */
    start: () => {
      const name = ORDER[(last === null ? 0 : ORDER.indexOf(last) + 1) % ORDER.length];
      last = name;
      current = {name, dream: enter(name), time: 0, tally: {marusia: 0, timka: 0}, ending: null};
      hit('jingle', 1);
    },
    /** Прачынаюцца: сон яшчэ імгненне растае. */
    wake: () => {
      if (current && current.ending === null) current.ending = NIGHT.fade;
    },
    /** Адзін крок. Вяртае вынік, калі сон скончыўся. */
    step: (dt: number, wishes: Wishes): {name: DreamName; caught: number; tally: Record<CatName, number>} | null => {
      if (!current) return null;
      current.time += dt;
      if (current.time > NIGHT.last && current.ending === null) current.ending = NIGHT.fade;
      if (current.ending !== null && (current.ending -= dt) <= 0) {
        const {name, dream, tally} = current;
        dream.stop();
        done = {...done, [name]: done[name] + dream.caught};
        scares += dream.scares ?? 0;
        current = null;
        return {name, caught: dream.caught, tally};
      }
      for (const {kind, by} of current.dream.step(wishes, dt)) {
        const sound = SOUNDS[current.name][kind];
        if (sound) hit(...sound);
        if (kind === 'hiss') say(by, 'Ш-ш-ш-ш!');
        if (kind === 'singed') say(by, 'Апчхі!');
        if (kind === 'fright') onCatch?.(by, 'dragon');
        if (kind !== 'caught') continue;
        current.tally = {...current.tally, [by]: current.tally[by] + 1};
        onCatch?.(by, PREY[current.name]);
        hit('bell', 0.8);
        if (random() < 0.6) say(by, WORDS[current.name][Math.floor(random() * 4)]);
      }
      return null;
    },
    update: (dt: number) => current?.dream.update(dt),
    tidy: () => {
      done = {wawel: 0, space: 0, warsaw: 0};
      scares = 0;
    },
  };
};
