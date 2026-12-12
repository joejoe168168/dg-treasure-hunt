import { settings } from './shell.js';

// Each entry starts a real piece of work; this is completed stages, NOT download
// bytes. Optional GLBs can continue replacing their playable fallback meshes.
const stages = {
  download: ['下載遊戲', 'Loading game files'],
  renderer: ['啟動 3D 引擎', 'Starting 3D graphics'],
  sky: ['天空與光影', 'Lighting the sky'],
  roads: ['鋪設街道', 'Laying out streets'],
  homes: ['唐樓與商店', 'Building shops and homes'],
  street: ['霓虹燈與公園', 'Adding neon signs and parks'],
  jordan: ['佐敦・女拔', 'Jordan · DGJS'],
  mongkok: ['旺角', 'Mong Kok'],
  ymt: ['油麻地', 'Yau Ma Tei'],
  tst: ['尖沙咀', 'Tsim Sha Tsui'],
  central: ['中環', 'Central'],
  harbour: ['維多利亞港', 'Victoria Harbour'],
  traffic: ['道路與交通', 'Adding traffic'],
  treasure: ['放置寶物', 'Hiding treasures'],
  characters: ['同學與遊戲', 'Preparing classmates and games'],
  shaders: ['處理光影', 'Preparing lighting'],
  frame: ['繪製第一個畫面', 'Drawing the first view'],
};
const order = Object.keys(stages);
const copy = (zh, en) => settings.language === 'en' ? en : settings.language === 'zh-HK' ? zh : zh + ' · ' + en;
const screen = document.getElementById('start-screen');
const card = screen.querySelector('.start-card');
const panel = document.getElementById('startup-panel');
const title = document.getElementById('startup-title');
const progress = document.getElementById('startup-progress');
const status = document.getElementById('startup-status');
const retry = document.getElementById('startup-retry');

// Resume in a task AFTER rendering, not a microtask in the same frame.
function afterPaint() {
  return new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
}

export async function startupStage(key) {
  if (key === 'download') {
    title.textContent = copy('準備出發', 'Getting ready');
    card.classList.add('hidden');
    panel.classList.remove('hidden');
    screen.setAttribute('aria-labelledby', title.id);
    progress.max = order.length;
    progress.setAttribute('aria-busy', 'true');
    panel.focus({ preventScroll: true });
  }
  const done = order.indexOf(key);
  progress.value = done;
  status.textContent = (done + 1) + '/' + order.length + '  ' + copy(...stages[key]);
  await afterPaint();
}

export async function firstFrameReady() {
  progress.value = order.length;
  progress.setAttribute('aria-busy', 'false');
  status.textContent = copy('準備好了！', 'Ready!');
  await afterPaint();
}

export function closeStartup() {
  screen.classList.add('hidden', 'world-ready');
  screen.setAttribute('aria-labelledby', 'game-title');
  panel.classList.add('hidden');
  card.classList.remove('hidden');
}

export function startupFailed(onRetry) {
  screen.classList.remove('hidden');
  screen.setAttribute('aria-labelledby', title.id);
  card.classList.add('hidden');
  panel.classList.remove('hidden');
  progress.setAttribute('aria-busy', 'false');
  progress.classList.add('hidden');
  title.textContent = copy('暫時未能開啟遊戲', 'The game could not start');
  status.textContent = progress.value === order.indexOf('renderer')
    ? copy('請確認瀏覽器支援 WebGL 並已啟用硬件加速。', 'Check that WebGL and graphics acceleration are enabled.')
    : copy('請檢查網絡連線，然後重新載入。', 'Check your connection and reload the menu.');
  retry.textContent = copy('重新載入選單', 'Reload menu');
  retry.classList.remove('hidden');
  retry.addEventListener('click', onRetry, { once: true });
  retry.focus();
}
