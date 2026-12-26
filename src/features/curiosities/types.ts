import type {Extra, Noise, Prankster} from '../mischief';

/** Кот вачыма цікавостак. isStill — спакойна стаіць: такога можна пагладзіць. */
export type Visitor = Prankster & {isStill: boolean};
/** Што кот можа зрабіць лапай і зубамі. */
export type Offers = {paw: Extra[]; teeth: Extra[]};
export type Hit = (noise: Noise, force: number) => void;
