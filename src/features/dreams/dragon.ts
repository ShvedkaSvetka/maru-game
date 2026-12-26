import {ConeGeometry, DoubleSide, ExtrudeGeometry, Group, Mesh, Shape, SphereGeometry, TorusGeometry} from 'three';
import type {Texture} from 'three';
import {bake, withoutInk} from '../apartment';
import {toon} from '../art-style';
import {DRAGON} from './court';
import type {Dragon} from './court';
import {createHalo} from './scenery';

const SKIN = {body: '#58a45c', dark: '#3d7f50', belly: '#ecd592', spike: '#ee8a3f', horn: '#f6e8c4', wing: '#e8a04c', claw: '#fbf2dc'} as const;
const TAIL = 8;

/** Кракаўскі цмок: пузаты, з кароткімі крыламі, у бела-чырвоным шаліку. Твар глядзіць уздоўж z. */
export const createDragon = () => {
  const object = new Group();
  const ball = (parent: Group, radius: number, color: string, at: readonly [number, number, number], squash: readonly [number, number, number] = [1, 1, 1]) => {
    const mesh = new Mesh(new SphereGeometry(radius, 26, 18), toon(color));
    mesh.position.set(...at);
    mesh.scale.set(...squash);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const cone = (parent: Group, radius: number, height: number, color: string, at: readonly [number, number, number], turn: readonly [number, number, number]) => {
    const mesh = new Mesh(new ConeGeometry(radius, height, 12), toon(color));
    mesh.position.set(...at);
    mesh.rotation.set(...turn);
    mesh.castShadow = true;
    parent.add(mesh);
  };
  const trunk = new Group();
  const shell = new Group();
  ball(shell, 0.36, SKIN.body, [0, 0.52, -0.04], [0.92, 1.02, 0.95]);
  ball(shell, 0.31, SKIN.belly, [0, 0.5, 0.08], [0.84, 1.02, 0.86]);
  // палоскі на жываце
  for (const y of [0.34, 0.45, 0.56, 0.67]) {
    const stripe = new Mesh(new TorusGeometry(0.235 - Math.abs(y - 0.5) * 0.35, 0.008, 6, 20, 1.5), toon('#d0b26a'));
    stripe.position.set(0, y, 0.108);
    stripe.rotation.set(Math.PI / 2, 0, Math.PI / 2 - 0.75);
    shell.add(stripe);
  }
  ball(shell, 0.21, SKIN.body, [0, 0.83, 0.02], [0.95, 1, 0.95]);
  ball(shell, 0.17, SKIN.body, [0, 0.99, 0.06]);
  for (const [y, z, size] of [[1.02, -0.11, 0.7], [0.86, -0.19, 0.9], [0.7, -0.33, 1], [0.5, -0.38, 1], [0.32, -0.37, 0.9]]) cone(shell, 0.055 * size, 0.15 * size, SKIN.spike, [0, y, z], [-1.25, 0, 0]);
  // шалік: кракаўскія белы і чырвоны
  for (const [y, color] of [[0.89, '#d8343f'], [0.935, '#fbf6ee'], [0.98, '#d8343f']] as const) {
    const loop = new Mesh(new TorusGeometry(0.178, 0.034, 10, 30), toon(color));
    loop.position.set(0, y, 0.05);
    loop.rotation.x = Math.PI / 2 - 0.14;
    loop.castShadow = true;
    shell.add(loop);
  }
  trunk.add(bake(shell));

  const head = new Group();
  head.position.set(0, 1.12, 0.1);
  const skull = new Group();
  ball(skull, 0.2, SKIN.body, [0, 0.06, 0], [1, 0.92, 1]);
  ball(skull, 0.15, SKIN.body, [0, 0.015, 0.19], [1.02, 0.68, 1.12]);
  for (const s of [-1, 1]) {
    ball(skull, 0.036, SKIN.body, [s * 0.06, 0.085, 0.3], [1, 0.85, 1]);
    ball(skull, 0.014, '#27412f', [s * 0.062, 0.095, 0.331]);
    ball(skull, 0.075, SKIN.dark, [s * 0.095, 0.165, 0.08], [1, 0.8, 0.95]);
    cone(skull, 0.036, 0.17, SKIN.horn, [s * 0.1, 0.29, -0.06], [-0.5, 0, -s * 0.28]);
    cone(skull, 0.055, 0.2, SKIN.wing, [s * 0.235, 0.09, -0.06], [-0.5, 0, -s * 1.25]);
    cone(skull, 0.014, 0.04, SKIN.claw, [s * 0.08, -0.075, 0.28], [Math.PI, 0, 0]);
  }
  for (const [y, z, size] of [[0.27, -0.03, 0.8], [0.22, -0.13, 0.95], [0.1, -0.2, 0.9]]) cone(skull, 0.045 * size, 0.13 * size, SKIN.spike, [0, y, z], [-0.5 - (0.27 - y) * 4, 0, 0]);
  const jaw = new Group();
  jaw.position.set(0, -0.055, 0.04);
  ball(jaw, 0.125, SKIN.belly, [0, 0, 0.14], [0.95, 0.34, 1.12]);
  ball(jaw, 0.1, '#b9414e', [0, 0.022, 0.145], [0.85, 0.24, 1.05]);
  head.add(bake(skull), bake(jaw));
  const eyes = [-1, 1].map((s) => {
    const eye = new Group();
    eye.position.set(s * 0.09, 0.15, 0.125);
    ball(eye, 0.062, '#fffdf4', [0, 0, 0], [1, 1.1, 0.7]);
    const pupil = ball(eye, 0.033, '#231f2b', [0, -0.004, 0.032], [0.85, 1.15, 0.5]);
    ball(eye, 0.01, '#ffffff', [0.012, 0.018, 0.05]);
    head.add(eye);
    return {eye, pupil};
  });

  // крыло: тры «пальцы» з перапонкай
  const outline = new Shape();
  outline.moveTo(0, 0);
  outline.quadraticCurveTo(0.1, 0.34, 0.42, 0.44);
  outline.quadraticCurveTo(0.36, 0.28, 0.44, 0.18);
  outline.quadraticCurveTo(0.31, 0.15, 0.3, 0.02);
  outline.quadraticCurveTo(0.19, 0.06, 0.12, -0.1);
  outline.closePath();
  const wings = [-1, 1].map((s) => {
    const wing = new Group();
    const web = new Mesh(new ExtrudeGeometry(outline, {depth: 0.012, bevelEnabled: false}), toon(SKIN.wing).clone());
    web.material.side = DoubleSide;
    web.castShadow = true;
    web.scale.x = s;
    wing.add(web);
    wing.position.set(s * 0.16, 0.74, -0.24);
    trunk.add(wing);
    return {wing, s};
  });
  const arms = [-1, 1].map((s) => {
    const arm = new Group();
    ball(arm, 0.066, SKIN.body, [0, -0.06, 0.02], [0.9, 1.5, 0.95]);
    ball(arm, 0.056, SKIN.body, [0, -0.155, 0.06]);
    for (const k of [-1, 0, 1]) cone(arm, 0.013, 0.045, SKIN.claw, [k * 0.028, -0.175, 0.11], [1.7, 0, 0]);
    arm.position.set(s * 0.3, 0.68, 0.1);
    trunk.add(bake(arm));
    return {arm, s};
  });
  const legs = [-1, 1].map((s) => {
    const leg = new Group();
    ball(leg, 0.15, SKIN.body, [0, -0.02, 0], [0.86, 1.15, 1.1]);
    ball(leg, 0.11, SKIN.dark, [0, -0.2, 0.09], [1, 0.55, 1.55]);
    for (const k of [-1, 0, 1]) cone(leg, 0.022, 0.07, SKIN.claw, [k * 0.055, -0.215, 0.26], [1.5, 0, 0]);
    leg.position.set(s * 0.23, 0.27, -0.02);
    object.add(bake(leg));
    return leg;
  });
  const tail = Array.from({length: TAIL}, (_, i) => {
    const part = new Group();
    const wide = 0.2 * (1 - i / (TAIL + 0.6));
    ball(part, wide, SKIN.body, [0, 0, -0.07], [1, 0.95, 1.25]);
    if (i < TAIL - 1) cone(part, wide * 0.3, wide * 0.8, SKIN.spike, [0, wide * 1.05, -0.08], [-0.5, 0, 0]);
    else cone(part, 0.075, 0.18, SKIN.spike, [0, 0, -0.17], [-Math.PI / 2, 0, 0]);
    return bake(part);
  });
  tail.forEach((part, i) => (i ? tail[i - 1].add(part) : trunk.add(part)));
  tail[0].position.set(0, 0.33, -0.27);
  for (const part of tail.slice(1)) part.position.z = -0.13;
  object.add(trunk, head);
  object.scale.setScalar(1.12);

  let [phase, fear, breath] = [0, 0, 0];
  return {
    object, head,
    pose: (dt: number, {state, speed, time}: Dragon) => {
      const isScared = state === 'shock' || state === 'flee' || state === 'home';
      phase += dt * (2.2 + speed * 5.5);
      fear += ((isScared ? 1 : 0) - fear) * (1 - Math.exp(-dt * 14));
      const isBlowing = state === 'puff' && time >= DRAGON.breath;
      breath += ((state === 'puff' && !isBlowing ? Math.min(1, time / DRAGON.breath) : 0) - breath) * (1 - Math.exp(-dt * 12));
      const stride = Math.min(1, speed);
      legs.forEach((leg, i) => {
        leg.rotation.x = Math.sin(phase + i * Math.PI) * stride * 0.75;
        leg.position.y = 0.27 + Math.max(0, Math.cos(phase + i * Math.PI)) * stride * 0.07;
      });
      const bounce = Math.abs(Math.sin(phase)) * stride * 0.05;
      trunk.position.y = bounce;
      trunk.rotation.set(fear * 0.16 - breath * 0.14 + (isBlowing ? 0.2 : 0), 0, Math.sin(phase) * stride * 0.07);
      trunk.scale.setScalar(1 + breath * 0.07);
      head.position.set(0, 1.12 + bounce + breath * 0.05 - (isBlowing ? 0.08 : 0), 0.1 + (isBlowing ? 0.16 : 0) + fear * 0.1);
      head.rotation.set(-breath * 0.3 + (isBlowing ? 0.22 : 0) - fear * 0.06, fear * Math.sin(phase * 0.7) * 0.5, Math.sin(phase * 0.5) * 0.05);
      jaw.rotation.x = isBlowing ? 0.6 : fear * (0.38 + Math.sin(phase * 3) * 0.12) + breath * 0.12;
      // з перапуду вочы вялікія, а зрэнкі маленькія
      for (const {eye, pupil} of eyes) {
        eye.scale.set(1 + fear * 0.32, (1 + fear * 0.42) * (phase % 9 < 0.3 && fear < 0.5 ? 0.1 : 1), 1);
        pupil.scale.set(0.85 - fear * 0.4, 1.15 - fear * 0.6, 0.5);
      }
      for (const {wing, s} of wings) wing.rotation.set(0, s * (0.55 - fear * 0.35), s * (Math.sin(phase * (fear > 0.5 ? 3.4 : 0.8)) * (0.12 + fear * 0.5) - 0.1));
      for (const {arm, s} of arms) arm.rotation.set(-0.35 - fear * 1.9 + Math.sin(phase + s) * 0.18 * (1 + fear), 0, s * (0.25 + fear * 0.35));
      tail.forEach((part, i) => {
        part.rotation.y = Math.sin(phase * 0.8 - i * 0.55) * (0.13 + stride * 0.07);
        part.rotation.x = i === 0 ? -0.18 : i < 3 ? 0.03 + fear * 0.05 : 0.13 - fear * 0.03;
      });
    },
  };
};

const PUFFS = 34;
/** Гарачы дым з іскрамі: толькі ласкоча нос. */
export const createBreath = (glow: Texture | null) => {
  const puffs = Array.from({length: PUFFS}, (_, i) => {
    const puff = createHalo(glow, ['#ffb04a', '#ff7a3c', '#ffe08a', '#ff9ad5'][i % 4], 0.3, 0);
    puff.visible = false;
    return {puff, age: 9, x: 0, z: 0, spread: 0, lift: 0};
  });
  return {
    object: withoutInk(new Group().add(...puffs.map(({puff}) => puff))),
    blow: ({x, z}: {x: number; z: number}, heading: number) => {
      puffs.forEach((item, i) => {
        const angle = heading + (Math.random() - 0.5) * 0.8;
        const pace = 1.8 + Math.random() * 2.2;
        Object.assign(item, {age: -i * 0.012, x: Math.sin(angle) * pace, z: Math.cos(angle) * pace, lift: 0.1 + Math.random() * 0.5});
        item.puff.position.set(x + Math.sin(heading) * 0.55, 0.98, z + Math.cos(heading) * 0.55);
      });
    },
    update: (dt: number) => {
      for (const item of puffs) {
        item.age += dt;
        const {puff, age} = item;
        puff.visible = age > 0 && age < 0.9;
        if (!puff.visible) continue;
        const slow = Math.exp(-age * 2.4);
        puff.position.x += item.x * slow * dt;
        puff.position.z += item.z * slow * dt;
        puff.position.y += (item.lift * age * 1.6 - 1.15 * slow) * dt;
        puff.scale.setScalar(0.25 + age * 0.95);
        puff.material.opacity = 0.75 * (1 - age / 0.9);
      }
    },
  };
};
