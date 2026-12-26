# Monster assets — sources, licenses, modifications

All models by **Quaternius** (https://quaternius.com), **CC0 1.0 Universal**
(https://creativecommons.org/publicdomain/zero/1.0/) — commercial use, no attribution
required; credited here anyway. Verified 2026-12-25 at download time:

- Ultimate Monsters pack page states License CC0 and "free to use in personal and
  commercial projects": https://quaternius.com/packs/ultimatemonsters.html
  (its Google Drive download was quota-blocked, so the models below were fetched
  from the Poly Pizza bundle mirror, each model page also stating "Licence: CC0 1.0",
  Animated: true: https://poly.pizza/bundle/Ultimate-Monsters-Bundle-5oyGWAmOB6)
  - Goleling + Goleling Evolved were evaluated here in batch 3 as the lesser sentinel
    and REJECTED by Michael 2026-12-25 (flying imp-heads, not stone statues); models
    removed in batch 5, replaced by procedural statue sentinels
    (tools/gen-sentinel-assets.mjs, no third-party license).
  - monster-mushnub.glb — https://poly.pizza/m/LWKmS30Xxl
  - monster-mushnub-evolved.glb — https://poly.pizza/m/0SZyA6MV51
- Animated Monsters (bat): pack page https://quaternius.com/packs/animatedmonster.html
  states License CC0; original zip (with License.txt, kept here as
  LICENSE-animated-monsters.txt) from https://opengameart.org/content/lowpoly-animated-monsters
  (itch.io page was Cloudflare-blocked). GLB fetched from Poly Pizza mirror
  https://poly.pizza/m/hNO9XvjlKa (Licence CC0 1.0, Animated true) because no
  FBX->GLB converter is available in this environment; geometry/rig/clips are the
  pack's Bat.
  - monster-bat.glb

Modifications (Chapter 1): material base colours only, recoloured toward the dungeon
palette (pale limestone / moss / teal). Geometry, rigs, skins and animation clips are
untouched, for later Godot Parkour use. BuildingModule decor shows the static bind pose.
