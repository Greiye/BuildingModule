import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roofGeometry, roofOverCells, ROOF_PITCHES } from '../core/roof.js';
import { BuildWorld, CELL } from '../core/BuildWorld.js';

test('roof pitches snap to 30/45/60 and rise matches tan(pitch)', () => {
  assert.deepEqual(ROOF_PITCHES, [30, 45, 60]);
  for (const pitch of ROOF_PITCHES) {
    const g = roofGeometry({ kind: 'gable', x0: 0, z0: 0, x1: 8, z1: 6, y: 3, pitch, overhang: 0 });
    assert.ok(Math.abs(g.rise - Math.tan(pitch * Math.PI / 180) * 3) < 1e-9, pitch);
    assert.equal(g.positions.length % 9, 0);
  }
});

test('hip roof is a closed low-poly solid, one mesh worth of tris', () => {
  const g = roofGeometry({ kind: 'hip', x0: 0, z0: 0, x1: 10, z1: 6, y: 3, pitch: 45 });
  assert.ok(g.tris <= 12, `tris ${g.tris}`);
});

test('roofOverCells bounds footprint and wall top; roofs save/load', () => {
  const cells = [[0,0,0],[9,4,0],[0,4,7],[9,0,7]];
  const r = roofOverCells(cells, CELL, { kind: 'hip', pitch: 60 });
  assert.equal(r.y, 5 * CELL); assert.equal(r.x1, 10 * CELL); assert.equal(r.pitch, 60);
  const w = new BuildWorld(); w.roofs = [r];
  const w2 = new BuildWorld(); w2.load(w.serialize());
  assert.deepEqual(w2.roofs, [r]);
});

test('showcase cottage uses new tools beside the seed house', async () => {
  const { BuildWorld, DECOR } = await import('../core/BuildWorld.js');
  const { withDungeonProps } = await import('../core/props.js');
  const { buildSeed } = await import('../demo/seed.js');
  const { buildShowcase } = await import('../demo/showcase.js');
  const w = new BuildWorld({ decor: withDungeonProps(DECOR, true) });
  buildSeed(w); const before = w.stats();
  buildShowcase(w); const after = w.stats();
  assert.ok(after.decor > before.decor + 10);
  assert.ok(after.comfortItems > before.comfortItems);
  assert.ok(after.propTris > 3000);
  assert.equal(w.roofs.length, 1);
  assert.equal(w.roofs[0].pitch, 45);
});
