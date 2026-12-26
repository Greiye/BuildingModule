// Monster lineup test composition (assets only, not a dungeon layout): Chapter 1 roster
// on Floor 2 dressing — procedural temple-guardian golem boss north under a sun shaft,
// stone statue sentinel + brute flanking it, one dormant sentinel on a ruin pedestal
// (reads as decor statue), sporecap husk + evolved, screecher bat perched and at flying
// height, bandit miniature south for scale, gold / spike pit / torches dressing. Decor
// shows static poses; Quaternius rigs/clips preserved in GLBs for Godot. Site south of the Floor 2 arena
// (x -32..-14 m, z 36..52 m), clear of cave/ruin/showcase.
import { MONSTER_PROPS } from '../core/monsters.js';
import { FLOOR2_PROPS } from '../core/floor2.js';
import { RUIN_PROPS } from '../core/ruin.js';
import { CAVE_PROPS } from '../core/cave.js';

const DEFS = { ...MONSTER_PROPS, ...FLOOR2_PROPS, ...RUIN_PROPS, ...CAVE_PROPS };
const LAYER = { grass: 0, dirt: 1, sand: 2, stone: 3, path: 4, moss: 5 };

/** Flatten + paint the lineup ground: stone centre, moss edges (Floor 2 darkness). */
export function shapeMonsterTerrain(T) {
  for (let id = 0; id < T.h.length; id++) {
    const [x, z] = T.pos(id);
    if (x < -34 || x > -12 || z < 34 || z > 54) continue;
    T.h[id] = 0;
    T.layer[id] = x > -30.5 && x < -15.5 && z > 37.5 && z < 50.5 ? LAYER.stone : LAYER.moss;
  }
  T.version++;
}

/**
 * Build the lineup. Centre (-23, 44 m); golem north (-Z), bandit/entrance south (+Z).
 * Returns { x, z, tris, placed } — camera target, scene prop triangles, placed types.
 */
export function buildMonsterLineup(w) {
  shapeMonsterTerrain(w.terrain);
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
  for (const z0 of [76, 84, 92]) for (const x0 of [-58, -50, -42]) put('floor2DarkFloor', x0, z0);
  // boss north under sun shaft, statue sentinel + brute flanking, screecher at flying height
  put('floor2Golem', -50, 78);
  put('floor2SunShaft', -50, 76);
  put('monsterSentinel', -56, 79);
  put('monsterSentinelBrute', -40, 79);
  put('monsterScreecher', -44, 85, 2.4);
  // dormant sentinel on pedestal (decor-statue read) + ground row, gold at the edges
  put('ruinPedestal', -56, 88);
  put('monsterSentinel', -56, 88, 1.0); // pedestal top 0.96 m, snapped to cell layer
  put('monsterSporecap', -50, 89);
  put('monsterScreecher', -45, 89);
  put('monsterSporecapEvolved', -39, 89);
  put('floor2GoldLarge', -66, 92);
  put('floor2GoldSmall', -34, 93);
  // approach dressing + bandit scale reference south
  put('floor2SpikePit', -58, 96);
  put('floor2TorchLit', -52, 95); put('floor2TorchLit', -42, 95);
  put('floor2Bandit', -48, 97);
  put('ruinMushroom', -65, 82);
  put('fernCluster', -32, 84);
  w.markers = w.markers.filter(m => m.building !== 'monster-lineup');
  w.markers.push({ kind: 'objective', x: -23, y: 1.6, z: 40, building: 'monster-lineup' });
  w.markers.push({ kind: 'entrance', x: -23, y: 0, z: 50, building: 'monster-lineup' });
  const tris = placed.reduce((n, t) => n + DEFS[t].tris, 0);
  return { x: -23, z: 44, tris, placed };
}
