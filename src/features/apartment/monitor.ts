import {CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace} from 'three';
import {DESK} from './layout';
import {withoutInk} from './parts';

/** off — ніхто не працуе, work — табліца і ліст, cat — па клавіятуры ходзіць кот. */
export type Screen = 'off' | 'work' | 'cat';
const [WIDTH, HEIGHT] = [464, 256];

const paint = (screen: 'work' | 'cat') => {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [WIDTH, HEIGHT];
  const g = canvas.getContext('2d')!;
  const rect = (color: string, x: number, y: number, w: number, h: number) => {
    g.fillStyle = color;
    g.fillRect(x, y, w, h);
  };
  rect('#dfe9f2', 0, 0, WIDTH, HEIGHT);
  rect('#3f6f86', 0, 0, WIDTH, 26);
  rect('#c3d3df', 0, 26, 92, HEIGHT);
  for (let i = 0; i < 6; i++) rect(i === 1 ? '#f0a95a' : '#8fa8b8', 12, 44 + i * 30, 66, 12);
  rect('#ffffff', 108, 42, 340, 200);
  if (screen === 'work') {
    for (let i = 0; i < 8; i++) rect(i ? '#9aa9b5' : '#3f6f86', 124, 58 + i * 21, i ? 120 + ((i * 53) % 90) : 150, i ? 8 : 12);
    for (const [i, h] of [44, 78, 58, 96].entries()) rect(['#f0a95a', '#5f9f94', '#c8646a', '#3f6f86'][i], 350 + i * 22, 214 - h, 15, h);
  } else {
    g.fillStyle = '#35284a';
    g.font = '600 30px monospace';
    for (const [i, line] of ['ыыыыыыыыыы', 'ж777777йй', 'ъъъъъ ;;;;', 'мммммммм'].entries()) g.fillText(line, 124, 84 + i * 42);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
};

/** Экран на пісьмовым стале. */
export const createMonitor = () => {
  const textures = {work: paint('work'), cat: paint('cat')};
  const material = new MeshBasicMaterial({map: textures.work});
  const face = new Mesh(new PlaneGeometry(0.58, 0.32), material);
  face.position.set(DESK.maxX - 0.189, 1.08, (DESK.minZ + DESK.maxZ) / 2);
  face.rotation.y = -Math.PI / 2;
  const object = withoutInk(face);
  object.visible = false;
  return {
    object,
    show: (screen: Screen) => {
      object.visible = screen !== 'off';
      if (screen !== 'off') material.map = textures[screen];
    },
  };
};
