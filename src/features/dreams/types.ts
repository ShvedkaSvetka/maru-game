import type {CatName} from '../art-style';

export type Vec = {x: number; y: number; z: number};
/** Што націснуў гулец: кірунак з клавіш, скачок, лапа і шыпенне. */
export type Wish = {x: number; z: number; jump: boolean; paw: boolean; hiss: boolean};
export type Wishes = Record<CatName, Wish>;
export const NAMES: readonly CatName[] = ['marusia', 'timka'];
export const perCat = <T>(create: (name: CatName) => T): Record<CatName, T> => ({marusia: create('marusia'), timka: create('timka')});
/** Праз столькі секунд без клавіш кот палюе сам: удваіх весялей. */
export const ALONE = 4;
export const isPlayed = ({x, z, jump, paw, hiss}: Wish) => x !== 0 || z !== 0 || jump || paw || hiss;
/** Што здарылася за крок: каму і які гук. */
export type Event = {kind: 'caught' | 'hit' | 'dash' | 'scared' | 'hiss' | 'fright' | 'puff' | 'singed'; by: CatName; at: Vec};
export const clamp = (value: number, least: number, most: number) => Math.min(most, Math.max(least, value));
