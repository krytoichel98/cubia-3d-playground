import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';

/** Custom composite: vignette + slight chromatic-ish edge + film grain + color grade */
const CubiaCompositeShader = {
  uniforms: {
    tDiffuse: { value: null },
    time: { value: 0 },
    vignetteStrength: { value: 0.45 },
    saturation: { value: 1.18 },
    contrast: { value: 1.08 },
    brightness: { value: 0.02 },
    warmth: { value: 0.04 },
    grainAmount: { value: 0.035 },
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
    uniform float vignetteStrength;
    uniform float saturation;
    uniform float contrast;
    uniform float brightness;
    uniform float warmth;
    uniform float grainAmount;
    uniform float damageFlash;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }

    void main() {
      vec2 uv = vUv;

      // subtle barrel / edge stretch feel without heavy distortion
      vec2 centered = uv - 0.5;
      float r2 = dot(centered, centered);

      // mild chromatic offset at edges
      float ca = r2 * 0.012;
      float r = texture2D(tDiffuse, uv + centered * ca).r;
      float g = texture2D(tDiffuse, uv).g;
      float b = texture2D(tDiffuse, uv - centered * ca).b;
      vec3 col = vec3(r, g, b);

      // brightness / contrast
      col += brightness;
      col = (col - 0.5) * contrast + 0.5;

      // saturation
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(luma), col, saturation);

      // warmth (toy-like slightly golden)
      col.r += warmth * 0.5;
      col.b -= warmth * 0.35;

      // vignette
      float vig = 1.0 - smoothstep(0.35, 1.15, r2 * (vignetteStrength + 1.0));
      col *= vig;

      // film grain
      float grain = hash(uv * vec2(1920.0, 1080.0) + time) - 0.5;
      col += grain * grainAmount;

      // damage red flash from gameplay
      col = mix(col, vec3(col.r * 1.2, col.g * 0.4, col.b * 0.4), damageFlash);

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
};

export function createPostFX(renderer, scene, camera) {
  const size = new THREE.Vector2();
  renderer.getSize(size);

  // When using EffectComposer, tone mapping is applied in OutputPass
  renderer.toneMapping = THREE.NoToneMapping;

  const composer = new EffectComposer(renderer);
  composer.setSize(size.x, size.y);
  composer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  // Bloom — makes gold gems & emissive powers glow
  const bloom = new UnrealBloomPass(
    new THREE.Vector2(size.x, size.y),
    0.55,  // strength
    0.4,   // radius
    0.72   // threshold — only bright emissives bloom
  );
  composer.addPass(bloom);

  // Custom grade + vignette + grain
  const composite = new ShaderPass(CubiaCompositeShader);
  composer.addPass(composite);

  // FXAA anti-aliasing (composer path often needs this)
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
    },
    setDamage(amount) {
      composite.uniforms.damageFlash.value = Math.max(0, Math.min(1, amount));
    },
    setEnabled(on) {
      // strength 0 effectively disables bloom look if needed
      bloom.strength = on ? 0.55 : 0;
      composite.uniforms.vignetteStrength.value = on ? 0.45 : 0;
      composite.uniforms.grainAmount.value = on ? 0.035 : 0;
    },
  };
}
