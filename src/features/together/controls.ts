import {KEYS} from '../cat-movement';

export type Action = 'act' | 'paw' | 'mouth' | 'jump';
const ACTIONS: readonly Action[] = ['act', 'paw', 'mouth', 'jump'];

/** Што робіць клавіша. */
export const actionOf = (code: string): Action | null => ACTIONS.find((action) => KEYS[action] === code) ?? null;
/** Клавішы, якія можа прыслаць сябар: свой кот і сон. */
export const isGuestKey = (code: string) => code === 'KeyT' || Object.values(KEYS).includes(code);
