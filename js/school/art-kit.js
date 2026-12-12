// Small vertex-colour sculpting kit for the school pop-up book. A room's
// stationary pieces are ONE indexed mesh, regardless of the number of details.
// Temporary primitive templates are reused during assembly, not held across rooms.
const TAU = 2 * Math.PI;

export function schoolKit(T, roomId) {
  const group = new T.Group();
  group.name = 'school-' + roomId;
  const templates = new Map(), obstacles = [], moves = [];
  const shadows = { p: [], c: [], i: [] };
  const material = new T.MeshLambertMaterial({ vertexColors: true });
  const point = new T.Vector3(), scale = new T.Vector3(), normal = new T.Vector3();
  const axis = new T.Vector3(0, 1, 0), rotation = new T.Quaternion(), angles = new T.Euler();
  const transform = new T.Matrix4(), normals = new T.Matrix3(), colour = new T.Color();
  const batch = () => ({ p: [], n: [], c: [], i: [] });
  let target = batch();

  function template(key, make) {
    if (!templates.has(key)) templates.set(key, make());
    return templates.get(key);
  }

  function put(geo, col, x, y, z, sx, sy, sz, q) {
    const { position: pos, normal: norm } = geo.attributes;
    const offset = target.p.length / 3;
    transform.compose(point.set(x, y, z), q, scale.set(sx, sy, sz));
    normals.getNormalMatrix(transform);
    colour.setHex(col);
    for (let v = 0; v < pos.count; v++) {
      point.fromBufferAttribute(pos, v).applyMatrix4(transform);
      normal.fromBufferAttribute(norm, v).applyNormalMatrix(normals);
      target.p.push(point.x, point.y, point.z);
      target.n.push(normal.x, normal.y, normal.z);
      // A subtle darker foot and cool tint, like hand-painted wooden figures.
      const shade = 1 - Math.max(0, Math.min(0.22, (y - point.y) * 0.16));
      target.c.push(colour.r * shade, colour.g * shade, colour.b * (shade * 0.8 + 0.2));
    }
    if (geo.index) {
      const index = geo.index.array;
      for (let i = 0; i < index.length; i++) target.i.push(offset + index[i]);
    } else {
      for (let i = 0; i < pos.count; i++) target.i.push(offset + i);
    }
  }

  function mesh(name) {
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(target.p, 3));
    geo.setAttribute('normal', new T.Float32BufferAttribute(target.n, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(target.c, 3));
    geo.setIndex(target.i);
    const item = new T.Mesh(geo, material);
    item.name = name;
    group.add(item);
    return item;
  }

  // Optional motion is driven by the tour's single clock; no timers, sounds,
  // independent event listeners or off-screen renderers are created here.
  function moving(name, draw, step) {
    const fixed = target;
    target = batch();
    draw();
    const part = mesh(name);
    step(part, 0);
    moves.push(t => step(part, t));
    target = fixed;
  }
  // Paint soft contact shadows in one vertex-alpha layer, without a
  // shadow-map pass or textures. The same planes fit the full-size and
  // small-device scene; the deck's tile/stripe patterns remain visible.
  function contact(x, z, rx, rz, y = 0.026, alpha = 0.25) {
    const start = shadows.p.length / 3, count = 16;
    shadows.p.push(x, y, z);
    shadows.c.push(0.034, 0.049, 0.087, alpha);
    for (let i = 0; i < count; i++) {
      const angle = TAU * i / count;
      shadows.p.push(x + rx * Math.cos(angle), y, z - rz * Math.sin(angle));
      shadows.c.push(0.034, 0.049, 0.087, 0);
      shadows.i.push(start, start + 1 + i, start + 1 + (i + 1) % count);
    }
  }
  function finish() {
    if (shadows.p.length) {
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(shadows.p, 3));
      geo.setAttribute('color', new T.Float32BufferAttribute(shadows.c, 4));
      geo.setIndex(shadows.i);
      const layer = new T.Mesh(geo, new T.MeshBasicMaterial({
        vertexColors: true, transparent: true, depthWrite: false,
      }));
      layer.name = group.name + '-contact';
      group.add(layer);
      shadows.p.length = shadows.c.length = shadows.i.length = 0;
    }
    mesh(group.name + '-scenery');
    for (const primitive of templates.values()) primitive.dispose();
    templates.clear();
    target = null;
    return { group, obstacles, update: elapsed => { for (const move of moves) move(elapsed); } };
  }
  function turn(rx, ry, rz) {
    return rotation.setFromEuler(angles.set(rx, ry, rz));
  }
  function box(c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    put(template('box', () => new T.BoxGeometry()), c, x, y, z, w, h, d, turn(rx, ry, rz));
  }
  function puff(c, x, y, z, w, h, d, tilt = 0) {
    put(template('puff', () => new T.SphereGeometry(1, 9, 6)), c, x, y, z, w, h, d, turn(0, 0, tilt));
  }
  function gem(c, x, y, z, w, h, d, tilt = 0, spin = 0) {
    put(template('gem', () => new T.IcosahedronGeometry(1, 0)), c, x, y, z, w, h, d, turn(0, spin, tilt));
  }
  function fold(c, x, y, z, w, h, d, tilt = 0, spin = 0) {
    put(template('fold', () => new T.OctahedronGeometry(1)), c, x, y, z, w, h, d, turn(0, spin, tilt));
  }
  function drum(c, x, y, z, r, h, top = 1, sides = 12, depth = r, spin = 0) {
    put(template('drum/' + top + '/' + sides, () => new T.CylinderGeometry(top, 1, 1, sides)),
      c, x, y, z, r, h, depth, turn(0, spin, 0));
  }
  function rod(c, x1, y1, z1, x2, y2, z2, r, w = 0) {
    const length = point.set(x2 - x1, y2 - y1, z2 - z1).length();
    if (length < 0.0001) return;
    rotation.setFromUnitVectors(axis, point.divideScalar(length));
    const shape = w ? template('box', () => new T.BoxGeometry()) :
      template('rod', () => new T.CylinderGeometry(1, 1, 1, 6, 1, true));
    put(shape, c, (x1 + x2) / 2, (y1 + y2) / 2, (z1 + z2) / 2, w || r, length, r, rotation);
  }
  function ring(c, x, y, z, r, t, rx = Math.PI / 2, ry = 0, arc = TAU, rz = 0) {
    put(template('ring/' + r + '/' + t + '/' + arc,
      () => new T.TorusGeometry(r, t, 5, arc < TAU ? 16 : 28, arc)),
    c, x, y, z, 1, 1, 1, turn(rx, ry, rz));
  }
  function shadow(c, x, z, w, d, y = 0.008) {
    put(template('shade', () => new T.CircleGeometry(1, 18)),
      c, x, y, z, w, d, 1, turn(-Math.PI / 2, 0, 0));
  }
  function block(x, z, w, d) {
    obstacles.push({ x, z, w, d });
  }
  return { box, puff, gem, fold, drum, rod, ring, shadow, contact, block, finish, moving };
}
