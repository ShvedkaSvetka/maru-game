import {describe, expect, it, vi} from 'vitest';
import {createQuality, RATIOS} from './quality';

const run = (fps: number, seconds: number, screen = 2) => {
  const apply = vi.fn();
  const quality = createQuality(screen, apply);
  for (let i = 0; i < fps * seconds; i++) quality.tick(1 / fps);
  return {apply, quality};
};

describe('выразнасць', () => {
  it('не мяняецца, калі гульня ідзе плаўна', () => {
    expect(run(60, 10).apply.mock.calls).toEqual([[RATIOS[0]]]);
  });
  it('зніжаецца да мінімуму, калі кадраў увесь час мала', () => {
    expect(run(30, 20).apply).toHaveBeenLastCalledWith(RATIOS[RATIOS.length - 1]);
  });
  it('не большая за выразнасць экрана', () => {
    expect(run(60, 1, 1).apply).toHaveBeenLastCalledWith(1);
  });
  it('не зважае на адзінкавыя паўзы і вяртаецца пасля скіду', () => {
    const {apply, quality} = run(60, 1);
    quality.tick(3);
    expect(apply).toHaveBeenCalledTimes(1);
    quality.reset();
    expect(apply).toHaveBeenLastCalledWith(RATIOS[0]);
  });
});
