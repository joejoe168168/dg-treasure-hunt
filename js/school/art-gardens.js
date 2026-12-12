import {
  aqua, bench, brass, butterfly, coral, cream, flowers, gold, letters,
  platform, schoolWing, sides, teal, tree, white, wood,
} from './art-props.js';

function playFort({ box, drum, rod, shadow, block, contact, puff }) {
  const x = -4.5, z = -1.95;
  block(x, z, 2.72, 2.24);
  block(x, 0.95, 1.49, 3.7);
  block(-6.51, -1.89, 1.52, 1.1);
  shadow(0xdc6937, x, z + 0.1, 2.35, 1.6);
  shadow(0xde683b, x, 1, 0.9, 2.0);
  contact(x, z, 2.51, 1.68, 0.029, 0.39);
  contact(x + 0.12, 1.23, 1.22, 1.93);
  contact(-6.79, -1.75, 1.09, 0.76);
  for (const side of sides) for (const end of sides) {
    const px = x + side * 1.22, pz = z + end * 0.96;
    drum(teal, px, 1.78, pz, 0.097, 3.56);
    drum(0x3ba7d2, px, 0.54, pz, 0.155, 1.08);
    drum(gold, px, 2.7, pz, 0.14, 0.24);
  }
  box(0x1b618e, x, 1.49, z, 2.8, 0.27, 2.26);
  box(aqua, x, 1.66, z, 2.77, 0.09, 2.18);
  for (let i = 0; i < 6; i++) {
    box(i % 2 ? 0x149dba : 0x277abc, x + 1.2, 2.14, z - 0.84 + i * 0.34, 0.1, 0.99, 0.17);
  }
  box(gold, x + 1.2, 2.66, z, 0.19, 0.12, 2.1);
  // Square tent roof, contrasting eaves and a tiny pennant.
  drum(0xffc43d, x, 3.45, z, 2.41, 0.22, 0.96, 4, 2.15, Math.PI / 4);
  drum(0xe5353e, x, 4.321, z, 2.31, 1.54, 0.056, 4, 2.04, Math.PI / 4);
  rod(white, x, 5.04, z, x, 5.86, z, 0.038);
  box(gold, x + 0.3, 5.65, z, 0.61, 0.35, 0.05);
  for (const s of sides) {
    rod(0xfb7554, x, 5.12, z, x + s * 1.63, 3.59, z + 1.44, 0.05);
    box(0x3ca3ce, x + s, 2.15, z + 0.93, 0.5, 0.94, 0.13);
    box(gold, x + s, 2.66, z + 0.93, 0.55, 0.12, 0.2);
    puff(white, x + s, 2.18, z + 1.04, 0.145, 0.145, 0.059);
  }
  box(0x12658c, x, 2.44, z - 0.91, 2.4, 1.6, 0.16);
  for (const i of [-1, 0, 1]) box(gold, x + i * 0.55, 2.39, z - 0.79, 0.28, 0.79, 0.12);
  // Flame-red chute with its rails, ankle-high runout and climbing ladder.
  box(0xf43f42, x, 0.955, 0.51, 1.38, 0.12, 3.21, 0.434);
  box(0xfe5845, x, 0.24, 2.35, 1.38, 0.11, 0.85, 0.072);
  for (const s of sides) {
    box(0xa9233e, x + s * 0.665, 1.08, 0.57, 0.115, 0.29, 3.24, 0.434);
    box(coral, x + s * 0.665, 0.34, 2.35, 0.115, 0.24, 0.84, 0.072);
    rod(gold, -7.26, 0.08, z + s * 0.49, -5.75, 1.84, z + s * 0.49, 0.079);
  }
  for (let i = 0; i < 5; i++) box(0x2c91c8, -7.14 + i * 0.29, 0.23 + i * 0.316, z, 0.32, 0.115, 1);
}

function ropePyramid({ rod, puff, shadow, block, contact }) {
  const x = 4.24, z = -1.7;
  block(x, z, 3.92, 3.45);
  shadow(0xe9753a, x + 0.1, z + 0.07, 2.47, 1.99);
  rod(0x617e85, x, 0, z, x, 3.75, z, 0.09);
  puff(gold, x, 3.87, z, 0.2, 0.21, 0.2);
  const corners = [[-1.85, -1.61], [1.85, -1.61], [1.85, 1.61], [-1.85, 1.61]];
  corners.forEach(([u, v], i) => {
    const [a, b] = corners[(i + 1) % 4];
    contact(x + u, z + v, 0.42, 0.32, 0.033, 0.57);
    rod(0xc5e2de, x + u, 0, z + v, x + u, 1.11, z + v, 0.12);
    puff(teal, x + u, 1.14, z + v, 0.15, 0.14, 0.15);
    for (let j = 0; j < 5; j++) {
      const t = j / 5;
      rod(j ? 0x117384 : 0x135468, x, 3.78, z, x + u * (1 - t) + a * t,
        0.98, z + v * (1 - t) + b * t, j ? 0.031 : 0.053);
    }
    for (let j = 0; j <= 4; j++) {
      const m = 1 - 0.185 * j, y = 0.98 + 2.8 * (1 - m);
      rod(0x108b9b, x + m * u, y, z + m * v, x + m * a, y, z + m * b, 0.044);
    }
    rod(0x128e9f, x + u, 0.43, z + v, x + a, 0.43, z + b, 0.047);
  });
}

// https://www.dgjs.edu.hk/?p=615 — orange play mat, turquoise climbing
// pyramid, striped playhouse, mural, mature trees and glazed balcony.
export function garden(k) {
  const { box, gem, puff } = k;
  platform(k, 0xf88b47, teal);
  schoolWing(k);
  box(0xb2e9f1, 0, 1.31, -5.43, 13.7, 2.52, 0.21);
  for (let i = -6; i <= 6; i++) {
    puff(i % 2 ? 0x79b852 : 0x45945e, i, 0.54, -5.27, 0.94, 0.47 + (i + 6) % 3 * 0.19, 0.13);
    if (i % 3 === 1 || i % 3 === -2) {
      box(wood, i, 1.29, -5.19, 0.1, 1.12, 0.12);
      gem(0x368963, i, 1.84, -5.15, 0.59, 0.61, 0.12);
    }
  }
  puff(gold, 2.86, 1.92, -5.18, 0.42, 0.42, 0.08);
  for (const s of sides) {
    tree(k, s * 7.31, -4.45, s < 0 ? 0.84 : 0.94);
    bench(k, s * 6.92, 4.16);
    // Leave a full tap-routing cell around the front of the flower beds.
    flowers(k, s * 3.46, 4.35, 2.06);
  }
  playFort(k);
  ropePyramid(k);
  for (let i = 0; i < 7; i++) {
    for (const x of i % 2 ? [-0.43, 0.43] : [0]) {
      const z = 2.68 - i * 0.84;
      box(0xfff3bb, x, 0.009, z, 0.8, 0.016, 0.78);
      box(i === 6 ? 0xff7661 : gold, x, 0.024, z, 0.68, 0.016, 0.66);
    }
  }
  for (let i = 0; i < 6; i++) {
    box(gold, 2.62 + i * 0.77, 0.009, 1.96, 0.61, 0.016, 0.97, 0, 0.15);
  }
  butterfly(k, 5.3, 1.55, 2.9);
  return { x: 0, z: -2.39 };
}

export function hoops({ ring }, x, z) {
  for (let i = 0; i < 3; i++) {
    ring([0xf15365, 0xffc032, 0x3373b3][i], x + i * 0.37, 0.067 + 0.059 * i, z + i * 0.24, 0.78, 0.049);
  }
}

// https://www.dgjs.edu.hk/?p=604 — pale stone, bronze lettering, a
// turquoise-glass gallery and generous seats in the shade of the trees.
export function courtyard(k) {
  const { box, rod, block, shadow } = k;
  platform(k, 0xe1d8c1, 0xb67c56);
  for (let j = -5; j <= 5; j++) box(0xc8bca7, 0, 0.003, j, 17.97, 0.005, 0.032);
  for (let i = -8; i <= 8; i++) box(0xc8bca7, i, 0.004, 0, 0.025, 0.005, 11.97);
  for (const s of sides) {
    box(0xe2b998, 3.56 * s, 0.011, 0, 0.82, 0.014, 11.99);
    box(cream, 2.99 * s, 0.012, 0, 0.2, 0.016, 11.99);
    box(0xe5ba8c, 0, 0.017, s * 3.51, 17.99, 0.012, 0.81);
    box(cream, 0, 0.018, s * 3.01, 17.99, 0.012, 0.18);
  }
  schoolWing(k, 5.8);
  for (const s of sides) {
    box(0x96c6ce, 5.81 * s, 2.94, -4.89, 6.34, 0.39, 1.89);
    box(white, 5.81 * s, 3.16, -4.89, 6.34, 0.14, 1.94);
    for (let j = 0; j < 5; j++) {
      box(aqua, s * (3.3 + 1.26 * j), 3.66, -3.99, 1.22, 0.85, 0.1);
    }
    box(teal, 5.82 * s, 4.1, -3.99, 6.34, 0.074, 0.11);
    box(cream, s * 6.21, 1.39, -4.39, 0.48, 2.76, 0.49);
    block(s * 6.21, -4.39, 0.5, 0.5);
    shadow(0xc2bda3, s * 6.32, -0.73, 2.25, 1.92, 0.033);
    tree(k, s * 6.45, -1.03, s < 0 ? 1.01 : 1.08);
    bench(k, s * 6.33, 0.97, 3.52);
    flowers(k, s * 7.15, 4.86, 2.45);
  }
  box(cream, 0, 2.02, -4.87, 5.96, 4.04, 1.81);
  block(0, -4.87, 6.02, 1.89);
  for (let i = 0; i < 11; i++) box(0xe3d5b8, 0, 0.16 + i * 0.354, -3.96, 5.95, 0.031, 0.038);
  box(white, 0, 4.09, -4.87, 6.18, 0.13, 2.01);
  letters(k, 0, 2.65, -3.87, 0.224, 0x85532f);
  for (const s of sides) {
    rod(brass, s * 2.17, 1.76, -3.89, s * 0.34, 1.76, -3.89, 0.035);
    flowers(k, s * 1.32, -3.51, 2.57);
  }
  // Colourful choices on the paving, as in the play round.
  hoops(k, 4.44, 2.76);
  butterfly(k, -4.6, 1.98, 0.4);
  return { x: 0, z: -1.86 };
}
