import {CylinderGeometry, Group, Mesh, SphereGeometry} from 'three';
import type {Point} from '../../shared/collision';
import {toon} from '../art-style';

/** Дзе кот прысядае, калі абодва латкі поўныя. */
export const FLOOR_SPOTS: readonly Point[] = [{x: -0.5, z: 3.6}, {x: 0.1, z: 4.3}, {x: -1.7, z: 1}, {x: -4.3, z: 3.3}, {x: -5.3, z: 2}, {x: -3.5, z: 4.3}, {x: 1, z: 1.5}, {x: 1.2, z: 5.1}];

/** Лужына: некалькі плоскіх кругоў зліваюцца ў адну пляму. */
const createPuddle = () => {
  const object = new Group();
  for (const [x, z, radius] of [[0, 0, 0.078], [0.065, 0.03, 0.052], [-0.056, 0.04, 0.044], [0.016, -0.064, 0.04]]) {
    const drop = new Mesh(new CylinderGeometry(radius, radius * 1.04, 0.004, 28), toon('#f4b942'));
    drop.position.set(x, 0.003, z);
    drop.receiveShadow = true;
    object.add(drop);
  }
  return object;
};
const createPile = () => {
  const object = new Group();
  for (const [x, y, z, size] of [[0, 0.013, 0, 0.026], [0.03, 0.011, 0.018, 0.02], [-0.024, 0.011, 0.02, 0.02], [0.004, 0.034, 0.008, 0.017]]) {
    const bit = new Mesh(new SphereGeometry(size, 12, 9), toon('#7a5638'));
    bit.scale.y = 0.75;
    bit.position.set(x, y, z);
    bit.castShadow = bit.receiveShadow = true;
    object.add(bit);
  }
  return object;
};

/** Што каты зрабілі на падлозе, бо латкі поўныя. */
export const createFloorMess = () => {
  const object = new Group();
  const spots = new Map<number, Group>();
  const clean = (spot: number) => {
    spots.get(spot)?.removeFromParent();
    spots.delete(spot);
  };
  return {
    object,
    get dirty() {
      return [...spots.keys()];
    },
    /** heading — куды глядзіць кот: лужына застаецца пад хвастом. */
    soil: (spot: number, isPoo: boolean, heading: number) => {
      clean(spot);
      const mess = isPoo ? createPile() : createPuddle();
      const {x, z} = FLOOR_SPOTS[spot];
      mess.position.set(x - Math.sin(heading) * 0.13, 0, z - Math.cos(heading) * 0.13);
      spots.set(spot, mess);
      object.add(mess);
    },
    clean,
    clear: () => [...spots.keys()].forEach(clean),
  };
};
