import { shuffled } from './arcade-rules.js';

// An untimed three-stop trail across the game's Hong Kong. Each stop has three
// plausible destinations. Only completed trails pay out; hints never cost points.
export const POSTCARD_POINTS = 60;

const STOPS = [
  { area: '九龍街角 · Kowloon streets', cards: [
    { id: 'dgjs', zh: '拔萃女小學', en: 'Diocesan Girls’ Junior School',
      clue: '信中寫着：「佐敦道上，女孩子正一起練習手鈴。」這是哪一站？ · On Jordan Road, girls practise a handbell tune together. Where is this?',
      hint: '找找學校，而不是公園或街市。 · Look for a school, not a park or market.',
      fact: '在遊戲的女拔校園，你也可以試敲手鈴。 · You can play the handbells at the game’s DGJS campus.' },
    { id: 'fruit', zh: '油麻地果欄', en: 'Yau Ma Tei Fruit Market',
      clue: '一箱箱橙和柚子送來，店主把水果分給不同攤檔。 · Crates of oranges and pomelos arrive for fruit sellers to share. Where are we?',
      hint: '「果」是水果的「果」。 · Which place supplies fruit?',
      fact: '果欄是水果批發市場：水果從這裏送往不同店舖。 · This wholesale market supplies fruit to shops.' },
    { id: 'park', zh: '九龍公園', en: 'Kowloon Park',
      clue: '街外車水馬龍，走進去卻看到粉紅色的紅鸛站在水邊。 · Beyond the busy streets, pink flamingos stand beside a pool. Where did we stop?',
      hint: '雀鳥住在綠樹環繞的公園。 · Think of a green space, not a building.',
      fact: '紅鸛是九龍公園鳥湖的居民。 · Kowloon Park’s Bird Lake is home to flamingos.' },
  ] },
  { area: '維港岸邊 · Harbourfront', cards: [
    { id: 'clock', zh: '尖沙咀鐘樓', en: 'Tsim Sha Tsui Clock Tower',
      clue: '抬頭看看紅磚塔的鐘面！這裏以前是鐵路總站。 · A clock face looks down from a red-brick tower where trains once stopped.',
      hint: '要看時間，就要找…… · What tells the time?',
      fact: '車站搬走了，舊九廣鐵路的鐘樓仍在海旁。 · The old railway station moved, but its clock tower stayed on the waterfront.' },
    { id: 'ferry', zh: '天星小輪', en: 'Star Ferry',
      clue: '我們在尖沙咀登船，不用過海隧道也能到中環。 · We board in Tsim Sha Tsui and reach Central without taking a tunnel.',
      hint: '找載乘客過海的渡輪。 · Look for the passenger ferry.',
      fact: '從尖沙咀乘天星小輪，可以隔着海欣賞兩岸。 · From the Star Ferry you can see both sides of Victoria Harbour.' },
    { id: 'junk', zh: '中式帆船', en: 'Chinese junk',
      clue: '海上的船張開了像扇子般的帆。認得這種傳統船嗎？ · A boat spreads its sails like fans. Which traditional vessel is it?',
      hint: '它靠帆接住風力。 · Its sails catch the wind.',
      fact: '傳統中式帆有橫條支撐，展開時好像一把扇。 · The crosspieces on a traditional junk sail give it a fan-like shape.' },
  ] },
  { area: '港島尋寶 · Hong Kong Island', cards: [
    { id: 'tram', zh: '雙層電車', en: 'Double-decker tram',
      clue: '叮叮！我坐在上層，看着路軌和車頂上的電線。 · Ding ding! From the upper deck I spot rails below and a wire overhead.',
      hint: '它沿街走，不在海中行駛。 · This vehicle follows rails in the street.',
      fact: '香港人常親切地稱電車為「叮叮」。 · Hong Kong’s trams are nicknamed “ding ding” after their bells.' },
    { id: 'wheel', zh: '香港摩天輪', en: 'Hong Kong Observation Wheel',
      clue: '小車廂慢慢沿着大圓圈升高，我從窗望見維港。 · Our cabin follows a big circle into the sky. The harbour comes into view.',
      hint: '想想哪種遊樂設施會轉圈。 · Which ride turns like a giant wheel?',
      fact: '香港摩天輪在中環海濱。 · Look for the Observation Wheel on the Central waterfront.' },
    { id: 'bank', zh: '中銀大廈', en: 'Bank of China Tower',
      clue: '高樓外牆上，斜線交疊成一個個大三角形。 · This tower has crossing diagonals that form huge triangles.',
      hint: '找摩天大樓，不是遊樂設施或交通工具。 · Look for a skyscraper rather than a ride or a vehicle.',
      fact: '看天際線時，三角形的線條可以幫你認出中銀大廈。 · Its triangles help you pick out the Bank of China Tower on the skyline.' },
  ] },
];

export function createPostcardTrail({ previous = [], random = Math.random } = {}) {
  const stops = STOPS.map(({ area, cards }, i) => {
    const candidates = cards.filter(card => card.id !== previous[i]);
    const target = candidates[Math.floor(random() * candidates.length)];
    return { area, target, choices: shuffled(cards, random) };
  });
  let index = 0, phase = 'guess';
  const missed = new Set();
  return {
    ids: stops.map(stop => stop.target.id),
    get round() { return index + 1; },
    get total() { return stops.length; },
    get stop() { return stops[index]; },
    get stamps() {
      return stops.slice(0, index + Number(phase !== 'guess')).map(stop => stop.target);
    },
    guess(id) {
      const { target, choices } = stops[index];
      if (phase !== 'guess' || missed.has(id) || !choices.some(card => card.id === id)) return 'ignored';
      if (id !== target.id) { missed.add(id); return 'retry'; }
      phase = 'stamped';
      return 'correct';
    },
    advance() {
      if (phase !== 'stamped') return 'ignored';
      if (index === stops.length - 1) { phase = 'done'; return 'complete'; }
      index++;
      phase = 'guess';
      missed.clear();
      return 'next';
    },
  };
}

// All interactive controls are native buttons: play by touch, mouse or keyboard.
// No timer, pointer precision, outside services or saved player information.
export function mountPostcardTrail({ doc, stage, status, trail, back, onReward, onReplay, onCorrect }) {
  const el = (tag, text = '', className = '') => {
    const node = doc.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  const button = (text, action, className = 'secondary-btn') => {
    const node = el('button', text, className);
    node.type = 'button';
    node.dataset.postcardAction = action;
    node.style.minHeight = '44px';
    return node;
  };
  const panel = el('div');
  stage.replaceChildren(panel, back);
  const heading = (text, description) => {
    const h = el('h3', text);
    h.tabIndex = -1;
    h.setAttribute('aria-describedby', 'postcard-description');
    const p = el('p', description);
    p.id = 'postcard-description';
    const card = el('div', '', 'detective-clue');
    card.append(h, p);
    panel.replaceChildren(card);
    return h;
  };
  const feedback = el('p', '', 'minigame-status');
  feedback.setAttribute('role', 'status');
  feedback.setAttribute('aria-atomic', 'true');
  function question() {
    const { area, target, choices } = trail.stop;
    const h = heading(trail.round + '/' + trail.total + ' · ' + area, target.clue);
    const list = el('div', '', 'minigame-menu-grid');
    list.setAttribute('role', 'group');
    list.setAttribute('aria-labelledby', 'postcard-description');
    for (const choice of choices) {
      const btn = button(choice.zh + ' · ' + choice.en, 'guess');
      btn.dataset.postcardChoice = choice.id;
      list.append(btn);
    }
    feedback.textContent = '';
    panel.append(list, feedback, button('💡 看提示 · Read a hint', 'hint'));
    status.textContent = '';
    h.focus();
  }
  function stamp() {
    const { target } = trail.stop;
    const h = heading('📬 ' + target.zh + ' · ' + target.en, target.fact);
    panel.append(button(trail.round === trail.total ? '領取旅程獎勵 · Collect reward' : '打開下一張 · Next postcard', 'next', 'big-btn'));
    status.textContent = '已蓋印 · Stamped: ' + trail.round + '/' + trail.total;
    h.focus();
  }
  function finish() {
    const h = heading('📮 三張明信片收齊了！ · Postcard trail complete!', '你的足跡 · Your trail: ' + trail.stamps.map(c => c.zh + ' / ' + c.en).join(' → '));
    panel.append(button('再走一條新路線 · Play a new trail', 'replay', 'big-btn'));
    status.textContent = '旅程獎勵 · Trail reward: +' + POSTCARD_POINTS;
    h.focus();
    onReward(POSTCARD_POINTS);
  }
  function click(event) {
    const btn = event.target.closest('button');
    if (!btn || btn.disabled || !panel.contains(btn)) return;
    switch (btn.dataset.postcardAction) {
      case 'hint': feedback.textContent = '💡 ' + trail.stop.target.hint; break;
      case 'guess': {
        const result = trail.guess(btn.dataset.postcardChoice);
        if (result === 'correct') { onCorrect(); stamp(); }
        if (result === 'retry') {
          btn.disabled = true;
          feedback.textContent = '再試試 · Try again. ' + trail.stop.target.hint;
          panel.querySelector('[data-postcard-choice]:not(:disabled)')?.focus();
        }
        break;
      }
      case 'next': {
        const result = trail.advance();
        if (result === 'next') question();
        if (result === 'complete') finish();
        break;
      }
      case 'replay': onReplay(); break;
    }
  }
  panel.addEventListener('click', click);
  question();
  return () => panel.removeEventListener('click', click);
}
