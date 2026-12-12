import * as THREE from 'three';
import { partsFor } from './hk-landmark-models.js';
import { green, panel, plane, roof, stoneOpening } from './kowloon-architecture.js';

// Original street-scale exteriors. See CITY_ARCHITECTURE.md for references and
// the compromises of the compressed grid. +Z is the approach in model space.
const PI = Math.PI, HALF = PI / 2;
const IVORY = 0xfff6df, STONE = 0xc9c4b6, SILL = 0x9a948c, TEAL = 0x31585e;

// A single narrow surface, including its back when the soffit is visible.
// Counter-clockwise when seen from the outside. Keep flat normals on the folds.
function ribbon(m, color, a, b, { closed = false, twoSided = false, glass = false } = {}) {
  const coords = [];
  for (let i = 0; i < a.length - (closed ? 0 : 1); i++) {
    const j = (i + 1) % a.length;
    coords.push(...a[i], ...b[i], ...b[j], ...a[i], ...b[j], ...a[j]);
    if (twoSided) coords.push(...a[i], ...b[j], ...b[i], ...a[i], ...a[j], ...b[j]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(coords, 3));
  g.computeVertexNormals();
  m.put(color, g, glass);
}

function innovationTower() {
  const m = partsFor('polyu-innovation-tower');
  const { box, beam } = m;
  // A flared podium pinches into a leaning stack of rounded, warped floor
  // plates. The same ring is the exact seam for two adjoining strips.
  const ring = (floor, lip = 0) => {
    const t = floor / 15;
    const scale = 1 - 0.28 * Math.sin(PI * Math.sqrt(t)) + 0.10 * (1 - t);
    return Array.from({ length: 22 }, (_, i) => {
      const a = 2 * PI * i / 22, c = Math.cos(a), s = Math.sin(a);
      const x = c * (8 * scale + lip) * (1 + 0.08 * s) + 2.3 * t - 0.65;
      const z = s * (5.85 * scale + lip) * (1 - 0.28 * c) + c * (t * 3 - 1.1);
      const wave = Math.sin(a * 2 - t * 3.6) + 0.45 * Math.cos(a + t * 2);
      return [x, 0.48 + floor * 1.6 + Math.min(floor / 3, 1) * wave, z];
    });
  };
  box(0xc7ced2, 0, 0.24, 0, 20, 0.48, 14.6);
  let bottom = ring(0);
  for (let n = 1; n <= 15; n++) {
    const glassTop = ring(n - 0.30);
    const rim = ring(n - 0.29, n < 4 ? 0.72 : 0.44);
    const top = ring(n);
    ribbon(m, n < 3 ? 0x1c5067 : n % 3 === 0 ? 0x5c99b0 : 0x437d99, bottom, glassTop, { closed: true, glass: true });
    ribbon(m, 0x9baeb8, glassTop, rim, { closed: true });
    ribbon(m, 0xf4f7f6, rim, top, { closed: true });
    bottom = top;
  }
  // Fan faces towards the sky; a smaller tilted roof lantern reads from above.
  const centre = [1.65, 24.48, 0];
  const lid = bottom.flatMap((p, i) => [...centre, ...bottom[(i + 1) % bottom.length], ...p]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(lid, 3));
  g.computeVertexNormals();
  m.put(0xdbebee, g);
  box(0x548296, 1.8, 25.0, 0, 7, 1.25, 3.3, -0.25, true);
  box(0xf7f6ef, 1.8, 25.68, 0, 7.3, 0.18, 3.6, -0.25);

  // A continuous raking spine and a deep entrance canopy by the pedestrian court.
  for (const i of [3, 9, 14, 20]) {
    for (const [from, to] of [[0, 3], [3, 7], [7, 11], [11, 15]]) {
      beam(0xe8eef1, ring(from, 0.38)[i], ring(to, 0.38)[i], 0.18);
    }
  }
  box(0x163d53, -2.1, 1.62, 5.2, 6.3, 2.7, 3.1, 0, true);
  for (const x of [-4.7, -3.4, -2.1, -0.8, 0.5]) box(0xafc5d1, x, 1.66, 6.78, 0.08, 2.35, 0.09);
  box(0xfafbf8, -2.1, 3.2, 6.1, 8.3, 0.33, 3.3);
  for (const side of [-1, 1]) beam(0xf7fbff, [-2.1 + 2.6 * side, 0.4, 7], [-2.1 + 3.65 * side, 3.1, 7], 0.25);
  return m.group();
}

function unionChurch() {
  const m = partsFor('jordan-kowloon-union-church');
  const { box, cylinder, put } = m;
  const brick = 0xae4b35, granite = 0xd7d4c8, tile = 0x515e67;
  // Apsidal east end in church terminology, opposite the entrance tower.
  cylinder(brick, 0, 2.68, -3.7, 2.17, 2.17, 5.36, 16);
  cylinder(granite, 0, 0.39, -3.7, 2.24, 2.24, 0.72, 16);
  cylinder(tile, 0, 5.8, -3.7, 0.05, 2.33, 1.24, 16);
  box(brick, 0, 3.01, -0.02, 5.12, 6, 7.55);
  box(granite, 0, 0.45, -0.02, 5.35, 0.9, 7.74);
  roof(m, tile, 0, -0.06, 5.84, 7.9, 6.07, 2.35);
  for (const side of [-1, 1]) {
    for (const z of [-3.55, -1.78, 0, 1.78, 3.55]) {
      box(brick, side * 2.66, 2.49, z, 0.46, 4.98, 0.42);
      for (const y of [1.02, 4.96]) box(granite, side * 2.67, y, z, 0.52, 0.17, 0.48);
    }
    for (const z of [-2.66, -0.89, 0.89, 2.66]) {
      stoneOpening(m, { x: side * 2.58, y: 1.4, z, w: 1.16, leg: 2.92, rise: 0.96,
        yaw: side * HALF, pointed: true, edge: granite, light: 0x344f66 });
      plane(m, granite, side * 2.625, 2.97, z, 0.084, 3.04, side * HALF);
      plane(m, granite, side * 2.625, 4.05, z, 1.01, 0.08, side * HALF);
    }
  }
  box(brick, 0, 5.83, 4.28, 3.65, 11.6, 3.36);
  for (const y of [0.39, 4.34, 8.08, 10.99, 11.61]) box(granite, 0, y, 4.28, 3.91, y < 1 ? 0.78 : 0.21, 3.63);
  for (const side of [-1, 1]) {
    box(brick, side * 1.65, 5.48, 5.92, 0.48, 10.75, 0.53);
    for (const y of [1.03, 4.33, 8.07, 10.89]) box(granite, side * 1.65, y, 5.94, 0.56, 0.23, 0.6);
    for (const t of [-1.58, -0.53, 0.53, 1.58]) {
      box(brick, t, 12.01, 4.28 + side * 1.47, 0.53, 0.7, 0.44);
      box(granite, t, 12.4, 4.28 + side * 1.47, 0.59, 0.12, 0.52);
    }
    for (const dz of [-0.5, 0.5]) {
      box(brick, side * 1.59, 12.01, 4.28 + dz, 0.44, 0.7, 0.53);
      box(granite, side * 1.59, 12.4, 4.28 + dz, 0.52, 0.12, 0.59);
    }
  }
  for (const yaw of [0, HALF, -HALF, PI]) {
    const x = Math.sin(yaw) * 1.85, z = 4.28 + Math.cos(yaw) * 1.71;
    stoneOpening(m, { x, y: 8.38, z, w: 1.53, leg: 1.52, rise: 0.8, yaw, pointed: true, edge: granite, light: 0x38404a });
    for (let i = 0; i < 6; i++) plane(m, SILL, x * 1.04, 8.6 + 0.24 * i, z + 0.06 * Math.cos(yaw), 1.28, 0.12, yaw);
  }
  stoneOpening(m, { x: 0, y: 0.18, z: 5.99, w: 2.41, leg: 2.27, rise: 1.28, pointed: true, edge: granite, light: 0x643728 });
  plane(m, 0x351f21, 0, 1.55, 6.03, 0.06, 2.79);
  for (const x of [-0.47, 0.47]) stoneOpening(m, { x, y: 5.03, z: 5.99, w: 0.83, leg: 1.62, rise: 0.58, pointed: true });
  put(granite, new THREE.CircleGeometry(0.29, 12).translate(0, 7.47, 6.01));
  return m.group();
}

function tungWahMuseum() {
  const m = partsFor('waterloo-tung-wah-museum');
  const { box, beam, cylinder, put } = m;
  const red = 0x9e3427, amber = 0xe4ad58, jade = 0x196758, lacquer = 0x622d2d;
  box(0xacaba1, 0, 0.24, -0.25, 14.12, 0.48, 9.11);
  box(0xeae0ca, 0, 2.69, -0.83, 13.5, 4.48, 7.7);
  box(0x82685a, 0, 0.91, -0.83, 13.62, 0.88, 7.8);
  box(lacquer, 0, 2.64, 3.07, 6.6, 4.3, 0.25);
  for (const x of [-2.45, -1.5, 1.5, 2.45]) {
    plane(m, 0xe5ac65, x, 2.58, 3.21, 0.73, 1.85);
    for (let j = -2; j <= 2; j++) plane(m, red, x, 2.58 + j * 0.325, 3.23, 0.74, 0.077);
  }
  plane(m, 0x392836, 0, 1.89, 3.21, 1.91, 2.82, 0, true);
  for (const x of [-5.97, -3.44, -1.15, 1.15, 3.44, 5.97]) {
    cylinder(STONE, x, 0.75, 3.95, 0.25, 0.32, 0.65, 8);
    cylinder(red, x, 2.7, 3.95, 0.175, 0.205, 3.57, 8);
    for (const [y, w, c] of [[4.12, 0.65, amber], [4.31, 0.88, red], [4.51, 1.19, amber]]) {
      box(c, x, y, 3.95, w, 0.18, w * 0.67);
    }
  }
  box(lacquer, 0, 4.66, 4.17, 13.67, 0.48, 0.33);
  for (let i = -7; i <= 7; i++) {
    const x = i * 0.83;
    panel(m, amber, [[-0.25, 0], [0, 0.16], [0.25, 0], [0, -0.16]], x, 4.65, 4.35);
  }
  for (const side of [-1, 1]) {
    const yaw = side * HALF;
    for (const z of [-3.17, -0.83, 1.51]) {
      stoneOpening(m, { x: side * 6.77, y: 1.44, z, w: 1.42, leg: 1.41, rise: 0.35, yaw, edge: SILL, light: TEAL });
      box(STONE, side * 6.82, 3.14, z, 0.17, 0.33, 0.24);
      for (const [r, c] of [[0.48, SILL], [0.34, TEAL]]) {
        put(c, new THREE.CircleGeometry(r, 12).rotateY(yaw).translate(side * (r > 0.4 ? 6.78 : 6.80), 3.97, z));
      }
    }
  }
  // Green tiled roof. The transverse profile sags towards the eaves, with
  // upturned tips and a raised ceramic ridge at the gabled ends.
  for (const side of [-1, 1]) {
    const row = t => Array.from({ length: 17 }, (_, i) => {
      const u = i / 8 - 1;
      return [side * u * (6.94 + 0.29 * t), 4.87 + 2.41 * (1 - t) ** 1.65 + 0.84 * u ** 8, t * 5 * side];
    });
    const ridge = row(0), eave = row(1);
    for (let j = 0; j < 4; j++) ribbon(m, j % 2 ? jade : 0x207363, row(j / 4), row((j + 1) / 4), { twoSided: true });
    for (let i = 1; i < ridge.length; i++) {
      beam(0x44a185, ridge[i - 1], ridge[i], 0.24);
      beam(amber, eave[i - 1], eave[i], 0.15);
    }
    for (let i = 0; i < ridge.length; i += 2) {
      const a = row(0.4)[i], b = row(0.75)[i];
      for (const [from, to] of [[ridge[i], a], [a, b], [b, eave[i]]]) beam(0x3e9375, from, to, 0.075);
    }
    panel(m, IVORY, [[-4.2, -0.4], [-2.7, 0.81], [0, 2.73], [2.7, 0.81], [4.2, -0.4]],
      6.71 * side, 4.84, 0, { yaw: side * HALF });
  }
  return m.group();
}

// Deep, shaded verandahs and louvred shutters link the Victorian buildings;
// HDC has Tuscan columns and pitched roofs; the HKO has square piers and a
// stepped flat parapet. Long rails and recessed windows are just two triangles.
function verandahs(m, observatory) {
  const { box, cylinder } = m;
  const n = observatory ? 7 : 6, spacing = observatory ? 2.04 : 1.8;
  const width = n * spacing, depth = observatory ? 8.8 : 5.14;
  const floor = observatory ? 1.34 : 0.57, storey = observatory ? 3.74 : 2.81;
  const wall = observatory ? 0xf5db9b : 0xffecd0, timber = observatory ? 0x264d45 : 0x28655f;
  box(STONE, 0, floor / 2, 0, width + 0.94, floor, depth + 0.48);
  box(wall, 0, floor + storey, 0, width + 0.26, 2 * storey, depth - 2.07);
  for (let i = 0; i <= 2; i++) {
    const y = floor + i * storey;
    box(IVORY, 0, y, 0, width + 0.77, 0.31, depth + 0.35);
    box(SILL, 0, y - 0.21, 0, width + 0.64, 0.12, depth + 0.24);
  }
  for (const side of [-1, 1]) {
    const yaw = side === 1 ? 0 : PI, z = side * depth / 2;
    for (let i = 0; i <= n; i++) {
      const x = (i - n / 2) * spacing;
      if (observatory) {
        box(wall, x, floor + storey, z, 0.43, storey * 2, 0.45);
        box(IVORY, x, floor + storey, z + side * 0.26, 0.24, storey * 2, 0.12);
      } else {
        cylinder(IVORY, x, floor + storey, z, 0.106, 0.16, storey * 2, 8);
      }
      for (let f = 0; f < 2; f++) {
        const y = floor + f * storey;
        box(IVORY, x, y + storey - 0.29, z, 0.52, 0.25, 0.49);
        box(IVORY, x, y + 0.34, z, 0.4, 0.43, 0.42);
        if (i === n) continue;
        const cx = x + spacing * 0.5;
        const h = storey - 0.98;
        plane(m, 0x304756, cx, y + h / 2 + 0.28, z - side * 1.013, 0.78, h, yaw, true);
        plane(m, IVORY, cx, y + h * 0.76 + 0.28, z - side * 0.991, 0.82, 0.07, yaw);
        for (const dx of [-0.554, 0.554]) {
          plane(m, timber, cx + dx, y + h / 2 + 0.28, z - side * 1.012, 0.26, h, yaw);
        }
      }
    }
    // Balcony rail in silhouette. The lower storey stays open by the door.
    for (const dy of [0.35, 0.98]) box(timber, 0, floor + storey + dy, z, width, 0.082, 0.113);
    for (let k = 1; k < n * 5; k++) {
      if (k % 5) plane(m, timber, k * spacing / 5 - width / 2, floor + storey + 0.677, z, 0.05, 0.65, yaw);
    }
    for (let i = 0; i < (observatory ? 4 : 2); i++) {
      for (let f = 0; f < 2; f++) {
        plane(m, timber, side * (width / 2 + 0.151), floor + storey * (f + 0.5),
          (i - (observatory ? 1.5 : 0.5)) * 1.45, 0.81, storey * 0.57, side * HALF, true);
      }
    }
  }
}

function observatory() {
  const m = partsFor('tsim-sha-tsui-hko-1883');
  const { box, cylinder, beam } = m;
  box(0x5a914f, 0, 0.41, -0.84, 18.54, 0.82, 10.94);
  for (const side of [-1, 1]) box(0x5a914f, side * 5.64, 0.41, 5.47, 7.26, 0.82, 1.68);
  for (let j = 0; j < 5; j++) {
    const h = 0.31 + 0.264 * j;
    box(STONE, 0, h / 2, 6.16 - 0.34 * j, 4.02, h, 0.34);
  }
  verandahs(m, true);
  for (const side of [-1, 1]) {
    box(0xefd49e, 0, 9.25, 4.38 * side, 14.7, 0.63, 0.44);
    box(IVORY, 0, 9.61, 4.38 * side, 14.94, 0.15, 0.54);
    box(IVORY, 7.25 * side, 9.24, 0, 0.42, 0.69, 8.48);
    box(0x377257, side * 5.52, 1.08, 5.61, 5.71, 0.61, 0.92);
    for (const z of [-4, 3, 5]) green(m, 0x478350, side * 8.41, 1.52, z, 0.91, 1.21, 1.16);
  }
  // Static cup anemometer, an identifying weather cue without an update loop.
  cylinder(0x485968, -4.25, 11.29, -1.4, 0.071, 0.124, 4.91, 8);
  for (let i = 0; i < 3; i++) {
    const a = i * 2 * PI / 3;
    const x = -4.25 + 1.13 * Math.cos(a), z = -1.4 + 1.13 * Math.sin(a);
    beam(TEAL, [-4.25, 13.67, -1.4], [x, 13.67, z], 0.09);
    m.put(TEAL, new THREE.SphereGeometry(0.33, 8, 3, 0, 2 * PI, 0, HALF).rotateX(HALF).rotateY(-a).translate(x, 13.67, z));
    m.put(0x193541, new THREE.CircleGeometry(0.33, 8).rotateY(PI - a).translate(x, 13.67, z));
  }
  box(0xe2cfa1, 2.5, 9.58, -1, 4.03, 1.41, 2.72);
  box(IVORY, 2.5, 10.37, -1, 4.32, 0.17, 3.02);
  return m.group();
}

function barracks(wing) {
  const m = partsFor('kowloon-park-hdc-' + wing);
  verandahs(m, false);
  roof(m, 0xad4936, 0, 0, 5.97, 11.98, 6.42, 1.73, HALF);
  for (const x of [-4.13, 4.13]) {
    m.box(0xf2ddbd, x, 7.48, -0.61, 0.6, 2.41, 0.72);
    m.box(0xe8d5c2, x, 8.73, -0.61, 0.83, 0.21, 0.89);
  }
  return m.group();
}

function cityHallHigh() {
  const m = partsFor('central-city-hall-high');
  const { box } = m;
  const white = 0xf4efe3;
  box(TEAL, 0, 9.92, 0, 6.49, 19.8, 4.48, 0, true);
  for (const side of [-1, 1]) {
    box(white, 3.23 * side, 10, 0, 0.25, 20, 5.04);
    const z = 2.37 * side;
    for (let i = 0; i < 12; i++) {
      box(white, 0, 2.17 + i * 1.56, z, 6.38, 0.36, 0.34);
      if (i === 11) continue;
      for (let j = 0; j < 6; j++) {
        const tint = (i * 7 + j * 3) % 11 < 2 ? 0x9db9bb : i % 2 === 0 ? 0x4b7584 : 0x345569;
        plane(m, tint, (j - 2.5) * 1.05, 2.95 + i * 1.56, 2.27 * side, 0.94, 1.17, side > 0 ? 0 : PI, true);
      }
    }
    for (let j = -2; j <= 2; j++) box(white, j * 1.05, 10.77, z, 0.117, 17.44, 0.39);
    for (let j = -2; j <= 2; j++) box(STONE, j * 1.31, 1.07, z, 0.18, 2.14, 0.29);
  }
  box(white, 0, 19.91, 0, 6.77, 1.22, 5.28);
  box(STONE, -0.96, 20.94, 0, 3.28, 0.92, 3.72);
  return m.group();
}

function cityHallLow() {
  const m = partsFor('central-city-hall-low');
  const { box, cylinder } = m;
  const pebble = 0xd3c4ad, pearl = 0xf8f4eb;
  box(pebble, 0, 2.98, 0.5, 10.2, 5.94, 6.76);
  box(0x4e7880, 0, 2.68, 3.52, 9.8, 5.23, 0.94, 0, true);
  box(pearl, 0, 5.76, 3.52, 10.2, 0.77, 1.34);
  box(pearl, 0, 2.61, 3.54, 10.22, 0.33, 1.46);
  for (let i = -4; i <= 4; i++) {
    box(IVORY, i * 1.15, 2.66, 4.11, 0.16, 5.21, 0.18);
    box(pearl, i * 1.15, 1.33, -3.9, 0.19, 2.62, 0.23);
  }
  box(pearl, 0, 2.79, -3.33, 10.32, 0.35, 1.91);
  box(TEAL, 0, 1.28, -2.91, 9.72, 2.42, 0.25, 0, true);
  box(pebble, 1.67, 6.64, -0.89, 6.81, 1.72, 4.04);
  box(pearl, 1.67, 7.51, -0.89, 6.99, 0.26, 4.21);
  // This model faces north, so local +X is the west wall overlooking the garden.
  for (let i = 0; i < 4; i++) {
    panel(m, TEAL, [[-0.47, 0], [0, 0.84], [0.47, 0], [0, -0.84]],
      5.12, 3.64, -1.77 + i * 1.37, { yaw: HALF, glass: true });
  }
  cylinder(STONE, 3.71, 1.39, -3.57, 0.11, 0.12, 2.79, 8);
  for (let j = 0; j < 14; j++) {
    const a = j * PI / 7;
    box(pearl, 3.71 + 0.43 * Math.cos(a), 0.22 + j * 0.18, -3.57 - 0.43 * Math.sin(a), 0.85, 0.12, 0.39, a);
  }
  return m.group();
}

// One record per solid block, not per complex. Both the park alley and the
// pedestrian gap between the City Hall blocks must remain traversable.
export const CITY_ARCHITECTURE = Object.freeze([
  { create: tungWahMuseum, x: 43, z: -188, w: 15, d: 10.8, yaw: 0,
    label: '東華三院文物館', sub: 'TUNG WAH MUSEUM', signY: 3.76, signZ: 4.27, signWidth: 3.96, color: '#388975', bg: '#63302b' },
  { create: unionChurch, x: 14.1, z: -58.45, w: 6.1, d: 12.6, yaw: PI,
    label: '九龍佑寧堂', sub: 'KOWLOON UNION CHURCH', signY: 4.37, signZ: 6.25, signWidth: 3.44, color: '#b44d39', bg: '#6b3024' },
  { create: innovationTower, x: 81.6, z: -58, w: 22, d: 17.4, yaw: 0,
    label: '理大 · 賽馬會創新樓', sub: 'POLYU · INNOVATION TOWER', signX: -2.1, signY: 3.2, signZ: 7.79, signWidth: 5.52, color: '#87b4d0', bg: '#1d415d' },
  { create: observatory, x: 36.5, z: -9.8, w: 19, d: 14, yaw: 0,
    label: '香港天文台', sub: 'HONG KONG OBSERVATORY · 1883', signY: 5.04, signZ: 4.84, signWidth: 5.58, color: '#dcad65', bg: '#194752' },
  { create: () => barracks('north'), x: -47.3, z: -11, w: 12.4, d: 6.2, yaw: 0 },
  { create: () => barracks('south'), x: -47.3, z: -2.25, w: 12.4, d: 6.2, yaw: 0,
    label: '香港文物探知館', sub: 'HERITAGE DISCOVERY CENTRE', signY: 3.4, signZ: 2.89, signWidth: 4.66, color: '#c77050', bg: '#2b5249' },
  { create: cityHallHigh, x: 11.2, z: 232, w: 7.2, d: 6, yaw: PI },
  { create: cityHallLow, x: 23, z: 231.6, w: 10.8, d: 9.5, yaw: PI,
    label: '香港大會堂', sub: 'HONG KONG CITY HALL · 1962', signY: 2.63, signZ: 4.32, signWidth: 4.66, color: '#9bb6ab', bg: '#175066' },
].map(Object.freeze));
