import {CanvasTexture, SRGBColorSpace} from 'three';

/** Настрой хазяйкі на твары. */
export type Expression = 'calm' | 'wary' | 'angry';
/** Кавалак галавы, на які кладзецца малюнак твару, у метрах ад сярэдзіны галавы. */
export const FACE = {width: 0.17, bottom: -0.12, height: 0.24} as const;
const SCALE = 4600;

const SKIN = '#f0c9ae';
const LINE = '#6b4038';
/** brow — наколькі бровы зведзеныя, lid — наколькі адкрытыя вочы, smile — куткі вуснаў. */
const LOOKS: Record<Expression, {brow: number; lift: number; lid: number; smile: number}> = {
  calm: {brow: 0, lift: 0, lid: 1, smile: 1},
  wary: {brow: 0.25, lift: 0.0035, lid: 1.12, smile: -0.1},
  angry: {brow: 1, lift: -0.0025, lid: 0.86, smile: -1},
};

/** Маляваны твар: светлыя зведзеныя дугой бровы, шэра-блакітныя вочы, мяккая ўсмешка. */
export const paintFace = (expression: Expression, isBlinking: boolean) => {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(FACE.width * SCALE);
  canvas.height = Math.round(FACE.height * SCALE);
  const g = canvas.getContext('2d')!;
  const {brow, lift, lid, smile} = LOOKS[expression];
  g.fillStyle = SKIN;
  g.fillRect(0, 0, canvas.width, canvas.height);
  // далей усё ў метрах: x управа, y уверх, нуль — сярэдзіна галавы
  g.setTransform(SCALE, 0, 0, -SCALE, canvas.width / 2, (FACE.bottom + FACE.height) * SCALE);
  g.lineCap = g.lineJoin = 'round';

  const spot = (x: number, y: number, rx: number, ry: number, color: string, alpha: number) => {
    g.save();
    g.translate(x, y);
    g.scale(rx, ry);
    const glow = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    glow.addColorStop(0, color);
    glow.addColorStop(1, `${color}00`);
    g.globalAlpha = alpha;
    g.fillStyle = glow;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  };
  const stroke = (points: readonly (readonly [number, number])[], width: number, color: string, alpha = 1) => {
    g.beginPath();
    g.moveTo(...(points[0] as [number, number]));
    if (points.length === 3) g.quadraticCurveTo(points[1][0], points[1][1], points[2][0], points[2][1]);
    else g.bezierCurveTo(points[1][0], points[1][1], points[2][0], points[2][1], points[3][0], points[3][1]);
    g.globalAlpha = alpha;
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke();
    g.globalAlpha = 1;
  };

  for (const s of [-1, 1]) {
    spot(s * 0.043, -0.03, 0.024, 0.018, '#e58d7c', expression === 'angry' ? 0.6 : 0.36);
    spot(s * 0.031, 0.012, 0.024, 0.014, '#c98e78', 0.3);
  }
  // цень пад носам і пад ніжняй губой
  spot(0, -0.0415, 0.014, 0.006, '#c27d68', 0.55);
  spot(0, -0.0735, 0.016, 0.006, '#cf917c', 0.5);
  for (const s of [-1, 1]) {
    stroke([[s * 0.0045, -0.0385], [s * 0.0065, -0.0362], [s * 0.0088, -0.0378]], 0.0013, '#9c5a4c', 0.8);
    stroke([[s * 0.011, -0.03], [s * 0.0135, -0.034], [s * 0.0115, -0.0385]], 0.0009, '#b87665', 0.6);
    // мяккая складка ўсмешкі
    stroke([[s * 0.0185, -0.036], [s * 0.0275, -0.0455], [s * 0.0285, -0.058]], 0.0009, '#c78872', 0.42);
  }

  for (const s of [-1, 1]) {
    const at = (x: number, y: number): [number, number] => [s * (0.031 + x), 0.004 + y];
    const open = isBlinking ? 0 : lid;
    // міндалепадобнае вока: унутраны куток крыху ніжэй за вонкавы
    const inner = at(-0.0155, -0.0022);
    const outer = at(0.0165, 0.0012);
    if (open > 0) {
      const top = [at(-0.008, 0.0118 * open), at(0.008, 0.0125 * open)] as const;
      const low = [at(0.009, -0.0078), at(-0.006, -0.0085)] as const;
      g.save();
      g.beginPath();
      g.moveTo(...inner);
      g.bezierCurveTo(...top[0], ...top[1], ...outer);
      g.bezierCurveTo(...low[0], ...low[1], ...inner);
      g.fillStyle = '#fbf3ec';
      g.fill();
      g.clip();
      const [ix, iy] = at(0.0003, 0.0012);
      const iris = g.createRadialGradient(ix, iy - 0.002, 0.001, ix, iy, 0.0083);
      iris.addColorStop(0, '#c3d0d6');
      iris.addColorStop(0.55, '#8fa5b1');
      iris.addColorStop(0.86, '#657c8c');
      iris.addColorStop(1, '#3d4c5a');
      g.fillStyle = iris;
      g.beginPath();
      g.arc(ix, iy, 0.0082, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#1d2430';
      g.beginPath();
      g.arc(ix, iy, 0.0034, 0, Math.PI * 2);
      g.fill();
      spot(ix, iy + 0.0085, 0.017, 0.007, '#3d3a4a', 0.5);
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(ix - 0.0028, iy + 0.0032, 0.0019, 0, Math.PI * 2);
      g.arc(ix + 0.0031, iy - 0.0032, 0.0009, 0, Math.PI * 2);
      g.fill();
      g.restore();
      stroke([inner, ...top, outer], 0.0019, '#4d2f2b');
      stroke([outer, at(0.0185, 0.0036), at(0.0198, 0.0052)], 0.0015, '#4d2f2b');
      stroke([at(0.0125, -0.0032), at(0.004, -0.0078), at(-0.009, -0.0056)], 0.0009, LINE, 0.6);
      stroke([at(-0.0125, 0.0072 * open), at(0.001, 0.0152 * open), at(0.017, 0.0068)], 0.001, '#a3695a', 0.7);
      for (const [x, y, dx] of [[0.0145, 0.0045, 0.0028], [0.0115, 0.0068, 0.0022], [0.008, 0.0082, 0.0014]]) stroke([at(x, y * open), at(x + dx * 0.4, y * open + 0.0016), at(x + dx, y * open + 0.0026)], 0.001, '#4d2f2b');
    } else stroke([inner, at(-0.004, -0.0072), at(0.007, -0.0066), outer], 0.0021, '#4d2f2b');
    stroke([at(-0.009, -0.0125), at(0.002, -0.0155), at(0.012, -0.0115)], 0.0008, '#c78872', 0.45);

    // бровы светлыя, але цямнейшыя за валасы
    const [near, peak, far] = [at(-0.0155 - brow * 0.0035, 0.0185 + lift - brow * 0.006), at(0.004, 0.029 + lift - brow * 0.002), at(0.0225, 0.0172 + lift + brow * 0.003)];
    g.beginPath();
    g.moveTo(near[0], near[1] - 0.0014);
    g.quadraticCurveTo(peak[0], peak[1] - 0.0012, far[0], far[1]);
    g.quadraticCurveTo(peak[0], peak[1] + 0.0035, near[0], near[1] + 0.0022);
    g.fillStyle = '#a98a68';
    g.fill();
  }
  // складка паміж бровамі, калі злуецца
  if (brow > 0.5) for (const s of [-1, 1]) stroke([[s * 0.0045, 0.0265], [s * 0.0036, 0.0215], [s * 0.0045, 0.0175]], 0.001, '#a3695a', 0.75);

  // вусны
  const corner = -0.0575 + smile * 0.0032;
  const reach = 0.0205 + Math.max(0, smile) * 0.002;
  const middle = -0.0585 - smile * 0.0012;
  g.beginPath();
  g.moveTo(-reach, corner);
  g.bezierCurveTo(-0.011, -0.0528, -0.005, -0.0512, 0, -0.0533);
  g.bezierCurveTo(0.005, -0.0512, 0.011, -0.0528, reach, corner);
  g.bezierCurveTo(0.012, -0.0685 - smile * 0.001, -0.012, -0.0685 - smile * 0.001, -reach, corner);
  g.fillStyle = '#c9736f';
  g.fill();
  spot(0, -0.0632, 0.009, 0.0026, '#f0b3a8', 0.75);
  stroke([[-reach - 0.001, corner + smile * 0.0006], [0, middle * 2 - corner], [reach + 0.001, corner + smile * 0.0006]], 0.0014, '#8b4346');

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
};
