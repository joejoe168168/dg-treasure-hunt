import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { partsFor } from './hk-landmark-models.js';

const warmPlaster = 0xe4dcc8;
const charcoal = 0x2e3d3b;
const rust = 0x9b4333;

function elevation(points, depth) {
  const profile = new THREE.Shape();
  profile.moveTo(...points[0]);
  for (const p of points.slice(1)) profile.lineTo(...p);
  profile.closePath();
  return depth
    ? new THREE.ExtrudeGeometry(profile, { depth, steps: 1, bevelEnabled: false })
    : new THREE.ShapeGeometry(profile);
}

function archProfile(w, low, spring, parts = 10) {
  const r = w / 2;
  const crown = Array.from({ length: parts + 1 }, (_, i) => {
    const a = Math.PI * i / parts;
    return [r * Math.cos(a), spring + r * Math.sin(a)];
  });
  return [[-r, low], [r, low], ...crown];
}

function offset(sx, sz, yaw, x, z) {
  return [sx + x * Math.cos(yaw) + z * Math.sin(yaw), sz - x * Math.sin(yaw) + z * Math.cos(yaw)];
}

function cladBox(model, color, sx, sz, yaw, x, y, z, w, h, d, glass = false) {
  const [bx, bz] = offset(sx, sz, yaw, x, z);
  model.box(color, bx, y, bz, w, h, d, yaw, glass);
}

function panel(model, color, points, x, z, yaw = 0, depth = 0, glass = false) {
  model.put(color, elevation(points, depth).rotateY(yaw).translate(x, 0, z), glass);
}

function quad(model, tint, a, b, c, d) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...c, ...b, ...a, ...d, ...c], 3));
  geo.computeVertexNormals();
  model.put(tint, geo);
}

function pitchedRoof(model, x, z, w, d, baseY, ridgeY, colors, yaw = 0) {
  const slope = xPair => xPair.map(([u, y, v]) => {
    const [px, pz] = offset(x, z, yaw, u, v);
    return [px, y, pz];
  });
  const half = w / 2;
  const bands = Math.max(2, Math.ceil(d / 0.44));
  for (let i = 0; i < bands; i++) {
    const v0 = -d / 2 + i * d / bands, v1 = v0 + d / bands;
    const [a, b, c, d1, e, f] = slope([
      [-half, baseY, v0], [0, ridgeY, v0], [half, baseY, v0],
      [-half, baseY, v1], [0, ridgeY, v1], [half, baseY, v1],
    ]);
    quad(model, colors[i % colors.length], a, b, e, d1);
    quad(model, colors[(i + 1) % colors.length], b, c, f, e);
  }
  const [left, right] = slope([[0, ridgeY + 0.044, -d / 2], [0, ridgeY + 0.044, d / 2]]);
  model.beam(colors[0], left, right, 0.13);
}

function frontSash(model, sx, sz, yaw, u, y, z, width, height) {
  const b = (c, u, v, d, w, h, thick, glass = false) =>
    cladBox(model, c, sx, sz, yaw, u, v, d, w, h, thick, glass);
  b(0xd1cbb9, u, y, z + 0.017, width + 0.17, height + 0.18, 0.084);
  b(0x38535c, u, y, z + 0.069, width, height, 0.03, true);
  b(0x728382, u, y, z + 0.095, 0.058, height, 0.038);
  b(0x728382, u, y - 0.09, z + 0.095, width, 0.059, 0.038);
  b(0xe8dfc8, u, y - height / 2 - 0.03, z + 0.073, width + 0.2, 0.098, 0.18);
}

/** Public-facing Edwardian wings, muted navy plinth and projecting corner portico. */
export function createYauMaTeiPoliceExterior() {
  const model = partsFor('heritage-ymt-police');
  const { box, cap, cylinder, beam } = model;
  const ivory = 0xe4ded0, blue = 0x465963, deepBlue = 0x384850;
  for (const side of [-1, 1]) {
    const sx = side * 4.62, sz = -0.92, yaw = side * 0.16;
    const b = (c, x, y, z, w, h, d, glass = false) => cladBox(model, c, sx, sz, yaw, x, y, z, w, h, d, glass);
    b(ivory, 0, 4.38, 0, 8.45, 8.76, 5.74);
    b(blue, 0, 1.37, 0, 8.5, 2.73, 5.78);
    b(0x8c8b7d, 0, 0.26, 0, 8.53, 0.49, 5.82);
    for (const [y, w, depth, h, tint] of [
      [2.77, 8.6, 5.91, 0.19, deepBlue], [5.02, 8.62, 5.88, 0.21, 0xd2ccbd],
      [7.55, 8.68, 5.89, 0.16, 0xd5d1c3], [8.7, 8.72, 5.94, 0.24, deepBlue],
      [8.94, 8.6, 5.93, 0.2, 0xb3ae9f],
    ]) b(tint, 0, y, 0, w, h, depth);
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 1.89;
      for (const y of [3.82, 6.37]) frontSash(model, sx, sz, yaw, x, y, 2.883, 1.1, 1.43);
      const [ax, az] = offset(sx, sz, yaw, x, 2.887);
      panel(model, 0x798784, archProfile(1.34, 0.61, 1.57), ax, az, yaw, 0.025);
      const [ix, iz] = offset(sx, sz, yaw, x, 2.927);
      panel(model, charcoal, archProfile(1.14, 0.72, 1.53), ix, iz, yaw, 0, true);
      b(0x768080, x, 1.52, 2.952, 1.09, 0.056, 0.035);
      b(0x768080, x, 1.08, 2.953, 0.056, 0.77, 0.035);
      b(0xd5ccba, x, 0.63, 2.943, 1.42, 0.11, 0.14);
      if (i > 0) b(0xc8c1b3, x - 0.95, 5.53, 2.926, 0.13, 5.1, 0.11);
    }
    // Sashes on the outer returns also hold up as the player walks past.
    for (const v of [-1.7, 0, 1.7]) {
      const [wx, wz] = offset(sx, sz, yaw, side * 4.223, v);
      for (const y of [3.82, 6.37]) frontSash(model, wx, wz, yaw + side * Math.PI / 2, 0, y, 0, 0.95, 1.21);
    }
    b(0x9e7d69, 0, 9.17, 0.05, 7.89, 0.22, 5.3);
  }

  // A low bowed porch, not a cylindrical turret. Its grounded pilasters and
  // overhanging stone lip make the front door read at street level.
  const arc = Array.from({ length: 13 }, (_, i) => {
    const u = i / 6 - 1;
    return [u * 2.79, 3.08 + 1.92 * Math.sqrt(Math.max(0, 1 - u * u))];
  });
  const footprint = [...arc, [2.79, 1.78], [-2.79, 1.78]];
  cap(0xa49986, footprint, 0, 0.17);
  cap(ivory, footprint, 2.98, 0.265);
  cap(deepBlue, footprint, 3.245, 0.160);
  cap(0xd2cbbb, footprint.map(([x, z]) => [x * 0.97, z * 0.98]), 3.40, 0.129);
  box(0x465764, 0, 1.47, 3.29, 5.13, 2.78, 0.26);
  panel(model, 0xc7c1b3, archProfile(1.86, 0.21, 1.78), 0, 3.429, 0, 0.055);
  panel(model, 0x223339, archProfile(1.57, 0.22, 1.71), 0, 3.501, 0, 0, true);
  box(0x6e7770, 0, 1.21, 3.514, 0.083, 1.88, 0.03);
  box(0x6e7770, 0, 1.72, 3.516, 1.56, 0.075, 0.03);
  for (const x of [-2.52, -1.42, 1.42, 2.52]) {
    const z = 3.06 + 1.68 * Math.sqrt(1 - (x / 2.83) ** 2);
    box(deepBlue, x, 0.29, z, 0.53, 0.41, 0.53);
    cylinder(ivory, x, 1.65, z, 0.137, 0.195, 2.64, 10);
    box(ivory, x, 2.93, z, 0.49, 0.19, 0.49);
  }
  box(ivory, 0, 6.12, 1.76, 4.27, 5.71, 2.34);
  for (const y of [5.02, 7.56, 8.78]) box(y === 8.78 ? blue : 0xcbc7b6, 0, y, 1.94, 4.69, 0.2, 2.47);
  for (const x of [-1.14, 1.14]) for (const y of [4.13, 6.54]) frontSash(model, 0, 0, 0, x, y, 2.94, 1.02, 1.29);
  beam(0x6e7e80, [-2.58, 0.41, 3.0], [-1.92, 0.41, 3.8], 0.12);
  beam(0x6e7e80, [2.58, 0.41, 3.0], [1.92, 0.41, 3.8], 0.12);
  return model.group();
}

function awning(model, x, z, w, d, y, yaw, palette) {
  const strips = 11;
  for (let i = 0; i < strips; i++) {
    const u0 = -w / 2 + i * w / strips, u1 = -w / 2 + (i + 1) * w / strips;
    const [a, b, c, d1] = [[u0, y + 0.275, -d / 2], [u1, y + 0.275, -d / 2], [u1, y, d / 2], [u0, y, d / 2]]
      .map(([u, h, v]) => [...offset(x, z, yaw, u, v), h])
      .map(([bx, bz, h]) => [bx, h, bz]);
    quad(model, palette[i % palette.length], a, b, c, d1);
    quad(model, palette[i % palette.length], d1, c, b, a);
    cladBox(model, palette[i % palette.length], x, z, yaw, (u0 + u1) / 2, y - 0.03, d / 2, w / strips - 0.006, 0.17 + (i % 2) * 0.018, 0.028);
  }
}

function produceCrate(model, x, y, z, width, depth, palette, index) {
  const { box, put } = model;
  const timber = index % 2 ? 0x847257 : 0x88634a;
  box(timber, x, y, z, width, 0.16, depth);
  for (const s of [-1, 1]) {
    box(0x9b7d59, x, y + 0.14, z + s * (depth / 2 - 0.035), width, 0.14, 0.07);
    box(0x93785b, x + s * (width / 2 - 0.041), y + 0.16, z, 0.082, 0.18, depth);
  }
  for (let n = 0; n < 6; n++) {
    const cx = x + (n % 3 - 1) * width * 0.27;
    const cz = z + (Math.floor(n / 3) - 0.5) * depth * 0.4;
    put(palette[(n + index) % palette.length],
      new THREE.IcosahedronGeometry(0.13 + (n % 2) * 0.03, 0).translate(cx, y + 0.21, cz));
  }
}

/** Individual curved and stepped gables and fruit-market loading bays. */
export function createFruitMarketExterior() {
  const model = partsFor('heritage-ymt-fruit-market');
  const { box, cylinder } = model;
  const gables = [
    [[-2.35, 3.16], [2.35, 3.16], [2.35, 4.51], [1.78, 4.53], [1.47, 5.03], [0.92, 5.22], [0.66, 5.63], [-0.66, 5.63], [-0.92, 5.22], [-1.47, 5.03], [-1.78, 4.53], [-2.35, 4.51]],
    [[-2.35, 3.16], [2.35, 3.16], [2.35, 4.41], [1.71, 4.41], [1.69, 5.01], [1.16, 5.02], [1.10, 5.63], [0.5, 5.65], [0.48, 6.14], [-0.48, 6.14], [-0.5, 5.65], [-1.10, 5.63], [-1.16, 5.02], [-1.69, 5.01], [-1.71, 4.41], [-2.35, 4.41]],
    [[-2.35, 3.16], [2.35, 3.16], [2.35, 4.40], [1.62, 4.48], [1.37, 4.94], [0.92, 5.27], [0.48, 5.47], [0, 5.52], [-0.48, 5.47], [-0.92, 5.27], [-1.37, 4.94], [-1.62, 4.48], [-2.35, 4.40]],
  ];
  const plasters = [0xc6bd9e, 0xbbb7a0, 0xd5c8a5, 0xc6beb0];
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 4.78;
    const plaster = plasters[i];
    box(0x696252, x, 0.14, -0.24, 4.75, 0.32, 12.25);
    box(plaster, x, 2.29, -1.02, 4.74, 4.3, 10.92);
    box(0x423b33, x, 1.53, 4.46, 3.95, 2.68, 0.12);
    box(0x605d50, x, 1.83, 4.65, 3.76, 2.0, 0.15);
    box(0x343c31, x + 0.56, 1.34, 4.75, 2.56, 1.0, 0.05);
    box(warmPlaster, x, 3.18, 4.58, 4.72, 0.19, 0.36);
    const gable = gables[i % gables.length];
    panel(model, 0xe2d7b6, gable, x, 4.38, 0, 0.28);
    panel(model, plaster, gable.map(([u, v]) => [u * 0.9, 3.48 + (v - 3.48) * 0.9]), x, 4.674);
    panel(model, 0xe8d8b0, archProfile(1.48, 3.81, 4.31, 9), x, 4.685, 0, 0.04);
    panel(model, 0x6f7561, archProfile(1.23, 3.89, 4.28, 9), x, 4.733, 0, 0, true);
    for (const u of [-2.33, 2.33]) box(warmPlaster, x + u, 1.49, 4.55, 0.28, 2.91, 0.28);
    pitchedRoof(model, x, -0.66, 4.79, 9.96, 4.24, 5.44 + (i % 2) * 0.24, [0x746859, 0x83584b, 0x88725e]);
    awning(model, x, 5.34, 4.28, 1.86, 2.68, 0,
      [0x4d6958, 0x5c7c68, 0xd4ba91, 0x6d8064].map((t, j) => i === 2 && j === 1 ? 0x93825e : t));
    for (const u of [-1.94, 1.94]) box(0x626559, x + u, 1.50, 5.98, 0.067, 2.49, 0.067);
    for (const u of [-1.22, 0, 1.22]) {
      const level = u === 0 ? 0.65 : 0.29;
      box(0x9d7b55, x + u, 0.30, 5.63, 1.0, 0.32, 0.76);
      produceCrate(model, x + u, level, 5.70, 0.96, 0.77,
        [[0xeab044, 0xdf7d34], [0xb6c353, 0x76a04c], [0xc84942, 0xd77b40], [0xf2c968, 0x817651]][i], i);
    }
    for (const u of [-1.68, 1.68]) cylinder(0xa9a795, x + u, 2.35, 4.83, 0.044, 0.057, 0.29, 6);
  }

  return model.group();
}

/** Exterior of the former pumping-station engineer's office, on its own lot. */
export function createYauMaTeiRedBrickExterior() {
  const model = partsFor('heritage-ymt-red-brick');
  const { box, cylinder } = model;
  const rz = 0, frontage = 3.49;
  box(0x9b4e3e, 0, 2.91, rz, 7.88, 5.79, 6.98);
  box(0xb4a99a, 0, 0.19, rz, 8.12, 0.36, 7.08);
  const brick = [0xab543f, 0xaf5c45, 0xa14c3c, 0xb56a50, 0x984638];
  for (let row = 0; row < 23; row++) {
    for (let i = 0; i < 17; i++) {
      const x = -3.75 + (i + (row % 2) * 0.5) * 0.453;
      model.put(brick[(i * 3 + row * 5) % brick.length],
        new THREE.PlaneGeometry(0.438, 0.213).translate(x, 0.43 + row * 0.222, frontage + 0.013));
    }
  }
  // Put fair-face masonry on the exposed returns as well as the frontage.
  for (const side of [-1, 1]) {
    const yaw = side * Math.PI / 2;
    for (let row = 0; row < 13; row++) {
      for (let i = 0; i < 11; i++) {
        const u = (i - 5) * 0.598 + (row % 2 ? 0.15 : -0.15);
        const [x, z] = offset(side * 3.944, rz, yaw, u, 0.009);
        model.put(brick[(i * 2 + row * 3 + (side > 0 ? 1 : 2)) % brick.length],
          new THREE.PlaneGeometry(0.58, 0.398).rotateY(yaw).translate(x, 0.44 + row * 0.418, z));
      }
    }
    for (const u of [-1.48, 1.48]) {
      frontSash(model, side * 3.944, rz, yaw, u, 4.24, 0, 0.94, 1.26);
      frontSash(model, side * 3.944, rz, yaw, u, 1.62, 0, 0.94, 0.94);
    }
  }
  for (const t of [0, 1]) {
    const z = rz + (t ? -3.54 : 3.52);
    const yaw = t ? Math.PI : 0;
    panel(model, warmPlaster, [[-4.04, 5.68], [4.04, 5.68], [0, 7.73]], 0, z, yaw, 0.047);
    panel(model, rust, [[-3.78, 5.69], [3.78, 5.69], [0, 7.49]], 0, z + (t ? -0.06 : 0.06), yaw, 0.048);
  }
  pitchedRoof(model, 0, rz, 8.14, 7.26, 5.76, 7.72, [0x61473c, 0x694c43, 0x80594c]);
  for (const x of [-2.33, 0, 2.33]) {
    panel(model, 0xd1b28c, archProfile(1.52, 0.43, 1.92), x, frontage + 0.027, 0, 0.08);
    panel(model, 0x57433d, archProfile(1.25, 0.49, 1.87), x, frontage + 0.114, 0, 0, true);
    frontSash(model, 0, 0, 0, x, 4.26, frontage + 0.025, 1.08, 1.31);
  }
  for (const x of [-3.58, 3.58]) {
    cylinder(0x484343, x, 3.04, frontage + 0.075, 0.049, 0.049, 5.37, 7);
    box(0x4e4941, x, 5.54, frontage + 0.11, 0.24, 0.27, 0.20);
  }
  return model.group();
}

/** Red brick shaft, granite quoins and a domed octagonal belfry on the old KCR tower. */
export function createHeritageClockTower() {
  const model = partsFor('heritage-tst-clock-tower');
  const { put, box, cylinder, cap, beam } = model;
  const pale = 0xd6caba, lime = 0xe4dfce, sandstone = 0xbfb4a0, dark = 0x393935;
  box(sandstone, 0, 0.16, 0, 6.3, 0.34, 6.3);
  box(pale, 0, 0.63, 0, 5.83, 0.72, 5.83);
  box(0xb1a798, 0, 1.21, 0, 5.43, 0.51, 5.43);
  box(0xb5a99a, 0, 2.63, 0, 4.81, 2.39, 4.81);
  box(lime, 0, 3.94, 0, 5.10, 0.33, 5.10);
  box(0x754336, 0, 14.54, 0, 4.43, 21.16, 4.43);
  box(0x964f3b, 0, 24.96, 0, 4.66, 1.92, 4.66);
  const burnt = [0x9b4d3a, 0x994f3d, 0xa95d45, 0x92503d, 0xaa5b45, 0x98503a];
  // Thin brick faces, not separate boxes for every brick.
  for (let wall = 0; wall < 4; wall++) {
    const yaw = wall * Math.PI / 2;
    const [fx, fz] = offset(0, 0, yaw, 0, 2.230);
    for (let row = 0; row < 60; row++) {
      const shift = row % 2 ? 0.267 : 0;
      for (let i = -1; i < 8; i++) {
        const lo = Math.max(-2.2, -2.2 + i * 0.55 + shift);
        const hi = Math.min(2.2, -2.2 + (i + 1) * 0.55 + shift - 0.021);
        if (hi - lo < 0.10) continue;
        put(burnt[(row * 11 + i * 3 + wall + 24) % burnt.length],
          new THREE.PlaneGeometry(hi - lo, 0.331).translate((lo + hi) / 2, 4.198 + row * 0.344, 0)
            .rotateY(yaw).translate(fx, 0, fz));
      }
    }
    const local = (u, v, dz) => {
      const [x, z] = offset(0, 0, yaw, u, dz);
      return [x, v, z];
    };
    for (const y of [8.02, 12.15, 16.70]) {
      cladBox(model, pale, 0, 0, yaw, 0, y, 2.258, 0.94, 1.46, 0.102);
      cladBox(model, dark, 0, 0, yaw, 0, y, 2.323, 0.67, 1.21, 0.04, true);
      cladBox(model, 0x698086, 0, 0, yaw, 0, y, 2.359, 0.045, 1.16, 0.024);
      const [x, z] = offset(0, 0, yaw, 0, 2.32);
      panel(model, lime, [[-0.56, y + 0.72], [0.56, y + 0.72], [0, y + 1.06]], x, z, yaw, 0.092);
      cladBox(model, lime, 0, 0, yaw, 0, y - 0.76, 2.305, 1.07, 0.10, 0.20);
    }
    const [dx, dz] = offset(0, 0, yaw, 0, 2.32);
    put(0xd8cbb3, new THREE.CircleGeometry(1.44, 32).rotateY(yaw).translate(dx, 21.23, dz));
    const [cx, cz] = offset(0, 0, yaw, 0, 2.338);
    put(0x333a37, new THREE.CircleGeometry(1.28, 32).rotateY(yaw).translate(cx, 21.23, cz), true);
    const romans = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6, u = Math.sin(a) * 1.034, v = 21.23 + Math.cos(a) * 1.034;
      const letters = romans[i];
      for (let j = 0; j < letters.length; j++) {
        const x = u + (j - (letters.length - 1) / 2) * 0.076;
        const stroke = (x0, y0, x1, y1) => {
          const length = Math.hypot(x1 - x0, y1 - y0);
          const u0 = -(y1 - y0) / length * 0.009, v0 = (x1 - x0) / length * 0.009;
          const [px, pz] = offset(0, 0, yaw, 0, 2.355);
          panel(model, 0xf2dbc1, [
            [x + x0 + u0, v + y0 + v0], [x + x0 - u0, v + y0 - v0],
            [x + x1 - u0, v + y1 - v0], [x + x1 + u0, v + y1 + v0],
          ], px, pz, yaw);
        };
        if (letters[j] === 'I') stroke(0, -0.07, 0, 0.07);
        else if (letters[j] === 'V') {
          stroke(-0.028, 0.07, 0, -0.07);
          stroke(0, -0.07, 0.028, 0.07);
        } else {
          stroke(-0.027, -0.07, 0.027, 0.07);
          stroke(-0.027, 0.07, 0.027, -0.07);
        }
      }
    }
    beam(0xe1b16b, local(0, 21.23, 2.37), local(-0.49, 21.60, 2.37), 0.067, 0.032);
    beam(0xe1b16b, local(0, 21.23, 2.378), local(0.67, 21.73, 2.378), 0.047, 0.031);
    const [qx, qz] = offset(0, 0, yaw, 0, 2.341);
    panel(model, pale, [[0, 24.56], [0.51, 25.09], [0, 25.62], [-0.51, 25.09]], qx, qz, yaw);
    const [ix, iz] = offset(0, 0, yaw, 0, 2.351);
    panel(model, dark, [[0, 24.66], [0.42, 25.09], [0, 25.52], [-0.42, 25.09]], ix, iz, yaw);
  }
  for (const x of [-2.20, 2.20]) for (const z of [-2.20, 2.20]) {
    for (let i = 0; i < 12; i++) {
      const wider = i % 2 ? 0.55 : 0.39;
      box(i % 3 ? pale : sandstone, x, 4.33 + 1.784 * i, z, wider, 0.48, wider);
    }
  }
  for (const [y, w, h, tint] of [[19.23, 4.69, 0.25, pale], [23.31, 4.93, 0.27, sandstone], [23.58, 4.96, 0.18, lime], [26.01, 5.08, 0.36, pale], [26.32, 4.88, 0.19, lime]]) {
    box(tint, 0, y, 0, w, h, w);
  }
  const octagon = radius => Array.from({ length: 8 }, (_, i) => {
    const a = (i + 0.5) * Math.PI / 4;
    return [radius * Math.sin(a), radius * Math.cos(a)];
  });
  cap(0xa95f4a, octagon(1.88), 26.375, 4.60);
  cap(lime, octagon(2.01), 27.12, 0.24);
  cap(lime, octagon(2.0), 30.91, 0.29);
  for (const [i, [x, z]] of octagon(1.77).entries()) {
    const yaw = (i + 0.5) * Math.PI / 4;
    cylinder(lime, x, 29.15, z, 0.14, 0.26, 3.33, 8);
    const [wx, wz] = offset(0, 0, yaw, 0, 1.81);
    panel(model, 0x4c4840, archProfile(0.53, 28.12, 29.77), wx, wz, yaw, 0, true);
  }
  put(0xe3dcca, new THREE.SphereGeometry(1.87, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2)
    .scale(1, 1.22, 1).translate(0, 31.2, 0));
  cylinder(sandstone, 0, 33.58, 0, 0.23, 0.37, 0.64);
  cylinder(0x515a56, 0, 35.46, 0, 0.043, 0.079, 3.2, 7);
  for (const x of [-0.38, 0.38]) for (const z of [-0.38, 0.38]) beam(0x626659, [x, 33.22, z], [0, 35.45, 0], 0.048);
  return model.group();
}


// The existing pitch coordinates are shared with the collision setup. Canopies
// are cosmetic and the aisle stays clear; there is no vendor game-state change.
export const MARKET_PITCHES = Object.freeze({
  temple: Object.freeze(Array.from({ length: 10 }, (_, i) => Object.freeze({
    x: i % 2 === 0 ? -33.2 : -22.8, z: -104 + i * 6, w: 3.4, d: 2.4,
  }))),
  ladies: Object.freeze(Array.from({ length: 8 }, (_, i) => Object.freeze({
    x: 26 + (i % 2 === 0 ? -4.2 : 4.2), z: -205 + (i >> 1) * 6.2, w: 2.5, d: 4.2,
  }))),
});

function templeEaves(model, halfWidth, halfDepth, y, ridge, palette) {
  const drape = (z, x) => y + ridge * (1 - Math.pow(Math.abs(z) / halfDepth, 0.82))
    + Math.pow(Math.abs(x) / halfWidth, 5) * (0.12 + (1 - Math.abs(z) / halfDepth) * 0.06);
  const steps = 22;
  for (let i = 0; i < steps; i++) {
    const x1 = (i / steps * 2 - 1) * halfWidth, x2 = ((i + 1) / steps * 2 - 1) * halfWidth;
    for (let j = 0; j < 4; j++) {
      const z1 = (j / 2 - 1) * halfDepth, z2 = ((j + 1) / 2 - 1) * halfDepth;
      quad(model, palette[(i + j) % palette.length],
        [x1, drape(z1, x1), z1], [x2, drape(z1, x2), z1],
        [x2, drape(z2, x2), z2], [x1, drape(z2, x1), z2]);
    }
    for (const side of [-1, 1]) {
      const z = side * halfDepth;
      model.beam(0x325e53, [x1, drape(z, x1), z], [x2, drape(z, x2), z], 0.1);
    }
  }
  model.beam(0x4c7b68, [-halfWidth, drape(0, halfWidth), 0], [halfWidth, drape(0, halfWidth), 0], 0.13);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const hx = sx * halfWidth, hz = sz * halfDepth;
    model.beam(0x619179, [hx * 0.91, drape(hz, hx) - 0.02, hz], [hx, drape(hz, hx) + 0.23, hz], 0.11);
  }
}

/** Red columns, blue-green trim and overlapping ceramic eaves at Temple Street. */
export function createTempleStreetGate() {
  const model = partsFor('heritage-temple-gateway');
  const { cylinder, box, beam } = model;
  const red = 0x9f392f, redShade = 0x733d32, granite = 0x9f9684;
  for (const s of [-1, 1]) {
    const x = s * 4.5;
    box(granite, x, 0.25, 0, 1.14, 0.51, 1.16);
    cylinder(0xb9aa8d, x, 0.53, 0, 0.49, 0.55, 0.19, 10);
    cylinder(red, x, 2.96, 0, 0.34, 0.41, 4.68, 11);
    cylinder(redShade, x, 0.79, 0, 0.42, 0.43, 0.23, 11);
    cylinder(0xa4694a, x, 5.28, 0, 0.43, 0.39, 0.34, 11);
    box(0x579188, x, 5.49, 0, 0.98, 0.19, 0.94);
    box(0xdaab65, x, 5.61, 0, 1.14, 0.123, 1.04);
  }
  box(0x9a3b34, 0, 5.43, 0, 10.16, 0.30, 1.05);
  box(0x263e42, 0, 5.68, 0, 10.52, 0.31, 1.29);
  box(0xcc9a60, 0, 5.55, 0, 10.46, 0.076, 1.325);
  box(0xa66c48, 0, 5.83, 0, 10.61, 0.123, 1.31);
  // Little dougong-style brackets support the larger projecting eaves.
  for (const x of [-4.18, -3.32, -2.46, -1.60, -0.74, 0.12, 0.98, 1.84, 2.70, 3.56, 4.42]) {
    box(0x44746f, x, 6.00, 0, 0.20, 0.51, 1.64);
    box(0x907753, x, 6.16, 0, 0.36, 0.094, 1.80);
  }
  templeEaves(model, 5.58, 1.67, 6.25, 0.78, [0x2e665d, 0x387466, 0x2d645c]);
  box(0xa14637, 0, 6.98, 0, 5.57, 0.53, 0.94);
  box(0x8d6650, 0, 6.67, 0, 5.72, 0.12, 1.06);
  templeEaves(model, 3.29, 1.18, 7.19, 0.79, [0x357569, 0x437f6e, 0x2b5e58]);
  for (const s of [-1, 1]) {
    beam(0x517761, [s * 2.92, 7.94, 0], [s * 3.21, 8.15, 0], 0.117);
    box(0x91553c, s * 2.73, 7.12, 0, 0.21, 0.3, 0.98);
  }
  return model.group();
}

function marketLightBatch(name) {
  const pieces = [];
  const add = (geometry, shade) => {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (geometry !== g) geometry.dispose();
    g.deleteAttribute('uv');
    const rgb = new THREE.Color(shade);
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let at = 0; at < colors.length; at += 3) rgb.toArray(colors, at);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    pieces.push(g);
  };
  return {
    add,
    finish() {
      const geometry = mergeGeometries(pieces, false);
      for (const part of pieces) part.dispose();
      const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true }));
      mesh.name = name;
      return mesh;
    },
  };
}

const CANVAS = [
  [0x376c5e, 0xb0b68b, 0x437464, 0xc2bea1],
  [0x8d4a3b, 0xc1a27a, 0x9e5140, 0xd7bd95],
  [0x34586d, 0x45697a, 0x6b8890, 0xbdbdab],
  [0xa87c45, 0xa87849, 0xdfc28f, 0xb18753],
];

function clothingRack(model, x, z, yaw, width, i) {
  const textile = [
    [0x607d83, 0xbb634d, 0xd1b383, 0xa5adb6],
    [0xbda277, 0x6b8095, 0x466966, 0xb26c62],
    [0x879966, 0xc9b486, 0x8d777a, 0x527c83],
  ];
  const b = (c, u, v, d, w, h, thick) => cladBox(model, c, x, z, yaw, u, v, d, w, h, thick);
  b(0x656b60, 0, 2.27, -0.15, width - 0.30, 0.046, 0.042);
  for (let n = 0; n < 5; n++) {
    const u = (n - 2) * (width - 0.45) / 5, length = 0.44 + ((i + n) % 3) * 0.079;
    const [tx, tz] = offset(x, z, yaw, u, -0.13 + (n % 2) * 0.047);
    const shirt = [[-0.07, 2.13], [-0.19, 2.077], [-0.223, 1.97], [-0.123, 1.917], [-0.109, 2.00],
      [-0.102, 2.12 - length], [0.102, 2.12 - length], [0.109, 2.00], [0.123, 1.917], [0.223, 1.97],
      [0.19, 2.077], [0.07, 2.13], [0.03, 2.095], [-0.03, 2.095]];
    panel(model, textile[i % textile.length][n % 4], shirt, tx, tz, yaw, 0.024);
    b(0xb9ae94, u, 2.204, -0.136, 0.031, 0.14, 0.027);
    if ((i + n) % 3 === 0) b(0xe2d6b8, u, 1.86, -0.093, 0.18, 0.076, 0.013);
  }
  b(0x786650, 0, 0.91, 0.304, width - 0.35, 0.131, 0.70);
  b(0x795848, 0, 0.67, 0.309, width - 0.31, 0.42, 0.64);
  for (let n = 0; n < 5; n++) {
    const u = (n - 2) * (width - 0.51) / 5;
    for (let j = 0; j < 2 + n % 2; j++) b(
      textile[(i + 1) % textile.length][(n + j) % 4], u, 1.022 + j * 0.056, 0.365, 0.43, 0.046, 0.45);
  }
}

function nightFoodCounter(model, x, z, yaw, width, i) {
  const b = (c, u, v, d, w, h, thick) => cladBox(model, c, x, z, yaw, u, v, d, w, h, thick);
  b(0x6d4f3b, 0, 0.60, 0.704, width - 0.31, 0.852, 0.75);
  b(0xb8a28b, 0, 1.047, 0.715, width - 0.18, 0.13, 0.82);
  b(i % 2 ? 0xb08354 : 0x62816a, 0, 0.63, 1.087, width - 0.47, 0.58, 0.036);
  for (const u of [-0.51, 0, 0.51]) {
    const [tx, tz] = offset(x, z, yaw, u, 0.72);
    model.cylinder(0x69544b, tx, 1.155, tz, 0.258, 0.174, 0.16, 6);
    model.cylinder(i % 2 ? 0xc99963 : 0xc0a783, tx, 1.263, tz, 0.052, 0.22, 0.09, 6);
  }
  const [bx, bz] = offset(x, z, yaw, 0.68, -0.24);
  model.cylinder(0x7e8a87, bx, 1.22, bz, 0.17, 0.16, 0.31, 8);
  b(0xc09566, 0, 2.11, -0.81, width - 0.31, 0.31, 0.1);
}

function lanternLines(model, lights) {
  const { beam, cylinder } = model;
  for (const [i, z] of [-48, -58, -68, -82, -100].entries()) {
    for (let n = 0; n < 10; n++) {
      const x1 = -5.23 + n * 1.046, x2 = x1 + 1.046;
      const y = x => 5.16 + 0.45 * (x / 5.23) ** 2;
      beam(0x4b4140, [x1, y(x1), z], [x2, y(x2), z], 0.029);
      if (n === 0 || n === 9 || n % 2 === i % 2) continue;
      const cx = (x1 + x2) / 2, yy = y(cx) - 0.31;
      beam(0x554946, [cx, y(cx), z], [cx, yy + 0.2, z], 0.035);
      lights.add(new THREE.SphereGeometry(0.22, 7, 5).scale(1, 0.79, 1).translate(cx, yy, z),
        [0xdf5941, 0xd36e3f, 0xb3473d][(i + n) % 3]);
      cylinder(0xc99a62, cx, yy - 0.19, z, 0.076, 0.055, 0.045, 6);
      beam(0xb87f4c, [cx, yy - 0.20, z], [cx, yy - 0.35, z], 0.026);
    }
  }
}

/** Folded street canopies, real shop display types and batched practical lighting. */
export function createStreetMarket(kind) {
  const temple = kind === 'temple';
  const model = partsFor(temple ? 'heritage-temple-stalls' : 'heritage-ladies-market');
  const lights = marketLightBatch(temple ? 'temple-market-lights' : 'tung-choi-market-lights');
  const centerX = temple ? -28 : 26;
  for (const [i, pitch] of MARKET_PITCHES[kind].entries()) {
    const x = pitch.x - centerX, z = pitch.z;
    const yaw = x < 0 ? Math.PI / 2 : -Math.PI / 2;
    const width = temple ? 2.39 : 4.08;
    const depth = temple ? 3.32 : 2.45;
    const high = temple ? 2.48 + (i % 2) * 0.11 : 2.62 + (i % 3) * 0.11;
    const b = (c, u, v, d, w, h, thick) => cladBox(model, c, x, z, yaw, u, v, d, w, h, thick);
    awning(model, x, z, width, depth, high, yaw, CANVAS[(i + (temple ? 0 : 1)) % CANVAS.length]);
    for (const u of [-width / 2 + 0.13, width / 2 - 0.13]) {
      for (const v of [-depth / 2 + 0.1, depth / 2 - 0.1]) {
        b(0x64675a, u, (high - 0.13) / 2, v, 0.063, high - 0.08, 0.067);
      }
    }
    b(0x5c5c4b, 0, high - 0.071, depth / 2 - 0.07, width - 0.24, 0.056, 0.056);
    b(0x4c5c4d, 0, 1.25, -depth / 2 + 0.15, width - 0.28, temple ? 1.71 : 1.98, 0.052);
    if (temple) nightFoodCounter(model, x, z, yaw, width, i);
    else clothingRack(model, x, z, yaw, width, i);
    for (const u of [-width / 4, width / 4]) {
      const [px, pz] = offset(x, z, yaw, u, 0.66);
      lights.add(new THREE.OctahedronGeometry(0.077).translate(px, high - 0.19, pz),
        i % 2 ? 0xe9bc79 : 0xf5d99a);
    }
  }
  if (temple) lanternLines(model, lights);
  const group = model.group();
  group.position.x = centerX;
  group.add(lights.finish());
  return group;
}
