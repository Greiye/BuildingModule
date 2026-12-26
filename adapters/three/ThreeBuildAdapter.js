// three.js view for BuildWorld: instanced blocks + edge walls per material, Valheim pieces,
// terrain mesh, procedural decorations, Sims cutaway, integrity colours, ghosts, pawn blueprints,
// collapse debris. THREE is injected, so it works with any r12x+ build.
import { CELL, K, unK, unEK, supportColor, LAYERS } from '../../core/BuildWorld.js';
import { buildDevice } from './deviceMeshes.js';
import { roofGeometry } from '../../core/roof.js';
import { lodFar } from '../../core/lod.js';
import { floorVisible } from '../../core/camera.js';
import { previewWorldVines } from '../../core/Vines.js';

export class ThreeBuildAdapter {
  // propMode: 'glb' (real low-poly models) | 'primitive' (retextured-primitive proxies:
  // one box per prop, the any-device fallback). Either way a prop is one decor def; the
  // mode only changes what makeDecor builds, so it can be A/B benchmarked and removed.
  constructor({ THREE, scene, world, propMode = 'glb', propBase = '', lodDist = 25 }) {
    this.T = THREE; this.scene = scene; this.world = world;
    this.propMode = propMode; this.propBase = propBase; this.lodDist = lodDist; this._models = new Map(); this._modelsReady = new Set(); this._lodProps = [];
    this.root = new THREE.Group(); scene.add(this.root);
    this.box = new THREE.BoxGeometry(CELL, CELL, CELL);
    this.geo = { full: this.box, post: new THREE.BoxGeometry(world.thin, CELL, world.thin), arm: new THREE.BoxGeometry(CELL / 2, CELL, world.thin), half: new THREE.BoxGeometry(CELL, CELL, world.thin / 2), vpost: new THREE.BoxGeometry(world.thin * 0.98, CELL * 0.999, world.thin * 0.98) };
    this.glowMul = 1;
    this.inst = {}; this.dirty = true;
    this.integrity = false; this.cut = { mode: 'up', x: 0, y: 0, z: 0, yaw: 0 }; this.floorLevel = null;
    this.decorGroups = new Map();
    this.vines = { on: false, level: 1, seed: 1, mesh: null, dirty: false, stale: true, strips: [], wait: 0, count: 0 };
    this.debris = []; this.falling = [];
    this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3(); this.c = new THREE.Color();
    this.tex = {};
    this._ghost = this._makeInst(new THREE.MeshStandardMaterial({ color: '#fff', transparent: true, opacity: 0.5, depthWrite: false }), 4096, false, false);
    this._ghost.renderOrder = 2; scene.add(this._ghost); this._ghost.count = 0;
    this._debris = this._makeInst(new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.9 }), 2048, true);
    scene.add(this._debris); this._debris.count = 0;
    const eg = new THREE.EdgesGeometry(this.box);
    this.cursor = new THREE.LineSegments(eg, new THREE.LineBasicMaterial({ color: '#5fe0cc' }));
    this.cursor.visible = false; scene.add(this.cursor);
    this.ghostDecor = null; this.ghostDecorType = null;
    this.ghostDecorMat = new THREE.MeshStandardMaterial({ color: '#7cf0d0', transparent: true, opacity: 0.55, depthWrite: false });
    this.pieceGroups = new Map(); this.colorMats = {};
    this.ghostPieceMat = new THREE.MeshStandardMaterial({ color: '#7cf0d0', transparent: true, opacity: 0.5, depthWrite: false });
    this.ghostPiece = null; this.ghostPieceDef = null;
    // pawn blueprint: queued items as pale holograms, the item under construction rises in place
    this._plan = this._makeInst(new THREE.MeshStandardMaterial({ color: '#7fe6ff', transparent: true, opacity: 0.22, depthWrite: false, emissive: '#1d6c80' }), 8192, false, false);
    this._plan.renderOrder = 1; scene.add(this._plan); this._plan.count = 0;
    this._active = this._makeInst(new THREE.MeshStandardMaterial({ roughness: 0.85 }), 4, true, true);
    scene.add(this._active); this._active.count = 0;
    this.planGroups = new Map();
    this._initTerrain();
    world.on('change', e => this._onChange(e));
    this.syncDecor(); this.syncPieces();
  }

  // ---------- terrain ----------
  _initTerrain() {
    const T = this.T, tr = this.world.terrain, n = tr.n;
    const g = new T.PlaneGeometry(tr.size, tr.size, n - 1, n - 1); g.rotateX(-Math.PI / 2);
    g.setAttribute('color', new T.BufferAttribute(new Float32Array(n * n * 3), 3));
    this.terrainMesh = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
    this.terrainMesh.position.set(tr.ox + tr.size / 2, 0, tr.oz + tr.size / 2);
    this.terrainMesh.receiveShadow = true; this.terrainMesh.castShadow = true; this.scene.add(this.terrainMesh);
    const ring = new T.RingGeometry(0.94, 1, 48); ring.rotateX(-Math.PI / 2);
    this.brush = new T.Mesh(ring, new T.MeshBasicMaterial({ color: '#5fe0cc', transparent: true, opacity: 0.85, depthTest: false }));
    this.brush.renderOrder = 5; this.brush.visible = false; this.scene.add(this.brush);
    this.layerCols = LAYERS.map(l => new T.Color(l.color));
    this.updateTerrain();
  }
  /** Rewrites heights + colours from world.terrain (cheap enough for brush strokes). */
  updateTerrain() {
    const tr = this.world.terrain, n = tr.n, pos = this.terrainMesh.geometry.attributes.position, col = this.terrainMesh.geometry.attributes.color, c = this.c;
    for (let id = 0; id < n * n; id++) {
      pos.setY(id, tr.h[id]);
      const j = Math.floor(id / n), i = id - j * n, nz = (Math.sin(i * 12.9898 + j * 78.233) * 43758.5453) % 1;
      c.copy(this.layerCols[tr.layer[id]] || this.layerCols[0]).multiplyScalar(0.92 + 0.12 * Math.abs(nz));
      col.setXYZ(id, c.r, c.g, c.b);
    }
    pos.needsUpdate = true; col.needsUpdate = true;
    this.terrainMesh.geometry.computeVertexNormals();
    this.terrainVersion = tr.version;
  }
  brushAt(x, z, r) {
    if (x == null) { this.brush.visible = false; return; }
    const tr = this.world.terrain; this.brush.visible = true;
    this.brush.position.set(x, tr.heightAt(x, z) + 0.05, z); this.brush.scale.set(r, 1, r);
  }

  // ---------- pieces ----------
  _pieceParts(def) {
    if (def.kind === 'stairs') {
      const n = Math.max(4, Math.round(def.rise / 0.25)), parts = [], w = def.size[0];
      for (let i = 0; i < n; i++) parts.push({ size: [w * 0.92, 0.08, def.run / n + 0.04], pos: [0, -def.rise / 2 + (i + 1) * def.rise / n - 0.04, -def.run / 2 + (i + 0.5) * def.run / n] });
      for (const sd of [-1, 1]) parts.push({ size: [0.12, 0.28, def.size[2]], pos: [sd * (w / 2 - 0.06), -0.06, 0], pitch: def.pitch });
      return parts;
    }
    return [{ size: def.size, pos: def.offset || [0, 0, 0], pitch: def.pitch || 0, round: def.round }];
  }
  _pieceMat(m) {
    const def = this.world.mats[m];
    return (this['pm_' + m] ||= new this.T.MeshStandardMaterial({ color: def.color, map: this._texture(def.look), roughness: def.look === 'metal' ? 0.5 : 0.9, metalness: def.look === 'metal' ? 0.4 : 0 }));
  }
  _colorMat(css) { return (this.colorMats[css] ||= new this.T.MeshStandardMaterial({ color: new this.T.Color(css), roughness: 0.7, emissive: new this.T.Color(css).multiplyScalar(0.25) })); }
  makePiece(defId, material) {
    const T = this.T, g = new T.Group(), def = this.world.pieceDefs[defId];
    for (const p of this._pieceParts(def)) {
      let geo;
      if (p.round) {   // a cylinder along x or y
        const [x, y, z] = p.size;
        geo = new T.CylinderGeometry(z / 2, z / 2, p.round === 'x' ? x : y, z > 2 ? 48 : 20);
        if (p.round === 'x') geo.rotateZ(Math.PI / 2);
      } else geo = new T.BoxGeometry(...p.size);
      const mesh = new T.Mesh(geo, material);
      mesh.position.set(...p.pos); mesh.rotation.x = p.pitch || 0; mesh.castShadow = mesh.receiveShadow = true; g.add(mesh);
    }
    return g;
  }
  syncPieces() {
    const w = this.world;
    for (const [k, g] of this.pieceGroups) { const p = w.pieces.get(k); if (!p || g.userData.sig !== p.defId + p.m + p.pos.x + p.pos.y + p.pos.z + p.yaw) { this.root.remove(g); this.pieceGroups.delete(k); } }
    for (const [k, p] of w.pieces) if (!this.pieceGroups.has(k)) {
      const g = this.makePiece(p.defId, this._pieceMat(p.m));
      g.position.set(p.pos.x, p.pos.y, p.pos.z); g.rotation.y = p.yaw;
      g.userData.sig = p.defId + p.m + p.pos.x + p.pos.y + p.pos.z + p.yaw;
      g.traverse(o => { o.userData.pieceKey = k; }); this.root.add(g); this.pieceGroups.set(k, g);
    }
  }
  _paintPieces() {
    const w = this.world;
    for (const [k, g] of this.pieceGroups) {
      const p = w.pieces.get(k); if (!p) continue;
      const m = this.overlay ? this._colorMat(this.overlay(k)) : this.integrity ? this._colorMat(supportColor(w.ratio(k), w.grounded(k))) : this._pieceMat(p.m);
      g.traverse(o => { if (o.isMesh) o.material = m; });
      g.visible = !this.hiddenAt(p.obb.c.x, p.obb.c.y, p.obb.c.z);
    }
  }
  /** Snap-point dots: ghost snap points (selected one large + yellow), nearby world snap points (small cyan), target ring. */
  snapMarkers(pv) {
    const T = this.T;
    if (!this._snapDots) {
      this._snapDots = []; const geo = new T.SphereGeometry(1, 10, 8);
      for (let i = 0; i < 64; i++) {
        const m = new T.Mesh(geo, new T.MeshBasicMaterial({ color: '#fff', depthTest: false, transparent: true, opacity: 0.9 }));
        m.renderOrder = 999; m.visible = false; m.raycast = () => {}; this.scene.add(m); this._snapDots.push(m);
      }
    }
    let i = 0; const dot = (p, r, c) => { const m = this._snapDots[i++]; if (!m) return; m.visible = true; m.position.set(p.x, p.y, p.z); m.scale.setScalar(r); m.material.color.setStyle(c); };
    if (pv && pv.snapMode && pv.snapMode !== 'free') {
      for (const q of (pv.near || []).slice(0, 16)) dot(q, 0.025, '#5ad1ff');
      if (pv.snapMode === 'point') pv.snaps.forEach((q, j) => dot(q, j === pv.corner ? 0.09 : 0.035, j === pv.corner ? '#ffd23f' : '#ffffff'));
      if (pv.target) dot(pv.target, 0.05, '#5aff8a');
    }
    for (; i < this._snapDots.length; i++) this._snapDots[i].visible = false;
  }
  /** Gameplay markers (from InteriorGen): spawn red, loot gold, objective cyan, entrance green. */
  setMarkers(list = this.world.markers || [], visible = true) {
    const T = this.T;
    if (!this._markers) { this._markers = new T.Group(); this.scene.add(this._markers); this._mkGeo = [new T.CylinderGeometry(0.03, 0.03, 1.6, 6), new T.OctahedronGeometry(0.16)]; this._mkMat = {}; }
    const g = this._markers; while (g.children.length) g.remove(g.children[0]);
    g.visible = visible; if (!visible) return;
    const COL = { 'iron-host': '#ff4d4d', loot: '#ffc83d', objective: '#3de0ff', entrance: '#5aff8a' };
    for (const m of list) {
      const c = COL[m.kind]; if (!c) continue;
      const mat = this._mkMat[c] || (this._mkMat[c] = new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85, depthTest: false }));
      const pole = new T.Mesh(this._mkGeo[0], mat), gem = new T.Mesh(this._mkGeo[1], mat);
      pole.position.set(m.x, m.y + 0.8, m.z); gem.position.set(m.x, m.y + 1.75, m.z); gem.userData.spin = true;
      for (const o of [pole, gem]) { o.renderOrder = 998; o.raycast = () => {}; g.add(o); }
    }
  }
  /** Footprint outline for the interior tool: rectangle on the ground from (x0, z0) to (x1, z1) in metres. */
  footprintAt(r, color = '#5fe0cc') {
    const T = this.T;
    if (!this._fp) { this._fp = new T.LineLoop(new T.BufferGeometry(), new T.LineBasicMaterial({ color, depthTest: false })); this._fp.renderOrder = 999; this._fp.raycast = () => {}; this.scene.add(this._fp); }
    if (!r) { this._fp.visible = false; return; }
    const pts = [], H = this.world.terrain, seg = 8, edge = (ax, az, bx, bz) => { for (let i = 0; i < seg; i++) { const x = ax + (bx - ax) * i / seg, z = az + (bz - az) * i / seg; pts.push(x, Math.max(r.y, H.heightAt(x, z)) + 0.06, z); } };
    edge(r.x0, r.z0, r.x1, r.z0); edge(r.x1, r.z0, r.x1, r.z1); edge(r.x1, r.z1, r.x0, r.z1); edge(r.x0, r.z1, r.x0, r.z0);
    this._fp.geometry.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); this._fp.geometry.computeBoundingSphere();
    this._fp.material.color.setStyle(color); this._fp.visible = true;
  }
  ghostPieceAt(pv) {
    this.snapMarkers(pv);
    if (!pv) { if (this.ghostPiece) this.ghostPiece.visible = false; return; }
    if (this.ghostPieceDef !== pv.defId) {
      if (this.ghostPiece) this.scene.remove(this.ghostPiece);
      this.ghostPiece = this.makePiece(pv.defId, this.ghostPieceMat); this.ghostPieceDef = pv.defId;
      this.ghostPiece.traverse(o => { o.raycast = () => {}; o.castShadow = false; }); this.scene.add(this.ghostPiece);
    }
    const g = this.ghostPiece; g.visible = true; g.position.set(pv.pos.x, pv.pos.y, pv.pos.z); g.rotation.y = pv.yaw;
    const c = pv.valid ? supportColor(pv.ratio, pv.grounded) : '#ff3b30';
    this.ghostPieceMat.color.setStyle(c);
  }
  pickPiece(raycaster) {
    const h = raycaster.intersectObjects([...this.pieceGroups.values()].filter(g => g.visible), true)[0];
    if (!h) return null;
    const n = h.face.normal.clone().transformDirection(h.object.matrixWorld);
    return { piece: h.object.userData.pieceKey, point: { x: h.point.x, y: h.point.y, z: h.point.z }, normal: [n.x, n.y, n.z], t: h.distance };
  }

  // ---------- pawn blueprint ----------
  /** plan = PawnBuilder.plan(): queued cells/edges, pieces, decor, and the active item + progress. */
  setPlan(plan) {
    const g = this._plan, { m4, q, v, s } = this; g.count = 0;
    const put = (im, [x, y, z, a], sy = 1, grow = false) => {
      const t = this.world.thin / CELL;
      const cy = grow ? y * CELL + CELL * sy / 2 : (y + 0.5) * CELL;
      if (a === undefined) m4.compose(v.set((x + 0.5) * CELL, cy, (z + 0.5) * CELL), q.identity(), s.set(1.01, sy, 1.01));
      else m4.compose(a === 0 ? v.set((x + 0.5) * CELL, cy, z * CELL) : v.set(x * CELL, cy, (z + 0.5) * CELL), q.identity(), a === 0 ? s.set(1, sy, t) : s.set(t, sy, 1));
      im.setMatrixAt(im.count++, m4);
    };
    for (const it of plan?.cells || []) { if (g.count >= 8192) break; put(g, it); }
    g.instanceMatrix.needsUpdate = true;
    const A = this._active; A.count = 0;
    const act = plan?.active;
    if (act?.type === 'cell') { put(A, act.item, Math.max(0.02, act.progress), true); A.setColorAt(0, this.c.setStyle(this.world.mats[act.m].color)); A.instanceColor.needsUpdate = true; }
    A.instanceMatrix.needsUpdate = true;
    // pieces + decor: hologram groups, active one rises from the ground up
    const want = new Map();
    for (const pv of plan?.pieces || []) want.set('pp' + pv.defId + pv.pos.x + pv.pos.y + pv.pos.z, { kind: 'piece', pv, p: 1, holo: true });
    for (const pv of plan?.decor || []) want.set('pd' + pv.type + pv.pos.x + pv.pos.y + pv.pos.z, { kind: 'decor', pv, p: 1, holo: true });
    if (act?.type === 'piece') want.set('ap', { kind: 'piece', pv: act.pv, p: act.progress, holo: false });
    if (act?.type === 'decor') want.set('ad', { kind: 'decor', pv: act.pv, p: act.progress, holo: false });
    for (const [k, gr] of this.planGroups) if (!want.has(k) || gr.userData.src !== want.get(k).pv) { this.scene.remove(gr); this.planGroups.delete(k); }
    for (const [k, it] of want) {
      let gr = this.planGroups.get(k);
      if (!gr) {
        const mat = it.holo ? this._plan.material : it.kind === 'piece' ? this._pieceMat(it.pv.m) : null;
        gr = it.kind === 'piece' ? this.makePiece(it.pv.defId, mat) : this.makeDecor(it.pv.type, it.holo ? this._plan.material : undefined);
        gr.traverse(o => { o.raycast = () => {}; }); gr.userData.src = it.pv; this.scene.add(gr); this.planGroups.set(k, gr);
      }
      gr.rotation.y = it.pv.yaw;
      if (it.kind === 'piece') { const hh = (it.pv.aabb.max.y - it.pv.aabb.min.y); gr.scale.set(1, Math.max(0.02, it.p), 1); gr.position.set(it.pv.pos.x, it.pv.pos.y - hh / 2 * (1 - it.p), it.pv.pos.z); }
      else { gr.scale.setScalar(Math.max(0.02, it.p)); gr.position.set(it.pv.pos.x, it.pv.pos.y, it.pv.pos.z); }
    }
  }

  // ---------- textures ----------
  _texture(look) {
    if (this.tex[look]) return this.tex[look];
    const s = 64, c = document.createElement('canvas'); c.width = c.height = s;
    const g = c.getContext('2d'), rnd = n => Math.random() * n;
    g.fillStyle = '#e9e6df'; g.fillRect(0, 0, s, s);
    const noise = (a, n = 300, w = 2) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(40,35,30,${rnd(a)})`; g.fillRect(rnd(s), rnd(s), w, w); } };
    const line = (x, y, w, h, a = 0.45) => { g.fillStyle = `rgba(35,25,15,${a})`; g.fillRect(x, y, w, h); };
    switch (look) {
      case 'planks': for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(90,60,30,${rnd(0.14)})`; g.fillRect(rnd(s), rnd(s), 10 + rnd(30), 1); } line(0, s / 2 - 1, s, 2); line(rnd(s), 0, 2, s / 2); line(rnd(s), s / 2, 2, s / 2); break;
      case 'blocks': noise(0.18, 400); line(0, 0, s, 2, 0.35); line(0, 0, 2, s, 0.35); break;
      case 'brick': noise(0.12); for (let r = 0; r < 4; r++) { line(0, r * 16, s, 2, 0.5); for (let x = (r % 2) * 16; x < s; x += 32) line(x, r * 16, 2, 16, 0.5); } break;
      case 'plain': noise(0.06, 500, 1); line(0, 0, s, 1, 0.12); line(0, 0, 1, s, 0.12); break;
      case 'straw': for (let i = 0; i < 260; i++) { g.strokeStyle = `rgba(80,60,20,${rnd(0.35)})`; g.beginPath(); const x = rnd(s); g.moveTo(x, rnd(s)); g.lineTo(x + rnd(6) - 3, rnd(s)); g.stroke(); } break;
      case 'marble': noise(0.04, 200, 1); g.strokeStyle = 'rgba(90,95,110,.35)'; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(rnd(s), 0); for (let y = 0; y <= s; y += 8) g.lineTo(rnd(s / 3) + i * 20, y); g.stroke(); } line(0, 0, s, 1, 0.1); break;
      case 'metal': noise(0.1, 300, 1); line(0, 0, s, 2, 0.4); line(0, 0, 2, s, 0.4); g.fillStyle = 'rgba(20,20,20,.5)'; for (const [x, y] of [[8, 8], [56, 8], [8, 56], [56, 56]]) g.fillRect(x - 2, y - 2, 4, 4); break;
    }
    const t = new this.T.CanvasTexture(c); t.anisotropy = 4;
    return (this.tex[look] = t);
  }
  _makeInst(material, cap, shadows = true, colors = true, geo = this.box) {
    const m = new this.T.InstancedMesh(geo, material, cap);
    m.instanceMatrix.setUsage(this.T.DynamicDrawUsage);
    if (colors) m.setColorAt(0, new this.T.Color('#fff'));
    m.castShadow = m.receiveShadow = shadows; m.frustumCulled = false;
    return m;
  }
  _matMesh(key, need) {
    let im = this.inst[key];
    if (im && im.instanceMatrix.count >= need) return im;
    const cap = Math.max(256, 2 ** Math.ceil(Math.log2(need + 1)));
    const [kind, id] = key.split(':'), def = this.world.mats[id];
    const mat = im ? im.material : new this.T.MeshStandardMaterial({ map: this._texture(def.look), roughness: def.look === 'metal' ? 0.5 : 0.9, metalness: def.look === 'metal' ? 0.4 : 0 });
    if (im) { this.root.remove(im); im.dispose(); }
    im = this._makeInst(mat, cap, true, true, this.geo[kind]);
    im.userData.mat = id; this.root.add(im);
    return (this.inst[key] = im);
  }

  // ---------- state ----------
  setIntegrity(on) { this.integrity = on; this.dirty = true; }
  /** overlay(key) → css colour for every block / wall / piece (power view), or null for normal colours. */
  setOverlay(fn) { this.overlay = fn || null; this.dirty = true; }
  setCutaway(mode, focus, yaw) {
    const c = this.cut, moved = Math.abs(c.yaw - yaw) > 0.04 || Math.hypot(c.x - focus.x, c.y - focus.y, c.z - focus.z) > 0.2;
    if (c.mode !== mode || (mode !== 'up' && moved)) { Object.assign(c, { mode, x: focus.x, y: focus.y, z: focus.z, yaw }); this.dirty = true; this.decorDirty = true; this.vines.dirty = true; }
  }
  /** Floor selector: hide storeys above `level` (null = all). Visibility only. */
  setFloor(level) {
    if (this.floorLevel === level) return;
    this.floorLevel = level; this.dirty = true; this.decorDirty = true; this.vines.dirty = true;
  }
  hiddenAt(x, y, z) {
    if (!floorVisible(y, this.floorLevel)) return true;
    const c = this.cut; if (c.mode === 'up') return false;
    if (y < c.y + 0.75) return false;
    if (Math.hypot(x - c.x, z - c.z) > 9) return false;
    if (c.mode === 'down') return true;
    return (x - c.x) * Math.sin(c.yaw) + (z - c.z) * Math.cos(c.yaw) > -0.6;
  }
  _onChange(e) {
    Object.assign(this.vines, { dirty: true, stale: true, wait: 0.35 }); // regrown once edits settle
    this.dirty = true;
    for (const b of e.collapsed || []) if (b.piece) this._dropPiece(b.k); else this._spawnDebris(b);
    for (const d of e.fell || []) this._dropDecor(d.id);
    this.syncDecor(); this.syncPieces();
    if (this.world.terrain.version !== this.terrainVersion) this.updateTerrain();
  }
  _dropPiece(k) {
    const g = this.pieceGroups.get(k); if (!g) return;
    this.pieceGroups.delete(k); this.root.remove(g);
    this.scene.add(g); this.falling.push({ g, v: 0, t: -this.falling.length * 0.08 });
  }

  _buildRoofs() {
    if (this._roofGroup) { this.root.remove(this._roofGroup); this._roofGroup.traverse(o => o.geometry?.dispose()); }
    this._roofGroup = new this.T.Group(); this.root.add(this._roofGroup);
    for (const r of this.world.roofs || []) {
      const g = roofGeometry(r);
      // slopes in roof colour, gable ends in wall colour, ridge cap darker — 3 draws/roof
      const part = (positions, color) => {
        if (!positions.length) return;
        const geo = new this.T.BufferGeometry();
        geo.setAttribute('position', new this.T.Float32BufferAttribute(positions, 3));
        geo.computeVertexNormals();   // non-indexed => flat shading, clean low-poly facets
        const m = new this.T.Mesh(geo, new this.T.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, side: this.T.DoubleSide }));
        m.castShadow = m.receiveShadow = true;
        this._roofGroup.add(m);
      };
      if (!floorVisible(r.y + 0.01, this.floorLevel)) continue;
      if (this.cut.mode === 'down') continue;   // walls down: roof down too, interior visible
      const base = new this.T.Color(r.color || '#b39a5e');
      part(g.slopes, '#' + base.getHexString());
      part(g.stripes, '#' + base.clone().multiplyScalar(0.78).getHexString());   // shingle bands
      part(g.ends, r.wallColor || '#e4dccb');
      part(g.ridge, r.ridgeColor || '#6f4a2c');
    }
  }

  rebuild() {
    const w = this.world, counts = {}, arms = new Map();
    const bump = key => { counts[key] = (counts[key] || 0) + 1; };
    for (const [k, c] of w.cells) {
      if (c.s === 'thin') { const [x, y, z] = unK(k), a = w.armsOf(x, y, z); arms.set(k, a); bump('post:' + c.m); for (let i = 0; i < a.length; i++) bump('arm:' + c.m); }
      else bump('full:' + c.m);
    }
    // edge walls: two half-thickness slabs (one per paintable side) + posts at grid vertices
    const posts = new Map();
    for (const [k, c] of w.walls) {
      const [x, y, z, a] = unEK(k); counts['half:' + c.m] = (counts['half:' + c.m] || 0) + 2;
      for (const [vx, vz] of a === 0 ? [[x, z], [x + 1, z]] : [[x, z], [x, z + 1]]) { const vk = K(vx, y, vz); if (!posts.has(vk)) { posts.set(vk, k); bump('vpost:' + c.m); } }
    }
    const fill = {};
    for (const key of new Set([...Object.keys(counts), ...Object.keys(this.inst)])) { const im = this._matMesh(key, counts[key] || 0); im.count = 0; fill[key] = im; }
    const { m4, q, v, s, c } = this, up = new this.T.Vector3(0, 1, 0), qz = new this.T.Quaternion().setFromAxisAngle(up, Math.PI / 2), qi = new this.T.Quaternion();
    const D = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [k, cell] of w.cells) {
      const [x, y, z] = unK(k);
      const px = (x + 0.5) * CELL, py = (y + 0.5) * CELL, pz = (z + 0.5) * CELL;
      const sc = this.hiddenAt(px, py, pz) ? 0 : 1;
      if (this.overlay) c.setStyle(this.overlay(k));
      else if (this.integrity) c.setStyle(supportColor(w.ratio(k), w.grounded(k)));
      else c.setStyle(cell.p || w.mats[cell.m].color);
      const hp = w.hp.get(k); if (hp != null && !this.integrity && !this.overlay) c.multiplyScalar(0.55 + 0.45 * hp / w.mats[cell.m].hp);
      const put = (key, x2, z2, rot) => { const im = fill[key]; m4.compose(v.set(x2, py, z2), rot, s.setScalar(sc)); im.setMatrixAt(im.count, m4); im.setColorAt(im.count++, c); };
      if (cell.s !== 'thin') { put('full:' + cell.m, px, pz, qi); continue; }
      put('post:' + cell.m, px, pz, qi);
      for (const a of arms.get(k)) put('arm:' + cell.m, px + D[a][0] * CELL / 4, pz + D[a][1] * CELL / 4, a < 2 ? qi : qz);
    }
    const tq = w.thin / 4;
    const tint = (k, c, paint) => {
      if (this.overlay) this.c.setStyle(this.overlay(k));
      else if (this.integrity) this.c.setStyle(supportColor(w.ratio(k), w.grounded(k)));
      else this.c.setStyle(paint || w.mats[c.m].color);
      const hp = w.hp.get(k); if (hp != null && !this.integrity && !this.overlay) this.c.multiplyScalar(0.55 + 0.45 * hp / w.mats[c.m].hp);
    };
    const putW = (key, px, py, pz, rot, sc) => { const im = fill[key]; m4.compose(v.set(px, py, pz), rot, s.setScalar(sc)); im.setMatrixAt(im.count, m4); im.setColorAt(im.count++, c); };
    for (const [k, cw] of w.walls) {
      const [x, y, z, a] = unEK(k), py = (y + 0.5) * CELL;
      const cx = a === 0 ? (x + 0.5) * CELL : x * CELL, cz = a === 0 ? z * CELL : (z + 0.5) * CELL;
      const sc = this.hiddenAt(cx, py, cz) ? 0 : 1, rot = a === 0 ? qi : qz;
      tint(k, cw, cw.p0); putW('half:' + cw.m, cx - (a === 1 ? tq : 0), py, cz - (a === 0 ? tq : 0), rot, sc);
      tint(k, cw, cw.p1); putW('half:' + cw.m, cx + (a === 1 ? tq : 0), py, cz + (a === 0 ? tq : 0), rot, sc);
    }
    for (const [vk, ek] of posts) {
      const [vx, y, vz] = unK(vk), cw = w.walls.get(ek), px = vx * CELL, py = (y + 0.5) * CELL, pz = vz * CELL;
      tint(ek, cw, null); putW('vpost:' + cw.m, px, py, pz, qi, this.hiddenAt(px, py, pz) ? 0 : 1);
    }
    for (const im of Object.values(fill)) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
    this._paintPieces();
    this._buildRoofs();
    this.dirty = false;
  }

  // ---------- ghost cells / cursor ----------
  /** scaleOf(cell) → [sx, sz] lets thin-wall previews show their real thickness. */
  ghostCells(cells, color, scaleOf) {
    const g = this._ghost, { m4, q, v, s } = this;
    g.count = 0; if (!cells?.length) return;
    g.material.color.setStyle(color);
    for (const cell of cells) {
      const [x, y, z, a] = cell;
      if (g.count >= 4096) break;
      if (cell.length === 4) {
        const t = this.world.thin / CELL * 1.2;
        m4.compose(a === 0 ? v.set((x + 0.5) * CELL, (y + 0.5) * CELL, z * CELL) : v.set(x * CELL, (y + 0.5) * CELL, (z + 0.5) * CELL), q.identity(), a === 0 ? s.set(1.0, 1.0, t) : s.set(t, 1.0, 1.0));
        g.setMatrixAt(g.count++, m4); continue;
      }
      const [sx, sz] = scaleOf ? scaleOf(cell) : [1.02, 1.02];
      m4.compose(v.set((x + 0.5) * CELL, (y + 0.5) * CELL, (z + 0.5) * CELL), q.identity(), s.set(sx, 1.02, sz));
      g.setMatrixAt(g.count++, m4);
    }
    g.instanceMatrix.needsUpdate = true;
  }
  cursorAt(cell, color = '#5fe0cc') {
    if (!cell) { this.cursor.visible = false; return; }
    this.cursor.visible = true; this.cursor.material.color.setStyle(color);
    this.cursor.position.set((cell[0] + 0.5) * CELL, (cell[1] + 0.5) * CELL, (cell[2] + 0.5) * CELL);
  }

  // ---------- decorations ----------
  syncDecor() {
    const w = this.world;
    for (const [id, g] of this.decorGroups) if (!w.decor.has(id)) { this.root.remove(g); this.decorGroups.delete(id); }
    for (const d of w.decor.values()) if (!this.decorGroups.has(d.id)) {
      const g = this.makeDecor(d.type); g.position.set(d.pos.x, d.pos.y, d.pos.z); g.rotation.y = d.yaw;
      g.traverse(o => { o.userData.decorId = d.id; }); this.root.add(g); this.decorGroups.set(d.id, g);
    }
    this.decorDirty = true;
  }
  _applyDecorCut() {
    for (const [id, g] of this.decorGroups) g.visible = !this.hiddenAt(g.position.x, g.position.y + 0.1, g.position.z);
    this.decorDirty = false;
  }
  ghostDecorAt(pv, type) {
    this.snapMarkers(pv && pv.near ? pv : null);
    if (!pv || !type) { if (this.ghostDecor) this.ghostDecor.visible = false; return; }
    if (this.ghostDecorType !== type) {
      if (this.ghostDecor) this.scene.remove(this.ghostDecor);
      this.ghostDecor = this.makeDecor(type, this.ghostDecorMat); this.ghostDecorType = type;
      this.ghostDecor.traverse(o => { o.raycast = () => {}; o.castShadow = false; }); this.scene.add(this.ghostDecor);
    }
    const g = this.ghostDecor; g.visible = !!pv.pos;
    if (!pv.pos) return;
    g.position.set(pv.pos.x, pv.pos.y, pv.pos.z); g.rotation.y = pv.yaw;
    this.ghostDecorMat.color.setStyle(pv.valid ? '#7cf0d0' : '#ff3b30');
  }
  pickDecor(raycaster) {
    const hits = raycaster.intersectObjects([...this.decorGroups.values()].filter(g => g.visible), true);
    const h = hits[0]; if (!h) return null;
    return { decorId: h.object.userData.decorId, point: { x: h.point.x, y: h.point.y, z: h.point.z }, t: h.distance };
  }

  // GLB prop decor (core/props.js). Reuse rules, for any-device budgets:
  // one load per model file, clones share geometry + material; one texture atlas per
  // pack (every KayKit GLB embeds the identical 15.8 KB atlas — upload it once, not
  // once per prop). 'primitive' mode skips models entirely: a two-box proxy per prop.
  _makeProp(g, def, override, box) {
    const W = def.fp[0] * CELL, D = def.fp[1] * CELL;
    const proxyGroup = new this.T.Group(); proxyGroup.visible = false; g.add(proxyGroup);
    const proxy = () => { box(W * 0.85, def.h, D * 0.85, 0, def.h / 2, 0, '#7a5232', null, proxyGroup); box(W * 0.9, 0.06, D * 0.9, 0, def.h + 0.03, 0, '#4b3220', null, proxyGroup); };
    if (this.propMode !== 'glb' || !this.T.GLTFLoader) { proxy(); proxyGroup.visible = true; return; }
    proxy();   // LOD stand-in beyond lodDist (two boxes, 24 tris)
    const holder = new this.T.Group(); g.add(holder);
    if (this.lodDist > 0 && !override) this._lodProps.push({ g, holder, proxyGroup });
    const attach = scene => {
      // Skeleton-aware clone: plain clone() leaves SkinnedMesh.skeleton pointing
      // at the source scene's bones (never in the render graph, stale matrices),
      // so skinned props (sporecap/bat) collapse/invisible in scene + thumbnails.
      const m = scene.clone(true);
      const srcNodes = [], dstNodes = [];
      scene.traverse(o => srcNodes.push(o)); m.traverse(o => dstNodes.push(o));
      const nodeMap = new Map(srcNodes.map((o, i) => [o, dstNodes[i]]));
      m.traverse(o => {
        if (o.isSkinnedMesh && o.skeleton) {
          o.bind(new this.T.Skeleton(o.skeleton.bones.map(b => nodeMap.get(b) || b), o.skeleton.boneInverses), o.bindMatrix);
          o.frustumCulled = false;   // geometry bounds are bind-pose tiny; skinning moves verts
        }
      });
      if (def.scale) m.scale.setScalar(def.scale);
      m.traverse(o => {
        if (!o.isMesh) return;
        o.castShadow = o.receiveShadow = !override;
        if (override) { o.material = override; o.raycast = () => {}; }
        else if (def.atlas) {   // one shared pack atlas file; GLBs ship textureless
          this._atlases ||= new Map();
          if (!this._atlases.has(def.pack)) {
            // GLBs ship textureless: if the shared atlas fails, tint warm instead of
            // rendering white (see README — outside the sandbox they need the atlas).
            const tex = new this.T.TextureLoader().load(this.propBase + def.atlas, undefined, undefined,
              () => { this._atlasFailed = true; o.material.map = null; o.material.color.setStyle('#8a6a4a'); o.material.needsUpdate = true; });
            tex.flipY = false; if (this.T.sRGBEncoding) tex.encoding = this.T.sRGBEncoding;
            this._atlases.set(def.pack, tex);
          }
          if (this._atlasFailed) { o.material.map = null; o.material.color.setStyle('#8a6a4a'); }
          else o.material.map = this._atlases.get(def.pack);
          o.material.needsUpdate = true;
        }
      });
      holder.add(m);
      // picking/ghost code tags decorId on the group at sync time; late meshes need it too
      const id = g.children[0]?.userData?.decorId ?? holder.parent?.userData?.decorId;
      if (id != null) m.traverse(o => { o.userData.decorId = id; });
    };
    // Already-loaded model attaches synchronously — thumbnail rendering draws in the
    // same tick, so a .then() append would still photograph the placeholder.
    this._modelScenes ||= new Map();
    const cached = this._modelScenes.get(def.model);
    if (cached) { attach(cached); return; }
    const ph = box(W * 0.85, def.h, D * 0.85, 0, def.h / 2, 0, '#888');   // until the model lands
    let load = this._models.get(def.model);
    if (!load) {
      load = new Promise((res, rej) => new this.T.GLTFLoader().load(this.propBase + def.model, gltf => res(gltf.scene), undefined, rej));
      this._models.set(def.model, load);
    }
    load.then(scene => {
      this._modelsReady.add(def.model);
      this._modelScenes.set(def.model, scene);
      attach(scene); ph.visible = false;
    }).catch(() => { this._modelsReady.add(def.model); /* placeholder stays: a missing model never breaks the build */ });
  }

  /** True when a decor type can be thumbnailed truthfully (model loaded, or no model). */
  propReady(type) {
    const def = this.world.decorDefs[type];
    return !def?.model || this.propMode !== 'glb' || this._modelsReady.has(def.model);
  }

  makeDecor(type, override) {
    const T = this.T, g = new T.Group(), def = this.world.decorDefs[type];
    const cache = this._mc ||= {};
    // electric lights get their own glow material per device, so power can dim them one by one
    const M = (color, glow) => override || (def.elec && glow ? Object.assign(new T.MeshStandardMaterial({ color, roughness: 0.6, emissive: new T.Color(glow), emissiveIntensity: 0 }), { userData: { elecGlow: true } })
      : (cache[color + (glow || '')] ||= Object.assign(new T.MeshStandardMaterial({ color, roughness: 0.85, ...(glow ? { emissive: new T.Color(glow), emissiveIntensity: 1.4 * this.glowMul } : {}) }), { userData: { glow: !!glow } })));
    const box = (w, h, d, x, y, z, col, glow, parent = g) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), M(col, glow)); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
    const cyl = (r1, r2, h, x, y, z, col, glow, seg = 10) => { const m = new T.Mesh(new T.CylinderGeometry(r1, r2, h, seg), M(col, glow)); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
    const cone = (r, h, x, y, z, col, glow) => { const m = new T.Mesh(new T.ConeGeometry(r, h, 7), M(col, glow)); m.position.set(x, y, z); g.add(m); return m; };
    const W = (def.fp?.[0] || 1) * CELL, D = (def.fp?.[1] || 1) * CELL;
    const wood = '#7a5232', dark = '#4b3220', iron = '#3d4047', flame = '#ffb347', cloth = '#2f8f86';
    const legs = (w, d, h, t, col) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(t, h, t, sx * (w / 2 - t), h / 2, sz * (d / 2 - t), col); };
    if (def.elec) { buildDevice(type, { T, g, def, W, D, M, box, cyl, cone, override }); return g; }
    if (def.model) { this._makeProp(g, def, override, box); return g; }
    switch (type) {
      case 'table': box(W - 0.04, 0.06, D - 0.04, 0, def.h - 0.03, 0, wood); legs(W - 0.1, D - 0.1, def.h - 0.06, 0.07, dark); break;
      case 'chair': box(0.4, 0.05, 0.4, 0, 0.45, 0, wood); legs(0.38, 0.38, 0.45, 0.05, dark); box(0.4, 0.5, 0.05, 0, 0.72, -0.18, wood); break;
      case 'bed': box(W, 0.3, D, 0, 0.15, 0, dark); box(W - 0.1, 0.14, D - 0.15, 0, 0.37, 0.05, '#e8e1d0'); box(W - 0.1, 0.06, D * 0.62, 0, 0.47, D * 0.17, cloth); box(W - 0.3, 0.1, 0.28, 0, 0.48, -D / 2 + 0.25, '#f4efe4'); box(W, 0.8, 0.08, 0, 0.4, -D / 2 + 0.04, wood); break;
      case 'chest': box(W - 0.04, 0.38, D - 0.06, 0, 0.19, 0, wood); box(W - 0.02, 0.12, D - 0.04, 0, 0.44, 0, dark); for (const x of [-W / 3, W / 3]) box(0.05, 0.5, D - 0.02, x, 0.25, 0, iron); break;
      case 'barrel': cyl(0.2, 0.22, 0.9, 0, 0.45, 0, wood); for (const y of [0.15, 0.75]) cyl(0.225, 0.225, 0.05, 0, y, 0, iron); break;
      case 'bookshelf': { box(W, def.h, 0.06, 0, def.h / 2, -D / 2 + 0.03, dark); for (const x of [-1, 1]) box(0.05, def.h, D, x * (W / 2 - 0.025), def.h / 2, 0, wood);
        const cols = ['#8a2f2f', '#2f5f8a', '#c9a14a', '#3f7a3f', '#6b3f7a'];
        for (let s = 0; s < 4; s++) { const y = 0.05 + s * 0.46; box(W - 0.1, 0.04, D - 0.04, 0, y, 0, wood); for (let b = 0; b < 7; b++) box(0.1, 0.28 + (b % 3) * 0.04, D - 0.16, -W / 2 + 0.12 + b * 0.12, y + 0.18, 0, cols[(b + s) % 5]); } break; }
      case 'rug': box(W - 0.08, 0.02, D - 0.08, 0, 0.01, 0, '#8e3b3b'); box(W - 0.4, 0.022, D - 0.4, 0, 0.012, 0, '#c9a14a'); box(W - 0.6, 0.024, D - 0.6, 0, 0.013, 0, '#8e3b3b'); break;
      case 'hearth': box(W, 0.2, D, 0, 0.1, 0, '#6f706b'); box(W, 1.0, 0.25, 0, 0.5, -D / 2 + 0.12, '#7d7e78'); for (const x of [-1, 1]) box(0.22, 0.8, D - 0.3, x * (W / 2 - 0.11), 0.5, 0.1, '#7d7e78'); box(0.5, 0.08, 0.2, 0, 0.24, 0, dark); cone(0.2, 0.45, 0, 0.48, 0, flame, '#ff7a1a'); break;
      case 'workbench': box(W, 0.08, D, 0, def.h - 0.04, 0, wood); legs(W - 0.1, D - 0.1, def.h - 0.08, 0.08, dark); box(W - 0.2, 0.04, D - 0.2, 0, 0.25, 0, dark); box(0.16, 0.12, 0.14, W / 2 - 0.2, def.h + 0.06, 0, iron); break;
      case 'fern': cyl(0.17, 0.13, 0.32, 0, 0.16, 0, '#9a5a3a'); for (let i = 0; i < 6; i++) { const c = cone(0.07, 0.55, Math.cos(i) * 0.08, 0.55, Math.sin(i) * 0.08, '#3f7a3a'); c.rotation.set(Math.sin(i) * 0.5, 0, Math.cos(i) * 0.5); } break;
      case 'torch': { const s = box(0.05, 0.35, 0.05, 0, 0, 0.12, dark); s.rotation.x = 0.5; box(0.08, 0.06, 0.06, 0, -0.08, 0.04, iron); cone(0.06, 0.16, 0, 0.22, 0.21, flame, '#ff8a2a'); break; }
      case 'banner': cyl(0.025, 0.025, 0.8, 0, 0.2, 0.06, dark).rotation.z = Math.PI / 2; box(0.6, 1.3, 0.02, 0, -0.47, 0.07, cloth); box(0.2, 0.2, 0.025, 0, -0.35, 0.075, '#c9a14a'); break;
      case 'painting': box(0.56, 0.44, 0.04, 0, 0, 0.02, '#c9a14a'); box(0.48, 0.36, 0.045, 0, 0, 0.02, '#3c6e8f'); box(0.48, 0.12, 0.05, 0, -0.12, 0.02, '#4f7a3a'); break;
      case 'wallshelf': box(0.46, 0.04, 0.2, 0, 0, 0.1, wood); for (const x of [-0.16, 0.16]) box(0.03, 0.12, 0.14, x, -0.07, 0.07, iron); break;
      case 'lantern': cyl(0.01, 0.01, 0.25, 0, -0.12, 0, iron, null, 4); box(0.16, 0.24, 0.16, 0, -0.38, 0, iron); box(0.12, 0.18, 0.12, 0, -0.38, 0, '#ffd27a', '#ffb840'); break;
      case 'chandelier': cyl(0.01, 0.01, 0.4, 0, -0.2, 0, iron, null, 4); { const ring = new T.Mesh(new T.TorusGeometry(0.35, 0.025, 6, 20), M(iron)); ring.rotation.x = Math.PI / 2; ring.position.y = -0.45; g.add(ring); }
        for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; cyl(0.02, 0.02, 0.1, Math.cos(a) * 0.35, -0.38, Math.sin(a) * 0.35, '#efe6cf'); cone(0.02, 0.06, Math.cos(a) * 0.35, -0.3, Math.sin(a) * 0.35, flame, '#ffb840'); } break;
      case 'candle': cyl(0.035, 0.035, 0.15, 0, 0.075, 0, '#efe6cf'); cone(0.018, 0.05, 0, 0.18, 0, flame, '#ffb840'); break;
      case 'mug': cyl(0.045, 0.04, 0.11, 0, 0.055, 0, '#8a6a4a'); box(0.015, 0.06, 0.035, 0.055, 0.06, 0, '#8a6a4a'); break;
      case 'books': box(0.2, 0.04, 0.14, 0, 0.02, 0, '#8a2f2f'); box(0.18, 0.04, 0.13, 0.01, 0.06, 0, '#2f5f8a'); box(0.19, 0.04, 0.14, -0.01, 0.1, 0, '#c9a14a'); break;
      case 'pot': cyl(0.07, 0.055, 0.12, 0, 0.06, 0, '#9a5a3a'); for (let i = 0; i < 4; i++) cone(0.04, 0.2, Math.cos(i * 1.6) * 0.03, 0.2, Math.sin(i * 1.6) * 0.03, '#3f7a3a'); break;
      default: box(W, def.h || 0.5, D, 0, (def.h || 0.5) / 2, 0, '#888');
    }
    return g;
  }

  /** Flame/lamp emissive strength (day/night rigs drive this). */
  setGlow(mul) {
    this.glowMul = mul;
    for (const m of Object.values(this._mc || {})) if (m.userData.glow) m.emissiveIntensity = 1.4 * mul;
  }
  /** Light sources from glowing decorations, for a lamp-light pool. */
  glowSources() {
    const out = [], up = { floor: 0.55, wall: 0.25, ceiling: -0.4, surface: 0.22 };
    for (const d of this.world.decor.values()) {
      const def = this.world.decorDefs[d.type]; if (!def.glow) continue;
      if (def.elec && !(this.lightOn?.(d.id) ?? true)) continue;
      const g = this.decorGroups.get(d.id); if (g && !g.visible) continue;
      out.push({ x: d.pos.x + Math.sin(d.yaw) * (def.rule === 'wall' ? 0.25 : 0), y: d.pos.y + up[def.rule], z: d.pos.z + Math.cos(d.yaw) * (def.rule === 'wall' ? 0.25 : 0), color: def.glow });
    }
    return out;
  }

  // ---------- vines ----------
  /** Hanging vines along wall tops, rims and ceiling edges (core/Vines.js, the rules Iron Sparrow grows
      them by). level: the building file's "vines" (0..2); seed: any integer. One merged, alpha-tested mesh. */
  setVines({ on = this.vines.on, level = this.vines.level, seed = this.vines.seed } = {}) {
    const v = this.vines;
    if (on === v.on && level === v.level && seed === v.seed) return;
    Object.assign(v, { on, level, seed, dirty: true, stale: true, wait: 0 });
    if (v.mesh) v.mesh.visible = on;
  }
  _vineTexture() {
    if (this._vineTex) return this._vineTex;
    const s = 128, c = document.createElement('canvas'); c.width = c.height = s;
    const g = c.getContext('2d');
    let seed = 7; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 9; i++) { // tendrils from the top edge down, leaves along them
      let x = (i + 0.3 + r() * 0.4) * s / 9, y = 0; const end = s * (0.55 + r() * 0.45);
      g.strokeStyle = 'rgba(70,90,40,1)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 0);
      while (y < end) {
        y += 6; x += (r() - 0.5) * 5; g.lineTo(x, y);
        if (r() < 0.8) { g.save(); g.translate(x, y); g.rotate((r() - 0.5) * 2.4); g.fillStyle = `hsl(${88 + r() * 30},${40 + r() * 20}%,${30 + r() * 22}%)`; g.beginPath(); g.ellipse(4 * (r() < 0.5 ? -1 : 1), 0, 6, 3.2, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
      }
      g.stroke();
    }
    const t = new this.T.CanvasTexture(c); t.wrapS = this.T.RepeatWrapping; t.anisotropy = 4;
    return (this._vineTex = t);
  }
  _buildVines() {
    const T = this.T, v = this.vines; v.dirty = false;
    if (v.stale) { v.strips = previewWorldVines(this.world, { level: v.level, seed: v.seed }); v.stale = false; } // the cutaway only re-filters
    const strips = v.strips.filter(st => !this.hiddenAt(st.x, st.y - 0.1, st.z));
    v.count = strips.length;
    const pos = [], nor = [], uv = [], col = [], idx = [];
    for (const st of strips) {
      const th = Math.atan2(st.nx, st.nz), ct = Math.cos(th), sn = Math.sin(th), ph = (st.x + st.z) * 3, base = pos.length / 3;
      const n = Math.sin(st.x * 12.9898 + st.z * 78.233 + st.y) * 43758.5453, f = n - Math.floor(n);
      const tint = new T.Color().setHSL(0.23 + f * 0.05, 0.28, 0.66 + (n * 7 - Math.floor(n * 7)) * 0.3);
      for (let j = 0; j <= 3; j++) for (let i = 0; i <= 1; i++) {
        let ly = -j / 3 * st.len;
        const lx = (i - 0.5) * st.w * (0.75 + 0.25 * Math.sin(ly * 2 + ph));       // ragged outline
        if (j === 3) ly += (0.5 + 0.5 * Math.sin(lx * 5 + ph)) * Math.min(0.5, st.len * 0.3); // uneven tips
        pos.push(st.x + lx * ct, st.y + ly, st.z - lx * sn); nor.push(st.nx, 0, st.nz);
        uv.push(i * st.w / 1.5, 1 + ly / 3); col.push(tint.r, tint.g, tint.b);
      }
      for (let j = 0; j < 3; j++) { const a = base + j * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
    if (!v.mesh) {
      v.mesh = new T.Mesh(new T.BufferGeometry(), new T.MeshStandardMaterial({ map: this._vineTexture(), vertexColors: true, alphaTest: 0.5, side: T.DoubleSide, roughness: 0.95 }));
      v.mesh.castShadow = true; v.mesh.raycast = () => {}; this.scene.add(v.mesh);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    v.mesh.geometry.dispose(); v.mesh.geometry = g; v.mesh.visible = v.on;
  }

  // ---------- debris ----------
  _spawnDebris(b) {
    if (this.debris.length >= 2048) return;
    const r = () => Math.random() - 0.5;
    this.debris.push({ p: b.w ? [...b.w] : [(b.x + 0.5) * CELL, (b.y + 0.5) * CELL, (b.z + 0.5) * CELL], s: b.edge != null ? (b.edge === 0 ? [1, 1, 0.3] : [0.3, 1, 1]) : [1, 1, 1], v: [r() * 1.5, r(), r() * 1.5], a: [r() * 4, r() * 4, r() * 4], t: -Math.min(0.6, this.debris.length * 0.004), col: b.p || this.world.mats[b.m].color });
  }
  _dropDecor(id) {
    const g = this.decorGroups.get(id); if (!g) return;
    this.decorGroups.delete(id); this.root.remove(g); this.scene.add(g);
    this.falling.push({ g, v: 0, t: 0 });
  }
  update(dt, camPos) {
    if (this.dirty) this.rebuild();
    if (this.lodDist > 0 && camPos && this._lodProps.length) {
      this._lodProps = this._lodProps.filter(e => e.g.parent);
      for (const e of this._lodProps) {
        e.holder.getWorldPosition(this.v);
        const far = lodFar(this.v.distanceTo(camPos), this.lodDist);
        e.holder.visible = !far; e.proxyGroup.visible = far;
      }
    }
    if (this._markers?.visible) for (const o of this._markers.children) if (o.userData.spin) o.rotation.y += dt * 1.6;
    if (this.decorDirty) this._applyDecorCut();
    if (this.vines.dirty && this.vines.on && (this.vines.wait -= dt) <= 0) this._buildVines();
    const im = this._debris, { m4, q, v, s, c } = this, e = new this.T.Euler();
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i]; d.t += dt; if (d.t < 0) continue;
      d.v[1] -= 14 * dt; for (let j = 0; j < 3; j++) d.p[j] += d.v[j] * dt;
      const gy = this.world.terrain.heightAt(d.p[0], d.p[2]) + 0.25;
      if (d.p[1] < gy) { d.p[1] = gy; d.v[1] *= -0.25; d.v[0] *= 0.6; d.v[2] *= 0.6; }
      if (d.t > 1.6) this.debris.splice(i, 1);
    }
    im.count = 0;
    for (const d of this.debris) {
      const k = d.t < 0 ? 0 : d.t;
      q.setFromEuler(e.set(d.a[0] * k, d.a[1] * k, d.a[2] * k));
      const f = Math.max(0.01, 1 - Math.max(0, k - 0.9) / 0.7);
      m4.compose(v.set(...d.p), q, s.set(d.s[0] * f, d.s[1] * f, d.s[2] * f));
      im.setMatrixAt(im.count, m4); im.setColorAt(im.count++, c.setStyle(d.col));
    }
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
    for (let i = this.falling.length - 1; i >= 0; i--) {
      const f = this.falling[i]; f.t += dt; if (f.t < 0) continue; f.v -= 12 * dt; f.g.position.y += f.v * dt; f.g.rotation.z += dt * 1.5;
      f.g.scale.setScalar(Math.max(0.01, 1 - Math.max(0, f.t - 0.6) / 0.6));
      if (f.t > 1.2) { this.scene.remove(f.g); this.falling.splice(i, 1); }
    }
  }
}
