import {ConeGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, SphereGeometry} from 'three';
import {bake, box, cylinder, GLOBE, withoutInk} from '../apartment';
import {NO_INK_LAYER, toon} from '../art-style';
import type {Extra} from '../mischief';
import type {World} from './types';

const FLAKES = 90;
const INSIDE = 0.05;

/** Снежны шар: страсеш лапай — ідзе снег і грае мелодыя, кожны раз наступная фраза. */
export const createSnowGlobe = ({hit}: World) => {
  const object = new Group();
  const stand = new Group();
  stand.add(cylinder(0.05, 0.062, 0.034, [0, 0, 0], '#8a4a3a'), cylinder(0.052, 0.052, 0.006, [0, 0.03, 0], '#e0b04e'), cylinder(0.047, 0.047, 0.006, [0, 0.036, 0], '#f6f4f2'), box([0.03, 0.022, 0.026], [-0.013, 0.042, 0], '#c8323e', 0.002));
  const roof = new Mesh(new ConeGeometry(0.026, 0.018, 4), toon('#f6f4f2'));
  roof.rotation.y = Math.PI / 4;
  roof.position.set(-0.013, 0.073, 0);
  stand.add(roof);
  for (const [y, r] of [[0.052, 0.015], [0.064, 0.011], [0.075, 0.007]]) {
    const tier = new Mesh(new ConeGeometry(r, 0.018, 10), toon('#2f6b52'));
    tier.position.set(0.022, y, 0.006);
    stand.add(tier);
  }
  object.add(bake(stand));
  const glass = new Mesh(new SphereGeometry(0.06, 28, 20), new MeshBasicMaterial({color: '#bfe0ff', transparent: true, opacity: 0.2, depthWrite: false}));
  const shine = new Mesh(new SphereGeometry(0.008, 10, 8), new MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: 0.8}));
  glass.position.y = 0.084;
  shine.position.set(0.03, 0.118, 0.032);
  object.add(withoutInk(glass), withoutInk(shine));
  const snow = new InstancedMesh(new SphereGeometry(0.0021, 6, 5), new MeshBasicMaterial({color: '#ffffff'}), FLAKES);
  snow.layers.set(NO_INK_LAYER);
  snow.position.y = 0.084;
  object.add(snow);
  const flakes = Array.from({length: FLAKES}, (_, i) => {
    const reach = Math.sqrt((i + 0.5) / FLAKES) * 0.042;
    return {x: Math.cos(i * 2.4) * reach, y: -0.041, z: Math.sin(i * 2.4) * reach, vx: 0, vy: 0, vz: 0};
  });
  const matrix = new Matrix4();
  const draw = () => {
    flakes.forEach(({x, y, z}, i) => snow.setMatrixAt(i, matrix.makeTranslation(x, y, z)));
    snow.instanceMatrix.needsUpdate = true;
  };
  draw();
  let shaken = Infinity;
  let shakes = 0;
  object.position.set(GLOBE.x, GLOBE.y, GLOBE.z);
  const at = {x: GLOBE.x, y: GLOBE.y + 0.084, z: GLOBE.z};
  return {
    object,
    get shakes() {
      return shakes;
    },
    offers: (): Extra[] => [{at, radius: 0.06, label: 'страсянуць снежны шар', act: () => {
      shaken = 0;
      shakes++;
      for (const flake of flakes) Object.assign(flake, {vx: (Math.random() - 0.5) * 0.35, vy: 0.08 + Math.random() * 0.22, vz: (Math.random() - 0.5) * 0.35});
      hit('jingle', 1);
      return at;
    }}],
    step: (dt: number) => {
      if (shaken > 9) return;
      shaken += dt;
      const drag = Math.exp(-dt * 2.2);
      // снег кружыцца разам з вадой
      const swirl = Math.exp(-shaken * 0.6) * 2.4;
      for (const flake of flakes) {
        flake.vx = flake.vx * drag - flake.z * swirl * dt * 3;
        flake.vz = flake.vz * drag + flake.x * swirl * dt * 3;
        flake.vy = flake.vy * drag - 0.03 * dt;
        flake.x += flake.vx * dt;
        flake.y = Math.max(-0.041, flake.y + flake.vy * dt);
        flake.z += flake.vz * dt;
        const reach = Math.hypot(flake.x, flake.y, flake.z);
        if (reach > INSIDE) for (const key of ['x', 'y', 'z'] as const) flake[key] *= INSIDE / reach;
      }
      object.rotation.z = Math.exp(-shaken * 5) * Math.sin(shaken * 34) * 0.16;
      draw();
    },
    tidy: () => (shakes = 0),
  };
};
