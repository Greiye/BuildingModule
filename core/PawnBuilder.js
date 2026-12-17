// PawnBuilder — a worker that walks to queued jobs and builds them piece by piece over time,
// in support order (bottom-up / outward from what already stands), so nothing appears all at once.
// Engine-agnostic: renderers read `pos`, `yaw`, `state`, `progress`, and `plan()` for blueprint ghosts.
import { keyOf, unKey, CELL } from './BuildWorld.js';

// Seconds of work per 0.5 m cell / wall segment, by material (stone and iron are slow, thatch is quick).
const WORK = { wood: 0.35, core: 0.45, stone: 0.6, brick: 0.5, plaster: 0.3, thatch: 0.2, marble: 0.75, iron: 0.8 };

export class PawnBuilder {
  constructor(world, o = {}) {
    this.world = world;
    this.pos = { x: 0, y: 0, z: 0, ...o.start };
    this.yaw = 0;
    this.speed = o.speed ?? 2.4;          // m/s walking
    this.reach = o.reach ?? 1.6;          // horizontal build reach
    this.timeScale = o.timeScale ?? 1;
    this.jobs = []; this.nextJob = 1;
    this.state = 'idle'; this.progress = 0; this.phase = 0;
    this.stats = { built: 0, skipped: 0 };
  }
  get busy() { return this.jobs.length > 0; }

  /** Queue cells / edge walls. Validated now as a whole; built later one by one in support order. */
  enqueueCells(items, m, label = 'Build') {
    const chk = this.world.checkPlace(items, m);
    if (!chk.valid) return chk;
    // build bottom-up, and within each layer walk a nearest-neighbour route so the pawn works along the wall
    const byY = new Map();
    for (const k of chk.order) { const it = unKey(k), c = this.world.centre(k); (byY.get(it[1]) || byY.set(it[1], []).get(it[1])).push({ type: 'cell', key: k, item: it, c, tries: 0 }); }
    const todo = []; let at = [this.pos.x, this.pos.z];
    for (const y of [...byY.keys()].sort((a, b) => a - b)) {
      const left = byY.get(y);
      while (left.length) {
        let bi = 0, bd = Infinity;
        for (let i = 0; i < left.length; i++) { const d = (left[i].c[0] - at[0]) ** 2 + (left[i].c[2] - at[1]) ** 2; if (d < bd) { bd = d; bi = i; } }
        const n = left.splice(bi, 1)[0]; todo.push(n); at = [n.c[0], n.c[2]];
      }
    }
    this.jobs.push({ id: this.nextJob++, label, m, todo, total: todo.length });
    return chk;
  }
  enqueuePiece(pv, label = 'Piece') {
    if (!pv?.valid) return pv;
    this.jobs.push({ id: this.nextJob++, label, m: pv.m, todo: [{ type: 'piece', pv }], total: 1 });
    return pv;
  }
  enqueueDecor(pv, label = 'Decoration') {
    if (!pv?.valid) return pv;
    this.jobs.push({ id: this.nextJob++, label, todo: [{ type: 'decor', pv }], total: 1 });
    return pv;
  }
  /** Queue surface wire (a validated world.wirePreview): laid cell by cell along the run. */
  enqueueWires(pv, label = 'Wiring') {
    if (!pv?.valid) return pv;
    this.jobs.push({ id: this.nextJob++, label, todo: pv.add.map(w => ({ type: 'wire', wire: w })), total: pv.add.length });
    return pv;
  }
  /** Queue cable inside blocks / edge walls. */
  enqueueWired(items, label = 'Wiring walls') {
    const todo = items.filter(it => { const c = this.world.node(keyOf(it)); return c && !c.e; }).map(it => ({ type: 'wired', item: it, key: keyOf(it) }));
    if (todo.length) this.jobs.push({ id: this.nextJob++, label, todo, total: todo.length });
    return { valid: todo.length > 0, count: todo.length };
  }
  /**
   * Queue a pre-planned build (e.g. a generated interior): items in build order, each
   * { type: 'cell', item, m } or { type: 'decor', pv }. One undo group for the whole thing.
   */
  enqueuePlan({ label = 'Plan', items, group }) {
    const todo = items.map(t => t.type === 'cell' ? { ...t, key: keyOf(t.item), tries: 0 } : { ...t });
    this.jobs.push({ id: this.nextJob++, label, todo, total: todo.length, group, remap: new Map() });
    return { valid: true, count: todo.length };
  }
  cancel() { this.jobs.length = 0; this.state = 'idle'; this.progress = 0; }

  /** Blueprint for renderers: queued cells/edges, pieces, decor, and the item being built. */
  plan() {
    const cells = [], pieces = [], decor = [], wires = [];
    for (const j of this.jobs) for (let i = 0; i < j.todo.length; i++) {
      const t = j.todo[i]; if (j === this.jobs[0] && i === 0) continue;
      if (t.type === 'cell') cells.push(t.item); else if (t.type === 'piece') pieces.push(t.pv); else if (t.type === 'wire') wires.push(t.wire); else if (t.type === 'wired') cells.push(t.item); else decor.push(t.pv);
    }
    const cur = this.jobs[0]?.todo[0];
    return { cells, pieces, decor, wires, active: cur ? { ...cur, m: cur.m ?? this.jobs[0].m, progress: this.state === 'build' ? this.progress : 0 } : null };
  }
  /** World point to build at. */
  _target(t) {
    if (t.type === 'cell') { const [x, y, z] = this.world.centre(t.key); return { x, y, z }; }
    if (t.type === 'piece') { const c = t.pv.obb.c; return { x: c.x, y: c.y, z: c.z }; }
    if (t.type === 'wire') { const [x, y, z] = t.wire.c; return { x: (x + 0.5) * CELL, y: y * CELL, z: (z + 0.5) * CELL }; }
    if (t.type === 'wired') { const [x, y, z] = this.world.centre(t.key); return { x, y, z }; }
    return { ...t.pv.pos };
  }
  _workTime(t, job) {
    if (t.type === 'piece') return 2.4 * (WORK[job.m] ?? 0.4) / 0.35;
    if (t.type === 'decor') return 1.4;
    if (t.type === 'wire' || t.type === 'wired') return 0.25;
    return WORK[t.m ?? job.m] ?? 0.4;
  }
  /** Standing height under the pawn: highest floor below head height, else terrain. */
  groundY(x, z, fromY) {
    const h = this.world.raycast({ x, y: fromY + 1.2, z }, { x: 0, y: -1, z: 0 }, 30);
    return h ? h.point.y : this.world.terrain.heightAt(x, z);
  }
  _commit(t, job) {
    const w = this.world, group = job.group ?? 'job' + job.id, m = t.m ?? job.m;
    let ok = false;
    if (t.type === 'cell') {
      const r = w.has(t.key) ? { valid: false } : w.place([t.item], m, undefined, { group });
      ok = r.valid;
      if (!ok && r.reason === 'Not enough support' && t.tries++ < 3) { job.todo.push(t); return 'retry'; }  // its support comes later
    }
    else if (t.type === 'piece') ok = !!w.placePiece(t.pv, { group });
    else if (t.type === 'wire') ok = !!w.placeWires({ valid: true, add: [t.wire] }, { group });
    else if (t.type === 'wired') ok = !!w.setWired([t.item], true, { group })?.cells.size;
    else {
      let pv = t.pv;
      if (pv.parentScratch != null) pv = { ...pv, host: { decor: job.remap?.get(pv.parentScratch) } };   // surface item → its real parent
      const d = w.decorStillValid(pv) && w.placeDecor(pv, { group });
      if (d && pv.scratchId != null) job.remap?.set(pv.scratchId, d.id);
      ok = !!d;
    }
    this.stats[ok ? 'built' : 'skipped']++;
    return ok;
  }
  update(dt) {
    dt *= this.timeScale;
    const job = this.jobs[0];
    if (!job) { this.state = 'idle'; this.progress = 0; return this; }
    const t = job.todo[0];
    if (!t) { this.jobs.shift(); this.progress = 0; return this; }
    if (t.type === 'cell' && this.world.has(t.key)) { job.todo.shift(); return this; } // already there
    const tgt = this._target(t), dx = tgt.x - this.pos.x, dz = tgt.z - this.pos.z, d = Math.hypot(dx, dz);
    this.yaw = Math.atan2(dx, dz);
    if (d > this.reach) {
      this.state = 'walk';
      const step = Math.min(this.speed * dt, d - this.reach * 0.7);
      this.pos.x += dx / d * step; this.pos.z += dz / d * step;
      const gy = this.groundY(this.pos.x, this.pos.z, this.pos.y);
      this.pos.y += (gy - this.pos.y) * Math.min(1, dt * 10);
      this.phase += step * 3.2;
      return this;
    }
    this.state = 'build';
    this.phase += dt * 9;
    this.progress += dt / this._workTime(t, job);
    if (this.progress >= 1) {
      this.progress = 0;
      job.todo.shift();
      this._commit(t, job);
      if (!job.todo.length) this.jobs.shift();
    }
    return this;
  }
}

export { CELL };
