// Floor 1 ruin kit (2026-12-25): low-poly overgrown-temple decor from Michael's dungeon feel
// refs (pale limestone + moss/fern green + teal glow accent), same removable seam as
// core/cave.js / core/props.js — ordinary floor decor defs with model/tris/pack fields only
// renderers read. Drop the module (or ?props=0 in the sandbox) and the kit leaves the catalog;
// saves that placed it load with those decor skipped, like any unknown type.
//
// Free-first check: KayKit dungeon pieces (column/floors/walls/stairs) are dark grey-blue,
// texture-atlas coloured, on a 4 m grid — they fight the pale-limestone/moss palette and the
// vertex-colour seam, so 13 pieces are procedural (tools/gen-ruin-assets.mjs, seeded, vertex
// colours, flat shading, one material per GLB, origin at ground centre, +Z front). The golden
// statue is the one reuse: Kenney Mini Arena statue (CC0), geometry original, texture stripped
// and recoloured gold/limestone by tools/recolor-statue.mjs. Tris below are measured output;
// a test checks them against the files. Floor tiles/pool/dais are `flat` (no occupancy), so
// columns, statue and ferns can stand on them.
const P = (name, file, fp, h, tris, price, extra = {}) => ({
  name, rule: 'floor', fp, h, price, group: 'ruin',
  model: `assets/props/ruin/${file}`, scale: 1, tris,
  pack: 'Procedural (tools/gen-ruin-assets.mjs)', ...extra,
});

export const RUIN_PROPS = {
  ruinFloorGrid:    P('Limestone floor',  'ruin-floor-grid.glb',    [4, 4], 0.11, 42, 25, { flat: true }),
  ruinFloorFlag:    P('Flagstone floor',  'ruin-floor-flag.glb',    [4, 4], 0.11, 28, 25, { flat: true }),
  ruinGrassTile:    P('Grass tile',       'ruin-grass-tile.glb',    [4, 4], 0.4, 96, 15, { flat: true }),
  ruinRubbleWall:   P('Rubble wall',      'ruin-rubble-wall.glb',   [6, 2], 1.33, 228, 70),
  ruinRockCluster:  P('Rock cluster',     'ruin-rock-cluster.glb',  [4, 3], 0.81, 168, 35),
  ruinColumn:       P('Temple column',    'ruin-column.glb',        [2, 2], 3.04, 114, 90),
  ruinColumnBroken: P('Broken column',    'ruin-column-broken.glb', [4, 2], 1.24, 99, 50),
  ruinPedestal:     P('Pedestal',         'ruin-pedestal.glb',      [2, 2], 0.96, 36, 40),
  ruinDais:         P('Circular dais',    'ruin-dais.glb',          [8, 8], 0.44, 222, 160, { flat: true }),
  ruinArch:         P('Ruined arch',      'ruin-arch.glb',          [8, 2], 3.37, 224, 180),
  ruinStairs:       P('Ruined stairs',    'ruin-stairs.glb',        [6, 5], 1.5, 132, 110),
  ruinMushroom:     P('Giant mushroom',   'ruin-mushroom.glb',      [4, 4], 1.95, 279, 45),
  ruinTealPool:     P('Teal pool',        'ruin-teal-pool.glb',     [6, 6], 0.2, 215, 80, { flat: true }),
  ruinGoldenStatue: P('Golden statue',    'ruin-golden-statue.glb', [2, 2], 1.87, 549, 500,
    { scale: 1.4, pack: 'Kenney Mini Arena (CC0), recoloured' }),
};

/** Decor defs with the ruin slice merged in (on) or untouched (off). */
export function withRuinProps(decor, on = true) {
  return on ? { ...decor, ...RUIN_PROPS } : decor;
}

/** Total triangle budget of the slice (one of each), for the efficiency benchmark readout. */
export const RUIN_TRIS = Object.values(RUIN_PROPS).reduce((n, d) => n + d.tris, 0);
