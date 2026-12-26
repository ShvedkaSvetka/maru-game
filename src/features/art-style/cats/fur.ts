import {Mesh, SkinnedMesh, Vector3} from 'three';
import type {BufferGeometry} from 'three';
import {FUR_LAYER, NO_INK_LAYER} from '../render/toon';
import {createCoatMaterial} from './coats';
import type {CatName, CoatPart} from './coats';
import type {FaceUniforms} from './face';

/** Колькі слаёў у поўсці: больш — гусцейшы край сілуэта, але цяжэйшая адмалёўка. */
const LAYERS = 20;

/** Кірунак росту і даўжыня поўсці ў пункце цела. */
export type Growth = {flow: Vector3; length: number};

/** Кірункі ўздоўж паверхні і даўжыні поўсці для ўсіх вяршынь. */
export const growFur = (positions: number[], normals: number[], growthAt: (p: Vector3, n: Vector3) => Growth) => {
  const flows: number[] = [];
  const lengths: number[] = [];
  for (let i = 0; i < positions.length; i += 3) {
    const n = new Vector3().fromArray(normals, i);
    const {flow, length} = growthAt(new Vector3().fromArray(positions, i), n);
    flow.addScaledVector(n, -flow.dot(n)).normalize();
    flows.push(flow.x, flow.y, flow.z);
    lengths.push(length);
  }
  return {flows, lengths};
};

/** Аб'ёмная поўсць: слаі той жа паверхні, у якіх застаюцца толькі валаскі. Першы слой — скура. */
export const createFurMeshes = (cat: CatName, part: CoatPart, geometry: BufferGeometry, face?: FaceUniforms, layers = LAYERS) =>
  Array.from({length: layers + 1}, (_, i) => {
    const material = createCoatMaterial(cat, part, i / layers, face);
    const mesh = part === 'body' ? new SkinnedMesh(geometry, material) : new Mesh(geometry, material);
    mesh.frustumCulled = false;
    // спачатку вонкавыя слаі: схаваныя пад імі валаскі відэакарта прапускае
    mesh.renderOrder = -i;
    mesh.userData.isFine = layers === LAYERS && i % 2 === 0 && i > 0 && i < layers - 1;
    mesh.receiveShadow = true;
    mesh.castShadow = i === 0;
    mesh.layers.set(NO_INK_LAYER);
    if (i === 0) mesh.layers.enable(FUR_LAYER);
    return mesh;
  });
