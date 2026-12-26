import {DataTexture, LinearFilter, MeshToonMaterial, RedFormat} from 'three';
import type {MeshToonMaterialParameters} from 'three';

/** Прыступкі святла: халодны цень, паўтон, святло. */
const createRamp = () => {
  const size = 64;
  const data = new Uint8Array(size);
  const ease = (x: number, edge: number) => Math.min(1, Math.max(0, (x - edge) / 0.05 + 0.5));
  for (let i = 0; i < size; i++) {
    const x = i / (size - 1);
    data[i] = 255 * (0.12 + 0.43 * ease(x, 0.5) + 0.45 * ease(x, 0.72));
  }
  const ramp = new DataTexture(data, size, 1, RedFormat);
  ramp.minFilter = ramp.magFilter = LinearFilter;
  ramp.needsUpdate = true;
  return ramp;
};
const ramp = createRamp();

/** Мазкі фарбы на паверхні: колер крыху гуляе, як у маляваным фоне. */
const addBrushwork: MeshToonMaterial['onBeforeCompile'] = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vPaint;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvPaint = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>
      varying vec3 vPaint;
      float paintHash(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float paintNoise(vec3 p){
        vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(paintHash(i), paintHash(i + vec3(1,0,0)), f.x), mix(paintHash(i + vec3(0,1,0)), paintHash(i + vec3(1,1,0)), f.x), f.y),
                   mix(mix(paintHash(i + vec3(0,0,1)), paintHash(i + vec3(1,0,1)), f.x), mix(paintHash(i + vec3(0,1,1)), paintHash(i + vec3(1,1,1)), f.x), f.y), f.z);
      }`)
    .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 stroke = vec3(vPaint.x * 7.0 + vPaint.y * 3.0, vPaint.y * 4.0 - vPaint.x * 2.0, vPaint.z * 3.0);
      float paint = smoothstep(0.42, 0.5, paintNoise(stroke)) * 0.5 + smoothstep(0.55, 0.6, paintNoise(stroke * 2.7 + 5.0)) * 0.5;
      diffuseColor.rgb *= mix(vec3(0.93, 0.95, 0.98), vec3(1.03, 1.01, 0.99), paint);`);
};

export const toon = (color: string | number, options: MeshToonMaterialParameters = {}) => {
  const material = new MeshToonMaterial({color, gradientMap: ramp, ...options});
  material.onBeforeCompile = addBrushwork;
  return material;
};

/** Слой для святла, шкла і вачэй: контур вакол іх не малюецца. */
export const NO_INK_LAYER = 1;
/** Слой катоў: іх сілуэт закрывае лініі прадметаў ззаду, а сам контуру не мае — яго робіць поўсць. */
export const FUR_LAYER = 2;
