import { shuffled } from './arcade-rules.js';

// A toy switchyard, not a navigational map. The three districts appear in
// eastbound order: https://hktramways.com/images/googleMap/HK-tram-route-map-EB.pdf
export const TRAM_STOPS = ['上環 · Sheung Wan', '中環 · Central', '金鐘 · Admiralty'];
const N = 0, E = 1, S = 2, W = 3;
const offsets = [-3, 1, 3, -1];
const flip = direction => (direction + 2) % 4;
const choose = (items, random) => items[Math.floor(random() * items.length)];

export function railEnds(tile) {
  return [tile.turn % 4, (tile.turn + (tile.corner ? 1 : 2)) % 4];
}

// Follow *actual* rail connections from the left. Never wrap at a row edge,
// and do not mark a corner as connected when its incoming rail is missing.
export function traceRails(tiles, start, end) {
  let index = start, from = W;
  const path = [];
  while (tiles[index] && !path.includes(index)) {
    const ports = railEnds(tiles[index]);
    if (!ports.includes(from)) break;
    path.push(index);
    const to = ports.find(port => port !== from);
    if (to === E && index % 3 === 2) return { path, arrived: index === end };
    if (to === W && index % 3 === 0) break;
    index += offsets[to];
    from = flip(to);
  }
  return { path, arrived: false };
}

function buildTrack(route, random) {
  const tiles = Array(9).fill(null);
  const start = route[0], end = route.at(-1);
  for (const [i, cell] of route.entries()) {
    const from = cell === start ? W : offsets.indexOf(route[i - 1] - cell);
    const to = cell === end ? E : offsets.indexOf(route[i + 1] - cell);
    const corner = flip(from) !== to;
    const period = corner ? 4 : 2;
    const goal = corner ? ((from + 1) % 4 === to ? from : to) : from % 2;
    // Every tile needs at least one turn, including the first. In particular
    // a new board never starts solved, even with a deterministic random stream.
    const turn = (goal + 1 + Math.floor(random() * (period - 1))) % period;
    tiles[cell] = { corner, turn, goal, period };
  }
  let moves = 0;
  let trace = traceRails(tiles, start, end);
  return {
    start, end, tiles,
    get moves() { return moves; },
    get trace() { return trace; },
    turn(index) {
      if (trace.arrived || !Number.isInteger(index) || !tiles[index]) return false;
      tiles[index].turn++;
      moves++;
      trace = traceRails(tiles, start, end);
      return true;
    },
    hint() {
      if (trace.arrived) return null;
      for (const index of route) {
        const { goal, turn, period } = tiles[index];
        const count = (goal - turn % period + period) % period;
        if (count) return { index, count };
      }
      return null;
    },
  };
}

export function createTramLine({ previousStart, random = Math.random } = {}) {
  const start = choose([0, 3, 6].filter(i => i !== previousStart), random);
  const mirror = route => random() < .5 ? route : route.map(i => 6 - i + 2 * (i % 3));
  const routes = [
    [start, start + 1, start + 2],
    mirror(choose([[0, 1, 4, 7, 8], [3, 4, 1, 2, 5], [0, 3, 4, 5, 8]], random)),
    mirror(choose([[0, 1, 2, 5, 4, 3, 6, 7, 8], [0, 3, 6, 7, 4, 1, 2, 5, 8],
      [3, 0, 1, 4, 7, 8, 5], [0, 1, 4, 3, 6, 7, 8]], random)),
  ];
  return routes.map(route => buildTrack(route, random));
}

// Expose artwork/labels only for open steamers. A mismatch stays visible
// until the next choice: no timers, speed penalty, or callback after exit.
export const TEA_MENU = {
  shrimp: '蝦餃 · Har gow',
  siumai: '燒賣 · Siu mai',
  bun: '叉燒包 · BBQ pork bun',
  tart: '蛋撻 · Egg tart',
  rice: '糯米雞 · Sticky rice',
  roll: '春卷 · Spring roll',
};

export function createTeaTable({ previous = [], random = Math.random } = {}) {
  const menu = shuffled(Object.keys(TEA_MENU), random);
  if (menu.slice(0, 4).every(id => previous.includes(id))) [menu[0], menu[4]] = [menu[4], menu[0]];
  const dishes = menu.slice(0, 4);
  const deck = shuffled([...dishes, ...dishes], random);
  const matched = new Set();
  const open = [];
  let moves = 0;
  return {
    dishes, size: deck.length,
    get moves() { return moves; },
    get pairs() { return matched.size / 2; },
    get complete() { return matched.size === deck.length; },
    get points() { return this.complete ? 80 + Math.max(0, 20 - 2 * (moves - dishes.length)) : 0; },
    card(index) {
      const done = matched.has(index);
      return { done, dish: done || open.includes(index) ? deck[index] : null };
    },
    pick(index) {
      if (!Number.isInteger(index) || !deck[index] || matched.has(index)) return 'ignored';
      if (open.length === 2) open.length = 0;
      if (open[0] === index) return 'ignored';
      open.push(index);
      if (open.length === 1) return 'reveal';
      moves++;
      if (deck[open[0]] !== deck[open[1]]) return 'retry';
      for (const i of open) matched.add(i);
      open.length = 0;
      return this.complete ? 'complete' : 'match';
    },
  };
}
