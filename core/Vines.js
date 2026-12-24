/* Vines: strips of hanging vine along the top edges of walls and the rims of floors, ceilings and
   roofs, as decoration. Engine-agnostic (no three.js), and the same rules Iron Sparrow uses for a
   building file's vines (src/world/grid/vines.js there), so what the sandbox previews is what the
   game grows.

   Three kinds of edge:
     rim       the top of a face with nothing above it: a slab rim, a roof edge, the top of a free wall;
     ceiling   a wall face that meets a ceiling slab running on over that side (inside a room);
   faces covered by a neighbour, seams inside a wall and edges near the ground are left out.

   structureBoxes(save)        a save as boxes { x, y, z, w, h, d, yaw, pitch } (world frame)
   vineEdges(prefab)           the edge runs of { boxes } (y measured from the lowest point), cached
   vineStrips(prefab, r, opt)  seeded strips along those runs
   previewVines(world, opt)    strips for a live BuildWorld (or a selection of it), in world coordinates

   Strip: { x, y, z, w, len, nx, nz, kind } top-centre point, width, hanging length, outward normal.
   Building files carry an optional "vines" field (0 none, 1 normal, 2 heavy) that the game multiplies
   into its amount; see core/BuildingFile.js. */
import { PIECES } from './catalog.js';
import { rng } from './InteriorGen.js';
import { extractStructure, connectedStructure, boundsOf } from './BuildingFile.js';

export const VINE_LEVELS = { 0: 'None', 0.5: 'Light', 1: 'Normal', 1.5: 'Lush', 2: 'Heavy' };
export const GAME_AMOUNT = 0.6;   // the game's default amount (ward vegetation) before the file's own level
const MIN_FACE = 0.25;   // m, faces narrower than this are ignored (posts, sills)
const MIN_RUN = 0.6;     // m, merged runs shorter than this get no vines
const MIN_DROP = 0.9;    // m, an edge closer than this to what is below it gets no vines (ground floor slabs)
const SLOT = 1.1;        // m along a run per strip chance
const MAX_STRIPS = 14;   // per building in the game (fill-rate budget)
const CLEAR = 0.04;      // m, gap between a strip and the face it hangs in front of

const cache = new WeakMap();

/* Greedy merge of unit cells (a Set of "x,y,z" keys) into boxes [x, y, z, nx, ny, nz], in cell units. */
function mergeCells(cells) {
  const has = (x, y, z) => cells.has(`${x},${y},${z}`), used = new Set(), out = [];
  const keys = [...cells].map((k) => k.split(',').map(Number)).sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0]);
  const free = (x, y, z) => has(x, y, z) && !used.has(`${x},${y},${z}`);
  for (const [x, y, z] of keys) {
    if (!free(x, y, z)) continue;
    let nx = 1; while (free(x + nx, y, z)) nx++;
    let nz = 1; for (;;) { let ok = true; for (let i = 0; i < nx && ok; i++) ok = free(x + i, y, z + nz); if (!ok) break; nz++; }
    let ny = 1; for (;;) { let ok = true; for (let k = 0; k < nz && ok; k++) for (let i = 0; i < nx && ok; i++) ok = free(x + i, y + ny, z + k); if (!ok) break; ny++; }
    for (let a = 0; a < ny; a++) for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) used.add(`${x + i},${y + a},${z + k}`);
    out.push([x, y, z, nx, ny, nz]);
  }
  return out;
}

/** A BuildWorld save (format "build-world") as boxes in its own world frame. Materials don't matter here. */
export function structureBoxes(save) {
  const C = save.cell ?? 0.5, thin = save.thin ?? 0.15, boxes = [];
  const cells = new Set();
  for (const [x, y, z] of save.cells || []) cells.add(`${x},${y},${z}`);
  for (const [x, y, z, nx, ny, nz] of mergeCells(cells))
    boxes.push({ x: (x + nx / 2) * C, y: (y + ny / 2) * C, z: (z + nz / 2) * C, w: nx * C, h: ny * C, d: nz * C, yaw: 0, pitch: 0 });
  // Edge walls: axis 0 lies along x at z = z*C, axis 1 along z at x = x*C.
  const walls = [new Set(), new Set()];
  for (const [x, y, z, a] of save.walls || []) walls[a ? 1 : 0].add(a ? `${z},${y},${x}` : `${x},${y},${z}`);
  walls.forEach((set, a) => {
    for (const [u, y, v, nu, ny, nv] of mergeCells(set)) for (let k = 0; k < nv; k++) {
      const along = (u + nu / 2) * C, line = (v + k) * C;
      boxes.push(a === 0
        ? { x: along, y: (y + ny / 2) * C, z: line, w: nu * C, h: ny * C, d: thin, yaw: 0, pitch: 0 }
        : { x: line, y: (y + ny / 2) * C, z: along, w: thin, h: ny * C, d: nu * C, yaw: 0, pitch: 0 });
    }
  });
  for (const [, defId, , x, y, z, yaw = 0] of save.pieces || []) {
    const d = PIECES[defId]; if (!d || d.group === 'parkour') continue;   // nothing to grow on, and hands need them clear
    const o = d.offset || [0, 0, 0], c = Math.cos(yaw), s = Math.sin(yaw);
    boxes.push({ x: x + o[0] * c + o[2] * s, y: y + o[1], z: z - o[0] * s + o[2] * c, w: d.size[0], h: d.size[1], d: d.size[2], yaw, pitch: d.pitch || 0 });
  }
  return boxes;
}

// Is point (x, y, z) inside box q (yaw about y, then pitch about local x; Euler 'YXZ')?
export function inBox(q, x, y, z, pad = 0) {
  const dx = x - q.x, dy = y - q.y, dz = z - q.z;
  const c = Math.cos(q.yaw), s = Math.sin(q.yaw);
  const lx = dx * c - dz * s, lz0 = dx * s + dz * c;
  let ly = dy, lz = lz0;
  if (q.pitch) { const cp = Math.cos(q.pitch), sp = Math.sin(q.pitch); ly = dy * cp + lz0 * sp; lz = -dy * sp + lz0 * cp; }
  return Math.abs(lx) <= q.w / 2 + pad && Math.abs(ly) <= q.h / 2 + pad && Math.abs(lz) <= q.d / 2 + pad;
}
const anyBox = (boxes, skip, x, y, z, test = null) => {
  for (const q of boxes) if (q !== skip && inBox(q, x, y, z) && (!test || test(q))) return q;
  return null;
};
const slabby = (q) => !q.pitch && q.h <= 0.6;

/** Edge runs { kind, y, nx, nz, ax, az, bx, bz } of { boxes }, with y = 0 at the ground. Cached per object. */
export function vineEdges(prefab) {
  if (cache.has(prefab)) return cache.get(prefab);
  const boxes = prefab.boxes, faces = [];
  for (const q of boxes) {
    if (q.pitch) continue; // stairs and roof slopes: no hanging edge
    const top = q.y + q.h / 2;
    if (top < MIN_DROP) continue;
    const c = Math.cos(q.yaw), s = Math.sin(q.yaw);
    const ex = [c, -s], ez = [s, c];
    for (const [n, half, t, len] of [[ex, q.w / 2, ez, q.d], [[-ex[0], -ex[1]], q.w / 2, ez, q.d], [ez, q.d / 2, ex, q.w], [[-ez[0], -ez[1]], q.d / 2, ex, q.w]]) {
      if (len < MIN_FACE) continue;
      faces.push({ q, n, t, fx: q.x + n[0] * half, fz: q.z + n[1] * half, top, len });
    }
  }
  const lines = new Map();
  for (const { q, n, t, fx, fz, top, len } of faces) {
    const steps = Math.max(1, Math.round(len / 0.25));
    let cur = null;
    const push = (iv) => {
      const flip = t[0] < -1e-6 || (Math.abs(t[0]) <= 1e-6 && t[1] < 0) ? -1 : 1, tx = t[0] * flip, tz = t[1] * flip;
      const key = `${iv.kind}|${n[0].toFixed(3)},${n[1].toFixed(3)}|${(fx * n[0] + fz * n[1]).toFixed(2)}|${top.toFixed(2)}`;
      const u0 = iv.p0[0] * tx + iv.p0[1] * tz, u1 = iv.p1[0] * tx + iv.p1[1] * tz;
      if (!lines.has(key)) lines.set(key, { kind: iv.kind, n, tx, tz, plane: fx * n[0] + fz * n[1], y: top, iv: [] });
      lines.get(key).iv.push([Math.min(u0, u1), Math.max(u0, u1)]);
    };
    const flush = () => { if (cur) { push(cur); cur = null; } };
    for (let k = 0; k < steps; k++) {
      const a = -len / 2 + (k / steps) * len, b = -len / 2 + ((k + 1) / steps) * len, m = (a + b) / 2;
      const px = fx + t[0] * m, pz = fz + t[1] * m;
      let kind = anyBox(boxes, q, px + n[0] * 0.06, top - 0.1, pz + n[1] * 0.06) ? null : 'rim';
      if (kind) {
        const above = anyBox(boxes, q, px - n[0] * 0.03, top + 0.05, pz - n[1] * 0.03);
        if (above) kind = slabby(above) && anyBox(boxes, q, px + n[0] * 0.3, top + 0.05, pz + n[1] * 0.3, slabby) ? 'ceiling' : null;
      }
      if (kind && cur && cur.kind === kind) cur.p1 = [fx + t[0] * b, fz + t[1] * b];
      else { flush(); if (kind) cur = { kind, p0: [fx + t[0] * a, fz + t[1] * a], p1: [fx + t[0] * b, fz + t[1] * b] }; }
    }
    flush();
  }
  const runs = [];
  for (const L of lines.values()) {
    L.iv.sort((a, b) => a[0] - b[0]);
    let [u0, u1] = L.iv[0];
    const out = () => {
      if (u1 - u0 < MIN_RUN) return;
      const px = L.n[0] * L.plane, pz = L.n[1] * L.plane;
      runs.push({ kind: L.kind, y: L.y, nx: L.n[0], nz: L.n[1], ax: px + L.tx * u0, az: pz + L.tz * u0, bx: px + L.tx * u1, bz: pz + L.tz * u1 });
    };
    for (let i = 1; i < L.iv.length; i++) {
      const [a, b] = L.iv[i];
      if (a <= u1 + 0.05) u1 = Math.max(u1, b); else { out(); [u0, u1] = [a, b]; }
    }
    out();
  }
  runs.sort((a, b) => a.y - b.y || a.ax - b.ax || a.az - b.az || a.nx - b.nx || a.nz - b.nz || (a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : 0));
  cache.set(prefab, runs);
  return runs;
}

/** Strips for { boxes, vines } (vines: the file's level, default 1). amount: the game's amount (0..2).
    maxStrips: the game caps at 14; the sandbox can show more. */
export function vineStrips(prefab, r, { amount = GAME_AMOUNT, maxStrips = MAX_STRIPS } = {}) {
  const k = amount * (prefab.vines ?? 1);
  if (!(k > 0)) return [];
  const boxes = prefab.boxes, out = [];
  const runs = vineEdges(prefab).slice();
  for (let i = runs.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [runs[i], runs[j]] = [runs[j], runs[i]]; }
  for (const run of runs) {
    const L = Math.hypot(run.bx - run.ax, run.bz - run.az), tx = (run.bx - run.ax) / L, tz = (run.bz - run.az) / L;
    const p = Math.min(0.9, (run.kind === 'ceiling' ? 0.1 : 0.22) * k);
    for (let u = 0; u < L && out.length < maxStrips; u += SLOT) {
      if (r() >= p) { r(); r(); r(); continue; }
      const w = Math.min(L, 0.6 + r() * 0.8), c = Math.min(L - w / 2, Math.max(w / 2, u + SLOT / 2 + (r() - 0.5) * 0.5));
      const x = run.ax + tx * c, z = run.az + tz * c;
      let len = run.kind === 'ceiling' ? 0.35 + r() * 0.7 : 0.7 + r() * 1.8 * (0.5 + Math.min(1, k) / 2);
      let off = CLEAR, ok = false;
      for (let tries = 0; tries < 8 && !ok; tries++, off += 0.05) {
        ok = true;
        for (let y = run.y - 0.15; y > run.y - len; y -= 0.25) {
          if (!anyBox(boxes, null, x + run.nx * off, y, z + run.nz * off)) continue;
          if (y > run.y - MIN_DROP) { ok = false; break; }
          len = Math.min(len, (run.y - y) * 0.7); break;
        }
      }
      if (!ok) continue;
      len = Math.min(len, run.y * 0.6);
      if (len < 0.3) continue;
      out.push({ x: x + run.nx * off, y: run.y + (run.kind === 'rim' ? 0.05 : -0.02), z: z + run.nz * off, w, len, nx: run.nx, nz: run.nz, kind: run.kind });
    }
  }
  return out;
}

/** Strips for a live BuildWorld, in world coordinates. keys: a selection (Set of node keys) or null for
    everything; level: the file's "vines" (0..2); seed: any integer, the same seed grows the same vines. */
export function previewVines(world, { keys = null, level = 1, seed = 1, amount = GAME_AMOUNT, maxStrips = MAX_STRIPS } = {}) {
  const save = extractStructure(world, keys);
  const boxes = structureBoxes(save);
  if (!boxes.length || !(level > 0)) return [];
  let y0 = Infinity;
  for (const b of boxes) y0 = Math.min(y0, b.y - (b.pitch ? (b.d / 2) * Math.abs(Math.sin(b.pitch)) + b.h / 2 : b.h / 2));
  for (const b of boxes) b.y -= y0;
  return vineStrips({ boxes, vines: level }, rng(seed), { amount, maxStrips }).map((s) => ({ ...s, y: s.y + y0 }));
}

/** Strips for every separate structure in a BuildWorld (each with its own cap, as the game grows each
    building file on its own). The seed per structure comes from where it stands, so editing one
    building doesn't reshuffle the vines on the others. */
export function previewWorldVines(world, { level = 1, seed = 1, amount = GAME_AMOUNT, maxStrips = MAX_STRIPS } = {}) {
  if (!(level > 0)) return [];
  const seen = new Set(), out = [];
  for (const k of [...world.cells.keys(), ...world.walls.keys(), ...world.pieces.keys()]) {
    if (seen.has(k)) continue;
    const keys = connectedStructure(world, k);
    for (const n of keys) seen.add(n);
    const b = boundsOf(world, keys); if (!b) continue;
    const h = Math.imul(Math.round(b.x0 * 2) | 0, 73856093) ^ Math.imul(Math.round(b.z0 * 2) | 0, 19349663) ^ Math.imul(Math.round(b.y0 * 2) | 0, 83492791);
    out.push(...previewVines(world, { keys, level, seed: (seed ^ h) >>> 0, amount, maxStrips }));
  }
  return out;
}
