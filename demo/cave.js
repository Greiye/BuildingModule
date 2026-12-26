// Jungle cave entrance, composed only from module systems: terrain heightfield + paint layers
// (dirt mounds, flat path, moss, hill burying the facade sides), cave GLB decor (core/cave.js),
// and an entrance gameplay marker. Composition follows Michael's reference photo: wide dark
// arched mouth centre, foliage curtain over the top, dirt mounds flanking a flat dirt path.
// Default site is clear of the seed cottage (x 0..6 m) and showcase (x 21..27 m).
import { CAVE_PROPS } from '../core/cave.js';

const LAYER = { grass: 0, dirt: 1, sand: 2, stone: 3, path: 4, moss: 5 };

/** Sculpt + paint the ground around a cave mouth centred at (cx, fz = facade front line). */
export function shapeCaveTerrain(T, cx, fz) {
  const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
  for (let id = 0; id < T.h.length; id++) {
    const [x, z] = T.pos(id), dx = x - cx, dz = z - fz;
    if (Math.abs(dx) > 14 || dz < -16 || dz > 16) continue;
    // flat pad at the mouth and along the path; hill rising behind/beside the facade so the
    // rock reads as a hillside, never filling the tunnel bore (|dx| < 2.6 behind the front).
    let h = 0;
    const side = Math.max(0, Math.abs(dx) - 3.2), back = Math.max(0, -dz);
    if (dz < 1) h = Math.min(6.5, back * 0.5 + side * side * 0.09) * (Math.abs(dx) < 2.6 && dz > -10 ? 0 : 1);
    else h = Math.min(2.2, side * side * 0.06) * Math.max(0, 1 - dz / 14);
    // the two dirt mounds flanking the path at the mouth
    for (const s of [-1, 1]) {
      const d = Math.hypot(dx - s * 3.7, (dz - 1.7) * 1.25);
      h += 1.15 * Math.exp(-(d * d) / 3.2);
    }
    if (Math.abs(dx) < 1.9 && dz > -1) h = Math.min(h, 0.04);       // path stays flat
    T.h[id] = h + (h > 0.3 ? hash(Math.round(x * 2), Math.round(z * 2)) * 0.14 : 0);
    T.layer[id] = Math.abs(dx) < 1.9 && dz > -1 ? LAYER.dirt   // reference path is bare brown dirt, not pale gravel
      : h > 0.35 && dz > -0.5 && Math.abs(dx) < 6 ? LAYER.dirt     // mounds are bare dirt
      : LAYER.moss;
  }
  T.version++;
}

/**
 * Build the entrance. (ox, oz) = facade footprint min cell; the mouth faces +Z.
 * Returns { x, z, tris, placed } — camera target, scene prop triangles, placed decor types.
 */
export function buildCaveEntrance(w, ox = -42, oz = -26) {
  const cx = (ox + 19 / 2) * 0.5, fz = (oz + 5) * 0.5;   // mouth centre x, facade front z
  shapeCaveTerrain(w.terrain, cx, fz);
  const placed = [];
  const put = (type, x0, z0, y = 0, rot = 0) => {
    const fp = rot & 1 ? [CAVE_PROPS[type].fp[1], CAVE_PROPS[type].fp[0]] : CAVE_PROPS[type].fp;
    const pv = w.decorPreview(type, {
      ground: true, cell: [x0, Math.floor(y / 0.5), z0], normal: [0, 1, 0],
      point: { x: (x0 + fp[0] / 2) * 0.5, y, z: (z0 + fp[1] / 2) * 0.5 },
    }, rot);
    const d = pv.valid ? w.placeDecor(pv) : null;
    if (d) placed.push(type);
    return d;
  };
  put('caveTunnel', ox + 5, oz - 14);          // bore behind the facade, footprints abut
  put('caveFacade', ox, oz);
  put('caveVines', ox + 1, oz + 5);            // foliage curtain across the front top
  // ground decor sits on the sculpted terrain height at its centre, not y=0
  const ground = (type, x0, z0, rot = 0) => {
    const fp = rot & 1 ? [CAVE_PROPS[type].fp[1], CAVE_PROPS[type].fp[0]] : CAVE_PROPS[type].fp;
    return put(type, x0, z0, Math.max(0, w.terrain.heightAt((x0 + fp[0] / 2) * 0.5, (z0 + fp[1] / 2) * 0.5) - 0.08), rot);
  };
  // ferns along the rim (sitting in the facade's top occupancy-free layer) and at the base
  for (const fx of [ox, ox + 5, ox + 10, ox + 15]) put('fernCluster', fx, oz + 1, 5.25);
  ground('fernCluster', ox - 5, oz + 2); ground('fernCluster', ox + 19, oz + 2);
  ground('fernCluster', ox - 7, oz + 7); ground('fernCluster', ox + 21, oz + 7);
  ground('fernCluster', ox - 4, oz + 11); ground('fernCluster', ox + 20, oz + 11);
  // moss boulders at the mouth corners and along the path
  ground('mossBoulder', ox - 3, oz + 6); ground('mossBoulder', ox + 19, oz + 6, 1);
  ground('mossBoulder', ox - 8, oz + 12, 1); ground('mossBoulder', ox + 24, oz + 12);
  w.markers = w.markers.filter(m => m.building !== 'cave-entrance');
  w.markers.push({ kind: 'entrance', x: cx, y: 0, z: fz + 0.5, building: 'cave-entrance' });
  const tris = placed.reduce((n, t) => n + CAVE_PROPS[t].tris, 0);
  return { x: cx, z: fz + 3, tris, placed };
}
