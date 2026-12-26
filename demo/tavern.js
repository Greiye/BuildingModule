// Tavern test composition (assets only, not a layout build): Chapter 1 tavern dressing —
// curved bar + barrel shelf north with bandit miniature behind it (scale/VN staging),
// dragon-head fireplace east, cauldron centre, round/long tables with benches/stools,
// barrels, balcony railing + stairs south-west, notice board, lanterns, stone centre
// floor + plank edges. Site east (x 16..28 m, z 37..49 m), clear of cave/ruin/floor2.
import { TAVERN_PROPS } from '../core/tavern.js';
import { FLOOR2_PROPS } from '../core/floor2.js';

const DEFS = { ...TAVERN_PROPS, ...FLOOR2_PROPS };
const LAYER = { grass: 0, dirt: 1, sand: 2, stone: 3, path: 4, moss: 5 };

/** Flatten + paint the tavern ground: dirt under the floor tiles, grass beyond. */
export function shapeTavernTerrain(T) {
  for (let id = 0; id < T.h.length; id++) {
    const [x, z] = T.pos(id);
    if (x < 14 || x > 30 || z < 35 || z > 51) continue;
    T.h[id] = 0;
    T.layer[id] = x > 15.5 && x < 28.5 && z > 36.5 && z < 49.5 ? LAYER.dirt : LAYER.grass;
  }
  T.version++;
}

/**
 * Build the tavern composition. Centre (22, 43 m); bar north (-Z), entrance south (+Z).
 * Returns { x, z, tris, placed } — camera target, scene prop triangles, placed types.
 */
export function buildTavern(w) {
  shapeTavernTerrain(w.terrain);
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
  // floor: 3x3 tiles (12x12 m), stone centre row, plank edges
  for (const z0 of [74, 82, 90]) for (const x0 of [32, 40, 48])
    put(z0 === 82 ? 'tavernStoneFloor' : 'tavernPlankFloor', x0, z0);
  // bar north: shelf back, bandit behind counter, curved counter front, stools
  put('tavernBarrelShelf', 43, 74);
  put('floor2Bandit', 45, 76);
  put('tavernBarCounter', 42, 78);
  put('tavernTabletopSet', 44, 79, 1.13);
  for (const x0 of [41, 44, 47, 50]) put('tavernStool', x0, 82);
  // dragon-head fireplace east, head mounted above the mantel, facing west into the room
  put('tavernFireplace', 53, 79, 0, 0);
  put('tavernDragonHead', 52, 74, 1.15, 0);
  // cauldron centre
  put('tavernCauldron', 45, 86);
  // tables west + south-east, benches, tabletop dressing
  put('tavernRoundTable', 35, 84);
  put('tavernStool', 34, 85); put('tavernStool', 38, 85);
  put('tavernLongTable', 38, 92);
  put('tavernBench', 38, 91); put('tavernBench', 38, 94);
  put('tavernTabletopSet', 39, 92, 0.79);
  put('tavernRoundTable', 49, 92);
  put('tavernStool', 48, 93); put('tavernStool', 52, 93);
  // barrels west + south-east, notice board north-east, lanterns
  put('tavernBarrelStack', 33, 75);
  put('tavernBarrel', 33, 80);
  put('tavernBarrel', 54, 94);
  put('tavernNoticeBoard', 32, 86, 0, 1);
  put('tavernLantern', 38, 88);
  put('tavernLantern', 52, 89);
  // balcony edge south at mezzanine height + stairs up the west side
  put('tavernStairs', 32, 90);
  put('tavernRailing', 38, 97, 1.5);
  put('tavernRailing', 46, 97, 1.5);
  w.markers = w.markers.filter(m => m.building !== 'tavern');
  w.markers.push({ kind: 'objective', x: 23.25, y: 1.6, z: 38.5, building: 'tavern' });
  w.markers.push({ kind: 'entrance', x: 22, y: 0, z: 49, building: 'tavern' });
  const tris = placed.reduce((n, t) => n + DEFS[t].tris, 0);
  return { x: 22, z: 43, tris, placed };
}
