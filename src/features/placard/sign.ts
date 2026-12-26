import {CanvasTexture, Group, Mesh, PlaneGeometry, SRGBColorSpace} from 'three';
import type {Point} from '../../shared/collision';
import {box, cylinder} from '../apartment';
import {toon} from '../art-style';

const YELLOW = '#f8d64a';
const BLACK = '#17130f';
const [WIDTH, HEIGHT] = [1024, 512];
/** Памер шыльды і даўжыня палкі, метры. */
const PLATE = {width: 0.5, height: 0.25, stick: 0.24} as const;

/** Кот, які какае: сілуэт у квадраце 200 × 200, мордай управа. */
const drawCat = (g: CanvasRenderingContext2D) => {
  g.fillStyle = g.strokeStyle = BLACK;
  g.lineCap = g.lineJoin = 'round';
  const line = (width: number, path: string) => {
    g.lineWidth = width;
    g.stroke(new Path2D(path));
  };
  // хвост угору, кончык загнуты
  line(12, 'M40 112 C10 104 2 62 20 38 C28 26 44 32 39 45');
  // спіна горбам, зад нізка
  g.fill(new Path2D('M30 122 C28 80 62 54 98 58 C124 60 142 68 150 84 C156 98 150 116 138 124 C120 132 106 134 96 146 C80 164 32 160 30 122 Z'));
  // заднія лапы сагнутыя, пярэднія прамыя
  line(17, 'M70 138 L92 156');
  line(12, 'M92 156 L74 182 L92 182 M52 146 L66 162 L48 180 L64 180');
  line(14, 'M138 112 L140 182 L152 182 M121 116 L118 180 L130 180');
  // галава: круглая, са шчокамі і вострымі вушамі
  g.beginPath();
  g.ellipse(163, 62, 29, 25, 0.1, 0, Math.PI * 2);
  g.ellipse(181, 70, 14, 11, 0.1, 0, Math.PI * 2);
  g.fill();
  g.fill(new Path2D('M135 58 L137 14 L163 38 Z M160 38 L184 14 L190 54 Z'));
  // вока прымружанае: стараецца
  g.strokeStyle = YELLOW;
  line(4, 'M168 58 L178 61');
  // аброжак, як на шыльдзе
  line(5, 'M131 72 C138 86 150 93 164 92');
  g.strokeStyle = BLACK;
  // вусы
  line(2.5, 'M190 66 L212 58 M191 72 L213 73');
  // купа і рыскі, як на шыльдзе
  line(5, 'M31 150 L28 160 M42 158 L40 167');
  g.fill(new Path2D('M4 187 C2 178 10 175 13 175 C11 168 20 167 22 161 C30 165 30 171 28 175 C37 175 39 182 35 187 Z'));
};

const paint = () => {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [WIDTH, HEIGHT];
  const g = canvas.getContext('2d')!;
  g.fillStyle = YELLOW;
  g.fillRect(0, 0, WIDTH, HEIGHT);
  g.strokeStyle = g.fillStyle = BLACK;
  const frame = new Path2D();
  frame.roundRect(26, 26, WIDTH - 52, HEIGHT - 52, 34);
  g.lineWidth = 12;
  g.stroke(frame);
  g.save();
  g.clip(frame);
  g.fillRect(0, 318, WIDTH, HEIGHT);
  g.restore();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const write = (text: string, x: number, y: number, size: number, width: number, color: string) => {
    g.fillStyle = color;
    g.font = `900 ${size}px Impact, "Arial Narrow", "Arial Black", sans-serif`;
    g.fillText(text, x, y, width);
  };
  write('Twój kot', 332, 112, 116, 540, BLACK);
  write('Twoja kupa', 332, 236, 116, 560, BLACK);
  write('POSPRZĄTAJ !!!', WIDTH / 2, 398, 124, 880, YELLOW);
  g.save();
  g.translate(676, 46);
  g.scale(1.32, 1.32);
  drawCat(g);
  g.restore();
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
};

let shared: CanvasTexture | null = null;
/** Плакат на палцы. Пачатак каардынат там, дзе палку трымаюць зубы. */
export const createSign = () => {
  const object = new Group();
  object.visible = false;
  /** Нахіл: на бягу шыльда ляжыць над спінай, перад хазяйкай стаіць. */
  const tilt = new Group();
  object.add(tilt);
  let isBuilt = false;
  // малюнак патрэбны толькі ў гульні, у тэстах палатна няма
  const build = () => {
    isBuilt = true;
    shared ??= paint();
    const {width, height, stick} = PLATE;
    tilt.add(cylinder(0.008, 0.008, stick + 0.1, [0, -0.06, 0], '#c89a5e'), box([width, height, 0.012], [0, stick, 0], YELLOW, 0.004));
    for (const side of [1, -1]) {
      const face = new Mesh(new PlaneGeometry(width, height), toon('#ffffff', {map: shared}));
      face.position.set(0, stick + height / 2, side * 0.0075);
      face.rotation.y = side > 0 ? 0 : Math.PI;
      tilt.add(face);
    }
  };
  let raised = 0;
  let size = 0;
  let time = 0;
  return {
    object,
    update: (dt: number, isVisible: boolean, isShown: boolean, mouth: Point & {y: number}, heading: number) => {
      time += dt;
      size += ((isVisible ? 1 : 0) - size) * (1 - Math.exp(-dt * 12));
      object.visible = size > 0.03;
      if (!object.visible) {
        raised = 0;
        return;
      }
      if (!isBuilt) build();
      raised += ((isShown ? 1 : 0) - raised) * (1 - Math.exp(-dt * 7));
      object.scale.setScalar(size);
      object.position.set(mouth.x, mouth.y, mouth.z);
      object.rotation.y = heading;
      // памахвае, каб яна заўважыла
      tilt.rotation.set(-0.95 * (1 - raised), 0, Math.sin(time * 7) * 0.09 * raised);
      tilt.position.set(0, 0.02 + Math.abs(Math.sin(time * 7)) * 0.02 * raised, 0.015);
    },
  };
};
