import test from 'node:test';
import assert from 'node:assert/strict';
import { BuildWorld, STAMPS, PIECES, CELL, K, EK } from '../core/BuildWorld.js';
import { toBuildingFile } from '../core/BuildingFile.js';
import { planInterior, buildInterior } from '../core/InteriorGen.js';
import { buildParkourYard } from '../demo/parkour.js';

const parkour = Object.entries(STAMPS).filter(([, s]) => s.group === 'parkour');
const column = (id, x) => new Set(new BuildWorld().stampCells(id, [0, 0, 0]).filter((c) => c[0] === x).map((c) => c[1]));

test('every parkour stamp stands on its own in every material and rotation', () => {
  assert.equal(parkour.length, 9);
  for (const [id, s] of parkour) {
    assert.ok(s.moves, id);
    for (const m of ['wood', 'stone', 'brick', 'plaster', 'marble', 'iron']) for (let r = 0; r < 4; r++) {
      const w = new BuildWorld(), chk = w.place(w.stampCells(id, [0, 0, 0], r), m);
      assert.ok(chk.valid, `${id} ${m} r${r}: ${chk.reason}`);
      assert.equal(chk.rec.collapsed.length, 0, `${id} ${m} collapses`);
    }
  }
});

test('obstacle heights match the parkour agility table', () => {
  const top = (id) => STAMPS[id].size[1] * CELL, vault = (r) => 0.8 + 0.03 * (r - 1);
  assert.ok(top('lowWall') <= vault(8) && top('lowWall') > vault(7));
  assert.ok(top('vaultBox') <= vault(8) && STAMPS.vaultBox.size[2] * CELL <= 1.2);
  assert.equal(top('highWall'), 4);
  // 1 m clear under the gate; a sill at 1 m and a 1.5 m opening in the window
  const gate = column('slideGate', 0);
  assert.ok(!gate.has(0) && !gate.has(1) && gate.has(2));
  const window = column('vaultWindow', 0);
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((y) => window.has(y)), [true, true, false, false, false, true]);
  for (const id of ['bar', 'climbPole']) assert.ok([...PIECES[id].size].sort((a, b) => a - b)[1] <= 0.2, id);
});

test('outside stairs of generated buildings rise one block at a time to the upper door', () => {
  for (const theme of ['tenement', 'outpost', 'nest']) for (const size of [[12, 10], [16, 12]]) {
    const plan = planInterior({ seed: 5, theme, size, floors: 2, site: { x: 0, z: 0 }, ground: 0 });
    const w = new BuildWorld(); assert.ok(buildInterior(w, plan).ok);
    const height = (x) => { let y = 0; while (w.has(K(x, y, size[1]))) y++; return y; };
    let x = 0; for (; height(x) > 0; x++) assert.equal(height(x), Math.min(x + 1, 8), `${theme} column ${x}`);
    for (const i of [x - 1, x - 2]) assert.ok([8, 9, 10, 11].every((y) => !w.has(EK(i, y, size[1], 0))), `${theme}: door at the top`);
  }
});

test('the parkour yard builds whole and exports in the same format', () => {
  const w = new BuildWorld(), { missed, stations } = buildParkourYard(w);
  assert.deepEqual(missed, []);
  const f = JSON.parse(JSON.stringify(toBuildingFile(w, { name: 'Parkour yard', front: '-z' })));
  assert.equal(f.version, 1);
  assert.equal(f.world.version, 3);
  assert.equal(f.world.markers.filter((m) => m.kind === 'station').length, stations);
  for (const [, id] of f.world.pieces) assert.ok(PIECES[id], id);
  assert.ok(f.world.cells.every((c) => c.length <= 5));   // no block shapes, which other readers skip
  const back = new BuildWorld(); back.load(f.world);
  assert.equal(back.cells.size, w.cells.size);
  assert.equal(back.pieces.size, w.pieces.size);
});
