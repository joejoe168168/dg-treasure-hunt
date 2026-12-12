import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSchoolRoom } from './art.js';
import { makeFloor } from './floor.js';
import { disposeObject3D } from '../systems/three-dispose.js';

// Exercise the actual geometry, motion and collision contracts without a DOM,
// graphics device, network, saved games or image fixtures.
for (const id of ['tree', 'roof', 'pool', 'court', 'garden', 'hall', 'courtyard']) {
  test('school art: reachable, bounded and disposable ' + id, () => {
    const room = createSchoolRoom(id, THREE);
    const { group, spawn, hotspot, camera } = room;
    const floor = makeFloor(room);
    assert.deepEqual(floor.start, spawn);
    assert.deepEqual(floor.star, hotspot);
    assert.ok(floor.clear(hotspot.x, hotspot.z));
    assert.ok(floor.direct(spawn, hotspot), 'central approach must be clear');
    assert.ok(Math.hypot(hotspot.x - spawn.x, hotspot.z - spawn.z) > 2.5);
    if (id === 'pool') {
      assert.equal(floor.clear(0, 0), false, 'swim action only, no walking on water');
      assert.ok(Math.abs(spawn.x - hotspot.x) >= 2, 'do not cover avatar with pool marker');
    }

    // Narrow pockets behind furniture can pass a collision test but be too
    // small for a tap route. Check both ends of the garden and the far deck.
    const probes = id === 'garden'
      ? [[-6.2, -2.89], [-6.84, 5.16], [6.84, 5.16], [-5.05, 4.22], [5.05, 4.22]]
      : id === 'pool' ? [[0, -4.45], [-4.5, -4.45], [4.5, -4.45]] : [];
    for (const [x, z] of probes) {
      const route = floor.route(spawn, { x, z });
      assert.deepEqual(route.at(-1), { x, z });
      assert.ok(route.every((p, i) => floor.direct(i ? route[i - 1] : spawn, p)));
    }

    const parts = group.children.slice();
    assert.ok(parts.length <= 4, 'art-only draw budget');
    let bytes = 0, triangles = 0;
    for (const { geometry, material } of parts) {
      assert.equal(material.map, null);
      assert.equal(geometry.groups.length, 0);
      const count = geometry.attributes.position.count;
      for (const attr of Object.values(geometry.attributes)) {
        assert.equal(attr.count, count);
        assert.ok(attr.array.every(Number.isFinite));
        bytes += attr.array.byteLength;
      }
      assert.ok(geometry.index.array.every(i => i < count));
      bytes += geometry.index.array.byteLength;
      triangles += geometry.index.count / 3;
    }
    assert.ok(triangles <= 11000, 'room geometry budget');
    assert.ok(bytes <= 1024 * 1024, 'vertex and index buffer budget');
    group.updateMatrixWorld(true);
    const original = parts.map(m => m.matrix.clone());
    room.update(0.47, 1 / 60);
    group.updateMatrixWorld(true);
    assert.ok(parts.some((m, i) => !m.matrix.equals(original[i])));
    room.update(180, 1 / 30);
    assert.deepEqual(group.children, parts, 'animate existing parts, never add scene objects');
    const bounds = new THREE.Box3().setFromObject(group);
    assert.ok(bounds.max.y < camera.height && bounds.min.y > -1);
    assert.deepEqual(disposeObject3D(group), { geometries: parts.length, materials: 2, textures: 0 });
  });
}

test('reject unknown or inherited room names before allocating models', () => {
  assert.throws(() => createSchoolRoom('missing', THREE), RangeError);
  assert.throws(() => createSchoolRoom('constructor', THREE), RangeError);
});
