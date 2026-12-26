import {PerspectiveCamera, Vector3} from 'three';
import type {Point, Rect} from '../../shared/collision';

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const FOV = 30;
const TILT = 0.34;

/** Уся кватэра зверху, як лялечны домік: сцены цэлыя, таму глядзім амаль проста ўніз. */
export const createHomeCamera = (home: Rect, wallHeight: number) => {
  const camera = new PerspectiveCamera(FOV, 1, 1, 60);
  const target = new Vector3((home.minX + home.maxX) / 2, wallHeight * 0.3, (home.minZ + home.maxZ) / 2);
  const offset = new Vector3();
  let [yaw, tilt, zoom] = [0, TILT, 1];
  return {
    camera,
    setAspect: (aspect: number) => {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    },
    reset: () => ([yaw, tilt, zoom] = [0, TILT, 1]),
    drag: (dx: number, dy: number) => {
      yaw -= dx * 0.006;
      tilt = clamp(tilt - dy * 0.004, 0.02, 0.95);
    },
    zoomBy: (factor: number) => (zoom = clamp(zoom * factor, 0.35, 1.3)),
    aim: () => {
      const size = Math.max((home.maxX - home.minX + 1.6) / camera.aspect, home.maxZ - home.minZ + 2.4);
      const distance = ((size / 2) / Math.tan((FOV * Math.PI) / 360) + wallHeight * 0.7) * zoom;
      offset.setFromSphericalCoords(distance, tilt, yaw);
      camera.position.copy(target).add(offset);
      camera.lookAt(target);
    },
    /** Каб «уверх» на клавіятуры заўсёды было «ад гледача». */
    toWorld: ({x, z}: Point): Point => ({x: x * Math.cos(yaw) + z * Math.sin(yaw), z: z * Math.cos(yaw) - x * Math.sin(yaw)}),
  };
};
