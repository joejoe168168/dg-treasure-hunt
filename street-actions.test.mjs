import test from 'node:test';
import assert from 'node:assert/strict';
import { StreetActions } from './js/systems/street-actions.js';
import { InputController, INPUT_ACTIONS } from './js/systems/input-controller.js';

const player = { x: 0, z: 0 };
function target(kind, x = 0, z = 0) {
  return { kind, root: { position: { x, z } }, distance: 8 };
}

test('T reaches only the classmate behind an overlapping chest; E never talks or silently adopts', () => {
  const pet = target('dog'), npc = target('npc'), chest = target('chest');
  const actions = new StreetActions([pet, npc, chest]);
  assert.equal(actions.update(player), chest);
  assert.equal(actions.target('KeyT'), npc);
  assert.equal(actions.target('Enter'), chest);
  assert.equal(actions.target('KeyE'), chest);
  assert.equal(actions.update(player, true), npc);
  assert.equal(actions.target('Enter'), npc);
  assert.equal(actions.target('KeyE'), null);
  assert.equal(actions.update(player, true), pet);
  assert.equal(actions.target('KeyT'), npc);
  npc.root.position.x = 3.6;
  assert.equal(actions.update(player), pet);
  assert.equal(actions.target('KeyT'), null);
  pet.isCompleted = () => true;
  assert.equal(actions.update(player), chest);
  chest.isCompleted = () => true;
  assert.equal(actions.update(player), null);
});

test('pier choice is stable at a chest; leaving the area releases the manual selection', () => {
  const pier = target('ferry', 0, 3), chest = target('chest');
  const actions = new StreetActions([pier, chest]);
  assert.equal(actions.update(player), chest);
  assert.equal(actions.update(player, true), pier);
  assert.equal(actions.update(player), pier);
  assert.equal(actions.update({ x: 100, z: 0 }), null);
  assert.equal(actions.update(player), chest);
  assert.equal(actions.update({ x: 3.5, z: 0 }), chest);
  assert.equal(actions.update({ x: 4, z: 0 }), pier);
  assert.equal(actions.update({ x: 3.5, z: 0 }), pier);
  assert.equal(actions.update(player), chest);
});

test('the gate never masks a handbell classmate on the shuttle approach', () => {
  const npc = target('npc', 35.2, -70.2), gate = target('gate', 34, -66.5);
  const actions = new StreetActions([npc, gate]);
  assert.equal(actions.update({ x: 34, z: -71.5 }), npc);
  assert.equal(actions.update({ x: 34, z: -68.4 }), gate);
  assert.equal(actions.target('KeyT'), npc);
  assert.equal(actions.target('Enter'), gate);
  assert.equal(actions.update({ x: 34, z: -68.4 }, true), npc);
  assert.equal(actions.update({ x: 34, z: -66.5 }), gate);
  assert.equal(actions.target('KeyT'), null);
});

test('keyboard interaction never exceeds its registry limit or activates outside range', () => {
  const npc = target('npc', 2.81), station = target('mtr', 6.01);
  const actions = new StreetActions([npc, station]);
  assert.equal(actions.update(player), null);
  assert.equal(actions.target('KeyT'), null);
  npc.root.position.x = 2.79;
  assert.equal(actions.update(player), npc);
  npc.root.position.x = 3.3;
  assert.equal(actions.update(player), npc);
  npc.distance = 3;
  assert.equal(actions.update(player), null);
});

test('interaction shortcuts respect ownership, IME, modifiers and auto-repeat', () => {
  const eventWindow = new EventTarget(), eventDocument = new EventTarget();
  let open = true;
  const calls = [];
  new InputController({ eventWindow, eventDocument, canAction: () => open,
    onAction: (action, code) => calls.push([action, code]) });
  const key = (code, options) => eventWindow.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { code }, options));
  for (const code of ['KeyT', 'KeyE', 'Enter', 'NumpadEnter', 'KeyQ']) {
    key(code, { isComposing: true });
    key(code, { ctrlKey: true });
    key(code, { repeat: true });
    eventWindow.isContentEditable = true;
    key(code);
    eventWindow.isContentEditable = false;
    eventWindow.closest = selector => selector.includes('textarea') ? eventWindow : null;
    key(code);
    eventWindow.closest = undefined;
    open = false;
    key(code);
    open = true;
    key(code);
  }
  assert.deepEqual(calls, ['KeyT', 'KeyE', 'Enter', 'NumpadEnter', 'KeyQ'].map(code =>
    [code === 'KeyQ' ? INPUT_ACTIONS.cycle : INPUT_ACTIONS.interact, code]));
});
