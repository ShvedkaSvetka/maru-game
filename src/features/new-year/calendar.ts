import {ConeGeometry, Group, Mesh, SphereGeometry, TorusGeometry} from 'three';
import {bake, box, cylinder} from '../apartment';
import {toon} from '../art-style';
import type {Extra, Prankster} from '../mischief';
import type {Spot, World} from './types';

const COLUMNS = 3;
const ROWS = 4;
const CELL = 0.088;
/** Каляндар вісіць на сцяне каля кухні, тварам да гасцёўні. */
const AT = {x: 0.598, y: 0.16, z: 3.14} as const;
const COLORS = ['#c8323e', '#3d6f66', '#e0b04e', '#4f7f9a', '#d9793f'];
const TREATS = ['Цукерка!', 'Пячэнька!', 'Сухая рыбка!', 'Сырок!'];

/** Каляндар чакання свята: лапай адчыняюць акенца, а пачастунак адразу ў рот. */
export const createCalendar = ({hit, annoy, say, onEat, random}: World) => {
  const object = new Group();
  const back = new Group();
  const [width, height] = [COLUMNS * CELL + 0.03, ROWS * CELL + 0.04];
  // каардынаты: x — уздоўж сцяны, z — ад сцяны
  back.add(box([width, height, 0.03], [0, 0, 0], '#8a4a3a', 0.006), box([width + 0.05, 0.02, 0.045], [0, height, 0], '#f6f0e8', 0.008));
  for (const s of [-1, 1]) {
    const slope = box([width * 0.62, 0.02, 0.045], [s * width * 0.245, height + 0.055, 0], '#f6f0e8', 0.008);
    slope.rotation.z = -s * 0.5;
    back.add(slope);
  }
  const attic = new Mesh(new ConeGeometry(width * 0.5, 0.09, 4), toon('#8a4a3a'));
  attic.scale.z = 0.09;
  attic.rotation.y = 0;
  attic.position.set(0, height + 0.05, 0);
  back.add(attic);
  const star = new Mesh(new SphereGeometry(0.016, 12, 10), toon('#e8b84c'));
  star.position.set(0, height + 0.12, 0.01);
  back.add(star);
  const doors = Array.from({length: COLUMNS * ROWS}, (_, i) => {
    const [x, y] = [((i % COLUMNS) - (COLUMNS - 1) / 2) * CELL, 0.02 + Math.floor(i / COLUMNS) * CELL];
    back.add(box([CELL - 0.014, CELL - 0.014, 0.004], [x, y + 0.007, 0.015], '#4a2c26', 0.001));
    const hinge = new Group();
    hinge.position.set(x - CELL / 2 + 0.007, y + 0.007, 0.018);
    hinge.add(box([CELL - 0.014, CELL - 0.014, 0.005], [CELL / 2 - 0.007, 0, 0], COLORS[(i * 2 + Math.floor(i / COLUMNS)) % COLORS.length], 0.002));
    const knob = new Mesh(i % 3 ? new SphereGeometry(0.008, 10, 8) : new TorusGeometry(0.009, 0.003, 6, 12), toon('#f6e7c4'));
    knob.position.set(CELL - 0.026, CELL / 2 - 0.007, 0.005);
    hinge.add(knob);
    const treat = i % 2 ? cylinder(0.018, 0.018, 0.01, [x, y + 0.012, 0.02], '#b9743f') : box([0.03, 0.02, 0.012], [x, y + 0.012, 0.02], '#e2573f', 0.005);
    object.add(hinge, treat);
    return {hinge, treat, isOpen: false, swing: 0, at: {x: AT.x - 0.03, y: AT.y + y + CELL / 2, z: AT.z + x}};
  });
  object.add(bake(back));
  object.position.set(AT.x, AT.y, AT.z);
  object.rotation.y = -Math.PI / 2;
  const isShut = ({isOpen}: (typeof doors)[number]) => !isOpen;
  let next = 0;
  /** Наступнае акенца выпадковае, як у сапраўдным календары. */
  const pick = () => {
    const shut = doors.flatMap((door, i) => (isShut(door) ? [i] : []));
    next = shut[Math.floor(random() * shut.length)] ?? -1;
  };
  pick();
  return {
    object,
    total: doors.length,
    get opened() {
      return doors.filter(({isOpen}) => isOpen).length;
    },
    offers: (cat: Prankster): Extra[] => {
      const door = doors[next];
      if (!door) return [];
      return [{at: door.at, radius: CELL / 2, label: 'адчыніць акенца', act: (): Spot => {
        door.isOpen = true;
        door.treat.visible = false;
        pick();
        annoy('sweet', cat.name);
        onEat(cat.name);
        hit('crunch', 1);
        say(cat.name, TREATS[Math.floor(random() * TREATS.length)]);
        return door.at;
      }}];
    },
    step: (dt: number) => {
      for (const door of doors) {
        const goal = door.isOpen ? 1 : 0;
        if (Math.abs(goal - door.swing) < 0.002) continue;
        door.swing += (goal - door.swing) * (1 - Math.exp(-dt * 9));
        door.hinge.rotation.y = -door.swing * 2.1;
      }
    },
    tidy: () => {
      for (const door of doors) {
        door.isOpen = false;
        door.treat.visible = true;
      }
      pick();
    },
  };
};
