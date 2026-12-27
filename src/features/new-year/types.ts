import type {Thing} from '../apartment';
import type {CatName} from '../art-style';
import type {Noise, Trick} from '../mischief';

export type Spot = {x: number; y: number; z: number};
/** Што навагоднія рэчы могуць зрабіць з гульнёй. */
export type World = {
  hit: (noise: Noise, force: number) => void; annoy: (trick: Trick, by: CatName) => void; say: (who: CatName | 'owner', words: string) => void;
  /** Новая цацка на падлозе. */ addToy: (toy: Thing & {isPlaything: true}, push: Spot) => void;
  /** Кот паеў. */ onEat: (name: CatName) => void;
  random: () => number;
};
