import {Color, HalfFloatType, NeutralToneMapping, PerspectiveCamera, ShaderMaterial, Vector2, WebGLRenderTarget} from 'three';
import type {Scene, WebGLRenderer} from 'three';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {OutputPass} from 'three/examples/jsm/postprocessing/OutputPass.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {ShaderPass} from 'three/examples/jsm/postprocessing/ShaderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {FUR_LAYER, NO_INK_LAYER} from './toon';

const DEPTH_SCALE = 30;

/** Нармалі і глыбіня сцэны, з якіх шукаюцца лініі. */
const createSurfaceMaterial = (isFur: boolean) =>
  new ShaderMaterial({
    vertexShader: /* glsl */ `
      #include <common>
      #include <skinning_pars_vertex>
      varying vec3 vN; varying float vD;
      ${isFur ? 'attribute float aLength;' : ''}
      void main(){
        #include <beginnormal_vertex>
        #include <skinbase_vertex>
        #include <skinnormal_vertex>
        #include <defaultnormal_vertex>
        #include <begin_vertex>
        ${isFur ? 'transformed += normal * (0.003 + aLength * 0.6);' : ''}
        #include <skinning_vertex>
        #include <project_vertex>
        vN = normalize(transformedNormal); vD = -mvPosition.z;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN; varying float vD;
      void main(){ gl_FragColor = vec4(${isFur ? 'vec3(2.0)' : 'normalize(vN)'}, vD / ${DEPTH_SCALE.toFixed(1)}); }`,
  });

const INK = {
  uniforms: {tDiffuse: {value: null}, tSurface: {value: null}, texel: {value: new Vector2()}},
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse, tSurface; uniform vec2 texel; varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tSurface, vUv);
      vec4 l = texture2D(tSurface, vUv - vec2(texel.x, 0.0)), r = texture2D(tSurface, vUv + vec2(texel.x, 0.0));
      vec4 u = texture2D(tSurface, vUv + vec2(0.0, texel.y)), d = texture2D(tSurface, vUv - vec2(0.0, texel.y));
      float bend = (abs(l.w + r.w - 2.0 * c.w) + abs(u.w + d.w - 2.0 * c.w)) * ${DEPTH_SCALE.toFixed(1)};
      float turn = length(l.xyz - r.xyz) + length(u.xyz - d.xyz);
      float ink = max(smoothstep(0.05, 0.12, bend), smoothstep(0.75, 1.5, turn) * 0.7);
      // на поўсці і ўпрытык да яе ліній няма
      float fur = step(1.05, length(c.xyz));
      for (int i = 0; i < 8; i++) {
        float a = float(i) * 0.7854;
        fur = max(fur, step(1.05, length(texture2D(tSurface, vUv + vec2(cos(a), sin(a)) * texel * 3.0).xyz)));
      }
      ink *= 1.0 - fur;
      vec4 color = texture2D(tDiffuse, vUv);
      // халодныя цені, цёплае святло, сакавітыя колеры
      float light = dot(color.rgb, vec3(0.2126, 0.7152, 0.0722));
      color.rgb = max(mix(vec3(light), color.rgb, 1.16), 0.0) * mix(vec3(0.94, 0.97, 1.12), vec3(1.05, 1.0, 0.92), smoothstep(0.03, 0.5, light));
      // каляровая лінія: цямнейшы і цяплейшы тон той жа паверхні
      gl_FragColor = vec4(mix(color.rgb, color.rgb * vec3(0.3, 0.2, 0.24) + vec3(0.006, 0.003, 0.008), ink), 1.0);
    }`,
};

/** Частка акна (у пікселях старонкі, y зверху) і камера, якая ў яе малюе. */
export type InkView = {camera: PerspectiveCamera; x: number; y: number; width: number; height: number};

export const createInkPipeline = (renderer: WebGLRenderer, home: Scene) => {
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.autoUpdate = false;
  const surfaceMaterial = createSurfaceMaterial(false);
  const furMaterial = createSurfaceMaterial(true);
  const surface = new WebGLRenderTarget(1, 1, {type: HalfFloatType, samples: 2});
  const composer = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, {type: HalfFloatType, samples: 4}));
  // згладжванне патрэбнае толькі там, куды малюецца сцэна; другі буфер прымае гатовы кадр
  composer.renderTarget1.samples = 0;
  const ink = new ShaderPass(INK);
  ink.uniforms.tSurface.value = surface.texture;
  const scenePass = new RenderPass(home, new PerspectiveCamera());
  composer.addPass(scenePass);
  composer.addPass(ink);
  const bloom = new UnrealBloomPass(new Vector2(256, 256), 0.3, 0.45, 1.3);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const previousColor = new Color();

  const drawView = (scene: Scene, {camera, x, y, width, height}: InkView, windowHeight: number, withShadows: boolean) => {
    const {background} = scene;
    renderer.getClearColor(previousColor);
    const previousAlpha = renderer.getClearAlpha();
    scene.background = null;
    scene.overrideMaterial = surfaceMaterial;
    camera.layers.disable(NO_INK_LAYER);
    renderer.setClearColor(0x000000, 1);
    renderer.setRenderTarget(surface);
    renderer.clear();
    renderer.render(scene, camera);
    scene.overrideMaterial = furMaterial;
    camera.layers.set(FUR_LAYER);
    renderer.autoClear = false;
    renderer.render(scene, camera);
    renderer.autoClear = true;
    camera.layers.set(0);
    scene.overrideMaterial = null;
    scene.background = background;
    camera.layers.enable(NO_INK_LAYER);
    renderer.setClearColor(previousColor, previousAlpha);
    renderer.setRenderTarget(null);
    // цені лічым тут: у папярэдніх праходах слой катоў быў схаваны
    renderer.shadowMap.needsUpdate = withShadows;
    scenePass.scene = scene;
    scenePass.camera = camera;
    renderer.setViewport(x, windowHeight - y - height, width, height);
    renderer.setScissor(x, windowHeight - y - height, width, height);
    composer.render();
  };

  return {
    /** Памер аднаго экрана: калі іх два, яны аднолькавыя. */
    setSize: (width: number, height: number) => {
      const ratio = renderer.getPixelRatio();
      composer.setPixelRatio(ratio);
      composer.setSize(width, height);
      // свячэнне размытае, яму хапае чвэрці памеру
      bloom.setSize((width * ratio) / 2, (height * ratio) / 2);
      surface.setSize(width * ratio, height * ratio);
      ink.uniforms.texel.value.set(ratio / 1.6 / (width * ratio), ratio / 1.6 / (height * ratio));
    },
    /** scene — іншая сцэна замест кватэры: сон. */
    render: (views: readonly InkView[], windowHeight: number, scene: Scene = home) => {
      renderer.setScissorTest(true);
      // цені адны на ўсе экраны, таму лічым іх раз на кадр
      views.forEach((view, i) => drawView(scene, view, windowHeight, i === 0));
      renderer.setScissorTest(false);
    },
  };
};
