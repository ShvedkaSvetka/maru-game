import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, FrontSide, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshToonMaterial, PlaneGeometry,
} from 'three';
import type {Material, Object3D, Texture} from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {Rect} from '../../shared/collision';
import {NO_INK_LAYER, toon} from '../art-style';

export type Size = [number, number, number];

export const solid = (mesh: Mesh) => {
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
};
/** Акругленая скрынка; y — ніз прадмета. */
export const box = ([w, h, d]: Size, [x, y, z]: Size, material: Material | string, radius = 0.015) => {
  const thin = Math.min(w, h, d);
  const mesh = solid(new Mesh(new RoundedBoxGeometry(w, h, d, thin < 0.04 ? 1 : 2, Math.min(radius, thin / 2.1)), typeof material === 'string' ? toon(material) : material));
  mesh.position.set(x, y + h / 2, z);
  return mesh;
};
/** Скрынка паводле прамавугольніка на плане. */
export const slab = (r: Rect, y0: number, y1: number, material: Material | string, radius?: number) =>
  box([r.maxX - r.minX, y1 - y0, r.maxZ - r.minZ], [(r.minX + r.maxX) / 2, y0, (r.minZ + r.maxZ) / 2], material, radius);
export const cylinder = (top: number, bottom: number, height: number, [x, y, z]: Size, color: string) => {
  const mesh = solid(new Mesh(new CylinderGeometry(top, bottom, height, 24), toon(color)));
  mesh.position.set(x, y + height / 2, z);
  return mesh;
};
export const glowing = (color: string, level: number) => new MeshBasicMaterial({color: new Color(color).multiplyScalar(level)});
export const withoutInk = <T extends Object3D>(object: T) => {
  object.traverse((o) => o.layers.set(NO_INK_LAYER));
  return object;
};
/** Тэкстура ў сапраўдным памеры: size — колькі метраў займае адзін паўтор. */
export const tiled = (width: number, height: number, map: Texture, [u, v]: readonly [number, number]) => {
  const geometry = new PlaneGeometry(width, height);
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * width) / u, (uv.getY(i) * height) / v);
  const mesh = new Mesh(geometry, toon('#ffffff', {map}));
  mesh.receiveShadow = true;
  return mesh;
};

/** Тканіна з хвалістымі складкамі. */
export const curtain = (width: number, height: number, folds: number, depth: number, material: Material) => {
  const geometry = new PlaneGeometry(width, height, folds * 10, 1);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const t = position.getX(i) / width + 0.5;
    const loose = position.getY(i) < 0 ? 1.25 : 0.8;
    position.setZ(i, Math.sin(t * folds * Math.PI * 2) * depth * loose);
  }
  geometry.computeVertexNormals();
  return solid(new Mesh(geometry, material));
};
export const cloth = (color: string, options = {}) => toon(color, {side: DoubleSide, ...options});

type Faces = {minX: string; maxX: string; minZ: string; maxZ: string; top: string};
/** Кавалак сцяны: у кожнага боку свой колер. */
export const paintedBox = (r: Rect, y0: number, y1: number, faces: Faces) => {
  const geometry = new BoxGeometry(r.maxX - r.minX, y1 - y0, r.maxZ - r.minZ);
  geometry.translate((r.minX + r.maxX) / 2, (y0 + y1) / 2, (r.minZ + r.maxZ) / 2);
  const colors = [faces.maxX, faces.minX, faces.top, faces.top, faces.maxZ, faces.minZ].flatMap((face) => Array.from({length: 4}, () => new Color(face).toArray()).flat());
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  return solid(new Mesh(geometry, toon('#ffffff', {vertexColors: true})));
};

/** Сцяна, праём або высокая шафа: месца на плане і ўсё, што на ёй вісіць. */
export type Upright = {rect: Rect; object: Group};
export const createUpright = (rect: Rect): Upright => ({rect, object: new Group()});

const isPlain = (object: Object3D): object is Mesh<BufferGeometry, MeshToonMaterial> => {
  if (!(object instanceof Mesh) || object instanceof InstancedMesh || object.layers.mask !== 1) return false;
  const {material} = object;
  return material instanceof MeshToonMaterial && !material.map && !material.transparent && material.side === FrontSide && material.emissive.getHex() === 0;
};
/** Злівае нерухомыя аднакаляровыя дэталі групы ў адну сетку (асобна тыя, што не кідаюць цень): сотні дробязяў малююцца за адзін раз. */
export const bake = (group: Group) => {
  for (const castShadow of [true, false]) merge(group, castShadow);
  return group;
};
const merge = (group: Group, castShadow: boolean) => {
  group.updateMatrixWorld(true);
  const toGroup = new Matrix4().copy(group.matrixWorld).invert();
  const plain: Mesh<BufferGeometry, MeshToonMaterial>[] = [];
  group.traverse((object) => {
    if (isPlain(object) && object.castShadow === castShadow) plain.push(object);
  });
  if (plain.length < 2) return;
  const parts = plain.map((mesh) => {
    const source = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    const part = new BufferGeometry();
    part.setAttribute('position', source.attributes.position);
    part.setAttribute('normal', source.attributes.normal);
    const {count} = source.attributes.position;
    const {r, g, b} = mesh.material.color;
    part.setAttribute('color', source.attributes.color ?? new Float32BufferAttribute(Array.from({length: count}, () => [r, g, b]).flat(), 3));
    mesh.removeFromParent();
    return part.applyMatrix4(new Matrix4().multiplyMatrices(toGroup, mesh.matrixWorld));
  });
  const merged = solid(new Mesh(mergeGeometries(parts), toon('#ffffff', {vertexColors: true})));
  merged.castShadow = castShadow;
  group.add(merged);
};
