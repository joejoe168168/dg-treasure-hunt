// ============================================================
// Recognisable Hong Kong Landmarks across 4 Real Districts:
//   • Yau Ma Tei: Former Yau Ma Tei Police Station, Fruit Market,
//     Red Brick Building, Tin Hau Banyan Square, Yau Ma Tei MTR
//   • Jordan: DGJS Campus (1 Jordan Rd — GLB + campus plaza),
//     Australia Dairy Co / Cha Chaan Teng strip, Yue Hwa Corner,
//     Temple St Night Market, Jordan MTR
//   • Tsim Sha Tsui: Kowloon Park & Mosque, St Andrew's Church,
//     iSQUARE, Chungking Mansions, The Peninsula (+ Office Tower &
//     green Rolls-Royce), 1881 Heritage, Harbour City + Ocean
//     Terminal + Cruise Ship, Clock Tower, Star Ferry Pier,
//     Cultural Centre, Space Museum, HK Museum of Art, K11 MUSEA +
//     Victoria Dockside, Avenue of Stars, TST MTR
//   • Central (across Victoria Harbour via Star Ferry / MTR):
//     Central Star Ferry Pier 7, HK Observation Wheel (walkable!),
//     Two IFC (GLB), Jardine House (porthole windows), Statue Sq &
//     Old Supreme Court, HSBC Main Building, Bank of China Tower
//     (GLB), HKCEC silver wings, Central MTR
// ============================================================
import * as THREE from 'three';
import { LOW_FX, pointLight } from './quality.js';
import { gltfLoader } from './app/asset-manager.js';

const signTexCache = new Map();
export function signTexture(text, color = '#ffffff', bg = '#10142e', fontSize = 44, subText = '') {
  const key = `${text}|${color}|${bg}|${fontSize}|${subText}`;
  if (signTexCache.has(key)) return signTexCache.get(key);
  const c = document.createElement('canvas');
  c.width = 512; c.height = subText ? 128 : 96;
  const g = c.getContext('2d');
  g.fillStyle = bg;
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = color;
  g.lineWidth = 5;
  g.strokeRect(5, 5, c.width - 10, c.height - 10);

  let size = fontSize;
  g.font = `bold ${size}px "Microsoft JhengHei", "PingFang TC", sans-serif`;
  while (size > 18 && g.measureText(text).width > 480) {
    size -= 2;
    g.font = `bold ${size}px "Microsoft JhengHei", "PingFang TC", sans-serif`;
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = color;
  g.shadowBlur = 10;
  g.fillStyle = color;
  g.fillText(text, 256, subText ? 48 : 50);
  if (subText) {
    g.shadowBlur = 0;
    g.font = 'bold 22px "Segoe UI", sans-serif';
    g.fillStyle = '#e8ecf8';
    g.fillText(subText, 256, 96);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  signTexCache.set(key, tex);
  return tex;
}

const SIGN_FRAME_MAT = new THREE.MeshStandardMaterial({ color: 0x1c2233, roughness: 0.55, metalness: 0.45 });
const SIGN_PLANE_GEO = new THREE.PlaneGeometry(1, 1);
const SIGN_BOX_GEO = new THREE.BoxGeometry(1, 1, 1);

/**
 * Proper 3D two-sided architectural signboard — NEVER mirrors text from behind!
 */
export function addSign(scene, text, x, y, z, w, color, ry = 0, bg = '#10142e', subText = '') {
  const aspect = subText ? 128 / 512 : 96 / 512;
  const h = w * aspect;
  const depth = 0.22;
  const group = new THREE.Group();

  const casing = new THREE.Mesh(SIGN_BOX_GEO, SIGN_FRAME_MAT);
  casing.scale.set(w + 0.16, h + 0.16, depth);
  group.add(casing);

  const faceMat = new THREE.MeshBasicMaterial({ map: signTexture(text, color, bg, 44, subText) });
  const front = new THREE.Mesh(SIGN_PLANE_GEO, faceMat);
  front.scale.set(w, h, 1);
  front.position.z = depth * 0.5 + 0.012;
  group.add(front);

  const back = new THREE.Mesh(SIGN_PLANE_GEO, faceMat);
  back.scale.set(w, h, 1);
  back.rotation.y = Math.PI;
  back.position.z = -(depth * 0.5 + 0.012);
  group.add(back);

  group.position.set(x, y, z);
  group.rotation.y = ry;
  scene.add(group);
  return group;
}

/**
 * Authentic Hong Kong Highways Dept street nameplate (white ground, royal-blue border, bilingual).
 */
export function addHkStreetSign(scene, zh, en, x, z, ry = 0) {
  const postM = SIGN_FRAME_MAT;
  const g = new THREE.Group();
  for (const sx of [-1.25, 1.25]) {
    const p = new THREE.Mesh(SIGN_BOX_GEO, postM);
    p.scale.set(0.08, 2.35, 0.08);
    p.position.set(sx, 1.18, 0);
    g.add(p);
  }
  const plateTex = signTexture(zh, '#111622', '#f7f8fb', 42, en);
  const faceMat = new THREE.MeshBasicMaterial({ map: plateTex });
  const casing = new THREE.Mesh(SIGN_BOX_GEO, new THREE.MeshStandardMaterial({ color: 0x1d3c8c, roughness: 0.5 }));
  casing.scale.set(2.9, 0.78, 0.10);
  casing.position.y = 2.1;
  g.add(casing);
  for (const dir of [1, -1]) {
    const face = new THREE.Mesh(SIGN_PLANE_GEO, faceMat);
    face.scale.set(2.76, 0.68, 1);
    face.position.set(0, 2.1, dir * 0.058);
    if (dir < 0) face.rotation.y = Math.PI;
    g.add(face);
  }
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  scene.add(g);
  return g;
}

function makeCanvasTexture(draw, size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), c);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function brickMaterial(base = '#a9573e', mortar = '#d6c8b7') {
  const tex = makeCanvasTexture((g) => {
    g.fillStyle = mortar; g.fillRect(0, 0, 256, 256);
    const shades = [base, '#914832', '#b66347', '#9f5038'];
    for (let y = 0, row = 0; y < 256; y += 18, row++) {
      for (let x = -24 + (row % 2) * 24; x < 256; x += 48) {
        g.fillStyle = shades[Math.abs((x / 24 + row * 3) | 0) % shades.length];
        g.fillRect(x + 1, y + 1, 45, 15);
        g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(x + 2, y + 2, 42, 2);
      }
    }
  });
  tex.repeat.set(1.5, 6);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: .88, bumpMap: tex, bumpScale: .06 });
}

function limestoneMaterial() {
  const tex = makeCanvasTexture((g) => {
    g.fillStyle = '#ddd0b8'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 110; i++) {
      g.fillStyle = `rgba(${205 + (i % 28)},${185 + (i % 20)},${152 + (i % 18)},.22)`;
      g.fillRect((i * 47) % 256, (i * 91) % 256, 22 + (i % 20), 10 + (i % 12));
    }
    // Vertical ribbed bronze/stone louvre fluting characteristic of K11 MUSEA
    g.fillStyle = 'rgba(92,70,44,.22)';
    for (let x = 0; x < 256; x += 12) g.fillRect(x, 0, 4, 256);
    g.strokeStyle = 'rgba(115,95,72,.28)'; g.lineWidth = 2;
    for (let y = 0; y < 256; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
  });
  tex.repeat.set(3, 3);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: .72, metalness: 0.12, bumpMap: tex, bumpScale: .05 });
}

function livingWallMaterial() {
  const tex = makeCanvasTexture((g) => {
    g.fillStyle = '#1f5a32'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 240; i++) {
      const greens = ['#2e7a40', '#3d8f4e', '#246334', '#4ea45c', '#1a4a28'];
      g.fillStyle = greens[i % greens.length];
      g.beginPath();
      g.ellipse((i * 53) % 256, (i * 79) % 256, 8 + (i % 7), 11 + (i % 9), 0, 0, 7);
      g.fill();
    }
    for (let i = 0; i < 22; i++) {
      g.fillStyle = i % 2 ? '#e07aa0' : '#f0c45c';
      g.beginPath(); g.arc((i * 97) % 256, (i * 61) % 256, 2.4, 0, 7); g.fill();
    }
  });
  tex.repeat.set(1.6, 2.4);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: .92, emissive: 0x0a2210, emissiveIntensity: .14 });
}

function ledGlassMaterial(tint = '#1a3d58') {
  const tex = makeCanvasTexture((g) => {
    g.fillStyle = tint; g.fillRect(0, 0, 256, 256);
    const grad = g.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0, 'rgba(160,220,255,0.22)');
    grad.addColorStop(0.5, 'rgba(20,45,75,0.06)');
    grad.addColorStop(1, 'rgba(120,190,245,0.18)');
    g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(210,235,255,.18)';
    for (let y = 8; y < 256; y += 20) g.fillRect(0, y, 256, 2);
    for (let x = 10; x < 256; x += 24) g.fillRect(x, 0, 2, 256);
    for (let y = 12; y < 250; y += 40) {
      for (let x = 14; x < 250; x += 24) {
        if ((x + y) % 3 === 0) {
          g.fillStyle = ['#8be9ff', '#ffe294', '#ff9ec2', '#b8ffd6'][(x / 24 | 0) % 4];
          g.globalAlpha = .52; g.fillRect(x, y, 16, 12); g.globalAlpha = 1;
        }
      }
    }
  });
  tex.repeat.set(2, 4);
  return new THREE.MeshStandardMaterial({
    map: tex, roughness: .16, metalness: .72, emissive: 0x103044, emissiveIntensity: .48,
  });
}

function portholeMaterial() {
  const tex = makeCanvasTexture((g) => {
    g.fillStyle = '#ece9e0'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#c8c2b4'; g.lineWidth = 2;
    for (let y = 16; y < 256; y += 32) {
      for (let x = 16; x < 256; x += 32) {
        g.fillStyle = ((x + y) % 64 === 0) ? '#ffd984' : '#244666';
        g.beginPath(); g.arc(x, y, 10, 0, Math.PI * 2); g.fill();
        g.stroke();
      }
    }
  });
  tex.repeat.set(2, 5);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.25 });
}

const frameMats = new Map();
const UNIT_PLANE = new THREE.PlaneGeometry(1, 1);
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
function framedWindow(parent, x, y, z, w, h, ry = 0, glow = 0x9ccce0) {
  const group = new THREE.Group();
  if (!frameMats.has(glow)) {
    frameMats.set(glow, {
      glass: new THREE.MeshStandardMaterial({ color: glow, emissive: glow, emissiveIntensity: .22, metalness: .65, roughness: .16 }),
      frame: new THREE.MeshStandardMaterial({ color: 0xe5ddcf, roughness: .65 }),
    });
  }
  const mats = frameMats.get(glow);
  const glass = new THREE.Mesh(UNIT_PLANE, mats.glass);
  glass.scale.set(w, h, 1);
  group.add(glass);
  for (const [fw, fh, fx, fy] of [[w + .18, .11, 0, h / 2], [w + .18, .11, 0, -h / 2], [.11, h, -w / 2, 0], [.11, h, w / 2, 0], [.07, h, 0, 0]]) {
    const f = new THREE.Mesh(UNIT_BOX, mats.frame);
    f.scale.set(fw, fh, .08); f.position.set(fx, fy, .04); group.add(f);
  }
  group.position.set(x, y, z); group.rotation.y = ry; parent.add(group); return group;
}

function roundedBlock(w, h, d, radius, material) {
  const s = new THREE.Shape(); const x = w / 2, y = h / 2, r = Math.min(radius, x, y);
  s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r);
  s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y);
  s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: .16, bevelThickness: .16, bevelSegments: 2 }), material);
  mesh.geometry.translate(0, 0, -d / 2); mesh.castShadow = true; mesh.receiveShadow = true; return mesh;
}

function loadHeroGlb(url, parent, fallbackGroup) {
  gltfLoader.load(
    url,
    (gltf) => {
      const root = gltf.scene;
      root.traverse((node) => {
        if (node.isMesh) {
          node.castShadow = true;
          node.receiveShadow = true;
        }
      });
      if (fallbackGroup) fallbackGroup.visible = false;
      parent.add(root);
    },
    undefined,
    () => {
      if (fallbackGroup) fallbackGroup.visible = true;
    },
  );
}

export function addLandmarks(scene, world, { buildingTexture }) {
  const addCollider = (x, z, w, d) =>
    world.colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
  const mark = (x, z, color, r = 5) => world.minimapItems.push({ x, z, color, r });
  const M = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.78, ...opts });

  // ============================================================================
  // 1. JORDAN HEARTLAND — DGJS CAMPUS (拔萃女小學, 1 Jordan Road) — GLB HERO!
  // ============================================================================
  {
    const campus = new THREE.Group();
    const fallback = new THREE.Group();
    const white = M(0xf3f1eb, { roughness: 0.68 });
    const royal = M(0x2b3f8c, { metalness: 0.25, roughness: 0.45 });
    const brick = brickMaterial('#ad5640', '#dcd1c2');
    const west = new THREE.Mesh(new THREE.BoxGeometry(13.5, 13, 10.5), white);
    west.position.set(-8.5, 6.8, -1.2); west.castShadow = true; fallback.add(west);
    const east = new THREE.Mesh(new THREE.BoxGeometry(12.5, 11.4, 11.2), brick);
    east.position.set(8.8, 6.0, -0.8); east.castShadow = true; fallback.add(east);
    const rotunda = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 12, 16), ledGlassMaterial('#1e4468'));
    rotunda.position.set(0.2, 6.4, 1.8); fallback.add(rotunda);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.55, 3.2), royal);
    canopy.position.set(0.2, 4.2, 6.2); fallback.add(canopy);
    campus.add(fallback);

    // Load the binary GLB architectural model via AssetManager!
    loadHeroGlb('assets/landmarks/dgjs/dgjs-medium.glb', campus, fallback);

    // Campus courtyard trees, flagpoles & handbell chime stand in front plaza
    const goldM = M(0xffd35c, { metalness: 0.75, roughness: 0.25 });
    for (const fx of [-6.2, 6.6]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 8.5, 6), M(0xd8dce4, { metalness: 0.6 }));
      pole.position.set(fx, 4.25, 8.4); campus.add(pole);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.95),
        new THREE.MeshBasicMaterial({ color: fx < 0 ? 0x2b3f8c : 0xffd35c, side: THREE.DoubleSide }));
      flag.position.set(fx + 0.82, 7.8, 8.4); campus.add(flag);
    }
    // Musical Chime Pavilion at DGJS gate (triggers DGJS Music Bell Mini-Game!)
    const chimeStand = new THREE.Group();
    const archBar = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.18), royal);
    archBar.position.y = 2.25; chimeStand.add(archBar);
    for (const sx of [-1.2, 1.2]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.3, 8), royal);
      leg.position.set(sx, 1.15, 0); chimeStand.add(leg);
    }
    for (let b = 0; b < 5; b++) {
      const bell = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.34, 10), goldM);
      bell.position.set(-0.88 + b * 0.44, 1.92, 0);
      chimeStand.add(bell);
    }
    chimeStand.position.set(39.5, 0, -84.5);
    scene.add(chimeStand);
    world.dgjsBellStand = chimeStand;

    campus.position.set(34, 0, -96);
    scene.add(campus);
    addCollider(34, -96, 31, 16);
    mark(34, -96, '#2b3f8c', 8);
    addSign(scene, '拔萃女小學 · DGJS', 34, 6.2, -87.4, 13.5, '#ffd35c', 0, '#1e2d6b', '1 JORDAN ROAD · 佐敦道一號');
    const campusGlow = pointLight(0xffe6b0, 8, 28, 1.7);
    campusGlow.position.set(34, 6, -86); scene.add(campusGlow);
  }

  // ============ Jordan Cha Chaan Teng & Yue Hwa Corner (-17, -70) ============
  {
    const g = new THREE.Group();
    const tile = new THREE.MeshStandardMaterial({ map: buildingTexture('#c8beaa', 0.65, 'mosaic'), roughness: 0.78 });
    const blk = new THREE.Mesh(new THREE.BoxGeometry(11, 20, 11), tile);
    blk.position.y = 10; blk.castShadow = true; g.add(blk);
    const awning = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.45, 2.2), M(0xd99b26));
    awning.position.set(0, 3.6, -6.1); g.add(awning);
    const windowShop = new THREE.Mesh(new THREE.BoxGeometry(9.4, 2.8, 0.2),
      M(0xfff1c4, { emissive: 0xffd278, emissiveIntensity: 0.65, roughness: 0.25 }));
    windowShop.position.set(0, 1.7, -5.55); g.add(windowShop);
    g.position.set(-16.5, 0, -68);
    scene.add(g);
    addCollider(-16.5, -68, 11, 11);
    addSign(scene, '澳洲牛奶冰室 Dairy Cafe', -16.5, 4.9, -74.0, 9.5, '#1e274e', Math.PI, '#ffe066');
  }

  // ============================================================================
  // 2. YAU MA TEI DISTRICT (油麻地 — North of Jordan Road, z = -170..-110)
  // ============================================================================
  // ---- Former Yau Ma Tei Police Station (-52, -144) — Edwardian Classical ----
  {
    const g = new THREE.Group();
    const blueGrey = M(0x7c8fa6, { roughness: 0.74 });
    const whiteTrim = M(0xf2efe8, { roughness: 0.68 });
    const roofTile = M(0x6e3b32, { roughness: 0.78 });

    // V-shaped / curved corner Edwardian wings + colonnaded portico facing Canton/Public Square St
    const wingA = new THREE.Mesh(new THREE.BoxGeometry(18, 10.5, 9), blueGrey);
    wingA.position.set(0, 5.25, 0); wingA.castShadow = true; g.add(wingA);
    const wingB = new THREE.Mesh(new THREE.BoxGeometry(9, 10.5, 15), blueGrey);
    wingB.position.set(-6.5, 5.25, 6); wingB.castShadow = true; g.add(wingB);
    const cornerRotunda = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.4, 11.4, 14), whiteTrim);
    cornerRotunda.position.set(5.5, 5.7, 3.2); cornerRotunda.castShadow = true; g.add(cornerRotunda);
    const dome = new THREE.Mesh(new THREE.ConeGeometry(5.6, 2.8, 14), roofTile);
    dome.position.set(5.5, 12.8, 3.2); g.add(dome);
    // White horizontal neoclassical bands & arched colonnade
    for (const by of [3.6, 7.2, 10.6]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(18.6, 0.36, 9.5), whiteTrim);
      band.position.set(0, by, 0); g.add(band);
    }
    for (let x = -7; x <= 3; x += 2.5) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 3.5, 8), whiteTrim);
      col.position.set(x, 1.75, 4.8); g.add(col);
      framedWindow(g, x, 5.4, 4.58, 1.15, 1.85, 0, 0xffe4a0);
      framedWindow(g, x, 8.8, 4.58, 1.15, 1.65, 0, 0x9ec8e0);
    }
    const pitched = new THREE.Mesh(new THREE.BoxGeometry(19, 1.1, 9.8), roofTile);
    pitched.position.set(0, 11.2, 0); g.add(pitched);

    g.position.set(-52, 0, -144);
    scene.add(g);
    addCollider(-52, -144, 21, 14);
    mark(-52, -144, '#7c8fa6', 6);
    addSign(scene, '舊油麻地警署 Police Station', -52, 7.8, -134.0, 13, '#ffffff', 0, '#20385c', 'DECLARED MONUMENT · 1922');
  }

  // ---- Yau Ma Tei Wholesale Fruit Market & Red Brick Building (-78, -126) ----
  {
    const g = new THREE.Group();
    const stucco = M(0xe2d4b7, { roughness: 0.88 });
    const tinRoof = M(0x3f6854, { roughness: 0.65, metalness: 0.25 });
    const redBrick = brickMaterial('#9e3f30', '#d5c3b0');

    // Pre-war low-rise market sheds with pitched roofs & colourful fruit crates
    for (let i = 0; i < 3; i++) {
      const shed = new THREE.Mesh(new THREE.BoxGeometry(6.2, 5.2, 12), stucco);
      shed.position.set(-6 + i * 6.5, 2.6, 0); shed.castShadow = true; g.add(shed);
      const gable = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.8, 12.4, 3), tinRoof);
      gable.scale.set(1, 0.35, 1);
      gable.rotation.set(Math.PI / 2, 0, 0);
      gable.position.set(-6 + i * 6.5, 5.9, 0); g.add(gable);
    }
    // Colourful fruit boxes (oranges, mangoes, dragonfruit, apples)
    const fruitCols = [0xff8c24, 0xffd338, 0xe83a68, 0x58c446];
    for (let i = 0; i < 8; i++) {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.75, 1.1), M(fruitCols[i % 4]));
      crate.position.set(-7.5 + i * 2.2, 0.38, 6.8);
      g.add(crate);
    }
    // Engineer's Office of Former Pumping Station (Red Brick Building, 1895)
    const brickHouse = new THREE.Mesh(new THREE.BoxGeometry(8.5, 7.2, 7.5), redBrick);
    brickHouse.position.set(0, 3.6, -13); brickHouse.castShadow = true; g.add(brickHouse);
    const brickRoof = new THREE.Mesh(new THREE.ConeGeometry(6.2, 2.6, 4), M(0x5c342b));
    brickRoof.rotation.y = Math.PI / 4; brickRoof.position.set(0, 8.5, -13); g.add(brickRoof);

    g.position.set(-78, 0, -126);
    scene.add(g);
    addCollider(-78, -126, 20, 13);
    addCollider(-78, -139, 9, 8);
    mark(-78, -126, '#d98c3c', 6);
    addSign(scene, '油麻地果欄及紅磚屋 Fruit Market', -78, 6.5, -118.2, 13.5, '#ffd35c', 0, '#5c281c', 'EST. 1913 · 百年果欄');
  }

  // ---- Banyan Tree Square (榕樹頭) by Tin Hau Temple (-28, -126) ----
  {
    const g = new THREE.Group();
    const stone = M(0x9a968c, { roughness: 0.9 });
    const planter = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 5.2, 0.65, 14), stone);
    planter.position.y = 0.32; g.add(planter);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.25, 4.2, 8), M(0x5c422c));
    trunk.position.y = 2.2; g.add(trunk);
    const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(4.4, 1), M(0x2f743f));
    canopy.scale.set(1.25, 0.78, 1.25); canopy.position.y = 5.4; canopy.castShadow = true; g.add(canopy);
    g.position.set(-28, 0, -128);
    scene.add(g);
    addCollider(-28, -128, 9.5, 9.5);
    mark(-28, -128, '#2f743f', 5);
  }

  // ============================================================================
  // 3. TSIM SHA TSUI WATERFRONT & NATHAN ROAD ICONS
  // ============================================================================
  // ============ Clock Tower (-68, 118) — Edwardian red brick + octagonal belfry ============
  {
    const g = new THREE.Group();
    const brick = brickMaterial('#9b3d2e', '#cbb7a4'), stone = M(0xe8ddd0, { roughness: .7 });
    const granite = M(0xb7b0a4, { roughness: .62 });
    for (let i = 0; i < 4; i++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(8.4 - i * .55, .32, 8.4 - i * .55), granite);
      step.position.y = i * .28; g.add(step);
    }
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(6.2, 3.2, 6.2), granite);
    plinth.position.y = 1.7; plinth.castShadow = true; g.add(plinth);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(4.5, 18.6, 4.5), brick);
    shaft.position.y = 12.4; shaft.castShadow = true; g.add(shaft);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const quoin = new THREE.Mesh(new THREE.BoxGeometry(.42, 18.6, .42), stone);
      quoin.position.set(sx * 2.28, 12.4, sz * 2.28); g.add(quoin);
    }
    for (const y of [6.2, 10.4, 14.8]) {
      framedWindow(g, 0, y, 2.28, .95, 1.55, 0, 0x6e8ea0);
      framedWindow(g, 2.28, y, 0, .95, 1.55, Math.PI / 2, 0x6e8ea0);
      framedWindow(g, 0, y, -2.28, .95, 1.55, Math.PI, 0x6e8ea0);
      framedWindow(g, -2.28, y, 0, .95, 1.55, -Math.PI / 2, 0x6e8ea0);
    }
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(5.6, .55, 5.6), stone); cornice.position.y = 22; g.add(cornice);
    const clockBand = new THREE.Mesh(new THREE.BoxGeometry(5.1, 4.2, 5.1), brick); clockBand.position.y = 24.3; g.add(clockBand);
    const balcony = new THREE.Mesh(new THREE.BoxGeometry(6.4, .28, 6.4), stone); balcony.position.y = 22.4; g.add(balcony);
    const clockTex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const gg = c.getContext('2d');
      gg.fillStyle = '#fff8e2'; gg.beginPath(); gg.arc(64, 64, 60, 0, 7); gg.fill();
      gg.strokeStyle = '#1a1510'; gg.lineWidth = 5; gg.stroke();
      gg.lineWidth = 3;
      for (let n = 0; n < 12; n++) {
        const a = n / 12 * Math.PI * 2 - Math.PI / 2;
        gg.beginPath(); gg.moveTo(64 + Math.cos(a) * 46, 64 + Math.sin(a) * 46);
        gg.lineTo(64 + Math.cos(a) * 56, 64 + Math.sin(a) * 56); gg.stroke();
      }
      gg.lineWidth = 5;
      gg.beginPath(); gg.moveTo(64, 64); gg.lineTo(64, 22); gg.stroke();
      gg.lineWidth = 4;
      gg.beginPath(); gg.moveTo(64, 64); gg.lineTo(94, 72); gg.stroke();
      gg.fillStyle = '#1a1510'; gg.beginPath(); gg.arc(64, 64, 4, 0, 7); gg.fill();
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    })();
    for (let i = 0; i < 4; i++) {
      const face = new THREE.Mesh(new THREE.CircleGeometry(1.45, LOW_FX ? 12 : 22), new THREE.MeshBasicMaterial({ map: clockTex }));
      face.position.y = 24.3;
      if (i === 0) face.position.z = 2.58;
      if (i === 1) { face.position.z = -2.58; face.rotation.y = Math.PI; }
      if (i === 2) { face.position.x = 2.58; face.rotation.y = Math.PI / 2; }
      if (i === 3) { face.position.x = -2.58; face.rotation.y = -Math.PI / 2; }
      g.add(face);
    }
    const belfry = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 2.15, 4.2, 8), brick);
    belfry.position.y = 28.5; belfry.castShadow = true; g.add(belfry);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.7, .7, 12), stone); drum.position.y = 30.85; g.add(drum);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1.7, LOW_FX ? 8 : 14, LOW_FX ? 6 : 10, 0, Math.PI * 2, 0, Math.PI / 2), stone);
    dome.position.y = 31.15; g.add(dome);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, 5.4, 5), M(0xc9c3b6, { metalness: .55, roughness: .35 }));
    rod.position.y = 34.4; g.add(rod);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(.12, .45, 6), M(0xffd35c, { metalness: .7 })); tip.position.y = 37.2; g.add(tip);
    // Ornamental reflection pool beside the Clock Tower
    const poolWall = new THREE.Mesh(new THREE.BoxGeometry(10, 0.55, 5), granite);
    poolWall.position.set(9.5, 0.28, -2); g.add(poolWall);
    const poolWater = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 4.2), M(0x2c78b8, { roughness: 0.12, metalness: 0.65 }));
    poolWater.rotation.x = -Math.PI / 2; poolWater.position.set(9.5, 0.58, -2); g.add(poolWater);

    g.position.set(-68, 0, 118);
    scene.add(g);
    addCollider(-68, 118, 6.5, 6.5);
    mark(-68, 118, '#d9a23c', 4);
    const up = pointLight(0xffe2b0, 10, 35, 1.6);
    up.position.set(-68, 6, 122); scene.add(up);
  }

  // ============ TST Star Ferry Pier (-86, 120) — Interactive Ferry Boarding! ============
  {
    const g = new THREE.Group();
    const deck = new THREE.Mesh(new THREE.BoxGeometry(16, 1, 18), M(0x6e6a72));
    deck.position.y = 0.5; g.add(deck);
    const hall = new THREE.Mesh(new THREE.BoxGeometry(13, 5, 13), M(0xf3efe4));
    hall.position.y = 3.5; hall.castShadow = true; g.add(hall);
    const clockDisc = new THREE.Mesh(new THREE.CircleGeometry(.75, 16), M(0xf4ecd5));
    clockDisc.position.set(0, 5.1, -6.55); g.add(clockDisc);
    const dark = M(0x183947, { metalness: .3, roughness: .35 });
    for (const x of [-4.4, 0, 4.4]) {
      const door = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.6, .22), dark); door.position.set(x, 2.9, -6.62); g.add(door);
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.3, .25, 1.3), M(0x1f6b4a)); canopy.position.set(x, 5.15, -7); g.add(canopy);
    }
    for (const x of [-4.7, -1.55, 1.55, 4.7]) framedWindow(g, x, 4, 6.52, 2.1, 1.7, 0, 0x8fc4ce);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 13, 3, 1), M(0x1f6b4a));
    roof.scale.set(1, 0.25, 1);
    roof.rotation.set(Math.PI / 2, 0, Math.PI / 2);
    roof.position.y = 7;
    g.add(roof);
    for (const x of [-4.6, 4.6]) {
      const tower = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.2, 2.2), M(0xe6dfce)); tower.position.set(x, 7.8, 0); g.add(tower);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(1.6, 2.2, 4), M(0x1f6b4a)); cap.rotation.y = Math.PI / 4; cap.position.set(x, 10.5, 0); g.add(cap);
    }
    g.position.set(-86, 0, 120);
    scene.add(g);
    addCollider(-86, 120, 14, 14);
    addSign(scene, '⛴️ 天星碼頭 Star Ferry', -86, 6.8, 112.1, 12.5, '#1f6b4a', Math.PI, '#f4f0e4', 'PRESS E · 搭船過中環 TO CENTRAL');
    mark(-86, 120, '#1f6b4a', 5);
  }

  // ============ HK Cultural Centre (-48, 117) ============
  {
    const g = new THREE.Group();
    const wing = (sx) => {
      const shape = new THREE.Shape();
      shape.moveTo(0, 0); shape.lineTo(13, 0); shape.lineTo(13, 3.2); shape.lineTo(0, 11.4); shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, { depth: 9.5, bevelEnabled: false });
      const m = new THREE.Mesh(geo, M(0xdcc9b0, { roughness: .78 }));
      m.castShadow = true;
      m.scale.x = sx;
      m.position.z = -4.75;
      return m;
    };
    g.add(wing(-1), wing(1));
    const glass = M(0x1e4454, { metalness: .65, roughness: .16, emissive: 0x102832, emissiveIntensity: .45 });
    const lobby = new THREE.Mesh(new THREE.BoxGeometry(17.5, 5.6, 1.2), glass); lobby.position.set(0, 3.2, -5.2); g.add(lobby);
    const sandstone = M(0xd8cbb4, { roughness: .78 });
    for (let x = -11.5; x <= 11.5; x += 2.3) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(.42, 7.8, 1.7), sandstone); fin.position.set(x, 4, -5.55); fin.castShadow = true; g.add(fin);
    }
    for (let i = 0; i < 4; i++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(25 - i * 1.6, .28, 2.2), sandstone); step.position.set(0, .14 + i * .17, -7.3 - i * .75); g.add(step);
    }
    const roofLine = new THREE.Mesh(new THREE.BoxGeometry(27.5, .45, 10), M(0xb7aa94)); roofLine.position.y = 11.5; g.add(roofLine);
    const sculpture = new THREE.Mesh(new THREE.TorusKnotGeometry(1.15, .18, 48, 8), M(0x9c6e3d, { metalness: .8, roughness: .25 })); sculpture.position.set(9, 2.2, -8); sculpture.rotation.x = .6; g.add(sculpture);
    g.position.set(-48, 0, 117);
    scene.add(g);
    addCollider(-48, 117, 27, 10);
    mark(-48, 117, '#cfc4ae', 5);
    addSign(scene, '香港文化中心 Cultural Centre', -48, 4.4, 109.5, 12, '#ffd35c', Math.PI, '#322b48');
  }

  // ============ Space Museum (-20, 116) ============
  {
    const g = new THREE.Group();
    const shell = M(0xf4f1ea, { roughness: .36, metalness: 0.08 });
    const podium = M(0xd4c4ae, { roughness: .8 });
    const west = new THREE.Mesh(new THREE.BoxGeometry(11.5, 5.6, 12.5), podium);
    west.position.set(-6.8, 2.8, .4); west.castShadow = true; g.add(west);
    const westRoof = new THREE.Mesh(new THREE.BoxGeometry(12, .35, 13), M(0xcbbba6)); westRoof.position.set(-6.8, 5.75, .4); g.add(westRoof);
    const ribbon = M(0x1c3d52, { metalness: .6, roughness: .18, emissive: 0x0c2430, emissiveIntensity: .4 });
    for (const z of [-5.8, 6.6]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(10.2, 1.15, .12), ribbon);
      band.position.set(-6.8, 3.6, z); g.add(band);
    }
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 6.1, 2.4, LOW_FX ? 16 : 28), podium);
    drum.position.set(5.2, 1.2, 0); g.add(drum);
    const egg = new THREE.Mesh(new THREE.SphereGeometry(6.15, LOW_FX ? 18 : 36, LOW_FX ? 14 : 24), shell);
    egg.scale.set(1.02, 1.18, 1.06); egg.position.set(5.2, 6.35, 0); egg.castShadow = true; g.add(egg);
    const seamM = new THREE.MeshBasicMaterial({ color: 0xc5c4bf, transparent: true, opacity: .55 });
    const radials = LOW_FX ? 4 : 8;
    for (let i = 0; i < radials; i++) {
      const seam = new THREE.Mesh(new THREE.TorusGeometry(6.15, .03, 4, LOW_FX ? 16 : 32, Math.PI * .95), seamM);
      seam.rotation.set(0, i / radials * Math.PI * 2, 0); seam.position.set(5.2, 6.35, 0); g.add(seam);
    }
    const lobby = new THREE.Mesh(new THREE.BoxGeometry(8.4, 3.4, .4), M(0x16384a, { metalness: .65, roughness: .14, emissive: 0x0d2836, emissiveIntensity: .55 }));
    lobby.position.set(-1.2, 2.1, -6.35); g.add(lobby);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(9.2, .18, 1.8), M(0xe8e0d2)); canopy.position.set(-1.2, 3.95, -6.9); g.add(canopy);
    g.position.set(-20, 0, 116);
    scene.add(g);
    addCollider(-20, 116, 20, 13);
    mark(-20, 116, '#f2efe6', 5);
    addSign(scene, '香港太空館 Space Museum', -20, 5.2, 108.6, 13, '#7db8ff', Math.PI, '#1c2440');
    const up = pointLight(0x9fc8ff, 7, 24, 1.8);
    up.position.set(-14, 12, 116); scene.add(up);
  }

  // ============ HK Museum of Art (香港藝術館) — (4, 118) ============
  {
    const g = new THREE.Group();
    const waveGrey = M(0x8e959e, { roughness: 0.52, metalness: 0.25 });
    const bronze = M(0x9a7248, { roughness: 0.35, metalness: 0.65 });
    const glassBox = M(0x1e4258, { roughness: 0.14, metalness: 0.75, emissive: 0x123044, emissiveIntensity: 0.5 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(15, 11, 11), waveGrey);
    body.position.y = 5.5; body.castShadow = true; g.add(body);
    // Viewing gallery glass cube cantilevered at the top + ground glass atrium
    const skyGallery = new THREE.Mesh(new THREE.BoxGeometry(15.6, 3.2, 11.6), glassBox);
    skyGallery.position.y = 9.4; g.add(skyGallery);
    const groundAtrium = new THREE.Mesh(new THREE.BoxGeometry(14.2, 3.4, 11.4), glassBox);
    groundAtrium.position.y = 1.8; g.add(groundAtrium);
    // Bronze vertical louvres
    for (let x = -6.5; x <= 6.5; x += 1.3) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.4, 0.35), bronze);
      fin.position.set(x, 5.6, -5.65); g.add(fin);
    }
    g.position.set(4, 0, 118);
    scene.add(g);
    addCollider(4, 118, 15.5, 11.5);
    mark(4, 118, '#8e959e', 5);
    addSign(scene, '香港藝術館 HKMoA', 4, 5.2, 111.5, 11.5, '#ffd996', Math.PI, '#242b38');
  }

  // ============ The Peninsula (-24, 82) — 1928 Heritage H-Wing + 1994 Office Tower + Green Rolls-Royce ============
  {
    const g = new THREE.Group();
    const cream = M(0xeadcc4, { roughness: .72 });
    const stoneTrim = M(0xc8b696, { roughness: .68 });
    // Modern 30-storey Peninsula Tower rising right behind the 1928 heritage hotel!
    const officeTower = new THREE.Mesh(new THREE.BoxGeometry(18, 44, 7.5), cream);
    officeTower.position.set(0, 22, -4.8); officeTower.castShadow = true; g.add(officeTower);
    const towerGlass = ledGlassMaterial('#2a3d4f');
    const towerFront = new THREE.Mesh(new THREE.BoxGeometry(15.6, 36, 0.25), towerGlass);
    towerFront.position.set(0, 23, -0.95); g.add(towerFront);
    const helipadRoof = new THREE.Mesh(new THREE.BoxGeometry(19.2, 1.2, 8.4), M(0x587060));
    helipadRoof.position.set(0, 44.5, -4.8); g.add(helipadRoof);

    // Classic 1928 Colonial H-wing in front
    const centre = new THREE.Mesh(new THREE.BoxGeometry(12, 20, 8), cream);
    centre.position.y = 10; centre.castShadow = true; g.add(centre);
    for (const side of [-1, 1]) {
      const wingB = new THREE.Mesh(new THREE.BoxGeometry(6.4, 18, 12), cream);
      wingB.position.set(side * 9, 9, 2.2);
      wingB.castShadow = true;
      g.add(wingB);
      for (let fy = 3.2; fy < 17; fy += 2.8) {
        for (const wx of [-1.8, 0, 1.8]) framedWindow(g, side * 9 + wx, fy, 8.26, 1.05, 1.35, 0, 0xffd990);
      }
      const wingCornice = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.65, 12.6), stoneTrim);
      wingCornice.position.set(side * 9, 18.2, 2.2); g.add(wingCornice);
    }
    for (let fy = 3.2; fy <= 17.5; fy += 2.8) {
      for (const wx of [-3.6, -1.2, 1.2, 3.6]) framedWindow(g, wx, fy, 4.06, 1.2, 1.45, 0, 0xffe4a8);
    }
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(13, 0.9, 9), M(0x9c8a64));
    cornice.position.y = 20.4; g.add(cornice);

    // Porte-cochère + Brewster-green Peninsula Rolls-Royce parked in forecourt!
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(7.8, .48, 3.4), M(0x284d3a)); canopy.position.set(0, 4.6, 5.8); g.add(canopy);
    for (const x of [-3.1, -1.1, 1.1, 3.1]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(.18, .23, 4.4, 10), M(0xeee5d1)); col.position.set(x, 2.2, 6.7); g.add(col);
    }
    // Iconic Peninsula Green Rolls-Royce
    const rolls = new THREE.Group();
    const rrGreen = M(0x143828, { metalness: 0.72, roughness: 0.18 });
    const rrBody = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.68, 1.55), rrGreen); rrBody.position.y = 0.55; rolls.add(rrBody);
    const rrCab = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.56, 1.38), rrGreen); rrCab.position.set(-0.2, 1.12, 0); rolls.add(rrCab);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, 0.65), M(0xe6e8ec, { metalness: 0.9, roughness: 0.1 }));
    grille.position.set(1.92, 0.58, 0); rolls.add(grille);
    rolls.position.set(-4.2, 0, 6.2); g.add(rolls);

    // Fountain forecourt
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.2, 0.6, 16), M(0xb9b2a4));
    pool.position.set(0, 0.3, 9.2); g.add(pool);
    const waterDisc = new THREE.Mesh(new THREE.CircleGeometry(2.7, 16), M(0x3a8ad9, { roughness: 0.15, metalness: 0.6 }));
    waterDisc.rotation.x = -Math.PI / 2; waterDisc.position.set(0, 0.62, 9.2); g.add(waterDisc);
    const jet = new THREE.Mesh(new THREE.ConeGeometry(0.35, 2.3, 8), new THREE.MeshBasicMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0.72 }));
    jet.position.set(0, 1.65, 9.2); g.add(jet);
    world.systems.add('decorative', (_dt, t) => { jet.scale.y = 1 + Math.sin(t * 5) * 0.18; });

    g.position.set(-24, 0, 80);
    scene.add(g);
    addCollider(-24, 81, 25, 16);
    addCollider(-24, 89.2, 7, 4);
    mark(-24, 82, '#e8dcc2', 6);
    addSign(scene, 'The Peninsula 半島酒店', -24, 21.8, 84.5, 14, '#ffd35c', 0, '#23382e', 'THE GRANDE DAME OF THE FAR EAST · 1928');
  }

  // ============ 1881 Heritage (-48, 84) ============
  {
    const g = new THREE.Group();
    const cream = M(0xf3eee4, { roughness: .78 });
    const roofM = M(0x6a3a32, { roughness: .7 });
    const main = new THREE.Mesh(new THREE.BoxGeometry(16, 8.4, 10), cream);
    main.position.y = 4.2; main.castShadow = true; g.add(main);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(17.2, 1.05, 11), roofM); roof.position.y = 8.85; g.add(roof);
    for (let i = -2; i <= 2; i++) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(.32, .38, 8.2, 10), M(0xfffaf2));
      col.position.set(i * 3.1, 4.1, 5.15); g.add(col);
      const arch = new THREE.Mesh(new THREE.TorusGeometry(1.2, .18, 8, 18, Math.PI), cream);
      arch.position.set(i * 3.1, 6.05, 5.22); g.add(arch);
      framedWindow(g, i * 2.7, 3.4, -5.05, 1.3, 2.1, Math.PI, 0x8bb1bd);
    }
    const round = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.35, 11.5, LOW_FX ? 10 : 16), cream);
    round.position.set(7.4, 9.6, -1.2); round.castShadow = true; g.add(round);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(2.05, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), roofM);
    cap.position.set(7.4, 15.3, -1.2); g.add(cap);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 2.8, 6), M(0x8a8478, { metalness: .4 })); mast.position.set(7.4, 17.4, -1.2); g.add(mast);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(.38, 10, 8), M(0xc83c32, { metalness: .55 })); ball.position.set(7.4, 18.7, -1.2); g.add(ball);
    const fire = new THREE.Mesh(new THREE.BoxGeometry(6.5, 5.2, 5.5), brickMaterial('#8f3a32', '#c9b8a6'));
    fire.position.set(-10.5, 2.6, 1.5); fire.castShadow = true; g.add(fire);
    const fireRoof = new THREE.Mesh(new THREE.BoxGeometry(7.1, .55, 6.1), M(0x4a5c48)); fireRoof.position.set(-10.5, 5.4, 1.5); g.add(fireRoof);
    g.position.set(-48, 0, 84);
    scene.add(g);
    addCollider(-48, 84, 16, 11);
    addCollider(-58.5, 85.5, 7, 6);
    mark(-48, 84, '#f2ede2', 4);
    addSign(scene, '1881 Heritage', -48, 6.8, 90.2, 10, '#ffd35c', 0, '#2a2438');
  }

  // ============ iSQUARE (-20, 38) ============
  {
    const g = new THREE.Group();
    const curtain = ledGlassMaterial('#183654');
    const podium = new THREE.Mesh(new THREE.BoxGeometry(17.5, 10, 16.5), curtain);
    podium.position.set(0, 5, 0); podium.castShadow = true; g.add(podium);
    const mid = new THREE.Mesh(new THREE.BoxGeometry(13.5, 14, 12.5), curtain);
    mid.position.set(-1.2, 17.2, .8); mid.castShadow = true; g.add(mid);
    const top = new THREE.Mesh(new THREE.BoxGeometry(11, 16, 10.5), curtain);
    top.position.set(1.6, 32.2, -1.1); top.castShadow = true; g.add(top);
    [0xff5a6a, 0xffd35c, 0x5cffe8].forEach((col, i) => {
      const band = new THREE.Mesh(new THREE.BoxGeometry(13.8, 1.5, .22),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .88 }));
      band.position.set(-1.2, 12 + i * 5.2, 7.15); g.add(band);
    });
    const esc = new THREE.Mesh(new THREE.BoxGeometry(.75, 11, 1.2),
      M(0x6ce5e5, { emissive: 0x174f58, emissiveIntensity: 1, metalness: .55 }));
    esc.position.set(7.2, 8.4, 3.2); esc.rotation.z = -.42; g.add(esc);
    const crown = new THREE.Mesh(new THREE.BoxGeometry(12.4, 3.2, 11.6),
      M(0x0d2438, { metalness: .65, roughness: .18, emissive: 0x1a4e66, emissiveIntensity: .9 }));
    crown.position.set(1.6, 42, -1.1); g.add(crown);
    g.position.set(-20, 0, 38); scene.add(g);
    addCollider(-20, 38, 17.5, 16.5);
    mark(-20, 38, '#1b3550', 6);
    addSign(scene, 'iSQUARE 國際廣場', -10.4, 12, 38, 11, '#5cffe8', Math.PI / 2, '#101a36');
  }

  // ============ Chungking Mansions (19, 72) ============
  {
    const g = new THREE.Group();
    const tex = buildingTexture('#7d6c58', 0.58, 'mosaic');
    const grey = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.88 });
    for (let i = 0; i < 5; i++) {
      const blk = new THREE.Mesh(new THREE.BoxGeometry(4.1, 28, 11.5), grey);
      blk.position.set(-8.4 + i * 4.2, 17.2, .6); blk.castShadow = true; g.add(blk);
    }
    const podium = new THREE.Mesh(new THREE.BoxGeometry(22, 6.2, 14.5), M(0x6e5c49, { roughness: .88 }));
    podium.position.y = 3.1; g.add(podium);
    const signCols = [0xff5c5c, 0xffd35c, 0x7dffb2, 0x7db8ff, 0xff8fb6, 0xff9a3c];
    for (let i = 0; i < 6; i++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.15, .14), new THREE.MeshBasicMaterial({ color: signCols[i] }));
      s.position.set(-9.2 + i * 3.6, 3.6 + (i % 2) * .7, -7.35); g.add(s);
    }
    const led = new THREE.MeshBasicMaterial({ color: 0x4aa8ff });
    for (const y of [7.4, 14.2, 21]) {
      const band = new THREE.Mesh(new THREE.BoxGeometry(21.4, .18, .14), led); band.position.set(0, y, -6.2); g.add(band);
    }
    g.position.set(19, 0, 72);
    g.rotation.y = Math.PI;
    scene.add(g);
    addCollider(19, 72, 22, 14.5);
    mark(19, 72, '#6e5f4e', 6);
    addSign(scene, '重慶大廈 Chungking Mansions', 19, 8.5, 64.2, 14, '#ff9a5c', Math.PI, '#241c14');
  }

  // ============ K11 MUSEA (42, 114) — Fluted Bronze & Limestone + Cascading Terraces + Rosewood ============
  {
    const g = new THREE.Group();
    const limestone = limestoneMaterial();
    const wall = livingWallMaterial();
    const bronze = M(0x8c6844, { metalness: 0.65, roughness: 0.28 });
    const glass = M(0x163342, { metalness: .72, roughness: .12, emissive: 0x183440, emissiveIntensity: .6 });
    const warmGlow = new THREE.MeshBasicMaterial({ color: 0xffd89b });

    // Architectural stepped podium with recessed glazed galleries & bronze vertical mullions!
    const tiers = [
      [26, 6.8, 20, 3.4],
      [22.5, 5.2, 17.2, 9.6],
      [18.5, 4.8, 14.4, 14.8],
      [14.0, 4.2, 11.2, 19.5],
    ];
    for (const [w, h, d, y] of tiers) {
      const b = roundedBlock(w, h, d, 0.85, limestone);
      b.position.y = y;
      g.add(b);
      // Warm architectural cove light strip under each terrace overhang
      const cove = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.16, d + 0.3), warmGlow);
      cove.position.y = y + h * 0.5 + 0.05;
      g.add(cove);
    }
    // Vertical bronzed aluminum façade fins across street & harbour elevations
    for (let x = -11; x <= 11; x += 2.2) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 6.5, 0.42), bronze);
      fin.position.set(x, 3.5, -10.12);
      g.add(fin);
    }
    // Lush cascading vertical greenery walls + terraced shrubs
    for (const [w, h, y, z] of [[16, 4.6, 9.6, -8.72], [12, 4.2, 14.8, -7.32]]) {
      const green = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wall);
      green.position.set(0, y, z); g.add(green);
    }
    for (const side of [-1, 1]) {
      const sideWall = new THREE.Mesh(new THREE.PlaneGeometry(12, 6.4), wall);
      sideWall.rotation.y = side * Math.PI / 2; sideWall.position.set(side * 13.12, 3.6, -1.5); g.add(sideWall);
    }
    const gardenM = M(0x3b7656, { roughness: .85 });
    for (let i = 0; i < 12; i++) {
      const shrub = new THREE.Mesh(new THREE.IcosahedronGeometry(.48 + (i % 3) * .1, 1), gardenM);
      shrub.position.set(-7.5 + (i % 6) * 3, 22.0, -3 + (i % 2) * 3.4); g.add(shrub);
    }
    // Iconic K11 MUSEA Golden Lattice Atrium Arch ("Opera Theatre" glow)
    const entrance = new THREE.Mesh(new THREE.BoxGeometry(9.2, 5.4, .4), glass); entrance.position.set(0, 2.9, -10.2); g.add(entrance);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(4.4, .32, 8, 24, Math.PI), bronze);
    arch.position.set(0, 5.4, -10.35); g.add(arch);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 10), M(0xffcf70, { emissive: 0xd99426, emissiveIntensity: 0.9, metalness: 0.6 }));
    orb.position.set(0, 4.2, -9.6); g.add(orb);

    g.position.set(42, 0, 114);
    scene.add(g);
    addCollider(42, 114, 24, 22);
    mark(42, 114, '#d8c9b0', 7);
    addSign(scene, 'K11 MUSEA', 42, 15.5, 100.5, 11.5, '#ffe7c2', Math.PI, '#2a2016', 'VICTORIA DOCKSIDE');
    const up = pointLight(0xffb070, 9, 30, 1.7);
    up.position.set(42, 5, 100); scene.add(up);

    // Rosewood / Victoria Dockside Supertall (284m Kohn Pedersen Fox stepped limestone-and-glass tower!)
    const vd = new THREE.Group();
    const vdGlass = ledGlassMaterial('#16344c');
    const t1 = new THREE.Mesh(new THREE.BoxGeometry(11.5, 44, 11.5), vdGlass); t1.position.y = 22; t1.castShadow = true; vd.add(t1);
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(9.8, 28, 9.8), vdGlass); t2.position.y = 58; t2.castShadow = true; vd.add(t2);
    const t3 = new THREE.Mesh(new THREE.BoxGeometry(8.2, 14, 8.2), vdGlass); t3.position.y = 79; vd.add(t3);
    for (const ty of [44.2, 72.2, 86.2]) {
      const collar = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.7, 10.6), limestone);
      collar.position.y = ty; vd.add(collar);
    }
    vd.position.set(58, 0, 108);
    scene.add(vd);
    addCollider(58, 108, 11.5, 11.5);
    mark(58, 108, '#1a3d58', 4);
  }

  // ============ Harbour City + Ocean Terminal + China HK City (-80, 40) ============
  {
    const mallGroup = new THREE.Group();
    const mall = new THREE.Mesh(
      new THREE.BoxGeometry(18, 14, 78),
      new THREE.MeshStandardMaterial({ map: buildingTexture('#3d4e6e', 0.65, 'curtain'), roughness: 0.45, metalness: 0.35 }));
    mall.position.set(0, 7, 0); mall.castShadow = true; mallGroup.add(mall);
    const glass = M(0x21475c, { metalness: .68, roughness: .14, emissive: 0x0f2633, emissiveIntensity: .5 });
    const cream = M(0xe8e4d8, { roughness: .7 });
    for (const z of [-30, -12, 8, 28]) {
      const bay = new THREE.Mesh(new THREE.BoxGeometry(2.4, 8.2, 14), glass); bay.position.set(10.2, 5.8, z); mallGroup.add(bay);
      const awning = new THREE.Mesh(new THREE.BoxGeometry(2.8, .22, 14.2), cream); awning.position.set(11.1, 10.2, z); mallGroup.add(awning);
    }
    mallGroup.position.set(-80, 0, 40); scene.add(mallGroup);
    addCollider(-80, 40, 18, 78);
    mark(-80, 40, '#44506e', 8);
    addSign(scene, '海港城 Harbour City', -69.5, 10.5, 40, 15, '#7db8ff', Math.PI / 2, '#141c34');

    // China Hong Kong City (中港城 — iconic golden reflective glass towers north of Harbour City!)
    const chkc = new THREE.Mesh(
      new THREE.BoxGeometry(16, 24, 24),
      M(0xd4a43c, { metalness: 0.85, roughness: 0.15, emissive: 0x3d2a08, emissiveIntensity: 0.35 }));
    chkc.position.set(-82, 12, -18); chkc.castShadow = true; scene.add(chkc);
    addCollider(-82, -18, 16, 24);
    mark(-82, -18, '#d4a43c', 5);

    // Ocean Terminal + Cruise Liner
    const pier = new THREE.Group();
    const white = M(0xf2f4f6, { roughness: .5, metalness: .2 });
    for (const [w, h, d, y, x] of [[22, 3.2, 28, 1.6, 0], [18, 3, 22, 4.6, -1.2], [14, 2.6, 16, 7.4, -2.4]]) {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), white);
      deck.position.set(x, y, 0); pier.add(deck);
    }
    pier.position.set(-102, 0, 42); scene.add(pier);
    addCollider(-102, 42, 22, 28);

    const ship = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(11, 5.2, 46), M(0xf5f5f0)); hull.position.y = 2.6; ship.add(hull);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(11.1, .45, 46.1), M(0x1d4d8c)); stripe.position.y = 1.6; ship.add(stripe);
    const decks = new THREE.Mesh(new THREE.BoxGeometry(8.4, 4.2, 34), M(0xe8e8e0)); decks.position.y = 7.2; ship.add(decks);
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.45, 4.2, 10), M(0xd23a3a)); funnel.position.set(0, 11.4, -6); ship.add(funnel);
    ship.position.set(-118, 0, 55); scene.add(ship);
    addCollider(-118, 55, 12, 46);
  }

  // ============ Kowloon Mosque (-18, -4) ============
  {
    const g = new THREE.Group();
    const white = M(0xf7f4ee, { roughness: .68 });
    const green = M(0x2a8a5c, { roughness: .38, metalness: .12 });
    const gold = M(0xe8c15a, { metalness: .72, roughness: .3 });
    const main = new THREE.Mesh(new THREE.BoxGeometry(12.2, 7.4, 12.2), white);
    main.position.y = 3.7; main.castShadow = true; g.add(main);
    const band = new THREE.Mesh(new THREE.BoxGeometry(12.5, .45, 12.5), gold); band.position.y = 6.6; g.add(band);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(3.6, 16, 12), green);
    dome.scale.set(1, 1.22, 1); dome.position.y = 10.1; g.add(dome);
    const crescent = new THREE.Mesh(new THREE.TorusGeometry(.28, .05, 6, 12, Math.PI * 1.4), gold);
    crescent.rotation.z = .4; crescent.position.y = 15.2; g.add(crescent);
    for (const [mx, mz] of [[-5.4, -5.4], [5.4, -5.4], [-5.4, 5.4], [5.4, 5.4]]) {
      const minaret = new THREE.Mesh(new THREE.CylinderGeometry(.55, .68, 14.5, 10), white);
      minaret.position.set(mx, 7.25, mz); minaret.castShadow = true; g.add(minaret);
      const balcony = new THREE.Mesh(new THREE.CylinderGeometry(.95, .95, .22, 10), gold);
      balcony.position.set(mx, 12.4, mz); g.add(balcony);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(.95, 10, 8), green);
      cap.scale.set(1, 1.25, 1); cap.position.set(mx, 15.1, mz); g.add(cap);
    }
    const arch = new THREE.Mesh(new THREE.TorusGeometry(1.7, .22, 8, 16, Math.PI), gold);
    arch.position.set(0, 3.6, 6.2); g.add(arch);
    g.position.set(-18, 0, -4);
    scene.add(g);
    addCollider(-18, -4, 13, 13);
    mark(-18, -4, '#f5f2ea', 5);
    addSign(scene, '九龍清真寺 Kowloon Mosque', -18, 8.8, 3.2, 12, '#7dffb2', 0, '#14241c');
  }

  // ============ St Andrew's Church (16, -22) ============
  {
    const g = new THREE.Group();
    const brick = brickMaterial('#9e4a38', '#cbb7a4');
    const nave = new THREE.Mesh(new THREE.BoxGeometry(8, 6, 14), brick);
    nave.position.y = 3; nave.castShadow = true; g.add(nave);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 5.4, 14.5, 3, 1), M(0x5a4438));
    roof.scale.set(1, 0.45, 1);
    roof.rotation.set(Math.PI / 2, 0, Math.PI / 2);
    roof.position.y = 7.2;
    g.add(roof);
    const towerC = new THREE.Mesh(new THREE.BoxGeometry(4, 11, 4), brick);
    towerC.position.set(0, 5.5, 8.5); towerC.castShadow = true; g.add(towerC);
    const spireC = new THREE.Mesh(new THREE.ConeGeometry(2.8, 5, 4), M(0x5a4438));
    spireC.position.set(0, 13.5, 8.5); spireC.rotation.y = Math.PI / 4; g.add(spireC);
    const crossM = new THREE.MeshBasicMaterial({ color: 0xfff3d6 });
    const cv = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2, 0.22), crossM); cv.position.set(0, 17, 8.5); g.add(cv);
    const ch = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.22, 0.22), crossM); ch.position.set(0, 17.3, 8.5); g.add(ch);
    g.position.set(16, 0, -22);
    scene.add(g);
    addCollider(16, -22, 9, 16);
    addCollider(16, -13, 5, 5);
    mark(16, -22, '#9e4a38', 5);
    addSign(scene, "聖安德烈堂 St Andrew's", 16, 7.8, -30.6, 12, '#ffd97a', Math.PI, '#241a14');
  }

  // ============ Avenue of Stars (promenade, z≈126) ============
  {
    const starShape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = i / 10 * Math.PI * 2 - Math.PI / 2;
      const r = i % 2 === 0 ? 1 : 0.42;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      i === 0 ? starShape.moveTo(px, py) : starShape.lineTo(px, py);
    }
    starShape.closePath();
    const starGeo = new THREE.ShapeGeometry(starShape);
    const starM = new THREE.MeshStandardMaterial({ color: 0xd9a23c, metalness: 0.75, roughness: 0.28 });
    for (let i = 0; i < 9; i++) {
      const plaque = new THREE.Mesh(starGeo, starM);
      plaque.rotation.x = -Math.PI / 2;
      plaque.position.set(10 + i * 8, 0.06, 124 + (i % 2) * 3);
      scene.add(plaque);
    }
    const sg = new THREE.Group();
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2, 1.6, 10), M(0x6e6a72));
    ped.position.y = 0.8; sg.add(ped);
    const bronze = M(0x886432, { metalness: 0.85, roughness: 0.28 });
    const torsoS = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, 1.6, 8), bronze);
    torsoS.position.y = 2.8; torsoS.rotation.z = 0.15; sg.add(torsoS);
    const headS = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), bronze);
    headS.position.y = 3.85; sg.add(headS);
    const armA = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.5, 6), bronze);
    armA.position.set(0.7, 3.3, 0); armA.rotation.z = -1.25; sg.add(armA);
    const armB = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.3, 6), bronze);
    armB.position.set(-0.55, 2.45, 0); armB.rotation.z = 0.9; sg.add(armB);
    sg.position.set(40, 0, 126);
    scene.add(sg);
    addCollider(40, 126, 4, 4);
    addSign(scene, '星光大道 Avenue of Stars', 60, 3.4, 128, 14, '#ffd35c', Math.PI, '#241c2c');
  }

  // ============================================================================
  // 4. CENTRAL DISTRICT — HONG KONG ISLAND (中環 · 搭天星小輪 / 港鐵過海!)
  //    Walkable Waterfront & Financial Core: z = 216..292, x = -92..88
  // ============================================================================
  // ---- Central Star Ferry Pier 7 & Pier 8 (-42, 221) ----
  {
    const g = new THREE.Group();
    const cream = M(0xf3eee2, { roughness: 0.72 });
    const ferryGreen = M(0x1f6b4a, { roughness: 0.55 });
    const hall = new THREE.Mesh(new THREE.BoxGeometry(16, 5.5, 11), cream);
    hall.position.y = 2.75; hall.castShadow = true; g.add(hall);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(17.2, 0.65, 12), ferryGreen);
    roof.position.y = 5.8; g.add(roof);
    const clockT = new THREE.Mesh(new THREE.BoxGeometry(3.2, 4.4, 3.2), cream);
    clockT.position.set(0, 7.8, 2.5); g.add(clockT);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(2.3, 2.4, 4), ferryGreen);
    spire.rotation.y = Math.PI / 4; spire.position.set(0, 11.2, 2.5); g.add(spire);
    g.position.set(-42, 0, 221);
    scene.add(g);
    addCollider(-42, 221, 16, 11);
    mark(-42, 221, '#1f6b4a', 5);
    addSign(scene, '⛴️ 中環7號碼頭 Central Pier 7', -42, 6.8, 227.5, 13.5, '#1f6b4a', 0, '#f4f0e4', 'PRESS E · 搭天星小輪返尖沙咀 TO TST');
  }

  // ---- Hong Kong Observation Wheel (香港摩天輪 — Walkable on Central Harbourfront! -8, 227) ----
  {
    const hub = new THREE.Group();
    const wheel = new THREE.Group();
    const rimM = new THREE.MeshBasicMaterial({ color: 0xa6e2ff });
    const R = 14.5;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.34, 8, 36), rimM);
    wheel.add(rim);
    const innerRim = new THREE.Mesh(new THREE.TorusGeometry(R * 0.72, 0.16, 6, 32), rimM);
    wheel.add(innerRim);
    for (let i = 0; i < 8; i++) {
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, R * 2, 4), rimM);
      sp.rotation.z = i / 8 * Math.PI;
      wheel.add(sp);
    }
    hub.add(wheel);
    const podColors = [0xff8fb6, 0xffd35c, 0x7dffb2, 0x7db8ff];
    const pods = [];
    for (let i = 0; i < 12; i++) {
      const pod = new THREE.Mesh(new THREE.SphereGeometry(0.92, 8, 6),
        new THREE.MeshBasicMaterial({ color: podColors[i % 4] }));
      hub.add(pod);
      pods.push({ pod, a: i / 12 * Math.PI * 2 });
    }
    for (const s of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.58, R + 4, 6), M(0xe6ebf2, { metalness: 0.4 }));
      leg.rotation.x = s * 0.34;
      leg.position.set(0, -(R + 3) / 2, s * 3.1);
      hub.add(leg);
    }
    hub.position.set(-8, R + 2.5, 227);
    scene.add(hub);
    addCollider(-8, 227, 6.5, 7.5);
    mark(-8, 227, '#b56ce2', 5);
    addSign(scene, '香港摩天輪 Observation Wheel', -8, 4.2, 233.2, 13, '#ff8fb6', 0, '#1c2044');
    world.systems.add('decorative', (_dt, t) => {
      wheel.rotation.z = t * 0.14;
      for (const { pod, a } of pods) {
        const ang = a + t * 0.14;
        pod.position.set(Math.sin(ang) * R, Math.cos(ang) * R - 0.9, 0);
      }
    });
  }

  // ---- Two IFC (國際金融中心二期) — GLB HERO! (-46, 268) ----
  {
    const ifcGroup = new THREE.Group();
    const fallback = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 9.5, 98, 8), ledGlassMaterial('#244468'));
    shaft.position.y = 49; fallback.add(shaft);
    ifcGroup.add(fallback);
    loadHeroGlb('assets/landmarks/two-ifc/two-ifc-medium.glb', ifcGroup, fallback);
    ifcGroup.position.set(-46, 0, 268);
    ifcGroup.rotation.y = Math.PI; // Entrance faces north (-Z) toward Central Pier!
    scene.add(ifcGroup);
    addCollider(-46, 268, 22, 20);
    mark(-46, 268, '#7db8ff', 7);
    addSign(scene, '國際金融中心 Two IFC', -46, 9.5, 256.2, 13, '#8be9ff', Math.PI, '#10203a', '415M SUPERTALL · CENTRAL');
  }

  // ---- Jardine House (怡和大廈 — Iconic Round Porthole Windows! -20, 266) ----
  {
    const g = new THREE.Group();
    const tower = new THREE.Mesh(new THREE.BoxGeometry(14, 58, 14), portholeMaterial());
    tower.position.y = 29; tower.castShadow = true; g.add(tower);
    g.position.set(-20, 0, 266);
    scene.add(g);
    addCollider(-20, 266, 14, 14);
    mark(-20, 266, '#ece9e0', 5);
    addSign(scene, '怡和大廈 Jardine House', -20, 7.5, 258.2, 11, '#ffd984', Math.PI, '#263244');
  }

  // ---- Statue Square & Old Supreme Court / Court of Final Appeal (4, 266) ----
  {
    const g = new THREE.Group();
    const granite = M(0xd8d2c5, { roughness: 0.72 });
    const hall = new THREE.Mesh(new THREE.BoxGeometry(16, 9.5, 11), granite);
    hall.position.y = 4.75; hall.castShadow = true; g.add(hall);
    for (let x = -6.5; x <= 6.5; x += 2.6) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 8.8, 10), M(0xf0ece2));
      col.position.set(x, 4.4, -5.8); g.add(col);
    }
    const pediment = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 1.2, 3), granite);
    pediment.rotation.x = Math.PI / 2; pediment.scale.set(1.6, 1, 0.55); pediment.position.set(0, 10.6, -5.4); g.add(pediment);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(3.4, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), M(0x546e64));
    dome.position.set(0, 9.5, 0); g.add(dome);
    g.position.set(4, 0, 266);
    scene.add(g);
    addCollider(4, 266, 16.5, 12);
    mark(4, 266, '#d8d2c5', 5);
    addSign(scene, '終審法院及皇后像廣場 Statue Sq', 4, 6.2, 259.2, 13, '#ffe29a', Math.PI, '#2a2c38');
  }

  // ---- HSBC Main Building (滙豐總行大廈 — Foster Exoskeleton! 24, 272) ----
  {
    const g = new THREE.Group();
    const steel = M(0x9aa4b2, { metalness: 0.72, roughness: 0.28 });
    const glass = ledGlassMaterial('#203c54');
    const core = new THREE.Mesh(new THREE.BoxGeometry(15, 48, 13), glass);
    core.position.y = 26; core.castShadow = true; g.add(core);
    // Signature Coat-hanger Exoskeleton Mast Trusses & Open Ground Plaza
    for (const sx of [-6.8, 6.8]) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 52, 8), steel);
      mast.position.set(sx, 26, -6.8); g.add(mast);
    }
    for (const ty of [14, 28, 42]) {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(15.6, 0.85, 0.85), steel);
      beam.position.set(0, ty, -6.8); g.add(beam);
    }
    g.position.set(24, 0, 272);
    scene.add(g);
    addCollider(24, 272, 16, 14);
    mark(24, 272, '#9aa4b2', 5);
    addSign(scene, '滙豐總行 HSBC Building', 24, 8.2, 264.2, 11.5, '#ffffff', Math.PI, '#b8242c');
  }

  // ---- Bank of China Tower (中銀大廈 — I.M. Pei GLB HERO! 46, 274) ----
  {
    const bocGroup = new THREE.Group();
    const fallback = new THREE.Group();
    const prism = new THREE.Mesh(new THREE.CylinderGeometry(4, 10, 92, 4), ledGlassMaterial('#1a3d5c'));
    prism.position.y = 46; fallback.add(prism);
    bocGroup.add(fallback);
    loadHeroGlb('assets/landmarks/boc-tower/boc-tower-medium.glb', bocGroup, fallback);
    bocGroup.position.set(46, 0, 274);
    bocGroup.rotation.y = Math.PI;
    scene.add(bocGroup);
    addCollider(46, 274, 20, 20);
    mark(46, 274, '#9fd8ff', 7);
    addSign(scene, '中銀大廈 Bank of China Tower', 46, 9.5, 262.4, 14, '#b8ecff', Math.PI, '#122640', 'I.M. PEI · 貝聿銘建築傑作');
  }

  // ---- HK Convention & Exhibition Centre (香港會議展覽中心 — Silver Bird Wings! 74, 232) ----
  {
    const g = new THREE.Group();
    const silver = M(0xd8e0ea, { metalness: 0.78, roughness: 0.22 });
    const glass = ledGlassMaterial('#18405c');
    const base = new THREE.Mesh(new THREE.BoxGeometry(22, 8.5, 16), glass);
    base.position.y = 4.25; base.castShadow = true; g.add(base);
    // 3 tiered curved bird-wing roofs jutting into Victoria Harbour
    for (let i = 0; i < 3; i++) {
      const wing = new THREE.Mesh(new THREE.CylinderGeometry(11 - i * 1.5, 11 - i * 1.5, 24 - i * 2, 16, 1, false, -0.55, 1.1), silver);
      wing.rotation.z = Math.PI / 2;
      wing.scale.set(1, 1, 0.42);
      wing.position.set(0, 6.2 + i * 2.2, -2 + i * 2.5);
      g.add(wing);
    }
    g.position.set(74, 0, 232);
    scene.add(g);
    addCollider(74, 232, 23, 17);
    mark(74, 232, '#d8e0ea', 6);
    addSign(scene, '香港會議展覽中心 HKCEC', 74, 7.8, 241.5, 13, '#8be9ff', 0, '#142840');
  }

  // ============================================================================
  // 5. MTR TSUEN WAN LINE STATIONS (Jordan, TST, Central, Yau Ma Tei)
  // ============================================================================
  const mtrDefs = [
    [12, -68, '佐敦站 Jordan MTR'],
    [12, 42, '尖沙咀站 TST MTR'],
    [-8, 254, '中環站 Central MTR'],
    [12, -140, '油麻地站 Yau Ma Tei MTR'],
  ];
  for (const [mx, mz, name] of mtrDefs) {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.1, 3.2), M(0xb9344a, { roughness: 0.55 }));
    box.position.y = 1.55; box.castShadow = true; g.add(box);
    const top = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.5, 3.8), M(0x8a2438));
    top.position.y = 3.25; g.add(top);
    const roofLogo = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.18, 16), M(0xffffff));
    roofLogo.rotation.x = Math.PI / 2;
    roofLogo.position.set(0, 3.95, -1.5);
    g.add(roofLogo);
    g.position.set(mx, 0, mz);
    scene.add(g);
    addCollider(mx, mz, 4.6, 3.6);
    addSign(scene, `🚇 ${name}`, mx, 2.35, mz - 1.9, 5.2, '#ffffff', Math.PI, '#b9344a');
    mark(mx, mz, '#b9344a', 3.5);
  }
}

// Footprint rectangles where generic filler buildings must NOT spawn
export const LANDMARK_ZONES = [
  // Kowloon Park & Mosque
  { minX: -54, maxX: -12, minZ: -32, maxZ: 2 },
  // St Andrew's Church
  { minX: 6, maxX: 26, minZ: -32, maxZ: -8 },
  // iSQUARE
  { minX: -31, maxX: -9, minZ: 28, maxZ: 48 },
  // Chungking Mansions
  { minX: 7, maxX: 31, minZ: 60, maxZ: 84 },
  // The Peninsula + Office Tower
  { minX: -38, maxX: -10, minZ: 70, maxZ: 92 },
  // 1881 Heritage
  { minX: -62, maxX: -39, minZ: 76, maxZ: 92 },
  // Harbour City + China HK City
  { minX: -94, maxX: -68, minZ: -32, maxZ: 82 },
  // Temple St Night Market + Banyan Square
  { minX: -35, maxX: -21, minZ: -136, maxZ: -42 },
  // DGJS Campus (1 Jordan Road)
  { minX: 16, maxX: 52, minZ: -108, maxZ: -80 },
  // Jordan Dairy Cafe block
  { minX: -24, maxX: -10, minZ: -75, maxZ: -61 },
  // Yau Ma Tei Police Station & Fruit Market
  { minX: -65, maxX: -38, minZ: -154, maxZ: -132 },
  { minX: -92, maxX: -65, minZ: -146, maxZ: -116 },
  // MTR Stations
  { minX: 8, maxX: 18, minZ: -74, maxZ: -62 },
  { minX: 8, maxX: 18, minZ: 36, maxZ: 48 },
  { minX: 8, maxX: 18, minZ: -146, maxZ: -134 },
  { minX: -14, maxX: -2, minZ: 248, maxZ: 260 },
];
