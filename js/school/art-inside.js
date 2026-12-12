import {
  aqua, brass, butterfly, coral, cream, flowers, gold, navy, platform,
  sides, teal, white, windowBay, wood,
} from './art-props.js';

function cushion({ block, shadow, puff, box }, x, z, colour) {
  block(x, z, 1.59, 1.32);
  shadow(0x679541, x + 0.09, z + 0.08, 0.98, 0.83, 0.032);
  puff(colour, x, 0.42, z - 0.28, 0.89, 0.74, 0.69);
  puff(colour, x, 0.31, z + 0.24, 0.86, 0.36, 0.63);
  box(cream, x + 0.55, 0.38, z + 0.68, 0.17, 0.12, 0.064, -0.16, 0.36);
}

// https://www.dgjs.edu.hk/?p=12601 — fluted tree spreading into an
// origami canopy, sea-coloured baffles, two-tone grass carpet and cushions.
export function treeOfLife(k) {
  const { box, shadow, drum, rod, fold, block, ring, contact } = k;
  platform(k, 0xbad960, 0x499363);
  shadow(0x91c74a, -1.21, -1.41, 6.91, 4.43);
  shadow(0x9cce53, 3.95, 1.72, 4.77, 3.89, 0.012);
  box(cream, 0, 2.61, -6, 18.02, 5.22, 0.35);
  for (let j = -3; j <= 3; j++) windowBay(k, j * 2.41, 2.43, -5.76, 2.02, 3.41);
  for (let i = 0; i < 7; i++) {
    const z = -5.79 + i * 0.24;
    // The suspended wave ribbons are cut away at the front to see inside.
    for (let p = 0; p < 18; p++) {
      const height = a => 5.15 + 0.32 * Math.cos(i * 0.68 + a * 0.72);
      rod(i % 2 ? 0x3a9caa : 0x7ed3cd, p - 9, height(p), z, p - 7.98, height(p + 1), z, 0.215, 0.15);
    }
  }
  // White storage, books, a little keyboard of coloured chime bars.
  for (const s of sides) {
    const x = s * 6.42;
    block(x, -5.1, 4.57, 1.01);
    contact(x, -4.87, 2.8, 0.95);
    box(white, x, 0.65, -5.09, 4.48, 1.3, 1);
    box(wood, x, 1.31, -5.09, 4.56, 0.13, 1.06);
    for (let i = -2; i <= 2; i++) {
      box(0xbb8d63, x + i * 0.88, 0.7, -4.57, 0.81, 0.93, 0.045);
      for (let j = -1; j <= 1; j++) {
        const h = 0.46 + 0.115 * ((i + j + 4) % 4);
        box([aqua, gold, 0xfc8063, 0x56be89][(i + j + 4) % 4], x + i * 0.88 + j * 0.215,
          0.24 + h / 2, -4.5, 0.189, h, 0.11, 0, 0, 0.059 * j);
      }
    }
  }
  const z = -2.82;
  block(0, z, 3.88, 2.56);
  shadow(0x6e9d46, 0, z, 2.29, 1.52, 0.029);
  drum(wood, 0, 0.23, z, 1.95, 0.45, 1, 24, 1.28);
  drum(0xf6bf75, 0, 0.495, z, 2.03, 0.15, 1, 24, 1.34);
  drum(0x8f4c2b, 0, 1.62, z, 0.56, 2.24, 0.78, 16);
  contact(0.11, z + 0.04, 2.74, 1.91);
  const paper = [0xde4241, 0xee9f2b, 0x39a959, 0x2497ce, 0xfce163, 0x76d065, 0xfc744b];
  for (let i = 0; i < 18; i++) {
    const a = i * Math.PI / 9, dx = Math.cos(a), dz = Math.sin(a) * 0.52;
    const c = i % 2 ? 0xe79753 : 0xf6b26d;
    const path = [[0.95, 0.57], [0.67, 1.31], [0.62, 2.18], [1.14, 2.98], [2.18, 3.62], [3.81, 4.28]];
    for (let j = 1; j < path.length; j++) {
      const [q, h] = path[j - 1], [r, y] = path[j];
      rod(c, q * dx, h, z + q * dz, r * dx, y, z + r * dz, 0.14, 0.16);
    }
    for (let j = 0; j < 4; j++) {
      const r = 0.93 + j + (i % 2) * 0.34;
      const y = 4.34 + 0.34 * Math.sin(i * 4 + j * 2);
      for (const s of sides) {
        fold(paper[(i * 2 + j) % 7], r * dx + s * 0.27, y + 0.11, z + r * dz,
          0.64, 0.199, 0.36, (0.61 + 0.39 * Math.cos(a + j)) * s, i * 0.43);
      }
    }
  }
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * 0.89, y = 3.12 + 0.52 * Math.cos(i * 2.7), front = z + 1.33;
    rod(0xfde2a9, x, y, front, x, 4.26, front, 0.014);
    for (const s of sides) fold(paper[i % 7], x + s * 0.163, y, front, 0.32, 0.156, 0.185, 0.77 * s);
    fold(0xfffcf1, x, y - 0.12, front + 0.02, 0.14, 0.19, 0.1);
  }
  for (let i = 0; i < 7; i++) box(paper[i], (i - 3) * 0.41, 0.61, z + 0.86, 0.32, 0.075, 0.74 - i * 0.063);
  cushion(k, -5.48, -1.49, 0xff7c86);
  cushion(k, -3.8, 1.54, 0x73b9dc);
  cushion(k, 3.96, 0.62, 0xffaf49);
  cushion(k, 6.41, -1.72, 0xff8297);
  for (const s of sides) {
    const x = s * 6.48;
    block(x, 3.33, 2.29, 1.91);
    contact(x, 3.33, 1.52, 1.32, 0.031, 0.4);
    drum(0xc67d4b, x, 0.27, 3.33, 0.89, 0.54, 1, 12);
    drum(cream, x, 0.59, 3.33, 1.18, 0.13, 1, 16);
    ring(0xf5c577, x, 0.649, 3.33, 1.04, 0.029);
    box(teal, x, 0.706, 3.33, 1.07, 0.092, 0.75);
    for (const a of sides) {
      box(white, x + a * 0.246, 0.8, 3.33, 0.49, 0.065, 0.68, 0, 0, a * 0.13);
      for (const dz of [-0.13, 0, 0.13]) {
        box(0x6193a9, x + a * 0.246, 0.841, 3.33 + dz, 0.29, 0.01, 0.036, 0, 0, a * 0.13);
      }
    }
  }
  butterfly(k, 2.63, 2.09, -0.6);
  return { x: 0, z: -0.58 };
}

// https://www.dgjs.edu.hk/?p=624 — six lanes, painted starting blocks,
// tall pool windows, colourful floating separators and sky-blue soffits.
export function pool(k) {
  const { box, block, rod, moving, puff, ring, contact, drum } = k;
  platform(k, 0xe6d8b9, 0x1d749d);
  // Porcelain tile joints, window reflections and a string of meet flags.
  for (let j = -5; j <= 5; j++) box(0xc3beb1, 0, 0.001, j, 17.97, 0.002, 0.033);
  for (let i = -8; i <= 8; i++) box(0xc3beb1, i, 0.001, 0, 0.033, 0.002, 11.98);
  for (let i = -10; i <= 10; i++) {
    const y = 3.54 + (i * i) * 0.0059;
    const x = i * 0.81;
    drum([coral, white, 0x2b73ba][(i + 10) % 3], x, y, -4.63, 0.036, 0.58, 12, 4, 0.009);
    rod(navy, x - 0.41, y + 0.29 - i * 0.0059, -4.63, x + 0.41, y + 0.29 + i * 0.0059, -4.63, 0.018);
  }
  box(cream, 0, 2.39, -6, 18.02, 4.78, 0.33);
  for (let i = -2; i <= 2; i++) {
    const x = i * 3.47;
    windowBay(k, x, 2.51, -5.77, 3.02, 3.54, 0x9de5f1);
    box(0x65b9cf, x, 4.82, -5.36, 3.54, 0.25, 1.42);
    box(aqua, x, 4.99, -5.11, 3.38, 0.13, 1.43);
    if (i !== 2) box(white, x + 1.72, 2.36, -5.27, 0.36, 4.76, 0.62);
    // Keep a clear, routable strip of deck behind the pool.
    block(x, -5.4, 3.45, 0.84);
    contact(x, -5.18, 1.88, 0.66);
    for (let j = -1; j <= 1; j++) {
      const px = x + j * 0.86;
      box(0x467785, px, 0.22, -5.39, 0.46, 0.44, 0.33);
      box(0x6aa6da, px, 0.49, -5.39, 0.78, 0.12, 0.67);
      box(j ? 0x77b9e2 : aqua, px, 0.82, -5.69, 0.73, 0.68, 0.15);
    }
  }
  // The deck surrounds the water. The avatar never walks on lanes or blocks.
  block(0, -0.93, 12.24, 6.15);
  block(-6.57, -0.93, 1.08, 6.15);
  box(white, 0, 0.007, -0.93, 12.38, 0.014, 6.34);
  for (let i = 0; i < 6; i++) {
    const z = -3.43 + i;
    box([0x6ed7e4, 0x56cddd, 0x45bfdb, 0x34add1, 0x349dcd, 0x268bbd][i], 0, 0.019, z, 12.08, 0.018, 1.005);
    for (let j = -2; j <= 2; j++) {
      const x = j * 2.48 + Math.sin(i * 17 + j * 9) * 0.12;
      box([0x95e3ec, 0x83d9e5, 0x6dd1e1, 0x5dbedc, 0x55b3d6, 0x43a2cb][i],
        x, 0.031, z, 1.14, 0.004, 0.88, 0, 0.044 * Math.cos(i * 3 + j));
    }
    box(0x288eb4, 0, 0.035, z, 10.77, 0.01, 0.077);
    for (const s of sides) box(0x227b9b, s * 5.42, 0.035, z, 0.091, 0.01, 0.51);
    box(white, -6.56, 0.385, z, 0.49, 0.77, 0.54);
    box(navy, -6.52, 0.77, z, 0.88, 0.15, 0.77);
    box(white, -6.52, 0.86, z, 0.86, 0.06, 0.76);
    contact(-6.46, z, 0.63, 0.44, 0.022, 0.48);
    // Small seven-segment lane numerals on the blocks, not canvas text.
    const bars = ['bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg'][i];
    const segments = [[0, -1], [1, -0.5], [1, 0.5], [0, 1], [-1, 0.5], [-1, -0.5], [0, 0]];
    for (const ch of bars) {
      const [a, b] = segments[ch.charCodeAt(0) - 97];
      box(navy, -6.52 + 0.119 * a, 0.901, z + 0.257 * b, a ? 0.051 : 0.273, 0.012, a ? 0.247 : 0.051);
    }
  }
  for (let j = 0; j <= 6; j++) {
    for (let i = 0; i < 24; i++) {
      const x = -5.75 + i * 0.5;
      rod([0xe84d51, white, 0x24509f][Math.floor(i / 2) % 3], x - 0.244, 0.074, j - 3.93, x + 0.244, 0.074, j - 3.93, 0.058);
    }
  }
  moving('pool-ripples', () => {
    for (let i = 0; i < 43; i++) {
      const x = Math.sin(i * 31) * 5.16, z = -3.43 + (i % 6) + 0.29 * Math.cos(i * 17);
      box(i % 3 ? 0xaff3f8 : white, x, 0.054, z, 0.25 + (i % 4) * 0.14, 0.008, 0.046, 0, 0.16);
    }
  }, (o, t) => { o.position.x = Math.sin(t * 1.57) * 0.18; o.position.z = Math.cos(t) * 0.074; });
  for (const x of [3.3, 4.12]) {
    rod(0x5e8596, x, 0.06, 1.76, x, 0.52, 1.76, 0.054);
    rod(0x5e8596, x, 0.52, 1.76, x, 0.52, 2.53, 0.054);
    rod(0x5e8596, x, 0.52, 2.53, x, 0, 2.53, 0.054);
  }
  block(3.71, 2.3, 1.08, 0.54);
  for (const x of [-7.86, 7.86]) {
    contact(x, 3.68, 0.99, 0.94, 0.039, 0.33);
    ring(coral, x, 0.19, 3.68, 0.62, 0.18);
    for (const s of sides) {
      puff(white, x + s * 0.62, 0.19, 3.68, 0.19, 0.19, 0.23);
      puff(white, x, 0.19, 3.68 + s * 0.62, 0.23, 0.19, 0.19);
    }
    block(x, 3.68, 1.48, 1.48);
  }
  return { x: -2.4, z: 2.79 };
}

function piano({ box, puff, rod, contact }) {
  const black = 0x242334;
  contact(-4.45, -3.42, 1.92, 1.32, 0.745, 0.58);
  for (const x of [-5.68, -3.29]) box(black, x, 1.12, -2.88, 0.12, 0.87, 0.12);
  box(black, -4.5, 1.57, -3.42, 2.78, 0.46, 1.23);
  puff(black, -4.31, 1.62, -4.08, 1.17, 0.24, 0.94);
  box(0x443547, -4.5, 2.33, -3.98, 2.62, 0.12, 1.76, 0, 0, -0.36);
  box(brass, -4.5, 2.28, -3.09, 2.64, 0.045, 0.052, 0, 0, -0.36);
  rod(brass, -5.31, 1.74, -3.53, -5.21, 2.48, -3.5, 0.034);
  for (const side of sides) box(cream, -4.55 + side * 0.21, 1.97, -2.97, 0.39, 0.41, 0.057, -0.29, side * 0.17);
  box(white, -4.5, 1.58, -2.65, 2.41, 0.09, 0.48);
  for (let i = 0; i < 15; i++) if (i % 7 !== 2 && i % 7 !== 6) {
    box(black, -5.56 + i * 0.149, 1.65, -2.74, 0.073, 0.066, 0.25);
  }
}

// https://www.dgjs.edu.hk/?p=603 — polished maple stage, charcoal
// curtains, burgundy wings, grand piano and orchestra stands.
export function hall(k) {
  const { box, block, drum, rod, puff, shadow, moving, contact, ring } = k;
  platform(k, 0xe7b974, 0x984638);
  for (let i = -12; i <= 12; i++) box(0xd2a366, i * 0.7, 0.006, 2.34, 0.024, 0.01, 7.16);
  box(wood, 0, 2.83, -6, 18.03, 5.66, 0.43);
  box(0x864433, 0, 0.32, -3.67, 17.96, 0.64, 4.63);
  box(0xf6c980, 0, 0.684, -3.67, 18, 0.11, 4.67);
  box(brass, 0, 0.34, -1.34, 17.96, 0.068, 0.05);
  block(0, -3.63, 18, 4.7);
  for (let i = -11; i <= 11; i++) box(0xe2a766, i * 0.74, 0.744, -3.61, 0.018, 0.006, 4.46);
  for (const s of sides) {
    box(0x93384a, s * 1.28, 0.011, 2.29, 0.084, 0.016, 7.26);
    box(brass, s * 1.14, 0.011, 2.29, 0.061, 0.016, 7.26);
  }
  for (let i = -11; i <= 11; i++) {
    const x = i * 0.568;
    box(i % 2 ? 0x333249 : 0x242137, x, 2.91, -5.46, 0.62, 4.39, i % 2 ? 0.63 : 0.44);
  }
  box(0x8e3446, 0, 5.26, -5.3, 17.83, 0.74, 0.9);
  box(brass, 0, 4.91, -4.76, 17.86, 0.099, 0.13);
  for (let i = -3; i <= 3; i++) {
    drum(0x473941, i * 1.84, 4.76, -4.63, 0.21, 0.34);
    drum(0xfff0ac, i * 1.84, 4.59, -4.63, 0.19, 0.07);
    puff(0xffda74, i * 1.84, 4.629, -4.49, 0.16, 0.11, 0.096);
    if (i % 2) shadow(0xffdc9c, i * 1.72, -3.29, 1.31, 1.06, 0.749);
  }
  for (const s of sides) {
    for (let i = 0; i < 4; i++) {
      box(i % 2 ? 0xb54651 : 0x8f2d40, s * (6.39 + i * 0.39), 2.86, -4.38, 0.42, 4.26, 1.12 + i * 0.1);
    }
    box(brass, s * 7, 2.43, -3.63, 1.71, 0.17, 0.14);
    box(0xce864f, s * 8.42, 2.68, -3.48, 1.15, 5.33, 4.57);
    for (let i = 0; i < 4; i++) box(0xf7b976, s * (8.04 + i * 0.24), 2.72, -1.16, 0.17, 5.31, 0.11);
    for (let row = 0; row < 3; row++) {
      const z = 0.29 + row * 1.63;
      block(s * 4.2, z, 5, 0.8);
      shadow(0xc3935c, s * 4.2, z + 0.1, 2.74, 0.55);
      for (let seat = 0; seat < 5; seat++) {
        const x = s * (2.16 + seat * 1.02);
        box(0x754338, x, 0.27, z, 0.54, 0.47, 0.44);
        box(0xb64b58, x, 0.51, z, 0.9, 0.21, 0.71);
        box(0xa0394a, x, 0.83, z + 0.32, 0.91, 0.78, 0.22, 0.12);
        box(0xd67d64, x, 1.23, z + 0.37, 0.9, 0.064, 0.18);
      }
    }
    flowers(k, s * 7.95, -0.59, 1.32);
  }
  piano(k);
  for (let i = 0; i < 4; i++) {
    const x = i * 1.72 - 1.34, z = i % 2 ? -3.53 : -2.72;
    contact(x, z, 0.56, 0.49, 0.756, 0.56);
    drum(navy, x, 0.81, z, 0.35, 0.11);
    rod(navy, x, 0.81, z, x, 1.95, z, 0.046);
    box(navy, x, 2.01, z, 0.95, 0.71, 0.11, -0.31);
    for (const a of sides) {
      box(cream, x + a * 0.21, 2.04, z + 0.11, 0.39, 0.53, 0.061, -0.31);
      for (let i = 0; i < 3; i++) box(0x75869b, x + a * 0.21, 2.19 - 0.105 * i,
        z + 0.124 + 0.033 * i, i === 2 ? 0.19 : 0.28, 0.024, 0.024);
    }
  }
  puff(0xbd642c, 5.12, 1.27, -3.11, 0.54, 0.55, 0.27);
  puff(0xe89a42, 5.12, 1.94, -3.11, 0.45, 0.42, 0.22);
  contact(5.18, -3.19, 0.83, 0.72, 0.756, 0.55);
  rod(0x49273a, 5.12, 1.16, -2.86, 5.12, 3.02, -2.86, 0.081);
  rod(0xffdc9c, 5.12, 1.28, -2.764, 5.12, 2.89, -2.764, 0.022);
  box(0x865027, 5.12, 1.41, -2.73, 0.37, 0.08, 0.085);
  puff(wood, 5.12, 3.08, -2.86, 0.12, 0.13, 0.09);
  for (const s of sides) {
    rod(0x6d412b, 5.12 + 0.24 * s, 1.52, -2.89, 5.12 + 0.21 * s, 1.81, -2.89, 0.034);
    box(0xdbc296, 5.12, 2.75 + s * 0.09, -2.86, 0.37, 0.053, 0.07);
  }
  // Brass horn resting beside the scores.
  ring(brass, -2.55, 1.24, -3.06, 0.387, 0.082, 0);
  ring(0xffdb86, -2.55, 1.24, -3.06, 0.228, 0.047, 0);
  drum(0xe3a444, -2.89, 1.81, -3.06, 0.084, 0.59, 4.86, 10);
  drum(0x9c642a, -2.89, 2.12, -3.06, 0.36, 0.03);
  moving('overture', () => {
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 1.29, y = 3.41 + Math.cos(i * 3.3) * 0.28;
      puff(gold, x, y, -4.16, 0.23, 0.15, 0.1, 0.34);
      box(gold, x + 0.167, y + 0.36, -4.16, 0.068, 0.8, 0.085);
      box(gold, x + 0.32, y + 0.68, -4.16, 0.34, 0.13, 0.081, 0, 0, -0.38);
    }
  }, (o, t) => { o.position.y = 0.19 * Math.sin(t * 1.86); });
  return { x: 0, z: -0.31 };
}
