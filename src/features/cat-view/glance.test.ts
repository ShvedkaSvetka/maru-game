import {describe, expect, it} from 'vitest';
import {easeGlance, lookAt} from './glance';

describe('позірк на рэч', () => {
  const eye = {x: 0, y: 1, z: 0};
  it('паварочваецца да рэчы збоку і апускаецца, калі яна на падлозе', () => {
    expect(lookAt(eye, 0, {x: 0.5, y: 1, z: 0.5})).toEqual({yaw: expect.closeTo(Math.PI / 4), pitch: expect.closeTo(0)});
    expect(lookAt(eye, 0, {x: 0, y: 0.5, z: 0.5}).pitch).toBeCloseTo(Math.PI / 4);
    expect(lookAt(eye, 0, {x: 0, y: 1.2, z: 0.5}).pitch).toBeLessThan(0);
  });
  it('не выкручвае шыю да рэчы за спінай', () => expect(Math.abs(lookAt(eye, 0, {x: 0.1, y: 0, z: -1}).yaw)).toBeLessThan(1.2));
  it('плаўна глядзіць на рэч і плаўна вяртаецца', () => {
    let glance = {yaw: 0, pitch: 0};
    for (let i = 0; i < 30; i++) glance = easeGlance(glance, {yaw: 1, pitch: 0.5}, 1 / 60);
    expect(glance.yaw).toBeGreaterThan(0.95);
    for (let i = 0; i < 120; i++) glance = easeGlance(glance, null, 1 / 60);
    expect(glance.pitch).toBeLessThan(0.01);
  });
});
