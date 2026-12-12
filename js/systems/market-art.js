// Original inline vector art. Inputs are trusted game constants only; no user
// text, external images, icon fonts, or per-frame drawing.
const svg = art => '<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">' + art + '</svg>';
export const tramArt = `<path d="M49 22 29 6h-8" fill="none" stroke="#183b4d" stroke-width="4" stroke-linecap="round"/>
  <rect x="24" y="83" width="55" height="12" rx="6" fill="#183b4d"/>
  <rect x="14" y="17" width="72" height="69" rx="10" fill="#0a755b" stroke="#184450" stroke-width="4"/>
  <path fill="#fff5cd" d="M16 28h68v41H16z"/>
  <path fill="#22506a" d="M21 32h16v13H21zm21 0h16v13H42zm21 0h16v13H63zM21 52h25v13H21zm30 0h28v13H51z"/>
  <rect x="38" y="20" width="24" height="7" rx="3" fill="#ffe071"/>
  <path d="M19 74h62" stroke="#ffe071" stroke-width="3"/>
  <circle cx="50" cy="76" r="6" fill="#fff" stroke="#19415a" stroke-width="3"/>`;
export const tramIcon = svg(tramArt);
export const stopIcon = svg(`<path d="M50 47v45M33 91h34" stroke="#1d414b" stroke-width="8" stroke-linecap="round"/>
  <circle cx="50" cy="37" r="30" fill="#b93735" stroke="#fff9e4" stroke-width="5"/>
  <path fill="white" d="M32 33h20V21l17 16-17 17V41H32z"/>`);
export const blocks = [
  svg(`<path d="M18 85V30l25-14 26 14v55Z" fill="#e4af67"/><path d="M47 18v67h22V31Z" fill="#c87957"/>
    <path stroke="#fff5d9" stroke-width="7" stroke-dasharray="7 5" d="M24 42h41M24 56h41M24 70h41"/>
    <path fill="#568f80" d="M17 77h56v12H17z"/>`),
  svg(`<path d="M26 88V38l23-8V9l23 15v64Z" fill="#71a9af"/>
    <path stroke="#fff" fill="none" stroke-width="4" d="M50 11v77L28 41l41 43V25L28 81"/>
    <path d="M14 88h72" stroke="#48837b" stroke-width="6"/>`),
  svg(`<path d="M11 88h78V44H11Z" fill="#fae6b2"/><path d="M23 58h22v30H23zm33 0h20v18H56z" fill="#66938d"/>
    <path d="M12 23h76l9 26H3Z" fill="#d87153"/><path d="m30 23-4 26m24-26v26m20-26 4 26" stroke="#fff2cf" stroke-width="9"/>`),
];

export function railArt(corner) {
  const d = corner ? 'M50 -2V0Q50 50 100 50H102' : 'M50 -2V102';
  return svg(`<g fill="none" stroke="#67493b">
    <path d="${d}" stroke-width="33" stroke-dasharray="5 7"/>
    <path d="${d}" stroke-width="22" stroke="#384750"/>
    <path d="${d}" stroke-width="17" stroke="currentColor"/>
    <path d="${d}" stroke-width="5" stroke="#fff6ce" stroke-dasharray="4 6"/>
  </g>`);
}

// The six dishes use different silhouettes as well as colours. The names
// are read aloud on open, never while a lid is still closed.
const food = {
  shrimp: `<path d="M15 62Q10 43 29 33Q59 14 83 48Q93 71 64 75Q30 83 15 62" fill="#fff9ee"/>
    <path d="M23 56Q31 77 67 67Q79 60 77 45Q45 47 23 56" fill="#f8b19b" stroke="none"/>
    <path d="M17 52Q26 47 23 38M29 54Q39 47 35 31M44 54Q51 44 48 28M59 52Q66 43 62 31M72 51Q79 46 77 40" fill="none" stroke="#c58060"/>`,
  siumai: `<path d="M18 39Q9 45 18 53L24 76Q49 87 76 76L82 52Q95 33 72 32" fill="#fbb32a"/>
    <path d="M18 48Q12 15 40 26Q52 12 67 28Q94 25 82 53L60 51Q46 67 35 51Z" fill="#ffdc51"/>
    <ellipse cx="50" cy="39" rx="25" ry="12" fill="#ee9d65"/>
    <path d="M27 56l5 14m9-11 2 17m15-17-1 17m16-19-5 14" stroke="#bf6718"/>
    <path d="M40 37h7m4-5h7m-7 10h6" stroke-width="7" stroke="#d84422"/>`,
  bun: `<path d="M14 60Q13 43 25 37Q29 22 45 23Q58 12 69 29Q83 30 86 51Q93 79 52 81Q13 79 14 60Z" fill="#fffcea"/>
    <path d="m27 44 10-7 9 7 6-11 16 11-13 3-5 12-9-11Z" fill="#bc5a36"/>
    <path d="M23 63Q42 80 74 65" stroke="#ecc898" fill="none" stroke-width="7"/>`,
  tart: `<path d="M13 42H87L77 67Q50 88 23 67Z" fill="#c87c33"/>
    <path d="m36 57 3 17m22-17-3 17m-9-13v14" fill="none" stroke="#f7bd69"/>
    <ellipse cx="50" cy="43" rx="38" ry="24" fill="#fcba54"/>
    <ellipse cx="50" cy="43" rx="29" ry="16" fill="#ffdb39"/>
    <path d="M33 42q2-7 16-7" fill="none" stroke="#fffcce" stroke-width="5"/>`,
  rice: `<path d="M12 46 44 20l37 13 7 25-29 24-39-10Z" fill="#37694a"/>
    <path d="M12 46 44 20l37 13-31 26Z" fill="#8eb455"/>
    <path d="m21 40 37 10M31 32l37 10M18 46l25 17" stroke="#285940"/>
    <path d="m29 30 38 13 8 24M32 76l-5-24 33-27" fill="none" stroke="#f7d16f" stroke-width="4"/>`,
  roll: `<g transform="rotate(-28 50 50)"><rect x="16" y="25" width="70" height="25" rx="8" fill="#f7ad42"/>
    <rect x="12" y="50" width="70" height="25" rx="8" fill="#ffca5d"/>
    <path d="m42 25 14 24m-19 2 14 24" stroke="#c27832"/>
    <path d="M33 32h28m-31 27h25" stroke="#ffe295" stroke-width="4"/>
    <ellipse cx="23" cy="37" rx="7" ry="11" fill="#b56736"/><ellipse cx="19" cy="63" rx="7" ry="11" fill="#ae6234"/>
    <path d="M21 40l5-4m-9 30 5-5" stroke="#94b443" stroke-width="4"/></g>`,
};

export function basket(dish) {
  return svg(`<circle cx="50" cy="52" r="46" fill="#b86929" stroke="#904517" stroke-width="3"/>
    <circle cx="50" cy="48" r="45" fill="#ffda8a" stroke="#985524" stroke-width="3"/>
    <circle cx="50" cy="48" r="37" fill="${dish ? '#fff5cf' : '#e9a853'}" stroke="#b97833" stroke-width="3"/>
    ${dish ? `<g stroke="#753f24" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round">${food[dish]}</g>`
      : `<g fill="none" stroke="#bc7533" stroke-width="4" transform="rotate(45 50 48)">
          <path d="M21 29h58M16 42h68M16 55h68M21 68h58M30 19v58M43 14v68M57 14v68M70 19v58"/>
          <path d="M23 35h54M15 49h70M20 62h60" stroke="#f9c576"/>
        </g>`}
  `);
}
