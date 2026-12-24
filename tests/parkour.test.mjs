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
  for (const id of ['bar', 'pipe', 'climbPole', 'balanceBeam', 'beam', 'pole']) assert.ok([...PIECES[id].size].sort((a, b) => a - b)[1] <= 0.2, id);
  assert.ok(PIECES.log.size[1] <= vault(8));
});

test('parkour pieces go onto an ordinary house', () => {
  const w = new BuildWorld(), edges = [];
  for (let x = 0; x < 8; x++) for (let y = 0; y < 6; y++) edges.push([x, y, 0, 0]);
  assert.ok(w.place(edges, 'plaster').valid);
  const put = (id, m, hit, yaw = 0) => { const pv = w.piecePreview(id, m, hit, yaw, { snap: 'free' }); assert.ok(pv.valid, `${id}: ${pv.reason}`); assert.ok(w.placePiece(pv), id); return pv; };
  // A handhold's back lies on the wall face the cursor points at
  const hold = put('handhold', 'wood', { x: 2, y: 2.4, z: 0.075 });
  assert.ok(Math.abs(hold.aabb.min.z - 0.075) < 1e-9 && Math.abs(hold.aabb.max.z - 0.375) < 1e-9);
  put('climbPole', 'iron', { x: 0.5, y: 0, z: 0.5 });
  put('log', 'wood', { x: 2, y: 0, z: 4 });
  put('roundTower', 'stone', { x: 2, y: 0, z: 9 });
  // Two cables snap end to end, and walkers pass through them
  const low = put('zipLine', 'iron', { x: 8, y: 0.02, z: 0 }), end = low.snaps[1];
  const high = w.piecePreview('zipLine', 'iron', { x: end.x + 0.1, y: end.y + 0.1, z: end.z });
  assert.ok(high.valid && Math.hypot(high.snaps[0].x - end.x, high.snaps[0].y - end.y, high.snaps[0].z - end.z) < 1e-9);
  const hits = (x, y, z) => w.collidesBox({ x: x - 0.3, y, z: z - 0.3 }, { x: x + 0.3, y: y + 1.8, z: z + 0.3 });
  assert.ok(!hits(8, 0.5, 4));
  assert.ok(hits(0.5, 0.5, 0.6));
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
