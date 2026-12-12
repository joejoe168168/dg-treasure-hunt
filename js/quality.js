// ============================================================
// Device quality detection.
// Mobile GPUs have tight shader-uniform limits: with dozens of
// PointLights the lit-material shaders fail to compile and all
// objects disappear (only the sky renders). On touch devices we
// therefore skip decorative lights even if the user enables shadows.
// ============================================================
import * as THREE from 'three';

// Use the primary pointer for defaults, not the presence of an unused touchscreen.
export const IS_TOUCH = matchMedia('(pointer: coarse)').matches ||
  (!matchMedia('(pointer: fine)').matches && 'ontouchstart' in window);
export const QUALITY_PRESETS = Object.freeze({
  low: Object.freeze({ name: 'low', pixelRatio: 1.5, shadows: false, bloom: false, density: .6 }),
  medium: Object.freeze({ name: 'medium', pixelRatio: 2, shadows: true, bloom: false, density: .85 }),
  high: Object.freeze({ name: 'high', pixelRatio: 2, shadows: true, bloom: true, density: 1 }),
});
let preferredQuality = 'auto';
try {
  preferredQuality = JSON.parse(localStorage.getItem('dg-treasure-hunt-settings-v1') || '{}').quality || 'auto';
} catch { /* automatic quality remains the safe default */ }
export const QUALITY_PREFERENCE = preferredQuality;
// Modern iPhones/iPads support crisp Retina DPR + directional shadows while still
// skipping dozens of PointLight shader uniforms via SKIP_POINT_LIGHTS below.
export const INITIAL_PRESET = preferredQuality === 'low' ? QUALITY_PRESETS.low
  : preferredQuality === 'high' ? QUALITY_PRESETS.high
    : preferredQuality === 'medium' ? QUALITY_PRESETS.medium
      : IS_TOUCH ? QUALITY_PRESETS.medium : QUALITY_PRESETS.high;
// Auto can resolve to Low only after WebGL starts. World builders read these
// live bindings before allocating water geometry, shadows and light uniforms.
export let LOW_FX = INITIAL_PRESET.name === 'low';
export let SKIP_POINT_LIGHTS = IS_TOUCH || LOW_FX;

export function configureSceneQuality(preset, scene) {
  LOW_FX = preset.name === 'low';
  SKIP_POINT_LIGHTS = IS_TOUCH || LOW_FX;
  scene?.traverse(object => {
    if (object.isPointLight && object.userData.decorative) object.visible = !SKIP_POINT_LIGHTS;
  });
}

export function rendererCapabilities(renderer) {
  const caps = renderer.capabilities;
  let unmasked = '';
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) unmasked = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
  } catch { /* ignore */ }
  const software = /swiftshader|llvmpipe|softpipe|microsoft basic render/i.test(unmasked);
  return {
    isWebGL2: caps.isWebGL2,
    maxTextureSize: caps.maxTextureSize,
    maxTextures: caps.maxTextures,
    maxVertexTextures: caps.maxVertexTextures,
    maxVaryings: caps.maxVaryings,
    maxAnisotropy: typeof caps.getMaxAnisotropy === 'function' ? caps.getMaxAnisotropy() : 1,
    precision: caps.precision,
    software,
  };
}

export function chooseQualityPreset(renderer, preference = QUALITY_PREFERENCE) {
  if (preference !== 'auto') return QUALITY_PRESETS[preference] || INITIAL_PRESET;
  const caps = rendererCapabilities(renderer);
  if (caps.software || !caps.isWebGL2 || caps.maxTextureSize < 4096 || caps.maxVaryings < 16) {
    return QUALITY_PRESETS.low;
  }
  if (IS_TOUCH) return QUALITY_PRESETS.medium;
  return QUALITY_PRESETS.high;
}

/**
 * Touch never needs point lights. On desktop keep the nodes for live quality
 * changes, but exclude them from the renderer's light list at Low.
 */
export function pointLight(color, intensity, distance, decay) {
  if (IS_TOUCH) return new THREE.Object3D();
  const light = new THREE.PointLight(color, intensity, distance, decay);
  light.userData.decorative = true;
  light.visible = !SKIP_POINT_LIGHTS;
  return light;
}
