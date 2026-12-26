// Floor 1 test composition (assets only, not a dungeon layout): statue courtyard from Michael's
// feel refs — limestone/flagstone path with grass edges, circular dais + golden statue centre,
// ruined arch + stairs beyond, columns flanking, mushrooms + teal pool accent, ferns.
// Composed only from module systems: terrain paint, ruin decor (core/ruin.js), cave ferns
// (core/cave.js), gameplay markers. Site is south of the seed cottage, clear of cave/showcase.
import { RUIN_PROPS } from '../core/ruin.js';
import { CAVE_PROPS } from '../core/cave.js';

const DEFS = { ...RUIN_PROPS, ...CAVE_PROPS };
const LAYER = { grass: 0, dirt: 1, sand: 2, stone: 3, path: 4, moss: 5 };

/** Flatten + paint the courtyard ground: moss centre, grass edges. */
export function shapeRuinTerrain(T) {
  for (let id = 0; id < T.h.length; id++) {
    const [x, z] = T.pos(id);
    if (Math.abs(x) > 13 || z < 16 || z > 37) continue;
    T.h[id] = 0;
    T.layer[id] = Math.abs(x) < 6.5 && z > 19 && z < 34 ? LAYER.moss : LAYER.grass;
  }
  T.version++;
}

/**
 * Build the courtyard. Centre (0, 26 m); path runs south (+Z), arch north (-Z).
 * Returns { x, z, tris, placed } — camera target, scene prop triangles, placed decor types.
 */
export function buildRuinCourtyard(w) {
  shapeRuinTerrain(w.terrain);
  const placed = [];
  const put = (type, x0, z0, y = 0, rot = 0) => {
    const fp = rot & 1 ? [DEFS[type].fp[1], DEFS[type].fp[0]] : DEFS[type].fp;
    const pv = w.decorPreview(type, {
      ground: true, cell: [x0, Math.floor(y / 0.5), z0], normal: [0, 1, 0],
      point: { x: (x0 + fp[0] / 2) * 0.5, y, z: (z0 + fp[1] / 2) * 0.5 },
    }, rot);
    const d = pv.valid ? w.placeDecor(pv) : null;
    if (d) placed.push(type);
    return d;
  };
  // statue courtyard core
  put('ruinDais', -4, 48);
  put('ruinGoldenStatue', -1, 51, 0.44);
  put('ruinArch', -4, 40);
  put('ruinStairs', -3, 42);
  // path south: limestone/flagstone alternating, grass tiles flanking
  const rows = [56, 60, 64];
  rows.forEach((z0, i) => {
    put(i % 2 ? 'ruinFloorFlag' : 'ruinFloorGrid', -4, z0);
    put(i % 2 ? 'ruinFloorGrid' : 'ruinFloorFlag', 0, z0);
  });
  for (const z0 of [56, 64]) for (const x0 of [-12, -8, 4, 8]) put('ruinGrassTile', x0, z0);
  // columns: intact pair at the dais, broken pair down the path
  put('ruinColumn', -11, 50); put('ruinColumn', 9, 50);
  put('ruinColumnBroken', -11, 60); put('ruinColumnBroken', 7, 58, 0, 1);
  put('ruinPedestal', -8, 64, 0.1); put('ruinPedestal', 6, 64, 0.1);
  // ecosystem accent: teal pool east, giant mushrooms both sides
  put('ruinTealPool', 5, 49); // east of dais, inside default camera frame (was x=7 m, off-frame portrait)
  put('ruinMushroom', 12, 41); put('ruinMushroom', -16, 43);
  // broken edges: rubble walls, rock clusters, ferns
  put('ruinRubbleWall', -19, 47, 0, 1); put('ruinRubbleWall', 17, 50, 0, 1);
  put('ruinRockCluster', -15, 56); put('ruinRockCluster', 13, 58); put('ruinRockCluster', -14, 38);
  put('fernCluster', -16, 50); put('fernCluster', 11, 62);
  put('fernCluster', -9, 44); put('fernCluster', 6, 44);
  w.markers = w.markers.filter(m => m.building !== 'ruin-courtyard');
  w.markers.push({ kind: 'objective', x: 0, y: 0.44, z: 26, building: 'ruin-courtyard' });
  w.markers.push({ kind: 'entrance', x: 0, y: 0, z: 34, building: 'ruin-courtyard' });
  const tris = placed.reduce((n, t) => n + DEFS[t].tris, 0);
  return { x: 0, z: 27, tris, placed };
}
