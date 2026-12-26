import {CylinderGeometry, Group, Mesh, SphereGeometry, TorusGeometry, Vector3} from 'three';
import type {Object3D} from 'three';
import {bake, box, cylinder} from '../apartment';
import {toon} from '../art-style';
import type {HangingToy} from '../mischief';

const thread = (from: number, to: number) => cylinder(0.0016, 0.0016, to - from, [0, from, 0], '#f3dfb4');
/** Панчоха: халява, пятка і насок. */
const createStocking = (color: string, cuff: string) => {
  const stocking = new Group();
  stocking.add(box([0.075, 0.16, 0.04], [0, -0.05, 0], color, 0.018), box([0.13, 0.065, 0.042], [0.028, -0.1, 0], color, 0.028), box([0.09, 0.045, 0.05], [0, 0.085, 0], cuff, 0.018));
  const heel = new Mesh(new SphereGeometry(0.02, 14, 10), toon(cuff));
  heel.position.set(-0.024, -0.078, 0);
  heel.scale.z = 1.08;
  stocking.add(heel);
  for (const y of [-0.02, 0.04]) stocking.add(box([0.077, 0.012, 0.042], [0, y, 0], cuff, 0.004));
  return stocking;
};
/** Ледзянец-посах у палоску. */
const createCane = () => {
  const cane = new Group();
  for (let i = 0; i < 9; i++) cane.add(cylinder(0.0085, 0.0085, 0.0125, [0.02, -0.075 + i * 0.0125, 0], i % 2 ? '#d8343f' : '#fdf6ee'));
  for (let i = 0; i < 6; i++) {
    const arc = new Mesh(new TorusGeometry(0.02, 0.0085, 10, 6, Math.PI / 6 + 0.02), toon(i % 2 ? '#fdf6ee' : '#d8343f'));
    arc.rotation.z = (i * Math.PI) / 6;
    arc.position.set(0, 0.0375, 0);
    cane.add(arc);
  }
  return cane;
};
/** Папяровая сняжынка. */
const createFlake = (color: string) => {
  const flake = new Group();
  for (let i = 0; i < 6; i++) {
    const arm = new Group();
    arm.add(box([0.009, 0.075, 0.004], [0, 0, 0], color, 0.001));
    for (const s of [-1, 1]) {
      const twig = box([0.007, 0.03, 0.004], [s * 0.011, 0.04, 0], color, 0.001);
      twig.rotation.z = -s * 0.8;
      arm.add(twig);
    }
    arm.rotation.z = (i * Math.PI) / 3;
    flake.add(arm);
  }
  const hub = new Mesh(new CylinderGeometry(0.012, 0.012, 0.005, 6), toon(color));
  hub.rotation.x = Math.PI / 2;
  return flake.add(hub);
};

type Kind = {name: string; radius: number; height: number; sound: 'cloth' | 'clink'; breaks?: HangingToy['breaks']; create: () => Object3D};
const KINDS = {
  stocking: (color: string, cuff: string): Kind => ({name: 'панчоху', radius: 0.075, height: 0.045, sound: 'cloth', create: () => createStocking(color, cuff)}),
  cane: (): Kind => ({name: 'ледзянец', radius: 0.045, height: 0.018, sound: 'clink', breaks: {kind: 'chunk', color: '#e2574f', count: 7, size: 0.009}, create: createCane}),
  flake: (color: string): Kind => ({name: 'папяровую сняжынку', radius: 0.07, height: 0.006, sound: 'cloth', create: () => createFlake(color)}),
};
/** Дзе вісіць: пункт, на якой вышыні канчаецца нітка, паварот і ў які бок ад сцяны ўпрыгожванне адлятае. */
type Hook = {kind: Kind; at: [number, number, number]; top: number; turn: number; away: [number, number]};
const HOOKS: readonly Hook[] = [
  // панчохі на кансолі ў калідоры
  ...([[-1.86, '#c8323e', '#f6f0e8'], [-1.52, '#3d6f66', '#f0d29a'], [-1.18, '#d9b06c', '#a92f3c']] as const).map(([x, color, cuff]): Hook => ({kind: KINDS.stocking(color, cuff), at: [x, 0.58, 4.825], top: 0.9, turn: 0, away: [0, 1]})),
  // ледзянцы на тумбе пад тэлевізарам
  ...[0.72, 1.2, 1.68].map((z): Hook => ({kind: KINDS.cane(), at: [-2.295, 0.36, z], top: 0.45, turn: Math.PI / 2, away: [1, 0]})),
  // папяровыя сняжынкі ў акне спальні
  ...([[-5.02, 0.8, '#ffffff'], [-4.72, 0.68, '#dff0ff'], [-4.42, 0.84, '#ffffff']] as const).map(([x, y, color]): Hook => ({kind: KINDS.flake(color), at: [x, y, 0.06], top: 2.6, turn: 0, away: [0, 1]})),
];

/** Панчохі, ледзянцы і папяровыя сняжынкі: іх зрываюць лапай або ў скачку, як цацкі з ёлкі. */
export const createDecor = () => {
  const object = new Group();
  const swings: {hung: Group; phase: number; push: number}[] = [];
  const toys = HOOKS.map(({kind, at: [x, y, z], top, turn, away: [ax, az]}, i): HangingToy => {
    const hung = new Group();
    // пункт падвесу зверху, каб рэч гушкалася
    const long = Math.min(top - y, 0.5);
    const body = kind.create();
    body.position.y = -long;
    const string = thread(kind.radius * 0.6 - long, top - y - long + 0.001);
    hung.add(body, string);
    hung.position.set(x, y + long, z);
    hung.rotation.y = turn;
    bake(hung);
    object.add(hung);
    swings.push({hung, phase: i * 1.7, push: 0});
    return {
      name: kind.name, kind: 'flat', at: new Vector3(x, y, z), radius: kind.radius, height: kind.height, sound: kind.sound, breaks: kind.breaks, from: {x: x - ax, z: z - az},
      take: () => {
        hung.visible = false;
        const single = new Group();
        const lying = kind.create();
        lying.rotation.x = -Math.PI / 2;
        return single.add(lying);
      },
      hang: () => (hung.visible = true),
    };
  });
  return {
    object,
    toys,
    update: (time: number) => {
      for (const {hung, phase} of swings) hung.rotation.z = Math.sin(time * 1.3 + phase) * 0.035;
    },
  };
};
