import {describe, expect, it, vi} from 'vitest';
import {OBSTACLES} from '../apartment';
import type {Extra, Prankster} from '../mischief';
import {pickTargets} from '../mischief/paw';
import {isInside} from '../../shared/collision';
import {FIELDS, SUNBEAM} from './sunbeam';
import {SHOW_TIME} from './fireworks';
import {createSurprises, PAUSE} from './surprises';

const DT = 1 / 60;
const cat = (x: number, z: number, more: Partial<Prankster> = {}): Prankster => ({name: 'marusia', position: {x, z}, heading: 0, height: 0, speed: 0, isFlying: false, isAsleep: false, canReach: true, isAngry: false, ...more});
const start = () => {
  const world = {hit: vi.fn(), say: vi.fn(), glow: null};
  const game = createSurprises(world);
  const run = (seconds: number, cats: Prankster[], isDay = true) => {
    for (let t = 0; t < seconds; t += DT) game.step(DT, cats, isDay);
  };
  return {game, world, run};
};

describe('неспадзянкі', () => {
  it('удзень у пакой ката заскоквае сонечны зайчык, і яго можна злавіць', () => {
    const {game, run} = start();
    run(PAUSE.first + 0.1, [cat(-0.3, 3.8)]);
    expect(game.sunbeam.isHere).toBe(true);
    for (let i = 0; i < 60 && game.sunbeam.isHere; i++) {
      const {x, z} = game.sunbeam.at;
      const by = cat(x, z - 0.35);
      run(DT, [by]);
      (pickTargets(by, game.offersOf('marusia')).left as Extra | null)?.act();
      run(0.3, [by]);
    }
    expect(game.caught).toBe(SUNBEAM.catches);
    expect(game.sunbeam.isHere).toBe(false);
  });
  it('зайчык скача толькі па вольнай падлозе', () => {
    for (const {minX, maxX, minZ, maxZ} of FIELDS)
      for (const x of [minX, (minX + maxX) / 2, maxX]) for (const z of [minZ, (minZ + maxZ) / 2, maxZ]) expect(OBSTACLES.filter((o) => isInside({x, z}, o))).toEqual([]);
  });
  it('калі ўсе спяць, зайчыка няма', () => {
    const {game, run} = start();
    run(PAUSE.first + 0.1, [cat(-4.2, 2.5, {isAsleep: true, height: 0.52})]);
    expect(game.sunbeam.isHere).toBe(false);
  });
  it('увечары замест зайчыка салют, і ён канчаецца', () => {
    const {game, world, run} = start();
    run(PAUSE.first + 0.1, [cat(-0.3, 3.8)], false);
    expect([game.sunbeam.isHere, game.fireworks.isOn]).toEqual([false, true]);
    expect(world.say).toHaveBeenCalledWith('owner', 'З Новым годам, каты!');
    run(SHOW_TIME + 3, [], false);
    expect(game.fireworks.isOn).toBe(false);
  });
});
