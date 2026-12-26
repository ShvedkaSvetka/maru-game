import {afterEach, describe, expect, it, vi} from 'vitest';
import {isInvited, packCode, pageFor, PUBLIC_PAGE, toLink, unpackCode} from './code';
import type {Code} from './code';
import {actionOf, isGuestKey} from './controls';
import {readGuest, readHost} from './messages';
import {addressesOf, relabel, serversFor} from './network';

const OFFER: Code = {type: 'offer', cat: 'timka', sdp: 'v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\n'.repeat(30)};

describe('код-запрашэнне', () => {
  it('чытаецца са спасылкі, з самога кода і з пераносамі радкоў', async () => {
    const code = await packCode(OFFER);
    const link = toLink('https://cats.example/play/#старое', code);
    expect(link).toMatch(/^https:\/\/cats\.example\/play\/#duet=[\w-]+$/);
    expect(isInvited(new URL(link).hash)).toBe(true);
    for (const text of [code, link, `  ${code.slice(0, 20)}\n${code.slice(20)} `]) expect(await unpackCode(text)).toEqual(OFFER);
  });
  it('сябру ніколі не дастаецца спасылка на localhost', () => {
    expect([pageFor('http://localhost:5178/'), pageFor('http://127.0.0.1:5178/#x')]).toEqual([PUBLIC_PAGE, PUBLIC_PAGE]);
    expect(pageFor('https://cats.example/play/')).toBe('https://cats.example/play/');
  });
  it('пашкоджаны ці чужы код не прымаецца', async () => {
    const code = await packCode(OFFER);
    const strange = await packCode({...OFFER, cat: 'барсік' as Code['cat']});
    for (const text of ['', 'абракадабра', code.slice(0, 40), strange, 'A'.repeat(20000)]) expect(await unpackCode(text)).toBeNull();
  });
});

describe('сетка', () => {
  afterEach(() => vi.unstubAllGlobals());
  const RELAY = {urls: 'turn:relay.example:443', username: 'u', credential: 'c'};
  const answerWith = (answer: () => Promise<Response>) => vi.stubGlobal('fetch', vi.fn(answer));

  it('адрасы з апісання можна даць браўзеру яшчэ раз з новай пазнакай', () => {
    const sdp = 'v=0\r\na=candidate:842163049 1 udp 1677729535 192.0.2.7 4242 typ srflx raddr 0.0.0.0 rport 0\r\na=end-of-candidates\r\n';
    const [address, ...rest] = addressesOf(sdp);
    expect(rest).toEqual([]);
    expect(relabel(address, '1x0')).toBe('candidate:1x0 1 udp 1677729535 192.0.2.7 4242 typ srflx raddr 0.0.0.0 rport 0');
  });
  it('сервер-пасярэднік дадаецца да STUN', async () => {
    answerWith(() => Promise.resolve(Response.json([RELAY])));
    const servers = await serversFor('https://relay.example/');
    expect(servers).toHaveLength(2);
    expect(servers[1]).toEqual(RELAY);
  });
  it('без пасярэдніка ці калі ён не адказаў, застаецца прамое злучэнне', async () => {
    expect(await serversFor('')).toHaveLength(1);
    for (const answer of [() => Promise.reject(new Error('няма сеткі')), () => Promise.resolve(Response.json({error: 'ключ'})), () => Promise.resolve(new Response('', {status: 401}))]) {
      answerWith(answer);
      expect(await serversFor('https://relay.example/')).toHaveLength(1);
    }
  });
});

describe('клавішы ўдваіх', () => {
  it('набор адзін, кім бы ні гулялі', () => {
    expect(['KeyQ', 'KeyE', 'KeyF', 'Space', 'KeyX'].map(actionOf)).toEqual(['leftPaw', 'rightPaw', 'mouth', 'jump', 'sit']);
  });
  it('старыя клавішы працуюць як запасныя', () => {
    expect(['Slash', 'Enter', 'KeyL', 'ShiftRight'].map(actionOf)).toEqual(['leftPaw', 'rightPaw', 'mouth', 'jump']);
    expect(['KeyW', 'ArrowUp', 'KeyC'].map(actionOf)).toEqual([null, null, null]);
  });
  it('сябар кіруе толькі катом і сном, а прыбраць кватэру ці змяніць час не можа', () => {
    expect(['ArrowLeft', 'KeyA', 'KeyL', 'KeyF', 'Space', 'KeyX', 'KeyT'].every(isGuestKey)).toBe(true);
    expect(['KeyR', 'KeyN', 'KeyM', 'KeyC'].some(isGuestKey)).toBe(false);
  });
});

describe('паведамленні', () => {
  it('незнаёмае і сапсаванае ад сябра адкідаецца', () => {
    expect(readGuest('{"kind":"down","code":"Enter"}')).toEqual({kind: 'down', code: 'Enter'});
    expect(readGuest('{"kind":"aspect","value":900}')).toEqual({kind: 'aspect', value: 2.6});
    for (const text of ['', 'null', '[1]', '{"kind":"tidy"}', '{"kind":"down","code":7}', '{"kind":"look","x":"1","y":2}', 5]) expect(readGuest(text)).toBeNull();
    expect(readHost('{"kind":"eval"}')).toBeNull();
  });
});
