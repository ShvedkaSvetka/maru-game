import {describe, expect, it} from 'vitest';
import {createLull, LULL} from './lull';

const DT = 1 / 60;
/** Праз колькі секунд пачаўся сон. null — не пачаўся за хвіліну. */
const waitFor = (lull: ReturnType<typeof createLull>, asleep: (time: number) => number, isMoving: (time: number) => boolean = () => false) => {
  for (let time = 0; time < 60; time += DT) if (lull.step(DT, asleep(time), isMoving(time))) return time;
  return null;
};

describe('калі пачынаецца сон', () => {
  it('абодва спяць — сон пачынаецца сам', () => {
    expect(waitFor(createLull(), () => 2)).toBeCloseTo(LULL.doze, 1);
  });

  it('другі кот не лёг — той, хто заснуў, чакае яго нядоўга', () => {
    const lull = createLull();
    lull.call();
    expect(waitFor(lull, (time) => (time > 3 ? 1 : 0))).toBeCloseTo(3 + LULL.friend, 1);
  });

  it('ніхто не дайшоў да ложка — сон усё роўна пачынаецца', () => {
    const lull = createLull();
    lull.call();
    expect(waitFor(lull, () => 0)).toBeCloseTo(LULL.most, 1);
  });

  it('паўторны кліч не падаўжае чаканне', () => {
    const lull = createLull();
    lull.call();
    expect(waitFor(lull, () => {
      lull.call();
      return 0;
    })).toBeCloseTo(LULL.most, 1);
  });

  it('не клікалі, і спіць толькі адзін — сну няма', () => {
    expect(waitFor(createLull(), () => 1)).toBeNull();
  });

  it('гулец пабег гуляць — кліч адмяняецца', () => {
    const lull = createLull();
    lull.call();
    expect(waitFor(lull, () => 1, (time) => time > 1 && time < 1.1)).toBeNull();
    expect(lull.isCalled).toBe(false);
  });
});
