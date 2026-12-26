// Малюе Марусю і Цімку ў SVG: node src/features/art-style/cats/draw-cats.mjs
import {mkdirSync, writeFileSync} from 'node:fs';

const OUT = new URL('../../../../public/art/cats/', import.meta.url);
const f = (n) => n.toFixed(1);
let uid = 0;

const spline = (pts, closed, n = 16) => {
  const L = pts.length, out = [];
  const at = (i) => (closed ? pts[(i + L) % L] : pts[Math.max(0, Math.min(L - 1, i))]);
  for (let i = 0; i < (closed ? L : L - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)));
    }
  }
  if (!closed) out.push(pts[L - 1]);
  return out;
};

/**
 * Замкнёны контур па гадзіннікавай стрэлцы. grow — таўшчыня вонкі.
 * tufts — [доля даўжыні 0..1, вышыня, шырыня]: рэдкія пасмы, якія плаўна сыходзяць у вастрыё ўніз.
 */
const outline = (pts, {grow = 0, tufts = []} = {}) => {
  const c = spline(pts, true, 20), L = c.length;
  const len = [0];
  for (let i = 1; i <= L; i++) len.push(len[i - 1] + Math.hypot(c[i % L][0] - c[i - 1][0], c[i % L][1] - c[i - 1][1]));
  const total = len[L];
  const pos = (s) => {
    s = ((s % total) + total) % total;
    let lo = 0, hi = L;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (len[m] <= s) lo = m; else hi = m; }
    const a = c[lo], b = c[(lo + 1) % L], t = (s - len[lo]) / (len[lo + 1] - len[lo] || 1);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  };
  const steps = Math.round(total / 3), out = [];
  const T = tufts.map(([t, h, w]) => { const a = pos(t * total - 6), b = pos(t * total + 6); return {s: t * total, h, w, dir: b[1] >= a[1] ? 1 : -1}; });
  const samples = Array.from({length: steps}, (_, i) => (i / steps) * total).concat(T.map((t) => t.s)).sort((a, b) => a - b);
  for (const s of samples) {
    const p = pos(s), a = pos(s - 5), b = pos(s + 5), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l;
    let h = grow, slide = 0;
    for (const t of T) {
      let d = (s - t.s) * t.dir;
      if (d > total / 2) d -= total; if (d < -total / 2) d += total;
      const u = d <= 0 ? 1 + d / t.w : 1 - d / (t.w * 0.3);
      if (u > 0) { const k = d <= 0 ? u ** 2.2 : u ** 1.5; h += t.h * k; slide += t.h * 0.7 * k * t.dir; }
    }
    out.push([p[0] + ty * h + tx * slide, p[1] - tx * h + ty * slide]);
  }
  return `M${out.map((p) => p.map(f).join(' ')).join('L')}Z`;
};

/** Паласа, вострая на канцах. */
const stripe = (pts, w, fill, op = 1) => {
  const c = spline(pts, false, 10), A = [], B = [];
  c.forEach((p, i) => {
    const a = c[Math.max(0, i - 1)], b = c[Math.min(c.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const k = (w / 2) * Math.sin((Math.PI * i) / (c.length - 1)) ** 0.75;
    const n = [((b[1] - a[1]) / l) * k, (-(b[0] - a[0]) / l) * k];
    A.push([p[0] + n[0], p[1] + n[1]]); B.unshift([p[0] - n[0], p[1] - n[1]]);
  });
  return `<path d="M${[...A, ...B].map((p) => p.map(f).join(' ')).join('L')}Z" fill="${fill}" opacity="${op}"/>`;
};
const line = (c, d, w = 2.2, op = 1) => `<path d="${d}" fill="none" stroke="${c.line}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${op}"/>`;
const blob = (d, fill, op = 1) => `<path d="${d}" fill="${fill}" opacity="${op}"/>`;

/** Частка цела: роўны колер, малюнак поўсці, чоткі халодны цень і цёплы светлы край. */
const part = (c, d, fill, marks = '', {sh = [-26, -14], rim = [5, 5], shade = 0.34, noLine} = {}) => {
  const id = `${c.name}${uid++}`;
  return `<clipPath id="${id}"><path d="${d}"/></clipPath>
<mask id="${id}s" maskUnits="userSpaceOnUse" x="-400" y="-400" width="1800" height="1800"><rect x="-400" y="-400" width="1800" height="1800" fill="#fff"/><path d="${d}" fill="#000" transform="translate(${sh})"/></mask>
<mask id="${id}r" maskUnits="userSpaceOnUse" x="-400" y="-400" width="1800" height="1800"><rect x="-400" y="-400" width="1800" height="1800" fill="#fff"/><path d="${d}" fill="#000" transform="translate(${rim})"/></mask>
<g clip-path="url(#${id})"><path d="${d}" fill="${fill}"/>${marks}
<path d="${d}" fill="#5b4a78" opacity="${shade}" mask="url(#${id}s)"/><path d="${d}" fill="#ffe2ae" opacity=".55" mask="url(#${id}r)"/></g>${noLine ? '' : line(c, d)}`;
};

const CATS = {
  marusia: {name: 'marusia', fluffy: true, line: '#5a4442', base: '#a08c7b', dark: '#6b5a54', warm: '#c5a17c', white: '#fdf7ef', nose: '#cc8274', ear: '#e7b9ab', iris: ['#4f7a6a', '#a9cba2']},
  timka: {name: 'timka', fluffy: false, line: '#4d3830', base: '#998069', dark: '#4f3d36', warm: '#c18f63', white: '#f4e4cf', nose: '#c57c67', ear: '#dcae97', iris: ['#83953f', '#dfe293']},
};

/** Галава; yaw паварочвае рысы твару, нібы яны ляжаць на шары. */
const head = (c, mood, yaw) => {
  const R = 132, m = c.fluffy, D = c.dark, W = c.white;
  const wx = (x, k = 1) => R * Math.sin(Math.asin(Math.max(-0.98, Math.min(0.98, x / R))) + yaw * k);
  const w = (pts, k) => pts.map(([x, y]) => [wx(x, k), y]);
  const st = (pts, t, col, o) => stripe(w(pts), t, col, o);
  const two = (pts, t, col, o) => st(pts, t, col, o) + st(pts.map(([x, y]) => [-x, y]), t, col, o);
  const P = (s, x, y) => `${f(wx(s * x, 0.35))} ${f(y)}`;

  const ear = (s) => m
    ? part(c, `M${P(s, 88, -22)}Q${P(s, 98, -78)} ${P(s, 86, -122)}Q${P(s, 50, -106)} ${P(s, 20, -70)}Z`, c.base,
      `<path d="M${P(s, 80, -36)}Q${P(s, 90, -80)} ${P(s, 81, -106)}Q${P(s, 54, -98)} ${P(s, 40, -72)}Z" fill="${c.ear}"/><path d="M${P(s, 30, -58)}Q${P(s, 46, -92)} ${P(s, 69, -98)}Q${P(s, 58, -84)} ${P(s, 62, -70)}Q${P(s, 70, -86)} ${P(s, 80, -90)}Q${P(s, 72, -68)} ${P(s, 76, -44)}Z" fill="${W}"/>`, {sh: [-14, -4], shade: 0.2})
      + line(c, `M${P(s, 86, -121)}l${s * 3} -9`, 1.8)
    : part(c, `M${P(s, 30, -80)}C${P(s, 46, -106)} ${P(s, 84, -100)} ${P(s, 103, -44)}C${P(s, 86, -45)} ${P(s, 58, -54)} ${P(s, 30, -80)}Z`, D,
      `<path d="M${P(s, 40, -84)}Q${P(s, 70, -88)} ${P(s, 88, -58)}" fill="none" stroke="${c.base}" stroke-width="13" opacity=".55" stroke-linecap="round"/>`, {sh: [-8, -6]})
      + `<path d="M${P(s, 101, -45)}C${P(s, 86, -45)} ${P(s, 70, -50)} ${P(s, 54, -61)}" fill="none" stroke="${c.ear}" stroke-width="4" stroke-linecap="round"/>`;

  const half = m ? [[46, -78], [86, -46], [106, 0], [110, 40], [80, 74], [36, 90]] : [[48, -80], [90, -46], [107, 4], [103, 46], [72, 78], [34, 91]];
  const pts = [[0, m ? -84 : -86], ...half, [0, m ? 90 : 94], ...half.map(([x, y]) => [-x, y]).reverse()];
  const face = outline(pts, m ? {tufts: [[0.25, 7, 30], [0.31, 13, 36], [0.365, 15, 36], [0.42, 12, 32], [0.75, 7, 30], [0.69, 13, 36], [0.635, 15, 36], [0.58, 12, 32]]} : {});

  let marks;
  if (m) {
    marks = blob(outline(w([[0, -100], [60, -96], [100, -40], [100, 0], [70, -22], [34, -26], [12, -40], [-12, -40], [-34, -26], [-70, -22], [-100, 0], [-100, -40], [-60, -96]])), D, 0.5)
      + two([[16, -88], [21, -66], [17, -44]], 8, D, 0.8) + two([[36, -86], [44, -64], [42, -44]], 7, D, 0.7)
      + two([[62, 2], [84, 4], [108, -8]], 7, D, 0.8) + two([[58, 20], [82, 28], [106, 26]], 6, D, 0.65)
      + two([[22, -20], [36, -27], [52, -25]], 7, c.warm, 0.9)
      + blob(outline(w([[-3, -60], [7, -20], [10, 12], [20, 34], [44, 46], [48, 64], [56, 110], [-56, 110], [-48, 64], [-44, 46], [-20, 34], [-12, 12], [-11, -20]])), W);
  } else {
    marks = st([[0, -92], [0, -64], [0, -38]], 8, D, 0.85) + two([[15, -92], [19, -66], [14, -34]], 8, D, 0.85) + two([[34, -88], [38, -64], [32, -42]], 7, D, 0.75) + two([[54, -80], [60, -60], [58, -42]], 6, D, 0.6)
      + two([[66, 4], [88, 4], [116, -10]], 7, D, 0.85) + two([[62, 22], [88, 29], [114, 20]], 7, D, 0.75) + two([[62, 42], [82, 52], [106, 48]], 6, D, 0.6)
      + blob(outline(w([[0, -16], [11, 4], [15, 28], [0, 38], [-15, 28], [-11, 4]])), c.warm, 0.75)
      + blob(outline(w([[0, 42], [24, 40], [42, 52], [38, 70], [24, 84], [0, 90], [-24, 84], [-38, 70], [-42, 52], [-24, 40]])), W, 0.95);
  }

  const eye = (s) => {
    const X = (x, y) => [wx(s * x), y];
    const J = (a) => a.map(f).join(' ');
    if (mood === 'sleep') return stripe([X(20, 4), X(40, 15), X(62, 1)], 5, c.line) + line(c, `M${J(X(61, 2))}L${J(X(68, -3))}`, 2);
    const g = mood === 'grumpy', id = `e${c.name}${uid++}`;
    const top = g ? -9 : -20;
    const d = `M${J(X(19, 11))}C${J(X(22, top + 6))} ${J(X(34, top - 1))} ${J(X(45, top))}C${J(X(57, top + 1))} ${J(X(64, g ? -7 : -10))} ${J(X(66, g ? -4 : -5))}C${J(X(64, 14))} ${J(X(54, 23))} ${J(X(41, 23))}C${J(X(29, 23))} ${J(X(22, 18))} ${J(X(19, 11))}Z`;
    const cx = wx(s * 42), rw = Math.abs(wx(s * 54) - wx(s * 30)) / 24;
    return `<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="none" stroke="${c.fluffy ? c.warm : c.white}" stroke-width="7" opacity=".55"/>
<g clip-path="url(#${id})"><rect x="${f(cx - 40)}" y="-30" width="80" height="60" fill="url(#iris-${c.name})"/><ellipse cx="${f(cx)}" cy="3" rx="${f(10.5 * rw)}" ry="15.5" fill="#2a2026"/>
<path d="${d}" fill="#3a2a48" opacity=".42" transform="translate(0 ${g ? -22 : -31})"/><ellipse cx="${f(cx - 7)}" cy="${g ? -1 : -7}" rx="${f(5 * rw)}" ry="${g ? 4.6 : 6}" fill="#fff"/><ellipse cx="${f(cx + 7)}" cy="13" rx="${f(4.5 * rw)}" ry="2.8" fill="#fff" opacity=".6"/></g>
${line(c, d, 1.8)}${stripe([X(17, 13), X(24, top + 6), X(44, top - 1), X(62, g ? -9 : -11), X(73, g ? -8 : -9)], 6, c.line)}`;
  };
  const n = wx(0), nx = (x) => f(wx(x));
  const mouth = mood === 'grumpy' ? `M${nx(-17)} 63Q${nx(-8)} 62 ${f(n)} 56Q${nx(8)} 62 ${nx(17)} 63` : `M${nx(-16)} 58Q${nx(-8)} 65 ${f(n)} 57Q${nx(8)} 65 ${nx(16)} 58`;
  const whisk = [-1, 1].flatMap((s) => [0, 1, 2].map((i) => `<path d="M${nx(s * 36)} ${50 + i * 6}Q${f(wx(s * 80) + s * 6)} ${40 + i * 11} ${f(wx(s * 60) + s * (74 - i * 5))} ${42 + i * 17}" fill="none" stroke="#fffaf0" stroke-width="1.7" stroke-linecap="round" opacity=".95"/>`)).join('');
  return `${ear(-1)}${ear(1)}${part(c, face, c.base, marks, {sh: [-15, -12], shade: 0.26})}${eye(-1)}${eye(1)}
<path d="M${nx(-9)} 39Q${f(n)} 35 ${nx(9)} 39Q${nx(6)} 48 ${f(n)} 50Q${nx(-6)} 48 ${nx(-9)} 39Z" fill="${c.nose}"/>${line(c, `M${nx(-9)} 39Q${f(n)} 35 ${nx(9)} 39Q${nx(6)} 48 ${f(n)} 50Q${nx(-6)} 48 ${nx(-9)} 39M${f(n)} 50V57`, 1.7)}${line(c, mouth, 1.9)}${whisk}`;
};
const placeHead = (c, x, y, s, r, mood, yaw = 0.2) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s})">${head(c, mood, yaw)}</g>`;

const tail = (c, pts, w) => {
  const p = spline(pts, false, 10), L = [], R = [], last = p.length - 1, m = c.fluffy;
  const nrm = (i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(last, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; };
  const half = (t) => (m ? w * (0.32 + 0.28 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.1))) : w * 0.5 * (1 - 0.2 * t));
  for (let i = 0; i <= last; i += 5) { const n = nrm(i), k = half(i / last); L.push([p[i][0] + n[0] * k, p[i][1] + n[1] * k]); R.unshift([p[i][0] - n[0] * k, p[i][1] - n[1] * k]); }
  const n = nrm(last), k = half(1) * (m ? 1.5 : 0.8), e = [p[last][0] - n[1] * k, p[last][1] + n[0] * k];
  const along = (from) => `M${p.slice(Math.round(last * from)).map((q) => q.map(f).join(' ')).join('L')}`;
  const ring = (t) => { const i = Math.round(t * last), v = nrm(i), q = p[i]; return `<path d="M${f(q[0] + v[0] * w)} ${f(q[1] + v[1] * w)}L${f(q[0] - v[0] * w)} ${f(q[1] - v[1] * w)}" stroke="${c.dark}" stroke-width="11" opacity=".75"/>`; };
  const marks = m ? "" : [0.22, 0.4, 0.57, 0.72].map(ring).join('') + `<path d="${along(0.85)}" stroke="#33262a" stroke-width="${w * 1.5}" fill="none"/><circle cx="${f(e[0])}" cy="${f(e[1])}" r="${w * 0.6}" fill="#33262a"/>`;
  return part(c, outline([...L, e, ...R], m ? {tufts: [[0.2, 10, 40], [0.32, 12, 40], [0.43, 12, 34], [0.6, 12, 40], [0.72, 10, 40]]} : {}), m ? '#78665d' : c.base, marks, {sh: [-10, -10]});
};
const toes = (c, x, y) => line(c, `M${x - 6} ${y - 9}q-2 5 0 9M${x + 7} ${y - 9}q-1 5 1 9`, 1.8, 0.85);
const ground = (x, y, rx, ry) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#4b3a63" opacity=".26"/>`;
const wrap = (c, w, h, inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}"><defs><linearGradient id="iris-${c.name}" x1="0" y1="0" x2="0" y2="1"><stop offset=".25" stop-color="${c.iris[0]}"/><stop offset=".95" stop-color="${c.iris[1]}"/></linearGradient></defs>${inner}</svg>`;

/** Пухнаты каўнер Марусі: белы спераду, шэры па баках. */
const ruff = (c, x, y, k, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${k})">${part(c, outline([[0, -70], [84, -52], [122, 0], [96, 52], [44, 92], [4, 112], [-40, 92], [-94, 56], [-122, 2], [-84, -52]], {tufts: [[0.2, 14, 44], [0.29, 18, 46], [0.375, 18, 44], [0.46, 20, 40], [0.56, 18, 40], [0.65, 18, 44], [0.74, 18, 46], [0.82, 13, 44]]}), c.base,
  stripe([[-110, -30], [-96, 20], [-70, 60]], 22, c.dark, 0.45) + stripe([[-78, -20], [-72, 26], [-54, 60]], 15, c.warm, 0.7) + stripe([[112, -30], [100, 16], [84, 50]], 16, c.dark, 0.4)
  + blob(outline([[4, -80], [70, -40], [84, 4], [70, 70], [40, 130], [-34, 130], [-50, 70], [-56, 8], [-44, -40]], {tufts: [[0.3, 12, 40], [0.7, 14, 40], [0.8, 12, 40]]}), c.white)
  + `<path d="M-90 -60Q8 78 110 -60V-100H-90Z" fill="#5b4a78" opacity=".2"/>` + [[-20, 40], [14, 52], [40, 34], [0, 76]].map(([a, b]) => line(c, `M${a} ${b}q2 12 -4 24`, 1.6, 0.25)).join(''), {sh: [-16, -14], shade: 0.22})}</g>`;

/** Белая шкарпэтка з мяккім краем. */
const sock = (c, x, y, w = 60) => blob(outline([[x - w, y], [x - w / 3, y - 9], [x, y + 2], [x + w / 3, y - 8], [x + w, y], [x + w, y + 150], [x - w, y + 150]]), c.white);
const bands = (c, list, w = 9, op = 0.75) => list.map(([x1, x2, y]) => stripe([[x1, y - 5], [(x1 + x2) / 2, y + 4], [x2, y - 5]], w, c.dark, op)).join('');

const sit = (c, mood) => {
  const m = c.fluffy, g = m ? 13 : 7;
  const body = outline([[330, 215], [402, 262], [436, 345], [436, 440], [420, 560], [390, 640], [220, 650], [126, 622], [102, 540], [128, 430], [186, 330], [252, 246]],
    {grow: g, tufts: m ? [[0.2, 12, 50], [0.62, 11, 80], [0.7, 13, 80], [0.78, 13, 80], [0.86, 11, 80]] : []});
  const bodyMarks = m
    ? blob(outline([[250, 230], [220, 330], [170, 440], [130, 560], [60, 600], [60, 400], [160, 260]].reverse()), c.dark, 0.5)
      + stripe([[262, 330], [240, 400], [246, 470]], 16, c.warm, 0.6) + stripe([[300, 350], [286, 410], [296, 460]], 13, c.dark, 0.35)
      + blob(outline([[350, 225], [430, 240], [480, 340], [470, 480], [430, 660], [385, 640], [372, 500], [326, 420], [316, 320]], {tufts: [[0.72, 16, 44], [0.79, 16, 44], [0.86, 14, 40]]}), c.white)
    : [[250, 262, 200, 300], [216, 312, 160, 360], [262, 330, 236, 420], [180, 370, 128, 430], [310, 340, 296, 430]].map(([a, b, x, y]) => stripe([[a, b], [(a + x) / 2 - 6, (b + y) / 2], [x, y]], 13, c.dark, 0.6)).join('')
      + bands(c, [[360, 450, 316], [372, 456, 356], [382, 456, 396]], 9, 0.55);
  const leg = (dx, dy, far) => {
    const d = outline([[372 + dx, 400 + dy], [420 + dx, 412 + dy], [422 + dx, 500 + dy], [414 + dx, 600 + dy], [430 + dx, 634 + dy], [426 + dx, 652 + dy], [398 + dx, 657 + dy], [372 + dx, 650 + dy], [372 + dx, 600 + dy], [364 + dx, 500 + dy]], {grow: m ? 0 : 5});
    return part(c, d, c.base, (m ? sock(c, 396 + dx, 520 + dy) : bands(c, [[355 + dx, 432 + dx, 470], [355 + dx, 430 + dx, 508], [358 + dx, 428 + dx, 546], [362 + dx, 424 + dx, 582]])) + (far ? `<rect width="700" height="760" fill="#5b4a78" opacity=".3"/>` : ''), {sh: [-13, 0], shade: 0.26}) + toes(c, 404 + dx, 652 + dy);
  };
  const haunch = outline([[196, 440], [270, 462], [306, 530], [300, 600], [262, 640], [180, 644], [128, 612], [114, 540], [138, 470]], {grow: m ? 2 : 6, tufts: m ? [[0.2, 10, 46], [0.3, 12, 46], [0.72, 14, 50]] : []});
  const hindPaw = outline([[220, 620], [290, 616], [334, 630], [340, 650], [310, 660], [224, 658], [206, 640]], {grow: m ? 0 : 3});
  return wrap(c, 600, 740, ground(275, 664, 232, 26) + leg(34, -12, true) + part(c, body, c.base, bodyMarks)
    + ''
    + leg(0, 0) + (m ? ruff(c, 372, 314, 0.98, -4) : '')
    + part(c, haunch, c.base, m ? stripe([[170, 480], [226, 500], [250, 560]], 16, c.dark, 0.35) + stripe([[150, 540], [200, 552], [220, 600]], 14, c.warm, 0.5) : [[150, 490, 236, 476], [138, 534, 258, 522], [140, 578, 262, 572], [160, 616, 250, 616]].map(([a, b, x, y]) => stripe([[a, b], [(a + x) / 2, (b + y) / 2 - 12], [x, y]], 12, c.dark, 0.65)).join(''), {shade: 0.28})
    + part(c, hindPaw, m ? c.white : c.base, '', {sh: [-6, -8], shade: 0.24}) + toes(c, 318, 656)
    + tail(c, [[128, 612], [78, 640], [110, 682], [210, 694], [312, 684]], m ? 66 : 42) + placeHead(c, m ? 358 : 352, m ? 174 : 170, 1.14, m ? -3 : 0, mood));
};

const walk = (c, mood) => {
  const m = c.fluffy, g = m ? 15 : 8, D = c.dark;
  const body = outline([[340, 208], [470, 200], [556, 238], [588, 300], [556, 366], [470, 388], [360, 382], [258, 362], [186, 340], [164, 274], [206, 216]], {grow: g, tufts: m ? [[0.33, 13, 56], [0.41, 15, 60], [0.49, 15, 60], [0.57, 13, 60], [0.72, 12, 50], [0.79, 10, 50]] : []});
  const marks = m
    ? blob(outline([[180, 190], [340, 180], [520, 180], [540, 226], [430, 244], [300, 250], [190, 262], [150, 240]], {tufts: [[0.55, 16, 60], [0.66, 16, 60], [0.76, 16, 60]]}), D, 0.55) + stripe([[300, 250], [316, 296], [306, 336]], 14, D, 0.35) + stripe([[380, 246], [398, 290], [388, 330]], 14, c.warm, 0.7) + stripe([[240, 256], [250, 300], [240, 330]], 13, c.warm, 0.5)
      + blob(outline([[590, 210], [620, 300], [580, 420], [240, 420], [240, 372], [360, 358], [470, 344], [520, 290], [540, 230]], {tufts: [[0.72, 12, 40], [0.8, 14, 44], [0.88, 14, 40]]}), c.white)
    : stripe([[180, 214], [340, 202], [520, 208]], 22, D, 0.7) + [212, 256, 300, 344, 388, 432].map((x, i) => stripe([[x + 12, 200], [x - 2, 256], [x + 8, 316 + (i % 2) * 24]], 12, D, 0.62)).join('') + blob(outline([[200, 380], [360, 368], [560, 350], [560, 430], [200, 430]]), c.white, 0.35);
  const leg = (pts, tx, far, b) => part(c, outline(pts, {grow: m ? 5 : 6}), c.base, (m ? sock(c, tx, 448, 90) : bands(c, b)) + (far ? `<rect width="800" height="560" fill="#5b4a78" opacity=".36"/>` : ''), {sh: [-12, 0], shade: 0.26}) + toes(c, tx, 514);
  const thigh = [[190, 262], [262, 270], [292, 322], [270, 384], [238, 424], [232, 474], [256, 498], [256, 514], [228, 519], [198, 514], [196, 470], [192, 430], [172, 372], [164, 310]];
  const fore = [[500, 286], [560, 292], [572, 360], [582, 430], [600, 488], [616, 502], [614, 516], [588, 520], [562, 514], [552, 460], [530, 392], [500, 340]];
  const farHind = [[240, 320], [310, 330], [332, 392], [316, 444], [334, 494], [338, 508], [312, 514], [284, 508], [282, 446], [276, 396]];
  const farFore = [[480, 320], [540, 330], [530, 396], [494, 448], [492, 494], [498, 508], [472, 514], [444, 508], [450, 446], [474, 394]];
  return wrap(c, 760, 560, ground(395, 516, 250, 18) + tail(c, m ? [[190, 254], [124, 232], [82, 170], [96, 96]] : [[190, 252], [122, 250], [76, 206], [70, 140]], m ? 74 : 40)
    + leg(farHind, 314, true, [[260, 345, 400], [268, 335, 436], [270, 340, 470]]) + leg(farFore, 474, true, [[455, 545, 396], [440, 520, 432], [430, 510, 468]])
    + part(c, body, c.base, marks, {sh: [-10, -30]})
    + leg(fore, 592, false, [[495, 590, 350], [510, 596, 390], [530, 600, 428], [540, 612, 464]]) + leg(thigh, 234, false, [[165, 290, 316], [165, 300, 354], [176, 270, 394], [184, 250, 432], [184, 250, 468]])
    // клубы і плячо зліваюцца з целам: хаваем верхні край ног
    + `<g>${blob(outline([[196, 250], [262, 250], [280, 290], [230, 306], [180, 290]]), c.base)}${blob(outline([[498, 270], [560, 272], [558, 312], [520, 320], [494, 304]]), c.base)}</g>` + (m ? ruff(c, 578, 270, 0.86, -8) : '')
    + placeHead(c, m ? 598 : 592, m ? 158 : 166, m ? 0.98 : 1, 2, mood));
};

const belly = (c, mood, rot) => {
  const m = c.fluffy, D = c.dark, flip = (pts) => pts.map(([x, y]) => [600 - x, y]).reverse(), side = (s, pts) => (s > 0 ? pts : flip(pts));
  // святло ідзе злева ўверсе на гатовай выяве, таму цені паварочваем назад
  const a = (-rot * Math.PI) / 180, turn = ([x, y]) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  const L = (sh, shade = 0.28) => ({sh: turn(sh), rim: turn([4, 5]), shade});
  const body = outline([[300, 240], [366, 272], [408, 370], [418, 480], [398, 580], [340, 636], [260, 636], [202, 580], [182, 480], [192, 370], [234, 272]], {grow: m ? 20 : 8, tufts: m ? [[0.14, 14, 50], [0.22, 18, 60], [0.31, 18, 60], [0.39, 14, 50], [0.61, 14, 50], [0.69, 18, 60], [0.78, 18, 60], [0.86, 14, 50]] : []});
  const marks = m
    ? blob(outline([[300, 220], [356, 290], [376, 390], [380, 500], [366, 600], [300, 680], [234, 600], [220, 500], [224, 390], [244, 290]], {tufts: [[0.18, 14, 44], [0.27, 16, 50], [0.36, 14, 44], [0.64, 14, 44], [0.73, 16, 50], [0.82, 14, 44]]}), c.white) + [[280, 400], [322, 440], [286, 500], [320, 550], [262, 560]].map(([x, y]) => line(c, `M${x} ${y}q4 14 14 22`, 1.6, 0.28)).join('')
    : blob(outline([[300, 290], [350, 370], [362, 480], [340, 580], [300, 606], [260, 580], [238, 480], [250, 370]]), c.warm, 0.75) + blob(outline([[300, 440], [330, 490], [324, 566], [300, 590], [276, 566], [270, 490]]), c.white, 0.45)
      + [350, 396, 442, 488, 534, 576].map((y) => stripe([[430, y - 14], [396, y], [366, y + 2]], 11, D, 0.65) + stripe([[170, y - 14], [204, y], [234, y + 2]], 11, D, 0.65)).join('');
  const hind = (s, bend) => {
    const x = (v) => 300 + s * v;
    const pts = side(s, [[316, 596], [392, 556], [424, 620], [432 + bend, 700], [444 + bend, 760], [430 + bend, 786], [404 + bend, 784], [392 + bend, 750], [372, 690]]);
    const pad = m ? '#e9ada0' : '#4a3634', px = x(120 + bend);
    return part(c, outline(pts, {grow: m ? 3 : 5, tufts: m ? [[0.3, 7, 34], [0.75, 7, 34]] : []}), m ? c.white : c.base, m ? stripe([[x(110), 550], [x(130), 610], [x(132), 670]], 34, c.base) : [622, 660, 698].map((y) => stripe([[x(60), y + 12], [x(100), y], [x(150), y - 12]], 10, D, 0.7)).join(''), L([-10, -6]))
      + `<ellipse cx="${px}" cy="770" rx="9" ry="7" fill="${pad}"/>${[-11, -4, 4, 11].map((v) => `<ellipse cx="${px + v}" cy="${Math.abs(v) > 8 ? 760 : 756}" rx="2.8" ry="3.8" fill="${pad}"/>`).join('')}`;
  };
  const fore = (s, dy) => {
    const pts = side(s, [[372, 288 + dy], [408, 318 + dy], [414, 366 + dy], [388, 398 + dy], [352, 412 + dy], [336, 400 + dy], [340, 384 + dy], [366, 362 + dy], [366, 328 + dy]]);
    const x = (v) => 300 + s * v;
    return part(c, outline(pts, {grow: m ? 3 : 5}), c.base, m ? `<circle cx="${x(38)}" cy="${404 + dy}" r="30" fill="${c.white}"/>` : [328, 356].map((y) => stripe([[x(58), y + 8 + dy], [x(90), y + dy], [x(130), y + 4 + dy]], 9, D, 0.7)).join('') + stripe([[x(66), 372 + dy], [x(80), 392 + dy], [x(92), 416 + dy]], 9, D, 0.7), L([-8, -6]))
      + line(c, `M${x(46)} ${394 + dy}l${s * -6} 5M${x(52)} ${404 + dy}l${s * -5} 6`, 1.7, 0.85);
  };
  return wrap(c, 860, 520, `<g transform="translate(430 268) rotate(${rot}) translate(-300 -470)">${`<path d="${body}" fill="#4b3a63" opacity=".26" transform="translate(${turn([4, 30])})"/>`}
${tail(c, m ? [[300, 620], [312, 690], [290, 760], [306, 826]] : [[300, 620], [306, 690], [288, 750], [304, 806]], m ? 66 : 38)}${hind(-1, 14)}${hind(1, -6)}${part(c, body, c.base, marks, L([-14, -26]))}${fore(-1, 6)}${fore(1, -8)}${placeHead(c, 300, m ? 186 : 190, m ? 1.02 : 1.06, rot > 0 ? 9 : -9, mood, 0.06)}</g>`);
};

mkdirSync(OUT, {recursive: true});
const {marusia, timka} = CATS;
for (const [name, svg] of Object.entries({
  'marusia-sit': sit(marusia, 'open'), 'marusia-walk': walk(marusia, 'open'), 'marusia-belly': belly(marusia, 'sleep', 80),
  'timka-sit': sit(timka, 'grumpy'), 'timka-walk': walk(timka, 'grumpy'), 'timka-belly': belly(timka, 'open', -80),
})) writeFileSync(new URL(`${name}.svg`, OUT), svg);
