// Pre-export validation: connectivity, tri/draw budget estimate, support, and
// comfort/roof presence. Pure read over a BuildWorld; returns issues (blockers),
// warnings (worth knowing) and the numbers behind them.
import { connectedStructure } from './BuildingFile.js';
import { ROOF_PITCHES } from './roof.js';
import { detectRooms } from './rooms.js';

export const PROP_TRI_BUDGET = 5000;   // per room, matches the top-bar readout

export function validateBuilding(world, { triBudget = PROP_TRI_BUDGET } = {}) {
  const issues = [], warnings = [], s = world.stats();
  const nodes = [...world.cells.keys(), ...world.walls.keys(), ...world.pieces.keys()];
  if (!nodes.length) issues.push('Nothing built: no blocks, walls or pieces');

  // connectivity: one structure, or stray fragments that will export as one file
  const seen = new Set(); let components = 0, largest = 0;
  for (const k of nodes) {
    if (seen.has(k)) continue;
    const comp = connectedStructure(world, k);
    for (const c of comp) seen.add(c);
    components++; largest = Math.max(largest, comp.size);
  }
  if (components > 1) warnings.push(`${components} disconnected structures (${largest} of ${nodes.length} pieces in the largest) — export picks one`);

  // support: anything the integrity graph is about to drop
  let weak = 0;
  for (const [k, c] of world.nodes()) if ((world.support.get(k) ?? -Infinity) < world.mats[c.m].minSupport) weak++;
  if (weak) issues.push(`${weak} unsupported piece${weak === 1 ? '' : 's'} will collapse`);

  // budget: placed prop tris + a draw estimate (material meshes + decor + roof parts)
  const draws = Object.keys(s.byMat).length + s.decor + (world.roofs?.length || 0) * 3;
  if (s.propTris > triBudget) warnings.push(`Prop triangles ${s.propTris.toLocaleString()} over the ${triBudget.toLocaleString()}/room budget`);

  // roofs: pitch must be a snapped movement pitch
  for (const r of world.roofs || []) if (!ROOF_PITCHES.includes(r.pitch)) issues.push(`Roof pitch ${r.pitch}° is not 30/45/60`);
  if (!world.roofs?.length) warnings.push('No smooth roof (stepped blocks or open top)');
  if (!s.comfortItems) warnings.push('No comfort items — nothing to sit/sleep/warm at');

  // decor types a reader without this catalog would skip
  const unknown = [...new Set([...world.decor.values()].map(d => d.type).filter(t => !world.decorDefs[t]))];
  if (unknown.length) issues.push(`Unknown decor types: ${unknown.join(', ')}`);

  const rooms = detectRooms(world);
  return { ok: !issues.length, issues, warnings, rooms,
    stats: { components, nodes: nodes.length, weak, propTris: s.propTris, draws, roofs: world.roofs?.length || 0, comfortItems: s.comfortItems, rooms: rooms.reduce((a, r) => a + r.count, 0) } };
}
