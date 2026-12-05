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
    en: 'Hailey · Classic Pigtails',
    subtitle: '均衡身形 · Balanced',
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
    glasses: false,
  }),
  Object.freeze({
    id: 'tall',
    name: 'Chloe',
    zh: '晴晴 · 高挑運動型',
    en: 'Chloe · Tall & Sporty',
    subtitle: '高挑長腿 · Athletic',
    avatar: 'assets/avatars/tall.jpg',
    heightScale: 1.09,
    torsoRadius: 0.96,
    torsoHeight: 0.38,
    skirtTop: 0.15,
    skirtBottom: 0.32,
    skirtHeight: 0.44,
    legLen: 0.36,
    limbThick: 0.96,
    headScale: [0.96, 1.05, 0.95],
    hairStyle: 'ponytail',
    glasses: false,
  }),
  Object.freeze({
    id: 'petite',
    name: 'Sophie',
    zh: '柔柔 · 嬌小可愛型',
    en: 'Sophie · Petite Junior',
    subtitle: '小巧玲瓏 · Petite P1',
    avatar: 'assets/avatars/petite.jpg',
    heightScale: 0.87,
    torsoRadius: 0.95,
    torsoHeight: 0.32,
    skirtTop: 0.15,
    skirtBottom: 0.32,
    skirtHeight: 0.40,
    legLen: 0.25,
    limbThick: 0.95,
    headScale: [1.06, 1.04, 1.0],
    hairStyle: 'bob',
    glasses: false,
  }),
  Object.freeze({
    id: 'curvy',
    name: 'Charlotte',
    zh: '樂樂 · 圓潤活潑型',
    en: 'Charlotte · Cheerful & Round',
    subtitle: '圓潤可愛 · Chubby',
    avatar: 'assets/avatars/curvy.jpg',
    heightScale: 0.98,
    torsoRadius: 1.25,
    torsoHeight: 0.35,
    skirtTop: 0.195,
    skirtBottom: 0.40,
    skirtHeight: 0.44,
    legLen: 0.28,
    limbThick: 1.25,
    headScale: [1.15, 1.02, 1.06],
    hairStyle: 'braids',
    glasses: true,
  }),
  Object.freeze({
    id: 'slender',
    name: 'Athena',
    zh: '雅雅 · 修長斯文型',
    en: 'Athena · Slender Prefect',
    subtitle: '修長優雅 · Slender P6',
    avatar: 'assets/avatars/slender.jpg',
    heightScale: 1.06,
    torsoRadius: 0.88,
    torsoHeight: 0.37,
    skirtTop: 0.14,
    skirtBottom: 0.305,
    skirtHeight: 0.45,
    legLen: 0.34,
    limbThick: 0.88,
    headScale: [0.95, 1.04, 0.94],
    hairStyle: 'long',
    glasses: false,
  }),
]);

export function getCharacterVariant(variantId = 'classic') {
  return CHARACTER_VARIANTS.find(v => v.id === variantId) || CHARACTER_VARIANTS[0];
}

function mat(color, opts = {}) {
  return new THREE.MeshToonMaterial({ color, ...opts });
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
  const hairM  = mat(spec.id === 'classic' ? COL.hairSoft : COL.hair);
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
    new THREE.CylinderGeometry(spec.skirtTop, spec.skirtBottom, spec.skirtHeight, 18, 1),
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
    new THREE.CylinderGeometry(hemTopR, hemBotR, hemH, 18, 1, true),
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
    new THREE.CylinderGeometry(rTop, rBot, spec.torsoHeight, 20, 1, false, Math.PI, Math.PI * 2),
    bodiceM,
  );
  torso.position.y = torsoY;
  torso.castShadow = true;
  body.add(torso);

  // Neck cylinder connecting torso collarbone cleanly up to the head
  const neckY = torsoY + spec.torsoHeight * 0.5;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052 * spec.torsoRadius, 0.062 * spec.torsoRadius, 0.10, 12), skinM);
  neck.position.y = neckY + 0.03;
  body.add(neck);

  // Left-chest patch pocket (+X = girl's left chest / viewer's right!) with
  // angled navy-blue top welt + circular navy "DGS" monogram!
  const pocket = new THREE.Mesh(new THREE.PlaneGeometry(0.078, 0.088), pocketM);
  pocket.position.set(rTop * 0.44, torsoY + spec.torsoHeight * 0.08, rTop * 0.96);
  pocket.rotation.y = 0.36;
  pocket.rotation.x = -0.04;
  body.add(pocket);

  // Medium-width dark navy-blue waist belt with subtle side belt loops
  const belt = new THREE.Mesh(
    new THREE.CylinderGeometry(rBot * 1.025, spec.skirtTop * 1.14, 0.068, 18),
    navyM,
  );
  belt.position.y = spec.skirtHeight + 0.002;
  body.add(belt);

  // Neat school backpack on the back ONLY (no bulky front chest straps blocking the DGS pocket!)
  const packW = 0.21 * Math.min(1.12, spec.torsoRadius);
  const pack = new THREE.Mesh(new THREE.BoxGeometry(packW, 0.24, 0.10), navyM);
  pack.position.set(0, torsoY - 0.01, -(rTop + 0.045));
  pack.castShadow = true;
  body.add(pack);

  // ---------------- head ----------------
  const headG = new THREE.Group();
  headG.position.y = neckY + 0.055;
  body.add(headG);
  parts.head = headG;

  const [hsx, hsy, hsz] = spec.headScale;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 18, 16), skinM);
  head.position.y = 0.13;
  head.scale.set(hsx, hsy, hsz);
  head.castShadow = true;
  headG.add(head);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 8), skinM);
    ear.position.set(side * 0.152 * hsx, 0.12, 0.0);
    ear.scale.set(0.55, 0.95, 0.75);
    headG.add(ear);
  }

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.166, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairM,
  );
  hairCap.position.set(0, 0.158, -0.02);
  hairCap.scale.set(hsx * 1.01, hsy * 1.02, hsz * 1.02);
  headG.add(hairCap);

  const fringe = new THREE.Mesh(
    new THREE.SphereGeometry(0.163, 14, 8, 0, Math.PI, 0, Math.PI * 0.25),
    hairM,
  );
  fringe.position.set(0, 0.146, 0.012 * hsz);
  fringe.rotation.x = Math.PI * 0.18;
  fringe.scale.set(hsx, hsy, hsz);
  headG.add(fringe);

  // ---------------- variant-specific hairstyles ----------------
  parts.pigtails = [];
  if (spec.hairStyle === 'pigtails') {
    for (const side of [-1, 1]) {
      const tail = new THREE.Group();
      tail.position.set(side * 0.158 * hsx, 0.165, -0.025);
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.076, 12, 10), hairM);
      tuft.scale.set(0.82, 1.55, 0.82);
      tuft.position.y = -0.078;
      tail.add(tuft);
      const ribbon = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), navyM);
      ribbon.scale.set(1.65, 0.75, 0.95);
      ribbon.position.y = 0.014;
      tail.add(ribbon);
      tail.rotation.z = side * 0.35;
      headG.add(tail);
      parts.pigtails.push(tail);
    }
  } else if (spec.hairStyle === 'ponytail') {
    const pony = new THREE.Group();
    pony.position.set(0, 0.255 * hsy, -0.105);
    const scrunchie = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.018, 8, 12), navyM);
    scrunchie.rotation.x = Math.PI * 0.35;
    pony.add(scrunchie);
    const plume = new THREE.Mesh(new THREE.ConeGeometry(0.088, 0.28, 12), hairM);
    plume.position.set(-0.02, -0.06, -0.09);
    plume.rotation.x = -Math.PI * 0.68;
    plume.rotation.z = 0.18;
    pony.add(plume);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.062, 10, 8), hairM);
    tip.scale.set(0.9, 1.4, 0.9);
    tip.position.set(-0.04, -0.13, -0.15);
    pony.add(tip);
    headG.add(pony);
    parts.hairSway.push({ node: pony, axis: 'x', base: 0, amp: 0.18 });
  } else if (spec.hairStyle === 'bob') {
    for (const side of [-1, 1]) {
      const sideBob = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.11, 6, 10), hairM);
      sideBob.position.set(side * 0.145 * hsx, 0.095, -0.015);
      sideBob.rotation.z = side * -0.08;
      headG.add(sideBob);
    }
    const backBob = new THREE.Mesh(
      new THREE.CylinderGeometry(0.155 * hsx, 0.17 * hsx, 0.16, 14, 1, false, Math.PI * 0.58, Math.PI * 0.84),
      hairM,
    );
    backBob.position.set(0, 0.105, -0.025);
    headG.add(backBob);
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.022, 0.018), navyM);
    clip.position.set(-0.125 * hsx, 0.195, 0.105 * hsz);
    clip.rotation.set(0.15, -0.5, 0.35);
    headG.add(clip);
  } else if (spec.hairStyle === 'braids') {
    for (const side of [-1, 1]) {
      const braid = new THREE.Group();
      braid.position.set(side * 0.148 * hsx, 0.09, 0.02);
      for (let b = 0; b < 4; b++) {
        const bead = new THREE.Mesh(new THREE.SphereGeometry(0.042 - b * 0.004, 8, 8), hairM);
        bead.scale.set(1.05, 0.88, 0.95);
        bead.position.set(side * b * 0.006, -b * 0.052, b * 0.012);
        braid.add(bead);
      }
      const tie = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), navyM);
      tie.scale.set(1.4, 0.7, 1.0);
      tie.position.set(side * 0.018, -0.18, 0.038);
      braid.add(tie);
      headG.add(braid);
      parts.pigtails.push(braid);
    }
  } else if (spec.hairStyle === 'long') {
    const longBack = new THREE.Mesh(new THREE.BoxGeometry(0.31 * hsx, 0.34, 0.11), hairM);
    longBack.position.set(0, 0.02, -0.095);
    longBack.rotation.x = 0.08;
    headG.add(longBack);
    for (const side of [-1, 1]) {
      const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.22, 5, 8), hairM);
      lock.position.set(side * 0.142 * hsx, 0.04, -0.02);
      headG.add(lock);
    }
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.164 * hsx, 0.018, 8, 20, Math.PI * 1.15),
      navyM,
    );
    band.position.set(0, 0.165, 0.005);
    band.rotation.z = -0.22;
    band.rotation.x = -0.18;
    headG.add(band);
    parts.hairSway.push({ node: longBack, axis: 'x', base: 0.08, amp: 0.08 });
  }

  if (spec.glasses) {
    const glassRimM = new THREE.MeshStandardMaterial({ color: COL.glasses, metalness: 0.5, roughness: 0.3 });
    const faceZ = 0.156 * hsz;
    for (const side of [-1, 1]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.005, 6, 18), glassRimM);
      rim.position.set(side * 0.062 * hsx, 0.128, faceZ);
      headG.add(rim);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.005, 0.005), glassRimM);
    bridge.position.set(0, 0.132, faceZ);
    headG.add(bridge);
  }

  parts.eyes = [];
  const eyeZ = 0.138 * hsz;
  for (const side of [-1, 1]) {
    const ex = side * 0.056 * hsx;
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), mat(0xfffdf8));
    white.position.set(ex, 0.128, eyeZ);
    white.scale.set(1, 1.25, 0.55);
    headG.add(white);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), mat(COL.eye));
    eye.position.set(ex, 0.126, eyeZ + 0.014);
    eye.scale.set(1, 1.15, 0.55);
    headG.add(eye);
    parts.eyes.push(white, eye);
    const spark = new THREE.Mesh(new THREE.SphereGeometry(0.009, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xffffff }));
    spark.position.set(ex - side * 0.006, 0.138, eyeZ + 0.024);
    headG.add(spark);
    const blush = new THREE.Mesh(new THREE.CircleGeometry(0.024 * hsx, 8),
      new THREE.MeshBasicMaterial({ color: COL.blush, transparent: true, opacity: 0.58 }));
    blush.position.set(side * 0.094 * hsx, 0.088, eyeZ - 0.002);
    blush.rotation.y = side * 0.45;
    headG.add(blush);
  }

  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.028 * hsx, 0.007, 6, 10, Math.PI), mat(COL.mouth));
  mouth.position.set(0, 0.082, 0.148 * hsz);
  mouth.rotation.x = Math.PI;
  headG.add(mouth);

  // ---------------- arms: tailored flared short sleeve + dark navy hem band ----------------
  parts.arms = [];
  const shoulderX = rTop + 0.028 * spec.limbThick;
  const shoulderY = neckY - 0.02;
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * shoulderX, shoulderY, 0);

    // Tailored loose flared short sleeve (cone-cylinder, NOT a round puff ball!)
    const sleeveCap = new THREE.Mesh(new THREE.SphereGeometry(0.048 * spec.limbThick, 10, 8), whiteM);
    sleeveCap.position.y = -0.015;
    arm.add(sleeveCap);

    const sleeveCone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045 * spec.limbThick, 0.072 * spec.limbThick, 0.135, 12),
      whiteM,
    );
    sleeveCone.position.y = -0.078;
    sleeveCone.castShadow = true;
    arm.add(sleeveCone);

    // Crisp dark navy-blue trim band right at the sleeve opening
    const cuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.068 * spec.limbThick, 0.074 * spec.limbThick, 0.026, 12),
      navyM,
    );
    cuff.position.y = -0.136;
    arm.add(cuff);

    const armLen = 0.20 * (0.85 + spec.heightScale * 0.15);
    const forearm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.034 * spec.limbThick, 0.030 * spec.limbThick, armLen, 8),
      skinM,
    );
    forearm.position.y = -0.14 - armLen * 0.5;
    forearm.castShadow = true;
    arm.add(forearm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.038 * spec.limbThick, 8, 8), skinM);
    hand.position.y = -0.14 - armLen - 0.012;
    arm.add(hand);

    body.add(arm);
    parts.arms.push(arm);
  }

  // ---------------- legs: skin + ribbed white ankle socks + black Mary Jane strap shoes ----------------
  parts.legs = [];
  const hipX = 0.085 * Math.max(0.92, spec.torsoRadius * 0.94);
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * hipX, 0.06, 0);

    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.046 * spec.limbThick, 0.039 * spec.limbThick, spec.legLen, 8),
      skinM,
    );
    thigh.position.y = -spec.legLen * 0.5;
    thigh.castShadow = true;
    leg.add(thigh);

    const sockH = 0.14;
    const sock = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042 * spec.limbThick, 0.045 * spec.limbThick, sockH, 10),
      mat(COL.sock),
    );
    sock.position.y = -spec.legLen - sockH * 0.45;
    leg.add(sock);

    // Subtle ruffled/ribbed ankle sock cuff (just like the photo!)
    const sockRuffle = new THREE.Mesh(
      new THREE.TorusGeometry(0.044 * spec.limbThick, 0.008, 6, 12),
      mat(COL.sock),
    );
    sockRuffle.rotation.x = Math.PI / 2;
    sockRuffle.position.y = -spec.legLen + 0.005;
    leg.add(sockRuffle);

    const shoeY = -spec.legLen - sockH - 0.02;
    const shoe = new THREE.Mesh(
      new THREE.BoxGeometry(0.088 * spec.limbThick, 0.056, 0.165),
      shoeM,
    );
    shoe.position.set(0, shoeY, 0.026);
    shoe.castShadow = true;
    leg.add(shoe);

    // White sock instep visible inside the Mary Jane cutout + black strap across instep!
    const instepSock = new THREE.Mesh(
      new THREE.BoxGeometry(0.062 * spec.limbThick, 0.016, 0.065),
      mat(COL.sock),
    );
    instepSock.position.set(0, shoeY + 0.024, 0.015);
    leg.add(instepSock);

    const strap = new THREE.Mesh(
      new THREE.BoxGeometry(0.092 * spec.limbThick, 0.014, 0.022),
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
  p.body.position.y = baseY + Math.abs(Math.sin(t)) * 0.045 * speed
    + Math.sin(t * 0.45) * 0.008 * (1 - speed);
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
