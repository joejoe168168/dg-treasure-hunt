import {
  bench, bounce, coral, cream, flowers, gold, letters, platform, schoolWing, sides, teal, white,
} from './art-props.js';
import { hoops } from './art-gardens.js';

// https://www.dgjs.edu.hk/?p=642 — green roof turf, white louvres and open sky.
export function roof(k) {
  const { box, puff, moving, rod, block, ring, contact } = k;
  platform(k, 0x83be5a, 0x498f63);
  // Tiny towers and clouds behind the far rail; no real neighbourhood layout.
  const heights = [3.5, 4.45, 3.3, 2.83, 4.8, 3.9, 3.53, 4.62, 3.05, 3.98, 3.4];
  heights.forEach((h, i) => {
    const x = (i - 5) * 1.59;
    box(i % 3 ? 0x9bc9d4 : 0xc3dbe0, x, h * 0.5, -6.44, 1.53, h, 0.84);
    box(0xf6ebd7, x + 0.21, h + 0.088, -6.44, 0.7, 0.19, 0.6);
    for (let y = 1.64; y < h - 0.18; y += 0.56) {
      box(i % 2 ? 0x669fbc : 0x7cabbc, x, y, -6, 1.2, 0.21, 0.073);
      box(white, x, y - 0.13, -5.98, 1.32, 0.061, 0.092);
    }
  });
  moving('fair-weather', () => {
    for (const [x, y] of [[-4.6, 5.35], [3.45, 5.01]]) {
      puff(white, x, y, -5.5, 1.25, 0.32, 0.43);
      puff(white, x + 0.17, y + 0.22, -5.53, 0.65, 0.55, 0.46);
      puff(white, x - 0.52, y + 0.14, -5.54, 0.51, 0.41, 0.4);
    }
  }, (o, t) => { o.position.x = Math.sin(t * 0.28) * 0.72; });
  box(cream, 0, 0.55, -5.83, 18.03, 1.1, 0.37);
  for (let i = -5; i <= 5; i++) box(white, i * 1.76, 1.92, -5.81, 0.105, 1.84, 0.11);
  for (const h of [1.2, 1.62, 2.04, 2.46, 2.87]) box(white, 0, h, -5.81, 17.97, 0.097, 0.129);
  for (const s of sides) {
    box(cream, s * 8.85, 0.43, 0, 0.29, 0.86, 11.97);
    for (let i = 0; i < 6; i++) box(white, s * 8.82, 1.79, -5.64 + i * 1.81, 0.14, 2.01, 0.14);
    for (let i = 0; i < 5; i++) box(white, s * 8.82, 1.08 + i * 0.42, -1.2, 0.19, 0.095, 9.03);
    box(0x83c760, s * 2.81, 0.005, 0, 1.85, 0.009, 11.99);
    flowers(k, s * 6.2, -4.81, 2.88);
  }
  for (let j = 0; j < 10; j++) box(0x65a84f, -8.18, 0.008, -4.93 + j * 0.91, 1.18, 0.009, 0.23, 0, -0.42);
  // Activity rings and a small painted equipment rack.
  bench(k, -3.19, -4.48, 2.42);
  box(0xe8ac69, 2.6, 0.38, -4.82, 3.56, 0.76, 0.97);
  box(teal, 2.6, 0.78, -4.82, 3.76, 0.12, 1.07);
  block(2.6, -4.82, 3.8, 1.12);
  contact(2.58, -4.76, 2.72, 0.86);
  for (let i = 0; i < 4; i++) puff([coral, cream, gold, 0x419cd5][i], 1.35 + i * 0.82, 1, -4.82, 0.39, 0.39, 0.39);
  for (let i = 0; i < 3; i++) {
    const x = -5.9 + i * 0.32;
    ring([gold, 0xe75368, 0x319ce2][i], x, 0.93, -2.45, 0.76, 0.065, 0, 0.3 * i);
    rod(teal, x, 0, -2.54, x, 1.22, -2.54, 0.046);
  }
  block(-5.6, -2.48, 2.21, 0.73);
  contact(-5.56, -2.46, 1.32, 0.46);
  ring(cream, 0, 0.021, 0, 2.42, 0.048);
  hoops(k, -4.32, 1);
  bounce(k, 3.84, 0.68);
  return { x: 0, z: -1.42 };
}

function basket({ box, rod, ring, block, contact }, x) {
  contact(x + 0.07, -3.22, 0.72, 0.59, 0.064, 0.45);
  block(x, -3.14, 0.79, 1.15);
  box(0x127960, x, 1.52, -3.28, 0.19, 3.05, 0.23);
  box(0xffce43, x, 0.72, -3.28, 0.58, 1.44, 0.61);
  box(0x117a64, x, 3.08, -2.83, 2.42, 1.54, 0.17);
  box(cream, x, 3.08, -2.72, 2.14, 1.31, 0.055);
  box(0x17875e, x, 3.08, -2.68, 1.98, 1.14, 0.043);
  box(cream, x, 2.91, -2.61, 1.18, 0.78, 0.05);
  box(0x189266, x, 2.91, -2.565, 1.01, 0.62, 0.048);
  ring(0xec4a3f, x, 2.61, -2.01, 0.48, 0.066);
  box(0xed4841, x, 2.61, -2.49, 0.22, 0.1, 0.22);
  ring(white, x, 1.96, -2.01, 0.29, 0.028);
  for (let i = 0; i < 10; i++) {
    const a = Math.PI * i / 5;
    rod(white, x + Math.cos(a) * 0.46, 2.58, -2.01 + Math.sin(a) * 0.46,
      x + Math.cos(a + 0.3) * 0.29, 1.96, -2.01 + Math.sin(a + 0.3) * 0.29, 0.024);
  }
}

// https://www.dgjs.edu.hk/?p=686 — green apron, terracotta court, white
// lines, padded green backboards and high mesh behind the PE activities.
export function court(k) {
  const { box, ring, drum, block, contact, gem } = k;
  platform(k, 0x4d9974, teal);
  schoolWing(k, 5.4);
  for (let j = -12; j <= 12; j++) box(0x37847d, j * 0.73, 1.59, -5, j % 4 ? 0.021 : 0.096, 3.18, 0.05);
  for (let j = 0; j <= 7; j++) box(0x317975, 0, j * 0.45, -4.99, 17.84, j === 7 ? 0.091 : 0.024, 0.046);
  box(teal, 0, 2.07, -4.91, 3.9, 1.46, 0.11);
  letters(k, 0, 2.13, -4.82, 0.156, cream);
  box(white, 0, 0.009, 0.47, 15.12, 0.015, 8.97);
  box(0xc8694b, 0, 0.024, 0.47, 14.87, 0.015, 8.72);
  box(white, 0, 0.038, 0.47, 0.087, 0.012, 8.72);
  ring(cream, 0, 0.047, 0.47, 1.39, 0.052);
  for (const s of sides) {
    basket(k, s * 5.49);
    const x = 5.49 * s;
    box(white, x, 0.04, -2.05, 3.41, 0.013, 3.81);
    box(0xe18454, x, 0.054, -2.05, 3.19, 0.013, 3.6);
    ring(white, x, 0.06, -0.24, 1.64, 0.043, Math.PI / 2, 0, Math.PI);
    for (let i = 0; i < 3; i++) {
      const z = 2.31 + i * 1.14;
      box(0xf5752e, s * 8.03, 0.045, z, 0.55, 0.086, 0.55);
      drum(0xfd7f31, s * 8.03, 0.34, z, 0.24, 0.6, 0.22, 8);
      drum(white, s * 8.03, 0.37, z, 0.165, 0.118, 0.78, 8);
      block(s * 8.03, z, 0.55, 0.55);
      contact(s * 8.03, z, 0.5, 0.41);
    }
  }
  // Soft beanbags and three floor targets on the PE practice side.
  box(0x267481, 4.95, 0.061, 3.72, 3.47, 0.045, 1.12);
  ring(white, 3.85, 0.099, 3.72, 0.337, 0.047);
  for (const s of sides) {
    box(gold, 4.95 + s * 0.32, 0.099, 3.72, 0.071, 0.032, 0.72);
    box(gold, 4.95, 0.099, 3.72 + s * 0.32, 0.71, 0.032, 0.071);
  }
  for (let i = 0; i < 3; i++) {
    gem(0xff916c, 6.04, 0.118, 3.72, 0.19, 0.053, 0.51, 0, i * Math.PI / 3);
    gem([gold, white, 0xff845b][i], 2.31 + 0.36 * i, 0.12, 3.49 + i * 0.21, 0.26, 0.1, 0.24, 0.12, i * 0.83);
  }
  bounce(k, -3.28, 1.73);
  return { x: 0, z: -1.68 };
}
