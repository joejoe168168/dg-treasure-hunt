// ============================================================
// Authentic Hong Kong Landmarks across 4 Real Districts
// Powered by 14 Blender 4.2 LTS PBR .glb architectural models +
// Hong Kong streetscape icons:
//   • Yau Ma Tei: Former Yau Ma Tei Police Station (GLB),
//     Wholesale Fruit Market & 1895 Red Brick Building,
//     Tin Hau Banyan Square, Yau Ma Tei MTR
//   • Jordan: DGJS Campus at 1 Jordan Road (GLB + courtyard &
//     handbell pavilion), Yue Hwa Chinese Products Emporium,
//     Prudential Centre, Kowloon Cricket Club, Australia Dairy
//     Cafe on Parkes St, Temple St Night Market, Jordan MTR
//   • Tsim Sha Tsui: Park Lane Shopper's Boulevard (right by
//     spawn!), St Andrew's Church (GLB), Kowloon Mosque (GLB),
//     iSQUARE, Chungking Mansions, The Peninsula + Helipad
//     Tower (GLB), 1881 Heritage (GLB), Harbour City + Ocean
//     Terminal + Cruise Ship + ICC West Kowloon skyline,
//     Clock Tower (GLB), Star Ferry Pier (GLB), Cultural Centre
//     (GLB), Space Museum (GLB), HKMoA, K11 MUSEA (GLB) +
//     Rosewood Victoria Dockside, Avenue of Stars, TST MTR
//   • Central (across Victoria Harbour via Star Ferry / MTR):
//     Central Star Ferry Pier 7 (GLB), HK Observation Wheel,
//     Two IFC (GLB) + One IFC, Jardine House, Statue Square &
//     Court of Final Appeal, HSBC Main Building (GLB), Cheung
//     Kong Center, Bank of China Tower (GLB), HKCEC, Central MTR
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
 * Proper 3D two-sided architectural signboard — NEVER mirrors text from behind
 * and uses generous Z separation so sign faces never Z-fight on mobile GPUs.
 */
export function addSign(scene, text, x, y, z, w, color, ry = 0, bg = '#10142e', subText = '') {
  const aspect = subText ? 128 / 512 : 96 / 512;
  const h = w * aspect;
  const depth = 0.28;
  const group = new THREE.Group();

  const casing = new THREE.Mesh(SIGN_BOX_GEO, SIGN_FRAME_MAT);
  casing.scale.set(w + 0.18, h + 0.18, depth);
  group.add(casing);

  const faceMat = new THREE.MeshBasicMaterial({
    map: signTexture(text, color, bg, 44, subText),
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const front = new THREE.Mesh(SIGN_PLANE_GEO, faceMat);
  front.scale.set(w, h, 1);
  front.position.z = depth * 0.5 + 0.025;
  group.add(front);

  const back = new THREE.Mesh(SIGN_PLANE_GEO, faceMat);
  back.scale.set(w, h, 1);
  back.rotation.y = Math.PI;
  back.position.z = -(depth * 0.5 + 0.025);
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
    p.scale.set(0.08, 2.45, 0.08);
    p.position.set(sx, 1.22, 0);
    g.add(p);
  }
  const plateTex = signTexture(zh, '#111622', '#f7f8fb', 42, en);
  const faceMat = new THREE.MeshBasicMaterial({
    map: plateTex,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const casing = new THREE.Mesh(SIGN_BOX_GEO, new THREE.MeshStandardMaterial({ color: 0x1d3c8c, roughness: 0.5 }));
  casing.scale.set(2.9, 0.80, 0.14);
  casing.position.y = 2.15;
  g.add(casing);
  for (const dir of [1, -1]) {
    const face = new THREE.Mesh(SIGN_PLANE_GEO, faceMat);
    face.scale.set(2.76, 0.68, 1);
    face.position.set(0, 2.15, dir * 0.082);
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
  tex.repeat.set(1.5, 5);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: .86 });
}

function limestoneMaterial() {
  const tex = makeCanvasTexture((g) => {
    g.fillStyle = '#ddd0b8'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 110; i++) {
      g.fillStyle = `rgba(${205 + (i % 28)},${185 + (i % 20)},${152 + (i % 18)},.22)`;
      g.fillRect((i * 47) % 256, (i * 91) % 256, 22 + (i % 20), 10 + (i % 12));
    }
    g.fillStyle = 'rgba(92,70,44,.22)';
    for (let x = 0; x < 256; x += 12) g.fillRect(x, 0, 4, 256);
  });
  tex.repeat.set(3, 3);
  return new THREE.MeshStandardMaterial({ map: tex, roughness: .70, metalness: 0.12 });
}

function ledGlassMaterial(tint = '#1a3d58') {
  const tex = makeCanvasTexture((g) => {
    g.fillStyle = tint; g.fillRect(0, 0, 256, 256);
    const grad = g.createLinearGradient(0, 0, 256, 256);
    grad.addColorStop(0, 'rgba(160,220,255,0.24)');
    grad.addColorStop(0.5, 'rgba(20,45,75,0.08)');
    grad.addColorStop(1, 'rgba(120,190,245,0.20)');
    g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(210,235,255,.22)';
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
    map: tex, roughness: .14, metalness: .76, emissive: 0x103044, emissiveIntensity: .42,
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
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.50, metalness: 0.25 });
}

// Cached GLB loader so shared landmarks (e.g., Star Ferry Pier) parse once and clone cleanly
const GLB_VERSION = 'v=2.2';
const glbCache = new Map();
function loadHeroGlb(url, parent, fallbackGroup = null) {
  const versionedUrl = url.includes('?') ? `${url}&${GLB_VERSION}` : `${url}?${GLB_VERSION}`;
  if (!glbCache.has(versionedUrl)) {
    glbCache.set(versionedUrl, new Promise((resolve, reject) => {
      gltfLoader.load(versionedUrl, (gltf) => resolve(gltf.scene), undefined, reject);
    }));
  }
  glbCache.get(versionedUrl).then((template) => {
    const root = template.clone(true);
    root.traverse((node) => {
      if (node.isMesh) {
        node.castShadow = true;
        node.receiveShadow = true;
      }
    });
    if (fallbackGroup) fallbackGroup.visible = false;
    parent.add(root);
  }).catch(() => {
    if (fallbackGroup) fallbackGroup.visible = true;
  });
}

function makeSimpleFallback(w, h, d, color) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color, roughness: 0.72 }),
  );
  m.position.y = h * 0.5;
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return g;
}

export function addLandmarks(scene, world, { buildingTexture }) {
  const addCollider = (x, z, w, d, lowOnly = false) =>
    world.colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, lowOnly });
  const mark = (x, z, color, r = 5) => world.minimapItems.push({ x, z, color, r });
  const M = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.74, ...opts });
  const roofMat = M(0x838890, { roughness: 0.88 });
  const box6 = (wallM) => [wallM, wallM, roofMat, roofMat, wallM, wallM];

  // ============================================================================
  // 1. JORDAN HEARTLAND — DGJS CAMPUS (拔萃女小學, 1 Jordan Road) — BLENDER GLB!
  //    Real HK geography: bounded by Jordan Rd (south), Cox's Rd (west) & Gascoigne Rd (north)
  // ============================================================================
  {
    const campus = new THREE.Group();
    const fb = makeSimpleFallback(29, 13, 15, 0xf2efe8);
    campus.add(fb);
    loadHeroGlb('assets/landmarks/dgjs/dgjs-medium.glb', campus, fb);

    // Campus courtyard flagpoles & ornamental banyan trees
    const royal = M(0x1f3278, { metalness: 0.25, roughness: 0.4 });
    const goldM = M(0xffd35c, { metalness: 0.78, roughness: 0.24 });
    for (const fx of [-6.4, 6.8]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 8.8, 6), M(0xd8dce4, { metalness: 0.6 }));
      pole.position.set(fx, 4.4, 8.5); campus.add(pole);
      const flag = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.95, 0.04),
        new THREE.MeshBasicMaterial({ color: fx < 0 ? 0x1f3278 : 0xffd35c }));
      flag.position.set(fx + 0.82, 8.0, 8.5); campus.add(flag);
    }
    for (const tx of [-12.5, 12.8]) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 2.4, 7), M(0x5c432c));
      trunk.position.set(tx, 1.2, 8.2); campus.add(trunk);
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.9, 1), M(0x2f7d44));
      crown.position.set(tx, 3.3, 8.2); crown.castShadow = true; campus.add(crown);
    }

    // Musical Handbell Pavilion at 1 Jordan Road Gate (triggers DGJS Handbell Mini-Game!)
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
    addSign(scene, '拔萃女小學 · DGJS', 34, 6.4, -87.2, 13.5, '#ffd35c', 0, '#1e2d6b', '1 JORDAN ROAD · 佐敦道一號');
    const campusGlow = pointLight(0xffe6b0, 8, 28, 1.7);
    campusGlow.position.set(34, 6, -86); scene.add(campusGlow);
  }

  // ---- Real Jordan Neighborhood Context: Kowloon Cricket Club (九龍木球會, Cox's Rd south of DGJS!) ----
  {
    const kcc = new THREE.Group();
    const turfRing = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 11.8, 0.22, 24), M(0xd6cfc2));
    turfRing.scale.set(1.25, 1, 0.82); turfRing.position.y = 0.11; kcc.add(turfRing);
    const oval = new THREE.Mesh(new THREE.CylinderGeometry(10.8, 10.8, 0.26, 24), M(0x358848, { roughness: 0.92 }));
    oval.scale.set(1.25, 1, 0.82); oval.position.y = 0.15; oval.receiveShadow = true; kcc.add(oval);
    const pitch = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.05, 6.5), M(0xd8c89e));
    pitch.position.set(0, 0.30, 0); kcc.add(pitch);
    // Colonial white Cricket Pavilion
    const pav = new THREE.Mesh(new THREE.BoxGeometry(8.5, 4.2, 4.2), M(0xf5f0e4));
    pav.position.set(0, 2.2, -7.2); pav.castShadow = true; kcc.add(pav);
    const pavRoof = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.55, 4.8), M(0x7d3b30));
    pavRoof.position.set(0, 4.55, -7.2); kcc.add(pavRoof);
    kcc.position.set(34, 0, -58);
    scene.add(kcc);
    addCollider(34, -65.2, 9.2, 5.0);
    mark(34, -58, '#358848', 7);
    addSign(scene, '九龍木球會 Cricket Club', 34, 5.6, -65.2, 10.5, '#ffe89e', 0, '#1e4a2c', 'COX\'S ROAD · 覺士道');
  }

  // ---- Parkes Street Cha Chaan Teng Strip (澳洲牛奶公司 / 麥文記, -16.5, -68) ----
  {
    const g = new THREE.Group();
    const wall = new THREE.MeshStandardMaterial({ map: buildingTexture('#cfc2ac', 0.65, 'tonglau'), roughness: 0.76 });
    const blk = new THREE.Mesh(new THREE.BoxGeometry(11.2, 21, 11.2), box6(wall));
    blk.position.y = 10.5; blk.castShadow = true; blk.receiveShadow = true; g.add(blk);
    for (const [ax, az, w, d] of [[0, -6.0, 11.4, 2.0], [6.0, 0, 2.0, 11.4]]) {
      const awning = new THREE.Mesh(new THREE.BoxGeometry(w, 0.38, d), M(0xd99b26));
      awning.position.set(ax, 3.6, az); g.add(awning);
    }
    const shopGlow = M(0xfff1c4, { emissive: 0xffd278, emissiveIntensity: 0.7, roughness: 0.25 });
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(9.6, 2.8, 0.24), shopGlow); s1.position.set(0, 1.7, -5.58); g.add(s1);
    const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.8, 9.6), shopGlow); s2.position.set(5.58, 1.7, 0); g.add(s2);
    g.position.set(-16.5, 0, -68);
    scene.add(g);
    addCollider(-16.5, -68, 11.2, 11.2);
    addSign(scene, '澳洲牛奶冰室 Dairy Cafe', -16.5, 5.0, -74.0, 9.8, '#1e274e', Math.PI, '#ffe066', 'PARKES ST · 白加士街');
  }

  // ============================================================================
  // 1B. MONG KOK DISTRICT (旺角 — Northern Heart of Yau Tsim Mong, z = -234..-174)
  // ============================================================================
  // ---- Langham Place (朗豪坊, -26, -194) — BLENDER GLB Tower + Crystal Dome + Xpresscalators! ----
  {
    const g = new THREE.Group();
    const fb = makeSimpleFallback(24, 52, 15, 0xd6c4ae);
    g.add(fb);
    loadHeroGlb('assets/landmarks/langham-place/langham-place.glb', g, fb);
    g.position.set(-26, 0, -194);
    scene.add(g);
    addCollider(-26, -194, 24.5, 15.5);
    mark(-26, -194, '#d6c4ae', 7);
    addSign(scene, '朗豪坊 Langham Place', -13.2, 11.5, -194, 12.5, '#ffd35c', Math.PI / 2, '#2a1c38', 'MONG KOK · 通天梯地標');
  }

  // ---- Mong Kok Covered Pedestrian Footbridge (旺角行人天橋系統, 0, -223) — BLENDER GLB! ----
  {
    const g = new THREE.Group();
    loadHeroGlb('assets/landmarks/mongkok-bridge/mongkok-bridge.glb', g, null);
    g.position.set(0, 0, -223);
    scene.add(g);
    // Piers sit strictly on outer sidewalks (x = ±10.8), leaving 16m Nathan Rd 100% clear!
    addCollider(-10.8, -221, 2.2, 7.2);
    addCollider(10.8, -221, 2.2, 7.2);
    mark(0, -223, '#1f7d78', 4);
    addSign(scene, '旺角行人天橋 Mong Kok Bridge', 0, 9.8, -220.6, 12, '#9ce4ff', 0, '#124044');
  }

  // ---- Tung Choi Street Ladies' Market & Sneaker St (通菜街女人街 / 波鞋街, x = 26, z = -206..-182) ----
  {
    const lm = new THREE.Group();
    // Festive Mong Kok Market Archway at south entrance (z = -182)
    const archRed = M(0xc82834, { roughness: 0.5 });
    const archGold = M(0xf2be44, { metalness: 0.55, roughness: 0.32 });
    for (const sx of [-4.4, 4.4]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 6.2, 8), archRed);
      p.position.set(sx, 3.1, -182); lm.add(p);
    }
    const header = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.9, 0.7), archGold);
    header.position.set(0, 6.1, -182); lm.add(header);
    addSign(scene, '🛍️ 旺角女人街 Ladies\' Market', 26, 6.2, -181.5, 10.5, '#ffd35c', 0, '#8c1824', 'TUNG CHOI ST · 通菜街');

    // Authentic Hong Kong Red-White-Blue (紅白藍帆布) Striped Market Stalls!
    const rwbTex = makeCanvasTexture((g) => {
      const stripes = ['#c8222c', '#f5f6fa', '#1d4c9e', '#f5f6fa'];
      for (let i = 0; i < 16; i++) {
        g.fillStyle = stripes[i % 4];
        g.fillRect(i * 16, 0, 16, 256);
      }
    }, 256);
    const rwbMat = new THREE.MeshStandardMaterial({ map: rwbTex, roughness: 0.72 });
    const goodsCols = [0xff7eb6, 0xffd35c, 0x6be8ff, 0x8dff9e];
    for (let i = 0; i < 8; i++) {
      const sz = -205 + (i >> 1) * 6.2;
      const sx = (i % 2 === 0) ? -4.2 : 4.2;
      const stall = new THREE.Group();
      const awning = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 4.4), rwbMat);
      awning.position.y = 2.55; awning.rotation.z = sx < 0 ? -0.18 : 0.18; stall.add(awning);
      const rack = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.15, 3.8), M(0x6e5238));
      rack.position.y = 0.6; rack.castShadow = true; stall.add(rack);
      const merch = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.55, 3.4),
        new THREE.MeshBasicMaterial({ color: goodsCols[i % 4] }));
      merch.position.y = 1.35; stall.add(merch);
      stall.position.set(sx, 0, sz);
      lm.add(stall);
      addCollider(26 + sx, sz, 2.5, 4.2, true);
    }
    lm.position.x = 26;
    scene.add(lm);
    mark(26, -195, '#c82834', 5);
  }

  // ---- King's Park Sports Ground & Green Hill (京士柏遊樂場 — East of 1 Jordan Rd DGJS!) ----
  {
    const kp = new THREE.Group();
    const hill = new THREE.Mesh(new THREE.CylinderGeometry(11, 15, 4.2, 14), M(0x327d45, { roughness: 0.92 }));
    hill.scale.set(0.85, 1, 1.15); hill.position.y = 2.0; hill.receiveShadow = true; kp.add(hill);
    const court = new THREE.Mesh(new THREE.BoxGeometry(11, 0.18, 15), M(0x28689c, { roughness: 0.7 }));
    court.position.set(0, 4.15, 0); kp.add(court);
    const border = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.22, 13.0), M(0x358c56, { roughness: 0.75 }));
    border.position.set(0, 4.18, 0); kp.add(border);
    kp.position.set(78, 0, -96);
    scene.add(kp);
    addCollider(78, -96, 22, 26);
    mark(78, -96, '#327d45', 7);
    addSign(scene, '京士柏遊樂場 King\'s Park', 67.5, 5.8, -96, 10.5, '#aaffc2', -Math.PI / 2, '#1d4a2c');
  }

  // ---- West Kowloon Cultural District: Xiqu Centre, HSR Station (GLB) & M+ Museum! ----
  {
    const xq = new THREE.Group();
    const fb = makeSimpleFallback(17, 11, 24, 0xdce3ec);
    xq.add(fb);
    loadHeroGlb('assets/landmarks/xiqu-wkc/xiqu-wkc.glb', xq, fb);
    xq.position.set(-88, 0, -58);
    scene.add(xq);
    addCollider(-88, -58, 19, 27);
    mark(-88, -58, '#e8b454', 7);
    addSign(scene, '🎭 戲曲中心及西九高鐵站 Xiqu & HSR', -77.5, 8.6, -54, 14, '#ffd35c', Math.PI / 2, '#3a1824', 'WEST KOWLOON · 西九龍');

    // M+ Museum (Herzog & de Meuron inverted-T dark ceramic LED screen monolith!)
    const mplus = new THREE.Group();
    const podium = new THREE.Mesh(new THREE.BoxGeometry(18, 4.8, 16), M(0x8e9298, { roughness: 0.75 }));
    podium.position.y = 2.4; podium.castShadow = true; mplus.add(podium);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(3.8, 26, 14.5), ledGlassMaterial('#182c3e'));
    slab.position.y = 17.5; slab.castShadow = true; mplus.add(slab);
    mplus.position.set(-92, 0, -2);
    scene.add(mplus);
    addCollider(-92, -2, 18, 16);
    mark(-92, -2, '#3a5870', 5);
    addSign(scene, 'M+ 視覺文化博物館', -82.2, 7.4, -2, 10.5, '#8be9ff', Math.PI / 2, '#162230');
  }

  // ---- TST East: Hong Kong Science Museum & History Museum (香港科學館及歷史博物館, 82, -15) ----
  {
    const sm = new THREE.Group();
    const pinkTile = M(0xd8a6a0, { roughness: 0.68 });
    const slate = M(0x525c6e, { roughness: 0.55 });
    const energy = M(0xff8c28, { metalness: 0.55, roughness: 0.25, emissive: 0xd95c14, emissiveIntensity: 0.45 });

    const hallA = new THREE.Mesh(new THREE.BoxGeometry(14, 10.5, 16), box6(pinkTile));
    hallA.position.set(0, 5.25, -4); hallA.castShadow = true; sm.add(hallA);
    const hallB = new THREE.Mesh(new THREE.BoxGeometry(12, 8.5, 11), box6(slate));
    hallB.position.set(-1.5, 4.25, 9.5); hallB.castShadow = true; sm.add(hallB);
    const coneRoof = new THREE.Mesh(new THREE.ConeGeometry(4.4, 4.2, 16), M(0xc84a42));
    coneRoof.position.set(-3, 12.6, -4); sm.add(coneRoof);
    // Iconic 22m Twin-Tower Energy Machine Sculpture in forecourt!
    for (const sz of [-5.5, -2.5]) {
      const frame = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 8.2, 8), slate);
      frame.position.set(-8.2, 4.1, sz); sm.add(frame);
    }
    const ball1 = new THREE.Mesh(new THREE.SphereGeometry(0.85, 12, 10), energy);
    ball1.position.set(-8.2, 6.8, -4.0); sm.add(ball1);

    sm.position.set(82, 0, -15);
    scene.add(sm);
    addCollider(82, -19, 14.5, 16.5);
    addCollider(80.5, -5.5, 12.5, 11.5);
    mark(82, -15, '#d8a6a0', 6);
    addSign(scene, '🔬 香港科學館及歷史博物館 Science Museum', 73.5, 7.6, -15, 13.5, '#ffe29a', -Math.PI / 2, '#3a2234', 'TST EAST · 尖沙咀東');
  }

  // ============================================================================
  // 2. YAU MA TEI DISTRICT (油麻地 — North of Jordan Road, z = -170..-100)
  // ============================================================================
  // ---- Former Yau Ma Tei Police Station (-51, -138) — BLENDER GLB! ----
  {
    const g = new THREE.Group();
    const fb = makeSimpleFallback(18, 11, 11, 0x7589a2);
    g.add(fb);
    loadHeroGlb('assets/landmarks/ymt-police/ymt-police.glb', g, fb);
    g.position.set(-51, 0, -137);
    scene.add(g);
    addCollider(-51, -137, 19, 10.5);
    mark(-51, -137, '#7c8fa6', 6);
    addSign(scene, '舊油麻地警署 Police Station', -51, 13.6, -134.5, 13, '#ffffff', 0, '#20385c', 'DECLARED MONUMENT · 1922');
  }

  // ---- Yau Ma Tei Wholesale Fruit Market & 1895 Red Brick Building (-78, -126) ----
  {
    const g = new THREE.Group();
    const stucco = M(0xe5d6b8, { roughness: 0.84 });
    const tinRoof = M(0x35644e, { roughness: 0.58, metalness: 0.25 });
    const redBrick = brickMaterial('#9e3f30', '#d5c3b0');

    for (let i = 0; i < 3; i++) {
      const shed = new THREE.Mesh(new THREE.BoxGeometry(6.2, 5.2, 12), stucco);
      shed.position.set(-6 + i * 6.5, 2.6, 0); shed.castShadow = true; g.add(shed);
      const gable = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 3.8, 12.4, 3), tinRoof);
      gable.scale.set(1, 0.38, 1);
      gable.rotation.set(Math.PI / 2, Math.PI, 0);
      gable.position.set(-6 + i * 6.5, 5.8, 0); g.add(gable);
    }
    const fruitCols = [0xff8c24, 0xffd338, 0xe83a68, 0x58c446];
    for (let i = 0; i < 8; i++) {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.75, 1.1), M(fruitCols[i % 4]));
      crate.position.set(-7.5 + i * 2.2, 0.38, 6.8);
      g.add(crate);
    }
    const brickHouse = new THREE.Mesh(new THREE.BoxGeometry(8.5, 7.2, 7.5), box6(redBrick));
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

  // ---- Tin Hau Temple Complex (油麻地天后古廟, -44, -96) — BLENDER GLB! ----
  {
    const g = new THREE.Group();
    const fb = makeSimpleFallback(13, 6.5, 9, 0x9e2d2b);
    g.add(fb);
    loadHeroGlb('assets/landmarks/tin-hau-temple/tin-hau-temple.glb', g, fb);
    const smoke = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xdadada, transparent: true, opacity: 0.3 }));
    smoke.position.set(2.2, 4.2, 4.2); g.add(smoke);
    world.systems.add('decorative', (_dt, t) => {
      smoke.position.y = 4.2 + ((t * 0.5) % 2.4);
      smoke.material.opacity = 0.32 - ((t * 0.5) % 2.4) * 0.12;
      smoke.scale.setScalar(1 + ((t * 0.5) % 2.4) * 0.45);
    });
    g.position.set(-44, 0, -96);
    scene.add(g);
    addCollider(-44, -96, 13.4, 9.6);
    mark(-44, -96, '#9e2d2b', 5);
    addSign(scene, '油麻地天后古廟 Tin Hau Temple', -44, 8.5, -91.2, 11.5, '#ffd35c', 0, '#6e1c1c', 'DECLARED MONUMENT · 榕樹頭');
  }

  // ---- Kansu Street Jade Market & Broadway Cinematheque (玉器市場及百老匯電影中心) ----
  {
    // Jade Market green bazaar pavilion (-78, -98)
    const jm = new THREE.Group();
    const jadeRoof = M(0x1b7a58, { roughness: 0.45, metalness: 0.2 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(13, 3.8, 9), M(0xefe8d8));
    base.position.y = 1.9; base.castShadow = true; jm.add(base);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(8.6, 2.2, 4), jadeRoof);
    roof.rotation.y = Math.PI / 4; roof.scale.set(1.15, 1, 0.85); roof.position.y = 4.9; jm.add(roof);
    jm.position.set(-78, 0, -98);
    scene.add(jm);
    addCollider(-78, -98, 13.5, 9.5);
    mark(-78, -98, '#1b7a58', 5);
    addSign(scene, '🟢 甘肅街玉器市場 Jade Market', -70.5, 5.5, -98, 10.5, '#7dffb2', Math.PI / 2, '#103828');

    // Broadway Cinematheque & Kubrick Bookshop Cafe (-80, -159)
    const bc = new THREE.Group();
    const cobalt = M(0x1f4ca8, { roughness: 0.45 });
    const artYellow = M(0xf2c438, { roughness: 0.45 });
    const cinema = new THREE.Mesh(new THREE.BoxGeometry(13, 12, 11), box6(cobalt));
    cinema.position.y = 6.0; cinema.castShadow = true; bc.add(cinema);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(2.6, 13.2, 11.6), artYellow);
    fin.position.set(4.2, 6.6, 0); bc.add(fin);
    bc.position.set(-80, 0, -160);
    scene.add(bc);
    addCollider(-80, -160, 13.5, 11.5);
    mark(-80, -160, '#1f4ca8', 5);
    addSign(scene, '🎬 百老匯電影中心 Cinematheque', -72.5, 7.2, -160, 12, '#ffe066', Math.PI / 2, '#162858', 'KUBRICK CAFE · 駿發花園');
  }

  // ---- Banyan Tree Square (榕樹頭) by Tin Hau Temple (-28, -128) ----
  {
    const g = new THREE.Group();
    const stone = M(0x9e9a90, { roughness: 0.88 });
    const planter = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 5.2, 0.72, 16), stone);
    planter.position.y = 0.36; g.add(planter);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.25, 4.2, 8), M(0x5c422c));
    trunk.position.y = 2.2; g.add(trunk);
    const canopy = new THREE.Mesh(new THREE.DodecahedronGeometry(4.5, 1), M(0x2f743f));
    canopy.scale.set(1.28, 0.78, 1.28); canopy.position.y = 5.4; canopy.castShadow = true; g.add(canopy);
    g.position.set(-28, 0, -128);
    scene.add(g);
    addCollider(-28, -128, 9.5, 9.5);
    mark(-28, -128, '#2f743f', 5);
  }

  // ============================================================================
  // 3. TSIM SHA TSUI & NATHAN ROAD GOLDEN MILE
  // ============================================================================
  // ---- Park Lane Shopper's Boulevard (柏麗購物大道 — RIGHT BESIDE SPAWN on Nathan Rd!) ----
  {
    const pl = new THREE.Group();
    const whiteStone = M(0xf4f1ea, { roughness: 0.58 });
    const trimBlue = M(0x233b6e, { roughness: 0.45 });
    const shopWin = M(0xfff0c4, { emissive: 0xffcf75, emissiveIntensity: 0.65, roughness: 0.2 });
    const trunkM = M(0x5c422a);
    const leafM = M(0x2e7d43, { roughness: 0.85 });

    // Iconic 2-storey white colonnade retail pavilions + rooftop banyan tree avenue along Nathan Rd!
    for (let i = 0; i < 3; i++) {
      const pz = -26 + i * 9.2;
      const pav = new THREE.Mesh(new THREE.BoxGeometry(3.4, 5.2, 7.6), whiteStone);
      pav.position.set(0, 2.6, pz); pav.castShadow = true; pav.receiveShadow = true; pl.add(pav);
      const cornice = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.38, 8.0), trimBlue);
      cornice.position.set(0, 5.35, pz); pl.add(cornice);
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.5, 6.2), shopWin);
      win.position.set(1.72, 1.65, pz); pl.add(win);
      // Giant mature Nathan Road Banyan tree rising behind/above each pavilion!
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.45, 3.2, 7), trunkM);
      tr.position.set(-1.2, 6.6, pz); pl.add(tr);
      const cr = new THREE.Mesh(new THREE.DodecahedronGeometry(2.8, 1), leafM);
      cr.scale.set(1.15, 0.78, 1.25); cr.position.set(-0.6, 8.6, pz); cr.castShadow = true; pl.add(cr);
    }
    pl.position.set(-11.8, 0, 0);
    scene.add(pl);
    addCollider(-11.8, -16.8, 3.8, 26.5);
    addSign(scene, '柏麗購物大道 Park Lane', -9.8, 6.1, -16.8, 9.2, '#ffd35c', Math.PI / 2, '#1e3060');
  }

  // ---- St Andrew's Church (138 Nathan Rd, 16, -22) — BLENDER GLB! ----
  {
    const g = new THREE.Group();
    const fb = makeSimpleFallback(8.5, 12, 15, 0x9d4433);
    g.add(fb);
    loadHeroGlb('assets/landmarks/st-andrews/st-andrews.glb', g, fb);
    g.position.set(16, 0, -22);
    scene.add(g);
    addCollider(16, -22, 9, 16);
    addCollider(16, -13, 5, 5);
    mark(16, -22, '#9e4a38', 5);
    addSign(scene, "聖安德烈堂 St Andrew's", 16, 7.8, -30.8, 12, '#ffd97a', Math.PI, '#241a14', 'DECLARED MONUMENT · 1906');
  }

  // ---- Kowloon Mosque (-18, -4) — BLENDER GLB! ----
  {
    const g = new THREE.Group();
    const fb = makeSimpleFallback(12, 12, 12, 0xf6f3ec);
    g.add(fb);
    loadHeroGlb('assets/landmarks/kowloon-mosque/kowloon-mosque.glb', g, fb);
    g.position.set(-18, 0, -4);
    scene.add(g);
    addCollider(-18, -4, 13, 13);
    mark(-18, -4, '#f5f2ea', 5);
    addSign(scene, '九龍清真寺 Kowloon Mosque', -18, 9.2, 3.4, 12, '#7dffb2', 0, '#14241c');
  }

  // ---- Clock Tower (-68, 118) — BLENDER GLB! ----
  {
    const g = new THREE.Group();
    const fb = makeSimpleFallback(6.2, 32, 6.2, 0x9b3d2c);
    g.add(fb);
    loadHeroGlb('assets/landmarks/clock-tower/clock-tower.glb', g, fb);

    // Raised granite reflection pool beside the Clock Tower (elevated to y=0.62 -> zero z-fighting!)
    const poolWall = new THREE.Mesh(new THREE.BoxGeometry(10, 0.58, 5), M(0xb7b0a4));
    poolWall.position.set(9.8, 0.34, -2); g.add(poolWall);
    const poolWater = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 4.2), M(0x2c78b8, { roughness: 0.12, metalness: 0.65 }));
    poolWater.rotation.x = -Math.PI / 2; poolWater.position.set(9.8, 0.66, -2); g.add(poolWater);

    g.position.set(-68, 0, 118);
    scene.add(g);
    addCollider(-68, 118, 6.5, 6.5);
    mark(-68, 118, '#d9a23c', 4);
    const up = pointLight(0xffe2b0, 10, 35, 1.6);
    up.position.set(-68, 6, 122); scene.add(up);
  }

  // ---- TST Star Ferry Pier (-86, 120) — BLENDER GLB! ----
  {
    const g = new THREE.Group();
    const fb = makeSimpleFallback(14, 7, 14, 0xf4efe2);
    g.add(fb);
    loadHeroGlb('assets/landmarks/star-ferry-pier/star-ferry-pier.glb', g, fb);
    g.position.set(-86, 0, 120);
    scene.add(g);
    addCollider(-86, 120, 14, 14);
    addSign(scene, '⛴️ 天星碼頭 Star Ferry', -86, 7.2, 111.6, 12.5, '#1f6b4a', Math.PI, '#f4f0e4', 'PRESS E · 搭船過中環 TO CENTRAL');
    mark(-86, 120, '#1f6b4a', 5);
  }

  // ---- HK Cultural Centre (-48, 117) — BLENDER GLB Saddle-Curved Roof! ----
  {
    const g = new THREE.Group();
    const fb = makeSimpleFallback(25, 10, 10, 0xdecab4);
    g.add(fb);
    loadHeroGlb('assets/landmarks/cultural-centre/cultural-centre.glb', g, fb);
    g.position.set(-48, 0, 117);
    scene.add(g);
    addCollider(-48, 117, 27, 10.5);
    mark(-48, 117, '#cfc4ae', 5);
    addSign(scene, '香港文化中心 Cultural Centre', -48, 4.8, 109.4, 12, '#ffd35c', Math.PI, '#322b48');
  }

  // ---- HK Space Museum (-20, 116) — BLENDER GLB Geodesic Egg Dome! ----
  {
    const g = new THREE.Group();
    const fb = makeSimpleFallback(19, 8, 12, 0xf5f1e7);
    g.add(fb);
    loadHeroGlb('assets/landmarks/space-museum/space-museum.glb', g, fb);
    g.position.set(-20, 0, 116);
    scene.add(g);
    addCollider(-20, 116, 20, 13);
    mark(-20, 116, '#f2efe6', 5);
    addSign(scene, '香港太空館 Space Museum', -20, 5.2, 108.6, 13, '#7db8ff', Math.PI, '#1c2440');
    const up = pointLight(0x9fc8ff, 7, 24, 1.8);
    up.position.set(-14, 12, 116); scene.add(up);
  }

  // ---- HK Museum of Art (香港藝術館, 4, 118) ----
  {
    const g = new THREE.Group();
    const waveGrey = M(0x8e959e, { roughness: 0.48, metalness: 0.28 });
    const bronze = M(0x9a7248, { roughness: 0.32, metalness: 0.68 });
    const glassBox = M(0x1e4258, { roughness: 0.14, metalness: 0.78, emissive: 0x123044, emissiveIntensity: 0.5 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(15, 11, 11), waveGrey);
    body.position.y = 5.5; body.castShadow = true; g.add(body);
    const skyGallery = new THREE.Mesh(new THREE.BoxGeometry(15.6, 3.2, 11.6), glassBox);
    skyGallery.position.y = 9.4; g.add(skyGallery);
    const groundAtrium = new THREE.Mesh(new THREE.BoxGeometry(14.2, 3.4, 11.4), glassBox);
    groundAtrium.position.y = 1.8; g.add(groundAtrium);
    for (let x = -6.5; x <= 6.5; x += 1.3) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 4.4, 0.35), bronze);
      fin.position.set(x, 5.6, -5.68); g.add(fin);
    }
    g.position.set(4, 0, 118);
    scene.add(g);
    addCollider(4, 118, 15.5, 11.5);
    mark(4, 118, '#8e959e', 5);
    addSign(scene, '香港藝術館 HKMoA', 4, 5.2, 111.4, 11.5, '#ffd996', Math.PI, '#242b38');
  }

  // ---- The Peninsula (-24, 80) — BLENDER GLB H-Wing + Helipad Office Tower! ----
  {
    const g = new THREE.Group();
    const fb = makeSimpleFallback(22, 24, 14, 0xece0c9);
    g.add(fb);
    loadHeroGlb('assets/landmarks/peninsula/peninsula.glb', g, fb);
    g.position.set(-24, 0, 80);
    scene.add(g);
    addCollider(-24, 81, 25, 16);
    addCollider(-24, 89.0, 6.6, 4.0);
    mark(-24, 82, '#e8dcc2', 6);
    addSign(scene, 'The Peninsula 半島酒店', -24, 21.8, 84.8, 14, '#ffd35c', 0, '#23382e', 'THE GRANDE DAME OF THE FAR EAST · 1928');
  }

  // ---- 1881 Heritage (-48, 84) — BLENDER GLB Granite Arches & Time Ball Tower! ----
  {
    const g = new THREE.Group();
    const fb = makeSimpleFallback(16, 10, 10, 0xf5efe2);
    g.add(fb);
    loadHeroGlb('assets/landmarks/heritage-1881/heritage-1881.glb', g, fb);
    g.position.set(-48, 0, 84);
    scene.add(g);
    addCollider(-48, 84, 16.5, 11);
    mark(-48, 84, '#f2ede2', 4);
    addSign(scene, '1881 Heritage 前水警總部', -48, 11.4, 89.8, 11.5, '#ffd35c', 0, '#2a2438');
  }

  // ---- iSQUARE (-20, 38) ----
  {
    const g = new THREE.Group();
    const curtain = ledGlassMaterial('#183654');
    const podium = new THREE.Mesh(new THREE.BoxGeometry(17.5, 10, 16.5), box6(curtain));
    podium.position.set(0, 5, 0); podium.castShadow = true; g.add(podium);
    const mid = new THREE.Mesh(new THREE.BoxGeometry(13.5, 14, 12.5), box6(curtain));
    mid.position.set(-1.2, 17.2, .8); mid.castShadow = true; g.add(mid);
    const top = new THREE.Mesh(new THREE.BoxGeometry(11, 16, 10.5), box6(curtain));
    top.position.set(1.6, 32.2, -1.1); top.castShadow = true; g.add(top);
    [0xff5a6a, 0xffd35c, 0x5cffe8].forEach((col, i) => {
      const band = new THREE.Mesh(new THREE.BoxGeometry(13.9, 1.4, .28), new THREE.MeshBasicMaterial({ color: col }));
      band.position.set(-1.2, 12 + i * 5.2, 7.22); g.add(band);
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

  // ---- Chungking Mansions (19, 72) — Iconic 5-Block T-Plan & Glowing Ground Arcade ----
  {
    const g = new THREE.Group();
    const tex = buildingTexture('#8c7a66', 0.62, 'mosaic');
    const wallM = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.82 });
    for (let i = 0; i < 5; i++) {
      const blk = new THREE.Mesh(new THREE.BoxGeometry(4.0, 29, 11.5), box6(wallM));
      blk.position.set(-8.4 + i * 4.2, 17.8, .6); blk.castShadow = true; g.add(blk);
    }
    const podium = new THREE.Mesh(new THREE.BoxGeometry(22, 6.2, 14.5), M(0x52463a, { roughness: .75 }));
    podium.position.y = 3.1; g.add(podium);
    const arcadeGlow = M(0xffe8b0, { emissive: 0xffbe55, emissiveIntensity: 0.75, roughness: 0.25 });
    const arcFront = new THREE.Mesh(new THREE.BoxGeometry(19.5, 3.2, 0.28), arcadeGlow);
    arcFront.position.set(0, 1.8, -7.28); g.add(arcFront);
    const arcWest = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.2, 12.2), arcadeGlow);
    arcWest.position.set(11.04, 1.8, 0); g.add(arcWest);
    g.position.set(19, 0, 72);
    g.rotation.y = Math.PI;
    scene.add(g);
    addCollider(19, 72, 22, 14.5);
    mark(19, 72, '#6e5f4e', 6);
    addSign(scene, '重慶大廈 Chungking Mansions', 19, 8.5, 64.0, 14, '#ff9a5c', Math.PI, '#241c14', '36–44 NATHAN ROAD');
  }

  // ---- K11 MUSEA (42, 114) — BLENDER GLB + Rosewood Victoria Dockside Supertall! ----
  {
    const g = new THREE.Group();
    const fb = makeSimpleFallback(24, 20, 19, 0xd9ccb4);
    g.add(fb);
    loadHeroGlb('assets/landmarks/k11-musea/k11-musea.glb', g, fb);
    g.position.set(42, 0, 114);
    scene.add(g);
    addCollider(42, 114, 25, 20);
    mark(42, 114, '#d8c9b0', 7);
    addSign(scene, 'K11 MUSEA', 42, 14.5, 102.6, 11.5, '#ffe7c2', Math.PI, '#2a2016', 'VICTORIA DOCKSIDE');

    // Rosewood / Victoria Dockside Supertall (284m Kohn Pedersen Fox stepped tower)
    const vd = new THREE.Group();
    const vdGlass = ledGlassMaterial('#16344c');
    const limestone = limestoneMaterial();
    const t1 = new THREE.Mesh(new THREE.BoxGeometry(11.5, 44, 11.5), box6(vdGlass)); t1.position.y = 22; t1.castShadow = true; vd.add(t1);
    const t2 = new THREE.Mesh(new THREE.BoxGeometry(9.8, 28, 9.8), box6(vdGlass)); t2.position.y = 58; t2.castShadow = true; vd.add(t2);
    const t3 = new THREE.Mesh(new THREE.BoxGeometry(8.2, 14, 8.2), box6(vdGlass)); t3.position.y = 79; vd.add(t3);
    for (const ty of [44.2, 72.2, 86.2]) {
      const collar = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.75, 10.6), limestone);
      collar.position.y = ty; vd.add(collar);
    }
    vd.position.set(58, 0, 108);
    scene.add(vd);
    addCollider(58, 108, 11.5, 11.5);
    mark(58, 108, '#1a3d58', 4);
  }

  // ---- Harbour City + Ocean Terminal + China HK City + West Kowloon ICC Horizon! ----
  {
    const mallGroup = new THREE.Group();
    const mallWall = new THREE.MeshStandardMaterial({ map: buildingTexture('#3d5273', 0.68, 'curtain'), roughness: 0.35, metalness: 0.45 });
    const mall = new THREE.Mesh(new THREE.BoxGeometry(18, 14, 78), box6(mallWall));
    mall.position.set(0, 7, 0); mall.castShadow = true; mallGroup.add(mall);
    const glass = M(0x21475c, { metalness: .72, roughness: .12, emissive: 0x16384c, emissiveIntensity: .55 });
    const cream = M(0xe8e4d8, { roughness: .65 });
    for (const z of [-30, -12, 8, 28]) {
      const bay = new THREE.Mesh(new THREE.BoxGeometry(2.4, 8.2, 14), glass); bay.position.set(10.2, 5.8, z); mallGroup.add(bay);
      const awning = new THREE.Mesh(new THREE.BoxGeometry(2.8, .28, 14.2), cream); awning.position.set(11.1, 10.2, z); mallGroup.add(awning);
    }
    mallGroup.position.set(-80, 0, 40); scene.add(mallGroup);
    addCollider(-80, 40, 18, 78);
    mark(-80, 40, '#44506e', 8);
    addSign(scene, '海港城 Harbour City', -68.5, 10.8, 40, 15, '#7db8ff', Math.PI / 2, '#141c34', 'CANTON ROAD · 廣東道名店街');

    // China Hong Kong City (中港城 — iconic golden reflective glass towers!)
    const chkc = new THREE.Mesh(
      new THREE.BoxGeometry(16, 24, 24),
      M(0xd4a43c, { metalness: 0.85, roughness: 0.14, emissive: 0x3d2a08, emissiveIntensity: 0.35 }));
    chkc.position.set(-82, 12, -18); chkc.castShadow = true; scene.add(chkc);
    addCollider(-82, -18, 16, 24);
    mark(-82, -18, '#d4a43c', 5);

    // West Kowloon Cultural District & ICC (環球貿易廣場, 484m — Hong Kong's tallest tower!)
    const icc = new THREE.Group();
    const iccGlass = ledGlassMaterial('#244a72');
    const iccBase = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 11.2, 108, 4), iccGlass);
    iccBase.rotation.y = Math.PI / 4; iccBase.position.y = 54; icc.add(iccBase);
    const iccCrown = new THREE.Mesh(new THREE.BoxGeometry(11.6, 5.5, 11.6),
      M(0x9fd8ff, { emissive: 0x6ec4ff, emissiveIntensity: 0.9 }));
    iccCrown.position.y = 109.5; icc.add(iccCrown);
    icc.position.set(-124, 0, -48);
    scene.add(icc);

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

  // ---- Avenue of Stars (promenade, z≈126 — raised above promenade at y=0.11 with polygonOffset!) ----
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
    const starM = new THREE.MeshStandardMaterial({
      color: 0xd9a23c, metalness: 0.75, roughness: 0.28,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    for (let i = 0; i < 9; i++) {
      const plaque = new THREE.Mesh(starGeo, starM);
      plaque.rotation.x = -Math.PI / 2;
      plaque.position.set(10 + i * 8, 0.11, 124 + (i % 2) * 3);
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
  // ============================================================================
  // ---- Central Star Ferry Pier 7 (-42, 221) — BLENDER GLB! ----
  {
    const g = new THREE.Group();
    const fb = makeSimpleFallback(15, 7, 14, 0xf4efe2);
    g.add(fb);
    loadHeroGlb('assets/landmarks/star-ferry-pier/star-ferry-pier.glb', g, fb);
    g.rotation.y = Math.PI;
    g.position.set(-42, 0, 221);
    scene.add(g);
    addCollider(-42, 221, 16, 12);
    mark(-42, 221, '#1f6b4a', 5);
    addSign(scene, '⛴️ 中環7號碼頭 Central Pier 7', -42, 7.2, 228.8, 13.5, '#1f6b4a', 0, '#f4f0e4', 'PRESS E · 搭天星小輪返尖沙咀 TO TST');
  }

  // ---- Hong Kong Observation Wheel (香港摩天輪, -8, 227) ----
  {
    const hub = new THREE.Group();
    const wheel = new THREE.Group();
    const rimM = new THREE.MeshBasicMaterial({ color: 0xa6e2ff });
    const R = 14.5;
    wheel.add(new THREE.Mesh(new THREE.TorusGeometry(R, 0.34, 8, 36), rimM));
    wheel.add(new THREE.Mesh(new THREE.TorusGeometry(R * 0.72, 0.16, 6, 32), rimM));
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

  // ---- Two IFC (-46, 268) — BLENDER GLB! ----
  {
    const ifcGroup = new THREE.Group();
    const fb = makeSimpleFallback(18, 96, 18, 0x244c73);
    ifcGroup.add(fb);
    loadHeroGlb('assets/landmarks/two-ifc/two-ifc-medium.glb', ifcGroup, fb);
    ifcGroup.position.set(-46, 0, 268);
    ifcGroup.rotation.y = Math.PI;
    scene.add(ifcGroup);
    addCollider(-46, 268, 22, 20);
    mark(-46, 268, '#7db8ff', 7);
    addSign(scene, '國際金融中心 Two IFC', -46, 9.5, 256.2, 13, '#8be9ff', Math.PI, '#10203a', '415M SUPERTALL · CENTRAL');
  }

  // ---- Jardine House (怡和大廈 — Round Porthole Windows, -20, 266) ----
  {
    const g = new THREE.Group();
    const tower = new THREE.Mesh(new THREE.BoxGeometry(14, 58, 14), box6(portholeMaterial()));
    tower.position.y = 29; tower.castShadow = true; g.add(tower);
    g.position.set(-20, 0, 266);
    scene.add(g);
    addCollider(-20, 266, 14, 14);
    mark(-20, 266, '#ece9e0', 5);
    addSign(scene, '怡和大廈 Jardine House', -20, 7.5, 258.2, 11, '#ffd984', Math.PI, '#263244');
  }

  // ---- Statue Square & Court of Final Appeal (終審法院及皇后像廣場, 4, 266) ----
  {
    const g = new THREE.Group();
    const granite = M(0xd8d2c5, { roughness: 0.68 });
    const hall = new THREE.Mesh(new THREE.BoxGeometry(16, 9.5, 11), granite);
    hall.position.y = 4.75; hall.castShadow = true; g.add(hall);
    for (let x = -6.5; x <= 6.5; x += 2.6) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 8.8, 10), M(0xf0ece2));
      col.position.set(x, 4.4, -5.8); g.add(col);
    }
    const pediment = new THREE.Mesh(new THREE.CylinderGeometry(4.5, 4.5, 1.2, 3), granite);
    pediment.rotation.x = Math.PI / 2; pediment.scale.set(1.6, 1, 0.55); pediment.position.set(0, 10.6, -5.4); g.add(pediment);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(3.4, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), M(0x4d6b5e));
    dome.position.set(0, 9.5, 0); g.add(dome);
    g.position.set(4, 0, 266);
    scene.add(g);
    addCollider(4, 266, 16.5, 12);
    mark(4, 266, '#d8d2c5', 5);
    addSign(scene, '終審法院及皇后像廣場 Statue Sq', 4, 6.2, 259.2, 13, '#ffe29a', Math.PI, '#2a2c38');
  }

  // ---- HSBC Main Building (24, 272) — BLENDER GLB Exoskeleton + Bronze Lions! ----
  {
    const g = new THREE.Group();
    const fb = makeSimpleFallback(15, 50, 13, 0x9ea8b6);
    g.add(fb);
    loadHeroGlb('assets/landmarks/hsbc-hq/hsbc-hq.glb', g, fb);
    g.position.set(24, 0, 272);
    scene.add(g);
    addCollider(24, 272, 16, 14);
    mark(24, 272, '#9aa4b2', 5);
    addSign(scene, '滙豐總行 HSBC Building', 24, 8.2, 263.8, 11.5, '#ffffff', Math.PI, '#b8242c', 'FOSTER EXOSKELETON · 1 QUEEN\'S RD');
  }

  // ---- Bank of China Tower (46, 274) — BLENDER GLB I.M. Pei Crystal Prisms! ----
  {
    const bocGroup = new THREE.Group();
    const fb = makeSimpleFallback(18, 94, 18, 0x1c4368);
    bocGroup.add(fb);
    loadHeroGlb('assets/landmarks/boc-tower/boc-tower-medium.glb', bocGroup, fb);
    bocGroup.position.set(46, 0, 274);
    bocGroup.rotation.y = Math.PI;
    scene.add(bocGroup);
    addCollider(46, 274, 20, 20);
    mark(46, 274, '#9fd8ff', 7);
    addSign(scene, '中銀大廈 Bank of China Tower', 46, 9.5, 262.4, 14, '#b8ecff', Math.PI, '#122640', 'I.M. PEI · 貝聿銘建築傑作');
  }

  // ---- HK Convention & Exhibition Centre (74, 232) ----
  {
    const g = new THREE.Group();
    const silver = M(0xd8e0ea, { metalness: 0.78, roughness: 0.20 });
    const glass = ledGlassMaterial('#18405c');
    const base = new THREE.Mesh(new THREE.BoxGeometry(22, 8.5, 16), box6(glass));
    base.position.y = 4.25; base.castShadow = true; g.add(base);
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
    [12, -68,  '佐敦站 Jordan MTR'],
    [12, 42,   '尖沙咀站 TST MTR'],
    [-8, 254,  '中環站 Central MTR'],
    [12, -140, '油麻地站 Yau Ma Tei MTR'],
    [12, -202, '旺角站 Mong Kok MTR'],
  ];
  for (const [mx, mz, name] of mtrDefs) {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.1, 3.2), M(0xb9344a, { roughness: 0.50 }));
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
    addSign(scene, `🚇 ${name}`, mx, 2.35, mz - 1.92, 5.2, '#ffffff', Math.PI, '#b9344a');
    mark(mx, mz, '#b9344a', 3.5);
  }
}

// Footprint rectangles where generic filler buildings must NOT spawn
export const LANDMARK_ZONES = [
  // Kowloon Park, Park Lane Shopper's Boulevard & Mosque
  { minX: -54, maxX: -9, minZ: -32, maxZ: 3 },
  // St Andrew's Church
  { minX: 6, maxX: 26, minZ: -32, maxZ: -8 },
  // Kowloon Cricket Club (Cox's Road south of DGJS)
  { minX: 18, maxX: 50, minZ: -71, maxZ: -46 },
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
  // Yau Ma Tei Police Station, Fruit Market, Jade Market & Broadway Cinematheque
  { minX: -65, maxX: -38, minZ: -154, maxZ: -128 },
  { minX: -94, maxX: -65, minZ: -168, maxZ: -90 },
  // Tin Hau Temple
  { minX: -52, maxX: -36, minZ: -104, maxZ: -88 },
  // Mong Kok: Langham Place, Footbridge & Ladies' Market
  { minX: -42, maxX: -11, minZ: -205, maxZ: -183 },
  { minX: 19,  maxX: 33,  minZ: -212, maxZ: -178 },
  // King's Park, West Kowloon Xiqu/HSR/M+ & TST East Science Museum
  { minX: 66,  maxX: 92,  minZ: -110, maxZ: -82 },
  { minX: -102, maxX: -74, minZ: -74, maxZ: 10 },
  { minX: 70,  maxX: 92,  minZ: -30,  maxZ: 4 },
  // MTR Stations
  { minX: 8, maxX: 18, minZ: -74, maxZ: -62 },
  { minX: 8, maxX: 18, minZ: 36, maxZ: 48 },
  { minX: 8, maxX: 18, minZ: -146, maxZ: -134 },
  { minX: 8, maxX: 18, minZ: -208, maxZ: -196 },
  { minX: -14, maxX: -2, minZ: 248, maxZ: 260 },
];
