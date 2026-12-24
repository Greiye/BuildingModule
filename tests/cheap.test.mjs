import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BuildWorld, K, EK } from '../core/BuildWorld.js';
import { makeBlueprint, stampBlueprint, blueprintFootprint } from '../core/blueprint.js';
import { detectRooms } from '../core/rooms.js';
import { upgradeTier, nextTier } from '../core/tiers.js';
import { floorVisible, zoomTarget, inertiaStep } from '../core/camera.js';
import { validateBuilding } from '../core/validate.js';

function cottage(w, ox = 0) {
  const room = w.roomEdges([ox, 0, 0], [ox + 7, 0, 5], 4);
  w.place(room.filter(c => c.length === 3), 'stone');
  w.place(room.filter(c => c.length === 4), 'wood');
  const floor = (type, x, z) => w.placeDecor(w.decorPreview(type,
    { cell: [ox + x, 0, z], normal: [0, 1, 0], point: { x: (ox + x) * 0.5, y: 0.5, z: z * 0.5 } }));
  floor('bed', 6, 2); floor('chair', 1, 4); floor('table', 3, 4);
  w.placeDecor(w.decorPreview('torch', { edge: [ox, 3, 2, 1], cell: [0, 0, 0], normal: [1, 0, 0], point: { x: 0, y: 0, z: 0 } }));
  w.roofs = [{ kind: 'gable', x0: ox * 0.5, z0: 0, x1: (ox + 8) * 0.5, z1: 3, y: 2.5, pitch: 45, overhang: 0.3, color: '#a85a3f' }];
  return w;
}

test('blueprint copy + stamp offset duplicates structure, decor, roof; undoable', () => {
  const w = cottage(new BuildWorld());
  const bp = makeBlueprint(w, null, 'test');
  assert.ok(bp.cells.length && bp.walls.length && bp.decor.length >= 4 && bp.roofs.length === 1);
  const before = w.stats();
  const r = stampBlueprint(w, bp, { dx: 20, dz: 0 });
  assert.ok(r.cells > 0 && r.decor >= 4 && r.roofs === 1);
  assert.ok(w.cells.has(K(20, 0, 0)));
  assert.equal(w.roofs.length, 2);
  assert.ok(w.stats().decor > before.decor);
  w.undo();
  assert.equal(w.roofs.length, 1);
  assert.ok(!w.cells.has(K(20, 0, 0)));
});

test('blueprint rotate 90 swaps footprint and lands cells rotated', () => {
  const w = cottage(new BuildWorld());
  const bp = makeBlueprint(w, null);
  const f0 = blueprintFootprint(bp, 30, 0, 0), f1 = blueprintFootprint(bp, 30, 0, 1);
  assert.equal(f0.x1 - f0.x0, f1.z1 - f1.z0);
  assert.equal(f0.z1 - f0.z0, f1.x1 - f1.x0);
  const r = stampBlueprint(w, bp, { dx: 30, dz: 10, rot: 1 });
  assert.ok(r.cells > 0 && r.walls > 0);
  assert.ok(w.cells.has(K(30 - 1, 0, 10)));   // rotated floor corner lands in footprint
});

test('room recipes: bedroom + dining detected, validate reports them', () => {
  const w = cottage(new BuildWorld());
  const rooms = detectRooms(w);
  const ids = Object.fromEntries(rooms.map(r => [r.id, r.count]));
  assert.equal(ids.bedroom, 1);   // bed + torch light
  assert.equal(ids.dining, 1);    // table + chair (chair consumed by dining, not lounge: no hearth)
  const v = validateBuilding(w);
  assert.ok(v.rooms.length >= 2 && v.stats.rooms >= 2);
});

test('tier upgrade in place: wood->core, plaster->brick, iron stays; undoable, cost 0', () => {
  assert.equal(nextTier('wood'), 'core');
  assert.equal(nextTier('iron'), null);
  const w = cottage(new BuildWorld());
  const keys = [...w.cells.keys(), ...w.walls.keys()];
  const r = upgradeTier(w, keys);
  assert.ok(r.changed > 0 && r.cost === 0);
  assert.ok([...w.walls.values()].every(c => c.m === 'core'));
  assert.ok([...w.cells.values()].every(c => c.m === 'marble'));   // stone floor -> marble
  w.undo();
  assert.ok([...w.walls.values()].every(c => c.m === 'wood'));
});

test('camera helpers: floor visibility, zoom-to-cursor, inertia decay', () => {
  assert.equal(floorVisible(2.9, 0), true);
  assert.equal(floorVisible(3.1, 0), false);
  assert.equal(floorVisible(99, null), true);
  const t = zoomTarget({ x: 0, y: 0, z: 0 }, { x: 10, y: 0, z: 0 }, 20, 10);
  assert.equal(t.x, 5);
  const [applied, next] = inertiaStep(2, 0.016);
  assert.ok(applied > 0 && next < 2 && next > 0);
});
