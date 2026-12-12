import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CHARACTER_VARIANTS, createGirl } from './js/character.js';
import { createLightBudget, createNpcDetails, occlusionShaderTemplates } from './js/systems/walking-detail.js';
import { createPolaroids } from './js/systems/polaroids.js';

test('all five distant NPCs retain geometry and root identity, with a single body draw', () => {
  const bind = createNpcDetails();
  for (const variant of CHARACTER_VARIANTS) {
    const npc = createGirl(variant.id);
    npc.position.set(-19, 0, 83);
    npc.rotation.y = 2.1;
    const body = npc.userData.parts.body;
    const source = body.children[0].geometry.attributes.position.array;
    const before = source.slice();
    const original = new THREE.Box3().setFromObject(npc, true);
    const update = bind(npc);
    assert.equal(update(new THREE.Vector3(-19, 0, 0)), false);
    assert.equal(body.visible, false);
    const visible = [];
    npc.traverseVisible(o => { if (o.isMesh) visible.push(o); });
    assert.equal(visible.length, 1);
    assert.ok(visible[0].castShadow);
    const proxy = new THREE.Box3().setFromObject(visible[0], true);
    assert.ok(original.min.distanceTo(proxy.min) < .001);
    assert.ok(original.max.distanceTo(proxy.max) < .001);
    assert.deepEqual(source, before, 'shared avatar geometry is unchanged');
    assert.equal(update(new THREE.Vector3(-19, 0, 27)), false, 'stable on the far side');
    assert.equal(update(new THREE.Vector3(-19, 0, 32)), true, 'approach restores original');
    assert.equal(update(new THREE.Vector3(-19, 0, 27)), true, 'stable on the near side');
    assert.equal(body.visible, true);
    assert.equal(visible[0].visible, false);
    const other = createGirl(variant.id);
    bind(other)(npc.position);
    assert.equal(other.children.at(-1).geometry, visible[0].geometry);
  }
});

test('desktop light count stays constant through walks, mode switches and low quality', () => {
  const scene = new THREE.Scene();
  const focus = new THREE.Vector3();
  const chests = Array.from({ length: 12 }, (_, i) => {
    const chest = new THREE.Group();
    chest.position.set(i * 15, 0, 0);
    const light = new THREE.PointLight(0xffc83c, 8, 12);
    light.userData.decorative = true;
    chest.add(light);
    scene.add(chest);
    return chest;
  });
  scene.updateMatrixWorld();
  const budget = createLightBudget(scene, focus);
  const active = () => chests.filter(c => c.visible && c.children[0].visible);
  budget(true);
  assert.deepEqual(active(), chests.slice(0, 6));
  focus.x = 174;
  budget(true);
  assert.deepEqual(active(), chests.slice(-6));
  chests[11].visible = false;
  budget(true);
  assert.deepEqual(active(), chests.slice(5, 11));
  budget(false);
  assert.equal(active().length, 0);
  budget(true);
  assert.equal(active().length, 6);
});

test('auto-photo reuses the normal frame and bounds both copies without a GPU readback', () => {
  const album = [], published = [], copies = [];
  const camera = createPolaroids(album, shot => published.push(shot.name));
  const ownerDocument = {
    createElement(tag) {
      assert.equal(tag, 'canvas');
      return {
        ownerDocument,
        setAttribute(key, value) { this[key] = value; },
        getContext(kind) {
          assert.equal(kind, '2d');
          return { drawImage(...args) { copies.push(args); } };
        },
      };
    },
  };
  const canvas = { ownerDocument, width: 864, height: 1728 };
  camera.queue('Space Museum');
  camera.capture(canvas);
  camera.capture(canvas);
  assert.equal(album.length, 1);
  assert.deepEqual(published, ['Space Museum']);
  assert.equal(copies.length, 2, 'one image and one thumbnail, no duplicate capture');
  assert.equal(copies[0][0], canvas);
  assert.deepEqual(copies[0].slice(1), [0, 0, 384, 768]);
  assert.equal(copies[1][0], album[0].image);
  assert.equal(album[0].thumbnail.width, 60);
  assert.equal(album[0].thumbnail.height, 120);
  assert.equal(album[0].image['aria-label'], 'Space Museum');
  camera.queue('DGJS');
  camera.clear();
  camera.capture(canvas);
  assert.equal(album.length, 0);
  assert.deepEqual(published, ['Space Museum']);
});

test('unavailable canvas does not lose the photo award or break play', () => {
  const album = [];
  const camera = createPolaroids(album, shot => assert.equal(shot.image, undefined));
  camera.queue('Clock Tower');
  camera.capture({ ownerDocument: { createElement() { throw new Error('unavailable'); } } });
  assert.equal(album[0].name, 'Clock Tower');
});
test('first building fade is prepared for both sides, including vertex-colored landmarks', () => {
  const templates = occlusionShaderTemplates();
  const variants = [];
  templates.traverse(o => {
    if (!o.isMesh) return;
    assert.equal(o.material.transparent, true);
    assert.equal(o.material.depthWrite, false);
    variants.push([o.material.side, o.material.vertexColors]);
  });
  assert.deepEqual(variants, [
    [THREE.FrontSide, false], [THREE.FrontSide, true],
    [THREE.BackSide, false], [THREE.BackSide, true],
  ]);
  templates.traverseVisible(() => assert.fail('shader preparation must add no visible geometry'));
});
