import {Group, Mesh, SphereGeometry} from 'three';
import {bake, box, cylinder, DISHES} from '../apartment';
import {toon} from '../art-style';
import type {Extra, Prankster} from '../mischief';
import type {World} from './types';

export const PORTIONS = 4;
/** Рот ката над стальніцай, таму кропка «з'есці» крыху вышэй за талерку. */
const BITE_HEIGHT = 0.15;

/** Салата ў місцы на ножцы. */
const createSalad = () => {
  const object = new Group();
  const bowl = new Group();
  bowl.add(cylinder(0.05, 0.055, 0.012, [0, 0, 0], '#dfe7e4'), cylinder(0.016, 0.02, 0.05, [0, 0.01, 0], '#dfe7e4'), cylinder(0.098, 0.055, 0.045, [0, 0.055, 0], '#eef3f1'));
  object.add(bake(bowl));
  const portions = Array.from({length: PORTIONS}, (_, k) => {
    const part = new Group();
    const angle = (k / PORTIONS) * Math.PI * 2 + 0.4;
    const mound = new Mesh(new SphereGeometry(1, 16, 12), toon('#f3ead0'));
    mound.scale.set(0.05, 0.034, 0.05);
    mound.position.set(Math.cos(angle) * 0.036, 0.1, Math.sin(angle) * 0.036);
    part.add(mound);
    // гарошак, морква, агурок, каўбаса
    for (let i = 0; i < 16; i++) {
      const [a, r] = [i * 2.4, Math.sqrt((i + 0.5) / 16)];
      const [x, z] = [mound.position.x + Math.cos(a) * r * 0.046, mound.position.z + Math.sin(a) * r * 0.046];
      const y = 0.1 + 0.034 * Math.sqrt(Math.max(0, 1 - r * r * 0.92));
      if (i % 4 === 0) {
        const pea = new Mesh(new SphereGeometry(0.006, 8, 6), toon('#7fae4a'));
        pea.position.set(x, y, z);
        part.add(pea);
      } else {
        const cube = box([0.01, 0.009, 0.01], [x, y - 0.004, z], ['#ee8f3c', '#8fbf6a', '#e39a94'][i % 3], 0.002);
        cube.rotation.set(i, i * 1.3, 0);
        part.add(cube);
      }
    }
    object.add(bake(part));
    return part;
  });
  return {object, portions};
};
/** Бутэрброды з чырвонай рыбай на двух'ярусным стаяку. */
const createSnacks = () => {
  const object = new Group();
  const stand = new Group();
  stand.add(cylinder(0.11, 0.1, 0.01, [0, 0, 0], '#e8d9b8'), cylinder(0.006, 0.006, 0.15, [0, 0, 0], '#d9b27a'), cylinder(0.068, 0.06, 0.008, [0, 0.085, 0], '#e8d9b8'));
  object.add(bake(stand));
  const portions = Array.from({length: PORTIONS}, (_, k) => {
    const part = new Group();
    // па два ўнізе і па адным наверсе
    for (const [reach, y, turn] of [[0.075, 0.01, 0], [0.075, 0.01, 0.8], [0.04, 0.093, 0.4]]) {
      const angle = (k / PORTIONS) * Math.PI * 2 + turn;
      const snack = new Group();
      snack.add(box([0.036, 0.012, 0.046], [0, 0, 0], '#d9a865', 0.004), box([0.034, 0.004, 0.044], [0, 0.012, 0], '#fbf3df', 0.001), box([0.03, 0.007, 0.036], [0, 0.015, 0], '#f0764f', 0.003));
      snack.position.set(Math.cos(angle) * reach, y, Math.sin(angle) * reach);
      snack.rotation.y = -angle + Math.PI / 2;
      part.add(snack);
    }
    object.add(bake(part));
    return part;
  });
  return {object, portions};
};

/** Святочныя стравы на стальніцы: кот есць іх зубамі, а хазяйка злуецца. */
export const createDishes = ({annoy, say, onEat, hit}: World) => {
  const object = new Group();
  const dishes = [{...DISHES[0], ...createSalad(), label: 'з\'есці салату', words: 'Салата!'}, {...DISHES[1], ...createSnacks(), label: 'з\'есці бутэрброд', words: 'Рыбка!'}].map((dish) => ({...dish, left: PORTIONS}));
  const show = () => {
    for (const {portions, left} of dishes) portions.forEach((part, i) => (part.visible = i < left));
  };
  for (const {object: dish, x, y, z} of dishes) {
    dish.position.set(x, y, z);
    object.add(dish);
  }
  show();
  return {
    object,
    total: dishes.length,
    get eaten() {
      return dishes.filter(({left}) => left === 0).length;
    },
    teeth: (cat: Prankster): Extra[] => dishes.filter(({left, y}) => left > 0 && Math.abs(cat.height - y) < 0.1).map((dish) => ({at: {x: dish.x, y: dish.y + BITE_HEIGHT, z: dish.z}, radius: 0.09, label: dish.label, isLow: true, act: () => {
      dish.left--;
      show();
      onEat(cat.name);
      hit('crunch', 1);
      if (dish.left === PORTIONS - 1) say(cat.name, dish.words);
      if (dish.left === 0) annoy('dish', cat.name);
      return null;
    }})),
    tidy: () => {
      for (const dish of dishes) dish.left = PORTIONS;
      show();
    },
  };
};
