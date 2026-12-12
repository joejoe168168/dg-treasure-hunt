import * as THREE from 'three';
import { createGirl, animateGirl } from '../character.js';
import { disposeObject3D } from '../systems/three-dispose.js';
import { createSchoolRoom } from './art.js';
import { makeFloor } from './floor.js';

const backgrounds = {
  courtyard: 0xcbe8ee, garden: 0xcde8d7, tree: 0xffe4c1, roof: 0xbce1fa,
  court: 0xf3e4ce, pool: 0xc6edf6, hall: 0xeee0ed,
};

// Use a fresh, tiny scene on the street's existing canvas. Do not reparent
// the real avatar: multiplayer, position, camera and street data stay intact.
export function createSchoolView({ renderer, variant, field, marker, reducedMotion, onStar }) {
  const scene = new THREE.Scene();
  // A long lens gives the pop-up rooms depth without a wide-angle warp.
  // The off-centre frustum keeps the floor aligned with the touch surface.
  const camera = new THREE.PerspectiveCamera(20, 1, .35, 96);
  const lens = 46;
  let closeUp = null;
  const sky = new THREE.HemisphereLight(0xfffdf8, 0xf4e1d6, 1.88);
  const key = new THREE.DirectionalLight(0xfffbef, 2.08);
  key.position.set(-6, 12, 8);
  const player = createGirl(variant);
  player.scale.multiplyScalar(.85);
  const feet = new THREE.Mesh(new THREE.CircleGeometry(.4, 20),
    new THREE.MeshBasicMaterial({ color: 0x1a364a, opacity: .27, transparent: true, depthWrite: false }));
  feet.rotation.x = -Math.PI / 2;
  // A small shoe-level locator stays visible even when the player ducks
  // behind a tree, bench or the lip of the stage.
  const locator = new THREE.Mesh(new THREE.RingGeometry(.35, .42, 28),
    new THREE.MeshBasicMaterial({ color: 0xfff5ab, opacity: .9, transparent: true, depthTest: false, depthWrite: false }));
  locator.rotation.x = -Math.PI / 2;
  locator.renderOrder = 10;
  const goal = new THREE.Mesh(new THREE.RingGeometry(.25, .34, 24),
    new THREE.MeshBasicMaterial({ color: 0xfffa9a, side: THREE.DoubleSide, depthTest: false, transparent: true }));
  goal.rotation.x = -Math.PI / 2;
  goal.visible = false;
  scene.add(sky, key, player, feet, locator, goal);

  const keys = new Set(), ray = new THREE.Raycaster(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const planeHit = new THREE.Vector3(), point = new THREE.Vector3();
  const abort = new AbortController();
  let room, floor, rect, width, height, pixels, marked, pointer, time = 0, idle = 0, dirty = true;
  let path = [], walking = false, direction = 0;

  function reset() {
    const id = pointer?.id;
    keys.clear();
    path = [];
    goal.visible = false;
    pointer = null;
    if (id != null && field.hasPointerCapture(id)) field.releasePointerCapture(id);
    field.classList.remove('is-walking');
    dirty = true;
  }

  function releaseRoom() {
    if (!room) return;
    scene.remove(room.group);
    disposeObject3D(room.group);
    room.dispose?.();
    room = null;
  }

  function enter(id, collected) {
    reset();
    releaseRoom();
    room = createSchoolRoom(id, THREE);
    floor = makeFloor(room);
    scene.add(room.group);
    scene.background = new THREE.Color(backgrounds[id]);
    player.position.set(floor.start.x, 0, floor.start.z);
    direction = player.rotation.y = 0;
    marked = collected;
    marker.hidden = marked;
    time = 0;
    rect = null;
    dirty = true;
  }

  function resize() {
    dirty = true;
    rect = null;
  }

  function layout() {
    const frame = field.getBoundingClientRect();
    if (!frame.width || !frame.height) return false;
    rect = frame;
    width = renderer.domElement.clientWidth;
    height = renderer.domElement.clientHeight;
    const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
    // Follow the player on narrow screens. Never stretch a building or
    // place the walking area underneath the game's header and activity tray.
    const follow = closeUp ?? rect.width / rect.height < .95;
    pixels = follow ? Math.min(rect.width / 11.8, rect.height / 10.6)
      : Math.min(rect.width / 20.6, rect.height / 13.5);
    const scale = camera.near / (pixels * lens);
    camera.projectionMatrix.makePerspective(-cx * scale, (width - cx) * scale,
      cy * scale, (cy - height) * scale, camera.near, camera.far);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    return true;
  }

  function project() {
    const { height: y = 13, distance = 18, targetY = 1.3 } = room.camera || {};
    const limit = Math.max(0, 10.2 - rect.width / (2 * pixels));
    const x = THREE.MathUtils.clamp(player.position.x, -limit, limit);
    const crop = Math.max(0, 6.9 - rect.height / (2 * pixels));
    const z = THREE.MathUtils.clamp(player.position.z * .5, -crop * 1.55, crop * 1.55);
    const reach = lens / Math.hypot(y - targetY, distance);
    const drift = reducedMotion ? 0 : (player.position.x - x) * .35;
    camera.position.set(x + drift, targetY + (y - targetY) * reach, z + distance * reach);
    camera.lookAt(x, targetY, z);
    camera.updateMatrixWorld();
    if (!marked) {
      point.set(floor.star.x, .62, floor.star.z).project(camera);
      const sx = (1 + point.x) * width / 2 - rect.left;
      const sy = (1 - point.y) * height / 2 - rect.top;
      marker.hidden = sx < 0 || sx > rect.width || sy < 0 || sy > rect.height;
      marker.style.left = sx.toFixed(1) + 'px';
      marker.style.top = sy.toFixed(1) + 'px';
    }
  }

  function goTo(target) {
    reset();
    path = floor.route(player.position, target);
    if (path.length) {
      const end = path.at(-1);
      goal.position.set(end.x, .05, end.z);
      goal.visible = true;
    }
  }

  const listen = (type, handler) => field.addEventListener(type, handler, { signal: abort.signal });
  listen('pointerdown', event => {
    if (event.target !== field || event.button !== 0 || pointer || !rect) return;
    event.preventDefault();
    reset();
    field.focus({ preventScroll: true });
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, dx: 0, dz: 0, dragged: false };
    field.setPointerCapture(pointer.id);
  });
  listen('pointermove', event => {
    if (pointer?.id !== event.pointerId) return;
    const dx = event.clientX - pointer.x, dz = event.clientY - pointer.y;
    const radius = Math.hypot(dx, dz);
    pointer.dx = radius > 7 ? dx / Math.max(30, radius) : 0;
    pointer.dz = radius > 7 ? dz / Math.max(30, radius) : 0;
    if (radius > 7) {
      pointer.dragged = true;
      field.classList.add('is-walking');
    }
  });
  listen('pointerup', event => {
    if (pointer?.id !== event.pointerId) return;
    const tap = !pointer.dragged && Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) < 9;
    reset();
    if (tap && rect) {
      ray.setFromCamera({ x: event.clientX / width * 2 - 1, y: 1 - event.clientY / height * 2 }, camera);
      if (ray.ray.intersectPlane(ground, planeHit)) goTo(planeHit);
    }
  });
  for (const type of ['lostpointercapture', 'pointercancel']) {
    listen(type, event => { if (event.pointerId === pointer?.id) reset(); });
  }

  function move(dt) {
    const held = (a, b) => Number(keys.has(a) || keys.has(b));
    let dx = held('ArrowRight', 'KeyD') - held('ArrowLeft', 'KeyA');
    let dz = held('ArrowDown', 'KeyS') - held('ArrowUp', 'KeyW');
    if (pointer) { dx = pointer.dx; dz = pointer.dz; }
    const pos = player.position;
    const wasX = pos.x, wasZ = pos.z;
    const stride = dt * 4.85;
    if (dx || dz) {
      const speed = stride / Math.max(1, Math.hypot(dx, dz));
      floor.slide(pos, dx * speed, dz * speed);
    } else if (path.length) {
      dx = path[0].x - pos.x;
      dz = path[0].z - pos.z;
      const length = Math.hypot(dx, dz);
      const scale = length > stride ? stride / length : 1;
      pos.x += dx * scale;
      pos.z += dz * scale;
      if (length <= stride) path.shift();
      if (!path.length) goal.visible = false;
    }
    const moving = pos.x !== wasX || pos.z !== wasZ;
    if (moving) direction = Math.atan2(pos.x - wasX, pos.z - wasZ);
    const delta = direction - player.rotation.y;
    player.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) *
      (reducedMotion ? 1 : Math.min(1, dt * 18));
    if (!marked && Math.hypot(pos.x - floor.star.x, pos.z - floor.star.z) < .59) {
      marker.hidden = marked = true;
      onStar();
    }
    return moving;
  }

  function render(dt) {
    if (!room || (!rect && !layout())) return;
    time += dt;
    idle += dt;
    const moving = move(dt);
    // No idle draws with reduced motion. Otherwise the room's animated
    // details need only a gentle cadence; walking is still frame-synchronous.
    if (!dirty && !moving && !walking && (reducedMotion || idle < 1 / 24)) return;
    animateGirl(player, reducedMotion ? 0 : idle, moving ? .86 : 0);
    if (!reducedMotion) room.update?.(time, idle);
    walking = moving;
    feet.position.set(player.position.x, .04, player.position.z);
    locator.position.copy(feet.position);
    project();
    renderer.render(scene, camera);
    dirty = false;
    idle = 0;
  }

  return {
    enter, reset, resize, render,
    zoom(value) { closeUp = value; resize(); },
    key(code, pressed) {
      if (pressed) {
        keys.add(code);
        path = [];
        goal.visible = false;
        dirty = true;
      } else keys.delete(code);
    },
    followStar() { if (!marked) goTo(floor.star); },
    dispose() {
      reset();
      abort.abort();
      releaseRoom();
      // The character factory shares geometry, solid toon materials and
      // clothing textures with the street. Only release per-avatar materials.
      const owned = new Set();
      player.traverse(({ material }) => {
        if (material?.map || material?.isMeshBasicMaterial) owned.add(material);
      });
      for (const m of owned) m.dispose();
      scene.remove(player);
      disposeObject3D(scene);
      scene.clear();
    },
  };
}
