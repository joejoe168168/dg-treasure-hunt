import { arcadeKey } from './arcade-rules.js';
import { createTeaTable, createTramLine, railEnds, TEA_MENU, TRAM_STOPS } from './market-games.js';
import { basket, blocks, railArt, stopIcon, tramArt, tramIcon } from './market-art.js';

// Both games are event-driven. No animation loop runs while reading or thinking.
// Rounds reuse the arcade's abort signal, native click activation and reward path.
export function mountMarketArcade({ kind, stage, back, signal, sfx, setStatus, previous, finish }) {
  const doc = stage.ownerDocument;
  const el = (tag, className, text = '') => {
    const node = doc.createElement(tag);
    node.className = className;
    node.textContent = text;
    if (tag === 'button') node.type = 'button';
    return node;
  };
  const panel = el('div', 'hk-puzzle hk-' + kind);
  const board = el('div', 'hk-board');
  board.setAttribute('role', 'group');
  const info = el('div', 'hk-puzzle-info');
  const title = el('h3', 'hk-puzzle-title');
  const hint = el('p', 'hk-hint');
  hint.setAttribute('role', 'status');
  hint.setAttribute('aria-atomic', 'true');
  info.append(title, hint);
  panel.append(board, info);
  stage.replaceChildren(panel, back);
  const focusFirst = () => {
    const scroll = stage.closest('[data-dialog-scroll]');
    if (scroll) scroll.scrollTop = 0;
    board.querySelector('button')?.focus({ preventScroll: true });
  };

  // Number keys mirror the badges. Tab and Enter/Space keep native semantics.
  doc.defaultView.addEventListener('keydown', event => {
    if (doc.hidden || event.isComposing || event.shiftKey || !arcadeKey(event)) return;
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(event.code)?.[1];
    if (!digit) return;
    const tile = board.querySelector('[data-hk-key="' + digit + '"]');
    if (!tile || tile.disabled || tile.getAttribute('aria-disabled') === 'true') return;
    event.preventDefault();
    tile.focus({ preventScroll: true });
    tile.click();
  }, { signal });

  const listen = action => {
    board.addEventListener('click', event => {
      const button = event.target.closest('[data-hk-key]');
      if (!button || !board.contains(button) || doc.hidden) return;
      action(Number(button.dataset.hkKey) - 1);
    }, { signal });
  };
  const tile = i => {
    const button = el('button', 'hk-tile');
    button.dataset.hkKey = String(i + 1);
    button.setAttribute('aria-keyshortcuts', String(i + 1));
    return button;
  };

  if (kind === 'dimsum') {
    const table = createTeaTable({ previous: previous.dimsum });
    previous.dimsum = table.dishes;
    board.setAttribute('aria-label', '八個蒸籠 · Eight baskets');
    const tiles = Array.from({ length: table.size }, (_, i) => tile(i));
    board.append(...tiles);
    const draw = () => {
      for (const [i, button] of tiles.entries()) {
        const { dish, done } = table.card(i);
        const state = done ? 'matched' : dish ? 'open' : 'closed';
        if (button.dataset.state === state) continue;
        button.dataset.state = state;
        button.setAttribute('aria-disabled', String(done));
        button.setAttribute('aria-label', (i + 1) + ' · ' + (dish ? TEA_MENU[dish] : '揭開 · Open')
          + (done ? ' · 配對成功 Matched' : ''));
        button.innerHTML = basket(dish);
        button.append(el('span', 'hk-number', done ? '✓' : String(i + 1)));
      }
      title.textContent = '配對 · Pairs ' + table.pairs + '/4';
      setStatus('回合 · Turns ' + table.moves);
    };
    hint.textContent = '揭開第一籠！ · Open a basket!';
    draw();
    focusFirst();
    listen(i => {
      const event = table.pick(i);
      if (event === 'ignored') return;
      const name = TEA_MENU[table.card(i).dish];
      if (event === 'complete') {
        finish({ score: table.points, successes: table.pairs,
          heading: '四對齊了！ · Tea is served!',
          detail: '最後一對 · Last pair: ' + name + ' · ' + table.moves + ' 回合 / turns' });
        return;
      }
      draw();
      if (event === 'match') {
        sfx?.correct?.();
        hint.textContent = '✓ ' + name + ' · 找到了！ Matched!';
      } else {
        sfx?.click?.();
        hint.textContent = name + (event === 'retry' ? ' · 揭下一籠再試！ Pick again!' : ' · 找另一籠！ Find its twin!');
      }
    });
    return;
  }

  const line = createTramLine({ previousStart: previous.tram });
  previous.tram = line[0].start;
  const action = el('button', 'hk-action');
  info.append(action);
  let index = 0;
  let track;
  const ports = ['上/up', '右/right', '下/down', '左/left'];
  const draw = () => {
    for (const button of board.querySelectorAll('[data-hk-key]')) {
      const i = Number(button.dataset.hkKey) - 1;
      const rail = track.tiles[i];
      button.classList.toggle('hk-powered', track.trace.path.includes(i));
      button.classList.remove('hk-suggested');
      button.setAttribute('aria-label', (i + 1) + ' · ' + railEnds(rail).map(port => ports[port]).join(' ↔ ')
        + (i === track.start ? ' · 起點 Start' : i === track.end ? ' · 車站 Stop' : ''));
      button.firstElementChild.style.transform = 'rotate(' + 90 * rail.turn + 'deg)';
      button.disabled = track.trace.arrived;
    }
    setStatus('轉動 · Turns ' + track.moves);
    hint.textContent = track.trace.path.length ? '延長金色路軌 · Follow the gold rails.' : '由電車開始 → · Start at the tram →';
  };
  function station() {
    track = line[index];
    title.textContent = (index + 1) + '/3 · ' + TRAM_STOPS[index];
    board.setAttribute('aria-label', '電車路軌 · Tram tracks ' + TRAM_STOPS[index]);
    board.replaceChildren();
    for (const [i, rail] of track.tiles.entries()) {
      const cell = rail ? tile(i) : el('span', 'hk-building');
      cell.style.gridColumn = String(2 + i % 3);
      cell.style.gridRow = String(1 + Math.floor(i / 3));
      cell.innerHTML = rail ? railArt(rail.corner) : blocks[i % blocks.length];
      if (rail) cell.append(el('span', 'hk-number', String(i + 1)));
      board.append(cell);
    }
    for (const [i, col, art] of [[track.start, 1, tramIcon], [track.end, 5, stopIcon]]) {
      const icon = el('span', 'hk-platform');
      icon.innerHTML = art;
      icon.style.gridColumn = String(col);
      icon.style.gridRow = String(1 + Math.floor(i / 3));
      board.append(icon);
    }
    action.textContent = '提示 · Hint';
    action.dataset.tramAction = 'hint';
    draw();
    focusFirst();
  }
  function arrive() {
    const motion = !doc.body.classList.contains('reduced-motion')
      && !doc.defaultView.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const x = cell => 100 + (cell % 3) * 100;
    const y = cell => 50 + Math.floor(cell / 3) * 100;
    // Each drawn bend is a quadratic curve from edge to edge, controlled by
    // the centre. A polyline through tile centres would leave the rails.
    const centres = [[25, y(track.start)], ...track.trace.path.map(i => [x(i), y(i)]), [375, y(track.end)]];
    let path = 'M' + centres[0].join(' ');
    for (const [n, cell] of track.trace.path.entries()) {
      const [cx, cy] = centres[n + 1];
      const edge = ([u, v]) => (cx + 50 * Math.sign(u - cx)) + ' ' + (cy + 50 * Math.sign(v - cy));
      path += track.tiles[cell].corner
        ? 'L' + edge(centres[n]) + 'Q' + cx + ' ' + cy + ' ' + edge(centres[n + 2])
        : 'L' + cx + ' ' + cy;
    }
    path += 'L' + centres.at(-1).join(' ');
    const journey = el('span', 'hk-journey');
    journey.innerHTML = `<svg viewBox="0 0 400 300" aria-hidden="true"><g>
      ${motion ? '<animateMotion path="' + path + '" dur="1.45s" fill="freeze"/>' : ''}
      <g transform="${motion ? '' : 'translate(375 ' + y(track.end) + ')'} translate(-25 -25) scale(.5)">${tramArt}</g>
    </g></svg>`;
    board.append(journey);
    const last = index === line.length - 1;
    action.dataset.tramAction = last ? 'collect' : 'next';
    action.textContent = last ? '領取獎勵 · Collect' : '下一站 · Next stop';
    hint.textContent = '叮叮！到站了！ · Ding ding! Arrived!';
    sfx?.bell?.(987.77, .5, true);
    action.focus({ preventScroll: true });
  }
  listen(i => {
    if (!track.turn(i)) return;
    draw();
    if (track.trace.arrived) arrive();
    else sfx?.click?.();
  });
  action.addEventListener('click', () => {
    if (doc.hidden) return;
    if (!track.trace.arrived) {
      const pick = track.hint();
      if (!pick) return;
      const target = board.querySelector('[data-hk-key="' + (pick.index + 1) + '"]');
      target.classList.add('hk-suggested');
      hint.textContent = '第 ' + (pick.index + 1) + ' 格轉 ' + pick.count + ' 次 · Turn #' + (pick.index + 1) + ' ×' + pick.count;
      target.focus({ preventScroll: true });
    } else if (index < line.length - 1) {
      index++;
      station();
    } else {
      const moves = line.reduce((sum, station) => sum + station.moves, 0);
      finish({ score: 120, successes: line.length, heading: '叮叮！三站通車 · All aboard!',
        detail: '上環 → 中環 → 金鐘 · Sheung Wan → Central → Admiralty · ' + moves + ' 次 / turns' });
    }
  }, { signal });
  station();
}
