import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/**
 * Flat-colour architecture with vertex colours: changing the brick/window colours
 * does not create another draw call. Only surfaces with different light response
 * get their own batch. This also works offline and with low-FX lighting.
 */
export function partsFor(name) {
  const solid = [];
  const glazing = [];
  const put = (color, source, glass = false) => {
    const geometry = source.index ? source.toNonIndexed() : source;
    if (geometry !== source) source.dispose();
    geometry.deleteAttribute('uv');
    const rgb = new THREE.Color(color);
    const tint = new Float32Array(geometry.attributes.position.count * 3);
    for (let i = 0; i < tint.length; i += 3) rgb.toArray(tint, i);
    geometry.setAttribute('color', new THREE.BufferAttribute(tint, 3));
    (glass ? glazing : solid).push(geometry);
  };
  const box = (color, x, y, z, w, h, d, yaw = 0, glass = false) => {
    const geometry = new THREE.BoxGeometry(w, h, d);
    if (yaw) geometry.rotateY(yaw);
    geometry.translate(x, y, z);
    put(color, geometry, glass);
  };
  const cylinder = (color, x, y, z, top, base, h, segments = 12) => {
    put(color, new THREE.CylinderGeometry(top, base, h, segments).translate(x, y, z));
  };
  // Plan points are [x, z]; extruded as a closed horizontal polygon.
  const cap = (color, outline, y, height) => {
    const shape = new THREE.Shape();
    shape.moveTo(outline[0][0], -outline[0][1]);
    for (const [x, z] of outline.slice(1)) shape.lineTo(x, -z);
    shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: height, steps: 1, bevelEnabled: false });
    put(color, geometry.rotateX(-Math.PI / 2).translate(0, y, 0));
  };
  const beam = (color, from, to, width, depth = width) => {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
    const axis = b.clone().sub(a);
    const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.clone().normalize());
    const center = a.addScaledVector(axis, 0.5);
    const geometry = new THREE.BoxGeometry(width, axis.length(), depth);
    put(color, geometry.applyQuaternion(rotation).translate(center.x, center.y, center.z));
  };
  const group = () => {
    const result = new THREE.Group();
    result.name = name;
    for (const [label, items, roughness, metalness] of [
      ['structure', solid, 0.76, 0],
      ['glazing', glazing, 0.35, 0.08],
    ]) {
      if (!items.length) continue;
      const geometry = mergeGeometries(items, false);
      for (const item of items) item.dispose();
      const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = name + '-' + label;
      mesh.castShadow = label === 'structure';
      mesh.receiveShadow = true;
      result.add(mesh);
    }
    return result;
  };
  return { put, box, cylinder, cap, beam, group };
}

function bandedWing(box, { x, z, w, d, h, levels }) {
  const concrete = 0xe3ded3, sill = 0xf3efe6, reveal = 0x91999c;
  const front = z + d / 2;
  box(concrete, x, h / 2, z, w, h, d);
  box(0xa1a7a9, x, h - 0.07, z, w + 0.15, 0.15, d + 0.12);
  box(0xb3aea4, x, 0.88, z, w + 0.06, 1.74, d + 0.06);
  for (const [i, y] of levels.entries()) {
    box(reveal, x, y, front + 0.018, w - 0.38, 1.4, 0.07);
    box(sill, x, y + 0.92, front + 0.09, w + 0.15, 0.27, 0.24);
    box(sill, x, y - 0.78, front + 0.07, w + 0.13, 0.13, 0.2);
    const count = Math.floor(w / 1.16);
    for (let c = 0; c < count; c++) {
      const step = (w - 0.58) / count;
      const color = [0x527e95, 0x698e9e, 0x7797a2, 0x426e8c][(i + c * 3) % 4];
      box(color, x - (w - 0.58) / 2 + (c + 0.5) * step, y, front + 0.066, step - 0.12, 1.2, 0.04, 0, true);
    }
    for (const side of [-1, 1]) {
      const edge = x + side * (w / 2);
      box(sill, edge + side * 0.055, y + 0.92, z, 0.15, 0.27, d + 0.10);
      for (let s = 0; s < 5; s++) {
        box(0x597883, edge + side * 0.028, y, z + (s - 2) * (d / 6),
          0.06, 1.23, d / 6 - 0.16, 0, true);
      }
    }
  }
}

/**
 * Exterior-only interpretation of the shared 1 Jordan Road frontage, +Z street side in model
 * space. The footprint is compressed to fit the existing game collision envelope.
 */
export function createDgjsExterior() {
  const { put, box, cylinder, cap, beam, group } = partsFor('dgjs-jordan-exterior');
  const concrete = 0xe4e0d5, roofEdge = 0xb9bdba, wallColor = 0x995644;
  box(0xa9a39b, 0, 0.06, -0.02, 29.7, 0.14, 14.7);
  bandedWing(box, { x: -8.8, z: -0.94, w: 12.1, d: 10.9, h: 11.76, levels: [3, 5.1, 7.2, 9.3] });
  bandedWing(box, { x: 8.3, z: -0.1, w: 12.9, d: 11.1, h: 13.38, levels: [2.95, 5.04, 7.13, 9.22, 11.31] });
  box(roofEdge, -8.5, 12.0, -0.9, 9.1, 0.55, 9.7);
  box(roofEdge, 9.2, 13.57, -0.5, 9.9, 0.48, 9.4);
  box(0xdad4c8, 0, 3.5, -1.65, 9.4, 7, 10.9);

  // The curved blue glass belongs to a connected bay, not a freestanding round tower.
  const curve = Array.from({ length: 13 }, (_, i) => {
    const u = i / 6 - 1;
    return [4.65 * u + 0.15, 3.9 + 1.95 * (1 - u * u)];
  });
  const bay = [...curve, [4.8, 0.7], [-4.5, 0.7]];
  cap(0x3d637b, bay, 5.12, 5.23);
  cap(concrete, bay, 4.77, 0.35);
  cap(roofEdge, bay, 10.39, 0.37);
  for (let i = 0; i < curve.length - 1; i++) {
    const [x1, z1] = curve[i], [x2, z2] = curve[i + 1];
    const yaw = Math.atan2(z1 - z2, x2 - x1);
    const x = (x1 + x2) * 0.5 + 0.07 * Math.sin(yaw);
    const z = (z1 + z2) * 0.5 + 0.07 * Math.cos(yaw);
    const width = Math.hypot(x2 - x1, z2 - z1);
    for (const [level, y] of [5.96, 7.64, 9.32].entries()) {
      box([0x3779a3, 0x468baa, 0x4d94aa, 0x326a91][(i * 3 + level) % 4],
        x, y, z, width - 0.052, 1.59, 0.09, yaw, true);
      const tilt = i % 2 === 0 ? 1 : -1;
      const offset = width * 0.44;
      beam(0x72a0b0, [x - offset * Math.cos(yaw), y - tilt * 0.74, z + 0.073 + offset * Math.sin(yaw)],
        [x + offset * Math.cos(yaw), y + tilt * 0.74, z + 0.073 - offset * Math.sin(yaw)], 0.033);
    }
  }

  // The masonry and closed slatted frontage are visual only. The player meets the
  // handbell activity and finds the chest out on the game plaza, never inside the school.
  const brickColors = [0x9b5744, 0xa65e47, 0x8f5143, 0xb3755d, 0xa06450];
  const frontageZ = 7.05;
  for (const [i, a, b] of [[0, -14.85, -3.5], [1, 2.8, 14.8]]) {
    const x = (a + b) / 2, w = b - a;
    box(0x9a8680, x, 0.12, frontageZ, w, 0.24, 0.65);
    box(wallColor, x, 1.16, frontageZ, w, 1.89, 0.4);
    box(0xbe9f87, x, 2.15, frontageZ, w + 0.04, 0.15, 0.51);
    for (let row = 0; row < 9; row++) {
      for (let c = 0; ; c++) {
        const from = a + c * 0.55 + (row % 2) * 0.275;
        if (from > b - 0.16) break;
        const width = Math.min(0.53, b - from);
        put(brickColors[(row * 3 + c * 7 + i) % brickColors.length], new THREE.PlaneGeometry(width, 0.176)
          .translate(from + width / 2, 0.35 + row * 0.193, frontageZ + 0.203));
      }
    }
  }
  box(0x252f32, -0.33, 1.48, 6.47, 6.22, 2.72, 0.11);
  box(concrete, -0.33, 3.05, 6.29, 6.74, 0.33, 2.24);
  for (const x of [-3.4, 2.76]) box(concrete, x, 1.48, 6.94, 0.22, 2.92, 0.62);
  for (let i = 0; i < 23; i++) box(0x748081, -3.23 + i * 0.265, 1.39, 7.11, 0.093, 2.45, 0.1);
  box(0x858f8c, -0.33, 1.96, 7.105, 5.88, 0.093, 0.1);

  for (const [x, z, scale] of [[-11.8, 5.72, 1.05], [11.9, 6.27, 0.98]]) {
    cylinder(0x665547, x, 1.8, z, 0.12, 0.24, 3.5, 7);
    for (const [dx, dy, dz, r, tint] of [
      [0, 3.75, 0, 1.4, 0x477547],
      [-1.02, 3.2, 0.18, 1.04, 0x648746],
      [0.98, 3.05, 0.25, 1.11, 0x4d7842],
    ]) {
      put(tint, new THREE.DodecahedronGeometry(r * scale, 0)
        .scale(1, 0.81, 0.68).translate(x + dx, dy, z + dz));
    }
  }
  return group();
}

function doubleEndedOutline(length, width) {
  return [[-0.5, -0.15], [-0.42, -0.38], [-0.3, -0.5], [0.3, -0.5], [0.42, -0.38], [0.5, -0.15],
    [0.5, 0.15], [0.42, 0.38], [0.3, 0.5], [-0.3, 0.5], [-0.42, 0.38], [-0.5, 0.15]]
    .map(([x, z]) => [x * length, z * width]);
}

// Green and cream, two decks and two ends. Long axis is X, like the old prop.
export function createStarFerryExterior() {
  const { put, box, cylinder, cap, beam, group } = partsFor('victoria-harbour-star-ferry');
  const green = 0x236046, cream = 0xf4ead7, teal = 0x315a62, rubber = 0x263536;
  cap(0x164433, doubleEndedOutline(12, 3.28), -0.62, 0.90);
  cap(green, doubleEndedOutline(13.1, 3.58), 0.23, 0.70);
  cap(rubber, doubleEndedOutline(13.23, 3.69), 0.81, 0.16);
  cap(cream, doubleEndedOutline(12.8, 3.46), 0.97, 0.16);
  cap(0xb0a692, doubleEndedOutline(12.3, 3.26), 1.13, 0.06);
  box(0x43534f, 0, 1.65, 0, 8.5, 0.97, 1.5);
  cap(green, doubleEndedOutline(11.9, 3.62), 2.19, 0.13);
  cap(cream, doubleEndedOutline(11.8, 3.54), 2.32, 0.24);
  box(0x4a6362, 0, 3, 0, 7.65, 0.9, 1.3);
  cap(cream, doubleEndedOutline(10.9, 3.64), 3.45, 0.22);
  cap(0xd3cbba, doubleEndedOutline(9.85, 3.25), 3.67, 0.08);
  for (const side of [-1, 1]) {
    const z = side * 1.62;
    for (let i = 0; i < 11; i++) {
      const x = (i - 5) * 0.92;
      box(cream, x, 1.68, z, 0.078, 1.03, 0.09);
      if (i > 0) {
        const color = [0x294f55, 0x41666b, 0x627c77][i % 3];
        box(color, x - 0.46, 2.99, z - side * 0.064, 0.86, 0.8, 0.1, 0, true);
      }
      box(cream, x, 3.0, z, 0.077, 0.93, 0.13);
    }
    box(green, 0, 1.32, z, 10.15, 0.30, 0.16);
    box(cream, 0, 1.48, z, 10.23, 0.075, 0.12);
    box(green, 0, 2.63, z, 9.44, 0.16, 0.12);
    for (const x of [-3.45, 3.45]) {
      put(0xdc5438, new THREE.TorusGeometry(0.17, 0.053, 6, 12).translate(x, 1.54, z + side * 0.11));
    }
  }
  for (const side of [-1, 1]) {
    // Matching bridge windows and railings at both ends.
    box(cream, side * 4.95, 2.98, 0, 1.08, 0.99, 2.21);
    box(teal, side * 5.505, 3.13, 0, 0.06, 0.53, 1.88, 0, true);
    for (const z of [-0.67, 0, 0.67]) box(cream, side * 5.54, 3.13, z, 0.029, 0.58, 0.055);
    box(cream, side * 4.96, 3.52, 0, 1.15, 0.18, 2.28);
    beam(cream, [side * 5, 1.48, -1.62], [side * 6.4, 1.48, -0.51], 0.06);
    beam(cream, [side * 5, 1.48, 1.62], [side * 6.4, 1.48, 0.51], 0.06);
    cylinder(rubber, side * 6.35, 1.26, 0, 0.056, 0.056, 0.28, 7);
    cylinder(cream, side * 4.76, 4.02, 0, 0.035, 0.048, 0.85, 7);
  }
  cylinder(0xdca14e, 0.38, 4.102, 0, 0.325, 0.44, 0.77);
  cylinder(rubber, 0.38, 4.53, 0, 0.35, 0.34, 0.16);
  return group();
}

/** The Kowloon terminal is low, flat-roofed and finger-shaped, unlike Central's clock-tower pier. */
export function createTstFerryTerminal() {
  const { box, group } = partsFor('kowloon-star-ferry-terminal');
  const cream = 0xdadbd0, pale = 0xf0efdf, roof = 0x949f9f, green = 0x275d4d, window = 0x5b7a78;
  for (const x of [-4, 4]) {
    box(0x938b80, x, 0.12, 2.2, 5.45, 0.35, 9.1);
    box(cream, x, 2.33, 1.86, 5.18, 4.2, 8.55);
    box(roof, x, 4.52, 1.86, 5.48, 0.21, 8.9);
    for (const side of [-1, 1]) {
      const edge = x + side * 2.61;
      box(green, edge, 3.11, 1.67, 0.065, 1.41, 7.65);
      for (let i = 0; i < 9; i++) {
        box(window, edge + side * 0.045, 3.21, -1.59 + i * 0.815, 0.045, 1.03, 0.75, 0, true);
      }
    }
    for (const [i, dx] of [-1.65, -0.55, 0.55, 1.65].entries()) {
      box(i === 0 ? 0x6c8884 : window, x + dx, 3.21, 6.153, 0.99, 1.23, 0.052, 0, true);
    }
  }
  box(0xaba9a0, 0, 0.08, -2.8, 13.45, 0.19, 7.9);
  box(cream, 0, 2.63, -2.17, 13.26, 3.67, 1.9);
  box(0x334b43, 0, 1.48, -3.14, 12.3, 2.34, 0.15);
  box(pale, 0, 3.49, -4.69, 13.79, 0.46, 4.27);
  box(green, 0, 3.58, -6.846, 13.79, 0.36, 0.11);
  for (let i = 0; i < 10; i++) {
    const x = (i - 4.5) * 1.17;
    box(window, x, 3.93, -3.159, 0.99, 0.68, 0.06, 0, true);
    box(0x57766b, x, 1.55, -3.24, 0.98, 1.93, 0.105, 0, true);
  }
  for (const x of [-6.14, -2.43, 2.43, 6.14]) box(cream, x, 1.69, -6.38, 0.34, 3.22, 0.33);
  return group();
}

// Marked signal crossings use yellow transverse bars; zebra crossings use white.
// Keep the plane exactly w × d. Rotate the UVs, not the vertices, for north–south crossings.
export function crossingGeometry(x, z, w, d, northSouth = d > w) {
  const geometry = new THREE.PlaneGeometry(w, d);
  if (northSouth) {
    const { uv } = geometry.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), 1 - uv.getX(i));
  }
  return geometry.rotateX(-Math.PI / 2).translate(x, 0.032, z);
}


const RIDGE_STYLES = {
  island: {
    name: 'victoria-peak-ridges',
    profile: [[-208, 0], [-173, 18], [-148, 40], [-125, 54], [-105, 67], [-90, 73], [-70, 89],
      [-57, 98], [-43, 93], [-33, 83], [-21, 76], [-9, 78], [8, 82], [26, 88], [40, 84], [56, 74],
      [74, 66], [95, 61], [116, 51], [141, 35], [171, 19], [208, 0]],
  },
  kowloon: {
    name: 'lion-rock-ridge',
    profile: [[-178, 0], [-145, 18], [-117, 45], [-96, 59], [-76, 66], [-60, 68], [-45, 61],
      [-31, 55], [-15, 58], [-3, 64], [9, 69], [13, 77], [15, 91], [20, 96], [26, 96], [31, 92],
      [35, 82], [44, 82], [56, 87], [71, 83], [85, 74], [98, 62], [121, 48], [143, 30], [181, 0]],
  },
};

/** Hand-shaped backdrop silhouettes, not topographic or playable terrain. */
export function createHongKongRidge(side) {
  const { name, profile } = RIDGE_STYLES[side];
  const sections = [[-45, 0], [-30, 0.25], [-15, 0.52], [-3, 0.79], [10, 1], [23, 0.76], [39, 0.38], [60, 0]];
  const positions = [], colors = [];
  const point = (row, col) => {
    const [x, y] = profile[col], [z, factor] = sections[row];
    // Spread the foothills a little and vary the valleys without moving the silhouette.
    return [x + Math.sin(col * 1.3 + row) * 3.4 * (1 - factor),
      -1 + y * factor + Math.sin(col * 0.9 + row * 2.04) * 3.5 * factor * (1 - factor), z];
  };
  const palette = [0x4a6553, 0x3e5c4d, 0x526a54, 0x55715c, 0x455d4d, 0x506b58];
  function triangle(a, b, c, color) {
    const { r, g, b: blue } = new THREE.Color(color);
    for (const v of [a, b, c]) {
      positions.push(...v);
      colors.push(r, g, blue);
    }
  }
  for (let row = 0; row < sections.length - 1; row++) {
    for (let i = 0; i < profile.length - 1; i++) {
      const a = point(row, i), b = point(row, i + 1), c = point(row + 1, i + 1), d = point(row + 1, i);
      const t = (i * 7 + row * 3) % palette.length;
      const cliff = side === 'kowloon' && row >= 2 && row <= 5 && profile[i][0] >= 13 && profile[i][0] <= 31;
      triangle(a, c, b, cliff ? 0x8a8976 : palette[t]);
      triangle(a, d, c, cliff ? 0x787f6d : palette[(t + 2) % palette.length]);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  mesh.name = name;
  return mesh;
}

/** The Peak Tower's silver crescent and separate upper viewing deck. */
export function createPeakTowerExterior() {
  const { put, box, group } = partsFor('peak-tower-victoria-gap');
  const silver = 0xc9cfd1, blue = 0x53798b;
  const shape = new THREE.Shape();
  shape.moveTo(-7.75, 6.18);
  shape.quadraticCurveTo(-5.5, 2.48, 0, 2.25);
  shape.quadraticCurveTo(5.5, 2.48, 7.75, 6.18);
  shape.lineTo(6.60, 6.18);
  shape.quadraticCurveTo(4.2, 3.62, 0, 3.42);
  shape.quadraticCurveTo(-4.2, 3.62, -6.60, 6.18);
  shape.closePath();
  put(silver, new THREE.ExtrudeGeometry(shape, { depth: 5.5, steps: 1, bevelEnabled: false, curveSegments: 7 })
    .translate(0, 0, -2.75));
  for (const x of [-1.82, 1.82]) box(0x8c9c9e, x, 1.51, 0, 0.83, 3.1, 3.45);
  box(blue, 0, 5.15, 0, 12.35, 1.91, 4.9, 0, true);
  box(silver, 0, 6.41, 0, 15.94, 0.32, 5.86);
  box(0xaab5b7, 0, 6.76, 0, 13.8, 0.16, 4.76);
  for (const z of [-2.45, 2.45]) {
    box(silver, 0, 5.23, z, 12.3, 0.075, 0.11);
    for (let i = 0; i < 9; i++) box(silver, (i - 4) * 1.43, 5.15, z, 0.08, 1.88, 0.11);
  }
  return group();
}
