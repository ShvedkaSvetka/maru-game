import {PerspectiveCamera, Vector3} from 'three';
import {angleTo} from '../../shared/angle';
import {isInside, pushOut} from '../../shared/collision';
import type {Obstacle, Point} from '../../shared/collision';
import {clearDistance} from './sight';

/** eyes — каля вушэй, paws — над галавой, каб бачыць лапы і рэчы пад імі, behind — ззаду, chew — збоку, каб бачыць морду і лямпачку, show — спераду, каб бачыць усяго ката, pet — збоку і здалёк, каб бачыць ката разам з хазяйкай, rest — перад мордай, калі кот спіць ці ляжыць на спіне. */
export type CatShot = 'eyes' | 'paws' | 'behind' | 'chew' | 'show' | 'pet' | 'rest';
/** lift — вышэй за сярэдзіну галавы, ahead — далей уперад, pitch — нахіл уніз, side — з якога боку ад ката. */
const SHOTS: Record<CatShot, {distance: number; lift: number; ahead: number; pitch: number; side: number}> = {
  eyes: {distance: 0.204, lift: 0.12, ahead: 0, pitch: -0.02, side: 0},
  paws: {distance: 0.66, lift: 0.04, ahead: 0.24, pitch: 1.2, side: 0},
  behind: {distance: 1.05, lift: 0.14, ahead: 0, pitch: 0.36, side: 0},
  chew: {distance: 0.95, lift: 0.05, ahead: 0.1, pitch: 0.16, side: 1.4},
  show: {distance: 1.95, lift: -0.3, ahead: 0, pitch: 0.2, side: Math.PI - 0.5},
  pet: {distance: 1.7, lift: 0.24, ahead: 0, pitch: 0.36, side: Math.PI / 2},
  rest: {distance: 0.85, lift: 0, ahead: 0, pitch: 0.42, side: Math.PI + 0.5},
};
/** Нахіл камеры ў кожным ракурсе: ад яго лічыцца позірк на рэч. */
export const pitchOf = (shot: CatShot) => SHOTS[shot].pitch;
/** Ракурсы, дзе бок выбіраецца паводле месца. */
const FLANKED: readonly CatShot[] = ['chew', 'show', 'pet'];
/** Меншай адлегласці для позірку ззаду не хапае. */
const CRAMPED = 0.55;
/** Наколькі над паверхняй падымаюцца спінка крэсла і рэчы. */
const CLUTTER = 0.4;
const DEGREE = Math.PI / 180;

export type Look = {yaw: number; pitch: number};
/** Загадзя пастаўлены кадр: на што глядзім, у які бок, пад якім нахілам і здалёк. */
export type Stage = {at: Point & {y: number}; angle: number; pitch: number; distance: number};
export type CatPlace = {root: Vector3; head: Vector3; yaw: number; look: Look; zoom: number; shot: CatShot; /** Дзе стаіць той, з кім кот у кадры pet. */ partner?: Point & {heading: number}; /** Кадр сцэны з хазяйкай замест звычайнага ракурсу. */ stage?: Stage | null};

/**
 * Камера аднаго ката. Не праходзіць праз сцены, столь і мэблю, таму хаваць нічога не трэба.
 * canopy — галіны ёлкі: камера ў іх не лезе, але калі пад імі кот, глядзіць на яго звонку.
 */
export const createCatCamera = (obstacles: readonly Obstacle[], ceiling: number, canopy?: Obstacle) => {
  const withCanopy = canopy ? [...obstacles, canopy] : obstacles;
  const camera = new PerspectiveCamera(60, 1, 0.02, 60);
  const shape = {...SHOTS.eyes};
  /** Галава адносна лап: згладжаная, каб крокі не трэслі карцінку. */
  const offset = new Vector3(0, 0.3, 0);
  const away = new Vector3();
  const pivot = new Vector3();
  const wantedOffset = new Vector3();
  let reach = SHOTS.eyes.distance;
  /** Вугал, пад якім ката відаць збоку ці спераду. */
  let flank = 0;
  let last: CatShot = 'eyes';
  /** Апошні кадр сцэны і наколькі камера ў яго перайшла, ад 0 да 1. */
  let staged: Stage | null = null;
  let share = 0;
  const stageAt = new Vector3();

  /** Глядзім з таго боку, дзе больш месца і дзе ката не засланяюць галіны; калі ўсюды аднолькава — з самага выразнага. */
  const pickFlank = (shot: CatShot, root: Vector3, head: Vector3, yaw: number) => {
    const {side, lift, distance} = SHOTS[shot];
    let best = side;
    let score = -Infinity;
    for (const turn of [side, side - 0.35, side - 0.7].flatMap((angle) => [angle, -angle])) {
      const angle = yaw + turn;
      away.set(-Math.sin(angle), 0.18, -Math.cos(angle)).normalize();
      const free = clearDistance(pivot.set(root.x, head.y + lift, root.z), away, distance, obstacles, ceiling);
      // наколькі глыбока ў галіны заходзіць позірк ад камеры да ката
      const depth = canopy?.kind === 'circle' ? Math.max(0, ...[0.35, 0.6, 1].map((t) => canopy.radius + 0.12 - Math.hypot(root.x + away.x * free * t - canopy.x, root.z + away.z * free * t - canopy.z))) : 0;
      const value = free / distance - depth * 4 - Math.abs(Math.abs(turn) - side) * 0.25;
      if (value > score + 0.01) [score, best] = [value, turn];
    }
    return best;
  };

  /** Удваіх у кадры: глядзім упоперак лініі паміж катом і хазяйкай, дзе больш вольнага месца, і лепей спераду, каб быў відаць твар. */
  const pickAcross = (root: Vector3, head: Vector3, yaw: number, partner: Point & {heading: number}) => {
    const {lift, distance, pitch} = SHOTS.pet;
    const toward = Math.atan2(partner.x - root.x, partner.z - root.z);
    let best = SHOTS.pet.side;
    let score = -Infinity;
    for (let i = 0; i < 24; i++) {
      const angle = (i / 24) * Math.PI * 2;
      away.set(-Math.sin(angle) * Math.cos(pitch), Math.sin(pitch), -Math.cos(angle) * Math.cos(pitch));
      const free = clearDistance(pivot.set(root.x, head.y + lift, root.z), away, distance, obstacles, ceiling);
      // спінка крэсла ці рэчы на стале паміж камерай і катом
      const isBlocked = [0.2, 0.4, 0.6, 0.8, 1].some((t) => {
        const at = {x: pivot.x + away.x * free * t, z: pivot.z + away.z * free * t};
        return obstacles.some((o) => o.top !== undefined && root.y < o.top - 0.05 && pivot.y + away.y * free * t < o.top + CLUTTER && pushOut(at, 0.12, o) !== at);
      });
      const value = Math.min(1, free / distance) - Math.abs(Math.cos(angle - toward)) * 0.6 - (isBlocked ? 0.5 : 0) - Math.cos(angle - partner.heading) * 0.4;
      if (value > score + 0.01) [score, best] = [value, Math.atan2(Math.sin(angle - yaw), Math.cos(angle - yaw))];
    }
    return best;
  };

  return {
    camera,
    setAspect: (aspect: number) => {
      camera.aspect = aspect;
      // шырокі погляд і ў вузкай палове экрана, і ў шырокім акне
      const vertical = (2 * Math.atan(Math.tan(43 * DEGREE) / aspect)) / DEGREE;
      camera.fov = Math.min(74, Math.max(62, vertical));
      camera.updateProjectionMatrix();
    },
    aim: ({root, head, yaw, look, zoom, shot, partner, stage}: CatPlace, dt: number) => {
      const ease = 1 - Math.exp(-dt * 5);
      // кот спіной да сцяны: ззаду няма месца, глядзім праз вушы, а не знутры поўсці
      const isCramped = shot === 'behind' && clearDistance(pivot.set(root.x, head.y + SHOTS.behind.lift, root.z), away.set(-Math.sin(yaw), 0.36, -Math.cos(yaw)).normalize(), CRAMPED, obstacles, ceiling) < CRAMPED;
      const goal = SHOTS[isCramped ? 'eyes' : shot];
      if (shot !== last && FLANKED.includes(shot)) flank = shot === 'pet' && partner ? pickAcross(root, head, yaw, partner) : pickFlank(shot, root, head, yaw);
      last = shot;
      for (const key of ['distance', 'lift', 'ahead', 'pitch'] as const) shape[key] += (goal[key] - shape[key]) * ease;
      shape.side += ((FLANKED.includes(shot) ? flank : goal.side) - shape.side) * ease;
      // разам з катом паварочваецца і адступ галавы, таму згладжваем яго ў каардынатах ката
      wantedOffset.copy(head).sub(root).applyAxisAngle(camera.up, -yaw);
      offset.lerp(wantedOffset, 1 - Math.exp(-dt * 8));
      pivot.copy(offset).applyAxisAngle(camera.up, yaw).add(root);
      pivot.y += shape.lift;
      pivot.x += Math.sin(yaw) * shape.ahead;
      pivot.z += Math.cos(yaw) * shape.ahead;
      if (stage) staged = stage;
      share += ((stage ? 1 : 0) - share) * ease;
      let angle = yaw + shape.side;
      let tilt = shape.pitch;
      let far = shape.distance;
      if (staged && share > 0.002) {
        pivot.lerp(stageAt.set(staged.at.x, staged.at.y, staged.at.z), share);
        angle += angleTo(angle, staged.angle) * share;
        tilt += (staged.pitch - tilt) * share;
        far += (staged.distance - far) * share;
      }
      angle += look.yaw;
      const pitch = Math.min(1.35, Math.max(-1.1, tilt + look.pitch));
      away.set(-Math.sin(angle) * Math.cos(pitch), Math.sin(pitch), -Math.cos(angle) * Math.cos(pitch));
      const wanted = far * (shot === 'eyes' || shot === 'paws' ? 1 : zoom);
      const isUnder = canopy !== undefined && isInside(pivot, canopy);
      let free = clearDistance(pivot, away, wanted, isUnder ? obstacles : withCanopy, ceiling);
      const eye = {x: pivot.x + away.x * free, z: pivot.z + away.z * free};
      // выйсці з-пад галін не ўдалося: застаёмся каля самай галавы
      if (isUnder && shot !== 'eyes' && shot !== 'chew' && isInside(eye, canopy)) free = Math.min(free, SHOTS.eyes.distance);
      // да сцяны прысоўваемся адразу, назад — плаўна
      reach = free < reach ? free : reach + (free - reach) * ease;
      camera.position.copy(pivot).addScaledVector(away, reach);
      camera.lookAt(pivot.x - away.x, pivot.y - away.y, pivot.z - away.z);
    },
  };
};
