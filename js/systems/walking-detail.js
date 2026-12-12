import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// At the other end of Nathan Road, five classmates can account for >250 draws.
// Bake the same silhouette in model space once per uniform/hair variant. Only
// the distant pose is static; the model root, turning and speech bubble stay live.
function bakeBody(model) {
  model.updateWorldMatrix(true, true);
  const inverse = model.matrixWorld.clone().invert();
  const local = new THREE.Matrix4();
  const pieces = [];
  model.userData.parts.body.traverseVisible(mesh => {
    if (!mesh.isMesh) return;
    const source = mesh.geometry;
    const part = new THREE.BufferGeometry();
    // Only positions and normals are transformed. Never mutate the shared player
    // geometry, or bake the classmate's world location into another's pose.
    part.setIndex(source.index);
    part.setAttribute('position', source.attributes.position.clone());
    part.setAttribute('normal', source.attributes.normal.clone());
    part.applyMatrix4(local.multiplyMatrices(inverse, mesh.matrixWorld));
    const color = mesh.material.color;
    const colors = new Float32Array(part.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) color.toArray(colors, i);
    part.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    pieces.push(part);
  });
  return mergeGeometries(pieces, false);
}

export function createNpcDetails() {
  const geometry = new Map();
  const material = new THREE.MeshToonMaterial({ vertexColors: true });
  return model => {
    const { variant, parts } = model.userData;
    if (!geometry.has(variant)) geometry.set(variant, bakeBody(model));
    const distant = new THREE.Mesh(geometry.get(variant), material);
    distant.castShadow = true;
    distant.visible = false;
    distant.raycast = () => {}; // preserve the original interactive hit geometry
    model.add(distant);
    return eye => {
      const distance2 = eye.distanceToSquared(model.position);
      // Hysteresis prevents repeated switches while orbiting at the boundary.
      const near = distance2 < (distant.visible ? 54 ** 2 : 60 ** 2);
      parts.body.visible = near;
      distant.visible = !near;
      return near;
    };
  };
}

// Three compiles a separate program for every number of point lights. Keep a
// fixed-size set on desktop rather than using all 17 signs + up to 28 chests.
// Runs after world matrices update and before Three builds its light list.
export function createLightBudget(scene, focus, limit = 6) {
  const lights = [];
  scene.traverse(light => {
    if (light.isPointLight && light.userData.decorative) lights.push({ light, priority: 0 });
  });
  const position = new THREE.Vector3();
  return enabled => {
    if (!enabled) {
      for (const { light } of lights) light.visible = false;
      return;
    }
    for (const item of lights) {
      const { light } = item;
      let parent = light.parent;
      while (parent && parent !== scene && parent.visible) parent = parent.parent;
      // An inactive chest must never displace an active one or relight it.
      if (parent !== scene) { item.priority = Infinity; continue; }
      position.setFromMatrixPosition(light.matrixWorld);
      // Prefer lights whose radius covers the avatar and avoid rapid swaps.
      const distance = position.distanceTo(focus) - light.distance;
      item.priority = distance - (light.visible ? 2 : 0);
    }
    lights.sort((a, b) => a.priority - b.priority);
    for (let i = 0; i < lights.length; i++) {
      const { light, priority } = lights[i];
      light.visible = i < limit && Number.isFinite(priority);
    }
  };
}

// compileAsync traverses even invisible meshes. Keep these shader-only variants
// alive for the scene lifetime: the first time a solid building fades, Three
// would otherwise synchronously compile a new transparent lighting program.
// The GLBs use both front/back passes, with and without baked vertex colors.
export function occlusionShaderTemplates() {
  const templates = new THREE.Group();
  templates.name = 'occlusion-shader-templates';
  templates.visible = false;
  const geometry = new THREE.BufferGeometry();
  for (const side of [THREE.FrontSide, THREE.BackSide]) {
    for (const vertexColors of [false, true]) {
      templates.add(new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
        side, vertexColors, transparent: true, opacity: .24, depthWrite: false,
      })));
    }
  }
  return templates;
}
