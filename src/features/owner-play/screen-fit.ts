import {Matrix4, Vector3} from 'three';
import type {Camera} from 'three';

type Size = {width: number; height: number};
const [toClip, toMetres, toPixels] = [new Matrix4(), new Matrix4(), new Matrix4()];
const corner = new Vector3();

/**
 * CSS-матрыца, якая кладзе элемент старонкі дакладна на плоскі экран у кватэры.
 * null — экран хоць часткова за спінай камеры, і паказваць няма чаго.
 */
export const fitScreen = (camera: Camera, screen: {world: Matrix4} & Size, page: Size, view: Size): string | null => {
  camera.updateWorldMatrix(true, false);
  toClip.copy(camera.matrixWorld).invert();
  for (const x of [-0.5, 0.5]) for (const y of [-0.5, 0.5])
    if (corner.set(x * screen.width, y * screen.height, 0).applyMatrix4(screen.world).applyMatrix4(toClip).z > -0.05) return null;
  toClip.premultiply(camera.projectionMatrix).multiply(screen.world);
  // піксель элемента → метры на экране, лік ад левага верхняга вугла
  toMetres.set(screen.width / page.width, 0, 0, -screen.width / 2, 0, -screen.height / page.height, 0, screen.height / 2, 0, 0, 1, 0, 0, 0, 0, 1);
  toPixels.set(view.width / 2, 0, 0, view.width / 2, 0, -view.height / 2, 0, view.height / 2, 0, 0, 1, 0, 0, 0, 0, 1);
  const {elements: m} = toPixels.multiply(toClip).multiply(toMetres);
  // старонка плоская: глыбіня ёй не патрэбная
  const flat = [m[0], m[1], 0, m[3], m[4], m[5], 0, m[7], 0, 0, m[15], 0, m[12], m[13], 0, m[15]];
  return `matrix3d(${flat.map((value) => (value / m[15]).toFixed(9)).join(',')})`;
};
