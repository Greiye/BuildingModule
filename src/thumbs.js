/* Catalog thumbnails: draws the real part models into small pictures with a second, tiny renderer.
   Keys: decor:<id> · piece:<id>:<material> · stamp:<id>:<material> · wall:<material>:<thin> · room:<material>:<thin> */
import { CELL } from '../core/BuildWorld.js';

export function makeThumbs({ THREE, view, world, size = 128 }) {
  const cache = new Map(), queue = new Map(), attempts = new Map();
  let gl = null, failed = false, busy = false;
  const setup = () => {
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(size, size, false);
    const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
    scene.add(new THREE.HemisphereLight('#f2f6f8', '#6b6250', 0.6));
    const key = new THREE.DirectionalLight('#fff1da', 0.7); key.position.set(3, 5, 6); scene.add(key);
    const out = document.createElement('canvas'); out.width = out.height = size;
    return { renderer, scene, cam, out, g: out.getContext('2d') };
  };
  const box = (g, mat, w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); g.add(m); };
  function model(key) {
    const [kind, a, b] = key.split(':'), g = new THREE.Group();
    if (kind === 'decor') { const d = view.makeDecor(a); d.traverse(o => { if (o.material?.userData.elecGlow) o.material.emissiveIntensity = 0.9; }); return d; }
    if (kind === 'piece') { g.add(view.makePiece(a, view._pieceMat(b))); if (world.pieceDefs[a].rise) g.rotation.y = Math.PI; return g; }   // slopes show their top side
    if (kind === 'stamp') { for (const [x, y, z] of world.stampCells(a, [0, 0, 0])) box(g, view._pieceMat(b), CELL, CELL, CELL, x * CELL, y * CELL, z * CELL); return g; }
    const mat = view._pieceMat(a), t = b === '1' ? 0.15 : CELL;
    if (kind === 'wall') { box(g, mat, 3, 2.4, t, 0, 1.2, 0); return g; }
    box(g, mat, 4, 0.15, 3, 0, 0, 0); box(g, mat, 4, 1.8, t, 0, 0.9, -1.5); box(g, mat, t, 1.8, 3, -2, 0.9, 0);
    return g;
  }
  function draw(key) {
    const { renderer, scene, cam, out, g } = gl ||= setup(), m = model(key);
    scene.add(m); m.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(m), c = b.getCenter(new THREE.Vector3()), v = new THREE.Vector3();
    cam.position.set(c.x + 12, c.y + 9, c.z + 16); cam.lookAt(c); cam.updateMatrixWorld(true);
    let r = 0.05;   // half the view, from the box's corners as the camera sees them
    for (let i = 0; i < 8; i++) { v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(cam.matrixWorldInverse); r = Math.max(r, Math.abs(v.x), Math.abs(v.y)); }
    r *= 1.06; Object.assign(cam, { left: -r, right: r, top: r, bottom: -r }); cam.updateProjectionMatrix();
    renderer.render(scene, cam); scene.remove(m);
    // Never dispose geometry here: prop clones share it with the live scene, and
    // disposing caused intermittent blank thumbnails (and scene re-uploads).
    m.traverse(o => { if (o.material?.userData.elecGlow) o.material.dispose(); });
    g.clearRect(0, 0, size, size); g.drawImage(renderer.domElement, 0, 0);
    return out.toDataURL();
  }
  // A drawn thumb that is fully transparent is a blank (model/atlas not ready): retry.
  function isBlank() {
    try {
      const { g } = gl, d = g.getImageData(0, 0, size, size).data;
      for (let i = 3; i < d.length; i += 16) if (d[i] > 8) return false;
      return true;
    } catch { return false; }
  }
  function work() {
    const t = performance.now();
    let waiting = 0;
    for (const [key, imgs] of queue) {
      // GLB props: wait for the model instead of thumbnailing its placeholder box.
      // makeDecor starts the (cached) load; the item stays queued until it lands/fails.
      const [kind, id] = key.split(':');
      if (kind === 'decor' && view.propReady && !view.propReady(id)) { view.makeDecor(id); waiting++; continue; }
      queue.delete(key);
      let url;
      try { url = draw(key); } catch (err) { console.warn('No thumbnails:', err); failed = true; queue.clear(); break; }
      const tries = (attempts.get(key) || 0) + 1; attempts.set(key, tries);
      if (isBlank() && tries < 4) { queue.set(key, imgs); waiting++; continue; }   // redraw shortly
      cache.set(key, url);
      for (const img of imgs) if (img.dataset.th === key) img.src = cache.get(key);
      if (performance.now() - t > 8) break;
    }
    busy = queue.size > 0;
    if (busy) setTimeout(work, waiting === queue.size ? 300 : 16);
  }
  /** Shows the thumbnail for `key` in an <img>, now if it is ready, else as soon as it is drawn. */
  return function show(img, key) {
    if (failed || img.dataset.th === key) return;
    img.dataset.th = key;
    if (cache.has(key)) { img.src = cache.get(key); return; }
    if (!queue.has(key)) queue.set(key, []);
    queue.get(key).push(img);
    if (!busy) { busy = true; setTimeout(work, 0); }
  };
}
