import type {CatName} from '../art-style';

/** Запрашэнне ці адказ: каго гуляе сябар і як знайсці браўзер. */
export type Code = {type: 'offer' | 'answer'; /** Кот сябра. */ cat: CatName; sdp: string};

/** Даўжэйшае за гэта — не наш код. */
const LONGEST = 12000;
const MARK = '#duet=';
/** Дзе гульня ляжыць у інтэрнэце. */
export const PUBLIC_PAGE = 'https://shvedkasvetka.github.io/maru-game/';

const squeeze = async (bytes: Uint8Array<ArrayBuffer>, stream: CompressionStream | DecompressionStream) =>
  new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

export const packCode = async (code: Code): Promise<string> => {
  const bytes = await squeeze(new TextEncoder().encode(JSON.stringify([code.type, code.cat, code.sdp])), new CompressionStream('deflate-raw'));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
};

/** null — код пашкоджаны або зусім не код. */
export const unpackCode = async (text: string): Promise<Code | null> => {
  const clean = text.replaceAll(/\s/g, '').split(MARK).at(-1)!;
  if (!clean || clean.length > LONGEST) return null;
  try {
    const bytes = Uint8Array.from(atob(clean.replaceAll('-', '+').replaceAll('_', '/')), (letter) => letter.charCodeAt(0));
    const parts: unknown = JSON.parse(new TextDecoder().decode(await squeeze(bytes, new DecompressionStream('deflate-raw'))));
    if (!Array.isArray(parts)) return null;
    const [type, cat, sdp] = parts as unknown[];
    const isCode = (type === 'offer' || type === 'answer') && (cat === 'marusia' || cat === 'timka') && typeof sdp === 'string';
    return isCode ? {type, cat, sdp} : null;
  } catch {
    return null;
  }
};

/** Старонка для сябра: localhost адкрываецца толькі на гэтым жа кампутары, таму замест яго даем інтэрнэт-адрас. */
export const pageFor = (href: string) => (['localhost', '127.0.0.1', '[::1]'].includes(new URL(href).hostname) ? PUBLIC_PAGE : href);
/** Код стаіць пасля #, таму на сервер са старонкай ён не трапляе. */
export const toLink = (page: string, code: string) => `${page.split('#')[0]}${MARK}${code}`;
export const isInvited = (hash: string) => hash.startsWith(MARK);
