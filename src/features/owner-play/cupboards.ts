import {Group} from 'three';
import {CUPBOARD_IDS, CUPBOARDS, shelfSpot} from '../apartment';
import type {CupboardId, Hinge} from '../apartment';
import type {Noise} from '../mischief';
import {CHORE} from '../owner';
import type {Owner} from '../owner';
import {createPack, TREATS} from './treats';
import type {Treat} from './treats';
import {createMousePack} from './mouse-pack';

/** Знаходка ў шафе: пачастунак ці цацка. */
export type Find = Treat | 'mouse';
/** Праз колькі секунд пустая шафа зноў нешта мае. */
export const RESTOCK = 80;
/** Калі пасля пачатку справы дзверы адчыняюцца і калі зачыняюцца. */
export const DOOR = {open: 0.35, close: 2.9} as const;
const FINDS: readonly Find[] = [...(Object.keys(TREATS) as Treat[]), 'mouse'];

type World = {doors: Record<CupboardId, Hinge>; hit: (noise: Noise, force: number) => void; onFind: (find: Find | null, id: CupboardId) => void; random?: () => number};

/** Шафы, якія адчыняе хазяйка: што дзе ляжыць, бачна толькі калі адчыніш. */
export const createCupboards = ({doors, hit, onFind, random = Math.random}: World) => {
  const object = new Group();
  const packs = Object.fromEntries(CUPBOARD_IDS.map((id) => {
    const own = Object.fromEntries(FINDS.map((find) => {
      const pack = find === 'mouse' ? createMousePack() : createPack(find);
      const {x, y, z} = shelfSpot(CUPBOARDS[id]);
      pack.position.set(x, y, z);
      if (CUPBOARDS[id].side === 'minX') pack.rotation.y = -Math.PI / 2;
      pack.visible = false;
      object.add(pack);
      return [find, pack];
    })) as Record<Find, Group>;
    return [id, own];
  })) as Record<CupboardId, Record<Find, Group>>;
  const stock = {} as Record<CupboardId, {find: Find | null; left: number}>;
  const put = (id: CupboardId, find: Find | null) => {
    stock[id] = {find, left: RESTOCK};
    for (const kind of FINDS) packs[id][kind].visible = kind === find;
  };
  /** Спачатку ў кожнай шафе сваё. */
  const fill = () => {
    const deck = [...FINDS];
    for (const id of CUPBOARD_IDS) put(id, deck.splice(Math.floor(random() * deck.length), 1)[0]);
  };
  fill();
  let opened: CupboardId | null = null;
  let isTaken = false;
  return {
    object,
    findIn: (id: CupboardId) => stock[id].find,
    /** Глядзіць, якую шафу хазяйка зараз адчыняе. */
    step: (dt: number, {chore, worked}: Pick<Owner, 'chore' | 'worked'>) => {
      for (const id of CUPBOARD_IDS) {
        if (stock[id].find || id === opened) continue;
        stock[id].left -= dt;
        if (stock[id].left <= 0) put(id, FINDS[Math.floor(random() * FINDS.length)]);
      }
      const id = chore?.id.startsWith('open:') ? (chore.id.slice(5) as CupboardId) : null;
      const isOpen = id !== null && worked > DOOR.open && worked < DOOR.close;
      if (isOpen && opened !== id) {
        [opened, isTaken] = [id, false];
        hit('cloth', 1);
      }
      if (!isOpen && opened) {
        doors[opened].setOpen(false);
        hit('thud', 0.6);
        opened = null;
      }
      if (!opened) return;
      doors[opened].setOpen(true);
      if (isTaken || worked < CHORE.done) return;
      isTaken = true;
      const {find} = stock[opened];
      put(opened, null);
      onFind(find, opened);
    },
    tidy: fill,
  };
};
