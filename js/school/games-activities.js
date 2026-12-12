// All campus rounds are local, replayable and independent of hunt scores.
// Simulated seconds advance only while the host is visible and playing.
const rooms = {
  tree: ['tree'], roof: ['bounce', 'hoop'], pool: ['swim'],
  court: ['basketball', 'beanbag', 'run'], garden: ['garden', 'slide'],
  hall: ['notices', 'concert'], courtyard: ['run', 'hoop', 'pickup'],
};

// Title, playing hint, goal. The two languages use identical rules and controls.
const activities = {
  tree: [['Flower chimes', '花開小鈴'], ['Play any six notes to make the tree bloom. Take your time.', '慢慢奏出六個音，讓生命樹開花。'], 6],
  bounce: [['Bouncing ball', '拍皮球'], ['Bounce as the ball enters the green stripe. Five in all!', '皮球進入綠色帶時拍球，共拍五下！'], 5],
  hoop: [['Hula hoop', '呼拉圈'], ['Sway to the side the hoop touches. Watch for the tick!', '圈圈碰到左邊或右邊的星星時，跟着剔號擺動。'], 8],
  swim: [['Pool race', '游泳比賽'], ['Alternate left and right strokes. You are in the top lane.', '左右手交替划水。你在上方泳道。'], 12],
  run: [['Sprint', '短跑比賽'], ['Alternate left and right steps. You are in the top lane.', '左右腳交替跑步。你在上方跑道。'], 14],
  basketball: [['Three baskets', '射籃小將'], ['Shoot when the moving ball lines up with the hoop.', '當移動中的籃球對準籃框時投球。'], 3],
  beanbag: [['Beanbag toss', '擲豆袋'], ['Aim for the mat with the same shape as your beanbag.', '把豆袋投向有相同圖案的墊子。'], 5],
  garden: [['Hopscotch', '跳飛機'], ['Hop on one foot for a single square, two feet for a pair.', '一格用單腳跳，兩格用雙腳跳。'], 7],
  slide: [['Climb & slide', '攀爬滑梯'], ['Follow each arrow up the climbing net, then slide down!', '跟着箭嘴攀上繩網，再滑下來！'], 5],
  notices: [['Notice board', '小小告示板'], ['Read all three notices. These are made up for the game.', '看看三則遊戲通告。內容純屬虛構。'], 3],
  concert: [['Hall concert', '禮堂音樂會'], ['Pick a piece to hear. Original synthesised music, not school recordings.', '選一首樂曲。這些是原創合成音樂，並非學校錄音。'], 24],
  pickup: [['Home time', '放學了'], ['Wait with your teacher. Pack all three things before Mum arrives.', '和老師一起等媽媽。把三件物品放進書包。'], 3],
};

export function listSchoolActivities(roomId, lang = 'en') {
  return (rooms[roomId] || []).map(id => ({ id, label: activities[id][0][lang === 'en' ? 0 : 1] }));
}

const timedGames = new Set(['basketball', 'bounce', 'hoop', 'swim', 'run']);
export const hasPractice = id => timedGames.has(id);

// Original short phrases in semitones, with a different voicing per ensemble.
// -1 is a rest. Chords resolve on the final measure.
const songs = [
  [4, 7, 9, 7, 4, 2, 5, 9, 12, 9, 7, 5, 4, 2, 0, 4, 7, 9, 7, 5, 2, 4, 0, -1],
  [0, 4, 7, -1, 7, 9, 12, 7, 5, 2, 5, 9, 7, -1, 11, 12, 14, 11, 7, 5, 4, 2, 0, -1],
  [7, 11, 14, 16, 12, 9, 5, 9, 12, 14, 12, 7, 4, 7, 11, 12, 9, 5, 2, 7, 4, 2, 0, -1],
];

export function createRound(id, lang, { practice = false, note = () => {} } = {}) {
  const t = (en, zh) => lang === 'en' ? en : zh;
  const [, hint, goal] = activities[id];
  const sides = [t('Left', '左'), t('Right', '右')];
  const shapes = [t('● Circle', '● 圓形'), t('★ Star', '★ 星形'), t('▲ Triangle', '▲ 三角形')];
  const labels = {
    tree: ['Do', 'Mi', 'Sol'],
    swim: sides, run: sides, hoop: sides, slide: sides,
    garden: [t('One foot', '單腳'), t('Two feet', '雙腳')],
    basketball: [t('Shoot', '投球')], bounce: [t('Bounce', '拍球')],
    notices: [t('Sports', '體育'), t('Music', '音樂'), t('Garden', '花園')],
    pickup: [t('Book', '圖書'), t('Bottle', '水樽'), t('Lunch box', '飯盒')],
    concert: [t('Choir', '合唱團'), t('Band', '管樂團'), t('Orchestra', '管弦樂團')],
    beanbag: [...shapes],
  }[id];
  const notices = [
    t('Sports day! Try a beanbag toss at the outdoor court.', '運動日！來露天球場試試擲豆袋。'),
    t('A musical break: pick one of three pieces in the hall.', '小息音樂會：在禮堂選聽三首樂曲。'),
    t('Garden trail: find the climbing net and slide in Middle Garden.', '花園探索：在中庭找出繩網和滑梯。'),
  ];
  const r = {
    id, goal, practice, labels, hint: t(...hint), altHint: hint[lang === 'en' ? 1 : 0], score: 0, time: 0, done: false,
    text: '', picked: [], choice: -1, cue: -1, target: 0, position: 0, rival: 0,
    flight: null, motion: false, miss: false, step, press,
  };
  const layout = [0, 1, 0, 0, 1, 0, 1]; // single / paired squares
  const climbing = [1, 0, 1, 1, 0];
  let phase = id === 'bounce' ? .5 : 0, locked = false, started = false, beat = 0;
  r.motion = ['bounce', 'basketball', 'hoop'].includes(id);
  if (id === 'garden') r.layout = layout;
  if (id === 'slide') r.layout = climbing;
  if (id === 'concert') r.text = t('Choose your ensemble.', '請選擇樂團。');
  if (id === 'beanbag') r.order = [0, 1, 2];
  updateCue();

  function updateCue() {
    if (r.done || r.flight) return;
    switch (id) {
      case 'garden':
      case 'slide': r.cue = r.layout[r.score]; break;
      case 'swim':
      case 'run': r.cue = r.score % 2; break;
      case 'hoop': {
        r.position = -Math.cos(phase * Math.PI * 2);
        r.cue = locked || Math.abs(r.position) < .60 ? -1 : Number(r.position > 0);
        break;
      }
      case 'basketball':
        r.target = [0, .57, -.43][r.score];
        r.position = -Math.cos(phase * Math.PI * 2);
        r.cue = Math.abs(r.position - r.target) <= .19 ? 0 : -1;
        break;
      case 'bounce':
        r.position = (2 * phase - 1) ** 2;
        // The ball has radius 30, and the green stripe starts at y=190.
        r.cue = phase > .5 && 46 + r.position * 211 + 30 >= 190 ? 0 : -1;
        break;
    }
  }

  function finish(message) {
    r.done = true;
    r.motion = false;
    r.cue = -1;
    r.text = message;
  }

  function gain(message = t('Great!', '好極了！')) {
    r.score++;
    r.text = message;
    if (id !== 'tree') note(2 + r.score % 6, .15);
    if (r.score === goal) {
      const race = id === 'run' || id === 'swim';
      if (race) finish(practice ? t('Practice complete!', '練習完成！')
        : r.rival < 1 ? t('You came first!', '你是第一名！') : t('You finished! Try a faster rhythm.', '你完成了！試試加快節奏。'));
      else if (id === 'pickup') finish(t('Teacher checked. Mum is here. Home time!', '老師確認了，媽媽來了！放學了！'));
      else if (id === 'tree') finish(t('All six flowers are open!', '六朵花都開了！'));
      else if (id === 'notices') finish(message);
      else finish(t('You did it!', '成功了！'));
    }
    updateCue();
  }

  function press(i) {
    if (r.done || r.flight || !Number.isInteger(i) || i < 0 || i >= labels.length) return;
    if (id === 'tree') {
      r.picked.push(i);
      note([0, 4, 7][i] + 12, 1.1);
      gain(t('A new bloom!', '又開花了！'));
    } else if (id === 'pickup' || id === 'notices') {
      r.choice = i;
      const message = id === 'pickup' ? t('Packed: ', '已放好：') + labels[i] : notices[i];
      if (r.picked.includes(i)) { r.text = message; return; }
      r.picked.push(i);
      gain(message);
    } else if (id === 'concert') {
      r.choice = i;
      r.score = beat = 0;
      r.motion = true;
      r.text = [t('Leaf lullaby', '葉子搖籃曲'), t('Playground parade', '操場進行曲'), t('Blossom waltz', '花開圓舞曲')][i];
      step(0);
    } else if (id === 'basketball' || id === 'beanbag') {
      const hit = id === 'basketball' ? r.cue === 0 : r.order[i] === r.target;
      r.flight = { i, hit, fraction: 0 };
      r.cue = -1;
      r.motion = true;
      r.text = t('Up it goes…', '飛起來了！');
      note(0, .13);
    } else if (r.cue === i) {
      if (id === 'slide' && r.score === goal - 1) {
        r.flight = { fraction: 0 };
        r.motion = true;
        r.cue = -1;
        r.text = t('Wheee!', '滑下來了！');
        return;
      }
      if (id === 'swim' || id === 'run') {
        started = true;
        r.motion = !practice && r.rival < 1;
      }
      if (id === 'bounce') phase = 0;
      if (id === 'hoop') locked = true;
      gain();
    } else {
      r.text = id === 'bounce' ? t('Wait for the stripe.', '等皮球進入綠色帶。')
        : id === 'hoop' && r.cue < 0 ? t('Watch for the tick.', '等剔號出現。')
          : id === 'garden' ? t('Count the next squares.', '下一行有幾格呢？')
            : t('Try the other side.', '試試另一邊。');
    }
  }

  function step(seconds) {
    if (!r.motion || r.done) return;
    r.time += seconds;
    const dt = seconds * (practice ? .65 : 1);
    if (r.flight) {
      const speed = id === 'slide' ? .86 : 1.62;
      r.flight.fraction = Math.min(1, r.flight.fraction + dt * speed);
      if (r.flight.fraction === 1) {
        const { hit } = r.flight;
        r.flight = null;
        r.motion = id === 'basketball';
        r.miss = id !== 'slide' && !hit;
        if (!r.miss) {
          if (id === 'beanbag') {
            r.order = [r.order[2], r.order[0], r.order[1]];
            // Rotate the mats and vary the target without repeating the same shape.
            r.target = (r.target + 1 + Number(Math.random() < .5)) % 3;
            labels.splice(0, 3, ...r.order.map(index => shapes[index]));
          }
          gain();
        } else {
          r.text = t('Try again!', '再試試！');
          updateCue();
        }
      }
      return;
    }
    if (id === 'concert') {
      beat -= seconds;
      if (beat <= 0) {
        if (r.score === goal) return finish(t('Bravo! Choose another piece to play again.', '精彩！再選一曲吧。'));
        const pitch = songs[r.choice][r.score];
        const time = [.48, .32, .39][r.choice];
        if (pitch !== -1) {
          const wave = r.choice === 1 ? 'triangle' : 'sine';
          note(pitch, time * 1.38, wave);
          if (r.score % 2 === 0) note(pitch - 12, 2 * time, wave, .52);
          if (r.choice === 2) note(pitch + 7, time * .9, 'triangle', .36);
          if (r.choice === 0) note(pitch + 12.055, time * 1.5, 'sine', .23);
        }
        r.score++;
        beat += time;
      }
    } else if (id === 'swim' || id === 'run') {
      if (started && !practice) r.rival = Math.min(1, r.rival + seconds / (goal * .58));
      r.motion = r.rival < 1 && !practice;
    } else {
      const period = id === 'bounce' ? 2.55 - r.score * .17 : id === 'hoop' ? 2.28 : 3.38;
      phase = (phase + dt / period) % 1;
      if (id === 'hoop' && Math.abs(r.position) < .6) locked = false;
      updateCue();
    }
  }
  return r;
}
