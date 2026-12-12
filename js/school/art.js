// Original 3D pop-up-book reimaginings, not an accurate campus map. Photo
// references: https://www.dgjs.edu.hk/?cat=5 and the public galleries noted
// above each builder. No photos, school recordings, real people, live data,
// external fetches or imported models — only the selected room is built.
import { schoolKit } from './art-kit.js';
import { courtyard, garden } from './art-gardens.js';
import { court, roof } from './art-sports.js';
import { hall, pool, treeOfLife } from './art-inside.js';

const builders = { tree: treeOfLife, roof, pool, court, garden, hall, courtyard };

export function createSchoolRoom(roomId, THREE) {
  if (!Object.hasOwn(builders, roomId)) throw new RangeError('Unknown school room');
  const kit = schoolKit(THREE, roomId);
  const hotspot = builders[roomId](kit);
  // The tour host disposes the returned group's geometry and shared material
  // when leaving the room. Only the player's feet collide, not tall foliage.
  return {
    ...kit.finish(),
    bounds: { minX: -8.46, maxX: 8.46, minZ: -5.22, maxZ: 5.49 },
    spawn: { x: 0, z: roomId === 'pool' ? 4.94 : 3.86 },
    camera: { height: 13, distance: 18, targetY: 2.25 },
    hotspot,
  };
}
