import {AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Points, PointsMaterial, SphereGeometry, Sprite, SpriteMaterial, TorusGeometry} from 'three';
import type {Texture} from 'three';
import {withoutInk} from '../apartment';
import {NO_INK_LAYER} from '../art-style';
import type {CatName} from '../art-style';

/** Купал неба: колеры зверху ўніз. */
export const createSky = (radius: number, stops: readonly (readonly [number, string])[]) => {
  const geometry = new SphereGeometry(radius, 32, 24);
  const {position} = geometry.attributes;
  const colors = new Float32Array(position.count * 3);
  const [color, next] = [new Color(), new Color()];
  for (let i = 0; i < position.count; i++) {
    const height = position.getY(i) / radius;
    const at = Math.max(1, stops.findIndex(([level]) => level <= height) < 0 ? stops.length - 1 : stops.findIndex(([level]) => level <= height));
    const [[top, a], [bottom, b]] = [stops[at - 1], stops[at]];
    color.set(a).lerp(next.set(b), Math.min(1, Math.max(0, (top - height) / (top - bottom)))).toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  return withoutInk(new Mesh(geometry, new MeshBasicMaterial({vertexColors: true, side: BackSide, depthWrite: false, fog: false})));
};

/** Мяккая светлая пляма: туманнасць, зорка, ліхтар. */
export const createHalo = (glow: Texture | null, color: string, size: number, opacity: number) => {
  const halo = new Sprite(new SpriteMaterial({map: glow, color, opacity, transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false}));
  halo.scale.setScalar(size);
  return withoutInk(halo);
};

/** Кропкі, якія рухаюцца: зоркі насустрач або снег. */
export const createSpecks = (glow: Texture | null, count: number, size: number, colors: readonly string[], place: (i: number) => [number, number, number]) => {
  const positions = new Float32Array(count * 3);
  const tints = new Float32Array(count * 3);
  const color = new Color();
  for (let i = 0; i < count; i++) {
    positions.set(place(i), i * 3);
    color.set(colors[i % colors.length]).toArray(tints, i * 3);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('color', new BufferAttribute(tints, 3));
  const points = new Points(geometry, new PointsMaterial({map: glow, size, vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false}));
  points.frustumCulled = false;
  points.layers.set(NO_INK_LAYER);
  return {
    points,
    move: (change: (at: Float32Array, i: number) => void) => {
      for (let i = 0; i < count; i++) change(positions, i * 3);
      geometry.attributes.position.needsUpdate = true;
    },
  };
};

export const CAT_COLOR: Record<CatName, string> = {marusia: '#ffc04d', timka: '#7fd0ff'};
/** Кольца вакол таго, каго кот ужо можа злавіць. */
export const createMark = (name: CatName) => {
  const mark = withoutInk(new Mesh(new TorusGeometry(1, 0.045, 8, 40), new MeshBasicMaterial({color: new Color(CAT_COLOR[name]).multiplyScalar(1.4), depthTest: false, transparent: true})));
  mark.visible = false;
  mark.renderOrder = 5;
  return mark;
};

const SPARKS = 160;
/** Іскры, калі некага злавілі. */
export const createSparks = (glow: Texture | null) => {
  const sparks = Array.from({length: SPARKS}, () => ({age: 9, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0}));
  const {points, move} = createSpecks(glow, SPARKS, 0.16, ['#ffe08a', '#ff9ad5', '#9be7ff', '#fff6dc'], () => [0, -99, 0]);
  let next = 0;
  return {
    points,
    burst: ({x, y, z}: {x: number; y: number; z: number}, count = 26, force = 1.6) => {
      for (let i = 0; i < count; i++) {
        const [a, b] = [Math.random() * Math.PI * 2, Math.random() * 2 - 1];
        const flat = Math.sqrt(1 - b * b);
        const pace = force * (0.5 + Math.random() * 0.7);
        Object.assign(sparks[next], {age: 0, x, y, z, vx: Math.cos(a) * flat * pace, vy: b * pace, vz: Math.sin(a) * flat * pace});
        next = (next + 1) % SPARKS;
      }
    },
    update: (dt: number) => move((at, i) => {
      const spark = sparks[i / 3];
      spark.age += dt;
      const drag = Math.exp(-dt * 2.6);
      spark.vx *= drag;
      spark.vy *= drag;
      spark.vz *= drag;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.z += spark.vz * dt;
      at[i] = spark.x;
      at[i + 1] = spark.age < 0.9 ? spark.y : -99;
      at[i + 2] = spark.z;
    }),
  };
};
export const createGroup = (...children: Parameters<Group['add']>) => new Group().add(...children);

export type Pane = {x: number; y: number; z: number; w: number; h: number; turn: number; isLit: boolean};
/** Усе вокны горада адной сеткай. */
export const createWindows = (panes: readonly Pane[]) => {
  const windows = new InstancedMesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({color: '#ffffff', side: DoubleSide}), panes.length);
  const [matrix, scale, color] = [new Matrix4(), new Matrix4(), new Color()];
  panes.forEach(({x, y, z, w, h, turn, isLit}, i) => {
    windows.setMatrixAt(i, matrix.makeRotationY(turn).setPosition(x, y, z).multiply(scale.makeScale(w, h, 1)));
    windows.setColorAt(i, isLit ? color.set(i % 5 ? '#ffcf7a' : '#ffe6b0').multiplyScalar(1.25) : color.set('#3a4675'));
  });
  windows.layers.set(NO_INK_LAYER);
  windows.frustumCulled = false;
  return windows;
};
export const isLit = (i: number, share: number) => (Math.sin(i * 127.1) * 43758.5453) % 1 > 1 - share * 2;
