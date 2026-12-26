import {Group} from 'three';
import {describe, expect, it} from 'vitest';
import {PERCH, TOILET_BOWL} from '../apartment';
import {createToiletLid} from '../apartment/doors';
import type {CatName} from '../art-style';
import {createDrops} from '../curiosities/drops';
import {createFishing} from '../curiosities/fish';
import type {Prankster} from '../mischief';
import {createFishSoup, RETURN, TAKE} from './fish-soup';

const DT = 1 / 60;
const cat = (x: number, z: number, more: Partial<Prankster> = {}): Prankster => ({name: 'marusia', position: {x, z}, heading: 0, height: 0, speed: 0, isFlying: false, isAsleep: false, canReach: true, isAngry: false, ...more});
const COOK = {position: {x: 0.93, z: 0.35}, canTake: true, isAtStove: false};
const WATER = {x: TOILET_BOWL.x, y: 0.4, z: TOILET_BOWL.z};
const create = ({isFull = false, isOver = false} = {}) => {
  const gone: number[] = [];
  const soup = createFishSoup({hit: () => {}, onGone: (fish) => gone.push(fish), isOverWater: () => isOver, isMouthFull: () => isFull}, {object: new Group(), setOpen: () => {}, update: () => {}});
  const run = (cats: Prankster[], seconds: number, cook = COOK, isBoiling = false) => {
    for (let t = 0; t < seconds; t += DT) soup.step(DT, cats, cook, isBoiling);
  };
  return {soup, gone, run};
};

describe('уха', () => {
  it('злоўленая рыбка з вады трапляе ў зубы, а потым вяртаецца ва ўнітаз', () => {
    const lid = createToiletLid();
    const caught: CatName[] = [];
    const fishing = createFishing(lid, createDrops(), () => {}, (by) => caught.push(by) > 0);
    const perched = {...cat(PERCH.x, PERCH.z, {height: PERCH.y, heading: PERCH.heading}), isStill: true};
    const wait = (seconds: number) => {
      for (let t = 0; t < seconds; t += DT) {
        lid.update(DT);
        fishing.step(DT);
      }
    };
    fishing.offers({...cat(TOILET_BOWL.x - 0.45, TOILET_BOWL.z), isStill: true}, [])[0].act();
    const catchAll = (count: number) => {
      for (let i = 0; caught.length < count && i < 600; i++) {
        wait(0.1);
        const [offer] = fishing.offers(perched, []);
        if (offer?.label === 'злавіць рыбку') offer.act();
      }
    };
    catchAll(3);
    expect(caught).toEqual(['marusia', 'marusia', 'marusia']);
    wait(10);
    expect(fishing.offers(perched, [])[0].label).toBe('пабоўтаць лапай');
    fishing.giveBack(1);
    catchAll(4);
    expect(caught.length).toBe(4);
  });
  it('каля хазяйкі рыбка пераходзіць да яе, адзін раз', () => {
    const {soup, run} = create();
    expect(soup.take('marusia', 0, WATER)).toBe(true);
    run([cat(-1.4, 3)], 5);
    expect([soup.isHolding('marusia'), soup.takeGift()]).toEqual([true, null]);
    run([cat(1.3, 0.5)], TAKE.time + 0.1);
    expect([soup.isHolding('marusia'), soup.takeGift(), soup.takeGift()]).toEqual([false, 'marusia', null]);
  });
  it('пакуль хазяйкі няма дома, рыбка застаецца ў ката', () => {
    const {soup, run} = create();
    soup.take('timka', 0, WATER);
    run([cat(1.3, 0.5, {name: 'timka'})], 3, {...COOK, canTake: false});
    expect(soup.isHolding('timka')).toBe(true);
  });
  it('рыбку, кінутую каля хазяйкі, яна падымае сама', () => {
    const {soup, run} = create();
    const away = cat(-1.4, 3, {name: 'timka'});
    soup.take('timka', 0, WATER);
    soup.release({...away, position: {x: 1.3, z: 0.5}});
    run([away], 0.6);
    expect(soup.takeGift()).toBe('timka');
  });
  it('рыбку можна кінуць і зноў узяць, а забытая вяртаецца ў ваду', () => {
    const {soup, gone, run} = create();
    const marusia = cat(-1.4, 3);
    soup.take('marusia', 2, WATER);
    expect(soup.teeth(marusia, COOK)[0].label).toBe('кінуць рыбку');
    soup.teeth(marusia, COOK)[0].act();
    run([marusia], 1);
    const [pick] = soup.teeth(marusia, COOK);
    expect(pick.label).toBe('узяць рыбку');
    pick.act();
    expect(soup.isHolding('marusia')).toBe(true);
    soup.release(marusia);
    run([marusia], RETURN.floor + 1);
    expect([soup.teeth(marusia, COOK), gone]).toEqual([[], [2]]);
  });
  it('над вадой рыбка падае назад, а з поўнымі зубамі яе не ўзяць', () => {
    const over = create({isOver: true});
    over.soup.take('marusia', 1, WATER);
    over.soup.release(cat(PERCH.x, PERCH.z));
    expect(over.gone).toEqual([1]);
    expect(create({isFull: true}).soup.take('marusia', 1, WATER)).toBe(false);
  });
  it('каля пліты рыбка ідзе ў каструлю, і праз час плавае новая', () => {
    const {soup, gone, run} = create();
    soup.take('marusia', 0, WATER);
    run([cat(1.3, 0.5)], 2);
    run([cat(1.3, 0.5)], RETURN.pot - 5, {...COOK, isAtStove: true}, true);
    expect(gone).toEqual([]);
    run([cat(1.3, 0.5)], 10, {...COOK, isAtStove: true}, true);
    expect(gone).toEqual([0]);
  });
});
