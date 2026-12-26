# Building Module

One building core for all of Mike's games. A single `BuildWorld` holds every kind of construction, and they all share **one support graph** (Valheim structural integrity + collapse), one undo stack and one save format:

| Layer | Style | API |
|---|---|---|
| 0.5 m cells, stamps, carving, 8 materials | Enshrouded | `stampCells`, `place`, `carve`, `replace`, `paint` |
| Edge walls on grid lines, rooms, two-sided paint, decorations | The Sims | `wallEdges`, `roomEdges`, `edgeRun`, `decorPreview` → `placeDecor` |
| Free-placed snapping pieces (floors, walls, beams, poles, roofs, stairs) | Valheim | `piecePreview` → `placePiece`, `evaluatePiece` |
| Terrain heightfield + paint layers | landscaping | `sculpt({ op: raise/lower/flatten/smooth/paint, x, z, radius, strength })` |
| First-person walker | collision vs blocks, walls, pieces, furniture; terrain, gravity, jump, step-up | `new PlayerController(world)`, `update(dt, { forward, right, jump, sprint, yaw })`, `eye` |
| Pawn builder | worker builds jobs over time | `new PawnBuilder(world)`, `enqueueCells / enqueuePiece / enqueueDecor / enqueueWires / enqueueWired`, `update(dt)`, `plan()` |
| Electrical | wires, generators, batteries, solar, switches, breakers, lights, doors | `wirePreview` → `placeWires`, `setWired`, `new PowerGrid(world)` (see below) |

Pieces, blocks and walls support each other: a Valheim beam can rest on a stone block pillar, and a block can hang off the beam. Removing anything (or digging the terrain out from under it) recomputes support and collapses whatever falls below its material's minimum.

```
core/            engine-agnostic ES modules (Node, browser, workers)
  BuildWorld.js  the world: cells, edge walls, pieces, terrain, decor, physics, undo, raycast, save/load
  Terrain.js     editable heightfield + brushes
  BuildingFile.js export a structure as an Iron Sparrow building file
  Vines.js       hanging vines on wall tops, rims and ceiling edges (Iron Sparrow's rules), seeded
  Electric.js    PowerGrid: networks, supply vs demand, batteries, breakers, circuit table
  PowerRuntime.js few-KB runtime for games: drives an exported circuit table
  PawnBuilder.js worker AI: walks to each job and builds in support order
  PlayerController.js first-person walker (uses world.collidesBox)
  catalog.js     MATERIALS, STAMPS, DECOR, PIECES (pure data)
  math.js        vectors, OBB separating-axis test
adapters/three/  ThreeBuildAdapter (everything visual), ThreePawn (GLB humanoid, procedural anim), DayNight (lighting rig),
                 ThreeElectric (wires, device animation, power view), deviceMeshes (device models)
assets/          soldier.gltf.json (glTF with embedded textures; source FBX + PNGs in assets/source)
demo/seed.js     starter world
demo/parkour.js  parkour yard
index.html       sandbox
tests/           node --test
```

## Parkour obstacles (Parkour-Movement)

The **Block** tool has a Parkour group, sized to the agility table of the [Parkour-Movement](https://github.com/Greiye/Parkour-Movement) module (8 is a normal person):

| Stamp | Size (w × h × d) | For |
|---|---|---|
| `lowWall` Low wall 1 m | 2 × 1 × 0.5 m | Vault, agility 8 |
| `vaultBox` Vault box | 2 × 1 × 1 m | Long vault, 8 |
| `midWall` Wall 2 m | 2 × 2 × 0.5 m | Jump and pull up, 8 |
| `highWall` High wall 4 m | 2 × 4 × 0.5 m | Run up it and grab the top, 10 |
| `ledgeWall` Ledge wall 6 m | 2 × 6 × 1 m | Hand slots at 3 and 4.5 m, 10 |
| `runWall` Run wall 6 m | 6 × 3 × 0.5 m | Wall-run, 11 |
| `slideGate` Slide gate | 3 × 2 × 0.5 m, 1 m gap | Slide, 7, or crawl |
| `vaultWindow` Vault window | 3 × 3.5 × 0.5 m, sill at 1 m | Dive through, 8 |
| `post` Post 1 m | 0.5 × 1 × 0.5 m | Precision jump, 8 |

The **Piece** tool has a Parkour group for what blocks can't do. All of them go onto ordinary buildings:

| Piece | Size | For |
|---|---|---|
| `balanceBeam` Balance beam 4 m | 0.2 m thick | Balancing, 8. The plain 2 m beam works too; beams end to end count as one |
| `bar` Swing bar 2 m | 0.08 m thick | Swinging, 9 |
| `pipe` Pipe 4 m | 0.12 m thick | Hanging along it, or balancing on top |
| `climbPole` Climbing pole 3 m | 0.08 m thick | Climbing, for example as a drainpipe. End it 2.5 m or more above a roof to leap onto it |
| `handhold` Handhold 2 m | 0.2 × 0.3 m | Its back goes against a wall. Put the last one level with the roof edge |
| `log` Log 2 m | 0.8 m thick | Vaulting, 8 |
| `roundTower` Round tower 4 m | 3 m tall | Shimmying round the rim |
| `zipLine` Zip line 8 m | drops 2 m | Riding down. Snap several end to end, and start it 2 to 2.5 m above the ledge you jump from. Iron needs iron or the ground to hang on |

A Wall 2×2 turned with the rotate key makes a slanted wall to kick off.

The stamps are plain blocks, so saves and building files keep their format and Iron Sparrow loads them as they are. It leaves out the Parkour pieces until its `PIECE_SIZE` list (`src/world/grid/prefab.js`) has them. **Parkour yard** (under the stats) loads a sample course, `npm run parkour-yard -- <file or folder>` writes it as a building file, and Parkour-Movement's `addons/building_module` loads building files in Godot. Drop an exported file on that demo's window to run through your own building.

## Snap modes (pieces)

`world.piecePreview(defId, mat, hitPoint, yaw, { snap, corner })`

| `snap` | Behaviour | Sandbox |
|---|---|---|
| `'auto'` (or `true`) | Nearest piece-to-piece snap pair, else 0.5 m grid, else free | default |
| `'point'` | Ghost snap point `corner` lands on the nearest world snap point within `snapRadius` (piece snaps, block and edge-wall corners), else on the cursor | Tab, then Z / X to cycle corner |
| `'grid'` | 0.5 m grid on x / z | Tab |
| `'free'` (or `false`) | Raw cursor | hold Shift |

`world.snapPointsNear(point, radius)` lists world snap points nearest-first. The adapter draws them (`view.ghostPieceAt(pv)`; set `pv.near` for the cyan dots).

## Sandbox UI

A build catalog after The Sims' build mode. Pick a category (Build, Edit, Furnish, Terrain, Power, Generate), then a picture; only that item's options show beside it. **/** searches every category, and clicking the open category folds the catalog away. The top bar holds undo, copy, rotate and the view modes; Load, Reset, world totals and the shortcut list are in the menu.

- The catalog is the `ITEMS` list in `src/main.js`. Pieces, stamps, decor, devices, terrain layers and themes are read from `core/`, so new ones appear by themselves.
- `src/thumbs.js` draws the pictures from the real models, in the chosen material. `src/icons.js` holds the line icons.
- On ultrawide windows the bars and panels stay within the middle 2200 px.

## Dungeon props (low-poly GLB decor, test slice)

Twelve KayKit Dungeon Remastered props (CC0, `assets/props/dungeon/`, 6,284 tris total) as ordinary floor decor, defined in `core/props.js` and shown under Furnish → Dungeon. A prop is a decor def with `model`/`tris`/`pack` fields only renderers read; placement, hosting, undo, save and pawn jobs are the existing decor system. Reuse rules keep it cheap on any device: one load per model file, clones share geometry and material, and the pack's texture atlas (identical 15.8 KB PNG embedded in every GLB) is uploaded once and shared. Each prop is one draw call (chest: two). KayKit props are authored for 4 m dungeon walls, so they render at `scale: 0.5` to match the module's furniture; footprints/heights in `core/props.js` are the scaled values.

Removable / A/B, sandbox URL flags: `?props=glb` (default, real models), `?props=primitive` (two-box retextured-primitive proxy per prop — the any-device fallback), `?props=0` (slice out of the catalog; saves that placed props load with them skipped). In code: `new BuildWorld({ decor: withDungeonProps(DECOR, on) })` and `new ThreeBuildAdapter({ ..., propMode: 'glb' | 'primitive' })`. Deleting `core/props.js` + `assets/props/` removes the feature whole. Props swap to their two-box proxy beyond 25 m (`?lod=<metres>`, `?lod=0` disables). The top bar shows placed prop triangles against the 5,000/room budget (red over) plus total draw calls. GLBs ship textureless; the pack's identical atlas is one shared `assets/props/dungeon/atlas.png` (slice 574 KB -> 383 KB + 16 KB atlas).

## Cave entrance (procedural GLB decor + terrain composition)

A jungle cave entrance — wide mossy facade with an arched mouth (9.5 m), dark tunnel bore
(7 m, colours dying to black), vine curtain, fern clusters and moss boulders — as five floor
decor defs in `core/cave.js`, shown under Furnish → Cave. The local CC0 kits don't cover this
(Kenney's cave gate is a narrow brown arch; the foliage on hand is potted), so the GLBs in
`assets/props/cave/` are procedural: vertex colours, flat shading, one material each,
1,847 tris for one of each. Regenerate with `node tools/gen-cave-assets.mjs` (seeded, so the
same assets every run; tri counts in `core/cave.js` are its measured output and a test checks
them against the files).

Menu → Generate cave entrance composes the whole scene (`demo/cave.js`): terrain heightfield
sculpted into dirt mounds flanking a flat dirt path, moss/stone paint, a hill burying the
facade sides, the five props placed (17 decor, 3,077 prop tris — under the 5,000/room
budget), and an `entrance` gameplay marker at the mouth. Same removable seam as the dungeon
props: `?props=0` takes both slices out of the catalog, `?props=primitive` proxies them, and
`withCaveProps(DECOR, on)` is the code switch.

## Floor 1 ruin kit (procedural GLB decor + courtyard composition)

Fourteen overgrown-temple pieces from the Chapter 1 dungeon feel refs — pale limestone
grid/flagstone floors with moss staining, grass tiles, rubble wall, rock cluster, intact and
broken columns, pedestal, circular dais, ruined arch, ruined stairs, giant mushroom, teal
glowing pool, and a golden statue — as floor decor defs in `core/ruin.js`, shown under
Furnish → Ruin. Free-first check: KayKit dungeon pieces are dark grey-blue, texture-atlas
coloured, on a 4 m grid, so they fight the pale-limestone/moss palette; 13 pieces are
procedural (`tools/gen-ruin-assets.mjs`, seeded, vertex colours, one material each,
1,883 tris for one of each). The statue is the one reuse: Kenney Mini Arena statue (CC0),
geometry original, texture stripped and recoloured gold/limestone
(`tools/recolor-statue.mjs`, 549 tris). Kit total 2,432 tris for one of each; tri counts in
`core/ruin.js` are measured output and a test checks them against the files. Floor tiles,
dais and pool are `flat` decor (no occupancy), so columns/statue/ferns can stand on them.

Menu → Generate ruin courtyard composes a Floor 1 test scene (`demo/ruin.js`): path with
grass edges, dais + golden statue centre, arch + stairs beyond, columns, mushrooms, teal
pool, ferns, objective/entrance markers — 36 decor, 4,776 prop tris. `?scene=ruin` (or
`?scene=cave`) auto-generates on load for screenshots/deep links. Same removable seam:
`?props=0` takes the slice out of the catalog, `?props=primitive` proxies it, and
`withRuinProps(DECOR, on)` is the code switch. Warm-interior pieces (barrel table, candle
chandelier) are still deferred.

## Floor 2 / boss kit (procedural GLB decor + arena composition)

Twenty-four darker-temple pieces from Michael's Chapter 1 decisions — temple-guardian
magical golem (3.3 m, teal chest core), hip-sized magical-battery artifact (the objective,
replacing the golden statue), gold pile + mountain of gold, the nine trap-card types
(poison dart wall, scythe, spike pit, foot spike, corner scythe, falling block, acid
bucket, falling pit, steel tooth — each with a visible tripwire/plate trigger), pressure
plate, rolling boulder + groove, loan items (torch lit/unlit, rope coil, grapple), dark
floor/wall variants, translucent sun-crack light shaft, and a bandit tavern-boss miniature
(red cape, hand crossbow — placeholder silhouette for the character pipeline) — as floor
decor defs in `core/floor2.js`, shown under Furnish → Floor 2. Free-first check: KayKit's
coin stack is 1,776 tris and its torch/spike pieces are texture-atlas coloured on a 4 m
grid, so all 24 are procedural (`tools/gen-floor2-assets.mjs`, seeded, vertex colours, one
material each, 5,361 tris for one of each; the golem's 1,128 is the deliberate boss
exception). Tri counts in `core/floor2.js` are measured output, checked by tests. Dark
floor, groove, pressure plate, falling pit and sun shaft are `flat` decor.

Menu → Generate Floor 2 arena composes a test scene (`demo/floor2.js`): dark floor, golem
under a sun shaft, artifact on pedestal, gold mountains, trap row, loan items, bandit for
scale — 42 decor, 7,672 prop tris (packs every piece, so over the one-room budget by
design). `?scene=floor2` auto-generates on load. Same removable seam: `?props=0` takes
the slice out, `?props=primitive` proxies it, `withFloor2Props(DECOR, on)` is the code
switch. Software renders (headless WebGL blocked in the agent env):
`node tools/render-floor2.mjs <outDir>`.

## Copy a part (sandbox)

Middle-click a part, or press **T** or the eyedropper and then click it, to select the tool, part, material and rotation that made it. With Paint active it copies the colour, with Replace the material. **Delete** removes the part under the cursor (middle-click used to).

## Interior generator (Iron Sparrow levels)

```js
import { planInterior, buildInterior } from './core/InteriorGen.js';
const plan = planInterior({ seed: 1234, theme: 'outpost', size: [16, 12], floors: 2, site: { x: 0, z: 0 }, ground: 0 });
buildInterior(world, plan);               // instant, one undo step
buildInterior(world, plan, { pawn });     // the pawn builds it
plan.game; // { rooms, doors, entrance, spawns, loot, objective, cover, nav }
```

Themes: `tenement`, `outpost`, `nest`. The same seed always gives the same building. Every room is checked reachable on the nav grid, and the planner rerolls if one is not. In the sandbox: Generate (key `=`).

## Electrical systems

Power runs through its own graph next to the support graph. **Power** category (key **L**) in the sandbox:

| Mode | What it does |
|---|---|
| Wire | Drag along a floor, wall, ceiling or the ground to run surface wire (0.5 m cells). Ctrl-drag removes. |
| Wire in walls | Click a block or edge wall to run cable inside it, Sims-style (no visible wire). Shift = the whole wall, Ctrl = strip. |
| Devices | Generator 2000 W, solar 600 W × daylight, battery bank (600 kJ, 1000 W), mains hookup 5000 W, light switch, push button (6 s), breaker (1500 W), junction box, ceiling / wall lamps, floodlight, shutter door, drone charger, terminal. |
| Use | Click a switch, button, breaker, generator or light to flip it. **R** does the same with any tool, in first person too. |

**U** toggles the power view: networks are cyan (live), amber (brownout), red (no supply) or grey (idle / off); everything unwired is greyed out.

Rules:
- Things connect when they touch: wire to wire (neighbouring cells), wire to the wired wall or block it lies on or runs past, wire to a device whose cells it passes through or touches, wired walls to wired walls, and devices to the wired wall or floor they hang on.
- Each network balances supply against demand. Surplus charges batteries and a deficit drains them; whatever is still missing browns the network out (lights dim, doors need half power). Off switches, released buttons and tripped breakers break the circuit. A breaker trips when the loads on its side with no source of their own draw more than its rating.
- Physics applies: wires and devices hang on blocks, walls, pieces or the ground. When those collapse, are carved or are dug out, the wires drop and everything downstream goes dark. Undo brings them back. Shutter doors stop blocking movement while they are open.
- Solving only runs when something changes (placing, removing, switching, a collapse). Batteries, solar and buttons re-solve twice a second.
- Saves stay `build-world` version 3 with optional `wires` and `wired` fields, so Iron Sparrow's current reader still loads them. Device state (switch positions, battery charge, trips) is saved with the device.

```js
import { PowerGrid } from './core/Electric.js';
import { ThreeElectric } from './adapters/three/ThreeElectric.js';
const grid = new PowerGrid(world);                       // re-solves on every world change
const elec = new ThreeElectric({ THREE, scene, world, grid, view });
world.on('power', ({ tripped }) => { /* lights changed, breakers tripped */ });
const up = [0, 1, 0];
world.placeWires(world.wirePreview(world.wireLine([0, 0, 2], [8, 0, 2], up), up));
world.setWired(world.wallEdges([0, 1, 0], [8, 1, 0], 4));  // cable inside a wall
grid.toggle(switchDecorId); grid.setSun(day); grid.setMains(false);
// per frame
grid.tick(dt); elec.setPlan(pawn.plan()); elec.update(dt);
grid.lit(lampId); grid.level(id); grid.describe(id);     // queries
```

**In a game without the editor:** exported building files carry a `power` circuit table (devices with positions and watts, networks, and the loads each switch or breaker cuts). `core/PowerRuntime.js` drives it without wires or solving:

```js
import { PowerRuntime } from './core/PowerRuntime.js';
const power = new PowerRuntime(file.power);
power.on(({ id, powered }) => setLightVisible(id, powered));
power.use(switchId);                 // the Use action: switches, breakers, buttons, generators
power.setControl(switchId, false);   // or set a control directly
power.destroy(generatorId);          // a drone shot the generator
power.update(dt);                    // releases push buttons
```

## Export a building (Iron Sparrow building files)

The sandbox's **Export building** button (top right) writes a `.building.json` file that Iron Sparrow's grid wards place at random in generated districts. Drop the file into Iron Sparrow's `src/world/buildings/` folder.

**Test in Iron Sparrow** opens the game in a second tab and starts you outside the building's door, on a street with no machines or mission. Press it again after an edit to reload that tab with the new version. A downloaded file does the same from the game's title menu (**Test a building**, or drop the file on the page). `?game=http://localhost:5173/` on the sandbox URL points the button at a local copy of the game.

- **Whole world** exports every block, wall and piece (terrain is left out). **Pick a building** exports only the structure you click: everything joined to it through the support graph, plus the decor that stands on it and the markers inside it. The picked footprint shows as a yellow outline.
- **Door side** is the side that faces the street. Auto takes it from a generated interior's entrance marker, else from the widest doorway in the outer walls (`findDoorway`), else north (−z).
- **Districts** limit where it may stand (none ticked: anywhere). **Pick weight** is its relative chance in the pool.
- **Vines** sets how overgrown the game grows it (None, Light, Normal, Lush, Heavy: the file's `vines` field, 0 to 2). The sandbox shows the vines the game would grow (View menu or **V**); **Reroll vines** shows another seed. The game picks its own seed per placement, so the exact strips differ there, but the edges and the amount are the same.
- The panel shows the size the game will read: 4 m tiles, storeys (3 m) and metres. The game centres the footprint and puts its lowest point on the ground, so build anywhere.

```js
import { connectedStructure, toBuildingFile, buildingFileName } from './core/BuildingFile.js';
const file = toBuildingFile(world, { name: 'Gatehouse', districts: ['market'], front: '-z', keys: connectedStructure(world, someKey) });
```

Format: `{ format: "iron-sparrow-building", version: 1, name, districts?, front, weight, vines?, world: <build-world v3 save without terrain>, power?: <circuit table>, fittings?: <baked furniture> }`. `fittings` holds the decor as coloured primitives plus collision boxes (`adapters/three/bakeFittings.js`, `decorSolids`), so the game draws the furniture without this module's catalog; `fittings.live` lists the parts that follow the power (bulbs, status lights, switch levers, shutter panels), so a game can drive them from `PowerRuntime`. Decor standing on the ground within 1 m of a picked building (for example its generator) comes along with it.

## Vines

Strips of hanging vine along the top edges of walls, the rims of floors and roofs, and inside rooms where a wall meets the ceiling. Faces covered by a neighbour, seams between storeys and edges near the ground get none; each strip hangs clear of what is below it. `core/Vines.js` has no three.js and follows the same rules as Iron Sparrow's `src/world/grid/vines.js`, so the sandbox preview matches the game.

```js
import { previewWorldVines, previewVines } from './core/Vines.js';
previewWorldVines(world, { level: 1, seed: 1 });           // every structure, capped at 14 strips each like the game
previewVines(world, { keys, level: 2, seed: 7 });          // one picked structure
view.setVines({ on: true, level: 1, seed: 1 });            // ThreeBuildAdapter: one merged, alpha-tested mesh, regrown after edits
```

## Drop into a game (e.g. Iron Sparrow)

```js
import { BuildWorld } from './core/BuildWorld.js';
import { PawnBuilder } from './core/PawnBuilder.js';
import { ThreeBuildAdapter } from './adapters/three/ThreeBuildAdapter.js';
import { ThreePawn } from './adapters/three/ThreePawn.js';

const world = new BuildWorld();
world.load(savedJson);                                 // blueprints / saves from the sandbox
const view = new ThreeBuildAdapter({ THREE, scene, world });   // THREE is injected: use the game's copy
const pawn = new PawnBuilder(world, { start: { x: 0, y: 0, z: 0 } });
const worker = new ThreePawn({ THREE, scene, url: 'assets/soldier.gltf.json' });

// per frame
pawn.update(dt); view.setPlan(pawn.plan()); worker.update(pawn, null); view.update(dt);
// weapons / drones hitting structures
world.damage([x, y, z] /* or an edge [x,y,z,axis] or piece key 'p12' */, 60);
```

Physics: support flows from terrain-grounded nodes; each hop costs `lerp(hLoss, vLoss, |dir.y|) × max(1, distance / 0.5 m) × maxSupport`. Losses are per 0.5 m, so a 2 m Valheim piece hop costs exactly Valheim's per-piece loss (wood: 4 beams off a pole; stone: ~1.5 m overhang, can't sit on wood).

## Run
Open `index.html` directly (double-click works) or host the folder on GitHub Pages. It loads the prebuilt bundle `dist/app.js`, which includes the soldier model.

```
npm install       # esbuild, for rebuilding only
npm run build     # src/main.js + core + adapters -> dist/app.js (rerun after editing any source)
npm test          # Node 18+
npm run serve     # http://localhost:8080
```
Games import the ES modules in `core/` and `adapters/` directly; the bundle is only for the sandbox page.

## Smooth roofs

Menu -> Gable/Hip roof adds a flat-shaded prism roof over the current building footprint
at a snapped pitch (30/45/60 degrees, Menu -> Roof pitch cycles), 0.3 m overhang, three meshes (slopes / gable ends in wall colour /
ridge cap) / <=20 tris per roof — low-poly without voxel steps. Roof records
(`{kind,x0,z0,x1,z1,y,pitch,overhang,color}`, metres) save in the optional `roofs`
field and in building-file exports (`roofs`, pitch included); old readers ignore it.
Roof add/remove is undoable. Pitch doubles as movement data for game adapters
(30 walkable, 45 slide, 60 wall). Manual slope pieces for custom roofs are the
planned follow-up; generator output is the same record either way.

## Snap points, comfort, resources

Pieces already snapped (auto/point/grid/free, Tab + Z/X, cyan/yellow/green markers).
Decor now snaps too: footprint corners are world snap points, floor decor aligns a
corner to a nearby snap point, and the ghost shows the same markers.

Comfort is by USE, not radius: chair/stool/rug = sit, bed = sleep, hearth/candles =
warm, table = eat, bookshelf = read, banner/painting = admire. Standing nearby does
nothing; using the item grants rested minutes + stamina regen scaled by comfort level
and time spent (`core/comfort.js`). Menu -> Use nearest comfort item demos it.

Resource costs (`wood/stone/iron/thatch`) exist on every def via `resourceCost()` and
in World totals — all zero for now, fill in per-def `resources` when a game turns them on.

## Export, validation, atlas note

Building files embed `decorDefs` for every decor type used (model, footprint, height,
comfort, tris) so game readers never mirror the sandbox catalog; GLB props export via
those defs, not as baked placeholder boxes. Menu -> Validate building runs
`core/validate.js` (connectivity, support, prop-tri budget, draw estimate, roof pitch,
comfort/roof presence) before export.

Atlas warning: the dungeon GLBs in `assets/props/dungeon/` are textureless — the shared
`atlas.png` is assigned at runtime by the sandbox adapter. Loaded anywhere else (Godot,
Blender) without that atlas they render white; copy the embedded-atlas originals for
other engines, or assign `atlas.png` as the base-colour texture. If the atlas fails to
load in the sandbox, props fall back to a warm tint instead of white.

Comfort buffs are timed state (`ComfortBuff` in `core/comfort.js`: apply/tick/expire,
remaining shown in the top bar). Resource stockpiles exist (`canAfford`/`spendResources`,
World totals) with all costs still zero.

## Cheap-fit mechanics (Sims camera, blueprints, zoop, rooms, tiers)

Efficiency rule: no unique geometry per placement, no per-piece simulation ticks.

- **Sims camera**: right-drag orbit with inertia, middle-drag pan, wheel zoom-to-cursor,
  K walls up/cutaway/down, PgUp/PgDn floor selector (hides upper storeys, visibility
  only, roofs included), B snap-to-building / bookmark, Shift+B save bookmark.
- **Blueprints** (`core/blueprint.js`): Menu → Copy blueprint (click a building),
  Stamp blueprint (click ground, Q/E rotates 90° steps), download/import JSON,
  persisted in localStorage. Record is the existing save subset normalised to origin;
  stamping reuses catalog geometry, one undo step, blocked parts skipped+counted.
- **Eyedropper everywhere**: T / middle-click copies material, paint, decor, piece,
  wire — and smooth-roof kind+pitch.
- **Zoop**: Alt-drag with Decorate/Piece drags a spaced row (footprint spacing,
  count in status), release places all valid, one undo step.
- **Room recipes** (`core/rooms.js`): bedroom (bed+light), dining (table+chair),
  lounge (hearth+chair), study (bookshelf+chair), workshop (workbench). Data-only,
  evaluated on placement/validation, shown in Validate + completion toast.
  Dungeon props count as base furniture.
- **Tier upgrade** (`core/tiers.js`): Y or Menu → Upgrade structure tier upgrades the
  hovered structure one tier in place (thatch→wood→core→stone→marble→iron,
  plaster→brick→stone), same geometry, resource cost zero, undoable.

## Fix-more pass

Blueprint copy is the clicked connected structure only (showcase moved clear of the
seed cantilever it used to touch); stamp centres the footprint on the click and exits
stamp mode after placing (Esc cancels). Roofs get procedural shingle bands (alternate
darker slope strips, no texture) and Menu → Roof colour cycles tile/thatch/slate/wood;
walls-down also hides roofs. Toast sits above the dock, validate/stats panel labels
no longer wrap into a narrow column, showcase porch posts are joined by a fence run.
