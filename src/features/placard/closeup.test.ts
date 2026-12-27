import {describe, expect, it} from 'vitest';
import {CLOSEUP, growthAt} from './closeup';

describe('плакат буйна', () => {
  it('вырастае, вісіць хаця б тры секунды і вяртаецца да ката', () => {
    const DT = 1 / 60;
    const shares = Array.from({length: Math.round(CLOSEUP / DT) + 1}, (_, i) => growthAt(i * DT));
    expect([shares[0], growthAt(CLOSEUP)]).toEqual([0, 0]);
    expect(shares.filter((share) => share === 1).length * DT).toBeGreaterThan(3);
    // без скачкоў
    for (let i = 1; i < shares.length; i++) expect(Math.abs(shares[i] - shares[i - 1])).toBeLessThan(0.06);
  });
});
