// Room recipes (Dragon Quest Builders style, data only): a furniture combination
// makes a functional room. Evaluated on placement / validation only — never per
// tick, no radius aura. Decor clusters by proximity so two bedrooms count twice.
export const ROOM_RECIPES = [
  { id: 'bedroom', name: 'Bedroom', needs: { bed: 1, light: 1 }, buff: 'sleep here: rested' },
  { id: 'dining', name: 'Dining room', needs: { table: 1, chair: 1 }, buff: 'eat here: fed' },
  { id: 'lounge', name: 'Lounge', needs: { hearth: 1, chair: 1 }, buff: 'warm up here: comfort' },
  { id: 'study', name: 'Study', needs: { bookshelf: 1, chair: 1 }, buff: 'read here: research' },
  { id: 'workshop', name: 'Workshop', needs: { workbench: 1 }, buff: 'craft here' },
];

// Dungeon props and variants count as their base furniture.
const ALIAS = {
  propBed: 'bed', propTableLong: 'table', propChair: 'chair', propStool: 'chair',
  propCandles: 'light', torch: 'light', lantern: 'light', chandelier: 'light',
  candle: 'light', lamp: 'light', walllamp: 'light', floodlight: 'light',
};
export const roomKind = type => ALIAS[type] || type;

/** Detect rooms in a world. Returns [{ id, name, count, buff }] for matched recipes. */
export function detectRooms(world, { clusterDist = 7 } = {}) {
  const items = [...world.decor.values()].map(d => ({ kind: roomKind(d.type), x: d.pos.x, y: d.pos.y, z: d.pos.z }));
  // proximity clusters (chain within clusterDist, same-ish floor)
  const clusters = [];
  for (const it of items) {
    let home = clusters.find(c => c.some(o => Math.hypot(o.x - it.x, o.z - it.z) <= clusterDist && Math.abs(o.y - it.y) < 3));
    if (!home) clusters.push(home = []);
    home.push(it);
  }
  const totals = new Map();
  for (const cluster of clusters) {
    const have = {};
    for (const it of cluster) have[it.kind] = (have[it.kind] || 0) + 1;
    // greedy: strongest recipe first, consume its ingredients, repeat
    for (let again = true; again;) {
      again = false;
      for (const recipe of ROOM_RECIPES) {
        if (Object.entries(recipe.needs).every(([k, n]) => (have[k] || 0) >= n)) {
          for (const [k, n] of Object.entries(recipe.needs)) have[k] -= n;
          totals.set(recipe.id, (totals.get(recipe.id) || 0) + 1);
          again = true;
        }
      }
    }
  }
  return ROOM_RECIPES.filter(r => totals.has(r.id)).map(r => ({ id: r.id, name: r.name, buff: r.buff, count: totals.get(r.id) }));
}

export const roomSummary = rooms => rooms.map(r => `${r.name}${r.count > 1 ? ' ×' + r.count : ''}`).join(' · ');
