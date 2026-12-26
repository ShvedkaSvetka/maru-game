import type {Obstacle, Point, Rect} from '../../shared/collision';
import {DOOR_LEAVES, HOME, OPENINGS, SILL_HEIGHT, WALLS} from './plan';

const rect = (minX: number, maxX: number, minZ: number, maxZ: number): Rect => ({minX, maxX, minZ, maxZ});

// гасцёўня
/** Ад сцяны з батарэяй да канапы 0,5 м, як на фота: каты там ходзяць. */
export const SOFA = {x: -0.68, z: 1.8, width: 1.02, depth: 2.55} as const;
/** Краі канапы па z: увесь рад і сядзенне паміж падлакотнікамі. */
const SOFA_ENDS = [SOFA.z - SOFA.depth / 2, SOFA.z + SOFA.depth / 2] as const;
const SEAT_ENDS = [SOFA_ENDS[0] + 0.195, SOFA_ENDS[1] - 0.195] as const;
/** Кароткі бок канапы, выцягнуты да тэлевізара. */
export const CHAISE = rect(-1.7, -1.19, SOFA.z + 0.36, SOFA.z + 1.16);
export const TABLE = {x: 0.46, z: 0.82, radius: 0.43} as const;
export const TREE = {x: -2.24, z: 3.14} as const;
/** Увільгатняльнік у спальні, насупраць працоўнага стала. Не ля самай сцяны: вакол яго мусіць раскрыцца хустка. */
export const HUMIDIFIER = {x: -5.2, z: 0.82, radius: 0.17, top: 0.66} as const;
/** Хустка кінутая на падлакотнік канапы: яе відаць з самага пачатку гульні. */
export const SCARF_HOME = {x: -0.86, z: SOFA_ENDS[1] - 0.05, turn: 0.35} as const;
export const CONSOLE = {x: -2.5, z: 1.27, width: 0.36, depth: 2.24} as const;
export const CHAIRS = [
  {x: 0.46, z: 1.5, turn: 0},
  {x: 1.14, z: 0.78, turn: Math.PI / 2},
] as const;

// кухня літарай «Г»
export const COUNTER_X = 2.07;
export const COUNTER_Z = 2.26;
export const OVENS = rect(COUNTER_X, 2.69, 0, 0.69);
/** Мыйка ў стальніцы: дно ніжэй за яе на 13 см. */
export const BASIN = {...rect(1.77, 2.19, 2.39, 2.73), bottom: 0.775} as const;
/** Прамавугольнік без дзіркі: да чатырох кавалкаў вакол яе. */
export const around = (r: Rect, hole: Rect): Rect[] => {
  const h = {minX: Math.max(r.minX, hole.minX), maxX: Math.min(r.maxX, hole.maxX), minZ: Math.max(r.minZ, hole.minZ), maxZ: Math.min(r.maxZ, hole.maxZ)};
  if (h.minX >= h.maxX || h.minZ >= h.maxZ) return [r];
  return [{...r, maxX: h.minX}, {...r, minX: h.maxX}, {...h, minZ: r.minZ, maxZ: h.minZ}, {...h, minZ: h.maxZ, maxZ: r.maxZ}].filter((p) => p.maxX - p.minX > 1e-6 && p.maxZ - p.minZ > 1e-6);
};
export const FRIDGE = rect(0.67, 1.344, COUNTER_Z, 2.864);

// спальня
export const BED = rect(-4.95, -2.83, 1.41, 2.9);
export const DESK = rect(-3.54, -2.83, 0.02, 1.38);
export const DESK_CHAIR = {x: -3.8, z: 0.7, radius: 0.24} as const;
export const NIGHTSTAND = rect(-3.2, -2.83, 2.98, 3.4);
export const CLOSET = rect(-5.79, -4.142, 4.184, 4.784);
export const STOOL = {x: -4.36, z: 3.96, size: 0.32} as const;
export const SILL = rect(-5.19, -3.71, 0, 0.27);

// калідор
export const HALL_CLOSET = rect(-2.694, -0.99, 5.712, 6.304);
export const HALL_CLOSET_SIDE = rect(-2.694, -2.094, 4.584, 5.712);
export const POUF = rect(-0.93, -0.48, 5.82, 6.27);
/** Вузкая кансоль за шкляной перагародкай. */
export const HALL_SHELF = rect(-2.09, -0.71, 4.584, 4.79);

// гардэробная
export const RACK = rect(-5.79, -2.98, 5.754, 6.304);
export const RACK_SIDE = rect(-5.79, -5.29, 4.896, 5.754);
export const PARCEL = rect(-5.1, -4.7, 5.32, 5.72);

// ванная і санвузел
export const VANITY = rect(2.186, 2.69, 4.43, 5.48);
export const SHOWER_TRAY = rect(1.538, 2.69, 5.504, 6.304);
export const SHOWER_GLASS = rect(2.09, 2.69, 5.49, 5.52);
export const UTILITY = rect(0.794, 1.442, 5.704, 6.304);
export const TOILET = rect(1.46, 1.983, 3.65, 4.03);

/** Рулон туалетнай паперы на сцяне. */
export const PAPER = {x: 1.36, y: 0.66, z: 3.467} as const;
/** Чаша ўнітаза: авал з палавінамі long уздоўж x і wide уздоўж z. */
export const TOILET_BOWL = {x: 1.71, z: 3.84, long: 0.235, wide: 0.185, rim: 0.412, water: 0.33} as const;

/** Дзе кот сядзіць на адчыненым унітазе: на пярэднім краі, тварам да вады. */
export const PERCH = {x: 1.55, y: 0.425, z: 3.84, heading: Math.PI / 2} as const;
/** Два латкі: у ваннай каля сцяны і ў гардэробнай пад люстэркам. */
export const LITTERS = [rect(1.56, 2.08, 4.44, 4.82), rect(-4.52, -4, 4.93, 5.31)] as const;
/** Міскі каля бакавой сценкі халадзільніка. */
export const BOWLS = {food: {x: 0.565, z: 2.36}, water: {x: 0.565, z: 2.64}, radius: 0.07, height: 0.05} as const;

/** Шафы, якія адчыняе хазяйка. hole — ніша ў корпусе паміж вышынямі bottom і top, leaf — палатно ўздоўж фасада, shelf — вышыня паліцы, на якой нешта ляжыць, stand — дзе яна стаіць. name — у вінавальным склоне. */
export type Cupboard = {id: string; name: string; hole: Rect; bottom: number; top: number; /** Да якога боку дзверы: да вокнаў ці да гасцёўні. */ side: 'minZ' | 'minX'; leaf: {from: number; to: number; y0: number; y1: number; /** На якім канцы завесы. */ hinge: 'from' | 'to'}; shelf: number; stand: Point; heading: number};
export const CUPBOARDS = {
  closet: {id: 'closet', name: 'шафу', hole: rect(-4.95, -4.57, CLOSET.minZ, 4.75), bottom: 0.06, top: 2.03, side: 'minZ', leaf: {from: -4.962, to: -4.558, y0: 0.045, y1: 2.04, hinge: 'from'}, shelf: 1.16, stand: {x: -4.76, z: 3.52}, heading: 0},
  hall: {id: 'hall', name: 'шафу', hole: rect(-1.53, -1.01, HALL_CLOSET.minZ, 6.27), bottom: 0.06, top: 2.55, side: 'minZ', leaf: {from: -1.536, to: -0.998, y0: 0.045, y1: 2.6, hinge: 'to'}, shelf: 1.2, stand: {x: -1.27, z: 5.04}, heading: 0},
  fridge: {id: 'fridge', name: 'халадзільнік', hole: rect(0.74, 1.274, FRIDGE.minZ, 2.83), bottom: 0.82, top: 1.97, side: 'minZ', leaf: {from: 0.707, to: 1.307, y0: 0.79, y1: 2.01, hinge: 'from'}, shelf: 1.24, stand: {x: 1.0, z: 1.6}, heading: 0},
  counter: {id: 'counter', name: 'ніжнюю шафку', hole: rect(2.1, 2.66, 1.25, 1.71), bottom: 0.08, top: 0.73, side: 'minX', leaf: {from: 1.23, to: 1.73, y0: 0.06, y1: 0.82, hinge: 'to'}, shelf: 0.36, stand: {x: 1.46, z: 1.47}, heading: Math.PI / 2},
  wall: {id: 'wall', name: 'верхнюю шафку', hole: rect(2.37, 2.67, 1.23, 1.71), bottom: 1.53, top: 2.12, side: 'minX', leaf: {from: 1.215, to: 1.725, y0: 1.515, y1: 2.132, hinge: 'to'}, shelf: 1.545, stand: {x: 1.8, z: 1.47}, heading: Math.PI / 2},
} as const satisfies Record<string, Cupboard>;
export type CupboardId = keyof typeof CUPBOARDS;
export const CUPBOARD_IDS = Object.keys(CUPBOARDS) as CupboardId[];
/** Дзе ў шафе ляжыць знаходка. */
export const shelfSpot = ({hole, shelf, side}: Cupboard) => ({x: side === 'minX' ? hole.minX + 0.13 : (hole.minX + hole.maxX) / 2, y: shelf, z: side === 'minX' ? (hole.minZ + hole.maxZ) / 2 : hole.minZ + 0.15});

/** Люстры над сталом і ложкам: вісяць ніжэй за камеру, якая глядзіць на чалавека. */
export const LAMPS = [{x: TABLE.x, z: TABLE.z, radius: 0.5}, {x: -4.284, z: 2.1, radius: 0.44}] as const;

/** Крохкае і цвёрдае на мэблі: лямпа-зорка, домік-свяцільнік, манітор. Кот абыходзіць іх, а не праходзіць скрозь. */
export const STAR_LAMP = rect(-2.68, -2.3, 0.15, 0.6);
export const LITTLE_HOUSE = rect(-2.6, -2.42, 2.12, 2.3);
export const MONITOR = rect(-3.06, -2.83, 0.38, 1.02);

type SleepingPlace = {name: string; place: Point & {y: number}; heading: number; entrances: Point[]};
/** Дзе хто спіць. Першае месца — звычайнае, на ложку; другое — на канапе: Цімка на пледзе, Маруся пасярэдзіне. */
export const BEDS: Record<'marusia' | 'timka', [SleepingPlace, SleepingPlace]> = {
  timka: [
    {name: 'на ложку', place: {x: -4.3, y: 0.52, z: 1.85}, heading: -1.2, entrances: [{x: -4.45, z: 1.2}, {x: -5.15, z: 1.9}]},
    {name: 'на канапе', place: {x: -1.32, y: 0.47, z: 2.58}, heading: -0.45, entrances: [{x: -1.3, z: 3.32}, {x: -1.5, z: 1.85}]},
  ],
  marusia: [
    {name: 'на ложку', place: {x: -4.2, y: 0.52, z: 2.5}, heading: -1.9, entrances: [{x: -4.3, z: 3.1}, {x: -5.15, z: 2.45}]},
    {name: 'на канапе', place: {x: -0.93, y: 0.46, z: 1.38}, heading: -0.45, entrances: [{x: -1.5, z: 1.38}, {x: -0.84, z: 3.5}]},
  ],
};

/** Падарункі каля ёлкі. У вялікую скрынку, калі яе раскрыць, кот залазіць. */
export const GIFTS = [
  {x: -1.5, z: 3.75, width: 0.42, depth: 0.36, height: 0.22, color: '#3d6f66', ribbon: '#f0d29a'},
  {x: -1.86, z: 3.82, width: 0.2, depth: 0.18, height: 0.16, color: '#c04450', ribbon: '#fff0dc'},
  {x: -2.55, z: 2.51, width: 0.2, depth: 0.19, height: 0.24, color: '#d9b06c', ribbon: '#a92f3c'},
] as const;
/** Чыгунка вакол ёлкі. */
export const TRACK = {x: -2.16, z: 3.14, rx: 0.42, rz: 0.47} as const;
/** Снежны шар на тумбе пад тэлевізарам. */
export const GLOBE = {x: -2.44, y: 0.46, z: 1.94, radius: 0.075} as const;
/** Снегавік на балконе, за кандыцыянерам. */
export const SNOWMAN = {x: 2.36, z: -0.62, radius: 0.15} as const;
/** Святочныя стравы на кухоннай стальніцы. */
export const DISHES = [{x: 1.47, y: 0.905, z: 2.73, radius: 0.1}, {x: 2.44, y: 0.905, z: 2.38, radius: 0.11}] as const;

/** Адкрытая частка балкона за кухняй: туды каты трапляюць праз дзверы. */
export const BALCONY = {minX: 0.8, maxX: 2.66, minZ: -1.71, maxZ: -0.3} as const;
/** Кандыцыянер на балконе: на яго можна заскочыць. */
export const FAN = {...rect(1.84, 2.56, -1.42, -0.98), top: 0.88} as const;
/** Уся кватэра разам з балконам. Без адчыненых дзвярэй туды не прайсці. */
export const WALK_AREA: Rect = {...HOME, minZ: BALCONY.minZ};

const block = (r: Rect, top?: number, passUnder?: boolean): Obstacle => ({kind: 'box', ...r, top, passUnder});
const placed = (x: number, z: number, width: number, depth: number, top: number) => block(rect(x - width / 2, x + width / 2, z - depth / 2, z + depth / 2), top);

const COUNTER_TOP = 0.905;
const CLOSED_TOILET: Obstacle = {...block(TOILET, 0.43), turn: Math.PI / 2};
/** На гэтай вышыні кот стаіць у латку. */
export const LITTER_TOP = 0.05;
const COUNTERS = [rect(COUNTER_X, 2.69, 0.69, 2.864), rect(1.344, COUNTER_X, COUNTER_Z, 2.864)];
/** Каструля стаіць на пярэдняй канфорцы. */
export const POT = {x: 2.27, y: 0.927, z: 1.33, radius: 0.095} as const;
/** Лоджыя, парэнчы і бакавая сцяна вакол адкрытай часткі балкона. Касая шкляная сцяна складзеная з прыступак. */
const OUTSIDE: Obstacle[] = [
  ...Array.from({length: 8}, (_, i) => {
    const [z0, z1] = [-1.9 + i * 0.2, -1.7 + i * 0.2];
    return block(rect(-6.1, 0.795 + (z1 + 0.3) * 0.66 + 0.04, z0, Math.min(z1, -0.3)));
  }),
  block(rect(-0.4, 2.99, -2, -1.71)), block(rect(2.66, 2.99, -1.9, -0.3)), block(FAN, FAN.top),
];
/** Праём балкона на кухні: closed — зачынены цалкам, leaf — дзе стаіць адчыненае палатно. */
export const BALCONY_GATE = {closed: block(OPENINGS.kitchenBalcony.rect), leaf: rect(1.84, 2.07, -0.22, 0.66)} as const;
const LEDGES = Object.values(OPENINGS).filter(({kind, rect: r}) => kind !== 'door' && r !== OPENINGS.kitchenBalcony.rect);
/** Тое, праз што нельга ні прайсці, ні пераскочыць: сцены, вокны, высокія шафы. */
export const OBSTACLES: Obstacle[] = [
  ...Object.values(WALLS).map((r) => block(r)),
  ...LEDGES.map(({rect: r}) => block(r)), BALCONY_GATE.closed,
  ...OUTSIDE,
  ...Object.values(DOOR_LEAVES).map((r) => block(r)),
  ...[OVENS, FRIDGE, CLOSET, HALL_CLOSET, HALL_CLOSET_SIDE, RACK, RACK_SIDE, SHOWER_GLASS, UTILITY, STAR_LAMP, LITTLE_HOUSE, MONITOR].map((r) => block(r)),
  // канапа: сядзенне, спінка, два падлакотнікі, кароткі бок
  block(rect(-1.19, -0.45, ...SEAT_ENDS), 0.46), block(rect(-0.45, -0.17, ...SOFA_ENDS), 0.78),
  block(rect(-1.19, -0.45, SOFA_ENDS[0], SEAT_ENDS[0]), 0.57), block(rect(-1.19, -0.45, SEAT_ENDS[1], SOFA_ENDS[1]), 0.57),
  block(CHAISE, 0.46),
  placed(CONSOLE.x, CONSOLE.z, CONSOLE.width, CONSOLE.depth, 0.46),
  ...CHAIRS.map(({x, z}) => placed(x, z, 0.4, 0.4, 0.46)),
  {kind: 'circle', ...TABLE, top: 0.755, passUnder: true},
  {kind: 'circle', x: TREE.x, z: TREE.z, radius: 0.18},
  {kind: 'circle', ...HUMIDIFIER},
  ...GIFTS.map((gift) => placed(gift.x, gift.z, gift.width, gift.depth, gift.height)), {kind: 'circle', x: GLOBE.x, z: GLOBE.z, radius: GLOBE.radius},
  ...DISHES.map(({x, z, radius}): Obstacle => ({kind: 'circle', x, z, radius})),
  ...COUNTERS.map((r) => block(r, COUNTER_TOP)), {...block(BASIN, BASIN.bottom), isPit: true}, {kind: 'circle', x: POT.x, z: POT.z, radius: POT.radius},
  block(BED, 0.52), block(DESK, 0.77, true), {kind: 'circle', ...DESK_CHAIR, top: 0.46}, block(NIGHTSTAND, 0.46), block(SILL, SILL_HEIGHT),
  placed(STOOL.x, STOOL.z, STOOL.size, STOOL.size, 0.45),
  block(POUF, 0.42), block(HALL_SHELF, 0.92, true), block(PARCEL, 0.32),
  block(VANITY, 0.86), block(SHOWER_TRAY, 0.1), CLOSED_TOILET,
  ...LITTERS.map((r) => block(r, LITTER_TOP)), ...[BOWLS.food, BOWLS.water].map((at): Obstacle => ({kind: 'circle', ...at, radius: BOWLS.radius, top: BOWLS.height})),
];

/** Тое самае з адчыненым балконам: у праёме толькі парог, а палатно стаіць каля духоўкі. */
export const OPEN_OBSTACLES: Obstacle[] = [
  ...OBSTACLES.filter((o) => o !== BALCONY_GATE.closed), block(OPENINGS.kitchenBalcony.rect, 0.06), block(BALCONY_GATE.leaf),
];
/** З адчыненым вечкам стаць можна толькі на пярэдні край унітаза: далей вада. */
const openLid = (list: readonly Obstacle[]): Obstacle[] => [
  ...list.filter((o) => o !== CLOSED_TOILET), {...block(rect(PERCH.x - 0.07, PERCH.x + 0.07, PERCH.z - 0.13, PERCH.z + 0.13), PERCH.y), turn: PERCH.heading}, block({...TOILET, minX: PERCH.x + 0.15}),
];
const LID_OBSTACLES = {closed: openLid(OBSTACLES), open: openLid(OPEN_OBSTACLES)};
/** Перашкоды паводле таго, што зараз адчынена. Спісы сталыя: ад іх лічыцца сетка шляхоў. */
export const obstaclesOf = (isBalconyOpen: boolean, isLidOpen: boolean): readonly Obstacle[] =>
  isLidOpen ? LID_OBSTACLES[isBalconyOpen ? 'open' : 'closed'] : isBalconyOpen ? OPEN_OBSTACLES : OBSTACLES;

/** Дробныя рэчы ў мыйку правальваюцца. */
export const THING_OBSTACLES: Obstacle[] = [...OBSTACLES.filter(({top}) => top !== COUNTER_TOP), ...COUNTERS.flatMap((r) => around(r, BASIN)).map((r) => block(r, COUNTER_TOP))];
