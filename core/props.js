// Low-poly GLB props as decor (test slice, 2026-12-24).
//
// Removable by design: this module is the whole feature's data. Nothing in BuildWorld,
// the save format or the catalog depends on it — a prop is an ordinary floor decor def
// with three extra fields (model, tris, pack) that only renderers read. Drop the module
// (or pass { props: false } / ?props=0 in the sandbox) and the props leave the catalog;
// saves that placed them load with those decor skipped, exactly like any unknown type.
//
// Dimensions/tris measured from the source files (asset index, 2026-12-23). fp is the
// footprint in 0.5 m cells (ceil of the model's x/z extent), h its height in metres.
// All twelve are KayKit Dungeon Remastered 1.0, CC0 — https://kaykit.itch.io
const P = (name, file, fp, h, tris, price) => ({
  name, rule: 'floor', fp, h, price, group: 'dungeon',
  model: `assets/props/dungeon/${file}`, tris, pack: 'KayKit Dungeon Remastered 1.0 (CC0)',
});

export const DUNGEON_PROPS = {
  propChest:       P('Dungeon chest',   'kaykit-chest.glb',           [4, 3], 1.3,  728, 60),
  propBarrel:      P('Dungeon barrel',  'kaykit-barrel_small.glb',    [2, 2], 1.02, 207, 15),
  propCrate:       P('Dungeon crate',   'kaykit-box_large.glb',       [3, 3], 1.5,  188, 20),
  propTrunk:       P('Dungeon trunk',   'kaykit-trunk_medium_B.glb',  [2, 2], 0.73, 148, 25),
  propTableLong:   P('Long table',      'kaykit-table_long.glb',      [4, 8], 1.0,  280, 50),
  propChair:       P('Dungeon chair',   'kaykit-chair.glb',           [2, 2], 1.23, 294, 20),
  propShelf:       P('Dungeon shelf',   'kaykit-shelf_large.glb',     [4, 1], 0.45,  76, 30),
  propBed:         P('Dungeon bed',     'kaykit-bed_decorated.glb',   [6, 7], 1.7, 1410, 90),
  propKeg:         P('Dungeon keg',     'kaykit-keg.glb',             [4, 4], 2.05, 807, 35),
  propCoinStack:   P('Coin stack',      'kaykit-coin_stack_large.glb',[3, 4], 1.16,1776, 200),
  propStool:       P('Dungeon stool',   'kaykit-stool.glb',           [2, 2], 0.5,  172, 10),
  propCandles:     P('Triple candles',  'kaykit-candle_triple.glb',   [1, 1], 0.87, 198, 8),
};

/** Decor defs with the prop slice merged in (on) or untouched (off). */
export function withDungeonProps(decor, on = true) {
  return on ? { ...decor, ...DUNGEON_PROPS } : decor;
}

/** Total triangle budget of the slice, for the efficiency benchmark readout. */
export const PROP_TRIS = Object.values(DUNGEON_PROPS).reduce((n, d) => n + d.tris, 0);
