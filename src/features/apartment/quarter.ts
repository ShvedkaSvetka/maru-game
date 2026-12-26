import {CanvasTexture, MirroredRepeatWrapping, SRGBColorSpace} from 'three';

/** Памер малюнка; яго сярэдзіна — проста насупраць вокнаў. */
const [WIDTH, HEIGHT] = [3072, 1064];
const GROUND = 930;

type Time = 'day' | 'evening';
type Palette = {sky: readonly [string, string, string]; clouds: readonly [string, string, string]; white: string; light: string; graphite: string; dark: string; glass: string; shine: string; yellow: string; orange: string; brown: string; brick: string; teal: string; snow: string; shade: string; trees: readonly [string, string][]};
const PALETTES: Record<Time, Palette> = {
  day: {
    sky: ['#1668ae', '#3d9fd6', '#b5e6ee'], clouds: ['#8cc4de', '#cfe9f0', '#fffaf0'],
    white: '#f1ede4', light: '#c9c6bf', graphite: '#66707c', dark: '#3c4552', glass: '#2c4c60', shine: '#7fb9d2',
    yellow: '#f5b921', orange: '#ee9430', brown: '#7b5a50', brick: '#c56f45', teal: '#5e9a94', snow: '#fffaf2', shade: 'rgba(30,85,120,.34)',
    trees: [['#3f8fa3', '#8fd0d6'], ['#23606f', '#d8f1ee']],
  },
  evening: {
    sky: ['#1b2350', '#4a4a86', '#8a6f9a'], clouds: ['#343c74', '#454b86', '#5b5a96'],
    white: '#6a719f', light: '#555c8d', graphite: '#363d6c', dark: '#272c56', glass: '#1c2149', shine: '#333b70',
    yellow: '#a88640', orange: '#a56f45', brown: '#4a4066', brick: '#6b4a66', teal: '#3b5a7c', snow: '#c9d0f0', shade: 'rgba(16,20,58,.36)',
    trees: [['#2c3567', '#59639a'], ['#1f274f', '#8d96c8']],
  },
};

type Panel = 'white' | 'light' | 'graphite' | 'dark' | 'yellow' | 'orange' | 'brown' | 'brick' | 'teal';
/** Рытм калоны: 'glass' — зашклёныя балконы адзін над адным, 'window' — вокны ў сцяне. */
type House = {x: number; top: number; columns: number; cell: readonly [number, number]; wall: Panel; accents: readonly Panel[]; accentShare: number; rhythm: readonly ('window' | 'glass' | 'wall')[]};

/**
 * Двор вокнамі да белай вежы з жоўтымі ўстаўкамі: яна злева, насупраць — графітавыя і белыя дамы, далей рудыя і зялёныя.
 * Намаляваны паводле фота квартала; надпісаў і нумароў няма.
 */
const FAR: readonly House[] = [
  {x: 40, top: 600, columns: 9, cell: [38, 40], wall: 'brick', accents: ['light'], accentShare: 0.12, rhythm: ['window', 'wall']},
  {x: 440, top: 560, columns: 11, cell: [36, 40], wall: 'white', accents: ['brown', 'dark'], accentShare: 0.4, rhythm: ['window']},
  {x: 1490, top: 590, columns: 10, cell: [36, 38], wall: 'light', accents: ['brown', 'white'], accentShare: 0.34, rhythm: ['window']},
  {x: 2420, top: 560, columns: 9, cell: [38, 40], wall: 'teal', accents: ['light'], accentShare: 0.14, rhythm: ['window', 'wall']},
  {x: 2790, top: 610, columns: 8, cell: [38, 40], wall: 'brick', accents: ['white'], accentShare: 0.12, rhythm: ['window', 'wall']},
];
const NEAR: readonly House[] = [
  {x: -30, top: 660, columns: 10, cell: [52, 50], wall: 'graphite', accents: ['white', 'dark'], accentShare: 0.24, rhythm: ['window', 'glass']},
  {x: 1560, top: 640, columns: 12, cell: [48, 48], wall: 'graphite', accents: ['white', 'yellow'], accentShare: 0.42, rhythm: ['window', 'glass']},
  {x: 2200, top: 590, columns: 7, cell: [52, 48], wall: 'white', accents: ['dark', 'light'], accentShare: 0.14, rhythm: ['window', 'wall', 'window']},
  {x: 2640, top: 670, columns: 9, cell: [50, 50], wall: 'graphite', accents: ['yellow', 'light'], accentShare: 0.2, rhythm: ['window', 'glass']},
];
/** Вежа вышэйшая за ўсё вакол, відаць два яе бакі. */
const TOWER = {x: 1010, top: 120, front: 7, side: 3, cell: [48, 46]} as const;

const drawQuarter = (g: CanvasRenderingContext2D, random: () => number, time: Time) => {
  const colors = PALETTES[time];
  const isEvening = time === 'evening';
  const sky = g.createLinearGradient(0, 0, 0, 900);
  colors.sky.forEach((color, i) => sky.addColorStop(i / 2, color));
  g.fillStyle = sky;
  g.fillRect(0, 0, WIDTH, HEIGHT);

  // воблака: тры пласты клубкоў — цень, паўтон, сонечны бок
  const cloud = (x: number, base: number, width: number, height: number) => {
    const puffs = Array.from({length: 110}, () => {
      const up = random();
      return {x: x + (random() - 0.5) * width * (1 - up * 0.72), y: base - up * height, r: width * (0.045 + 0.075 * (1 - up) * random())};
    });
    for (const [i, [dx, dy, scale]] of [[0, 0, 1], [-0.18, -0.2, 0.86], [-0.3, -0.34, 0.7]].entries()) {
      g.fillStyle = colors.clouds[i];
      for (const p of puffs) {
        g.beginPath();
        g.arc(p.x + p.r * dx, p.y + p.r * dy, p.r * scale, 0, 7);
        g.fill();
      }
    }
  };
  for (const [x, base, w, h] of [[250, 700, 620, 380], [830, 760, 420, 200], [1700, 700, 640, 440], [2300, 740, 460, 260], [2850, 700, 600, 420]]) cloud(x, base, w, h);

  const windowAt = (x: number, y: number, width: number, height: number) => {
    const isLit = isEvening && random() > 0.56;
    g.fillStyle = isLit ? (random() > 0.4 ? '#ffbf6e' : '#ffe9a8') : colors.glass;
    g.fillRect(x, y, width, height);
    if (isLit) return;
    g.fillStyle = colors.shine;
    g.fillRect(x, y, width * 0.32, height);
  };
  const facade = ({x, top, columns, cell: [w, h], wall, accents, accentShare, rhythm}: House) => {
    g.fillStyle = colors[wall];
    g.fillRect(x, top, columns * w, HEIGHT);
    for (let c = 0; c < columns; c++) {
      const kind = rhythm[c % rhythm.length];
      const left = x + c * w;
      if (kind === 'glass') {
        g.fillStyle = colors.dark;
        g.fillRect(left, top + h * 0.5, w, HEIGHT);
      }
      for (let y = top + h * 0.5; y < GROUND + 40; y += h) {
        // каляровая ўстаўка на два паверхі, як на фасадах квартала
        if (random() < accentShare * 0.5) {
          g.fillStyle = colors[accents[Math.floor(random() * accents.length)]];
          g.fillRect(left + (kind === 'glass' ? w * 0.62 : 0), y, w * (kind === 'glass' ? 0.38 : 0.3), h * 2);
        }
        if (kind === 'wall') continue;
        windowAt(left + w * (kind === 'glass' ? 0.08 : 0.32), y + h * 0.12, w * (kind === 'glass' ? 0.52 : 0.46), h * 0.68);
      }
    }
  };
  /** Парапет, снег і вентыляцыя на плоскім даху. */
  const roof = (x: number, top: number, width: number, wall: Panel) => {
    g.fillStyle = colors.dark;
    for (let i = 0; i < width / 90; i++) g.fillRect(x + width * (0.1 + 0.8 * random()), top - 16 - random() * 26, 14 + random() * 34, 60);
    g.fillStyle = colors[wall];
    g.fillRect(x - 4, top - 14, width + 8, 30);
    g.fillStyle = colors.snow;
    g.fillRect(x - 6, top - 20, width + 12, 11);
  };
  const house = (item: House) => {
    const width = item.columns * item.cell[0];
    roof(item.x, item.top, width, item.wall);
    facade(item);
    g.fillStyle = colors.shade;
    g.fillRect(item.x + width * 0.72, item.top - 14, width * 0.28, HEIGHT);
  };
  const trees = ([color, light]: readonly [string, string], y: number, size: number) => {
    for (let x = -40; x < WIDTH + 50; x += 58 + random() * 60) {
      const r = size * (0.55 + random() * 0.6);
      const top = y - random() * 40;
      g.fillStyle = color;
      g.beginPath();
      g.arc(x, top, r, 0, 7);
      g.fill();
      g.fillRect(x - r, top, r * 2, 300);
      g.fillStyle = light;
      for (let i = 0; i < 9; i++) {
        g.beginPath();
        g.ellipse(x + (random() - 0.6) * r * 1.3, top - random() * r * 0.8, r * 0.16, r * 0.09, -0.5, 0, 7);
        g.fill();
      }
    }
  };

  FAR.forEach(house);
  // смуга паветра аддзяляе далёкія дамы ад блізкіх
  const haze = g.createLinearGradient(0, 480, 0, 900);
  haze.addColorStop(0, `${colors.sky[2]}00`);
  haze.addColorStop(1, `${colors.sky[2]}aa`);
  g.fillStyle = haze;
  g.fillRect(0, 480, WIDTH, HEIGHT);
  NEAR.forEach(house);

  const {x, top, front, side, cell: [w, h]} = TOWER;
  const corner = x + side * w * 0.7;
  roof(x, top, side * w * 0.7 + front * w, 'white');
  facade({x, top, columns: side, cell: [w * 0.7, h], wall: 'white', accents: ['orange', 'yellow'], accentShare: 0.34, rhythm: ['window', 'glass', 'window']});
  g.fillStyle = colors.shade;
  g.fillRect(x, top - 14, side * w * 0.7, HEIGHT);
  facade({x: corner, top, columns: front, cell: [w, h], wall: 'white', accents: ['yellow', 'yellow', 'orange'], accentShare: 0.3, rhythm: ['window', 'glass', 'window']});
  g.fillStyle = colors.white;
  g.fillRect(x - 4, top - 14, side * w * 0.7 + front * w + 8, h * 0.8);

  trees(colors.trees[0], 850, 50);
  // двор пад снегам
  g.fillStyle = colors.snow;
  g.fillRect(0, GROUND, WIDTH, HEIGHT);
  trees(colors.trees[1], 930, 44);
  // нізам краявід растае ў фоне, каб не было відаць, дзе ён канчаецца
  const fade = g.createLinearGradient(0, HEIGHT * 0.8, 0, HEIGHT);
  fade.addColorStop(0, 'rgba(0,0,0,0)');
  fade.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = fade;
  g.fillRect(0, HEIGHT * 0.8, WIDTH, HEIGHT * 0.2);
};

/** Квартал за вокнамі ўдзень ці ўвечары, з аднолькавымі дамамі. */
export const createQuarter = (time: Time) => {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [WIDTH, HEIGHT];
  const g = canvas.getContext('2d')!;
  // краявід відаць знутры цыліндра, а там злева і справа памяняныя месцамі
  g.translate(WIDTH, 0);
  g.scale(-1, 1);
  let seed = 5;
  drawQuarter(g, () => (seed = (seed * 16807) % 2147483647) / 2147483647, time);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = MirroredRepeatWrapping;
  texture.anisotropy = 8;
  return texture;
};
