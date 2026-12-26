import {Data3DTexture, DataTexture, LinearFilter, RedFormat, RepeatWrapping} from 'three';
import type {MeshToonMaterial} from 'three';
import {toon} from '../render/toon';
import {faceShader} from './face';
import type {FaceUniforms} from './face';

export type CatName = 'marusia' | 'timka';

/** Гатовы выпадковы шум. Лічыць яго формулай на кожным слоі поўсці было прыкладна ўтрая даражэй. */
const createNoise = () => {
  let seed = 11;
  const data = new Uint8Array(64 ** 3).map(() => (seed = (seed * 16807) % 2147483647) >>> 8);
  const noise = new Data3DTexture(data, 64, 64, 64);
  noise.format = RedFormat;
  noise.minFilter = noise.magFilter = LinearFilter;
  noise.wrapS = noise.wrapT = noise.wrapR = RepeatWrapping;
  noise.unpackAlignment = 1;
  noise.needsUpdate = true;
  return noise;
};
const noise = createNoise();

const NOISE = /* glsl */ `
varying vec3 vCoat;
uniform highp sampler3D uNoise;
float noise3(vec3 p){
  vec3 f = fract(p);
  return texture(uNoise, (floor(p) + f * f * (3.0 - 2.0 * f) + 0.5) / 64.0).r;
}
float cut(float edge, float x){ return smoothstep(edge - 0.06, edge + 0.06, x); }
float below(float edge, float x){ return 1.0 - smoothstep(edge - 0.003, edge + 0.003, x); }
vec3 srgb(int hex){ vec3 c = vec3(float((hex >> 16) & 255), float((hex >> 8) & 255), float(hex & 255)) / 255.0; return pow(c, vec3(2.2)); }
`;

const COATS: Record<CatName, {body: string; head: string}> = {
  marusia: {
    // Паводле фота: шэра-карычневая паласатая, белыя манішка клінам, жывот і шкарпэткі, хвост цёмны.
    body: /* glsl */ `
      float n = noise3(p * 34.0) - 0.5;
      float speck = noise3(p * vec3(210.0, 210.0, 90.0));
      vec3 c = mix(srgb(0x5D5653), srgb(0x978D86), speck);
      c = mix(c, srgb(0xA3917F), 0.4 * smoothstep(0.5, 0.75, noise3(p * vec3(26.0, 20.0, 15.0) + 4.0)));
      float back = smoothstep(0.205, 0.265, p.y + n * 0.04) * (1.0 - smoothstep(0.1, 0.17, p.z));
      c = mix(c, mix(srgb(0x302B2A), srgb(0x66605B), speck), back * 0.8);
      float marks = cut(0.4, sin(p.z * 105.0 + (p.y - 0.2) * 24.0 + n * 4.0)) * smoothstep(0.35, 0.6, noise3(p * vec3(20.0, 44.0, 24.0) + 2.0)) * 0.4 * smoothstep(0.14, 0.17, p.y);
      float leg = (1.0 - smoothstep(0.13, 0.155, p.y)) * smoothstep(0.02, 0.035, abs(p.x));
      marks = max(marks, cut(0.5, sin(p.y * 250.0 + p.z * 30.0 + n * 3.5)) * leg * 0.7);
      c = mix(c, srgb(0x2A2625), marks);
      // манішка: шырокая пад шыяй, клінам уніз паміж лапамі
      float bib = mix(0.016, 0.062, smoothstep(0.15, 0.25, p.y));
      float white = (1.0 - smoothstep(-0.004, 0.006, abs(p.x) + n * 0.022 - bib)) * smoothstep(0.12, 0.14, p.z + n * 0.01) * below(0.24 + (p.z - 0.15) * 1.6, p.y);
      // жывот і лапы: спераду кароткія шкарпэткі, ззаду белае да калена
      white = max(white, below(0.158 + n * 0.02, p.y) * below(0.045, abs(p.x)) * (1.0 - below(-0.2, p.z)) * below(0.1, p.z));
      white = max(white, below(p.z > 0.0 ? 0.05 + n * 0.014 : 0.092 + n * 0.02, p.y));
      c = mix(c, srgb(0xEFE8E0), white);
      return mix(c, mix(srgb(0x292524), srgb(0x645C56), speck), below(-0.25 + n * 0.02, p.z) * (1.0 - below(0.17, p.y)));`,
    head: /* glsl */ `
      float n = noise3(p * 60.0) - 0.5;
      float speck = noise3(p * 240.0);
      float ax = abs(p.x);
      // вушка: звонку шэрае, па краі цёмнае
      if (p.z < -0.2) return mix(mix(srgb(0x5C5552), srgb(0x8F857E), speck), srgb(0x2C2321), smoothstep(0.385, 0.397, -p.z) * 0.8);
      vec3 c = mix(srgb(0x655E5A), srgb(0x9F958D), speck);
      c = mix(c, srgb(0xA39382), smoothstep(0.045, 0.07, ax) * (1.0 - smoothstep(0.0, 0.03, p.y)) * 0.45);
      c = mix(c, srgb(0xC0AE9A), (1.0 - smoothstep(0.35, 1.0, length(vec2((ax - 0.027) / 0.014, (p.y - 0.022) / 0.016)))) * step(0.0, p.z) * 0.4);
      // цёмная «карона» паміж вушамі і палоскі ад яе да брываў
      float crown = smoothstep(0.03, 0.062, p.y + n * 0.02) * (1.0 - smoothstep(0.014, 0.036, ax));
      c = mix(c, srgb(0x2B2423), crown * 0.8);
      float wave = ax + n * 0.007 - (p.y - 0.03) * 0.12;
      float lines = max(1.0 - smoothstep(0.0014, 0.0038, abs(wave - 0.0095)), 1.0 - smoothstep(0.0012, 0.0034, abs(wave - 0.024)));
      lines *= smoothstep(0.012, 0.028, p.y) * smoothstep(0.2, 0.45, noise3(p * vec3(60.0, 30.0, 34.0) + 5.0));
      lines = max(lines, cut(0.66, sin((p.y + ax * 0.3) * 225.0 + n * 3.0)) * smoothstep(0.053, 0.062, ax) * (1.0 - smoothstep(0.015, 0.03, p.y)) * 0.75);
      c = mix(c, srgb(0x2E2523), lines * 0.8);
      // бакі носа цямнейшыя, палоска тонкая на лбе і шырокая каля носа, крыху збочаная
      c = mix(c, srgb(0x4A3C37), (1.0 - smoothstep(0.4, 1.0, length(vec2((ax - 0.011) / 0.011, (p.y + 0.008) / 0.022)))) * step(0.02, p.z) * 0.6);
      float width = mix(0.0074, 0.0016, smoothstep(-0.024, 0.012, p.y));
      float blaze = (1.0 - smoothstep(-0.001, 0.0016, abs(p.x - 0.0022) + n * 0.003 - width)) * (1.0 - smoothstep(0.022, 0.038, p.y + n * 0.01));
      float muzzle = 1.0 - smoothstep(0.8, 1.1, length(vec2(p.x / 0.021, (p.y + 0.0465) / 0.0145)) + n * 0.2);
      float chin = (1.0 - smoothstep(-0.056, -0.049, p.y + n * 0.008 - ax * 0.05)) * below(0.05, ax) * smoothstep(0.0, 0.012, p.z);
      return mix(c, srgb(0xEFE8E0), max(blaze * step(0.0, p.z), max(muzzle * step(0.02, p.z), chin)));`,
  },
  timka: {
    // Паводле фота: залаціста-карычневы, спіна цёмная, палоскі тонкія і парваныя, на шыі «каралі», белае толькі падбароддзе.
    body: /* glsl */ `
      float n = noise3(p * 30.0) - 0.5;
      float speck = noise3(p * 230.0);
      vec3 c = mix(srgb(0x84694F), srgb(0xB0906C), speck);
      float gold = max(1.0 - smoothstep(0.14, 0.185, p.y + n * 0.02), smoothstep(0.1, 0.15, p.z) * (1.0 - smoothstep(0.03, 0.075, abs(p.x))));
      c = mix(c, mix(srgb(0xAE7F50), srgb(0xCFA579), speck), gold * 0.85);
      float back = smoothstep(0.215, 0.275, p.y + n * 0.03) * (1.0 - smoothstep(0.08, 0.14, p.z));
      c = mix(c, mix(srgb(0x45342A), srgb(0x7E644D), speck), back * 0.85);
      float torn = smoothstep(0.3, 0.52, noise3(p * vec3(24.0, 52.0, 30.0) + 2.0));
      float marks = cut(0.42, sin(p.z * 165.0 + (p.y - 0.2) * 30.0 + n * 4.0)) * torn * 0.62 * smoothstep(0.14, 0.17, p.y) * (1.0 - smoothstep(0.08, 0.13, p.z));
      // дзве «каралі» на шыі
      float ring = p.y - abs(p.x) * 0.35 + n * 0.012;
      float beads = max(1.0 - smoothstep(0.0035, 0.008, abs(ring - 0.222)), 1.0 - smoothstep(0.003, 0.007, abs(ring - 0.192)));
      marks = max(marks, beads * smoothstep(0.1, 0.135, p.z) * 0.72 * smoothstep(0.2, 0.42, noise3(p * 40.0 + 7.0)));
      float leg = (1.0 - smoothstep(0.13, 0.15, p.y)) * smoothstep(0.034, 0.042, p.y) * smoothstep(0.025, 0.04, abs(p.x));
      marks = max(marks, cut(0.62, sin(p.y * 265.0 + p.z * 26.0 + n * 3.0)) * leg * 0.88);
      float tail = below(-0.245, p.z) * (1.0 - below(0.17, p.y));
      c = mix(c, mix(srgb(0x644D3B), srgb(0xA18364), speck), tail);
      marks = mix(marks, cut(0.35, sin(p.z * 165.0)) * 0.85, tail);
      c = mix(c, srgb(0x2E241C), marks);
      return mix(c, srgb(0x1B1514), below(-0.418 + n * 0.02, p.z) * tail);`,
    head: /* glsl */ `
      float n = noise3(p * 48.0) - 0.5;
      float speck = noise3(p * 260.0);
      float ax = abs(p.x);
      // вушка: цёмнае звонку, светлае па краі
      if (p.z < -0.2) return mix(mix(srgb(0x3A2E24), srgb(0x5E4C39), speck), srgb(0xB79F7B), smoothstep(0.38, 0.4, -p.z));
      vec3 c = mix(srgb(0x876E54), srgb(0xBC9D7B), speck);
      c = mix(c, mix(srgb(0xA8794D), srgb(0xC8996A), speck), (1.0 - smoothstep(-0.03, 0.0, p.y)) * smoothstep(0.03, 0.055, ax) * 0.8);
      // светлыя плямы над вачыма
      c = mix(c, srgb(0xD2BE98), (1.0 - smoothstep(0.35, 1.0, length(vec2((ax - 0.026) / 0.017, (p.y - 0.026) / 0.02)))) * step(0.0, p.z) * 0.65);
      float crown = smoothstep(0.036, 0.072, p.y + n * 0.02) * (1.0 - smoothstep(0.02, 0.05, ax));
      c = mix(c, srgb(0x4A3A2B), crown * 0.75);
      // тонкія палоскі літарай «М»
      float wave = ax + n * 0.007 - (p.y - 0.03) * 0.1;
      float lines = max(1.0 - smoothstep(0.0011, 0.0028, abs(wave - 0.0055)), max(1.0 - smoothstep(0.0012, 0.003, abs(wave - 0.0145)), 1.0 - smoothstep(0.001, 0.0027, abs(wave - 0.0245))));
      lines *= smoothstep(0.02, 0.034, p.y + ax * 0.25) * smoothstep(0.22, 0.45, noise3(p * vec3(60.0, 34.0, 34.0) + 5.0));
      // рыскі ад вока па шчацэ
      float cheek = cut(0.72, sin((p.y + ax * 0.32) * 265.0 + n * 3.0)) * smoothstep(0.054, 0.062, ax) * (1.0 - smoothstep(0.02, 0.035, p.y)) * smoothstep(0.25, 0.45, noise3(p * 44.0 + 1.0));
      lines = max(lines, cheek);
      // патыліца ў палоску
      lines = max(lines, cut(0.5, cos(ax * 300.0 + n * 3.0)) * (1.0 - smoothstep(-0.02, 0.0, p.z)) * smoothstep(-0.02, 0.01, p.y) * 0.8);
      c = mix(c, srgb(0x2A211A), lines * 0.86);
      // цагляная пляма над носам
      c = mix(c, srgb(0xA5653A), (1.0 - smoothstep(0.55, 1.1, length(vec2(p.x / 0.0145, (p.y + 0.02) / 0.0155)))) * step(0.02, p.z) * 0.85);
      float lip = 1.0 - smoothstep(0.85, 1.1, length(vec2(p.x / 0.035, (p.y + 0.047) / 0.017)));
      c = mix(c, srgb(0xDCC8A6), lip * step(0.02, p.z) * 0.85);
      float white = max(1.0 - smoothstep(0.7, 1.05, length(vec2(p.x / 0.021, (p.y + 0.059) / 0.0125))), (1.0 - smoothstep(0.6, 1.0, length(vec2(p.x / 0.013, (p.y + 0.044) / 0.009)))) * 0.8);
      return mix(c, srgb(0xF1EAE0), white * step(0.02, p.z));`,
  },
};

/** Мяккі пераход ад ценю да святла: на поўсці рэзкая мяжа выглядае пластыкам. */
const createSoftRamp = () => {
  const data = new Uint8Array(64).map((_, i) => {
    const x = Math.min(1, Math.max(0, (i / 63 - 0.42) / 0.42));
    return 255 * (0.12 + 0.88 * x * x * (3 - 2 * x));
  });
  const ramp = new DataTexture(data, 64, 1, RedFormat);
  ramp.minFilter = ramp.magFilter = LinearFilter;
  ramp.needsUpdate = true;
  return ramp;
};
const softRamp = createSoftRamp();

export type CoatPart = 'body' | 'head';

/** Валасок у сячэнні выцягнуты ўздоўж росту, каб слаі зліваліся ў суцэльныя пасмы. */
const STRANDS: Record<CoatPart, string> = {
  body: 'mix(vec3(560.0, 560.0, 170.0), vec3(560.0, 170.0, 560.0), max(1.0 - smoothstep(0.12, 0.15, vCoat.y), smoothstep(0.1, 0.13, vCoat.z)))',
  head: 'vec3(700.0, 700.0, mix(260.0, 700.0, smoothstep(0.03, 0.05, vCoat.z)))',
};

/** Матэрыял аднаго слоя поўсці. Афарбоўка чытаецца з каардынат спакойнай позы і не «плыве» пры руху. */
export const createCoatMaterial = (cat: CatName, part: CoatPart, layer: number, face?: FaceUniforms): MeshToonMaterial => {
  // alphaToCoverage згладжвае край кожнага валаска
  const material = toon('#ffffff', {gradientMap: softRamp, alphaToCoverage: true});
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uLayer = {value: layer};
    shader.uniforms.uNoise = {value: noise};
    Object.assign(shader.uniforms, face);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aCoat, aFlow;\nattribute float aLength, aSkin;\nuniform float uLayer;\nvarying vec3 vCoat;\nvarying float vLength, vSkin;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vCoat = aCoat; vLength = aLength; vSkin = aSkin;
        transformed += (normal * uLayer * 0.5 + aFlow * uLayer * uLayer * 1.0) * aLength;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uLayer;\nvarying float vLength, vSkin;\n${NOISE}\nvec3 coat(vec3 p){${COATS[cat][part]}}\n${part === 'head' ? faceShader(cat) : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 strand = vCoat * ${STRANDS[part]};
        float hair = noise3(strand) * 0.62 + noise3(strand * 0.33 + 3.0) * 0.38;
        float cover = 1.0;
        if (uLayer > 0.0) {
          // валасок танчэе да канца; здалёк край мякчэйшы, каб не рабіла ў вачах
          float edge = mix(0.27, 0.7, uLayer);
          float soft = clamp(fwidth(hair) * 0.8, 0.02, 0.22);
          cover = smoothstep(edge - soft, edge + soft, hair) * smoothstep(0.0008, 0.002, vLength);
          if (cover < 0.06) discard;
        }
        vec3 c = mix(coat(vCoat), mix(srgb(0xD9B5A9), srgb(0xB98A7E), smoothstep(0.75, 1.0, vSkin)), smoothstep(0.35, 0.75, vSkin));
        float pale = smoothstep(0.35, 0.75, c.g);
        // цёмны падшэрстак, светлыя канцы; белая поўсць у глыбіні халаднейшая
        float height = vLength < 0.0012 ? 0.75 : uLayer;
        c *= mix(mix(vec3(0.42, 0.36, 0.36), vec3(0.62, 0.66, 0.72), pale), mix(vec3(1.16, 1.1, 1.04), vec3(0.9, 0.88, 0.86), pale), height);
        c *= 0.82 + 0.36 * noise3(vCoat * vec3(260.0, 260.0, 260.0) + 9.0);
        ${part === 'head' ? 'c = paintFace(c, vCoat, uLayer);' : ''}
        diffuseColor = vec4(c, cover);`)
      .replace('#include <opaque_fragment>', `
        // сонца прасвечвае канцы поўсці на краі сілуэта
        float edge = 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)));
        outgoingLight += (diffuseColor.rgb + 0.04) * vec3(1.3, 0.8, 0.45) * smoothstep(0.55, 1.0, edge) * smoothstep(-0.2, 0.5, normal.y) * uLayer * uLayer * 0.85;
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `coat-${cat}-${part}`;
  return material;
};
