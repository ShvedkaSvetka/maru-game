import {Color, DirectionalLight, Fog, Group, HemisphereLight, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, PointLight, Scene, SphereGeometry, TorusGeometry} from 'three';
import type {Texture} from 'three';
import {bake, box, withoutInk} from '../apartment';
import {NO_INK_LAYER, toon} from '../art-style';
import type {CatModel, CatName} from '../art-style';
import {createArcades, createCathedral, createDen, createTowers, createWalls, createYard} from './castle';
import {canScare, createCourt, HISS, isOut, nearestMouse, PAW, stepCourt} from './court';
import {createBreath, createDragon} from './dragon';
import type {Dream} from './dream';
import {createMouse} from './mouse';
import {CAT_COLOR, createHalo, createMark, createSky, createSparks, createSpecks, createWindows} from './scenery';
import type {Pane} from './scenery';
import {NAMES, perCat} from './types';

const WAVES = 3;
/** Шыпенне відаць: дугі разыходзяцца ад морды. */
const createWaves = (name: CatName) => {
  const object = new Group();
  const arcs = Array.from({length: WAVES}, () => {
    const arc = new Mesh(new TorusGeometry(1, 0.03, 6, 26, 1.5), new MeshBasicMaterial({color: new Color(CAT_COLOR[name]).lerp(new Color('#ffffff'), 0.55), transparent: true, depthWrite: false}));
    // дуга ляжыць над зямлёй і глядзіць уздоўж z
    arc.rotation.set(Math.PI / 2, 0, Math.PI / 2 - 0.75);
    object.add(arc);
    return arc;
  });
  withoutInk(object);
  return {
    object,
    /** age — колькі секунд кот шыпіць. */
    show: (age: number) => arcs.forEach((arc, i) => {
      const t = (age - i * 0.13) / 0.5;
      arc.visible = t > 0 && t < 1;
      arc.scale.setScalar(0.3 + t * (HISS.reach - 0.5));
      arc.material.opacity = 0.9 * (1 - t);
    }),
  };
};

/** Сон пра Вавель: мышкі на двары замка і кракаўскі цмок, які баіцца шыпення. */
export const createWawel = (glow: Texture | null, models: Record<CatName, CatModel>): Dream => {
  const scene = new Scene();
  scene.fog = new Fog('#3a4a8c', 18, 75);
  const camera = new PerspectiveCamera(50, 1, 0.1, 90);
  camera.layers.enable(NO_INK_LAYER);
  const moonlight = new DirectionalLight('#d6defc', 2);
  moonlight.position.set(4, 9, 6);
  moonlight.castShadow = true;
  moonlight.shadow.mapSize.set(2048, 2048);
  Object.assign(moonlight.shadow.camera, {left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 26});
  Object.assign(moonlight.shadow, {bias: -0.0006, normalBias: 0.02, radius: 1.6});
  const warm = new PointLight('#ffb765', 26, 16, 1.2);
  warm.position.set(5, 1.6, -7);
  const gold = new PointLight('#ffcf8a', 12, 14, 1.2);
  gold.position.set(-2.8, 1.2, -10);
  const ember = new PointLight('#ff8a3c', 5, 4.5, 1.4);
  ember.position.set(-3.3, 0.7, -3);
  scene.add(new HemisphereLight('#a4b4f4', '#7f7396', 1.7), moonlight, warm, gold, ember, createSky(70, [[1, '#0b1236'], [0.5, '#182560'], [0.2, '#34509a'], [0.04, '#7d8fd0'], [-0.05, '#c9a9c8'], [-1, '#4a4f86']]));

  const ground = new Mesh(new PlaneGeometry(70, 70), toon('#d3dcf3'));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const paving = new Group();
  // брук расчышчаны ад снегу, пліты розныя
  for (let i = 0; i < 12; i++) for (let k = 0; k < 9; k++) {
    if ((i * 7 + k * 5) % 11 === 0) continue;
    paving.add(box([0.78, 0.012, 0.78], [(i - 5.5) * 0.81 + (k % 2) * 0.18, 0, -3.95 + k * 0.81], ['#b9b3c4', '#c4bccb', '#aea9be'][(i * 5 + k * 3) % 3], 0.004));
  }
  scene.add(bake(paving));

  const panes: Pane[] = [];
  const den = createDen(glow);
  scene.add(createCathedral(panes, [-3.6, -17], glow), createArcades(panes, [6.1, -9], 11), createTowers(panes), createWindows(panes), createWalls(glow), den.object, createYard(glow));
  const moon = withoutInk(new Mesh(new SphereGeometry(1.7, 36, 24), new MeshBasicMaterial({color: new Color('#fff6dc').multiplyScalar(1.05), fog: false})));
  moon.position.set(4.5, 17.5, -48);
  const shine = createHalo(glow, '#dfe6ff', 13, 0.35);
  shine.position.copy(moon.position);
  const stars = createSpecks(glow, 300, 0.4, ['#ffffff', '#dfe8ff', '#ffe9c8'], (i) => [((i * 0.754) % 1 - 0.5) * 95, 8 + ((i * 0.569) % 1) * 38, -47]);
  const snow = createSpecks(glow, 300, 0.07, ['#ffffff'], () => [(Math.random() - 0.5) * 16, Math.random() * 6, -9 + Math.random() * 13]);
  const sparks = createSparks(glow);
  const breath = createBreath(glow);
  const marks = perCat(createMark);
  const waves = perCat(createWaves);
  for (const name of NAMES) {
    marks[name].rotation.x = -Math.PI / 2;
    waves[name].show(9);
    scene.add(marks[name], waves[name].object);
  }
  const dragon = createDragon();
  scene.add(moon, shine, stars.points, snow.points, sparks.points, breath.object, dragon.object);

  let court = createCourt();
  let time = 0;
  const focus = {x: 0, z: 0, wide: 0};
  const figures = new Map<number, ReturnType<typeof createMouse>>();
  return {
    scene, camera,
    start: () => {
      court = createCourt();
      Object.assign(focus, {x: 0, z: 0, wide: 0});
    },
    stop: () => {
      for (const {object} of figures.values()) scene.remove(object);
      figures.clear();
    },
    get caught() {
      return court.caught;
    },
    get scares() {
      return court.scares;
    },
    step: (wishes, dt) => {
      stepCourt(court, wishes, dt);
      for (const hunter of court.hunters) {
        if (hunter.rest < 0.34) continue;
        const prey = nearestMouse(court, hunter);
        const isNear = prey && Math.hypot(prey.at.x - hunter.at.x, prey.at.z - hunter.at.z) < 0.8;
        models[hunter.name].swipe(Math.random() < 0.5 ? 'left' : 'right', isNear ? {x: prey.at.x, y: 0.1, z: prey.at.z} : null);
      }
      for (const {kind, at} of court.events) {
        if (kind === 'caught') sparks.burst({...at, y: 0.35}, 24, 1.6);
        if (kind === 'fright') sparks.burst({...at, y: 1.5}, 30, 1.8);
        if (kind === 'puff') breath.blow(at, court.dragon.heading);
      }
      return court.events;
    },
    update: (dt) => {
      time += dt;
      sparks.update(dt);
      breath.update(dt);
      snow.move((at, i) => {
        at[i] += Math.sin(time * 0.8 + i) * dt * 0.12;
        at[i + 1] -= dt * (0.4 + (i % 7) * 0.05);
        if (at[i + 1] < 0) at[i + 1] += 6;
      });
      const flame = 0.8 + Math.sin(time * 9) * 0.1 + Math.sin(time * 23) * 0.07;
      den.fire.material.opacity = 0.5 * flame;
      ember.intensity = 5 * flame;
      for (const {name, at, y, heading, speed, hiss, sneeze} of court.hunters) {
        const {root, setPose, setAngry, setPetted, setChew, setClose, setLook, update} = models[name];
        const age = HISS.pause - hiss;
        const isHissing = hiss > 0 && age < HISS.last;
        root.position.set(at.x, y + 0.012, at.z);
        // выгінаецца і дрыжыць, калі шыпіць, а ад дыму чхае
        root.rotation.set(sneeze > 0 ? Math.max(0, Math.sin(sneeze * 11)) * 0.16 : isHissing ? -0.1 : 0, heading + (isHissing ? Math.sin(time * 60) * 0.025 : 0), 0, 'YXZ');
        setClose(true);
        setPose(sneeze > 0 ? 'sit' : y > 0 ? 'jump' : 'stand');
        setAngry(isHissing);
        setPetted(false);
        setChew(null);
        setLook(0, 0);
        update(dt, y === 0 ? speed : 0);
        const {object, show} = waves[name];
        object.position.set(at.x + Math.sin(heading) * 0.2, 0.32, at.z + Math.cos(heading) * 0.2);
        object.rotation.y = heading;
        show(hiss > 0 ? age : 9);
      }
      for (const {id, at, heading, speed, state, time: age} of court.mice) {
        const figure = figures.get(id) ?? createMouse(id);
        if (!figures.has(id)) {
          figures.set(id, figure);
          scene.add(figure.object);
        }
        figure.object.position.set(at.x, 0.012, at.z);
        figure.object.rotation.y = heading;
        // злоўленая растае ў паветры
        figure.object.scale.setScalar(1.35 * (state === 'caught' ? Math.min(1, (1.2 - age) * 4) : 1));
        figure.pose(dt, speed, state === 'eat', state === 'caught', age);
      }
      for (const [id, {object}] of figures) {
        if (court.mice.some((mouse) => mouse.id === id)) continue;
        scene.remove(object);
        figures.delete(id);
      }
      const smok = court.dragon;
      dragon.object.visible = isOut(smok);
      const jolt = smok.state === 'shock' ? Math.sin(Math.min(1, smok.time / 0.42) * Math.PI) * 0.42 : 0;
      dragon.object.position.set(smok.at.x, 0.012 + jolt, smok.at.z);
      dragon.object.rotation.y = smok.heading;
      dragon.pose(dt, smok);
      for (const hunter of court.hunters) {
        const mark = marks[hunter.name];
        const prey = nearestMouse(court, hunter);
        const wide = hunter.name === 'timka' ? 0.05 : 0;
        const isMouse = prey !== null && Math.hypot(prey.at.x - hunter.at.x, prey.at.z - hunter.at.z) < PAW + 0.35;
        const isScary = !isMouse && canScare(court, hunter);
        mark.visible = isMouse || isScary;
        const at = isMouse ? prey.at : smok.at;
        mark.position.set(at.x, 0.05, at.z);
        mark.scale.setScalar((isScary ? 0.72 : 0.22) + wide + Math.sin(time * 8) * 0.012);
      }
      const [a, b] = court.hunters;
      const ease = dt === 0 ? 1 : 1 - Math.exp(-dt * 3);
      const wide = Math.hypot(a.at.x - b.at.x, (a.at.z - b.at.z) * 1.3);
      const middle = {x: (a.at.x + b.at.x) / 2, z: (a.at.z + b.at.z) / 2};
      // цмок уцякае: камера крыху глядзіць яму ўслед
      const pull = smok.state === 'shock' || smok.state === 'flee' ? 0.4 : 0;
      focus.x += (middle.x + (smok.at.x - middle.x) * pull - focus.x) * ease;
      focus.z += (middle.z + (Math.max(smok.at.z, middle.z) - middle.z) * pull - focus.z) * ease;
      focus.wide += (wide + pull * 4 - focus.wide) * ease;
      const back = (3.1 + focus.wide * 0.42) / Math.min(1, Math.max(0.6, camera.aspect));
      camera.position.set(focus.x * 0.8, 1.15 + back * 0.3, focus.z + back);
      // над мурамі відаць замак і сабор
      camera.lookAt(focus.x * 0.8, camera.position.y - 1.95, focus.z + back - 9);
    },
  };
};
