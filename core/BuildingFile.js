/* Building files: export a structure from a BuildWorld for use in a game's level generator.

   Format (JSON, what Iron Sparrow's grid wards load from src/world/buildings/*.building.json):
     {
       "format": "iron-sparrow-building", "version": 1,
       "name": "Burgh tenement",
       "districts": ["residential", "market"],   // where it may stand (omit: anywhere)
       "front": "-z",                            // the side with the door, faces the street ("-z" "+z" "-x" "+x")
       "weight": 1,                              // relative pick chance in its pool
       "vines": 1,                               // how overgrown (0 none, 1 normal, 2 heavy; omit: 1), see core/Vines.js
       "world": { ...BuildWorld.serialize({ terrain: false }) }   // format "build-world", version 3
     }
   The game centres the footprint, puts the lowest point at ground level and turns the front to face
   the street, so the structure can sit anywhere in the sandbox. */
import { CELL } from './catalog.js';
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
  full.markers = b ? (full.markers || []).filter((m) => inside(b, m, 1)) : [];
  // wiring: cable in kept blocks / walls, surface wire on kept hosts or on the ground near the building
  if (full.wired) full.wired = full.wired.filter((it) => keep.has(keyOf(it)));
  if (full.wires) full.wires = full.wires.filter(([x, y, z, h]) => (h === 0 ? !!b && inside(b, { x: (x + 0.5) * CELL, y: y * CELL, z: (z + 0.5) * CELL }, 1) : keep.has(keyOf(h))));
  if (full.wires && !full.wires.length && !full.wired?.length) { delete full.wires; delete full.wired; }
  return full;
}

/** Door side from an entrance marker in the save, else null. */
export function guessFront(save) {
  const e = (save.markers || []).find((m) => m.kind === 'entrance' && SIDE_FRONT[m.side]);
  return e ? SIDE_FRONT[e.side] : null;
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

/** Build the building file. Throws when there is nothing to export or an option is out of range. */
export function toBuildingFile(world, { name, districts = null, front = null, weight = 1, vines = null, keys = null } = {}) {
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
  return { format: BUILDING_FORMAT, version: BUILDING_VERSION, name: nm, ...(ds ? { districts: ds } : {}), front: f, weight: wt, ...(vn != null ? { vines: vn } : {}), world: save, ...(power?.devices.length ? { power } : {}) };
}

/** File name for a building: "Burgh tenement" → "burgh-tenement.building.json". */
export function buildingFileName(name) {
  const slug = String(name ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'building';
  return `${slug}.building.json`;
}

export { CELL };
