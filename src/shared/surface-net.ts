import {Vector3} from 'three';

/** Адлегласць да паверхні: адмоўная ўнутры цела. */
export type Sdf = (x: number, y: number, z: number) => number;
export type Bounds = {min: [number, number, number]; max: [number, number, number]};
export type NetMesh = {positions: number[]; normals: number[]; indices: number[]};

export const smoothMin = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

/** Адлегласць да капсулы з рознымі радыусамі на канцах. */
export const capsule = (x: number, y: number, z: number, a: readonly number[], b: readonly number[], ra: number, rb: number) => {
  const [bx, by, bz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const [px, py, pz] = [x - a[0], y - a[1], z - a[2]];
  const len = bx * bx + by * by + bz * bz;
  const t = len ? Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / len)) : 0;
  return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t);
};

export const ellipsoid = (x: number, y: number, z: number, c: readonly number[], r: readonly number[]) => {
  const [px, py, pz] = [x - c[0], y - c[1], z - c[2]];
  const k0 = Math.hypot(px / r[0], py / r[1], pz / r[2]);
  const k1 = Math.hypot(px / r[0] ** 2, py / r[1] ** 2, pz / r[2] ** 2);
  return k1 ? (k0 * (k0 - 1)) / k1 : -Math.min(...r);
};

export const sdfNormal = (sdf: Sdf, x: number, y: number, z: number, target = new Vector3()) => {
  const e = 0.0015;
  return target
    .set(sdf(x + e, y, z) - sdf(x - e, y, z), sdf(x, y + e, z) - sdf(x, y - e, z), sdf(x, y, z + e) - sdf(x, y, z - e))
    .normalize();
};

/** Ператварае аб'ём у гладкую сетку трохвугольнікаў (naive surface nets). */
export const surfaceNet = (sdf: Sdf, {min, max}: Bounds, step: number): NetMesh => {
  const n = [0, 1, 2].map((i) => Math.ceil((max[i] - min[i]) / step) + 1);
  const id = (i: number, j: number, k: number) => i + n[0] * (j + n[1] * k);
  const values = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++)
    for (let j = 0; j < n[1]; j++)
      for (let i = 0; i < n[0]; i++) values[id(i, j, k)] = sdf(min[0] + i * step, min[1] + j * step, min[2] + k * step);

  const cell = new Int32Array(values.length).fill(-1);
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const normal = new Vector3();
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [c & 1, (c >> 1) & 1, (c >> 2) & 1]);
  const edges = corners.flatMap((_, a) => [1, 2, 4].filter((bit) => !(a & bit)).map((bit) => [a, a | bit]));

  for (let k = 0; k < n[2] - 1; k++)
    for (let j = 0; j < n[1] - 1; j++)
      for (let i = 0; i < n[0] - 1; i++) {
        const v = corners.map(([a, b, c]) => values[id(i + a, j + b, k + c)]);
        let count = 0;
        const sum = [0, 0, 0];
        for (const [a, b] of edges) {
          if (v[a] < 0 === v[b] < 0) continue;
          const t = v[a] / (v[a] - v[b]);
          for (let axis = 0; axis < 3; axis++) sum[axis] += corners[a][axis] + (corners[b][axis] - corners[a][axis]) * t;
          count++;
        }
        if (!count) continue;
        const [x, y, z] = [i, j, k].map((base, axis) => min[axis] + (base + sum[axis] / count) * step);
        cell[id(i, j, k)] = positions.length / 3;
        positions.push(x, y, z);
        sdfNormal(sdf, x, y, z, normal);
        normals.push(normal.x, normal.y, normal.z);
      }

  const quad = (inside: boolean, a: number, b: number, c: number, d: number) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (inside) indices.push(a, b, c, a, c, d);
    else indices.push(a, c, b, a, d, c);
  };
  for (let k = 1; k < n[2] - 1; k++)
    for (let j = 1; j < n[1] - 1; j++)
      for (let i = 1; i < n[0] - 1; i++) {
        const inside = values[id(i, j, k)] < 0;
        const at = (a: number, b: number, c: number) => cell[id(i - a, j - b, k - c)];
        if (inside !== values[id(i + 1, j, k)] < 0) quad(inside, at(0, 1, 1), at(0, 0, 1), at(0, 0, 0), at(0, 1, 0));
        if (inside !== values[id(i, j + 1, k)] < 0) quad(inside, at(1, 0, 1), at(1, 0, 0), at(0, 0, 0), at(0, 0, 1));
        if (inside !== values[id(i, j, k + 1)] < 0) quad(inside, at(1, 1, 0), at(0, 1, 0), at(0, 0, 0), at(1, 0, 0));
      }
  return {positions, normals, indices};
};
