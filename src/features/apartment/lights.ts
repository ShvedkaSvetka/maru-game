import {DirectionalLight, Group, HemisphereLight, PointLight, Sprite, SpriteMaterial, AdditiveBlending} from 'three';
import {TABLE, TREE} from './layout';
import {withoutInk} from './parts';
import {createGlow} from './textures';

export type DayTime = 'day' | 'evening';

const castWide = (light: DirectionalLight, size: number) => {
  light.castShadow = true;
  light.shadow.mapSize.set(size, size);
  // уся кватэра з запасам на паварот сонца
  Object.assign(light.shadow.camera, {left: -5.6, right: 5.6, top: 5.2, bottom: -5.2, near: 1, far: 24});
  light.shadow.radius = 1.6;
  light.shadow.bias = -0.0005;
  light.shadow.normalBias = 0.018;
  light.target.position.set(-1.55, 0, 3);
};

export const createLights = () => {
  const object = new Group();
  const ambient = new HemisphereLight();
  // дзень: нізкае зімовае сонца б'е праз вокны, з боку гледача — слабое святло ад сцен
  const sun = new DirectionalLight('#ffe0b2', 3.4);
  castWide(sun, 4096);
  sun.position.set(-6.6, 9.4, -5.6);
  const bounce = new DirectionalLight('#ffe9cf', 0.95);
  bounce.position.set(2.5, 4, 7);
  // вечар: агульнае цёплае святло і па лямпе на пакой
  const lamp = new DirectionalLight('#ffd3a8', 1.25);
  castWide(lamp, 2048);
  lamp.position.set(1.6, 11, 7);
  const evening = new Group();
  evening.add(lamp);
  for (const [x, y, z, color, power, reach] of [
    [TABLE.x, 1.7, TABLE.z, '#ffc27a', 3, 4.2], [-4.284, 1.75, 2.1, '#ffd6a0', 3, 4.4], [2.15, 1.6, 4.95, '#ffe6c4', 1.7, 2.8],
    [-0.6, 1.9, 5.3, '#ffd2a0', 1.8, 3.4], [-4.3, 1.9, 5.3, '#ffd6a8', 1.3, 2.8], [1.3, 1.7, 3.84, '#ffdcb4', 0.8, 1.8],
  ] as const) {
    const light = new PointLight(color, power, reach, 1.4);
    light.position.set(x, y, z);
    evening.add(light);
  }
  const map = createGlow();
  const halos: Sprite[] = [];
  for (const [x, y, z, size, color, opacity] of [[-2.3, 0.95, 0.5, 1.7, '#ff9a4a', 0.4], [TABLE.x, 1.92, TABLE.z, 1.7, '#ffc27a', 0.28], [TREE.x, 1.2, TREE.z - 0.2, 2.4, '#ffa060', 0.1], [-4.284, 1.95, 2.1, 1.6, '#ffd6a0', 0.25]] as const) {
    const halo = new Sprite(new SpriteMaterial({map, color, opacity, blending: AdditiveBlending, depthWrite: false}));
    halo.position.set(x, y, z);
    halo.scale.setScalar(size);
    evening.add(withoutInk(halo));
    halos.push(halo);
  }
  object.add(ambient, sun, sun.target, bounce, evening, lamp.target);
  const treeHalo = halos[2].material;
  const treeShine = treeHalo.opacity;
  return {
    object,
    /** Ззянне вакол ёлкі гасне разам з гірляндамі. */
    setTreeLight: (lit: number) => (treeHalo.opacity = treeShine * lit),
    /** Ззянне вакол зоркі-лямпы на тумбе. */
    setStarLight: (isOn: boolean) => (halos[0].visible = isOn),
    setTime: (time: DayTime) => {
      const isDay = time === 'day';
      sun.visible = bounce.visible = isDay;
      evening.visible = !isDay;
      ambient.color.set(isDay ? '#a5d4f2' : '#b3a8dc');
      ambient.groundColor.set(isDay ? '#8f7a66' : '#80636c');
      ambient.intensity = isDay ? 1.8 : 1.3;
    },
  };
};
