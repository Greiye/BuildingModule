import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { BuildWorld, DECOR } from '../core/BuildWorld.js';
import { DUNGEON_PROPS, PROP_TRIS, withDungeonProps } from '../core/props.js';

test('dungeon prop slice: 12 defs, files on disk, tri budget stated', () => {
  const defs = Object.values(DUNGEON_PROPS);
  assert.equal(defs.length, 12);
  for (const d of defs) {
    assert.equal(d.rule, 'floor');
    assert.ok(d.fp[0] >= 1 && d.fp[1] >= 1 && d.h > 0 && d.tris > 0, d.name);
    assert.equal(d.scale, 0.5, `${d.name} renders at furniture scale`);
    assert.ok(existsSync(new URL('../' + d.model, import.meta.url)), d.model);
    assert.ok(existsSync(new URL('../' + d.atlas, import.meta.url)), d.atlas);
  }
  assert.equal(PROP_TRIS, defs.reduce((n, d) => n + d.tris, 0));
  assert.ok(PROP_TRIS < 7000, `slice is ${PROP_TRIS} tris`);
});

test('props place, occupy, save and reload like any decor', () => {
  const w = new BuildWorld({ decor: withDungeonProps(DECOR) });
  const pv = w.decorPreview('propChest', { cell: [0, 0, 0], normal: [0, 1, 0], ground: true, point: { x: 0.25, y: 0, z: 0.25 } });
  assert.ok(pv.valid, pv.reason);
  const d = w.placeDecor(pv);
  assert.ok(d && w.decor.size === 1 && w.occ.size > 0);
  const w2 = new BuildWorld({ decor: withDungeonProps(DECOR) });
  w2.load(w.serialize());
  assert.equal(w2.decor.size, 1);
  assert.equal([...w2.decor.values()][0].type, 'propChest');
});

test('removable: props off leaves catalog and saves intact', () => {
  assert.equal(withDungeonProps(DECOR, false), DECOR);
  const w = new BuildWorld({ decor: withDungeonProps(DECOR) });
  w.placeDecor(w.decorPreview('propBarrel', { cell: [0, 0, 0], normal: [0, 1, 0], ground: true, point: { x: 0.25, y: 0, z: 0.25 } }));
  const bare = new BuildWorld();   // no props module: unknown decor is skipped, load survives
  bare.load(w.serialize());
  assert.equal(bare.decor.size, 0);
});
