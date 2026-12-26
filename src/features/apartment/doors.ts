import {CylinderGeometry, Group, Mesh, PlaneGeometry, TorusGeometry} from 'three';
import {toon} from '../art-style';
import {TOILET_BOWL} from './layout';
import {bake, box, cylinder, slab, withoutInk} from './parts';
import {DOOR_HEIGHT, HEIGHT, OPENINGS} from './plan';

const WHITE = '#f1ebe3';
const BLACK = '#26252b';

export type Hinge = {object: Group; setOpen: (isOpen: boolean) => void; /** 0 — зачынена, 1 — адчынена. */ readonly share: number; update: (dt: number) => void};
/** Палатно на завесах: плаўна паварочваецца паміж дзвюма позамі. */
export const createHinge = (leaf: Group, [x, y, z]: readonly [number, number, number], axis: 'y' | 'z', angle: number, speed: number): Hinge => {
  const object = new Group();
  object.position.set(x, y, z);
  object.add(leaf);
  let goal = 0;
  let share = 0;
  return {
    object,
    setOpen: (isOpen) => (goal = isOpen ? 1 : 0),
    get share() {
      return share;
    },
    update: (dt) => {
      share += Math.sign(goal - share) * Math.min(Math.abs(goal - share), dt * speed);
      object.rotation[axis] = angle * share * share * (3 - 2 * share);
    },
  };
};

/** Балконныя дзверы на кухні адчыняюцца ў пакой, да шафы з духоўкай. */
export const createBalconyDoor = () => {
  const {minX, maxX} = OPENINGS.kitchenBalcony.rect;
  const [left, right] = [minX + 0.08, maxX - 0.08];
  const width = right - left;
  const [low, high] = [0.066, 2.015];
  const leaf = new Group();
  const bar = (w: number, h: number, x: number, y: number) => box([w, h, 0.07], [x, y, 0], WHITE, 0.01);
  leaf.add(bar(0.08, high - low, -0.04, low), bar(0.08, high - low, 0.04 - width, low), bar(width, 0.1, -width / 2, low), bar(width, 0.08, -width / 2, high - 0.08));
  for (const s of [-1, 1]) leaf.add(box([0.02, 0.13, 0.03], [0.04 - width, 1.02, s * 0.05], '#d9d4cc'));
  bake(leaf);
  const pane = new Mesh(new PlaneGeometry(width - 0.12, high - low - 0.14), toon('#a9b8ff', {transparent: true, opacity: 0.09, depthWrite: false, side: 2}));
  pane.position.set(-width / 2, (low + high) / 2, 0);
  leaf.add(withoutInk(pane));
  return createHinge(leaf, [right, 0, -0.2], 'y', 1.4, 1.1);
};

/** Уваходныя дзверы з вянком адчыняюцца на лесвічную пляцоўку. Пляцоўка бачная, толькі пакуль яны адчыненыя. */
export const createEntranceDoor = () => {
  const {minX, maxX, minZ, maxZ} = OPENINGS.entrance.rect;
  const width = maxX - minX - 0.04;
  const leaf = new Group();
  leaf.add(box([width, DOOR_HEIGHT, 0.06], [-width / 2, 0, 0], '#e4dbcf', 0.006), box([0.12, 0.02, 0.03], [0.11 - width, 1, -0.06], BLACK), box([0.035, 0.16, 0.02], [0.06 - width, 0.93, -0.04], BLACK));
  // вянок з бантам
  const wreath = new Group();
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const twig = new Mesh(new TorusGeometry(0.05, 0.028, 6, 10), toon(['#2f6b52', '#3a7d5c', '#285a4a'][i % 3]));
    twig.position.set(Math.cos(a) * 0.16, Math.sin(a) * 0.16, 0);
    twig.rotation.set(0.5, a, a);
    wreath.add(twig);
    if (i % 3 === 0) wreath.add(cylinder(0.018, 0.018, 0.03, [Math.cos(a) * 0.17, Math.sin(a) * 0.17 - 0.015, -0.05], '#c8323e'));
  }
  wreath.add(box([0.16, 0.07, 0.03], [0, -0.21, -0.05], '#c8323e', 0.02), box([0.05, 0.08, 0.04], [0, -0.215, -0.055], '#a92f3c', 0.02));
  wreath.position.set(-width / 2, 1.5, -0.06);
  leaf.add(wreath);
  const hinge = createHinge(bake(leaf), [maxX - 0.02, 0, minZ + 0.03], 'y', 1.5, 1.4);

  const landing = new Group();
  const [far, near] = [maxZ + 1.7, maxZ];
  const wall = '#c9c3b6';
  landing.add(
    slab({minX: -1.4, maxX: 1.4, minZ: near, maxZ: far}, -0.1, -0.004, '#8f8b93'), slab({minX: -1.4, maxX: 1.4, minZ: far, maxZ: far + 0.1}, 0, HEIGHT, wall),
    slab({minX: -1.5, maxX: -1.4, minZ: near, maxZ: far}, 0, HEIGHT, wall), slab({minX: 1.4, maxX: 1.5, minZ: near, maxZ: far}, 0, HEIGHT, wall),
    slab({minX: -1.4, maxX: 1.4, minZ: far - 0.02, maxZ: far}, 0, 1.2, '#7f9a94'), box([2.8, 0.03, 0.03], [0, 1.2, far - 0.03], '#5f7772'),
  );
  bake(landing);
  landing.visible = false;
  const object = new Group();
  object.add(hinge.object, landing);
  return {
    ...hinge, object,
    get share() {
      return hinge.share;
    },
    update: (dt: number) => {
      hinge.update(dt);
      landing.visible = hinge.share > 0;
    },
  };
};

/** Вечка ўнітаза: адкрываецца да сценкі. */
export const createToiletLid = () => {
  const {x, z, long, wide, rim} = TOILET_BOWL;
  const lid = new Group();
  const disc = new Mesh(new CylinderGeometry(wide, wide - 0.004, 0.016, 40), toon('#fbf8f3'));
  disc.castShadow = disc.receiveShadow = true;
  disc.scale.x = long / wide;
  disc.position.set(-long, 0.008, 0);
  lid.add(disc);
  return createHinge(lid, [x + long, rim + 0.014, z], 'z', -1.6, 2.6);
};
