import {BufferGeometry, Color, Float32BufferAttribute, Group, InstancedMesh, MeshBasicMaterial, Object3D, Points, PointsMaterial, SphereGeometry} from 'three';
import {createCupboards} from './cupboards';
import {createBalconyDoor, createEntranceDoor, createToiletLid} from './doors';
import {createHumidifier} from './humidifier';
import {TREE} from './layout';
import {createLights} from './lights';
import type {DayTime} from './lights';
import {createMonitor} from './monitor';
import {bake, withoutInk} from './parts';
import type {Size, Upright} from './parts';
import {WALLS} from './plan';
import {createBathroom, createToilet} from './rooms/bathroom';
import {createBedroom} from './rooms/bedroom';
import {createHall, createWardrobe} from './rooms/hall';
import {createKitchen} from './rooms/kitchen';
import {createLiving} from './rooms/living';
import {createShell} from './shell';
import {createGlow} from './textures';
import {createTelevision} from './television';
import {createThings} from './things';
import {createTree, TREE_SIZE} from './tree';

/** Лямпачкі гірлянды, якія павольна міргаюць. */
const createBulbs = (points: readonly Size[]) => {
  const bulbs = new InstancedMesh(new SphereGeometry(0.014, 6, 5), new MeshBasicMaterial(), points.length);
  const place = new Object3D();
  const color = new Color();
  points.forEach((p, i) => {
    place.position.set(...p);
    place.updateMatrix();
    bulbs.setMatrixAt(i, place.matrix);
  });
  const update = (time: number) => {
    points.forEach((_, i) => bulbs.setColorAt(i, color.set('#ffd48a').multiplyScalar(1 + 1.1 * Math.max(0, Math.sin(time * 1.4 + i * 2.4)))));
    bulbs.instanceColor!.needsUpdate = true;
  };
  update(0);
  return {object: withoutInk(bulbs), update};
};
/** Гірлянда хвалямі ўздоўж сцяны. */
const swag = (count: number, waves: number, at: (t: number, sag: number) => Size) =>
  Array.from({length: count}, (_, i) => at(i / (count - 1), Math.abs(Math.sin((i / (count - 1)) * Math.PI * waves))));

const createSnow = () => {
  const count = 420;
  const positions = Array.from({length: count}, () => [-7.5 + Math.random() * 12, -1.5 + Math.random() * 5, -2.1 - Math.random() * 5]).flat();
  const geometry = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(positions, 3));
  const snow = new Points(geometry, new PointsMaterial({map: createGlow(), color: '#e8ecff', size: 0.085, transparent: true, opacity: 0.9, depthWrite: false}));
  const update = (dt: number, time: number) => {
    const p = geometry.attributes.position;
    for (let i = 0; i < count; i++) {
      const y = p.getY(i) - dt * (0.22 + (i % 5) * 0.04);
      p.setY(i, y < -1.5 ? 3.5 : y);
      p.setX(i, p.getX(i) + Math.sin(time * 0.7 + i) * dt * 0.06);
    }
    p.needsUpdate = true;
  };
  return {object: withoutInk(snow), update};
};

export const createApartment = () => {
  const object = new Group();
  const shell = createShell();
  const tree = createTree(TREE.x - WALLS.tv.maxX);
  tree.object.position.set(TREE.x, 0, TREE.z);
  tree.object.updateMatrixWorld(true);
  // месца і памер цацак у каардынатах кватэры
  const toys = tree.toys.map((toy) => ({
    ...toy, at: tree.object.localToWorld(toy.at.clone()), radius: toy.radius * TREE_SIZE, height: toy.height * TREE_SIZE,
    take: () => {
      const single = new Group();
      single.add(toy.take());
      single.scale.setScalar(TREE_SIZE);
      return single;
    },
  }));
  const chains = tree.chains.map((chain) => ({...chain, bulbs: chain.bulbs.map((bulb) => tree.object.localToWorld(bulb.clone()))}));
  const humidifier = createHumidifier();
  // на 6 мм перад экранам са сцяны гасцёўні
  const television = createTelevision(WALLS.tv.maxX + 0.067, 1.28, 1.5);
  const monitor = createMonitor();
  const things = createThings();
  const doors = {balcony: createBalconyDoor(), entrance: createEntranceDoor(), lid: createToiletLid()};
  const cupboards = createCupboards();
  const living = createLiving(shell);
  const rooms = [living, createKitchen(shell), createBedroom(shell), createHall(shell), createWardrobe(shell), createBathroom(shell), createToilet(shell)];
  const uprights: Upright[] = [...Object.values(shell.walls), ...Object.values(shell.openings), ...shell.leaves, ...rooms.flatMap((room) => room.uprights)];

  const balconyLights = createBulbs(Array.from({length: 15 * 12}, (_, k) => {
    const [s, i] = [k % 15, Math.floor(k / 15)];
    return [(s < 9 ? -2.44 + s * 0.17 : 1.22 + (s - 9) * 0.15) + Math.sin(i * 2 + s) * 0.018, 2.38 - i * 0.13 - (s % 3) * 0.05, -0.42];
  }));
  const bedroomLights = createBulbs(swag(46, 4, (t, sag) => [WALLS.tv.minX - 0.03, 1.72 - sag * 0.22, 1.5 + t * 1.75]));
  const hallLights = createBulbs(swag(34, 3, (t, sag) => [-2.05 + t * 1.32, 2.52 - sag * 0.2, 4.45]));
  shell.walls.tv.object.add(bedroomLights.object);
  shell.openings.hallScreen.object.add(hallLights.object);
  const snow = createSnow();
  const lights = createLights();

  for (const {object: upright} of uprights) bake(upright);
  for (const room of rooms) bake(room.object);
  bake(shell.object);
  object.add(shell.object, ...rooms.map((room) => room.object), ...uprights.map((upright) => upright.object), tree.object, ...things.map((thing) => thing.object), humidifier.object, television.object, monitor.object, ...Object.values(doors).map((door) => door.object), cupboards.object, balconyLights.object, snow.object, lights.object);

  const setTime = (time: DayTime) => {
    shell.views.day.visible = time === 'day';
    shell.views.evening.visible = time === 'evening';
    lights.setTime(time);
    tree.setGlow(time === 'day' ? 0.35 : 1.5);
  };
  setTime('day');
  return {
    object,
    tree,
    toys,
    chains,
    humidifier,
    television,
    monitor,
    /** Тое, што каты і хазяйка адчыняюць. */
    doors,
    cupboards: cupboards.doors,
    things,
    /** Лямпы, да якіх дастае лапа. */
    lamps: living.lamps.map((lamp) => (lamp.name === 'зорку' ? {...lamp, setOn: (isOn: boolean) => {
      lamp.setOn(isOn);
      lights.setStarLight(isOn);
    }} : lamp)),
    setTime,
    update: (dt: number, time: number) => {
      tree.update(dt, time);
      lights.setTreeLight(tree.lit);
      humidifier.update(dt, time);
      television.update(time);
      for (const door of [...Object.values(doors), ...Object.values(cupboards.doors)]) door.update(dt);
      snow.update(dt, time);
      for (const {update} of [balconyLights, bedroomLights, hallLights]) update(time);
    },
  };
};
