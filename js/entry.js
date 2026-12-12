// Keep the menu independent of WebGL, the question bank and every game.
import { STORAGE_KEYS } from './app/config.js';
import { normalizePlayerName } from './app/leaderboard-validation.js';
import { state, settings, applyDisplaySettings, savePreference, inspection } from './app/shell.js';
import { startupStage, startupFailed } from './app/startup.js';
import { loadBoard, renderBoard, fetchRemoteBoard } from './leaderboard.js';
import { sfx } from './audio.js';

const $ = id => document.getElementById(id);
const name = $('player-name');
const start = $('start-btn');
const retryKey = 'dg-startup-retry-v1';
let game = null;
let launching = false;

function validateName() {
  start.disabled = launching || !normalizePlayerName(name.value);
}
function select(button) {
  for (const sibling of button.parentElement.querySelectorAll('button')) {
    sibling.classList.toggle('selected', sibling === button);
    sibling.setAttribute('aria-pressed', String(sibling === button));
  }
  const { char, diff, time, session } = button.dataset;
  if (char) {
    if (game) game.applyCharacterVariant(char);
    else if (state.characterVariant !== char) {
      state.characterVariant = char;
      savePreference(STORAGE_KEYS.character, char);
    }
    name.placeholder = 'e.g. ' + button.querySelector('img').alt;
  }
  if (diff) state.difficulty = diff;
  if (session) state.sessionMode = session;
  if (time) {
    if (game) game.applyTimeMode(time);
    else {
      state.timeMode = time;
      state.morning = time === 'morning';
    }
  }
}

function restoreMenu() {
  let retry;
  try {
    const saved = sessionStorage.getItem(retryKey);
    if (saved) {
      sessionStorage.removeItem(retryKey);
      retry = JSON.parse(saved);
    }
  } catch { /* No session storage: ordinary fresh menu. */ }
  let variant;
  try { variant = localStorage.getItem(STORAGE_KEYS.character); } catch { /* use default */ }
  const chosen = { char: retry?.variant || variant, diff: retry?.difficulty, time: retry?.time, session: retry?.mode };
  for (const [key, value] of Object.entries(chosen)) {
    const group = [...document.querySelectorAll('#start-screen [data-' + key + ']')];
    const button = group.find(item => item.dataset[key] === value) || group.find(item => item.classList.contains('selected'));
    select(button);
    for (const item of group) item.addEventListener('click', () => {
      if (launching) return;
      select(item);
      sfx.click();
    });
  }
  if (retry) {
    name.value = normalizePlayerName(retry.name);
    $('mp-enable-check').checked = retry.online === true;
    $('mp-bots-check').checked = retry.bots === true;
    $('mp-room-input').value = retry.room || 'DG88';
  }
  validateName();
}

async function launch() {
  if (launching || state.phase !== 'start') return;
  const player = normalizePlayerName(name.value);
  if (!inspection && !player) { name.focus(); return; }
  launching = true;
  start.disabled = true;
  const options = {
    name: player, online: $('mp-enable-check').checked, bots: $('mp-bots-check').checked,
    room: $('mp-room-input').value || 'DG88',
  };
  try {
    if (!inspection) {
      // Do this in the trusted click/Enter event, before any asynchronous work.
      sfx.unlock();
      sfx.click();
    }
    if (!game) {
      await startupStage('download');
      game = await import('./main.js');
    }
    await game.beginSession(options);
    launching = false;
    validateName();
  } catch (error) {
    console.error('Could not load DG Treasure Hunt', error);
    startupFailed(() => {
      // A rejected module or a partially created renderer cannot safely be
      // re-imported. Restore choices once after reload, never auto-join a room.
      if (!inspection) {
        try {
          sessionStorage.setItem(retryKey, JSON.stringify({ ...options, variant: state.characterVariant,
            difficulty: state.difficulty, time: state.timeMode, mode: state.sessionMode }));
        } catch { /* Reload still works without storage. */ }
      }
      location.reload();
    });
  }
}

applyDisplaySettings();
restoreMenu();
if (inspection) {
  void launch();
} else {
  name.addEventListener('input', validateName);
  name.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing && event.keyCode !== 229 && !event.repeat && !start.disabled &&
        !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      start.click();
    }
  });
  start.addEventListener('click', launch);
  window.__dg = { state, settings };
  renderBoard($('start-lb-list'), loadBoard());
  if (settings.onlineScores) {
    fetchRemoteBoard().then(board => {
      if (board?.length && !game) renderBoard($('start-lb-list'), board);
    });
  }
}
