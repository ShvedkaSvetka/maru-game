import type {PerspectiveCamera, Vector3} from 'three';
import type {CatName} from '../art-style';
import {isGuestKey} from './controls';
import {createInvite} from './link';
import type {Link} from './link';
import {readGuest} from './messages';
import type {Frame, Lens} from './messages';

/** Найбольшы памер відэа для сябра. */
const VIDEO = {width: 1280, height: 1280, fps: 60, bitrate: 9e6} as const;
/** Як часта дасылаць табліцу, секунды. */
const TABLE_PAUSE = 0.2;
const other = (cat: CatName): CatName => (cat === 'marusia' ? 'timka' : 'marusia');

export const lensOf = ({position, fov, matrixWorld, projectionMatrix}: PerspectiveCamera): Lens => ({at: position.toArray(), fov, world: matrixWorld.toArray(), projection: projectionMatrix.toArray()});

type Events = {
  /** Сябар націснуў клавішу. */
  onPress: (code: string) => void;
  onLook: (x: number, y: number) => void;
  onCenter: () => void;
  onView: () => void;
  /** Сябар зайшоў, выйшаў ці каты памяняліся. */
  onChange: () => void;
};

/** Гульня ўдваіх на баку таго, хто паклікаў: у яго браўзеры ідзе ўся гульня. */
export const createParty = ({onPress, onLook, onCenter, onView, onChange}: Events) => {
  let link: Link | null = null;
  let accept: ((text: string) => Promise<CatName | null>) | null = null;
  let isOpen = false;
  let mine: CatName = 'timka';
  let aspect = 16 / 9;
  /** Нумар запрашэння: старое, якое яшчэ рыхтуецца, ужо не патрэбнае. */
  let attempt = 0;
  const pressed = new Set<string>();
  const picture = document.createElement('canvas');
  const pen = picture.getContext('2d', {alpha: false})!;
  let table = '';
  let sinceTable = 0;
  const steady = new Map<string, unknown>();

  const stop = () => {
    const wasOpen = isOpen;
    [link, accept, isOpen] = [null, null, false];
    pressed.clear();
    steady.clear();
    table = '';
    if (wasOpen) onChange();
  };
  /** Відэа ідзе праз тое ж злучэнне, пра яго дамаўляемся ўжо праз канал даных. */
  const startVideo = async ({peer, send}: Link) => {
    const [track] = picture.captureStream(VIDEO.fps).getVideoTracks();
    track.contentHint = 'motion';
    const {sender} = peer.addTransceiver(track, {direction: 'sendonly', sendEncodings: [{maxBitrate: VIDEO.bitrate, maxFramerate: VIDEO.fps}]});
    await peer.setLocalDescription();
    send({kind: 'video', sdp: peer.localDescription!.sdp});
    return sender;
  };
  const listen = (text: unknown) => {
    const message = readGuest(text);
    if (!message || !link) return;
    if (message.kind === 'down' && isGuestKey(message.code)) {
      pressed.add(message.code);
      onPress(message.code);
    } else if (message.kind === 'up') pressed.delete(message.code);
    else if (message.kind === 'free') pressed.clear();
    else if (message.kind === 'look') onLook(message.x, message.y);
    else if (message.kind === 'center') onCenter();
    else if (message.kind === 'view') onView();
    else if (message.kind === 'aspect') {
      aspect = message.value;
      onChange();
    } else if (message.kind === 'swap') swap();
    else if (message.kind === 'video') void link.peer.setRemoteDescription({type: 'answer', sdp: message.sdp}).catch(() => link?.close());
    else if (message.kind === 'bye') link.close();
  };
  const swap = () => {
    if (!isOpen) return;
    mine = other(mine);
    pressed.clear();
    link?.send({kind: 'cat', cat: other(mine)});
    onChange();
  };

  addEventListener('pagehide', () => link?.send({kind: 'bye'}));
  return {
    pressed,
    /** Гуляюць двое. */
    get isOpen() {
      return isOpen;
    },
    /** Кот таго, хто за гэтым кампутарам. null — гульня без сябра. */
    get mine() {
      return isOpen ? mine : null;
    },
    get guest() {
      return isOpen ? other(mine) : null;
    },
    /** Прапорцыі экрана сябра. */
    get aspect() {
      return aspect;
    },
    swap,
    /** Код-запрашэнне. cat — кім гуляе той, хто кліча. null — за гэты час паклікалі нанова. */
    invite: async (cat: CatName): Promise<string | null> => {
      const number = ++attempt;
      link?.close();
      stop();
      const made = await createInvite(other(cat), {
        onOpen: () => {
          isOpen = true;
          void startVideo(made.link).catch(() => made.link.close());
          onChange();
        },
        onClose: () => link === made.link && stop(),
        onText: listen,
      });
      if (number !== attempt) {
        made.link.close();
        return null;
      }
      [link, accept] = [made.link, made.accept];
      return made.code;
    },
    /** Сябар выбраў ката, а нам застаецца другі. false — код не падыходзіць. */
    accept: async (text: string) => {
      const chosen = await accept?.(text);
      if (!chosen) return false;
      mine = other(chosen);
      return true;
    },
    leave: () => {
      attempt++;
      link?.send({kind: 'bye'});
      const last = link;
      stop();
      // «бывай» павінна паспець дайсці
      setTimeout(() => last?.close(), 200);
    },
    say: (words: string) => link?.send({kind: 'say', words}),
    /** Тыя ж гукі чуе і сябар. Мурчанне і вада клічуцца кожны кадр, таму дасылаем толькі змены. */
    echo: <T extends Record<string, unknown>>(sounds: T, once: readonly (keyof T & string)[], changing: readonly (keyof T & string)[]): T => {
      const copy: Record<string, unknown> = {...sounds};
      for (const name of [...once, ...changing]) {
        const play = sounds[name] as (...args: unknown[]) => unknown;
        copy[name] = (...args: unknown[]) => {
          const isNew = !changing.includes(name) || (steady.get(name) ?? false) !== args[0];
          if (isOpen && isNew) {
            steady.set(name, args[0]);
            link?.send({kind: 'sound', name, args});
          }
          return play(...args);
        };
      }
      return copy as T;
    },
    /** Кадр сябра толькі што намаляваны на палатне гульні: капіюем яго ў відэа. */
    film: (screen: HTMLCanvasElement) => {
      const width = Math.round(Math.min(VIDEO.width, VIDEO.height * aspect, screen.width) / 2) * 2;
      const height = Math.round(width / aspect / 2) * 2;
      if (picture.width !== width || picture.height !== height) Object.assign(picture, {width, height});
      pen.drawImage(screen, 0, 0, width, height);
    },
    sendFrame: (frame: Omit<Frame, 'head'>, head: Vector3) => link?.sendFrame({kind: 'frame', frame: {...frame, head: head.toArray()}}),
    /** make збірае табліцу; дасылаем яе, толькі калі нешта змянілася. */
    sendTable: (dt: number, make: () => object) => {
      sinceTable += dt;
      if (sinceTable < TABLE_PAUSE) return;
      sinceTable = 0;
      const next = make();
      const text = JSON.stringify(next);
      if (text === table) return;
      table = text;
      link?.send({kind: 'table', table: next});
    },
  };
};
