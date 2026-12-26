import {Color, ConeGeometry, CylinderGeometry, DirectionalLight, DoubleSide, Group, HemisphereLight, Mesh, MeshBasicMaterial, PerspectiveCamera, RingGeometry, Scene, SphereGeometry, TorusGeometry} from 'three';
import type {Object3D, Texture} from 'three';
import {bake, withoutInk} from '../apartment';
import {NO_INK_LAYER, toon} from '../art-style';
import type {CatModel, CatName} from '../art-style';
import {createFlight, nearestAlien, PAW, stepFlight} from './flight';
import type {Alien, Species} from './flight';
import {createHalo, createMark, createSky, createSparks, createSpecks} from './scenery';
import {NAMES, perCat} from './types';
import type {Dream} from './dream';

const COLORS: Record<Species, {skin: string; belly: string; saucer: string}> = {
  green: {skin: '#8fe06a', belly: '#d9f7b0', saucer: '#c9d3ea'}, violet: {skin: '#a98bf0', belly: '#e0d2ff', saucer: '#f0c9a0'}, pink: {skin: '#ff94c2', belly: '#ffd9e8', saucer: '#9fe0dc'},
};
const ball = (radius: number, color: string, [x, y, z]: readonly [number, number, number], squash: readonly [number, number, number] = [1, 1, 1]) => {
  const mesh = new Mesh(new SphereGeometry(radius, 22, 16), toon(color));
  mesh.position.set(x, y, z);
  mesh.scale.set(...squash);
  return mesh;
};
const createAlien = (species: Species) => {
  const {skin, belly, saucer: metal} = COLORS[species];
  const body = new Group();
  body.add(ball(0.15, skin, [0, 0.04, 0], [1, 1.08, 0.94]), ball(0.1, belly, [0, -0.02, 0.066], [0.95, 1, 0.8]));
  // адно, два ці тры вокі
  const eyes = species === 'green' ? [[0, 0.09, 0.075]] : species === 'violet' ? [[-0.08, 0.08, 0.055], [0, 0.125, 0.06], [0.08, 0.08, 0.055]] : [[-0.056, 0.09, 0.065], [0.056, 0.09, 0.065]];
  for (const [x, y, z] of eyes) body.add(ball(eyes.length === 3 ? 0.036 : eyes.length === 2 ? 0.048 : 0.072, '#ffffff', [x, y, z + 0.03]), ball(eyes.length === 1 ? 0.036 : 0.024, '#2a2036', [x, y, z + (eyes.length === 1 ? 0.075 : 0.062)]));
  for (const s of species === 'violet' ? [0] : [-1, 1]) {
    const stalk = new Mesh(new CylinderGeometry(0.007, 0.009, 0.11, 8), toon(skin));
    stalk.position.set(s * 0.065, 0.235, 0);
    stalk.rotation.z = -s * 0.4;
    body.add(stalk, ball(0.021, belly, [s * 0.09, 0.29, 0]));
  }
  for (const s of [-1, 1]) body.add(ball(0.036, skin, [s * 0.155, -0.02, 0.04], [0.8, 1.4, 0.8]), ball(0.042, skin, [s * 0.06, -0.12, 0.02], [1, 0.8, 1.2]));
  const mouth = new Mesh(new TorusGeometry(0.03, 0.0065, 6, 14, Math.PI), toon('#5a2f4a'));
  mouth.rotation.z = Math.PI;
  mouth.position.set(0, 0.012, 0.146);
  body.add(mouth);
  bake(body);

  const saucer = new Group();
  const hull = new Mesh(new SphereGeometry(0.33, 30, 14), toon(metal));
  hull.scale.set(1, 0.24, 1);
  const rim = new Mesh(new TorusGeometry(0.31, 0.026, 10, 36), toon('#6f7ba0'));
  rim.rotation.x = Math.PI / 2;
  const foot = new Mesh(new CylinderGeometry(0.17, 0.1, 0.05, 24), toon('#6f7ba0'));
  foot.position.y = -0.09;
  const shell = bake(new Group().add(hull, rim, foot));
  shell.position.y = -0.1;
  const dome = withoutInk(new Mesh(new SphereGeometry(0.225, 26, 14, 0, Math.PI * 2, 0, Math.PI / 2), new MeshBasicMaterial({color: '#bfe8ff', transparent: true, opacity: 0.2, depthWrite: false})));
  dome.position.y = -0.06;
  dome.scale.y = 1.5;
  const lights = new Group();
  for (let i = 0; i < 8; i++) {
    const lamp = new Mesh(new SphereGeometry(0.02, 10, 8), new MeshBasicMaterial({color: new Color(['#ffd86a', '#ff8fb8'][i % 2]).multiplyScalar(1.7)}));
    lamp.position.set(Math.cos((i / 8) * Math.PI * 2) * 0.32, -0.1, Math.sin((i / 8) * Math.PI * 2) * 0.32);
    lights.add(lamp);
  }
  saucer.add(shell, dome, withoutInk(lights));
  const bubble = withoutInk(new Mesh(new SphereGeometry(0.3, 26, 18), new MeshBasicMaterial({color: '#d8f4ff', transparent: true, opacity: 0.24, depthWrite: false})));
  const object = new Group();
  object.add(body, saucer, bubble);
  return {object, body, saucer, lights, bubble};
};

/** Планета-клубок: ніткі кладуцца ў розныя бакі. */
const createYarn = () => {
  const yarn = new Group();
  yarn.add(new Mesh(new SphereGeometry(1, 40, 28), toon('#d8505f')));
  for (let i = 0; i < 30; i++) {
    const thread = new Mesh(new TorusGeometry(1 - 0.0006 * i, 0.035, 8, 60), toon(i % 3 ? '#e8707a' : '#c23d50'));
    const pack = Math.floor(i / 10);
    thread.rotation.set(pack * 1.05 + (i % 10) * 0.085 - 0.4, pack * 0.9 + (i % 10) * 0.05, pack * 0.7);
    yarn.add(thread);
  }
  const tail = new Mesh(new TorusGeometry(0.75, 0.035, 8, 40, 2.2), toon('#e8707a'));
  tail.position.set(0.9, -1.1, 0);
  tail.rotation.set(0.6, 0.4, 1.6);
  return bake(yarn.add(tail));
};
/** Сырны месяц. */
const createCheese = () => {
  const moon = new Group();
  moon.add(new Mesh(new SphereGeometry(1, 40, 28), toon('#f6cf6b')));
  for (const [a, b, r] of [[0.5, 0.4, 0.24], [1.3, 0.1, 0.17], [0.9, -0.5, 0.2], [0.1, -0.2, 0.14], [1.7, 0.6, 0.13], [0.2, 0.9, 0.16], [1.4, -0.9, 0.12]]) {
    const hole = new Mesh(new SphereGeometry(r, 20, 14), toon('#d99f3c'));
    hole.position.set(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)).multiplyScalar(0.985);
    hole.lookAt(0, 0, 0);
    hole.scale.z = 0.22;
    moon.add(hole);
  }
  return bake(moon);
};
/** Сатурн з кольцамі. */
const createSaturn = () => {
  const saturn = new Group();
  const colors = ['#e6b27a', '#f2cf9b', '#d99a68', '#f4d9ad', '#c98a5e'];
  const globe = new Group();
  colors.forEach((color, i) => {
    const from = (i / colors.length) * Math.PI;
    globe.add(new Mesh(new SphereGeometry(1, 44, 8, 0, Math.PI * 2, from, Math.PI / colors.length + 0.01), toon(color)));
  });
  for (const [inner, outer, color] of [[1.35, 1.68, '#f3d7b0'], [1.74, 2.05, '#b98ad0']] as const) {
    const ring = new Mesh(new RingGeometry(inner, outer, 80), toon(color, {side: DoubleSide}));
    ring.rotation.x = Math.PI / 2;
    saturn.add(ring);
  }
  saturn.add(bake(globe));
  saturn.rotation.set(0.42, 0, 0.32);
  return saturn;
};
/** Рыбка-камета з хвастом з іскраў. */
const createFishComet = (glow: Texture | null) => {
  const comet = new Group();
  const fish = new Group();
  const tail = new Mesh(new ConeGeometry(0.17, 0.26, 4), toon('#ff9a52'));
  tail.rotation.z = -Math.PI / 2;
  tail.scale.z = 0.3;
  tail.position.x = -0.42;
  fish.add(ball(0.3, '#ffb35c', [0, 0, 0], [1.15, 0.72, 0.5]), tail, ball(0.04, '#2a2036', [0.2, 0.05, 0.12]));
  comet.add(bake(fish));
  for (let i = 0; i < 6; i++) {
    const halo = createHalo(glow, ['#ffd08a', '#ff9ad5'][i % 2], 1.1 - i * 0.13, 0.42 - i * 0.05);
    halo.position.x = -0.5 - i * 0.36;
    comet.add(halo);
  }
  return comet;
};

/** Сон пра космас: каты ў шкляных шлемах лётаюць сярод зорак і ловяць прышэльцаў. */
export const createSpace = (glow: Texture | null, models: Record<CatName, CatModel>): Dream => {
  const scene = new Scene();
  const camera = new PerspectiveCamera(42, 1, 0.1, 90);
  camera.layers.enable(NO_INK_LAYER);
  const sun = new DirectionalLight('#ffe2c4', 2.7);
  sun.position.set(-4, 5, 7);
  const back = new DirectionalLight('#b48cff', 1.6);
  back.position.set(5, 1, -6);
  scene.add(new HemisphereLight('#a9b8ff', '#5b3f86', 1.7), sun, back, createSky(80, [[1, '#0d0b2b'], [0.45, '#1c1650'], [0.1, '#3a2575'], [-0.2, '#5a3288'], [-1, '#1a1246']]));
  for (const [x, y, z, size, color, opacity] of [[-12, 5, -34, 24, '#6a4cff', 0.38], [15, -4, -38, 28, '#ff5fae', 0.26], [2, 11, -44, 26, '#37b8ff', 0.22], [-18, -9, -40, 22, '#ff9a5c', 0.16]] as const) {
    const cloud = createHalo(glow, color, size, opacity);
    cloud.position.set(x, y, z);
    scene.add(cloud);
  }
  const far = createSpecks(glow, 900, 0.34, ['#ffffff', '#cfe0ff', '#ffe6c0'], (i) => {
    const [a, y] = [i * 2.39996, ((i * 0.618) % 1) * 2 - 1];
    const flat = Math.sqrt(1 - y * y) * 60;
    return [Math.cos(a) * flat, y * 60, -Math.abs(Math.sin(a)) * flat];
  });
  // Малочны шлях
  const milk = createSpecks(glow, 700, 0.75, ['#fff8ec', '#e6dcff', '#ffe9f4'], (i) => {
    const along = (i / 700 - 0.5) * 80;
    const spread = () => (Math.random() + Math.random() + Math.random() - 1.5) * 3.2;
    return [along, along * 0.32 + 6 + spread(), -46 + spread()];
  });
  const DEPTH = 26;
  const near = createSpecks(glow, 260, 0.1, ['#ffffff', '#bcd4ff', '#ffd9f0'], () => [(Math.random() - 0.5) * 18, (Math.random() - 0.5) * 11, -Math.random() * DEPTH + 4]);
  scene.add(far.points, milk.points, near.points);

  const [yarn, cheese, saturn, comet] = [createYarn(), createCheese(), createSaturn(), createFishComet(glow)];
  yarn.position.set(-7.6, 2.6, -13);
  yarn.scale.setScalar(1.9);
  cheese.position.set(7.8, 3.4, -15);
  cheese.scale.setScalar(1.55);
  saturn.position.set(5.6, -4.2, -17);
  saturn.scale.setScalar(1.7);
  scene.add(yarn, cheese, saturn, comet);

  const helmets = perCat((): Object3D => {
    const helmet = new Group();
    const glass = new Mesh(new SphereGeometry(0.15, 28, 20), new MeshBasicMaterial({color: '#cfeaff', transparent: true, opacity: 0.1, depthWrite: false}));
    const shine = new Mesh(new SphereGeometry(0.014, 10, 8), new MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: 0.85}));
    shine.position.set(0.07, 0.09, 0.09);
    helmet.add(withoutInk(glass), withoutInk(shine));
    helmet.position.set(0, 0.012, 0.005);
    return helmet;
  });
  const marks = perCat(createMark);
  const sparks = createSparks(glow);
  scene.add(marks.marusia, marks.timka, sparks.points);

  let flight = createFlight();
  let time = 0;
  const figures = new Map<number, ReturnType<typeof createAlien>>();
  const poses = perCat(() => ({yaw: 0, pitch: 0, roll: 0}));

  const drawAlien = (alien: Alien) => {
    const figure = figures.get(alien.id) ?? createAlien(alien.species);
    if (!figures.has(alien.id)) {
      figures.set(alien.id, figure);
      scene.add(figure.object);
    }
    const {object, body, saucer, lights, bubble} = figure;
    const {at, state, tilt} = alien;
    object.position.set(at.x, at.y + Math.sin(time * 2.2 + alien.id) * 0.05, at.z);
    object.rotation.z = Math.sin(time * 1.7 + alien.id * 2) * 0.16 + tilt * 5;
    object.rotation.y = Math.sin(time * 0.9 + alien.id) * 0.5;
    saucer.visible = alien.hasSaucer;
    lights.rotation.y = time * 2.6;
    body.position.y = alien.hasSaucer ? 0.02 : 0;
    bubble.visible = state === 'caught';
    const pop = state === 'caught' ? 1 + Math.max(0, alien.time - 1.35) * 2.4 : 1;
    object.scale.setScalar(state === 'caught' && alien.time > 1.5 ? 0.001 : 1.1 * pop);
  };

  return {
    scene, camera,
    start: () => {
      flight = createFlight();
      for (const name of NAMES) models[name].head.add(helmets[name]);
    },
    stop: () => {
      for (const name of NAMES) helmets[name].removeFromParent();
      for (const {object} of figures.values()) scene.remove(object);
      figures.clear();
    },
    get caught() {
      return flight.caught;
    },
    step: (wishes, dt) => {
      const reaches = new Map(flight.flyers.map((flyer) => [flyer.name, nearestAlien(flight, flyer)]));
      stepFlight(flight, wishes, dt);
      for (const {name, rest} of flight.flyers) {
        if (rest < 0.29) continue;
        const prey = reaches.get(name);
        // лапа паказваецца заўсёды, нават калі міма
        models[name].swipe(Math.random() < 0.5 ? 'left' : 'right', prey ? {x: prey.at.x, y: prey.at.y, z: prey.at.z} : null);
      }
      for (const {kind, at} of flight.events) if (kind !== 'dash') sparks.burst(at, kind === 'caught' ? 34 : 14, kind === 'caught' ? 2 : 1.2);
      return flight.events;
    },
    update: (dt) => {
      time += dt;
      near.move((at, i) => {
        at[i + 2] += dt * 5.5;
        if (at[i + 2] > 5) at[i + 2] -= DEPTH;
      });
      yarn.rotation.set(time * 0.06, time * 0.1, 0);
      cheese.rotation.y = time * 0.08;
      saturn.rotation.y = time * 0.05;
      const lap = (time * 0.045) % 1;
      comet.position.set(-15 + lap * 34, 5.5 - lap * 7, -12);
      comet.rotation.set(Math.sin(time * 3) * 0.2, 0, -0.2);
      sparks.update(dt);
      for (const {name, at, vx, vy, side, dash} of flight.flyers) {
        const {root, setPose, setAngry, setPetted, setChew, setClose, setLook, update} = models[name];
        const pose = poses[name];
        const ease = 1 - Math.exp(-dt * 5);
        pose.yaw += (side * 1.2 - pose.yaw) * ease;
        pose.pitch += (-vy * 0.24 - pose.pitch) * ease;
        pose.roll += (-side * Math.abs(vx) * 0.05 + Math.sin(time * 1.1 + (side + 1)) * 0.07 - pose.roll) * ease;
        root.rotation.set(pose.pitch, pose.yaw, pose.roll, 'YXZ');
        root.position.set(at.x, at.y - 0.22 + Math.sin(time * 1.6 + (name === 'timka' ? 2 : 0)) * 0.05, at.z);
        setClose(true);
        setPose('jump');
        setAngry(false);
        setPetted(false);
        setChew(null);
        // морда крыху да камеры
        setLook(-side * 0.45, 0);
        update(dt, dash > 0 ? 2 : 0.7);
      }
      for (const alien of flight.aliens) drawAlien(alien);
      for (const [id, {object}] of figures) {
        if (flight.aliens.some((alien) => alien.id === id)) continue;
        scene.remove(object);
        figures.delete(id);
      }
      for (const flyer of flight.flyers) {
        const prey = nearestAlien(flight, flyer);
        const mark = marks[flyer.name];
        mark.visible = prey !== null && Math.hypot(prey.at.x - flyer.at.x, prey.at.y - flyer.at.y) < PAW;
        if (prey) mark.position.set(prey.at.x, prey.at.y, prey.at.z + 0.1);
        mark.scale.setScalar(0.36 + Math.sin(time * 8) * 0.015 + (flyer.name === 'timka' ? 0.05 : 0));
      }
      const [a, b] = flight.flyers;
      camera.position.set((a.at.x + b.at.x) * 0.09, (a.at.y + b.at.y) * 0.07 + 0.1, Math.max(4.6, 6.6 / Math.max(0.6, camera.aspect)));
      camera.lookAt(camera.position.x * 0.6, camera.position.y * 0.6, 0);
    },
  };
};
