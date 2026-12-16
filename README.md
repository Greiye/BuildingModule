# Building Module

One building core for all of Mike's games. A single `BuildWorld` holds every kind of construction, and they all share **one support graph** (Valheim structural integrity + collapse), one undo stack and one save format:

| Layer | Style | API |
|---|---|---|
| 0.5 m cells, stamps, carving, 8 materials | Enshrouded | `stampCells`, `place`, `carve`, `replace`, `paint` |
| Edge walls on grid lines, rooms, two-sided paint, decorations | The Sims | `wallEdges`, `roomEdges`, `edgeRun`, `decorPreview` → `placeDecor` |
| Free-placed snapping pieces (floors, walls, beams, poles, roofs, stairs) | Valheim | `piecePreview` → `placePiece`, `evaluatePiece` |
| Terrain heightfield + paint layers | landscaping | `sculpt({ op: raise/lower/flatten/smooth/paint, x, z, radius, strength })` |
| First-person walker | collision vs blocks, walls, pieces, furniture; terrain, gravity, jump, step-up | `new PlayerController(world)`, `update(dt, { forward, right, jump, sprint, yaw })`, `eye` |
| Pawn builder | worker builds jobs over time | `new PawnBuilder(world)`, `enqueueCells / enqueuePiece / enqueueDecor`, `update(dt)`, `plan()` |

Pieces, blocks and walls support each other: a Valheim beam can rest on a stone block pillar, and a block can hang off the beam. Removing anything (or digging the terrain out from under it) recomputes support and collapses whatever falls below its material's minimum.

```
core/            engine-agnostic ES modules (Node, browser, workers)
  BuildWorld.js  the world: cells, edge walls, pieces, terrain, decor, physics, undo, raycast, save/load
  Terrain.js     editable heightfield + brushes
  BuildingFile.js export a structure as an Iron Sparrow building file
  PawnBuilder.js worker AI: walks to each job and builds in support order
  PlayerController.js first-person walker (uses world.collidesBox)
  catalog.js     MATERIALS, STAMPS, DECOR, PIECES (pure data)
  math.js        vectors, OBB separating-axis test
adapters/three/  ThreeBuildAdapter (everything visual), ThreePawn (GLB humanoid, procedural anim), DayNight (lighting rig)
assets/          soldier.gltf.json (glTF with embedded textures; source FBX + PNGs in assets/source)
demo/seed.js     starter world
index.html       sandbox
tests/           node --test (24 tests)
```

## Snap modes (pieces)

`world.piecePreview(defId, mat, hitPoint, yaw, { snap, corner })`

| `snap` | Behaviour | Sandbox |
|---|---|---|
| `'auto'` (or `true`) | Nearest piece-to-piece snap pair, else 0.5 m grid, else free | default |
| `'point'` | Ghost snap point `corner` lands on the nearest world snap point within `snapRadius` (piece snaps, block and edge-wall corners), else on the cursor | Tab, then Z / X to cycle corner |
| `'grid'` | 0.5 m grid on x / z | Tab |
| `'free'` (or `false`) | Raw cursor | hold Shift |

`world.snapPointsNear(point, radius)` lists world snap points nearest-first. The adapter draws them (`view.ghostPieceAt(pv)`; set `pv.near` for the cyan dots).

## Interior generator (Iron Sparrow levels)

```js
import { planInterior, buildInterior } from './core/InteriorGen.js';
const plan = planInterior({ seed: 1234, theme: 'outpost', size: [16, 12], floors: 2, site: { x: 0, z: 0 }, ground: 0 });
buildInterior(world, plan);               // instant, one undo step
buildInterior(world, plan, { pawn });     // the pawn builds it
plan.game; // { rooms, doors, entrance, spawns, loot, objective, cover, nav }
```

Themes: `tenement`, `outpost`, `nest`. The same seed always gives the same building. Every room is checked reachable on the nav grid, and the planner rerolls if one is not. The sandbox has an Interior tool (key `=`).

## Export a building (Iron Sparrow building files)

The sandbox's **Export building** button (under the stats) writes a `.building.json` file that Iron Sparrow's grid wards place at random in generated districts. Drop the file into Iron Sparrow's `src/world/buildings/` folder.

- **Whole world** exports every block, wall and piece (terrain is left out). **Pick a building** exports only the structure you click: everything joined to it through the support graph, plus the decor that stands on it and the markers inside it. The picked footprint shows as a yellow outline.
- **Door side** is the side that faces the street. Auto takes it from a generated interior's entrance marker, else north (−z).
- **Districts** limit where it may stand (none ticked: anywhere). **Pick weight** is its relative chance in the pool.
- The panel shows the size the game will read: 4 m tiles, storeys (3 m) and metres. The game centres the footprint and puts its lowest point on the ground, so build anywhere.

```js
import { connectedStructure, toBuildingFile, buildingFileName } from './core/BuildingFile.js';
const file = toBuildingFile(world, { name: 'Gatehouse', districts: ['market'], front: '-z', keys: connectedStructure(world, someKey) });
```

Format: `{ format: "iron-sparrow-building", version: 1, name, districts?, front, weight, world: <build-world v3 save without terrain> }`.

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
