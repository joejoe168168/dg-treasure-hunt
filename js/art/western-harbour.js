import * as THREE from 'three';
import { partsFor } from './hk-landmark-models.js';
import { WEST_PARK } from '../systems/harbour-route.js';

// Sai Ying Pun, west of the Central piers on the compressed game map.
// Exterior motifs: https://www.lcsd.gov.hk/en/parks/sysmp/fac.html
// No external meshes, texture loads, lights or frame callbacks.
const ivory = 0xfff5da, granite = 0xb9ae94, bronze = 0xa26537, teal = 0x24535b;
const lawnX = -82;
const towerX = -65, towerZ = 208.6;

function chimeTower() {
  const m = partsFor('western-chime-tower');
  const { box, cylinder } = m;
  box(granite, 0, 0.34, 0, 6.6, 0.52, 4.85);
  box(ivory, 0, 0.72, 0, 6.24, 0.25, 4.51);
  for (const side of [-1, 1]) {
    for (const z of [-1.66, 1.66]) {
      const x = 2.64 * side;
      box(granite, x, 4.44, z, 0.66, 7.22, 0.71);
      box(0xe4d9c2, x, 4.49, z, 0.51, 7.12, 0.82);
      for (const y of [1.3, 3.7, 7.75]) box(ivory, x, y, z, 0.94, 0.3, 0.96);
    }
  }
  // Raised plinth and a wide open belfry; all five bronze bells are visible
  // from the promenade. The pale cupola evokes the HKU Main Building roof.
  box(granite, 0, 1.96, 0, 5.18, 2.23, 3.11);
  box(teal, 0, 2.07, 0, 3.58, 1.39, 3.17);
  box(ivory, 0, 3.35, 0, 5.39, 0.53, 3.8);
  box(teal, 0, 7.23, 0, 5.39, 0.3, 0.5);
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.93, y = 5.72 + Math.abs(i) * 0.34;
    cylinder(teal, x, (y + 7.14) / 2, 0, 0.052, 0.052, 7.14 - y, 6);
    cylinder(bronze, x, y, 0, 0.23, 0.38, 0.79, 9);
    cylinder(0xe9b05a, x, y - 0.41, 0, 0.39, 0.45, 0.16, 9);
    cylinder(0x633f2d, x, y - 0.59, 0, 0.105, 0.105, 0.21, 6);
  }
  box(ivory, 0, 8.19, 0, 6.69, 0.51, 4.98);
  box(granite, 0, 8.58, 0, 6.34, 0.26, 4.73);
  cylinder(ivory, 0, 9.03, 0, 2.03, 2.21, 0.69, 12);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    cylinder(ivory, 1.61 * Math.cos(a), 10.07, 1.61 * Math.sin(a), 0.15, 0.2, 1.46, 7);
  }
  cylinder(ivory, 0, 10.94, 0, 1.9, 2.03, 0.37, 12);
  m.put(0xe3e7d5, new THREE.SphereGeometry(1.81, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2)
    .scale(1, 0.81, 1).translate(0, 11.09, 0));
  cylinder(bronze, 0, 12.88, 0, 0.075, 0.25, 0.91, 8);
  const tower = m.group();
  tower.position.set(towerX, 0, towerZ);
  return tower;
}

export function westernHarbour() {
  const m = partsFor('sai-ying-pun-promenade');
  const { box, cylinder } = m;
  const solids = [];
  const barrier = (x, z, w, d) => solids.push({
    minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, lowOnly: true,
  });
  const { minX, maxX, seaZ, shoreZ } = WEST_PARK;
  const x = (minX + maxX) / 2, z = (seaZ + shoreZ) / 2;
  const w = maxX - minX, d = shoreZ - seaZ;
  box(0xccb99c, x, -0.26, z, w, 0.68, d);
  // Railings follow the *new* water edge, not the walking route through it.
  for (const [rx, rz, width, depth] of [
    [x, seaZ + 0.14, w, 0.26], [minX + 0.14, z, 0.26, d], [maxX - 0.14, z, 0.26, d],
  ]) {
    box(0x848985, rx, 0.15, rz, width, 0.26, depth);
    box(teal, rx, 1.09, rz, width, 0.105, depth);
    const count = Math.ceil(Math.max(width, depth) / 3.4);
    for (let i = 0; i <= count; i++) {
      const u = i / count - 0.5;
      box(teal, rx + (width > 1 ? u * (width - 0.24) : 0), 0.65,
        rz + (depth > 1 ? u * (depth - 0.24) : 0), 0.105, 0.85, 0.105);
    }
  }
  // A through-walk under the pai lau, following gold paving insets from Pier 7.
  box(0xf0d3a1, -67, 0.107, 234.7, 33, 0.04, 2.1);
  for (let i = 0; i < 6; i++) box(0xb67029, -54 - i * 5, 0.145, 234.7, 0.66, 0.025, 0.66, Math.PI / 4);
  const gate = partsFor('western-park-entrance');
  for (const side of [-1, 1]) {
    for (const dx of [3.48, 7.25]) {
      const gx = lawnX + dx * side;
      gate.box(granite, gx, 2.32, 232, 0.76, 4.5, 0.8);
      gate.box(ivory, gx, 0.55, 232, 1.12, 0.91, 1.12);
      gate.box(ivory, gx, 4.42, 232, 1.23, 0.35, 1.24);
      barrier(gx, 232, 1.12, 1.12);
    }
    gate.box(granite, lawnX + 5.36 * side, 4.04, 232, 3.91, 0.62, 0.73);
    gate.box(ivory, lawnX + 5.36 * side, 4.5, 232, 4.89, 0.29, 1.25);
    gate.box(0x40635a, lawnX + 5.46 * side, 4.82, 232, 4.83, 0.33, 1.51);
  }
  gate.box(granite, lawnX, 4.95, 232, 7.68, 1.58, 0.84);
  gate.box(ivory, lawnX, 5.83, 232, 8.21, 0.24, 1.08);
  gate.box(0x376158, lawnX, 6.22, 232, 8.71, 0.56, 1.66);
  gate.box(0x548279, lawnX, 6.57, 232, 7.96, 0.22, 1.21);

  // Circular lawn, pale ring walk, paired reflecting basins, western grove.
  for (const [radius, top, color] of [[10.82, 0.13, 0xcbad84], [10.52, 0.16, ivory], [9.02, 0.19, 0x659a4c]]) {
    cylinder(color, lawnX, top - 0.025, 220.3, radius, radius, 0.05, 36);
  }
  for (let j = 0; j < 6; j++) box(0xffd678, lawnX, 0.215, 228.5 - j * 3.7, 0.72, 0.03, 0.72, Math.PI / 4);
  for (const side of [-1, 1]) {
    const basinX = lawnX + 7.4 * side;
    box(ivory, basinX, 0.24, 207.1, 6.8, 0.34, 3.72);
    box(0x4796af, basinX, 0.41, 207.1, 6.23, 0.09, 3.11);
    box(0x91d9da, basinX, 0.47, 207.1, 4.75, 0.028, 0.16);
    barrier(basinX, 207.1, 6.8, 3.72);
    for (const dir of [-1, 1]) {
      const px = basinX + dir * 2.94;
      box(ivory, px, 2.44, 209.27, 0.19, 4.72, 0.19);
      box(ivory, px, 4.1, 209.27, 1.26, 0.23, 0.21);
      barrier(px, 209.27, 0.19, 0.19);
    }
  }
  for (const [tx, tz] of [[-99, 206], [-98, 215], [-96, 222], [-98, 230], [-67, 218], [-65, 227]]) {
    cylinder(0x78513e, tx, 1.65, tz, 0.17, 0.27, 3.2, 6);
    m.put(0x327353, new THREE.DodecahedronGeometry(1.93).translate(tx, 3.92, tz));
    m.put(0x58964f, new THREE.IcosahedronGeometry(1.65).translate(tx + 0.79, 4.18, tz - 0.69));
    box(0xa78c61, tx, 0.42, tz, 3.23, 0.66, 1.35);
    box(0x548246, tx, 0.88, tz, 3.02, 0.42, 1.13);
    barrier(tx, tz, 3.23, 1.35);
  }
  const towerBox = { minX: towerX - 3.3, maxX: towerX + 3.3, minZ: towerZ - 2.425, maxZ: towerZ + 2.425, lowOnly: false };
  solids.push(towerBox);
  const tower = chimeTower(), entrance = gate.group();
  return {
    promenade: m.group(), tower, entrance, solids,
    occluders: [
      { ...towerBox, group: tower },
      { minX: lawnX - 8, maxX: lawnX + 8, minZ: 231.4, maxZ: 232.6, group: entrance },
    ],
  };
}
