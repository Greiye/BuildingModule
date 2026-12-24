// InteriorGen — seeded procedural buildings + interiors for BuildWorld (Iron Sparrow, Artheria, …).
// Same seed + options ⇒ same building, so multiplayer peers only need to share { seed, options }.
//
//   const plan = planInterior({ seed, theme: 'tenement', size: [16, 12], floors: 2, site: { x, z }, ground: h });
//   buildInterior(world, plan);                    // instant
//   buildInterior(world, plan, { pawn });          // the pawn builds it piece by piece
//   plan.game → { rooms, doors, entrance, spawns, loot, objective, cover, nav }
//
// Steps: shell (floor slabs, edge walls, flat roof + parapet) → BSP rooms → doors on a spanning tree
// (+ a few loops) → windows → exterior stairs to the upper floor → themed furniture → validation
// (every room reachable on the nav grid, else reroll) → gameplay markers.
import { BuildWorld, CELL, K, EK, keyOf, unKey } from './BuildWorld.js';

export function rng(seed) {   // mulberry32
  let a = (seed >>> 0) || 1;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export const THEMES = {
  tenement: { name: 'Burgh tenement', floor: 'stone', upper: 'wood', wall: 'plaster', inner: ['plaster', 'wood'], trim: 'core', roof: 'thatch', rooms: { hall: 3, bedroom: 3, kitchen: 2, storage: 1, study: 1 }, enemies: 0.4, lamp: 'lantern' },
  outpost:  { name: 'Falconer outpost', floor: 'stone', upper: 'core', wall: 'stone', inner: ['stone', 'core'], trim: 'core', roof: 'core', rooms: { barracks: 3, armoury: 2, workshop: 2, office: 1, storage: 1 }, enemies: 0.8, lamp: 'lantern' },
  nest:     { name: 'Iron Host nest', floor: 'iron', upper: 'iron', wall: 'iron', inner: ['iron', 'iron'], trim: 'stone', roof: 'iron', rooms: { lair: 3, workshop: 2, storage: 2 }, enemies: 2, lamp: 'torch' },
};

// [decor, placement, count]: count 1.6 = 1 guaranteed + 60 % chance of a second.
// placement: wall (floor item against a wall) · center · near:<parent> · on:<parent> · mount (on a wall) · ceiling
export const ROOM_RULES = {
  hall:     [['hearth', 'wall', 0.6], ['table', 'center', 1], ['chair', 'near:table', 2.5], ['candle', 'on:table', 1], ['mug', 'on:table', 1.5], ['rug', 'center', 0.5], ['banner', 'mount', 0.8], ['torch', 'mount', 2], ['chandelier', 'ceiling', 0.6], ['barrel', 'wall', 0.7]],
  bedroom:  [['bed', 'wall', 1], ['chest', 'wall', 0.9], ['candle', 'on:chest', 0.7], ['painting', 'mount', 0.7], ['lantern', 'ceiling', 1], ['rug', 'center', 0.4], ['fern', 'wall', 0.4]],
  kitchen:  [['hearth', 'wall', 1], ['workbench', 'wall', 1], ['barrel', 'wall', 2], ['pot', 'on:workbench', 1], ['mug', 'on:workbench', 1], ['wallshelf', 'mount', 1], ['lantern', 'ceiling', 1]],
  storage:  [['barrel', 'wall', 3.5], ['chest', 'wall', 2], ['torch', 'mount', 1]],
  study:    [['bookshelf', 'wall', 2], ['table', 'center', 1], ['chair', 'near:table', 1], ['books', 'on:table', 1], ['candle', 'on:table', 1], ['wallshelf', 'mount', 1], ['lantern', 'ceiling', 1]],
  barracks: [['bed', 'wall', 3], ['chest', 'wall', 2], ['torch', 'mount', 2], ['lantern', 'ceiling', 1]],
  armoury:  [['workbench', 'wall', 1.5], ['barrel', 'wall', 2], ['chest', 'wall', 2], ['banner', 'mount', 1], ['torch', 'mount', 2]],
  workshop: [['workbench', 'wall', 2], ['barrel', 'wall', 1], ['chest', 'wall', 1], ['books', 'on:workbench', 1], ['torch', 'mount', 2]],
  office:   [['table', 'center', 1], ['chair', 'near:table', 1], ['bookshelf', 'wall', 1], ['books', 'on:table', 1], ['painting', 'mount', 1], ['lantern', 'ceiling', 1]],
  lair:     [['barrel', 'wall', 3], ['chest', 'wall', 1.2], ['torch', 'mount', 3]],
};

const H = 6;               // wall height in cells (3 m)
const MIN_ROOM = 5;        // 2.5 m
const COVER = new Set(['table', 'barrel', 'bookshelf', 'chest', 'workbench', 'hearth', 'bed']);

function pickWeighted(r, weights) {
  const e = Object.entries(weights), tot = e.reduce((s, [, w]) => s + w, 0);
  let x = r() * tot; for (const [k, w] of e) { if ((x -= w) <= 0) return k; } return e[0][0];
}

/** Split a cell rect into rooms (binary space partition). */
function bsp(rect, r, rooms, splits) {
  const w = rect.x1 - rect.x0 + 1, d = rect.z1 - rect.z0 + 1;
  const canX = w >= 2 * MIN_ROOM, canZ = d >= 2 * MIN_ROOM;
  if ((!canX && !canZ) || (w * d <= 48 && r() < 0.55)) { rooms.push(rect); return; }
  const alongX = canX && (!canZ || w > d || (w === d && r() < 0.5));
  if (alongX) {
    const c = rect.x0 + MIN_ROOM + Math.floor(r() * (w - 2 * MIN_ROOM + 1));
    splits.push({ axis: 1, at: c, lo: rect.z0, hi: rect.z1 });
    bsp({ ...rect, x1: c - 1 }, r, rooms, splits); bsp({ ...rect, x0: c }, r, rooms, splits);
  } else {
    const c = rect.z0 + MIN_ROOM + Math.floor(r() * (d - 2 * MIN_ROOM + 1));
    splits.push({ axis: 0, at: c, lo: rect.x0, hi: rect.x1 });
    bsp({ ...rect, z1: c - 1 }, r, rooms, splits); bsp({ ...rect, z0: c }, r, rooms, splits);
  }
}

/** Shared wall between two rooms → { axis, at, lo, hi } or null (needs ≥ 2 cells for a door). */
function shared(a, b) {
  if (a.x1 + 1 === b.x0 || b.x1 + 1 === a.x0) {
    const lo = Math.max(a.z0, b.z0), hi = Math.min(a.z1, b.z1);
    return hi - lo >= 1 ? { axis: 1, at: Math.max(a.x0, b.x0), lo, hi } : null;
  }
  if (a.z1 + 1 === b.z0 || b.z1 + 1 === a.z0) {
    const lo = Math.max(a.x0, b.x0), hi = Math.min(a.x1, b.x1);
    return hi - lo >= 1 ? { axis: 0, at: Math.max(a.z0, b.z0), lo, hi } : null;
  }
  return null;
}

/** Walkability grid for one storey: 1 = free floor. Moves are blocked by edge walls at foot/head height. */
export function navGrid(world, b, floorY) {
  const w = b.x1 - b.x0 + 1, d = b.z1 - b.z0 + 1, grid = new Uint8Array(w * d), y = floorY + 1;
  for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) {
    const x = b.x0 + i, z = b.z0 + j;
    grid[j * w + i] = world.cells.has(K(x, floorY, z)) && !world.cells.has(K(x, y, z)) && !world.occ.has(K(x, y, z)) && !world.occ.has(K(x, y + 1, z)) ? 1 : 0;
  }
  const open = (x, z, nx, nz) => {
    for (const yy of [y, y + 1, y + 2]) {
      if (nx !== x && world.walls.has(EK(Math.max(x, nx), yy, z, 1))) return false;
      if (nz !== z && world.walls.has(EK(x, yy, Math.max(z, nz), 0))) return false;
    }
    return true;
  };
  return { x0: b.x0, z0: b.z0, w, d, y: floorY, grid, open };
}
/** BFS distances from a start cell (Infinity = unreachable). */
export function navFlood(nav, sx, sz) {
  const { w, d, x0, z0, grid, open } = nav, dist = new Float32Array(w * d).fill(Infinity);
  const si = sz - z0, sj = sx - x0; if (sj < 0 || si < 0 || sj >= w || si >= d) return dist;
  const q = [[sx, sz]]; dist[(sz - z0) * w + (sx - x0)] = 0;
  while (q.length) {
    const [x, z] = q.shift(), dd = dist[(z - z0) * w + (x - x0)];
    for (const [nx, nz] of [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]]) {
      const i = nx - x0, j = nz - z0; if (i < 0 || j < 0 || i >= w || j >= d) continue;
      const id = j * w + i; if (!grid[id] || dist[id] !== Infinity || !open(x, z, nx, nz)) continue;
      dist[id] = dd + 1; q.push([nx, nz]);
    }
  }
  return dist;
}

/**
 * Plan a building. Nothing touches your world yet.
 * @param {object} o seed, theme, size [w, d] in cells (≥ 10 × 8), floors 1|2, site {x, z} (world m, footprint min corner), ground (terrain height at site)
 */
export function planInterior(o) {
  const theme = THEMES[o.theme] || THEMES.tenement, floors = Math.max(1, Math.min(2, o.floors || 1));
  for (let attempt = 0; attempt < 8; attempt++) {
    const plan = _try({ ...o, seed: (o.seed >>> 0) + attempt * 7919 }, theme, floors);
    if (plan) return { ...plan, seed: o.seed >>> 0, attempt };
  }
  return null;
}

function _try(o, theme, floors) {
  const r = rng(o.seed), ground = o.ground ?? 0;
  const [W, D] = o.size || [16, 12];
  const x0 = Math.round(o.site.x / CELL), z0 = Math.round(o.site.z / CELL), x1 = x0 + W - 1, z1 = z0 + D - 1;
  const base = Math.floor((ground + 0.01) / CELL);
  const world = new BuildWorld({ terrain: { heightAt: () => ground, version: 0, serialize: () => null, load: () => false } });
  const levelY = f => base + f * (H + 1);           // floor slab y of storey f
  const roofY = levelY(floors);
  const fp = { x0, z0, x1, z1 };
  const game = { rooms: [], doors: [], spawns: [], loot: [], cover: [], objective: null, entrance: null, nav: [] };
  const mats = theme;

  for (let f = 0; f <= floors; f++) {
    const y = levelY(f), slab = [];
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) slab.push([x, y, z]);
    if (!world.place(slab, f === floors ? mats.roof : f === 0 ? mats.floor : mats.upper).valid) return null;   // spans need light materials
    if (f === floors) break;
    const outer = [];
    for (let k = f === 0 ? 1 : 0; k <= H; k++) {     // upper storeys: outer walls run through the slab so they stack
      for (let x = x0; x <= x1; x++) outer.push([x, y + k, z0, 0], [x, y + k, z1 + 1, 0]);
      for (let z = z0; z <= z1; z++) outer.push([x0, y + k, z, 1], [x1 + 1, y + k, z, 1]);
    }
    if (!world.place(outer, mats.wall).valid) return null;
    // timber corners + top band in the trim material
    const trim = outer.filter(([x, yy, z, a]) => (yy === y + H && f === floors - 1) || (a === 0 && (x === x0 || x === x1)) || (a === 1 && (z === z0 || z === z1)));
    world.replace(trim, mats.trim);
  }
  // roof parapet
  const par = [];
  for (let x = x0; x <= x1; x++) par.push([x, roofY + 1, z0, 0], [x, roofY + 1, z1 + 1, 0]);
  for (let z = z0; z <= z1; z++) par.push([x0, roofY + 1, z, 1], [x1 + 1, roofY + 1, z, 1]);
  world.place(par, mats.trim);

  // ---------- rooms per storey ----------
  const storeys = [];
  for (let f = 0; f < floors; f++) {
    const y = levelY(f), rooms = [], splits = [];
    bsp(fp, r, rooms, splits);
    const walls = [];
    for (const s of splits) for (let k = 1; k <= H; k++) for (let t = s.lo; t <= s.hi; t++) walls.push(s.axis === 1 ? [s.at, y + k, t, 1] : [t, y + k, s.at, 0]);
    if (walls.length && !world.place(walls, mats.inner[Math.min(f, 1)]).valid) return null;
    // doors: random spanning tree over the room adjacency graph + ~25 % extra loops
    const edges = [];
    for (let i = 0; i < rooms.length; i++) for (let j = i + 1; j < rooms.length; j++) { const s = shared(rooms[i], rooms[j]); if (s) edges.push({ i, j, s }); }
    edges.sort(() => r() - 0.5);
    const parent = rooms.map((_, i) => i), find = i => (parent[i] === i ? i : (parent[i] = find(parent[i])));
    const doors = [];
    for (const e of edges) { const a = find(e.i), b = find(e.j); if (a !== b) { parent[a] = b; doors.push(e); } else if (r() < 0.25) doors.push(e); }
    const reserved = new Set();
    for (const { s } of doors) {
      const c = s.lo + 1 + Math.floor(r() * (s.hi - s.lo));          // door covers cells c-1, c
      world.carve(world.edgeRun(s.axis === 1 ? [s.at, y + 1, c, 1] : [c, y + 1, s.at, 0], 2, 4));
      for (const t of [c - 1, c]) { if (s.axis === 1) reserved.add(K(s.at - 1, y + 1, t)).add(K(s.at, y + 1, t)); else reserved.add(K(t, y + 1, s.at - 1)).add(K(t, y + 1, s.at)); }
      game.doors.push({ level: f, x: (s.axis === 1 ? s.at : c) * CELL, z: (s.axis === 1 ? c : s.at) * CELL, axis: s.axis });
    }
    storeys.push({ f, y, rooms, reserved });
  }

  // ---------- entrance (ground floor, not the stair side) + exterior stairs + windows ----------
  const s0 = storeys[0];
  const sides = ['n', 'w', 'e'].sort(() => r() - 0.5);
  let entrance = null;
  for (const side of sides) {
    const span = side === 'n' ? [x0 + 1, x1] : [z0 + 1, z1];
    const c = span[0] + Math.floor(r() * (span[1] - span[0]));
    const edge = side === 'n' ? [c, s0.y + 1, z0, 0] : [side === 'w' ? x0 : x1 + 1, s0.y + 1, c, 1];
    world.carve(world.edgeRun(edge, 2, 4));
    const inside = side === 'n' ? [c, z0] : [side === 'w' ? x0 : x1, c];
    entrance = { side, cell: inside, out: side === 'n' ? [c, z0 - 1] : [side === 'w' ? x0 - 1 : x1 + 1, c] };
    for (const t of [c - 1, c]) s0.reserved.add(side === 'n' ? K(t, s0.y + 1, z0) : K(side === 'w' ? x0 : x1, s0.y + 1, t));
    break;
  }
  game.entrance = { x: (entrance.cell[0] + 0.5) * CELL, y: (s0.y + 1) * CELL, z: (entrance.cell[1] + 0.5) * CELL, side: entrance.side };
  let landing = null;
  if (floors === 2) {
    // solid block stair along the south face, rising east from one 0.5 m step, to a door on the upper storey
    const sx = x0, sz = z1 + 1, top = levelY(1), stair = [];
    for (let i = 0; i <= H + 2; i++) for (let k = base; k <= base + Math.min(i, H + 1); k++) for (const dz of [0, 1]) stair.push([sx + i, k, sz + dz]);
    if (!world.place(stair, mats.trim).valid) return null;
    const dc = sx + H + 2;
    world.carve(world.edgeRun([dc, top + 1, z1 + 1, 0], 2, 4));
    for (const t of [dc - 1, dc]) storeys[1].reserved.add(K(t, top + 1, z1));
    landing = [dc, z1];
  }
  for (const st of storeys) for (const room of st.rooms) {
    // windows on exterior sides ≥ 4 cells, away from doors
    for (const side of ['n', 's', 'w', 'e']) {
      const ext = side === 'n' ? room.z0 === z0 : side === 's' ? room.z1 === z1 : side === 'w' ? room.x0 === x0 : room.x1 === x1;
      if (!ext || r() < 0.25) continue;
      const lo = side === 'n' || side === 's' ? room.x0 : room.z0, hi = side === 'n' || side === 's' ? room.x1 : room.z1;
      if (hi - lo < 3) continue;
      const c = lo + 2 + Math.floor(r() * (hi - lo - 2));
      const e = side === 'n' ? [c, st.y + 3, z0, 0] : side === 's' ? [c, st.y + 3, z1 + 1, 0] : side === 'w' ? [x0, st.y + 3, c, 1] : [x1 + 1, st.y + 3, c, 1];
      const run = world.edgeRun(e, 2, 2);
      if (run.every(it => world.has(keyOf(it)))) world.carve(run);
    }
  }

  // ---------- furniture ----------
  const decorOrder = [];   // { pv, scratchId, parentScratch }
  for (const st of storeys) {
    const types = Object.keys(theme.rooms);
    const byArea = [...st.rooms].sort((a, b) => (b.x1 - b.x0 + 1) * (b.z1 - b.z0 + 1) - (a.x1 - a.x0 + 1) * (a.z1 - a.z0 + 1));
    byArea.forEach((room, i) => {
      room.type = i === 0 && st.f === 0 && theme.rooms.hall ? 'hall' : pickWeighted(r, theme.rooms);
      room.level = st.f; room.id = game.rooms.length;
      game.rooms.push({ id: room.id, type: room.type, level: st.f, x0: room.x0 * CELL, z0: room.z0 * CELL, x1: (room.x1 + 1) * CELL, z1: (room.z1 + 1) * CELL, y: (st.y + 1) * CELL });
      furnish(world, r, room, st, decorOrder, game);
      if (!(ROOM_RULES[room.type] || []).some(([t]) => t === theme.lamp || t === 'lantern' || t === 'torch' || t === 'chandelier')) placeOne(world, r, room, st, theme.lamp, 'ceiling', decorOrder);
    });
  }

  // ---------- validation: every room reachable (ground floor from the door, upper floor from the landing) ----------
  for (const st of storeys) {
    const nav = navGrid(world, fp, st.y);
    const start = st.f === 0 ? entrance.cell : landing;
    const dist = navFlood(nav, start[0], start[1]);
    for (const room of st.rooms) {
      let best = Infinity;
      for (let x = room.x0; x <= room.x1; x++) for (let z = room.z0; z <= room.z1; z++) best = Math.min(best, dist[(z - z0) * nav.w + (x - x0)]);
      if (best === Infinity) return null;
      room.dist = best;
    }
    game.nav.push({ level: st.f, y: (st.y + 1) * CELL, x0: x0 * CELL, z0: z0 * CELL, cell: CELL, w: nav.w, d: nav.d, grid: Array.from(nav.grid) });
    // spawns in the far half of the storey, objective in the farthest room
    const sorted = [...st.rooms].sort((a, b) => a.dist - b.dist);
    sorted.slice(Math.floor(sorted.length / 2)).forEach(room => {
      const n = Math.floor(theme.enemies) + (r() < theme.enemies % 1 ? 1 : 0);
      for (let i = 0; i < n; i++) for (let t = 0; t < 20; t++) {
        const x = room.x0 + Math.floor(r() * (room.x1 - room.x0 + 1)), z = room.z0 + Math.floor(r() * (room.z1 - room.z0 + 1));
        if (nav.grid[(z - z0) * nav.w + (x - x0)] && dist[(z - z0) * nav.w + (x - x0)] < Infinity) { game.spawns.push({ kind: 'iron-host', x: (x + 0.5) * CELL, y: (st.y + 1) * CELL, z: (z + 0.5) * CELL, room: room.id }); break; }
      }
    });
    if (st.f === floors - 1) { const far = sorted.at(-1); game.objective = { kind: 'objective', x: ((far.x0 + far.x1 + 1) / 2) * CELL, y: (st.y + 1) * CELL, z: ((far.z0 + far.z1 + 1) / 2) * CELL, room: far.id }; }
  }
  for (const d of world.decor.values()) {
    if (d.type === 'chest') game.loot.push({ kind: 'loot', x: d.pos.x, y: d.pos.y + 0.5, z: d.pos.z });
    if (COVER.has(d.type)) game.cover.push({ kind: 'cover', x: d.pos.x, y: d.pos.y, z: d.pos.z, type: d.type });
  }

  // ---------- export as build lists ----------
  const items = [];
  for (const [k, c] of world.cells) items.push({ type: 'cell', item: unKey(k), m: c.m });
  for (const [k, c] of world.walls) items.push({ type: 'cell', item: unKey(k), m: c.m });
  items.sort((a, b) => a.item[1] - b.item[1] || (a.item.length - b.item.length) || a.item[0] - b.item[0] || a.item[2] - b.item[2]);
  return {
    theme: o.theme, floors, size: [W, D], site: { x: x0 * CELL, z: z0 * CELL }, base, footprint: fp,
    bounds: { min: { x: x0 * CELL - 0.1, y: base * CELL, z: z0 * CELL - 0.1 }, max: { x: (x1 + 1) * CELL + 0.1, y: (roofY + 2) * CELL, z: (z1 + 1 + (floors === 2 ? 2 : 0)) * CELL + 0.1 } },
    items, decor: decorOrder, game,
  };
}

function furnish(world, r, room, st, out, game) {
  const placedBy = {};
  for (const [type, how, count] of ROOM_RULES[room.type] || []) {
    const n = Math.floor(count) + (r() < count % 1 ? 1 : 0);
    for (let i = 0; i < n; i++) { const d = placeOne(world, r, room, st, type, how, out, placedBy); if (d) (placedBy[type] ||= []).push(d); }
  }
}

function placeOne(world, r, room, st, type, how, out, placedBy = {}) {
  const def = world.decorDefs[type], y = st.y, R = room;
  const tryPv = (pv, extra = {}) => {
    if (!pv?.valid) return null;
    if (pv.occ.some(k => st.reserved.has(k) || st.reserved.has(k - 1))) return null;   // keep doorways clear (k-1 = cell below)
    const d = world.placeDecor(pv); if (!d) return null;
    out.push({ pv: { ...pv }, scratchId: d.id, parentScratch: extra.parent ?? null });
    return d;
  };
  const floorHit = (x, z) => ({ cell: [x, y, z], normal: [0, 1, 0], point: { x: (x + 0.5) * CELL, y: (y + 1) * CELL, z: (z + 0.5) * CELL } });
  for (let t = 0; t < 24; t++) {
    let d = null;
    if (how === 'wall') {
      const side = ['n', 's', 'w', 'e'][Math.floor(r() * 4)], rot = { n: 0, s: 2, w: 1, e: 3 }[side];
      const [w, dd] = rot & 1 ? [def.fp[1], def.fp[0]] : def.fp;
      const ax = (lo, hi, len) => lo + Math.floor(len / 2) + Math.floor(r() * Math.max(1, hi - lo - len + 2));
      let hx, hz;
      if (side === 'n') { hz = R.z0 + Math.floor(dd / 2); hx = ax(R.x0, R.x1, w); }
      else if (side === 's') { hz = R.z1 - dd + 1 + Math.floor(dd / 2); hx = ax(R.x0, R.x1, w); }
      else if (side === 'w') { hx = R.x0 + Math.floor(w / 2); hz = ax(R.z0, R.z1, dd); }
      else { hx = R.x1 - w + 1 + Math.floor(w / 2); hz = ax(R.z0, R.z1, dd); }
      const pv = world.decorPreview(type, floorHit(hx, hz), rot);
      if (pv.valid && inRoom(pv, R)) d = tryPv(pv);
    } else if (how === 'center') {
      const hx = R.x0 + 1 + Math.floor(r() * Math.max(1, R.x1 - R.x0 - 1)), hz = R.z0 + 1 + Math.floor(r() * Math.max(1, R.z1 - R.z0 - 1));
      const pv = world.decorPreview(type, floorHit(hx, hz), Math.floor(r() * 2));
      if (pv.valid && inRoom(pv, R)) d = tryPv(pv);
    } else if (how.startsWith('near:')) {
      const p = (placedBy[how.slice(5)] || [])[0]; if (!p) return null;
      const b = { x0: Math.floor((p.pos.x - 0.6) / CELL), x1: Math.floor((p.pos.x + 0.6) / CELL), z0: Math.floor((p.pos.z - 0.6) / CELL), z1: Math.floor((p.pos.z + 0.6) / CELL) };
      const opts = [];
      for (let x = b.x0; x <= b.x1; x++) opts.push([x, b.z0 - 1, 0], [x, b.z1 + 1, 2]);
      for (let z = b.z0; z <= b.z1; z++) opts.push([b.x0 - 1, z, 1], [b.x1 + 1, z, 3]);
      const [hx, hz, rot] = opts[Math.floor(r() * opts.length)];
      const pv = world.decorPreview(type, floorHit(hx, hz), rot);
      if (pv.valid && inRoom(pv, R)) d = tryPv(pv);
    } else if (how.startsWith('on:')) {
      const parents = placedBy[how.slice(3)] || []; if (!parents.length) return null;
      const p = parents[Math.floor(r() * parents.length)], b = p.bounds; if (!b) return null;
      const pt = { x: b.minx + r() * (b.maxx - b.minx), y: b.top, z: b.minz + r() * (b.maxz - b.minz) };
      d = tryPv(world.decorPreview(type, { cell: [0, 0, 0], normal: [0, 1, 0], point: pt, decorId: p.id }, Math.floor(r() * 4)), { parent: p.id });
    } else if (how === 'mount') {
      const side = ['n', 's', 'w', 'e'][Math.floor(r() * 4)], yy = y + 4;
      const c = side === 'n' || side === 's' ? R.x0 + Math.floor(r() * (R.x1 - R.x0 + 1)) : R.z0 + Math.floor(r() * (R.z1 - R.z0 + 1));
      const edge = side === 'n' ? [c, yy, R.z0, 0] : side === 's' ? [c, yy, R.z1 + 1, 0] : side === 'w' ? [R.x0, yy, c, 1] : [R.x1 + 1, yy, c, 1];
      if (!world.walls.has(keyOf(edge))) continue;
      const n = { n: [0, 0, 1], s: [0, 0, -1], w: [1, 0, 0], e: [-1, 0, 0] }[side];
      d = tryPv(world.decorPreview(type, { edge, cell: [0, 0, 0], normal: n, point: { x: 0, y: 0, z: 0 } }, 0));
    } else if (how === 'ceiling') {
      const hx = Math.floor((R.x0 + R.x1) / 2) + (t ? Math.floor(r() * 3) - 1 : 0), hz = Math.floor((R.z0 + R.z1) / 2) + (t ? Math.floor(r() * 3) - 1 : 0);
      d = tryPv(world.decorPreview(type, { cell: [hx, y + H + 1, hz], normal: [0, -1, 0], point: { x: 0, y: 0, z: 0 } }, 0));
    }
    if (d) return d;
  }
  return null;
}
const inRoom = (pv, R) => pv.occ.every(k => { const [x, , z] = unKey(k); return x >= R.x0 && x <= R.x1 && z >= R.z0 && z <= R.z1; });

/**
 * Put a planned building into a world: instantly (one undo step), or as one pawn job.
 * Flattens the terrain under the footprint first. Returns { ok, reason?, markers }.
 */
export function buildInterior(world, plan, { pawn = null, group = 'interior' + Date.now(), id = 'b' + plan.seed } = {}) {
  const b = plan.bounds;
  if (world.collidesBox({ x: b.min.x, y: b.min.y + 0.01, z: b.min.z }, b.max)) return { ok: false, reason: 'Site is not clear' };
  const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, rad = Math.hypot(b.max.x - b.min.x, b.max.z - b.min.z) / 2 + 1.5;
  const level = plan.base * CELL;
  for (let i = 0; i < 6; i++) world.sculpt({ op: 'flatten', x: cx, z: cz, radius: rad, strength: 1, target: level }, { group });
  const markers = [...plan.game.spawns, ...plan.game.loot, plan.game.objective, { kind: 'entrance', ...plan.game.entrance }].filter(Boolean).map(m => ({ ...m, building: id }));
  world.markers = world.markers.filter(m => m.building !== id).concat(markers);
  const decorItems = plan.decor.map(o => ({ type: 'decor', pv: { ...o.pv, scratchId: o.scratchId, parentScratch: o.parentScratch } }));
  if (pawn) { pawn.enqueuePlan({ label: (THEMES[plan.theme]?.name || 'Building'), items: [...plan.items, ...decorItems], group }); return { ok: true, queued: plan.items.length + decorItems.length, markers }; }
  const byMat = new Map();
  for (const t of plan.items) (byMat.get(t.m) || byMat.set(t.m, []).get(t.m)).push(t.item);
  // place in rising layers so each material batch finds its support
  const ys = [...new Set(plan.items.map(t => t.item[1]))].sort((a, b) => a - b);
  // a batch fails whole if one item lacks support, so fall back to single items and retry leftovers later
  let pending = [];
  const tryPlace = (list, m) => { if (world.place(list, m, undefined, { group }).valid) return []; return list.filter(it => !world.place([it], m, undefined, { group }).valid).map(it => ({ it, m })); };
  const flush = () => { for (let n = 0; n < 4 && pending.length; n++) { const before = pending.length; pending = pending.flatMap(({ it, m }) => tryPlace([it], m)); if (pending.length === before) break; } };
  for (const y of ys) { for (const [m, list] of byMat) { const layer = list.filter(it => it[1] === y); if (layer.length) pending.push(...tryPlace(layer, m)); } flush(); }
  const remap = new Map();
  for (const { pv } of decorItems) {
    const real = pv.parentScratch != null ? { ...pv, host: { decor: remap.get(pv.parentScratch) } } : pv;
    const d = world.decorStillValid(real) && world.placeDecor(real, { group });
    if (d) remap.set(pv.scratchId, d.id);
  }
  return { ok: true, markers, skipped: pending.length };
}
