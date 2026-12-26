import {CanvasTexture, SRGBColorSpace} from 'three';

const [WIDTH, HEIGHT] = [708, 396];
/** Колькі секунд відаць старонка YouTube, колькі яно «грузіцца» і колькі ідзе застаўка перадачы. */
export const PROGRAM = {menu: 2.6, loading: 0.8, title: 3.2, scene: 5.5} as const;
const FPS = 15;

/** Што яна хацела паглядзець. */
export const VIDEOS = ['Пернікі за 10 хвілін', 'Ёга для спіны', 'Коцікі: 10 гадзін', 'Чорныя дзіры проста', 'Як расчасаць ката', 'Чыгунка ў Альпах'] as const;
const PICTURES = ['#c98a4f', '#7fa6a0', '#e8a9b4', '#2b2f5a', '#d9b06c', '#6f9fc4'];
/** Словы экстрасэнсаў. */
export const LINES = ['Я бачу… поўсць. Шмат поўсці.', 'У гэтай кватэры жыве ХТОСЬЦІ з хвастом', 'Свечка кажа: каўбасу з\'еў Цімка', 'Адчуваю халодную энергію латка', 'Дух ёлкі просіць не кідаць цацкі', 'Карты паказваюць: хутка будзе корм'] as const;

export type Stage = 'menu' | 'loading' | 'title' | 'show';
/** Што на экране праз столькі секунд пасля ўключэння. */
export const stageAt = (time: number): Stage => (time < PROGRAM.menu ? 'menu' : time < PROGRAM.menu + PROGRAM.loading ? 'loading' : time < PROGRAM.menu + PROGRAM.loading + PROGRAM.title ? 'title' : 'show');

type Pen = CanvasRenderingContext2D;
const disc = (g: Pen, x: number, y: number, r: number, color: string | CanvasGradient, tall = r) => {
  g.fillStyle = color;
  g.beginPath();
  g.ellipse(x, y, r, tall, 0, 0, 7);
  g.fill();
};
const write = (g: Pen, text: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left', most?: number) => {
  g.fillStyle = color;
  g.font = `700 ${size}px "Avenir Next", "Segoe UI", sans-serif`;
  g.textAlign = align;
  g.fillText(text, x, y, most);
};
const drawMenu = (g: Pen, time: number, chosen: number) => {
  g.fillStyle = '#18171c';
  g.fillRect(0, 0, WIDTH, HEIGHT);
  g.fillStyle = '#e23b3b';
  g.beginPath();
  g.roundRect(24, 18, 44, 30, 9);
  g.fill();
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.moveTo(41, 26);
  g.lineTo(41, 41);
  g.lineTo(54, 33.5);
  g.fill();
  write(g, 'YouTube', 78, 42, 25, '#ffffff');
  VIDEOS.forEach((title, i) => {
    const [x, y] = [24 + (i % 3) * 224, 66 + Math.floor(i / 3) * 162];
    const isChosen = i === chosen && time > PROGRAM.menu * 0.4;
    if (isChosen) {
      g.fillStyle = '#ffffff';
      g.fillRect(x - 5, y - 5, 222, 130);
    }
    g.fillStyle = PICTURES[i];
    g.fillRect(x, y, 212, 120);
    disc(g, x + 106, y + 60, 20, 'rgb(0 0 0 / 0.45)');
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(x + 100, y + 50);
    g.lineTo(x + 100, y + 70);
    g.lineTo(x + 117, y + 60);
    g.fill();
    write(g, title, x, y + 144, 17, isChosen ? '#ffffff' : '#c9c5d0', 'left', 212);
  });
};
const drawLoading = (g: Pen, time: number) => {
  g.fillStyle = '#08070a';
  g.fillRect(0, 0, WIDTH, HEIGHT);
  g.strokeStyle = '#ffffff';
  g.lineWidth = 7;
  g.beginPath();
  g.arc(WIDTH / 2, HEIGHT / 2, 30, time * 8, time * 8 + 4.4);
  g.stroke();
};
const drawHall = (g: Pen, time: number) => {
  const glow = g.createRadialGradient(WIDTH / 2, 170, 20, WIDTH / 2, 190, 430);
  glow.addColorStop(0, '#6a3d8f');
  glow.addColorStop(0.55, '#2d1b4d');
  glow.addColorStop(1, '#0d0a1c');
  g.fillStyle = glow;
  g.fillRect(0, 0, WIDTH, HEIGHT);
  // дым
  for (let i = 0; i < 7; i++) disc(g, ((i * 130 + time * 22) % (WIDTH + 200)) - 100, 330 + Math.sin(i * 2 + time * 0.4) * 16, 105, 'rgb(170 140 215 / 0.09)', 40);
};
const drawCandle = (g: Pen, x: number, y: number, tall: number, time: number) => {
  g.fillStyle = '#efe3cb';
  g.fillRect(x - 8, y - tall, 16, tall);
  const sway = Math.sin(time * 9 + x) * 2.5;
  disc(g, x + sway * 0.4, y - tall - 14, 26, 'rgb(255 180 80 / 0.22)');
  disc(g, x + sway, y - tall - 13, 6, '#ffb84a', 13);
  disc(g, x + sway * 0.6, y - tall - 9, 3, '#fff3d0', 7);
};
/** Экстрасэнс у плашчы: рукі водзяць над шарам. */
const drawPsychic = (g: Pen, x: number, time: number, look: {robe: string; hair: string; beard?: string; scarf?: string}) => {
  disc(g, x, 330, 112, look.robe, 145);
  g.fillStyle = look.robe;
  g.fillRect(x - 112, 330, 224, 80);
  if (!look.beard) disc(g, x, 152, 56, look.hair, 74);
  disc(g, x, 145, 40, '#eec4a4', 50);
  if (look.beard) disc(g, x, 184, 30, look.beard, 40);
  g.fillStyle = look.hair;
  g.beginPath();
  g.ellipse(x, 118, 44, 32, 0, Math.PI, Math.PI * 2);
  g.fill();
  if (look.scarf) {
    g.fillStyle = look.scarf;
    g.fillRect(x - 44, 108, 88, 14);
    disc(g, x, 115, 8, '#7fe0d0');
  }
  // вочы то заплюшчаныя, то вельмі шырокія
  const isWide = Math.sin(time * 0.9) > 0.1;
  for (const s of [-1, 1]) {
    if (isWide) {
      disc(g, x + s * 16, 144, 10, '#ffffff');
      disc(g, x + s * 16, 144, 4.5, '#2a1a3a');
    } else {
      g.fillStyle = '#3a2440';
      g.fillRect(x + s * 16 - 9, 144, 18, 3);
    }
    g.fillStyle = '#3a2440';
    g.fillRect(x + s * 16 - 10, isWide ? 126 : 132, 20, 4);
  }
  disc(g, x, 172, 7, '#8f3a4a', 3 + Math.abs(Math.sin(time * 6)) * 6);
  for (const s of [-1, 1]) {
    const [hx, hy] = [x + s * (62 + Math.sin(time * 2.3) * 14), 270 + Math.cos(time * 2.9 + s) * 14];
    g.strokeStyle = look.robe;
    g.lineWidth = 36;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x + s * 90, 340);
    g.lineTo(hx + s * 14, hy + 22);
    g.stroke();
    disc(g, hx, hy, 17, '#eec4a4', 13);
  }
};
const drawBall = (g: Pen, x: number, time: number) => {
  const shine = g.createRadialGradient(x - 14, 290, 5, x, 306, 48);
  shine.addColorStop(0, '#f3ffff');
  shine.addColorStop(0.5, '#86d8e8');
  shine.addColorStop(1, '#4b57b8');
  disc(g, x, 306, 66 + Math.sin(time * 3) * 7, 'rgb(130 220 240 / 0.2)');
  disc(g, x, 306, 45, shine);
  // у шары катоў сілуэт
  g.fillStyle = 'rgb(35 26 60 / 0.75)';
  disc(g, x, 314, 15, g.fillStyle, 13);
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(x + s * 14, 312);
    g.lineTo(x + s * 13, 290);
    g.lineTo(x + s * 2, 302);
    g.fill();
  }
};
const drawBadge = (g: Pen) => {
  g.fillStyle = 'rgb(255 255 255 / 0.85)';
  g.beginPath();
  g.roundRect(WIDTH - 86, 16, 68, 30, 7);
  g.fill();
  write(g, 'ТНТ', WIDTH - 52, 39, 22, '#35284a', 'center');
};
const drawTitle = (g: Pen, time: number) => {
  drawHall(g, time);
  for (let i = 0; i < 7; i++) drawCandle(g, 60 + i * 98, 388, 46 + (i % 3) * 22, time);
  g.save();
  g.translate(WIDTH / 2, 170);
  g.scale(1 + Math.sin(time * 2) * 0.02, 1 + Math.sin(time * 2) * 0.02);
  g.shadowColor = '#c98aff';
  g.shadowBlur = 26;
  write(g, 'БИТВА', 0, -18, 66, '#ffe0a3', 'center');
  write(g, 'ЭКСТРАСЕНСОВ', 0, 48, 66, '#ffe0a3', 'center', 640);
  g.restore();
  drawBadge(g);
};
const CAST = [{robe: '#3a1f52', hair: '#1c1522', scarf: '#c04450'}, {robe: '#17171f', hair: '#c9c5d0', beard: '#dcd8e2'}, {robe: '#6e2438', hair: '#b5503a', scarf: '#d9b06c'}] as const;
const drawShow = (g: Pen, time: number, scene: number) => {
  drawHall(g, time);
  const x = [WIDTH * 0.42, WIDTH * 0.58, WIDTH * 0.5][scene % 3];
  drawPsychic(g, x, time, CAST[scene % CAST.length]);
  g.fillStyle = '#1a1026';
  g.fillRect(0, 344, WIDTH, 52);
  drawBall(g, x, time);
  for (const [cx, tall] of [[70, 74], [132, 48], [WIDTH - 72, 66], [WIDTH - 140, 42]]) drawCandle(g, cx, 350, tall, time);
  g.fillStyle = 'rgb(10 6 20 / 0.78)';
  g.fillRect(0, 352, WIDTH, 44);
  write(g, LINES[scene % LINES.length], WIDTH / 2, 382, 25, '#ffffff', 'center', WIDTH - 30);
  drawBadge(g);
};

/** Тэлявізар, на якім уключаюць YouTube, а там адразу экстрасэнсы. onShow — перадача пачалася. */
export const createYoutube = ({onShow}: {onShow: (count: number) => void}) => {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [WIDTH, HEIGHT];
  const g = canvas.getContext('2d')!;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  let isOn = false;
  let time = 0;
  let sinceFrame = 0;
  let count = 0;
  let last: Stage = 'menu';
  const start = () => {
    [time, sinceFrame, last] = [0, 1, 'menu'];
    count++;
  };
  return {
    texture,
    get stage() {
      return isOn ? stageAt(time) : null;
    },
    /** Іншае відэа: зноў старонка YouTube, а потым зноў яны. */
    next: start,
    step: (dt: number, isWatching: boolean) => {
      if (isWatching && !isOn) start();
      isOn = isWatching;
      if (!isOn) return;
      time += dt;
      const stage = stageAt(time);
      if (stage === 'title' && last !== 'title') onShow(count);
      last = stage;
      sinceFrame += dt;
      if (sinceFrame < 1 / FPS) return;
      sinceFrame = 0;
      const shown = time - PROGRAM.menu - PROGRAM.loading - PROGRAM.title;
      if (stage === 'menu') drawMenu(g, time, (count - 1) % VIDEOS.length);
      else if (stage === 'loading') drawLoading(g, time);
      else if (stage === 'title') drawTitle(g, time);
      else drawShow(g, time, Math.floor(shown / PROGRAM.scene) + count - 1);
      texture.needsUpdate = true;
    },
  };
};
