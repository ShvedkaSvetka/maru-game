import {CylinderGeometry, Group, Mesh, PlaneGeometry, Shape, ShapeGeometry} from 'three';
import {isInside} from '../../shared/collision';
import {BASIN} from '../apartment';
import {NO_INK_LAYER, toon} from '../art-style';
import type {CatName} from '../art-style';
import type {Extra, Trick} from '../mischief';
import type {Drops} from './drops';
import type {Hit, Visitor} from './types';

const CENTER = {x: (BASIN.minX + BASIN.maxX) / 2, z: (BASIN.minZ + BASIN.maxZ) / 2} as const;
const EDGE = 0.905;
const FULL = 0.112;
/** За колькі секунд мыйка напаўняецца, сыходзіць вада і высыхае лужына. */
export const FILL_TIME = 7;
const DRAIN_TIME = 3;
const SPILL_TIME = 4;
const DRY_TIME = 14;
/** Столькі секунд бяжыць вада, перш чым хазяйка пачуе. */
export const HEARS_AFTER = 13;
/** Вады хапае, каб купацца. */
const DEEP = 0.35;
const TAP = {x: 1.98, y: 1.1, z: 2.76} as const;
const SPOUT = {x: 1.98, y: 1.165, z: 2.65} as const;

/** Мыйка на кухні: кран, вада, купанне і лужына. */
export const createBath = (drops: Drops, hit: Hit, annoy: (trick: Trick, by: CatName) => void) => {
  const object = new Group();
  const wet = (opacity: number) => toon('#8fd3ea', {transparent: true, opacity, depthWrite: false});
  const water = new Mesh(new PlaneGeometry(BASIN.maxX - BASIN.minX - 0.024, BASIN.maxZ - BASIN.minZ - 0.024), wet(0.66));
  water.rotation.x = -Math.PI / 2;
  const stream = new Mesh(new CylinderGeometry(0.008, 0.01, 1, 12), wet(0.75));
  /** Лужына з няроўным краем. */
  const pool = (x: number, y: number, z: number, long: number, wide: number) => {
    const edge = new Shape();
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const r = 0.82 + Math.sin(a * 3 + x * 7) * 0.1 + Math.sin(a * 5 + z * 9) * 0.07;
      edge[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
    }
    const mesh = new Mesh(new ShapeGeometry(edge), toon('#6cbfe8', {transparent: true, opacity: 0.42, depthWrite: false}));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, y, z);
    return {mesh, long, wide};
  };
  const pools = [pool(1.72, 0.004, 1.95, 0.5, 0.3), pool(2.12, 0.004, 2.02, 0.26, 0.2), pool(1.62, EDGE + 0.004, 2.42, 0.17, 0.13), pool(2.32, EDGE + 0.004, 2.5, 0.13, 0.16)];
  for (const mesh of [water, stream, ...pools.map((p) => p.mesh)]) {
    mesh.layers.set(NO_INK_LAYER);
    object.add(mesh);
  }

  let isRunning = false;
  /** Хто адкрыў кран: патоп на яго сумленні. */
  let opener: CatName = 'marusia';
  let level = 0;
  /** Лужына вакол мыйкі, ад 0 да 1. */
  let spill = 0;
  let since = 0;
  let isDraining = false;
  let isFlooded = false;
  let baths = 0;
  /** Колькі секунд кот у вадзе. Адно купанне — адна шкода. */
  let soaking = 0;
  let dry = 9;
  let sprinkle = 0;
  let time = 0;

  const isIn = (cat: Visitor) => level > DEEP && !cat.isFlying && cat.height < EDGE - 0.03 && cat.height > 0.5 && isInside(cat.position, {kind: 'box', ...BASIN});
  const show = () => {
    const depth = level * FULL;
    water.visible = level > 0.01;
    water.position.set(CENTER.x, BASIN.bottom + 0.004 + depth + Math.sin(time * 5) * 0.0015, CENTER.z);
    stream.visible = isRunning;
    const low = BASIN.bottom + depth;
    stream.scale.y = SPOUT.y - low;
    stream.position.set(SPOUT.x, (SPOUT.y + low) / 2, SPOUT.z);
    for (const {mesh, long, wide} of pools) {
      mesh.visible = spill > 0.02;
      mesh.scale.set(long * Math.sqrt(spill), wide * Math.sqrt(spill), 1);
    }
  };
  show();

  return {
    object,
    get baths() {
      return baths;
    },
    get level() {
      return level;
    },
    get spill() {
      return spill;
    },
    get isRunning() {
      return isRunning;
    },
    isIn,
    /** Вада на падлозе ці кот у мыйцы. */
    get isMess() {
      return soaking > 1 && dry === 0 ? true : spill > 0.3;
    },
    /** Ці трэба хазяйцы бегчы на кухню. */
    get isAlarming() {
      return (isRunning && (since > HEARS_AFTER || isFlooded)) || (isDraining && level > 0);
    },
    offers: (cat: Visitor): Extra[] => (cat.height < 0.6 || cat.position.z < 2 || cat.position.x < 1.2 ? [] : [{at: TAP, radius: 0.07, label: isRunning ? 'закрыць кран' : 'адкрыць кран', act: () => {
      isRunning = !isRunning;
      opener = cat.name;
      isDraining = false;
      since = 0;
      hit('clink', 1);
      return null;
    }}]),
    /** isOwnerHere — хазяйка дайшла да мыйкі: закрывае кран, а калі кот вылез, спускае ваду. */
    step: (dt: number, cats: readonly Visitor[], isOwnerHere: boolean) => {
      time += dt;
      const bather = cats.find(isIn);
      if (isRunning) since += dt;
      if (isOwnerHere && isRunning) {
        isRunning = false;
        isDraining = true;
        hit('clink', 1);
      }
      if (isRunning) level = Math.min(1, level + dt / FILL_TIME);
      if (isDraining && !bather) level = Math.max(0, level - dt / DRAIN_TIME);
      if (level === 0) isDraining = isFlooded = false;
      if (isRunning && level === 1) {
        spill = Math.min(1, spill + dt / SPILL_TIME);
        if (spill > 0.5 && !isFlooded) {
          isFlooded = true;
          annoy('flood', opener);
        }
      } else if (!bather) spill = Math.max(0, spill - dt / DRY_TIME);

      sprinkle -= dt;
      if (bather) {
        dry = 0;
        soaking += dt;
        if (soaking > 1 && soaking - dt <= 1) {
          baths++;
          annoy('bath', bather.name);
        }
        if (sprinkle <= 0) {
          const isLively = bather.speed > 0.08;
          sprinkle = isLively ? 0.16 : 0.7;
          drops.burst({x: bather.position.x, y: BASIN.bottom + level * FULL, z: bather.position.z}, isLively ? 14 : 7, isLively ? 1.9 : 1.3, isLively ? 0 : BASIN.bottom, 0.15);
          hit('splash', isLively ? 1.2 : 0.6);
          // частка вады пырскае на падлогу
          spill = Math.min(1, spill + (isLively ? 0.05 : 0.02));
        }
      } else {
        dry += dt;
        // выскачыў на хвілінку — тое самае купанне
        if (dry > 3) soaking = 0;
        if (isRunning && level === 1 && sprinkle <= 0) {
          sprinkle = 0.12;
          drops.burst({x: 1.55 + Math.random() * 0.5, y: EDGE, z: 2.25}, 3, 0.3, 0, 0.04);
        }
      }
      show();
    },
    tidy: () => {
      isRunning = isDraining = isFlooded = false;
      level = spill = since = baths = soaking = 0;
      show();
    },
  };
};
/** Кадр, у якім відаць ката ў мыйцы цалкам. */
export const BATH_VIEW = {at: {x: CENTER.x, y: 1.02, z: CENTER.z}, angle: 0.92, pitch: 0.42, distance: 1.25} as const;
