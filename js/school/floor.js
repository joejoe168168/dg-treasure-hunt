// A compact fictional diorama, not a floor plan. Move by keyboard/drag or
// tap once: on touch, route around the furniture rather than through it.
export function makeFloor({ bounds, obstacles = [], spawn, hotspot }) {
  const { minX, maxX, minZ, maxZ } = bounds;
  const blocks = obstacles.map(({ x, z, w, d }) => ({
    x1: x - w / 2 - .22, x2: x + w / 2 + .22,
    z1: z - d / 2 - .22, z2: z + d / 2 + .22,
  }));
  const clear = (x, z) => x >= minX && x <= maxX && z >= minZ && z <= maxZ &&
    !blocks.some(b => x > b.x1 && x < b.x2 && z > b.z1 && z < b.z2);
  const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

  // Exact segment vs. padded obstacle. Smoothing a tap route must not cut
  // a corner even if the two endpoint samples themselves are unobstructed.
  function direct(a, b) {
    const dx = b.x - a.x, dz = b.z - a.z;
    for (const box of blocks) {
      if (!dx && (a.x <= box.x1 || a.x >= box.x2)) continue;
      if (!dz && (a.z <= box.z1 || a.z >= box.z2)) continue;
      const ax = dx ? (box.x1 - a.x) / dx : -Infinity;
      const bx = dx ? (box.x2 - a.x) / dx : Infinity;
      const az = dz ? (box.z1 - a.z) / dz : -Infinity;
      const bz = dz ? (box.z2 - a.z) / dz : Infinity;
      if (Math.max(0, Math.min(ax, bx), Math.min(az, bz)) <
          Math.min(1, Math.max(ax, bx), Math.max(az, bz))) return false;
    }
    return true;
  }

  // Only allocate a grid for taps that actually need a detour. Fewer than
  // 1,600 samples per room, no per-frame searches, no unbounded loops.
  let cells;
  function grid() {
    if (cells) return cells;
    cells = [];
    const cols = Math.ceil((maxX - minX) / .38);
    const rows = Math.ceil((maxZ - minZ) / .38);
    for (let row = 0; row <= rows; row++) {
      for (let col = 0; col <= cols; col++) {
        const x = minX + (maxX - minX) * col / cols;
        const z = minZ + (maxZ - minZ) * row / rows;
        const node = clear(x, z) ? { x, z, edges: [] } : null;
        if (node) {
          for (const other of [col && cells.at(-1), row && cells.at(-cols - 1)]) {
            if (other && direct(node, other)) {
              other.edges.push(node);
              node.edges.push(other);
            }
          }
        }
        cells.push(node);
      }
    }
    cells = cells.filter(Boolean);
    return cells;
  }

  function nearest(target, visibleFrom) {
    let best, shortest = Infinity;
    for (const node of grid()) {
      const d = distance(node, target);
      if (d < shortest && (!visibleFrom || direct(visibleFrom, node))) {
        best = node;
        shortest = d;
      }
    }
    return best;
  }

  function route(start, target) {
    const end = { x: Math.min(maxX, Math.max(minX, target.x)), z: Math.min(maxZ, Math.max(minZ, target.z)) };
    const valid = clear(end.x, end.z);
    if (valid && direct(start, end)) return [end];
    const seed = nearest(start, start);
    if (!seed) return [];
    let goal = seed;
    const from = new Map([[seed, null]]);
    const queue = [seed];
    for (const node of queue) {
      if (valid && direct(node, end)) {
        goal = end;
        from.set(end, node);
        break;
      }
      if (distance(node, end) < distance(goal, end)) goal = node;
      for (const next of node.edges) {
        if (!from.has(next)) {
          from.set(next, node);
          queue.push(next);
        }
      }
    }
    const steps = [];
    for (let cursor = goal; cursor; cursor = from.get(cursor)) {
      if (steps.length > 1 && direct(cursor, steps[1])) steps.shift();
      steps.unshift({ x: cursor.x, z: cursor.z });
    }
    while (steps.length > 1 && direct(start, steps[1])) steps.shift();
    return steps;
  }

  // Axis separation lets the avatar slide along benches and pool edges.
  function slide(position, dx, dz) {
    if (clear(position.x + dx, position.z)) position.x += dx;
    if (clear(position.x, position.z + dz)) position.z += dz;
  }

  const start = clear(spawn.x, spawn.z) ? spawn : nearest(spawn);
  if (!start) throw new Error('This room has no open floor');
  const star = route(start, hotspot || { x: 0, z: -2 }).at(-1) || start;
  return { start: { x: start.x, z: start.z }, star, route, clear, direct, slide };
}
