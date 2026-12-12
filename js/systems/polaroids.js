// Album cards are only 140×96 CSS pixels. Copy the finished WebGL frame into
// small display canvases, not JPEGs: even canvas.toBlob can synchronously wait
// for a GPU readback. The uncropped copies keep the source's aspect ratio.
function snapshot(source, name, maxEdge) {
  const canvas = source.ownerDocument.createElement('canvas');
  const scale = Math.min(1, maxEdge / Math.max(source.width, source.height));
  canvas.width = Math.max(1, Math.round(source.width * scale));
  canvas.height = Math.max(1, Math.round(source.height * scale));
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', name);
  canvas.getContext('2d', { alpha: false }).drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export function createPolaroids(album, onReady) {
  let pending = null;
  return {
    queue(name) {
      pending = { name };
      album.push(pending);
    },
    // Call once after the normal city draw, before the WebGL buffer is discarded.
    capture(canvas) {
      if (!pending) return;
      const shot = pending;
      pending = null;
      try {
        shot.image = snapshot(canvas, shot.name, 768);
        shot.thumbnail = snapshot(shot.image, shot.name, 120);
      } catch { /* Keep the points and caption even if the canvas is unavailable. */ }
      onReady(shot);
    },
    clear() {
      pending = null;
      album.length = 0;
    },
  };
}
