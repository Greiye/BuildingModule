import test from 'node:test';
import assert from 'node:assert/strict';
import { BuildWorld, K } from '../core/BuildWorld.js';
import { planInterior, buildInterior } from '../core/InteriorGen.js';
import { connectedStructure, extractStructure, toBuildingFile, buildingFileName, measureSave, guessFront, BUILDING_FORMAT } from '../core/BuildingFile.js';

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
