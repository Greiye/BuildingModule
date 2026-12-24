/* Building files: export a structure from a BuildWorld for use in a game's level generator.

   Format (JSON, what Iron Sparrow's grid wards load from src/world/buildings/*.building.json):
     {
       "format": "iron-sparrow-building", "version": 1,
       "name": "Burgh tenement",
       "districts": ["residential", "market"],   // where it may stand (omit: anywhere)
       "front": "-z",                            // the side with the door, faces the street ("-z" "+z" "-x" "+x")
       "weight": 1,                              // relative pick chance in its pool
       "vines": 1,                               // how overgrown (0 none, 1 normal, 2 heavy; omit: 1), see core/Vines.js
       "world": { ...BuildWorld.serialize({ terrain: false }) },  // format "build-world", version 3
       "power": { ... },                         // optional circuit table, see core/PowerRuntime.js
       "fittings": { colors, parts, solids },    // optional baked furniture, see adapters/three/bakeFittings.js
       "roofs": [ { kind, x0..z1, y, pitch } ],  // optional smooth prism roofs (also in world.roofs)
       "decorDefs": { type: def }               // optional embedded defs for decor used (props incl.)
     }
   The game centres the footprint, puts the lowest point at ground level and turns the front to face
   the street, so the structure can sit anywhere in the sandbox. */
import { CELL, DECOR } from './catalog.js';
import { K, EK, PK, keyOf } from './BuildWorld.js';

export const BUILDING_FORMAT = 'iron-sparrow-building';
export const BUILDING_VERSION = 1;
export const DISTRICTS = ['downtown', 'market', 'industrial', 'residential', 'ruined'];
export const FRONTS = ['-z', '+z', '-x', '+x'];
export const GAME_TILE = 4;   // m, one grid-ward tile
export const STOREY = 3;      // m, one storey in the game's floor count
const SIDE_FRONT = { n: '-z', s: '+z', w: '-x', e: '+x' }; // InteriorGen entrance side → front

/** Every node (cell, edge wall, piece) joined to `start` through the support graph. */
export function connectedStructure(world, start) {
  const seen = new Set();
  if (start == null || !world.has(start)) return seen;
  const q = [start]; seen.add(start);
  while (q.length) {
    const k = q.pop();
    for (const [n] of world.neighbors(k)) if (!seen.has(n) && world.has(n)) { seen.add(n); q.push(n); }
  }
  return seen;
}

/** World AABB { x0, y0, z0, x1, y1, z1 } of a set of node keys (all nodes when keys is null). */
export function boundsOf(world, keys = null) {
  const b = { x0: Infinity, y0: Infinity, z0: Infinity, x1: -Infinity, y1: -Infinity, z1: -Infinity };
  const add = (x0, y0, z0, x1, y1, z1) => {
    b.x0 = Math.min(b.x0, x0); b.y0 = Math.min(b.y0, y0); b.z0 = Math.min(b.z0, z0);
    b.x1 = Math.max(b.x1, x1); b.y1 = Math.max(b.y1, y1); b.z1 = Math.max(b.z1, z1);
  };
  const each = keys ? keys : [...world.cells.keys(), ...world.walls.keys(), ...world.pieces.keys()];
  for (const k of each) {
    if (typeof k === 'string') { const p = world.pieces.get(k); if (p) add(p.aabb.min.x, p.aabb.min.y, p.aabb.min.z, p.aabb.max.x, p.aabb.max.y, p.aabb.max.z); }
    else if (world.has(k)) add(...world.boxOf(k));
  }
  return Number.isFinite(b.x0) ? b : null;
}

const inside = (b, p, pad = 0.01) => p && p.x >= b.x0 - pad && p.x <= b.x1 + pad && p.y >= b.y0 - pad && p.y <= b.y1 + pad && p.z >= b.z0 - pad && p.z <= b.z1 + pad;

/** A BuildWorld save (no terrain) holding only `keys` (or everything), with the decorations that hang
    on them and the gameplay markers inside their bounds. */
export function extractStructure(world, keys = null) {
  const full = world.serialize({ terrain: false });
  delete full.terrain;
  if (!keys) return full;
  const keep = keys instanceof Set ? keys : new Set(keys);
  const b = boundsOf(world, keep);
  full.cells = full.cells.filter(([x, y, z]) => keep.has(K(x, y, z)));
  full.walls = full.walls.filter(([x, y, z, a]) => keep.has(EK(x, y, z, a)));
  full.pieces = full.pieces.filter(([id]) => keep.has(PK(id)));
  const decorIds = new Set();
  // decor standing on the ground (a generator beside the house) comes along when it is within 1 m of the building
  const hosted = (d) => (d.host?.decor != null ? decorIds.has(d.host.decor) : d.host?.cells?.length ? d.host.cells.every((k) => keep.has(k)) : !!b && inside(b, d.pos, 1));
  // Decor can stand on decor (a lamp on a table): keep going until no more join.
  for (let more = true; more;) {
    more = false;
    for (const d of full.decor) if (!decorIds.has(d.id) && hosted(d)) { decorIds.add(d.id); more = true; }
  }
  full.decor = full.decor.filter((d) => decorIds.has(d.id));
  // roofs overlapping the extracted structure come along (pitch included)
  if (full.roofs) { full.roofs = b ? full.roofs.filter((r) => r.x1 >= b.x0 - 1 && r.x0 <= b.x1 + 1 && r.z1 >= b.z0 - 1 && r.z0 <= b.z1 + 1) : []; if (!full.roofs.length) delete full.roofs; }
  full.markers = b ? (full.markers || []).filter((m) => inside(b, m, 1)) : [];
  // wiring: cable in kept blocks / walls, surface wire on kept hosts or on the ground near the building
  if (full.wired) full.wired = full.wired.filter((it) => keep.has(keyOf(it)));
  if (full.wires) full.wires = full.wires.filter(([x, y, z, h]) => (h === 0 ? !!b && inside(b, { x: (x + 0.5) * CELL, y: y * CELL, z: (z + 0.5) * CELL }, 1) : keep.has(keyOf(h))));
  if (full.wires && !full.wires.length && !full.wired?.length) { delete full.wires; delete full.wired; }
  return full;
}

/** Door side of a save: from its entrance marker, else from the widest ground-floor doorway in its outer
    walls (see findDoorway), else null. */
export function guessFront(save) {
  const e = (save.markers || []).find((m) => m.kind === 'entrance' && SIDE_FRONT[m.side]);
  return e ? SIDE_FRONT[e.side] : findDoorway(save)?.front ?? null;
}

/** The best way in on the ground floor: a gap 0.5 to 3 m wide and at least 2 m high, with wall on both sides
    and above it, open ground outside and a wall somewhere behind it. Works on edge walls and on block walls.
    Returns { front, width (cells) } or null. */
export function findDoorway(save) {
  const cells = new Set(), edges = [new Set(), new Set()], key = (u, y, v) => `${u},${y},${v}`;
  let y0 = Infinity;
  for (const [x, y, z] of save.cells || []) { cells.add(key(x, y, z)); y0 = Math.min(y0, y); }
  for (const [x, y, z, a] of save.walls || []) { edges[a].add(key(x, y, z)); y0 = Math.min(y0, y); }
  let best = null;
  // Walls across z (axis 0) face north or south; walls across x (axis 1) face west or east. u runs along the wall.
  for (const a of [0, 1]) {
    const cell = (u, y, v) => cells.has(a ? key(v, y, u) : key(u, y, v)), edge = (u, y, v) => edges[a].has(a ? key(v, y, u) : key(u, y, v));
    for (const [kind, wall] of [['edge', edge], ['cell', cell]]) {
      const spans = new Map(); // wall line v → [min u, max u]
      let v0 = Infinity, v1 = -Infinity;
      for (const [set, isCell] of [[edges[a], false], [cells, true]]) for (const k of set) {
        const [x, , z] = k.split(',').map(Number), u = a ? z : x, v = a ? x : z;
        v0 = Math.min(v0, v); v1 = Math.max(v1, v);
        if (isCell !== (kind === 'cell')) continue;
        const s = spans.get(v); if (s) { s[0] = Math.min(s[0], u); s[1] = Math.max(s[1], u); } else spans.set(v, [u, u]);
      }
      for (const [v, [u0, u1]] of spans) for (let y = y0; y <= y0 + 2; y++) {
        const open = (u) => [0, 1, 2, 3].every((i) => !wall(u, y + i, v) && !cell(u, y + i, v));
        // Anything at chest height on the way straight out of (or into) the gap, from the wall line on.
        const blocked = (u, dir) => {
          for (let q = v + (dir > 0 ? 1 : -1); q >= v0 - 1 && q <= v1 + 1; q += dir) if (edge(u, y + 2, q) || cell(u, y + 2, q)) return true;
          return kind === 'edge' && cell(u, y + 2, dir > 0 ? v : v - 1);
        };
        for (let u = u0 + 1; u < u1; u++) {
          if (!open(u) || !wall(u - 1, y + 1, v)) continue;
          let n = 1; while (u + n <= u1 && open(u + n)) n++;
          const lintel = [4, 5, 6, 7].some((i) => wall(u, y + i, v));
          if (n <= 6 && lintel && wall(u + n, y + 1, v)) {
            const mid = u + (n >> 1), out = [-1, 1].filter((dir) => !blocked(mid, dir));
            if (out.length === 1 && (!best || n > best.width)) best = { front: a ? (out[0] < 0 ? '-x' : '+x') : out[0] < 0 ? '-z' : '+z', width: n };
          }
          u += n;
        }
      }
    }
  }
  return best;
}

/** Size of a save as the game will read it: metres, 4 m tiles (front side first), storeys. */
export function measureSave(world, keys = null, front = '-z') {
  const b = boundsOf(world, keys);
  if (!b) return null;
  const sx = b.x1 - b.x0, sz = b.z1 - b.z0, h = b.y1 - b.y0;
  const across = front === '-x' || front === '+x' ? sz : sx, deep = front === '-x' || front === '+x' ? sx : sz;
  const tiles = (m) => Math.max(1, Math.ceil((m + 0.85) / GAME_TILE));
  return { w: across, d: deep, h, tw: tiles(across), td: tiles(deep), floors: Math.max(1, Math.round((h - 1) / STOREY)) };
}

/** Collision boxes [x, y, z (centre), w, h, d, yaw] for the furniture you should bump into: standing on the
    floor and at least 0.4 m tall. Shutter doors move with the power, so the game gives them their own (see `live` in bakeFittings.js). */
export function decorSolids(save, defs = DECOR) {
  const out = [];
  for (const d of save.decor || []) {
    const def = defs[d.type];
    if (!def || def.rule !== 'floor' || def.flat || !(def.h >= 0.4) || def.elec?.door) continue;
    const [w, dd] = def.fp || [1, 1], r3 = (v) => Math.round(v * 1000) / 1000;
    out.push([d.pos.x, d.pos.y + def.h / 2, d.pos.z, w * CELL - 0.04, def.h, dd * CELL - 0.04, d.yaw || 0].map(r3));
  }
  return out;
}

/** Decor defs actually used by a save, embedded so game readers never mirror the
    sandbox catalog (model/fp/h/comfort/tris travel with the building). */
export function usedDecorDefs(save, defs = DECOR) {
  const out = {}, FIELDS = ['name', 'rule', 'fp', 'h', 'surface', 'flat', 'price', 'glow', 'comfort', 'use', 'model', 'scale', 'tris', 'atlas', 'pack', 'group', 'resources'];
  for (const d of save.decor || []) {
    const def = defs[d.type]; if (!def || out[d.type]) continue;
    out[d.type] = Object.fromEntries(FIELDS.filter(f => def[f] !== undefined).map(f => [f, def[f]]));
  }
  return out;
}

/** Build the building file. Throws when there is nothing to export or an option is out of range. */
export function toBuildingFile(world, { name, districts = null, front = null, weight = 1, vines = null, keys = null, fittings = null } = {}) {
  const save = extractStructure(world, keys);
  if (!save.cells.length && !save.walls.length && !save.pieces.length) throw new Error('Nothing to export: the selection has no blocks, walls or pieces');
  const nm = String(name ?? '').trim();
  if (!nm) throw new Error('Give the building a name');
  const f = front || guessFront(save) || '-z';
  if (!FRONTS.includes(f)) throw new Error(`Front must be one of ${FRONTS.join(' ')}`);
  const ds = districts && districts.length ? [...new Set(districts)] : null;
  if (ds) for (const d of ds) if (!DISTRICTS.includes(d)) throw new Error(`Unknown district "${d}"`);
  const wt = Number(weight);
  if (!(wt > 0 && wt <= 100)) throw new Error('Weight must be above 0 and at most 100');
  const vn = vines == null ? null : Number(vines);
  if (vn != null && !(vn >= 0 && vn <= 2)) throw new Error('Vines must be from 0 to 2');
  // electrical circuit table for game runtimes (core/PowerRuntime.js); optional, older readers ignore it
  const power = world.power ? world.power.circuits(save.decor.map((d) => d.id)) : null;
  // furniture baked to primitives by the renderer adapter: fittings(decorIds) → { colors, parts } | null
  const fit = fittings && save.decor.length ? fittings(save.decor.map((d) => d.id)) : null;
  const decorDefs = usedDecorDefs(save, world.decorDefs);
  return { format: BUILDING_FORMAT, version: BUILDING_VERSION, name: nm, ...(ds ? { districts: ds } : {}), front: f, weight: wt, ...(vn != null ? { vines: vn } : {}), world: save, ...(power?.devices.length ? { power } : {}), ...(save.roofs?.length ? { roofs: save.roofs } : {}), ...(Object.keys(decorDefs).length ? { decorDefs } : {}), ...(fit ? { fittings: { ...fit, solids: decorSolids(save, world.decorDefs) } } : {}) };
}

/** File name for a building: "Burgh tenement" → "burgh-tenement.building.json". */
export function buildingFileName(name) {
  const slug = String(name ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'building';
  return `${slug}.building.json`;
}

export { CELL };
