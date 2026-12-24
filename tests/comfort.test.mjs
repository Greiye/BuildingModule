import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BuildWorld, DECOR, K } from '../core/BuildWorld.js';
import { useComfort, comfortItems } from '../core/comfort.js';
import { resourceCost, RESOURCE_TYPES } from '../core/catalog.js';
import { DUNGEON_PROPS } from '../core/props.js';

test('comfort is use-based: no buff without using, verb from the item', () => {
  assert.equal(useComfort(DECOR.barrel, 60), null);
  const sit = useComfort(DECOR.chair, 20);
  assert.equal(sit.verb, 'sit'); assert.ok(sit.restedMinutes > 0);
  const sleep = useComfort(DECOR.bed, 60);
  assert.equal(sleep.verb, 'sleep'); assert.ok(sleep.level > sit.level);
  assert.equal(DUNGEON_PROPS.propBed.use, 'sleep');
});

test('resource costs exist and are zero for now', () => {
  for (const def of [...Object.values(DECOR), ...Object.values(DUNGEON_PROPS)]) {
    const c = resourceCost(def);
    assert.deepEqual(Object.keys(c), RESOURCE_TYPES);
    assert.ok(Object.values(c).every(v => v === 0));
  }
  const w = new BuildWorld();
  assert.deepEqual(w.stats().resources, { wood: 0, stone: 0, iron: 0, thatch: 0 });
});

test('decor snap points include footprint corners; comfort items list placed decor', () => {
  const w = new BuildWorld();
  for (let x = 0; x < 6; x++) for (let z = 0; z < 6; z++) w.cells.set(K(x, 0, z), { m: 'plaster', p: null });
  const pv = w.decorPreview('chair', { cell: [2, 0, 2], normal: [0, 1, 0], point: { x: 1.25, y: 0.5, z: 1.25 } });
  assert.ok(pv.valid, pv.reason);
  w.placeDecor(pv);
  const pts = w.snapPointsNear(pv.pos, 1);
  assert.ok(pts.some(p => Math.abs(p.x - (pv.pos.x - 0.25)) < 1e-6), 'chair corner is a snap point');
  assert.equal(comfortItems(w).length, 1);
  assert.equal(w.stats().comfortItems, 1);
});
