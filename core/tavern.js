// Tavern kit (2026-12-25): Chapter 1 tavern decor from Michael's reference — multi-level
// warm wood tavern, dragon-head fireplace centrepiece, central cauldron, curved bar +
// barrel shelf, round/long tables, benches/stools, barrels, balcony railing, stairs,
// stone centre floor + wood plank floor, notice board, lanterns, tabletop dressing.
// Same removable seam as core/floor2.js: ordinary floor decor defs with model/tris/pack
// fields only renderers read; ?props=0 or dropping the module removes the slice, saves
// load with those decor skipped. Feel reference only — no artwork copied.
//
// Free-first check: KayKit dungeon pieces already in repo (barrel/table/stool/chair/shelf)
// are texture-atlas coloured at 0.5 scale (stool 0.25 m); alley-cafe kit pieces are
// cafe-styled palette-PBR. Both fight the vertex-colour seam and tavern scale, so all 18
// pieces are procedural (tools/gen-tavern-assets.mjs, seeded, vertex colours, flat shading,
// one material per GLB, origin at ground centre, +Z front). Dragon head (498 tris) is a
// stylised silhouette piece — horns/snout/glowing eyes/mouth fire — not a sculpt.
// Floor tiles + tabletop set are `flat` (no occupancy) so furniture can stand on/in them.
const P = (name, file, fp, h, tris, price, extra = {}) => ({
  name, rule: 'floor', fp, h, price, group: 'tavern',
  model: `assets/props/tavern/${file}`, scale: 1, tris,
  pack: 'Procedural (tools/gen-tavern-assets.mjs)', ...extra,
});

export const TAVERN_PROPS = {
  tavernRoundTable:  P('Round table',      'tavern-round-table.glb',  [3, 3], 0.92, 216, 40),
  tavernLongTable:   P('Long table',       'tavern-long-table.glb',   [5, 2], 0.93, 282, 55),
  tavernBench:       P('Bench',            'tavern-bench.glb',        [4, 1], 0.51, 48, 25),
  tavernStool:       P('Stool',            'tavern-stool.glb',        [1, 1], 0.53, 72, 12),
  tavernBarCounter:  P('Curved bar counter','tavern-bar-counter.glb', [9, 4], 1.42, 297, 220),
  tavernBarrelShelf: P('Barrel shelf',     'tavern-barrel-shelf.glb', [6, 2], 2.21, 678, 180),
  tavernBarrel:      P('Barrel',           'tavern-barrel.glb',       [2, 2], 0.87, 150, 30),
  tavernBarrelStack: P('Barrel stack',     'tavern-barrel-stack.glb', [4, 3], 1.67, 600, 90),
  tavernCauldron:    P('Cauldron',         'tavern-cauldron.glb',     [3, 3], 1.53, 333, 140, { glow: '#ffb35c' }),
  tavernFireplace:   P('Fireplace',        'tavern-fireplace.glb',    [5, 3], 2.79, 285, 260, { glow: '#ff9d3c' }),
  tavernDragonHead:  P('Dragon-head fireplace','tavern-dragon-head.glb',[6, 5], 3.43, 498, 600, { glow: '#ffb35c' }),
  tavernRailing:     P('Balcony railing',  'tavern-railing.glb',      [6, 1], 1.26, 204, 70),
  tavernStairs:      P('Tavern stairs',    'tavern-stairs.glb',       [4, 6], 2.68, 204, 160),
  tavernNoticeBoard: P('Notice board',     'tavern-notice-board.glb', [4, 1], 2.09, 144, 45),
  tavernLantern:     P('Lantern post',     'tavern-lantern.glb',      [2, 2], 2.24, 96, 35, { glow: '#ffc978' }),
  tavernTabletopSet: P('Mugs + plates',    'tavern-tabletop-set.glb', [2, 2], 0.35, 171, 10, { flat: true }),
  tavernPlankFloor:  P('Wood plank floor', 'tavern-plank-floor.glb',  [8, 8], 0.1, 96, 30, { flat: true }),
  tavernStoneFloor:  P('Stone tile floor', 'tavern-stone-floor.glb',  [8, 8], 0.1, 192, 35, { flat: true }),
};

/** Decor defs with the tavern slice merged in (on) or untouched (off). */
export function withTavernProps(decor, on = true) {
  return on ? { ...decor, ...TAVERN_PROPS } : decor;
}

/** Total triangle budget of the slice (one of each), for the efficiency benchmark readout. */
export const TAVERN_TRIS = Object.values(TAVERN_PROPS).reduce((n, d) => n + d.tris, 0);
