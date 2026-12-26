// Floor 2 arena test composition (assets only, not a dungeon layout): dark temple floor,
// temple-guardian golem centre-north under a sun-crack shaft, battery artifact on a pedestal
// before it, mountains of gold east/west, traps on the approach (spike pit, pressure plate,
// dart walls flanking, boulder + groove), loan items and the bandit miniature south for
// scale. Site west of the ruin courtyard (x -29..-17 m, z 19..33 m), clear of cave/showcase.
import { FLOOR2_PROPS } from '../core/floor2.js';
import { RUIN_PROPS } from '../core/ruin.js';
import { CAVE_PROPS } from '../core/cave.js';

const DEFS = { ...FLOOR2_PROPS, ...RUIN_PROPS, ...CAVE_PROPS };
const LAYER = { grass: 0, dirt: 1, sand: 2, stone: 3, path: 4, moss: 5 };

/** Flatten + paint the arena ground: stone centre, moss edges (darker than Floor 1). */
export function shapeFloor2Terrain(T) {
  for (let id = 0; id < T.h.length; id++) {
    const [x, z] = T.pos(id);
    if (x < -32 || x > -14 || z < 16 || z > 36) continue;
    T.h[id] = 0;
    T.layer[id] = x > -29.5 && x < -16.5 && z > 18.5 && z < 33.5 ? LAYER.stone : LAYER.moss;
  }
  T.version++;
}

/**
 * Build the arena. Centre (-23, 26 m); golem north (-Z), entrance/bandit south (+Z).
 * Returns { x, z, tris, placed } — camera target, scene prop triangles, placed decor types.
 */
export function buildFloor2Arena(w) {
  shapeFloor2Terrain(w.terrain);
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
  // dark temple floor: 3x3 of 4 m tiles
  for (const z0 of [38, 46, 54]) for (const x0 of [-58, -50, -42]) put('floor2DarkFloor', x0, z0);
  // north wall line + golem under a sun shaft, artifact on pedestal before it
  for (const x0 of [-59, -51, -43]) put('floor2DarkWall', x0, 36);
  put('floor2Golem', -50, 41);
  put('floor2SunShaft', -50, 38);
  put('ruinPedestal', -47, 49, 0.1);
  put('floor2Artifact', -47, 49, 1.06);
  put('floor2TorchLit', -51, 53); put('floor2TorchLit', -43, 53);
  // mountains of gold east (large, under second shaft) and west (small)
  put('floor2GoldLarge', -40, 48);
  put('floor2SunShaft', -41, 50);
  put('floor2GoldSmall', -60, 54);
  // traps on the approach: spike pit + pressure plate south, dart walls flanking,
  // boulder resting in its groove north-east
  put('floor2SpikePit', -56, 58);
  put('floor2PressurePlate', -47, 59);
  put('floor2DartWall', -62, 48, 0, 1); put('floor2DartWall', -32, 48, 0, 1);
  put('floor2Groove', -40, 38);
  put('floor2Boulder', -37, 40);
  // loan items + bandit miniature south, scale reference against golem/artifact
  put('floor2RopeCoil', -42, 59);
  put('floor2Grapple', -38, 59);
  put('floor2TorchUnlit', -35, 60);
  put('floor2Bandit', -48, 63);
  // ecosystem edges
  put('ruinMushroom', -60, 40); put('ruinMushroom', -66, 52);
  put('fernCluster', -62, 62); put('fernCluster', -34, 38);
  // trap-card row: scythes flanking the arena, falling block / foot spike / steel tooth /
  // falling pit south, acid bucket on the west edge
  put('floor2Scythe', -60, 44, 0, 1); put('floor2CornerScythe', -34, 44, 0, 1);
  put('floor2FallingBlock', -56, 66);
  put('floor2FootSpike', -47, 66);
  put('floor2SteelTooth', -42, 66);
  put('floor2FallingPit', -62, 64);
  put('floor2AcidBucket', -66, 42, 0, 1);
  w.markers = w.markers.filter(m => m.building !== 'floor2-arena');
  w.markers.push({ kind: 'objective', x: -23, y: 1.06, z: 25, building: 'floor2-arena' });
  w.markers.push({ kind: 'entrance', x: -23, y: 0, z: 33, building: 'floor2-arena' });
  const tris = placed.reduce((n, t) => n + DEFS[t].tris, 0);
  return { x: -23, z: 26, tris, placed };
}
