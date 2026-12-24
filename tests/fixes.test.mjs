import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BuildWorld, DECOR, K } from '../core/BuildWorld.js';
import { roofGeometry } from '../core/roof.js';
import { ComfortBuff } from '../core/comfort.js';
import { lodFar, lodState } from '../core/lod.js';
import { validateBuilding } from '../core/validate.js';
import { canAfford, spendResources, emptyStockpile } from '../core/catalog.js';
import { withDungeonProps } from '../core/props.js';
import { toBuildingFile, extractStructure, connectedStructure } from '../core/BuildingFile.js';
import { bakeFittings } from '../adapters/three/bakeFittings.js';

test('roof geometry splits slopes, gable ends and ridge cap', () => {
  const g = roofGeometry({ kind: 'gable', x0: 0, z0: 0, x1: 8, z1: 6, y: 3, pitch: 45 });
  assert.ok(g.slopes.length > 0 && g.ends.length === 18 && g.ridge.length === 18);
  assert.ok(g.tris <= 40, `tris ${g.tris}`);
  assert.equal(g.positions.length, g.slopes.length + g.stripes.length + g.ends.length + g.ridge.length);
  const hip = roofGeometry({ kind: 'hip', x0: 0, z0: 0, x1: 8, z1: 6, y: 3, pitch: 45 });
  assert.equal(hip.ends.length, 0);   // hip ends are slopes
});

test('roof add/remove is undoable, grouped with the thatch carve', () => {
  const w = new BuildWorld();
  const roof = { kind: 'gable', x0: 0, z0: 0, x1: 4, z1: 3, y: 3, pitch: 45, overhang: 0.3, color: '#c9a75a' };
  w.setRoofs([roof]);
  assert.equal(w.roofs.length, 1);
  w.undo(); assert.equal(w.roofs.length, 0);
  w.redo(); assert.equal(w.roofs.length, 1);
  w.setRoofs([]); assert.equal(w.roofs.length, 0);
  w.undo(); assert.equal(w.roofs.length, 1);
});

test('comfort buff applies, ticks and expires once', () => {
  const b = new ComfortBuff();
  assert.equal(b.apply(DECOR.barrel), null);
  assert.equal(b.active, false);
  b.apply(DECOR.bed, 60);
  assert.equal(b.active, true);
  assert.match(b.label(), /Rested/);
  assert.equal(b.tick(10), false);
  assert.equal(b.tick(100000), true);
  assert.equal(b.active, false);
  assert.equal(b.tick(10), false);
});

test('LOD distance swap helper', () => {
  assert.equal(lodState(10, 25), 'model');
  assert.equal(lodState(30, 25), 'proxy');
  assert.equal(lodFar(100, 0), false);
});

test('stockpile afford/spend with zero costs', () => {
  const stock = emptyStockpile();
  assert.equal(canAfford({ wood: 0, stone: 0, iron: 0, thatch: 0 }, stock), true);
  assert.equal(canAfford({ wood: 1 }, stock), false);
  assert.equal(spendResources({ wood: 1 }, stock), false);
  stock.wood = 3;
  assert.equal(spendResources({ wood: 2 }, stock), true);
  assert.equal(stock.wood, 1);
});

function flooredWorld() {
  const w = new BuildWorld({ decor: withDungeonProps(DECOR, true) });
  for (let x = 0; x < 8; x++) for (let z = 0; z < 8; z++) w.cells.set(K(x, 0, z), { m: 'stone', p: null });
  return w;
}

test('export embeds decor defs and roofs; extract keeps overlapping roofs only', () => {
  const w = flooredWorld();
  const pv = w.decorPreview('propChest', { cell: [2, 0, 2], normal: [0, 1, 0], point: { x: 1, y: 0.5, z: 1 } });
  assert.ok(pv.valid, pv.reason); w.placeDecor(pv);
  w.setRoofs([
    { kind: 'gable', x0: 0, z0: 0, x1: 4, z1: 4, y: 3, pitch: 45, overhang: 0.3, color: '#c9a75a' },
    { kind: 'hip', x0: 100, z0: 100, x1: 104, z1: 104, y: 3, pitch: 30, overhang: 0.3, color: '#c9a75a' },
  ]);
  const file = toBuildingFile(w, { name: 'Test', keys: connectedStructure(w, K(0, 0, 0)) });
  assert.equal(file.roofs.length, 1);
  assert.equal(file.roofs[0].pitch, 45);
  assert.equal(file.decorDefs.propChest.model, 'assets/props/dungeon/kaykit-chest.glb');
  assert.equal(file.decorDefs.propChest.tris, 728);
  assert.deepEqual(file.decorDefs.propChest.fp, [2, 2]);
  const save = extractStructure(w, connectedStructure(w, K(0, 0, 0)));
  assert.equal(save.roofs.length, 1);
});

test('bakeFittings skips GLB props (no gray placeholder box)', () => {
  const w = flooredWorld();
  const pv = w.decorPreview('propChest', { cell: [2, 0, 2], normal: [0, 1, 0], point: { x: 1, y: 0.5, z: 1 } });
  const d = w.placeDecor(pv);
  class V { toArray() { return [0, 0, 0]; } }
  const THREE = { Vector3: V, Quaternion: class { } };
  const mesh = { isMesh: true, children: [], userData: {}, geometry: { type: 'BoxGeometry', parameters: { width: 1, height: 1, depth: 1 } },
    material: { color: { getHexString: () => '888888' }, userData: {} }, matrixWorld: { decompose() {} } };
  const group = { children: [mesh], updateWorldMatrix() {} };
  const view = { syncDecor() {}, decorGroups: new Map([[d.id, group]]), world: w };
  assert.equal(bakeFittings({ THREE, view, ids: [d.id] }), null);
});

test('validation reports budget, roof and comfort state', () => {
  const empty = validateBuilding(new BuildWorld());
  assert.equal(empty.ok, false);
  assert.ok(empty.issues.some(i => /Nothing built/.test(i)));
  const w = flooredWorld();
  const pv = w.decorPreview('chair', { cell: [2, 0, 2], normal: [0, 1, 0], point: { x: 1, y: 0.5, z: 1 } });
  w.placeDecor(pv);
  w.setRoofs([{ kind: 'gable', x0: 0, z0: 0, x1: 4, z1: 4, y: 3, pitch: 45, overhang: 0.3, color: '#c9a75a' }]);
  const v = validateBuilding(w);
  assert.equal(v.stats.roofs, 1);
  assert.ok(v.stats.comfortItems >= 1);
  assert.ok(v.stats.draws > 0);
  assert.ok(!v.warnings.some(x => /No smooth roof/.test(x)));
});
