// Low-poly GLB props as decor (test slice, 2026-12-24).
//
// Removable by design: this module is the whole feature's data. Nothing in BuildWorld,
// the save format or the catalog depends on it — a prop is an ordinary floor decor def
// with three extra fields (model, tris, pack) that only renderers read. Drop the module
// (or pass { props: false } / ?props=0 in the sandbox) and the props leave the catalog;
// saves that placed them load with those decor skipped, exactly like any unknown type.
//
// Dimensions/tris measured from the source files (asset index, 2026-12-23). KayKit props
// are authored for 4 m dungeon walls — roughly 2x this module's furniture — so every prop
// renders at scale 0.5 and fp/h below are the scaled footprint (0.5 m cells) and height.
// All twelve are KayKit Dungeon Remastered 1.0, CC0 — https://kaykit.itch.io
const P = (name, file, fp, h, tris, price, comfort = 0, use = 'sit') => ({
  name, rule: 'floor', fp, h, price, group: 'dungeon', ...(comfort ? { comfort, use } : {}),
  model: `assets/props/dungeon/${file}`, scale: 0.5, tris, atlas: 'assets/props/dungeon/atlas.png',
  pack: 'KayKit Dungeon Remastered 1.0 (CC0)',
});

export const DUNGEON_PROPS = {
  propChest:       P('Dungeon chest',   'kaykit-chest.glb',           [2, 2], 0.65,  728, 60),
  propBarrel:      P('Dungeon barrel',  'kaykit-barrel_small.glb',    [1, 1], 0.51, 207, 15),
  propCrate:       P('Dungeon crate',   'kaykit-box_large.glb',       [2, 2], 0.75,  188, 20),
  propTrunk:       P('Dungeon trunk',   'kaykit-trunk_medium_B.glb',  [1, 1], 0.36, 148, 25),
  propTableLong:   P('Long table',      'kaykit-table_long.glb',      [2, 4], 0.5,  280, 50, 1, 'eat'),
  propChair:       P('Dungeon chair',   'kaykit-chair.glb',           [1, 1], 0.61, 294, 20, 1, 'sit'),
  propShelf:       P('Dungeon shelf',   'kaykit-shelf_large.glb',     [2, 1], 0.23,  76, 30),
  propBed:         P('Dungeon bed',     'kaykit-bed_decorated.glb',   [3, 4], 0.85, 1410, 90, 3, 'sleep'),
  propKeg:         P('Dungeon keg',     'kaykit-keg.glb',             [2, 2], 1.03, 807, 35),
  propCoinStack:   P('Coin stack',      'kaykit-coin_stack_large.glb',[2, 2], 0.58,1776, 200),
  propStool:       P('Dungeon stool',   'kaykit-stool.glb',           [1, 1], 0.25,  172, 10, 1, 'sit'),
  propCandles:     P('Triple candles',  'kaykit-candle_triple.glb',   [1, 1], 0.44, 198, 8, 1, 'warm'),
};

/** Decor defs with the prop slice merged in (on) or untouched (off). */
export function withDungeonProps(decor, on = true) {
  return on ? { ...decor, ...DUNGEON_PROPS } : decor;
}

/** Total triangle budget of the slice, for the efficiency benchmark readout. */
export const PROP_TRIS = Object.values(DUNGEON_PROPS).reduce((n, d) => n + d.tris, 0);
