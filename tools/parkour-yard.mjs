/* Writes the parkour yard as a building file:  node tools/parkour-yard.mjs [output file or folder]
   The Parkour-Movement demo loads its copy from demo/buildings/. */
import fs from 'node:fs';
import path from 'node:path';
import { BuildWorld } from '../core/BuildWorld.js';
import { toBuildingFile, buildingFileName } from '../core/BuildingFile.js';
import { buildParkourYard } from '../demo/parkour.js';

const world = new BuildWorld(), { missed } = buildParkourYard(world);
if (missed.length) throw new Error('Could not place: ' + missed.join('; '));
const file = toBuildingFile(world, { name: 'Parkour yard', front: '-z', vines: 0 });
const to = process.argv[2] || '.';
const out = to.endsWith('.json') ? to : path.join(to, buildingFileName(file.name));
fs.writeFileSync(out, JSON.stringify(file));
console.log(`${out}: ${file.world.cells.length} blocks, ${file.world.walls.length} walls, ${file.world.pieces.length} pieces`);
