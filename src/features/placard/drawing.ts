export const YELLOW = '#f8d64a';
const BLACK = '#17130f';
const [WIDTH, HEIGHT] = [1024, 512];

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

/** Малюнак шыльды: ідзе і на плакат у зубах, і на буйны паказ. */
export const paintSign = () => {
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
  return canvas;
};
