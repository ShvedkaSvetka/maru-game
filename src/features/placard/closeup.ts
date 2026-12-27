import {Vector3} from 'three';
import type {Camera} from 'three';
import {paintSign} from './drawing';

/** Секунды: спачатку відаць, як кот падымае плакат, потым ён вырастае, вісіць буйна і вяртаецца да ката. */
const ZOOM = {wait: 0.6, grow: 0.5, hold: 3.4, shrink: 0.5} as const;
/** Столькі ўсяго доўжыцца паказ. */
export const CLOSEUP = ZOOM.wait + ZOOM.grow + ZOOM.hold + ZOOM.shrink;
const LEAST = 0.12;

const smooth = (t: number) => t * t * (3 - 2 * t);
/** Наколькі плакат вырас праз столькі секунд пасля пачатку: 0 — у ката, 1 — на ўвесь экран. */
export const growthAt = (time: number) => {
  const {wait, grow} = ZOOM;
  return smooth(Math.min(1, Math.max(0, Math.min((time - wait) / grow, (CLOSEUP - time) / ZOOM.shrink))));
};

/** Плакат буйна паверх гульні: вылятае ад ката, каб яго можна было прачытаць з любой камеры. */
export const createCloseup = () => {
  let picture: HTMLCanvasElement | null = null;
  let time = CLOSEUP;
  const point = new Vector3();
  const build = () => {
    const canvas = paintSign();
    canvas.id = 'placard';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Плакат: Twój kot, Twoja kupa. POSPRZĄTAJ!');
    document.body.append(canvas);
    return canvas;
  };
  return {
    show: () => {
      picture ??= build();
      time = 0;
    },
    hide: () => {
      time = CLOSEUP;
    },
    /** Кожны кадр. at — дзе кот з плакатам. */
    update: (dt: number, at: Vector3, camera: Camera) => {
      if (!picture) return;
      time = Math.min(CLOSEUP, time + dt);
      const share = growthAt(time);
      picture.hidden = share === 0;
      if (share === 0) return;
      point.copy(at).project(camera);
      // ката не відаць: плакат выязджае знізу
      const isSeen = point.z < 1 && Math.abs(point.x) < 1 && Math.abs(point.y) < 1;
      const [x, y] = isSeen ? [point.x * 50, -point.y * 50] : [0, 50];
      picture.style.transform = `translate(${x * (1 - share)}vw, ${y * (1 - share)}dvh) scale(${LEAST + (1 - LEAST) * share})`;
      picture.style.opacity = String(Math.min(1, share * 4));
    },
  };
};
