import test from 'node:test';
import assert from 'node:assert/strict';
import { BuildWorld, K } from '../core/BuildWorld.js';
import { planInterior, buildInterior } from '../core/InteriorGen.js';
import { connectedStructure, toBuildingFile } from '../core/BuildingFile.js';
import { structureBoxes, vineEdges, vineStrips, previewVines, previewWorldVines, inBox } from '../core/Vines.js';
import { rng } from '../core/InteriorGen.js';

const box = (x, y, z, w, h, d, extra = {}) => ({ x, y, z, w, h, d, yaw: 0, pitch: 0, ...extra });
const interior = (seed = 3, floors = 2) => {
  const w = new BuildWorld();
  buildInterior(w, planInterior({ seed, theme: 'tenement', size: [16, 12], floors, site: { x: 0, z: 0 }, ground: 0 }));
  return w;
};

test('structureBoxes turns cells, edge walls and pieces into boxes', () => {
  const w = new BuildWorld();
  w.place(w.wallCells([0, 0, 0], [5, 0, 0], 4), 'stone');
  w.placePiece(w.evaluatePiece('floor', 'wood', { x: 10, y: 0.1, z: 10 }, 0));
  w.placePiece(w.evaluatePiece('roof26', 'wood', { x: 20, y: 0.5, z: 20 }, Math.PI / 2));
  const b = structureBoxes(w.serialize({ terrain: false }));
  const cells = b.filter(q => !q.pitch && q.h > 1);
  assert.equal(cells.length, 1, 'a 3 m long stone wall of cells merges into one box');
  assert.ok(Math.abs(cells[0].w * cells[0].h * cells[0].d - 3 * 2 * 0.5) < 1e-9);
  assert.ok(b.some(q => q.w === 2 && q.d === 2 && Math.abs(q.h - 0.2) < 1e-9), 'floor piece');
  const roof = b.find(q => q.pitch);
  assert.ok(roof && Math.abs(roof.pitch + Math.atan2(1, 2)) < 1e-9 && Math.abs(roof.yaw - Math.PI / 2) < 1e-3, 'roof keeps pitch and yaw');
});

test('a free wall gives a rim on each side; a ground slab gives none', () => {
  const wall = vineEdges({ boxes: [box(0, 1.5, 0, 4, 3, 0.2)] });
  assert.equal(wall.length, 2);
  assert.ok(wall.every(r => r.kind === 'rim' && Math.abs(r.y - 3) < 1e-9));
  assert.equal(vineEdges({ boxes: [box(0, 0.1, 0, 6, 0.2, 6)] }).length, 0);
});

test('a room: roof rims outside, ceiling runs inside, no vines at the seam between storeys', () => {
  const boxes = [];
  for (const y of [0.75, 2.25]) boxes.push(box(0, y, -3, 6, 1.5, 0.2), box(0, y, 3, 6, 1.5, 0.2), box(-3, y, 0, 0.2, 1.5, 6), box(3, y, 0, 0.2, 1.5, 6));
  boxes.push(box(0, 3.1, 0, 6.6, 0.2, 6.6));
  const runs = vineEdges({ boxes });
  assert.equal(runs.filter(r => r.kind === 'rim' && Math.abs(r.y - 3.2) < 1e-6).length, 4, 'roof slab rims');
  const ceil = runs.filter(r => r.kind === 'ceiling');
  assert.equal(ceil.length, 4);
  for (const r of ceil) assert.ok((r.ax + r.bx) / 2 * r.nx + (r.az + r.bz) / 2 * r.nz < 0, 'ceiling runs face into the room');
  assert.ok(!runs.some(r => Math.abs(r.y - 1.5) < 1e-6), 'no seam at 1.5 m');
});

test('strips are seeded, hang clear of the boxes and never reach the ground', () => {
  const w = interior();
  const a = previewVines(w, { seed: 9 }), b = previewVines(w, { seed: 9 }), c = previewVines(w, { seed: 10 });
  assert.ok(a.length >= 3 && a.length <= 14, `got ${a.length}`);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
  const boxes = structureBoxes(w.serialize({ terrain: false }));
  for (const s of a) {
    assert.ok(s.y - s.len > 0.05, 'above the ground');
    assert.ok(!boxes.some(q => inBox(q, s.x, s.y - s.len / 2, s.z, -0.01)), 'not inside a box');
  }
});

test('level 0 grows nothing; heavy grows more than light', () => {
  const w = interior(5, 2);
  assert.equal(previewVines(w, { level: 0 }).length, 0);
  let light = 0, heavy = 0;
  for (let s = 1; s <= 12; s++) { light += previewVines(w, { seed: s, level: 0.5, maxStrips: 999 }).length; heavy += previewVines(w, { seed: s, level: 2, maxStrips: 999 }).length; }
  assert.ok(heavy > light * 2, `light ${light}, heavy ${heavy}`);
});

test('the world preview caps each structure on its own and keeps one building steady when another changes', () => {
  const w = interior(4, 2);
  const before = previewWorldVines(w, { seed: 2 });
  buildInterior(w, planInterior({ seed: 8, theme: 'outpost', size: [16, 12], floors: 2, site: { x: 30, z: 0 }, ground: 0 }));
  const after = previewWorldVines(w, { seed: 2 });
  assert.ok(after.length > before.length);
  const near = after.filter(s => s.x < 20);
  assert.deepEqual(near, before);
  const keys = connectedStructure(w, [...w.cells.keys()].find(k => w.cells.has(k)));
  assert.ok(previewVines(w, { keys }).length <= 14);
});

test('building files carry the vines level, checked 0 to 2', () => {
  const w = new BuildWorld();
  w.place(w.wallCells([0, 0, 0], [5, 0, 0], 4), 'stone');
  assert.equal(toBuildingFile(w, { name: 'A', vines: 1.5 }).vines, 1.5);
  assert.equal(toBuildingFile(w, { name: 'A', vines: 0 }).vines, 0);
  assert.ok(!('vines' in toBuildingFile(w, { name: 'A' })));
  assert.throws(() => toBuildingFile(w, { name: 'A', vines: 3 }), /Vines/);
  assert.throws(() => toBuildingFile(w, { name: 'A', vines: -1 }), /Vines/);
  assert.ok(K(0, 0, 0) != null);
});

test('vineStrips with the same rng stream matches the game rules (rim lengths, ceiling lengths)', () => {
  const boxes = [];
  for (const y of [0.75, 2.25]) boxes.push(box(0, y, -3, 6, 1.5, 0.2), box(0, y, 3, 6, 1.5, 0.2), box(-3, y, 0, 0.2, 1.5, 6), box(3, y, 0, 0.2, 1.5, 6));
  boxes.push(box(0, 3.1, 0, 6.6, 0.2, 6.6));
  const out = vineStrips({ boxes, vines: 2 }, rng(1), { amount: 1, maxStrips: 99 });
  assert.ok(out.length > 0);
  for (const s of out) assert.ok(s.kind === 'ceiling' ? s.len <= 1.05 + 1e-9 : s.len <= 3.2 * 0.6 + 1e-9);
});
