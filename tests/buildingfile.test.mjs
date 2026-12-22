import test from 'node:test';
import assert from 'node:assert/strict';
import { BuildWorld, K } from '../core/BuildWorld.js';
import { buildSeed } from '../demo/seed.js';
import { planInterior, buildInterior } from '../core/InteriorGen.js';
import { connectedStructure, extractStructure, toBuildingFile, buildingFileName, measureSave, guessFront, decorSolids, findDoorway, BUILDING_FORMAT } from '../core/BuildingFile.js';

const two = () => {
  const w = new BuildWorld();
  w.place(w.wallCells([0, 0, 0], [5, 0, 0], 4), 'stone');   // structure A: a 3 m stone wall
  w.place(w.wallCells([20, 0, 20], [23, 0, 20], 2), 'wood'); // structure B, far away
  w.placePiece(w.evaluatePiece('floor', 'wood', { x: 30, y: 0, z: 30 }, 0)); // a lone floor piece
  return w;
};

test('connectedStructure follows the support graph and stops at gaps', () => {
  const w = two();
  const a = connectedStructure(w, K(0, 0, 0));
  assert.equal(a.size, 24);
  assert.ok(!a.has(K(20, 0, 20)));
  assert.equal(connectedStructure(w, K(99, 0, 99)).size, 0);
});

test('extractStructure keeps only the picked structure; whole world drops terrain', () => {
  const w = two();
  const s = extractStructure(w, connectedStructure(w, K(20, 0, 20)));
  assert.equal(s.format, 'build-world');
  assert.equal(s.cells.length, 8);
  assert.equal(s.pieces.length, 0);
  assert.ok(!('terrain' in s));
  const all = extractStructure(w);
  assert.equal(all.cells.length, 32);
  assert.equal(all.pieces.length, 1);
  assert.ok(!('terrain' in all));
});

test('toBuildingFile wraps the save, checks options and round-trips through load', () => {
  const w = two();
  const keys = connectedStructure(w, K(0, 0, 0));
  const f = toBuildingFile(w, { name: '  Gate wall ', districts: ['market', 'market', 'ruined'], front: '+x', weight: 2, keys });
  assert.equal(f.format, BUILDING_FORMAT);
  assert.equal(f.version, 1);
  assert.equal(f.name, 'Gate wall');
  assert.deepEqual(f.districts, ['market', 'ruined']);
  assert.equal(f.front, '+x');
  assert.equal(f.weight, 2);
  const back = new BuildWorld(); back.load(JSON.parse(JSON.stringify(f.world)));
  assert.equal(back.cells.size, 24);
  assert.throws(() => toBuildingFile(w, { name: '', keys }), /name/);
  assert.throws(() => toBuildingFile(w, { name: 'x', front: 'up', keys }), /Front/);
  assert.throws(() => toBuildingFile(w, { name: 'x', districts: ['moon'], keys }), /district/);
  assert.throws(() => toBuildingFile(w, { name: 'x', weight: 0, keys }), /Weight/);
  assert.throws(() => toBuildingFile(new BuildWorld(), { name: 'x' }), /Nothing to export/);
  assert.ok(!('districts' in toBuildingFile(w, { name: 'x', keys })));
});

test('an interior keeps its decor and markers and takes its door side from the entrance', () => {
  const w = new BuildWorld();
  const plan = planInterior({ seed: 11, theme: 'tenement', size: [12, 12], floors: 2, site: { x: 0, z: 0 }, ground: 0 });
  buildInterior(w, plan);
  w.place(w.wallCells([60, 0, 60], [62, 0, 60], 2), 'wood'); // unrelated
  const start = [...w.cells.keys()].find((k) => connectedStructure(w, k).size > 100);
  const keys = connectedStructure(w, start);
  const f = toBuildingFile(w, { name: 'Tenement', keys });
  assert.ok(f.world.decor.length > 0, 'decor kept');
  assert.ok(f.world.markers.some((m) => m.kind === 'entrance'), 'entrance marker kept');
  assert.equal(f.front, guessFront(f.world));
  assert.ok(!f.world.cells.some(([x, , z]) => x >= 60 && z >= 60), 'unrelated wall left out');
  const m = measureSave(w, keys, f.front);
  assert.ok(m.floors >= 2 && m.tw >= 2 && m.td >= 2, JSON.stringify(m));
});

test('buildingFileName', () => {
  assert.equal(buildingFileName('Burgh tenement'), 'burgh-tenement.building.json');
  assert.equal(buildingFileName('  !!'), 'building.building.json');
});

test('furniture: baked parts and floor-standing solids go in the file, only for the exported decor', () => {
  const w = new BuildWorld();
  buildInterior(w, planInterior({ seed: 11, theme: 'tenement', size: [12, 12], floors: 2, site: { x: 0, z: 0 }, ground: 0 }));
  const asked = [], bake = (ids) => { asked.push(...ids); return { colors: ['#ffffff'], parts: [['s', 0, 0, 0, 0, 0, 0, 0, 0, 1, 0.1]] }; };
  const f = toBuildingFile(w, { name: 'Tenement', fittings: bake });
  assert.deepEqual(asked, f.world.decor.map((d) => d.id));
  assert.equal(f.fittings.parts.length, 1);
  assert.deepEqual(f.fittings.solids, decorSolids(f.world));
  assert.ok(f.fittings.solids.length > 0 && f.fittings.solids.every((s) => s.length === 7 && s.every(Number.isFinite)));
  assert.deepEqual(decorSolids({ decor: [{ type: 'rug', pos: { x: 0, y: 0, z: 0 } }, { type: 'painting', pos: { x: 0, y: 1, z: 0 } }, { type: 'shutter', pos: { x: 0, y: 0, z: 0 } }] }), [], 'rugs, wall items and shutters do not block');
  assert.ok(!('fittings' in toBuildingFile(w, { name: 'Tenement' })), 'optional');
  assert.ok(!('fittings' in toBuildingFile(two(), { name: 'Wall', fittings: bake })), 'nothing to bake');
});

test('the door side is found from the doorway: edge walls, block walls, and not from windows or open frames', () => {
  const seed = new BuildWorld(); buildSeed(seed);
  assert.equal(guessFront(extractStructure(seed)), '+z', 'the starter cottage opens south');
  for (const [front, cut] of [['-z', [4, 0]], ['+z', [4, 9]], ['-x', [0, 4]], ['+x', [9, 4]]]) {
    const cells = [], walls = []; // a 10 x 10 cell room, 3 m high, with a 1 m door in one side and a window in every side
    for (let y = 0; y < 6; y++) for (let i = 0; i < 10; i++) for (const [x, z] of [[i, 0], [i, 9], [0, i], [9, i]]) {
      const along = z === cut[1] && (cut[1] === 0 || cut[1] === 9) ? x : x === cut[0] && (cut[0] === 0 || cut[0] === 9) ? z : -1;
      if (y < 4 && (along === 4 || along === 5)) continue;
      if (y > 1 && y < 4 && i === 7) continue;
      cells.push([x, y, z, 0]);
      if (z === 0) walls.push([x, y, 0, 0, 0]); if (z === 9) walls.push([x, y, 10, 0, 0]); if (x === 0) walls.push([0, y, z, 1, 0]); if (x === 9) walls.push([10, y, z, 1, 0]);
    }
    assert.deepEqual(findDoorway({ cells }), { front, width: 2 }, `block walls ${front}`);
    assert.deepEqual(findDoorway({ walls }), { front, width: 2 }, `edge walls ${front}`);
  }
  assert.equal(findDoorway({ cells: [0, 1, 2, 3, 4, 5].flatMap((y) => [[0, y, 0], [3, y, 0]]).concat([[1, 5, 0], [2, 5, 0]]) }), null, 'a free-standing arch has no inside');
  assert.equal(guessFront({ cells: [] }), null);
});
