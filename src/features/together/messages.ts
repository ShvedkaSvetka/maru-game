import type {CatName} from '../art-style';

type Triple = [number, number, number];
/** Камера ката сябра: па ёй на яго экране стаяць подпісы. */
export type Lens = {at: Triple; fov: number; world: number[]; projection: number[]};
type Spot = {x: number; y: number; z: number};
export type Sign = {kind: string; label: string; radius: number; at: Spot};
/** Тое, што мяняецца кожны кадр. */
export type Frame = {lens: Lens; signs: {left: Sign | null; right: Sign | null; /** Абедзве лапы б'юць адно і тое ж. */ isShared: boolean}; bite: Sign | null; head: Triple};
/** Ад таго, хто вядзе гульню, да сябра. */
export type ToGuest<Table> =
  | {kind: 'frame'; frame: Frame}
  | {kind: 'table'; table: Table}
  | {kind: 'say'; words: string}
  | {kind: 'sound'; name: string; args: unknown[]}
  | {kind: 'cat'; cat: CatName}
  | {kind: 'video'; sdp: string}
  | {kind: 'bye'};
/** Ад сябра да таго, хто вядзе гульню. */
export type ToHost =
  | {kind: 'down' | 'up'; code: string}
  | {kind: 'free'}
  | {kind: 'look'; x: number; y: number}
  | {kind: 'center'}
  | {kind: 'view'}
  | {kind: 'aspect'; value: number}
  | {kind: 'swap'}
  | {kind: 'video'; sdp: string}
  | {kind: 'bye'};

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const parse = (text: unknown): Record<string, unknown> | null => {
  if (typeof text !== 'string') return null;
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
};

/** Паведамленне сябра: усё незнаёмае адкідаем. */
export const readGuest = (text: unknown): ToHost | null => {
  const m = parse(text);
  switch (m?.kind) {
    case 'down':
    case 'up': return typeof m.code === 'string' && m.code.length < 20 ? {kind: m.kind, code: m.code} : null;
    case 'look': return isNumber(m.x) && isNumber(m.y) ? {kind: 'look', x: m.x, y: m.y} : null;
    case 'aspect': return isNumber(m.value) ? {kind: 'aspect', value: Math.min(2.6, Math.max(0.45, m.value))} : null;
    case 'video': return typeof m.sdp === 'string' ? {kind: 'video', sdp: m.sdp} : null;
    case 'free':
    case 'center':
    case 'view':
    case 'swap':
    case 'bye': return {kind: m.kind};
    default: return null;
  }
};

const HOST_KINDS = new Set(['frame', 'table', 'say', 'sound', 'cat', 'video', 'bye']);
/** Паведамленне ад гульні. Тэксты з яго ідуць на старонку толькі як тэкст, не як HTML. */
export const readHost = <Table>(text: unknown): ToGuest<Table> | null => {
  const m = parse(text);
  return m && HOST_KINDS.has(String(m.kind)) ? (m as ToGuest<Table>) : null;
};
