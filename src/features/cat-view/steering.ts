import {angleTo} from '../../shared/angle';
import type {Point} from '../../shared/collision';

/** yaw — куды глядзіць камера і куды пабяжыць кот, spin — хуткасць павароту. */
export type Steering = {yaw: number; spin: number};
export type Steered = {steering: Steering; direction: Point; face?: number};

const TURN_SPEED = 2.5;
/** Задам кот ідзе павольней. */
const BACKWARD = 0.45;
const STILL: Point = {x: 0, z: 0};

/** Камера сама даводзіцца ўслед за катом: скача, ідзе спаць ці ім кіруюць зверху. */
export const followHeading = ({yaw}: Steering, heading: number, dt: number): Steering => ({yaw: yaw + angleTo(yaw, heading) * (1 - Math.exp(-dt * 5)), spin: 0});

/**
 * Кіраванне вачыма ката: «уверх» — наперад, «убок» — паварот, «уніз» — задам, не разварочваючыся.
 * keys — кірунак клавіш на экране; isFree — ці слухаецца кот клавіш проста зараз.
 */
export const steer = (steering: Steering, keys: Point, isFree: boolean, heading: number, dt: number): Steered => {
  const [side, ahead] = [Math.sign(keys.x), -Math.sign(keys.z)];
  if (!isFree) {
    const isPressed = side !== 0 || ahead !== 0;
    // любая клавіша будзіць ката або спыняе яго па дарозе да канапы
    return {steering: followHeading(steering, heading, dt), direction: isPressed ? {x: Math.sin(heading), z: Math.cos(heading)} : STILL};
  }
  const spin = steering.spin + (-side * TURN_SPEED - steering.spin) * (1 - Math.exp(-dt * 12));
  const yaw = steering.yaw + spin * dt;
  const speed = ahead < 0 ? -BACKWARD : ahead;
  return {
    steering: {yaw, spin},
    direction: {x: Math.sin(yaw) * speed, z: Math.cos(yaw) * speed},
    face: Math.abs(angleTo(heading, yaw)) > 0.01 ? yaw : undefined,
  };
};
