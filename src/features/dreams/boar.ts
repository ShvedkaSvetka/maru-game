import {ConeGeometry, Group, Mesh, SphereGeometry, TorusGeometry} from 'three';
import {bake, box, cylinder} from '../apartment';
import {toon} from '../art-style';
import type {BoarKind} from './hunt';

const COATS = {
  boar: {body: '#5b463d', back: '#3b2d2b', snout: '#8a6a5c', belly: '#75594b', leg: '#352a29'},
  piglet: {body: '#a9774c', back: '#e3bf8c', snout: '#c08d68', belly: '#c79a68', leg: '#5f4234'},
} as const;

/** Дзік ці паласатае парася. Твар глядзіць уздоўж z. */
export const createBoar = (kind: BoarKind, isFestive: boolean) => {
  const coat = COATS[kind];
  const object = new Group();
  const trunk = new Group();
  const blob = (parent: Group, radius: number, color: string, at: readonly [number, number, number], squash: readonly [number, number, number]) => {
    const mesh = new Mesh(new SphereGeometry(radius, 24, 16), toon(color));
    mesh.position.set(...at);
    mesh.scale.set(...squash);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  blob(trunk, 0.2, coat.body, [0, 0.29, -0.05], [0.82, 0.86, 1.35]);
  blob(trunk, 0.17, coat.body, [0, 0.33, 0.12], [0.86, 0.95, 1]);
  blob(trunk, 0.15, coat.belly, [0, 0.215, -0.02], [0.8, 0.6, 1.3]);
  if (kind === 'boar') {
    // шчацінне ўздоўж хрыбта
    for (let i = 0; i < 13; i++) {
      const t = i / 12;
      const bristle = new Mesh(new ConeGeometry(0.03, 0.1 - Math.abs(t - 0.35) * 0.06, 6), toon(coat.back));
      bristle.position.set(0, 0.485 - (t - 0.35) ** 2 * 0.2, 0.2 - t * 0.44);
      bristle.rotation.x = -0.75;
      bristle.castShadow = true;
      trunk.add(bristle);
    }
  } else {
    for (const s of [-1.6, -0.55, 0.55, 1.6]) {
      const stripe = new Mesh(new TorusGeometry(0.262, 0.014, 6, 24, 1.7), toon(coat.back));
      stripe.position.set(Math.sin(s * 0.5) * 0.163, 0.29 + Math.cos(s * 0.5) * 0.172 - 0.257, -0.05);
      stripe.rotation.set(0, Math.PI / 2, 0);
      stripe.rotateZ(Math.PI / 2 - 0.85);
      trunk.add(stripe);
    }
  }
  const tail = new Mesh(new TorusGeometry(0.03, 0.008, 6, 14, 4.6), toon(coat.back));
  tail.position.set(0, 0.33, -0.33);
  trunk.add(tail);
  bake(trunk);

  const head = new Group();
  head.position.set(0, 0.34, 0.23);
  blob(head, 0.125, coat.body, [0, 0, 0.02], [0.92, 0.95, 1.05]);
  const muzzle = cylinder(0.045, 0.085, 0.17, [0, 0, 0], coat.snout);
  muzzle.rotation.x = Math.PI / 2 + 0.16;
  muzzle.position.set(0, -0.035, 0.17);
  const nose = cylinder(0.052, 0.05, 0.022, [0, 0, 0], '#d98f93');
  nose.rotation.x = Math.PI / 2 + 0.16;
  nose.position.set(0, -0.05, 0.262);
  head.add(muzzle, nose);
  for (const s of [-1, 1]) {
    const ear = new Mesh(new ConeGeometry(0.045, 0.11, 10), toon(coat.back));
    ear.scale.z = 0.5;
    ear.position.set(s * 0.085, 0.115, -0.01);
    ear.rotation.set(-0.25, 0, -s * 0.45);
    head.add(ear);
    blob(head, 0.016, '#1d1a1c', [s * 0.066, 0.035, 0.112], [1, 1, 1]);
    blob(head, 0.005, '#ffffff', [s * 0.07, 0.042, 0.124], [1, 1, 1]);
    blob(head, 0.009, '#7a4550', [s * 0.018, -0.052, 0.272], [1, 1, 0.6]);
    if (kind === 'boar') {
      const tusk = new Mesh(new ConeGeometry(0.011, 0.055, 8), toon('#fbf2dc'));
      tusk.position.set(s * 0.056, -0.04, 0.2);
      tusk.rotation.set(-0.35, 0, -s * 0.35);
      head.add(tusk);
    }
  }
  if (isFestive) {
    const cap = new Mesh(new ConeGeometry(0.075, 0.16, 16), toon('#d8343f'));
    cap.position.set(0, 0.18, -0.02);
    cap.rotation.set(-0.3, 0, 0.35);
    const fur = new Mesh(new TorusGeometry(0.07, 0.022, 8, 20), toon('#fbf6ee'));
    fur.rotation.x = Math.PI / 2 - 0.3;
    fur.position.set(0.012, 0.112, 0);
    head.add(cap, fur);
    blob(head, 0.026, '#fbf6ee', [-0.032, 0.262, -0.045], [1, 1, 1]);
  }
  bake(head);

  const legs = [[-0.09, 0.16], [0.09, 0.16], [-0.09, -0.2], [0.09, -0.2]].map(([x, z]) => {
    const leg = new Group();
    leg.position.set(x, 0.2, z);
    leg.add(cylinder(0.04, 0.026, 0.17, [0, -0.17, 0], coat.leg), box([0.05, 0.035, 0.062], [0, -0.2, 0.008], '#221b1c', 0.01));
    object.add(bake(leg));
    return leg;
  });
  object.add(trunk, head);
  object.scale.setScalar(kind === 'boar' ? 1.18 : 0.66);
  let phase = Math.random() * 6;
  return {
    object,
    /** isEating — рыецца носам, isDazed — злоўлены, сядзіць і здзіўляецца. */
    pose: (dt: number, speed: number, isEating: boolean, isDazed: boolean) => {
      phase += dt * (3 + speed * (kind === 'boar' ? 8 : 12));
      const stride = Math.min(0.75, speed * 0.45);
      legs.forEach((leg, i) => (leg.rotation.x = Math.sin(phase + (i === 0 || i === 3 ? 0 : Math.PI)) * stride));
      const bounce = Math.abs(Math.sin(phase)) * stride * 0.05;
      trunk.position.y = bounce;
      trunk.rotation.x = Math.sin(phase * 2) * stride * 0.04;
      head.position.y = 0.34 + bounce - (isEating ? 0.09 : 0);
      head.rotation.x = isEating ? 0.45 + Math.sin(phase * 2.6) * 0.16 : isDazed ? -0.3 : 0.05;
      head.rotation.z = isDazed ? Math.sin(phase * 1.4) * 0.22 : 0;
    },
  };
};
