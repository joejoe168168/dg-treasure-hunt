import * as THREE from 'three';
import { partsFor } from './hk-landmark-models.js';

// Hand-built, exterior-only silhouettes. +Z faces the main public approach in
// model space; the street-grid placement turns the model toward its real frontage.
// No photograph, floor plan, brand artwork or network texture is used.
const STONE = 0xe4d8bf, CREAM = 0xfbedd0, SHADE = 0x45545a, BRICK = 0x9e513e;
const TAU = 2 * Math.PI;

export function panel(model, color, points, x, y, z, { yaw = 0, depth = 0, glass = false } = {}) {
  const shape = new THREE.Shape();
  shape.moveTo(...points[0]);
  for (const point of points.slice(1)) shape.lineTo(...point);
  shape.closePath();
  const geo = depth ? new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }) : new THREE.ShapeGeometry(shape);
  geo.rotateY(yaw).translate(x, y, z);
  model.put(color, geo, glass);
}

export function plane(model, color, x, y, z, w, h, yaw = 0, glass = false) {
  model.put(color, new THREE.PlaneGeometry(w, h).rotateY(yaw).translate(x, y, z), glass);
}

function roundArch(w, rise, leg) {
  const r = w * 0.5;
  const arch = Array.from({ length: 13 }, (_, i) => [Math.cos(i * Math.PI / 12) * r, leg + Math.sin(i * Math.PI / 12) * rise]);
  return [[-r, 0], [r, 0], ...arch];
}

function pointedArch(w, rise, leg) {
  const r = w * 0.5;
  const arch = Array.from({ length: 13 }, (_, i) => {
    const s = 1 - i / 6;
    return [r * s, leg + rise * (1 - Math.abs(s) ** 1.5)];
  });
  return [[-r, 0], [r, 0], ...arch];
}

export function stoneOpening(model, { x, y, z, w, leg, rise, yaw = 0, pointed = false, edge = STONE, light = 0x578994 }) {
  const profile = pointed ? pointedArch : roundArch;
  panel(model, edge, profile(w, rise, leg), x, y, z, { yaw });
  panel(model, light, profile(w - 0.19, Math.max(0.1, rise - 0.13), leg - 0.13),
    x + 0.013 * Math.sin(yaw), y + 0.1, z + 0.013 * Math.cos(yaw), { yaw, glass: true });
}

export function roof(model, color, x, z, w, d, at, ridge, yaw = 0) {
  const dep = -d * 0.5;
  panel(model, color, [[-w / 2, 0], [0, ridge], [w / 2, 0], [w / 2, -0.16], [-w / 2, -0.16]],
    x + dep * Math.sin(yaw), at, z + dep * Math.cos(yaw), { yaw, depth: d });
  const seam = (u, y, v) => [x + u * Math.cos(yaw) + v * Math.sin(yaw), y + at, z - u * Math.sin(yaw) + v * Math.cos(yaw)];
  model.beam(0x4c4b4d, seam(0, ridge + 0.03, -d / 2), seam(0, ridge + 0.03, d / 2), 0.095);
  for (let i = 1; i < d / 0.68; i++) {
    const v = -d / 2 + i * 0.68;
    model.beam(0x6b5a58, seam(-w / 2, 0.02, v), seam(0, ridge + 0.02, v), 0.026);
    model.beam(0x5b5050, seam(0, ridge + 0.02, v), seam(w / 2, 0.02, v), 0.026);
  }
}

function lathe(model, color, points, x, y, z, seg = 32) {
  model.put(color, new THREE.LatheGeometry(points.map(([r, h]) => new THREE.Vector2(r, h)), seg).translate(x, y, z));
}

export function green(model, color, x, y, z, w = 1, h = 1, d = 1) {
  model.put(color, new THREE.DodecahedronGeometry(1, 0).scale(w, h, d).translate(x, y, z));
}

export function createKowloonMosqueExterior() {
  const m = partsFor('tsim-sha-tsui-kowloon-masjid');
  const { box, cylinder, beam } = m;
  const marble = 0xf6f1e7, trim = 0xd3c9b8, white = 0xfff9e8, dark = 0x375b53;
  box(trim, 0, 0.14, 0.01, 11.75, 0.28, 11.45);
  box(marble, 0, 4.65, -0.4, 9.8, 8.8, 9.4);
  for (const [y, h, c] of [[0.46, 0.35, white], [2.62, 0.24, trim], [5.96, 0.21, white], [8.88, 0.41, trim], [9.25, 0.24, white]]) {
    box(c, 0, y, -0.4, 10.11, h, 9.65);
  }
  for (let i = 0; i < 4; i++) box(trim, 0, 0.12 + i * 0.15, 5.45 - i * 0.25, 6.2, 0.23 + i * 0.3, 0.49);
  for (const face of [-1, 1]) {
    const z = face * (face < 0 ? 5.16 : 4.35);
    const yaw = face < 0 ? Math.PI : 0;
    for (const x of [-3.22, -1.61, 0, 1.61, 3.22]) {
      for (const y of (face > 0 ? [3.2, 6.43] : [3.52, 6.43])) {
        stoneOpening(m, { x, y, z, yaw, w: 1.18, leg: 0.67, rise: 0.55, edge: trim, light: 0x37696b });
      }
    }
  }
  for (const side of [-1, 1]) {
    for (const z of [-3.42, -1.93, -0.44, 1.05, 2.54]) {
      const x = side * 4.918;
      const yaw = side * Math.PI / 2;
      stoneOpening(m, { x, y: 5.98, z, yaw, w: 1.13, leg: 0.72, rise: 0.48, edge: trim, light: 0x52797b });
    }
  }
  for (const x of [-2.44, 0, 2.44]) {
    stoneOpening(m, { x, y: 0.65, z: 4.39, w: x === 0 ? 1.82 : 1.26, leg: 1.1, rise: 0.6, edge: white, light: dark });
    box(white, x - 0.34, 4.48, 4.47, 0.10, 0.68, 0.09);
    box(white, x + 0.34, 4.48, 4.47, 0.10, 0.68, 0.09);
  }

  // The wide, pale peach-shaped dome and all four slim corner minarets are
  // intentionally distinct from the red-brick church across Nathan Road.
  cylinder(trim, 0, 9.52, -0.40, 2.83, 2.96, 0.52, 24);
  cylinder(white, 0, 9.85, -0.40, 2.85, 2.85, 0.18, 28);
  lathe(m, marble, [[2.65, 0], [2.88, 0.29], [2.87, 0.71], [2.72, 1.08], [2.42, 1.49], [2.03, 1.87],
    [1.56, 2.24], [1.06, 2.63], [0.54, 3.1], [0.23, 3.47], [0, 3.71]], 0, 9.95, -0.4);
  cylinder(0xc3aa73, 0, 13.8, -0.4, 0.043, 0.072, 0.38, 8);
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8;
    const pts = [[2.84, 10.45], [2.72, 11.04], [2.42, 11.44], [2.03, 11.81], [1.56, 12.19], [1.06, 12.56], [0.53, 13.06]];
    for (let j = 0; j < pts.length - 1; j++) {
      const [r, y] = pts[j], [s, yy] = pts[j + 1];
      beam(trim, [Math.cos(a) * r, y, Math.sin(a) * r - 0.4], [Math.cos(a) * s, yy, Math.sin(a) * s - 0.4], 0.025);
    }
  }
  for (const x of [-5.0, 5.0]) for (const z of [-4.55, 3.84]) {
    cylinder(trim, x, 0.68, z, 0.57, 0.64, 0.96, 8);
    cylinder(marble, x, 6.88, z, 0.36, 0.48, 11.7, 12);
    for (const y of [2.96, 8.41, 11.86]) {
      cylinder(white, x, y, z, 0.61, 0.41, 0.31, 12);
      cylinder(trim, x, y + 0.21, z, 0.60, 0.60, 0.12, 12);
    }
    cylinder(white, x, 12.93, z, 0.34, 0.39, 1.55, 12);
    lathe(m, white, [[0.41, 0], [0.44, 0.14], [0.39, 0.31], [0.21, 0.48], [0.06, 0.70], [0, 0.83]], x, 13.67, z, 12);
    cylinder(0xa99265, x, 14.65, z, 0.035, 0.056, 0.28, 8);
  }
  return m.group();
}

export function createStAndrewsExterior() {
  const m = partsFor('tsim-sha-tsui-st-andrews');
  const { box, beam } = m;
  const brick = 0xa45340, warm = 0xb26049, tiles = 0x55515a, mortar = 0xd7cab1, stone = 0xdfd1be;
  box(0x9a9990, 0, 0.16, -0.18, 12.98, 0.32, 7.65);
  box(brick, -0.72, 3.24, -0.25, 6.43, 6.05, 6.2);
  box(0x9d4b37, -0.55, 2.95, -0.26, 11.5, 5.37, 3.98);
  roof(m, tiles, -0.72, -0.25, 6.8, 6.44, 6.27, 2.3);
  roof(m, 0x514a50, -0.55, -0.26, 4.28, 11.82, 5.61, 1.63, Math.PI / 2);
  panel(m, brick, [[-3.21, 0], [0, 2.22], [3.21, 0]], -0.72, 6.3, 2.86);
  panel(m, brick, [[-3.21, 0], [0, 2.22], [3.21, 0]], -0.72, 6.3, -3.39, { yaw: Math.PI });
  for (const side of [-1, 1]) {
    const z = side > 0 ? 2.863 : -3.371;
    const yaw = side < 0 ? Math.PI : 0;
    for (const [x, y, w, leg, r] of [[-0.72, 2.7, 1.82, 1.71, 1.12], [-2.27, 3.0, 0.83, 1.01, 0.52], [0.84, 3.0, 0.83, 1.01, 0.52]]) {
      stoneOpening(m, { x, y, z, yaw, w, leg, rise: r, light: x < -0.5 ? 0x477686 : 0x607b89, pointed: true });
      const s = side === 1 ? 1 : -1;
      box(mortar, x, y + leg * 0.6, z + s * 0.033, 0.057, leg + r * 0.53, 0.025);
      box(0xbe7a4f, x - 0.23, y + leg * 0.66, z + s * 0.04, 0.09, 0.46, 0.028, 0, true);
      box(0x596e9a, x + 0.19, y + leg * 0.42, z + s * 0.04, 0.08, 0.4, 0.028, 0, true);
    }
    box(stone, -0.72, 0.57, z, 6.5, 0.36, 0.11);
  }
  // Single square campanile, pale Gothic surrounds and little stepped pinnacles.
  box(warm, 3.94, 5.71, 1.72, 3.12, 10.87, 3.34);
  for (const y of [0.55, 2.87, 6.18, 8.93, 10.96]) box(stone, 3.94, y, 1.72, 3.27, 0.23, 3.51);
  for (const x of [2.61, 5.25]) {
    box(stone, x, 5.67, 3.4, 0.22, 10.37, 0.09);
    for (const z of [0.26, 3.21]) {
      box(0xaa6049, x, 11.29, z, 0.45, 0.9, 0.43);
      box(stone, x, 11.77, z, 0.52, 0.18, 0.49);
    }
  }
  stoneOpening(m, { x: 3.94, y: 7.63, z: 3.41, w: 1.48, leg: 1.03, rise: 0.82, light: 0x243742, pointed: true });
  for (let k = 0; k < 7; k++) box(0x60514b, 3.94, 7.83 + k * 0.16, 3.444, 1.0 - Math.max(0, k - 4) * 0.16, 0.035, 0.021);
  stoneOpening(m, { x: 3.94, y: 3.42, z: 3.415, w: 1.2, leg: 1.26, rise: 0.75, light: 0x537b92, pointed: true });
  stoneOpening(m, { x: 3.94, y: 0.40, z: 3.416, w: 1.47, leg: 1.18, rise: 0.76, light: 0x60413f, pointed: true });
  for (const x of [-4.65, 4.62]) {
    const y = 3.21;
    stoneOpening(m, { x, y, z: 1.739, w: 1.38, leg: 1.07, rise: 0.7, light: 0x566e83, pointed: true });
  }
  for (const x of [-3.92, 2.48]) {
    box(stone, x, 1.26, 2.91, 0.38, 1.56, 0.38);
    beam(warm, [x, 1.48, 3.09], [x, 5.22, 2.88], 0.25);
  }
  box(0xdad0b3, -0.72, 8.83, 2.81, 0.11, 0.74, 0.12);
  box(0xdad0b3, -0.72, 8.94, 2.81, 0.47, 0.11, 0.12);
  return m.group();
}

export function createChungkingMansionsExterior() {
  const m = partsFor('tsim-sha-tsui-chungking-mansions');
  const { box } = m;
  const wall = 0xd8cec1, grays = [0x3a525d, 0x577782, 0x77a5a3, 0x425160, 0x526766], ledge = 0xe9dfcc;
  box(0xa79d91, 0, 0.10, -0.13, 21.45, 0.2, 13.86);
  // An impression of the five connected blocks, not an interior plan.
  for (const [i, x, z, w, d, h] of [
    [0, -7.21, 1.15, 6.23, 10.98, 28.8], [1, -0.10, 0.98, 7.65, 10.65, 30.5], [2, 7.19, 0.68, 6.1, 11.59, 28.9],
    [3, -4.95, -4.91, 8.11, 3.58, 27.6], [4, 5.18, -4.82, 8.08, 3.7, 28.0],
  ]) {
    box(i % 2 ? wall : 0xe2d8cc, x, h / 2, z, w, h, d);
    box(0x969488, x, h + 0.16, z, w + 0.15, 0.35, d + 0.11);
    box(0xa89f91, x, h + 0.84, z - d * 0.26, w * 0.33, 1.25, d * 0.24);
    // 16 tightly spaced upper stories above the street arcade.
    for (let k = 0; k < 16; k++) {
      const dy = (h - 4.62) / 16;
      const y = 4.58 + (k + 0.49) * dy;
      if (i < 3) {
        const zf = z + d / 2;
        plane(m, 0xa69d91, x, y, zf + 0.006, w - 0.36, dy * 0.70);
        for (let j = 0; j < 4; j++) {
          const px = x + (j - 1.5) * w / 4.15;
          plane(m, grays[(k * 3 + j + i) % 5], px, y + 0.025, zf + 0.024, w * 0.19, dy * 0.62, 0, true);
          if ((k + j * 2 + i) % 6 === 0) box(0xc7c7bd, px + 0.39, y - 0.32, zf + 0.15, 0.29, 0.26, 0.27);
        }
        box(ledge, x, y - dy * 0.46, zf + 0.052, w + 0.03, 0.11, 0.11);
      }
      if (i === 0 || i === 2) {
        const side = i === 0 ? -1 : 1;
        for (let j = 0; j < 3; j++) plane(m, grays[(k + j * 3) % 5], x + side * (w / 2 + 0.012), y, z + (j - 1) * d / 3.4, d / 3.85, dy * 0.63, side * Math.PI / 2, true);
      }
    }
  }
  // Interconnected upper blocks rise over a single resident-and-shop entrance.
  box(0x65483d, 0, 2.2, 5.77, 20.75, 4.19, 0.55);
  box(0xede0c9, 0, 4.59, 6.13, 20.94, 0.28, 0.60);
  box(0xeee4cc, 0, 3.98, 6.35, 8.8, 0.49, 0.61);
  for (const x of [-4.1, -2.55, 2.55, 4.1]) box(0xeee1ce, x, 1.75, 6.46, 0.27, 3.35, 0.35);
  for (let i = 0; i < 11; i++) {
    const x = (i - 5) * 1.72;
    const c = [0xb75748, 0xd69959, 0x457875, 0xdbb478, 0x598192][i % 5];
    box(i === 5 ? 0x334d52 : grays[(i + 2) % grays.length], x, 1.62, 6.09, 1.53, 2.94, 0.20, 0, true);
    box(c, x, 3.21, 6.30, 1.55, 0.48, 0.18);
    box(0xefdabe, x, 2.86, 6.21, 1.55, 0.09, 0.08);
  }
  box(0x788f8c, 0, 1.56, 6.34, 3.22, 2.96, 0.21, 0, true);
  box(0xf7e5ca, 0, 1.47, 6.48, 0.11, 2.96, 0.08);
  return m.group();
}

function sculptBand(m, cx, cz, outline, y, h, tint) {
  m.cap(tint, outline.map(([x, z]) => [x + cx, z + cz]), y, h);
}

export function createK11MuseaExterior() {
  const m = partsFor('victoria-dockside-k11-musea');
  const { box, beam } = m;
  const outline = [
    [-11.5, -6.3], [-8.85, -8.8], [4.6, -8.8], [9.57, -7.16], [11.75, -4.75],
    [11.75, 5.9], [9.95, 7.87], [4.75, 9.14], [-5.63, 9.14], [-10.8, 7.22], [-11.5, 5.27],
  ];
  sculptBand(m, 0, 0, outline, 0, 1.0, 0xb6afa0);
  sculptBand(m, 0, 0, outline.map(([x, z]) => [x * 0.96, z * 0.96]), 1, 4.1, 0x514948);
  for (let i = 0; i < 6; i++) {
    const y = 5.05 + i * 2.2;
    const scale = 1 - Math.max(0, i - 1) * 0.024;
    const contour = outline.map(([x, z], j) => [
      x * scale + Math.sin(i * 0.82 + j * 0.9) * (i ? 0.25 : 0.19),
      z * scale + Math.cos(i * 0.75 + j * 0.6) * 0.23,
    ]);
    sculptBand(m, 0, 0, contour, y, 0.49, [0xe0cdb0, 0xc8baa4, 0xf1ddba][i % 3]);
    sculptBand(m, 0, 0, contour.map(([x, z]) => [x * 0.958, z * 0.96]), y + 0.49, 1.71, 0xa69581);
    for (let j = 0; j < contour.length; j++) {
      const [x, z] = contour[j], [xx, zz] = contour[(j + 1) % contour.length];
      const yaw = Math.atan2(zz - z, x - xx);
      const nx = Math.sin(yaw), nz = Math.cos(yaw);
      const letters = Math.max(1, Math.floor(Math.hypot(x - xx, z - zz) / 0.81));
      for (let k = 0; k < letters; k++) {
        const u = (k + 0.5) / letters;
        const gl = [0x677e79, 0x867360, 0x4c6975, 0xa59272, 0x799599][(i + k * 3 + j) % 5];
        const px = (x + (xx - x) * u) * 0.966 + nx * 0.15;
        const pz = (z + (zz - z) * u) * 0.966 + nz * 0.15;
        plane(m, gl, px, y + 1.30, pz, Math.max(0.32, Math.min(0.74, Math.hypot(x - xx, z - zz) / letters - 0.13)), 1.46, yaw, true);
        if ((k + i * 2 + j) % 5 <= 1) {
          const ax = px + nx * 0.10, az = pz + nz * 0.10;
          beam([STONE, 0xad885f, 0xd8ba98][(i + j) % 3], [ax - 0.12 * Math.cos(yaw), y + 0.54, az + 0.12 * Math.sin(yaw)],
            [ax + 0.25 * Math.cos(yaw), y + 2.12, az - 0.25 * Math.sin(yaw)], 0.058);
        }
      }
    }
  }
  for (const side of [-1, 1]) {
    const z = side > 0 ? 8.89 : -8.48;
    box(0xd4b88e, 0.25, 3.68, z, 8.18, 0.27, 0.5);
    box(0x465e65, 0.25, 2.02, z + side * 0.13, 6.43, 3.25, 0.10, 0, true);
    for (const x of [-2.94, -1.53, -0.15, 1.33, 2.72]) box(0xc6a779, x, 2.04, z + side * 0.23, 0.072, 3.24, 0.19);
  }
  // Street-level art is interpreted as a neutral abstract ribbon, while the
  // architects' recognizable planted wall and roof landscape remain prominent.
  for (const [x, z, side] of [[-6.65, -8.79, -1], [7.05, 8.73, 1]]) {
    box(0x4c6348, x, 9.49, z, 4.20, 7.5, 0.31);
    for (let col = 0; col < 9; col++) for (let row = 0; row < 11; row++) {
      if ((col * 13 + row * 31) % 17 < 3) continue;
      const g = [0x35654d, 0x589155, 0x447950, 0x698a46, 0x6e9c67][(row + col * 7) % 5];
      m.put(g, new THREE.OctahedronGeometry(1, 0).scale(0.29, 0.45, 0.17)
        .rotateZ((row + col) * 0.92).translate(x + (col - 4) * 0.44, 6.15 + row * 0.66, z + side * (0.22 + 0.03 * (col % 4))));
    }
  }
  sculptBand(m, 0, 0, outline.map(([x, z]) => [x * 0.81, z * 0.83]), 18.25, 0.29, 0xd5c5a9);
  const planter = [[-3.2, -2.0], [3.2, -2.0], [3.4, -0.8], [2.2, 0.77], [-2.37, 0.64]];
  sculptBand(m, -2.85, 3.35, planter, 18.51, 0.33, 0x72846a);
  sculptBand(m, 5.0, -0.8, planter, 18.51, 0.31, 0x768d65);
  for (const [x, z, y] of [[-5.38, 2.86, 20.22], [-0.67, 2.02, 19.96], [4.84, -1.79, 20.38]]) {
    m.cylinder(0x745b46, x, 19.35, z, 0.078, 0.12, 1.1, 7);
    green(m, 0x538457, x, y, z, 0.85, 1.14, 0.75);
    green(m, 0x3d744f, x - 0.43, y - 0.24, z + 0.21, 0.64, 0.82, 0.57);
  }
  return m.group();
}

export function createRosewoodDocksideExterior() {
  const m = partsFor('victoria-dockside-rosewood');
  const { box } = m;
  const bronze = 0x887561, limestone = 0xc4ad8c, blue = 0x365b71;
  box(0x817869, 0, 0.16, 0, 11.43, 0.32, 11.24);
  box(0xa68765, -0.07, 4.3, 0.25, 10.7, 8.3, 10.28);
  box(0xe3cdae, -0.11, 8.69, 0.18, 11.04, 0.50, 10.76);
  for (const side of [-1, 1]) for (let i = 0; i < 5; i++) {
    const u = (i - 2) * 2.05;
    box(0x567581, u, 3.55, side * 5.42, 1.71, 5.9, 0.15, 0, true);
    box(limestone, u + 0.75, 4.1, side * 5.49, 0.49, 7.66, 0.54);
    box(0x486a7e, side * 5.42, 3.55, u, 0.14, 5.80, 1.62, 0, true);
    box(limestone, side * 5.45, 4.1, u + 0.75, 0.53, 7.66, 0.47);
  }

  // Distinct vertical sections step backwards and around the tower. Each ledge
  // presents another side terrace as the viewpoint changes across the harbour.
  for (const [i, from, to, x, z, w, d] of [
    [0, 8.92, 24.5, 0.1, 0.05, 10.75, 10.5], [1, 24.5, 43.06, 0.18, -0.62, 10.55, 8.8],
    [2, 43.06, 59.86, -0.83, -0.22, 8.20, 8.36], [3, 59.86, 75.0, -0.56, 0.48, 7.82, 7.0],
    [4, 75.0, 84.85, 0.16, 0.67, 6.23, 6.47],
  ]) {
    const h = to - from;
    box(blue, x, (from + to) / 2, z, w, h, d);
    for (const side of [-1, 1]) {
      const f = side * Math.PI / 2;
      const wallZ = z + side * (d / 2 + 0.02), wallX = x + side * (w / 2 + 0.02);
      const rowTotal = Math.ceil(h / 2.16);
      for (let j = 0; j < rowTotal; j++) {
        const pitch = h / rowTotal;
        const y = from + (j + 0.53) * pitch;
        const gz = [0x4f798a, 0x3c5e75, 0x638893, 0x466988][(i * 3 + j + (side + 1)) % 4];
        const gx = [0x70949d, 0x527a8e, 0x4b7186, 0x3f647d][(i + j + side + 1) % 4];
        plane(m, gz, x, y, wallZ, w - 0.13, pitch * 0.88, side > 0 ? 0 : Math.PI, true);
        plane(m, gx, wallX, y, z, d - 0.13, pitch * 0.88, f, true);
        if ((j + i) % 4 === 0) box(0x788a8d, x, y - pitch * 0.49, z, w + 0.12, 0.13, d + 0.12);
      }
      for (let j = 0; j < 8; j++) {
        const c = j === 0 || j === 7 ? limestone : j === 3 || j === 5 ? 0xbda787 : bronze;
        box(c, x + (j - 3.5) * ((w - 0.27) / 7), (from + to) / 2, wallZ + side * 0.061, j % 3 ? 0.096 : 0.16, h, 0.18);
        box(c, wallX + side * 0.061, (from + to) / 2, z + (j - 3.5) * ((d - 0.27) / 7), 0.18, h, j % 3 ? 0.096 : 0.16);
      }
    }
    box(0xd8c1a0, x, to - 0.12, z, w + 0.22, 0.25, d + 0.24);
    if (i < 4) {
      const terraceZ = z + (i < 2 ? 1 : -1) * (d / 2 - 0.37);
      for (let k = 0; k < 4; k++) {
        const px = x + (k - 1.5) * (w / 5);
        box(0x8f816b, px, to + 0.11, terraceZ, w / 6.0, 0.20, 0.54);
        green(m, k % 2 ? 0x587b53 : 0x70846a, px, to + 0.44, terraceZ, 0.60, 0.37, 0.25);
      }
    }
  }
  box(0xb6a68a, 0.10, 85.1, 0.59, 6.02, 0.52, 6.2);
  return m.group();
}

export function createHarbourCityExterior() {
  const m = partsFor('tsim-sha-tsui-harbour-city');
  const { box, cylinder } = m;
  const white = 0xe5e3dc, gray = 0xbbc3c4, ribbon = 0x304b62;
  // Low quayside shopping precinct, not another glass skyscraper. Canton Road
  // sees the shop bands; the west faces are calmer and read from the cruise pier.
  box(0xaaa9a2, 0, 0.17, 0, 74.7, 0.34, 17.6);
  for (const [i, x, z, w, d, h] of [
    [0, -26.83, -0.39, 20.91, 14.15, 11.48],
    [1, -3.36, -0.43, 25.87, 14.05, 15.39],
    [2, 22.42, -0.14, 24.70, 14.78, 12.44],
  ]) {
    box(i === 1 ? 0xc3c9c5 : white, x, 0.27 + h / 2, z, w, h, d);
    box(0xb6bfc1, x, h + 0.28, z, w + 0.20, 0.40, d + 0.16);
    box(0xd0d3cd, x - w * 0.14, h + 0.88, z - d * 0.24, w * 0.41, 1.18, d * 0.30);
    for (const side of [-1, 1]) {
      const zz = z + side * d / 2;
      const yaw = side < 0 ? Math.PI : 0;
      for (let j = 0; j < 3 + (i === 1 ? 1 : 0); j++) {
        const y = 2.13 + j * 3.12;
        box(j === 0 ? 0xd5d9d4 : gray, x, y + 1.18, zz + 0.075 * side, w - 0.02, j === 0 ? 0.29 : 0.21, 0.21);
        plane(m, ribbon, x, y, zz + 0.012 * side, w - 0.24, 1.82, yaw);
        const count = Math.floor(w / 1.68);
        for (let k = 0; k < count; k++) {
          const pitch = w / count;
          const gl = [0x446c81, 0x638993, 0x76969a, 0x4d728c, 0x495c72][(j * 4 + k + i) % 5];
          plane(m, gl, x + (k + 0.5 - count / 2) * pitch, y, zz + 0.034 * side, pitch - 0.10, 1.55, yaw, true);
        }
      }
    }
  }
  // Stepped Ocean Terminal/Canton approach; the larger pier and cruise ship
  // remain separate existing scenery on the harbour side of the game.
  for (let i = 0; i < 8; i++) box(i % 2 ? white : 0xe6ded0, -26, 0.24 + i * 0.114, 8.51 - i * 0.45, 12.29, 0.45 + i * 0.22, 0.55);
  box(0x415d68, -26, 2.05, 6.85, 11.41, 3.39, 0.18, 0, true);
  for (const x of [-31.8, -29.52, -27.16, -24.84, -22.48, -20.15]) {
    box(0xe3ddd0, x, 2.36, 7.06, 0.23, 4.65, 0.48);
    box(0xd8dfda, x, 4.58, 7.37, 0.31, 0.22, 2.13);
  }
  sculptBand(m, -26, 7.35, [[-6.22, -0.65], [6.10, -0.65], [6.55, 0.24], [5.26, 1.25], [-5.18, 1.27], [-6.56, 0.21]], 4.61, 0.33, 0xf2e6d5);
  for (const x of [-14.4, 11.8, 25.4]) {
    cylinder(0x706d5a, x, 1.12, 8.2, 0.055, 0.11, 1.95, 7);
    green(m, 0x64866b, x, 2.38, 8.2, 0.78, 0.95, 0.60);
  }
  return m.group();
}

export function createFormerKowloonBritishSchoolExterior() {
  const m = partsFor('heritage-kowloon-british-school');
  const { box, cylinder } = m;
  // Red-brick Victorian building adapted for the climate: deep shaded
  // verandah, exceptionally tall pointed openings, and a pitched tile roof.
  box(0xaaa199, 0, 0.14, 0, 9.7, 0.28, 6.8);
  box(0xa25440, 0, 3.02, -0.49, 8.9, 5.63, 5.55);
  box(0xb3684f, 0, 2.34, 1.76, 8.9, 4.03, 1.34);
  roof(m, 0x766570, 0, -0.50, 9.23, 5.86, 5.87, 1.90);
  panel(m, 0x9a503b, [[-4.45, 0], [0, 1.82], [4.45, 0]], 0, 5.88, 2.32);
  panel(m, CREAM, [[-1.1, 0], [0, 1.38], [1.10, 0], [0.92, 0], [0, 1.19], [-0.92, 0]],
    0, 5.96, 2.35);
  stoneOpening(m, { x: 0, y: 5.9, z: 2.38, w: 0.68, leg: 0.43, rise: 0.39, pointed: true });
  for (const x of [-3.70, -1.87, 0, 1.87, 3.70]) {
    stoneOpening(m, { x, y: 0.69, z: 2.452, w: 1.24, leg: 1.56, rise: 0.75, pointed: true, edge: STONE, light: 0x4c5957 });
    box(STONE, x + 0.84, 1.8, 2.47, 0.14, 2.91, 0.16);
  }
  box(0xe0ceb2, 0, 3.38, 2.66, 9.12, 0.18, 1.44);
  box(0x66616a, 0, 3.59, 2.61, 9.16, 0.17, 1.43);
  for (const x of [-3.45, -1.15, 1.15, 3.45]) {
    stoneOpening(m, { x, y: 4.15, z: 2.32, w: 1.08, leg: 0.83, rise: 0.58, pointed: true, edge: 0xe6d5b7 });
  }
  for (const x of [-4.31, 4.31]) {
    box(0xe4d0ae, x, 3.63, -2.48, 0.53, 6.58, 0.51);
    box(BRICK, x, 6.71, -2.48, 0.66, 0.53, 0.64);
    cylinder(0x735449, x, 7.13, -2.48, 0.09, 0.20, 0.43, 5);
  }
  return m.group();
}

export function createLuiSengChunExterior() {
  const m = partsFor('mong-kok-lui-seng-chun');
  const { box, beam } = m;
  const stone = 0xd0c6ae, plaster = 0xb3b49e, slate = 0x566a60, glaze = 0x5e7779;
  // Three-storey verandahs curve round the front of a triangular ground-floor
  // shophouse. The two rear sides terminate against a compressed lot.
  const curve = [[-5.8, 0.45], [-5.22, 1.9], [-4.32, 3.05], [-2.93, 3.78], [-1.43, 4.1], [0, 4.20],
    [1.60, 4.04], [2.96, 3.57], [4.12, 2.76], [4.93, 1.72], [5.57, 0.43]];
  const plan = [...curve, [2.72, -4.35], [-3.26, -4.45]];
  m.cap(0x978d7c, plan.map(([x, z]) => [x * 1.05, z * 1.02]), 0, 0.27);
  m.cap(plaster, plan.map(([x, z]) => [x * 0.95, z * 0.97]), 0.27, 2.92);
  for (let i = 0; i < 3; i++) {
    const floor = 3.19 + i * 2.33;
    m.cap(stone, plan, floor, 0.22);
    m.cap(0xb4a68f, plan.map(([x, z]) => [x * 0.87, z * 0.87]), floor + 0.22, 2.11);
    m.cap(stone, plan, floor + 2.05, 0.16);
  }
  for (let i = 0; i < curve.length - 1; i++) {
    const [x, z] = curve[i], [xx, zz] = curve[i + 1];
    const yaw = Math.atan2(z - zz, xx - x);
    const w = Math.hypot(x - xx, z - zz);
    const normalX = Math.sin(yaw), normalZ = Math.cos(yaw);
    const px = x * 0.5 + xx * 0.5, pz = z * 0.5 + zz * 0.5;
    const clad = (c, dx, y, dep, wid, h, d = 0.05, glass = false) =>
      box(c, px + dx * Math.cos(yaw) + dep * normalX, y, pz - dx * Math.sin(yaw) + dep * normalZ, wid, h, d, yaw, glass);
    clad(stone, -w * 0.45, 1.64, 0.045, 0.23, 3.08, 0.25);
    clad(0x33534f, 0, 1.58, -0.075, w - 0.29, 2.40, 0.05, true);
    for (const [j,y] of [3.19, 5.52, 7.85].entries()) {
      clad([glaze, 0x78908b, 0x587678][(i + j) % 3], 0, y + 1.09, -0.33, w - 0.24, 1.72, 0.045, true);
      clad(stone, -w * 0.46, y + 1.12, 0.05, 0.18, 2.25, 0.17);
      clad(plaster, 0, y + 0.32, 0.045, w - 0.1, 0.14, 0.16);
      clad(stone, 0, y + 0.86, 0.065, w + 0.035, 0.105, 0.18);
      for (const k of [-1, 0, 1]) {
        clad(plaster, k * w * 0.22, y + 0.59, 0.075, 0.097, 0.48, 0.095);
      }
    }
    beam(0xc5b5a0, [x, 10.25, z], [xx, 10.25, zz], 0.20);
  }
  m.cap(plaster, plan, 10.11, 0.24);
  box(0xb9ab91, 0.10, 10.66, 3.99, 3.48, 0.72, 0.35);
  box(stone, 0.10, 11.09, 3.99, 3.76, 0.19, 0.41);
  box(slate, 0.10, 10.61, 4.185, 2.79, 0.38, 0.025);
  return m.group();
}

export function createYauMaTeiTheatreExterior() {
  const m = partsFor('yau-ma-tei-theatre');
  const { box } = m;
  const artDeco = 0xd9c8ab;
  box(0xaaa091, 0, 0.135, 0, 11.37, 0.27, 8.74);
  box(0xd4b99a, 0, 2.85, -0.24, 10.1, 5.32, 7.52);
  roof(m, 0x66545a, 0, -0.43, 10.33, 7.08, 5.53, 1.17);
  for (const [w, h, c] of [[9.9, 4.9, artDeco], [7.65, 5.35, 0xecdbb9], [5.38, 5.76, artDeco], [3.03, 6.09, 0xe8d6b7]]) {
    box(c, 0, h / 2 + 0.20, 3.67, w, h, 0.34);
  }
  // Entrant pillars and vertical Deco fins, above a deliberately closed frontage.
  for (const x of [-2.8, 2.8]) {
    box(0x9c5548, x, 1.99, 3.96, 0.62, 3.59, 0.75);
    box(CREAM, x, 3.83, 3.96, 0.75, 0.19, 0.84);
  }
  for (const x of [-4.48, -3.97, -0.18, 0.18, 3.97, 4.48]) box(0xf0debd, x, 4.04, 3.86, 0.088, 2.04, 0.11);
  box(0x80564c, 0, 3.48, 4.04, 6.59, 0.23, 0.64);
  for (const x of [-1.54, 0, 1.54]) {
    box(0x527171, x, 1.56, 3.86, 1.37, 2.44, 0.09, 0, true);
    box(STONE, x, 1.56, 3.925, 0.071, 2.50, 0.07);
  }
  for (const x of [-3.99, 3.99]) stoneOpening(m, { x, y: 1.03, z: 3.861,
    w: 1.01, leg: 1.01, rise: 0.40, edge: STONE, light: 0x9e7160 });
  return m.group();
}

export function createSignalHillExterior() {
  const m = partsFor('tsim-sha-tsui-signal-hill');
  const { box, cap, cylinder } = m;
  const red = 0xa05b46, gray = 0xd3c7b1, shadow = 0x8d8173;
  cap(0x91a17b, [[-4.65, -2.6], [-3, -4.1], [2.8, -4.1], [4.65, -2.5], [4.65, 2.5], [2.65, 4.1], [-3.07, 4.1], [-4.65, 2.46]], 0, 0.45);
  cap(0x7d8d70, [[-3.9, -2.15], [-2.4, -3.4], [2.4, -3.4], [3.89, -2.45], [3.85, 2.25], [2.05, 3.5], [-2.2, 3.5], [-3.92, 2.11]], 0.45, 0.37);
  box(gray, 0, 1.15, 0, 4.26, 0.68, 4.17);
  box(red, 0, 5.34, 0, 3.43, 8.67, 3.39);
  box(gray, 0, 9.73, 0, 3.96, 0.39, 3.95);
  box(red, 0, 10.61, 0, 3.0, 1.49, 2.92);
  box(gray, 0, 11.45, 0, 3.57, 0.30, 3.51);
  for (const x of [-1.52, 1.52]) for (const z of [-1.50, 1.50]) {
    for (let j = 0; j <= 8; j++) box(j % 2 ? gray : 0xbdb29f, x, 1.7 + j * 0.94, z, j % 2 ? 0.35 : 0.47, 0.92, j % 2 ? 0.46 : 0.34);
  }
  for (const y of [3.69, 6.57, 8.25]) box(gray, 0, y, 0, 3.55, 0.16, 3.54);
  for (const side of [-1, 1]) {
    const yaw = side === 1 ? 0 : Math.PI;
    for (const [y, w] of [[4.32, 0.93], [7.13, 1.03], [9.98, 0.88]]) {
      stoneOpening(m, { x: 0, y, z: side * (y < 8 ? 1.704 : 1.51), yaw,
        w, leg: 0.57, rise: 0.43, edge: gray, light: 0x536670 });
    }
  }
  stoneOpening(m, { x: 0, y: 1.47, z: 1.721, w: 1.13, leg: 0.98, rise: 0.42, edge: gray, light: 0x60534a });
  cylinder(shadow, 0, 11.83, 0, 0.61, 0.81, 0.43, 9);
  cylinder(0x686763, 0, 12.04, 0, 0.42, 0.6, 0.23, 9);
  const timeball = new THREE.SphereGeometry(0.29, 12, 8).translate(0, 13.30, 0);
  cylinder(0x615448, 0, 12.63, 0, 0.035, 0.047, 1.17, 8);
  m.put(0x8d593d, timeball);
  return m.group();
}

// x grows east; z grows south. These are positions in the existing compressed
// grid, not survey coordinates, building access routes or travel instructions.
export const ADDED_KOWLOON_ARCHITECTURE = Object.freeze([
  Object.freeze({
    create: createFormerKowloonBritishSchoolExterior, x: 16, z: -5.55, yaw: -Math.PI / 2, w: 7.5, d: 10.1,
    label: '前九龍英童學校', sub: 'FORMER KOWLOON BRITISH SCHOOL',
    color: '#ab6c55', bg: '#523931', signY: 3.87, signZ: 3.41, signWidth: 7.45,
  }),
  Object.freeze({
    create: createLuiSengChunExterior, x: -83, z: -230, yaw: 0, w: 12.3, d: 9.3,
    label: '雷生春 Lui Seng Chun', sub: '1931 SHOPHOUSE · 119 LAI CHI KOK RD',
    color: '#849f89', bg: '#374c42', signY: 2.27, signZ: 4.36, signWidth: 7.1,
  }),
  Object.freeze({
    create: createYauMaTeiTheatreExterior, x: -75.3, z: -161.5, yaw: Math.PI, w: 11.6, d: 9.0,
    label: '油麻地戲院 Yau Ma Tei Theatre', sub: '1930 CINEMA · CANTONESE OPERA',
    color: '#bd9070', bg: '#63463c', signY: 4.35, signZ: 3.93, signWidth: 6.75,
  }),
  Object.freeze({
    create: createSignalHillExterior, x: 46.1, z: 83, yaw: 0, w: 10.1, d: 9.2,
    label: '大包米訊號塔 Signal Hill', sub: 'TIME BALL FOR SHIPS’ CLOCKS',
    color: '#b78465', bg: '#4e4640', signY: 1.43, signZ: 4.25, signWidth: 5.75,
  }),
]);
