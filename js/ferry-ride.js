// Star Ferry harbour illustration and the short, interruptible boarding sequence.
// Geography/livery reference only: https://www.starferry.com.hk/en/pier
// The scene is original vector artwork. No third-party images, fonts or audio.
const PLACES = {
  kowloon: ['尖沙咀天星碼頭', 'Tsim Sha Tsui Pier'],
  central: ['中環七號碼頭', 'Central Pier 7'],
  promenade: ['尖沙咀海濱', 'Tsim Sha Tsui Promenade'],
};
const COPY = {
  title: ['天星小輪', 'Star Ferry'],
  subtitle: ['維多利亞港 · 渡海船票', 'Victoria Harbour · Crossing ticket'],
  boarding: ['正在登船', 'Boarding'],
  sailing: ['橫渡維港', 'Crossing the harbour'],
  docking: ['即將靠岸', 'Pulling into the pier'],
  skip: ['跳過航程', 'Skip crossing'],
  promenade: ['遊戲捷徑，並非實際碼頭', 'Game shortcut, not a real pier'],
  map: ['從地圖前往登船碼頭', 'Map shortcut to the departure pier'],
  stamp: ['維港渡輪印章 +30 分', 'Harbour Ferry stamp +30 pts'],
};
const schedule = {
  full: { sail: 490, dock: 2340, finish: 3070 },
  reduced: { sail: 360, dock: 850, finish: 1380 },
};
function localized([zh, en], language) {
  return language === 'en' ? en : language === 'zh-HK' ? zh : zh + ' · ' + en;
}

const sceneArt = String.raw`
  <svg viewBox="0 0 960 408" aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="sf-sky" x2=".14" y2="1">
        <stop stop-color="#173b62"/><stop offset=".6" stop-color="#408a9a"/>
        <stop offset="1" stop-color="#ffcc9d"/>
      </linearGradient>
      <linearGradient id="sf-sea" x2=".13" y2="1">
        <stop stop-color="#477f87"/><stop offset=".29" stop-color="#256974"/><stop offset="1" stop-color="#073e57"/>
      </linearGradient>
      <linearGradient id="sf-trail" x2="1" y2=".3">
        <stop stop-color="#d3fff4" stop-opacity=".07"/><stop offset=".66" stop-color="#d3fff4" stop-opacity=".6"/>
        <stop offset="1" stop-color="#f4fff3" stop-opacity=".96"/>
      </linearGradient>
      <linearGradient id="sf-hull" x2=".1" y2="1">
        <stop stop-color="#418364"/><stop offset=".48" stop-color="#155d4b"/><stop offset="1" stop-color="#0c3a3e"/>
      </linearGradient>
      <linearGradient id="sf-windows" x2=".24" y2="1">
        <stop stop-color="#173b4f"/><stop offset=".45" stop-color="#376274"/><stop offset="1" stop-color="#092d40"/>
      </linearGradient>
      <linearGradient id="sf-ifc" x2="1" y2=".2">
        <stop stop-color="#2e536a"/><stop offset=".58" stop-color="#4f7a86"/><stop offset="1" stop-color="#2c5668"/>
      </linearGradient>
      <pattern id="sf-wall" width="16" height="8" patternUnits="userSpaceOnUse">
        <path fill="none" stroke="#615868" stroke-opacity=".4" d="M0 8h16M9 0v8"/>
      </pattern>
      <pattern id="sf-harbour-glint" width="118" height="29" patternUnits="userSpaceOnUse">
        <path d="M6 11h25m49 13h26M48 5h15" stroke="#bae1d2" stroke-opacity=".23" stroke-linecap="round"/>
      </pattern>
    </defs>
    <path fill="url(#sf-sky)" d="M0 0h960v240H0z"/>
    <circle cx="397" cy="100" r="42" fill="#ffe4b4"/>
    <circle cx="397" cy="100" r="56" fill="none" stroke="#ffe4b4" opacity=".19"/>
    <path fill="#d0c4bf" opacity=".37" d="M0 92c37 5 72-6 110-16 43-11 85-8 113 1 17 5 54 2 92-6-20 13-49 17-83 14-70-7-105 25-232 14zM543 47c32-4 63-16 116-16 87 0 104 19 170 16 53-2 72-10 131-9v13c-111 15-171 8-230 1s-107-11-187-5z"/>
    <path fill="#2e6779" d="M0 180q62-5 133-54 25-15 61-16 47-1 107 47 59 27 139 29 62-2 103-30 57-36 104-28 39-3 96-47 34-28 82-16l53 33q36 23 82 16v124H0z"/>
    <path fill="#20586b" opacity=".86" d="M0 192q27-21 66-8l107 22 72-14 109 18q90 8 147-13l111-13q71-21 158-65 36-16 64-1l58 38q33 13 68 4v69H0z"/>
    <path fill="#abc4bc" opacity=".26" d="M0 202q152 2 246-17 75 36 196 20 31-5 70-16 63-9 169 10 151 27 279-43v72H0z"/>
    <path d="M54 48q9-7 17 0 8-7 17 0m144 69q8-6 15 0 7-6 15 0m221-57q11-7 23 0 11-7 22-1" fill="none" stroke="#f6e8cd" stroke-width="1.8" stroke-linecap="round" opacity=".6"/>

    <!-- Kowloon: the brick Clock Tower, the sloping Cultural Centre and low TST pier. -->
    <g>
      <path fill="#3d606e" d="M0 153h15v-39h27v84h9v-63h20v34h8v-20h45v44h40v-51h25v-14h21v69h57v-19h15v58H0z"/>
      <path fill="#988471" d="M2 192l42-35h43l66 22v46H2z"/>
      <path fill="#645965" d="M6 204l48-38h31l58 18v39H6z"/>
      <path fill="#d7b197" opacity=".68" d="M19 195l38-28h7l-23 28zm44 0 8-28h9l17 28zm43 0-18-27 48 17v10z"/>
      <path fill="#463f4f" d="M117 226h48v-13h-7v-71h-34v72h-7z"/>
      <path fill="#af765e" d="M123 144h36v72h-36z"/>
      <path fill="url(#sf-wall)" d="M123 144h36v72h-36z"/>
      <path fill="#dcbfa2" d="M121 143h40v6h-40zM124 172h34v4h-34zm1 27h32v3h-32z"/>
      <path fill="#dabba0" d="M129 141v-15q0-10 12-18 12 8 12 18v15z"/>
      <path fill="#7b5a53" d="M131 126h20l-4-6-1-6-5-6-5 6-1 6z"/>
      <path d="M141 100v10" stroke="#634b4f" stroke-width="2"/>
      <circle cx="141" cy="158" r="9" fill="#f5e6ba" stroke="#675056" stroke-width="2"/>
      <path d="M141 151v7l4 3" stroke="#463f47" stroke-width="1.8" fill="none"/>
      <path d="M136 184h3v12h-3zm7 0h3v12h-3z" fill="#695158"/>
      <path fill="#224b5e" d="M0 223h186l37-10h74l34 16v15H0z"/>
      <path d="M185 217h113v19H185z" fill="#efdfbb"/>
      <path d="M176 219l29-16h78l23 16z" fill="#1a564c"/>
      <path d="M194 223h94m-88 0v12m17-12v12m17-12v12m17-12v12m17-12v12m17-12v12" stroke="#577d7a" stroke-width="2"/>
      <path d="M0 233h334v5H0z" fill="#4e6670"/>
    </g>

    <!-- Hong Kong Island: Peak ridgeline, IFC, Bank of China tower, Pier 7 and the Wheel. -->
    <g>
      <path fill="#234857" d="M525 220h62v-39h27v14h15v-46h25v27h38v23h19v-47l17-6v-13h17v70h15v-27h23v12h36v28h38v-62h34v45h25v-56h31v77h23v-47h13v73H525z"/>
      <path d="M632 150h17m-17 10h17m65 21h28m-28 12h28m179-37h23m-23 10h23m-23 10h23" stroke="#e4cf9f" opacity=".4"/>
      <path fill="url(#sf-ifc)" stroke="#a6c4b9" stroke-width="1.3" d="M659 208V70l4-12 9-12 11-1 9 13 4 13v137z"/>
      <path fill="none" stroke="#c4ddd1" opacity=".66" d="M672 49v158m9-158v158m7-148v147m-26-116h31m-31 20h31m-31 20h31m-31 20h31m-31 20h31m-31 20h31"/>
      <path fill="#346478" stroke="#b0c9bd" stroke-width="1.5" d="M794 211V117l47-37v36l23 18v77z"/>
      <path fill="none" stroke="#c8d8c9" stroke-width="1.8" d="M794 118l47 60 23-43-70 38 47 39V80m-20 14V76m20 6V62"/>
      <path fill="#25485b" d="M548 236v-13h88l31-10h53l26 8h214v21H546z"/>
      <path d="M773 212l1 22m22-22 1 22m21-22 1 22" stroke="#c99e7d" stroke-width="2" opacity=".7"/>
      <g fill="none" stroke="#f6dcb1" stroke-width="2">
        <circle cx="796" cy="194" r="25"/>
        <path d="M771 194h50m-25-25v50m-17-43 34 36m-34 0 34-36m-28 55 11-37 13 37"/>
        <circle cx="796" cy="194" r="3" fill="#e3a482"/>
      </g>
      <path fill="#e6d7ba" d="M641 213h117v23H641zM705 213v-26h17v26z"/>
      <path fill="#206355" d="M631 216l21-10h49l8 10zm91 0 10-10h18l16 10zm-21-27 12-8 13 8z"/>
      <circle cx="713.5" cy="196" r="4" fill="#f8edcc" stroke="#406271"/>
      <path d="M647 222h104m-98 0v15m15-15v15m15-15v15m15-15v15m15-15v15m15-15v15m15-15v15" stroke="#527c71" stroke-width="2"/>
      <path d="M574 233h386v6H574z" fill="#4e6670"/>
    </g>

    <path fill="url(#sf-sea)" d="M0 239h960v169H0z"/>
    <path fill="url(#sf-harbour-glint)" d="M0 240h960v168H0z"/>
    <path d="M280 253h220m-162 8h133m-154 13h203m-278 19h260m-161 23h114m-152 21h244m-215 30h130" stroke="#ffdca8" stroke-linecap="round" opacity=".34" stroke-width="1.6"/>
    <path d="M8 291h130m-43 48h102m-171 14h39m669-100h206m-111 40h103m-223 56h206m-38 25h72" stroke="#a6dfdc" opacity=".46" stroke-linecap="round" stroke-width="2"/>
    <path d="M0 391c64 12 119 12 195 17H0zM960 404c-134-1-229 2-326 4h326z" fill="#183e56" opacity=".82"/>
    <path d="M0 337q69-8 135-5l8-11h121l-8 7h-93l-22 19H0zM960 342q-51-5-126-20h-93l-12-10h126l13 11 92 8z" fill="#133d4e"/>
    <path d="M0 337l130-7 15-10h118m697 10-86-9-19-9H730" fill="none" stroke="#94ac9b" stroke-width="2" opacity=".7"/>
    <g class="sf-vessel-track">
      <g class="sf-wake">
        <ellipse cx="480" cy="315" rx="165" ry="10" fill="#092e42" opacity=".55"/>
        <path d="M178 352c62 0 123-28 175-34 27-3 42 0 57-4M223 344c63-6 112-33 150-33M249 325c52 0 77-22 122-21M269 353c66-18 93-19 131-33" stroke="url(#sf-trail)" stroke-width="2.6" fill="none" stroke-linecap="round"/>
        <path d="M354 310q40 11 77 7l150-1q30 2 48-9-15 14-48 15l-141 1q-57 0-86-13z" fill="#b8ece5" opacity=".7"/>
      </g>
      <g class="sf-vessel">
        <path d="M335 286l21 21q13 10 38 12h174q26-2 39-13l16-18-34 5H364z" fill="url(#sf-hull)" stroke="#0c343b" stroke-width="2"/>
        <path d="M349 298q19 7 47 8h172q26 0 43-8" fill="none" stroke="#bce0bc" opacity=".73" stroke-width="2"/>
        <path d="M363 291v-43h20v-17h27v-9h139v9h27v16h20v44z" fill="#f5ebd6" stroke="#1a4f55" stroke-width="2"/>
        <path d="M374 291v-25h210v25zM390 257v-16h178v16z" fill="url(#sf-windows)"/>
        <path d="M378 273h200m-192 14v-21m14 21v-21m14 21v-21m14 21v-21m14 21v-21m14 21v-21m14 21v-21m14 21v-21m14 21v-21m14 21v-21m14 21v-21m14 21v-21m14 21v-21m14 21v-21m14 21v-21m-176-25v16m20-16v16m20-16v16m20-16v16m20-16v16m20-16v16m20-16v16m20-16v16" stroke="#eedfbf" stroke-width="2"/>
        <path d="M398 242l12 14m22-14 12 14m24-14 12 14m26-14 12 14m24-14 12 14" stroke="#94cad0" stroke-width="3" opacity=".35"/>
        <path d="M366 262h226m-205-26h186" stroke="#40826b" stroke-width="3"/>
        <path d="M414 222v-14h25v14m83 0v-14h25v14" fill="#f6e5c4" stroke="#28505c" stroke-width="1.5"/>
        <path d="M418 212h15v7h-15zm108 0h16v7h-16z" fill="#63929a"/>
        <path d="M468 221l-3-23h27l-4 23" fill="#213b45" stroke="#143947" stroke-width="1.5"/>
        <path d="M465 197h27l-1 6h-25z" fill="#c48e72"/>
        <path d="M478 216l-3 1 1-3-3-2 4-.3 1-3 1.1 3 3.9.3-3 2 1 3z" fill="#f4d5a1"/>
        <path d="M480 197v-16m-1 0 19 4-19 5" stroke="#fbe3b6" fill="#dd9269" stroke-linejoin="round"/>
        <path d="M363 290l-22-5m255 5 23-5" stroke="#f7e7c4" stroke-linecap="round" stroke-width="4"/>
        <circle cx="369" cy="287" r="4" fill="#da8b65" stroke="#f2dfba" stroke-width="1.1"/>
        <circle cx="590" cy="287" r="4" fill="#da8b65" stroke="#f2dfba" stroke-width="1.1"/>
      </g>
    </g>
  </svg>`;

export class FerryRide {
  constructor(root, sound) {
    this.root = root;
    this.sound = sound;
    if (!root) return;
    this.document = root.ownerDocument;
    this.window = this.document.defaultView;
    this.status = root.querySelector('[data-ferry-status]');
    this.skip = root.querySelector('[data-ferry-skip]');
    this.steps = [...root.querySelectorAll('[data-ferry-step]')];
    this.skip.addEventListener('click', () => this.finish());
    root.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !this.trip) return;
      event.preventDefault();
      event.stopPropagation();
      this.finish();
    });
    this.document.addEventListener('visibilitychange', () => {
      if (this.document.hidden) this.finish();
    });
  }

  start({ pierId, viaMap, language = 'bilingual', reducedMotion = false, onArrive }) {
    if (!this.root || this.trip) return false;
    const fromCentral = pierId === 'central';
    const isPromenade = pierId === 'tst-prom';
    const origin = PLACES[fromCentral ? 'central' : isPromenade ? 'promenade' : 'kowloon'];
    const destination = PLACES[fromCentral ? 'kowloon' : 'central'];
    const txt = pair => localized(pair, language);
    const reduced = reducedMotion || this.window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = schedule[reduced ? 'reduced' : 'full'];
    const set = (key, value) => { this.root.querySelector('[data-ferry-' + key + ']').textContent = value; };
    const art = this.root.querySelector('.sf-scene');
    if (!art.firstElementChild) art.innerHTML = sceneArt;
    set('title', txt(COPY.title));
    set('subtitle', txt(COPY.subtitle));
    set('origin', txt(origin));
    set('destination', txt(destination));
    const note = this.root.querySelector('[data-ferry-note]');
    note.hidden = !isPromenade && !viaMap;
    note.textContent = isPromenade ? txt(COPY.promenade) : viaMap ? txt(COPY.map) : '';
    this.skip.textContent = txt(COPY.skip);
    this.root.dataset.direction = fromCentral ? 'kowloon' : 'central';
    this.root.classList.toggle('sf-reduced', reduced);
    this.root.style.setProperty('--sf-duration', duration.finish + 'ms');
    // The overlay starts hidden; showing a new trip rewinds the CSS animation.
    const trip = {
      timers: [], onArrive, txt,
      landing: '⚓ ' + txt(['已抵達' + destination[0] + '！', 'Arrived at ' + destination[1] + '!']),
    };
    this.trip = trip;
    this.phase(trip, 'boarding');
    this.root.classList.remove('hidden');
    this.cue(trip, reduced ? 'short' : 'voyage');
    trip.timers.push(this.window.setTimeout(() => this.phase(trip, 'sailing'), duration.sail));
    trip.timers.push(this.window.setTimeout(() => {
      if (this.trip !== trip) return;
      this.phase(trip, 'docking');
      this.cue(trip, 'dock');
    }, duration.dock));
    trip.timers.push(this.window.setTimeout(() => this.finish(trip), duration.finish));
    return true;
  }

  phase(trip, phase) {
    if (this.trip !== trip) return;
    this.root.dataset.ferryPhase = phase;
    this.status.textContent = trip.txt(COPY[phase]);
    this.steps.forEach(step => step.classList.toggle('sf-current', step.dataset.ferryStep === phase));
  }

  silence(trip) {
    try { trip.stopSound?.(); } catch { /* A closed audio context must not hold the game open. */ }
    trip.stopSound = null;
  }

  cue(trip, phase) {
    this.silence(trip);
    if (this.document.hidden || !this.sound) return;
    // AudioContext availability/autoplay differs across iOS, Chromium and offline tests.
    try { trip.stopSound = this.sound(phase); } catch { trip.stopSound = null; }
  }

  finish(trip = this.trip) {
    if (!trip || trip !== this.trip) return;
    this.trip = null;
    trip.timers.forEach(id => this.window.clearTimeout(id));
    this.silence(trip);
    this.root.classList.add('hidden');
    trip.onArrive(trip.landing, trip.landing + ' · ' + trip.txt(COPY.stamp));
  }
}
