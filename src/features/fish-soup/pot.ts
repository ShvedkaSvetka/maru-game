import {CylinderGeometry, Group, Mesh, SphereGeometry, Sprite, SpriteMaterial, TorusGeometry} from 'three';
import {createGlow, POT} from '../apartment';
import {NO_INK_LAYER, toon} from '../art-style';

const HEIGHT = 0.12;
const PUFFS = 7;

/** Каструля на пліце: пад накрыўкай, а калі хазяйка варыць — з ухой і парай. */
export const createPot = () => {
  const object = new Group();
  const part = (geometry: CylinderGeometry | SphereGeometry | TorusGeometry, color: string, x = 0, y = 0, z = 0) => {
    const mesh = new Mesh(geometry, toon(color));
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  };
  const rim = part(new TorusGeometry(POT.radius, 0.005, 8, 36), '#d9d3ca', 0, HEIGHT + 0.004);
  rim.rotation.x = Math.PI / 2;
  object.add(part(new CylinderGeometry(POT.radius, POT.radius * 0.94, HEIGHT, 36), '#c4473f', 0, HEIGHT / 2), rim);
  for (const s of [-1, 1]) {
    const handle = part(new TorusGeometry(0.02, 0.006, 8, 14), '#3a3440', 0, HEIGHT * 0.75, s * (POT.radius + 0.012));
    handle.rotation.y = Math.PI / 2;
    object.add(handle);
  }
  const lid = new Group();
  const dome = part(new SphereGeometry(POT.radius, 30, 10, 0, Math.PI * 2, 0, Math.PI / 2), '#d25a4e');
  dome.scale.y = 0.28;
  lid.add(dome, part(new SphereGeometry(0.014, 12, 10), '#3a3440', 0, 0.036));
  lid.position.y = HEIGHT + 0.004;

  // уха: залаты булён, морква, бульба, зеляніна
  const soup = new Group();
  soup.add(part(new CylinderGeometry(POT.radius - 0.004, POT.radius - 0.004, 0.003, 36), '#eebd5c', 0, HEIGHT + 0.001));
  const bits = [['#f08a35', 0.013], ['#fff0c4', 0.015], ['#5f9a4a', 0.006], ['#f08a35', 0.012], ['#5f9a4a', 0.007], ['#fff0c4', 0.013], ['#5f9a4a', 0.006]] as const;
  const floating = bits.map(([color, size], i) => {
    const bit = part(new CylinderGeometry(size, size, 0.006, 12), color, 0, HEIGHT + 0.004);
    soup.add(bit);
    return {bit, angle: i * 2.4, reach: 0.025 + (i % 3) * 0.02};
  });
  const map = createGlow();
  const steam = Array.from({length: PUFFS}, () => {
    const puff = new Sprite(new SpriteMaterial({map, color: '#fffaf0', transparent: true, opacity: 0, depthWrite: false}));
    puff.layers.set(NO_INK_LAYER);
    soup.add(puff);
    return puff;
  });
  object.add(lid, soup);
  object.position.set(POT.x, POT.y, POT.z);
  soup.visible = false;

  return {
    object,
    setOpen: (isOpen: boolean) => {
      soup.visible = isOpen;
      lid.visible = !isOpen;
    },
    update: (time: number) => {
      if (!soup.visible) return;
      for (const {bit, angle, reach} of floating) bit.position.set(Math.cos(angle + time * 0.9) * reach, HEIGHT + 0.004 + Math.sin(time * 6 + angle) * 0.002, Math.sin(angle + time * 0.9) * reach);
      steam.forEach((puff, i) => {
        const t = (time * 0.38 + i / PUFFS) % 1;
        puff.position.set(Math.cos(i * 2.4) * 0.04 + Math.sin(time * 1.4 + i) * 0.03 * t, HEIGHT + 0.02 + t * 0.42, Math.sin(i * 2.4) * 0.04);
        puff.scale.setScalar(0.09 + t * 0.2);
        puff.material.opacity = Math.sin(t * Math.PI) * 0.34;
      });
    },
  };
};
