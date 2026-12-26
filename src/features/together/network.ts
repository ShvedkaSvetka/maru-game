/** Публічны STUN толькі кажа браўзеру яго вонкавы адрас: без гэтага браўзеры з розных кватэр адзін аднаго не знойдуць. */
const STUN: RTCIceServer = {urls: 'stun:stun.l.google.com:19302'};
/**
 * Адрас, які вяртае спіс TURN-сервераў (масіў iceServers), напрыклад ад metered.ca. Без яго мабільны інтэрнэт часта не злучаецца.
 * Адрас разам з ключом бачны ўсім, хто адкрые гульню, таму ключ патрэбны асобны, з абмежаваннем трафіку.
 */
const RELAY_URL = '';
/** Столькі мілісекунд чакаем спіс сервераў. */
const PATIENCE = 4000;

/** Серверы для злучэння. Калі пасярэдніка няма ці ён маўчыць, застаецца прамое злучэнне. */
export const serversFor = async (url: string = RELAY_URL): Promise<RTCIceServer[]> => {
  if (!url) return [STUN];
  try {
    const answer = await fetch(url, {signal: AbortSignal.timeout(PATIENCE)});
    const servers: unknown = answer.ok ? await answer.json() : null;
    return Array.isArray(servers) ? [STUN, ...(servers as RTCIceServer[])] : [STUN];
  } catch {
    return [STUN];
  }
};

/** Сеткавыя адрасы з апісання браўзера. */
export const addressesOf = (sdp: string) => sdp.split(/\r?\n/).filter((line) => line.startsWith('a=candidate:')).map((line) => line.slice(2));
/** Той самы адрас з новай пазнакай: знаёмы адрас браўзер другі раз не правярае. */
export const relabel = (address: string, label: string) => address.replace(/^candidate:\S+/, `candidate:${label}`);
