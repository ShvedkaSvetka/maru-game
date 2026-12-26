import type {Store} from './notes';

const KEY = 'report';
/** Карацейшую справаздачу начальнік не прыме. */
export const ENOUGH = 15;
/** Што набірае кот, які сядзіць на клавіятуры. */
const CAT_KEYS = ['ыыыыы', 'жжжж', 'йцукен', 'ъъъ', '7777', 'мяў'];
const LONGEST = 4000;

export type Report = {text: string; sent: number};
export const loadReport = (store: Store): Report => {
  try {
    const saved = JSON.parse(store.getItem(KEY) ?? '') as Partial<Report> | null;
    if (saved && typeof saved.text === 'string' && typeof saved.sent === 'number') return {text: saved.text.slice(0, LONGEST), sent: saved.sent};
  } catch {
    // чарнавіка яшчэ няма
  }
  return {text: '', sent: 0};
};
export const saveReport = (store: Store, report: Report) => {
  try {
    store.setItem(KEY, JSON.stringify(report));
  } catch {
    // без сховішча чарнавік жыве да перазагрузкі
  }
};

export const countWords = (text: string) => text.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu)?.length ?? 0;
export const typeAsCat = (text: string, turn: number) => `${text}${text && !text.endsWith(' ') ? ' ' : ''}${CAT_KEYS[turn % CAT_KEYS.length]} `.slice(0, LONGEST);
const hasCat = (text: string) => CAT_KEYS.some((keys) => keys !== 'мяў' && text.includes(keys));

/** Адказ начальніка. */
export const answerOf = (text: string, sent: number): string => {
  if (hasCat(text)) return 'Начальнік: «Прынята. А што такое «ыыыыы»? Перадавайце прывітанне кату!»';
  const replies = ['Начальнік: «Выдатная справаздача! З надыходзячым!»', 'Начальнік: «Прынята. Ідзіце ўжо глядзець тэлевізар.»', 'Начальнік: «Дзякуй! Паказаў усім у аддзеле.»', 'Начальнік: «Добра. Але дзе раздзел пра катоў?»'];
  return replies[sent % replies.length];
};
