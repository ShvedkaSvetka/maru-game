import {KEYS} from '../cat-movement';

const ACTIONS = ['leftPaw', 'rightPaw', 'mouth', 'jump', 'sit'] as const;
export type Action = (typeof ACTIONS)[number];

/** Што робіць клавіша. */
export const actionOf = (code: string): Action | null => ACTIONS.find((action) => KEYS[action].includes(code)) ?? null;
/** Клавішы, якія можа прыслаць сябар: свой кот і сон. */
export const isGuestKey = (code: string) => code === 'KeyT' || Object.values(KEYS).some((codes) => codes.includes(code));
