// X increases east and Z increases south. This one reclaimed apron extends
// the western promenade; the old ferry approaches on both banks stay put.
export const WEST_PARK = Object.freeze({ minX: -104, maxX: -58, seaZ: 201, shoreZ: 216 });

export function waterBarriers() {
  const { minX, maxX, seaZ, shoreZ } = WEST_PARK;
  return [
    { minX: -140, maxX: 140, minZ: 130.2, maxZ: seaZ - 0.2, lowOnly: true },
    { minX: -140, maxX: minX + 0.2, minZ: seaZ - 0.2, maxZ: shoreZ - 0.2, lowOnly: true },
    { minX: maxX - 0.2, maxX: 140, minZ: seaZ - 0.2, maxZ: shoreZ - 0.2, lowOnly: true },
  ];
}

const island = z => z >= WEST_PARK.seaZ;

// A direct line across water is never a walkable shortcut. Clear nearby goals
// on this shore before guiding the player to a crossing for the other shore.
export function nearestChest(player, chests) {
  let best = null, bestDistance = Infinity, sameShore = false;
  for (const chest of chests) {
    if (chest.userData.opened || chest.userData.active === false) continue;
    const p = chest.position;
    const local = island(p.z) === island(player.z);
    if (sameShore && !local) continue;
    const distance = (p.x - player.x) ** 2 + (p.z - player.z) ** 2;
    if ((local && !sameShore) || distance < bestDistance) {
      best = chest;
      bestDistance = distance;
      sameShore = local;
    }
  }
  return best;
}

// Approach from the station's walkable spawn side, inside its 6 m prompt.
// Central's return spawn is 6.2 m from its booth, just outside that prompt.
// A destination pin survives both MTR and ferry travel.
export function nextCrossing(player, target, stations, piers) {
  const fromIsland = island(player.z);
  if (fromIsland === island(target.z)) return null;
  let crossing = null, best = Infinity;
  for (const pier of piers) {
    if (island(pier.z) !== fromIsland) continue;
    const d = (pier.x - player.x) ** 2 + (pier.z - player.z) ** 2;
    if (d < best) {
      best = d;
      crossing = { x: pier.x, z: pier.z, hint: fromIsland ? '天星小輪 → 尖沙咀 Ferry to TST' : '天星小輪 → 中環 Ferry to Central' };
    }
  }
  for (const station of stations) {
    if (station.isHarbour !== fromIsland) continue;
    const x = Math.max(station.x - 5, Math.min(station.x + 5, station.spawnX));
    const d = (x - player.x) ** 2 + (station.spawnZ - player.z) ** 2;
    if (d < best) {
      best = d;
      crossing = { x, z: station.spawnZ, hint: fromIsland ? '港鐵 → 九龍 MTR to Kowloon' : '港鐵 → 中環 MTR to Central' };
    }
  }
  return crossing;
}
