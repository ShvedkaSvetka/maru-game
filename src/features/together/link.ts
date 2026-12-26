import type {CatName} from '../art-style';
import {packCode, unpackCode} from './code';
import {addressesOf, relabel, serversFor} from './network';

/** Столькі мілісекунд чакаем адрасоў: калі STUN маўчыць, хопіць і хатніх. */
const GATHERING = 4000;
/** Столькі мілісекунд без сувязі — і гульня ўдваіх скончаная. */
const LOST = 7000;
/** Як часта правяраць, ці не кінуў браўзер спробы злучыцца. */
const RETRY = 2000;

type Events = {onOpen: () => void; onClose: () => void; onText: (text: unknown) => void; onVideo?: (stream: MediaStream) => void};
export type Link = {
  /** Усё, што нельга згубіць: клавішы, словы, гукі. */
  send: (message: object) => void;
  /** Тое, што мяняецца кожны кадр: згубілася — прыйдзе наступнае. */
  sendFrame: (message: object) => void;
  close: () => void;
  /** Прыняць апісанне другога браўзера і шукаць яго, пакуль не знойдзецца. */
  meet: (type: 'offer' | 'answer', sdp: string) => Promise<void>;
  peer: RTCPeerConnection;
};

const createLink = async ({onOpen, onClose, onText, onVideo}: Events): Promise<Link> => {
  const peer = new RTCPeerConnection({iceServers: await serversFor()});
  // абодва бакі ствараюць аднолькавыя каналы, таму ў запрашэнні апісваць іх не трэба
  const main = peer.createDataChannel('main', {negotiated: true, id: 0});
  const frames = peer.createDataChannel('frames', {negotiated: true, id: 1, ordered: false, maxRetransmits: 0});
  let isOpen = false;
  let isDone = false;
  let lost = 0;
  let retry = 0;
  const close = () => {
    if (isDone) return;
    isDone = true;
    clearTimeout(lost);
    clearInterval(retry);
    peer.close();
    if (isOpen) onClose();
  };
  main.onopen = () => {
    isOpen = true;
    clearInterval(retry);
    onOpen();
  };
  main.onclose = close;
  main.onmessage = frames.onmessage = ({data}) => onText(data);
  peer.onconnectionstatechange = () => {
    clearTimeout(lost);
    // пакуль сябар перасылае код, злучэнне можа часова лічыцца няўдалым
    if (isOpen && (peer.connectionState === 'failed' || peer.connectionState === 'disconnected')) lost = window.setTimeout(close, LOST);
  };
  peer.ontrack = ({track, receiver}) => {
    receiver.jitterBufferTarget = 0;
    onVideo?.(new MediaStream([track]));
  };
  const meet = async (type: 'offer' | 'answer', sdp: string) => {
    await peer.setRemoteDescription({type, sdp});
    const addresses = addressesOf(sdp);
    let round = 0;
    // Праз 15 секунд без адказу браўзер змаўкае, а код перасылаюць даўжэй. Калі маўчаць, хатні роўтар не прапусціць і другога.
    retry = window.setInterval(() => {
      if (peer.connectionState !== 'failed') return;
      round++;
      for (const [index, address] of addresses.entries()) void peer.addIceCandidate({candidate: relabel(address, `${round}x${index}`), sdpMLineIndex: 0}).catch(() => {});
    }, RETRY);
  };
  const write = (channel: RTCDataChannel) => (message: object) => {
    if (channel.readyState === 'open') channel.send(JSON.stringify(message));
  };
  const writeFrame = write(frames);
  return {
    peer, close, meet, send: write(main),
    // калі сетка не паспявае, старыя кадры не збіраем
    sendFrame: (message) => {
      if (frames.bufferedAmount < 20000) writeFrame(message);
    },
  };
};

const gathered = (peer: RTCPeerConnection) => new Promise<void>((resolve) => {
  const check = () => peer.iceGatheringState === 'complete' && resolve();
  peer.addEventListener('icegatheringstatechange', check);
  setTimeout(resolve, GATHERING);
  check();
});

/** Той, хто кліча: робіць запрашэнне і чакае адказу. free — вольны кот, яго прапануем сябру першым. */
export const createInvite = async (free: CatName, events: Events) => {
  const link = await createLink(events);
  await link.peer.setLocalDescription();
  await gathered(link.peer);
  return {
    link,
    code: await packCode({type: 'offer', cat: free, sdp: link.peer.localDescription!.sdp}),
    /** Кот, якога выбраў сябар. null — гэта не код-адказ на запрашэнне. */
    accept: async (text: string): Promise<CatName | null> => {
      const answer = await unpackCode(text);
      if (answer?.type !== 'answer' || link.peer.signalingState !== 'have-local-offer') return null;
      try {
        await link.meet('answer', answer.sdp);
        return answer.cat;
      } catch {
        return null;
      }
    },
  };
};

/** Сябар: чытае запрашэнне і робіць код-адказ. null — спасылка пашкоджаная. */
export const answerInvite = async (text: string, events: Events) => {
  const invite = await unpackCode(text);
  if (invite?.type !== 'offer') return null;
  const link = await createLink(events);
  try {
    await link.meet('offer', invite.sdp);
    await link.peer.setLocalDescription();
  } catch {
    link.close();
    return null;
  }
  await gathered(link.peer);
  /** Код-адказ, у якім сябар кажа, кім будзе. */
  const answer = (cat: CatName) => packCode({type: 'answer', cat, sdp: link.peer.localDescription!.sdp});
  return {link, cat: invite.cat, answer};
};
