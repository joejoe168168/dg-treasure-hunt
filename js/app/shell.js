// Shared by the small menu and the on-demand game. No Three.js or gameplay imports here.
import { createGameState } from './game-state.js';
import { STORAGE_KEYS } from './config.js';
import { IS_TOUCH } from './device.js';
import { DialogAccessibility } from '../ui/dialog-accessibility.js';
import { applyLanguageCopy } from '../ui/i18n.js';
import { setMusicVolume, setEffectsVolume } from '../audio.js';

export const state = createGameState();
export const settings = {
  reducedMotion: false, smoothCamera: true, cameraSensitivity: 1,
  invertCamera: false, fixedCamera: false, musicVolume: 1, effectsVolume: 1,
  language: 'bilingual', textSize: 'standard', quality: 'auto', onlineScores: true,
};
try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.settings) || '{}');
  for (const option of Object.keys(settings)) {
    if (typeof saved?.[option] === typeof settings[option]) settings[option] = saved[option];
  }
} catch { /* Browsing with storage blocked or corrupt preferences. */ }

export function savePreference(key, value) {
  try { localStorage.setItem(key, value); } catch { /* in-memory settings stay active */ }
}

export function applyDisplaySettings() {
  document.body.classList.toggle('reduced-motion', settings.reducedMotion);
  document.documentElement.dataset.language = settings.language;
  document.body.dataset.textSize = settings.textSize;
  document.documentElement.dataset.quality = settings.quality;
  setMusicVolume(settings.musicVolume);
  setEffectsVolume(settings.effectsVolume);
  applyLanguageCopy(document, settings.language);
}

if (IS_TOUCH) document.body.classList.add('touch-device');
export const dialogAccessibility = new DialogAccessibility(document, {
  allowInitialTextFocus: !IS_TOUCH,
  fallbackFocus: document.getElementById('game-canvas'),
});

function syncVisibleDialogHeight() {
  // On browsers that overlay the on-screen keyboard, keep dialog controls reachable.
  const viewport = window.visualViewport;
  const height = viewport && Math.abs(viewport.scale - 1) < .01 ? `${viewport.height}px` : '';
  document.documentElement.style.setProperty('--visual-dialog-height', height);
}
window.visualViewport?.addEventListener('resize', syncVisibleDialogHeight);
syncVisibleDialogHeight();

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
export const inspection = Object.hasOwn(inspectViews, inspectKey) ? inspectViews[inspectKey] : null;
