import {CanvasTexture, Group, Mesh, PlaneGeometry, SRGBColorSpace} from 'three';
import type {Point} from '../../shared/collision';
import {box, cylinder} from '../apartment';
import {toon} from '../art-style';
import {paintSign, YELLOW} from './drawing';

/** Памер шыльды і даўжыня палкі, метры. */
const PLATE = {width: 0.5, height: 0.25, stick: 0.24} as const;

let shared: CanvasTexture | null = null;
const makeTexture = () => {
  const texture = new CanvasTexture(paintSign());
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
};
/** Плакат на палцы. Пачатак каардынат там, дзе палку трымаюць зубы. */
export const createSign = () => {
  const object = new Group();
  object.visible = false;
  /** Нахіл: на бягу шыльда ляжыць над спінай, перад хазяйкай стаіць. */
  const tilt = new Group();
  object.add(tilt);
  let isBuilt = false;
  // малюнак патрэбны толькі ў гульні, у тэстах палатна няма
  const build = () => {
    isBuilt = true;
    shared ??= makeTexture();
    const {width, height, stick} = PLATE;
    tilt.add(cylinder(0.008, 0.008, stick + 0.1, [0, -0.06, 0], '#c89a5e'), box([width, height, 0.012], [0, stick, 0], YELLOW, 0.004));
    for (const side of [1, -1]) {
      const face = new Mesh(new PlaneGeometry(width, height), toon('#ffffff', {map: shared}));
      face.position.set(0, stick + height / 2, side * 0.0075);
      face.rotation.y = side > 0 ? 0 : Math.PI;
      tilt.add(face);
    }
  };
  let raised = 0;
  let size = 0;
  let time = 0;
  return {
    object,
    update: (dt: number, isVisible: boolean, isShown: boolean, mouth: Point & {y: number}, heading: number) => {
      time += dt;
      size += ((isVisible ? 1 : 0) - size) * (1 - Math.exp(-dt * 12));
      object.visible = size > 0.03;
      if (!object.visible) {
        raised = 0;
        return;
      }
      if (!isBuilt) build();
      raised += ((isShown ? 1 : 0) - raised) * (1 - Math.exp(-dt * 7));
      object.scale.setScalar(size);
      object.position.set(mouth.x, mouth.y, mouth.z);
      object.rotation.y = heading;
      // памахвае, каб яна заўважыла
      tilt.rotation.set(-0.95 * (1 - raised), 0, Math.sin(time * 7) * 0.09 * raised);
      tilt.position.set(0, 0.02 + Math.abs(Math.sin(time * 7)) * 0.02 * raised, 0.015);
    },
  };
};
