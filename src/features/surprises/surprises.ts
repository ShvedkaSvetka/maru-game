import {Group} from 'three';
import type {Texture} from 'three';
import {createGlow} from '../apartment';
import type {CatName} from '../art-style';
import type {Extra, Noise, Prankster} from '../mischief';
import {createFireworks} from './fireworks';
import {createSunbeam} from './sunbeam';

type World = {hit: (noise: Noise, force: number) => void; say: (who: CatName | 'owner', words: string) => void; glow?: Texture | null; random?: () => number};
/** Праз колькі секунд першая неспадзянка і якая паўза паміж імі: least і яшчэ да more. */
export const PAUSE = {first: 25, least: 45, more: 50} as const;

/** Выпадковыя здарэнні: днём у пакой заскоквае сонечны зайчык, увечары за акном салют. */
export const createSurprises = ({hit, say, glow = createGlow(), random = Math.random}: World) => {
  const object = new Group();
  const sunbeam = createSunbeam(glow, hit, random);
  const fireworks = createFireworks(glow, hit, random);
  object.add(sunbeam.object, fireworks.object);
  let wait: number = PAUSE.first;
  let visitors: readonly Prankster[] = [];
  const rest = () => (wait = PAUSE.least + random() * PAUSE.more);
  return {
    object,
    sunbeam,
    fireworks,
    get caught() {
      return sunbeam.caught;
    },
    get news() {
      return sunbeam.isHere ? 'Сонечны зайчык! Лаві лапай' : fireworks.isOn ? 'За акном салют!' : '';
    },
    offersOf: (name: CatName): Extra[] => {
      const cat = visitors.find((visitor) => visitor.name === name);
      return cat ? sunbeam.offers(cat).map((extra) => ({...extra, act: () => {
        say(name, name === 'marusia' ? 'Злавіла!' : 'Злавіў!');
        return extra.act();
      }})) : [];
    },
    step: (dt: number, cats: readonly Prankster[], isDay: boolean, isOwnerHome = true) => {
      visitors = cats;
      if (!isDay && sunbeam.isHere) sunbeam.stop();
      if (isDay && fireworks.isOn) fireworks.stop();
      const isBusy = sunbeam.isHere || fireworks.isOn;
      sunbeam.step(dt, cats);
      fireworks.step(dt);
      if (isBusy) return void rest();
      wait -= dt;
      if (wait > 0) return;
      rest();
      if (isDay) return void sunbeam.appear(cats);
      fireworks.start();
      if (isOwnerHome) say('owner', 'З Новым годам, каты!');
    },
    tidy: sunbeam.tidy,
  };
};
