import {Matrix4, PerspectiveCamera, Vector3} from 'three';
import type {CatName} from '../features/art-style';
import {listenKeys} from '../features/cat-movement';
import {createScoreboard} from '../features/contest';
import {createBoard} from '../features/dreams';
import {createHud, createSounds} from '../features/mischief';
import type {Bite, Paw, Target} from '../features/mischief';
import {createCloseup} from '../features/placard';
import {answerInvite, isGuestKey, readHost, showCode} from '../features/together';
import type {Frame, Sign, ToHost} from '../features/together';
import {HUD_KEYS} from './hud-keys';
import type {Table} from './table';

/** Старонка сябра: гульня ідзе ў браўзеры таго, хто паклікаў, а тут карцінка, подпісы, гукі і клавішы. */
const NAMES: readonly CatName[] = ['marusia', 'timka'];
const CALLED: Record<CatName, string> = {marusia: 'Марусю', timka: 'Цімку'};
const find = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const dialog = find('#invited');
const part = <T extends HTMLElement>(name: string) => dialog.querySelector<T>(`[data-${name}]`)!;
const [title, text, join, code] = [part('title'), part('text'), part('join'), part('code')];
const video = find<HTMLVideoElement>('#friend');
document.body.classList.add('guest');
dialog.hidden = false;

const hud = createHud(HUD_KEYS);
const board = createBoard();
const scoreboard = createScoreboard();
const closeup = createCloseup();
const sounds = createSounds();
const NOTHING = {left: null, right: null};
const camera = new PerspectiveCamera();
camera.matrixAutoUpdate = camera.matrixWorldAutoUpdate = false;
const head = new Vector3();
let frame: Frame | null = null;
let mine: CatName = 'marusia';
/** Калі прыйшоў апошні кадр. */
let seenAt = 0;
const HUSH = 2500;
let isOpen = false;
let write: (message: ToHost) => void = () => {};

const showCat = () => {
  document.body.dataset.mine = mine;
};
const toTarget = (sign: Sign | null) => sign as (Sign & Target) | null;
const draw = (now: number) => {
  requestAnimationFrame(draw);
  if (!isOpen || !frame) return;
  const {lens, signs, bite} = frame;
  camera.position.fromArray(lens.at);
  camera.fov = lens.fov;
  camera.matrixWorld.fromArray(lens.world);
  camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  camera.projectionMatrix.copy(new Matrix4().fromArray(lens.projection));
  const screen = {x: 0, y: 0, width: innerWidth, height: innerHeight};
  const left = toTarget(signs.left);
  const targets: Record<Paw, Target | null> = {left, right: signs.isShared ? left : toTarget(signs.right)};
  for (const name of NAMES) {
    hud.showPrompts(name, name === mine ? targets : NOTHING, name === mine ? camera : null, screen);
    hud.showBite(name, name === mine ? (bite as (Sign & Bite) | null) : null, name === mine ? camera : null, screen);
  }
  const dt = Math.min(0.1, (now - drawnAt) / 1000);
  hud.showSpeech(dt, head.fromArray(frame.head), camera, screen);
  closeup.update(dt, head, camera);
  drawnAt = now;
  find('#hush').hidden = performance.now() - seenAt < HUSH;
};
let drawnAt = 0;

const sleepButton = find<HTMLButtonElement>('#sleep');
const showTable = ({mischief, busy, festive, fun, news, status, contest, isAuto, dream, haze, night, sleep}: Table) => {
  hud.showMood(mischief, busy);
  hud.showFestive(festive);
  hud.showFun(fun, news);
  board.show(dream, haze, night);
  scoreboard.show(contest, isAuto);
  sleepButton.hidden = !sleep;
  sleepButton.textContent = sleep;
  for (const name of NAMES) {
    const hint = find(`#${name}`);
    hint.classList.toggle('busy', status[name] !== '');
    hint.querySelector('em')!.textContent = status[name];
  }
};
/** Гукі і буйны плакат, якія можа паклікаць гульня. */
const PLAY: Record<string, ((...args: never[]) => void) | undefined> = {hit: sounds.hit, hiss: sounds.hiss, slap: sounds.slap, meow: sounds.meow, purr: sounds.purr, stream: sounds.stream, show: closeup.show, hide: closeup.hide};

const end = (heading: string, words: string) => {
  [isOpen, frame] = [false, null];
  sounds.purr(false);
  sounds.stream(false);
  closeup.hide();
  closeup.update(0, head, camera);
  for (const name of NAMES) {
    hud.showPrompts(name, NOTHING, null, {x: 0, y: 0, width: 1, height: 1});
    hud.showBite(name, null, null, {x: 0, y: 0, width: 1, height: 1});
  }
  document.body.classList.remove('playing');
  dialog.hidden = false;
  join.hidden = code.hidden = true;
  title.textContent = heading;
  text.textContent = words;
};
const sendAspect = () => write({kind: 'aspect', value: innerWidth / innerHeight});

const invite = await answerInvite(location.hash, {
  onOpen: () => {
    isOpen = true;
    dialog.hidden = true;
    document.body.classList.add('playing');
    sendAspect();
  },
  onClose: () => end('Гульня скончылася', 'Злучэнне закрылася. Каб гуляць зноў, папрасіце новую спасылку.'),
  onVideo: (stream) => {
    video.srcObject = stream;
    void video.play().catch(() => {});
  },
  onText: (raw) => {
    const message = readHost<Table>(raw);
    if (!message || !invite) return;
    if (message.kind === 'frame') [frame, seenAt] = [message.frame, performance.now()];
    else if (message.kind === 'table') showTable(message.table);
    else if (message.kind === 'say') hud.say(message.words);
    else if (message.kind === 'sound') PLAY[message.name]?.(...(message.args as never[]));
    else if (message.kind === 'cat') {
      mine = message.cat;
      showCat();
    } else if (message.kind === 'bye') invite.link.close();
    else if (message.kind === 'video') {
      const {peer} = invite.link;
      void (async () => {
        await peer.setRemoteDescription({type: 'offer', sdp: message.sdp});
        await peer.setLocalDescription();
        write({kind: 'video', sdp: peer.localDescription!.sdp});
      })();
    }
  },
}).catch(() => null);

if (!invite) end('Спасылка не адкрылася', 'Яна пашкоджаная або няпоўная. Папрасіце сябра даслаць яе яшчэ раз, цалкам.');
else {
  write = (message) => invite.link.send(message);
  mine = invite.cat;
  showCat();
  title.textContent = 'Вас клічуць гуляць!';
  text.textContent = 'Кім хочаце быць?';
  join.hidden = false;
  const choices = [...join.querySelectorAll('button')];
  for (const button of choices) button.addEventListener('click', async () => {
    mine = button.dataset.cat as CatName;
    showCat();
    for (const each of choices) each.setAttribute('aria-pressed', String(each === button));
    const chosen = mine;
    const answer = await invite.answer(chosen);
    // пакуль рабіўся код, маглі выбраць другога ката
    if (chosen !== mine) return;
    code.hidden = false;
    text.textContent = `Вы гуляеце за ${CALLED[mine]}. Дашліце сябру гэты код-адказ. Калі сябар яго ўставіць, гульня пачнецца сама. Старонку не зачыняйце.`;
    showCode(part<HTMLTextAreaElement>('reply'), part<HTMLButtonElement>('copy'), answer);
  });

  const soundButton = find<HTMLButtonElement>('#sound');
  const switchSound = () => (soundButton.textContent = sounds.toggle() ? 'Гук уключаны (M)' : 'Гук выключаны (M)');
  const cameraButton = find<HTMLButtonElement>('#camera');
  cameraButton.textContent = 'Іншая камера (C)';
  find('#trade').textContent = 'Памяняцца катамі';
  const click = (button: HTMLButtonElement, act: () => void) => button.addEventListener('click', () => { act(); button.blur(); });
  click(soundButton, switchSound);
  click(cameraButton, () => write({kind: 'view'}));
  click(sleepButton, () => write({kind: 'down', code: 'KeyT'}));
  click(find<HTMLButtonElement>('#trade'), () => write({kind: 'swap'}));
  listenKeys((key) => {
    if (key === 'KeyM') switchSound();
    if (key === 'KeyC') write({kind: 'view'});
    if (isGuestKey(key)) write({kind: 'down', code: key});
  });
  addEventListener('keyup', ({code: key}) => isGuestKey(key) && write({kind: 'up', code: key}));
  addEventListener('blur', () => write({kind: 'free'}));
  addEventListener('resize', sendAspect);
  addEventListener('pagehide', () => write({kind: 'bye'}));
  let isDragged = false;
  video.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary) return;
    video.setPointerCapture(event.pointerId);
    isDragged = true;
  });
  video.addEventListener('lostpointercapture', () => (isDragged = false));
  video.addEventListener('pointermove', ({movementX: x, movementY: y}) => isDragged && write({kind: 'look', x, y}));
  video.addEventListener('dblclick', () => write({kind: 'center'}));
  requestAnimationFrame(draw);
}
