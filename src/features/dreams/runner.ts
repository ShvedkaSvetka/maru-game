import {angleTo} from '../../shared/angle';
import type {Point} from '../../shared/collision';

/** Кот, які бегае і скача па двары ці плошчы. */
export type Runner = {at: Point; y: number; vy: number; heading: number; speed: number; rest: number};
export const CAT = {run: 2.5, leap: 3.5, up: 2.7, radius: 0.16} as const;
const GRAVITY = 9.4;

/** Адзін крок бегу. Вяртае, ці кот толькі што скокнуў. */
export const moveRunner = (cat: Runner, {x, z, jump}: {x: number; z: number; jump: boolean}, pace: number, settle: (point: Point) => Point, dt: number) => {
  const isOnGround = cat.y === 0;
  const isLeaping = jump && isOnGround;
  const push = Math.hypot(x, z);
  if (push > 0) {
    const turn = angleTo(cat.heading, Math.atan2(x, z));
    cat.heading += Math.sign(turn) * Math.min(Math.abs(turn), dt * (isOnGround ? 9 : 2));
  }
  if (isLeaping) {
    cat.vy = CAT.up;
    cat.rest = Math.max(cat.rest, 0);
  }
  if (!isOnGround || cat.vy > 0) {
    cat.y = Math.max(0, cat.y + cat.vy * dt);
    cat.vy = cat.y > 0 ? cat.vy - GRAVITY * dt : 0;
  }
  const isUp = cat.y > 0;
  cat.speed += ((isUp ? CAT.leap : push * pace) - cat.speed) * (1 - Math.exp(-dt * (isUp ? 14 : 10)));
  cat.at = settle({x: cat.at.x + Math.sin(cat.heading) * cat.speed * dt, z: cat.at.z + Math.cos(cat.heading) * cat.speed * dt});
  return isLeaping;
};
