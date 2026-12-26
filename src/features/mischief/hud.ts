import {PerspectiveCamera, Vector3} from 'three';
import type {Camera} from 'three';
import type {CatName} from '../art-style';
import type {Bite, createMischief, Target} from './mischief';
import {nameMood} from './mood';
import {PAWS} from './paw';
import type {Paw} from './paw';

type Screen = {x: number; y: number; width: number; height: number};
const point = new Vector3();
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Табліца шкод і падказкі каля рэчаў, да якіх кот дастае лапай. */
export const createHud = (keys: Record<CatName, Record<Paw | 'mouth', string>>) => {
  const panel = document.querySelector<HTMLElement>('#mischief')!;
  const find = (name: string) => panel.querySelector<HTMLElement>(`[data-${name}]`)!;
  const [bar, state, toys, things, smashed, wakes, lights, carpets, papers, baths, floods, floors, keyboards, doing, fish, soups, birds, courier, parcels, beams, mice, dragons, aliens, boars, decor, gifts, crackers, dishes, sweets, news] = ['bar', 'state', 'toys', 'things', 'smashed', 'wakes', 'lights', 'carpets', 'papers', 'baths', 'floods', 'floors', 'keyboards', 'doing', 'fish', 'soups', 'birds', 'courier', 'parcels', 'beams', 'mice', 'dragons', 'aliens', 'boars', 'decor', 'gifts', 'crackers', 'dishes', 'sweets', 'news'].map(find);
  const write = (element: HTMLElement, text: string) => {
    if (element.textContent !== text) element.textContent = text;
  };
  /** Кружок вакол рэчы і подпіс: якой клавішай па ёй ударыць. */
  const prompt = (name: CatName, paw: Paw) => {
    const element = document.createElement('p');
    element.className = `prompt ${paw}`;
    const [own, second] = [paw, paw === 'left' ? 'right' : 'left'].map((which) => {
      const key = document.createElement('kbd');
      key.className = which;
      key.textContent = keys[name][which as Paw];
      return key;
    });
    const label = document.createElement('span');
    element.append(...(paw === 'left' ? [own, second] : [second, own]), label);
    const ring = document.createElement('i');
    ring.className = `ring ${paw}`;
    element.hidden = ring.hidden = true;
    document.body.append(ring, element);
    return {element, label, second, ring};
  };
  /** Падказка для зубоў: ружовая, стаіць пад рэччу, каб не засланяць подпісы лап. */
  const toothPrompt = (name: CatName) => {
    const element = document.createElement('p');
    element.className = 'prompt mouth';
    const key = document.createElement('kbd');
    key.className = 'mouth';
    key.textContent = keys[name].mouth;
    const label = document.createElement('span');
    element.append(key, label);
    const ring = document.createElement('i');
    ring.className = 'ring mouth';
    element.hidden = ring.hidden = true;
    document.body.append(ring, element);
    return {element, label, ring};
  };
  const teeth = {marusia: toothPrompt('marusia'), timka: toothPrompt('timka')};
  const SPEECH_TIME = 1.7;
  const speech = document.createElement('p');
  speech.className = 'speech';
  speech.hidden = true;
  document.body.append(speech);
  let speaking = 0;

  const promptsOf = (name: CatName) => ({left: prompt(name, 'left'), right: prompt(name, 'right')});
  const prompts = {marusia: promptsOf('marusia'), timka: promptsOf('timka')};

  /** Дзе пункт на экране і наколькі вялікім там выглядае радыус. */
  const locate = (at: {x: number; y: number; z: number}, radius: number, camera: Camera, screen: Screen) => {
    point.set(at.x, at.y, at.z);
    const distance = point.distanceTo(camera.position);
    point.project(camera);
    const isBehind = point.z > 1;
    const side = isBehind ? -1 : 1;
    const x = screen.x + ((point.x * side + 1) / 2) * screen.width;
    const y = screen.y + ((1 - point.y * side) / 2) * screen.height;
    const half = camera instanceof PerspectiveCamera ? Math.tan((camera.fov * Math.PI) / 360) : 1;
    const size = clamp((radius / distance / half) * screen.height * 1.25, 26, 230);
    return {x, y, size, isOutside: isBehind || x < screen.x || x > screen.x + screen.width || y < screen.y || y > screen.y + screen.height};
  };

  return {
    /** busy — чым хазяйка занятая: яе не заўсёды відаць. */
    showMood: ({mood, total, unrolled}: Pick<ReturnType<typeof createMischief>, 'mood' | 'total' | 'unrolled'>, busy: string) => {
      write(doing, busy);
      bar.style.width = `${mood.anger}%`;
      write(state, nameMood(mood));
      write(toys, `${mood.done.toy} з ${total.toy}`);
      write(things, `${mood.done.thing} з ${total.thing}`);
      write(smashed, String(mood.done.smash));
      write(wakes, String(mood.done.wake));
      write(lights, `${mood.done.lights} з ${total.lights}`);
      write(carpets, String(mood.done.carpet));
      write(papers, `${unrolled.toFixed(1).replace('.', ',')} м`);
      write(baths, String(mood.done.bath));
      write(floods, String(mood.done.flood));
      write(floors, String(mood.done.floor));
      write(keyboards, String(mood.done.keyboard));
      write(decor, `${mood.done.decor} з ${total.decor}`);
    },
    /** Навагодняе: колькі ўжо раздзерта, бахнута і з'едзена. */
    showFestive: (done: Record<'gifts' | 'crackers' | 'dishes' | 'sweets', string>) => {
      write(gifts, done.gifts);
      write(crackers, done.crackers);
      write(dishes, done.dishes);
      write(sweets, done.sweets);
    },
    /** Мірныя цікавосткі: хазяйка за іх не злуецца. */
    showFun: (done: {fish: number; soups: number; birds: number; bites: number; parcels: number; beams: number; mice: number; dragons: number; aliens: number; boars: number}, text: string) => {
      write(fish, String(done.fish));
      write(soups, String(done.soups));
      write(birds, String(done.birds));
      write(courier, String(done.bites));
      write(parcels, String(done.parcels));
      write(beams, String(done.beams));
      write(mice, String(done.mice));
      write(dragons, String(done.dragons));
      write(aliens, String(done.aliens));
      write(boars, String(done.boars));
      write(news, text);
      news.hidden = !text;
    },
    say: (words: string) => {
      speech.textContent = words;
      speaking = SPEECH_TIME;
      // перазапускаем анімацыю, калі кот мяўкае зноў
      speech.hidden = true;
      void speech.offsetWidth;
    },
    /** Словы над галавой ката на экране таго, хто яго раззлаваў. */
    showSpeech: (dt: number, at: Vector3, camera: Camera, screen: Screen) => {
      speaking = Math.max(0, speaking - dt);
      point.copy(at).project(camera);
      speech.hidden = speaking === 0 || point.z > 1;
      speech.style.left = `${clamp(screen.x + ((point.x + 1) / 2) * screen.width, screen.x + 125, screen.x + screen.width - 125)}px`;
      speech.style.top = `${clamp(screen.y + ((1 - point.y) / 2) * screen.height, screen.y + 130, screen.y + screen.height - 60)}px`;
    },
    /** Кожная лапа мае сваю рэч: левая падказка злева ад яе, правая — справа. Калі рэч адна, абедзве клавішы ў адным подпісе. */
    showPrompts: (name: CatName, targets: Record<Paw, Target | null>, camera: Camera | null, screen: Screen) => {
      const isShared = targets.left !== null && targets.left === targets.right;
      for (const paw of PAWS) {
        const {element, label, second, ring} = prompts[name][paw];
        const target = isShared && paw === 'left' ? null : targets[paw];
        element.hidden = ring.hidden = !target || !camera;
        if (!target || !camera) continue;
        write(label, target.label);
        second.hidden = !isShared;
        element.classList.toggle('shared', isShared);
        const {at, radius} = target;
        const {x, y, size, isOutside} = locate({x: at.x, z: at.z, y: target.kind === 'loose' ? at.y + target.item.body.height / 2 : at.y}, radius, camera, screen);
        ring.hidden = isOutside || target.kind === 'friend';
        Object.assign(ring.style, {left: `${x}px`, top: `${y}px`, width: `${size}px`, height: `${size}px`});
        const gap = ring.hidden ? 0 : size / 2 + 6;
        // подпіс пра ката — ніжэй за морду, каб яе не засланяць
        const drop = target.kind === 'friend' ? screen.height * 0.16 : 0;
        const shift = isShared ? 0 : paw === 'left' ? -gap : gap;
        element.style.left = `${clamp(x + shift, screen.x + (isShared ? 110 : paw === 'left' ? 170 : 12), screen.x + screen.width - (isShared ? 110 : paw === 'left' ? 12 : 170))}px`;
        element.style.top = `${clamp(drop + (isShared && !drop ? y - gap - 18 : y), screen.y + 74, screen.y + screen.height - 84)}px`;
      }
    },
    /** Што кот можа зрабіць зубамі. Выклікаецца пасля showPrompts: подпіс адсоўваецца ніжэй, калі там ужо стаіць подпіс лапы. */
    showBite: (name: CatName, bite: Bite | null, camera: Camera | null, screen: Screen) => {
      const {element, label, ring} = teeth[name];
      element.hidden = ring.hidden = !bite || !camera;
      if (!bite || !camera) return;
      write(label, bite.label);
      const {x, y, size, isOutside} = locate(bite.at, bite.radius, camera, screen);
      ring.hidden = isOutside || bite.kind === 'drop' || bite.kind === 'dropPaper';
      Object.assign(ring.style, {left: `${x}px`, top: `${y}px`, width: `${size}px`, height: `${size}px`});
      let left = clamp(x, screen.x + 130, screen.x + screen.width - 130);
      let top = clamp(y + (ring.hidden ? 0 : size / 2 + 24), screen.y + 74, screen.y + screen.height - 60);
      for (const {element: other} of Object.values(prompts[name])) {
        if (other.hidden) continue;
        const taken = other.getBoundingClientRect();
        if (Math.abs(taken.y + taken.height / 2 - top) < 36 && left + 130 > taken.left && left - 130 < taken.right) top = taken.bottom + 20;
      }
      // табліцу ў куце подпіс не перакрывае
      const table = panel.getBoundingClientRect();
      if (top > table.top - 20 && left - 100 < table.right) left = table.right + 110;
      Object.assign(element.style, {left: `${left}px`, top: `${top}px`});
    },
  };
};
