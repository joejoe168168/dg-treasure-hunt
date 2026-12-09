import assert from 'node:assert/strict';
import test from 'node:test';
import { GAME_CONFIG } from './js/app/config.js';
import { movementInView } from './js/systems/player-movement.js';

const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-10,
  'got ' + actual + ', expected ' + expected);
const magnitude = ({ x, z }) => Math.hypot(x, z);

test('the screen axes follow every visible view yaw and remain orthogonal', () => {
  for (let i = 0; i < 24; i++) {
    const yaw = i * Math.PI / 12;
    // Perspective projection of a pitched camera yields a shortened ground vector.
    const fx = Math.sin(yaw) * .47, fz = Math.cos(yaw) * .47;
    const up = movementInView(0, 1, fx, fz, 3);
    const right = movementInView(-1, 0, fx, fz, 3);
    close(up.x, Math.sin(yaw) * 3);
    close(up.z, Math.cos(yaw) * 3);
    close(magnitude(right), 3);
    close(up.x * right.x + up.z * right.z, 0);
    close(right.x, -Math.cos(yaw) * 3);
    close(right.z, Math.sin(yaw) * 3);
  }
});

test('dropping either of two axes leaves only the held direction, without momentum', () => {
  const f = [0, 1, 2];
  const upRight = movementInView(-1, 1, ...f);
  const upOnly = movementInView(0, 1, ...f);
  const rightOnly = movementInView(-1, 0, ...f);
  assert.ok(upRight.x < 0 && upRight.z > 0);
  assert.deepEqual(upOnly, { x: 0, z: 2, strength: 1 });
  assert.deepEqual(rightOnly, { x: -2, z: 0, strength: 1 });
  assert.deepEqual(movementInView(0, 0, ...f), { x: 0, z: 0, strength: 0 });
});

test('keyboard diagonal is not faster, sprint is unchanged, and thumb deflection is proportional', () => {
  const speed = GAME_CONFIG.playerSpeed;
  close(magnitude(movementInView(0, 1, 0, 1, speed)), speed);
  close(magnitude(movementInView(-1, 1, 0, 1, speed)), speed);
  close(magnitude(movementInView(-1, 1, 0, 1, speed * 1.65)), speed * 1.65);
  close(magnitude(movementInView(0, .5, 0, 1, speed)), speed * .5);
  close(magnitude(movementInView(.3, .4, -1, .4, speed)), speed * .5);
  assert.deepEqual(movementInView(0, .1, 0, 1, speed), { x: 0, z: 0, strength: 0 });
});

test('a perfectly overhead view falls back to the default world bearing', () => {
  assert.deepEqual(movementInView(0, 1, 0, 0, 6), { x: 0, z: 6, strength: 1 });
});
