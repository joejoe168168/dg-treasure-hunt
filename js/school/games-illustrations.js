// Tiny, original campus vignettes. All positions share a 640 × 320 design grid.
// No image fetches or WebGL contexts: only the open activity owns a canvas.
export function drawCampusGame(c, r, room, reduced, zh) {
  const ink = '#263661', chalk = '#fff9e8', coral = '#ed684f', mint = '#57c7ac';
  const gold = '#ffd464', blue = '#4167bc', skin = '#f5be91', leaf = '#31755b';
  const colors = [blue, '#cc405d', '#267660'];
  const { id, score, cue, target, time, flight, done } = r;
  const pi = Math.PI, progress = score / r.goal, wobble = reduced ? 0 : Math.sin(time * 4);
  function dot(x, y, radius, color, ry = radius, angle = 0) {
    c.fillStyle = color;
    c.beginPath(); c.ellipse(x, y, radius, ry, angle, 0, pi * 2); c.fill();
  }
  function box(x, y, w, h, color, radius = 0) {
    c.fillStyle = color;
    if (radius && c.roundRect) {
      c.beginPath(); c.roundRect(x, y, w, h, radius); c.fill();
    } else c.fillRect(x, y, w, h);
  }
  function path(points, color, width) {
    c.beginPath();
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    if (width) { c.strokeStyle = color; c.lineWidth = width; c.stroke(); }
    else { c.fillStyle = color; c.closePath(); c.fill(); }
  }
  function mark(x, y, value, size = 24, color = ink) {
    c.fillStyle = color;
    c.font = 'bold ' + size + 'px "Segoe UI", "Microsoft JhengHei", sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(value, x, y);
  }
  function shadow(x, y, w) { dot(x, y, w, '#13265634', w * .18); }
  function pupil(x, ground, scale, color = chalk, stride = 0) {
    c.save(); c.translate(x, ground); c.scale(scale, scale);
    shadow(0, 0, 34);
    for (const s of [-1, 1]) {
      const foot = s * (10 + stride * 12);
      path([s * 9, -33, foot, -7], ink, 8);
      box(foot - 5, -11, 16, 10, color, 4);
      path([s * 12, -56, s * 26, -38 + stride * s * 12], skin, 8);
    }
    path([-11, -66, 11, -66, 21, -28, -21, -28], color);
    path([-11, -62, 0, -49, 11, -62], blue, 4);
    dot(0, -79, 25, '#392d42');
    dot(-23, -78, 11, '#392d42');
    dot(-22, -88, 6, coral); dot(0, -76, 20, skin, 18);
    dot(-7, -89, 15, '#392d42', 7, -.44);
    dot(11, -90, 13, '#392d42', 7, .64);
    for (const s of [-1, 1]) { dot(8 * s, -76, 2.2, ink, 3); dot(13 * s, -70, 4, '#ed8a7c', 2); }
    path([-3, -69, 0, -67, 3, -69], ink, 1.7);
    c.restore();
  }
  function tree(x, y) {
    box(x - 9, y - 104, 18, 104, '#976d52');
    for (let j = 0; j < 9; j++) {
      const a = j * 2 * pi / 9;
      dot(x + Math.cos(a) * 45, y - 109 + Math.sin(a) * 30, 32, j < 5 ? '#428269' : '#86b764');
    }
    dot(x, y - 115, 43, '#6aa45f');
    box(x - 60, y - 11, 120, 16, '#b88450', 7);
  }
  function ball(x, y, size = 22) {
    dot(x, y, size + 2, ink);
    dot(x, y, size, '#eb7136');
    c.save(); c.translate(x, y); c.rotate(-.35);
    path([-size, 0, size, 0], '#582e41', 3); path([0, -size, 0, size], '#582e41', 3);
    for (const s of [-1, 1]) {
      const dx = s * size;
      path([.67 * dx, -.75 * size, .43 * dx, 0, .67 * dx, .75 * size], '#582e41', 2);
    }
    dot(-size * .31, -size * .46, size * .17, '#ffd189', size * .12);
    c.restore();
  }
  function bag(x, y, kind) {
    shadow(x, y + 24, 35);
    box(x - 30, y - 23, 60, 51, ink, 12);
    box(x - 28, y - 24, 56, 46, colors[kind], 11);
    mark(x, y, ['●', '★', '▲'][kind], 32, chalk);
  }
  function sky() {
    const g = c.createLinearGradient(0, 0, 0, 170);
    g.addColorStop(0, '#94d2e9'); g.addColorStop(1, '#f1f4e0');
    box(0, 0, 640, 320, g);
    dot(551, 61, 36, '#fff0ba');
    for (let i = 0; i < 8; i++) dot(65 + i * 24, 48 + Math.sin(i * .76) * 12, 28, '#f9fbf5');
  }
  function school() {
    box(0, 0, 640, 155, '#f9f5e8');
    for (const y of [5, 73]) {
      for (let i = 0; i < 10; i++) box(9 + i * 64, y, 52, 44, '#739aaf', 2);
      box(0, y + 20, 640, 27, '#96d4d6');
      box(0, y + 47, 640, 8, '#d9e3e0');
      for (let i = 0; i < 10; i++) box(35 + i * 64, y + 20, 2, 27, '#eaf4f1');
    }
  }
  function stage() {
    box(0, 0, 640, 320, '#be8750');
    for (let x = 0; x < 640; x += 22) box(x, 0, 18, 320, '#e1ab6d');
    box(34, 22, 572, 179, '#2c2d45');
    for (let i = 0; i < 4; i++) {
      box(35 + i * 14, 22, 12, 180, i % 2 ? '#732f45' : '#af4052');
      box(594 - i * 14, 22, 12, 180, i % 2 ? '#732f45' : '#af4052');
    }
    for (let i = 0; i < 4; i++) box(0, 202 + i * 28, 640, 3, '#aa7248');
  }

  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  if (id === 'tree') {
    box(0, 0, 640, 320, '#f8ebd1');
    box(0, 0, 640, 42, '#67c1c5');
    for (let x = 0; x < 700; x += 95) dot(x, 39, 65, '#67c1c5', 17);
    box(0, 225, 640, 95, '#9cca71');
    dot(324, 276, 230, '#63ac77', 33);
    for (const x of [62, 578]) {
      box(x - 45, 91, 90, 102, '#80b7ba', 9);
      path([x, 92, x, 195], chalk, 6); path([x - 46, 146, x + 46, 146], chalk, 6);
      dot(x, 253, 65, x > 320 ? coral : gold, 32);
      dot(x, 232, 47, x > 320 ? '#ff9379' : '#ffe38d', 28);
    }
    for (let i = 0; i < 7; i++) {
      const trunk = 296 + i * 8;
      path([trunk, 261, 320 + (i - 3) * 13, 169, 320 + (i - 3) * 58, 94], i % 2 ? '#bc7650' : '#85503e', 8);
    }
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4;
      const x = 315 + Math.cos(a) * (105 + i % 4 * 33), y = 100 + Math.sin(a) * 54;
      path([x - 31, y, x + 12, y - 27, x + 41, y + 14, x - 10, y + 20], [mint, '#79b361', gold, '#64abc7', coral][i % 5]);
      path([x - 31, y, x + 12, y - 27, x - 10, y + 20], '#fff5dd62');
    }
    for (let i = 0; i < 6; i++) {
      const x = 149 + i * 68, y = 95 + (i % 2 ? 20 : -25);
      if (i >= score) { dot(x, y, 14, '#fefce7aa'); continue; }
      for (let k = 0; k < 5; k++) dot(x + Math.sin(k * 1.256) * 16, y + Math.cos(k * 1.256) * 16, 13, [chalk, '#ffaaa5', '#c7bdff'][r.picked[i]]);
      dot(x, y, 10, '#a34c42');
    }
    pupil(197, 289, .92);
  } else if (id === 'swim' || id === 'run') {
    if (id === 'swim') {
      sky();
      for (let i = 0; i < 16; i++) box(i * 42, 0, 17, 28, blue);
      for (let i = 0; i < 7; i++) box(i * 105, 24, 13, 62, chalk);
      for (let y = 0; y < 3; y++) box(0, 46 + y * 14, 640, 8, '#5180bc');
      box(0, 86, 640, 235, '#3ca7d4');
      for (let i = 0; i < 77; i++) {
        const x = i * 103 % 640, y = 108 + (i * 73) % 192;
        path([x, y, x + 16, y + 2], '#7fd6eb', 3);
      }
    } else {
      school(); box(0, 85, 640, 235, '#c4624b');
    }
    for (const y of [91, 199, 307]) {
      if (id === 'swim') for (let i = 0; i < 40; i++) box(i * 16, y, 15, 7, [chalk, '#ed554a', chalk, blue][i % 4], 3);
      else box(0, y, 640, 4, chalk);
    }
    for (let i = 0; i < 15; i++) {
      box(583, 93 + i * 14, 14, 14, i % 2 ? chalk : ink);
      box(597, 93 + i * 14, 14, 14, i % 2 ? ink : chalk);
    }
    for (let i = 0; i < (r.practice ? 1 : 2); i++) {
      const x = 106 + (i ? r.rival : progress) * 475, y = i ? 259 : 151;
      const color = i ? '#bdeed3' : gold;
      dot(25, y, 20, color); mark(25, y, i ? '2' : '1');
      const stride = i ? wobble : score % 2 ? -1 : 1;
      if (id === 'swim') {
        dot(x - 21, y + 5, 45, '#d2f3fb', 7);
        box(x - 37, y - 8, 39, 18, color, 8); dot(x + 8, y - 3, 16, skin);
        dot(x + 2, y - 11, 15, color, 11);
        box(x + 10, y - 9, 13, 8, ink, 3);
        path([x - 14, y, x + 3, y - stride * 22, x + 30, y], skin, 8);
        for (let j = 0; j < 5; j++) dot(x - 38 - j * 5, y + j % 2 * 8, 4, chalk);
      } else pupil(x, y + 37, .84, color, stride);
    }
    box(210, 18, 220, 46, ink, 13);
    mark(320, 42, zh ? '你在 ① 號線' : 'You · lane 1', 27, chalk);
  } else if (room === 'roof' || id === 'hoop') {
    sky();
    if (room === 'courtyard') school();
    for (let i = 0; i < 6; i++) box(0, 101 + i * 11, 640, 7, '#fffdf1');
    for (let x = 0; x < 640; x += 89) box(x, 98, 7, 85, '#eae8db');
    box(0, 169, 640, 160, '#74b16b');
    for (let x = -170; x < 640; x += 190) path([x, 320, x + 80, 169, x + 146, 169, x + 93, 320], '#65a260');
    if (room === 'courtyard') { tree(63, 178); tree(580, 178); }
    if (id === 'bounce') {
      pupil(159, 275, 1.68);
      box(240, 184, 260, 115, '#085944', 24);
      box(246, 190, 248, 103, cue === 0 ? gold : '#7fe5a8', 19);
      mark(280, 241, '▶', 25); mark(455, 241, '◀', 25);
      shadow(370, 285, 16 + r.position * 29);
      ball(370, 46 + r.position * 211, 30);
    } else {
      const x = 320 + r.position * 41;
      for (const side of [0, 1]) {
        dot(side ? 512 : 128, 181, 41, side === cue ? gold : chalk);
        mark(side ? 512 : 128, 183, side === cue ? '✓' : '★', 51);
      }
      shadow(x, 285, 110);
      pupil(x, 287, 2.18, chalk, r.position * .25);
      c.beginPath(); c.ellipse(x, 179, 121, 21, r.position * -.15, 0, 2 * pi);
      c.strokeStyle = '#cc3a61'; c.lineWidth = 11; c.stroke();
      dot(x + r.position * 114, 182, 11, gold);
    }
  } else if (id === 'basketball' || id === 'beanbag') {
    school();
    box(0, 76, 640, 244, '#44957a');
    for (let i = 0; i < 54; i++) box(i * 12, 0, 2, 82, '#418b72');
    for (let i = 0; i < 6; i++) box(0, i * 14, 640, 2, '#418b72');
    path([0, 312, 58, 88, 582, 88, 640, 312], '#ce6956');
    path([10, 302, 70, 96, 570, 96, 630, 302, 10, 302], chalk, 4);
    if (id === 'basketball') {
      const x = 320 + target * 222, sx = 320 + r.position * 222;
      box(x - 7, 50, 14, 112, '#356551'); box(x - 12, 119, 24, 48, gold, 7);
      box(x - 80, 16, 160, 76, '#156957', 7);
      box(x - 41, 38, 82, 46, chalk); box(x - 36, 43, 72, 40, '#156957');
      path([x - 48, 81, x - 25, 126, x + 25, 126, x + 48, 81], '#f9f3d6ab');
      for (let i = -3; i <= 3; i++) path([x + 15 * i, 81, x + 7 * i, 126], chalk, 3);
      box(x - 53, 75, 106, 11, '#ff733c', 5);
      box(x - 43, 198, 86, 112, cue === 0 ? '#ffe77d' : '#fcefd766', 9);
      const f = flight?.fraction || 0;
      const bx = sx + ((flight?.hit ? x : sx) - sx) * f;
      shadow(bx, 286, 23); ball(bx, 254 - f * 162 - Math.sin(f * pi) * 103, 28 - f * 10);
    } else {
      for (let i = 0; i < 3; i++) {
        const x = 120 + 200 * i;
        dot(x, 136, 77, chalk, 54);
        dot(x, 136, 68, colors[r.order[i]], 47);
        mark(x, 137, ['●', '★', '▲'][r.order[i]], 58, chalk);
      }
      const f = flight?.fraction || 0;
      bag(320 + ((flight?.i ?? 1) - 1) * 200 * f, 258 - f * 122 - Math.sin(pi * f) * 112, target);
    }
  } else if (id === 'garden' || id === 'slide') {
    school(); box(0, 137, 640, 190, '#ec9058');
    tree(56, 163); tree(568, 164);
    // Net under the trees, with angled silver rails and a ruby canopy.
    path([27, 192, 190, 54, 286, 190], '#14799555');
    for (let i = 1; i < 8; i++) {
      path([27 + i * 20, 192 - i * 17, 286 - i * 12, 192 - i * 17], '#086f87', 4);
      path([29 + i * 32, 192, 190, 54], '#0c879a', 4);
    }
    path([27, 192, 190, 54, 286, 192], '#dbe4e7', 8);
    if (id === 'slide') {
      path([190, 83, 327, 83], '#156779', 10);
      path([190, 61, 326, 61], '#f6f5dc', 4);
      for (let x = 197; x < 326; x += 17) path([x, 60, x, 81], '#ffc744', 4);
    }
    path([220, 190, 352, 72, 493, 188], blue, 24);
    path([217, 190, 352, 71, 498, 188], '#ef6255', 13);
    box(300, 38, 105, 69, '#bd4252', 8);
    box(327, 39, 50, 54, blue, 6);
    path([274, 49, 352, 4, 430, 49], gold);
    path([274, 49, 352, 4, 342, 49], '#d1374a');
    if (id === 'garden') {
      let x = 45;
      for (const [i, pair] of r.layout.entries()) {
        x += 73;
        for (let j = 0; j <= pair; j++) {
          const y = 262 + (pair ? j * 54 - 27 : 0);
          box(x - 34, y - 25, 68, 50, i === score ? ink : gold, 7);
          mark(x, y, String(i + 1), 32, i === score ? chalk : ink);
        }
      }
      pupil(45 + 73 * score, 283, .92, chalk, score % 2);
    } else {
      // Each key moves to the corresponding handhold. The last step leads
      // across the bridge and down the red slide.
      const x = [92, 154, 127, 171, 209, 191][score];
      const f = flight?.fraction ?? (done ? 1 : 0);
      if (!f) pupil(x, 206 - score * 24, .89, gold);
      else if (f < .18) pupil(209 - f * 100, 110 - f * 150, .78, gold);
      else if (f < .52) pupil(191 + (f - .18) * 473, 83, .78, gold);
      else pupil(352 + (f - .52) * 320, 83 + (f - .52) * 249, .78, gold);
      for (let i = 0; i < 5; i++) {
        dot(168 + i * 76, 266, 30, i < score ? mint : i === score ? gold : chalk);
        mark(168 + i * 76, 267, i < score ? '✓' : r.layout[i] ? '→' : '←', 38);
      }
    }
  } else if (id === 'concert') {
    stage();
    const bob = r.choice >= 0 ? wobble : 0;
    for (let i = 0; i < 5; i++) {
      const x = 155 + i * 84, y = 217 + (i % 2 ? bob : -bob) * 5;
      pupil(x, y, 1.05);
      if (r.choice === 1) {
        path([x, y - 60, x + 42, y - 77, x + 42, y - 53], gold);
        dot(x + 42, y - 65, 6, '#e69439', 15);
      } else if (r.choice === 2) {
        dot(x + 4, y - 52, 17, '#984728', 9, -.42);
        path([x, y - 49, x + 34, y - 67], '#a96445', 7);
        path([x - 8, y - 79 + bob * 8, x + 21, y - 38 + bob * 8], chalk, 3);
      } else {
        path([x - 19, y - 59, x, y - 54, x + 19, y - 59, x + 19, y - 35, x, y - 32, x - 19, y - 35], blue);
      }
      mark(x, 69 + (i % 2 ? 8 : -8) + bob * 7, i % 2 ? '♫' : '♪', 39, i === score % 5 ? gold : '#aebede');
    }
    box(73, 250, 494, 13, '#784749', 5);
    if (r.choice !== -1) box(73, 250, 494 * progress, 13, gold, 5);
    for (let i = 0; i < 13; i++) dot(50 * i + 20, 320 + i % 2 * 12, 32, '#342d48');
  } else if (id === 'notices') {
    stage();
    box(37, 20, 566, 276, '#603f40', 12);
    box(48, 30, 544, 253, '#366455', 8);
    for (let i = 0; i < 3; i++) {
      const x = 151 + i * 169;
      c.save(); c.translate(x, 150); c.rotate((i - 1) * .05);
      box(-71, -95, 142, 196, i === r.choice ? '#ffe799' : chalk, 6);
      dot(0, -84, 8, coral);
      if (i === 0) ball(0, -20, 35);
      else if (i === 1) mark(0, -15, '♫', 82, blue);
      else {
        path([0, 16, 0, -37], leaf, 6);
        dot(-19, -26, 26, mint, 14, .53);
        dot(17, -41, 26, leaf, 14, -.53);
      }
      mark(0, 45, r.labels[i], 25);
      if (r.picked.includes(i)) { dot(43, 81, 23, '#225c54'); mark(43, 81, '✓', 32, chalk); }
      c.restore();
    }
  } else if (id === 'pickup') {
    school(); box(0, 146, 640, 178, '#eacb9c');
    tree(68, 180); tree(580, 180);
    box(180, 9, 280, 59, '#fef6df', 6); mark(320, 40, '拔萃女小學', 34, '#855331');
    pupil(162, 225, 1.44, '#7a629e'); pupil(258, 230, 1.05);
    if (done) pupil(494, 225, 1.44, '#cc4d5f');
    box(366, 152, 65, 68, blue, 17); box(372, 182, 53, 28, '#6bc2ce', 7);
    for (let i = 0; i < 3; i++) {
      const x = 164 + i * 156;
      dot(x, 272, 41, r.picked.includes(i) ? leaf : chalk);
      if (r.picked.includes(i)) mark(x, 272, '✓', 43, chalk);
      else if (i === 0) {
        box(x - 20, 247, 40, 53, coral, 4);
        box(x - 14, 254, 28, 12, chalk, 2);
        box(x - 20, 294, 39, 6, '#faad67', 2);
      } else if (i === 1) {
        box(x - 10, 243, 20, 15, blue, 4);
        box(x - 16, 254, 32, 45, mint, 8);
        box(x - 16, 268, 32, 13, chalk, 3);
      } else {
        box(x - 27, 257, 54, 35, '#dd664b', 10);
        box(x - 29, 253, 58, 13, gold, 6);
        box(x - 7, 260, 14, 10, blue, 3);
      }
    }
  }
  c.restore();
}
