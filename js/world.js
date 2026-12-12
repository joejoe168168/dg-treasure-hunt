// ============================================================
// Authentic Hong Kong 3D World — 4 Connected Districts:
//   1. Yau Ma Tei (油麻地): Public Square St, Kansu St, Police
//      Station (GLB), Wholesale Fruit Market, Red Brick Building,
//      Tin Hau Temple & Banyan Square, Yau Ma Tei MTR
//   2. Jordan (佐敦): Jordan Rd, DGJS Campus at 1 Jordan Rd (GLB),
//      Kowloon Cricket Club, Parkes St Dairy Cafe, National Court
//      Curved Corner Mansion, Temple St Night Market, Jordan MTR
//   3. Tsim Sha Tsui (尖沙咀): Nathan Rd Golden Mile, Park Lane
//      Shopper's Boulevard, Kowloon Park, Mosque (GLB), St Andrew's
//      (GLB), iSQUARE, Chungking Mansions, Peninsula (GLB), 1881
//      Heritage (GLB), Harbour City, Clock Tower (GLB), Star Ferry
//      Pier (GLB), Cultural Centre (GLB), Space Museum (GLB),
//      HKMoA, K11 MUSEA (GLB), Avenue of Stars, TST MTR
//   4. Central (中環 · Hong Kong Island): Cross Victoria Harbour
//      by Star Ferry or MTR! Central Pier 7 (GLB), Observation
//      Wheel, Two IFC (GLB), Jardine House, Statue Sq, HSBC (GLB),
//      Bank of China Tower (GLB), HKCEC, Ding-Ding Tramway &
//      layered Victoria Peak + Lion Rock mountain ridges!
//
// Zero-Flicker Mobile Engineering:
//   • Segmented non-overlapping road & HK yellow-box junction
//     geometry (zero coplanar intersection z-fighting on iPhone!)
//   • Strict vertical elevation hierarchy (-0.08m ground, 0.00m
//     carriageway, 0.032m polygonOffset crosswalks, 0.06m plazas,
//     0.13m raised HK brick sidewalks)
//   • Anisotropic mipmapped textures & non-HDR material colors
//   • World-space scaled building UVs + concrete roof materials
// ============================================================
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { addLandmarks, addSign, addHkStreetSign, signTexture, SIGN_DUAL_GEO, loadHeroGlb, loadGlbTemplate, LANDMARK_ZONES } from './landmarks.js';
import { LOW_FX, pointLight } from './quality.js';
import { UpdateScheduler } from './systems/update-scheduler.js';
import { WEST_PARK, waterBarriers } from './systems/harbour-route.js';
import { westernHarbour } from './art/western-harbour.js';
import { createStarFerryExterior, crossingGeometry, createHongKongRidge, createPeakTowerExterior } from './art/hk-landmark-models.js';
import { createTempleStreetGate, createStreetMarket, MARKET_PITCHES } from './art/heritage-streets.js';

export const MAP = {
  minX: -108, maxX: 96,
  minZ: -234, maxZ: 290,     // Kowloon: -234..130 | Island: 216..290, with the western park extending to 201
};

const rng = (() => { let s = 1337; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

let MAX_ANISO = 4;

// ------------------------------------------------------------
// Authentic Hong Kong architectural façade textures (cached, tileable!)
// ------------------------------------------------------------
const buildingTexCache = new Map();
export function buildingTexture(baseColor, litRatio = 0.55, style = 'mosaic') {
  const cacheKey = `${baseColor}|${litRatio}|${style}`;
  if (buildingTexCache.has(cacheKey)) return buildingTexCache.get(cacheKey);

  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = baseColor;
  g.fillRect(0, 0, 256, 512);

  // Subtle Hong Kong tropical weathering & concrete/mosaic tile grid
  const shade = g.createLinearGradient(0, 0, 256, 512);
  shade.addColorStop(0, 'rgba(255,255,255,.09)');
  shade.addColorStop(0.5, 'rgba(0,0,0,.04)');
  shade.addColorStop(1, 'rgba(0,0,0,.20)');
  g.fillStyle = shade;
  g.fillRect(0, 0, 256, 512);

  if (style === 'mosaic' || style === 'tonglau') {
    g.strokeStyle = 'rgba(255,255,255,0.09)';
    g.lineWidth = 1;
    for (let y = 0; y < 512; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
    for (let x = 0; x < 256; x += 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); }
  }

  let localSeed = [...cacheKey].reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7) >>> 0;
  const nextRand = () => ((localSeed = (localSeed * 1664525 + 1013904223) >>> 0) / 4294967296);

  const litColors = ['#ffe39e', '#fff1cc', '#bfe6ff', '#ffd584', '#e9f7ff'];
  const rowStep = style === 'curtain' ? 32 : 36;
  const colStep = style === 'curtain' ? 28 : 32;

  for (let y = 12; y < 496; y += rowStep) {
    // Concrete sun-breaker ledge / spandrel band
    g.fillStyle = style === 'curtain' ? 'rgba(185,220,250,.22)' : 'rgba(32,30,36,.30)';
    g.fillRect(0, y + rowStep - 7, 256, 4);

    for (let x = 10; x < 246; x += colStep) {
      g.fillStyle = style === 'curtain' ? 'rgba(12,26,44,.70)' : 'rgba(26,24,30,.58)';
      g.fillRect(x - 2, y - 2, 22, 22);

      const isLit = nextRand() < litRatio;
      if (isLit) {
        g.fillStyle = litColors[(nextRand() * litColors.length) | 0];
      } else {
        g.fillStyle = style === 'curtain' ? '#1c3e5c' : '#212b3d';
      }
      g.fillRect(x, y, 18, 18);

      // HK window mullion grille + sky reflection
      g.fillStyle = 'rgba(255,255,255,.28)';
      g.fillRect(x + 2, y + 2, 3, 14);
      g.fillStyle = 'rgba(30,35,45,.48)';
      g.fillRect(x + 8, y, 2, 18);

      // Split-type HK window AC unit under residential windows
      if (style !== 'curtain' && nextRand() < 0.36) {
        g.fillStyle = '#d8dce4';
        g.fillRect(x + 2, y + 17, 11, 6);
        g.fillStyle = '#4e5562';
        g.fillRect(x + 3, y + 18, 6, 4);
      }
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = MAX_ANISO;
  tex.colorSpace = THREE.SRGBColorSpace;
  buildingTexCache.set(cacheKey, tex);
  return tex;
}

function hkRetailPodiumTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 128;
  const g = c.getContext('2d');
  // Dark granite colonnade + brass fascia + glowing HK street-level shopfronts!
  g.fillStyle = '#2a2e3a';
  g.fillRect(0, 0, 512, 128);
  g.fillStyle = '#3d4354';
  g.fillRect(0, 0, 512, 18);

  const fasciaColors = ['#9e2430', '#1b4d7e', '#1f6b48', '#b87618', '#522d78', '#8c3b1e'];
  const winColors = ['#fff2c6', '#ffe49e', '#e6f6ff', '#ffebba'];
  for (let i = 0; i < 6; i++) {
    const sx = i * 85 + 6;
    // Signboard fascia band above shop
    g.fillStyle = fasciaColors[i % fasciaColors.length];
    g.fillRect(sx, 22, 74, 24);
    g.strokeStyle = '#ffd670';
    g.lineWidth = 2;
    g.strokeRect(sx + 2, 24, 70, 20);
    // Warm illuminated shopfront display window
    g.fillStyle = winColors[i % winColors.length];
    g.fillRect(sx + 3, 52, 68, 68);
    // Merchandise / shelf silhouettes inside shop window
    g.fillStyle = 'rgba(90,55,25,0.28)';
    g.fillRect(sx + 8, 86, 24, 28);
    g.fillRect(sx + 40, 78, 24, 36);
    // Mullion door frame
    g.fillStyle = '#2c3240';
    g.fillRect(sx + 34, 52, 4, 68);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = MAX_ANISO;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function concreteRoofTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#7e838c';
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = '#9aa0aa';
  g.lineWidth = 8;
  g.strokeRect(4, 4, 120, 120);
  g.strokeStyle = 'rgba(45,48,54,0.28)';
  g.lineWidth = 1.5;
  for (let i = 32; i < 128; i += 32) {
    g.beginPath(); g.moveTo(i, 8); g.lineTo(i, 120); g.stroke();
    g.beginPath(); g.moveTo(8, i); g.lineTo(120, i); g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = MAX_ANISO;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function roadTexture(vertical) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  // Rich realistic HK dark asphalt (never washed-out grey!)
  g.fillStyle = '#2d323b';
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 1400; i++) {
    const v = 38 + ((i * 37) % 24);
    g.fillStyle = `rgba(${v},${v + 1},${v + 4},0.07)`;
    g.fillRect((i * 73) % 512, (i * 151) % 512, 2 + (i % 3), 2 + ((i >> 2) % 2));
  }

  // Subtle tyre wear tracks per lane
  g.fillStyle = 'rgba(18,20,26,0.18)';
  if (vertical) {
    g.fillRect(96, 0, 64, 512);
    g.fillRect(352, 0, 64, 512);
  } else {
    g.fillRect(0, 96, 512, 64);
    g.fillRect(0, 352, 512, 64);
  }

  // Authentic HK Transport Dept markings:
  // 1) Double-yellow no-stopping kerb lines along edges
  g.strokeStyle = '#eab93b';
  g.lineWidth = 5;
  if (vertical) {
    for (const x of [16, 26, 486, 496]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); }
  } else {
    for (const y of [16, 26, 486, 496]) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
  }

  // 2) Crisp dual central white divider + dashed lane lines
  g.strokeStyle = '#eef1f6';
  g.lineWidth = 5;
  if (vertical) {
    g.beginPath(); g.moveTo(251, 0); g.lineTo(251, 512); g.moveTo(261, 0); g.lineTo(261, 512); g.stroke();
    g.setLineDash([44, 36]);
    g.beginPath(); g.moveTo(132, 0); g.lineTo(132, 512); g.moveTo(380, 0); g.lineTo(380, 512); g.stroke();
  } else {
    g.beginPath(); g.moveTo(0, 251); g.lineTo(512, 251); g.moveTo(0, 261); g.lineTo(512, 261); g.stroke();
    g.setLineDash([44, 36]);
    g.beginPath(); g.moveTo(0, 132); g.lineTo(512, 132); g.moveTo(0, 380); g.lineTo(512, 380); g.stroke();
  }
  g.setLineDash([]);

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = MAX_ANISO;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function junctionBoxTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#2b3039';
  g.fillRect(0, 0, 256, 256);

  // Iconic Hong Kong Yellow Box Junction ("黃格仔路口") hatched diamond grid!
  g.save();
  g.beginPath();
  g.rect(28, 28, 200, 200);
  g.clip();
  g.strokeStyle = 'rgba(236, 190, 56, 0.78)';
  g.lineWidth = 6;
  for (let k = -256; k <= 512; k += 36) {
    g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 256, 256); g.stroke();
    g.beginPath(); g.moveTo(k + 256, 0); g.lineTo(k, 256); g.stroke();
  }
  g.restore();
  g.strokeStyle = 'rgba(236, 190, 56, 0.88)';
  g.lineWidth = 6;
  g.strokeRect(28, 28, 200, 200);

  // White stop lines on all 4 approaches
  g.strokeStyle = '#f0f2f7';
  g.lineWidth = 7;
  g.strokeRect(8, 8, 240, 240);

  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = MAX_ANISO;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function sidewalkBrickTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  // Classic Hong Kong Highways Dept pinkish-terracotta interlocking clay paving blocks!
  g.fillStyle = '#b4877e';
  g.fillRect(0, 0, 256, 256);
  for (let y = 0, row = 0; y < 256; y += 16, row++) {
    const off = (row % 2) * 16;
    for (let x = -16 + off; x < 256; x += 32) {
      g.fillStyle = ((x + row * 11) % 3 === 0) ? '#c2958b' : ((row % 2) ? '#aa7c73' : '#b88b82');
      g.fillRect(x + 1, y + 1, 30, 14);
    }
  }
  // Tactile yellow hazard strip down middle
  g.fillStyle = 'rgba(238, 202, 74, 0.65)';
  g.fillRect(118, 0, 20, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = MAX_ANISO;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function promenadeTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#a8968e'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 64) {
      g.fillStyle = ((x / 64 + y / 32) % 2 === 0) ? 'rgba(196,166,152,.38)' : 'rgba(150,144,146,.35)';
      g.fillRect(x + 2, y + 2, 60, 28);
    }
  }
  g.strokeStyle = 'rgba(65,58,56,.26)'; g.lineWidth = 2;
  for (let y = 0; y <= 256; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
  for (let x = 0; x <= 256; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
  const texture = new THREE.CanvasTexture(c);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(18, 2);
  texture.anisotropy = MAX_ANISO;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createSkyDomeTexture(mode = 'morning') {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  if (mode === 'morning') {
    grad.addColorStop(0.0, '#2468bf');
    grad.addColorStop(0.36, '#64acee');
    grad.addColorStop(0.50, '#cce8fc');
    grad.addColorStop(0.56, '#f6efe0');
    grad.addColorStop(1.0, '#8ba8c4');
  } else if (mode === 'sunset') {
    grad.addColorStop(0.0, '#232864');
    grad.addColorStop(0.28, '#6e4585');
    grad.addColorStop(0.45, '#e67865');
    grad.addColorStop(0.52, '#ffc978');
    grad.addColorStop(1.0, '#4a3556');
  } else {
    grad.addColorStop(0.0, '#070b22');
    grad.addColorStop(0.35, '#121b48');
    grad.addColorStop(0.50, '#28265c');
    grad.addColorStop(0.56, '#3a2a54');
    grad.addColorStop(1.0, '#0a0e24');
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 256);

  if (mode !== 'night') {
    g.fillStyle = mode === 'sunset' ? 'rgba(255,214,165,0.28)' : 'rgba(255,255,255,0.38)';
    for (let i = 0; i < 18; i++) {
      const cx = (i * 73) % 512;
      const cy = 84 + (i % 5) * 9;
      g.beginPath();
      g.ellipse(cx, cy, 28 + (i % 4) * 10, 6 + (i % 3) * 3, 0, 0, Math.PI * 2);
      g.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Helper: subtract a list of 1D intervals [[a0, a1], ...] from [start, end]
 * so intersecting road planes NEVER overlap!
 */
function subtractIntervals(start, end, cuts) {
  let segs = [[start, end]];
  for (const [c0, c1] of cuts) {
    const next = [];
    for (const [s0, s1] of segs) {
      if (c1 <= s0 || c0 >= s1) {
        next.push([s0, s1]);
      } else {
        if (c0 > s0 + 0.05) next.push([s0, c0]);
        if (c1 < s1 - 0.05) next.push([c1, s1]);
      }
    }
    segs = next;
  }
  return segs;
}

/**
 * Scales BoxGeometry UVs to real world meters so window grids never stretch!
 */
function makeWorldScaledBox(w, h, d, tileW = 13, tileH = 24) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  // BoxGeometry face order: +X (0..3), -X (4..7), +Y roof (8..11), -Y bot (12..15), +Z (16..19), -Z (20..23)
  const scaleFace = (offset, uScale, vScale) => {
    for (let i = offset; i < offset + 4; i++) {
      uv.setXY(i, uv.getX(i) * uScale, uv.getY(i) * vScale);
    }
  };
  const vTiles = Math.max(1, Math.round(h / tileH * 2) / 2);
  scaleFace(0, Math.max(0.5, d / tileW), vTiles);
  scaleFace(4, Math.max(0.5, d / tileW), vTiles);
  scaleFace(16, Math.max(0.5, w / tileW), vTiles);
  scaleFace(20, Math.max(0.5, w / tileW), vTiles);
  uv.needsUpdate = true;
  return geo;
}

// The skyline is beyond the player boundary. Bake walls sharing a façade
// material and bake the roofs separately (not six draw calls for every box).
function skylineBatch(name, roofMaterial, build) {
  const batches = new Map();
  function put(mat, geo) {
    if (!batches.has(mat)) batches.set(mat, []);
    batches.get(mat).push(geo);
  }
  build((mat, x, z, width, height, depth, tileW, tileH) => {
    const wall = makeWorldScaledBox(width, height, depth, tileW, tileH);
    const index = wall.index.array;
    // Retain only vertical BoxGeometry faces; ground hides the underside.
    wall.setIndex(wall.groups.filter(g => g.materialIndex !== 2 && g.materialIndex !== 3)
      .flatMap(g => Array.from(index.subarray(g.start, g.start + g.count))));
    wall.clearGroups();
    put(mat, wall.translate(x, height * 0.5 - 0.08, z));
    put(roofMaterial, new THREE.PlaneGeometry(width, depth).rotateX(-Math.PI / 2).translate(x, height - 0.08, z));
  });
  const group = new THREE.Group();
  group.name = name;
  for (const [mat, parts] of batches) {
    group.add(new THREE.Mesh(mergeGeometries(parts, false), mat));
    for (const geometry of parts) geometry.dispose();
  }
  return group;
}

// ============================================================
// Compressed game street grid, with real street names but no navigation-grade distances.
// ============================================================
export const ROADS = [
  // Yau Tsim Mong North-South spines (stopping flush at Salisbury Rd z=104.5!)
  { name: '彌敦道 Nathan Rd',          x: 0,   z: -67,  w: 16,  d: 343, vertical: true },
  { name: '廣東道/上海街 Canton Rd',   x: -62, z: -67,  w: 12,  d: 343, vertical: true },
  { name: '漆咸道南/公主道 Chatham',   x: 60,  z: -67,  w: 12,  d: 343, vertical: true },
  { name: '廟街 Temple St',            x: -28, z: -92,  w: 8,   d: 112, vertical: true },
  { name: '通菜街(女人街) Tung Choi',  x: 26,  z: -198, w: 8,   d: 52,  vertical: true },
  // Reclamation Street is the narrow frontage between the Fruit Market and old theatre.
  { name: '新填地街 Reclamation St',  x: -82.8,z: -161, w: 2.8, d: 26, vertical: true },
  // Yau Tsim Mong East-West avenues (spanning West Kowloon Xiqu to TST East)
  { name: '亞皆老街 Argyle St (旺角)', x: -3,  z: -216, w: 204, d: 13,  vertical: false },
  { name: '窩打老道 Waterloo Rd',      x: -3,  z: -174, w: 204, d: 12,  vertical: false },
  { name: '眾坊街 Public Square St',   x: -3,  z: -148, w: 204, d: 11,  vertical: false },
  { name: '甘肅街 Kansu St',           x: -3,  z: -114, w: 204, d: 11,  vertical: false },
  { name: '佐敦道 Jordan Rd',          x: -3,  z: -80,  w: 204, d: 13,  vertical: false },
  { name: '柯士甸道 Austin Rd',        x: -3,  z: -38,  w: 204, d: 12,  vertical: false },
  // West-side roads end at Canton Road; the east-side streets retain their own names.
  { name: '海防道 Haiphong Rd',        x: -34, z: 8,   w: 68, d: 10, vertical: false },
  { name: '金馬倫道 Cameron Rd',       x: 33,  z: 8,   w: 66, d: 10, vertical: false },
  { name: '北京道 Peking Rd',          x: -34, z: 52,  w: 68, d: 10, vertical: false },
  { name: '麼地道 Mody Rd',            x: 49.5,z: 52,  w: 99, d: 10, vertical: false },
  { name: '梳士巴利道 Salisbury Rd',   x: -3,  z: 98,   w: 204, d: 13,  vertical: false },
  // Central (Hong Kong Island) avenues
  { name: '民耀街 Man Yiu St',         x: -30, z: 254,  w: 10,  d: 68,  vertical: true },
  { name: '花園道 Garden Rd',          x: 35,  z: 254,  w: 10,  d: 68,  vertical: true },
  { name: '干諾道中/德輔道中 Central',  x: -3,  z: 246,  w: 185, d: 13,  vertical: false },
];

export const FERRY_PIERS = [
  { id: 'tst',      x: -86, z: 109, destX: -42, destZ: 231, name: '尖沙咀天星碼頭 TST Star Ferry Pier', destName: '中環7號碼頭 Central Pier 7' },
  { id: 'central',  x: -42, z: 230, destX: -86, destZ: 108, name: '中環7號碼頭 Central Pier 7', destName: '尖沙咀天星碼頭 TST Pier' },
  { id: 'tst-prom', x: -33, z: 122, destX: -42, destZ: 231, name: '海濱遊戲捷徑 Harbour Shortcut', destName: '中環7號碼頭 Central Pier 7' },
];

// ------------------------------------------------------------
// Yield at district boundaries, but finish the complete collision and map
// layout before play. Only optional GLB detail is allowed to arrive later.
export async function createWorld(scene, renderer = null, stage = () => {}) {
  await stage('sky');
  if (renderer && typeof renderer.capabilities?.getMaxAnisotropy === 'function') {
    MAX_ANISO = Math.min(8, Math.max(1, renderer.capabilities.getMaxAnisotropy()));
  }

  const world = {
    colliders: [],
    occluders: [],
    systems: new UpdateScheduler(['decorative', 'traffic', 'events']),
    minimapItems: [],
    vehicles: [],
    timeMode: 'morning',
  };
  const addCollider = (x, z, w, d, lowOnly = false) =>
    world.colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, lowOnly });

  // Victoria Harbour water boundary (blocks walking on water; camera glides freely over it!)
  world.colliders.push(...waterBarriers());

  // ---------------- Sky Dome / Fog / Lights / PBR Environment ----------------
  const hemi = new THREE.HemisphereLight(0x6b7ad9, 0x3a3050, 1.4);
  scene.add(hemi);
  const moon = new THREE.DirectionalLight(0xbfd0ff, 1.2);
  moon.position.set(-60, 110, -40);
  moon.castShadow = true;
  moon.shadow.mapSize.set(LOW_FX ? 1024 : 2048, LOW_FX ? 1024 : 2048);
  moon.shadow.camera.left = -125; moon.shadow.camera.right = 125;
  moon.shadow.camera.top = 150; moon.shadow.camera.bottom = -175;
  moon.shadow.camera.far = 380;
  moon.shadow.bias = -0.0004;
  moon.shadow.normalBias = 0.04;
  scene.add(moon);
  const warm = new THREE.DirectionalLight(0xffb070, 0.35);
  warm.position.set(50, 45, 60);
  scene.add(warm);
  const rim = new THREE.DirectionalLight(0x88a8ff, 0.22);
  rim.position.set(0, 35, 160);
  scene.add(rim);

  scene.background = new THREE.Color(0x87bce8);
  scene.fog = new THREE.Fog(0xb9d6ee, 145, 460);
  const nightOnly = [];
  const tintables = { roads: [], ground: null, groundCentral: null, walk: null, sun: null, skyDome: null };

  const skyTextures = {
    morning: createSkyDomeTexture('morning'),
    sunset: createSkyDomeTexture('sunset'),
    night: createSkyDomeTexture('night'),
  };
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(480, 28, 18),
    new THREE.MeshBasicMaterial({ map: skyTextures.morning, side: THREE.BackSide, fog: false, depthWrite: false }),
  );
  scene.add(skyDome);
  tintables.skyDome = skyDome;

  // PBR sky reflection environment (enabled on both desktop AND modern WebGL2 iPhones!)
  world.applyEnvironment = (targetRenderer) => {
    if (!targetRenderer || LOW_FX) return;
    try {
      const pmrem = new THREE.PMREMGenerator(targetRenderer);
      pmrem.compileEquirectangularShader();
      const envRT = pmrem.fromEquirectangular(skyTextures.morning);
      scene.environment = envRT.texture;
      scene.environmentIntensity = 0.62;
      pmrem.dispose();
    } catch { /* graceful fallback */ }
  };
  if (renderer) world.applyEnvironment(renderer);

  {
    const sun = new THREE.Mesh(new THREE.SphereGeometry(9, 14, 12),
      new THREE.MeshBasicMaterial({ color: 0xfff1c2, fog: false }));
    sun.position.set(80, 135, 60); scene.add(sun);
    tintables.sun = sun;
  }

  world.setTimeOfDay = (mode) => {
    const resolved = (mode === 'sunset' || mode === 'night') ? mode : 'morning';
    world.timeMode = resolved;
    world.isMorning = resolved === 'morning';
    if (tintables.skyDome) tintables.skyDome.material.map = skyTextures[resolved];

    if (resolved === 'morning') {
      scene.background.set(0x8ec3ee);
      scene.fog.color.set(0xc6dff2);
      scene.fog.near = 150; scene.fog.far = 470;
      hemi.color.set(0xdcedff); hemi.groundColor.set(0x9a9284); hemi.intensity = 1.95;
      moon.color.set(0xfff5e0); moon.intensity = 2.35;
      moon.position.set(75, 125, 45);
      warm.color.set(0xffcfa0); warm.intensity = 0.22;
      rim.color.set(0xffe4b8); rim.intensity = 0.25;
      tintables.ground?.color.set(0xbab4aa);
      tintables.groundCentral?.color.set(0xbdb7ad);
      tintables.walk?.color.set(0xffffff);
      // Normal non-HDR color prevents asphalt blowout & pixel shimmer on iOS GPUs!
      tintables.roads.forEach(m => m.color.set(0xffffff));
      if (tintables.sun) {
        tintables.sun.material.color.set(0xfff6cf);
        tintables.sun.position.set(95, 145, 70);
        tintables.sun.scale.setScalar(1.3);
      }
    } else if (resolved === 'sunset') {
      scene.background.set(0xd97d64);
      scene.fog.color.set(0xe49d7c);
      scene.fog.near = 125; scene.fog.far = 430;
      hemi.color.set(0xffcaa2); hemi.groundColor.set(0x5c4654); hemi.intensity = 1.65;
      moon.color.set(0xffae6b); moon.intensity = 2.15;
      moon.position.set(-95, 65, 130);
      warm.color.set(0xff7e5f); warm.intensity = 0.52;
      rim.color.set(0xc992ff); rim.intensity = 0.30;
      tintables.ground?.color.set(0x9e8c88);
      tintables.groundCentral?.color.set(0x9e8c88);
      tintables.walk?.color.set(0xe6cfc8);
      tintables.roads.forEach(m => m.color.set(0xe2cac0));
      if (tintables.sun) {
        tintables.sun.material.color.set(0xff9f59);
        tintables.sun.position.set(-120, 58, 185);
        tintables.sun.scale.setScalar(1.65);
      }
    } else {
      scene.background.set(0x11173b);
      scene.fog.color.set(0x151c45);
      scene.fog.near = 105; scene.fog.far = 380;
      hemi.color.set(0x6b7ad9); hemi.groundColor.set(0x3a3050); hemi.intensity = LOW_FX ? 1.8 : 1.45;
      moon.color.set(0xbfd0ff); moon.intensity = 1.25;
      moon.position.set(-60, 105, -40);
      warm.color.set(0xffb070); warm.intensity = 0.38;
      rim.color.set(0x88a8ff); rim.intensity = 0.22;
      tintables.ground?.color.set(0x525870);
      tintables.groundCentral?.color.set(0x525870);
      tintables.walk?.color.set(0x868ca4);
      tintables.roads.forEach(m => m.color.set(0x8e95ad));
      if (tintables.sun) {
        tintables.sun.material.color.set(0xe8eefc);
        tintables.sun.position.set(-80, 135, -50);
        tintables.sun.scale.setScalar(.6);
      }
    }
    nightOnly.forEach(o => { o.visible = resolved !== 'morning'; });
  };

  world.setMorning = (on) => world.setTimeOfDay(on ? 'morning' : 'night');

  // Night stars
  {
    const n = 380, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = rng() * Math.PI * 2, r = 280 + rng() * 160;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = 75 + rng() * 190;
      pos[i * 3 + 2] = Math.sin(a) * r;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const stars = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.7, sizeAttenuation: false }));
    scene.add(stars);
    nightOnly.push(stars);
  }

  await stage('roads');
  // ---------------- Kowloon & Central Base Land Masses (y = -0.08m -> ZERO Z-fighting with roads!) ----------------
  const pavementTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#8b8584'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 32) {
      for (let x = 0; x < 256; x += 32) {
        g.fillStyle = ((x + y) % 64 === 0) ? 'rgba(176,148,140,.22)' : 'rgba(130,132,138,.18)';
        g.fillRect(x + 1, y + 1, 30, 30);
      }
    }
    g.strokeStyle = 'rgba(42,40,46,.25)'; g.lineWidth = 2;
    for (let y = 0; y <= 256; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
    for (let x = 0; x <= 256; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(36, 42);
    t.anisotropy = MAX_ANISO;
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(340, 384),
    new THREE.MeshStandardMaterial({ map: pavementTex, color: 0xbab4aa, roughness: 0.92 }));
  tintables.ground = ground.material;
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(-10, -0.08, -56);
  ground.receiveShadow = true;
  scene.add(ground);

  const groundCentral = new THREE.Mesh(
    new THREE.PlaneGeometry(290, 98),
    new THREE.MeshStandardMaterial({ map: pavementTex, color: 0xbdb7ad, roughness: 0.92 }));
  tintables.groundCentral = groundCentral.material;
  groundCentral.rotation.x = -Math.PI / 2;
  groundCentral.position.set(0, -0.08, 265);
  groundCentral.receiveShadow = true;
  scene.add(groundCentral);

  // ---------------- ZERO-FLICKER Segmented HK Road & Yellow-Box Junction Network ----------------
  {
    const vRoads = ROADS.filter(r => r.vertical);
    const hRoads = ROADS.filter(r => !r.vertical);
    const vGeos = [];
    const hGeos = [];
    const jGeos = [];

    for (const vr of vRoads) {
      const zStart = vr.z - vr.d * 0.5;
      const zEnd = vr.z + vr.d * 0.5;
      const cuts = [];
      for (const hr of hRoads) {
        const ix0 = Math.max(vr.x - vr.w * 0.5, hr.x - hr.w * 0.5);
        const ix1 = Math.min(vr.x + vr.w * 0.5, hr.x + hr.w * 0.5);
        const iz0 = Math.max(zStart, hr.z - hr.d * 0.5);
        const iz1 = Math.min(zEnd, hr.z + hr.d * 0.5);
        if (ix1 > ix0 + 0.1 && iz1 > iz0 + 0.1) {
          cuts.push([iz0, iz1]);
          // Dedicated non-overlapping HK Yellow-Box Junction quad!
          const jw = ix1 - ix0, jd = iz1 - iz0;
          const jg = new THREE.PlaneGeometry(jw, jd);
          jg.rotateX(-Math.PI / 2);
          jg.translate((ix0 + ix1) * 0.5, 0.0, (iz0 + iz1) * 0.5);
          jGeos.push(jg);
        }
      }
      for (const [s0, s1] of subtractIntervals(zStart, zEnd, cuts)) {
        const len = s1 - s0;
        const g = new THREE.PlaneGeometry(vr.w, len);
        const uv = g.attributes.uv;
        const vRep = len / 18;
        for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * vRep);
        g.rotateX(-Math.PI / 2);
        g.translate(vr.x, 0.0, (s0 + s1) * 0.5);
        vGeos.push(g);
      }
    }

    for (const hr of hRoads) {
      const xStart = hr.x - hr.w * 0.5;
      const xEnd = hr.x + hr.w * 0.5;
      const cuts = [];
      for (const vr of vRoads) {
        const ix0 = Math.max(xStart, vr.x - vr.w * 0.5);
        const ix1 = Math.min(xEnd, vr.x + vr.w * 0.5);
        const iz0 = Math.max(hr.z - hr.d * 0.5, vr.z - vr.d * 0.5);
        const iz1 = Math.min(hr.z + hr.d * 0.5, vr.z + vr.d * 0.5);
        if (ix1 > ix0 + 0.1 && iz1 > iz0 + 0.1) {
          cuts.push([ix0, ix1]);
        }
      }
      for (const [s0, s1] of subtractIntervals(xStart, xEnd, cuts)) {
        const len = s1 - s0;
        const g = new THREE.PlaneGeometry(len, hr.d);
        const uv = g.attributes.uv;
        const uRep = len / 18;
        for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * uRep);
        g.rotateX(-Math.PI / 2);
        g.translate((s0 + s1) * 0.5, 0.0, hr.z);
        hGeos.push(g);
      }
    }

    const roadMatV = new THREE.MeshStandardMaterial({ map: roadTexture(true), roughness: 0.88 });
    const roadMatH = new THREE.MeshStandardMaterial({ map: roadTexture(false), roughness: 0.88 });
    const juncMat = new THREE.MeshStandardMaterial({ map: junctionBoxTexture(), roughness: 0.88 });
    tintables.roads.push(roadMatV, roadMatH, juncMat);

    const meshV = new THREE.Mesh(mergeGeometries(vGeos, false), roadMatV);
    const meshH = new THREE.Mesh(mergeGeometries(hGeos, false), roadMatH);
    const meshJ = new THREE.Mesh(mergeGeometries(jGeos, false), juncMat);
    meshV.receiveShadow = meshH.receiveShadow = meshJ.receiveShadow = true;
    scene.add(meshV, meshH, meshJ);
  }

  // ---------------- Authentic HK Bilingual Street Nameplates ----------------
  const streetSigns = [
    ['亞皆老街', 'ARGYLE STREET', -16, -208.5, 0],
    ['窩打老道', 'WATERLOO ROAD', 18, -167.2, 0],
    ['彌敦道', 'NATHAN ROAD', 10.2, -186, -Math.PI / 2],
    ['彌敦道', 'NATHAN ROAD', 10.2, -72, -Math.PI / 2],
    ['彌敦道', 'NATHAN ROAD', -10.2, 16, Math.PI / 2],
    ['佐敦道', 'JORDAN ROAD', 20, -72.8, 0],
    ['覺士道', "COX'S ROAD", 52, -72.8, 0],
    ['眾坊街', 'PUBLIC SQUARE ST', -18, -141.5, 0],
    ['海防道', 'HAIPHONG ROAD', -16, 13.8, 0],
    ['梳士巴利道', 'SALISBURY ROAD', -14, 105.2, Math.PI],
    ['廣東道', 'CANTON ROAD', -55.2, 20, -Math.PI / 2],
    ['德輔道中', 'DES VOEUX RD CENTRAL', -16, 239, 0],
  ];
  for (const [zh, en, sx, sz, sry] of streetSigns) {
    addHkStreetSign(scene, zh, en, sx, sz, sry);
  }

  await stage('homes');
  // ---------------- Authentic Hong Kong Composite Mansions & Curved-Corner Tong Lau ----------------
  const hkStyles = [
    ['#cfc2ad', 0.58, 'mosaic'],   // Warm cream/buff HK composite mansion
    ['#9bb7af', 0.54, 'mosaic'],   // Classic HK seafoam/jade ceramic mosaic tile
    ['#caa296', 0.56, 'mosaic'],   // HK dusty rose/terracotta mosaic tile
    ['#aeb8c8', 0.60, 'mosaic'],   // Cool slate-grey concrete residential
    ['#dcd0b6', 0.52, 'tonglau'],  // Post-war Tong Lau shophouse ochre
    ['#264564', 0.68, 'curtain'],  // Ginza-style commercial glass tower
  ];
  const sharedBuildMats = hkStyles.map(([col, lit, st]) => new THREE.MeshStandardMaterial({
    map: buildingTexture(col, lit, st),
    roughness: st === 'curtain' ? 0.22 : 0.78,
    metalness: st === 'curtain' ? 0.62 : 0.08,
  }));
  const roofConcreteMat = new THREE.MeshStandardMaterial({ map: concreteRoofTexture(), roughness: 0.90 });
  const retailPodMat = new THREE.MeshStandardMaterial({
    map: hkRetailPodiumTexture(),
    roughness: 0.52,
    emissive: 0x3b2c14,
    emissiveIntensity: 0.35,
  });
  const roofHutM = new THREE.MeshStandardMaterial({ color: 0x8d959e, roughness: 0.85 });

  // Signature Rounded-Corner Hong Kong Composite Mansions (轉角唐樓 / 立信大廈 / 裕華國貨 style!)
  // Placed at real Nathan Rd / Jordan Rd / Haiphong Rd / Peking Rd intersections!
  const cornerMansions = [
    { x: -16.5, z: -227.0, w: 13.0, d: 12.0, h: 30, matIdx: 5, sign: '惠豐中心 Wai Fung',   sCol: '#8be9ff', sBg: '#142648' },
    { x: 16.5,  z: -185.0, w: 11.5, d: 12.0, h: 28, matIdx: 0, sign: '信和中心 Sino Ctr',   sCol: '#ff9ec2', sBg: '#32183a' },
    { x: -16.5, z: -94.0,  w: 12.5, d: 13.5, h: 27, matIdx: 0, sign: '立信大廈 National Ct', sCol: '#ffd35c', sBg: '#243060' },
    { x: 17.5,  z: -127.0, w: 13.0, d: 13.5, h: 25, matIdx: 2, sign: '裕華國貨 Yue Hwa',     sCol: '#ffd35c', sBg: '#8c1d24' },
    { x: 17.5,  z: 22.0,   w: 13.0, d: 13.5, h: 30, matIdx: 1, sign: '美麗華商場 Mira Arcade', sCol: '#7dffb2', sBg: '#18322c' },
    { x: -16.5, z: 65.0,   w: 12.5, d: 13.0, h: 28, matIdx: 4, sign: '金域大廈 Golden Mile', sCol: '#ffae5c', sBg: '#2b1e16' },
  ];
  const cornerZones = [];
  const cornerFbGeo = new THREE.BoxGeometry(1, 1, 1);
  for (const cm of cornerMansions) {
    const g = new THREE.Group();
    const hw = cm.w * 0.5, hd = cm.d * 0.5;
    const fb = new THREE.Group();
    const fbMesh = new THREE.Mesh(cornerFbGeo, sharedBuildMats[cm.matIdx]);
    fbMesh.scale.set(cm.w, cm.h, cm.d);
    fbMesh.position.y = cm.h * 0.5;
    fbMesh.castShadow = fbMesh.receiveShadow = true;
    fb.add(fbMesh);
    g.add(fb);
    loadHeroGlb('assets/buildings/hk-corner-curved.glb', g, fb, (root) => {
      root.scale.set(cm.w / 10.0, cm.h / 27.8, cm.d / 10.0);
    });

    g.position.set(cm.x, 0, cm.z);
    g.rotation.y = cm.x < 0 ? 0 : Math.PI;
    scene.add(g);
    addCollider(cm.x, cm.z, cm.w + 0.4, cm.d + 0.4);
    world.occluders.push({ minX: cm.x - hw - 0.5, maxX: cm.x + hw + 0.5, minZ: cm.z - hd - 0.5, maxZ: cm.z + hd + 0.5, group: g });
    world.minimapItems.push({ x: cm.x, z: cm.z, color: '#6b7599', r: 4 });
    const faceSignX = cm.x < 0 ? cm.x + hw + 0.4 : cm.x - hw - 0.4;
    addSign(scene, cm.sign, faceSignX, 6.4, cm.z, 8.2, cm.sCol, cm.x < 0 ? Math.PI / 2 : -Math.PI / 2, cm.sBg);
    cornerZones.push({ minX: cm.x - hw - 2, maxX: cm.x + hw + 2, minZ: cm.z - hd - 2, maxZ: cm.z + hd + 2 });
  }

  const blocks = [
    // Mong Kok dense commercial & Sneaker/Goldfish St blocks (z = -234..-181)
    { x0: -54, x1: -26, z0: -234, z1: -223 },
    { x0: 14,  x1: 52,  z0: -234, z1: -223 },
    { x0: -54, x1: -43, z0: -206, z1: -182 },
    { x0: 34,  x1: 53,  z0: -206, z1: -182 },
    { x0: 68,  x1: 92,  z0: -206, z1: -182 },
    { x0: -96, x1: -70, z0: -206, z1: -182 },
    // Yau Ma Tei blocks (Waterloo Rd -> Jordan Rd)
    { x0: -54, x1: -12, z0: -166, z1: -155 },
    { x0: 12,  x1: 52,  z0: -166, z1: -155 },
    { x0: 68,  x1: 92,  z0: -166, z1: -155 },
    { x0: 20,  x1: 52,  z0: -140, z1: -121 },
    { x0: 68,  x1: 90,  z0: -140, z1: -121 },
    // Jordan & West of Nathan
    { x0: -52, x1: -12, z0: -106, z1: -88 },
    { x0: -52, x1: -36, z0: -72,  z1: -46 },
    { x0: -54, x1: -12, z0: 15,   z1: 45 },
    { x0: -54, x1: -12, z0: 59,   z1: 90 },
    // East of Nathan (around DGJS, Kimberley Rd, TST)
    { x0: 12,  x1: 52,  z0: -72,  z1: -46 },
    { x0: 12,  x1: 52,  z0: -30,  z1: 1 },
    { x0: 12,  x1: 52,  z0: 15,   z1: 45 },
    { x0: 12,  x1: 52,  z0: 59,   z1: 90 },
    // East of Chatham (TST East)
    { x0: 68,  x1: 90,  z0: -72,  z1: -46 },
    { x0: 68,  x1: 90,  z0: 15,   z1: 45 },
    { x0: 68,  x1: 90,  z0: 59,   z1: 90 },
    // Central Commercial Blocks (south of Des Voeux Rd)
    { x0: -90, x1: -62, z0: 256,  z1: 284 },
    { x0: 62,  x1: 88,  z0: 256,  z1: 284 },
  ];

  const exclusions = [...LANDMARK_ZONES, ...cornerZones];
  // Bamboo scaffolding block reserve
  exclusions.push({ minX: -51, maxX: -37, minZ: -64, maxZ: -50 });
  for (const s of CHEST_SPOTS) {
    exclusions.push({ minX: s.x - 4.2, maxX: s.x + 4.2, minZ: s.z - 4.2, maxZ: s.z + 4.2 });
  }
  const overlapsExclusion = (x0, x1, z0, z1) =>
    exclusions.some(e => x0 < e.maxX && x1 > e.minX && z0 < e.maxZ && z1 > e.minZ);

  const facadeDetails = [];
  const roofTanks = [];
  const roofHuts = [];
  const awnings = [];
  const shopColors = [0x9e2a36, 0x1e527a, 0x246b4c, 0xb8741e, 0x42306e, 0x9c5c18];

  const MODULAR_BLD_ARCHETYPES = [
    { url: 'assets/buildings/hk-tonglau.glb',            baseH: 19.5, lots: [] }, // 0: Post-war Tong Lau
    { url: 'assets/buildings/hk-composite-a.glb',        baseH: 26.8, lots: [] }, // 1: Composite Mansion A
    { url: 'assets/buildings/hk-composite-b.glb',        baseH: 32.8, lots: [] }, // 2: Composite Mansion B
    { url: 'assets/buildings/hk-ginza-tower.glb',        baseH: 36.8, lots: [] }, // 3: Glass Ginza Tower
    { url: 'assets/buildings/hk-corner-curved.glb',      baseH: 27.8, lots: [] }, // 4: Curved Corner Mansion
    { url: 'assets/buildings/hk-pencil-tower.glb',       baseH: 38.2, lots: [] }, // 5: Slim HK Pencil Tower
    { url: 'assets/buildings/hk-bamboo-reno.glb',        baseH: 24.2, lots: [] }, // 6: Bamboo Scaffolding Reno
    { url: 'assets/buildings/hk-neon-commercial.glb',    baseH: 28.8, lots: [] }, // 7: Neon Commercial Podium
    { url: 'assets/buildings/hk-modern-office.glb',      baseH: 41.2, lots: [] }, // 8: Modern Curtain-Wall Office
    { url: 'assets/buildings/hk-heritage-shophouse.glb', baseH: 16.8, lots: [] }, // 9: Pre-War Verandah Shophouse
  ];
  const DISTRICT_POOLS = {
    central: [3, 5, 8, 8, 2],
    mk:      [7, 7, 1, 2, 3, 5, 6],
    ymt:     [0, 9, 1, 4, 6, 7],
    jordan:  [0, 1, 2, 4, 5, 9],
    tst:     [2, 3, 4, 5, 7, 8],
  };
  const allLots = [];

  for (const b of blocks) {
    let cx = b.x0;
    while (cx < b.x1 - 6) {
      let cz = b.z0;
      const w = 10.5 + rng() * 7.2;
      while (cz < b.z1 - 6) {
        const d = 10.5 + rng() * 7.2;
        if (cx + w > b.x1 || cz + d > b.z1) break;
        if (!overlapsExclusion(cx, cx + w, cz, cz + d)) {
          const isCentral = cz > 200;
          const rawH = isCentral ? (40 + rng() * 34) : (18 + rng() * 26);
          const bw = w - 2.0, bd = d - 2.0;
          const bx = cx + w / 2, bz = cz + d / 2;

          // Choose district-authentic Blender 4.2 modular HK building archetype across all 10 models!
          const pool = isCentral
            ? DISTRICT_POOLS.central
            : cz < -170
              ? DISTRICT_POOLS.mk
              : cz < -110
                ? DISTRICT_POOLS.ymt
                : cz < -35
                  ? DISTRICT_POOLS.jordan
                  : DISTRICT_POOLS.tst;
          const archIdx = pool[(rng() * pool.length) | 0];
          const h = archIdx === 9 ? (15 + rng() * 5.5) : archIdx === 0 ? (17 + rng() * 8.5) : rawH;
          const arch = MODULAR_BLD_ARCHETYPES[archIdx];
          const rotSteps = (rng() * 4) | 0;
          const swapXZ = (rotSteps % 2) === 1;
          const lot = {
            bx, bz, bw, bd, h,
            ry: rotSteps * (Math.PI * 0.5),
            sx: (swapXZ ? bd : bw) / 10.0,
            sy: h / arch.baseH,
            sz: (swapXZ ? bw : bd) / 10.0,
            instIdx: arch.lots.length,
            arch,
            ghost: null,
          };
          arch.lots.push(lot);
          allLots.push(lot);

          addCollider(bx, bz, bw + 0.55, bd + 0.55);
          world.occluders.push({
            minX: bx - bw * 0.5 - 0.4, maxX: bx + bw * 0.5 + 0.4,
            minZ: bz - bd * 0.5 - 0.4, maxZ: bz + bd * 0.5 + 0.4,
            lot,
          });
          world.minimapItems.push({ x: bx, z: bz, color: isCentral ? '#2c4d6e' : '#586488', r: 3 });

          if (awnings.length < 110) {
            const col = shopColors[(rng() * shopColors.length) | 0];
            if (Math.abs(bx) < 24) {
              const dirX = bx > 0 ? -1 : 1;
              awnings.push({ x: bx + dirX * (bw * 0.5 + 0.85), z: bz, sx: 1.4, sz: Math.min(7.5, bd - 1.2), color: col });
            } else {
              awnings.push({ x: bx, z: bz + (bd * 0.5 + 0.85), sx: Math.min(7.5, bw - 1.2), sz: 1.4, color: col });
            }
          }

          if (rng() < 0.45 && roofTanks.length < 44) {
            roofTanks.push({ x: bx + (rng() - 0.5) * 3, y: h + 1.0, z: bz + (rng() - 0.5) * 3 });
          }
          if (!isCentral && rng() < 0.38 && roofHuts.length < 30) {
            roofHuts.push({ x: bx - 1.1, y: h + 1.15, z: bz + 0.8, w: Math.min(4.6, bw * 0.5), d: Math.min(4.2, bd * 0.5) });
          }
          if (rng() < 0.45 && facadeDetails.length < 64) {
            facadeDetails.push({ x: bx + (bx > 0 ? -bw * 0.5 - 0.18 : bw * 0.5 + 0.18), y: 8.2, z: bz });
          }
        }
        cz += d + 1.4;
      }
      cx += w + 1.4;
    }
  }

  // Single-Draw-Call Instanced Fallback + GPU-Instanced Blender 4.2 Modular HK Buildings (~18 draw calls total for ~75 buildings!)
  if (allLots.length) {
    const fbInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), sharedBuildMats[0], allLots.length);
    const dummy = new THREE.Object3D();
    allLots.forEach((l, i) => {
      dummy.position.set(l.bx, l.h * 0.5, l.bz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(l.bw, l.h, l.bd);
      dummy.updateMatrix();
      fbInst.setMatrixAt(i, dummy.matrix);
    });
    scene.add(fbInst);

    let loadedArchetypes = 0;
    const ZERO_MAT = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const arch of MODULAR_BLD_ARCHETYPES) {
      if (!arch.lots.length) { loadedArchetypes++; continue; }
      loadGlbTemplate(arch.url).then((template) => {
        template.updateMatrixWorld(true);
        const subMeshes = [];
        template.traverse((node) => {
          if (node.isMesh) {
            subMeshes.push({ geo: node.geometry, mat: node.material, localMat: node.matrixWorld.clone() });
          }
        });
        arch.template = template;
        arch.instMeshes = subMeshes.map(({ geo, mat, localMat }) => {
          const im = new THREE.InstancedMesh(geo, mat, arch.lots.length);
          im.castShadow = true;
          im.receiveShadow = true;
          im.userData.localMat = localMat;
          scene.add(im);
          return im;
        });
        const lotMat = new THREE.Matrix4();
        const finalMat = new THREE.Matrix4();
        arch.lots.forEach((l, idx) => {
          dummy.position.set(l.bx, 0, l.bz);
          dummy.rotation.set(0, l.ry, 0);
          dummy.scale.set(l.sx, l.sy, l.sz);
          dummy.updateMatrix();
          lotMat.copy(dummy.matrix);
          l.matrices = arch.instMeshes.map((im) => {
            finalMat.multiplyMatrices(lotMat, im.userData.localMat);
            im.setMatrixAt(idx, finalMat);
            return finalMat.clone();
          });
          l.setOccluded = (faded) => {
            if (!arch.instMeshes) return;
            arch.instMeshes.forEach((im, mIdx) => {
              im.setMatrixAt(idx, faded ? ZERO_MAT : l.matrices[mIdx]);
              im.instanceMatrix.needsUpdate = true;
            });
            if (faded) {
              if (!l.ghost) {
                l.ghost = template.clone(true);
                l.ghost.position.set(l.bx, 0, l.bz);
                l.ghost.rotation.y = l.ry;
                l.ghost.scale.set(l.sx, l.sy, l.sz);
                l.ghost.traverse((n) => {
                  if (n.isMesh) {
                    const m = n.material.clone();
                    m.transparent = true;
                    m.opacity = 0.24;
                    m.depthWrite = false;
                    n.material = m;
                  }
                });
                scene.add(l.ghost);
              }
              l.ghost.visible = true;
            } else if (l.ghost) {
              l.ghost.visible = false;
            }
          };
        });
        arch.instMeshes.forEach((im) => { im.instanceMatrix.needsUpdate = true; });
        loadedArchetypes++;
        if (loadedArchetypes >= MODULAR_BLD_ARCHETYPES.length) {
          fbInst.visible = false;
          scene.remove(fbInst);
          fbInst.geometry.dispose();
        }
      }).catch(() => {});
    }
  }

  // Instanced architectural rooftop & street-level details (only 4 draw calls total!)
  if (facadeDetails.length) {
    const acUnits = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.45, 0.72, 1.15),
      new THREE.MeshStandardMaterial({ color: 0xd0d5de, roughness: .70, metalness: .22 }),
      facadeDetails.length);
    const dummy = new THREE.Object3D();
    facadeDetails.forEach((d, i) => { dummy.position.set(d.x, d.y, d.z); dummy.updateMatrix(); acUnits.setMatrixAt(i, dummy.matrix); });
    scene.add(acUnits);
  }
  if (roofTanks.length) {
    const tanks = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.95, 0.95, 2.0, 8),
      new THREE.MeshStandardMaterial({ color: 0x3b78a8, roughness: 0.55, metalness: 0.2 }),
      roofTanks.length);
    const dummy = new THREE.Object3D();
    roofTanks.forEach((t, i) => { dummy.position.set(t.x, t.y, t.z); dummy.updateMatrix(); tanks.setMatrixAt(i, dummy.matrix); });
    scene.add(tanks);
  }
  if (roofHuts.length) {
    const huts = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 2.3, 1), roofHutM, roofHuts.length);
    const dummy = new THREE.Object3D();
    roofHuts.forEach((h, i) => { dummy.position.set(h.x, h.y, h.z); dummy.scale.set(h.w, 1, h.d); dummy.updateMatrix(); huts.setMatrixAt(i, dummy.matrix); });
    scene.add(huts);
  }
  if (awnings.length) {
    const awningMesh = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 0.28, 1),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.68 }),
      awnings.length);
    const dummy = new THREE.Object3D();
    awnings.forEach((a, i) => {
      dummy.position.set(a.x, 4.45, a.z);
      dummy.scale.set(a.sx, 1, a.sz);
      dummy.updateMatrix();
      awningMesh.setMatrixAt(i, dummy.matrix);
      awningMesh.setColorAt(i, new THREE.Color(a.color));
    });
    if (awningMesh.instanceColor) awningMesh.instanceColor.needsUpdate = true;
    scene.add(awningMesh);
  }

  await stage('street');
  // ---------------- Two-Sided 3D Neon & LED Cantilevered Signboards over Nathan Rd ----------------
  const neonDefs = [
    { text: '百老匯電器', color: '#ff9a3c', z: -206 },
    { text: '波鞋街名店', color: '#5cffe8', z: -190 },
    { text: '金魚街水族', color: '#7db8ff', z: -162 },
    { text: '周大福珠寶', color: '#ffd35c', z: -132 },
    { text: '裕華國貨',   color: '#ff6b6b', z: -92 },
    { text: '翠華茶餐廳', color: '#ff7eb6', z: -68 },
    { text: '萬寧大藥房', color: '#7dffb2', z: -52 },
    { text: '六福珠寶',   color: '#ffd35c', z: -26 },
    { text: '莎莎化粧品', color: '#ff85c2', z: -8 },
    { text: '倫敦大酒樓', color: '#ffae42', z: 18 },
    { text: '佐敦道美食', color: '#c792ff', z: -82 },
    { text: '柏麗大道',   color: '#5cffe8', z: 46 },
    { text: '恭和堂龜苓膏', color: '#aaff5c', z: 66 },
    { text: '瑞士名錶行', color: '#ff8a5c', z: 80 },
    { text: '找換店 EXCHANGE', color: '#8be9ff', z: 32 },
  ];
  const bracketMat = new THREE.MeshStandardMaterial({ color: 0x3b4152, metalness: 0.5, roughness: 0.5 });
  const neonCaseInst = new THREE.InstancedMesh(new THREE.BoxGeometry(7.0, 3.3, 0.30), bracketMat, neonDefs.length);
  const neonTrussInst = new THREE.InstancedMesh(new THREE.BoxGeometry(4.2, 0.22, 0.22), bracketMat, neonDefs.length);
  const neonDummy = new THREE.Object3D();
  neonDefs.forEach((n, i) => {
    const side = i % 2 === 0 ? 1 : -1;
    const y = 7.8 + (i % 3) * 2.5;
    neonDummy.position.set(side * 9.0, y, n.z);
    neonDummy.rotation.set(0, 0, 0);
    neonDummy.updateMatrix();
    neonCaseInst.setMatrixAt(i, neonDummy.matrix);

    neonDummy.position.set(side * 11.6, y + 1.2, n.z);
    neonDummy.updateMatrix();
    neonTrussInst.setMatrixAt(i, neonDummy.matrix);

    const tex = signTexture(n.text, n.color, '#0a0c20', 48);
    const faceMat = new THREE.MeshBasicMaterial({
      map: tex,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const faces = new THREE.Mesh(SIGN_DUAL_GEO, faceMat);
    faces.scale.set(6.8, 3.1, 1.05);
    faces.position.set(side * 9.0, y, n.z);
    scene.add(faces);

    const glow = pointLight(new THREE.Color(n.color), 5, 16, 1.8);
    glow.position.set(side * 8.2, y, n.z);
    scene.add(glow);
  });
  scene.add(neonCaseInst, neonTrussInst);

  // ---------------- Iconic HK Pedestrian Guardrails, Litter Bins & KMB Bus Stops ----------------
  {
    const railSegs = [];
    const nathanRuns = [[-234, -225], [-204, -182], [-166, -155], [-141, -121], [-107, -88], [-72, -46], [-30, 1], [15, 45], [59, 90]];
    for (const [z0, z1] of nathanRuns) {
      for (const side of [-1, 1]) {
        for (let z = z0 + 2; z <= z1 - 2; z += 4.2) {
          railSegs.push({ x: side * 8.25, z, ry: Math.PI / 2 });
        }
      }
    }
    const instRail = new THREE.InstancedMesh(
      new THREE.BoxGeometry(3.6, 0.90, 0.10),
      new THREE.MeshStandardMaterial({ color: 0xe8ecf2, metalness: 0.45, roughness: 0.38 }),
      railSegs.length);
    const instTopBar = new THREE.InstancedMesh(
      new THREE.BoxGeometry(3.7, 0.11, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x232730, metalness: 0.5, roughness: 0.4 }),
      railSegs.length);
    const dummy = new THREE.Object3D();
    railSegs.forEach((r, i) => {
      dummy.position.set(r.x, 0.56, r.z); dummy.rotation.set(0, r.ry, 0); dummy.updateMatrix();
      instRail.setMatrixAt(i, dummy.matrix);
      dummy.position.set(r.x, 1.05, r.z); dummy.updateMatrix();
      instTopBar.setMatrixAt(i, dummy.matrix);
    });
    scene.add(instRail, instTopBar);

    const binSpots = [
      [10.2, -92], [-10.2, -62], [10.2, -22], [-10.2, 22], [10.2, 68],
      [-55, 32], [-35, 114], [22, 114], [-35, 234], [20, 240], [28, -85],
    ];
    const bins = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.32, 0.34, 0.95, 10),
      new THREE.MeshStandardMaterial({ color: 0xe8641c, roughness: 0.48 }),
      binSpots.length);
    binSpots.forEach(([bx, bz], i) => {
      dummy.position.set(bx, 0.58, bz); dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
      bins.setMatrixAt(i, dummy.matrix);
    });
    scene.add(bins);

    // KMB Red Bus Stop Shelters along Nathan Road + HK Postboxes & Newspaper Stalls!
    const busStops = [[10.6, -188], [9.9, -58], [-10.6, 28], [10.6, 74]]; // leave the church buttresses clear
    const kmbRed = new THREE.MeshStandardMaterial({ color: 0xc8242b, roughness: 0.42 });
    for (const [bx, bz] of busStops) {
      const stop = new THREE.Group();
      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.14, 4.4), kmbRed);
      roof.position.y = 2.75; stop.add(roof);
      const backGlass = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.4, 4.0),
        new THREE.MeshStandardMaterial({ color: 0x9ec8e4, transparent: true, opacity: 0.45 }));
      backGlass.position.set(bx > 0 ? 0.65 : -0.65, 1.45, 0); stop.add(backGlass);
      const lollipop = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6), kmbRed);
      lollipop.position.set(bx > 0 ? -0.6 : 0.6, 1.4, 2.5); stop.add(lollipop);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 12), kmbRed);
      disc.rotation.z = Math.PI / 2; disc.position.set(bx > 0 ? -0.6 : 0.6, 2.75, 2.5); stop.add(disc);
      stop.position.set(bx, 0, bz);
      scene.add(stop);
    }

    // Authentic HK Green & Purple Pillar Postboxes across 5 Districts (Instanced — 2 draw calls!)
    const postboxSpots = [
      [-10.4, -196], [-10.4, -132], [18.0, -88.2], [-10.4, -14], [10.4, 36], [-48, 108], [-16, 255],
    ];
    const pbBody = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.29, 0.30, 1.45, 12),
      new THREE.MeshStandardMaterial({ color: 0x1b7548, roughness: 0.42 }),
      postboxSpots.length);
    const pbBase = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.31, 0.32, 0.30, 12),
      new THREE.MeshStandardMaterial({ color: 0x562b7a, roughness: 0.45 }),
      postboxSpots.length);
    postboxSpots.forEach(([px, pz], i) => {
      dummy.position.set(px, 0.82, pz); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
      pbBody.setMatrixAt(i, dummy.matrix);
      dummy.position.set(px, 0.15, pz); dummy.updateMatrix();
      pbBase.setMatrixAt(i, dummy.matrix);
    });
    scene.add(pbBody, pbBase);

    // Central Elevated Walkway Bridge (中環行人天橋系統) & Heritage Tram Shelter!
    {
      const cBridge = new THREE.Group();
      const brSteel = new THREE.MeshStandardMaterial({ color: 0xd8e0ea, metalness: 0.55, roughness: 0.35 });
      const brGlass = new THREE.MeshStandardMaterial({ color: 0x7bc2e8, transparent: true, opacity: 0.42, roughness: 0.15 });
      const deck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.45, 21.0), brSteel);
      deck.position.set(0, 6.2, 0); cBridge.add(deck);
      const glassTunnel = new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.5, 20.6), brGlass);
      glassTunnel.position.set(0, 7.65, 0); cBridge.add(glassTunnel);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.30, 21.4), new THREE.MeshStandardMaterial({ color: 0x26486e, roughness: 0.4 }));
      roof.position.set(0, 9.0, 0); cBridge.add(roof);
      for (const bz of [-9.5, 9.5]) {
        for (const bx of [-1.7, 1.7]) {
          const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.30, 6.2, 8), brSteel);
          pier.position.set(bx, 3.1, bz); cBridge.add(pier);
        }
      }
      cBridge.position.set(-38, 0, 246);
      scene.add(cBridge);
      addSign(scene, '中環行人天橋 IFC Footbridge', -38, 9.5, 235.2, 8.8, '#8be9ff', Math.PI, '#162c4a');
    }
  }

  // ---------------- Street Lamps & Roadside Banyan Trees (Instanced!) ----------------
  {
    const lampSpots = [];
    for (let z = -155; z <= 90; z += 28) {
      lampSpots.push([10.5, z, 1], [-10.5, z, -1]);
    }
    for (let x = -90; x <= 85; x += 32) {
      if (Math.abs(x) > 12) lampSpots.push([x, 91, 1], [x, 238, 1]);
    }
    const postInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.11, 0.15, 6, 6),
      new THREE.MeshStandardMaterial({ color: 0x3c4254, metalness: 0.4 }),
      lampSpots.length);
    const bulbInst = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.28, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xffe2a8 }),
      lampSpots.length);
    const dummy = new THREE.Object3D();
    lampSpots.forEach(([lx, lz, facing], i) => {
      dummy.position.set(lx, 3, lz); dummy.updateMatrix(); postInst.setMatrixAt(i, dummy.matrix);
      dummy.position.set(lx + facing * -0.9, 6.0, lz); dummy.updateMatrix(); bulbInst.setMatrixAt(i, dummy.matrix);
    });
    scene.add(postInst, bulbInst);

    // Lush Hong Kong Urban Street Trees along Jordan Rd, Haiphong Rd, Salisbury Promenade & Central!
    const streetTreeSpots = [
      [14, -88], [26, -88], [46, -88], [-38, 14.5], [-48, 14.5],
      [-56, 108], [-34, 108], [-6, 108], [20, 108], [32, 108],
      [-28, 224], [12, 224], [36, 224], [-12, 258], [16, 258],
    ];
    const stTrunk = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.20, 0.28, 2.4, 7),
      new THREE.MeshStandardMaterial({ color: 0x5c432b, roughness: 0.9 }),
      streetTreeSpots.length);
    const stCrown = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(1.85, 1),
      new THREE.MeshStandardMaterial({ color: 0x338247, roughness: 0.85 }),
      streetTreeSpots.length);
    streetTreeSpots.forEach(([tx, tz], i) => {
      dummy.position.set(tx, 1.2, tz); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
      stTrunk.setMatrixAt(i, dummy.matrix);
      dummy.position.set(tx, 3.3, tz); dummy.scale.set(1.15, 0.85, 1.15); dummy.updateMatrix();
      stCrown.setMatrixAt(i, dummy.matrix);
    });
    stCrown.castShadow = true;
    scene.add(stTrunk, stCrown);
  }

  // ---------------- Kowloon Park (九龍公園 — Strictly inside block, raised cleanly at y = 0.06m!) ----------------
  {
    const grass = new THREE.Mesh(new THREE.BoxGeometry(39, 0.12, 29),
      new THREE.MeshStandardMaterial({ color: 0x398047, roughness: 0.92 }));
    grass.position.set(-34.5, 0.02, -16.5);
    grass.receiveShadow = true;
    scene.add(grass);
    world.minimapItems.push({ x: -34, z: -16, color: '#2f6b3c', r: 12 });

    const trunkM = new THREE.MeshStandardMaterial({ color: 0x6b4a2e });
    const leafM = new THREE.MeshStandardMaterial({ color: 0x38914a, roughness: 0.85 });
    const leafM2 = new THREE.MeshStandardMaterial({ color: 0x4ca65d, roughness: 0.85 });
    for (let i = 0; i < 16; i++) {
      const tx = -51 + rng() * 32, tz = -29 + rng() * 25;
      if (Math.hypot(tx + 33, tz + 10) < 6.8) continue;
      if (tx > -26 && tz > -13) continue;
      if (tx < -39 && tz > -17) continue;  // HDC blocks and the alley between them
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 2.2, 6), trunkM);
      trunk.position.y = 1.15; trunk.castShadow = true; tree.add(trunk);
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.6 + rng() * 0.8, 1), rng() > 0.5 ? leafM : leafM2);
      crown.position.y = 2.9 + rng() * 0.7; crown.castShadow = true; tree.add(crown);
      tree.position.set(tx, 0, tz);
      scene.add(tree);
      addCollider(tx, tz, 1.0, 1.0, true);
    }
    // Raised Stone-Rimmed Bird Lake / Flamingo Pond (y = 0.22 -> zero z-fighting!)
    const pondRim = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 6.0, 0.22, 24),
      new THREE.MeshStandardMaterial({ color: 0xc2b9aa, roughness: 0.8 }));
    pondRim.position.set(-33, 0.11, -10);
    scene.add(pondRim);
    const pond = new THREE.Mesh(new THREE.CylinderGeometry(5.35, 5.35, 0.06, 24),
      new THREE.MeshStandardMaterial({ color: 0x3288cc, roughness: 0.14, metalness: 0.55 }));
    pond.position.set(-33, 0.22, -10);
    scene.add(pond);

    const flamingoMat = new THREE.MeshToonMaterial({ color: 0xff8fb6 });
    for (let i = 0; i < 6; i++) {
      const fl = new THREE.Group();
      const bodyF = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), flamingoMat);
      bodyF.position.y = 0.7; bodyF.scale.set(1.2, 1, 1);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.6, 6), flamingoMat);
      neck.position.set(0.25, 1.05, 0); neck.rotation.z = -0.4;
      const head = new THREE.Mesh(new THREE.SphereGeometry(.08, 6, 6), flamingoMat);
      head.position.set(.42, 1.32, 0);
      const legF = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.7, 4), new THREE.MeshToonMaterial({ color: 0xe06a90 }));
      legF.position.y = 0.35;
      fl.add(bodyF, neck, head, legF);
      const a = rng() * Math.PI * 2, r = 1.8 + rng() * 2.4;
      fl.position.set(-33 + Math.cos(a) * r, 0.22, -10 + Math.sin(a) * r);
      fl.rotation.y = rng() * Math.PI * 2;
      scene.add(fl);
    }
    // Chinese Garden Pavilion
    {
      const pav = new THREE.Group();
      const red = new THREE.MeshStandardMaterial({ color: 0xb03030, roughness: 0.6 });
      const roofM = new THREE.MeshStandardMaterial({ color: 0x266b4c, roughness: 0.55 });
      const floor = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.6, .34, 8), new THREE.MeshStandardMaterial({ color: 0xc8bba2 }));
      floor.position.y = .20; pav.add(floor);
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * Math.PI * 2;
        const col = new THREE.Mesh(new THREE.CylinderGeometry(.16, .18, 3.4, 8), red);
        col.position.set(Math.cos(a) * 2.4, 1.9, Math.sin(a) * 2.4); pav.add(col);
      }
      const roof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 2.2, 8), roofM);
      roof.position.y = 4.45; pav.add(roof);
      pav.position.set(-46, 0, -26); scene.add(pav);
      addCollider(-46, -26, 6.5, 6.5);
    }
  }

  // ---------------- Temple Street: real-style red gateway and lamp-lit hawker stalls ----------------
  {
    const gate = createTempleStreetGate();
    const plaque = new THREE.Mesh(SIGN_DUAL_GEO, new THREE.MeshBasicMaterial({
      map: signTexture('廟街 · TEMPLE STREET', '#f0d497', '#574033', 42),
    }));
    plaque.scale.set(5.2, 0.46, 4.42);
    plaque.position.set(0, 5.67, 0);
    gate.add(plaque);
    gate.position.set(-28, 0, -44);
    scene.add(gate, createStreetMarket('temple'));
    addCollider(-32.5, -44, 1.2, 1.2);
    addCollider(-23.5, -44, 1.2, 1.2);
    for (const { x, z, w, d } of MARKET_PITCHES.temple) addCollider(x, z, w, d, true);
  }

  // ---------------- Add All 4-District Blender GLB & HK Landmarks ----------------
  await addLandmarks(scene, world, { buildingTexture, stage });

  await stage('harbour');
  // ---------------- TST & Central Harbourfront Promenades + Victoria Harbour ----------------
  {
    const promTex = promenadeTexture();
    // TST Promenade (z = 105.2..130 — strictly south of Salisbury Rd z<=104.5, raised 0.08m!)
    const promTST = new THREE.Mesh(new THREE.BoxGeometry(235, 0.14, 24.8),
      new THREE.MeshStandardMaterial({ map: promTex, color: 0xcac0bc, roughness: .85 }));
    promTST.position.set(-3, 0.01, 117.6);
    promTST.receiveShadow = true;
    scene.add(promTST);

    // Central Harbourfront Promenade (z = 216..239.0 — strictly north of Connaught Rd z>=239.5!)
    const promCentral = new THREE.Mesh(new THREE.BoxGeometry(220, 0.14, 23.0),
      new THREE.MeshStandardMaterial({ map: promTex, color: 0xcac2be, roughness: .85 }));
    promCentral.position.set(0, 0.01, 227.5);
    promCentral.receiveShadow = true;
    scene.add(promCentral);

    // West of Pier 7: keep the pedestrian gate open and all scenery in three
    // vertex-colour batches plus one shared two-sided sign. No GLBs or lights.
    const park = westernHarbour();
    const plaque = new THREE.Mesh(SIGN_DUAL_GEO, new THREE.MeshBasicMaterial({
      map: signTexture('西營盤 · 中山紀念公園', '#fff1cd', '#154b4d', 42, 'SUN YAT SEN MEMORIAL PARK'),
    }));
    plaque.position.set(-82, 4.99, 232);
    plaque.scale.set(6.13, 1.32, 2.82);
    park.entrance.add(plaque);
    scene.add(park.promenade, park.entrance, park.tower);
    world.colliders.push(...park.solids);
    world.occluders.push(...park.occluders);
    world.minimapItems.push({ x: park.tower.position.x, z: park.tower.position.z, color: '#f4d099', r: 3 });

    // Granite Seawall Coping & Harbourfront Railings (TST & Central)
    const seawallM = new THREE.MeshStandardMaterial({ color: 0x9a958d, roughness: 0.78 });
    const railM = new THREE.MeshStandardMaterial({ color: 0x9ab0c4, metalness: 0.65, roughness: 0.35 });
    const shores = [[-117, 113, 129.8], [-117, WEST_PARK.minX, 216.2], [WEST_PARK.maxX, 113, 216.2]];
    for (const [height, depth, y, material] of [[0.65, 0.75, -0.08, seawallM], [0.1, 0.12, 1.08, railM]]) {
      const runs = shores.map(([a, b, rz]) => new THREE.BoxGeometry(b - a, height, depth)
        .translate((a + b) / 2, y, rz));
      scene.add(new THREE.Mesh(mergeGeometries(runs, false), material));
      runs.forEach(g => g.dispose());
    }

    // Sparkling Victoria Harbour Water (z = 130..216, y = -0.35m -> never touches land!)
    const waterGeo = new THREE.PlaneGeometry(380, 88, LOW_FX ? 30 : 64, LOW_FX ? 12 : 24);
    const water = new THREE.Mesh(waterGeo,
      new THREE.MeshPhysicalMaterial({
        color: 0x115884, roughness: 0.12, metalness: 0.55,
        clearcoat: .8, clearcoatRoughness: .14, flatShading: true,
      }));
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, -0.38, 173);
    scene.add(water);
    const wPos = waterGeo.attributes.position;
    const wBase = wPos.array.slice();
    let waterFrame = 0;
    world.systems.add('decorative', (_dt, t) => {
      if (LOW_FX) return;
      waterFrame++;
      if (waterFrame % 2) return;
      for (let i = 0; i < wPos.count; i++) {
        const x = wBase[i * 3], y = wBase[i * 3 + 1];
        wPos.array[i * 3 + 2] = Math.sin(x * 0.12 + t * 1.35) * 0.24 + Math.cos(y * 0.2 + t * 0.95) * 0.18;
      }
      wPos.needsUpdate = true;
    });

    // Recognisable harbour and Kowloon silhouettes instead of individual green cones.
    const islandRidge = createHongKongRidge('island');
    islandRidge.position.z = 330;
    const lionRock = createHongKongRidge('kowloon');
    lionRock.position.z = -295;
    const peakTower = createPeakTowerExterior();
    // The Peak Tower sits in the Victoria Gap saddle, not on the highest summit.
    peakTower.position.set(-20, 74, 338);
    for (const mesh of peakTower.children) mesh.castShadow = false; // distant backdrop
    scene.add(islandRidge, lionRock, peakTower);

    // Dense Central Financial Skyline Backing Towers (One IFC, Exchange Sq, Cheung Kong Center, AIA)
    const hkSkylineMat = new THREE.MeshStandardMaterial({
      map: buildingTexture('#213d60', 0.72, 'curtain'),
      roughness: 0.20,
      metalness: 0.68,
      emissive: 0x0c1930,
      emissiveIntensity: 0.32,
    });
    const skylineTowers = [
      [-82, 294, 14, 64], [-64, 294, 16, 76], [-32, 296, 14, 68],
      [-6,  298, 15, 72], [14,  298, 14, 62], [35,  295, 16, 80],
      [66,  295, 16, 78], [88,  292, 14, 58],
    ];
    scene.add(skylineBatch('central-skyline', roofConcreteMat, tower => {
      for (const [x, z, w, h] of skylineTowers) tower(hkSkylineMat, x, z, w, h, 13, 14, 28);
    }));

    // Fill the blank eastern horizon beyond the playable grid with staggered
    // residential silhouettes, not new destinations. Reuse the existing tiled
    // façades; the shorter volumes leave sight lines through to Lion Rock.
    scene.add(skylineBatch('east-kowloon-skyline', roofConcreteMat, tower => {
      const east = [
        [125, -205, 33], [143, -188, 54], [117, -171, 28], [137, -152, 42],
        [121, -133, 31], [143, -120, 47], [117, -101, 23], [138, -85, 36],
        [122, -69, 24], [144, -56, 40], [118, -39, 28], [141, -21, 52],
        [126, -5, 32], [143, 14, 42], [118, 33, 23], [139, 51, 39],
        [119, 68, 34], [142, 85, 49], [124, 103, 32],
      ];
      for (const [i, [x, z, h]] of east.entries()) {
        const mat = sharedBuildMats[i % 4];
        tower(mat, x, z, 11, h, 16);
        tower(mat, x - 5.5, z + 1.7, 6, h - 3.4, 7);
        tower(mat, x + 1.3, z - 3.1, 5, h + 2.1, 5);
      }
    }));

    // Symphony of Lights sweeping beams at sunset/night
    const beamColors = [0x7db8ff, 0xff8fb6, 0x7dffb2, 0xffd35c, 0xc792ff];
    const beamBases = [[-46, 102, 268], [-20, 58, 266], [24, 52, 272], [46, 98, 274], [74, 24, 232]];
    beamBases.forEach(([bx, by, bz], i) => {
      const beamGeo = new THREE.CylinderGeometry(0.45, 4.5, 160, 8, 1, true);
      beamGeo.translate(0, 80, 0);
      const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({
        color: beamColors[i], transparent: true, opacity: 0.11,
        side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
      }));
      beam.position.set(bx, by, bz);
      scene.add(beam);
      nightOnly.push(beam);
      const phase = i * 1.3;
      world.systems.add('decorative', (_dt, t) => {
        beam.rotation.z = Math.sin(t * 0.35 + phase) * 0.55;
        beam.rotation.x = -0.45 + Math.cos(t * 0.22 + phase) * 0.25;
      });
    });

    // The double-ended ferry makes a compressed harbour crossing between the
    // two shores instead of circling mid-water. Player travel anchors stay unchanged.
    const ferry = createStarFerryExterior();
    ferry.position.set(-64, 0, 173.5);
    scene.add(ferry);
    world.starFerryBoat = ferry;
    world.systems.add('decorative', (_dt, t) => {
      const leg = t * 0.092 - Math.PI / 2;
      const s = Math.sin(leg), c = Math.cos(leg);
      ferry.position.set(-64 + s * 22 + c * 4.1, Math.sin(t * 1.2) * 0.11, 173.5 + s * 34 - c * 2.65);
      ferry.rotation.y = -Math.atan2(c * 34 + s * 2.65, c * 22 - s * 4.1);
    });

    // Red-Sail Dukling Junk Boat (鴨靈號)
    const junk = new THREE.Group();
    const jHull = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.3, 2.3), new THREE.MeshStandardMaterial({ color: 0x4a2e1a }));
    jHull.position.y = 0.65; junk.add(jHull);
    const sailM = new THREE.MeshStandardMaterial({ color: 0xc92a2a, side: THREE.DoubleSide, roughness: 0.65 });
    for (const [sx, sh] of [[-1.7, 2.8], [0.2, 3.8], [2.0, 2.4]]) {
      const sail = new THREE.Mesh(new THREE.PlaneGeometry(2.1, sh), sailM);
      sail.position.set(sx, 1.4 + sh / 2, 0);
      junk.add(sail);
    }
    junk.position.set(35, 0, 182);
    scene.add(junk);
    world.systems.add('decorative', (_dt, t) => {
      junk.position.x = 35 + Math.sin(t * 0.05 + 2) * 60;
      junk.position.y = Math.sin(t * 0.9 + 1) * 0.14;
      junk.rotation.y = Math.cos(t * 0.05 + 2) > 0 ? Math.PI : 0;
    });
  }

  await stage('traffic');
  // ---------------- Traffic: Blender 4.2 .GLB HK Taxis, KMB Double-Deckers, Minibuses, Private Cars & Ding-Ding Trams ----------------
  const SHARED_VEH_BOX = new THREE.BoxGeometry(1, 1, 1);
  function makeGlbVehicle(glbUrl, fbW, fbH, fbD, fbColor) {
    const g = new THREE.Group();
    const fbGroup = new THREE.Group();
    const fbMesh = new THREE.Mesh(
      SHARED_VEH_BOX,
      new THREE.MeshStandardMaterial({ color: fbColor, roughness: 0.35 }),
    );
    fbMesh.scale.set(fbW, fbH, fbD);
    fbMesh.position.y = fbH * 0.5 + 0.3;
    fbGroup.add(fbMesh);
    g.add(fbGroup);
    loadHeroGlb(glbUrl, g, fbGroup);
    return g;
  }
  const makeTaxi          = () => makeGlbVehicle('assets/vehicles/hk-taxi.glb', 1.9, 1.2, 4.3, 0xcf2228);
  const makePrivateWhite  = () => makeGlbVehicle('assets/vehicles/private-car-white.glb', 1.9, 1.1, 4.4, 0xf2f4f8);
  const makePrivateBlue   = () => makeGlbVehicle('assets/vehicles/private-car-blue.glb', 1.9, 1.1, 4.4, 0x28589c);
  const makeRedMinibus    = () => makeGlbVehicle('assets/vehicles/hk-minibus-red.glb', 2.0, 1.9, 5.4, 0xc42b32);
  const makeGreenMinibus  = () => makeGlbVehicle('assets/vehicles/hk-minibus-green.glb', 2.0, 1.9, 5.4, 0x1f8c4e);
  const makeDoubleDecker  = () => makeGlbVehicle('assets/vehicles/kmb-bus.glb', 2.5, 3.8, 8.6, 0xc81f2d);
  const makeDingDingTram  = () => makeGlbVehicle('assets/vehicles/ding-ding-tram.glb', 2.0, 3.9, 7.8, 0x19663f);

  const routes = [
    // Nathan Road outer & inner lanes (leaves center spawn refuge x = -2..+2 safe!)
    { make: makeTaxi,         vertical: true,  fixed: -4.0, from: -232, to: 92,   speed: 15.5, hitR: 2.1 },
    { make: makeDoubleDecker, vertical: true,  fixed: 4.2,  from: 92,   to: -232, speed: 11.2, hitR: 3.1 },
    { make: makePrivateWhite, vertical: true,  fixed: -5.8, from: -232, to: 92,   speed: 17.0, hitR: 2.0, offset: 0.42 },
    { make: makePrivateBlue,  vertical: true,  fixed: 5.8,  from: 92,   to: -232, speed: 16.0, hitR: 2.0, offset: 0.68 },
    // Cross-avenues (Mong Kok Argyle St, Jordan Rd, Austin Rd, Salisbury Rd)
    { make: makeRedMinibus,   vertical: false, fixed: -214, from: -96,  to: 92,   speed: 14.5, hitR: 2.5 },
    { make: makeRedMinibus,   vertical: false, fixed: -77,  from: -96,  to: 92,   speed: 14.2, hitR: 2.5 },
    { make: makePrivateWhite, vertical: false, fixed: -82,  from: 92,   to: -96,  speed: 15.5, hitR: 2.1, offset: 0.35 },
    { make: makeTaxi,         vertical: false, fixed: -35,  from: 92,   to: -96,  speed: 14.0, hitR: 2.2 },
    { make: makeGreenMinibus, vertical: false, fixed: 101,  from: -96,  to: 92,   speed: 14.0, hitR: 2.5 },
    { make: makePrivateBlue,  vertical: false, fixed: 95.5, from: 92,   to: -96,  speed: 15.8, hitR: 2.1, offset: 0.5 },
    // Canton Road & Chatham Road spines
    { make: makeTaxi,         vertical: true,  fixed: -60,  from: -228, to: 90,   speed: 14.5, hitR: 2.2 },
    { make: makeDoubleDecker, vertical: true,  fixed: -64,  from: 90,   to: -228, speed: 10.5, hitR: 3.3 },
    { make: makePrivateWhite, vertical: true,  fixed: 58,   from: -228, to: 90,   speed: 15.5, hitR: 2.1, offset: 0.25 },
    // Central HK Island: Heritage Ding-Ding Tramway + Private Car
    { make: makeDingDingTram, vertical: false, fixed: 245,  from: -86,  to: 84,   speed: 8.2,  hitR: 2.9 },
    { make: makePrivateBlue,  vertical: false, fixed: 249.5, from: 84,  to: -86,  speed: 14.5, hitR: 2.1, offset: 0.55 },
  ];
  routes.forEach((r) => {
    const v = r.make();
    scene.add(v);
    let prog = (rng() + (r.offset || 0)) % 1;
    world.systems.add('traffic', (dt) => {
      prog = (prog + dt * r.speed / Math.abs(r.to - r.from)) % 1;
      const c = r.from + (r.to - r.from) * prog;
      if (r.vertical) {
        v.position.set(r.fixed, 0, c);
        v.rotation.y = r.to > r.from ? 0 : Math.PI;
      } else {
        v.position.set(c, 0, r.fixed);
        v.rotation.y = r.to > r.from ? Math.PI / 2 : -Math.PI / 2;
      }
    });
    world.vehicles.push({ group: v, hitR: r.hitR });
  });

  // ---------------- HK signal-controlled (yellow) and zebra (white) road markings ----------------
  {
    // Keep the road visible between stripes, including at night. A cut-out
    // texture renders without a dark rectangle masking the base asphalt.
    function crossingMaterial(signal) {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 128;
      const g = c.getContext('2d');
      g.fillStyle = signal ? '#e7b938' : '#f3f1e9';
      for (let x = 7; x < 247; x += 24) g.fillRect(x, 12, 12, 104);
      if (signal) {
        g.fillStyle = '#d6d3c6';
        for (let x = 9; x < 251; x += 12) {
          g.fillRect(x, 3, 3, 4);
          g.fillRect(x, 121, 3, 4);
        }
      }
      const tex = new THREE.CanvasTexture(c);
      tex.anisotropy = MAX_ANISO;
      tex.colorSpace = THREE.SRGBColorSpace;
      const material = new THREE.MeshStandardMaterial({
        map: tex, alphaTest: 0.42, roughness: 0.88,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      });
      tintables.roads.push(material);
      return material;
    }

    // True flags match the lamp-equipped crossings below. Positions identify
    // the game's crossing types, not the type at a real-world intersection.
    const crossings = [
      [0, -225, 15.6, 4], [0, -206.5, 15.6, 4],
      [0, -182.5, 15.6, 4], [0, -165.5, 15.6, 4],
      [0, -140, 15.6, 4], [0, -121.5, 15.6, 4],
      [0, -89.5, 15.6, 4, true], [0, -70.5, 15.6, 4, true],
      [0, -47, 15.6, 4], [0, -29, 15.6, 4],
      [0, 0, 15.6, 4, true], [0, 16, 15.6, 4, true],
      [0, 44, 15.6, 4], [0, 60, 15.6, 4, true],
      [0, 88.5, 15.6, 4, true],
      [34, -80, 4, 12.6, true],  // DGJS plaza crossing.
      [-62, 88.5, 11.6, 4], [-62, 16, 11.6, 4], [-62, -52, 11.6, 4], [-62, -135, 11.6, 4],
      [-28, -80, 4, 12.6],
      [-8, 246, 4, 12.6], [32, 246, 4, 12.6],
    ];
    for (const signal of [false, true]) {
      const stripes = crossings.filter(([, , , , lit]) => Boolean(lit) === signal)
        .map(([x, z, width, depth]) => crossingGeometry(x, z, width, depth));
      const geometry = mergeGeometries(stripes, false);
      for (const stripe of stripes) stripe.dispose();
      const mesh = new THREE.Mesh(geometry, crossingMaterial(signal));
      mesh.name = signal ? 'hk-signal-crossings' : 'hk-zebra-crossings';
      mesh.receiveShadow = true;
      scene.add(mesh);
    }
  }

  // ---------------- Merged Raised HK Red-Brick Sidewalks & Granite Kerbs (1 Draw Call!) ----------------
  {
    const brickTex = sidewalkBrickTexture();
    const walkM = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.88 });
    tintables.walk = walkM;
    const swGeos = [];
    const addSidewalkBox = (cx, cz, w, d) => {
      const g = new THREE.BoxGeometry(w, 0.14, d);
      const uv = g.attributes.uv;
      for (let i = 8; i < 12; i++) {
        uv.setXY(i, uv.getX(i) * (w / 3.2), uv.getY(i) * (d / 3.2));
      }
      g.translate(cx, 0.07, cz);
      swGeos.push(g);
    };

    const nathanSegs = [[-235, -224], [-204.5, -181.5], [-166.5, -154.5], [-142, -120], [-107, -87], [-72.5, -44.5], [-31.5, 2.5], [13.5, 46.5], [57.5, 91]];
    for (const [z0, z1] of nathanSegs) {
      for (const side of [-1, 1]) {
        addSidewalkBox(side * 9.8, (z0 + z1) * 0.5, 3.5, z1 - z0);
      }
    }
    // Mong Kok Argyle/Waterloo, Yau Ma Tei Public Sq/Kansu, Jordan Rd (DGJS!) & Salisbury Rd sidewalks!
    for (const [x0, x1] of [[-55, -33], [-21, -9], [11.5, 21], [31, 53], [67, 92]]) {
      addSidewalkBox((x0 + x1) * 0.5, -208.2, x1 - x0, 2.6);
      addSidewalkBox((x0 + x1) * 0.5, -181.2, x1 - x0, 2.6);
      addSidewalkBox((x0 + x1) * 0.5, -141.2, x1 - x0, 2.6);
      addSidewalkBox((x0 + x1) * 0.5, -120.8, x1 - x0, 2.6);
      addSidewalkBox((x0 + x1) * 0.5, -88.0, x1 - x0, 2.8);
      addSidewalkBox((x0 + x1) * 0.5, -72.0, x1 - x0, 2.8);
      addSidewalkBox((x0 + x1) * 0.5, 90.2, x1 - x0, 2.6);
    }
    for (const [x0, x1] of [[-88, -36], [-24, 29], [41, 86]]) {
      addSidewalkBox((x0 + x1) * 0.5, 238.2, x1 - x0, 2.6);
      addSidewalkBox((x0 + x1) * 0.5, 253.8, x1 - x0, 2.6);
    }
    const mergedWalk = new THREE.Mesh(mergeGeometries(swGeos, false), walkM);
    mergedWalk.receiveShadow = true;
    scene.add(mergedWalk);
  }

  // ---------------- HK Street-Life Props: Crossing Lights, Bamboo Scaffolding, Temple, Lanterns, Dragon Dance ----------------
  {
    const poleM = new THREE.MeshStandardMaterial({ color: 0x3c4150, roughness: 0.6 });
    const redM = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
    const grnM = new THREE.MeshBasicMaterial({ color: 0x144528 });
    for (const [px, pz, yaw] of [
      [8.6, -89.5], [-8.6, -70.5], [8.6, 0], [-8.6, 16], [8.6, 60], [-8.6, 88.5],
      [31, -73, Math.PI], [37, -87, 0],
    ]) {
      const g = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.6, 8), poleM);
      pole.position.y = 1.35; g.add(pole);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.85, 0.3), poleM);
      box.position.y = 3.0; g.add(box);
      const red = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.24), redM);
      red.position.set(0, 3.21, 0.17);
      const grn = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.24), grnM);
      grn.position.set(0, 2.83, 0.17);
      g.add(red, grn);
      g.rotation.y = yaw ?? (px > 0 ? -Math.PI / 2 : Math.PI / 2);
      g.position.set(px, 0, pz);
      scene.add(g);
    }
    world.systems.add('decorative', (_dt, t) => {
      const phase = t % 14;
      const green = phase > 7;
      const flash = green && phase > 12 && Math.sin(t * 18) > 0;
      grnM.color.set(green && !flash ? 0x35e06a : 0x144528);
      redM.color.set(green ? 0x4a1410 : 0xff3b30);
    });
  }

  // Iconic HK Bamboo Scaffolding with Green Safety Netting (Blender 4.2 .GLB at Austin/Jordan West -44, -57)
  {
    const g = new THREE.Group();
    const fb = new THREE.Group();
    const bld = new THREE.Mesh(
      new THREE.BoxGeometry(9.6, 22, 9.6),
      new THREE.MeshStandardMaterial({ color: 0x247a4c, roughness: 0.78 }),
    );
    bld.position.y = 11;
    fb.add(bld);
    g.add(fb);
    loadHeroGlb('assets/buildings/hk-bamboo-reno.glb', g, fb);
    g.position.set(-44, 0, -57);
    scene.add(g);
    addCollider(-44, -57, 10.6, 10.6);
    world.occluders.push({ minX: -49.6, maxX: -38.4, minZ: -62.6, maxZ: -51.4, group: g });
  }

  // Temple Street Open-Air Claypot Rice Dai Pai Dong Tables (Instanced — 2 draw calls!)
  {
    const dpdTables = [[-32.5, -109], [-23.5, -109], [-32.5, -106], [-23.5, -106]];
    const tblInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.85, 0.85, 0.72, 10),
      new THREE.MeshStandardMaterial({ color: 0xc82b2b, roughness: 0.55 }),
      dpdTables.length);
    const stInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.2, 0.22, 0.42, 8),
      new THREE.MeshStandardMaterial({ color: 0x2868c8, roughness: 0.5 }),
      dpdTables.length * 4);
    const dummy = new THREE.Object3D();
    dpdTables.forEach(([tx, tz], ti) => {
      dummy.position.set(tx, 0.36, tz); dummy.updateMatrix();
      tblInst.setMatrixAt(ti, dummy.matrix);
      for (let s = 0; s < 4; s++) {
        const a = s * Math.PI * 0.5 + 0.4;
        dummy.position.set(tx + Math.cos(a) * 1.15, 0.21, tz + Math.sin(a) * 1.15);
        dummy.updateMatrix();
        stInst.setMatrixAt(ti * 4 + s, dummy.matrix);
      }
    });
    scene.add(tblInst, stInst);
  }


  // Sightseeing Helicopter over Victoria Harbour
  {
    const heli = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(1.1, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xe8e2d8 }));
    body.scale.set(1.5, 0.85, 0.9); heli.add(body);
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.3, 3.4, 6),
      new THREE.MeshStandardMaterial({ color: 0xc23a3a }));
    tail.rotation.z = Math.PI / 2; tail.position.x = -2.5; heli.add(tail);
    const rotor = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.07, 0.32),
      new THREE.MeshStandardMaterial({ color: 0x333845 }));
    rotor.position.y = 1.1; heli.add(rotor);
    scene.add(heli);
    world.systems.add('decorative', (_dt, t) => {
      const a = t * 0.1;
      heli.position.set(Math.sin(a) * 90, 42 + Math.sin(t * 0.7) * 1.5, 172 + Math.cos(a) * 32);
      heli.rotation.y = -a;
      rotor.rotation.y = t * 22;
    });
  }

  // Dragon Dance parading along Nathan Road
  {
    const segs = [];
    const SEGN = 11;
    for (let i = 0; i < SEGN; i++) {
      let m;
      if (i === 0) {
        m = new THREE.Group();
        const skull = new THREE.Mesh(new THREE.SphereGeometry(0.62, 10, 8),
          new THREE.MeshToonMaterial({ color: 0xd92b2b }));
        skull.scale.set(1.25, 1, 1); m.add(skull);
        for (const s of [-1, 1]) {
          const eye = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 6),
            new THREE.MeshBasicMaterial({ color: 0xffe26a }));
          eye.position.set(0.3, 0.3, s * 0.32); m.add(eye);
        }
      } else {
        m = new THREE.Mesh(new THREE.SphereGeometry(0.5 - i * 0.018, 8, 6),
          new THREE.MeshToonMaterial({ color: i % 2 ? 0xffd35c : 0xd92b2b }));
      }
      scene.add(m);
      segs.push(m);
    }
    const head = segs[0];
    world.dragonHead = head;
    world.systems.add('decorative', (_dt, t) => {
      const s = t * 4.5;
      const zz = -50 + (s % 155);
      const dir = Math.floor(s / 155) % 2 ? -1 : 1;
      const hz = dir > 0 ? zz : 105 - (s % 155);
      const hx = -12 + Math.sin(t * 1.7) * 2.0;
      head.position.set(hx, 1.5 + Math.sin(t * 5) * 0.45, hz);
      head.rotation.y = Math.atan2(Math.cos(t * 1.7) * 2.0, dir * 4.5);
      for (let i = 1; i < SEGN; i++) {
        const prev = segs[i - 1].position, cur = segs[i].position;
        if (cur.lengthSq() === 0) cur.copy(prev);
        const dx = prev.x - cur.x, dy = prev.y - cur.y, dz = prev.z - cur.z;
        const d = Math.hypot(dx, dy, dz) || 1;
        if (d > 1.05) {
          const f = (d - 1.05) / d;
          cur.x += dx * f; cur.y += dy * f; cur.z += dz * f;
        }
        segs[i].position.y = Math.max(0.5, cur.y);
      }
    });
  }

  // Sidewalk Pedestrians (walking atop 0.14m HK red-brick sidewalks!)
  {
    const shirts = [0x2b3f8c, 0xd23a3a, 0x2d6b4f, 0xffd35c, 0x7db8ff, 0xf2efe6];
    const walkers = [];
    const n = LOW_FX ? 5 : 9;
    for (let i = 0; i < n; i++) {
      const p = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(.18, .55, 3, 6),
        new THREE.MeshToonMaterial({ color: shirts[i % shirts.length] }));
      body.position.y = 1.05; p.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(.16, 8, 6),
        new THREE.MeshToonMaterial({ color: 0xf0c8a8 }));
      head.position.y = 1.55; p.add(head);
      scene.add(p);
      walkers.push({
        m: p,
        side: i % 2 ? 1 : -1,
        z: -135 + i * 28,
        speed: 1.6 + (i % 3) * .35,
        dir: i % 2 ? 1 : -1,
      });
    }
    world.systems.add('decorative', (dt) => {
      for (const w of walkers) {
        w.z += w.speed * w.dir * dt;
        if (w.z > 95) { w.z = 95; w.dir = -1; }
        if (w.z < -150) { w.z = -150; w.dir = 1; }
        w.m.position.set(w.side * 10.2, 0.14 + Math.abs(Math.sin(w.z * 2.2)) * .04, w.z);
        w.m.rotation.y = w.dir > 0 ? 0 : Math.PI;
      }
    });
  }

  world.setTimeOfDay('morning');
  return world;
}

// ============================================================
// 30 landmark chests. Array indices are stable IDs. Append, never re-sort.
//   [0..15]  Default 16 All-District Classic Hunt — includes
//            TST, Jordan (DGJS!), Yau Ma Tei, Mong Kok AND
//            3 Treasures on Hong Kong Island Central!
//   [16..29] Grand Hunt additions. Indices 13–15, 25 and 29 are on the island.
// ============================================================
export const CHEST_SPOTS = [
  // Default 16 (indices 0..15 — spans ALL districts including Central HK Island & DGJS!)
  { x: -68,  z: 110,  hint: '鐘樓 Clock Tower', district: 'tst' },
  { x: 28.5, z: -69.5, hint: '拔萃女小學 DGJS Campus', district: 'jordan' },
  { x: -86,  z: 106,  hint: '尖沙咀天星碼頭 Star Ferry Pier', district: 'tst' },
  { x: -20,  z: 106,  hint: '香港太空館 Space Museum', district: 'tst' },
  { x: -24,  z: 93,   hint: '半島酒店 The Peninsula', district: 'tst' },
  { x: 42,   z: 98,   hint: 'K11 MUSEA 海濱', district: 'tst' },
  { x: -33,  z: -20,  hint: '九龍公園 Kowloon Park', district: 'tst' },
  { x: -18,  z: 8,    hint: '九龍清真寺 Kowloon Mosque', district: 'tst' },
  { x: -28,  z: -60,  hint: '廟街夜市 Temple St Night Market', district: 'jordan' },
  { x: -52,  z: -127, hint: '舊油麻地警署 Yau Ma Tei Police', district: 'ymt' },
  { x: -72,  z: -115, hint: '油麻地果欄線索 Yau Ma Tei Market Trail', district: 'ymt' },
  { x: -11,  z: -194, hint: '旺角朗豪坊 Langham Place', district: 'mk' },
  { x: 26,   z: -192, hint: '旺角女人街 Ladies\' Market', district: 'mk' },
  { x: -42,  z: 235,  hint: '中環天星碼頭 Central Pier 7', district: 'central' },
  { x: -8,   z: 237,  hint: '香港摩天輪 HK Observation Wheel', district: 'central' },
  { x: 46,   z: 256,  hint: '中銀大廈 Bank of China Tower', district: 'central' },
  // Original Grand route, unchanged (indices 16..27).
  { x: -48,  z: 108,  hint: '文化中心 Cultural Centre', district: 'tst' },
  { x: -60,  z: 93,   hint: '1881 Heritage 前水警總部', district: 'tst' },
  { x: -20,  z: 24,   hint: 'iSQUARE 國際廣場', district: 'tst' },
  { x: 19,   z: 60,   hint: '重慶大廈 Chungking Mansions', district: 'tst' },
  { x: 24,   z: 122,  hint: '星光大道 Avenue of Stars', district: 'tst' },
  { x: -66,  z: 40,   hint: '海港城 Harbour City', district: 'tst' },
  { x: 22,   z: -6,   hint: '聖安德烈堂 St Andrew\u2019s Church', district: 'jordan' },
  { x: 18.5, z: -68,  hint: '佐敦站 Jordan MTR', district: 'jordan' },
  { x: 4,    z: 108,  hint: '香港藝術館 HK Museum of Art', district: 'tst' },
  { x: 14,   z: 257,  hint: '皇后像廣場及滙豐 Statue Sq & HSBC', district: 'central' },
  { x: -73,  z: -54,  hint: '西九戲曲中心及高鐵站 Xiqu & HSR', district: 'jordan' },
  { x: 70,   z: -15,  hint: '尖東香港科學館 HK Science Museum', district: 'tst' },
  // Two outlying stops: north-west Mong Kok and the western harbourfront.
  { x: -83,  z: -223.7, hint: '旺角雷生春 Lui Seng Chun', district: 'mk' },
  { x: -82,  z: 207,  hint: '西營盤中山紀念公園 Sun Yat Sen Memorial Park', district: 'central' },
];

export const STAR_SPOTS = [
  [-8, -206], [16, -216], [26, -184], [-74, -64], [70, -24],
  [-18, -108], [-42, -125], [30, -80], [0, -95], [0, -60], [0, -20], [0, 30], [0, 70], [4, 90],
  [-28, -88], [-28, -52], [-45, -80], [25, -80], [55, -38],
  [-62, -20], [-62, 30], [-62, 70], [30, 8], [70, 8],
  [-40, 52], [25, 52], [60, 70], [-3, 118], [55, 122], [-35, 118],
  [-42, 238], [-8, 242], [24, 256], [56, 236],
];

export const GIFT_SPOTS = [
  [6, -40], [-6, 15], [-50, 8], [24, -71.5], [-28, -70],
  [-62, 90], [20, 92], [70, 30], [-100, -55], [5, 122], // west of Xiqu/HSR, outside the building
  [48, 8], [-40, -38], [28, -85], [-60, -128], [-22, 236], [42, 240],
  [-10, -182], [32, -216],
];

export const FOOD_STALLS = [
  { x: 11.2,  z: -194, name: '旺角肥姐滷味鹵水 Mong Kok Skewers' },
  { x: -21.5, z: -108, name: '廟街興記煲仔飯 Claypot Rice' },
  { x: -10.4, z: -52,  name: '蛋撻 Egg Tarts' },
  { x: 10.4,  z: 18,   name: '咖喱魚蛋 Curry Fishballs' },
  { x: -53.5, z: 62,   name: '雞蛋仔 Egg Waffles' },
  { x: 10.4,  z: -50,  name: '砵仔糕 Red Bean Cake' },
  { x: -16.0, z: 125.5, name: '富豪雪糕車 Softee Ice Cream' },
  { x: -10.4, z: -89.5, name: '絲襪奶茶及菠蘿油 Milk Tea & Bun' },
  { x: -14.0, z: 232,  name: '中環蘭芳園奶茶 Central Milk Tea' },
];

// Every single DGJS classmate stands on a 100% safe pedestrian sidewalk, park, or waterfront promenade!
export const NPC_SPOTS = [
  { x: -10.2, z: -200,  variant: 'classic', fact: '歡迎嚟到旺角！隔離朗豪坊有全港最長嘅室內「通天梯」，對面通菜街就係熱鬧嘅女人街喇！' },
  { x: -38.0, z: -8.0,  variant: 'classic', fact: '你知道嗎？九龍公園以前係英軍威菲路軍營，而家湖入面住咗一大群粉紅色紅鸛！' },
  { x: -58.0, z: 112.0, variant: 'tall',    fact: '尖沙咀鐘樓有 44 米高，用紅磚同花崗岩起成，係舊九廣鐵路火車總站唯一留低嘅古蹟！' },
  { x: 14.5,  z: -72.0, variant: 'curvy',   fact: '向前行幾步左手邊就係佐敦道一號我哋女拔校舍正門、寶箱同手鈴音樂亭喇！' },
  { x: -38.0, z: 109.0, variant: 'petite',  fact: '1881 Heritage 以前係水警總部，上面個圓球叫「時間球」；前面綠色碼頭圈按 E 就可搭船過中環！' },
  { x: 30.0,  z: 120.0, variant: 'slender', fact: '去尖沙咀碼頭或者海濱渡輪站按 E 就可以搭天星小輪過海去中環，入面仲有 3 個寶箱等緊你！' },
  { x: 35.2,  z: -70.2, variant: 'slender', opensGame: 'bells', fact: '歡迎嚟到佐敦道 1 號拔萃女小學！Daily Simple Excellence — 一齊玩女拔手鈴節奏大合奏啦！🎵' },
  { x: -42.0, z: -128.0, variant: 'tall',   fact: '油麻地果欄有過百年歷史，隔離仲有愛德華式建築嘅舊油麻地警署同紅磚屋！' },
  { x: -18.0, z: 233.0, variant: 'petite',  fact: '歡迎嚟到中環海濱！呢度有 60 米高摩天輪，向南行仲見到中環港鐵站、中銀大廈同叮叮電車！' },
  { x: 14.5,  z: 260.5, variant: 'curvy',   fact: '呢度係中環皇后像廣場同終審法院！隔離就係貝聿銘設計嘅中銀大廈同滙豐總行銅獅子！' },
];
