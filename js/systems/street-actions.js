// Prompt order and enter/exit radii in metres. Keep the smaller keyboard
// approach zones separate from the raycast's more generous click distance.
const zones = {
  chest: [3.3, 3.85], bell: [4.5, 5.05], ferry: [7.8, 8.4], gate: [2.1, 2.6], npc: [2.8, 3.35],
  dog: [2.5, 3], cat: [2.7, 3.2], mtr: [6, 6.6],
};

export class StreetActions {
  constructor(entries) {
    // Stable tie break: original registration order within a kind. Reuse the
    // scratch list as we scan the registered targets on every walking frame.
    this.entries = Object.keys(zones).flatMap(kind => entries.filter(e => e.kind === kind));
    this.nearby = [];
    this.selected = null;
    this.pinned = false;
  }

  update(position, cycle = false) {
    const list = this.nearby;
    list.length = 0;
    for (const entry of this.entries) {
      if (entry.isCompleted?.()) continue;
      const p = entry.root.position;
      const dx = p.x - position.x, dz = p.z - position.z;
      const limit = Math.min(entry.distance, zones[entry.kind][entry === this.selected ? 1 : 0]);
      if (dx * dx + dz * dz < limit * limit) list.push(entry);
    }
    const current = list.indexOf(this.selected);
    if (current === -1) this.pinned = false;
    let index = this.pinned ? current : 0;
    if (cycle && list.length > 1) {
      index = (index + 1) % list.length;
      this.pinned = true;
    }
    this.selected = list[index] || null;
    return this.selected;
  }

  target(code) {
    // T can always address a classmate in range, including behind another
    // prompt. E must never talk, nor silently trigger a different item.
    if (code === 'KeyT' && this.selected?.kind !== 'npc') {
      return this.nearby.find(entry => entry.kind === 'npc') || null;
    }
    if (code === 'KeyE' && this.selected?.kind === 'npc') return null;
    return this.selected;
  }
}
