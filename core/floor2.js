// Floor 2 / boss kit (2026-12-25): darker temple decor from Michael's Chapter 1 decisions —
// temple-guardian magical golem, hip-sized magical-battery artifact (objective, replaces the
// golden statue), mountains of gold, traps (spike pit, dart wall, pressure plate, boulder +
// groove), loan items (torch lit/unlit, rope coil, grapple), dark floor/wall variants,
// sun-crack light shaft, bandit tavern-boss miniature. Same removable seam as core/ruin.js:
// ordinary floor decor defs with model/tris/pack fields only renderers read; ?props=0 or
// dropping the module removes the slice, saves load with those decor skipped.
//
// Free-first check: KayKit coin_stack_large is 1,776 tris and its torch/spike pieces are
// texture-atlas coloured on a 4 m grid — both fight the vertex-colour seam and tri budgets,
// so all 24 pieces are procedural (tools/gen-floor2-assets.mjs, seeded, vertex colours, flat
// shading, one material per GLB, origin at ground centre, +Z front). The golem at 1,128 tris
// is the one deliberate over-budget piece: it is the Chapter 1 final boss, placed once.
// Bandit is a stylised placeholder miniature (red cape, hand crossbow, grey skin, pointed
// ears) for silhouette/scale reference — final character belongs to the character pipeline.
// Traps align to Michael's nine-types card ref (poison dart, scythe, spike pit, foot spike,
// corner scythe, falling block, acid bucket, falling pit, steel tooth), each with a visible
// tripwire/plate trigger; rolling boulder + groove kept from the first pass.
// Dark floor/groove/plate/sun-shaft are `flat` (no occupancy) so pieces can stand in them.
const P = (name, file, fp, h, tris, price, extra = {}) => ({
  name, rule: 'floor', fp, h, price, group: 'floor2',
  model: `assets/props/floor2/${file}`, scale: 1, tris,
  pack: 'Procedural (tools/gen-floor2-assets.mjs)', ...extra,
});

export const FLOOR2_PROPS = {
  floor2Artifact:     P('Battery artifact', 'floor2-artifact.glb',       [2, 2], 0.58, 252, 500, { glow: '#25cdb4' }),
  floor2Golem:        P('Temple guardian',  'floor2-golem.glb',          [7, 3], 3.29, 1128, 900, { glow: '#19b8a6' }),
  floor2GoldSmall:    P('Gold pile',        'floor2-gold-small.glb',     [4, 4], 0.58, 204, 300),
  floor2GoldLarge:    P('Mountain of gold', 'floor2-gold-large.glb',     [8, 8], 1.37, 346, 1200),
  floor2SpikePit:     P('Spike pit',        'floor2-spike-pit.glb',      [4, 4], 0.76, 156, 120),
  floor2DartWall:     P('Poison dart wall', 'floor2-dart-wall.glb',      [4, 3], 1.99, 366, 160),
  floor2PressurePlate:P('Pressure plate',   'floor2-pressure-plate.glb', [2, 2], 0.22, 156, 60, { flat: true }),
  floor2Boulder:      P('Rolling boulder',  'floor2-boulder.glb',        [3, 3], 1.55, 64, 90),
  floor2Groove:       P('Boulder groove',   'floor2-groove.glb',         [4, 8], 0.17, 120, 40, { flat: true }),
  floor2TorchLit:     P('Torch (lit)',      'floor2-torch-lit.glb',      [1, 1], 1.32, 115, 15, { glow: '#ffb35c' }),
  floor2TorchUnlit:   P('Torch (unlit)',    'floor2-torch-unlit.glb',    [1, 1], 0.92, 85, 10),
  floor2RopeCoil:     P('Rope coil',        'floor2-rope-coil.glb',      [3, 2], 0.32, 174, 25),
  floor2Grapple:      P('Grapple + rope',   'floor2-grapple.glb',        [3, 2], 0.79, 297, 45),
  floor2DarkFloor:    P('Dark temple floor','floor2-dark-floor.glb',     [8, 8], 0.1, 54, 30, { flat: true }),
  floor2DarkWall:     P('Dark rubble wall', 'floor2-dark-wall.glb',      [6, 2], 1.9, 264, 80),
  floor2SunShaft:     P('Sun-crack shaft',  'floor2-sun-shaft.glb',      [7, 6], 6.0, 56, 0, { flat: true }),
  floor2Bandit:       P('Bandit boss',      'floor2-bandit.glb',         [3, 2], 2.46, 466, 0),
  floor2Scythe:       P('Scythe trap',      'floor2-scythe.glb',         [4, 3], 2.85, 110, 140),
  floor2CornerScythe: P('Corner scythe',    'floor2-corner-scythe.glb',  [4, 4], 1.1, 107, 130),
  floor2FallingBlock: P('Falling block',    'floor2-falling-block.glb',  [4, 4], 3.51, 132, 150),
  floor2FootSpike:    P('Foot spike',       'floor2-foot-spike.glb',     [2, 3], 1.25, 171, 70),
  floor2AcidBucket:   P('Acid bucket',      'floor2-acid-bucket.glb',    [2, 4], 2.32, 162, 110, { glow: '#7ed957' }),
  floor2FallingPit:   P('Falling pit',      'floor2-falling-pit.glb',    [4, 5], 0.99, 108, 100, { flat: true }),
  floor2SteelTooth:   P('Steel tooth trap', 'floor2-steel-tooth.glb',    [4, 3], 0.48, 268, 90),
};

/** Decor defs with the Floor 2 slice merged in (on) or untouched (off). */
export function withFloor2Props(decor, on = true) {
  return on ? { ...decor, ...FLOOR2_PROPS } : decor;
}

/** Total triangle budget of the slice (one of each), for the efficiency benchmark readout. */
export const FLOOR2_TRIS = Object.values(FLOOR2_PROPS).reduce((n, d) => n + d.tris, 0);
