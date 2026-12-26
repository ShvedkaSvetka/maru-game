import {CanvasTexture, RepeatWrapping, SRGBColorSpace} from 'three';

type Draw = (g: CanvasRenderingContext2D, random: () => number) => void;
const paint = (width: number, height: number, draw: Draw) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  let seed = 5;
  draw(canvas.getContext('2d')!, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
};

/** Дошкі, пакладзеныя ўздоўж пакоя. */
export const createWoodFloor = () =>
  paint(1024, 1024, (g, random) => {
    const tones = ['#c79c70', '#d3aa7e', '#bd9164', '#caa074', '#d9b288'];
    for (let i = 0; i < 8; i++) {
      let y = -random() * 500;
      while (y < 1024) {
        const length = 380 + random() * 340;
        g.fillStyle = tones[Math.floor(random() * tones.length)];
        g.fillRect(i * 128, y, 128, length);
        g.strokeStyle = 'rgba(130,85,50,.2)';
        g.lineWidth = 2;
        for (let k = 0; k < 4; k++) {
          const x = i * 128 + 14 + random() * 100;
          g.beginPath();
          g.moveTo(x, y + 10);
          g.bezierCurveTo(x + 14, y + length * 0.3, x - 14, y + length * 0.6, x + 4, y + length - 10);
          g.stroke();
        }
        g.strokeStyle = 'rgba(110,70,48,.5)';
        g.lineWidth = 4;
        g.strokeRect(i * 128, y, 128, length);
        y += length;
      }
    }
  });

/** Светлая плітка з дробнымі мяккімі крапінкамі: доўгія жылкі з вышыні ката былі падобныя да драпін. */
export const createTileFloor = () =>
  paint(512, 512, (g, random) => {
    g.fillStyle = '#d9d2ca';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 150; i++) {
      g.fillStyle = ['rgba(255,255,255,.4)', 'rgba(150,134,124,.22)', 'rgba(236,222,204,.5)'][i % 3];
      g.beginPath();
      g.ellipse(random() * 512, random() * 512, 3 + random() * 9, 2 + random() * 5, random() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = 'rgba(120,105,105,.6)';
    g.lineWidth = 5;
    g.strokeRect(0, 0, 512, 512);
  });

export const createRug = () =>
  paint(512, 1024, (g) => {
    g.fillStyle = '#e9ddcc';
    g.fillRect(0, 0, 512, 1024);
    g.strokeStyle = '#a98f86';
    g.lineWidth = 7;
    for (let i = -1024; i < 1024; i += 128) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i + 1024, 1024);
      g.moveTo(i + 1024, 0);
      g.lineTo(i, 1024);
      g.stroke();
    }
    g.lineWidth = 26;
    g.strokeStyle = '#c4a89a';
    g.strokeRect(20, 20, 472, 984);
  });

export const createGingham = () =>
  paint(256, 256, (g) => {
    g.fillStyle = '#efe7dc';
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(80,70,80,.5)';
    for (let i = 0; i < 2; i++) {
      g.fillRect(i * 128, 0, 64, 256);
      g.fillRect(0, i * 128, 256, 64);
    }
  });

/** Мяккае свячэнне вакол лямпачак. */
export const createGlow = () =>
  paint(128, 128, (g) => {
    const light = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    light.addColorStop(0, 'rgba(255,255,255,.9)');
    light.addColorStop(0.25, 'rgba(255,255,255,.35)');
    light.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = light;
    g.fillRect(0, 0, 128, 128);
  });

/** Дубовы шпон: доўгія вертыкальныя валокны. */
export const createOak = () =>
  paint(512, 1024, (g, random) => {
    g.fillStyle = '#b58a61';
    g.fillRect(0, 0, 512, 1024);
    for (let i = 0; i < 150; i++) {
      const x = random() * 512;
      g.strokeStyle = ['rgba(120,78,48,.28)', 'rgba(222,182,138,.3)', 'rgba(140,96,62,.22)'][i % 3];
      g.lineWidth = 1 + random() * 5;
      g.beginPath();
      g.moveTo(x, 0);
      g.bezierCurveTo(x + 10 * random(), 340, x - 12 * random(), 680, x, 1024);
      g.stroke();
    }
    g.fillStyle = 'rgba(88,55,38,.6)';
    g.fillRect(0, 0, 4, 1024);
  });

const stone = (width: number, height: number, base: string, blots: readonly string[], veins: readonly string[], seam: string) =>
  paint(width, height, (g, random) => {
    g.fillStyle = base;
    g.fillRect(0, 0, width, height);
    for (let i = 0; i < 70; i++) {
      const [x, y, r] = [random() * width, random() * height, 60 + random() * 160];
      const blot = g.createRadialGradient(x, y, 0, x, y, r);
      blot.addColorStop(0, blots[i % blots.length]);
      // той жа колер з нулявой шчыльнасцю: празрысты чорны даваў брудныя плямы
      blot.addColorStop(1, blots[i % blots.length].replace(/[^,]+\)$/, '0)'));
      g.fillStyle = blot;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < veins.length * 4; i++) {
      g.strokeStyle = veins[i % veins.length];
      g.lineWidth = 1 + random() * 4;
      g.beginPath();
      let [x, y] = [random() * width, random() * height];
      g.moveTo(x, y);
      // плаўная жылка: заломы згладжаныя, каб зблізку не былі вуглаватымі
      for (let k = 0; k < 6; k++) {
        const [bendX, bendY] = [x + 30 + random() * 70, y + (random() - 0.5) * 60];
        [x, y] = [bendX + 20 + random() * 70, bendY + (random() - 0.4) * 60];
        g.quadraticCurveTo(bendX, bendY, x, y);
      }
      g.stroke();
    }
    g.strokeStyle = seam;
    g.lineWidth = 5;
    g.strokeRect(0, 0, width, height);
  });
/** Светлы камень на сценах ванных. */
export const createStone = () => stone(1024, 512, '#cdc2b2', ['rgba(232,222,206,.3)', 'rgba(170,156,138,.18)'], ['rgba(150,136,120,.25)'], 'rgba(120,106,94,.6)');
/** Шэра-сіні камень у душы. */
export const createMarble = () => stone(1024, 512, '#9aa3a6', ['rgba(104,120,130,.4)', 'rgba(206,208,200,.4)', 'rgba(170,140,108,.3)'], ['rgba(226,226,214,.5)', 'rgba(70,78,86,.45)', 'rgba(170,124,84,.5)'], 'rgba(48,56,64,.7)');
/** Шэрая плітка калідора. */
export const createGreyTile = () => stone(1024, 512, '#c9cac3', ['rgba(226,228,220,.35)', 'rgba(170,172,166,.2)'], ['rgba(160,162,156,.25)'], 'rgba(120,122,120,.65)');

/** Сцёганае пакрывала: ромбы, выпуклыя пасярэдзіне. */
export const createQuilt = () =>
  paint(512, 512, (g) => {
    g.fillStyle = '#a9a4ae';
    g.fillRect(0, 0, 512, 512);
    for (const [cx, cy] of [[0, 0], [512, 0], [0, 512], [512, 512], [256, 256]]) {
      const puff = g.createRadialGradient(cx - 60, cy - 60, 10, cx, cy, 250);
      puff.addColorStop(0, '#d6d1d8');
      puff.addColorStop(0.55, '#b8b2bc');
      puff.addColorStop(1, '#8f8997');
      g.fillStyle = puff;
      g.beginPath();
      g.moveTo(cx, cy - 256);
      g.lineTo(cx + 256, cy);
      g.lineTo(cx, cy + 256);
      g.lineTo(cx - 256, cy);
      g.fill();
    }
    g.strokeStyle = 'rgba(92,86,102,.85)';
    g.lineWidth = 6;
    g.setLineDash([20, 9]);
    for (const [x0, y0, x1, y1] of [[0, 256, 256, 0], [256, 0, 512, 256], [512, 256, 256, 512], [256, 512, 0, 256]]) {
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.stroke();
    }
  });

/** Рыфленае шкло перагародкі. */
export const createRibs = () =>
  paint(64, 64, (g) => {
    const rib = g.createLinearGradient(0, 0, 64, 0);
    for (const [at, color] of [[0, '#6f7f86'], [0.3, '#dfeaec'], [0.7, '#b4c4c9'], [1, '#6f7f86']] as const) rib.addColorStop(at, color);
    g.fillStyle = rib;
    g.fillRect(0, 0, 64, 64);
  });

/** Шаўковая хустка: цёмна-сіняе поле, залатыя лісты, рыбкі і сняжынкі, аранжавы край. */
export const createScarfPattern = () =>
  paint(1024, 1024, (g, random) => {
    const [gold, cream, sky, orange] = ['#e2a548', '#f3e3c2', '#8fb6d6', '#dc6428'];
    g.fillStyle = orange;
    g.fillRect(0, 0, 1024, 1024);
    g.fillStyle = cream;
    g.fillRect(52, 52, 920, 920);
    g.fillStyle = '#1b2850';
    g.fillRect(66, 66, 892, 892);
    const at = (x: number, y: number, turn: number, size: number, draw: () => void) => {
      g.save();
      g.translate(x, y);
      g.rotate(turn);
      g.scale(size, size);
      draw();
      g.restore();
    };
    const leaf = (color: string, length: number, width: number) => {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(width, -length * 0.45, 0, -length);
      g.quadraticCurveTo(-width, -length * 0.45, 0, 0);
      g.fill();
      g.strokeStyle = 'rgba(27,40,80,.7)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, -length * 0.1);
      g.lineTo(0, -length * 0.8);
      g.stroke();
    };
    const fish = (color: string) => {
      g.fillStyle = color;
      g.beginPath();
      g.ellipse(0, 0, 46, 21, 0, 0, Math.PI * 2);
      g.moveTo(36, 0);
      g.lineTo(76, -24);
      g.lineTo(66, 0);
      g.lineTo(76, 24);
      g.fill();
      g.fillStyle = '#1b2850';
      g.beginPath();
      g.arc(-27, -4, 4.5, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(27,40,80,.65)';
      g.lineWidth = 3.5;
      for (const x of [-8, 8, 24]) {
        g.beginPath();
        g.arc(x - 14, 0, 17, -0.9, 0.9);
        g.stroke();
      }
    };
    const flake = () => {
      g.strokeStyle = cream;
      g.lineWidth = 4;
      for (let i = 0; i < 6; i++) {
        g.rotate(Math.PI / 3);
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(0, -24);
        g.moveTo(-7, -20);
        g.lineTo(0, -13);
        g.lineTo(7, -20);
        g.stroke();
      }
    };
    for (let i = 0; i < 16; i++) at(512, 512, (i * Math.PI) / 8, 1, () => leaf(i % 2 ? gold : cream, i % 2 ? 205 : 150, i % 2 ? 44 : 34));
    at(512, 512, 0, 1, () => {
      g.fillStyle = orange;
      g.beginPath();
      g.arc(0, 0, 34, 0, Math.PI * 2);
      g.fill();
    });
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2 + 0.2;
      at(512 + Math.cos(angle) * 300, 512 + Math.sin(angle) * 300, angle + Math.PI / 2, 1.05, () => fish([sky, gold, orange][i % 3]));
    }
    for (const [x, y, turn] of [[88, 88, 135], [936, 88, 225], [936, 936, 315], [88, 936, 45]]) for (let k = -2; k <= 2; k++) at(x, y, (turn * Math.PI) / 180 + k * 0.33, 1, () => leaf(k % 2 ? cream : gold, 215 - Math.abs(k) * 28, 34));
    for (let i = 0; i < 26; i++) {
      const [x, y] = [110 + random() * 800, 110 + random() * 800];
      const reach = Math.hypot(x - 512, y - 512);
      if (reach > 385 || (reach > 218 && reach < 245)) at(x, y, random(), 0.7 + random() * 0.5, flake);
    }
  });
