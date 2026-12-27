import {Color, PCFShadowMap, Scene, Timer, Vector3, WebGLRenderer} from 'three';
import {BALCONY_GATE, BEDS, createApartment, createScarfMaterial, CUPBOARDS, HEIGHT, HOME, HUMIDIFIER, OBSTACLES, obstaclesOf, PAPER, PERCH, POT, SCARF_HOME, shelfSpot, THING_OBSTACLES, TREE, WALK_AREA} from '../features/apartment';
import type {CupboardId} from '../features/apartment';
import {createCatModel, createInkPipeline, SWIPE_CONTACT} from '../features/art-style';
import type {CatName} from '../features/art-style';
import {canSwat, createCat, createCatState, createSleepingCat, fightBack, goToBed, isOnItsOwn, knock, leap, listenKeys, readDirection, rouse, speedOf, stepLife} from '../features/cat-movement';
import type {Bed, Cat, Input} from '../features/cat-movement';
import {createNeeds} from '../features/cat-needs';
import {createCatCamera, createHomeCamera, dragLook, easeGlance, followHeading, lookAt, pitchOf, steer} from '../features/cat-view';
import type {CatShot, Look, Stage, Steering} from '../features/cat-view';
import {BALCONY_HANDLE, BALCONY_JOB, createCuriosities} from '../features/curiosities';
import type {Cargo, Speaker, Visitor} from '../features/curiosities';
import {createBoard, createDreams, createLull, NIGHT} from '../features/dreams';
import type {DreamName, Wish} from '../features/dreams';
import {createContest, createPranks, createScoreboard} from '../features/contest';
import type {PrankPlace} from '../features/contest';
import {createFishSoup} from '../features/fish-soup';
import type {Cook} from '../features/fish-soup';
import {createHud, createMischief, createSounds} from '../features/mischief';
import type {Bite, Paw, Prankster, Target} from '../features/mischief';
import {approach, CHORE, createDesk, createOwner, createOwnerBody, createOwnerFigure, DESK_VIEW, inviteOf, isDoorHeld, isDressed, isOut, OWNER_RADIUS, solidOf, stepDesk, stepOwner, takeFish, TIDYING} from '../features/owner';
import type {Errand, Job, Lead, Stroke} from '../features/owner';
import {createComputer, createCupboards, createNotes, createOwnerCamera, createPlay, createTreats, createYoutube, pickStage} from '../features/owner-play';
import {createCloseup, createPlacards} from '../features/placard';
import {createDecor, createNewYear} from '../features/new-year';
import {createSurprises} from '../features/surprises';
import {actionOf, createPanel, createParty, lensOf} from '../features/together';
import type {Action, Sign} from '../features/together';
import {angleTo} from '../shared/angle';
import type {Obstacle, Point} from '../shared/collision';
import {HUD_KEYS} from './hud-keys';
import {createQuality} from './quality';
import type {Table} from './table';

const NAMES: CatName[] = ['marusia', 'timka'];
const other = (name: CatName): CatName => (name === 'marusia' ? 'timka' : 'marusia');
/** Кім можна гуляць. */
type Hero = CatName | 'owner';
const forEachCat = <T>(create: (name: CatName) => T): Record<CatName, T> => ({marusia: create('marusia'), timka: create('timka')});

const canvas = document.querySelector<HTMLCanvasElement>('#scene')!;
const renderer = new WebGLRenderer({canvas, powerPreference: 'high-performance'});
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
const scene = new Scene();
const apartment = createApartment();
scene.add(apartment.object);
let owner = createOwner();
const figure = createOwnerFigure();
scene.add(figure.root, figure.bowl);
/** Хазяйка для камеры і рэчаў: рухаецца разам з ёй. */
const ownerBody = {kind: 'circle' as const, ...owner.position, radius: 0.2};
/** Усё, што цвёрдае для катоў, разам з хазяйкай. */
const ownerObstacles = createOwnerBody();
let obstacles = ownerObstacles(owner, OBSTACLES);
/** Кур'ер для камеры: пакуль яго няма, стаіць далёка за домам. */
const courierBody = {kind: 'circle' as const, x: 0, z: 90, radius: 0.19};
/** Балконныя дзверы для камеры і рэчаў: зачыненыя займаюць праём, адчыненыя стаяць каля духоўкі. */
const gate = {...BALCONY_GATE.closed} as Extract<Obstacle, {kind: 'box'}>;
const CLOSED_GATE = {...gate};
const withPeople = (list: readonly Obstacle[]) => [...list.map((o) => (o === BALCONY_GATE.closed ? gate : o)), ownerBody, courierBody];

const CHOICE = 'cat';
/** Кім гуляюць без сябра. Другі кот жыве сам. */
let solo: CatName = localStorage.getItem(CHOICE) === 'marusia' ? 'marusia' : 'timka';
/** Гуляюць хазяйкай, а абодва каты жывуць самі. Удваіх гуляюць толькі катамі. */
let isMistress = localStorage.getItem(CHOICE) === 'owner';
// каты без гульца спачатку спяць
const cats = forEachCat<Cat>((name) => (name === solo && !isMistress ? createCat(createCatState(0.1, 4, Math.PI + 0.55)) : createSleepingCat(createCatState(0, 0, 0), BEDS[name][0])));
const models = forEachCat(createCatModel);
for (const name of NAMES) scene.add(models[name].root);
const hints = forEachCat((name) => document.querySelector(`#${name}`)!);

/** Кот, якім гуляюць за гэтым кампутарам. */
const mine = (): CatName => party.mine ?? solo;
const hero = (): Hero => (isMistress ? 'owner' : mine());
const picker = document.querySelector<HTMLElement>('#who')!;
const choices = [...picker.querySelectorAll<HTMLButtonElement>('[data-hero]')];
const showMine = () => {
  document.body.dataset.mine = hero();
  localStorage.setItem(CHOICE, isMistress ? 'owner' : solo);
  for (const button of choices) button.setAttribute('aria-pressed', String(button.dataset.hero === hero()));
  // удваіх катамі толькі мяняюцца
  picker.hidden = party.isOpen;
  tradeButton.hidden = !party.isOpen;
};
/** Гульня ўдваіх праз інтэрнэт: сябар дасылае клавішы, а атрымлівае карцінку свайго ката. */
const party = createParty({
  onPress: (code) => {
    if (code === 'KeyT') return switchSleep();
    const action = actionOf(code);
    if (action && party.guest) press(party.guest, action);
  },
  onLook: (x, y) => party.guest && !dreams.now && turnLook(party.guest, x, y),
  onCenter: () => party.guest && Object.assign(looks[party.guest], {yaw: 0, pitch: 0}),
  onView: () => (guestView = guestView === 'eyes' ? 'behind' : 'eyes'),
  onChange: () => {
    if (party.mine) {
      if (isMistress) dismiss();
      solo = party.mine;
    }
    for (const name of [party.mine, party.guest]) if (name) wakeUp(name);
    showMine();
    dragged = null;
    resetLook();
    panel.refresh();
    quality.reset();
  },
});
const panel = createPanel(party, () => solo);
const sounds = party.echo(createSounds(), ['hit', 'hiss', 'slap', 'meow'], ['purr', 'stream']);
const decor = createDecor();
scene.add(decor.object);
/** Хто з катоў лепшы: ачкі і ачыўкі за шкоды і сны. */
const contest = createContest(localStorage, () => sounds.hit('jingle', 1));
const scoreboard = createScoreboard(contest.reset);
const mischief = createMischief({things: apartment.things, toys: [...apartment.toys, ...decor.toys], tree: TREE, obstacles: withPeople(THING_OBSTACLES), area: HOME,
  paper: {home: PAPER, heap: {minX: 1, maxX: 1.42, minZ: 3.5, maxZ: 3.95}},
  chains: apartment.chains, scarf: {home: SCARF_HOME, material: createScarfMaterial()}, vent: HUMIDIFIER, onHit: sounds.hit, onTrick: contest.add,
  onDark: (name) => {
    lingers[name] = LINGER;
    apartment.tree.push(0.3, 0.2);
  },
});
scene.add(mischief.object);
const hud = createHud(HUD_KEYS);
const targets = forEachCat<Record<Paw, Target | null>>(() => ({left: null, right: null}));
const bites = forEachCat<Bite | null>(() => null);
let speaker: Speaker = 'timka';
const speak = (who: Speaker, words: string) => {
  hud.say(words);
  party.say(words);
  speaker = who;
};
/** Рыбка ў зубах і ўха. */
const soup = createFishSoup({hit: sounds.hit, onGone: (fish) => curiosities.giveFishBack(fish), isOverWater: (name) => curiosities.isPerched(name), isMouthFull: (name) => mischief.isMouthFull(name) || newYear.isMouthFull(name) || placards.isCarried(name)});
let soups = 0;
const curiosities = createCuriosities({doors: apartment.doors, hit: sounds.hit, annoy: mischief.annoy, irritate: mischief.irritate, say: speak, strokeOf: (name) => strokeOf(name), onEat: (name) => needs.feed(name), onCatch: soup.take,
  onSanta: () => newYear.refill(),
  onToys: ({x, y, z}) => {
    for (const push of [{x: -0.9, y: 1.7, z: -0.7}, {x: -1.3, y: 1.9, z: 0.05}, {x: -0.5, y: 1.8, z: -1.2}]) newYear.addToy({x: x - 0.17, y, z: z - 0.1}, push);
  },
  onMint: (name) => {
    dizzy[name] = DIZZY;
    cats[name] = {...cats[name], motion: {...cats[name].motion, activity: 'belly'}};
  },
});
/** Есці, піць і ў туалет. */
const needs = createNeeds({hit: sounds.hit, say: speak, dig: (name, paw, at) => models[name].swipe(paw, at), onMess: (name) => mischief.annoy('floor', name)});
/** Падарункі, цягнік, снежны шар, каляндар, снегавік, хлопушкі, стравы і мішура. */
const newYear = createNewYear({hit: sounds.hit, annoy: mischief.annoy, say: speak, addToy: mischief.add, onEat: (name) => needs.feed(name), lamps: apartment.lamps, isMouthFull: (name) => mischief.isMouthFull(name) || soup.isHeld(name) || placards.isCarried(name)});
/** Выпадковае: сонечны зайчык і салют. */
const surprises = createSurprises({hit: sounds.hit, say: speak});
scene.add(curiosities.object, needs.object, soup.object, newYear.object, surprises.object);
/** Сны, у якія можна трапіць, пакуль хазяйка на шпацыры. */
const dreams = createDreams({models, hit: sounds.hit, say: speak, onCatch: contest.add});
const board = createBoard();
/** Колькі секунд кот яшчэ качаецца ад каціной мяты. */
const DIZZY = 6;
const dizzy = forEachCat(() => 0);
/** Кот на клавіятуры, пакуль хазяйка працуе. */
let desk = createDesk();
/** Ката гладзіць хазяйка ці кур'ер. */
const isPetted = (name: CatName) => owner.pet === name || curiosities.pet === name || dizzy[name] > 0;
/** Гуляюць хазяйкай: што яна робіць па загадзе, тэлявізар, шафы, пачастункі, нататкі і кампутар. */
const SHOWS = ['Зноў экстрасэнсы?!', 'Ды што ж такое…', 'YouTube, ну калі ласка!', 'Добра, гляджу экстрасэнсаў'];
const youtube = createYoutube({onShow: (count) => speak('owner', SHOWS[(count - 1) % SHOWS.length])});
const play = createPlay(youtube);
const treats = createTreats({hit: sounds.hit, say: speak, onEat: (name) => needs.feed(name)});
/** Нерухомае ў кватэры з улікам дзвярэй і скрынак. */
let ground: readonly Obstacle[] = OBSTACLES;
/** Адкуль глядзець на катоў каля талерак, пакуль гулец не пайшоў далей. */
let feast: Stage | null = null;
/** «Кушать!»: каты бягуць, а яна ставіць талеркі. */
const feedCats = (treat: Parameters<typeof treats.call>[0]) => {
  const {position, heading} = owner;
  speak('owner', 'Кушать!');
  const at = treats.call(treat, owner, NAMES.map((name) => ({name, ...cats[name].motion.position})), ground, WALK_AREA);
  if (!at || !isMistress) return;
  feast = pickStage({...at, y: 0.35}, Math.atan2(at.x - position.x, at.z - position.z), cameraObstacles, HEIGHT);
  play.follow({kind: 'chore', chore: {id: 'serve', at, isCare: true, stand: position, heading: Math.hypot(at.x - position.x, at.z - position.z) > 0.1 ? Math.atan2(at.x - position.x, at.z - position.z) : heading}});
};
const cupboards = createCupboards({doors: apartment.cupboards, hit: sounds.hit, onFind: (find, id) => {
  if (!find) return speak('owner', 'Тут ужо пуста');
  if (find !== 'mouse') return feedCats(find);
  const {x, y, z} = shelfSpot(CUPBOARDS[id]);
  const {heading} = CUPBOARDS[id];
  newYear.addToy({x: x - Math.sin(heading) * 0.35, y, z: z - Math.cos(heading) * 0.35}, {x: -Math.sin(heading) * 0.9, y: 0.6, z: -Math.cos(heading) * 0.9});
  speak('owner', 'Мышка! Лавіце, каты!');
}});
const UNPACKED: Record<Exclude<Cargo, 'food'>, string> = {toys: 'Цацкі для катоў!', mint: 'Каціная мята!', pizza: 'Піца! Толькі не каты…'};
const unpack = () => {
  const cargo = curiosities.parcels.unpack();
  if (cargo === 'food') feedCats('fish');
  else if (cargo) speak('owner', UNPACKED[cargo]);
};
const pranks = createPranks((name, spot) => (spot.isMouth ? prankBite : prankPaw)(name, spot) !== null);
/** Устае з-за кампутара ці адыходзіць ад нататак. */
const leaveSeat = () => play.give(null);
const notes = createNotes({store: localStorage, onClose: leaveSeat});
const computer = createComputer({store: localStorage, onOrder: curiosities.order, onSent: () => speak('owner', 'Справаздачу здала!'), onClose: leaveSeat});
scene.add(cupboards.object, treats.object, notes.object);
/** Плакат буйна на ўвесь экран: яго бачаць абодва гульцы. */
const closeup = party.echo(createCloseup(), ['show', 'hide'], []);
/** Кот пакакаў і нясе хазяйцы плакат, каб прыбрала. */
const placards = createPlacards({obstacles: withPeople(OBSTACLES), ceiling: HEIGHT, onShow: (name) => {
  models[name].meow();
  sounds.meow(name);
  speak(name, 'Мяў! Прыбяры, калі ласка');
  closeup.show();
}});
scene.add(placards.object);
/** Месцы, дзе кот можа легчы: ложак, канапа і апошняе, куды яго цягне зараз. */
const bedsOf = (name: CatName): readonly Bed[] => {
  const {bed} = callOf(name);
  return bed ? [...BEDS[name], bed] : BEDS[name];
};
/** Куды ката цягне зараз: да талеркі, да міскі ці ў латок, з плакатам, да хазяйкі або нашкодзіць. */
type Call = {kind: 'treat' | 'need' | 'placard' | 'owner' | 'prank'; bed: Bed} | {kind: null; bed: null};
function callOf(name: CatName): Call {
  for (const [kind, bed] of [['treat', treats.placeOf(name)], ['need', needs.placeOf(name)], ['placard', placards.placeOf(name)], ['owner', inviteOf(name, owner)], ['prank', pranks.placeOf(name)]] as const) if (bed) return {kind, bed};
  return {kind: null, bed: null};
}
/** Кот уладкаваўся там, куды яго клікалі. */
const isInvited = (name: CatName) => {
  const {life, motion: {position}} = cats[name];
  const bed = life.kind === 'asleep' ? bedsOf(name)[life.bed] as Bed | undefined : undefined;
  return bed?.isInvite === true && Math.hypot(bed.place.x - position.x, bed.place.z - position.z) < 0.3;
};
/** Кот каля міскі ці ў латку. */
const isAtNeed = (name: CatName) => callOf(name).kind === 'need' && isInvited(name);
/** Кот уладкаваўся каля хазяйкі. */
const isGuest = (name: CatName) => callOf(name).kind === 'owner' && isInvited(name);

// каструля нізкая: камера глядзіць паверх яе
const cameraObstacles = withPeople(OBSTACLES.filter((o) => o.kind !== 'circle' || o.x !== POT.x));
const steering = forEachCat<Steering>((name) => ({yaw: cats[name].motion.heading, spin: 0}));
const looks: Record<Hero, Look> = {...forEachCat<Look>(() => ({yaw: 0, pitch: 0})), owner: {yaw: 0, pitch: 0}};
const cameras = forEachCat(() => createCatCamera(cameraObstacles, HEIGHT, {kind: 'circle', ...TREE, radius: 0.62}));
const homeCamera = createHomeCamera(HOME, HEIGHT);
// сама сабе яна камеру не засланяе
const ownerCamera = createOwnerCamera(cameraObstacles.filter((o) => o !== ownerBody), HEIGHT);
let ownerSteering: Steering = {yaw: owner.heading, spin: 0};

/** eyes — вачыма таго, кім гуляюць, behind — яго відаць цалкам, home — уся кватэра зверху. */
type View = 'eyes' | 'behind' | 'home';
const VIEWS: Record<View, {next: View; label: string; owner: string}> = {
  eyes: {next: 'behind', label: 'Вачыма ката', owner: 'Вачыма хазяйкі'},
  behind: {next: 'home', label: 'Ззаду ката', owner: 'Ззаду хазяйкі'},
  home: {next: 'eyes', label: 'Уся кватэра', owner: 'Уся кватэра'},
};
/** Хазяйку спачатку паказваем цалкам, а катом глядзім яго вачыма. */
let view: View = isMistress ? 'behind' : 'eyes';
let guestView: 'eyes' | 'behind' = 'eyes';
/** Адкуль глядзіць гэты кот: у кожнага гульца свая камера. */
const viewFor = (name: CatName): View => (name === party.guest ? guestView : view);
let zoom = 1;
const resetLook = () => {
  zoom = 1;
  homeCamera.reset();
  for (const look of Object.values(looks)) Object.assign(look, {yaw: 0, pitch: 0});
};
const cameraButton = document.querySelector<HTMLButtonElement>('#camera')!;
const showLabel = () => {
  cameraButton.textContent = `${VIEWS[VIEWS[view].next][isMistress ? 'owner' : 'label']} (C)`;
  // курсор-далонь толькі там, дзе мышшу круцяць кватэру
  document.body.dataset.view = view;
};
const switchCamera = () => {
  view = VIEWS[view].next;
  resetLook();
  showLabel();
};
cameraButton.addEventListener('click', () => { switchCamera(); cameraButton.blur(); });
showLabel();

let isDay = true;
const timeButton = document.querySelector<HTMLButtonElement>('#time')!;
const showTime = () => {
  apartment.setTime(isDay ? 'day' : 'evening');
  scene.background = new Color(isDay ? '#17414f' : '#171631');
  timeButton.textContent = isDay ? 'Навагодні вечар (N)' : 'Сонечны дзень (N)';
};
const switchTime = () => {
  isDay = !isDay;
  showTime();
};
timeButton.addEventListener('click', () => { switchTime(); timeButton.blur(); });
showTime();

/** Ката ўзяў гулец. Хто прыйшоў да хазяйкі, застаецца каля яе, пакуль яго не паклічуць клавішай. */
function wakeUp(name: CatName) {
  // у сне гуляюць іх двайнікі, а самі каты спяць
  if (dreams.now) return;
  const cat = cats[name];
  if (isOnItsOwn(cat) && cat.life.kind !== 'hop' && !isInvited(name)) cats[name] = {...cat, motion: {...cat.motion, activity: cat.life.kind === 'asleep' ? 'sit' : 'stand'}, life: {kind: 'awake', idle: 0, fall: null}};
  steering[name] = {yaw: cats[name].motion.heading, spin: 0};
}
/** Хазяйка зноў жыве сама. */
function dismiss() {
  isMistress = false;
  play.reset();
  view = 'eyes';
  showLabel();
}
/** Без сябра гулец бярэ любога: ката будзіць, а хазяйку кліча са шпацыру. */
const choose = (next: Hero) => {
  if (party.isOpen || dreams.now || next === hero()) return;
  if (next === 'owner') {
    isMistress = true;
    ownerSteering = {yaw: owner.heading, spin: 0};
    if (owner.walk.stage === 'out' || owner.walk.stage === 'away') owner = {...owner, walk: {...owner.walk, stage: 'back', time: 0}};
    view = 'behind';
  } else {
    if (isMistress) dismiss();
    solo = next;
    wakeUp(solo);
  }
  dragged = null;
  resetLook();
  showLabel();
  showMine();
};
for (const button of choices) button.addEventListener('click', () => { choose(button.dataset.hero as Hero); button.blur(); });
// удваіх каты мяняюцца гульцамі
const tradeButton = document.querySelector<HTMLButtonElement>('#trade')!;
tradeButton.addEventListener('click', () => { party.swap(); tradeButton.blur(); });
showMine();

const tidyButton = document.querySelector<HTMLButtonElement>('#tidy')!;
const tidy = () => {
  mischief.tidy();
  curiosities.tidy();
  needs.tidy();
  soup.tidy();
  newYear.tidy();
  surprises.tidy();
  dreams.tidy();
  play.reset();
  treats.clear();
  cupboards.tidy();
  pranks.reset();
  placards.reset();
  closeup.hide();
  soups = 0;
  owner = {...owner, dish: null, chore: null, worked: 0, isRaging: false};
};
tidyButton.addEventListener('click', () => { tidy(); tidyButton.blur(); });
const soundButton = document.querySelector<HTMLButtonElement>('#sound')!;
const switchSound = () => (soundButton.textContent = sounds.toggle() ? 'Гук уключаны (M)' : 'Гук выключаны (M)');
soundButton.addEventListener('click', () => { switchSound(); soundButton.blur(); });

const acts = new Set<CatName>();
const paws = forEachCat<Paw | null>(() => null);
const teeth = new Set<CatName>();
const jumps = new Set<CatName>();
const press = (name: CatName, action: Action) => {
  if (action === 'sit') acts.add(name);
  else if (action === 'leftPaw') paws[name] = 'left';
  else if (action === 'rightPaw') paws[name] = 'right';
  else if (action === 'mouth') teeth.add(name);
  else jumps.add(name);
};
const pressed = listenKeys((code) => {
  if (code === 'KeyT') switchSleep();
  // у сне кватэры няма: камера, час і прыбіранне чакаюць
  if (dreams.now && ['KeyC', 'KeyN', 'KeyR'].includes(code)) return;
  if (code === 'KeyC') switchCamera();
  if (code === 'KeyN') switchTime();
  if (code === 'KeyM') switchSound();
  if (code === 'KeyR') tidy();
  const action = actionOf(code);
  if (!action) return;
  if (!isMistress) press(mine(), action);
  else if (action === 'rightPaw') play.press('right');
  else if (action === 'leftPaw') play.press('left');
});
/** Куды кіруе гулец гэтага ката. */
const readKeys = (name: CatName) => (isMistress ? {x: 0, z: 0} : readDirection(name === mine() ? pressed : party.pressed));
const isSteered = (name: CatName) => {
  const {x, z} = readKeys(name);
  return x !== 0 || z !== 0;
};

const STEP = 1 / 60;
const readSteps = (name: CatName) => {
  const keys = readKeys(name);
  const {motion: {heading}, life} = cats[name];
  if (viewFor(name) === 'home') {
    steering[name] = followHeading(steering[name], heading, STEP);
    return {direction: homeCamera.toWorld(keys)};
  }
  // у скачку камера адразу паварочваецца туды, куды кот будзе глядзець пасля яго
  const steered = steer(steering[name], keys, life.kind === 'awake', life.kind === 'hop' && life.then === 'awake' ? life.turn : heading, STEP);
  steering[name] = steered.steering;
  return {direction: steered.direction, face: steered.face};
};
/** Куды гулец вядзе хазяйку. */
const readLead = (): Lead => {
  const keys = readDirection(pressed);
  if (keys.x !== 0 || keys.z !== 0) {
    feast = null;
    if (!dragged) for (const key of ['yaw', 'pitch'] as const) looks.owner[key] *= Math.exp(-STEP * 4);
  }
  if (view === 'home') {
    ownerSteering = followHeading(ownerSteering, owner.heading, STEP);
    return play.lead(homeCamera.toWorld(keys), undefined);
  }
  const steered = steer(ownerSteering, keys, play.isFree && owner.seat === 0 && owner.walk.stage === 'home', owner.heading, STEP);
  ownerSteering = steered.steering;
  return play.lead(steered.direction, steered.face);
};
const toPrankster = (name: CatName, {motion, height, life, grudge} = cats[name]): Prankster => ({
  name,  position: motion.position, heading: motion.heading, height, speed: speedOf(motion) * 1.4,
  isFlying: motion.activity === 'jump', isHopping: life.kind === 'hop', isAsleep: life.kind === 'asleep', isSafe: isInvited(name),
  isAngry: grudge > 0,
  canReach: (life.kind === 'awake' || life.kind === 'hop') && motion.activity !== 'belly',
});
type Spot = {x: number; y: number; z: number};
/** Лапа ў палёце: рэч зрушыцца, калі лапа да яе дацягнецца. */
type Swing = {paw: Paw; target: Target | null; left: number};
const swings = forEachCat<Swing | null>(() => null);
/** Рэч ці кот, на якіх глядзіць кот, пакуль б'е і пакуль рэч падае. */
const watched = forEachCat<{at: Spot; left: number; isCat: boolean; /** Глядзець зверху, нават калі рэч падляцела. */ isAbove?: boolean} | null>(() => null);
const glances = forEachCat<Look>(() => ({yaw: 0, pitch: 0}));
/** Штуршок камеры ад чужой лапы. */
const jolts = forEachCat(() => 0);
const lastPaw = forEachCat<Paw>(() => 'left');
const WATCH_TIME = 1.5;
const KNOCK = 2.6;

/** Каля морды другога ката, з боку таго, хто б'е. */
const cheekOf = (name: CatName): Spot => {
  const {motion: {position}, height, life} = cats[name];
  const from = cats[other(name)].motion.position;
  const near = 0.17 / (Math.hypot(from.x - position.x, from.z - position.z) || 1);
  return {x: position.x + (from.x - position.x) * near, y: height + (life.kind === 'asleep' ? 0.1 : 0.24), z: position.z + (from.z - position.z) * near};
};
const swing = (name: CatName, paw: Paw, target: Target | null) => {
  const at = target?.kind === 'friend' ? cheekOf(other(name)) : target?.at ?? null;
  models[name].swipe(paw, at);
  swings[name] = {paw, target, left: SWIPE_CONTACT};
  const isCat = target?.kind === 'friend';
  // у бойцы глядзіць у вочы, а не на лапу
  if (at) watched[name] = {at: isCat && cats[other(name)].life.kind !== 'asleep' ? {...at, y: at.y + 0.12} : at, left: WATCH_TIME, isCat, isAbove: target?.kind === 'extra' && target.isLow};
};
/** Лапу выбірае гулец. Калі побач нічога няма, кот махае ў паветры. */
const readPaw = (name: CatName) => {
  const paw = paws[name];
  const {life, motion} = cats[name];
  // соннага ката або таго, хто ідзе спаць, клавіша лапы проста будзіць
  if (paw && (life.kind === 'asleep' || life.kind === 'going')) return true;
  if (!paw || (life.kind !== 'awake' && life.kind !== 'hop') || motion.activity === 'belly') return false;
  if (!swings[name]) swing(name, paw, targets[name][paw]);
  return true;
};
/** Кот выпускае ўсё з зубоў. */
const dropAll = (name: CatName) => {
  mischief.release(name);
  mischief.dropScarf(name);
  soup.release(toPrankster(name));
  newYear.release(name);
};
/** Лапа дацягнулася. */
const land = (name: CatName, {paw, target}: Swing) => {
  if (!target) return;
  const friend = other(name);
  const {position, heading} = cats[name].motion;
  if (target.kind === 'toy' && !target.toy.from) apartment.tree.push(Math.sin(heading) * 0.25, Math.cos(heading) * 0.25);
  const blow = mischief.strike(toPrankster(name), target, paw, cats[friend].life.kind === 'asleep');
  if (blow?.kind === 'pushed') watched[name] = {at: blow.follow, left: WATCH_TIME, isCat: false, isAbove: target.kind === 'extra' && target.isLow};
  if (blow?.kind === 'woke') {
    cats[friend] = rouse(cats[friend], position);
    steering[friend] = {yaw: cats[friend].motion.heading, spin: 0};
    models[friend].meow();
    sounds.meow(friend);
    speak(friend, 'Мяў!');
  }
  if (blow?.kind === 'hit' && canSwat(cats[name], cats[friend])) {
    // ад удару кот выпускае ўсё з зубоў
    dropAll(friend);
    cats[friend] = knock(cats[friend], position, KNOCK);
    jolts[friend] = paw === 'left' ? -1 : 1;
    sounds.slap();
  }
};
const moveSwing = (name: CatName) => {
  const current = swings[name];
  if (!current) return;
  current.left -= STEP;
  if (current.left > 0) return;
  swings[name] = null;
  land(name, current);
};
/** Злы кот, якім не гуляюць, б'ецца сам, лапы па чарзе. */
const readTemper = (name: CatName) => {
  const friend = other(name);
  const input = fightBack(cats[name], cats[friend], obstacles);
  if (!input?.paw || swings[name]) return input;
  lastPaw[name] = lastPaw[name] === 'left' ? 'right' : 'left';
  swing(name, lastPaw[name], {kind: 'friend', at: cheekOf(friend), radius: 0.16, label: ''});
  sounds.hiss();
  speak(name, 'Ш-ш-ш!');
  return input;
};
/** Пасля таго як гірлянда пагасла, камера яшчэ крыху паказвае ёлку. */
const LINGER = 2.2;
const lingers = forEachCat(() => 0);
/** Колькі секунд кот стаіць на хустцы: потым сядае сам. */
const riding = forEachCat(() => 0);
const SETTLE = 0.45;
/** Зубы. true — кот прачнуўся ад клавішы або нешта ўхапіў. */
const readTeeth = (name: CatName) => {
  if (!teeth.has(name)) return false;
  const {kind} = cats[name].life;
  if (kind === 'asleep' || kind === 'going') return true;
  const target = bites[name];
  if (!target) return false;
  mischief.bite(toPrankster(name), target);
  if (target.kind === 'lights') {
    cats[name] = {...cats[name], motion: {...cats[name].motion, activity: 'stand'}};
    watched[name] = null;
    speak(name, 'Хрум-хрум');
  }
  return true;
};
/** Пакуль кот жуе, ён глядзіць на лямпачку; любая іншая клавіша адпускае яе. */
const faceBulb = (name: CatName, isBusy: boolean) => {
  const chew = mischief.chewOf(name);
  // без гульца кот жуе, седзячы на месцы
  if (!chew || (callOf(name).kind === 'prank' && isInvited(name))) return undefined;
  if (isBusy || cats[name].life.kind !== 'awake') {
    mischief.release(name);
    return undefined;
  }
  const {x, z} = cats[name].motion.position;
  steering[name] = followHeading(steering[name], Math.atan2(chew.at.x - x, chew.at.z - z), STEP);
  return steering[name].yaw;
};
/** Спакойна стаіць, сядзіць або ляжыць: такога ката хазяйка гладзіць. */
const isStill = (name: CatName) => {
  const {motion, life, grudge} = cats[name];
  return !placards.isCarried(name) && life.kind === 'awake' && life.fall === null && grudge <= 0 && motion.activity !== 'jump' && speedOf(motion) < 0.05
    && !isSteered(name) && !swings[name] && !mischief.chewOf(name);
};
/** Як часта Цімка мяўкае, калі просіць расчасаць. */
const MEOW_PAUSE = 1.9;
let sinceMeow = 0;
/** Як часта пагладжаны кот кажа «мур». */
const PURR_PAUSE = 5;
let sinceWords = 0;
/** Балкон, кур'ер, вада і рыбкі. */
const stepCuriosities = (pranksters: readonly Prankster[]) => {
  const visitors = pranksters.map((cat): Visitor => ({...cat, isStill: isStill(cat.name) && owner.pet !== cat.name}));
  curiosities.step(STEP, visitors, owner.speed === 0 && owner.place === owner.errand ? owner.place : null, {isDoorHeld: isDoorHeld(owner.walk, owner.position.z), isOwnerBusy: owner.walk.stage !== 'home'});
  sounds.stream(curiosities.isWaterRunning);
  Object.assign(gate, curiosities.isBalconyOpen ? BALCONY_GATE.leaf : CLOSED_GATE);
  Object.assign(courierBody, curiosities.guest ?? {x: 0, z: 90});
};
/** Кот каля міскі, у латку ці на краі ўнітаза стаіць там, дзе яму трэба. */
const stepNeeds = () => {
  for (const name of needs.takeCalls()) cats[name] = goToBed(cats[name], bedsOf(name));
  const done = needs.step(STEP, NAMES.map((name) => {
    const {motion: {position, heading}, height, life, grudge} = cats[name];
    const isLeaving = (life.kind === 'going' || life.kind === 'hop') && isOnItsOwn(cats[name]) && life.bed === BEDS[name].length;
    const isNeeding = callOf(name).kind === 'need';
    return {
      name, position, heading, height, isAwake: !isOnItsOwn(cats[name]), isThere: isAtNeed(name), isComing: isNeeding && isLeaving,
      isBusy: (!isNeeding && (isInvited(name) || isLeaving)) || grudge > 0 || isPetted(name) || mischief.chewOf(name) !== null || (name === 'timka' && (owner.call !== null || owner.visit !== null)),
    };
  }));
  for (const {name, wasAwake, poo} of done) {
    const cat = cats[name];
    if (poo) {
      // зубы вольныя для плаката
      dropAll(name);
      placards.give(name, poo, wasAwake);
    }
    cats[name] = wasAwake ? {...cat, motion: {...cat.motion, activity: 'stand'}, life: {kind: 'awake', idle: 0, fall: null}} : goToBed(cat, bedsOf(name));
  }
  // вечка адчынілася пад катом: ён пераскоквае на край
  for (const name of NAMES) {
    const {life, motion: {position}} = cats[name];
    if (curiosities.isLidOpen && life.kind === 'awake' && curiosities.isPerched(name) && position.x > PERCH.x + 0.06) cats[name] = leap(cats[name], PERCH, PERCH.heading);
  }
};
const DOING: Record<Errand, string> = {work: 'працуе', table: 'накрывае на стол', meal: 'есць', tv: 'глядзіць тэлявізар', door: 'сустракае госця', sink: 'закрывае кран', cook: 'варыць уху', walk: 'збіраецца на шпацыр', chore: 'прыбірае', notes: 'чытае нататкі', free: 'ходзіць па кватэры'};
/** Хатнія справы па першым слове id. */
const CHORES: Record<string, {does: string; says: string}> = {food: {does: 'насыпае корм', says: 'Зараз насыплю корму'}, water: {does: 'мяняе ваду', says: 'Памяняю вадзічку'}, litter: {does: 'чысціць латок', says: 'Пачышчу латок'}, floor: {does: 'выцірае падлогу', says: 'Ой, хто гэта зрабіў?!'}, mess: {does: 'прыбірае за катамі', says: 'Зараз прыбяру'}, door: {does: 'зачыняе балкон', says: 'Холадна ж!'}, open: {does: 'шукае нешта ў шафе', says: 'Што тут у нас?'}, serve: {does: 'корміць катоў', says: ''}};
const choreOf = (id: string) => CHORES[id.split(':')[0]];
const nameDoing = () => (isOut(owner.walk) ? 'на шпацыры' : owner.mess !== null ? (owner.mess < TIDYING.scold ? 'сварыцца за рэчы на стале' : 'збірае рэчы са стала') : owner.walk.stage === 'undress' ? 'вярнулася дадому' : owner.errand === 'chore' && owner.chore ? choreOf(owner.chore.id).does : youtube.isPsychic ? 'глядзіць экстрасэнсаў' : DOING[owner.errand]);
/** Столькі метраў вакол сябе яна прыбірае за адзін раз. */
const SWEEP = 1.1;
const messJob = (at: Point): Job => ({id: `mess:${at.x.toFixed(1)}:${at.z.toFixed(1)}`, at, isCare: false});
const listJobs = (): Job[] => {
  const {litter} = newYear;
  return [...(curiosities.job ? [curiosities.job] : []), ...needs.jobs, ...mischief.messes.map(messJob), ...(litter ? [messJob(litter)] : [])];
};
/** Яна пачала або зрабіла хатнюю справу. */
const followChore = (before: typeof owner) => {
  const {chore, worked, isRaging} = owner;
  if (isRaging && !before.isRaging) speak('owner', 'Ну ўсё! Што вы тут нарабілі?!');
  else if (chore?.isAsked && chore !== before.chore && !isRaging && !isMistress) speak('owner', 'Мой кот, мая купа… Іду!');
  else if (chore && chore !== before.chore && !isRaging && choreOf(chore.id).says) speak('owner', choreOf(chore.id).says);
  else if (before.isRaging && !isRaging && !isOut(owner.walk)) speak('owner', 'Фух, чыста');
  if (!chore || chore !== before.chore || worked < CHORE.done || before.worked >= CHORE.done) return;
  // шафу яна ўжо адчыніла, там сваё
  if (chore.id.startsWith('open')) return;
  if (chore.id === 'serve') return treats.serve();
  if (chore.id === BALCONY_JOB) return curiosities.closeBalcony();
  needs.finish(chore.id);
  if (!chore.id.startsWith('mess')) sounds.hit(chore.id === 'food' ? 'crunch' : chore.id === 'water' ? 'lap' : chore.id.startsWith('litter') ? 'scratch' : 'cloth', 1.5);
  else {
    mischief.clean(chore.at, SWEEP);
    newYear.sweep(chore.at, SWEEP);
  }
  // прыбірае і супакойваецца
  if (isRaging || isMistress) mischief.soothe(3);
};
const wakeAt = (name: CatName) => (cats[name] = {...cats[name], motion: {...cats[name].motion, activity: 'stand'}, life: {kind: 'awake', idle: 0, fall: null}});
/** Кот з плакатам бяжыць да хазяйкі, а яна потым ідзе прыбіраць. */
const stepPlacards = () => {
  const {runs, freed, asked} = placards.step(STEP, NAMES.map((name) => {
    const isCalled = callOf(name).kind === 'placard';
    const {life, motion: {position}} = cats[name];
    const isThere = isCalled && isInvited(name);
    const isComing = isCalled && !isThere && isOnItsOwn(cats[name]) && life.kind !== 'awake' && life.bed === BEDS[name].length;
    return {name, position, isThere, isComing, isResting: isOnItsOwn(cats[name]) && !isThere && !isComing};
  }), {
    mistress: {position: owner.position, heading: owner.heading, canSee: owner.walk.stage === 'home' && !owner.isRaging, chore: owner.errand === 'chore' ? owner.chore?.id ?? null : null},
    isSoiled: needs.isSoiled, solid: obstacles, ground, area: WALK_AREA,
  });
  for (const mess of asked) {
    needs.ask(mess);
    if (isMistress) speak('owner', 'Ой, трэба прыбраць!');
  }
  for (const {name, wasAwake} of freed) {
    if (wasAwake) wakeAt(name);
    else cats[name] = goToBed(cats[name], bedsOf(name));
  }
  for (const name of runs) cats[name] = goToBed(cats[name], bedsOf(name));
};
/** Каты бягуць да талерак, ядуць і зноў вольныя. */
const stepTreats = () => {
  for (const name of treats.takeCalls()) cats[name] = goToBed({...cats[name], grudge: 0}, bedsOf(name));
  // гулец пайшоў, не паставіўшы талерак: яны ўсё роўна стаяць
  if (treats.isOn && !play.isDue('serve')) treats.serve();
  for (const name of treats.step(STEP, NAMES.filter((cat) => callOf(cat).kind === 'treat' && isInvited(cat)))) wakeAt(name);
};
/** Гэтым катом гуляе чалавек, а не праграма. */
const isPlayed = (name: CatName) => !isMistress && (name === mine() || name === party.guest);
/** Кот, які шкодзіць без гульца: на гэтым месцы ён сядзіць, а для праграмы «спіць». */
const rascalAt = (name: CatName, {place, heading}: PrankPlace): Prankster => ({...toPrankster(name), position: place, height: place.y, heading, speed: 0, isFlying: false, isHopping: false, isAsleep: false, canReach: true});
/** Што ён тут дастане лапай. null — ужо нічога. */
const prankPaw = (name: CatName, spot: PrankPlace): {paw: Paw; target: Target} | null => {
  const cat = rascalAt(name, spot);
  const found = mischief.targetsOf(cat, toPrankster(other(name)), [...curiosities.balconyFor(cat), ...newYear.pranksFor(cat).paw]);
  for (const paw of ['right', 'left'] as const) {
    const target = found[paw];
    if (target && target.kind !== 'friend') return {paw, target};
  }
  return null;
};
/** Што ён тут дастане зубамі: страву ці гірлянду. */
const prankBite = (name: CatName, spot: PrankPlace): Bite | null => {
  const cat = rascalAt(name, spot);
  const bite = mischief.biteOf(cat, toPrankster(other(name)), newYear.pranksFor(cat).teeth);
  return bite?.kind === 'extra' || bite?.kind === 'lights' ? bite : null;
};
/** Каты, якімі ніхто не гуляе, самі знаходзяць, дзе нашкодзіць, і зарабляюць ачкі. */
const stepPranks = () => {
  // каты ідуць спаць — шкоды пачакаюць
  const pace = lull.isCalled ? null : !isMistress ? 'rival' : owner.walk.stage === 'home' ? 'calm' : null;
  const {starts, acts: deed, ends} = pranks.step(STEP, NAMES.filter((name) => !isPlayed(name)).map((name) => {
    const {kind} = callOf(name);
    const isAsleep = cats[name].life.kind === 'asleep';
    return {name, isFree: kind === null && (isAsleep || cats[name].life.kind === 'awake') && cats[name].grudge <= 0 && !isPetted(name), isThere: kind === 'prank' && isInvited(name)};
  }), pace);
  if (starts) cats[starts] = goToBed(cats[starts], bedsOf(starts));
  if (ends && cats[ends].life.kind === 'asleep') {
    if (lull.isCalled) cats[ends] = goToBed(cats[ends], BEDS[ends]);
    else wakeAt(ends);
  }
  if (!deed || swings[deed.name]) return;
  const {name, place} = deed;
  if (place.isMouth) {
    const bite = prankBite(name, place);
    if (bite) mischief.bite(rascalAt(name, place), bite);
    return;
  }
  const found = prankPaw(name, place);
  if (found) swing(name, found.paw, found.target);
};
/** Што рабіла хазяйка, якую вядзе гулец. */
const stepPlay = () => {
  youtube.step(STEP, isMistress && owner.place === 'tv' && owner.errand === 'tv' && owner.seat === 1);
  cupboards.step(STEP, owner);
  if (!isMistress) return;
  play.step({
    owner, cats: NAMES.map((name) => ({name, ...cats[name].motion.position, y: cats[name].height})), jobs: listJobs(), summons: curiosities.summons,
    parcel: curiosities.parcel && {at: curiosities.parcel, open: unpack},
    plan: (job) => {
      const stand = job.spot ?? approach(job.at, owner.position, OWNER_RADIUS, solidOf(ground), WALK_AREA);
      return stand && {...job, isCare: true, stand, heading: Math.atan2(job.at.x - stand.x, job.at.z - stand.z)};
    },
  }, ground);
};
/** Вокны нататак і кампутара адкрытыя, пакуль яна каля іх. */
const showDesk = (dt: number) => {
  const isHere = isMistress && owner.place === owner.errand && owner.speed === 0;
  notes.setOpen(isHere && owner.place === 'notes');
  computer.setOpen(isHere && owner.place === 'work' && owner.seat === 1);
  computer.step(dt, desk.on !== null);
};
/** Рыбка трапляе ад ката да хазяйкі, а потым у каструлю. */
const cookOf = (): Cook => ({position: owner.position, canTake: !isOut(owner.walk), isAtStove: owner.place === 'cook' && owner.errand === 'cook'});
const stepSoup = (pranksters: readonly Prankster[]) => {
  soup.step(STEP, pranksters, cookOf(), owner.dish?.stage === 'cook');
  const by = soup.takeGift();
  if (!by) return;
  owner = takeFish(owner);
  mischief.soothe(4);
  speak('owner', by === 'marusia' ? 'Дзякуй, Маруся! Звару ўху' : 'Дзякуй, Цімка! Звару ўху');
};
/** Што яна кажа, калі рэч падае пры ёй. */
const COMPLAINTS: Record<string, string> = {клавіятуру: 'Мая клавіятура!', мышку: 'Гэй, мая мышка!', кубак: 'Мой кубак!', кнігу: 'Мае кнігі!', міску: 'Ой, міска!', талерку: 'Мая талерка!', свечку: 'Свечка!', каўбасу: 'Гэта на салату!', будзільнік: 'Мой будзільнік!'};
const EARSHOT = 4;
const COMPLAINT_PAUSE = 2.5;
let sinceComplaint = COMPLAINT_PAUSE;
/** Рэчы падаюць: яна адгукаецца, калі гэта недалёка. true — упала з яе працоўнага стала. */
const stepFallen = () => {
  sinceComplaint += STEP;
  const fallen = mischief.takeFallen();
  const isNear = NAMES.some((name) => Math.hypot(cats[name].motion.position.x - owner.position.x, cats[name].motion.position.z - owner.position.z) < EARSHOT);
  if (fallen.length && !isOut(owner.walk) && isNear && sinceComplaint > COMPLAINT_PAUSE) {
    sinceComplaint = 0;
    speak('owner', COMPLAINTS[fallen[0].name] ?? 'Гэй!');
  }
  return fallen.some(({isDesk}) => isDesk);
};
/** Хазяйка пайшла або вярнулася: каты даведаюцца пра гэта з яе слоў. */
const greet = (before: typeof owner.walk) => {
  const {walk} = owner;
  if (before.stage === 'home' && walk.stage === 'dress') speak('owner', 'Пайду прагуляюся');
  if (!isOut(before) && isOut(walk)) {
    mischief.leave();
    speak('owner', 'Не сумуйце, каты!');
  }
  if (!isOut(before) || isOut(walk)) return;
  if (mischief.comeHome()) return speak('owner', 'А што тут было?!');
  // дома парадак: яна прынесла цацку
  speak('owner', 'Малайцы! Гэта вам');
  newYear.addToy({x: owner.position.x - 0.1, y: 0.9, z: owner.position.z - 0.3}, {x: -0.5, y: 1.2, z: -0.9});
};
/** Цімка сядзіць на клавіятуры, і клавішы яго не падымаюць. */
const isLocked = (name: CatName) => isGuest(name) && (bedsOf(name)[BEDS[name].length] as Bed).isLocked === true;
const REFUSE_PAUSE = 4;
let sinceRefusal = REFUSE_PAUSE;

/** Каты засынаюць, а хазяйкі няма: хутка пачнецца сон. */
const lull = createLull();
/** Колькі яшчэ секунд пісаць, што было ў сне. */
let memory = {text: '', left: 0};
const sleepButton = document.querySelector<HTMLButtonElement>('#sleep')!;
const canDream = () => owner.walk.stage === 'away' && !dreams.now;
const switchSleep = () => {
  if (dreams.now) return dreams.wake();
  if (!canDream()) return;
  lull.call();
  for (const name of NAMES) if (!isOnItsOwn(cats[name])) cats[name] = goToBed(cats[name], BEDS[name]);
};
sleepButton.addEventListener('click', () => { switchSleep(); sleepButton.blur(); });
const startDream = (name?: DreamName) => {
  lull.reset();
  dragged = null;
  sounds.purr(false);
  sounds.stream(false);
  dreams.start(name);
};
const stepSleep = () => {
  memory.left = Math.max(0, memory.left - STEP);
  if (!canDream()) return lull.reset();
  const asleep = NAMES.filter((name) => cats[name].life.kind === 'asleep' && !isAtNeed(name) && callOf(name).kind !== 'prank');
  // гулец ужо спіць: другі кот таксама ідзе на ложак і сну не перашкаджае
  if (!lull.isCalled && (party.guest ? NAMES : [mine()]).every((name) => asleep.includes(name))) switchSleep();
  if (lull.step(STEP, asleep.length, NAMES.some(isSteered))) startDream();
};
const DREAMT: Record<DreamName, string> = {wawel: 'У сне злоўлена мышак', space: 'У сне злоўлена прышэльцаў', warsaw: 'У сне злоўлена дзікоў'};
/** Адзін крок сну. Кватэра ў гэты час стаіць нерухома. */
const stepDream = () => {
  contest.step(STEP);
  const wishes = forEachCat((name): Wish => ({...readKeys(name), jump: jumps.has(name), paw: paws[name] !== null, hiss: teeth.has(name)}));
  acts.clear();
  jumps.clear();
  teeth.clear();
  for (const name of NAMES) paws[name] = null;
  const result = dreams.step(STEP, wishes);
  if (!result) return;
  memory = {text: `${DREAMT[result.name]}: ${result.caught}. ${contest.endDream(result.tally)}`, left: 14};
  for (const name of NAMES) {
    scene.add(models[name].root);
    models[name].root.rotation.set(0, 0, 0, 'XYZ');
    // прачнуўся там, дзе спаў
    cats[name] = {...cats[name], motion: {...cats[name].motion, activity: 'sit'}, life: {kind: 'awake', idle: 0, fall: null}};
    steering[name] = {yaw: cats[name].motion.heading, spin: 0};
  }
  speak('marusia', 'Ой, гэта быў сон!');
};
const simulate = () => {
  contest.step(STEP);
  sinceRefusal += STEP;
  for (const name of NAMES) {
    const isBusy = isSteered(name) || acts.has(name) || jumps.has(name) || paws[name] !== null;
    if (isBusy && isLocked(name) && sinceRefusal > REFUSE_PAUSE) {
      sinceRefusal = 0;
      speak(name, 'Мне і тут добра');
    }
    const bulb = faceBulb(name, isBusy);
    const paw = readPaw(name) || readTeeth(name);
    if (isBusy) lingers[name] = dizzy[name] = 0;
    dizzy[name] = Math.max(0, dizzy[name] - STEP);
    lingers[name] = Math.max(0, lingers[name] - STEP);
    riding[name] = mischief.isRiding(toPrankster(name)) && !isBusy ? riding[name] + STEP : 0;
    // хто ідзе спаць, той злазіць з хусткі, а не сядае на ёй зноў
    const isSettling = riding[name] > SETTLE && cats[name].life.kind === 'awake' && cats[name].motion.activity === 'stand';
    const steps = readSteps(name);
    const played = {...steps, face: bulb ?? steps.face, act: (acts.has(name) && !paw) || isSettling, jump: jumps.has(name), paw};
    const isPlayed = paw || played.act || played.jump || isSteered(name);
    const input: Input = (isPlayed ? null : readTemper(name)) ?? played;
    // злы кот круціцца сам, і яго камера за ім
    if (input.isInstinct) steering[name] = {yaw: cats[name].motion.heading, spin: 0};
    cats[name] = stepLife(cats[name], input, STEP, {obstacles, area: WALK_AREA, beds: bedsOf(name), fences: needs.fencesFor(name, cats[name].motion.position)}, cats[other(name)]);
    const {position, velocity} = cats[name].motion;
    // пралез пад ёлкай — ёлка хістаецца
    if (cats[name].height < 0.3 && Math.hypot(position.x - TREE.x, position.z - TREE.z) < 0.55) apartment.tree.push(velocity.x * 0.035, velocity.z * 0.035);
    // пабег — зноў глядзіць перад сабой
    const isRunning = readKeys(name).z !== 0 || cats[name].life.kind === 'hop';
    standing[name] = isRunning ? 0 : standing[name] + STEP;
    if (isRunning) watched[name] = null;
    if (isSteered(name) && !dragged) for (const key of ['yaw', 'pitch'] as const) looks[name][key] *= Math.exp(-STEP * 4);
  }
  for (const name of NAMES) {
    moveSwing(name);
    paws[name] = null;
  }
  acts.clear();
  jumps.clear();
  teeth.clear();
  const [marusia, timka] = [toPrankster('marusia'), toPrankster('timka')];
  mischief.step(STEP, [marusia, timka], mouths);
  stepCuriosities([marusia, timka]);
  stepNeeds();
  stepPlacards();
  stepTreats();
  stepPranks();
  stepSoup([marusia, timka]);
  newYear.step(STEP, [marusia, timka], mouths);
  surprises.step(STEP, [marusia, timka], isDay, !isOut(owner.walk));
  const offers = forEachCat((name) => {
    const [fun, basic, festive] = [curiosities.offersOf(name), needs.offersOf(name), newYear.offersOf(name)];
    return {paw: [...fun.paw, ...basic.paw, ...festive.paw, ...surprises.offersOf(name)], teeth: [...soup.teeth(name === 'marusia' ? marusia : timka, cookOf()), ...fun.teeth, ...basic.teeth, ...festive.teeth]};
  });
  apartment.humidifier.setCovered(mischief.isCovered);
  bites.marusia = placards.isCarried('marusia') ? null : mischief.biteOf(marusia, timka, offers.marusia.teeth);
  bites.timka = placards.isCarried('timka') ? null : mischief.biteOf(timka, marusia, offers.timka.teeth);
  targets.marusia = mischief.targetsOf(marusia, timka, offers.marusia.paw);
  targets.timka = mischief.targetsOf(timka, marusia, offers.timka.paw);
  const fixed = obstaclesOf(curiosities.isBalconyOpen, curiosities.isLidOpen);
  const keyboard = mischief.placeOf('клавіятуру');
  const wasNoticed = desk.isNoticed;
  desk = stepDesk(desk, NAMES.map((name) => ({name, ...cats[name].motion.position, y: cats[name].height})), keyboard, owner.place === 'work' && owner.errand === 'work' && owner.seat === 1, STEP);
  if (desk.isNoticed && !wasNoticed) {
    mischief.annoy('keyboard', desk.on);
    speak('owner', 'Ой, ты да мяне?');
  }
  const wasCooking = owner.dish?.stage === 'cook';
  const before = owner;
  const {walk, mess} = owner;
  const hasFallen = stepFallen();
  owner = stepOwner(owner, {jobs: listJobs(), plea: placards.plea, hasFallen, isDeskMessy: mischief.isDeskMessy, door: apartment.doors.entrance.share, isKeyboardTaken: desk.on !== null || !keyboard, cats: NAMES.map((name) => ({name, ...cats[name].motion.position, y: cats[name].height, isStill: isStill(name) && curiosities.pet !== name, isGuest: isGuest(name), isIdle: isOnItsOwn(cats[name])})), anger: mischief.mood.anger, isEvening: !isDay, summons: curiosities.summons, lead: isMistress ? readLead() : undefined, obstacles: fixed, area: WALK_AREA}, STEP);
  if ((mess ?? 0) <= TIDYING.lift && (owner.mess ?? 0) > TIDYING.lift) mischief.tidyDesk();
  if (wasCooking && owner.dish?.stage === 'eat') {
    soups++;
    speak('owner', 'Уха гатовая!');
  }
  greet(walk);
  followChore(before);
  ground = newYear.withOpenBox(fixed);
  stepPlay();
  stepSleep();
  obstacles = ownerObstacles(owner, ground, curiosities.guest, [...curiosities.blocks, ...newYear.blocks]);
  Object.assign(ownerBody, owner.position);
  // Цімка сядзіць побач і мяўкае, пакуль яна не возьме шчотку
  if (owner.waited > 0 && !owner.isBrushing) {
    if (sinceMeow <= 0) {
      models.timka.meow();
      sounds.meow('timka');
      speak('timka', 'Мяў! Мяў!');
    }
    sinceMeow = sinceMeow <= 0 ? MEOW_PAUSE : sinceMeow - STEP;
  } else sinceMeow = 0;
  if (owner.pet) mischief.soothe(STEP);
  const purring = owner.pet ?? curiosities.pet ?? NAMES.find((name) => dizzy[name] > 0) ?? null;
  if (purring) {
    if (sinceWords <= 0) speak(purring, 'Мур-р-р');
    sinceWords = sinceWords <= 0 ? PURR_PAUSE : sinceWords - STEP;
  } else sinceWords = 0;
  sounds.purr(purring !== null);
};

const pipeline = createInkPipeline(renderer, scene);
const resize = () => {
  renderer.setSize(innerWidth, innerHeight, false);
  pipeline.setSize(innerWidth, innerHeight);
  homeCamera.setAspect(innerWidth / innerHeight);
  ownerCamera.setAspect(innerWidth / innerHeight);
  for (const name of NAMES) cameras[name].setAspect(name === party.guest ? party.aspect : innerWidth / innerHeight);
};
const quality = createQuality(devicePixelRatio, (ratio) => {
  renderer.setPixelRatio(ratio);
  resize();
});
addEventListener('resize', quality.reset);
document.addEventListener('visibilitychange', quality.reset);
const fullScreen = () => ({x: 0, y: 0, width: innerWidth, height: innerHeight});

// мыш: агледзецца вакол, не паварочваючы ката; зверху — павярнуць кватэру
let dragged: Hero | null = null;
const turnLook = (name: Hero, x: number, y: number) => {
  Object.assign(looks[name], dragLook(looks[name], x, y));
};
canvas.addEventListener('pointerdown', (event) => {
  if (!event.isPrimary || dreams.now) return;
  canvas.setPointerCapture(event.pointerId);
  dragged = hero();
});
canvas.addEventListener('lostpointercapture', () => (dragged = null));
canvas.addEventListener('pointermove', ({movementX, movementY}) => {
  if (!dragged) return;
  if (view === 'home') return homeCamera.drag(movementX, movementY);
  turnLook(dragged, movementX, movementY);
});
canvas.addEventListener('dblclick', resetLook);
canvas.addEventListener('wheel', (event) => {
  event.preventDefault();
  const factor = Math.exp(event.deltaY * 0.0012);
  if (view === 'home') homeCamera.zoomBy(factor);
  else zoom = Math.min(1.7, Math.max(0.45, zoom * factor));
}, {passive: false});

const head = new Vector3();
/** Колькі секунд кот не бяжыць: павароты не лічацца, імі выбіраюць рэч. */
const standing = forEachCat(() => 0);
const LEAN_AFTER = 0.25;
/** Рэчы ля лап хаваюцца за галавой, таму над імі камера зазірае зверху. */
const isLow = (name: CatName, at: Spot) => at.y < cats[name].height + 0.16;
const isLeaning = (name: CatName) => {
  const seen = watched[name];
  // на другога ката глядзім праз вушы: зверху каты зліваюцца
  if (seen) return seen.isAbove || (!seen.isCat && isLow(name, seen.at));
  const {left, right} = targets[name];
  const bite = bites[name];
  if (bite?.kind === 'extra' && bite.isLow) return standing[name] > LEAN_AFTER;
  return standing[name] > LEAN_AFTER && [left, right].some((target) => target?.kind === 'extra' ? target.isLow === true : target?.kind === 'loose' && isLow(name, target.at));
};
const shotOf = (name: CatName): CatShot => {
  const {life, motion} = cats[name];
  if (isGuest(name)) return 'pet';
  if (life.kind === 'asleep' || motion.activity === 'belly') return 'rest';
  // шкоды зубамі і палёт на хустцы вачыма ката не ўбачыш, таму глядзім збоку і спераду
  if (mischief.chewOf(name) || lingers[name] > 0) return 'chew';
  if (motion.activity === 'sit' && mischief.isRiding(toPrankster(name))) return 'show';
  if (isLeaning(name) && viewFor(name) !== 'behind') return 'paws';
  if (isPetted(name)) return 'pet';
  // плакат за вушамі засланіў бы ўсё
  if (placards.isCarried(name)) return 'behind';
  return viewFor(name) === 'behind' ? 'behind' : 'eyes';
};
/** Куды глядзіць кот: позірк мышшу, позірк на рэч і штуршок ад удару. */
const lookOf = (name: CatName): Look => {
  const [look, glance, jolt] = [looks[name], glances[name], jolts[name]];
  return {yaw: look.yaw + glance.yaw + jolt * 0.3, pitch: look.pitch + glance.pitch + Math.abs(jolt) * 0.16};
};
const aimCamera = (name: CatName, dt: number) => {
  const {root, head: skull} = models[name];
  root.updateWorldMatrix(true, true);
  skull.getWorldPosition(head);
  const {yaw} = steering[name];
  const seen = watched[name];
  if (seen && (seen.left -= dt) <= 0) watched[name] = null;
  const shot = shotOf(name);
  const isAbove = shot === 'paws';
  const invite = isInvited(name) ? bedsOf(name)[BEDS[name].length] as Bed & {view?: Stage} : null;
  const stage = invite ? invite.view : isSteered(name) && !curiosities.isPerched(name) ? null : desk.on === name ? DESK_VIEW : curiosities.viewOf(name) ?? (standing[name] > LEAN_AFTER ? soup.viewOf(toPrankster(name)) : null);
  const goal = !seen || stage ? null : lookAt(isAbove ? cameras[name].camera.position : {x: head.x, y: head.y + 0.1, z: head.z}, yaw, seen.at, isAbove ? pitchOf(shot) : 0);
  // зверху рэч і так у кадры: круціць увесь пакой не трэба
  if (goal && isAbove) goal.yaw *= 0.3;
  glances[name] = easeGlance(glances[name], goal, dt);
  jolts[name] *= Math.exp(-dt * 7);
  cameras[name].aim({root: root.position, head, yaw, look: lookOf(name), zoom, shot, partner: curiosities.pet === name && curiosities.guest ? {...curiosities.guest, heading: Math.PI} : {...owner.position, heading: owner.heading}, stage}, dt);
};

const mouths = forEachCat(() => new Vector3());
const headings = forEachCat((name) => cats[name].motion.heading);
const statuses = forEachCat(() => '');
const poseCat = (name: CatName, dt: number) => {
  const {motion, height, life, grudge} = cats[name];
  const {position, heading, activity} = motion;
  const {root, mouth, setAngry, setPetted, setChew, setClose, setLook, setPose, update} = models[name];
  setClose(view !== 'home' || party.isOpen);
  root.position.set(position.x, height, position.z);
  root.rotation.y = heading;
  // на краі ўнітаза кот збірае лапы разам і глядзіць у ваду
  const isPerched = curiosities.isPerched(name) && activity === 'stand';
  setPose(isPerched ? 'perch' : activity);
  setAngry(grudge > 0);
  setPetted(isPetted(name));
  setChew(mischief.chewOf(name)?.at ?? null);
  const look = lookOf(name);
  setLook(Math.max(-1.1, Math.min(1.1, look.yaw)), Math.max(-0.5, Math.min(0.5, look.pitch + (isPerched ? 0.2 : 0))));
  // на павароце кот пераступае лапамі
  const turning = dt > 0 ? Math.abs(angleTo(headings[name], heading)) / dt : 0;
  headings[name] = heading;
  update(dt, Math.max(speedOf(motion), Math.min(0.4, turning * 0.15)));
  mouth.getWorldPosition(mouths[name]);
  const status = (callOf(name).kind === 'need' ? '' : placards.statusOf(name)) || needs.statusOf(name) || (life.kind === 'asleep' ? `${isGuest(name) ? 'адпачывае' : 'спіць'} ${bedsOf(name)[life.bed]?.name ?? ''}` : '');
  statuses[name] = status;
  hints[name].classList.toggle('busy', status !== '');
  const line = hints[name].querySelector('em')!;
  if (status && line.textContent !== status) line.textContent = status;
};

/** Экран тэлявізара зблізку і з канапы. */
const TV_VIEWS = {eyes: {at: {x: -2.6, y: 1.28, z: 1.5}, angle: -Math.PI / 2, pitch: 0, distance: 1.15}, behind: {at: {x: -2.1, y: 1.16, z: 1.62}, angle: -Math.PI / 2 + 0.12, pitch: 0.1, distance: 1.95}} as const satisfies Record<string, Stage>;
/** Ніжняя шафка пад стальніцай: стоячы паліцы не відаць, таму камера апускаецца збоку. */
const COUNTER_VIEW: Stage = {at: {x: 1.93, y: 0.52, z: 1.19}, angle: Math.PI / 2 - 0.8, pitch: 0.3, distance: 0.5};
/** Куды працягнутая рука каля шафы ці хатняй справы. null — яна нічога такога не робіць. */
const workAt = (): Spot | null => {
  const {errand, place, chore, speed} = owner;
  if (errand !== 'chore' || place !== 'chore' || speed > 0 || !chore) return null;
  return chore.id.startsWith('open:') ? shelfSpot(CUPBOARDS[chore.id.slice(5) as CupboardId]) : chore.id === BALCONY_JOB ? BALCONY_HANDLE : {...chore.at, y: 0.1};
};
const aimOwner = (dt: number) => {
  figure.root.updateWorldMatrix(true, true);
  figure.head.getWorldPosition(head);
  const work = workAt();
  const isOpening = work !== null && owner.chore!.id.startsWith('open:');
  const shown = view === 'behind' && !isOpening ? 'behind' : 'eyes';
  const cupboard = owner.chore?.id === 'open:counter' ? COUNTER_VIEW : null;
  ownerCamera.aim({
    root: figure.root.position, head, yaw: ownerSteering.yaw, look: looks.owner, zoom, view: shown,
    // у шафу глядзім прама на паліцу
    tilt: work && shown === 'eyes' ? Math.atan2(head.y - work.y, Math.hypot(work.x - head.x, work.z - head.z)) : undefined,
    stage: youtube.isOn ? TV_VIEWS[shown] : isOpening ? cupboard : treats.isOn ? feast : null,
  }, dt);
};

for (const name of NAMES) {
  poseCat(name, 0);
  aimCamera(name, 10);
}
/** Далонь ідзе ад галавы да хваста. */
function strokeOf(name: CatName): Stroke {
  const {root, head: skull} = models[name];
  const {heading, position} = cats[name].motion;
  skull.getWorldPosition(head);
  return {from: {x: head.x, y: head.y + 0.075, z: head.z}, to: {x: position.x - Math.sin(heading) * 0.1, y: root.position.y + 0.26, z: position.z - Math.cos(heading) * 0.1}};
}
const poseOwner = (dt: number) => {
  // паварочваючыся, яна пераступае
  const turning = dt > 0 ? Math.abs(angleTo(figure.root.rotation.y, owner.heading)) / dt : 0;
  figure.root.rotation.y = owner.heading;
  figure.root.position.set(owner.position.x, 0, owner.position.z);
  figure.root.visible = owner.walk.stage !== 'away';
  figure.setOutdoor(isDressed(owner.walk));
  figure.setSeat(owner.seat);
  apartment.television.setOn(owner.place === 'tv' && owner.seat === 1);
  apartment.monitor.show(owner.place !== 'work' || owner.seat < 1 ? 'off' : desk.on ? 'cat' : 'work');
  figure.setBrush(owner.isBrushing);
  figure.setFishSoup(owner.dish !== null);
  figure.setPosture(owner.posture);
  figure.setExpression(owner.expression);
  figure.setLook(owner.yaw, owner.pitch);
  if (owner.pet) {
    const {root} = models[owner.pet];
    const {heading, position} = cats[owner.pet].motion;
    if (owner.seat > 0 && owner.place !== 'work') {
      // Маруся ляжыць: рука ходзіць уздоўж яе цела, за сталом левая
      const y = root.position.y + 0.17;
      const along = (reach: number) => ({x: position.x + Math.sin(heading) * reach, y, z: position.z + Math.cos(heading) * reach});
      figure.setPet({from: along(0.08), to: along(-0.1)}, owner.place === 'meal' ? 'L' : 'R');
    } else figure.setPet(strokeOf(owner.pet));
  } else if (owner.mess !== null && owner.mess > TIDYING.scold + 0.3 && owner.mess < TIDYING.lift + 0.4) {
    // нахіляецца да падлогі
    const floor = {x: owner.position.x + Math.sin(owner.heading) * 0.36, y: 0.14, z: owner.position.z + Math.cos(owner.heading) * 0.36};
    figure.setPet({from: floor, to: floor});
  } else if (owner.errand === 'chore' && owner.chore && owner.alert === 0 && owner.worked > 0.2 && owner.worked < CHORE.done + 0.4) {
    // нахіляецца, і рука ходзіць туды-сюды
    const {at, stand} = owner.chore;
    const work = workAt();
    const isOpening = owner.chore.id.startsWith('open:');
    const share = (isOpening ? 0.62 : 0.42) / Math.max(isOpening ? 0.62 : 0.42, Math.hypot(at.x - stand.x, at.z - stand.z));
    const [x, z] = [stand.x + (at.x - stand.x) * share, stand.z + (at.z - stand.z) * share];
    const [dx, dz] = [Math.cos(owner.heading) * 0.09, -Math.sin(owner.heading) * 0.09];
    const y = work && (isOpening || owner.chore.id === BALCONY_JOB) ? work.y + 0.06 : 0.15;
    figure.setPet({from: {x: x - dx, y, z: z - dz}, to: {x: x + dx, y, z: z + dz}});
  } else figure.setPet(null);
  figure.update(dt, Math.max(owner.speed, owner.seat > 0 ? 0 : Math.min(0.35, turning * 0.14)));
};
const palm = new Vector3();
const timer = new Timer();
timer.connect(document);
/** Справы хазяйкі ў тых жа подпісах, што і лапы. */
const signsOf = ({left, right}: typeof play.deeds): Record<Paw, Target | null> => {
  const [first, second] = [right, left].map((deed): Target | null => deed && {kind: 'extra', at: deed.at, radius: deed.radius, label: deed.label, act: () => null});
  return {right: first, left: left === right ? first : second};
};
/** Подпіс каля рэчы для экрана сябра. */
const signOf = (target: Target | Bite | null): Sign | null => target && {kind: target.kind === 'loose' ? 'extra' : target.kind, label: target.label, radius: target.radius, at: {x: target.at.x, y: target.kind === 'loose' ? target.at.y + target.item.body.height / 2 : target.at.y, z: target.at.z}};
/** Экран сябра малюецца на тым жа палатне перад сваім і адразу капіюецца ў відэа. */
const showGuest = (dt: number, name: CatName) => {
  const {camera} = cameras[name];
  pipeline.render([{camera, ...fullScreen()}], innerHeight);
  party.film(canvas);
  const isShow = ['chew', 'show'].includes(shotOf(name));
  const {left, right} = targets[name];
  party.sendFrame({lens: lensOf(camera), signs: isShow ? {left: null, right: null, isShared: false} : {left: signOf(left), right: signOf(right), isShared: left !== null && left === right}, bite: isShow ? null : signOf(bites[name])}, head);
  party.sendTable(dt, makeTable);
};
/** За каго гуляе праграма. */
const autoCats = () => forEachCat((name) => !isPlayed(name));
/** Усе надпісы: для свайго экрана і для сябра. */
const makeTable = (): Table => {
  const {now} = dreams;
  return {
    mischief: {mood: mischief.mood, total: mischief.total, unrolled: mischief.unrolled},
    busy: owner.pet ? (owner.isBrushing ? 'расчэсвае Цімку' : owner.pet === 'timka' ? 'гладзіць Цімку' : 'гладзіць Марусю') : owner.dish?.stage === 'eat' && owner.errand === 'meal' ? 'есць уху' : nameDoing(),
    festive: newYear.done,
    fun: {...curiosities.done, soups, beams: surprises.caught, mice: dreams.done.wawel, dragons: dreams.scares, aliens: dreams.done.space, boars: dreams.done.warsaw},
    news: memory.left > 0 ? memory.text : treats.isOn ? 'Каты бягуць есці' : canDream() ? 'Хазяйкі няма: можна заснуць і сасніць сон' : soup.isCarried ? (isOut(owner.walk) ? 'Хазяйка вернецца і забярэ рыбку' : 'Нясі рыбку хазяйцы') : curiosities.news || newYear.news || surprises.news || (isMistress ? 'У шафах схаваныя пачастункі для катоў' : ''),
    status: statuses,
    contest: contest.view, isAuto: autoCats(),
    dream: now && {name: now.name, title: now.title, prey: now.prey, moves: now.moves, jump: now.jump, mouth: now.mouth, tip: now.tip, caught: now.caught, tally: now.tally, left: now.left}, haze: dreams.haze, night: NIGHT.last,
    sleep: sleepButton.hidden ? '' : sleepButton.textContent,
  };
};
/** Кадр сну: адна камера на абодвух катоў. */
const renderDream = (dt: number) => {
  const {now} = dreams;
  if (!now) return;
  dreams.update(dt);
  const screen = fullScreen();
  models[speaker === 'timka' ? 'timka' : 'marusia'].head.getWorldPosition(head).y += 0.2;
  const setAspect = (aspect: number) => {
    if (now.camera.aspect === aspect) return;
    now.camera.aspect = aspect;
    now.camera.updateProjectionMatrix();
  };
  if (party.isOpen) {
    setAspect(party.aspect);
    pipeline.render([{camera: now.camera, ...screen}], innerHeight, now.scene);
    party.film(canvas);
    party.sendFrame({lens: lensOf(now.camera), signs: {left: null, right: null, isShared: false}, bite: null}, head);
    party.sendTable(dt, makeTable);
  }
  setAspect(innerWidth / innerHeight);
  hud.showSpeech(dt, head, now.camera, screen);
  for (const name of NAMES) {
    hud.showPrompts(name, targets[name], null, screen);
    hud.showBite(name, null, null, screen);
  }
  pipeline.render([{camera: now.camera, ...screen}], innerHeight, now.scene);
};
/** Кнопка сну: у кватэры — заснуць, у сне — прачнуцца. */
const showSleep = () => {
  board.show(dreams.now, dreams.haze, NIGHT.last);
  sleepButton.hidden = !dreams.now && !canDream();
  const label = dreams.now ? 'Прачнуцца (T)' : lull.isCalled ? 'Каты ідуць спаць…' : 'Заснуць і сасніць сон (T)';
  if (sleepButton.textContent !== label) sleepButton.textContent = label;
};
let lag = 0;
let elapsed = 0;
dreams.prepare((dream, camera) => pipeline.render([{camera, ...fullScreen()}], innerHeight, dream));
renderer.setAnimationLoop((now) => {
  timer.update(now);
  // першы кадр можа прыйсці з адмоўнай розніцай часу
  const dt = Math.min(Math.max(timer.getDelta(), 0), 0.1);
  quality.tick(dt);
  elapsed += dt;
  for (lag += dt; lag >= STEP; lag -= STEP) (dreams.now ? stepDream : simulate)();
  showSleep();
  scoreboard.show(contest.view, autoCats());
  if (dreams.now) return renderDream(dt);
  for (const name of NAMES) poseCat(name, dt);
  poseOwner(dt);
  curiosities.update(dt);
  placards.update(dt, mouths, (name) => cats[name].motion.heading);
  soup.update(mouths, figure.palm.localToWorld(palm.set(0.012, -0.13, 0.022)));
  apartment.update(dt, elapsed);
  decor.update(elapsed);
  homeCamera.aim();
  for (const name of NAMES) aimCamera(name, dt);
  aimOwner(dt);
  showDesk(dt);
  const screen = fullScreen();
  const {camera} = view === 'home' ? homeCamera : isMistress ? ownerCamera : cameras[mine()];
  youtube.place(camera, apartment.television.screen);
  // уласную галаву знутры не малюем
  const isInside = camera === ownerCamera.camera && ownerCamera.isEyes;
  figure.head.visible = !isInside;
  const {busy, festive, fun, news} = makeTable();
  hud.showMood(mischief, busy);
  hud.showFestive(festive);
  hud.showFun(fun, news);
  const isCat = speaker === 'marusia' || speaker === 'timka';
  (isCat ? models[speaker as CatName].head : speaker === 'courier' ? curiosities.courierHead : figure.head).getWorldPosition(head).y += 0.2;
  // словы над плакатам, а не на ім
  if (isCat && placards.isCarried(speaker as CatName)) head.y += 0.42;
  // яе ўласныя словы стаяць перад вачыма
  if (isInside && speaker === 'owner') camera.getWorldDirection(head).add(camera.position).y += 0.2;
  if (party.guest) showGuest(dt, party.guest);
  hud.showSpeech(dt, head, camera, screen);
  closeup.update(dt, head, camera);
  for (const name of NAMES) {
    // пакуль кот жуе або ляціць на хустцы, подпісы не засланяюць карцінку
    const isShow = view !== 'home' && ['chew', 'show'].includes(shotOf(name));
    const seer = isMistress || name !== mine() || isShow ? null : camera;
    hud.showPrompts(name, targets[name], seer, screen);
    hud.showBite(name, bites[name], seer, screen);
  }
  if (isMistress) hud.showPrompts('marusia', signsOf(play.deeds), camera, screen);
  pipeline.render([{camera, ...screen}], innerHeight);
});
