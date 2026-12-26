import {PerspectiveCamera, Vector3} from 'three';
import {angleTo} from '../../shared/angle';
import type {Obstacle, Point} from '../../shared/collision';
import {CHAIRS, LAMPS} from '../apartment';
import {clearDistance} from '../cat-view';
import type {Look, Stage} from '../cat-view';

const DEGREE = Math.PI / 180;
/** Вачыма: камера крыху перад тварам. Ззаду: над плячом, трохі ўбок, каб спіна не засланяла справу. */
const EYES = {ahead: 0.1, lift: 0.03, pitch: 0.16} as const;
const BEHIND = {distance: 1.75, lift: 0.12, pitch: 0.42, side: 0.26} as const;
/** Калі ззаду менш месца, глядзім вачыма. */
const CRAMPED = 0.62;

/** Пад люстрай камера апускаецца: да гэтай вышыні і за столькі метраў да яе. */
const LAMP = {under: 1.66, ease: 0.4} as const;
/** Наколькі люстра блізка да лініі ад камеры да галавы, ад 0 да 1. */
const lampShare = (from: Point, to: Point) => Math.max(...LAMPS.map(({x, z, radius}) => {
  const [dx, dz] = [to.x - from.x, to.z - from.z];
  const along = Math.min(1, Math.max(0, ((x - from.x) * dx + (z - from.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.min(1, Math.max(0, 1 - (Math.hypot(from.x + dx * along - x, from.z + dz * along - z) - radius) / LAMP.ease));
}));

const FEAST = {pitches: [0.5, 0.75, 1], distance: 2, /** Каты стаяць з бакоў ад сярэдзіны. */ aside: 0.35} as const;
/** Спінкі крэслаў засланяюць катоў, хоць камера праз іх і пройдзе. */
const CHAIR_BACKS: Obstacle[] = CHAIRS.map(({x, z}) => ({kind: 'circle', x, z, radius: 0.27, top: 0.8}));
/** Адкуль паглядзець, як каты ядуць: збоку ад хазяйкі і адтуль, дзе нішто не засланяе. */
export const pickStage = (at: Point & {y: number}, heading: number, obstacles: readonly Obstacle[], ceiling: number): Stage => {
  const all = [...obstacles, ...CHAIR_BACKS];
  const {pitches, distance, aside} = FEAST;
  const spots = [[0, 0], [aside, 0], [-aside, 0], [0, aside], [0, -aside]].map(([dx, dz]) => ({x: at.x + dx, y: at.y, z: at.z + dz}));
  const [best] = pitches.flatMap((pitch) => Array.from({length: 16}, (_, i) => (i * Math.PI) / 8).map((angle) => {
    const away = {x: -Math.sin(angle) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(angle) * Math.cos(pitch)};
    const [middle, ...sides] = spots.map((spot) => clearDistance(spot, away, distance, all, ceiling));
    return {angle, pitch, score: middle * 2 + sides.reduce((sum, side) => sum + side, 0) / sides.length + Math.abs(Math.sin(angle - heading)) * 0.3 - pitch * 0.4};
  })).sort((a, b) => b.score - a.score);
  return {at, angle: best.angle, pitch: best.pitch, distance};
};

export type OwnerPlace = {/** Дзе яна стаіць. */ root: Vector3; head: Vector3; yaw: number; look: Look; zoom: number; view: 'eyes' | 'behind'; /** Нахіл, каб бачыць рэч ніжэй ці вышэй. */ tilt?: number; stage?: Stage | null};

/** Камера хазяйкі. Праз сцены, столь і мэблю не праходзіць. */
export const createOwnerCamera = (obstacles: readonly Obstacle[], ceiling: number) => {
  const camera = new PerspectiveCamera(62, 1, 0.03, 60);
  const [pivot, away, stageAt, spot] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  /** Галава адносна ног: згладжаная, каб крокі не трэслі карцінку. */
  const offset = new Vector3(0, 1.6, 0);
  const eyes = new Vector3();
  let reach = 0;
  let share = 0;
  let pitch: number = EYES.pitch;
  let back = 0;
  let staged: Stage | null = null;
  let isEyes = true;
  return {
    camera,
    /** Глядзіць вачыма: тады яе галаву не малюем. */
    get isEyes() {
      return isEyes;
    },
    setAspect: (aspect: number) => {
      camera.aspect = aspect;
      camera.fov = Math.min(72, Math.max(58, (2 * Math.atan(Math.tan(41 * DEGREE) / aspect)) / DEGREE));
      camera.updateProjectionMatrix();
    },
    aim: ({root, head, yaw, look, zoom, view, tilt, stage}: OwnerPlace, dt: number) => {
      const ease = 1 - Math.exp(-dt * 5);
      offset.lerp(spot.subVectors(head, root), 1 - Math.exp(-dt * 9));
      eyes.addVectors(root, offset);
      away.set(-Math.sin(yaw), 0.4, -Math.cos(yaw)).normalize();
      const isCramped = clearDistance(spot.set(eyes.x, eyes.y + BEHIND.lift, eyes.z), away, CRAMPED, obstacles, ceiling) < CRAMPED;
      const goal = view === 'behind' && !isCramped ? 1 : 0;
      back += (goal - back) * ease;
      pitch += ((tilt ?? (goal ? BEHIND.pitch : EYES.pitch)) - pitch) * ease;
      if (stage) staged = stage;
      share += ((stage ? 1 : 0) - share) * ease;
      const ahead = EYES.ahead * (1 - back);
      const aside = BEHIND.side * back;
      pivot.set(eyes.x + Math.sin(yaw) * ahead - Math.cos(yaw) * aside, eyes.y + EYES.lift + (BEHIND.lift - EYES.lift) * back, eyes.z + Math.cos(yaw) * ahead + Math.sin(yaw) * aside);
      let [angle, lean, far] = [yaw, pitch, BEHIND.distance * back * zoom];
      if (staged && share > 0.002) {
        pivot.lerp(stageAt.set(staged.at.x, staged.at.y, staged.at.z), share);
        angle += angleTo(angle, staged.angle) * share;
        lean += (staged.pitch - lean) * share;
        far += (staged.distance * zoom - far) * share;
      }
      angle += look.yaw;
      lean = Math.min(1.35, Math.max(-1.1, lean + look.pitch));
      away.set(-Math.sin(angle) * Math.cos(lean), Math.sin(lean), -Math.cos(angle) * Math.cos(lean));
      const free = far > 0.02 ? clearDistance(pivot, away, far, obstacles, ceiling) : 0;
      // да сцяны прысоўваемся адразу, назад — плаўна
      reach = free < reach ? free : reach + (free - reach) * ease;
      isEyes = reach < 0.35 && share < 0.5;
      camera.position.copy(pivot).addScaledVector(away, reach);
      if (camera.position.y > LAMP.under) camera.position.y += (LAMP.under - camera.position.y) * lampShare(camera.position, pivot) * back * (1 - share);
      camera.lookAt(pivot.x - away.x, pivot.y - away.y, pivot.z - away.z);
    },
  };
};
