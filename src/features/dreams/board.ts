import type {CatName} from '../art-style';
import type {DreamName, TITLES} from './dreams';

type Now = (typeof TITLES)[DreamName] & {name: DreamName; caught: number; tally: Record<CatName, number>; left: number};
/** Таблічка сну: назва, колькі злоўлена, колькі засталося і клавішы. */
export const createBoard = () => {
  const board = document.querySelector<HTMLElement>('#dream')!;
  const veil = document.querySelector<HTMLElement>('#veil')!;
  const part = (name: string) => board.querySelector<HTMLElement>(`[data-${name}]`)!;
  const [title, prey, caught, left, bar, tip, marusia, timka] = ['title', 'prey', 'caught', 'left', 'left-bar', 'tip', 'marusia', 'timka'].map(part);
  const moves = board.querySelectorAll<HTMLElement>('[data-moves]');
  const mouths = board.querySelectorAll<HTMLElement>('[data-mouth]');
  const jumps = board.querySelectorAll<HTMLElement>('[data-jump]');
  const write = (element: HTMLElement, text: string) => {
    if (element.textContent !== text) element.textContent = text;
  };
  return {
    show: (now: Now | null, haze: number, last: number) => {
      board.hidden = !now;
      document.body.classList.toggle('dreaming', now !== null);
      veil.style.opacity = String(haze);
      if (!now) return;
      write(title, now.title);
      write(prey, now.prey);
      write(caught, String(now.caught));
      write(marusia, String(now.tally.marusia));
      write(timka, String(now.tally.timka));
      write(left, `${Math.ceil(now.left)} с`);
      bar.style.width = `${(now.left / last) * 100}%`;
      write(tip, now.tip);
      tip.hidden = !now.tip;
      for (const element of mouths) {
        element.hidden = !now.mouth;
        write(element.querySelector('span')!, now.mouth);
      }
      for (const element of moves) write(element, now.moves);
      for (const element of jumps) write(element, now.jump);
    },
  };
};
