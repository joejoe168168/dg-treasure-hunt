// ============================================================
// DG Treasure Hunt — Main Game Engine (Four-District HK Edition)
//   Yau Ma Tei · Jordan (DGJS Campus) · Tsim Sha Tsui · Central
// ============================================================
import * as THREE from 'three';
import { createGirl, animateGirl, CHARACTER_VARIANTS, getCharacterVariant } from './character.js';
import {
  createWorld, CHEST_SPOTS, STAR_SPOTS, GIFT_SPOTS, FOOD_STALLS, NPC_SPOTS, ROADS, MAP, FERRY_PIERS,
} from './world.js';
import { resetQuestionPool, recordQuestionResult, loadTopicMastery, CATEGORIES, DIFFICULTIES } from './questions.js';
import { sfx, startBgm, toggleBgm, setMusicVolume, setEffectsVolume, stopAudio, playFerrySound } from './audio.js';
import { IS_TOUCH, configureSceneQuality, QUALITY_PREFERENCE, QUALITY_PRESETS, chooseQualityPreset, rendererCapabilities, pointLight } from './quality.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  saveScore, loadBoard, renderBoard, fetchRemoteBoard, submitScore,
} from './leaderboard.js';
import { InputController, INPUT_ACTIONS, isGameShortcut } from './systems/input-controller.js';
import { bearingInView, movementInView } from './systems/player-movement.js';
import { drawingPixelRatio } from './app/viewport.js';
import { InteractionSystem } from './systems/interaction-system.js';
import { GAME_CONFIG, STORAGE_KEYS } from './app/config.js';
import { createGameState } from './app/game-state.js';
import {
  configureSession, pauseSessionClock, resumeSessionClock, elapsedSessionSeconds,
  sessionHasExpired, sessionSecondsRemaining, startSessionClock,
} from './app/session-modes.js';
import { scoreCorrectAnswer, scoreMissedAnswer, perfectChestBonus } from './systems/scoring.js';
import { completeChest, missionStatus } from './systems/mission-system.js';
import { QuizSystem } from './systems/quiz-system.js';
import { QuizView } from './ui/quiz-view.js';
import { GameHud } from './ui/hud.js';
import { DialogAccessibility } from './ui/dialog-accessibility.js';
import { SpatialHash } from './systems/spatial-hash.js';
import { normalizePlayerName } from './app/leaderboard-validation.js';
import { disposeObject3D } from './systems/three-dispose.js';
import { MiniGameManager } from './systems/minigames.js';
import { MultiplayerSystem } from './systems/multiplayer-system.js';
import { applyLanguageCopy } from './ui/i18n.js';
import { MtrRide, mtrRoute, mtrCopy, mtrStation, mtrStopName } from './ui/mtr-ride.js';
import { FerryRide } from './ferry-ride.js';

// ---------------- DOM ----------------
const $ = id => document.getElementById(id);
const canvas = $('game-canvas');
const startScreen = $('start-screen'), hud = $('hud');
const quizScreen = $('quiz-screen'), chestResult = $('chest-result');
const victoryScreen = $('victory-screen');
const nameInput = $('player-name'), startBtn = $('start-btn');
const isTouch = IS_TOUCH;
const tutorialCard = $('tutorial-card');
const dialogAccessibility = new DialogAccessibility(document, {
  allowInitialTextFocus: !isTouch,
  fallbackFocus: canvas,
});
const hudView = new GameHud({ document, isTouch, map: MAP, roads: ROADS });
const interactPrompt = hudView.interactPrompt, actionBtn = hudView.actionButton;
const quizView = new QuizView({
  screen: quizScreen, result: chestResult, category: $('quiz-category'), progress: $('quiz-progress'),
  question: $('quiz-question'), answers: $('quiz-answers'), feedback: $('quiz-feedback'), timerBar: $('timer-bar'),
  resultEmoji: $('chest-result-emoji'), resultTitle: $('chest-result-title'), resultText: $('chest-result-text'),
});

if (isTouch) document.body.classList.add('touch-device');

// ---------------- Renderer / Scene / Camera ----------------
// Enable hardware MSAA even on mobile (iOS Apple GPUs perform tile-memory MSAA nearly for free!)
// and keep preserveDrawingBuffer: false so iOS WebKit TBDR never stalls or flickers between frames.
const renderer = new THREE.WebGLRenderer({
  canvas, antialias: true, powerPreference: 'high-performance',
  preserveDrawingBuffer: false, stencil: false,
});
let rendererPreset = chooseQualityPreset(renderer, QUALITY_PREFERENCE);
configureSceneQuality(rendererPreset);
renderer.shadowMap.enabled = rendererPreset.shadows;
renderer.shadowMap.type = IS_TOUCH ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
// Tighter near/far ratio (0.6..540 instead of 0.1..700 = 8x better 24-bit depth buffer precision!)
// completely prevents distant road/sidewalk/crosswalk shimmer & z-fighting on iPhone GPUs.
const camera = new THREE.PerspectiveCamera(55, 1, 0.6, 540);

const glRendererInfo = (() => {
  try {
    const gl = renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    return info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL) || '') : '';
  } catch { return ''; }
})();
const softwareGL = /swiftshader|llvmpipe|softpipe|microsoft basic render/i.test(glRendererInfo);

let composer = null;
function syncPostProcessing(preset) {
  if (preset.bloom && !softwareGL) {
    if (!composer) {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.36, 0.55, 0.86));
      composer.addPass(new OutputPass());
    }
  } else if (composer) {
    for (const pass of composer.passes) pass.dispose?.();
    composer.dispose();
    composer = null;
  }
}

let lastViewport = {};
let pausedFrameDirty = false;
function syncViewport() {
  const width = canvas.clientWidth || Math.max(1, window.innerWidth);
  const height = canvas.clientHeight || Math.max(1, window.innerHeight);
  const pixelRatio = drawingPixelRatio(width, height, window.devicePixelRatio, rendererPreset, {
    touch: isTouch,
    software: softwareGL,
  });
  if (lastViewport.width === width && lastViewport.height === height &&
      lastViewport.pixelRatio === pixelRatio && lastViewport.composer === composer) return;

  pausedFrameDirty = true;
  camera.aspect = width / height;
  camera.fov = camera.aspect < 0.72 ? 68 : camera.aspect < 1 ? 60 : 55;
  camera.updateProjectionMatrix();
  if (renderer.getPixelRatio() !== pixelRatio) renderer.setPixelRatio(pixelRatio);
  renderer.setSize(width, height, false); // CSS owns the viewport; only resize the drawing buffer.
  if (composer) {
    if (lastViewport.pixelRatio !== pixelRatio || lastViewport.composer !== composer) composer.setPixelRatio(pixelRatio);
    composer.setSize(width, height);
  }
  lastViewport = { width, height, pixelRatio, composer };
}
syncPostProcessing(rendererPreset);
syncViewport();

let resizeFrame = 0;
window.addEventListener('resize', () => {
  if (resizeFrame) return;
  resizeFrame = requestAnimationFrame(() => {
    resizeFrame = 0;
    syncViewport();
  });
});
function syncVisibleDialogHeight() {
  // On browsers that overlay the on-screen keyboard, keep dialog controls reachable.
  const viewport = window.visualViewport;
  const height = viewport && Math.abs(viewport.scale - 1) < .01 ? `${viewport.height}px` : '';
  document.documentElement.style.setProperty('--visual-dialog-height', height);
}
window.visualViewport?.addEventListener('resize', syncVisibleDialogHeight);
syncVisibleDialogHeight();

const gpuCapabilities = rendererCapabilities(renderer);
document.documentElement.dataset.qualityRuntime = rendererPreset.name;
let pageHidden = document.hidden;
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  pageHidden = document.hidden;
  if (pageHidden) {
    hiddenAt = performance.now();
  } else if (hiddenAt > 0) {
    const delta = performance.now() - hiddenAt;
    hiddenAt = 0;
    // Prevent hidden browser tabs from unfairly timing out an active quiz question!
    if (state.phase === 'quiz' && quiz.deadline > 0) {
      quiz.deadline += delta;
    }
  }
});

// ---------------- World & Persistent Player Root ----------------
const world = createWorld(scene, softwareGL ? null : renderer);
world.systems.start();

const savedVariant = (() => {
  try { return localStorage.getItem(STORAGE_KEYS.character) || 'classic'; } catch { return 'classic'; }
})();

const girl = createGirl(savedVariant);
girl.scale.setScalar(1.45 * (girl.userData.baseScale || 1));
girl.position.set(0, 0, -15);
scene.add(girl);

// Boost glow ring under the girl (raised + polygonOffset so it never z-fights roads or sidewalks!)
const boostRing = new THREE.Mesh(
  new THREE.RingGeometry(0.5, 0.85, 20),
  new THREE.MeshBasicMaterial({
    color: 0xff8fb6, transparent: true, opacity: 0.7, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }));
boostRing.rotation.x = -Math.PI / 2;
boostRing.position.y = 0.17;
boostRing.visible = false;
girl.add(boostRing);

function refreshHudIdentity() {
  const hudNameEl = $('hud-name');
  if (!hudNameEl) return;
  const spec = getCharacterVariant(state.characterVariant);
  const zhShort = spec.zh.split(' · ')[0];
  const diffEmoji = DIFFICULTIES[state.difficulty]?.emoji || '⭐';
  const customName = normalizePlayerName(state.playerName || '');
  const matchesDefault = CHARACTER_VARIANTS.some(v => v.name.toLowerCase() === customName.toLowerCase());
  hudNameEl.textContent = customName && !matchesDefault
    ? `👧 ${spec.name} (${zhShort}) · ${customName} ${diffEmoji}`
    : `👧 ${spec.name} ${zhShort} ${diffEmoji}`;
}

/**
 * Swap the player's 3D DGJS schoolgirl shape/hair live without breaking
 * object references (window.__dg.girl / InteractionSystem.player).
 */
function applyCharacterVariant(variantId, announce = false) {
  pausedFrameDirty = true;
  const spec = getCharacterVariant(variantId);
  state.characterVariant = spec.id;
  savePreference(STORAGE_KEYS.character, spec.id);

  // Remove previous body children while keeping boostRing intact
  for (let i = girl.children.length - 1; i >= 0; i--) {
    const child = girl.children[i];
    if (child !== boostRing) girl.remove(child);
  }
  const fresh = createGirl(spec.id);
  while (fresh.children.length > 0) {
    girl.add(fresh.children[0]);
  }
  girl.userData.parts = fresh.userData.parts;
  girl.userData.variant = spec.id;
  girl.userData.baseScale = fresh.userData.baseScale || 1;
  girl.scale.setScalar(1.45 * girl.userData.baseScale);

  document.querySelectorAll('#character-row .char-card').forEach(btn => {
    btn.classList.toggle('selected', btn.dataset.char === spec.id);
  });
  const charSelect = $('character-setting');
  if (charSelect) charSelect.value = spec.id;
  if (nameInput && !nameInput.value) nameInput.placeholder = `e.g. ${spec.name}`;
  refreshHudIdentity();

  if (announce) toast(`👧 已切換角色：${spec.name} (${spec.zh})`);
}

const CAM_PRESETS = [
  { id: 'street', label: '🎥 街景', y: GAME_CONFIG.cameraOffset.y, z: GAME_CONFIG.cameraOffset.z, lookY: 3.6, desc: '🎥 街景視角：清楚欣賞香港建築與霓虹招牌！' },
  { id: 'wide',   label: '🎥 全景', y: 8.8, z: -19.0, lookY: 5.0, desc: '🎥 廣角全景：一眼睇晒整條街道同摩天大廈！' },
  { id: 'bird',   label: '🎥 高空', y: 15.0, z: -16.5, lookY: 2.4, desc: '🎥 高空鳥瞰：俯瞰十字路口與寶箱位置！' },
];
const CAM_OFFSET = new THREE.Vector3(
  GAME_CONFIG.cameraOffset.x, GAME_CONFIG.cameraOffset.y, GAME_CONFIG.cameraOffset.z);
const cameraOrbit = { yaw: 0, pitch: 0, zoom: 1.0, modeIdx: 0, dragging: false, x: 0, y: 0, manualUntil: 0 };
camera.position.copy(girl.position).add(CAM_OFFSET);
camera.lookAt(girl.position.x, girl.position.y + CAM_PRESETS[0].lookY, girl.position.z);

// ---------------- Treasure Chests (28 Total — Shared Geometries & Materials!) ----------------
const CHEST_WOOD_M = new THREE.MeshToonMaterial({ color: 0x9c5a24 });
const CHEST_GOLD_M = new THREE.MeshStandardMaterial({ color: 0xffc83c, metalness: 0.72, roughness: 0.28 });
const CHEST_BASE_G = new THREE.BoxGeometry(1.1, 0.65, 0.75);
const CHEST_LID_G  = new THREE.CylinderGeometry(0.38, 0.38, 1.1, 10, 1, false, 0, Math.PI);
const CHEST_LOCK_G = new THREE.BoxGeometry(1.14, 0.12, 0.79);
const CHEST_BEACON_G = new THREE.CylinderGeometry(0.5, 0.9, 5, 12, 1, true);
function makeChest() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(CHEST_BASE_G, CHEST_WOOD_M);
  base.position.y = 0.33;
  base.castShadow = true;
  g.add(base);
  const lid = new THREE.Mesh(CHEST_LID_G, CHEST_WOOD_M);
  lid.rotation.z = Math.PI / 2;
  lid.position.y = 0.66;
  g.add(lid);
  const band = new THREE.Mesh(CHEST_LOCK_G, CHEST_GOLD_M);
  band.position.y = 0.48;
  g.add(band);

  const beacon = new THREE.Mesh(
    CHEST_BEACON_G,
    new THREE.MeshBasicMaterial({
      color: 0xffd35c, transparent: true, opacity: 0.057,
      side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
  beacon.position.y = 2.5;
  g.add(beacon);

  const glow = pointLight(0xffc83c, 8, 12, 1.8);
  glow.position.y = 1.5;
  g.add(glow);

  g.userData = { lid, beacon, glow, opened: false, active: true };
  return g;
}

const chests = CHEST_SPOTS.map((spot, i) => {
  const chest = makeChest();
  chest.position.set(spot.x, 0, spot.z);
  chest.rotation.y = Math.random() * Math.PI * 2;
  chest.userData.hint = spot.hint;
  chest.userData.district = spot.district || 'tst';
  chest.userData.index = i;
  scene.add(chest);
  return chest;
});

const trailCrumbs = [];
{
  const crumbM = new THREE.MeshBasicMaterial({ color: 0xffd35c, transparent: true, opacity: .8 });
  const crumbG = new THREE.SphereGeometry(0.16, 8, 6);
  for (let i = 0; i < 8; i++) {
    const crumb = new THREE.Mesh(crumbG, crumbM.clone());
    crumb.visible = false;
    scene.add(crumb);
    trailCrumbs.push(crumb);
  }
}
const landmarkSeen = CHEST_SPOTS.map(spot => ({ x: spot.x, z: spot.z, hint: spot.hint, seen: false }));
function checkLandmarkVisits() {
  for (const spot of landmarkSeen) {
    if (spot.seen) continue;
    if (Math.hypot(spot.x - girl.position.x, spot.z - girl.position.z) < 12) {
      spot.seen = true;
      toast(`📍 ${spot.hint}`, 2800);
    }
  }
}

// ---------------- Coins, Stars, Gifts & Street Food Stalls ----------------
const coinM = new THREE.MeshStandardMaterial({ color: 0xffd35c, metalness: 0.8, roughness: 0.25 });
const coinGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.08, 14);
const coins = [];
let coinInstMesh = null;
const _coinDummy = new THREE.Object3D();
const _coinZeroMat = new THREE.Matrix4().makeScale(0, 0, 0);
{
  const spots = [];
  for (const r of ROADS) {
    const len = r.vertical ? r.d : r.w;
    const count = Math.floor(len / 16);
    for (let i = 1; i < count; i++) {
      const along = (r.vertical ? r.z - r.d / 2 : r.x - r.w / 2) + (i / count) * len;
      const offset = (i % 3 - 1) * 2.5;
      spots.push(r.vertical ? [r.x + offset, along] : [along, r.z + offset]);
    }
  }
  for (const [x, z] of spots) {
    if (x < MAP.minX || x > MAP.maxX || z < MAP.minZ || z > MAP.maxZ) continue;
    if (z > 129 && z < 217) continue; // skip Victoria Harbour water!
    const nearSpecial =
      STAR_SPOTS.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < 3.2) ||
      GIFT_SPOTS.some(([gx, gz]) => Math.hypot(gx - x, gz - z) < 3.2) ||
      FOOD_STALLS.some(f => Math.hypot(f.x - x, f.z - z) < 3.2);
    if (nearSpecial) continue;
    const coin = new THREE.Object3D();
    coin.rotation.x = Math.PI / 2;
    coin.position.set(x, 1, z);
    coin.userData.baseX = x;
    coin.userData.baseZ = z;
    coin.userData.taken = false;
    coins.push(coin);
  }
  coinInstMesh = new THREE.InstancedMesh(coinGeo, coinM, coins.length);
  coins.forEach((c, idx) => {
    _coinDummy.position.copy(c.position);
    _coinDummy.rotation.copy(c.rotation);
    _coinDummy.updateMatrix();
    coinInstMesh.setMatrixAt(idx, _coinDummy.matrix);
  });
  scene.add(coinInstMesh);
}

function starGeometry() {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 === 0 ? 0.55 : 0.24;
    const px = Math.cos(a) * r, py = -Math.sin(a) * r;
    i === 0 ? shape.moveTo(px, py) : shape.lineTo(px, py);
  }
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: false });
}
const starGeo = starGeometry();
const starM = new THREE.MeshStandardMaterial({
  color: 0xffe066, metalness: 0.6, roughness: 0.25,
  emissive: 0x8a6a00, emissiveIntensity: 0.6,
});
const stars = STAR_SPOTS.map(([x, z]) => {
  const star = new THREE.Object3D();
  star.position.set(x, 1.4, z);
  star.userData = { baseX: x, baseZ: z, taken: false, _hiddenSynced: false };
  return star;
});
const starInstMesh = new THREE.InstancedMesh(starGeo, starM, stars.length);
stars.forEach((s, idx) => {
  _coinDummy.position.copy(s.position);
  _coinDummy.rotation.set(0, 0, 0);
  _coinDummy.updateMatrix();
  starInstMesh.setMatrixAt(idx, _coinDummy.matrix);
});
scene.add(starInstMesh);

const GIFT_BOX_G = new THREE.BoxGeometry(0.8, 0.8, 0.8);
const GIFT_RIB_G = new THREE.BoxGeometry(0.86, 0.86, 0.22);
const GIFT_PALETTE = [[0xff8fb6, 0xffffff], [0x7db8ff, 0xffd35c], [0x9be89b, 0xff8fb6]];
const gifts = GIFT_SPOTS.map(([x, z]) => {
  const gift = new THREE.Object3D();
  gift.position.set(x, 1.3, z);
  gift.userData = { baseX: x, baseZ: z, taken: false, _hiddenSynced: false };
  return gift;
});
const giftBoxInst = new THREE.InstancedMesh(GIFT_BOX_G, new THREE.MeshToonMaterial({ color: 0xffffff }), gifts.length);
const giftRibInst = new THREE.InstancedMesh(GIFT_RIB_G, new THREE.MeshToonMaterial({ color: 0xffffff }), gifts.length);
gifts.forEach((g, idx) => {
  const [bc, rc] = GIFT_PALETTE[idx % GIFT_PALETTE.length];
  _coinDummy.position.copy(g.position);
  _coinDummy.rotation.set(0, 0, 0);
  _coinDummy.updateMatrix();
  giftBoxInst.setMatrixAt(idx, _coinDummy.matrix);
  giftRibInst.setMatrixAt(idx, _coinDummy.matrix);
  giftBoxInst.setColorAt(idx, new THREE.Color(bc));
  giftRibInst.setColorAt(idx, new THREE.Color(rc));
});
if (giftBoxInst.instanceColor) giftBoxInst.instanceColor.needsUpdate = true;
if (giftRibInst.instanceColor) giftRibInst.instanceColor.needsUpdate = true;
scene.add(giftBoxInst, giftRibInst);

const foodStalls = FOOD_STALLS.map((f, i) => {
  const g = new THREE.Group();
  const cart = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.2, 1.4),
    new THREE.MeshToonMaterial({ color: 0xb9744a }));
  cart.position.y = 0.9;
  cart.castShadow = true;
  g.add(cart);
  for (const wx of [-0.8, 0.8]) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.15, 10),
      new THREE.MeshStandardMaterial({ color: 0x14141a }));
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(wx, 0.3, 0.6);
    g.add(wheel);
  }
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6),
    new THREE.MeshToonMaterial({ color: 0x6e4a2e }));
  pole.position.set(0, 2.4, 0);
  g.add(pole);
  const umbrella = new THREE.Mesh(new THREE.ConeGeometry(1.6, 0.7, 8),
    new THREE.MeshToonMaterial({ color: [0xff5c5c, 0xffd35c, 0x7db8ff, 0x9be89b, 0xff8fb6][i % 5] }));
  umbrella.position.y = 3.6;
  g.add(umbrella);
  const food = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffe9a8 }));
  food.position.set(0, 1.7, 0);
  g.add(food);
  g.position.set(f.x, 0, f.z);
  scene.add(g);
  world.colliders.push({ minX: f.x - 1.2, maxX: f.x + 1.2, minZ: f.z - 0.8, maxZ: f.z + 0.8, lowOnly: true });
  return { group: g, ...f, eaten: false, foodMesh: food };
});
const colliderIndex = new SpatialHash(12).rebuild(world.colliders);

// ---------------- Puppy Companion & Lucky Cat ----------------
function makeDog() {
  const dog = new THREE.Group();
  const furM = new THREE.MeshToonMaterial({ color: 0xc89058 });
  const darkM = new THREE.MeshToonMaterial({ color: 0x8a5c30 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.34, 0.78), furM);
  body.position.y = 0.42; body.castShadow = true; dog.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), furM);
  head.position.set(0, 0.62, 0.42); dog.add(head);
  const snout = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), darkM);
  snout.position.set(0, 0.56, 0.6); dog.add(snout);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 6), darkM);
    ear.position.set(side * 0.13, 0.8, 0.38); dog.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0x241a12 }));
    eye.position.set(side * 0.08, 0.66, 0.6); dog.add(eye);
  }
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.3), darkM);
  tail.position.set(0, 0.55, -0.45); tail.rotation.x = -0.7; dog.add(tail);
  for (const [lx, lz] of [[-0.16, 0.26], [0.16, 0.26], [-0.16, -0.26], [0.16, -0.26]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.28, 6), furM);
    leg.position.set(lx, 0.14, lz); dog.add(leg);
  }
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.035, 6, 12),
    new THREE.MeshToonMaterial({ color: 0xd23a3a }));
  collar.position.set(0, 0.52, 0.34); collar.rotation.x = Math.PI / 2.4; dog.add(collar);
  dog.userData.tail = tail;
  return dog;
}
const dog = makeDog();
dog.position.set(-11, 0, -20);
dog.rotation.y = 0.8;
scene.add(dog);
let dogFollowing = false;

function makeLuckyCat() {
  const cat = new THREE.Group();
  const white = new THREE.MeshToonMaterial({ color: 0xfdf6ec });
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.75, 0.5, 12),
    new THREE.MeshToonMaterial({ color: 0xb03030 }));
  stand.position.y = 0.25; cat.add(stand);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 10), white);
  body.scale.set(1, 1.15, 0.9); body.position.y = 1.0; cat.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), white);
  head.position.y = 1.85; cat.add(head);
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.22, 4), white);
    ear.position.set(s * 0.26, 2.22, 0); cat.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0x222222 }));
    eye.position.set(s * 0.15, 1.92, 0.38); cat.add(eye);
  }
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.05, 6, 14),
    new THREE.MeshToonMaterial({ color: 0xcc2222 }));
  collar.rotation.x = Math.PI / 2; collar.position.y = 1.5; cat.add(collar);
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.07, 12),
    new THREE.MeshToonMaterial({ color: 0xf3c14b }));
  coin.rotation.x = Math.PI / 2; coin.position.set(0, 1.0, 0.48); cat.add(coin);
  const armPivot = new THREE.Group();
  armPivot.position.set(0.5, 1.35, 0.1);
  const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.4, 4, 8), white);
  arm.position.y = 0.25; armPivot.add(arm); cat.add(armPivot);
  cat.userData.arm = armPivot;
  return cat;
}
const luckyCat = makeLuckyCat();
luckyCat.position.set(11.5, 0, 30);
luckyCat.rotation.y = -Math.PI / 2.3;
scene.add(luckyCat);
let catRubbed = false;

// ---------------- 5-Station MTR Chooser & Star Ferry Harbour Crossing ----------------
const MTR_STATIONS = [
  { x: 12.8, z: -68,   spawnX: 9.6,   spawnZ: -68,   name: '佐敦 Jordan',          sub: '拔萃女小學 DGJS · 廟街夜市', isHarbour: false },
  { x: 12.8, z: 42,    spawnX: 9.6,   spawnZ: 42,    name: '尖沙咀 Tsim Sha Tsui', sub: '鐘樓 · 星光大道 · 天星碼頭', isHarbour: false },
  { x: -8.0, z: 256.5, spawnX: -14.2, spawnZ: 256.5, name: '中環 Central (香港島)', sub: '香港摩天輪 · IFC · 中銀大廈 · 叮叮電車', isHarbour: true },
  { x: 12.8, z: -140,  spawnX: 9.6,   spawnZ: -140,  name: '油麻地 Yau Ma Tei',    sub: '舊油麻地警署 · 百年果欄 · 天后廟', isHarbour: false },
  { x: 12.8, z: -202,  spawnX: 9.6,   spawnZ: -202,  name: '旺角 Mong Kok',        sub: '朗豪坊 · 女人街 · 波鞋街', isHarbour: false },
];
const MTR_DISPLAY_ORDER = [4, 3, 0, 1, 2];


let mtrBusy = false;
const mtrRide = new MtrRide($('mtr-ride'));

function nearestMtrStation() {
  let closest = 0, distance = Infinity;
  for (const [index, station] of MTR_STATIONS.entries()) {
    const next = Math.hypot(station.x - girl.position.x, station.z - girl.position.z);
    if (next < distance) { distance = next; closest = index; }
  }
  return closest;
}

async function rideMtrTo(destIdx, fromIdx = nearestMtrStation()) {
  if (mtrBusy || ferryBusy || state.phase !== 'play' ||
      !mtrRoute(fromIdx, destIdx).length ||
      (modalOverlayOpen && $('mtr-screen').classList.contains('hidden'))) return;
  mtrBusy = true;
  const dest = MTR_STATIONS[destIdx];
  try {
    setKeepsakeOpen('mtr', true);
    $('mtr-chooser').classList.add('hidden');
    const arrived = await mtrRide.play({
      from: fromIdx, to: destIdx, language: settings.language,
      volume: settings.effectsVolume, reducedMotion: settings.reducedMotion,
    });
    if (!arrived || state.phase !== 'play') return;
    girl.position.set(dest.spawnX, 0, dest.spawnZ);
    state.nearMtr = null;
    state.hitInvulnUntil = Math.max(state.hitInvulnUntil, performance.now() + 3500);
    if (!settings.fixedCamera) {
      cameraOrbit.yaw = dest.isHarbour ? 0 : (destIdx === 0 ? Math.PI * 0.5 : 0);
    }
    camera.position.copy(girl.position).add(CAM_OFFSET);
    const name = mtrStopName(mtrStation(destIdx), settings.language);
    const earned = earnStamp('mtr', null, 20);
    const arrival = settings.language === 'zh-HK' ? '港鐵已抵達：' + name
      : settings.language === 'en' ? 'Arrived: ' + name : '已抵達 / Arrived: ' + name;
    const reward = settings.language === 'zh-HK' ? ' · 地鐵達人印章 +20 分'
      : settings.language === 'en' ? ' · MTR stamp +20' : ' · 地鐵印章 / MTR stamp +20';
    toast('🚇 ' + arrival + (earned ? reward : ''), 3300);
  } finally {
    mtrBusy = false;
    setKeepsakeOpen('mtr', false);
  }
}

function openMtrModal(fromIdx = state.nearMtr) {
  if (mtrBusy || ferryBusy || state.phase !== 'play' || !mtrStation(fromIdx)) return;
  const listEl = $('mtr-station-list');
  const language = settings.language;
  const current = mtrStopName(mtrStation(fromIdx), language);
  $('mtr-modal-title').textContent = '🚇 ' + mtrCopy('choose', language);
  $('mtr-current-label').textContent = '📍 ' + mtrCopy('here', language) + ': ' + current;
  $('mtr-close-btn').textContent = mtrCopy('cancel', language);
  listEl.replaceChildren(...MTR_DISPLAY_ORDER.map((idx) => {
    const st = MTR_STATIONS[idx];
    const isHere = idx === fromIdx;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mtr-dest-btn' + (st.isHarbour ? ' harbour' : '');
    btn.dataset.mtrDest = String(idx);
    btn.disabled = isHere;
    const label = mtrStopName(mtrStation(idx), language);
    const action = mtrCopy(isHere ? 'here' : st.isHarbour ? 'cross' : 'ride', language);
    btn.innerHTML =
      '<span class="mtr-dot" aria-hidden="true"></span>' +
      '<span class="mtr-info"><b>' + label + '</b><small lang="zh-HK">' + st.sub + '</small></span>' +
      '<span class="mtr-tag">' + action + (isHere ? '' : ' →') + '</span>';
    btn.addEventListener('click', () => rideMtrTo(idx, fromIdx));
    return btn;
  }));
  setKeepsakeOpen('mtr', true);
  sfx.click();
}

function rideMtr(destIdx = null) {
  if (destIdx != null) return rideMtrTo(destIdx);
  openMtrModal(state.nearMtr);
}

let ferryBusy = false;
const ferryRide = new FerryRide($('ferry-screen'), playFerrySound);
function rideStarFerry(pierIdx = state.nearFerry, { viaMap = false } = {}) {
  if (ferryBusy || mtrBusy || state.phase !== 'play' || modalOverlayOpen || pierIdx == null) return;
  const pier = FERRY_PIERS[pierIdx];
  if (!pier) return;
  ferryBusy = true;
  state.nearFerry = null;
  const boarded = ferryRide.start({
    pierId: pier.id,
    viaMap,
    language: settings.language,
    reducedMotion: settings.reducedMotion,
    onArrive(landing, firstCrossing) {
      if (state.phase === 'play') {
        const facing = pier.id === 'central' ? Math.PI : 0;
        girl.position.set(pier.destX, 0, pier.destZ);
        girl.rotation.y = targetYaw = facing;
        if (!settings.fixedCamera) cameraOrbit.yaw = facing;
        state.hitInvulnUntil = Math.max(state.hitInvulnUntil, performance.now() + 3500);
        camera.position.copy(girl.position).add(CAM_OFFSET);
        if (!earnStamp('ferry', firstCrossing, 30)) toast(landing, 3400);
      }
      ferryBusy = false;
      refreshModalState();
    },
  });
  if (!boarded) { ferryBusy = false; return; }
  refreshModalState();
}

// ---------------- Hidden Golden Bauhinia 金紫荊 ----------------
const bauhinia = new THREE.Group();
{
  const gold = new THREE.MeshStandardMaterial({
    color: 0xffc83c, emissive: 0xa87410, metalness: 0.75, roughness: 0.25,
  });
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), gold);
  core.position.y = 1.1; bauhinia.add(core);
  for (let i = 0; i < 5; i++) {
    const petal = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), gold);
    petal.scale.set(1, 0.28, 0.55);
    const a = i / 5 * Math.PI * 2;
    petal.position.set(Math.cos(a) * 0.38, 1.18, Math.sin(a) * 0.38);
    petal.rotation.y = -a;
    petal.rotation.z = 0.5;
    bauhinia.add(petal);
  }
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.0, 6), gold);
  stem.position.y = 0.5; bauhinia.add(stem);
  bauhinia.position.set(62, 0, 232); // Golden Bauhinia Square by HKCEC in Central/Wan Chai!
  scene.add(bauhinia);
}
let bauhiniaFound = false;

let dragonLuckAt = 0;

// ---------------- Red Packet Rain 利是雨 ----------------
const redPackets = [];
let nextPacketRain = 0;
function makeRedPacket() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.72, 0.06),
    new THREE.MeshToonMaterial({ color: 0xd92b2b }));
  g.add(body);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.08),
    new THREE.MeshToonMaterial({ color: 0xffd35c }));
  g.add(stripe);
  return g;
}
function startPacketRain() {
  sfx.chestFound();
  toast('🧧 利是雨呀！快啲執！(每封 +20 分)', 3500);
  for (let i = 0; i < 6; i++) {
    const p = makeRedPacket();
    const a = Math.random() * Math.PI * 2, r = 3 + Math.random() * 9;
    let px = girl.position.x + Math.cos(a) * r;
    let pz = girl.position.z + Math.sin(a) * r;
    px = Math.max(MAP.minX + 2, Math.min(MAP.maxX - 2, px));
    pz = Math.max(MAP.minZ + 2, Math.min(MAP.maxZ - 2, pz));
    if (pz > 128 && pz < 218) pz = 124;
    p.position.set(px, 9 + Math.random() * 4, pz);
    p.rotation.y = Math.random() * Math.PI;
    scene.add(p);
    redPackets.push({ m: p, expire: performance.now() + 14000 });
  }
}
function updateRedPackets(dt) {
  const now = performance.now();
  if (playfieldAvailable() && now > nextPacketRain) {
    nextPacketRain = now + 80000 + Math.random() * 30000;
    if (now > 15000) startPacketRain();
  }
  for (let i = redPackets.length - 1; i >= 0; i--) {
    const rp = redPackets[i];
    if (rp.m.position.y > 0.5) rp.m.position.y -= dt * 3.2;
    rp.m.rotation.y += dt * 2.5;
    const gone = now > rp.expire;
    const grabbed = !gone && playfieldAvailable() &&
      Math.hypot(rp.m.position.x - girl.position.x, rp.m.position.z - girl.position.z) < 1.3 &&
      rp.m.position.y < 2.2;
    if (grabbed) {
      state.score += 20;
      sfx.coin();
      sparkleBurst(rp.m.position, 0xd92b2b);
      popAt(rp.m.position, '+20');
      updateHUD();
    }
    if (gone || grabbed) {
      scene.remove(rp.m);
      disposeObject3D(rp.m);
      redPackets.splice(i, 1);
    }
  }
}

// ---------------- Photo Spots & 6 Treasure Stamps ----------------
const PHOTO_SPOTS = [
  { x: -62, z: 122, name: '鐘樓 Clock Tower' },
  { x: 56,  z: 124, name: '星光大道 Avenue of Stars' },
  { x: -8,  z: 118, name: '太空館 Space Museum' },
  { x: 34,  z: -72.2, name: '拔萃女小學 DGJS Campus' },
  { x: -8,  z: 239, name: '香港摩天輪 Observation Wheel' },
  { x: 46,  z: 252, name: '中銀大廈 Bank of China Tower' },
  { x: -9,  z: -194, name: '旺角朗豪坊 Langham Place' },
];
const STAMP_DEFS = [
  { id: 'friend', emoji: '🐶', title: '新朋友',   hint: '摸摸九龍公園門口嘅小狗', done: '小狗跟住你喇！' },
  { id: 'park',   emoji: '🦩', title: '公園散步', hint: '帶小狗去九龍公園紅鸛湖', done: '一齊睇咗紅鸛！' },
  { id: 'mtr',    emoji: '🚇', title: '地鐵達人', hint: '搭一次港鐵荃灣綫',       done: '港鐵搭過喇！' },
  { id: 'ferry',  emoji: '⛴️', title: '維港渡輪', hint: '喺尖沙咀搭天星小輪過中環', done: '成功橫渡維港！' },
  { id: 'bell',   emoji: '🎵', title: '女拔校鈴', hint: '喺佐敦道女拔挑戰手鈴音樂', done: '奏出優美校鈴！' },
  { id: 'first',  emoji: '🎁', title: '尋寶起點', hint: '打開第一個地標寶箱',     done: '尋寶展開喇！' },
];
const album = [];
const PARK_POND = { x: -33, z: -10 };
let modalOverlayOpen = false;
const photoTaken = new Set();
const flashEl = document.createElement('div');
flashEl.style.cssText =
  'position:fixed;inset:0;background:#fff;opacity:0;pointer-events:none;transition:opacity .12s;z-index:41;';
document.body.appendChild(flashEl);

for (const ps of PHOTO_SPOTS) {
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.15, 24),
    new THREE.MeshBasicMaterial({
      color: 0x7df0ff, side: THREE.DoubleSide, transparent: true, opacity: 0.78,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(ps.x, 0.17, ps.z);
  scene.add(ring);
  ps.ring = ring;
}

function capturePolaroid(name) {
  if (composer) composer.render();
  else renderer.render(scene, camera);
  let dataUrl = '';
  try { dataUrl = renderer.domElement.toDataURL('image/jpeg', 0.68); } catch { /* ignore */ }
  const shot = { name, dataUrl };
  album.push(shot);
  hudView.addPolaroid({ name, dataUrl, album });
}

function checkPhotoSpots() {
  for (const ps of PHOTO_SPOTS) {
    if (photoTaken.has(ps.name)) continue;
    if (Math.hypot(ps.x - girl.position.x, ps.z - girl.position.z) < 1.5) {
      photoTaken.add(ps.name);
      ps.ring.visible = false;
      state.score += 25;
      sfx.camera(); sfx.correct();
      capturePolaroid(ps.name);
      flashEl.style.opacity = '0.9';
      setTimeout(() => { flashEl.style.opacity = '0'; }, 130);
      toast(`📸 喺${ps.name}影咗張靚相！收入相簿喇 (+25 分)`, 3500);
      updateHUD();
    }
  }
}

function burstConfetti() {
  const layer = $('confetti');
  if (!layer || settings.reducedMotion) return;
  layer.replaceChildren();
  const colors = ['#ffd35c', '#ff8fb6', '#7db8ff', '#7dffb2', '#ff5c5c', '#fff'];
  for (let i = 0; i < 26; i++) {
    const bit = document.createElement('i');
    bit.className = 'confetti-bit';
    bit.style.left = `${6 + Math.random() * 88}%`;
    bit.style.background = colors[i % colors.length];
    bit.style.animationDelay = `${Math.random() * 0.28}s`;
    bit.style.animationDuration = `${1.15 + Math.random() * 0.7}s`;
    layer.appendChild(bit);
  }
  setTimeout(() => layer.replaceChildren(), 2000);
}

function earnStamp(id, message, points = 0) {
  if (state.stamps[id]) return false;
  state.stamps[id] = true;
  if (points) {
    state.score += points;
    popAt(girl.position, `+${points}`);
  }
  hudView.setStamps(state.stamps, STAMP_DEFS);
  if (message) toast(message, 3800);
  const all = STAMP_DEFS.every(def => state.stamps[def.id]);
  if (all && !state.stampSetBonus) {
    state.stampSetBonus = true;
    state.score += 80;
    sfx.fanfare();
    burstConfetti();
    toast('🎫 六大印章全數集齊！額外獎勵 +80 分！', 4400);
  }
  updateHUD();
  return true;
}

function startFirstChestWow(chest) {
  burstConfetti();
  sfx.fanfare();
  for (let i = 0; i < 7; i++) {
    setTimeout(() => {
      sparkleBurst(
        chest.position.clone().add(new THREE.Vector3((Math.random() - .5) * 7, 1 + Math.random() * 7, (Math.random() - .5) * 7)),
        [0xffd35c, 0xff8fb6, 0x7db8ff, 0xfff3d6][i % 4]);
    }, i * 120);
  }
  if (!settings.reducedMotion && !window.__camLock) {
    state.wowUntil = performance.now() + 2100;
    state.wowChest = chest;
  }
  flashEl.style.background = '#ffe7a8';
  flashEl.style.opacity = '0.5';
  setTimeout(() => { flashEl.style.opacity = '0'; flashEl.style.background = '#fff'; }, 200);
}

function updateQuestBanner() {
  if (state.phase !== 'play') { hudView.hideQuest(); return; }
  if (dogFollowing && !state.stamps.park)
    hudView.showQuest('🐶 帶小狗去九龍公園湖邊睇紅鸛！');
  else if (!state.stamps.friend)
    hudView.showQuest('🐶 去九龍公園門口摸摸小狗做朋友');
  else if (!state.stamps.bell)
    hudView.showQuest('🎵 去佐敦道一號拔萃女小學敲響手鈴！');
  else if (!state.stamps.ferry)
    hudView.showQuest('⛴️ 去尖沙咀碼頭搭天星小輪過中環！');
  else if (!state.stamps.first && state.chestGoal > 0)
    hudView.showQuest('🎁 打開第一個地標寶箱答題！');
  else
    hudView.hideQuest();
}

function refreshModalState() {
  const anyOpen = ['album-screen', 'stamp-screen', 'map-screen', 'mtr-screen', 'minigame-screen', 'ferry-screen']
    .some(id => !$(id)?.classList.contains('hidden'));
  modalOverlayOpen = anyOpen;
  if (modalOverlayOpen) {
    clearPlayInput();
    pauseSessionClock(state);
  } else if (state.phase === 'play') {
    resumeSessionClock(state);
  }
}

function setKeepsakeOpen(which, open) {
  if (open && mtrBusy && which !== 'mtr') return;
  if (!open && which === 'mtr') {
    mtrRide.cancel();
    $('mtr-chooser').classList.remove('hidden');
  }
  const screens = {
    album: $('album-screen'),
    stamps: $('stamp-screen'),
    map: $('map-screen'),
    mtr: $('mtr-screen'),
  };
  if (open) {
    Object.entries(screens).forEach(([k, el]) => el?.classList.toggle('hidden', k !== which));
    if (miniGames?.isOpen) miniGames.close();
    if (which === 'stamps') hudView.setStamps(state.stamps, STAMP_DEFS);
    if (which === 'album') hudView.renderAlbum(album);
  } else {
    screens[which]?.classList.add('hidden');
  }
  refreshModalState();
}

// ---------------- Pigeons ----------------
function makePigeon() {
  const p = new THREE.Group();
  const grey = new THREE.MeshToonMaterial({ color: 0x9aa0ad });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), grey);
  body.scale.set(1.35, 1, 1); body.position.y = 0.14; p.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6),
    new THREE.MeshToonMaterial({ color: 0x6f7686 }));
  head.position.set(0.16, 0.26, 0); p.add(head);
  const wings = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.02, 0.42), grey);
  wings.position.y = 0.2; p.add(wings);
  p.userData.wings = wings;
  return p;
}
const flocks = [];
for (const [fx, fz] of [[-19, -34], [18, 78], [-15, 105], [-32, 232]]) {
  const birds = [];
  for (let i = 0; i < 3; i++) {
    const b = makePigeon();
    const a = i * 2.1, r = 0.7 + i * 0.35;
    b.position.set(fx + Math.cos(a) * r, 0, fz + Math.sin(a) * r);
    b.rotation.y = Math.random() * Math.PI * 2;
    scene.add(b);
    birds.push({ m: b, hx: b.position.x, hz: b.position.z, va: a });
  }
  flocks.push({ birds, state: 'idle', t: 0, fx, fz });
}
function updatePigeons(dt, t) {
  for (const f of flocks) {
    if (f.state === 'idle') {
      for (const b of f.birds) {
        b.m.position.y = Math.abs(Math.sin(t * 3 + b.va)) * 0.03;
        b.m.userData.wings.rotation.x = 0;
      }
      if (Math.hypot(f.fx - girl.position.x, f.fz - girl.position.z) < 3.5) {
        f.state = 'fly'; f.t = 0;
      }
    } else if (f.state === 'fly') {
      f.t += dt;
      for (const b of f.birds) {
        const ang = b.va + f.t * 0.8;
        b.m.position.x += Math.cos(ang) * dt * 5;
        b.m.position.z += Math.sin(ang) * dt * 5;
        b.m.position.y += dt * (6 - f.t * 1.5);
        b.m.rotation.y = -ang;
        b.m.userData.wings.rotation.x = Math.sin(f.t * 30) * 0.9;
      }
      if (f.t > 2.6) {
        f.state = 'gone'; f.t = 0;
        for (const b of f.birds) b.m.visible = false;
      }
    } else {
      f.t += dt;
      if (f.t > 9 && Math.hypot(f.fx - girl.position.x, f.fz - girl.position.z) > 8) {
        f.state = 'idle';
        for (const b of f.birds) {
          b.m.visible = true;
          b.m.position.set(b.hx, 0, b.hz);
          b.m.rotation.y = Math.random() * Math.PI * 2;
        }
      }
    }
  }
}

// ---------------- Diverse DGJS NPC Classmates (All 5 Shapes!) ----------------
const npcs = NPC_SPOTS.map((spot, i) => {
  const variant = spot.variant || CHARACTER_VARIANTS[i % CHARACTER_VARIANTS.length].id;
  const npc = createGirl(variant);
  npc.scale.setScalar(1.38 * (npc.userData.baseScale || 1));
  npc.position.set(spot.x, 0, spot.z);
  npc.rotation.y = Math.random() * Math.PI * 2;
  scene.add(npc);
  const bubble = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 10, 8),
    new THREE.MeshBasicMaterial({ color: spot.opensGame ? 0xffe47a : 0xfff3d6 }));
  bubble.position.y = 2.15;
  npc.add(bubble);
  const dots = new THREE.Mesh(
    new THREE.SphereGeometry(0.07, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0x2b3f8c }));
  dots.position.set(0, 2.15, 0.24);
  npc.add(dots);
  return { model: npc, bubble, fact: spot.fact, opensGame: spot.opensGame || null, talked: false, baseRot: npc.rotation.y, idx: i };
});

// ---------------- Pooled Sparkle Bursts ----------------
const SPARKLE_N = 28;
const bursts = [];
function sparkleBurst(pos, color = 0xffd35c) {
  let b = bursts.find(item => item.life <= 0);
  if (!b) {
    if (bursts.length >= 10) b = bursts[0];
    else {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPARKLE_N * 3), 3));
      const pts = new THREE.Points(geo, new THREE.PointsMaterial({
        color, size: 0.28, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false,
      }));
      scene.add(pts);
      b = { pts, vels: Array.from({ length: SPARKLE_N }, () => new THREE.Vector3()), life: 0 };
      bursts.push(b);
    }
  }
  b.life = 1.1;
  b.pts.material.color.set(color);
  b.pts.material.opacity = 1;
  b.pts.visible = true;
  const posAttr = b.pts.geometry.attributes.position;
  for (let i = 0; i < SPARKLE_N; i++) {
    posAttr.array.set([pos.x, pos.y + 1, pos.z], i * 3);
    const a = Math.random() * Math.PI * 2, up = 2 + Math.random() * 4;
    b.vels[i].set(Math.cos(a) * (1 + Math.random() * 2), up, Math.sin(a) * (1 + Math.random() * 2));
  }
  posAttr.needsUpdate = true;
}
function updateBursts(dt) {
  for (const b of bursts) {
    if (b.life <= 0) { b.pts.visible = false; continue; }
    b.life -= dt;
    const pos = b.pts.geometry.attributes.position;
    for (let j = 0; j < b.vels.length; j++) {
      b.vels[j].y -= 9 * dt;
      pos.array[j * 3] += b.vels[j].x * dt;
      pos.array[j * 3 + 1] += b.vels[j].y * dt;
      pos.array[j * 3 + 2] += b.vels[j].z * dt;
    }
    pos.needsUpdate = true;
    b.pts.material.opacity = Math.max(0, b.life / 1.1);
    if (b.life <= 0) b.pts.visible = false;
  }
}

const _proj = new THREE.Vector3();
function popAt(pos, text) {
  _proj.copy(pos).project(camera);
  hudView.popScore(text,
    (_proj.x * 0.5 + 0.5) * window.innerWidth,
    (-_proj.y * 0.5 + 0.5) * window.innerHeight);
}

// ---------------- Game State, Mini-Games & Multiplayer ----------------
const state = createGameState();
state.characterVariant = savedVariant;

const miniGames = new MiniGameManager({
  document,
  sfx,
  onReward: ({ kind, points, boostMs, message }) => {
    if (points) {
      state.score += points;
      popAt(girl.position, `+${points}`);
      sparkleBurst(girl.position, 0xffd35c);
    }
    if (boostMs) {
      state.boostUntil = Math.max(state.boostUntil, performance.now() + boostMs);
    }
    if (kind === 'bells') {
      earnStamp('bell', '🎵 女拔校鈴印章GET！');
    } else if (kind === 'ferry') {
      earnStamp('ferry', '⛴️ 維港渡輪印章GET！');
    }
    if (message) toast(message, 4000);
    updateHUD();
  },
  onClose: () => refreshModalState(),
});

let lastMovingFlag = false;
const multiplayer = new MultiplayerSystem({
  scene,
  getLocalSnapshot: () => ({
    name: state.playerName || 'Explorer',
    variant: state.characterVariant || 'classic',
    x: girl.position.x,
    z: girl.position.z,
    ry: girl.rotation.y,
    score: state.score,
    chests: state.chestsOpened,
    moving: lastMovingFlag,
  }),
  onToast: (msg) => toast(msg, 2800),
});

// ---------------- Persistent Settings & Live Quality / Language ----------------
const settings = (() => {
  try {
    return {
      reducedMotion: false, smoothCamera: true, cameraSensitivity: 1,
      invertCamera: false, fixedCamera: false, musicVolume: 1, effectsVolume: 1,
      language: 'bilingual', textSize: 'standard', quality: 'auto', onlineScores: true,
      ...JSON.parse(localStorage.getItem(STORAGE_KEYS.settings) || '{}'),
    };
  } catch {
    return {
      reducedMotion: false, smoothCamera: true, cameraSensitivity: 1,
      invertCamera: false, fixedCamera: false, musicVolume: 1, effectsVolume: 1,
      language: 'bilingual', textSize: 'standard', quality: 'auto', onlineScores: true,
    };
  }
})();

function applyQualityLive(qualityPref) {
  const nextPreset = qualityPref === 'auto'
    ? chooseQualityPreset(renderer, 'auto')
    : (QUALITY_PRESETS[qualityPref] || rendererPreset);
  if (nextPreset !== rendererPreset) configureSceneQuality(nextPreset, scene);
  rendererPreset = nextPreset;
  renderer.shadowMap.enabled = nextPreset.shadows;
  syncPostProcessing(nextPreset);
  syncViewport();
  document.documentElement.dataset.qualityRuntime = nextPreset.name;
}

// Some mobile browsers expose localStorage but reject writes (e.g. quota).
// The current run should remain playable even if preferences won't persist.
function savePreference(key, value) {
  try { localStorage.setItem(key, value); } catch { /* in-memory settings stay active */ }
}

function applySettings() {
  pausedFrameDirty = true;
  document.body.classList.toggle('reduced-motion', settings.reducedMotion);
  $('reduced-motion-setting').checked = settings.reducedMotion;
  $('smooth-camera-setting').checked = settings.smoothCamera;
  $('camera-sensitivity-setting').value = settings.cameraSensitivity;
  $('invert-camera-setting').checked = settings.invertCamera;
  $('fixed-camera-setting').checked = settings.fixedCamera;
  $('music-volume-setting').value = settings.musicVolume;
  $('effects-volume-setting').value = settings.effectsVolume;
  $('language-setting').value = settings.language;
  $('text-size-setting').value = settings.textSize;
  $('quality-setting').value = settings.quality;
  $('online-scores-setting').checked = settings.onlineScores;
  if ($('character-setting')) $('character-setting').value = state.characterVariant;
  document.documentElement.dataset.language = settings.language;
  document.body.dataset.textSize = settings.textSize;
  document.documentElement.dataset.quality = settings.quality;
  setMusicVolume(settings.musicVolume);
  setEffectsVolume(settings.effectsVolume);
  applyLanguageCopy(document, settings.language);
  savePreference(STORAGE_KEYS.settings, JSON.stringify(settings));
}
applyCharacterVariant(savedVariant, false);
applySettings();

const syncRemoteScore = (...args) => settings.onlineScores ? submitScore(...args) : Promise.resolve(null);

// ---------------- First-Session Tutorial ----------------
const tutorialSteps = [
  ['先試吓行路 Move around', '用 WASD 或方向鍵行路，按住右鍵拖動鏡頭。'],
  ['收集街頭寶物 Collect', '小地圖金點係寶箱；行近金幣、金星、禮物或小食會自動收集。'],
  ['探索及互動 Interact', '行近寶箱、同學、天星碼頭或港鐵站，按 E 或直接點擊互動！'],
];
let tutorialStep = -1;
function renderTutorial() {
  if (tutorialStep < 0 || tutorialStep >= tutorialSteps.length) {
    tutorialCard.classList.add('hidden');
    return;
  }
  $('tutorial-progress').textContent = `${tutorialStep + 1} / ${tutorialSteps.length}`;
  $('tutorial-title').textContent = tutorialSteps[tutorialStep][0];
  $('tutorial-text').textContent = tutorialStep === 0 && hudView.isTouch
    ? '拖左下搖桿行路，喺右半邊滑動睇四周。'
    : tutorialSteps[tutorialStep][1];
  tutorialCard.classList.remove('hidden');
}
function beginTutorial() {
  try { if (localStorage.getItem(STORAGE_KEYS.tutorial) === 'done') return; } catch { /* show tutorial */ }
  tutorialStep = 0;
  renderTutorial();
}
function advanceTutorial(expectedStep) {
  if (tutorialStep !== expectedStep) return;
  tutorialStep++;
  if (tutorialStep >= tutorialSteps.length) {
    savePreference(STORAGE_KEYS.tutorial, 'done');
    toast('✅ 教學完成 Tutorial complete! 開始香江尋寶啦！', 3000);
  }
  renderTutorial();
}
$('tutorial-skip').addEventListener('click', () => {
  savePreference(STORAGE_KEYS.tutorial, 'done');
  tutorialStep = -1;
  renderTutorial();
});

// ---------------- Pause, Settings, Keepsakes, Map & Mini-Games ----------------
function setPaused(paused) {
  if (modalOverlayOpen) {
    setKeepsakeOpen('album', false);
    setKeepsakeOpen('stamps', false);
    setKeepsakeOpen('map', false);
    setKeepsakeOpen('mtr', false);
    if (miniGames.isOpen) miniGames.close();
    if (paused) return;
  }
  if (paused && state.phase !== 'play') return;
  if (!paused && state.phase !== 'paused') return;
  state.phase = paused ? 'paused' : 'play';
  if (paused) {
    clearPlayInput();
    pauseSessionClock(state);
    renderMasterySummary();
    pausedFrameDirty = true;
  }
  else resumeSessionClock(state);
  $('settings-screen').classList.toggle('hidden', !paused);
}
function renderMasterySummary() {
  const mastery = loadTopicMastery();
  const topics = [
    ['number-and-operations', '數學 Maths'],
    ['language-and-vocabulary', '英文 English'],
    ['reading-and-language', '中文 Chinese'],
    ['hong-kong-and-world-knowledge', '常識 General'],
  ];
  $('mastery-summary-list').replaceChildren(...topics.map(([key, label]) => {
    const stats = mastery[key] || { correct: 0, attempts: 0 };
    const row = document.createElement('div'); row.className = 'mastery-row';
    const accuracy = stats.attempts ? Math.round(stats.correct / stats.attempts * 100) : 0;
    row.textContent = `${label}: ${stats.attempts ? `${accuracy}% (${stats.correct}/${stats.attempts})` : '未有紀錄 No attempts'}`;
    return row;
  }));
}
function applyCameraPreset(idx, announce = false) {
  const preset = CAM_PRESETS[idx % CAM_PRESETS.length];
  cameraOrbit.modeIdx = idx % CAM_PRESETS.length;
  CAM_OFFSET.set(0, preset.y, preset.z);
  if ($('cam-mode-btn')) $('cam-mode-btn').textContent = preset.label;
  if (announce) toast(preset.desc, 2600);
}

function resetCamera() {
  pausedFrameDirty = true;
  cameraOrbit.yaw = 0;
  cameraOrbit.pitch = 0;
  cameraOrbit.zoom = 1.0;
  cameraOrbit.manualUntil = 0;
  const preset = CAM_PRESETS[cameraOrbit.modeIdx] || CAM_PRESETS[0];
  CAM_OFFSET.set(0, preset.y, preset.z);
  camera.position.copy(girl.position).add(CAM_OFFSET);
  camera.lookAt(girl.position.x, girl.position.y + preset.lookY, girl.position.z);
  toast('🎥 鏡頭已重設 Camera reset');
}

$('cam-mode-btn')?.addEventListener('click', () => {
  applyCameraPreset((cameraOrbit.modeIdx + 1) % CAM_PRESETS.length, true);
  sfx.click();
});
$('cam-left-btn')?.addEventListener('click', () => {
  if (settings.fixedCamera) return;
  cameraOrbit.yaw += Math.PI / 4;
  cameraOrbit.manualUntil = performance.now() + 4500;
  sfx.click();
});
$('cam-right-btn')?.addEventListener('click', () => {
  if (settings.fixedCamera) return;
  cameraOrbit.yaw -= Math.PI / 4;
  cameraOrbit.manualUntil = performance.now() + 4500;
  sfx.click();
});

$('pause-btn').addEventListener('click', () => setPaused(true));
$('resume-btn').addEventListener('click', () => setPaused(false));
$('reduced-motion-setting').addEventListener('change', event => {
  settings.reducedMotion = event.target.checked; applySettings();
});
$('smooth-camera-setting').addEventListener('change', event => {
  settings.smoothCamera = event.target.checked; applySettings();
});
$('camera-sensitivity-setting').addEventListener('input', event => {
  settings.cameraSensitivity = Number(event.target.value); applySettings();
});
$('invert-camera-setting').addEventListener('change', event => {
  settings.invertCamera = event.target.checked; applySettings();
});
$('fixed-camera-setting').addEventListener('change', event => {
  settings.fixedCamera = event.target.checked; resetCamera(); applySettings();
});
$('music-volume-setting').addEventListener('input', event => {
  settings.musicVolume = Number(event.target.value); applySettings();
});
$('effects-volume-setting').addEventListener('input', event => {
  settings.effectsVolume = Number(event.target.value); applySettings();
});
$('character-setting')?.addEventListener('change', event => {
  applyCharacterVariant(event.target.value, true);
});
$('language-setting').addEventListener('change', event => {
  settings.language = event.target.value; applySettings();
});
$('text-size-setting').addEventListener('change', event => {
  settings.textSize = event.target.value; applySettings();
});
$('quality-setting').addEventListener('change', event => {
  settings.quality = event.target.value;
  applySettings();
  applyQualityLive(settings.quality);
  toast(`✨ 畫質已即時更新 (${settings.quality.toUpperCase()})`);
});
$('online-scores-setting').addEventListener('change', event => {
  settings.onlineScores = event.target.checked; applySettings();
  toast(settings.onlineScores ? '🌍 網上排行榜已開啟' : '🔒 分數只會儲存在這部裝置');
});
$('camera-reset-btn').addEventListener('click', resetCamera);

$('album-btn').addEventListener('click', () => { if (state.phase === 'play') setKeepsakeOpen('album', true); });
$('stamp-btn').addEventListener('click', () => { if (state.phase === 'play') setKeepsakeOpen('stamps', true); });
$('map-open-btn')?.addEventListener('click', () => { if (state.phase === 'play') setKeepsakeOpen('map', true); });
$('minimap-btn')?.addEventListener('click', () => { if (state.phase === 'play') setKeepsakeOpen('map', true); });
$('minigame-open-btn')?.addEventListener('click', () => {
  if (state.phase === 'play') {
    setKeepsakeOpen('album', false);
    setKeepsakeOpen('stamps', false);
    setKeepsakeOpen('map', false);
    miniGames.open('menu');
    refreshModalState();
  }
});
$('album-close-btn').addEventListener('click', () => setKeepsakeOpen('album', false));
$('stamp-close-btn').addEventListener('click', () => setKeepsakeOpen('stamps', false));
$('map-close-btn')?.addEventListener('click', () => setKeepsakeOpen('map', false));
$('mtr-close-btn')?.addEventListener('click', () => setKeepsakeOpen('mtr', false));
$('map-ferry-btn')?.addEventListener('click', () => {
  setKeepsakeOpen('map', false);
  // Board from Kowloon to Central (0) if currently on Kowloon, or return from Central to TST (1)
  rideStarFerry(girl.position.z < 173 ? 0 : 1, { viaMap: true });
});

// Full HK Map waypoint pinning & District Shuttles
$('full-map-canvas')?.addEventListener('click', (e) => {
  const cvs = $('full-map-canvas');
  const rect = cvs.getBoundingClientRect();
  const px = (e.clientX - rect.left) / rect.width * cvs.width;
  const py = (e.clientY - rect.top) / rect.height * cvs.height;
  const pt = hudView.worldFromMap(px, py, cvs.width, cvs.height);
  state.waypoint = { x: Math.round(pt.x), z: Math.round(pt.z), hint: '📍 自訂地圖標記 Custom Pin' };
  sfx.click();
  toast('📍 已在地圖設定導航標記！跟住金色光點前進！');
});
const SHUTTLE_SPOTS = {
  mk:      { x: -8,  z: -196, label: '🛍️ 旺角朗豪坊及女人街 Mong Kok' },
  ymt:     { x: -52, z: -126, label: '🏮 舊油麻地警署及果欄 Yau Ma Tei' },
  dgjs:    { x: 34,  z: -73.0, label: '🏫 佐敦道一號拔萃女小學 DGJS' },
  tst:     { x: -66, z: 106,  label: '🕰️ 尖沙咀海濱鐘樓 TST Waterfront' },
  central: { x: -24, z: 235,  label: '🎡 中環海濱及摩天輪 Central Harbourfront' },
};
document.querySelectorAll('[data-shuttle]').forEach(btn => {
  btn.addEventListener('click', () => {
    const dest = SHUTTLE_SPOTS[btn.dataset.shuttle];
    if (!dest) return;
    sfx.whoosh();
    setKeepsakeOpen('map', false);
    girl.position.set(dest.x, 0, dest.z);
    if (btn.dataset.shuttle === 'dgjs') {
      girl.rotation.y = targetYaw = 0;
      if (!settings.fixedCamera) cameraOrbit.yaw = 0;
    }
    camera.position.copy(girl.position).add(CAM_OFFSET);
    toast(`🧭 已直達：${dest.label}！`, 3000);
  });
});

// Multiplayer Emote buttons
document.querySelectorAll('[data-emote]').forEach(btn => {
  btn.addEventListener('click', () => {
    const emoji = btn.getAttribute('data-emote');
    multiplayer.sendEmote(emoji);
    sfx.click();
    popAt(girl.position, emoji);
  });
});

// ---------------- World Interaction Dispatch ----------------
function doInteract() {
  notePlayerActivity();
  if (state.nearChest) interactions.activateByRef('chest', state.nearChest);
  else if (state.nearBell && world.dgjsBellStand) interactions.activateByRef('bell', world.dgjsBellStand);
  else if (state.nearFerry != null) interactions.activateByRef('ferry', state.nearFerry);
  else if (state.nearNpc) interactions.activateByRef('npc', state.nearNpc);
  else if (state.nearDog && !dogFollowing) interactions.activateByRef('dog', dog);
  else if (state.nearCat) interactions.activateByRef('cat', luckyCat);
  else if (state.nearMtr != null) interactions.activateByRef('mtr', state.nearMtr);
}

// ---------------- Input & Keyboard Quiz / Map Shortcuts ----------------
const input = new InputController({
  onAction: action => {
    if (action === INPUT_ACTIONS.pause && modalOverlayOpen) {
      setKeepsakeOpen('album', false);
      setKeepsakeOpen('stamps', false);
      setKeepsakeOpen('map', false);
      setKeepsakeOpen('mtr', false);
      if (miniGames.isOpen) miniGames.close();
      return;
    }
    if (action === INPUT_ACTIONS.interact) doInteract();
    else if (action === INPUT_ACTIONS.pause) setPaused(state.phase === 'play');
    else if (action === INPUT_ACTIONS.cameraReset) resetCamera();
  },
  canAction: action => action === INPUT_ACTIONS.pause
    ? state.phase === 'play' || state.phase === 'paused' || modalOverlayOpen
    : state.phase === 'play' && !modalOverlayOpen,
});

window.addEventListener('keydown', e => {
  if (!isGameShortcut(e) || e.repeat) return;
  if (e.code === 'KeyM' && state.phase === 'play') {
    const mapHidden = $('map-screen').classList.contains('hidden');
    if (mapHidden && modalOverlayOpen) return;
    e.preventDefault();
    setKeepsakeOpen('map', mapHidden);
    return;
  }
  if (state.phase === 'quiz') {
    const mapDigits = {
      Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3,
      Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3,
    };
    const idx = mapDigits[e.code];
    if (idx != null) {
      const btn = $('quiz-answers')?.children?.[idx];
      if (btn && !btn.disabled) {
        e.preventDefault();
        btn.click();
      }
    }
  }
});

// ---------------- Raycast Direct Mouse / Touch Interactions ----------------
const interactions = new InteractionSystem({
  canvas, camera, player: girl,
  isEnabled: () => state.phase === 'play' && !modalOverlayOpen,
  onTooFar: (_entry, distance) => toast(`行近一點再互動 · Move closer (${Math.ceil(distance)}m)`, 2200),
});
chests.forEach(ch => interactions.register(ch, 'chest', ch, {
  distance: GAME_CONFIG.interactionDistance.chest,
  isCompleted: () => ch.userData.opened || ch.userData.active === false,
  activate: () => openChest(ch),
}));
npcs.forEach(npc => interactions.register(npc.model, 'npc', npc, {
  distance: GAME_CONFIG.interactionDistance.npc,
  activate: () => talkToNpc(npc),
}));
interactions.register(dog, 'dog', dog, {
  distance: GAME_CONFIG.interactionDistance.dog,
  isCompleted: () => dogFollowing,
  activate: adoptDog,
});
interactions.register(luckyCat, 'cat', luckyCat, {
  distance: GAME_CONFIG.interactionDistance.cat,
  isCompleted: () => catRubbed,
  activate: rubLuckyCat,
});
MTR_STATIONS.forEach((station, i) => {
  const hitArea = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, 6.2, 5.8),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  hitArea.position.set(station.x, 3.0, station.z);
  scene.add(hitArea);
  interactions.register(hitArea, 'mtr', i, {
    distance: GAME_CONFIG.interactionDistance.mtr,
    activate: () => { state.nearMtr = i; rideMtr(); },
  });
});
FERRY_PIERS.forEach((pier, i) => {
  const hitArea = new THREE.Mesh(
    new THREE.BoxGeometry(7.5, 5.5, 6.5),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  hitArea.position.set(pier.x, 2.5, pier.z);
  scene.add(hitArea);
  interactions.register(hitArea, 'ferry', i, {
    distance: GAME_CONFIG.interactionDistance.ferry,
    activate: () => { state.nearFerry = i; rideStarFerry(i); },
  });
});
if (world.dgjsBellStand) {
  const bellHitArea = new THREE.Mesh(
    new THREE.BoxGeometry(5.8, 5.4, 5.4),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
  bellHitArea.position.set(world.dgjsBellStand.position.x, 2.5, world.dgjsBellStand.position.z);
  scene.add(bellHitArea);
  interactions.register(bellHitArea, 'bell', world.dgjsBellStand, {
    distance: GAME_CONFIG.interactionDistance.bell,
    activate: () => {
      miniGames.open('bells');
      refreshModalState();
    },
  });
}

const hoverRing = new THREE.Mesh(
  new THREE.RingGeometry(.72, .9, 28),
  new THREE.MeshBasicMaterial({
    color: 0xffee96, transparent: true, opacity: .9, side: THREE.DoubleSide, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }));
hoverRing.rotation.x = -Math.PI / 2;
hoverRing.position.y = .19;
hoverRing.visible = false;
scene.add(hoverRing);

function pointerTarget(clientX, clientY) {
  return interactions.pick(clientX, clientY);
}
function activatePointerTarget(target) {
  notePlayerActivity();
  return interactions.activate(target).status !== 'disabled';
}

const activeTouches = new Map();
let lastPinchDist = 0;
let canvasPress = null;
let orbitPointer = null;

function playfieldAvailable() { return state.phase === 'play' && !modalOverlayOpen; }
function clearPlayInput() {
  lastMovingFlag = false;
  input.clear();
  const captured = new Set([...activeTouches.keys(), orbitPointer, canvasPress?.id]);
  activeTouches.clear();
  lastPinchDist = 0;
  orbitPointer = null;
  canvasPress = null;
  cameraOrbit.dragging = false;
  for (const id of captured) {
    if (id != null && canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
  }
  canvas.classList.remove('can-interact');
  hoverRing.visible = false;
}

// On a hybrid desktop, switch the on-screen controls only after actual use.
if (!isTouch) {
  window.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch' && e.pointerType !== 'mouse') return;
    const touch = e.pointerType === 'touch';
    if (hudView.isTouch === touch) return;
    hudView.isTouch = touch;
    document.body.classList.toggle('touch-device', touch);
    actionBtn.classList.toggle('hidden', !touch || interactPrompt.classList.contains('hidden'));
    if (!touch) input.resetJoystick();
    if (state.phase === 'play' && tutorialStep === 0) renderTutorial();
  }, { capture: true });
}
window.addEventListener('blur', clearPlayInput);
document.addEventListener('visibilitychange', () => { if (document.hidden) clearPlayInput(); });
canvas.addEventListener('contextmenu', event => event.preventDefault());
canvas.addEventListener('wheel', event => {
  if (!playfieldAvailable() || settings.fixedCamera || event.ctrlKey) return;
  event.preventDefault();
  cameraOrbit.zoom = THREE.MathUtils.clamp(cameraOrbit.zoom + Math.sign(event.deltaY) * 0.08, 0.72, 1.55);
}, { passive: false });
canvas.addEventListener('pointerdown', e => {
  if (!playfieldAvailable()) return;
  if (e.button === 2 && !settings.fixedCamera && orbitPointer === null && activeTouches.size === 0) {
    orbitPointer = e.pointerId;
    cameraOrbit.dragging = true;
    cameraOrbit.x = e.clientX; cameraOrbit.y = e.clientY;
    canvasPress = null;
    canvas.setPointerCapture(e.pointerId);
    return;
  }
  if (e.button !== 0 || orbitPointer !== null) return;
  if (e.pointerType === 'touch') {
    activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    canvas.setPointerCapture(e.pointerId);
    if (activeTouches.size > 1) {
      // A pinch never becomes a tap as individual fingers are lifted.
      const [a, b] = activeTouches.values();
      lastPinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      canvasPress = null;
      return;
    }
  } else if (activeTouches.size || canvasPress) return;
  canvasPress = { x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, id: e.pointerId, touchDragged: false };
});

function finishCanvasPointer(e) {
  const wasTouch = activeTouches.delete(e.pointerId);
  if (wasTouch) lastPinchDist = 0;
  if (e.pointerId === orbitPointer) {
    cameraOrbit.dragging = false;
    orbitPointer = null;
  }
  if (e.pointerId !== canvasPress?.id) return;
  const press = canvasPress;
  canvasPress = null;
  if (e.type !== 'pointerup' || !playfieldAvailable() ||
      press.touchDragged || Math.hypot(e.clientX - press.x, e.clientY - press.y) > 12) return;
  activatePointerTarget(pointerTarget(e.clientX, e.clientY));
}
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, finishCanvasPointer);

function orbitFromPointer(dx, dy, scale) {
  scale *= settings.cameraSensitivity;
  cameraOrbit.yaw -= dx * scale;
  cameraOrbit.pitch = THREE.MathUtils.clamp(
    cameraOrbit.pitch + dy * scale * (settings.invertCamera ? -1 : 1), -0.45, 0.65);
  cameraOrbit.manualUntil = performance.now() + 4500;
}
canvas.addEventListener('pointermove', e => {
  if (!playfieldAvailable()) return;
  if (e.pointerType === 'touch' && activeTouches.has(e.pointerId)) {
    activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activeTouches.size >= 2) {
      if (!settings.fixedCamera) {
        const [a, b] = activeTouches.values();
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (lastPinchDist > 10) {
          cameraOrbit.zoom = THREE.MathUtils.clamp(cameraOrbit.zoom * (lastPinchDist / Math.max(10, dist)), 0.72, 1.55);
        }
        lastPinchDist = dist;
      }
      return;
    }
  }
  if (e.pointerId === orbitPointer && !settings.fixedCamera) {
    orbitFromPointer(e.clientX - cameraOrbit.x, e.clientY - cameraOrbit.y, .004);
    cameraOrbit.x = e.clientX; cameraOrbit.y = e.clientY;
    return;
  }
  if (e.pointerType === 'touch' && e.pointerId === canvasPress?.id && !settings.fixedCamera) {
    if (canvasPress.touchDragged || Math.hypot(e.clientX - canvasPress.x, e.clientY - canvasPress.y) > 12) {
      canvasPress.touchDragged = true;
      orbitFromPointer(e.clientX - canvasPress.lastX, e.clientY - canvasPress.lastY, .0045);
      canvasPress.lastX = e.clientX;
      canvasPress.lastY = e.clientY;
    }
    return;
  }
  if (e.pointerType !== 'mouse') return;
  const target = pointerTarget(e.clientX, e.clientY);
  canvas.classList.toggle('can-interact', !!target);
  hoverRing.visible = !!target;
  if (target) hoverRing.position.set(target.root.position.x, .19, target.root.position.z);
});
canvas.addEventListener('pointerleave', e => {
  if (e.pointerType === 'mouse' && e.pointerId === canvasPress?.id) canvasPress = null;
  canvas.classList.remove('can-interact');
  hoverRing.visible = false;
});
interactPrompt.addEventListener('click', () => { if (playfieldAvailable()) doInteract(); });

function rubLuckyCat() {
  if (catRubbed) {
    toast('🐱 招財貓已經送咗好運俾你今次喇～');
    return;
  }
  catRubbed = true;
  advanceTutorial(2);
  const bonus = [28, 38, 58, 88][Math.floor(Math.random() * 4)];
  state.score += bonus;
  state.catWaveFast = performance.now() + 3000;
  sfx.coin();
  sparkleBurst(luckyCat.position.clone().add(new THREE.Vector3(0, 1.6, 0)), 0xffd24a);
  toast(`🐱✨ 招財貓送你好運！(+${bonus} 分)`, 4000);
  setPrompt(null);
  state.nearCat = false;
  updateHUD();
}

function adoptDog() {
  dogFollowing = true;
  advanceTutorial(2);
  state.score += 30;
  sfx.bark();
  sparkleBurst(dog.position, 0xc89058);
  toast('🐶 小狗好鍾意你！佢會跟住你一齊尋寶！(+30 分)', 4000);
  earnStamp('friend', '🎫 新朋友印章！帶佢去九龍公園湖邊行吓～');
  setPrompt(null);
  state.nearDog = false;
  updateHUD();
}

const joyZone = $('joystick-zone'), joyBase = $('joystick-base'), joyKnob = $('joystick-knob');
input.bindJoystick({
  zone: joyZone,
  base: joyBase,
  knob: joyKnob,
  onTap: (x, y) => activatePointerTarget(pointerTarget(x, y)),
});
actionBtn.addEventListener('click', () => {
  if (playfieldAvailable()) doInteract();
});

// ---------------- Movement & Spatial Collision ----------------
const PLAYER_R = GAME_CONFIG.playerRadius, SPEED = GAME_CONFIG.playerSpeed;
function tryMove(pos, dx, dz) {
  for (const [mx, mz] of [[dx, 0], [0, dz]]) {
    const nx = pos.x + mx, nz = pos.z + mz;
    let blocked = nx < MAP.minX || nx > MAP.maxX || nz < MAP.minZ || nz > MAP.maxZ;
    if (!blocked) {
      for (const c of colliderIndex.queryPoint(nx, nz, PLAYER_R)) {
        if (nx > c.minX - PLAYER_R && nx < c.maxX + PLAYER_R &&
            nz > c.minZ - PLAYER_R && nz < c.maxZ + PLAYER_R) { blocked = true; break; }
      }
    }
    if (!blocked) { pos.x = nx; pos.z = nz; }
  }
}

// ---------------- HUD / Objective Trail / Hints ----------------
const chestGoal = () => state.chestGoal;
const updateHUD = () => hudView.update(state, chestGoal());
const toast = (message, duration = 2400) => hudView.toast(message, duration);
const setPrompt = html => hudView.setPrompt(html);

function nearestUnopenedChestHint() {
  let best = null, bestD = Infinity;
  for (const ch of chests) {
    if (ch.userData.opened || ch.userData.active === false) continue;
    const d = Math.hypot(ch.position.x - girl.position.x, ch.position.z - girl.position.z);
    if (d < bestD) { bestD = d; best = ch; }
  }
  return best ? best.userData.hint : null;
}

function updateObjectiveGuide() {
  if (state.phase !== 'play') {
    hudView.hideObjective();
    trailCrumbs.forEach(c => { c.visible = false; });
    return;
  }

  // Clear custom waypoint once player arrives within 6m
  if (state.waypoint && Math.hypot(state.waypoint.x - girl.position.x, state.waypoint.z - girl.position.z) < 6) {
    state.waypoint = null;
  }

  let targetX = null, targetZ = null, targetHint = null, bestChest = null, distance = Infinity;
  if (state.waypoint) {
    targetX = state.waypoint.x;
    targetZ = state.waypoint.z;
    targetHint = state.waypoint.hint;
    distance = Math.hypot(targetX - girl.position.x, targetZ - girl.position.z);
  } else {
    for (const chest of chests) {
      if (chest.userData.opened || chest.userData.active === false) continue;
      const d = Math.hypot(chest.position.x - girl.position.x, chest.position.z - girl.position.z);
      if (d < distance) { bestChest = chest; distance = d; }
    }
    if (bestChest) {
      targetX = bestChest.position.x;
      targetZ = bestChest.position.z;
      targetHint = bestChest.userData.hint;
    }
  }

  if (targetX == null) {
    hudView.hideObjective();
    trailCrumbs.forEach(c => { c.visible = false; });
    return;
  }
  for (const chest of chests) {
    if (!chest.userData.beacon?.material) continue;
    chest.userData.beacon.material.opacity = chest === bestChest ? 0.12 : 0.057;
  }
  for (let i = 0; i < trailCrumbs.length; i++) {
    const t = (i + 1) / (trailCrumbs.length + 1);
    trailCrumbs[i].visible = true;
    trailCrumbs[i].position.set(
      girl.position.x + (targetX - girl.position.x) * t,
      0.35 + Math.sin(performance.now() / 220 + i) * 0.08,
      girl.position.z + (targetZ - girl.position.z) * t);
    trailCrumbs[i].material.opacity = 0.35 + t * 0.5;
  }
  const dx = targetX - girl.position.x, dz = targetZ - girl.position.z;
  const inactive = performance.now() - lastPlayerActivity > 30000;
  camera.getWorldDirection(screenForward);
  const angle = bearingInView(dx, dz, screenForward.x, screenForward.z);
  hudView.showObjective({ hint: targetHint, distance, angle, inactive });
  if (inactive && !inactivityHintShown) {
    inactivityHintShown = true;
    toast('💡 需要幫忙？按右邊燈泡睇最近寶箱提示！', 4000);
  }
}
hudView.bindHint(() => {
  const hint = nearestUnopenedChestHint();
  if (hint) toast(`💡 最近嘅寶箱：${hint}`, 4000);
});

function talkToNpc(npc) {
  advanceTutorial(2);
  sfx.click();
  // Grant brief traffic safety shield whenever chatting with a classmate!
  state.hitInvulnUntil = Math.max(state.hitInvulnUntil, performance.now() + 4000);
  let msg = `💬 ${npc.fact}`;
  const hint = nearestUnopenedChestHint();
  if (hint) msg += ` 💡最近寶箱：${hint}`;
  if (!npc.talked) {
    npc.talked = true;
    state.score += 20;
    msg += '（+20 分）';
    sparkleBurst(npc.model.position, 0x9be89b);
    updateHUD();
  }
  toast(msg, 5200);
  if (npc.opensGame) {
    miniGames.open(npc.opensGame);
    refreshModalState();
  }
}

// ---------------- Quiz System ----------------
const quiz = new QuizSystem();
function quizTime() { return DIFFICULTIES[state.difficulty].time; }
function quizMult() { return DIFFICULTIES[state.difficulty].mult; }

let questionAdvanceTimer = null;
function cancelQuestionAdvance() {
  clearTimeout(questionAdvanceTimer);
  questionAdvanceTimer = null;
}

function openChest(chest) {
  cancelQuestionAdvance();
  clearPlayInput();
  advanceTutorial(2);
  state.phase = 'quiz';
  state.nearChest = null;
  state.nearNpc = null;
  setPrompt(null);
  sfx.chestFound();
  sparkleBurst(chest.position);

  quiz.start(chest, state.difficulty, GAME_CONFIG.totalQuestionsPerChest,
    state.sessionMode === 'practice' ? { categories: ['math', 'english', 'chinese'] } : {});
  showQuestion();
}

function showQuestion() {
  const q = quiz.current;
  const cat = CATEGORIES[q.cat];
  quizView.showQuestion({
    item: q, index: quiz.index, total: GAME_CONFIG.totalQuestionsPerChest, category: cat,
    onAnswer: answer,
  });

  const T = state.sessionTimed ? quizTime() : null;
  if (!T) { quizView.setTimer(1); return; }
  quiz.beginTimer(T, {
    onTick: ({ ratio, secondsLeft, previousSecond }) => {
      quizView.setTimer(ratio);
      if (secondsLeft <= 4 && secondsLeft < previousSecond) sfx.tick();
    },
    onTimeout: () => answer(-1, null),
  });
}

function answer(choice, btn) {
  if (state.phase !== 'quiz' || questionAdvanceTimer != null) return;
  if (sessionHasExpired(state)) return showVictory({ timedOut: true });
  quiz.stopTimer();
  const q = quiz.current;
  quizView.lockAnswers(q.c, choice === q.c ? null : btn);
  const timeLeft = Math.max(0, (quiz.deadline - performance.now()) / 1000);

  if (choice === q.c) {
    recordQuestionResult(q, true);
    const scored = scoreCorrectAnswer({
      timeLeft, multiplier: quizMult(), previousStreak: state.streak,
    });
    const pts = scored.points;
    state.streak = scored.streak;
    let streakText = '';
    if (scored.streakBonus) {
      streakText = ` 🔥連續答對 ${state.streak} 題 +${scored.streakBonus}!`;
    }
    quiz.correct++;
    quiz.earned += pts;
    state.score += pts;
    quizView.showFeedback(`✅ 答對了！+${pts} 分${streakText}`, 'good');
    sfx.correct();
  } else if (choice === -1) {
    recordQuestionResult(q, false);
    state.streak = scoreMissedAnswer('timeout').streak;
    quizView.showFeedback(`⏰ 時間到！正確答案係「${q.a[q.c]}」`, 'bad');
    sfx.timeout();
  } else {
    recordQuestionResult(q, false);
    state.streak = scoreMissedAnswer('incorrect').streak;
    quizView.showFeedback(`❌ 答錯了！正確答案係「${q.a[q.c]}」`, 'bad');
    sfx.wrong();
  }
  updateHUD();

  // Quick Hunt may expire during feedback, including while rAF is suspended.
  questionAdvanceTimer = setTimeout(() => {
    questionAdvanceTimer = null;
    if (state.phase !== 'quiz') return;
    if (sessionHasExpired(state)) return showVictory({ timedOut: true });
    if (quiz.advance()) showQuestion();
    else finishChestQuiz();
  }, 1300);
}

function finishChestQuiz() {
  quizView.hideQuestion();

  let perfectBonus = 0;
  if (quiz.correct === 3) {
    perfectBonus = perfectChestBonus(quizMult());
    state.score += perfectBonus;
    sfx.firework();
    const base = quiz.chest.position;
    for (let i = 0; i < 5; i++) {
      setTimeout(() => {
        const p = new THREE.Vector3(
          base.x + (Math.random() - 0.5) * 16,
          14 + Math.random() * 10,
          base.z + (Math.random() - 0.5) * 16);
        sparkleBurst(p, [0xff8fb6, 0xffd35c, 0x7db8ff, 0x7dffb2, 0xc792ff][i]);
      }, 400 + i * 280);
    }
  }

  const chest = quiz.chest;
  const isFirstChest = state.chestsOpened === 0;
  chest.userData.opened = true;
  chest.userData.opening = 0;
  chest.userData.beacon.visible = false;
  if (chest.userData.glow.isPointLight) {
    chest.userData.glow.intensity = 2;
    chest.userData.glow.color.set(0x6688ff);
  }
  const mission = completeChest(state, chestGoal());
  sparkleBurst(chest.position, 0xff8fb6);
  let firstBonus = 0;
  if (isFirstChest) {
    firstBonus = 25;
    state.score += firstBonus;
    earnStamp('first');
    startFirstChestWow(chest);
  }

  state.phase = 'result';
  chestResult.querySelector('.result-card')?.classList.toggle('first-treasure', isFirstChest);
  const resultHtml = `📍 ${chest.userData.hint}<br>答對 ${quiz.correct} / 3 題 · 得到 <b>${quiz.earned}</b> 分` +
    (perfectBonus ? `<br>🌟 全對獎勵 Perfect Bonus +${perfectBonus}!` : '') +
    (isFirstChest ? `<br>🎁 第一個寶藏獎勵 First treasure +${firstBonus}!` : '') +
    `<br>剩餘寶箱 Chests left: <b>${mission.remaining}</b>`;
  quizView.showResult({
    emoji: isFirstChest ? '🏆' : quiz.correct === 3 ? '🌟' : quiz.correct >= 1 ? '🎉' : '😅',
    title: isFirstChest
      ? '第一個寶藏！First Treasure!'
      : quiz.correct === 3 ? '完美！Perfect!' : quiz.correct >= 1 ? '寶箱打開了！Chest Opened!' : '繼續努力 Keep Going!',
    html: resultHtml,
  });
  updateHUD();
}

let autosaveNotified = false;
function autoSaveProgress() {
  if (!state.playerName) return;
  const elapsed = elapsedSessionSeconds(state);
  const diff = DIFFICULTIES[state.difficulty];
  const displayName = `${diff.emoji} ${state.playerName}`;
  saveScore(displayName, state.score, elapsed);
  syncRemoteScore(displayName, state.score, elapsed, state.difficulty).then((remote) => {
    if (remote && !autosaveNotified) {
      autosaveNotified = true;
      toast('💾 分數會自動儲存到 🌍 全球排行榜！');
    }
  });
}

$('chest-continue-btn').addEventListener('click', () => {
  if (state.phase !== 'result') return;
  if (sessionHasExpired(state)) return showVictory({ timedOut: true });
  sfx.click();
  quizView.hideResult();
  autoSaveProgress();
  if (chestGoal() > 0 && missionStatus(state, chestGoal()).complete) showVictory();
  else {
    state.phase = 'play';
    toast(`🎁 還有 ${chestGoal() - state.chestsOpened} 個寶箱！跟住小地圖金點走！`);
  }
});

// ---------------- Victory & Zero-Leak Soft Replay ----------------
function showVictory({ timedOut = false } = {}) {
  if (state.phase === 'victory') return;
  cancelQuestionAdvance();
  clearPlayInput();
  state.phase = 'victory';
  if (mtrBusy) setKeepsakeOpen('mtr', false);
  state.sessionDeadline = 0;
  quiz.stopTimer();
  quizView.hideQuestion();
  quizView.hideResult();
  sfx.victory();
  const elapsed = elapsedSessionSeconds(state);
  const mins = Math.floor(elapsed / 60), secs = elapsed % 60;

  const targetSec = state.sessionDurationSeconds || (state.chestGoal > 16 ? 1300 : 900);
  const timeBonus = timedOut ? 0 : Math.max(0, targetSec - elapsed);
  state.score += timeBonus;

  const diff = DIFFICULTIES[state.difficulty];
  const displayName = `${diff.emoji} ${state.playerName}`;
  const localBoard = saveScore(displayName, state.score, elapsed);
  renderBoard($('victory-lb-list'), localBoard, displayName);
  syncRemoteScore(displayName, state.score, elapsed, state.difficulty).then((remote) => {
    if (remote) {
      renderBoard($('victory-lb-list'), remote, displayName);
      toast('🌍 分數已自動上載到全球排行榜！');
    }
  });

  $('victory-title').textContent = timedOut
    ? '時間到！Quick Hunt Finished!'
    : '尋寶完成！Treasure Hunt Complete!';
  const totalStamps = STAMP_DEFS.filter(d => state.stamps[d.id]).length;
  $('victory-stats').innerHTML =
    `${state.playerName} 同學，${timedOut ? '時間到，今次完成咗 ' + state.chestsOpened + ' 個寶箱！' : '做得好！'} (${diff.label})<br>` +
    `總分 Total Score: <b>${state.score}</b><br>` +
    `時間 Time: ${mins}:${String(secs).padStart(2, '0')} ` +
    (timeBonus ? `(速度獎勵 +${timeBonus})` : '') +
    `<br>金幣 💰 ${state.coinsCollected} · 金星 ⭐ ${state.starsCollected}` +
    `<br>🎫 印章 Stamps: ${totalStamps}/${STAMP_DEFS.length}` +
    ` · 📷 相片 Photos: ${album.length}`;
  victoryScreen.classList.remove('hidden');
}

function resetRunToStart() {
  cancelQuestionAdvance();
  multiplayer.leaveRoom();
  hudView.updateMultiplayerHud(multiplayer);
  setPrompt(null);
  autosaveNotified = false;
  dragonLuckAt = 0;
  nextPacketRain = 0;
  for (const { m } of redPackets) { scene.remove(m); disposeObject3D(m); }
  redPackets.length = 0;
  tutorialStep = -1;
  renderTutorial();
  if (mtrBusy || !$('mtr-screen').classList.contains('hidden')) setKeepsakeOpen('mtr', false);
  quiz.reset();
  quizView.hideQuestion();
  quizView.hideResult();
  victoryScreen.classList.add('hidden');
  hud.classList.add('hidden');
  startScreen.classList.remove('hidden');

  Object.assign(state, createGameState(), {
    characterVariant: state.characterVariant,
    difficulty: state.difficulty,
    sessionMode: state.sessionMode,
    timeMode: state.timeMode,
    morning: state.morning,
  });

  girl.position.set(0, 0, -15);
  girl.rotation.y = targetYaw = 0;
  dogFollowing = false;
  dog.position.set(-11, 0, -20);
  dog.rotation.y = 0.8;
  catRubbed = false;
  bauhiniaFound = false;
  bauhinia.visible = true;
  photoTaken.clear();
  PHOTO_SPOTS.forEach(ps => { if (ps.ring) ps.ring.visible = true; });
  album.length = 0;
  $('album-thumbs')?.replaceChildren();
  hudView.renderAlbum(album);

  chests.forEach(ch => {
    ch.userData.opened = false;
    ch.userData.opening = null;
    ch.userData.lid.rotation.x = 0;
    ch.userData.beacon.visible = true;
    ch.visible = true;
    if (ch.userData.glow?.isPointLight) {
      ch.userData.glow.intensity = 8;
      ch.userData.glow.color.set(0xffc83c);
    }
  });
  coins.forEach((c, idx) => {
    c.userData.taken = false;
    c.userData._hiddenSynced = false;
    c.visible = true;
    c.position.set(c.userData.baseX, 1, c.userData.baseZ);
    if (coinInstMesh) {
      _coinDummy.position.copy(c.position);
      _coinDummy.rotation.copy(c.rotation);
      _coinDummy.updateMatrix();
      coinInstMesh.setMatrixAt(idx, _coinDummy.matrix);
    }
  });
  if (coinInstMesh) coinInstMesh.instanceMatrix.needsUpdate = true;
  stars.forEach((s, idx) => {
    s.userData.taken = false;
    s.userData._hiddenSynced = false;
    s.visible = true;
    s.position.set(s.userData.baseX, 1.4, s.userData.baseZ);
    _coinDummy.position.copy(s.position);
    _coinDummy.rotation.set(0, 0, 0);
    _coinDummy.updateMatrix();
    starInstMesh.setMatrixAt(idx, _coinDummy.matrix);
  });
  starInstMesh.instanceMatrix.needsUpdate = true;
  gifts.forEach((g, idx) => {
    g.userData.taken = false;
    g.userData._hiddenSynced = false;
    g.visible = true;
    g.position.set(g.userData.baseX, 1.3, g.userData.baseZ);
    _coinDummy.position.copy(g.position);
    _coinDummy.rotation.set(0, 0, 0);
    _coinDummy.updateMatrix();
    giftBoxInst.setMatrixAt(idx, _coinDummy.matrix);
    giftRibInst.setMatrixAt(idx, _coinDummy.matrix);
  });
  giftBoxInst.instanceMatrix.needsUpdate = true;
  giftRibInst.instanceMatrix.needsUpdate = true;
  foodStalls.forEach(f => {
    f.eaten = false;
    f.foodMesh.visible = true;
  });
  npcs.forEach(n => { n.talked = false; });
  landmarkSeen.forEach(l => { l.seen = false; });

  cameraOrbit.yaw = 0;
  cameraOrbit.pitch = 0;
  cameraOrbit.zoom = 1.0;
  cameraOrbit.manualUntil = 0;
  camera.position.copy(girl.position).add(CAM_OFFSET);
  camera.lookAt(girl.position.x, girl.position.y + CAM_PRESETS[cameraOrbit.modeIdx].lookY, girl.position.z);
  renderBoard($('start-lb-list'), loadBoard());
}

$('replay-btn').addEventListener('click', resetRunToStart);

// ---------------- Start Screen Flow ----------------
renderBoard($('start-lb-list'), loadBoard());
if (settings.onlineScores) {
  fetchRemoteBoard().then((remote) => {
    if (remote && remote.length) renderBoard($('start-lb-list'), remote);
  });
}
nameInput.addEventListener('input', () => {
  startBtn.disabled = normalizePlayerName(nameInput.value).length === 0;
});
nameInput.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !startBtn.disabled) startBtn.click();
  e.stopPropagation();
});

document.querySelectorAll('#character-row .char-card').forEach(btn => {
  btn.addEventListener('click', () => {
    applyCharacterVariant(btn.dataset.char, false);
    sfx.click();
  });
});

document.querySelectorAll('#difficulty-row .diff-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#difficulty-row .diff-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    state.difficulty = btn.dataset.diff;
    sfx.click();
  });
});

const TIME_ORDER = ['morning', 'sunset', 'night'];
const TIME_LABELS = { morning: '🌅 早晨', sunset: '🌇 黃昏', night: '🌃 夜晚' };
function applyTimeMode(mode) {
  const resolved = TIME_ORDER.includes(mode) ? mode : 'morning';
  state.timeMode = resolved;
  state.morning = resolved === 'morning';
  world.setTimeOfDay(resolved);
  $('time-btn').textContent = TIME_LABELS[resolved];
  document.querySelectorAll('#time-row .time-btn').forEach(b => {
    b.classList.toggle('selected', b.dataset.time === resolved);
  });
}

document.querySelectorAll('#time-row .time-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    applyTimeMode(btn.dataset.time);
    sfx.click();
  });
});

document.querySelectorAll('#session-row .diff-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#session-row .diff-btn').forEach(b => b.classList.remove('selected'));
    btn.classList.add('selected');
    state.sessionMode = btn.dataset.session;
    sfx.click();
  });
});

$('time-btn').addEventListener('click', () => {
  // Preserve the first tap from morning to night, then visit sunset too.
  const next = TIME_ORDER[(TIME_ORDER.indexOf(state.timeMode) + TIME_ORDER.length - 1) % TIME_ORDER.length];
  applyTimeMode(next);
  sfx.click();
});
applyTimeMode('morning');

$('mute-btn').addEventListener('click', () => {
  const muted = toggleBgm();
  $('mute-btn').textContent = muted ? '🔇 音樂' : '🔊 音樂';
});

startBtn.addEventListener('click', () => {
  state.playerName = normalizePlayerName(nameInput.value);
  if (!state.playerName) { nameInput.focus(); return; }
  sfx.unlock();
  sfx.click();
  startBgm();
  resetQuestionPool();
  const session = configureSession(state, chests, state.sessionMode);
  startScreen.classList.add('hidden');
  hud.classList.remove('hidden');
  refreshHudIdentity();
  state.phase = 'play';
  startSessionClock(state);

  // Multiplayer room & optional classmate bots
  const mpEnabled = $('mp-enable-check')?.checked;
  const mpBots = $('mp-bots-check')?.checked;
  if (mpEnabled) {
    const code = $('mp-room-input')?.value || 'DG88';
    multiplayer.joinRoom(code, { withBots: mpBots });
  } else {
    // Choosing AI classmates alone must not announce a child to a shared room.
    multiplayer.leaveRoom();
    multiplayer.setBots(mpBots);
  }
  hudView.updateMultiplayerHud(multiplayer);

  hudView.setStamps(state.stamps, STAMP_DEFS);
  hudView.renderAlbum(album);
  updateHUD();
  hudView.updateSessionClock(sessionSecondsRemaining(state));
  beginTutorial();
  toast(state.sessionMode === 'explore'
    ? '🌿 自由探索模式：暢遊油麻地、佐敦女拔、尖沙咀，仲可以搭船過中環！'
    : `🗺️ ${session.description} 跟住小地圖金色光點出發！`, 3600);
  if (tutorialStep < 0 && isTouch && window.innerHeight > window.innerWidth) {
    $('orientation-hint').classList.remove('hidden');
    setTimeout(() => $('orientation-hint').classList.add('hidden'), 5000);
  }
});

// ---------------- Pickups ----------------
function grantGift() {
  const roll = Math.random();
  if (roll < 0.4) { state.score += 50; popAt(girl.position, '+50'); toast('🎀 神秘禮物：+50 分！'); }
  else if (roll < 0.7) { state.score += 100; popAt(girl.position, '+100'); toast('🎀 神秘禮物：+100 分！勁呀！'); }
  else if (roll < 0.85) { state.score += 150; popAt(girl.position, '+150'); toast('🎀 神秘禮物：+150 分！！超勁！'); }
  else {
    state.boostUntil = performance.now() + 10000;
    toast('🎀 神秘禮物：⚡ 加速 10 秒！衝呀！');
  }
}

function checkPickups() {
  let collected = false;
  const gx = girl.position.x, gz = girl.position.z;
  const pull = (obj, range, grab) => {
    const d = Math.hypot(obj.position.x - gx, obj.position.z - gz);
    if (d < range && d > 0.12) {
      const k = Math.min(0.28, (range - d) / range * 0.35);
      obj.position.x += (gx - obj.position.x) * k;
      obj.position.z += (gz - obj.position.z) * k;
    }
    return d < grab;
  };
  for (const coin of coins) {
    if (coin.userData.taken) continue;
    if (pull(coin, 2.6, 1.1)) {
      coin.userData.taken = true;
      coin.visible = false;
      state.coinsCollected++;
      state.score += 10;
      collected = true;
      sfx.coin();
      sparkleBurst(coin.position, 0xffe9a8);
      popAt(coin.position, '+10');
    }
  }
  for (const star of stars) {
    if (star.userData.taken) continue;
    if (pull(star, 2.8, 1.3)) {
      star.userData.taken = true;
      star.visible = false;
      state.starsCollected++;
      state.score += 25;
      collected = true;
      sfx.coin();
      sfx.correct();
      sparkleBurst(star.position, 0xffe066);
      popAt(star.position, '+25');
      toast('⭐ 金星 +25 分！');
    }
  }
  for (const gift of gifts) {
    if (gift.userData.taken) continue;
    if (pull(gift, 2.8, 1.4)) {
      gift.userData.taken = true;
      gift.visible = false;
      sfx.chestFound();
      sparkleBurst(gift.position, 0xff8fb6);
      grantGift();
      collected = true;
    }
  }
  for (const f of foodStalls) {
    if (f.eaten) continue;
    if (Math.hypot(f.x - gx, f.z - gz) < 2.6) {
      f.eaten = true;
      f.foodMesh.visible = false;
      state.score += 15;
      state.boostUntil = Math.max(state.boostUntil, performance.now() + 8000);
      sfx.coin();
      const fp = new THREE.Vector3(f.x, 1, f.z);
      sparkleBurst(fp, 0xffe9a8);
      popAt(fp, '+15');
      toast(`😋 食咗${f.name}！+15 分，⚡加速 8 秒！`);
      collected = true;
    }
  }
  if (collected) {
    updateHUD();
    advanceTutorial(1);
  }
}

world.systems.add('events', (dt, t) => {
  updateBursts(dt);
  updateRedPackets(dt, t);
  if (state.phase === 'play' || state.phase === 'quiz') updatePigeons(dt, t);
});

// ---------------- Main Loop ----------------
const clock = new THREE.Clock();
const camTarget = new THREE.Vector3();
const camOffset = new THREE.Vector3();
const screenForward = new THREE.Vector3();
const _camDesiredOrigin = new THREE.Vector3();
let targetYaw = 0;
let lastPlayerActivity = performance.now();
let inactivityHintShown = false;
let lastObjectiveUpdate = 0;
let lastMinimapUpdate = 0;
const GUIDANCE_UPDATE_INTERVAL = 120;
const MINIMAP_UPDATE_INTERVAL = 80;

function notePlayerActivity() {
  lastPlayerActivity = performance.now();
  inactivityHintShown = false;
  hudView.clearHintAttention();
}

function cameraPositionIsBlocked(position) {
  if (position.x < MAP.minX - 18 || position.x > MAP.maxX + 18 || position.z < MAP.minZ - 22 || position.z > MAP.maxZ + 22) return true;
  return [...colliderIndex.queryPoint(position.x, position.z)].some(c =>
    !c.lowOnly && position.x > c.minX && position.x < c.maxX && position.z > c.minZ && position.z < c.maxZ);
}

// FIXED: Never pull camera closer than 8.2m horizontally (completely eliminates the "giant girl" bug!)
// and combine with automatic see-through building occlusion fade!
function resolveCameraObstruction(desired) {
  desired.x = THREE.MathUtils.clamp(desired.x, MAP.minX - 18, MAP.maxX + 18);
  desired.z = THREE.MathUtils.clamp(desired.z, MAP.minZ - 20, MAP.maxZ + 20);
  if (cameraPositionIsBlocked(desired)) {
    desired.y += 2.6;
  }
  const dx = desired.x - girl.position.x;
  const dz = desired.z - girl.position.z;
  const hDist = Math.hypot(dx, dz);
  const minDist = 8.2;
  if (hDist < minDist) {
    if (hDist > 0.001) {
      const s = minDist / hDist;
      desired.x = girl.position.x + dx * s;
      desired.z = girl.position.z + dz * s;
    } else {
      desired.z = girl.position.z - minDist;
    }
  }
  desired.y = Math.max(desired.y, girl.position.y + 3.2);
  return desired;
}

// See-Through Building Occlusion: smoothly turns any building between camera & girl translucent!
const fadedMatCache = new WeakMap();
const fadedOccluders = new Set();
function getTranslucentMaterial(mat) {
  if (!mat) return mat;
  if (Array.isArray(mat)) return mat.map(getTranslucentMaterial);
  if (!fadedMatCache.has(mat)) {
    const clone = mat.clone();
    clone.transparent = true;
    clone.opacity = 0.24;
    clone.depthWrite = false;
    fadedMatCache.set(mat, clone);
  }
  return fadedMatCache.get(mat);
}
function setGroupFaded(group, faded) {
  group.traverse((node) => {
    if (!node.isMesh) return;
    if (faded) {
      if (!node.userData._origMat) node.userData._origMat = node.material;
      node.material = getTranslucentMaterial(node.userData._origMat);
    } else if (node.userData._origMat) {
      node.material = node.userData._origMat;
      delete node.userData._origMat;
    }
  });
}
function segmentHitsRect(ax, az, bx, bz, minX, maxX, minZ, maxZ) {
  let t0 = 0.05, t1 = 0.92;
  const dx = bx - ax, dz = bz - az;
  const clip = (p, q) => {
    if (Math.abs(p) < 1e-6) return q >= 0;
    const r = q / p;
    if (p < 0) { if (r > t1) return false; if (r > t0) t0 = r; }
    else       { if (r < t0) return false; if (r < t1) t1 = r; }
    return true;
  };
  return clip(-dx, ax - minX) && clip(dx, maxX - ax) && clip(-dz, az - minZ) && clip(dz, maxZ - az);
}
function setOccluderFaded(occ, faded) {
  if (occ.lot?.setOccluded) {
    occ.lot.setOccluded(faded);
  } else if (occ.group) {
    setGroupFaded(occ.group, faded);
  }
}
function updateBuildingOcclusion() {
  const occluders = world.occluders;
  if (!occluders?.length) return;
  const ax = camera.position.x, az = camera.position.z;
  const bx = girl.position.x, bz = girl.position.z;
  const nextFaded = new Set();
  if (state.phase !== 'start' && !window.__camLock) {
    for (let i = 0; i < occluders.length; i++) {
      const occ = occluders[i];
      if (segmentHitsRect(ax, az, bx, bz, occ.minX, occ.maxX, occ.minZ, occ.maxZ)) {
        nextFaded.add(occ);
        if (!fadedOccluders.has(occ)) setOccluderFaded(occ, true);
      }
    }
  }
  for (const occ of fadedOccluders) {
    if (!nextFaded.has(occ)) setOccluderFaded(occ, false);
  }
  fadedOccluders.clear();
  for (const occ of nextFaded) fadedOccluders.add(occ);
}

let loopArmed = false;
let skipNextFrame = false;
function loop() {
  requestAnimationFrame(loop);
  if (!loopArmed) { loopArmed = true; return; }
  if (skipNextFrame) { skipNextFrame = false; return; }
  if (pageHidden) return;
  const frameStart = performance.now();
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  const now = performance.now();
  const arcadeCoverOpen = miniGames.isOpen;

  hudView.updateSessionClock(sessionSecondsRemaining(state, now));
  if (state.phase !== 'start' && state.phase !== 'victory' && sessionHasExpired(state, now)) {
    showVictory({ timedOut: true });
  }

  // Freeze the world behind settings; redraw once on entry/resize/quality
  // changes. Keep reading the clock so resuming cannot create a giant step.
  if (state.phase === 'paused') {
    if (pausedFrameDirty) {
      if (composer) composer.render();
      else renderer.render(scene, camera);
      pausedFrameDirty = false;
    }
    return;
  }

  // These presentations cover the entire street. Keep room presence live,
  // but skip street animation, collision, pickups, guidance and map painting.
  if (arcadeCoverOpen || ferryBusy || mtrBusy) {
    if (multiplayer.active) multiplayer.update(dt);
    return;
  }

  const simulationActive = state.phase !== 'start';
  if (simulationActive) {
    world.systems.update(dt, t);
    multiplayer.update(dt);
  } else {
    // Gentle turntable preview of the chosen DGJS character behind the Start Screen!
    animateGirl(girl, dt, 0);
  }

  for (const ch of simulationActive ? chests : []) {
    if (ch.userData.opening != null && ch.userData.opening < 1) {
      ch.userData.opening = Math.min(1, ch.userData.opening + dt * 2.4);
      ch.userData.lid.rotation.x = -1.05 * ch.userData.opening;
    }
    if (!ch.userData.opened && ch.userData.active !== false) {
      ch.position.y = Math.sin(t * 2 + ch.userData.index * 1.3) * 0.12 + 0.05;
      ch.rotation.y += dt * 0.6;
      if (ch.userData.glow.isPointLight) ch.userData.glow.intensity = 7 + Math.sin(t * 4 + ch.userData.index) * 2.5;
    }
  }
  if (coinInstMesh && simulationActive) {
    const gx = girl.position.x, gz = girl.position.z;
    let dirty = false;
    for (let i = 0; i < coins.length; i++) {
      const coin = coins[i];
      if (coin.userData.taken || !coin.visible) {
        if (!coin.userData._hiddenSynced) {
          coinInstMesh.setMatrixAt(i, _coinZeroMat);
          coin.userData._hiddenSynced = true;
          dirty = true;
        }
        continue;
      }
      if (coin.userData._hiddenSynced) {
        coin.userData._hiddenSynced = false;
        dirty = true;
      }
      if (Math.abs(coin.position.x - gx) <= 32 && Math.abs(coin.position.z - gz) <= 32) {
        coin.rotation.z += dt * 3;
        _coinDummy.position.copy(coin.position);
        _coinDummy.rotation.copy(coin.rotation);
        _coinDummy.updateMatrix();
        coinInstMesh.setMatrixAt(i, _coinDummy.matrix);
        dirty = true;
      }
    }
    if (dirty) coinInstMesh.instanceMatrix.needsUpdate = true;
  }
  if (simulationActive) {
    let starDirty = false;
    for (let i = 0; i < stars.length; i++) {
      const star = stars[i];
      if (star.userData.taken || !star.visible) {
        if (!star.userData._hiddenSynced) {
          starInstMesh.setMatrixAt(i, _coinZeroMat);
          star.userData._hiddenSynced = true;
          starDirty = true;
        }
        continue;
      }
      star.userData._hiddenSynced = false;
      star.rotation.y += dt * 2;
      star.position.y = 1.4 + Math.sin(t * 2.4 + star.position.x) * 0.18;
      _coinDummy.position.copy(star.position);
      _coinDummy.rotation.copy(star.rotation);
      _coinDummy.updateMatrix();
      starInstMesh.setMatrixAt(i, _coinDummy.matrix);
      starDirty = true;
    }
    if (starDirty) starInstMesh.instanceMatrix.needsUpdate = true;

    let giftDirty = false;
    for (let i = 0; i < gifts.length; i++) {
      const gift = gifts[i];
      if (gift.userData.taken || !gift.visible) {
        if (!gift.userData._hiddenSynced) {
          giftBoxInst.setMatrixAt(i, _coinZeroMat);
          giftRibInst.setMatrixAt(i, _coinZeroMat);
          gift.userData._hiddenSynced = true;
          giftDirty = true;
        }
        continue;
      }
      gift.userData._hiddenSynced = false;
      gift.rotation.y += dt * 1.4;
      gift.position.y = 1.3 + Math.sin(t * 2 + gift.position.z) * 0.2;
      _coinDummy.position.copy(gift.position);
      _coinDummy.rotation.copy(gift.rotation);
      _coinDummy.updateMatrix();
      giftBoxInst.setMatrixAt(i, _coinDummy.matrix);
      giftRibInst.setMatrixAt(i, _coinDummy.matrix);
      giftDirty = true;
    }
    if (giftDirty) {
      giftBoxInst.instanceMatrix.needsUpdate = true;
      giftRibInst.instanceMatrix.needsUpdate = true;
    }
  }
  for (const npc of simulationActive ? npcs : []) {
    animateGirl(npc.model, dt, 0);
    npc.model.rotation.y = npc.baseRot + Math.sin(t * 0.4 + npc.idx * 2) * 0.6;
    npc.bubble.scale.setScalar(1 + Math.sin(t * 3 + npc.idx) * 0.12);
  }

  // ---------------- Player Movement & Proximity ----------------
  let speedFactor = 0;
  const priorPlayerX = girl.position.x, priorPlayerZ = girl.position.z;
  const boosted = now < state.boostUntil;
  boostRing.visible = boosted && state.phase === 'play';
  if (boosted) boostRing.rotation.z += dt * 4;

  if (state.phase === 'play' && !modalOverlayOpen && !ferryBusy) {
    const movement = input.movement();
    // Use the rendered view, not the target orbit angle or avatar rotation.
    // Re-evaluate held axes each frame so releasing one cannot keep a stale diagonal.
    if (movement.x || movement.z) camera.getWorldDirection(screenForward);
    const step = movementInView(movement.x, movement.z, screenForward.x, screenForward.z,
      SPEED * (boosted ? 1.65 : 1) * dt);
    speedFactor = step.strength;
    if (speedFactor > 0) {
      notePlayerActivity();
      advanceTutorial(0);
      tryMove(girl.position, step.x, step.z);
      if (dt > 0) targetYaw = Math.atan2(step.x, step.z);
    } else {
      // Smart DGJS Campus framing: when standing outside 1 Jordan Road (x: 18..50, z: -88..-67),
      // gently angle camera toward DGJS (+Z at z = -56) so the campus, chest & handbell gazebo shine!
      if (!settings.fixedCamera && !cameraOrbit.dragging && now > cameraOrbit.manualUntil &&
          girl.position.x > 18 && girl.position.x < 50 && girl.position.z > -88 && girl.position.z < -67) {
        const toDgjsYaw = Math.atan2(34 - girl.position.x, -56 - girl.position.z);
        let dYaw = toDgjsYaw - cameraOrbit.yaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        if (Math.abs(dYaw) > 0.35) cameraOrbit.yaw += dYaw * Math.min(1, dt * 1.4);
      }
    }

    let dy = targetYaw - girl.rotation.y;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    girl.rotation.y += dy * Math.min(1, dt * 12);

    checkPickups();
    checkLandmarkVisits();
    if (dogFollowing && !state.stamps.park &&
        Math.hypot(girl.position.x - PARK_POND.x, girl.position.z - PARK_POND.z) < 7.5) {
      earnStamp('park', '🦩 帶小狗睇咗紅鸛！公園印章GET (+40 分)', 40);
      sparkleBurst(new THREE.Vector3(PARK_POND.x, 1, PARK_POND.z), 0xff8fb6);
    }

    // Traffic hazard
    if (now > state.hitInvulnUntil) {
      for (const v of world.vehicles) {
        const dx = girl.position.x - v.group.position.x;
        const dz = girl.position.z - v.group.position.z;
        const d = Math.hypot(dx, dz);
        if (state.trafficEnabled && d < v.hitR) {
          state.hitInvulnUntil = now + 2200;
          state.dizzyUntil = now + 800;
          const inv = 1 / (d || 1);
          tryMove(girl.position, dx * inv * 1.6, dz * inv * 1.6);
          tryMove(girl.position, dx * inv * 1.4, dz * inv * 1.4);
          state.score = Math.max(0, state.score - 10);
          sfx.horn();
          sparkleBurst(girl.position, 0xff5c5c);
          toast('🚖 哎呀！俾車撞到！記住行斑馬線呀！(-10 分)');
          updateHUD();
          break;
        }
      }
    }

    // Proximity prompts (with 0.5m anti-flicker hysteresis so prompts never jitter at boundary!)
    let nearChest = null;
    for (const ch of chests) {
      if (ch.userData.opened || ch.userData.active === false) continue;
      const limit = state.nearChest === ch ? 3.85 : 3.3;
      if (Math.hypot(ch.position.x - girl.position.x, ch.position.z - girl.position.z) < limit) {
        nearChest = ch; break;
      }
    }
    const bellLimit = state.nearBell ? 5.05 : 4.5;
    const nearBell = !nearChest && world.dgjsBellStand &&
      Math.hypot(world.dgjsBellStand.position.x - girl.position.x, world.dgjsBellStand.position.z - girl.position.z) < bellLimit;

    let nearFerry = null;
    if (!nearChest && !nearBell && !ferryBusy) {
      for (let i = 0; i < FERRY_PIERS.length; i++) {
        const fp = FERRY_PIERS[i];
        const limit = state.nearFerry === i ? 8.4 : 7.8;
        if (Math.hypot(fp.x - girl.position.x, fp.z - girl.position.z) < limit) { nearFerry = i; break; }
      }
    }

    let nearNpc = null;
    if (!nearChest && !nearBell && nearFerry == null) {
      for (const npc of npcs) {
        const limit = state.nearNpc === npc ? 3.35 : 2.8;
        if (Math.hypot(npc.model.position.x - girl.position.x, npc.model.position.z - girl.position.z) < limit) {
          nearNpc = npc; break;
        }
      }
    }
    const nearDog = !nearChest && !nearBell && nearFerry == null && !nearNpc && !dogFollowing &&
      Math.hypot(dog.position.x - girl.position.x, dog.position.z - girl.position.z) < (state.nearDog ? 3.0 : 2.5);
    const nearCat = !nearChest && !nearBell && nearFerry == null && !nearNpc && !nearDog && !catRubbed &&
      Math.hypot(luckyCat.position.x - girl.position.x, luckyCat.position.z - girl.position.z) < (state.nearCat ? 3.2 : 2.7);
    let nearMtr = null;
    if (!nearChest && !nearBell && nearFerry == null && !nearNpc && !nearDog && !nearCat && !mtrBusy) {
      for (let i = 0; i < MTR_STATIONS.length; i++) {
        const s = MTR_STATIONS[i];
        const limit = state.nearMtr === i ? 6.6 : 6.0;
        if (Math.hypot(s.x - girl.position.x, s.z - girl.position.z) < limit) { nearMtr = i; break; }
      }
    }

    if (nearChest !== state.nearChest || nearBell !== state.nearBell || nearFerry !== state.nearFerry ||
        nearNpc !== state.nearNpc || nearDog !== state.nearDog || nearCat !== state.nearCat || nearMtr !== state.nearMtr) {
      state.nearChest = nearChest;
      state.nearBell = nearBell;
      state.nearFerry = nearFerry;
      state.nearNpc = nearNpc;
      state.nearDog = nearDog;
      state.nearCat = nearCat;
      state.nearMtr = nearMtr;
      if (nearChest) setPrompt('<span class="key-cap">E</span> 開寶箱 Open Chest!');
      else if (nearBell) setPrompt('<span class="key-cap">E</span> 🎵 敲響女拔手鈴 Play DGJS Handbells!');
      else if (nearFerry != null) {
        const pier = FERRY_PIERS[nearFerry];
        setPrompt(`<span class="key-cap">E</span> ⛴️ 搭天星小輪去${pier.destName}${pier.id === 'tst-prom' ? '（遊戲捷徑）' : ''}！`);
      }
      else if (nearNpc?.opensGame === 'bells')
        setPrompt('<span class="key-cap">E</span> 🎵 同同學合奏女拔手鈴 Play Handbells!');
      else if (nearNpc) setPrompt('<span class="key-cap">E</span> 同同學傾偈 Talk!');
      else if (nearDog) setPrompt('<span class="key-cap">E</span> 摸吓小狗 Pet the puppy!');
      else if (nearCat) setPrompt('<span class="key-cap">E</span> 摸吓招財貓 Lucky cat!');
      else if (nearMtr != null) {
        setPrompt(`<span class="key-cap">E</span> 🚇 選擇港鐵站（可過海去中環！）Choose MTR Station`);
      } else setPrompt(null);

      actionBtn.textContent =
        nearChest ? '🎁' : (nearBell || nearNpc?.opensGame === 'bells') ? '🎵' : nearFerry != null ? '⛴️' : nearDog ? '🐶' : nearCat ? '🐱' : nearMtr != null ? '🚇' : '💬';
    }
  }
  lastMovingFlag = speedFactor > 0.1;

  if (now < state.dizzyUntil) girl.rotation.y += dt * 16;

  // Puppy companion
  {
    const tail = dog.userData.tail;
    tail.rotation.z = Math.sin(t * 9) * 0.5;
    if (dogFollowing) {
      // Teleport dog across harbour/MTR if player jumped far away!
      const yaw = girl.rotation.y;
      const tx = girl.position.x - Math.sin(yaw) * 1.7;
      const tz = girl.position.z - Math.cos(yaw) * 1.7;
      const ddx = tx - dog.position.x, ddz = tz - dog.position.z;
      const dist = Math.hypot(ddx, ddz);
      if (dist > 35) {
        dog.position.set(tx, 0, tz);
      } else if (dist > 0.25) {
        const step = Math.min(1, dt * (dist > 6 ? 6 : 3.2));
        dog.position.x += ddx * step;
        dog.position.z += ddz * step;
        dog.rotation.y = Math.atan2(ddx, ddz);
        dog.position.y = Math.abs(Math.sin(t * 9)) * 0.12;
      } else {
        dog.position.y = 0;
      }
    } else {
      dog.rotation.y = 0.8 + Math.sin(t * 0.6) * 0.5;
    }
  }

  // Lucky cat, dragon dance & Golden Bauhinia
  {
    const fast = now < (state.catWaveFast || 0);
    luckyCat.userData.arm.rotation.x = -0.6 + Math.sin(t * (fast ? 16 : 2.4)) * 0.5;
    if (playfieldAvailable()) {
      checkPhotoSpots();
      const dh = world.dragonHead;
      if (dh && now > dragonLuckAt &&
          Math.hypot(dh.position.x - girl.position.x, dh.position.z - girl.position.z) < 2.6) {
        dragonLuckAt = now + 60000;
        state.score += 30;
        sfx.chestFound();
        sparkleBurst(dh.position, 0xd92b2b);
        popAt(dh.position, '+30');
        toast('🐉 舞龍隊俾咗你好運！(+30 分)', 3500);
        updateHUD();
      }
    }
    if (!bauhiniaFound) {
      bauhinia.rotation.y = t * 1.2;
      bauhinia.position.y = Math.sin(t * 2) * 0.12;
      if (playfieldAvailable() &&
          Math.hypot(bauhinia.position.x - girl.position.x, bauhinia.position.z - girl.position.z) < 2.2) {
        bauhiniaFound = true;
        bauhinia.visible = false;
        state.score += 200;
        sfx.firework();
        sparkleBurst(bauhinia.position.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xffc83c);
        popAt(bauhinia.position, '+200');
        toast('💛 嘩！你喺中環海濱搵到金紫荊！(+200 分)', 4500);
        updateHUD();
      }
    }
  }

  if (simulationActive) {
    animateGirl(girl, dt, speedFactor * (boosted ? 1.25 : 1));
  }

  if (!window.__camLock) {
    if (state.wowUntil && now < state.wowUntil && state.wowChest) {
      const chest = state.wowChest.position;
      camTarget.set(chest.x, 6.2, chest.z - 8);
      camera.position.lerp(camTarget, Math.min(1, dt * 4));
      camera.lookAt(chest.x, 1.2, chest.z);
    } else {
      const preset = CAM_PRESETS[cameraOrbit.modeIdx] || CAM_PRESETS[0];
      camOffset.copy(CAM_OFFSET).multiplyScalar(cameraOrbit.zoom);
      if (!settings.fixedCamera) {
        camOffset.y += cameraOrbit.pitch * 8;
        camOffset.applyAxisAngle(THREE.Object3D.DEFAULT_UP, cameraOrbit.yaw);
      }
      camTarget.copy(girl.position).add(camOffset);
      resolveCameraObstruction(camTarget);
      // Carry the camera with this frame's walking/knockback. Smooth the orbit
      // offset, not lateral walking lag, which would rotate the controls as you steer.
      camera.position.x += girl.position.x - priorPlayerX;
      camera.position.z += girl.position.z - priorPlayerZ;
      const jumpDist = Math.hypot(camTarget.x - camera.position.x, camTarget.z - camera.position.z);
      if (!settings.smoothCamera || jumpDist > 45) {
        camera.position.copy(camTarget);
      } else {
        camera.position.lerp(camTarget, Math.min(1, dt * 6));
      }
      // Cylindrical safety guard: rendered camera NEVER slices closer than 8.2m horizontally to girl!
      const cdx = camera.position.x - girl.position.x;
      const cdz = camera.position.z - girl.position.z;
      const chDist = Math.hypot(cdx, cdz);
      if (chDist < 8.2) {
        if (chDist > 0.001) {
          camera.position.x = girl.position.x + cdx * (8.2 / chDist);
          camera.position.z = girl.position.z + cdz * (8.2 / chDist);
        } else {
          camera.position.z = girl.position.z - 8.2;
        }
      }
      // Steady horizon framing (zero vertical ferry-like camera bobbing!) so buildings & skyline are crystal clear!
      camera.lookAt(girl.position.x, girl.position.y + preset.lookY, girl.position.z);
    }
    updateBuildingOcclusion();
  }

  if (now - lastObjectiveUpdate >= GUIDANCE_UPDATE_INTERVAL) {
    lastObjectiveUpdate = now;
    updateObjectiveGuide();
    updateQuestBanner();
    if (multiplayer.active) hudView.updateMultiplayerHud(multiplayer);
  }
  if (state.phase !== 'start' && now - lastMinimapUpdate >= MINIMAP_UPDATE_INTERVAL) {
    lastMinimapUpdate = now;
    hudView.drawMinimap({
      world, chests, player: girl, now,
      dog: dogFollowing ? dog : null,
      photos: PHOTO_SPOTS.filter(spot => !photoTaken.has(spot.name)),
      peers: multiplayer.minimapPeers(),
      waypoint: state.waypoint,
    });
  }
  if (composer) composer.render();
  else renderer.render(scene, camera);

  const frameMs = performance.now() - frameStart;
  if (frameMs > 90) skipNextFrame = true;
  if (composer && frameMs > 120) syncPostProcessing({ bloom: false });
}

// Landmark visual QA inspection presets (?inspect=dgjs, central, ymt, clock, ...)
const inspectKey = new URLSearchParams(location.search).get('inspect');
const inspectViews = {
  dgjs:      { target: [34, 6, -56],    camera: [34, 11, -86] },
  ymt:       { target: [-62, 6, -135],  camera: [-36, 16, -108] },
  central:   { target: [5, 22, 266],    camera: [-12, 24, 212] },
  clock:     { target: [-68, 18, 118],  camera: [-68, 24, 80] },
  pier:      { target: [-86, 6, 120],   camera: [-86, 14, 90] },
  space:     { target: [-16, 8, 116],   camera: [-16, 16, 84] },
  peninsula: { target: [-24, 14, 82],   camera: [-24, 18, 114] },
  isquare:   { target: [-20, 22, 38],   camera: [10, 28, 6] },
  k11:       { target: [48, 16, 110],   camera: [90, 28, 68] },
  cultural:  { target: [-48, 8, 117],   camera: [-48, 16, 86] },
  heritage:  { target: [-46, 10, 84],   camera: [-24, 16, 110] },
  mosque:    { target: [-18, 10, -4],   camera: [10, 16, 24] },
  park:      { target: [-38, 3, -18],   camera: [-18, 12, 6] },
  ocean:     { target: [-108, 4, 48],   camera: [-88, 14, 72] },
  harbour:   { target: [-80, 10, 40],   camera: [-48, 22, 8] },
  dog:       { target: [-11, .6, -20],  camera: [-11, 4, -27], player: [-14, 0, -22], showHud: true },
  chest:     { target: [-68, 1, 110],   camera: [-68, 4, 102], player: [-65, 0, 107], showHud: true },
  npc:       { target: [-38, 1.5, -8],  camera: [-38, 4, -15], player: [-41, 0, -10], showHud: true },
};
if (inspectViews[inspectKey]) {
  const view = inspectViews[inspectKey];
  window.__camLock = true;
  $('start-screen').classList.add('hidden');
  if (!view.showHud) $('hud').classList.add('hidden');
  else {
    $('hud').classList.remove('hidden');
    state.phase = 'play';
  }
  if (view.player) girl.position.set(...view.player);
  camera.position.set(...view.camera);
  camera.lookAt(...view.target);
}

window.__dg = {
  girl, chests, state, openChest, camera, renderer, scene, world, gpuCapabilities, get rendererPreset() { return rendererPreset; },
  coins, stars, gifts, foodStalls, npcs, dog, luckyCat, quiz, MTR_STATIONS, FERRY_PIERS,
  doInteract, activatePointerTarget, checkPickups, rideMtr, rideMtrTo, openMtrModal, rideStarFerry, showVictory, input, interactions,
  cameraOrbit, CAM_PRESETS, applyCameraPreset, settings, album, STAMP_DEFS, PHOTO_SPOTS, CHARACTER_VARIANTS,
  applyCharacterVariant, miniGames, multiplayer,
  get dogFollowing() { return dogFollowing; },
  get catRubbed() { return catRubbed; },
  get mtrBusy() { return mtrBusy; },
  get ferryBusy() { return ferryBusy; },
};

loop();
window.addEventListener('beforeunload', () => {
  multiplayer.leaveRoom();
  miniGames.stopCurrent();
  quiz.dispose();
  world.systems.dispose();
  dialogAccessibility.dispose();
  stopAudio();
  disposeObject3D(scene);
  composer?.dispose();
  renderer.dispose();
}, { once: true });

document.addEventListener('visibilitychange', () => {
  if (document.hidden && mtrBusy) setKeepsakeOpen('mtr', false);
});
window.addEventListener('pagehide', () => {
  if (mtrBusy) setKeepsakeOpen('mtr', false);
});
