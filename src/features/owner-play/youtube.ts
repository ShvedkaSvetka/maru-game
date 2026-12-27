import type {Camera, Matrix4} from 'three';
import {el, link, playerFrame} from './dom';
import {fitScreen} from './screen-fit';
import {pictureOf, playerOf, searchOf, videoIdOf, VIDEOS} from './videos';
import type {Video} from './videos';

/** Столькі секунд YouTube чакае выбару, а потым сам уключае экстрасэнсаў. */
const PATIENCE = 25;
/** Старонка на экране тэлявізара, пікселі. */
const PAGE = {width: 1000, height: 559};
const [PSYCHICS] = VIDEOS;

/** Сапраўдны YouTube на тэлевізары: паліца, радок для спасылкі і плэер. onShow — ён сам уключыў экстрасэнсаў. */
export const createYoutube = ({onShow}: {onShow: (count: number) => void}) => {
  const panel = document.querySelector<HTMLElement>('#tv')!;
  const part = <T extends HTMLElement>(name: string) => panel.querySelector<T>(`[data-${name}]`)!;
  const [shelf, player, form, field, note] = [part('shelf'), part('player'), part<HTMLFormElement>('find'), part<HTMLInputElement>('field'), part('note')];
  [panel.style.width, panel.style.height] = [`${PAGE.width}px`, `${PAGE.height}px`];
  let isOn = false;
  let video: Video | null = null;
  let waited = 0;
  let count = 0;
  /** Што ўключыць клавіша лапы, пакуль адкрытая паліца. */
  let offer = 1;

  const open = (next: Video | null) => {
    [video, waited] = [next, 0];
    shelf.hidden = next !== null;
    note.replaceChildren(...(next || navigator.onLine ? [] : ['Няма інтэрнэту: YouTube не адкрыецца.']));
    player.replaceChildren(...(next ? [playerFrame(playerOf(next.id), `YouTube: ${next.title}`)] : []));
  };
  part('videos').append(...VIDEOS.map((item) => {
    const button = el('button', {type: 'button'}, el('img', {src: '', alt: ''}), el('span', {textContent: item.title}));
    button.addEventListener('click', () => {
      button.blur();
      open(item);
    });
    return el('li', {}, button);
  }));
  /** Карцінкі бяруцца з YouTube толькі тады, калі тэлявізар уключылі. */
  const loadPictures = () => panel.querySelectorAll('img').forEach((image, i) => {
    if (!image.getAttribute('src')) image.src = pictureOf(VIDEOS[i].id);
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const text = field.value.trim();
    if (!text) return;
    const id = videoIdOf(text);
    if (id) {
      field.value = '';
      field.blur();
      return open({id, title: 'ваша відэа'});
    }
    const url = searchOf(text);
    window.open(url, '_blank', 'noopener');
    note.replaceChildren('Пошук адкрыты ', link(url, 'на YouTube'), '. Скапіруйце там спасылку на відэа і ўстаўце сюды.');
    field.select();
  });
  // пакуль набіраюць ці націскаюць кнопкі, хазяйка сядзіць
  panel.addEventListener('keydown', (event) => {
    waited = 0;
    if (event.target === field && event.code === 'Escape') field.blur();
    if (event.target === field || event.code === 'Enter' || event.code === 'Space') event.stopPropagation();
  });
  panel.addEventListener('pointermove', () => (waited = 0));
  // мыш пайшла з плэера: клавішы зноў слухае гульня, а не YouTube
  addEventListener('pointermove', () => {
    const {activeElement} = document;
    if (!(activeElement instanceof HTMLIFrameElement) || !player.contains(activeElement)) return;
    activeElement.blur();
    window.focus();
  });

  return {
    get isOn() {
      return isOn;
    },
    /** Ідуць экстрасэнсы. */
    get isPsychic() {
      return isOn && video === PSYCHICS;
    },
    /** Што зробіць клавіша лапы. */
    get label() {
      return video ? 'усе відэа' : `уключыць «${VIDEOS[offer].title}»`;
    },
    press: () => {
      if (video) return open(null);
      open(VIDEOS[offer]);
      offer = (offer + 1) % VIDEOS.length;
    },
    step: (dt: number, isWatching: boolean) => {
      if (isWatching !== isOn) {
        isOn = isWatching;
        open(null);
        if (isOn) loadPictures();
        else field.blur();
      }
      if (!isOn || video) return;
      if (document.activeElement !== field) waited += dt;
      if (waited < PATIENCE || !navigator.onLine) return;
      open(PSYCHICS);
      onShow(++count);
    },
    /** Пакласці старонку на экран тэлявізара ў кадры гэтай камеры. */
    place: (camera: Camera, screen: {world: Matrix4; width: number; height: number}) => {
      const transform = isOn ? fitScreen(camera, screen, PAGE, {width: innerWidth, height: innerHeight}) : null;
      panel.hidden = transform === null;
      if (transform) panel.style.transform = transform;
    },
  };
};
