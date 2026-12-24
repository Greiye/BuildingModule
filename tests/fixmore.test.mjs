import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BuildWorld, DECOR, K } from '../core/BuildWorld.js';
import { withDungeonProps } from '../core/props.js';
import { buildSeed } from '../demo/seed.js';
import { buildShowcase } from '../demo/showcase.js';
import { connectedStructure } from '../core/BuildingFile.js';
import { makeBlueprint, stampBlueprint, blueprintFootprint } from '../core/blueprint.js';
import { roofGeometry, ROOF_COLORS } from '../core/roof.js';

test('blueprint copies clicked showcase only and stamps whole building', () => {
  const w = new BuildWorld({ decor: withDungeonProps(DECOR, true) });
  buildSeed(w); buildShowcase(w);
  const keys = connectedStructure(w, K(48, 0, 5));   // inside showcase (ox=42)
  const bp = makeBlueprint(w, keys);
  assert.ok(bp.size[0] <= 14 && bp.size[1] <= 14, `size ${bp.size} — not whole scene`);
  const before = w.stats();
  const r = stampBlueprint(w, bp, { dx: 80, dz: 30 });
  const after = w.stats();
  assert.equal(r.skipped, 0);
  assert.equal(after.cells - before.cells, bp.cells.length);
  assert.equal(after.decor - before.decor, bp.decor.length);
  assert.equal(after.walls - before.walls, bp.walls.length);
  const fp = blueprintFootprint(bp, 80, 30, 0);
  assert.ok(fp.x1 - fp.x0 <= 14);
});

test('roof shingle stripes and colour choices', () => {
  const g = roofGeometry({ kind: 'gable', x0: 0, z0: 0, x1: 6, z1: 5, y: 3.5, pitch: 45 });
  assert.ok(g.stripes.length > 0, 'stripe bands present');
  assert.ok(g.slopes.length > 0);
  assert.deepEqual(ROOF_COLORS.map(c => c[0]), ['tile', 'thatch', 'slate', 'wood']);
});
