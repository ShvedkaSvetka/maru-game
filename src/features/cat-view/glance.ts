import type {Point} from '../../shared/collision';
import type {Look} from './cat-camera';
import {angleTo} from '../../shared/angle';

type Spot = Point & {y: number};
/** Кот касіць вочы на рэч, якую б'е, і сочыць, як яна падае. Далей за гэта галава не паварочваецца. */
const LIMIT = {yaw: 1.1, up: -0.55, down: 1} as const;

/** Куды павярнуць позірк ад кірунку yaw і нахілу tilt, каб рэч апынулася пасярод кадра. */
export const lookAt = (eye: Spot, yaw: number, at: Spot, tilt = 0): Look => {
  const [dx, dz] = [at.x - eye.x, at.z - eye.z];
  return {
    yaw: Math.min(LIMIT.yaw, Math.max(-LIMIT.yaw, angleTo(yaw, Math.atan2(dx, dz)))),
    pitch: Math.min(LIMIT.down, Math.max(LIMIT.up, Math.atan2(eye.y - at.y, Math.hypot(dx, dz)) - tilt)),
  };
};

/** Позірк ідзе за мышшу, як у большасці гульняў: управа — глядзім управа, уніз — уніз. */
export const dragLook = ({yaw, pitch}: Look, x: number, y: number): Look => ({
  yaw: angleTo(0, yaw - x * 0.005),
  pitch: Math.min(1, Math.max(-0.9, pitch + y * 0.004)),
});

/** Плаўна вядзе позірк да мэты; без мэты вяртае яго наперад. */
export const easeGlance = (glance: Look, goal: Look | null, dt: number): Look => {
  const ease = 1 - Math.exp(-dt * (goal ? 11 : 4.5));
  return {yaw: glance.yaw + ((goal?.yaw ?? 0) - glance.yaw) * ease, pitch: glance.pitch + ((goal?.pitch ?? 0) - glance.pitch) * ease};
};
