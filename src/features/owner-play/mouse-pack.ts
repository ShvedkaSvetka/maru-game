import {Group, Mesh, SphereGeometry, TorusGeometry} from 'three';
import {bake} from '../apartment';
import {toon} from '../art-style';

/** Цацачная мышка, якая чакае на паліцы. */
export const createMousePack = () => {
  const mouse = new Group();
  const add = (geometry: SphereGeometry | TorusGeometry, color: string, [x, y, z]: readonly [number, number, number], scale: readonly [number, number, number] = [1, 1, 1]) => {
    const mesh = new Mesh(geometry, toon(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(...scale);
    mouse.add(mesh);
    return mesh;
  };
  add(new SphereGeometry(0.045, 16, 12), '#9aa3b5', [0, 0.032, 0], [1.3, 0.75, 0.8]);
  for (const s of [-1, 1]) add(new SphereGeometry(0.016, 10, 8), '#e7a9a9', [-0.035, 0.06, s * 0.02]);
  add(new SphereGeometry(0.007, 8, 6), '#35284a', [-0.06, 0.034, 0]);
  add(new TorusGeometry(0.03, 0.004, 6, 14, Math.PI), '#e7a9a9', [0.085, 0.02, 0]);
  return bake(mouse);
};
