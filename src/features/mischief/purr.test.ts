import {describe, expect, it} from 'vitest';
import {createPurrSamples, PURR_LENGTH} from './purr';

const RATE = 24000;
let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const samples = createPurrSamples(RATE, random);
const loudness = (from: number, to: number) => Math.sqrt(samples.slice(from * RATE, to * RATE).reduce((sum, x) => sum + x * x, 0) / ((to - from) * RATE));

describe('мурчанне', () => {
  it('ідзе па крузе без шчаўчка', () => {
    expect(samples).toHaveLength(Math.ceil(PURR_LENGTH * RATE));
    expect(samples.every(Number.isFinite)).toBe(true);
    expect(Math.abs(samples[0])).toBeLessThan(0.01);
    expect(Math.abs(samples[samples.length - 1])).toBeLessThan(0.01);
  });
  it('дыхае: на выдыху гучней, паміж подыхамі цішыня', () => {
    expect(loudness(1.7, 2.2)).toBeGreaterThan(loudness(0.35, 0.8));
    expect(loudness(1.17, 1.22)).toBeLessThan(loudness(0.35, 0.8) * 0.1);
  });
  it('дрыжыць мякка: без рэзкіх удараў, як у верталёта', () => {
    // гучнасць кожных 5 мс пасярод выдыху
    const steps = Array.from({length: 100}, (_, i) => loudness(1.7 + i * 0.005, 1.705 + i * 0.005));
    const mean = steps.reduce((a, b) => a + b) / steps.length;
    expect(Math.max(...steps) / mean).toBeLessThan(2.6);
  });
});
