import {Object3D, Quaternion, Vector3} from 'three';
import type {Body} from './fall';

const UP = new Vector3(0, 1, 0);
const SIDE = new Vector3(1, 0, 0);
const axis = new Vector3();
const spin = new Quaternion();
const rest = new Quaternion();
const lying = new Quaternion().setFromAxisAngle(SIDE, Math.PI / 2);

/** Паварочвае прадмет услед за рэччу: шар коціцца, плоскае куляецца ў паветры і кладзецца плазам. */
export const turnWith = (object: Object3D, body: Body, dt: number) => {
  const speed = Math.hypot(body.vx, body.vz);
  const isFlying = Math.abs(body.vy) > 0.4;
  if (speed > 0.01 && (body.kind === 'round' || isFlying)) {
    axis.set(body.vz / speed, 0, -body.vx / speed);
    const rate = body.kind === 'round' ? speed / body.radius : 3 + speed * 3;
    object.quaternion.premultiply(spin.setFromAxisAngle(axis, rate * dt));
  }
  if (body.kind !== 'round' && !isFlying) {
    // бліжэйшае спакойнае становішча з тым жа паваротам вакол вертыкалі
    axis.copy(body.isTipped ? UP : SIDE).applyQuaternion(object.quaternion);
    rest.setFromAxisAngle(UP, body.isTipped ? Math.atan2(axis.x, axis.z) : Math.atan2(-axis.z, axis.x));
    if (body.isTipped) rest.multiply(lying);
    object.quaternion.slerp(rest, 1 - Math.exp(-dt * 14));
  }
  const half = body.isTipped ? body.radius : body.height / 2;
  const lift = object.position.y - body.y;
  object.position.set(body.x, body.y + (dt > 0 ? lift + (half - lift) * (1 - Math.exp(-dt * 14)) : half), body.z);
};
