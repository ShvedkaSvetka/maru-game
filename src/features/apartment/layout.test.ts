import {describe, expect, it} from 'vitest';
import {isInside, pushOut} from '../../shared/collision';
import {findPath} from '../../shared/path';
import {BEDS, DESK, HUMIDIFIER, OBSTACLES, SCARF_HOME, WALK_AREA} from './layout';
import {ROOM_NAMES, ROOMS, roomAt} from './plan';

const RADIUS = 0.12;
/** Нізкае, як латок, кот пераступае. */
const CAT_OBSTACLES = OBSTACLES.filter(({top}) => top === undefined || top > 0.14);
/** Вольныя пункты пакоя, дзе можа стаяць кот. */
const freeSpots = (name: (typeof ROOM_NAMES)[number]) =>
  ROOMS[name].rects.flatMap((r) => {
    const spots = [];
    for (let x = r.minX + RADIUS; x <= r.maxX - RADIUS; x += 0.1) for (let z = r.minZ + RADIUS; z <= r.maxZ - RADIUS; z += 0.1) spots.push({x, z});
    return spots.filter((p) => OBSTACLES.every((o) => pushOut(p, RADIUS, o) === p));
  });

describe('кватэра паводле чарцяжа', () => {
  it.each(ROOM_NAMES)('плошча пакоя %s супадае з табліцай чарцяжа', (name) => {
    const area = ROOMS[name].rects.reduce((sum, r) => sum + (r.maxX - r.minX) * (r.maxZ - r.minZ), 0);
    expect(Math.abs(area - ROOMS[name].area)).toBeLessThanOrEqual(0.3);
  });
  it.each(ROOM_NAMES)('з любога вольнага месца пакоя %s ёсць дарога да ложка', (name) => {
    const spots = freeSpots(name);
    expect(spots.length).toBeGreaterThan(5);
    const stuck = spots.filter((p, i) => i % 7 === 0 && !findPath(p, BEDS.marusia[0].entrances[0], RADIUS * 0.95, CAT_OBSTACLES, WALK_AREA));
    expect(stuck).toEqual([]);
  });
  it('месцы для сну ляжаць на мэблі, а падыходы да іх вольныя', () => {
    for (const {place, entrances} of Object.values(BEDS).flat()) {
      expect(OBSTACLES.some((o) => o.top !== undefined && Math.abs(o.top - place.y) < 0.02 && isInside(place, o))).toBe(true);
      for (const p of entrances) expect(OBSTACLES.filter((o) => pushOut(p, RADIUS * 0.95, o) !== p)).toEqual([]);
    }
  });
  it('паміж канапай і батарэяй кот праходзіць', () => {
    // ад балкона ўздоўж шторы і батарэі да стала, а не вакол усёй канапы
    const path = findPath({x: -1.4, z: 0.3}, {x: 0, z: 0.25}, RADIUS * 0.95, OBSTACLES, WALK_AREA);
    expect(path && Math.max(...path.map(({z}) => z))).toBeLessThan(0.5);
  });
  it('увільгатняльнік стаіць насупраць працоўнага стала, а вакол яго ёсць месца для ката і хусткі', () => {
    const {x, z} = HUMIDIFIER;
    expect(roomAt(HUMIDIFIER)).toBe('bedroom');
    expect(Math.abs(z - (DESK.minZ + DESK.maxZ) / 2)).toBeLessThan(0.15);
    const others = CAT_OBSTACLES.filter((o) => !isInside(HUMIDIFIER, o));
    for (let i = 0; i < 12; i++) {
      const p = {x: x + Math.cos((i * Math.PI) / 6) * 0.4, z: z + Math.sin((i * Math.PI) / 6) * 0.4};
      expect(others.filter((o) => pushOut(p, RADIUS * 0.95, o) !== p)).toEqual([]);
    }
    // хустку нясуць з канапы
    expect(findPath({x: SCARF_HOME.x, z: SCARF_HOME.z + 0.42}, {x: x + 0.4, z}, RADIUS * 0.95, CAT_OBSTACLES, WALK_AREA)).not.toBeNull();
  });
  it('пазнае пакой па пункце, а ў дзвярах — ніякі', () => {
    expect(roomAt({x: -4, z: 2})).toBe('bedroom');
    expect(roomAt({x: 1.5, z: 5})).toBe('bathroom');
    expect(roomAt({x: -2.75, z: 4})).toBeNull();
  });
});
