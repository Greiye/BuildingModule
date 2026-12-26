// Chapter 1 monster roster (2026-12-25): lesser sentinel + brute = procedural stone
// statue sentinels (batch 5, Michael's explicit call replacing the Quaternius Goleling
// floating imp-heads — evaluated in batch 3, rejected, models removed; see
// assets/props/monsters/CREDITS.md), sporecap husk = Quaternius Mushnub, screecher =
// Quaternius Bat, plus sporecap evolved. Quaternius models CC0 1.0 (verified at
// download), material colours recoloured to palette, rigs/clips untouched for Godot.
// Sentinels are seeded procedural (tools/gen-sentinel-assets.mjs, vertex colours, flat
// shading, one material, no rig/clips — animation is Godot-side, same as the golem):
// waking temple statues, limestone/moss, teal core + eyes matching artifact/golem,
// symmetrical arms-down dormant pose — placed on a ruin pedestal the same model reads
// as decor statue before waking. BuildingModule decor shows static pose only.
// Same removable seam as core/floor2.js: ordinary floor decor defs; ?props=0 or
// dropping the module removes the slice, saves load with those decor skipped.
// scale = applied to native size (recorded per def); h = top at that scale,
// fp = footprint in 0.5 m cells covering the extent.
const P = (name, file, fp, h, tris, scale, native, clips) => ({
  name, rule: 'floor', fp, h, price: 0, group: 'monsters',
  model: `assets/props/monsters/${file}`, scale, tris, native, clips,
  pack: 'Quaternius (CC0 1.0)',
});
const S = (name, file, fp, h, tris, native, desc) => ({
  name, rule: 'floor', fp, h, price: 0, group: 'monsters',
  model: `assets/props/monsters/${file}`, scale: 1, tris, native, clips: [], desc,
  glow: '#19b8a6', pack: 'Procedural (tools/gen-sentinel-assets.mjs)',
});

export const MONSTER_PROPS = {
  monsterSentinel: S('Lesser sentinel', 'monster-sentinel.glb', [3, 2], 1.71, 708,
    '1.46 x 1.71 x 0.59 m',
    'Waking stone temple statue, slow heavy melee. Dormant pose: place on a ruin pedestal and it reads as decor statue before waking.'),
  monsterSentinelBrute: S('Sentinel brute', 'monster-sentinel-brute.glb', [5, 2], 2.25, 828,
    '2.09 x 2.25 x 0.82 m',
    'Cracked, moss-heavy brute sentinel with bigger core. Dormant pose: place on a ruin pedestal and it reads as decor statue before waking.'),
  monsterSporecap: P('Sporecap husk', 'monster-mushnub.glb', [3, 3], 1.34, 1248, 0.4,
    '2.75 x 3.35 x 2.75 m',
    ['Bite_Front', 'Dance', 'Death', 'HitRecieve', 'Idle', 'Jump', 'No', 'Walk', 'Yes']),
  monsterSporecapEvolved: P('Sporecap evolved', 'monster-mushnub-evolved.glb', [3, 3], 1.79, 3072, 0.4,
    '3.41 x 4.47 x 3.52 m',
    ['Bite_Front', 'Dance', 'Death', 'HitRecieve', 'Idle', 'Jump', 'No', 'Walk', 'Yes']),
  monsterScreecher: P('Screecher bat', 'monster-bat.glb', [3, 3], 1.36, 1046, 0.3,
    '4.72 x 4.70 x 2.39 m (wings folded down in bind pose)',
    ['Bat_Attack', 'Bat_Attack2', 'Bat_Death', 'Bat_Flying', 'Bat_Hit']),
};

/** Decor defs with the monster slice merged in (on) or untouched (off). */
export function withMonsterProps(decor, on = true) {
  return on ? { ...decor, ...MONSTER_PROPS } : decor;
}

/** Total triangle count of the slice (one of each), for the efficiency benchmark readout. */
export const MONSTER_TRIS = Object.values(MONSTER_PROPS).reduce((n, d) => n + d.tris, 0);
