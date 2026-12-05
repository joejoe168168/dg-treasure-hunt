// ============================================================
// DGJS Schoolgirl Characters — 5 distinct body shapes, heights,
// face proportions, hairstyles & accessories, ALL wearing the
// authentic DGJS summer uniform (per real school reference):
//   • Collarless flat angular pentagonal/V dark navy-blue
//     (#1d2c6e) neckline trim (NOT a round Peter Pan collar)
//   • Left-chest white patch pocket with angled dark navy-blue
//     top welt band + dark navy circular "DGS" monogram badge
//   • Tailored flared white short sleeves with navy hem trim
//   • Dark navy-blue waist belt & wide navy skirt bottom hem
//   • White ribbed ankle socks + black Mary Jane strap shoes
// ============================================================
import * as THREE from 'three';

const COL = {
  skin:     0xf7d3b3,
  skinWarm: 0xf4caa6,
  blush:    0xf2a085,
  white:    0xfdfdfa,
  navy:     0x1d2c6e,   // Authentic deep DGJS navy/royal blue trim
  hair:     0x241914,
  hairSoft: 0x332218,
  sock:     0xffffff,
  shoe:     0x18181c,
  eye:      0x241a12,
  mouth:    0xd86a6a,
  glasses:  0x5c4a3a,
};

export const CHARACTER_VARIANTS = Object.freeze([
  Object.freeze({
    id: 'classic',
    name: 'Hailey',
    zh: '希希 · 經典雙馬尾',
    en: 'Hailey · Twin Pigtails',
    subtitle: '雙馬尾標準型 · Twin-Tails',
    avatar: 'assets/avatars/classic.jpg',
    heightScale: 1.0,
    torsoRadius: 1.0,
    torsoHeight: 0.35,
    skirtTop: 0.155,
    skirtBottom: 0.33,
    skirtHeight: 0.43,
    legLen: 0.30,
    limbThick: 1.0,
    headScale: [1.0, 1.03, 0.96],
    hairStyle: 'pigtails',
    hairColor: 0x3b2417,
    glasses: false,
  }),
  Object.freeze({
    id: 'tall',
    name: 'Chloe',
    zh: '晴晴 · 高挑長馬尾',
    en: 'Chloe · Tall & Sporty',
    subtitle: '高挑高馬尾 · Tall Ponytail',
    avatar: 'assets/avatars/tall.jpg',
    heightScale: 1.18,
    torsoRadius: 0.95,
    torsoHeight: 0.39,
    skirtTop: 0.15,
    skirtBottom: 0.315,
    skirtHeight: 0.45,
    legLen: 0.40,
    limbThick: 0.96,
    headScale: [0.95, 1.05, 0.95],
    hairStyle: 'ponytail',
    hairColor: 0x261912,
    glasses: false,
  }),
  Object.freeze({
    id: 'petite',
    name: 'Sophie',
    zh: '柔柔 · 嬌小冬菇頭',
    en: 'Sophie · Petite Bob',
    subtitle: '嬌小冬菇頭 · Petite Bob',
    avatar: 'assets/avatars/petite.jpg',
    heightScale: 0.79,
    torsoRadius: 0.95,
    torsoHeight: 0.31,
    skirtTop: 0.15,
    skirtBottom: 0.325,
    skirtHeight: 0.39,
    legLen: 0.22,
    limbThick: 0.96,
    headScale: [1.10, 1.06, 1.04],
    hairStyle: 'bob',
    hairColor: 0x2c1e16,
    glasses: false,
  }),
  Object.freeze({
    id: 'curvy',
    name: 'Charlotte',
    zh: '樂樂 · 圓潤孖辮眼鏡',
    en: 'Charlotte · Braids & Glasses',
    subtitle: '圓潤孖辮型 · Curvy Braids',
    avatar: 'assets/avatars/curvy.jpg',
    heightScale: 0.96,
    torsoRadius: 1.34,
    torsoHeight: 0.35,
    skirtTop: 0.215,
    skirtBottom: 0.44,
    skirtHeight: 0.44,
    legLen: 0.27,
    limbThick: 1.30,
    headScale: [1.18, 1.03, 1.08],
    hairStyle: 'braids',
    hairColor: 0x221712,
    glasses: true,
  }),
  Object.freeze({
    id: 'slender',
    name: 'Athena',
    zh: '雅雅 · 修長及腰長直髮',
    en: 'Athena · Long Straight Hair',
    subtitle: '修長長直髮 · Waist-Length Hair',
    avatar: 'assets/avatars/slender.jpg',
    heightScale: 1.12,
    torsoRadius: 0.82,
    torsoHeight: 0.38,
    skirtTop: 0.132,
    skirtBottom: 0.275,
    skirtHeight: 0.46,
    legLen: 0.37,
    limbThick: 0.84,
    headScale: [0.93, 1.04, 0.93],
    hairStyle: 'long',
    hairColor: 0x16141a,
    glasses: false,
  }),
]);

export function getCharacterVariant(variantId = 'classic') {
  return CHARACTER_VARIANTS.find(v => v.id === variantId) || CHARACTER_VARIANTS[0];
}

const matCache = new Map();
const geoCache = new Map();
function mat(color, opts = {}) {
  if (!opts.map) {
    const k = String(color);
    if (!matCache.has(k)) matCache.set(k, new THREE.MeshToonMaterial({ color }));
    return matCache.get(k);
  }
  return new THREE.MeshToonMaterial({ color, ...opts });
}
function G(key, factory) {
  if (!geoCache.has(key)) geoCache.set(key, factory());
  return geoCache.get(key);
}

let cachedBodiceMap = null;
let cachedPocketMap = null;

/**
 * High-DPI bodice texture wrapped with thetaStart = Math.PI so u = 0.5 is
 * dead-center front (+Z): draws the exact collarless angular pentagonal
 * navy-blue neckline with open skin collarbone above it!
 */
function getBodiceTexture() {
  if (cachedBodiceMap) return cachedBodiceMap;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');

  // Crisp white uniform cotton dress fabric
  g.fillStyle = '#fdfdfa';
  g.fillRect(0, 0, 512, 256);

  // Subtle vertical tailoring darts
  g.strokeStyle = 'rgba(180, 188, 210, 0.22)';
  g.lineWidth = 2;
  for (const x of [218, 294]) {
    g.beginPath(); g.moveTo(x, 70); g.lineTo(x, 250); g.stroke();
  }

  // Front angular pentagonal/square-V neckline at center u = 0.5 (x = 256):
  // Open skin area inside neckline at top of bodice
  g.fillStyle = '#f5cfb0';
  g.beginPath();
  g.moveTo(208, 0);
  g.lineTo(304, 0);
  g.lineTo(296, 38);
  g.lineTo(256, 56);
  g.lineTo(216, 38);
  g.closePath();
  g.fill();

  // Authentic flat angular dark navy-blue neckline binding (#1d2c6e):
  // Two angled side bars from shoulders + shallow V-chevron bottom edge!
  g.strokeStyle = '#1d2c6e';
  g.lineWidth = 18;
  g.lineJoin = 'miter';
  g.lineCap = 'butt';
  g.beginPath();
  g.moveTo(204, -2);
  g.lineTo(214, 42);
  g.lineTo(256, 61);
  g.lineTo(298, 42);
  g.lineTo(308, -2);
  g.stroke();

  // Back neck navy trim (near u = 0 and u = 1)
  g.fillStyle = '#1d2c6e';
  g.fillRect(0, 0, 145, 16);
  g.fillRect(367, 0, 145, 16);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedBodiceMap = tex;
  return tex;
}

/**
 * Left-chest patch pocket texture: white pocket, dark navy angled/chevron
 * top welt trim bar, and embroidered navy circular "DGS" monogram!
 */
function getPocketTexture() {
  if (cachedPocketMap) return cachedPocketMap;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 144;
  const g = c.getContext('2d');

  // White patch pocket with subtle stitch outline
  g.fillStyle = '#fdfdfa';
  g.fillRect(0, 0, 128, 144);
  g.strokeStyle = 'rgba(150, 160, 190, 0.45)';
  g.lineWidth = 3;
  g.strokeRect(3, 12, 122, 128);

  // Signature dark navy-blue slightly chevroned/angled top pocket welt band!
  g.fillStyle = '#1d2c6e';
  g.beginPath();
  g.moveTo(2, 6);
  g.lineTo(64, 20);
  g.lineTo(126, 12);
  g.lineTo(126, 33);
  g.lineTo(64, 41);
  g.lineTo(2, 27);
  g.closePath();
  g.fill();

  // Embroidered dark navy-blue circular interlocking "DGS" monogram on white pocket
  const cx = 64, cy = 90;
  g.strokeStyle = '#182664';
  g.lineWidth = 6;
  g.beginPath();
  g.ellipse(cx, cy, 31, 27, 0, 0, Math.PI * 2);
  g.stroke();

  g.fillStyle = '#182664';
  g.font = 'bold 27px Georgia, "Times New Roman", serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('DGS', cx, cy + 1);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  cachedPocketMap = tex;
  return tex;
}

export function createGirl(variantId = 'classic') {
  const spec = getCharacterVariant(variantId);
  const girl = new THREE.Group();
  const parts = { hairSway: [] };

  const skinM  = mat(spec.id === 'tall' ? COL.skinWarm : COL.skin);
  const whiteM = mat(COL.white);
  const navyM  = mat(COL.navy);
  const hairM  = mat(spec.hairColor || COL.hair);
  const shoeM  = mat(COL.shoe);

  const bodiceTex = getBodiceTexture();
  const bodiceM = bodiceTex ? mat(0xffffff, { map: bodiceTex }) : whiteM;
  const pocketTex = getPocketTexture();
  const pocketM = pocketTex
    ? new THREE.MeshBasicMaterial({ map: pocketTex })
    : navyM;

  const legOffset = spec.legLen + 0.21;
  const bodyBaseY = legOffset + 0.11;

  // ---------------- body root (bobs while walking) ----------------
  const body = new THREE.Group();
  body.position.y = bodyBaseY;
  girl.add(body);
  parts.body = body;
  parts.baseBodyY = bodyBaseY;

  // ---------------- dress: knee-length white A-line pleated skirt ----------------
  const skirt = new THREE.Mesh(
    G(`skirt:${spec.id}`, () => new THREE.CylinderGeometry(spec.skirtTop, spec.skirtBottom, spec.skirtHeight, 18, 1)),
    whiteM,
  );
  skirt.position.y = spec.skirtHeight * 0.5;
  skirt.castShadow = true;
  body.add(skirt);
  parts.skirt = skirt;

  // Wide dark navy-blue band right along the bottom edge of the white skirt
  const hemH = 0.088;
  const hemY = -spec.skirtHeight * 0.5 + hemH * 0.52;
  const tTop = (spec.skirtHeight * 0.5 - (hemY + hemH * 0.5)) / spec.skirtHeight;
  const tBot = (spec.skirtHeight * 0.5 - (hemY - hemH * 0.5)) / spec.skirtHeight;
  const hemTopR = spec.skirtTop + (spec.skirtBottom - spec.skirtTop) * tTop + 0.007;
  const hemBotR = spec.skirtTop + (spec.skirtBottom - spec.skirtTop) * tBot + 0.007;
  const hem = new THREE.Mesh(
    G(`hem:${spec.id}`, () => new THREE.CylinderGeometry(hemTopR, hemBotR, hemH, 18, 1, true)),
    navyM,
  );
  hem.position.y = hemY;
  skirt.add(hem);

  // ---------------- torso (white bodice with flat angular navy neckline) ----------------
  const rTop = 0.152 * spec.torsoRadius;
  const rBot = 0.164 * spec.torsoRadius;
  const torsoY = spec.skirtHeight + spec.torsoHeight * 0.44;
  // thetaStart = Math.PI places u = 0.5 cleanly on +Z front with zero seam!
  const torso = new THREE.Mesh(
    G(`torso:${spec.id}`, () => new THREE.CylinderGeometry(rTop, rBot, spec.torsoHeight, 20, 1, false, Math.PI, Math.PI * 2)),
    bodiceM,
  );
  torso.position.y = torsoY;
  torso.castShadow = true;
  body.add(torso);

  // Neck cylinder connecting torso collarbone cleanly up to the head
  const neckY = torsoY + spec.torsoHeight * 0.5;
  const neck = new THREE.Mesh(G(`neck:${spec.id}`, () => new THREE.CylinderGeometry(0.052 * spec.torsoRadius, 0.062 * spec.torsoRadius, 0.10, 12)), skinM);
  neck.position.y = neckY + 0.03;
  body.add(neck);

  // Left-chest patch pocket (+X = girl's left chest / viewer's right!) with
  // angled navy-blue top welt + circular navy "DGS" monogram!
  const pocket = new THREE.Mesh(G('pocket', () => new THREE.PlaneGeometry(0.078, 0.088)), pocketM);
  pocket.position.set(rTop * 0.44, torsoY + spec.torsoHeight * 0.08, rTop * 0.96);
  pocket.rotation.y = 0.36;
  pocket.rotation.x = -0.04;
  body.add(pocket);

  // Medium-width dark navy-blue waist belt with subtle side belt loops
  const belt = new THREE.Mesh(
    G(`belt:${spec.id}`, () => new THREE.CylinderGeometry(rBot * 1.025, spec.skirtTop * 1.14, 0.068, 18)),
    navyM,
  );
  belt.position.y = spec.skirtHeight + 0.002;
  body.add(belt);

  // Keep the white back bodice clean & unobstructed (matching the real DGJS uniform photo)
  // so every girl's distinct hairstyle & waist silhouette stands out crisply from behind!

  // ---------------- head ----------------
  const headG = new THREE.Group();
  headG.position.y = neckY + 0.055;
  body.add(headG);
  parts.head = headG;

  const [hsx, hsy, hsz] = spec.headScale;
  const head = new THREE.Mesh(G('head', () => new THREE.SphereGeometry(0.155, 18, 16)), skinM);
  head.position.y = 0.13;
  head.scale.set(hsx, hsy, hsz);
  head.castShadow = true;
  headG.add(head);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(G('ear', () => new THREE.SphereGeometry(0.034, 8, 8)), skinM);
    ear.position.set(side * 0.152 * hsx, 0.12, 0.0);
    ear.scale.set(0.55, 0.95, 0.75);
    headG.add(ear);
  }

  const hairCap = new THREE.Mesh(
    G('hairCap', () => new THREE.SphereGeometry(0.166, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62)),
    hairM,
  );
  hairCap.position.set(0, 0.158, -0.02);
  hairCap.scale.set(hsx * 1.01, hsy * 1.02, hsz * 1.02);
  headG.add(hairCap);

  const fringe = new THREE.Mesh(
    G('fringe', () => new THREE.SphereGeometry(0.163, 14, 8, 0, Math.PI, 0, Math.PI * 0.25)),
    hairM,
  );
  fringe.position.set(0, 0.146, 0.012 * hsz);
  fringe.rotation.x = Math.PI * 0.18;
  fringe.scale.set(hsx, hsy, hsz);
  headG.add(fringe);

  // ---------------- variant-specific high-visibility 3D hairstyles ----------------
  parts.pigtails = [];
  if (spec.hairStyle === 'pigtails') {
    // Hailey: Wide bouncy high twin-tails projecting clearly out on left & right + big navy bow loops!
    for (const side of [-1, 1]) {
      const tail = new THREE.Group();
      tail.position.set(side * 0.168 * hsx, 0.185, -0.02);
      const puff = new THREE.Mesh(G('pt_puff', () => new THREE.SphereGeometry(0.088, 12, 10)), hairM);
      puff.scale.set(0.95, 1.75, 0.95);
      puff.position.set(side * 0.055, -0.095, -0.01);
      puff.rotation.z = side * 0.35;
      tail.add(puff);
      // Crisp double-wing navy hair bow + white pearl knot
      for (const wing of [-1, 1]) {
        const loop = new THREE.Mesh(G('pt_loop', () => new THREE.SphereGeometry(0.036, 8, 8)), navyM);
        loop.scale.set(1.35, 0.75, 0.65);
        loop.position.set(wing * 0.034, 0.025, 0.01);
        tail.add(loop);
      }
      const knot = new THREE.Mesh(G('pt_knot', () => new THREE.SphereGeometry(0.018, 8, 8)), whiteM);
      knot.position.set(0, 0.025, 0.02);
      tail.add(knot);
      tail.rotation.z = side * 0.38;
      headG.add(tail);
      parts.pigtails.push(tail);
    }
  } else if (spec.hairStyle === 'ponytail') {
    // Chloe: Voluminous high sporty ponytail arching far out behind her head + white/navy scrunchie!
    const pony = new THREE.Group();
    pony.position.set(0, 0.245 * hsy, -0.115);
    const scrunchie = new THREE.Mesh(G('py_scrunch', () => new THREE.TorusGeometry(0.048, 0.022, 8, 14)), whiteM);
    scrunchie.rotation.x = Math.PI * 0.35;
    pony.add(scrunchie);
    const crownPuff = new THREE.Mesh(G('py_puff', () => new THREE.SphereGeometry(0.082, 10, 10)), hairM);
    crownPuff.position.set(0, 0.01, -0.065);
    crownPuff.scale.set(1.0, 0.95, 1.35);
    pony.add(crownPuff);
    const plume = new THREE.Mesh(G('py_plume', () => new THREE.ConeGeometry(0.105, 0.36, 12)), hairM);
    plume.position.set(0, -0.11, -0.14);
    plume.rotation.x = -Math.PI * 0.76;
    pony.add(plume);
    headG.add(pony);
    parts.hairSway.push({ node: pony, axis: 'x', base: 0, amp: 0.24 });
  } else if (spec.hairStyle === 'bob') {
    // Sophie: Thick rounded chin-length mushroom bob + oversized cute navy & white Alice bow headband!
    const bobBell = new THREE.Mesh(
      G('bob_bell', () => new THREE.CylinderGeometry(0.165 * hsx, 0.205 * hsx, 0.185, 18, 1, false, Math.PI * 0.54, Math.PI * 0.92)),
      hairM,
    );
    bobBell.position.set(0, 0.095, -0.02);
    headG.add(bobBell);
    for (const side of [-1, 1]) {
      const sideBob = new THREE.Mesh(G('bob_side', () => new THREE.CapsuleGeometry(0.064, 0.115, 6, 10)), hairM);
      sideBob.position.set(side * 0.152 * hsx, 0.092, -0.01);
      sideBob.rotation.z = side * -0.14;
      headG.add(sideBob);
    }
    const band = new THREE.Mesh(G('bob_band', () => new THREE.TorusGeometry(0.170 * hsx, 0.020, 8, 20, Math.PI * 1.15)), whiteM);
    band.position.set(0, 0.162, 0.0);
    band.rotation.z = -0.20;
    headG.add(band);
    // Big top-side navy ribbon bow visible from behind & front!
    const bowG = new THREE.Group();
    bowG.position.set(-0.11 * hsx, 0.265, -0.01);
    bowG.rotation.z = 0.42;
    for (const w of [-1, 1]) {
      const wing = new THREE.Mesh(G('bob_wing', () => new THREE.BoxGeometry(0.068, 0.042, 0.028)), navyM);
      wing.position.x = w * 0.036;
      wing.rotation.z = w * -0.18;
      bowG.add(wing);
    }
    bowG.add(new THREE.Mesh(G('bob_knot', () => new THREE.SphereGeometry(0.022, 8, 8)), whiteM));
    headG.add(bowG);
  } else if (spec.hairStyle === 'braids') {
    // Charlotte: Thick twin 6-bead braided pigtails hanging clearly down her back/shoulders + round glasses!
    for (const side of [-1, 1]) {
      const braid = new THREE.Group();
      braid.position.set(side * 0.155 * hsx, 0.095, -0.055);
      for (let b = 0; b < 6; b++) {
        const bead = new THREE.Mesh(G(`br_bead:${b}`, () => new THREE.SphereGeometry(0.054 - b * 0.004, 10, 8)), hairM);
        bead.scale.set(1.12, 0.88, 1.05);
        bead.position.set(side * (0.01 + b * 0.006), -b * 0.056, -b * 0.006);
        braid.add(bead);
      }
      const bow = new THREE.Mesh(G('br_bow', () => new THREE.BoxGeometry(0.075, 0.032, 0.030)), whiteM);
      bow.position.set(side * 0.042, -0.29, -0.035);
      braid.add(bow);
      const tie = new THREE.Mesh(G('br_tie', () => new THREE.SphereGeometry(0.028, 8, 8)), navyM);
      tie.position.set(side * 0.042, -0.29, -0.035);
      braid.add(tie);
      headG.add(braid);
      parts.pigtails.push(braid);
    }
  } else if (spec.hairStyle === 'long') {
    // Athena: Silky waist-length straight black hair cascading all the way down her back (0.50m!) + white pearl headband!
    const longCape = new THREE.Mesh(
      G('lg_cape', () => new THREE.CylinderGeometry(0.158 * hsx, 0.215 * hsx, 0.50, 14, 1, false, Math.PI * 0.60, Math.PI * 0.80)),
      hairM,
    );
    longCape.position.set(0, -0.08, -0.035);
    longCape.rotation.x = 0.07;
    headG.add(longCape);
    const longCore = new THREE.Mesh(G('lg_core', () => new THREE.BoxGeometry(0.32 * hsx, 0.48, 0.09)), hairM);
    longCore.position.set(0, -0.08, -0.105);
    longCore.rotation.x = 0.07;
    headG.add(longCore);
    for (const side of [-1, 1]) {
      const lock = new THREE.Mesh(G('lg_lock', () => new THREE.CapsuleGeometry(0.044, 0.28, 5, 8)), hairM);
      lock.position.set(side * 0.145 * hsx, 0.0, 0.01);
      headG.add(lock);
    }
    const pearlBand = new THREE.Mesh(
      G('lg_band', () => new THREE.TorusGeometry(0.168 * hsx, 0.022, 8, 20, Math.PI * 1.18)),
      whiteM,
    );
    pearlBand.position.set(0, 0.168, 0.0);
    pearlBand.rotation.z = -0.20;
    headG.add(pearlBand);
    parts.hairSway.push({ node: longCore, axis: 'x', base: 0.07, amp: 0.09 });
  }

  if (spec.glasses) {
    const glassRimM = mat(COL.glasses);
    const faceZ = 0.156 * hsz;
    for (const side of [-1, 1]) {
      const rim = new THREE.Mesh(G('gl_rim', () => new THREE.TorusGeometry(0.042, 0.005, 6, 18)), glassRimM);
      rim.position.set(side * 0.062 * hsx, 0.128, faceZ);
      headG.add(rim);
    }
    const bridge = new THREE.Mesh(G('gl_br', () => new THREE.BoxGeometry(0.036, 0.005, 0.005)), glassRimM);
    bridge.position.set(0, 0.132, faceZ);
    headG.add(bridge);
  }

  parts.eyes = [];
  const eyeZ = 0.138 * hsz;
  const sparkM = mat(0xffffff);
  const blushM = new THREE.MeshBasicMaterial({ color: COL.blush, transparent: true, opacity: 0.58 });
  for (const side of [-1, 1]) {
    const ex = side * 0.056 * hsx;
    const white = new THREE.Mesh(G('eye_w', () => new THREE.SphereGeometry(0.03, 8, 8)), mat(0xfffdf8));
    white.position.set(ex, 0.128, eyeZ);
    white.scale.set(1, 1.25, 0.55);
    headG.add(white);
    const eye = new THREE.Mesh(G('eye_p', () => new THREE.SphereGeometry(0.018, 8, 8)), mat(COL.eye));
    eye.position.set(ex, 0.126, eyeZ + 0.014);
    eye.scale.set(1, 1.15, 0.55);
    headG.add(eye);
    parts.eyes.push(white, eye);
    const spark = new THREE.Mesh(G('eye_sp', () => new THREE.SphereGeometry(0.009, 6, 6)), sparkM);
    spark.position.set(ex - side * 0.006, 0.138, eyeZ + 0.024);
    headG.add(spark);
    const blush = new THREE.Mesh(G(`blush:${spec.id}`, () => new THREE.CircleGeometry(0.024 * hsx, 8)), blushM);
    blush.position.set(side * 0.094 * hsx, 0.088, eyeZ - 0.002);
    blush.rotation.y = side * 0.45;
    headG.add(blush);
  }

  const mouth = new THREE.Mesh(G(`mouth:${spec.id}`, () => new THREE.TorusGeometry(0.028 * hsx, 0.007, 6, 10, Math.PI)), mat(COL.mouth));
  mouth.position.set(0, 0.082, 0.148 * hsz);
  mouth.rotation.x = Math.PI;
  headG.add(mouth);

  // ---------------- arms: tailored flared short sleeve + dark navy hem band ----------------
  parts.arms = [];
  const shoulderX = rTop + 0.028 * spec.limbThick;
  const shoulderY = neckY - 0.02;
  const armLen = 0.20 * (0.85 + spec.heightScale * 0.15);
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * shoulderX, shoulderY, 0);

    // Tailored loose flared short sleeve (cone-cylinder, NOT a round puff ball!)
    const sleeveCap = new THREE.Mesh(G(`sl_cap:${spec.id}`, () => new THREE.SphereGeometry(0.048 * spec.limbThick, 10, 8)), whiteM);
    sleeveCap.position.y = -0.015;
    arm.add(sleeveCap);

    const sleeveCone = new THREE.Mesh(
      G(`sl_cone:${spec.id}`, () => new THREE.CylinderGeometry(0.045 * spec.limbThick, 0.072 * spec.limbThick, 0.135, 12)),
      whiteM,
    );
    sleeveCone.position.y = -0.078;
    sleeveCone.castShadow = true;
    arm.add(sleeveCone);

    // Crisp dark navy-blue trim band right at the sleeve opening
    const cuff = new THREE.Mesh(
      G(`sl_cuff:${spec.id}`, () => new THREE.CylinderGeometry(0.068 * spec.limbThick, 0.074 * spec.limbThick, 0.026, 12)),
      navyM,
    );
    cuff.position.y = -0.136;
    arm.add(cuff);

    const forearm = new THREE.Mesh(
      G(`forearm:${spec.id}`, () => new THREE.CylinderGeometry(0.034 * spec.limbThick, 0.030 * spec.limbThick, armLen, 8)),
      skinM,
    );
    forearm.position.y = -0.14 - armLen * 0.5;
    arm.add(forearm);

    const hand = new THREE.Mesh(G(`hand:${spec.id}`, () => new THREE.SphereGeometry(0.038 * spec.limbThick, 8, 8)), skinM);
    hand.position.y = -0.14 - armLen - 0.012;
    arm.add(hand);

    body.add(arm);
    parts.arms.push(arm);
  }

  // ---------------- legs: skin + ribbed white ankle socks + black Mary Jane strap shoes ----------------
  parts.legs = [];
  const hipX = 0.085 * Math.max(0.92, spec.torsoRadius * 0.94);
  const sockH = 0.14;
  const shoeY = -spec.legLen - sockH - 0.02;
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * hipX, 0.06, 0);

    const thigh = new THREE.Mesh(
      G(`thigh:${spec.id}`, () => new THREE.CylinderGeometry(0.046 * spec.limbThick, 0.039 * spec.limbThick, spec.legLen, 8)),
      skinM,
    );
    thigh.position.y = -spec.legLen * 0.5;
    thigh.castShadow = true;
    leg.add(thigh);

    const sock = new THREE.Mesh(
      G(`sock:${spec.id}`, () => new THREE.CylinderGeometry(0.042 * spec.limbThick, 0.045 * spec.limbThick, sockH, 10)),
      mat(COL.sock),
    );
    sock.position.y = -spec.legLen - sockH * 0.45;
    leg.add(sock);

    // Subtle ruffled/ribbed ankle sock cuff (just like the photo!)
    const sockRuffle = new THREE.Mesh(
      G(`ruffle:${spec.id}`, () => new THREE.TorusGeometry(0.044 * spec.limbThick, 0.008, 6, 12)),
      mat(COL.sock),
    );
    sockRuffle.rotation.x = Math.PI / 2;
    sockRuffle.position.y = -spec.legLen + 0.005;
    leg.add(sockRuffle);

    const shoe = new THREE.Mesh(
      G(`shoe:${spec.id}`, () => new THREE.BoxGeometry(0.088 * spec.limbThick, 0.056, 0.165)),
      shoeM,
    );
    shoe.position.set(0, shoeY, 0.026);
    leg.add(shoe);

    // White sock instep visible inside the Mary Jane cutout + black strap across instep!
    const instepSock = new THREE.Mesh(
      G(`instep:${spec.id}`, () => new THREE.BoxGeometry(0.062 * spec.limbThick, 0.016, 0.065)),
      mat(COL.sock),
    );
    instepSock.position.set(0, shoeY + 0.024, 0.015);
    leg.add(instepSock);

    const strap = new THREE.Mesh(
      G(`strap:${spec.id}`, () => new THREE.BoxGeometry(0.092 * spec.limbThick, 0.014, 0.022)),
      shoeM,
    );
    strap.position.set(0, shoeY + 0.03, 0.015);
    leg.add(strap);

    body.add(leg);
    parts.legs.push(leg);
  }

  girl.scale.setScalar(spec.heightScale);
  girl.userData.parts = parts;
  girl.userData.variant = spec.id;
  girl.userData.baseScale = spec.heightScale;
  girl.userData.animTime = 0;
  return girl;
}

export function animateGirl(girl, dt, speed) {
  const p = girl.userData.parts;
  if (!p) return;
  girl.userData.animTime += dt * (1.5 + speed * 8.5);
  const t = girl.userData.animTime;

  const swing = Math.sin(t) * 0.75 * speed;
  p.legs[0].rotation.x = swing;
  p.legs[1].rotation.x = -swing;
  p.arms[0].rotation.x = -swing * 0.85;
  p.arms[1].rotation.x = swing * 0.85;
  p.arms[0].rotation.z = 0.11 + Math.sin(t * 0.5) * 0.03;
  p.arms[1].rotation.z = -0.11 - Math.sin(t * 0.5) * 0.03;

  const baseY = p.baseBodyY ?? 0.62;
  // Subtle natural step without vertical seasick bounce!
  p.body.position.y = baseY + Math.abs(Math.sin(t)) * 0.018 * speed;
  p.skirt.rotation.y = Math.sin(t * 0.9) * 0.06 * speed;
  p.skirt.scale.x = p.skirt.scale.z = 1 + Math.abs(Math.sin(t)) * 0.05 * speed;

  p.head.rotation.z = Math.sin(t * 0.5) * 0.04;
  p.head.rotation.x = speed * 0.06;
  if (p.pigtails.length >= 2) {
    const baseTilt = girl.userData.variant === 'curvy' ? 0.08 : 0.35;
    p.pigtails[0].rotation.z = baseTilt + Math.sin(t + 0.4) * (0.05 + 0.13 * speed);
    p.pigtails[1].rotation.z = -baseTilt - Math.sin(t) * (0.05 + 0.13 * speed);
  }
  if (p.hairSway?.length) {
    for (const h of p.hairSway) {
      h.node.rotation[h.axis] = h.base + Math.abs(Math.sin(t * 1.1)) * h.amp * (0.25 + speed * 0.75);
    }
  }

  if (p.eyes) {
    const blink = (Math.sin(t * 0.35) > 0.97) ? 0.12 : 1;
    p.eyes[0].scale.y = blink * 1.25;
    p.eyes[1].scale.y = blink * 1.15;
    p.eyes[2].scale.y = blink * 1.25;
    p.eyes[3].scale.y = blink * 1.15;
  }
}
