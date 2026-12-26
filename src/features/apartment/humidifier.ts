import {AdditiveBlending, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, Sprite, SpriteMaterial, TorusGeometry} from 'three';
import {toon} from '../art-style';
import {HUMIDIFIER} from './layout';
import {bake, cylinder, glowing, withoutInk} from './parts';
import {createGlow} from './textures';

const PUFFS = 16;
const LIGHT = '#aebcff';

/** Высокі ўвільгатняльнік са святлом: светлы верх, празрысты ніз з фільтрам. Пара ідзе ўгору, а з-пад хусткі — ва ўсе бакі. */
export const createHumidifier = () => {
  const object = new Group();
  const {top, radius} = HUMIDIFIER;
  const body = new Group();
  body.add(
    cylinder(radius + 0.012, radius + 0.022, 0.045, [0, 0, 0], '#efe9e2'),
    cylinder(radius, radius - 0.018, top - 0.375, [0, 0.33, 0], '#eadfd2'),
    cylinder(radius - 0.03, radius - 0.03, 0.006, [0, top - 0.045, 0], '#4a4650'),
    cylinder(0.105, 0.105, 0.25, [0, 0.06, 0], '#8fa6bf'),
  );
  // рэшатка зверху
  for (const reach of [0.045, 0.085, 0.125]) {
    const ring = new Mesh(new TorusGeometry(reach, 0.004, 6, 28), toon('#d8ccbf'));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = top - 0.034;
    body.add(ring);
  }
  const rim = new Mesh(new TorusGeometry(radius - 0.008, 0.013, 8, 36), toon('#f3ebe1'));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = top - 0.03;
  body.add(rim);
  // рэбры фільтра
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    body.add(cylinder(0.004, 0.004, 0.25, [Math.cos(a) * 0.106, 0.06, Math.sin(a) * 0.106], '#7690ad'));
  }
  const cord = new Mesh(new TorusGeometry(0.2, 0.005, 6, 30, Math.PI * 0.8), toon('#f3ebe1'));
  cord.rotation.x = Math.PI / 2;
  cord.position.set(0.02, 0.006, 0.36);
  body.add(cord);
  object.add(bake(body));

  const glass = new Mesh(new CylinderGeometry(radius - 0.018, radius + 0.008, 0.29, 32, 1, true), new MeshBasicMaterial({color: '#8d96b8', transparent: true, opacity: 0.3, depthWrite: false, side: DoubleSide}));
  glass.position.y = 0.19;
  object.add(withoutInk(glass));
  for (const [y, reach, thick] of [[0.05, radius + 0.008, 0.012], [0.33, radius - 0.012, 0.011]]) {
    const ring = new Mesh(new TorusGeometry(reach, thick, 8, 40), glowing(LIGHT, 1.7));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    object.add(withoutInk(ring));
  }
  // круглы экранчык глядзіць на пакой
  const screen = new Group();
  const face = new Mesh(new CylinderGeometry(0.052, 0.052, 0.012, 28), toon('#1c1c26'));
  face.rotation.x = Math.PI / 2;
  screen.add(face);
  for (const [x, y, w, h] of [[-0.012, 0.004, 0.004, 0.026], [0.012, 0.004, 0.004, 0.026], [0, 0.004, 0.02, 0.004], [-0.02, -0.03, 0.007, 0.007], [0, -0.034, 0.007, 0.007], [0.02, -0.03, 0.007, 0.007]]) {
    const light = new Mesh(new CylinderGeometry(0.5, 0.5, 1, 4), glowing('#9fd0ff', 1.8));
    light.rotation.set(Math.PI / 2, Math.PI / 4, 0);
    light.scale.set(w * 1.41, 0.004, h * 1.41);
    light.position.set(x, y, 0.007);
    screen.add(withoutInk(light));
  }
  screen.position.set(0, 0.51, -(radius - 0.004));
  screen.rotation.y = Math.PI;
  object.add(screen);

  const map = createGlow();
  const halo = new Sprite(new SpriteMaterial({map, color: LIGHT, opacity: 0.35, blending: AdditiveBlending, depthWrite: false}));
  halo.scale.setScalar(0.95);
  halo.position.y = 0.16;
  object.add(withoutInk(halo));
  const puffs = Array.from({length: PUFFS}, () => new Sprite(new SpriteMaterial({map, color: '#e9f1ff', transparent: true, opacity: 0, depthWrite: false})));
  for (const puff of puffs) object.add(withoutInk(puff));
  object.position.set(HUMIDIFIER.x, 0, HUMIDIFIER.z);
  // экранчык да стала, провад да сцяны
  object.rotation.y = -Math.PI / 2;

  let covered = 0;
  let isCovered = false;
  return {
    object,
    setCovered: (next: boolean) => (isCovered = next),
    update: (dt: number, time: number) => {
      covered += ((isCovered ? 1 : 0) - covered) * (1 - Math.exp(-dt * 4));
      puffs.forEach((puff, i) => {
        const t = (time * 0.32 + i / PUFFS) % 1;
        const angle = i * 2.4;
        const out = 0.05 + t * 0.09 + covered * (0.16 + t * 0.3);
        puff.position.set(Math.cos(angle) * out, top + (1 - covered) * t * 0.6 - covered * (0.05 + t * 0.14), Math.sin(angle) * out);
        puff.scale.setScalar(0.09 + t * 0.2);
        puff.material.opacity = Math.sin(t * Math.PI) * 0.17;
      });
    },
  };
};
