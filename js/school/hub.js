import './hub.css';
import { listSchoolActivities } from './games-activities.js';

// A storybook itinerary inspired by the public facilities gallery. These
// destinations deliberately have no real-world paths, schedules or people.
const stops = [
  ['courtyard', '入口庭院', 'Entrance Courtyard', '🏫'],
  ['garden', '中庭花園', 'Middle Garden', '🌳'],
  ['tree', '生命樹', 'Tree of Life', '🌷'],
  ['roof', '天台花園', 'Roof Garden', '🌤️'],
  ['pool', '游泳池', 'Swimming Pool', '🏊‍♀️'],
  ['court', '露天籃球場', 'Outdoor Basketball Court', '🏀'],
  ['hall', '禮堂', 'Assembly Hall', '🎼'],
];
const moveKey = /^(Arrow(Up|Down|Left|Right)|Key[WASD])$/;
const focus = el => el?.focus({ preventScroll: true });

export function mountSchoolTour({ root, renderer, variant, settings, passport, onExit, onChime }) {
  const lang = settings.language === 'en' ? 'en' : 'zh';
  const both = settings.language === 'bilingual';
  const copy = (zh, en) => both ? zh + ' · ' + en : lang === 'en' ? en : zh;
  const lines = (zh, en) => both ? zh + '<small>' + en + '</small>' : lang === 'en' ? en : zh;
  const reducedMotion = settings.reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const abort = new AbortController();
  const listen = (element, name, fn) => element.addEventListener(name, fn, { signal: abort.signal });
  const get = selector => root.querySelector(selector);
  const { stars, played } = passport;
  let view, roomIndex = 0, game, disposed = false, failed = false;
  let activityButtons = [];
  root.innerHTML = `
    <div class="school-trip">
      <header class="school-head">
        <button data-school-places aria-controls="school-places" aria-expanded="false" aria-keyshortcuts="M">
          <span aria-hidden="true">☰</span><b>${lines('地點', 'Places')}</b>
        </button>
        <div class="school-location">
          <span>DGJS <strong>✦</strong> <span data-school-number></span> / 07</span>
          <h2 aria-live="polite" aria-atomic="true"></h2>
        </div>
        <button data-school-exit aria-keyshortcuts="Escape">
          <b>${lines('回街上', 'Exit')}</b><span aria-hidden="true">↗</span>
        </button>
      </header>
      <div class="school-stage">
        <div class="school-field" tabindex="0" role="group" aria-describedby="school-walk-help">
          <button class="school-star" hidden aria-label="${copy('走到星星旁', 'Walk to the star')}">
            <svg viewBox="0 0 56 56" aria-hidden="true">
              <path d="M28 3 36 18 53 21 41 34 43 51 28 43 13 51 15 34 3 21 20 18Z" stroke="#fff9de" stroke-width="5" stroke-linejoin="round" fill="#ffc636"/>
              <path d="m28 9 6 12 13 2-12 4-7 12-5-10-11-6 11-2z" fill="#ffec89"/>
            </svg>
          </button>
        </div>
        <div class="school-status" role="status"></div>
        <button class="school-step" data-school-prev aria-label="${copy('上一站', 'Previous stop')}" aria-keyshortcuts="PageUp">‹</button>
        <button class="school-step" data-school-next aria-label="${copy('下一站', 'Next stop')}" aria-keyshortcuts="PageDown">›</button>
        <button class="school-progress" data-school-follow aria-keyshortcuts="G"></button>
        <button class="school-lens" data-school-zoom aria-keyshortcuts="V" disabled></button>
        <div id="school-walk-help">
          <span class="school-key-hint">↑ ↓ ← → / WASD · </span>${copy('點地面或拖動走路', 'Tap or drag to walk')}
        </div>
        <div class="sr-only" data-school-announce role="status"></div>
      </div>
      <footer class="school-tray" aria-label="${copy('校園活動', 'School activities')}"></footer>
    </div>
    <section id="school-places" aria-labelledby="school-places-title" hidden>
      <div class="school-map-card">
        <header>
          <h2 id="school-places-title">${copy('校園遊記', 'School tour')}</h2>
          <button data-school-back aria-label="${copy('返回', 'Back')}">×</button>
        </header>
        <p>${copy('遊戲場景，並非真實平面圖。', 'A game tour, not a floor plan.')}</p>
        <nav aria-label="${copy('揀選地點', 'Choose a stop')}"></nav>
        <p class="school-passport"></p>
      </div>
    </section>
    <div id="school-game" hidden></div>`;
  const trip = get('.school-trip'), places = get('#school-places'), placeButton = get('[data-school-places]');
  const field = get('.school-field'), progress = get('.school-progress'), marker = get('.school-star');
  const host = get('#school-game'), status = get('.school-status'), tray = get('.school-tray');
  const lens = get('[data-school-zoom]');
  let zoom;
  function updateZoom() {
    const close = zoom ?? field.clientWidth / field.clientHeight < .95;
    lens.disabled = !view || failed;
    lens.setAttribute('aria-pressed', String(close));
    lens.innerHTML = close ? '− ' + copy('全景', 'Wide') : '+ ' + copy('近看', 'Zoom');
  }
  function switchZoom() {
    if (lens.disabled) return;
    zoom = lens.getAttribute('aria-pressed') !== 'true';
    view.zoom(zoom);
    updateZoom();
    focus(field);
  }
  const current = () => stops[roomIndex][0];
  const where = () => get('.school-location h2').textContent;
  const listener = (selector, fn) => listen(get(selector), 'click', fn);
  const activityKey = id => current() + '/' + id;
  const available = () => !disposed && !game && places.hidden;
  const canvas = renderer.domElement;

  function updateStars() {
    const found = stars.has(current());
    progress.classList.toggle('is-found', found);
    progress.disabled = !view || failed || found;
    progress.innerHTML = `<span aria-hidden="true">${found ? '★' : '☆'}</span> ${stars.size} / ${stops.length}`;
    const text = stars.size === stops.length ? copy('七星集齊！', 'All seven stars!')
      : found ? copy('找到星星！', 'Star found!') : copy('走到星星旁', 'Walk to the star');
    progress.setAttribute('aria-label', text + ' ' + progress.textContent);
    progress.title = text + (found ? '' : ' (G)');
    if (found) progress.innerHTML += '<b>' + text + '</b>';
  }

  function collect() {
    stars.add(current());
    updateStars();
    get('[data-school-announce]').textContent = where() + ' ' + progress.getAttribute('aria-label');
    onChime();
  }

  function drawTray() {
    const choices = listSchoolActivities(current(), lang);
    const english = listSchoolActivities(current(), 'en');
    tray.innerHTML = choices.map(({ id, label }, n) =>
      `<button data-school-activity="${id}" aria-keyshortcuts="${n + 1}">
        <kbd>${n + 1}</kbd><b>${lines(label, english[n].label)}</b>
        <i aria-hidden="true">${played.has(activityKey(id)) ? '✓' : '▶'}</i>
      </button>`).join('');
    activityButtons = [...tray.children];
  }

  // Keep the itinerary and all activities usable even after a context loss,
  // missing art chunk or driver error. Never leave an opaque dead canvas.
  function notice(message) {
    status.textContent = message;
    status.hidden = !message;
  }
  function unavailable() {
    failed = true;
    view?.reset();
    marker.hidden = true;
    notice(copy('暫停立體畫面，仍可選地點及玩遊戲。', '3D paused. You can still choose places and play.'));
    updateZoom();
    updateStars();
  }
  function showRoom() {
    if (!view || disposed) return;
    if (renderer.getContext().isContextLost()) { unavailable(); return; }
    try {
      failed = false;
      view.enter(current(), stars.has(current()));
      updateZoom();
      notice('');
      updateStars();
    } catch { unavailable(); }
  }
  function go(index) {
    roomIndex = (index + stops.length) % stops.length;
    const [id, zh, en] = stops[roomIndex];
    trip.dataset.schoolRoom = id;
    get('[data-school-number]').textContent = String(roomIndex + 1).padStart(2, '0');
    get('.school-location h2').innerHTML = lines(zh, en);
    field.setAttribute('aria-label', copy(zh, en));
    drawTray();
    updateStars();
    showRoom();
    focus(field);
  }

  function itinerary(open) {
    view?.reset();
    places.hidden = !open;
    trip.inert = open;
    placeButton.setAttribute('aria-expanded', String(open));
    if (!open) {
      focus(placeButton);
      return;
    }
    const nav = get('#school-places nav');
    nav.innerHTML = stops.map(([id, zh, en, icon], index) =>
      `<button data-stop="${id}" aria-current="${index === roomIndex}">
        <span aria-hidden="true">${icon}</span><b>${lines(zh, en)}</b>
        <i aria-hidden="true">${stars.has(id) ? '★' : '☆'}</i>
      </button>`).join('');
    get('.school-passport').textContent = '★ ' + stars.size + ' / 7   ·   ' +
      copy('已完成活動', 'Activities completed') + ': ' + played.size;
    nav.children[roomIndex].focus();
  }

  function closeGame() {
    if (!game) return;
    const { id, destroy } = game;
    game = null;
    try { destroy?.(); } finally {
      host.hidden = true;
      host.replaceChildren();
      trip.hidden = false;
      if (!disposed) {
        drawTray();
        view?.resize();
        focus(activityButtons.find(el => el.dataset.schoolActivity === id) || field);
      }
    }
  }

  async function play(id) {
    if (!available()) return;
    view?.reset();
    const ticket = { id };
    game = ticket;
    trip.hidden = true;
    host.hidden = false;
    host.innerHTML = `<div class="school-wait"><p role="status">${copy('準備活動…', 'Getting ready…')}</p>
      <button>${copy('返回', 'Back')}</button></div>`;
    const back = host.querySelector('button');
    back.onclick = closeGame;
    focus(back);
    try {
      const { mountSchoolGame } = await import('./games.js');
      if (disposed || game !== ticket) return;
      ticket.destroy = mountSchoolGame({
        root: host, roomId: current(), activityId: id, lang, language: settings.language,
        soundOn: settings.effectsVolume > 0, volume: settings.effectsVolume, reducedMotion,
        onExit: () => { if (game === ticket) closeGame(); },
        onComplete: () => { if (game === ticket) played.add(activityKey(id)); },
      });
    } catch {
      if (game !== ticket || disposed) return;
      closeGame();
      notice(copy('未能開啟活動，請再試。', 'Could not open activity. Please try again.'));
    }
  }

  function findStar() {
    if (!view || failed || stars.has(current())) return;
    focus(field);
    view.followStar();
  }
  listener('[data-school-exit]', onExit);
  listener('[data-school-places]', () => itinerary(true));
  listener('[data-school-back]', () => itinerary(false));
  listener('[data-school-prev]', () => go(roomIndex - 1));
  listener('[data-school-next]', () => go(roomIndex + 1));
  listener('.school-progress', findStar);
  listener('.school-star', findStar);
  // A tap immediately after steering can have pointer events but no synthetic
  // click on touch browsers. Route that tap too, without treating a drag as one.
  let starTouch;
  listen(marker, 'pointerdown', e => {
    if (e.pointerType === 'touch' && e.isPrimary) starTouch = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  listen(marker, 'pointercancel', () => { starTouch = null; });
  listen(marker, 'pointerup', e => {
    if (e.pointerId !== starTouch?.id) return;
    const tap = Math.hypot(e.clientX - starTouch.x, e.clientY - starTouch.y) < 10;
    starTouch = null;
    if (tap) findStar();
  });
  listener('[data-school-zoom]', switchZoom);
  listen(places, 'click', e => {
    const button = e.target.closest('[data-stop]');
    if (!button) return;
    itinerary(false);
    go(stops.findIndex(([id]) => id === button.dataset.stop));
  });
  listen(tray, 'click', e => {
    const target = e.target.closest('button');
    if (target) void play(target.dataset.schoolActivity);
  });
  listen(root, 'keydown', event => {
    const { code, repeat } = event;
    if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
    if (game) {
      if (!game.destroy && code === 'Escape') { event.preventDefault(); closeGame(); }
      return;
    }
    if (code === 'Escape' || code === 'KeyM') {
      event.preventDefault();
      if (!repeat) {
        if (!places.hidden) itinerary(false);
        else if (code === 'Escape') onExit();
        else itinerary(true);
      }
      return;
    }
    if (!places.hidden) {
      if (code.startsWith('Arrow')) {
        event.preventDefault();
        const options = [...places.querySelectorAll('[data-stop]')];
        const step = code === 'ArrowRight' || code === 'ArrowDown' ? 1 : -1;
        options[(options.indexOf(document.activeElement) + step + options.length) % options.length].focus();
      }
      return;
    }
    if (moveKey.test(code)) {
      event.preventDefault();
      focus(field);
      if (!failed) view?.key(code, true);
      return;
    }
    if (repeat) return;
    if (code === 'PageUp' || code === 'PageDown') {
      event.preventDefault();
      go(roomIndex + (code === 'PageUp' ? -1 : 1));
    } else if (code === 'KeyV') {
      event.preventDefault();
      switchZoom();
    } else if (code === 'KeyG') {
      event.preventDefault();
      findStar();
    } else if (/^(Digit|Numpad)[123]$/.test(code)) {
      event.preventDefault();
      activityButtons[Number(code.at(-1)) - 1]?.click();
    } else if (event.target === field && ['Enter', 'NumpadEnter', 'Space'].includes(code)) {
      event.preventDefault();
      activityButtons[0]?.click();
    }
  });
  listen(window, 'keyup', e => { if (moveKey.test(e.code)) view?.key(e.code, false); });
  listen(window, 'blur', () => view?.reset());
  listen(document, 'visibilitychange', () => { if (document.hidden) view?.reset(); });
  listen(canvas, 'webglcontextlost', unavailable);
  listen(canvas, 'webglcontextrestored', showRoom);
  const observer = new ResizeObserver(() => {
    if (!field.clientHeight) return;
    view?.resize();
    updateZoom();
  });
  observer.observe(field);
  listen(window, 'resize', () => view?.resize());
  go(0);
  notice(copy('繪製校園中…', 'Drawing the campus…'));
  import('./view.js').then(({ createSchoolView }) => {
    if (disposed) return;
    view = createSchoolView({ renderer, variant, field, marker, reducedMotion, onStar: collect });
    showRoom();
  }).catch(() => { if (!disposed) unavailable(); });

  return {
    render(dt) {
      if (view && available() && !failed) {
        try { view.render(dt); } catch { unavailable(); }
      }
    },
    dispose() {
      disposed = true;
      abort.abort();
      observer.disconnect();
      try { closeGame(); } finally { view?.dispose(); }
    },
  };
}
