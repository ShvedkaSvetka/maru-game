import {capsule} from './surface-net';

export type SkinLimb<Bone extends string> = {bone: Bone; a: readonly number[]; b: readonly number[]; ra: number; rb: number};

/** Якія косткі цягнуць за сабой кожны пункт сеткі: чатыры бліжэйшыя, softness — наколькі мяккі згін. */
export const skinWeights = <Bone extends string>(positions: readonly number[], limbs: readonly SkinLimb<Bone>[], names: readonly Bone[], softness: number) => {
  const index: number[] = [];
  const weight: number[] = [];
  for (let i = 0; i < positions.length; i += 3) {
    const nearest = new Map<number, number>();
    for (const l of limbs) {
      const bone = names.indexOf(l.bone);
      nearest.set(bone, Math.min(nearest.get(bone) ?? 1, capsule(positions[i], positions[i + 1], positions[i + 2], l.a, l.b, l.ra, l.rb)));
    }
    const sorted = [...nearest].sort((a, b) => a[1] - b[1]).slice(0, 4);
    const weights = sorted.map(([, d]) => Math.exp(-(d - sorted[0][1]) / softness));
    const sum = weights.reduce((a, b) => a + b);
    for (let k = 0; k < 4; k++) {
      index.push(sorted[k]?.[0] ?? 0);
      weight.push((weights[k] ?? 0) / sum);
    }
  }
  return {index, weight};
};
