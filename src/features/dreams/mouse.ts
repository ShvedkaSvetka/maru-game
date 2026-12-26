import {ConeGeometry, Group, Mesh, SphereGeometry, TorusGeometry} from 'three';
import {bake, cylinder} from '../apartment';
import {toon} from '../art-style';

const COATS = [{body: '#8f8a99', belly: '#cfc8d2'}, {body: '#b48a63', belly: '#ead3b2'}, {body: '#eee8e4', belly: '#ffffff'}] as const;

/** Мышка з вялікімі вушамі. Твар глядзіць уздоўж z. */
export const createMouse = (id: number) => {
  const coat = COATS[id % COATS.length];
  const object = new Group();
  const body = new Group();
  const ball = (radius: number, color: string, at: readonly [number, number, number], squash: readonly [number, number, number] = [1, 1, 1]) => {
    const mesh = new Mesh(new SphereGeometry(radius, 18, 14), toon(color));
    mesh.position.set(...at);
    mesh.scale.set(...squash);
    mesh.castShadow = true;
    body.add(mesh);
  };
  ball(0.07, coat.body, [0, 0.068, -0.02], [0.86, 0.88, 1.25]);
  ball(0.055, coat.belly, [0, 0.05, -0.01], [0.85, 0.75, 1.25]);
  ball(0.05, coat.body, [0, 0.088, 0.075], [0.92, 0.9, 1.15]);
  ball(0.011, '#e88f9c', [0, 0.086, 0.135]);
  for (const s of [-1, 1]) {
    ball(0.036, coat.body, [s * 0.041, 0.137, 0.048], [1, 1, 0.42]);
    ball(0.026, '#f2a9b2', [s * 0.041, 0.137, 0.056], [1, 1, 0.42]);
    ball(0.0105, '#1d1a1c', [s * 0.028, 0.102, 0.114]);
    ball(0.0035, '#ffffff', [s * 0.03, 0.107, 0.123]);
    ball(0.016, '#f2a9b2', [s * 0.035, 0.012, 0.045], [1, 0.6, 1.5]);
    ball(0.018, '#f2a9b2', [s * 0.043, 0.012, -0.06], [1, 0.6, 1.6]);
  }
  if (id % 4 === 1) {
    // навагодні каўпачок
    const cap = new Mesh(new ConeGeometry(0.03, 0.07, 14), toon('#d8343f'));
    cap.position.set(0, 0.16, 0.06);
    cap.rotation.x = -0.35;
    const fur = new Mesh(new TorusGeometry(0.028, 0.009, 8, 16), toon('#fbf6ee'));
    fur.position.set(0, 0.13, 0.068);
    fur.rotation.x = Math.PI / 2 - 0.35;
    body.add(cap, fur);
    ball(0.011, '#fbf6ee', [0, 0.196, 0.046]);
  }
  bake(body);
  const tail = Array.from({length: 5}, (_, i) => {
    const part = new Group();
    const bone = cylinder(0.0065 - i * 0.0008, 0.0075 - i * 0.0008, 0.042, [0, 0, 0], '#e39aa6');
    bone.rotation.x = -Math.PI / 2;
    bone.position.z = -0.02;
    part.add(bone);
    return part;
  });
  tail.forEach((part, i) => (i ? tail[i - 1].add(part) : body.add(part)));
  tail[0].position.set(0, 0.05, -0.1);
  for (const part of tail.slice(1)) part.position.z = -0.038;
  object.add(body);
  object.scale.setScalar(1.35);
  let phase = id;
  return {
    object,
    /** isDazed — злоўленая: перавярнулася на спінку і дрыгае хвастом. */
    pose: (dt: number, speed: number, isEating: boolean, isDazed: boolean, age: number) => {
      phase += dt * (3 + speed * 16);
      const hop = isDazed ? Math.sin(Math.min(1, age * 3) * Math.PI) * 0.16 : Math.abs(Math.sin(phase)) * Math.min(0.022, speed * 0.014);
      body.position.y = hop + (isDazed ? 0.12 * Math.min(1, age * 4) : 0);
      body.rotation.z = isDazed ? Math.PI * Math.min(1, age * 4) : 0;
      body.rotation.x = isEating ? 0.16 + Math.sin(phase * 5) * 0.06 : -Math.sin(phase * 2) * speed * 0.05;
      tail.forEach((part, i) => {
        part.rotation.y = Math.sin(phase * (isDazed ? 3 : 1) - i * 0.8) * 0.35;
        part.rotation.x = i === 0 ? 0.25 : 0.08;
      });
    },
  };
};
