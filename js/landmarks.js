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
//     spawn!), St Andrew's Church, Kowloon Mosque, former
//     Kowloon British School, iSQUARE, Chungking Mansions,
//     Signal Hill, Peninsula (GLB), 1881 Heritage (GLB), Harbour City + Ocean
//     Terminal + Cruise Ship + ICC West Kowloon skyline,
//     Clock Tower (GLB), Star Ferry Pier (GLB), Cultural Centre
//     (GLB), Space Museum (GLB), HKMoA, K11 MUSEA +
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
import { createDgjsExterior, createTstFerryTerminal } from './art/hk-landmark-models.js';
import { createYauMaTeiPoliceExterior, createFruitMarketExterior, createYauMaTeiRedBrickExterior, createHeritageClockTower,
  createStreetMarket, MARKET_PITCHES } from './art/heritage-streets.js';
import {
  createKowloonMosqueExterior, createStAndrewsExterior, createChungkingMansionsExterior,
  createHarbourCityExterior, createK11MuseaExterior, createRosewoodDocksideExterior, ADDED_KOWLOON_ARCHITECTURE,
} from './art/kowloon-architecture.js';
import { CITY_ARCHITECTURE } from './art/city-architecture.js';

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
// Single merged two-sided sign face geometry (cuts 45+ draw calls across Hong Kong!)
export const SIGN_DUAL_GEO = (() => {
  const f = new THREE.PlaneGeometry(1, 1);
  f.translate(0, 0, 0.165);
  const b = new THREE.PlaneGeometry(1, 1);
  b.rotateY(Math.PI);
  b.translate(0, 0, -0.165);
  const pos = new Float32Array(f.attributes.position.count * 3 * 2);
  pos.set(f.attributes.position.array, 0);
  pos.set(b.attributes.position.array, f.attributes.position.array.length);
  const nrm = new Float32Array(f.attributes.normal.count * 3 * 2);
  nrm.set(f.attributes.normal.array, 0);
  nrm.set(b.attributes.normal.array, f.attributes.normal.array.length);
  const uv = new Float32Array(f.attributes.uv.count * 2 * 2);
  uv.set(f.attributes.uv.array, 0);
  uv.set(b.attributes.uv.array, f.attributes.uv.array.length);
  const idx = new Uint16Array(f.index.count * 2);
  idx.set(f.index.array, 0);
  for (let i = 0; i < b.index.count; i++) idx[f.index.count + i] = b.index.array[i] + f.attributes.position.count;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
})();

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
  const faces = new THREE.Mesh(SIGN_DUAL_GEO, faceMat);
  faces.scale.set(w, h, 1);
  group.add(faces);

  group.position.set(x, y, z);
  group.rotation.y = ry;
  scene.add(group);
  return group;
}

export function addOneWaySign(scene, text, x, y, z, w, color, ry = 0, bg = '#10142e', subText = '') {
  const aspect = subText ? 128 / 512 : 96 / 512;
  const h = w * aspect;
  const depth = 0.26;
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
  group.position.set(x, y, z);
  group.rotation.y = ry;
  scene.add(group);
  return group;
}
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

// Cached GLB loader so shared landmarks, vehicles & modular HK buildings parse once and clone cleanly
const GLB_VERSION = 'v=2.4.0';
const glbCache = new Map();
export function loadGlbTemplate(url) {
  const versionedUrl = url.includes('?') ? `${url}&${GLB_VERSION}` : `${url}?${GLB_VERSION}`;
  if (!glbCache.has(versionedUrl)) {
    glbCache.set(versionedUrl, new Promise((resolve, reject) => {
      gltfLoader.load(versionedUrl, (gltf) => resolve(gltf.scene), undefined, reject);
    }));
  }
  return glbCache.get(versionedUrl);
}
export function loadHeroGlb(url, parent, fallbackGroup = null, onLoaded = null) {
  const isVehicle = url.includes('vehicles/');
  loadGlbTemplate(url).then((template) => {
    const root = template.clone(true);
    root.traverse((node) => {
      if (node.isMesh) {
        node.castShadow = !isVehicle;
        node.receiveShadow = !isVehicle;
      }
    });
    if (fallbackGroup) {
      fallbackGroup.visible = false;
      parent.remove(fallbackGroup);
    }
    parent.add(root);
    if (onLoaded) onLoaded(root);
  }).catch(() => {
    if (fallbackGroup) fallbackGroup.visible = true;
  });
}

const SHARED_FB_GEO = new THREE.BoxGeometry(1, 1, 1);
function makeSimpleFallback(w, h, d, color) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(
    SHARED_FB_GEO,
    new THREE.MeshStandardMaterial({ color, roughness: 0.72 }),
  );
  m.scale.set(w, h, d);
  m.position.y = h * 0.5;
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return g;
}

export async function addLandmarks(scene, world, { buildingTexture, stage = () => {} }) {
  // The hand-built façades are CPU-heavy. Let input, layout and GLB callbacks
  // run between complete buildings, never halfway through collider registration.
  const yieldBuild = () => globalThis.scheduler?.yield?.() ?? new Promise(resolve => setTimeout(resolve, 0));

  const addCollider = (x, z, w, d, lowOnly = false) => {
    world.colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, lowOnly });
    const lastAdded = scene.children[scene.children.length - 1];
    if (!lowOnly && w >= 6 && d >= 6 && lastAdded?.isGroup && world.occluders) {
      world.occluders.push({
        minX: x - w / 2 - 0.3, maxX: x + w / 2 + 0.3,
        minZ: z - d / 2 - 0.3, maxZ: z + d / 2 + 0.3,
        group: lastAdded,
      });
    }
  };
  const mark = (x, z, color, r = 5) => world.minimapItems.push({ x, z, color, r });
  function facadePlaque(text, subText, x, y, z, w, h, bg, yaw = Math.PI, parent = scene) {
    const material = new THREE.MeshBasicMaterial({ map: signTexture(text, '#fff6df', bg, 38, subText) });
    const mesh = new THREE.Mesh(SIGN_PLANE_GEO, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, 1);
    mesh.rotation.y = yaw;
    parent.add(mesh);
  }
  const M = (color, opts = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.74, ...opts });
  const roofMat = M(0x838890, { roughness: 0.88 });
  const box6 = (wallM) => [wallM, wallM, roofMat, roofMat, wallM, wallM];

  await stage('jordan');
  // ============================================================================
  // 1. JORDAN HEARTLAND — exterior-inspired DGJS at 1 Jordan Road.
  // +Z in model space faces the game plaza; this is not the real campus orientation.
  // ============================================================================
  {
    const campus = createDgjsExterior();
    campus.position.set(34, 0, -56);
    campus.rotation.y = Math.PI;
    scene.add(campus);
    addCollider(34, -56, 30.5, 15.5);
    mark(34, -56, '#2b3f8c', 8);
    facadePlaque('拔萃女小學 · DGJS', '1 JORDAN ROAD · 佐敦道一號', 34.3, 3.61, -63.54, 7.65, 1.10, '#182e4c');

    // A street-side wayfinding marker only. No school interiors, models or
    // tour code are needed until a player actually chooses to go inside.
    const gate = new THREE.Group();
    gate.name = 'DGJS tour entrance';
    gate.position.set(34, 0, -66.5);
    scene.add(gate);
    world.dgjsGate = gate;
    const gateRing = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.96, 36),
      new THREE.MeshBasicMaterial({
        color: 0x31d7ff, side: THREE.DoubleSide, polygonOffset: true,
        polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      }));
    gateRing.rotation.x = -Math.PI / 2;
    gateRing.position.y = .18;
    gate.add(gateRing);
    const signPost = new THREE.Mesh(SIGN_BOX_GEO, SIGN_FRAME_MAT);
    signPost.scale.set(.12, 1.8, .12);
    signPost.position.set(-2.25, .9, 1.25);
    gate.add(signPost);
    addSign(gate, '校園遊 · School Tour', -2.25, 1.85, 1.25, 3.8,
      '#8ffaff', Math.PI, '#0c3958', '行入藍圈 · TAP OR ENTER');
    // Raycast the gap inside the ring as well as its painted rim and sign.
    // Invisible meshes remain pickable without another render draw.
    const gateHit = new THREE.Mesh(SIGN_BOX_GEO, SIGN_FRAME_MAT);
    gateHit.visible = false;
    gateHit.scale.set(3.7, 2.5, 2.6);
    gateHit.position.y = 1.25;
    gate.add(gateHit);
    mark(34, -66.5, '#27cdf4', 3);

    // The handbell station is a fictional game prop in the plaza.
    const chimeStand = new THREE.Group();
    const fbBell = makeSimpleFallback(3.2, 3.8, 3.2, 0x1f3278);
    chimeStand.add(fbBell);
    loadHeroGlb('assets/landmarks/dgjs-handbell-pavilion/dgjs-handbell-pavilion.glb', chimeStand, fbBell);
    chimeStand.rotation.y = Math.PI;
    chimeStand.position.set(40.5, 0, -69.5);
    scene.add(chimeStand);
    world.dgjsBellStand = chimeStand;

    const bellRing = new THREE.Mesh(
      new THREE.RingGeometry(2.15, 2.85, 28),
      new THREE.MeshBasicMaterial({
        color: 0xffcf48, side: THREE.DoubleSide, transparent: true, opacity: 0.88,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      }),
    );
    bellRing.rotation.x = -Math.PI / 2;
    bellRing.position.set(40.5, 0.18, -69.5);
    scene.add(bellRing);
    const bellBeacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 1.7, 3.6, 12, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffd85c, transparent: true, opacity: 0.055,
        side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
      }),
    );
    bellBeacon.position.set(40.5, 1.8, -69.5);
    scene.add(bellBeacon);
    addOneWaySign(scene, '女拔手鈴 · Handbell Game', 41.2, 3.98, -71.25, 6.8, '#ffe39b', Math.PI, '#261d5c', '遊戲場景 · TAP OR PRESS E');
    mark(40.5, -69.5, '#ffcf48', 4);
  }

  // ---- Kowloon Cricket Club (九龍木球會, 10 Cox's Road) — its game lawn sits across the plaza. ----
  {
    const kcc = new THREE.Group();
    const fbKcc = makeSimpleFallback(20, 0.5, 18, 0x358848);
    kcc.add(fbKcc);
    loadHeroGlb('assets/landmarks/kcc/kcc.glb', kcc, fbKcc);
    kcc.position.set(34, 0, -98);
    scene.add(kcc);
    addCollider(34, -106.2, 9.8, 5.0); // Clubhouse pavilion only — keeps camera sightline 100% open over green lawn!
    addCollider(34, -97.0, 20.0, 16.0, true);
    mark(34, -98, '#358848', 7);
    addSign(scene, '九龍木球會 Cricket Club', 34, 5.4, -103.5, 10.5, '#ffe89e', 0, '#1e4a2c', 'COX\'S ROAD · 覺士道');
  }

  // ---- Parkes Street Cha Chaan Teng Strip (澳洲牛奶公司, -16.5, -68) — BLENDER GLB! ----
  {
    const g = new THREE.Group();
    const fbAd = makeSimpleFallback(11, 20, 11, 0xd8cab0);
    g.add(fbAd);
    loadHeroGlb('assets/landmarks/australia-dairy/australia-dairy.glb', g, fbAd);
    g.position.set(-16.5, 0, -68);
    scene.add(g);
    addCollider(-16.5, -68, 11.2, 11.2);
    addSign(scene, '澳洲牛奶冰室 Dairy Cafe', -16.5, 5.2, -74.0, 9.8, '#1e274e', Math.PI, '#ffe066', 'PARKES ST · 白加士街');
  }

  await stage('mongkok');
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

  // ---- Tung Choi Street Ladies' Market (通菜街女人街) ----
  {
    scene.add(createStreetMarket('ladies'));
    for (const { x, z, w, d } of MARKET_PITCHES.ladies) addCollider(x, z, w, d, true);
    addHkStreetSign(scene, '通菜街 · 女人街', 'TUNG CHOI STREET', 22.15, -181.5, 0);
    mark(26, -195, '#c82834', 5);
  }
  // ---- Reference-based heritage stops on the compressed Kowloon street grid. ----
  for (const p of ADDED_KOWLOON_ARCHITECTURE) {
    await yieldBuild();
    const g = p.create();
    g.position.set(p.x, 0, p.z);
    g.rotation.y = p.yaw;
    scene.add(g);
    addCollider(p.x, p.z, p.w, p.d);
    mark(p.x, p.z, p.color, 5);
    facadePlaque(p.label, p.sub, p.x + p.signZ * Math.sin(p.yaw), p.signY,
      p.z + p.signZ * Math.cos(p.yaw), p.signWidth, 1.14, p.bg, p.yaw);
  }
  // Separate blocks keep both courtyard passages walkable. A plaque belongs
  // to its building, so the camera can hide the two together near the player.
  for (const p of CITY_ARCHITECTURE) {
    await yieldBuild();
    const g = p.create();
    g.position.set(p.x, 0, p.z);
    g.rotation.y = p.yaw;
    scene.add(g);
    addCollider(p.x, p.z, p.w, p.d);
    if (!p.label) continue;
    mark(p.x, p.z, p.color, 5);
    facadePlaque(p.label, p.sub, p.signX ?? 0, p.signY, p.signZ, p.signWidth, p.signWidth / 4, p.bg, 0, g);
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

    // M+ Museum (Herzog & de Meuron inverted-T dark ceramic LED screen monolith — BLENDER GLB!)
    const mplus = new THREE.Group();
    const fbMp = makeSimpleFallback(18, 28, 16, 0x364844);
    mplus.add(fbMp);
    loadHeroGlb('assets/landmarks/m-plus/m-plus.glb', mplus, fbMp);
    mplus.position.set(-92, 0, -2);
    scene.add(mplus);
    addCollider(-92, -2, 18, 16);
    mark(-92, -2, '#3a5870', 5);
    addSign(scene, 'M+ 視覺文化博物館', -82.2, 7.4, -2, 10.5, '#8be9ff', Math.PI / 2, '#162230');
  }

  // ---- TST East: Hong Kong Science Museum & History Museum (82, -15) — BLENDER GLB! ----
  {
    const sm = new THREE.Group();
    const fbSm = makeSimpleFallback(14, 11, 16, 0xd8a6a0);
    sm.add(fbSm);
    loadHeroGlb('assets/landmarks/science-museum/science-museum.glb', sm, fbSm);
    sm.position.set(82, 0, -15);
    scene.add(sm);
    addCollider(82, -19, 14.5, 16.5);
    addCollider(80.5, -5.5, 12.5, 11.5);
    mark(82, -15, '#d8a6a0', 6);
    addSign(scene, '🔬 香港科學館及歷史博物館 Science Museum', 73.5, 7.6, -15, 13.5, '#ffe29a', -Math.PI / 2, '#3a2234', 'TST EAST · 尖沙咀東');
  }

  await stage('ymt');
  // ============================================================================
  // 2. YAU MA TEI DISTRICT (油麻地 — North of Jordan Road, z = -170..-100)
  // ============================================================================
  // ---- Former Yau Ma Tei Police Station (627 Canton Road, Grade 2 historic building) ----
  {
    const g = createYauMaTeiPoliceExterior();
    g.position.set(-51, 0, -137);
    scene.add(g);
    addCollider(-51, -137, 19, 10.5);
    mark(-51, -137, '#7c8fa6', 6);
    facadePlaque('舊油麻地警署', 'FORMER POLICE STATION · 627 CANTON ROAD', -51, 3.30, -131.982,
      4.40, 0.52, '#475c63', 0);
  }

  // ---- Waterloo cluster: market west of Reclamation, theatre just east of it,
  // ---- and the red-brick office across the compressed Canton/Shanghai spine.
  {
    await yieldBuild();
    const g = createFruitMarketExterior();
    g.position.set(-94.3, 0, -160.4);
    scene.add(g);
    addCollider(-94.3, -160.4, 20, 13);
    mark(-94.3, -160.4, '#d98c3c', 6);
    facadePlaque('油麻地果欄', 'YAU MA TEI FRUIT MARKET', -91.91, 3.48, -155.608, 3.57, 0.61, '#5c5c48', 0);

    await yieldBuild();
    const office = createYauMaTeiRedBrickExterior();
    office.position.set(-48.6, 0, -161.3);
    office.rotation.y = Math.PI / 2;
    scene.add(office);
    addCollider(-48.6, -161.3, 8, 8.6);
    mark(-48.6, -161.3, '#a95a48', 4);
    facadePlaque('紅磚屋 Red Brick Building', '1895 · 8 WATERLOO ROAD', -44.94, 3.04, -161.3,
      6.95, 0.82, '#6b4239', Math.PI / 2);

    // Existing treasure stays in its original playable spot, marked as a game clue.
    addSign(scene, '果欄尋寶線索 Fruit Market Trail', -73.5, 2.9, -117.6, 7.3,
      '#fff1d0', 0, '#575440', 'GAME CLUE · MARKET IS NORTH');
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

  // ---- Kansu Street Jade Market & Broadway Cinematheque — BLENDER GLBs! ----
  {
    const jm = new THREE.Group();
    const fbJm = makeSimpleFallback(13, 5, 9, 0x1b7a58);
    jm.add(fbJm);
    loadHeroGlb('assets/landmarks/jade-market/jade-market.glb', jm, fbJm);
    jm.position.set(-78, 0, -98);
    scene.add(jm);
    addCollider(-78, -98, 13.5, 9.5);
    mark(-78, -98, '#1b7a58', 5);
    addSign(scene, '🟢 甘肅街玉器市場 Jade Market', -70.5, 5.5, -98, 10.5, '#7dffb2', Math.PI / 2, '#103828');

    const bc = new THREE.Group();
    const fbBc = makeSimpleFallback(13, 14, 11, 0x1f4ca8);
    bc.add(fbBc);
    loadHeroGlb('assets/landmarks/cinematheque/cinematheque.glb', bc, fbBc);
    bc.position.set(-88.5, 0, -135.5);
    scene.add(bc);
    addCollider(-88.5, -135.5, 13.5, 11.5);
    mark(-88.5, -135.5, '#1f4ca8', 5);
    addSign(scene, '🎬 百老匯電影中心 Cinematheque', -81.0, 7.2, -135.5, 12, '#ffe066', Math.PI / 2, '#162858', 'KUBRICK CAFE · 駿發花園');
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

  await stage('tst');
  // ============================================================================
  // 3. TSIM SHA TSUI & NATHAN ROAD GOLDEN MILE
  // ============================================================================
  // ---- Park Lane Shopper's Boulevard (柏麗購物大道 — BLENDER GLB!) ----
  {
    const pl = new THREE.Group();
    const fbPl = makeSimpleFallback(3.6, 6, 25, 0xf4f1ea);
    fbPl.position.z = -16.8;
    pl.add(fbPl);
    loadHeroGlb('assets/landmarks/park-lane/park-lane.glb', pl, fbPl);
    pl.position.set(-11.8, 0, 0);
    scene.add(pl);
    addCollider(-11.8, -16.8, 3.8, 26.5);
    addSign(scene, '柏麗購物大道 Park Lane', -9.8, 6.1, -16.8, 9.2, '#ffd35c', Math.PI / 2, '#1e3060');
  }

  // ---- St Andrew's Church, 138 Nathan Road: see the west-facing public frontage. ----
  {
    const g = createStAndrewsExterior();
    g.position.set(16, 0, -22);
    g.rotation.y = -Math.PI / 2;
    scene.add(g);
    addCollider(16, -22, 8.2, 13.5);
    mark(16, -22, '#a65744', 5);
    facadePlaque("聖安德烈堂 St Andrew's", "GOTHIC REVIVAL · 138 NATHAN RD", 12.48, 2.78, -22.4,
      7.15, 0.98, '#5b3d35', -Math.PI / 2);
  }

  // ---- Kowloon Masjid: west of Nathan Road beside Kowloon Park and Haiphong Road. ----
  {
    const g = createKowloonMosqueExterior();
    // Leave a narrow map gap between the marble plinth and Park Lane's shops.
    g.position.set(-19.8, 0, -4);
    g.rotation.y = Math.PI / 2;
    scene.add(g);
    addCollider(-19.8, -4, 11.7, 12);
    mark(-19.8, -4, '#f5f2ea', 5);
    facadePlaque('九龍清真寺 Kowloon Mosque', '105 NATHAN RD · FIND FOUR MINARETS',
      -15.32, 5.55, -4, 8.3, 1.03, '#2d514c', Math.PI / 2);
  }

  await yieldBuild();
  // ---- Kowloon-Canton Railway Clock Tower (-68, 118) ----
  {
    const g = createHeritageClockTower();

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

  // ---- Kowloon Point's low, two-storey TST Star Ferry terminal (not Central Pier 7). ----
  {
    const g = createTstFerryTerminal();
    g.position.set(-86, 0, 120);
    scene.add(g);
    addCollider(-86, 120, 14, 14);
    facadePlaque('尖沙咀天星碼頭 · Star Ferry', '中環 · CENTRAL', -86, 3.58, 113.035, 10.75, 0.74, '#145040');
    mark(-86, 120, '#1f6b4a', 5);

    // Fictional waterfront fast-travel point; the real TST pier is the building to its west.
    const promPier = new THREE.Group();
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.45, 5.2), M(0x1b6848, { roughness: 0.42 }));
    canopy.position.y = 3.9; promPier.add(canopy);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(7.5, 0.22, 5.5), M(0xf4efe0));
    trim.position.y = 3.65; promPier.add(trim);
    for (const [px, pz] of [[-3.1, -2.1], [3.1, -2.1], [-3.1, 2.1], [3.1, 2.1]]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 3.7, 8), M(0xf4efe0));
      col.position.set(px, 1.85, pz); promPier.add(col);
    }
    promPier.position.set(-34, 0, 126.5);
    scene.add(promPier);
    addSign(scene, '海濱捷徑 · Harbour Shortcut', -34, 4.4, 123.5, 9.5, '#7dffb2', Math.PI, '#124a36', '遊戲捷徑 · IN-GAME FAST TRAVEL');
    // Single-sided directional arrow facing Nathan Rd (looking +Z, -X Star Ferry piers are to the RIGHT ➡!)
    addOneWaySign(scene, '天星碼頭 · STAR FERRY ➡', -6, 6.4, 106.5, 12.4, '#7dffb2', Math.PI, '#124a36', '沿海濱向西行 · WEST ALONG THE PROMENADE');
    mark(-34, 125, '#1f8c5e', 4.5);

    // Glowing Emerald Star Ferry Boarding Rings + Vertical Light Beacons at all 3 Ferry Landings!
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x4cffb0, side: THREE.DoubleSide, transparent: true, opacity: 0.85,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    const beaconMat = new THREE.MeshBasicMaterial({
      color: 0x4cffb0, transparent: true, opacity: 0.052,
      side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const ferryRings = [];
    for (const [fx, fz] of [[-86, 109], [-34, 122], [-42, 230]]) {
      const rMesh = new THREE.Mesh(new THREE.RingGeometry(1.7, 2.35, 28), ringMat);
      rMesh.rotation.x = -Math.PI / 2;
      rMesh.position.set(fx, 0.18, fz);
      scene.add(rMesh);
      const bMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.5, 3.6, 12, 1, true), beaconMat);
      bMesh.position.set(fx, 1.8, fz);
      scene.add(bMesh);
      ferryRings.push(rMesh);
    }
    world.systems.add('decorative', (_dt, t) => {
      const s = 1 + Math.sin(t * 3.2) * 0.08;
      for (const rm of ferryRings) rm.scale.setScalar(s);
    });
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

  // ---- HK Museum of Art (香港藝術館, 4, 118) — BLENDER GLB! ----
  {
    const g = new THREE.Group();
    const fb = makeSimpleFallback(15, 11, 11, 0x8e959e);
    g.add(fb);
    loadHeroGlb('assets/landmarks/hkmoa/hkmoa.glb', g, fb);
    g.position.set(4, 0, 118);
    scene.add(g);
    addCollider(4, 118, 15.5, 11.5);
    mark(4, 118, '#8e959e', 5);
    addSign(scene, '香港藝術館 HKMoA', 4, 5.2, 111.4, 11.5, '#ffd996', Math.PI, '#242b38');
  }

  await yieldBuild();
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

  // ---- iSQUARE (-20, 38) — BLENDER GLB! ----
  {
    const g = new THREE.Group();
    const fb = makeSimpleFallback(17, 40, 16, 0x183654);
    g.add(fb);
    loadHeroGlb('assets/landmarks/isquare/isquare.glb', g, fb);
    g.position.set(-20, 0, 38);
    scene.add(g);
    addCollider(-20, 38, 17.5, 16.5);
    mark(-20, 38, '#1b3550', 6);
    addSign(scene, 'iSQUARE 國際廣場', -10.4, 12, 38, 11, '#5cffe8', Math.PI / 2, '#101a36');
  }

  // ---- Chungking Mansions: east-side Nathan Road façade and closed shopfront. ----
  {
    const g = createChungkingMansionsExterior();
    g.position.set(19, 0, 72);
    g.rotation.y = -Math.PI / 2;
    g.scale.set(0.82, 1, 1.02);
    scene.add(g);
    addCollider(19, 72, 14.5, 17.8);
    mark(19, 72, '#b09883', 6);
    facadePlaque('重慶大廈 Chungking Mansions', 'FIVE BLOCKS · 36–44 NATHAN ROAD',
      11.85, 4.59, 72, 8.68, 1.12, '#66423b', -Math.PI / 2);
  }

  await yieldBuild();
  // ---- Victoria Dockside: planted K11 podium and its adjacent stepped Rosewood tower. ----
  {
    const g = createK11MuseaExterior();
    g.position.set(42, 0, 114.6);
    scene.add(g);
    addCollider(42, 114.6, 25, 20);
    mark(42, 114.6, '#d8c9b0', 7);
    facadePlaque('K11 MUSEA 海濱', 'VICTORIA DOCKSIDE · LIVING WALL', 42.4, 4.41, 105.55,
      8.5, 0.93, '#655646', Math.PI);
    facadePlaque('K11 MUSEA', 'ART BY THE HARBOUR', 42.1, 4.49, 124.03,
      7.3, 0.80, '#655646', 0);

    const vd = createRosewoodDocksideExterior();
    vd.position.set(59.5, 0, 111.6);
    scene.add(vd);
    addCollider(59.5, 111.6, 11.6, 11.6);
    mark(59.5, 111.6, '#526e79', 5);
    facadePlaque('香港瑰麗酒店 Rosewood', 'A TOWER WITH STEPPED TERRACES', 59.5, 6.27, 105.76,
      8.35, 1.02, '#4c5150', Math.PI);
  }

  await yieldBuild();
  // ---- Harbour City precinct, China HK City, Ocean Terminal and the skyline. ----
  {
    const mallGroup = createHarbourCityExterior();
    mallGroup.position.set(-80, 0, 40);
    mallGroup.rotation.y = Math.PI / 2;
    scene.add(mallGroup);
    addCollider(-80, 40, 18, 76);
    mark(-80, 40, '#647d8c', 8);
    facadePlaque('海港城 Harbour City', 'CANTON ROAD · OCEAN TERMINAL',
      -72.69, 6.54, 42, 10.52, 1.21, '#344f66', Math.PI / 2);
    facadePlaque('海運大廈 Ocean Terminal', 'HARBOUR CITY WATERFRONT', -71.25, 4.80, 66,
      8.44, 0.98, '#345164', Math.PI / 2);

    // China Hong Kong City (中港城金色雙子塔 — BLENDER GLB!)
    const chkc = new THREE.Group();
    const fbChkc = makeSimpleFallback(16, 24, 24, 0xd4a43c);
    chkc.add(fbChkc);
    loadHeroGlb('assets/landmarks/china-hk-city/china-hk-city.glb', chkc, fbChkc);
    chkc.position.set(-82, 0, -18);
    scene.add(chkc);
    addCollider(-82, -18, 16, 24);
    mark(-82, -18, '#d4a43c', 5);

    // West Kowloon ICC (環球貿易廣場, 484m — BLENDER GLB!)
    const icc = new THREE.Group();
    const fbIcc = makeSimpleFallback(18, 108, 18, 0x244a72);
    icc.add(fbIcc);
    loadHeroGlb('assets/landmarks/icc/icc.glb', icc, fbIcc);
    icc.position.set(-124, 0, -48);
    scene.add(icc);

    // Ocean Terminal + Sculpted Luxury Cruise Liner (BLENDER GLB!)
    const otShip = new THREE.Group();
    const fbOt = makeSimpleFallback(28, 9, 44, 0xf2f4f6);
    otShip.add(fbOt);
    loadHeroGlb('assets/landmarks/ocean-terminal-ship/ocean-terminal-ship.glb', otShip, fbOt);
    otShip.position.set(-112, 0, 48);
    scene.add(otShip);
    addCollider(-102, 42, 22, 28);
    addCollider(-118, 55, 12, 44);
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

  await stage('central');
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

    // Exchange Square Twin Curved Rose-Granite Towers (-72, 268) — BLENDER GLB!
    const exSq = new THREE.Group();
    const fbEx = makeSimpleFallback(22, 62, 14, 0xc8a89e);
    exSq.add(fbEx);
    loadHeroGlb('assets/landmarks/exchange-sq/exchange-sq.glb', exSq, fbEx);
    exSq.position.set(-72, 0, 268);
    scene.add(exSq);
    addCollider(-72, 268, 22, 14.5);
    mark(-72, 268, '#c8a89e', 6);
    addSign(scene, '交易廣場 Exchange Square', -72, 8.2, 259.5, 11.5, '#ffe0b2', Math.PI, '#382228');
  }

  // ---- Jardine House (怡和大廈 — 3D Circular Porthole Windows, -20, 266) — BLENDER GLB! ----
  {
    const g = new THREE.Group();
    const fb = makeSimpleFallback(14, 58, 14, 0xece9e0);
    g.add(fb);
    loadHeroGlb('assets/landmarks/jardine-house/jardine-house.glb', g, fb);
    g.position.set(-20, 0, 266);
    scene.add(g);
    addCollider(-20, 266, 14, 14);
    mark(-20, 266, '#ece9e0', 5);
    addSign(scene, '怡和大廈 Jardine House', -20, 7.5, 258.2, 11, '#ffd984', Math.PI, '#263244');
  }

  // ---- Statue Square & Court of Final Appeal (終審法院及皇后像廣場, 4, 266) — BLENDER GLB! ----
  {
    const g = new THREE.Group();
    const fb = makeSimpleFallback(16, 11, 11, 0xd8d2c5);
    g.add(fb);
    loadHeroGlb('assets/landmarks/court-final-appeal/court-final-appeal.glb', g, fb);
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

  // ---- HK Convention & Exhibition Centre (74, 232) — BLENDER GLB Soaring Bird-Wing Roofs! ----
  {
    const g = new THREE.Group();
    const fb = makeSimpleFallback(22, 12, 16, 0xd8e0ea);
    g.add(fb);
    loadHeroGlb('assets/landmarks/hkcec/hkcec.glb', g, fb);
    g.position.set(74, 0, 232);
    scene.add(g);
    addCollider(74, 232, 23, 17);
    mark(74, 232, '#d8e0ea', 6);
    addSign(scene, '香港會議展覽中心 HKCEC', 74, 7.8, 241.5, 13, '#8be9ff', 0, '#142840');
  }

  // ============================================================================
  // 5. MTR TSUEN WAN & CROSS-HARBOUR STATIONS (Mong Kok, YMT, Jordan, TST, Central)
  // ============================================================================
  const mtrDefs = [
    [12.8, -68,   '佐敦站 Jordan MTR'],
    [12.8, 42,    '尖沙咀站 TST MTR'],
    [-8.0, 256.5, '中環站 Central MTR'],
    [12.8, -140,  '油麻地站 Yau Ma Tei MTR'],
    [12.8, -202,  '旺角站 Mong Kok MTR'],
  ];
  for (const [mx, mz, name] of mtrDefs) {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.3, 3.2), M(0xb9344a, { roughness: 0.45 }));
    box.position.y = 1.65; box.castShadow = true; g.add(box);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.45, 4.2), M(0x8a2438));
    canopy.position.y = 3.45; g.add(canopy);
    // Tall HK MTR street totem pole + glowing MTR roundel so stations stand out from afar!
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, 6.2, 8), M(0x9e1f32));
    pole.position.set(-2.1, 3.1, -1.7); g.add(pole);
    const roofLogo = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.22, 16),
      M(0xd62839, { emissive: 0xa81828, emissiveIntensity: 0.65 }));
    roofLogo.rotation.x = Math.PI / 2;
    roofLogo.position.set(-2.1, 6.25, -1.7);
    g.add(roofLogo);
    g.position.set(mx, 0, mz);
    scene.add(g);
    addCollider(mx, mz, 4.4, 3.4);
    addSign(scene, `🚇 ${name}`, mx, 4.35, mz - 1.95, 6.2, '#ffffff', Math.PI, '#b9344a', 'CLICK / PRESS E · 自選車站過海！');
    mark(mx, mz, '#d62839', 4.0);
  }
}

// Footprint rectangles where generic filler buildings must NOT spawn
export const LANDMARK_ZONES = [
  ...[...ADDED_KOWLOON_ARCHITECTURE, ...CITY_ARCHITECTURE].map(({ x, z, w, d }) => ({
    minX: x - w / 2 - 1, maxX: x + w / 2 + 1, minZ: z - d / 2 - 1, maxZ: z + d / 2 + 1,
  })),
  // Kowloon Park, Park Lane Shopper's Boulevard & Mosque
  { minX: -54, maxX: -9, minZ: -32, maxZ: 3 },
  // St Andrew's Church
  { minX: 6, maxX: 26, minZ: -32, maxZ: -8 },
  // DGJS Campus & Forecourt Plaza (1 Jordan Road — +Z side facing Jordan Rd!)
  { minX: 16, maxX: 52, minZ: -74, maxZ: -46 },
  // Kowloon Cricket Club (existing game position)
  { minX: 18, maxX: 50, minZ: -110, maxZ: -86 },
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
  // Exchange Square Central
  { minX: -85, maxX: -59, minZ: 258, maxZ: 278 },
  // Jordan Dairy Cafe block
  { minX: -24, maxX: -10, minZ: -75, maxZ: -61 },
  // Waterloo: market and former pumping-station office have independent lots.
  { minX: -105, maxX: -83.3, minZ: -168, maxZ: -153.5 },
  { minX: -53.7, maxX: -43.5, minZ: -166.6, maxZ: -156 },
  // Yau Ma Tei Police Station, Jade Market & Broadway Cinematheque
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
