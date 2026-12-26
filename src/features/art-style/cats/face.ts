import {Mesh, ShaderMaterial, SphereGeometry, Color, Vector2} from 'three';
import type {Sdf} from '../../../shared/surface-net';
import {NO_INK_LAYER} from '../render/toon';
import type {CatName} from './coats';

export type Mood = 'open' | 'closed' | 'happy' | 'angry';

/** Мімiка: lid — наколькі расплюшчаныя вочы, smile — прыжмураныя дугой уверх. */
export type FaceUniforms = {uLid: {value: number}; uSmile: {value: number}};

type EyeShape = {x: number; y: number; half: number; top: number; bottom: number; tilt: number; radius: number; curve: number; pupil: [number, number]; iris: [string, string, string]};
/** Памеры ў метрах, у каардынатах галавы. curve: 0,5 — круглае вока, больш — міндалепадобнае. */
export const EYES: Record<CatName, EyeShape> = {
  marusia: {x: 0.0365, y: 0.0, half: 0.0168, top: 0.0118, bottom: 0.013, tilt: 0.14, radius: 0.0195, curve: 0.6, pupil: [0.3, 0.5], iris: ['#4d5a45', '#9caa82', '#c9cfa6']},
  // круглыя, з вялікай зрэнкай і тонкім жоўта-зялёным кантам
  timka: {x: 0.0395, y: -0.001, half: 0.0162, top: 0.0122, bottom: 0.0152, tilt: -0.06, radius: 0.0205, curve: 0.52, pupil: [0.5, 0.56], iris: ['#5a5a2c', '#aeaa62', '#d8d094']},
};
/** Наколькі вочны яблык выступае над паверхняй чэрапа. */
const EYE_BULGE = 0.0033;

export const NOSE = {y: -0.031, mouth: -0.0462} as const;

/** Глыбіня паверхні ў пункце твару, калі глядзець спераду. */
export const surfaceZ = (sdf: Sdf, x: number, y: number) => {
  let z = 0.16;
  for (let i = 0; i < 80 && z > -0.02; i++) {
    const d = sdf(x, y, z);
    if (d < 0.0002) break;
    z -= d * 0.8;
  }
  return z;
};

export const eyeCenter = (cat: CatName, sdf: Sdf): [number, number, number] => {
  const {x, y, radius} = EYES[cat];
  return [x, y, surfaceZ(sdf, x, y) - radius + EYE_BULGE];
};
/** Павека — тонкая скура паверх яблыка. */
export const lidRadius = (cat: CatName) => EYES[cat].radius + 0.0012;

const float = (value: number) => value.toFixed(5);
/** Разрэз вока: дадатнае значэнне — адкрытая частка, адмоўнае — адлегласць да краю павека. */
const openingShader = (cat: CatName) => {
  const {half, top, bottom, tilt, curve} = EYES[cat];
  return /* glsl */ `
    uniform float uLid, uSmile;
    float eyeOpening(vec2 e, out float upper){
      e = mat2(${float(Math.cos(tilt))}, ${float(-Math.sin(tilt))}, ${float(Math.sin(tilt))}, ${float(Math.cos(tilt))}) * e;
      float t = clamp(e.x / ${float(half)}, -1.0, 1.0);
      // бліжэй да носа разрэз вузейшы і цягнецца ўніз
      float arch = pow(max(0.0, 1.0 - t * t), ${float(curve)}) * (1.0 + ${float((curve - 0.5) * 0.73)} * t);
      float hi = ${float(top)} * arch, lo = -${float(bottom)} * arch;
      float seam = mix(lo * 0.45, hi * 0.55, uSmile);
      hi = mix(seam, hi, uLid); lo = mix(seam, lo, uLid);
      upper = hi - e.y;
      float past = abs(e.x) - ${float(half)};
      return past > 0.0 ? -length(vec2(past, e.y)) : min(hi - e.y, e.y - lo);
    }`;
};

/** Афарбоўка скуры твару: павекі, нос, рот, кропкі пад вусамі. */
export const faceShader = (cat: CatName) => {
  const {x, y, half} = EYES[cat];
  const sad = cat === 'timka';
  return /* glsl */ `
    ${openingShader(cat)}
    vec3 paintFace(vec3 c, vec3 p, float layer){
      if (p.z < 0.02 || p.y > 0.045) return c;
      float ax = abs(p.x), upper;
      float open = eyeOpening(vec2(ax - ${float(x)}, p.y - ${float(y)}), upper);
      if (open > 0.0) discard;
      // светлая поўсць вакол вока, цёмны край павека, рыска ад знешняга кутка
      c = mix(c, c * 1.28 + 0.05, smoothstep(-0.0105, -0.0055, open) * 0.65);
      c = mix(c, srgb(0x2A1B1A), smoothstep(-0.0042, -0.0024, open));
      ${sad ? `// цёмная дарожка ад унутранага кутка вока да носа
      vec2 from = vec2(${float(x - half * 0.92)}, ${float(y - 0.005)}), way = vec2(0.0135, -0.0215) - from;
      float along = clamp(dot(vec2(ax, p.y) - from, way) / dot(way, way), 0.0, 1.0);
      c = mix(c, srgb(0x33231B), (1.0 - smoothstep(0.0008, 0.0034, length(vec2(ax, p.y) - from - way * along))) * (1.0 - along * 0.75) * 0.85);` : ''}
      vec2 q = vec2(ax, p.y - ${float(NOSE.y)});
      float width = mix(0.0016, 0.0098, smoothstep(-0.0078, 0.0025, q.y)) * (1.0 - smoothstep(0.0032, 0.0062, q.y) * 0.45);
      float leather = (1.0 - smoothstep(width - 0.0007, width + 0.0007, ax)) * smoothstep(-0.0086, -0.0072, q.y) * (1.0 - smoothstep(0.0048, 0.0062, q.y)) * step(0.06, p.z);
      vec3 pink = mix(srgb(${sad ? '0x9A5238' : '0x8E4B3D'}), srgb(${sad ? '0xC07A55' : '0xB87362'}), smoothstep(-0.005, 0.004, q.y));
      pink = mix(pink, srgb(${sad ? '0x2B1714' : '0x33201C'}), smoothstep(width - 0.0024, width, ax) * ${sad ? '0.9' : '0.8'});
      c = mix(c, pink, leather);
      vec2 hole = vec2((ax - 0.0056) * 0.9 + (q.y + 0.0012) * 0.45, (q.y + 0.0012) - (ax - 0.0056) * 0.5);
      c = mix(c, srgb(0x35191A), (1.0 - smoothstep(0.75, 1.15, length(hole / vec2(0.0027, 0.0014)))) * leather);
      // разрэз пад носам і рот
      float t = clamp(ax / 0.0185, 0.0, 1.0);
      float mouth = ${float(NOSE.mouth)} - ${sad ? '0.0062 * t * (0.55 + 0.45 * t)' : '0.0034 * t'};
      float line = max((1.0 - smoothstep(0.0004, 0.001, ax)) * step(${float(NOSE.mouth)}, p.y) * step(q.y, -0.006),
        (1.0 - smoothstep(0.0005, 0.0012, abs(p.y - mouth) + t * 0.0003)) * step(ax, 0.0185));
      c = mix(c, srgb(0x4A2A26), line * step(0.05, p.z) * 0.9);
      vec2 grid = (vec2(ax, p.y) - vec2(0.0125, -0.0465)) / vec2(0.0046, 0.0044);
      grid.x += floor(grid.y) * 0.35;
      vec2 cell = floor(grid);
      float dot3 = (1.0 - smoothstep(0.1, 0.2, length(fract(grid) - 0.5))) * step(0.0, cell.x) * step(cell.x, 2.0) * step(0.0, cell.y) * step(cell.y, 2.0);
      return mix(c, c * 0.5, dot3 * 0.7);
    }`;
};

/** Наколькі пункт твару голы (0) ці пакрыты поўсцю (1). */
export const furOnFace = (cat: CatName, px: number, y: number, z: number) => {
  if (z < 0.02) return 1;
  const ax = Math.abs(px);
  const ramp = (from: number, to: number, value: number) => Math.min(1, Math.max(0, (value - from) / (to - from)));
  const eye = EYES[cat];
  const lid = Math.hypot((ax - eye.x) / (eye.half + 0.004), (y - eye.y) / (Math.max(eye.top, eye.bottom) + 0.0035));
  const nose = Math.hypot(ax / 0.012, (y - NOSE.y) / 0.0095);
  const t = Math.min(1, ax / 0.0185);
  const mouth = z > 0.05 ? Math.hypot(Math.max(0, ax - 0.0185), y - (NOSE.mouth - (cat === 'timka' ? 0.0062 * t * (0.55 + 0.45 * t) : 0.0034 * t))) : 1;
  return Math.min(ramp(0.88, 1.08, lid), ramp(0.95, 1.2, nose), ramp(0.0015, 0.006, mouth) * 0.8 + 0.2);
};

/** Вочны яблык: радужка з валокнамі і глыбінёй, зрэнка, цень павека, бляск. */
export const createEye = (cat: CatName, side: -1 | 1, center: [number, number, number], face: FaceUniforms) => {
  const {iris, x, y, radius, pupil} = EYES[cat];
  const gaze = new Vector2();
  const material = new ShaderMaterial({
    uniforms: {...face, uGaze: {value: gaze}, uSide: {value: side}, uRing: {value: new Color(iris[0])}, uIris: {value: new Color(iris[1])}, uCore: {value: new Color(iris[2])}},
    vertexShader: /* glsl */ `
      varying vec3 vP, vDir, vView, vN;
      uniform float uSide;
      void main(){
        vP = position + vec3(uSide * ${float(center[0])}, ${float(center[1])}, 0.0);
        vDir = normalize(position);
        vec4 world = modelMatrix * vec4(position, 1.0);
        vView = normalize(transpose(mat3(modelMatrix)) * (cameraPosition - world.xyz));
        vN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vP, vDir, vView, vN;
      uniform vec2 uGaze; uniform vec3 uRing, uIris, uCore; uniform float uSide;
      ${openingShader(cat)}
      float hash(float n){ return fract(sin(n * 91.7) * 4375.5); }
      float fibre(float a, float n){ float k = a * n; return mix(hash(floor(k)), hash(mod(floor(k) + 1.0, n)), smoothstep(0.0, 1.0, fract(k))); }
      void main(){
        // радужка ляжыць глыбей за рагавіцу і ссоўваецца, калі глядзець збоку
        vec2 q = vDir.xy - uGaze - normalize(vView).xy * 0.12;
        float r = length(q) / 0.86;
        float a = atan(q.y, q.x) / 6.28318 + 0.5;
        float grain = fibre(a, 64.0) * 0.6 + fibre(a, 23.0) * 0.4;
        vec3 c = mix(uCore, uIris, smoothstep(0.22, 0.62, r + grain * 0.16));
        c = mix(c, uRing, smoothstep(0.62, 0.98, r + (grain - 0.5) * 0.12));
        c *= 0.8 + grain * 0.36;
        // святло збіраецца ў процілеглым ад сонца баку радужкі
        c *= 1.0 + 0.45 * smoothstep(0.1, -0.7, q.y);
        float pupil = length(q / vec2(${float(pupil[0])}, ${float(pupil[1])}));
        c = mix(vec3(0.006, 0.005, 0.008), c, smoothstep(0.93, 1.07, pupil + (grain - 0.5) * 0.04));
        float upper;
        float open = eyeOpening(vec2(vP.x * uSide - ${float(x)}, vP.y - ${float(y)}), upper);
        c *= mix(0.22, 1.0, smoothstep(0.0, 0.0072, upper)) * mix(0.45, 1.0, smoothstep(0.0, 0.0022, open));
        vec3 n = normalize(vN);
        c += vec3(0.95, 0.98, 1.0) * smoothstep(0.9805, 0.9855, dot(n, normalize(vec3(-0.3, 0.4, 0.86))));
        c += vec3(0.3, 0.4, 0.45) * smoothstep(0.975, 0.995, dot(n, normalize(vec3(0.36, -0.34, 0.86)))) * 0.4 * smoothstep(0.9, 1.2, pupil);
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const eye = new Mesh(new SphereGeometry(radius, 40, 28), material);
  eye.position.set(side * center[0], center[1], center[2]);
  eye.layers.set(NO_INK_LAYER);
  return {eye, gaze};
};
