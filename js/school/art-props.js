// A miniature campus, not a floor plan. These painted props are shared by
// multiple illustrations so the materials and proportions stay consistent.
export const cream = 0xfff4d8, white = 0xfffcf1, aqua = 0x86d3d4, teal = 0x176578;
export const navy = 0x1c3553, wood = 0xb96f3c, brass = 0xf1ae49, leaf = 0x368750;
export const coral = 0xf14a46, gold = 0xffcf45;
export const sides = [-1, 1];

export function platform({ box }, floor, trim) {
  box(0x244061, 0, -0.47, 0, 17.82, 0.18, 11.82);
  box(trim, 0, -0.3, 0, 18.08, 0.24, 12.08);
  box(cream, 0, -0.17, 0, 18.12, 0.08, 12.12);
  box(floor, 0, -0.07, 0, 18, 0.14, 12);
}

export function windowBay({ box, rod }, x, y, z, w, h, tint = 0x98ddeb) {
  box(0x416776, x, y, z, w, h, 0.12);
  box(tint, x, y, z + 0.07, w - 0.18, h - 0.18, 0.05);
  box(0x74b7c5, x, y - h * 0.3, z + 0.11, w - 0.18, h * 0.27, 0.025);
  rod(0xc9f4f3, x - 0.34 * w, y + 0.07 * h, z + 0.105,
    x - w * 0.15, y + h * 0.4, z + 0.105, 0.025, 0.105);
  box(cream, x, y, z + 0.15, 0.08, h, 0.065);
  box(cream, x, y + h * 0.23, z + 0.15, w, 0.08, 0.065);
  box(white, x, y - h / 2, z + 0.15, w + 0.13, 0.12, 0.34);
}

export function schoolWing(k, height = 5.5) {
  const { box } = k;
  box(0xf4eedc, 0, height / 2, -6.13, 18, height, 0.47);
  box(0xb7c0b9, 0, 0.25, -5.86, 17.97, 0.5, 0.19);
  for (let i = -3; i <= 3; i++) {
    windowBay(k, i * 2.48, height - 1.12, -5.81, 1.98, 1.56);
    if (i !== 0) windowBay(k, i * 2.48, 1.36, -5.82, 1.98, 1.68, 0x8ac6c8);
  }
  box(white, 0, height + 0.05, -6, 18.15, 0.18, 0.89);
  box(0x79a7aa, 0, height - 2.45, -5.65, 18, 0.31, 0.8);
  box(cream, 0, height - 2.26, -5.62, 18, 0.13, 0.92);
  for (let j = -3; j <= 3; j++) {
    box(aqua, j * 2.5, height - 1.88, -5.2, 2.45, 0.65, 0.075);
  }
  box(teal, 0, height - 1.54, -5.2, 17.6, 0.065, 0.095);
}

// Original block lettering, geometry only. No downloaded fonts or school crest.
export function letters({ box }, x, y, z, size, colour) {
  const rows = [
    '1110 0111 0011 1111', '1001 1000 0010 1000', '1001 1011 0010 1111',
    '1001 1001 1010 0001', '1110 0111 1110 1111',
  ];
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      if (row[i] === '1') box(colour, x + (i - 9) * size, y + (2 - j) * size, z, size, size, 0.075);
    }
  });
}

export function bench({ box, block, contact }, x, z, w = 2.65) {
  block(x, z, w, 0.8);
  contact(x + 0.13, z - 0.07, w * 0.68, 0.87, 0.045, 0.35);
  for (const s of sides) {
    contact(x + s * w * 0.36, z, 0.29, 0.57, 0.041, 0.43);
    box(0x566364, x + s * w * 0.36, 0.245, z, 0.15, 0.49, 0.62);
    box(0x566364, x + s * w * 0.36, 0.7, z - 0.33, 0.09, 0.69, 0.12);
  }
  for (let n = 0; n < 3; n++) {
    box(n % 2 ? 0xd78842 : 0xe69957, x, 0.5, z + (n - 1) * 0.225, w, 0.1, 0.21);
  }
  for (const y of [0.78, 1.03]) box(wood, x, y, z - 0.31, w, 0.205, 0.08);
}

// A broad-leaved, irregular banyan silhouette and a low planted seat.
export function tree({ rod, block, drum, puff, gem, contact }, x, z, s) {
  block(x, z, 2.2 * s, 2.2 * s);
  contact(x + 0.12, z, 1.68 * s, 1.53 * s, 0.043, 0.38);
  drum(0xab8565, x, 0.21, z, 1.12 * s, 0.42, 1.02, 10);
  drum(cream, x, 0.47, z, 1.24 * s, 0.12, 1, 10);
  drum(0x60914d, x, 0.545, z, 1.01 * s, 0.06, 1, 10);
  rod(0x634333, x, 0.49, z, x + 0.14, 3.5 * s, z, 0.28 * s);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.257, dx = Math.cos(a) * s, dz = Math.sin(a) * s;
    rod(0x845437, x, 1.82 * s, z, x + dx, (3.1 + i * 0.16) * s, z + dz, 0.115);
    rod(0x77553e, x, s, z, x + dx * 0.72, 0.56, z + dz * 0.72, 0.09);
    const h = (3.5 + i * 0.14) * s;
    puff(i % 2 ? 0x378454 : 0x287556, x + dx, h, z + dz, 1.22 * s, 0.91 * s, 1.12 * s);
    gem(i % 2 ? 0x7fc052 : 0x68ac4a, x + dx, h + s * 0.48, z + dz, 1.4 * s, s, 1.4 * s, a, i);
    for (let j = 0; j < 3; j++) {
      const b = a + j * 0.39;
      gem([0xa8d653, 0x7fb84b, 0x5eab44][j],
        x + Math.cos(b) * 1.85 * s, h + 0.31 + (j % 2) * 0.24,
        z + Math.sin(b) * 1.85 * s, 0.43, 0.33, 0.54, b - 0.6, b);
    }
    gem(i % 2 ? 0x75bb4e : 0x459f55, x + dx * 0.92, 0.7, z + dz * 0.92, 0.4, 0.32, 0.39, a);
  }
  puff(0x8dc449, x + 0.12, 4.84 * s, z, 1.49 * s, 0.96 * s, 1.4 * s);
}

export function flowers({ box, gem, puff, block, contact }, x, z, w = 2.1) {
  block(x, z, w, 0.7);
  contact(x + 0.11, z, w * 0.69, 0.83, 0.037, 0.33);
  box(0xb96f47, x, 0.22, z, w, 0.44, 0.63);
  box(0xffc58c, x, 0.43, z, w + 0.12, 0.12, 0.74);
  box(leaf, x, 0.57, z, w - 0.05, 0.29, 0.54);
  for (let i = 0; i < 5; i++) {
    const px = x + (i - 2) * w * 0.178;
    gem(i % 2 ? 0x8ac949 : 0x55ae64, px, 0.77, z, 0.34, 0.35, 0.35, i);
    puff([0xff6061, 0xfff09c, 0xff8ca0][i % 3], px, i % 2 ? 0.88 : 1, z + 0.14, 0.14, 0.125, 0.13);
  }
}

export function butterfly({ moving, puff, rod }, x, y, z) {
  moving('flutter', () => {
    for (const s of sides) {
      puff(gold, 0.126 * s, 0.066, 0, 0.113, 0.21, 0.052, -s * 0.58);
      puff(coral, 0.103 * s, -0.11, 0, 0.096, 0.102, 0.05);
    }
    rod(navy, 0, -0.15, 0, 0, 0.14, 0, 0.034);
  }, (o, t) => {
    o.position.set(x + 0.93 * Math.sin(t * 0.8), y + 0.23 * Math.cos(t * 2), z + 0.45 * Math.sin(t));
    o.rotation.z = 0.3 * Math.sin(t * 2.6);
    o.scale.x = 0.72 + 0.28 * Math.sin(t * 8);
  });
}

export function bounce({ moving, puff, ring, contact, block }, x, z) {
  block(x, z, 0.7, 0.7);
  contact(x, z, 0.56, 0.41, 0.071, 0.56);
  moving('bounce', () => {
    puff(0xff8429, 0, 0, 0, 0.36, 0.36, 0.36);
    for (const a of [0, Math.PI / 2]) ring(0x813d29, 0, 0, 0, 0.352, 0.015, 0, a);
    ring(0x813d29, 0, 0, 0, 0.352, 0.015);
  }, (o, t) => {
    const phase = (t * 0.83) % 1;
    o.position.set(x, 0.4 + 5.8 * phase * (1 - phase), z);
    o.rotation.z = t * 1.2;
  });
}
