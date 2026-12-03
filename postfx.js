import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';

/** CUBIA composite: chromatic + vignette + grain + toy color grade + damage flash */
const CubiaCompositeShader = {
  uniforms: {
    tDiffuse: { value: null },
    time: { value: 0 },
    resolution: { value: new THREE.Vector2(1, 1) },
    vignetteStrength: { value: 0.55 },
    saturation: { value: 1.28 },
    contrast: { value: 1.12 },
    brightness: { value: 0.03 },
    warmth: { value: 0.055 },
    grainAmount: { value: 0.045 },
    chromatic: { value: 0.018 },
    scanline: { value: 0.04 },
    damageFlash: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float time;
    uniform vec2 resolution;
    uniform float vignetteStrength;
    uniform float saturation;
    uniform float contrast;
    uniform float brightness;
    uniform float warmth;
    uniform float grainAmount;
    uniform float chromatic;
    uniform float scanline;
    uniform float damageFlash;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    void main() {
      vec2 uv = vUv;
      vec2 centered = uv - 0.5;
      float r2 = dot(centered, centered);

      // mild barrel distortion (toy lens feel)
      float barrel = 1.0 + r2 * 0.08;
      vec2 distorted = centered * barrel + 0.5;

      // chromatic aberration — stronger at edges
      float ca = chromatic * (0.4 + r2 * 2.2);
      vec2 dir = normalize(centered + 1e-5);
      float r = texture2D(tDiffuse, distorted + dir * ca).r;
      float g = texture2D(tDiffuse, distorted).g;
      float b = texture2D(tDiffuse, distorted - dir * ca).b;
      vec3 col = vec3(r, g, b);

      // brightness / contrast
      col += brightness;
      col = (col - 0.5) * contrast + 0.5;

      // saturation boost (plastic / toy colors)
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, saturation);

      // warmth — slightly golden / coral
      col.r += warmth * 0.55;
      col.g += warmth * 0.12;
      col.b -= warmth * 0.42;

      // soft vignette
      float vig = 1.0 - smoothstep(0.28, 1.05, r2 * (vignetteStrength + 0.9));
      col *= vig;

      // subtle scanlines (CRT / toy monitor)
      float lines = sin(uv.y * resolution.y * 1.15) * 0.5 + 0.5;
      col *= 1.0 - scanline * (1.0 - lines);

      // animated film grain
      float grain = hash21(uv * resolution + fract(time * 0.37) * 100.0) - 0.5;
      col += grain * grainAmount;

      // damage red flash
      col = mix(col, vec3(col.r * 1.35, col.g * 0.28, col.b * 0.28), damageFlash);

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
};

export function createPostFX(renderer, scene, camera) {
  const size = new THREE.Vector2();
  renderer.getSize(size);

  // Tone mapping is applied inside OutputPass
  renderer.toneMapping = THREE.NoToneMapping;

  const composer = new EffectComposer(renderer);
  composer.setSize(size.x, size.y);
  composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  // Bloom — stronger glow on gems, powers and emissives
  const bloom = new UnrealBloomPass(
    new THREE.Vector2(size.x, size.y),
    0.72,  // strength
    0.48,  // radius
    0.68   // threshold
  );
  composer.addPass(bloom);

  // Custom grade + chromatic + vignette + grain + scanlines
  const composite = new ShaderPass(CubiaCompositeShader);
  composite.uniforms.resolution.value.set(size.x, size.y);
  composer.addPass(composite);

  // FXAA
  const fxaa = new ShaderPass(FXAAShader);
  const pixelRatio = renderer.getPixelRatio();
  fxaa.material.uniforms['resolution'].value.x = 1 / (size.x * pixelRatio);
  fxaa.material.uniforms['resolution'].value.y = 1 / (size.y * pixelRatio);
  composer.addPass(fxaa);

  const output = new OutputPass();
  composer.addPass(output);

  return {
    composer,
    bloom,
    composite,
    fxaa,
    render(delta) {
      composite.uniforms.time.value += delta;
      composer.render();
    },
    setSize(w, h) {
      composer.setSize(w, h);
      const pr = renderer.getPixelRatio();
      fxaa.material.uniforms['resolution'].value.x = 1 / (w * pr);
      fxaa.material.uniforms['resolution'].value.y = 1 / (h * pr);
      bloom.resolution.set(w, h);
      composite.uniforms.resolution.value.set(w, h);
    },
    setDamage(amount) {
      composite.uniforms.damageFlash.value = Math.max(0, Math.min(1, amount));
    },
    setEnabled(on) {
      bloom.strength = on ? 0.72 : 0;
      composite.uniforms.vignetteStrength.value = on ? 0.55 : 0;
      composite.uniforms.grainAmount.value = on ? 0.045 : 0;
      composite.uniforms.chromatic.value = on ? 0.018 : 0;
      composite.uniforms.scanline.value = on ? 0.04 : 0;
    },
  };
}
