import type {Point, Rect} from '../../shared/collision';

/**
 * Кватэра паводле чарцяжа, у метрах. План павернуты на 180°:
 * x расце ад спальні да кухні, z — ад вокнаў да ўваходных дзвярэй.
 */
export const HEIGHT = 2.7;
export const DOOR_HEIGHT = 2.07;
export const SILL_HEIGHT = 0.36;

const rect = (minX: number, maxX: number, minZ: number, maxZ: number): Rect => ({minX, maxX, minZ, maxZ});

export type RoomName = 'living' | 'hall' | 'bedroom' | 'wardrobe' | 'bathroom' | 'toilet';
/** area — плошча з эксплікацыі на чарцяжы, м². */
export const ROOMS: Record<RoomName, {rects: readonly Rect[]; area: number}> = {
  living: {rects: [rect(-2.694, 2.69, 0, 2.864), rect(-2.694, 0.664, 2.864, 4.48)], area: 20.9},
  hall: {rects: [rect(-2.694, 0.664, 4.48, 6.304)], area: 6},
  bedroom: {rects: [rect(-5.79, -2.822, 0, 4.784)], area: 14.3},
  wardrobe: {rects: [rect(-5.79, -2.822, 4.896, 6.304)], area: 4.3},
  bathroom: {rects: [rect(0.794, 2.69, 4.416, 6.304)], area: 3.6},
  toilet: {rects: [rect(0.794, 1.983, 3.392, 4.28)], area: 1.2},
};
export const ROOM_NAMES = Object.keys(ROOMS) as RoomName[];
/** Увесь план без балкона. */
export const HOME: Rect = rect(-5.79, 2.69, 0, 6.304);

export const WALLS = {
  bedroomCorner: rect(-6.09, -5.19, -0.3, 0),
  bedroomWindowSide: rect(-3.71, -2.76, -0.3, 0),
  tvCorner: rect(-2.76, -2.574, -0.3, 0),
  betweenBalconies: rect(-1.102, 1.122, -0.3, 0),
  kitchenCorner: rect(2.09, 2.99, -0.3, 0),
  bedroomOuter: rect(-6.09, -5.79, 0, 4.84),
  wardrobeOuter: rect(-6.09, -5.79, 4.84, 6.604),
  wardrobeBack: rect(-5.79, -2.76, 6.304, 6.604),
  hallBack: rect(-2.76, -0.438, 6.304, 6.604),
  hallBackShort: rect(0.498, 0.726, 6.304, 6.604),
  bathBack: rect(0.726, 2.69, 6.304, 6.604),
  kitchenOuter: rect(2.69, 2.99, 0, 3.1),
  toiletOuter: rect(2.69, 2.99, 3.1, 4.35),
  bathOuter: rect(2.69, 2.99, 4.35, 6.604),
  shaft: rect(2.338, 2.69, 3.392, 4.28),
  /** Драўляная сценка з інсталяцыяй. */
  toiletPanel: rect(1.983, 2.338, 3.392, 4.28),
  tv: rect(-2.822, -2.694, 0, 3.52),
  bedroomHall: rect(-2.822, -2.694, 4.4, 4.84),
  wardrobeHall: rect(-2.822, -2.694, 4.84, 6.304),
  bedroomWardrobe: rect(-5.79, -3.91, 4.784, 4.896),
  bedroomWardrobeShort: rect(-3.046, -2.822, 4.784, 4.896),
  hallNook: rect(-2.694, -2.086, 4.48, 4.584),
  hallPost: rect(-0.702, -0.598, 4.48, 4.736),
  kitchenToilet: rect(0.664, 2.69, 2.864, 3.392),
  toiletHall: rect(0.664, 0.794, 3.392, 3.496),
  toiletBathPost: rect(0.664, 0.794, 4.24, 4.544),
  bathHall: rect(0.664, 0.794, 5.264, 6.304),
  bathToilet: rect(0.794, 2.69, 4.28, 4.416),
  shower: rect(1.442, 1.538, 5.504, 6.304),
} satisfies Record<string, Rect>;
export type WallName = keyof typeof WALLS;

/** door — адчынены праём; астатняе для катоў зачыненае. */
export type OpeningKind = 'door' | 'window' | 'balcony' | 'entrance' | 'screen';
export const OPENINGS = {
  bedroomWindow: {kind: 'window', rect: rect(-5.19, -3.71, -0.3, 0)},
  livingBalcony: {kind: 'balcony', rect: rect(-2.574, -1.102, -0.3, 0)},
  kitchenBalcony: {kind: 'balcony', rect: rect(1.122, 2.09, -0.3, 0)},
  entrance: {kind: 'entrance', rect: rect(-0.438, 0.498, 6.304, 6.604)},
  hallScreen: {kind: 'screen', rect: rect(-2.086, -0.702, 4.48, 4.584)},
  bedroomDoor: {kind: 'door', rect: rect(-2.822, -2.694, 3.52, 4.4)},
  wardrobeDoor: {kind: 'door', rect: rect(-3.91, -3.046, 4.784, 4.896)},
  bathDoor: {kind: 'door', rect: rect(0.664, 0.794, 4.544, 5.264)},
  toiletDoor: {kind: 'door', rect: rect(0.664, 0.794, 3.496, 4.24)},
} satisfies Record<string, {kind: OpeningKind; rect: Rect}>;
export type OpeningName = keyof typeof OPENINGS;

/** Адчыненыя палотны дзвярэй: куды іх адчыняюць паводле ліста 11. */
export const DOOR_LEAVES = {
  bedroom: rect(-2.69, -1.87, 4.41, 4.45),
  wardrobe: rect(-3.041, -3.001, 4.9, 5.73),
  bath: rect(0.614, 0.654, 5.27, 5.97),
  toilet: rect(0.614, 0.654, 2.78, 3.49),
} satisfies Record<string, Rect>;

export const isInRect = ({x, z}: Point, {minX, maxX, minZ, maxZ}: Rect) => x >= minX && x <= maxX && z >= minZ && z <= maxZ;
/** Пакой, у якім стаіць пункт; у дзвярным праёме — null. */
export const roomAt = (point: Point): RoomName | null => ROOM_NAMES.find((name) => ROOMS[name].rects.some((r) => isInRect(point, r))) ?? null;
/** Прамавугольнік вакол некалькіх пакояў. */
export const boundsOf = (names: readonly RoomName[]): Rect => {
  const rects = names.flatMap((name) => ROOMS[name].rects);
  return {
    minX: Math.min(...rects.map((r) => r.minX)), maxX: Math.max(...rects.map((r) => r.maxX)),
    minZ: Math.min(...rects.map((r) => r.minZ)), maxZ: Math.max(...rects.map((r) => r.maxZ)),
  };
};
