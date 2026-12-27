import type {CatName} from '../art-style';
import {BADGE_IDS, BADGE_POINTS, BADGES, POINTS} from './badges';
import type {Badge, BadgeId, Deed} from './badges';

type Store = Pick<Storage, 'getItem' | 'setItem'>;
type Tally = Record<CatName, number>;
type Done = Partial<Record<Deed, number>>;
const KEY = 'contest';
const NAMES: readonly CatName[] = ['marusia', 'timka'];
export const CALLED: Record<CatName, string> = {marusia: 'Маруся', timka: 'Цімка'};
/** Колькі секунд вісіць паведамленне. */
export const TOAST = 4;
/** Столькі трэба злавіць, каб перамога ў сне лічылася. */
export const DREAM_LEAST = 5;

const isDeed = (key: string): key is Deed => key in POINTS;
/** Захаванае магло пашкодзіцца: бярэм толькі знаёмыя ўчынкі з цэлымі лікамі. */
const readDone = (saved: unknown): Done =>
  Object.fromEntries(Object.entries(saved && typeof saved === 'object' ? saved : {}).filter(([key, count]) => isDeed(key) && Number.isInteger(count) && count > 0));
const load = (store: Store): Record<CatName, Done> => {
  try {
    const saved = JSON.parse(store.getItem(KEY) ?? '{}') as Partial<Record<CatName, unknown>> | null;
    return {marusia: readDone(saved?.marusia), timka: readDone(saved?.timka)};
  } catch {
    return {marusia: {}, timka: {}};
  }
};
const countOf = (done: Done, id: BadgeId) => {
  const {deeds, goal}: Badge = BADGES[id];
  return Math.min(goal, deeds.reduce((sum, deed) => sum + (done[deed] ?? 0), 0));
};
const hasBadge = (done: Done, id: BadgeId) => countOf(done, id) >= BADGES[id].goal;
const badgesOf = (done: Done) => BADGE_IDS.filter((id) => hasBadge(done, id));
const pointsOf = (done: Done) => Object.entries(done).reduce((sum, [deed, count]) => sum + POINTS[deed as Deed] * count, badgesOf(done).length * BADGE_POINTS);

/** Хто наперадзе. null — пароўну. */
export const leaderOf = ({marusia, timka}: Tally): CatName | null => (marusia === timka ? null : marusia > timka ? 'marusia' : 'timka');

/** Спаборніцтва катоў: хто што зрабіў, ачкі і ачыўкі. Захоўваюцца толькі ўчынкі, астатняе лічыцца з іх. */
export const createContest = (store: Store, onBadge: () => void = () => {}) => {
  let done = load(store);
  let toasts: {text: string; by: CatName | null; left: number}[] = [];
  const save = () => store.setItem(KEY, JSON.stringify(done));
  const add = (by: CatName, deed: Deed) => {
    const before = done[by];
    done = {...done, [by]: {...before, [deed]: (before[deed] ?? 0) + 1}};
    for (const id of badgesOf(done[by])) {
      if (hasBadge(before, id)) continue;
      toasts.push({text: `${CALLED[by]}: ачыўка «${BADGES[id].name}»`, by, left: TOAST});
      onBadge();
    }
    save();
  };
  return {
    add,
    /** Сон скончыўся: пераможца атрымлівае ачкі. Вяртае вынік словамі. */
    endDream: (tally: Tally): string => {
      const winner = leaderOf(tally);
      const score = NAMES.map((name) => `${CALLED[name]} ${tally[name]}`).join(', ');
      const isWon = winner !== null && tally[winner] >= DREAM_LEAST;
      const result = isWon ? `${winner === 'marusia' ? 'Перамагла' : 'Перамог'} ${CALLED[winner]}!` : winner === null ? 'Нічыя!' : 'Для перамогі малавата';
      toasts.push({text: `Сон: ${score}. ${result}`, by: isWon ? winner : null, left: TOAST});
      if (isWon) add(winner, 'dream');
      return `${score}. ${result}`;
    },
    /** Паведамленні паказваюцца па адным. */
    step: (dt: number) => {
      if (toasts.length && (toasts[0].left -= dt) <= 0) toasts = toasts.slice(1);
    },
    /** Усё для табло: звычайныя даныя, бо іх дасылаюць і сябру. */
    get view() {
      const cat = (name: CatName) => ({points: pointsOf(done[name]), progress: BADGE_IDS.map((id) => countOf(done[name], id))});
      const toast = toasts.length ? {text: toasts[0].text, by: toasts[0].by} : null;
      return {marusia: cat('marusia'), timka: cat('timka'), toast};
    },
    reset: () => {
      done = {marusia: {}, timka: {}};
      toasts = [];
      save();
    },
  };
};
export type ContestView = ReturnType<typeof createContest>['view'];
