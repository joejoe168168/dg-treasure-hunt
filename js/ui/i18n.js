// ============================================================
// Interface copy localization (bilingual / zh-HK / en)
// ============================================================
const COPY = {
  bilingual: {
    startBtn: '開始遊戲 START!',
    nameLabel: '輸入你的名字 Enter your name',
    charLabel: '選擇女拔同學角色 Choose your DGJS Girl (Same Uniform, 5 Shapes)',
    diffLabel: '選擇難度 Difficulty',
    timeLabel: '時間與光影 Time of day',
    sessionLabel: '遊戲模式 Session mode',
    mpLabel: '👯 多人連線同樂 Multiplayer Co-op / Race (Optional)',
    settingsTitle: '⚙️ 暫停及設定<br><small>Pause & Settings</small>',
    resumeBtn: '繼續遊戲 Resume',
    resetCamBtn: '🎥 重設鏡頭 Reset camera',
    pauseBtn: '⚙️ 設定',
    mapBtn: '🗺️ 地圖',
    miniBtn: '🎮 小遊戲',
  },
  'zh-HK': {
    startBtn: '開始尋寶出發！',
    nameLabel: '輸入你的名字',
    charLabel: '選擇你的女拔同學造型（同款校服 · 五種身形髮型）',
    diffLabel: '選擇題目難度',
    timeLabel: '選擇香港時間景色',
    sessionLabel: '選擇尋寶模式',
    mpLabel: '👯 多人連線尋寶（輸入房號與同學同場競賽）',
    settingsTitle: '⚙️ 暫停及遊戲設定',
    resumeBtn: '繼續尋寶',
    resetCamBtn: '🎥 重設鏡頭角度',
    pauseBtn: '⚙️ 設定',
    mapBtn: '🗺️ 大地圖',
    miniBtn: '🎮 小遊戲',
  },
  en: {
    startBtn: 'START TREASURE HUNT!',
    nameLabel: 'Enter your explorer name',
    charLabel: 'Choose your DGJS Student (Same Uniform · 5 Shapes)',
    diffLabel: 'Select Difficulty',
    timeLabel: 'Hong Kong Time of Day',
    sessionLabel: 'Session Mode',
    mpLabel: '👯 Multiplayer Room Co-op / Race (Optional)',
    settingsTitle: '⚙️ Pause & Settings',
    resumeBtn: 'Resume Game',
    resetCamBtn: '🎥 Reset Camera',
    pauseBtn: '⚙️ Settings',
    mapBtn: '🗺️ HK Map',
    miniBtn: '🎮 Games',
  },
};

export function applyLanguageCopy(doc, lang = 'bilingual') {
  const dict = COPY[lang] || COPY.bilingual;
  const setText = (id, val) => { const el = doc.getElementById(id); if (el && val) el.textContent = val; };
  const setHtml = (id, val) => { const el = doc.getElementById(id); if (el && val) el.innerHTML = val; };

  setText('start-btn', dict.startBtn);
  setText('label-player-name', dict.nameLabel);
  setText('label-char-select', dict.charLabel);
  setText('label-difficulty', dict.diffLabel);
  setText('label-time', dict.timeLabel);
  setText('label-session', dict.sessionLabel);
  setText('label-multiplayer', dict.mpLabel);
  setHtml('settings-title', dict.settingsTitle);
  setText('resume-btn', dict.resumeBtn);
  setText('camera-reset-btn', dict.resetCamBtn);
  setText('pause-btn', dict.pauseBtn);
  setText('map-open-btn', dict.mapBtn);
  setText('minigame-open-btn', dict.miniBtn);
}
