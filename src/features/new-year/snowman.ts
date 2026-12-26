import {ConeGeometry, Group, Mesh, SphereGeometry, TorusGeometry} from 'three';
import type {Obstacle} from '../../shared/collision';
import {bake, box, cylinder, SNOWMAN} from '../apartment';
import {toon} from '../art-style';
import type {Extra, Prankster} from '../mischief';
import type {Bits} from './bits';
import type {World} from './types';

const SNOW = '#f4f6fb';
const STAGES = [{label: 'збіць морквіну', y: 0.42}, {label: 'збіць галаву', y: 0.4}, {label: 'разваліць снегавіка', y: 0.2}] as const;
const BLOCK: Obstacle = {kind: 'circle', x: SNOWMAN.x, z: SNOWMAN.z, radius: 0.14};
const ball = (radius: number, y: number, squash = 0.92) => {
  const mesh = new Mesh(new SphereGeometry(radius, 26, 18), toon(SNOW));
  mesh.scale.y = squash;
  mesh.position.y = y;
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
};

/** Маленькі снегавік на балконе. Тры ўдары — і ад яго застаецца куча снегу. */
export const createSnowman = ({hit, say}: World, bits: Bits) => {
  const object = new Group();
  const body = new Group();
  body.add(ball(0.145, 0.115), ball(0.105, 0.285));
  for (const y of [0.25, 0.3]) {
    const button = new Mesh(new SphereGeometry(0.01, 8, 6), toon('#33303a'));
    button.position.set(0, y, 0.102);
    body.add(button);
  }
  for (const s of [-1, 1]) {
    const arm = cylinder(0.005, 0.007, 0.17, [0, 0, 0], '#6b4a38');
    arm.position.set(s * 0.15, 0.33, 0.01);
    arm.rotation.z = -s * 1.05;
    body.add(arm);
  }
  const scarf = new Mesh(new TorusGeometry(0.068, 0.018, 10, 24), toon('#c8323e'));
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 0.366;
  const tail = box([0.032, 0.09, 0.014], [0.045, 0.27, 0.088], '#c8323e', 0.006);
  body.add(scarf, tail);
  const head = new Group();
  head.add(ball(0.074, 0, 0.96), cylinder(0.05, 0.056, 0.07, [0, 0.055, 0], '#2f5d57'), cylinder(0.082, 0.082, 0.008, [0, 0.052, 0], '#2f5d57'));
  for (const s of [-1, 1]) {
    const eye = new Mesh(new SphereGeometry(0.0085, 10, 8), toon('#26242c'));
    eye.position.set(s * 0.026, 0.018, 0.067);
    head.add(eye);
  }
  const nose = new Mesh(new ConeGeometry(0.013, 0.075, 12), toon('#ee8434'));
  nose.castShadow = true;
  const heap = new Group();
  for (const [x, y, z, r] of [[0, 0.02, 0, 0.17], [0.11, 0.01, 0.06, 0.09], [-0.1, 0.01, 0.05, 0.1], [0.02, 0.03, -0.09, 0.09]]) {
    const lump = ball(r, y, 0.5);
    lump.position.x = x;
    lump.position.z = z;
    heap.add(lump);
  }
  heap.add(box([0.032, 0.012, 0.16], [0.05, 0.09, 0.06], '#c8323e', 0.004));
  for (const part of [body, head, heap]) bake(part);
  object.add(body, head, nose, heap);
  object.position.set(SNOWMAN.x, 0, SNOWMAN.z);
  // тварам да дзвярэй балкона
  object.rotation.y = -0.85;
  let stage = 0;
  /** Адваленая частка падае: колькі часу яна ў паветры. */
  let falling = 1;
  const pose = () => {
    const t = Math.min(1, falling);
    head.visible = stage < 2 || t < 1;
    body.visible = stage < 3;
    heap.visible = stage >= 3;
    head.position.set(0, 0.425 - (stage === 2 ? t * t * 0.36 : 0), stage === 2 ? t * 0.26 : 0);
    head.rotation.x = stage === 2 ? t * 2.2 : 0;
    if (stage === 0) {
      nose.position.set(0, 0.42, 0.105);
      nose.rotation.set(Math.PI / 2, 0, 0);
    } else {
      const fall = stage === 1 ? t : 1;
      nose.position.set(fall * 0.1, 0.42 - fall * fall * 0.407, 0.105 + fall * 0.15);
      nose.rotation.set(Math.PI / 2 - fall * 6.2832, 0, fall * 1.2);
    }
  };
  pose();
  return {
    object,
    get isGone() {
      return stage >= 3;
    },
    get blocks(): readonly Obstacle[] {
      return stage < 3 ? [BLOCK] : [];
    },
    offers: (cat: Prankster): Extra[] => {
      if (stage >= 3 || cat.position.z > -0.25) return [];
      const {label, y} = STAGES[stage];
      const at = {x: SNOWMAN.x, y, z: SNOWMAN.z};
      return [{at, radius: 0.13, label, act: () => {
        stage++;
        falling = 0;
        bits.burst({x: at.x, y: y + 0.02, z: at.z}, {count: [10, 36, 80][stage - 1], force: 1.5, colors: [SNOW, '#dfe8f6'], life: 7, size: 0.014});
        hit(stage === 1 ? 'thud' : 'whoosh', 1);
        if (stage === 3) say(cat.name, 'Хуткі быў снегавік!');
        pose();
        return at;
      }}];
    },
    step: (dt: number) => {
      if (falling >= 1) return;
      const before = falling;
      falling = Math.min(1, falling + dt * 2.6);
      pose();
      if (before < 1 && falling === 1 && stage === 2) bits.burst({x: SNOWMAN.x - 0.2, y: 0.04, z: SNOWMAN.z + 0.12}, {count: 40, force: 1.1, colors: [SNOW], life: 7, size: 0.013});
    },
    tidy: () => {
      stage = 0;
      falling = 1;
      pose();
    },
  };
};
