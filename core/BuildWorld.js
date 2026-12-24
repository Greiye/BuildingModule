// BuildWorld — one building core for every game:
//   • 0.5 m cells + materials, stamps, carving                (Enshrouded)
//   • edge walls on grid lines, rooms, decorations, paint      (The Sims)
//   • free-placed snapping pieces (floors, walls, beams, roofs) (Valheim)
//   • editable terrain (landscaping) that grounds everything
// All of it shares ONE support graph (Valheim structural integrity + collapse), one undo stack
// and one save format. No engine or DOM dependencies.
import { CELL, MATERIALS, STAMPS, DECOR, PIECES, pieceCost, WIRE_PRICE } from './catalog.js';
import { V, add, sub, vec, basis, apply, corners, resize, overlap, len, dist } from './math.js';
import { Terrain, LAYERS } from './Terrain.js';

export { CELL, MATERIALS, STAMPS, DECOR, PIECES, LAYERS, Terrain };

// ---------------- keys ----------------
// cells: K ≥ 0 · edge walls: EK < 0 · pieces: 'p<id>' strings — all live in one graph.
const OFF = 1024, SPAN = 2048, YS = 512, YOFF = 128;
export const K = (x, y, z) => ((x + OFF) * SPAN + (z + OFF)) * YS + (y + YOFF);
export function unK(k) { const yy = k % YS, t = (k - yy) / YS, z = (t % SPAN) - OFF, x = (t - (z + OFF)) / SPAN - OFF; return [x, yy - YOFF, z]; }
// Edge walls: axis 0 runs along +x from vertex (x,z) to (x+1,z), separating cells z-1 | z;
// axis 1 runs along +z from (x,z) to (x,z+1), separating cells x-1 | x.
export const EK = (x, y, z, a) => -(K(x, y, z) * 2 + a + 1);
export function unEK(k) { const n = -k - 1, a = n % 2; return [...unK((n - a) / 2), a]; }
export const PK = id => 'p' + id;
export const keyOf = c => (typeof c === 'string' ? c : c.length === 4 ? EK(c[0], c[1], c[2], c[3]) : K(c[0], c[1], c[2]));
export const unKey = k => (typeof k === 'string' ? k : k < 0 ? unEK(k) : unK(k));
const isP = k => typeof k === 'string';
const yOf = k => (k < 0 ? unEK(k)[1] : unK(k)[1]);
const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

function rotXZ(x, z, sx, sz, r) {
  switch (r & 3) { case 1: return [sz - 1 - z, x]; case 2: return [sx - 1 - x, sz - 1 - z]; case 3: return [z, sx - 1 - x]; default: return [x, z]; }
}
const shrink = o => resize(o, h => Math.max(h - 0.1, h * 0.4));
const fatten = o => resize(o, h => h + 0.03);
const boxObb = b => ({ c: V((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2), a: [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)], h: [(b[3] - b[0]) / 2, (b[4] - b[1]) / 2, (b[5] - b[2]) / 2] });
const r4 = v => Math.round(v * 1e4) / 1e4;

class MaxHeap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(key, val) {
    const k = this.k, v = this.v; k.push(key); v.push(val);
    let i = k.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (v[p] >= v[i]) break; [k[p], k[i]] = [k[i], k[p]]; [v[p], v[i]] = [v[i], v[p]]; i = p; }
  }
  pop() {
    const k = this.k, v = this.v, top = [k[0], v[0]], lk = k.pop(), lv = v.pop();
    if (k.length) {
      k[0] = lk; v[0] = lv;
      for (let i = 0; ;) {
        const l = 2 * i + 1, r = l + 1; let m = i;
        if (l < k.length && v[l] > v[m]) m = l;
        if (r < k.length && v[r] > v[m]) m = r;
        if (m === i) break;
        [k[m], k[i]] = [k[i], k[m]]; [v[m], v[i]] = [v[i], v[m]]; i = m;
      }
    }
    return top;
  }
}

/** Valheim-like support colour: blue when grounded, else red (0) → green (1). */
export function supportColor(ratio, grounded) {
  if (grounded) return '#3f86ff';
  return `hsl(${Math.round(Math.max(0, Math.min(1, ratio)) * 120)}, 85%, 48%)`;
}

export class BuildWorld {
  constructor(o = {}) {
    this.mats = o.materials || MATERIALS;
    this.stamps = o.stamps || STAMPS;
    this.decorDefs = o.decor || DECOR;
    this.pieceDefs = o.pieces || PIECES;
    this.thin = o.thin ?? 0.15;                       // edge-wall thickness (m)
    this.terrain = o.terrain || new Terrain(o.terrainSize || {});
    this.snapRadius = o.snapRadius ?? 1;
    this.cells = new Map();   // K → { m, p, s? }
    this.walls = new Map();   // EK → { m, p0, p1 }
    this.pieces = new Map();  // 'p<id>' → { defId, m, pos, yaw, obb, corners, aabb, snaps, hk }
    this.pgrid = new Map();   // 4 m spatial hash of pieces
    this.hp = new Map(); this.support = new Map();
    this.decor = new Map(); this.occ = new Map();
    this.nextDecor = 1; this.nextPiece = 1;
    this.markers = [];        // gameplay data from generators: { kind, x, y, z, building, room? }
    this.roofs = [];          // smooth prism roofs (core/roof.js records), optional save field
    this.stockpile = { wood: 0, stone: 0, iron: 0, thatch: 0 };   // resource stock (costs zero for now)
    this.wires = new Map();   // K of the air cell a wire runs through → { h: host key | 'ground', n: [nx,ny,nz] (host → wire) }
    this.power = null;        // set by core/Electric.js PowerGrid
    this.undoStack = []; this.redoStack = []; this.rec = null;
    this.handlers = {};
    this._g = new Map();
  }
  on(t, fn) { (this.handlers[t] ||= []).push(fn); return () => { this.handlers[t] = this.handlers[t].filter(f => f !== fn); }; }
  emit(t, e) { for (const fn of this.handlers[t] || []) fn(e); }

  // ================= shapes / tools =================
  stampCells(id, [tx, ty, tz], r = 0) {
    const s = this.stamps[id], [sx, sy, sz] = s.size, [w, d] = r & 1 ? [sz, sx] : [sx, sz];
    const x0 = tx - Math.floor(w / 2), z0 = tz - Math.floor(d / 2), out = [];
    for (let x = 0; x < sx; x++) for (let y = 0; y < sy; y++) for (let z = 0; z < sz; z++) {
      if (s.fn && !s.fn(x, y, z, s.size)) continue;
      const [rx, rz] = rotXZ(x, z, sx, sz, r);
      out.push([x0 + rx, ty + y, z0 + rz]);
    }
    return out;
  }
  /** Block wall (0.5 m thick) along the dominant axis between cells a and b. */
  wallCells(a, b, h) {
    const dx = b[0] - a[0], dz = b[2] - a[2], out = [];
    const alongX = Math.abs(dx) >= Math.abs(dz), n = alongX ? Math.abs(dx) : Math.abs(dz), s = Math.sign(alongX ? dx : dz) || 1;
    for (let i = 0; i <= n; i++) for (let y = 0; y < h; y++) out.push(alongX ? [a[0] + i * s, a[1] + y, a[2]] : [a[0], a[1] + y, a[2] + i * s]);
    return out;
  }
  /** Block room: floor slab + perimeter block walls. */
  roomCells(a, b, h) {
    const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), z0 = Math.min(a[2], b[2]), z1 = Math.max(a[2], b[2]), y = a[1], out = [];
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      out.push([x, y, z]);
      if (x === x0 || x === x1 || z === z0 || z === z1) for (let k = 1; k <= h; k++) out.push([x, y + k, z]);
    }
    return out;
  }
  /** Sims wall drag between grid vertices a, b = [vx, y, vz]: edge segments, h tall. */
  wallEdges(a, b, h) {
    const dx = b[0] - a[0], dz = b[2] - a[2], out = [], alongX = Math.abs(dx) >= Math.abs(dz);
    const lo = alongX ? Math.min(a[0], b[0]) : Math.min(a[2], b[2]), hi = alongX ? Math.max(a[0], b[0]) : Math.max(a[2], b[2]);
    for (let i = lo; i < hi; i++) for (let y = 0; y < h; y++) out.push(alongX ? [i, a[1] + y, a[2], 0] : [a[0], a[1] + y, i, 1]);
    return out;
  }
  /** Sims room: floor cells over the rectangle + perimeter edge walls on top. */
  roomEdges(a, b, h) {
    const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), z0 = Math.min(a[2], b[2]), z1 = Math.max(a[2], b[2]), y = a[1], out = [];
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) out.push([x, y, z]);
    for (let k = 1; k <= h; k++) {
      for (let x = x0; x <= x1; x++) out.push([x, y + k, z0, 0], [x, y + k, z1 + 1, 0]);
      for (let z = z0; z <= z1; z++) out.push([x0, y + k, z, 1], [x1 + 1, y + k, z, 1]);
    }
    return out;
  }
  /** Straight run of edge segments around a hit edge (door/window cutters, paint). */
  edgeRun([x, y, z, a], w, h) {
    const out = [], o = -Math.floor(w / 2);
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) out.push(a === 0 ? [x + o + i, y + j, z, 0] : [x, y + j, z + o + i, 1]);
    return out;
  }

  // ================= graph =================
  node(k) { return isP(k) ? this.pieces.get(k) : k < 0 ? this.walls.get(k) : this.cells.get(k); }
  has(k) { return isP(k) ? this.pieces.has(k) : k < 0 ? this.walls.has(k) : this.cells.has(k); }
  *nodes() { yield* this.cells; yield* this.walls; yield* this.pieces; }
  /** World AABB [x0,y0,z0,x1,y1,z1] of a cell or edge wall. */
  boxOf(k) {
    if (k >= 0) { const [x, y, z] = unK(k); return [x * CELL, y * CELL, z * CELL, (x + 1) * CELL, (y + 1) * CELL, (z + 1) * CELL]; }
    const [x, y, z, a] = unEK(k), h = this.thin / 2;
    return a === 0 ? [x * CELL, y * CELL, z * CELL - h, (x + 1) * CELL, (y + 1) * CELL, z * CELL + h] : [x * CELL - h, y * CELL, z * CELL, x * CELL + h, (y + 1) * CELL, (z + 1) * CELL];
  }
  centre(k) {
    if (isP(k)) { const c = this.pieces.get(k).obb.c; return [c.x, c.y, c.z]; }
    const b = this.boxOf(k); return [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2];
  }
  /** Is this node resting on the terrain? (cached per recompute) */
  grounded(k) {
    let g = this._g.get(k); if (g !== undefined) return g;
    const T = this.terrain;
    if (isP(k)) { const p = this.pieces.get(k); g = !!p && p.corners.some(c => c.y <= T.heightAt(c.x, c.z) + 0.05); }
    else {   // rests on the highest terrain point under its footprint (corners + centre)
      const b = this.boxOf(k), top = Math.max(T.heightAt(b[0], b[2]), T.heightAt(b[3], b[2]), T.heightAt(b[0], b[5]), T.heightAt(b[3], b[5]), T.heightAt((b[0] + b[3]) / 2, (b[2] + b[5]) / 2));
      g = b[1] <= top + 0.05;
    }
    this._g.set(k, g); return g;
  }
  _pkeys(b, pad = 0) {
    const c = 4, f = v => Math.floor(v / c), out = [];
    for (let x = f(b.min.x - pad); x <= f(b.max.x + pad); x++) for (let y = f(b.min.y - pad); y <= f(b.max.y + pad); y++) for (let z = f(b.min.z - pad); z <= f(b.max.z + pad); z++) out.push(x + ',' + y + ',' + z);
    return out;
  }
  piecesNear(aabb, pad = 0) { const s = new Set(); for (const h of this._pkeys(aabb, pad)) for (const k of this.pgrid.get(h) || []) s.add(k); return s; }
  /** Grid nodes (cells + edges) whose boxes touch the fattened OBB. */
  _gridTouching(obb, aabb) {
    const out = [], fo = fatten(obb), f = v => Math.floor(v / CELL);
    for (let x = f(aabb.min.x - 0.1); x <= f(aabb.max.x + 0.1); x++) for (let y = f(aabb.min.y - 0.1); y <= f(aabb.max.y + 0.1); y++) for (let z = f(aabb.min.z - 0.1); z <= f(aabb.max.z + 0.1); z++) {
      for (const k of [K(x, y, z), EK(x, y, z, 0), EK(x, y, z, 1)]) if (this.has(k) && overlap(fo, fatten(boxObb(this.boxOf(k))))) out.push(k);
    }
    return out;
  }
  /** Support neighbours: [key, vertical | null]. null = derive loss from centre distance/direction. */
  neighbors(k) {
    const o = [];
    if (isP(k)) {
      const p = this.pieces.get(k); if (!p) return o;
      for (const q of this.piecesNear(p.aabb, 0.1)) if (q !== k && overlap(fatten(p.obb), fatten(this.pieces.get(q).obb))) o.push([q, null]);
      for (const g of this._gridTouching(p.obb, p.aabb)) o.push([g, null]);
      return o;
    }
    if (k >= 0) {
      const [x, y, z] = unK(k);
      for (const [dx, dy, dz] of DIRS) o.push([K(x + dx, y + dy, z + dz), dy !== 0]);
      o.push([EK(x, y, z, 0), false], [EK(x, y, z + 1, 0), false], [EK(x, y, z, 1), false], [EK(x + 1, y, z, 1), false]);
      for (const yy of [y + 1, y - 1]) o.push([EK(x, yy, z, 0), true], [EK(x, yy, z + 1, 0), true], [EK(x, yy, z, 1), true], [EK(x + 1, yy, z, 1), true]);
    } else {
      const [x, y, z, a] = unEK(k);
      o.push([EK(x, y + 1, z, a), true], [EK(x, y - 1, z, a), true]);
      if (a === 0) {
        o.push([EK(x - 1, y, z, 0), false], [EK(x + 1, y, z, 0), false], [EK(x, y, z - 1, 1), false], [EK(x, y, z, 1), false], [EK(x + 1, y, z - 1, 1), false], [EK(x + 1, y, z, 1), false], [K(x, y, z - 1), false], [K(x, y, z), false]);
        for (const yy of [y - 1, y + 1]) o.push([K(x, yy, z - 1), true], [K(x, yy, z), true]);
      } else {
        o.push([EK(x, y, z - 1, 1), false], [EK(x, y, z + 1, 1), false], [EK(x - 1, y, z, 0), false], [EK(x, y, z, 0), false], [EK(x - 1, y, z + 1, 0), false], [EK(x, y, z + 1, 0), false], [K(x - 1, y, z), false], [K(x, y, z), false]);
        for (const yy of [y - 1, y + 1]) o.push([K(x - 1, yy, z), true], [K(x, yy, z), true]);
      }
    }
    if (this.pieces.size) {
      const b = this.boxOf(k), ob = fatten(boxObb(b)), aabb = { min: V(b[0], b[1], b[2]), max: V(b[3], b[4], b[5]) };
      for (const q of this.piecesNear(aabb, 0.1)) if (overlap(ob, fatten(this.pieces.get(q).obb))) o.push([q, null]);
    }
    return o;
  }

  // ================= support model =================
  /** Support passed from node `from` (value s) to node `to` made of `mat`. */
  transfer(s, vertical, mat, from, to) {
    let loss;
    if (vertical === null) {
      const a = from.c ? from.c : V(...from), b = to.c ? to.c : V(...to), d = sub(b, a), L = len(d) || 1, t = Math.abs(d.y) / L;
      loss = (mat.hLoss + (mat.vLoss - mat.hLoss) * t) * Math.max(1, L / CELL);
    } else loss = vertical ? mat.vLoss : mat.hLoss;
    return Math.min(s, mat.maxSupport) - loss * mat.maxSupport;
  }
  _centreOf(k) { return isP(k) ? this.pieces.get(k).obb : this.centre(k); }
  ratio(k) {
    const c = this.node(k); if (!c) return 0;
    if (this.grounded(k)) return 1;
    const m = this.mats[c.m], s = this.support.get(k) ?? -Infinity;
    return Math.max(0, Math.min(1, (s - m.minSupport) / (m.maxSupport - m.minSupport)));
  }
  _recompute() {
    this._g.clear();
    const sup = this.support; sup.clear();
    const h = new MaxHeap();
    for (const [k, c] of this.nodes()) if (this.grounded(k)) { const v = this.mats[c.m].maxSupport; sup.set(k, v); h.push(k, v); }
    while (h.size) {
      const [k, s] = h.pop();
      if (s < sup.get(k)) continue;
      for (const [nk, vert] of this.neighbors(k)) {
        const c = this.node(nk);
        if (!c || this.grounded(nk)) continue;
        const v = this.transfer(s, vert, this.mats[c.m], vert === null ? this._centreOf(k) : null, vert === null ? this._centreOf(nk) : null);
        if (v > (sup.get(nk) ?? -Infinity)) { sup.set(nk, v); h.push(nk, v); }
      }
    }
  }

  /** Validate placing cells / edge walls of material m (fills empties only). Returns support order. */
  checkPlace(items, m) {
    const mat = this.mats[m], add = [], seen = new Set();
    for (const c of items) { const k = keyOf(c); if (this.has(k) || seen.has(k)) continue; seen.add(k); add.push(k); }
    const cost = add.length * mat.price;
    if (!add.length) return { valid: false, reason: 'Space is already filled', add, cost, order: [] };
    const edgeBlocked = k => { const [x, y, z, a] = unEK(k), d1 = this.occ.get(a === 0 ? K(x, y, z - 1) : K(x - 1, y, z)), d2 = this.occ.get(K(x, y, z)); return d1 != null && d1 === d2; };
    if (add.some(k => (k >= 0 ? this.occ.has(k) : edgeBlocked(k)))) return { valid: false, reason: 'Blocked by decoration', add, cost, order: [] };
    if (this.wires.size && add.some(k => k >= 0 && this.wires.has(k))) return { valid: false, reason: 'Blocked by a wire', add, cost, order: [] };
    if (this.pieces.size) for (const k of add) {
      const b = this.boxOf(k), so = shrink(boxObb(b));
      for (const q of this.piecesNear({ min: V(b[0], b[1], b[2]), max: V(b[3], b[4], b[5]) })) if (overlap(so, shrink(this.pieces.get(q).obb))) return { valid: false, reason: 'Blocked by a piece', add, cost, order: [] };
    }
    const sup = new Map(), h = new MaxHeap(), order = [], done = new Set();
    const offer = (k, v) => { if (v > (sup.get(k) ?? -Infinity)) { sup.set(k, v); h.push(k, v); } };
    for (const k of add) {
      if (this.grounded(k)) { offer(k, mat.maxSupport); continue; }
      for (const [nk, vert] of this.neighbors(k)) if (this.has(nk)) offer(k, this.transfer(this.support.get(nk) ?? (this.grounded(nk) ? this.mats[this.node(nk).m].maxSupport : -Infinity), vert, mat, vert === null ? this._centreOf(nk) : null, vert === null ? this.centre(k) : null));
    }
    while (h.size) {
      const [k, s] = h.pop();
      if (s < sup.get(k) || done.has(k)) continue;
      done.add(k); if (s >= mat.minSupport) order.push(k);
      for (const [nk, vert] of this.neighbors(k)) if (seen.has(nk) && !this.grounded(nk)) offer(nk, this.transfer(s, vert, mat, vert === null ? this.centre(k) : null, vert === null ? this.centre(nk) : null));
    }
    let weakest = Infinity;
    for (const k of add) weakest = Math.min(weakest, sup.get(k) ?? -Infinity);
    const ratio = Math.max(0, Math.min(1, (weakest - mat.minSupport) / (mat.maxSupport - mat.minSupport)));
    if (weakest < mat.minSupport) return { valid: false, reason: 'Not enough support', add, cost, ratio: 0, order };
    return { valid: true, reason: null, add, cost, ratio, order };
  }

  // ================= transactions =================
  _begin(kind, group = null) { this.rec = { kind, group, cells: new Map(), terrain: new Map(), decor: [], collapsed: [], fell: [], wires: new Map(), cut: [], roofs: null }; }
  _setWire(k, v) {
    const r = this.rec, prev = this.wires.get(k) ?? null;
    if (r) { const e = r.wires.get(k); if (e) e[1] = v; else r.wires.set(k, [prev, v]); }
    if (v) this.wires.set(k, v); else this.wires.delete(k);
  }
  _set(k, v) {
    const r = this.rec, prev = this.node(k) ?? null;
    if (r) { const e = r.cells.get(k); if (e) e[1] = v; else r.cells.set(k, [prev && isP(k) ? this._pieceData(prev) : prev, v]); }
    this._raw(k, v);
  }
  _pieceData(p) { return { defId: p.defId, m: p.m, pos: { ...p.pos }, yaw: p.yaw }; }
  _raw(k, v) {
    if (isP(k)) { this._unlinkPiece(k); if (v) this._linkPiece(k, v); else this.hp.delete(k); return; }
    const map = k < 0 ? this.walls : this.cells; if (v) map.set(k, v); else { map.delete(k); this.hp.delete(k); }
  }
  _commit() {
    const r = this.rec; this.rec = null;
    if (r.cells.size || r.decor.length || r.terrain.size || r.wires.size || r.roofs) {
      const last = this.undoStack.at(-1);
      if (r.group != null && last && last.group === r.group) {          // merge strokes / pawn jobs into one undo step
        for (const [k, e] of r.cells) { const l = last.cells.get(k); if (l) l[1] = e[1]; else last.cells.set(k, e); }
        for (const [k, e] of r.terrain) { const l = last.terrain.get(k); if (l) l[1] = e[1]; else last.terrain.set(k, e); }
        for (const [k, e] of r.wires) { const l = last.wires.get(k); if (l) l[1] = e[1]; else last.wires.set(k, e); }
        last.decor.push(...r.decor); last.collapsed.push(...r.collapsed); last.fell.push(...r.fell); last.cut.push(...r.cut);
        if (r.roofs) last.roofs = last.roofs ? [last.roofs[0], r.roofs[1]] : r.roofs;
      } else { this.undoStack.push(r); if (this.undoStack.length > 200) this.undoStack.shift(); }
      this.redoStack.length = 0;
    }
    this.emit('change', r);
    return r;
  }
  _settle() {
    for (let guard = 0; guard < 64; guard++) {
      this._recompute();
      const weak = [];
      for (const [k, c] of this.nodes()) if ((this.support.get(k) ?? -Infinity) < this.mats[c.m].minSupport) weak.push(k);
      if (!weak.length) break;
      weak.sort((a, b) => (this.support.get(b) ?? -1e9) - (this.support.get(a) ?? -1e9));
      for (const k of weak) {
        const c = this.node(k);
        this.rec?.collapsed.push({ k, w: this.centre(k), edge: !isP(k) && k < 0 ? unEK(k)[3] : null, piece: isP(k) ? this._pieceData(c) : null, m: c.m, p: c.p ?? c.p0 ?? null });
        this._set(k, null);
      }
    }
    this._decorCheck();
    this._wireCheck();
  }

  // ================= cell / wall edits =================
  place(items, m, shape, { group = null } = {}) {
    const chk = this.checkPlace(items, m);
    if (!chk.valid) return chk;
    this._begin('place', group);
    for (const k of chk.add) {
      if (k < 0) { this._set(k, { m, p0: null, p1: null }); continue; }
      const sh = typeof shape === 'function' ? shape(unK(k)) : shape; this._set(k, sh ? { m, p: null, s: sh } : { m, p: null });
    }
    this._settle();
    return { ...chk, rec: this._commit() };
  }
  /** Replace the roof list as one undoable step (group merges with e.g. the thatch carve). */
  setRoofs(roofs, { group = null } = {}) {
    this._begin('roofs', group);
    this.rec.roofs = [this.roofs.map(r => ({ ...r })), roofs.map(r => ({ ...r }))];
    this.roofs = roofs.map(r => ({ ...r }));
    return this._commit();
  }
  carve(items, { group = null } = {}) {
    this._begin('carve', group);
    for (const c of items) { const k = keyOf(c); if (this.has(k)) this._set(k, null); }
    this._settle();
    return this._commit();
  }
  replace(items, m, { group = null } = {}) {
    this._begin('replace', group);
    for (const it of items) { const k = typeof it === 'string' || typeof it === 'number' ? it : keyOf(it), c = this.node(k); if (c && c.m !== m) this._set(k, isP(k) ? { ...this._pieceData(c), m } : { ...c, m }); }
    this._settle();
    return this._commit();
  }
  /** side (edge walls): 0 = −x/−z face, 1 = +x/+z face, undefined = both. */
  paint(items, color, side) {
    this._begin('paint');
    for (const it of items) {
      const k = keyOf(it), c = this.node(k); if (!c || isP(k)) continue;
      if (k >= 0) { if (c.p !== color) this._set(k, { ...c, p: color }); continue; }
      const v = { ...c }; if (side !== 1) v.p0 = color; if (side !== 0) v.p1 = color;
      if (v.p0 !== c.p0 || v.p1 !== c.p1) this._set(k, v);
    }
    return this._commit();
  }
  damage(item, n) {
    const k = keyOf(item), c = this.node(k); if (!c) return null;
    const hp = (this.hp.get(k) ?? this.mats[c.m].hp * (isP(k) ? 3 : 1)) - n;
    if (hp > 0) { this.hp.set(k, hp); this.emit('change', { kind: 'damage', cells: new Map(), terrain: new Map(), decor: [], collapsed: [], fell: [] }); return { hp }; }
    this._begin('destroy'); this._set(k, null); this._settle();
    return { hp: 0, rec: this._commit() };
  }
  repair(item) { const k = keyOf(item); if (!this.hp.has(k)) return false; this.hp.delete(k); this.emit('change', { kind: 'repair', cells: new Map(), terrain: new Map(), decor: [], collapsed: [], fell: [] }); return true; }
  cellHp(k) { const c = this.node(k); if (!c) return null; const max = this.mats[c.m].hp * (isP(k) ? 3 : 1); return [this.hp.get(k) ?? max, max]; }

  // ================= Valheim pieces =================
  pieceShape(defId, pos, yaw) {
    const d = this.pieceDefs[defId], R = basis(yaw), L = basis(0, d.pitch || 0);
    const obb = { c: add(pos, apply(R, vec(d.offset || [0, 0, 0]))), a: L.map(v => apply(R, v)), h: d.size.map(s => s / 2) };
    const cs = corners(obb), m = (a, f) => f(...cs.map(p => p[a]));
    return { obb, corners: cs, aabb: { min: V(m('x', Math.min), m('y', Math.min), m('z', Math.min)), max: V(m('x', Math.max), m('y', Math.max), m('z', Math.max)) }, snaps: d.snaps.map(s => add(pos, apply(R, vec(s)))) };
  }
  _linkPiece(k, v) {
    const p = { defId: v.defId, m: v.m, pos: V(v.pos.x, v.pos.y, v.pos.z), yaw: v.yaw, ...this.pieceShape(v.defId, v.pos, v.yaw) };
    p.hk = this._pkeys(p.aabb);
    for (const h of p.hk) { let s = this.pgrid.get(h); if (!s) this.pgrid.set(h, s = new Set()); s.add(k); }
    this.pieces.set(k, p); this.nextPiece = Math.max(this.nextPiece, +k.slice(1) + 1);
  }
  _unlinkPiece(k) {
    const p = this.pieces.get(k); if (!p) return;
    for (const h of p.hk) { const s = this.pgrid.get(h); s?.delete(k); if (s && !s.size) this.pgrid.delete(h); }
    this.pieces.delete(k);
  }
  /** Full placement check for a piece at an exact transform. */
  evaluatePiece(defId, m, pos, yaw = 0) {
    const mat = this.mats[m], s = this.pieceShape(defId, pos, yaw), core = shrink(s.obb), fo = fatten(s.obb);
    let blocked = null; const contacts = [];
    for (const q of this.piecesNear(s.aabb, 0.1)) {
      const o = this.pieces.get(q).obb;
      if (!blocked && overlap(core, shrink(o))) blocked = 'Blocked';
      if (overlap(fo, fatten(o))) contacts.push(q);
    }
    for (const g of this._gridTouching(s.obb, s.aabb)) { contacts.push(g); if (!blocked && overlap(core, shrink(boxObb(this.boxOf(g))))) blocked = 'Blocked'; }
    const T = this.terrain, grounded = s.corners.some(c => c.y <= T.heightAt(c.x, c.z) + 0.05);
    let support = grounded ? mat.maxSupport : -Infinity;
    if (!grounded) for (const q of contacts) support = Math.max(support, this.transfer(this.support.get(q) ?? -Infinity, null, mat, this._centreOf(q), s.obb));
    const cost = pieceCost(this.pieceDefs[defId], mat);
    const reason = blocked || (support < mat.minSupport ? 'Not enough support' : null);
    return { kind: 'piece', defId, m, pos, yaw, ...s, valid: !reason, reason, support, grounded, ratio: grounded ? 1 : Math.max(0, Math.min(1, (support - mat.minSupport) / (mat.maxSupport - mat.minSupport))), cost };
  }
  /** World snap points near p: piece snap points + corners of cells and edge walls (Valheim-style). */
  snapPointsNear(p, r = this.snapRadius) {
    const out = [], seen = new Set(), push = q => { if (dist(q, p) > r) return; const k = [q.x, q.y, q.z].map(v => v.toFixed(3)).join(); if (!seen.has(k)) { seen.add(k); out.push(q); } };
    for (const q of this.piecesNear({ min: V(p.x - r, p.y - r, p.z - r), max: V(p.x + r, p.y + r, p.z + r) }, 0.5)) for (const w of this.pieces.get(q).snaps) push(w);
    const n = Math.ceil(r / CELL) + 1, cx = Math.floor(p.x / CELL), cy = Math.floor(p.y / CELL), cz = Math.floor(p.z / CELL);
    for (let x = cx - n; x <= cx + n; x++) for (let y = cy - n; y <= cy + n; y++) for (let z = cz - n; z <= cz + n; z++) {
      for (const k of [K(x, y, z), EK(x, y, z, 0), EK(x, y, z, 1)]) {
        if (!this.has(k)) continue;
        const b = this.boxOf(k);
        for (const X of [b[0], b[3]]) for (const Y of [b[1], b[4]]) for (const Z of [b[2], b[5]]) push(V(X, Y, Z));
        if (k < 0) push(V((b[0] + b[3]) / 2, b[4], (b[2] + b[5]) / 2));   // top-centre of an edge wall
      }
    }
    for (const d of this.decor.values()) {   // decor footprint corners are snap points too
      const def = this.decorDefs[d.type]; if (!def?.fp) continue;
      const [w, dd] = d.r & 1 ? [def.fp[1], def.fp[0]] : def.fp;
      for (const X of [d.pos.x - w * CELL / 2, d.pos.x + w * CELL / 2])
        for (const Z of [d.pos.z - dd * CELL / 2, d.pos.z + dd * CELL / 2]) push(V(X, d.pos.y, Z));
    }
    return out.sort((a, b) => dist(a, p) - dist(b, p));
  }
  /**
   * Ghost preview from a cursor hit.
   * snap: 'auto' (true) piece snap pairs → 0.5 m grid → free · 'point' ghost snap point #corner on the nearest
   * world snap point (else the cursor) · 'grid' 0.5 m grid · 'free' / false raw cursor.
   */
  piecePreview(defId, m, hit, yaw = 0, { snap = true, corner = 0 } = {}) {
    const def = this.pieceDefs[defId], R = basis(yaw), a = vec(hit), base = sub(a, apply(R, vec(def.anchor || [0, 0, 0]))), cands = [];
    const mode = snap === true ? 'auto' : snap === false ? 'free' : snap;
    const gridded = add(base, V(Math.round(a.x / CELL) * CELL - a.x, 0, Math.round(a.z / CELL) * CELL - a.z));
    let target = null, ci = 0;
    if (mode === 'point') {
      ci = ((corner % def.snaps.length) + def.snaps.length) % def.snaps.length;
      const local = apply(R, vec(def.snaps[ci]));
      const pts = this.snapPointsNear(a, this.snapRadius);
      for (const t of pts.slice(0, 6)) cands.push({ pos: sub(t, local), target: t });
      cands.push({ pos: sub(a, local), target: null });
    } else if (mode === 'auto') {
      const g = this.pieceShape(defId, base, yaw), pairs = [];
      for (const q of this.piecesNear(g.aabb, this.snapRadius + 0.5)) for (const w of this.pieces.get(q).snaps) for (const s of g.snaps) {
        const d = dist(w, s); if (d < this.snapRadius) pairs.push({ d, delta: sub(w, s), w });
      }
      pairs.sort((x, y) => x.d - y.d);
      const seen = new Set();
      for (const pr of pairs) { const pos = add(base, pr.delta), key = [pos.x, pos.y, pos.z].map(v => v.toFixed(3)).join(); if (seen.has(key)) continue; seen.add(key); cands.push({ pos, target: pr.w }); if (cands.length >= 8) break; }
      cands.push({ pos: gridded, target: null });
    } else if (mode === 'grid') cands.push({ pos: gridded, target: null });
    if (mode !== 'point') cands.push({ pos: base, target: null });
    let first = null;
    for (const c of cands) {
      const r = { ...this.evaluatePiece(defId, m, c.pos, yaw), snapMode: mode, corner: ci, target: c.target };
      if (r.valid) return r; first ||= r;
    }
    return first;
  }
  placePiece(pv, { group = null } = {}) {
    const r = this.evaluatePiece(pv.defId, pv.m, pv.pos, pv.yaw);
    if (!r.valid) return null;
    const k = PK(this.nextPiece++);
    this._begin('piece', group);
    this._set(k, { defId: pv.defId, m: pv.m, pos: { x: r4(pv.pos.x), y: r4(pv.pos.y), z: r4(pv.pos.z) }, yaw: pv.yaw });
    this._settle(); this._commit();
    return k;
  }

  // ================= decorations =================
  /** hit: { cell, normal, point, edge?, piece?, decorId?, ground? } */
  decorPreview(type, hit, r = 0) {
    const def = this.decorDefs[type], bad = reason => ({ valid: false, reason, type });
    if (!hit) return bad('Point at a floor, wall or table');
    const [hx, hy, hz] = hit.cell, [nx, ny, nz] = hit.normal;
    const free = k => !this.cells.has(k) && !this.occ.has(k);
    if (def.rule === 'surface') {
      const parent = hit.decorId != null ? this.decor.get(hit.decorId) : null;
      if (!parent?.bounds) return bad('Place on a table, chest, shelf or barrel');
      const b = parent.bounds, snap = v => Math.round(v / 0.05) * 0.05;
      const x = Math.min(b.maxx - def.r, Math.max(b.minx + def.r, snap(hit.point.x)));
      const z = Math.min(b.maxz - def.r, Math.max(b.minz + def.r, snap(hit.point.z)));
      for (const d of this.decor.values()) if (d.host.decor === parent.id && Math.hypot(d.pos.x - x, d.pos.z - z) < def.r + this.decorDefs[d.type].r) return bad('No room there');
      return { valid: true, type, r, pos: { x, y: b.top, z }, yaw: r * Math.PI / 2, occ: [], host: { decor: parent.id }, cost: def.price };
    }
    if (hit.decorId != null) return bad(def.rule === 'floor' ? 'Point at a floor' : 'Point at a wall or ceiling');
    if (def.rule === 'floor') {
      if (ny < 0.7) return bad('Needs a floor');
      const onTop = hit.ground || hit.piece;
      const y0 = onTop ? Math.floor((hit.point.y + 0.01) / CELL) : hy + 1, [w, d] = r & 1 ? [def.fp[1], def.fp[0]] : def.fp;
      const cx = onTop ? Math.floor(hit.point.x / CELL) : hx, cz = onTop ? Math.floor(hit.point.z / CELL) : hz;
      let x0 = cx - Math.floor(w / 2), z0 = cz - Math.floor(d / 2);
      const host = [], occ = [];
      // Snap: align a footprint corner to the nearest world snap point (piece/cell/decor
      // corners) when one is within reach — Valheim feel for furniture, not just pieces.
      let snappedTo = null;
      if (hit.point) {
        const pts = this.snapPointsNear({ x: hit.point.x, y: hit.point.y, z: hit.point.z }, 0.3);
        outer: for (const t of pts) for (const [ox, oz] of [[0, 0], [w, 0], [0, d], [w, d]]) {
          const nx = Math.round(t.x / CELL) - ox, nz = Math.round(t.z / CELL) - oz;
          if (Math.abs(nx - x0) <= 1 && Math.abs(nz - z0) <= 1 && (nx !== x0 || nz !== z0)) { x0 = nx; z0 = nz; snappedTo = t; break outer; }
        }
      }
      const layers = def.flat ? 0 : Math.ceil(def.h / CELL - 1e-6);
      for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) {
        if (!onTop) { const hk = K(x0 + i, y0 - 1, z0 + j); if (!this.cells.has(hk)) return bad('Needs solid floor under the whole footprint'); host.push(hk); }
        if (this.cells.has(K(x0 + i, y0, z0 + j))) return bad('Blocked by a block there');
        for (let l = 0; l < layers; l++) {
          const k = K(x0 + i, y0 + l, z0 + j); if (!free(k)) return bad(this.occ.has(k) ? 'Blocked by furniture there' : 'Blocked by a block there'); occ.push(k);
          if ((i + 1 < w && this.walls.has(EK(x0 + i + 1, y0 + l, z0 + j, 1))) || (j + 1 < d && this.walls.has(EK(x0 + i, y0 + l, z0 + j + 1, 0)))) return bad('A wall is in the way');
        }
      }
      if (hit.piece) host.push(hit.piece);
      const py = onTop ? hit.point.y : y0 * CELL;
      const pos = { x: (x0 + w / 2) * CELL, y: py, z: (z0 + d / 2) * CELL };
      const bounds = def.surface != null ? { minx: x0 * CELL + 0.04, maxx: (x0 + w) * CELL - 0.04, minz: z0 * CELL + 0.04, maxz: (z0 + d) * CELL - 0.04, top: pos.y + def.surface } : null;
      return { valid: true, type, r, pos, yaw: r * Math.PI / 2, occ, host: { cells: host }, bounds, cost: def.price, snappedTo };
    }
    if (def.rule === 'wall' && hit.edge) {
      const [ex, ey, ez, a] = hit.edge, front = a === 0 ? [ex, ey, nz > 0 ? ez : ez - 1] : [nx > 0 ? ex : ex - 1, ey, ez];
      const tk = K(...front); if (!free(tk)) return bad('Blocked: something already hangs there');
      const h = this.thin / 2;
      const pos = a === 0 ? { x: (ex + 0.5) * CELL, y: (ey + 0.5) * CELL, z: ez * CELL + nz * h } : { x: ex * CELL + nx * h, y: (ey + 0.5) * CELL, z: (ez + 0.5) * CELL };
      return { valid: true, type, r: 0, pos, yaw: Math.atan2(nx, nz), occ: [tk], host: { cells: [keyOf(hit.edge)] }, bounds: this._shelfBounds(def, pos, nx, nz), cost: def.price };
    }
    if (def.rule === 'wall') {
      if (ny !== 0 || hit.ground || hit.piece) return bad('Needs a wall face');
      const tk = K(hx + nx, hy, hz + nz); if (!free(tk)) return bad('Blocked: something already hangs there');
      const pos = { x: (hx + 0.5 + nx * 0.5) * CELL, y: (hy + 0.5) * CELL, z: (hz + 0.5 + nz * 0.5) * CELL };
      return { valid: true, type, r: 0, pos, yaw: Math.atan2(nx, nz), occ: [tk], host: { cells: [K(hx, hy, hz)] }, bounds: this._shelfBounds(def, pos, nx, nz), cost: def.price };
    }
    if (def.rule === 'ceiling') {
      if (ny !== -1 || hit.piece) return bad('Needs a ceiling');
      const tk = K(hx, hy - 1, hz); if (!free(tk)) return bad('Blocked: something already hangs there');
      return { valid: true, type, r, pos: { x: (hx + 0.5) * CELL, y: hy * CELL, z: (hz + 0.5) * CELL }, yaw: r * Math.PI / 2, occ: [tk], host: { cells: [K(hx, hy, hz)] }, cost: def.price };
    }
    return bad('Unknown rule');
  }
  _shelfBounds(def, pos, nx, nz) {
    if (def.surface == null) return null;
    const tx = Math.abs(nz) * 0.22, tz = Math.abs(nx) * 0.22, dx = nx * 0.2, dz = nz * 0.2;
    return { minx: Math.min(pos.x - tx, pos.x + dx), maxx: Math.max(pos.x + tx, pos.x + dx), minz: Math.min(pos.z - tz, pos.z + dz), maxz: Math.max(pos.z + tz, pos.z + dz), top: pos.y + def.surface };
  }
  /** Is a stored preview still placeable (used by delayed builders)? */
  decorStillValid(pv) {
    if (!pv?.valid) return false;
    if (pv.occ.some(k => this.occ.has(k) || this.cells.has(k))) return false;
    return pv.host.decor != null ? this.decor.has(pv.host.decor) : pv.host.cells.every(k => this.has(k));
  }
  placeDecor(pv, { group = null } = {}) {
    if (!pv?.valid) return null;
    this._begin('decor', group);
    const d = { id: this.nextDecor++, type: pv.type, r: pv.r, pos: pv.pos, yaw: pv.yaw, occ: pv.occ, host: pv.host, bounds: pv.bounds || null };
    this._addDecor(d); this.rec.decor.push({ op: 'add', d });
    this._commit();
    return d;
  }
  removeDecor(id) {
    const d = this.decor.get(id); if (!d) return null;
    this._begin('decor-remove');
    this._removeDecor(d); this.rec.decor.push({ op: 'remove', d });
    this._decorCheck();
    return this._commit();
  }
  _addDecor(d) { this.decor.set(d.id, d); for (const k of d.occ) this.occ.set(k, d.id); this.nextDecor = Math.max(this.nextDecor, d.id + 1); }
  _removeDecor(d) { this.decor.delete(d.id); for (const k of d.occ) if (this.occ.get(k) === d.id) this.occ.delete(k); }
  _hostOk(d) { return d.host.decor != null ? this.decor.has(d.host.decor) : d.host.cells.every(k => this.has(k)); }
  _decorCheck() {
    for (let changed = true; changed;) {
      changed = false;
      for (const d of [...this.decor.values()]) if (!this._hostOk(d)) {
        this._removeDecor(d); changed = true;
        if (this.rec) { this.rec.decor.push({ op: 'remove', d }); this.rec.fell.push(d); }
      }
    }
  }

  // ================= wiring (see core/Electric.js for the power solver) =================
  /** What a wire in air cell c = [x,y,z] lies on, looking back along its normal n: a block, an edge wall,
      a piece, or the ground. Returns a node key, 'ground' or null. */
  wireHost([x, y, z], n) {
    const [nx, ny, nz] = n;
    const bk = K(x - nx, y - ny, z - nz); if (this.cells.has(bk)) return bk;
    if (nx) { const ek = EK(nx > 0 ? x : x + 1, y, z, 1); if (this.walls.has(ek)) return ek; }
    if (nz) { const ek = EK(x, y, nz > 0 ? z : z + 1, 0); if (this.walls.has(ek)) return ek; }
    if (ny > 0) { const T = this.terrain, top = T.heightAt((x + 0.5) * CELL, (z + 0.5) * CELL); if (Math.abs(y * CELL - top) < CELL * 0.75) return 'ground'; }
    if (this.pieces.size) {   // a thin probe just behind the face
      const c = [(x + 0.5 - nx * 0.5) * CELL, (y + 0.5 - ny * 0.5) * CELL, (z + 0.5 - nz * 0.5) * CELL], e = 0.04;
      const ob = boxObb([c[0] - e, c[1] - e, c[2] - e, c[0] + e, c[1] + e, c[2] + e]);
      for (const q of this.piecesNear({ min: V(c[0] - e, c[1] - e, c[2] - e), max: V(c[0] + e, c[1] + e, c[2] + e) })) if (overlap(ob, fatten(this.pieces.get(q).obb))) return q;
    }
    return null;
  }
  /** Straight run of wire cells from a to b on the face plane whose normal is n (dominant in-plane axis). */
  wireLine(a, b, n) {
    const ax = [0, 1, 2].filter(i => !n[i]), d = ax.map(i => Math.abs(b[i] - a[i])), i = ax[d[0] >= d[1] ? 0 : 1];
    const lo = Math.min(a[i], b[i]), hi = Math.max(a[i], b[i]), out = [];
    for (let v = lo; v <= hi; v++) { const c = [...a]; c[i] = v; out.push(c); }
    return out;
  }
  /** Validate wire cells on the face with normal n. Cells that already carry wire are skipped. */
  wirePreview(cells, n) {
    const add = [], seen = new Set();
    for (const c of cells) {
      const k = K(...c); if (seen.has(k) || this.wires.has(k)) continue; seen.add(k);
      if (this.cells.has(k)) return { valid: false, reason: 'Wire needs open space', add, cost: 0 };
      const h = this.wireHost(c, n); if (h == null) return { valid: false, reason: 'Wire needs a floor, wall or ceiling to run on', add, cost: 0 };
      add.push({ c, h, n: [...n] });
    }
    if (!add.length) return { valid: false, reason: 'Already wired', add, cost: 0 };
    return { valid: true, reason: null, add, cost: add.length * WIRE_PRICE };
  }
  placeWires(pv, { group = null } = {}) {
    if (!pv?.valid) return null;
    const ok = pv.add.filter(w => !this.cells.has(K(...w.c)) && !this.wires.has(K(...w.c)) && (w.h === 'ground' || this.has(w.h)));
    if (!ok.length) return null;
    this._begin('wire', group);
    for (const w of ok) this._setWire(K(...w.c), { h: w.h, n: [...w.n] });
    return this._commit();
  }
  removeWires(cells) {
    this._begin('wire-remove');
    for (const c of cells) { const k = K(...c); if (this.wires.has(k)) this._setWire(k, null); }
    return this._commit();
  }
  /** Run cable inside blocks / edge walls (Sims-style, no visible wire). on = false strips it. */
  setWired(items, on = true, { group = null } = {}) {
    this._begin(on ? 'wired' : 'unwired', group);
    for (const it of items) {
      const k = keyOf(it), c = this.node(k); if (!c || isP(k) || !!c.e === !!on) continue;
      const v = { ...c }; if (on) v.e = 1; else delete v.e; this._set(k, v);
    }
    return this._commit();
  }
  /** Wires whose host is gone (collapse, carve, dug-out ground) or whose cell was filled drop out. */
  _wireCheck() {
    if (!this.wires.size) return;
    for (const [k, w] of [...this.wires]) {
      const gone = this.cells.has(k) || (w.h === 'ground' ? this.wireHost(unK(k), w.n) == null : !this.has(w.h));
      if (!gone) continue;
      if (this.rec) { this._setWire(k, null); this.rec.cut.push({ k, ...w }); } else this.wires.delete(k);
    }
  }

  // ================= terrain =================
  /** Landscaping brush; strokes sharing `group` merge into one undo step. Structures lose ground → collapse. */
  sculpt(opts, { group = null } = {}) {
    const before = this.terrain.brush(opts);
    if (!before.size) return null;
    this._begin('terrain', group);
    for (const [id, [h0, l0]] of before) this.rec.terrain.set(id, [[h0, l0], [this.terrain.h[id], this.terrain.layer[id]]]);
    this._settle();
    return this._commit();
  }

  // ================= undo / redo =================
  _apply(rec, forward) {
    for (const [k, [before, after]] of rec.cells) this._raw(k, forward ? after : before);
    for (const [id, [b, a]] of rec.terrain) { const v = forward ? a : b; this.terrain.set(id, v[0], v[1]); }
    const ops = forward ? rec.decor : [...rec.decor].reverse();
    for (const { op, d } of ops) ((op === 'add') === forward) ? this._addDecor(d) : this._removeDecor(d);
    for (const [k, [b, a]] of rec.wires || []) { const v = forward ? a : b; if (v) this.wires.set(k, v); else this.wires.delete(k); }
    if (rec.roofs) this.roofs = (forward ? rec.roofs[1] : rec.roofs[0]).map(r => ({ ...r }));
    this._recompute();
    this.emit('change', { kind: forward ? 'redo' : 'undo', cells: rec.cells, terrain: rec.terrain, decor: [], collapsed: [], fell: [], wires: rec.wires || new Map(), cut: [] });
  }
  undo() { const r = this.undoStack.pop(); if (!r) return false; this._apply(r, false); this.redoStack.push(r); return true; }
  redo() { const r = this.redoStack.pop(); if (!r) return false; this._apply(r, true); this.undoStack.push(r); return true; }

  // ================= thin block cells (legacy shape) =================
  armsOf(x, y, z) {
    const has = [K(x + 1, y, z), K(x - 1, y, z), K(x, y, z + 1), K(x, y, z - 1)].map(k => this.cells.has(k));
    const arms = [0, 1, 2, 3].filter(i => has[i]), nx = has[0] || has[1], nz = has[2] || has[3];
    if (nx && !nz) { arms.includes(0) || arms.push(0); arms.includes(1) || arms.push(1); }
    else if (nz && !nx) { arms.includes(2) || arms.push(2); arms.includes(3) || arms.push(3); }
    else if (!nx && !nz) arms.push(0, 1);
    return arms;
  }

  // ================= queries =================
  /** Voxel DDA through cells + edge walls, then the terrain heightfield. Pieces are picked by renderers. */
  raycast(o, d, maxDist = 250) {
    const s = 1 / CELL, T = this.terrain;
    let x = Math.floor(o.x * s), y = Math.floor(o.y * s), z = Math.floor(o.z * s);
    const sx = Math.sign(d.x), sy = Math.sign(d.y), sz = Math.sign(d.z);
    const tdx = sx ? Math.abs(CELL / d.x) : Infinity, tdy = sy ? Math.abs(CELL / d.y) : Infinity, tdz = sz ? Math.abs(CELL / d.z) : Infinity;
    let tx = sx > 0 ? ((x + 1) * CELL - o.x) / d.x : sx < 0 ? (x * CELL - o.x) / d.x : Infinity;
    let ty = sy > 0 ? ((y + 1) * CELL - o.y) / d.y : sy < 0 ? (y * CELL - o.y) / d.y : Infinity;
    let tz = sz > 0 ? ((z + 1) * CELL - o.z) / d.z : sz < 0 ? (z * CELL - o.z) / d.z : Infinity;
    let t = 0, n = [0, 0, 0];
    const at = t => ({ x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t });
    const below = t => { const p = at(t); return p.y <= T.heightAt(p.x, p.z); };
    const ground = (t0, t1) => {
      for (let i = 0; i < 24; i++) { const m = (t0 + t1) / 2; if (below(m)) t1 = m; else t0 = m; }
      const p = at(t1);
      return { ground: true, cell: [Math.floor(p.x * s), Math.floor((p.y + 0.01) * s) - 1, Math.floor(p.z * s)], normal: [0, 1, 0], t: t1, point: p };
    };
    if (below(0)) return null;
    for (let i = 0; i < 4000; i++) {
      const c = this.cells.get(K(x, y, z));
      if (c) return { cell: [x, y, z], key: K(x, y, z), normal: n, t, point: at(t) };
      const tPrev = t;
      const wallAt = (edge, nrm, tb, dd, behind) => { const th = Math.max(t, tb - this.thin / 2 / Math.abs(dd)); return { edge, key: keyOf(edge), cell: behind, normal: nrm, t: th, point: at(th) }; };
      if (tx < ty && tx < tz) {
        const xb = sx > 0 ? x + 1 : x;
        if (!below(tx) && this.walls.has(EK(xb, y, z, 1))) return wallAt([xb, y, z, 1], [-sx, 0, 0], tx, d.x, [x + sx, y, z]);
        t = tx; x += sx; tx += tdx; n = [-sx, 0, 0];
      } else if (ty < tz) { t = ty; y += sy; ty += tdy; n = [0, -sy, 0]; }
      else {
        const zb = sz > 0 ? z + 1 : z;
        if (!below(tz) && this.walls.has(EK(x, y, zb, 0))) return wallAt([x, y, zb, 0], [0, 0, -sz], tz, d.z, [x, y, z + sz]);
        t = tz; z += sz; tz += tdz; n = [0, 0, -sz];
      }
      if (below(t)) return ground(tPrev, t);
      if (t > maxDist) return null;
    }
    return null;
  }
  /** Does an axis-aligned box (world metres) hit any block, edge wall, piece or furniture? For player/NPC collision. */
  collidesBox(min, max, { decor = true } = {}) {
    const f = v => Math.floor(v / CELL), e = 1e-6, h = this.thin / 2;
    const x0 = f(min.x), x1 = f(max.x - e), y0 = f(min.y), y1 = f(max.y - e), z0 = f(min.z), z1 = f(max.z - e);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
      const k = K(x, y, z); if (this.cells.has(k)) return true;
      if (decor) { const id = this.occ.get(k); if (id != null && !this.decor.get(id)?.open) return true; }
    }
    for (let y = y0; y <= y1; y++) {
      for (let z = Math.ceil((min.z - h) / CELL); z <= Math.floor((max.z + h) / CELL); z++) for (let x = x0; x <= x1; x++) if (this.walls.has(EK(x, y, z, 0))) return true;
      for (let x = Math.ceil((min.x - h) / CELL); x <= Math.floor((max.x + h) / CELL); x++) for (let z = z0; z <= z1; z++) if (this.walls.has(EK(x, y, z, 1))) return true;
    }
    if (this.pieces.size) {
      const ob = boxObb([min.x, min.y, min.z, max.x, max.y, max.z]);
      for (const q of this.piecesNear({ min, max })) { const p = this.pieces.get(q); if (!this.pieceDefs[p.defId].passable && overlap(ob, p.obb)) return true; }
    }
    return false;
  }
  stats() {
    const byMat = {}; let cost = 0;
    for (const [k, c] of this.nodes()) { byMat[c.m] = (byMat[c.m] || 0) + 1; cost += isP(k) ? pieceCost(this.pieceDefs[c.defId], this.mats[c.m]) : this.mats[c.m].price; }
    let propTris = 0, propCount = 0;
    for (const d of this.decor.values()) { const def = this.decorDefs[d.type]; cost += def.price; if (def.tris) { propTris += def.tris; propCount++; } }
    let wired = 0; for (const [, c] of this.nodes()) if (c.e) wired++;
    cost += (this.wires.size + wired) * WIRE_PRICE;
    return { cells: this.cells.size, walls: this.walls.size, pieces: this.pieces.size, decor: this.decor.size, wires: this.wires.size, wired, byMat, cost, propTris, propCount, resources: { wood: 0, stone: 0, iron: 0, thatch: 0 }, stockpile: { ...this.stockpile }, roofs: this.roofs.length, comfortItems: [...this.decor.values()].filter(d => this.decorDefs[d.type]?.comfort).length };
  }

  // ================= persistence =================
  serialize({ terrain = true } = {}) {
    const mats = Object.keys(this.mats), idx = Object.fromEntries(mats.map((m, i) => [m, i]));
    const cells = [], walls = [], pieces = [];
    for (const [k, c] of this.cells) { const e = [...unK(k), idx[c.m]]; if (c.p || c.s) e.push(c.p || 0); if (c.s) e.push(c.s); cells.push(e); }
    for (const [k, c] of this.walls) { const e = [...unEK(k), idx[c.m]]; if (c.p0 || c.p1) e.push(c.p0 || 0, c.p1 || 0); walls.push(e); }
    for (const [k, p] of this.pieces) pieces.push([+k.slice(1), p.defId, idx[p.m], r4(p.pos.x), r4(p.pos.y), r4(p.pos.z), r4(p.yaw)]);
    // electrical layers are optional fields, so version-3 readers (Iron Sparrow) still load the file
    const wired = [], wires = [];
    for (const [k, c] of this.cells) if (c.e) wired.push(unK(k));
    for (const [k, c] of this.walls) if (c.e) wired.push(unEK(k));
    for (const [k, v] of this.wires) wires.push([...unK(k), v.h === 'ground' ? 0 : unKey(v.h), ...v.n]);
    const elec = wires.length || wired.length ? { wires, wired } : {};
    return { format: 'build-world', version: 3, cell: CELL, thin: this.thin, mats, cells, walls, pieces, decor: [...this.decor.values()], markers: this.markers, ...(this.roofs.length ? { roofs: this.roofs } : {}), ...elec, terrain: terrain ? this.terrain.serialize() : undefined };
  }
  clear() {
    this.cells.clear(); this.walls.clear(); this.pieces.clear(); this.pgrid.clear(); this.hp.clear(); this.decor.clear(); this.occ.clear(); this.wires.clear();
    this.undoStack.length = this.redoStack.length = 0; this.markers = []; this.roofs = [];
  }
  load(data) {
    this.clear();
    const mats = data?.mats || Object.keys(this.mats);
    if (data?.terrain) this.terrain.load(data.terrain);
    for (const [x, y, z, i, p, sh] of data?.cells || []) if (this.mats[mats[i]]) this.cells.set(K(x, y, z), sh ? { m: mats[i], p: p || null, s: sh } : { m: mats[i], p: p || null });
    for (const [x, y, z, a, i, p0, p1] of data?.walls || []) if (this.mats[mats[i]]) this.walls.set(EK(x, y, z, a), { m: mats[i], p0: p0 || null, p1: p1 || null });
    for (const [id, defId, i, x, y, z, yaw] of data?.pieces || []) if (this.pieceDefs[defId] && this.mats[mats[i]]) this._linkPiece(PK(id), { defId, m: mats[i], pos: { x, y, z }, yaw });
    for (const d of data?.decor || []) if (this.decorDefs[d.type]) this._addDecor({ ...d });
    for (const it of data?.wired || []) { const c = this.node(keyOf(it)); if (c) c.e = 1; }
    for (const [x, y, z, h, nx, ny, nz] of data?.wires || []) this.wires.set(K(x, y, z), { h: h === 0 ? 'ground' : keyOf(h), n: [nx, ny, nz] });
    this.markers = (data?.markers || []).map(m => ({ ...m }));
    this.roofs = (data?.roofs || []).map(r => ({ ...r }));
    this._begin('load'); this._settle(); const r = this.rec; this.rec = null;
    this.emit('change', { ...r, kind: 'load', terrainAll: true });
    return r;
  }
}

/** Back-compat alias. */
export { BuildWorld as GridWorld };
