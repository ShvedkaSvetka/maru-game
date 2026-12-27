import {CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace} from 'three';
import {withoutInk} from './parts';

type Paint = (g: CanvasRenderingContext2D, random: () => number) => void;
const [WIDTH, HEIGHT] = [472, 264];

const snow: Paint = (g, random) => {
  g.fillStyle = '#ffffff';
  for (let i = 0; i < 70; i++) {
    g.beginPath();
    g.arc(random() * WIDTH, random() * HEIGHT, 1 + random() * 2.4, 0, 7);
    g.fill();
  }
};
const ball = (g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) => {
  g.fillStyle = color;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
};
const backdrop = (g: CanvasRenderingContext2D, top: string, bottom: string, ground: string) => {
  const sky = g.createLinearGradient(0, 0, 0, HEIGHT);
  sky.addColorStop(0, top);
  sky.addColorStop(1, bottom);
  g.fillStyle = sky;
  g.fillRect(0, 0, WIDTH, HEIGHT);
  g.fillStyle = ground;
  g.beginPath();
  g.ellipse(WIDTH / 2, HEIGHT + 60, WIDTH * 0.8, 130, 0, 0, 7);
  g.fill();
};
/** Кадры навагодняга мульціка: снегавік, хатка з агеньчыкам, салют. */
const FRAMES: readonly Paint[] = [
  (g, random) => {
    backdrop(g, '#2d5fa8', '#9fd0ee', '#f3f8ff');
    ball(g, 236, 190, 46, '#ffffff');
    ball(g, 236, 128, 32, '#ffffff');
    ball(g, 226, 122, 4, '#2a2d40');
    ball(g, 247, 122, 4, '#2a2d40');
    g.fillStyle = '#f08a32';
    g.fillRect(236, 128, 26, 6);
    g.fillStyle = '#c04450';
    g.fillRect(206, 150, 60, 11);
    g.fillStyle = '#35284a';
    g.fillRect(212, 78, 48, 24);
    g.fillRect(200, 99, 72, 7);
    snow(g, random);
  },
  (g, random) => {
    backdrop(g, '#1c2450', '#6a5a9a', '#cdd6f5');
    g.fillStyle = '#7b4a3a';
    g.fillRect(170, 120, 130, 86);
    g.fillStyle = '#f4f6ff';
    g.beginPath();
    g.moveTo(150, 126);
    g.lineTo(235, 62);
    g.lineTo(320, 126);
    g.fill();
    g.fillStyle = '#ffd27a';
    g.fillRect(192, 146, 34, 30);
    g.fillRect(248, 146, 34, 30);
    snow(g, random);
  },
  (g, random) => {
    backdrop(g, '#151a40', '#3a3470', '#2a2d5a');
    for (const [x, y, color] of [[120, 90, '#ffb84a'], [250, 70, '#ff7a8a'], [365, 110, '#8fe0c0']] as const)
      for (let i = 0; i < 26; i++) {
        const [a, r] = [(i / 26) * Math.PI * 2, 26 + random() * 34];
        ball(g, x + Math.cos(a) * r, y + Math.sin(a) * r, 3, color);
      }
  },
];
const FRAME_TIME = 5;
/** Экран, метры. */
const SCREEN = {width: 1.18, height: 0.66} as const;

/** Экран тэлявізара: пакуль уключаны, ідзе мульцік. */
export const createTelevision = (x: number, y: number, z: number) => {
  const textures = FRAMES.map((paint) => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [WIDTH, HEIGHT];
    let seed = 9;
    paint(canvas.getContext('2d')!, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return texture;
  });
  const material = new MeshBasicMaterial({map: textures[0]});
  const screen = new Mesh(new PlaneGeometry(SCREEN.width, SCREEN.height), material);
  screen.position.set(x, y, z);
  screen.rotation.y = Math.PI / 2;
  const object = withoutInk(screen);
  object.visible = false;
  return {
    object,
    /** Дзе экран стаіць у кватэры: сюды кладуць сапраўдную старонку. */
    screen: {world: object.matrixWorld, ...SCREEN},
    setOn: (isOn: boolean) => (object.visible = isOn),
    update: (time: number) => {
      material.map = textures[Math.floor(time / FRAME_TIME) % textures.length];
      material.color.setScalar(1.15 + Math.sin(time * 7) * 0.04 + Math.sin(time * 17) * 0.03);
    },
  };
};
