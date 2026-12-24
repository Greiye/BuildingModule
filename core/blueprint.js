// Blueprints: copy a connected structure (or the whole world) into a plain JSON
// record and stamp it elsewhere — offset + 90° rotation steps. Reuse is the point:
// a stamped room shares catalog geometry/materials, adds no unique meshes, and the
// record is just the existing build-world save subset (extractStructure).
import { CELL, K, EK, keyOf, unKey } from './BuildWorld.js';
import { extractStructure, boundsOf } from './BuildingFile.js';

export const BLUEPRINT_FORMAT = 'building-blueprint';

/** Blueprint record from a structure's node keys (null = whole world). Coordinates
    are normalised so the footprint min corner / lowest cell sit at the origin. */
export function makeBlueprint(world, keys = null, name = 'Blueprint') {
  const save = extractStructure(world, keys);
  if (!save.cells.length && !save.walls.length && !save.pieces.length) return null;
  const b = boundsOf(world, keys);
  let ox = Infinity, oz = Infinity, oy = Infinity;
  for (const [x, y, z] of [...save.cells, ...save.walls]) { ox = Math.min(ox, x); oy = Math.min(oy, y); oz = Math.min(oz, z); }
  if (!Number.isFinite(ox)) { ox = Math.floor(b.x0 / CELL); oz = Math.floor(b.z0 / CELL); }
  if (!Number.isFinite(oy)) oy = Math.floor(b.y0 / CELL);
  const shift = (x, y, z) => [x - ox, y - oy, z - oz];
  const bp = {
    format: BLUEPRINT_FORMAT, version: 1, name,
    size: [Math.max(...save.cells.map(c => c[0]), ox) - ox + 1, Math.max(...save.cells.map(c => c[2]), oz) - oz + 1],
    cells: save.cells.map(([x, y, z, ...rest]) => [...shift(x, y, z), ...rest]),
    walls: save.walls.map(([x, y, z, a, ...rest]) => [...shift(x, y, z), a, ...rest]),
    pieces: (save.pieces || []).map(([id, defId, i, x, y, z, yaw]) => [id, defId, i, x - ox * CELL, y - oy * CELL, z - oz * CELL, yaw]),
    decor: (save.decor || []).map(d => shiftDecor(d, -ox, -oy, -oz)),
    roofs: (save.roofs || []).map(r => ({ ...r, x0: r.x0 - ox * CELL, x1: r.x1 - ox * CELL, z0: r.z0 - oz * CELL, z1: r.z1 - oz * CELL, y: r.y - oy * CELL })),
    markers: (save.markers || []).map(m => ({ ...m, x: m.x - ox * CELL, y: m.y - oy * CELL, z: m.z - oz * CELL })),
    mats: save.mats,
  };
  return bp;
}

function shiftDecor(d, dx, dy, dz) {
  const key = k => { const c = unKey(k); return typeof c === 'string' ? c : keyOf([c[0] + dx, c[1] + dy, c[2] + dz, ...(c.length === 4 ? [c[3]] : [])]); };
  return {
    ...d,
    pos: { x: d.pos.x + dx * CELL, y: d.pos.y + dy * CELL, z: d.pos.z + dz * CELL },
    occ: (d.occ || []).map(key),
    host: d.host?.decor != null ? { decor: d.host.decor } : { cells: (d.host?.cells || []).map(key) },
    bounds: d.bounds ? { minx: d.bounds.minx + dx * CELL, maxx: d.bounds.maxx + dx * CELL, minz: d.bounds.minz + dz * CELL, maxz: d.bounds.maxz + dz * CELL, top: d.bounds.top + dy * CELL } : null,
  };
}

// 90° rotation of a unit cell square / a vertex / a metre point about the origin.
const rotCell = ([x, z], r) => [[x, z], [-z - 1, x], [-x - 1, -z - 1], [z, -x - 1]][r & 3];
const rotVert = ([x, z], r) => [[x, z], [-z, x], [-x, -z], [z, -x]][r & 3];
const rotPt = (x, z, r) => [[x, z], [-z, x], [-x, -z], [z, -x]][r & 3];

function rotEdge([x, y, z, a], r) {
  const p = rotVert([x, z], r), q = rotVert(a === 0 ? [x + 1, z] : [x, z + 1], r);
  return p[1] === q[1] ? [Math.min(p[0], q[0]), y, p[1], 0] : [p[0], y, Math.min(p[1], q[1]), 1];
}
function rotKey(k, r, dx, dy, dz) {
  const c = unKey(k);
  if (typeof c === 'string') return c;
  if (c.length === 4) { const e = rotEdge(c, r); return EK(e[0] + dx, e[1] + dy, e[2] + dz, e[3]); }
  const [x, z] = rotCell([c[0], c[2]], r);
  return K(x + dx, c[1] + dy, z + dz);
}

/** Where a blueprint footprint lands: cell rect for ghost/preview. */
export function blueprintFootprint(bp, dx, dz, rot = 0) {
  const [w, d] = bp.size, corners = [[0, 0], [w, 0], [0, d], [w, d]].map(c => rotVert(c, rot));
  const xs = corners.map(c => c[0] + dx), zs = corners.map(c => c[1] + dz);
  return { x0: Math.min(...xs), z0: Math.min(...zs), x1: Math.max(...xs), z1: Math.max(...zs) };
}

/** Stamp a blueprint into the world at cell offset (dx,dz), dy up, rot 90° steps.
    One undo step. Occupied cells / blocked decor are skipped and counted. */
export function stampBlueprint(world, bp, { dx = 0, dz = 0, dy = 0, rot = 0 } = {}) {
  if (!bp || bp.format !== BLUEPRINT_FORMAT) return null;
  const r = ((rot % 4) + 4) % 4, mats = bp.mats || Object.keys(world.mats);
  const out = { cells: 0, walls: 0, pieces: 0, decor: 0, roofs: 0, skipped: 0 };
  world._begin('blueprint');
  for (const [x, y, z, i, p, sh] of bp.cells || []) {
    const [rx, rz] = rotCell([x, z], r), k = K(rx + dx, y + dy, rz + dz);
    if (world.has(k) || world.occ.has(k) || !world.mats[mats[i]]) { out.skipped++; continue; }
    world._set(k, sh ? { m: mats[i], p: p || null, s: sh } : { m: mats[i], p: p || null }); out.cells++;
  }
  for (const [x, y, z, a, i, p0, p1] of bp.walls || []) {
    const e = rotEdge([x, y, z, a], r), k = EK(e[0] + dx, e[1] + dy, e[2] + dz, e[3]);
    if (world.has(k) || !world.mats[mats[i]]) { out.skipped++; continue; }
    // paint sides swap when the segment direction flips under rotation
    const flip = r === 1 || r === 2;
    world._set(k, { m: mats[i], p0: (flip ? p1 : p0) || null, p1: (flip ? p0 : p1) || null }); out.walls++;
  }
  for (const [, defId, i, x, y, z, yaw] of bp.pieces || []) {
    if (!world.pieceDefs[defId] || !world.mats[mats[i]]) { out.skipped++; continue; }
    const [px, pz] = rotPt(x, z, r);
    const pv = world.evaluatePiece(defId, mats[i], { x: px + dx * CELL, y: y + dy * CELL, z: pz + dz * CELL }, yaw + r * Math.PI / 2);
    if (!pv.valid) { out.skipped++; continue; }
    world._set('p' + world.nextPiece++, { defId, m: mats[i], pos: pv.pos, yaw: pv.yaw }); out.pieces++;
  }
  const idMap = new Map();
  for (const d of bp.decor || []) {
    if (!world.decorDefs[d.type]) { out.skipped++; continue; }
    const occ = (d.occ || []).map(k => rotKey(k, r, dx, dy, dz));
    if (occ.some(k => world.cells.has(k) || world.occ.has(k))) { out.skipped++; continue; }
    const [px, pz] = rotPt(d.pos.x, d.pos.z, r);
    let bounds = null;
    if (d.bounds) {
      const cs = [[d.bounds.minx, d.bounds.minz], [d.bounds.maxx, d.bounds.minz], [d.bounds.minx, d.bounds.maxz], [d.bounds.maxx, d.bounds.maxz]].map(([x, z]) => rotPt(x, z, r));
      bounds = { minx: Math.min(...cs.map(c => c[0])) + dx * CELL, maxx: Math.max(...cs.map(c => c[0])) + dx * CELL,
        minz: Math.min(...cs.map(c => c[1])) + dz * CELL, maxz: Math.max(...cs.map(c => c[1])) + dz * CELL, top: d.bounds.top + dy * CELL };
    }
    const host = d.host?.decor != null
      ? (idMap.has(d.host.decor) ? { decor: idMap.get(d.host.decor) } : null)
      : { cells: (d.host?.cells || []).map(k => rotKey(k, r, dx, dy, dz)) };
    if (!host || (host.cells && host.cells.some(k => !world.has(k)))) { out.skipped++; continue; }
    const nd = { id: world.nextDecor++, type: d.type, r: ((d.r || 0) + r) % 4,
      pos: { x: px + dx * CELL, y: d.pos.y + dy * CELL, z: pz + dz * CELL },
      yaw: (d.yaw || 0) + r * Math.PI / 2, occ, host, bounds };
    world._addDecor(nd); world.rec.decor.push({ op: 'add', d: nd }); idMap.set(d.id, nd.id); out.decor++;
  }
  if (bp.roofs?.length) {
    const roofs = bp.roofs.map(roof => {
      const cs = [[roof.x0, roof.z0], [roof.x1, roof.z0], [roof.x0, roof.z1], [roof.x1, roof.z1]].map(([x, z]) => rotPt(x, z, r));
      return { ...roof, x0: Math.min(...cs.map(c => c[0])) + dx * CELL, x1: Math.max(...cs.map(c => c[0])) + dx * CELL,
        z0: Math.min(...cs.map(c => c[1])) + dz * CELL, z1: Math.max(...cs.map(c => c[1])) + dz * CELL, y: roof.y + dy * CELL };
    });
    world.rec.roofs = [world.roofs.map(x => ({ ...x })), [...world.roofs, ...roofs]];
    world.roofs = [...world.roofs, ...roofs]; out.roofs = roofs.length;
  }
  for (const m of bp.markers || []) {
    const [mx, mz] = rotPt(m.x, m.z, r);
    world.markers.push({ ...m, x: mx + dx * CELL, y: m.y + dy * CELL, z: mz + dz * CELL });
  }
  world._settle();
  world._commit();
  return out;
}
