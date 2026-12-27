import type {CatName} from '../art-style';
import {BADGE_IDS, BADGES} from './badges';
import {CALLED, leaderOf} from './contest';
import type {ContestView} from './contest';

const NAMES: readonly CatName[] = ['marusia', 'timka'];
const write = (element: HTMLElement, text: string) => {
  if (element.textContent !== text) element.textContent = text;
};

/** Табло ў куце: ачкі, лідар, ачыўкі. isAuto — за ката гуляе праграма. */
export const createScoreboard = (onReset?: () => void) => {
  const board = document.querySelector<HTMLElement>('#contest')!;
  const toast = document.querySelector<HTMLElement>('#toast')!;
  const part = (name: string) => board.querySelector<HTMLElement>(`[data-${name}]`)!;
  const [lead, body, reset] = ['lead', 'badges', 'reset'].map(part);
  const cats = NAMES.map((name) => ({name, row: part(`row-${name}`), points: part(`points-${name}`), count: part(`count-${name}`), auto: part(`auto-${name}`)}));
  const rows = BADGE_IDS.map((id) => {
    const row = document.createElement('tr');
    const title = document.createElement('th');
    title.scope = 'row';
    const task = document.createElement('small');
    task.textContent = BADGES[id].task;
    title.append(BADGES[id].name, task);
    const cells = NAMES.map((name) => {
      const cell = document.createElement('td');
      cell.className = name;
      return cell;
    });
    row.append(title, ...cells);
    body.append(row);
    return {goal: BADGES[id].goal, cells};
  });
  // прабел — гэта скачок: ён не павінен адкрываць спіс
  const summary = board.querySelector('summary')!;
  summary.addEventListener('click', () => summary.blur());
  reset.hidden = !onReset;
  reset.addEventListener('click', () => {
    reset.blur();
    if (confirm('Пачаць лік нанова? Ачкі і ачыўкі абодвух катоў знікнуць.')) onReset?.();
  });
  return {
    show: (view: ContestView, isAuto: Record<CatName, boolean>) => {
      const points = {marusia: view.marusia.points, timka: view.timka.points};
      const leader = leaderOf(points);
      write(lead, leader ? `Наперадзе ${CALLED[leader]}: +${Math.abs(points.marusia - points.timka)}` : points.marusia ? 'Пароўну' : 'Хто лепшы?');
      for (const {name, row, points: score, count, auto} of cats) {
        row.classList.toggle('first', leader === name);
        write(score, String(points[name]));
        const earned = view[name].progress.filter((value, i) => value >= rows[i].goal).length;
        write(count, `${earned} з ${rows.length}`);
        auto.hidden = !isAuto[name];
      }
      rows.forEach(({goal, cells}, i) => NAMES.forEach((name, k) => {
        const value = view[name].progress[i];
        write(cells[k], value >= goal ? '★' : `${value}/${goal}`);
        cells[k].classList.toggle('earned', value >= goal);
      }));
      toast.hidden = !view.toast;
      if (!view.toast) return;
      write(toast, view.toast.text);
      toast.dataset.by = view.toast.by ?? '';
    },
  };
};
