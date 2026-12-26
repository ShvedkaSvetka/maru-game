import {describe, expect, it} from 'vitest';
import {OBSTACLES, WALK_AREA} from '../apartment';
import {annoy, comeHome, createMood, leave} from '../mischief/mood';
import {createOwner, stepOwner} from './owner';
import type {Owner, OwnerWorld} from './owner';
import {STATIONS} from './stations';
import {isDoorHeld, isDressed, isOut, WALKS} from './walk';

const DT = 1 / 60;
/** Дзверы адчыняюцца за паўсекунды, як у кватэры. */
const live = (start: Owner, isDone: (owner: Owner) => boolean, seconds: number, world: Partial<OwnerWorld> = {}) => {
  let owner = start;
  let door = 0;
  let time = 0;
  for (; time < seconds && !isDone(owner); time += DT) {
    door = Math.min(1, Math.max(0, door + (isDoorHeld(owner.walk, owner.position.z) ? 2 : -2) * DT));
    owner = stepOwner(owner, {cats: [], anger: 0, isEvening: false, door, obstacles: OBSTACLES, area: WALK_AREA, ...world}, DT);
  }
  return {owner, time};
};
const soon = (): Owner => ({...createOwner('work'), walk: {stage: 'home', time: 0, since: WALKS.every}});

describe('шпацыр хазяйкі', () => {
  it('апранаецца каля дзвярэй, выходзіць і вяртаецца да справы', () => {
    const dressed = live(soon(), ({walk}) => isDressed(walk), 25).owner;
    expect(dressed.position).toEqual(STATIONS.walk.stand);
    const away = live(dressed, ({walk}) => walk.stage === 'away', 12).owner;
    expect(away.walk.stage).toBe('away');
    const back = live(away, ({walk}) => !isOut(walk), WALKS.away + 12);
    expect(back.owner.position.z).toBeCloseTo(STATIONS.walk.stand.z);
    const home = live(back.owner, ({walk, place}) => walk.stage === 'home' && place === 'work', 30).owner;
    expect(home.place).toBe('work');
    expect(isDressed(home.walk)).toBe(false);
  });

  it('не ідзе, пакуль злуецца або чакае кур\'ера', () => {
    expect(live(soon(), () => false, 3, {anger: 60}).owner.walk.stage).toBe('home');
    expect(live(soon(), () => false, 3, {summons: 'door'}).owner.walk.stage).toBe('home');
  });

  it('пакуль яе няма, шкоды збіраюцца, а злуецца яна, калі вернецца', () => {
    let mood = leave(createMood());
    for (let i = 0; i < 12; i++) mood = annoy(mood, 'toy');
    expect(mood.anger).toBe(0);
    expect(comeHome(mood).anger).toBeGreaterThan(20);
    expect(comeHome(leave(createMood())).anger).toBe(0);
  });
});
