import test from 'node:test';
import assert from 'node:assert/strict';
import { BuildWorld as GridWorld, K } from '../core/BuildWorld.js';
import { buildSeed } from '../demo/seed.js';

const line = (x0, x1, y, z) => { const o = []; for (let x = x0; x <= x1; x++) o.push([x, y, z]); return o; };

test('key packing roundtrip', async () => {
  const { unK } = await import('../core/BuildWorld.js');
  for (const c of [[0, 0, 0], [-7, 3, 12], [500, 200, -900]]) assert.deepEqual(unK(K(...c)), c);
});

test('wall drag places a straight run', () => {
  const w = new GridWorld();
  const cells = w.wallCells([0, 0, 0], [5, 0, 1], 4);
  assert.equal(cells.length, 6 * 4);
  assert.ok(w.place(cells, 'wood').valid);
  assert.equal(w.cells.size, 24);
});

test('wood cantilever: 17 cells (8.5 m) hold, 18th fails', () => {
  const w = new GridWorld();
  assert.equal(w.place([], 'wood').valid, false);
  assert.ok(w.place([[0, 0, 0], [0, 1, 0]], 'wood').valid); // post: 100 → 96.875
  assert.ok(w.place(line(1, 17, 1, 0), 'wood').valid, 'arm'); // −5 per horizontal hop
  assert.equal(w.place([[18, 1, 0]], 'wood').reason, 'Not enough support');
});

test('stone barely overhangs; stone on wood fails', () => {
  const w = new GridWorld();
  w.place([[0, 0, 0], [0, 1, 0]], 'stone');
  assert.ok(w.place(line(1, 3, 1, 0), 'stone').valid);
  assert.equal(w.place([[4, 1, 0]], 'stone').reason, 'Not enough support');
  w.place([[5, 0, 5]], 'wood');
  assert.equal(w.place([[5, 1, 5]], 'stone').reason, 'Not enough support');
});

test('carving the pillar collapses the arm; undo restores it', () => {
  const w = new GridWorld();
  w.place([[0, 0, 0], [0, 1, 0]], 'stone');
  w.place(line(1, 10, 1, 0), 'wood');
  const n = w.cells.size;
  const rec = w.carve([[0, 0, 0]]);
  assert.equal(w.cells.size, 0);
  assert.equal(rec.collapsed.length, n - 1);
  assert.ok(w.undo());
  assert.equal(w.cells.size, n);
  assert.ok(w.redo()); assert.equal(w.cells.size, 0);
});

test('decor rules: floor needs support, falls when floor is carved; surface items stack', () => {
  const w = new GridWorld();
  w.place(w.stampCells('slab', [0, 0, 0]), 'wood');
  const t = w.placeDecor(w.decorPreview('table', { cell: [0, 0, 0], normal: [0, 1, 0], point: { x: 0, y: 0.5, z: 0 } }));
  assert.ok(t);
  const c = w.placeDecor(w.decorPreview('candle', { cell: [0, 0, 0], normal: [0, 1, 0], point: { x: 0.1, y: 0, z: 0.1 }, decorId: t.id }));
  assert.ok(c);
  assert.equal(w.place([[0, 1, 0]], 'wood').reason, 'Blocked by decoration');
  w.carve([[0, 0, 0]]);
  assert.equal(w.decor.size, 0); // table lost a host cell → falls, candle follows
  w.undo(); assert.equal(w.decor.size, 2);
});

test('wall + ceiling decor need faces', () => {
  const w = new GridWorld();
  w.place(w.wallCells([0, 0, 0], [3, 0, 0], 6), 'plaster');
  assert.ok(w.decorPreview('torch', { cell: [1, 3, 0], normal: [0, 0, 1], point: {} }).valid);
  assert.equal(w.decorPreview('torch', { cell: [1, 3, 0], normal: [0, 1, 0], point: {} }).valid, false);
});

test('raycast hits cells and ground', () => {
  const w = new GridWorld();
  w.place([[2, 0, 0]], 'stone');
  const h = w.raycast({ x: 0.2, y: 0.25, z: 0.25 }, { x: 1, y: 0, z: 0 });
  assert.deepEqual(h.cell, [2, 0, 0]); assert.deepEqual(h.normal, [-1, 0, 0]);
  const g = w.raycast({ x: 5, y: 3, z: 5 }, { x: 0, y: -1, z: 0 });
  assert.ok(g.ground); assert.deepEqual(g.cell, [10, -1, 10]);
});

test('seed builds with nothing collapsing; save/load roundtrip', () => {
  const w = buildSeed(new GridWorld());
  const s = w.stats();
  assert.ok(s.cells + s.walls > 600 && s.decor >= 15, JSON.stringify(s));
  const arm = []; for (let x = 19; x <= 34; x++) arm.push(K(x, 7, 4));
  assert.ok(arm.every(k => w.cells.has(k)), 'cantilever intact');
  const w2 = new GridWorld(); const r = w2.load(JSON.parse(JSON.stringify(w.serialize())));
  assert.equal(r.collapsed.length, 0); assert.equal(w2.cells.size, s.cells); assert.equal(w2.decor.size, s.decor);
});

test('edge walls: room tool, physics, carve, raycast, two-sided paint, decor, undo', async () => {
  const { EK } = await import('../core/BuildWorld.js');
  const w = new GridWorld();
  const room = w.roomEdges([0, 0, 0], [3, 0, 2], 6);
  assert.equal(room.filter(c => c.length === 4).length, (4 * 2 + 3 * 2) * 6);
  assert.ok(w.place(room.filter(c => c.length === 3), 'stone').valid);
  assert.ok(w.place(room.filter(c => c.length === 4), 'plaster').valid);
  assert.ok(w.ratio(EK(0, 6, 0, 0)) > 0.5);
  // ray from inside the room toward −z hits the inner face of the z=0 wall line
  const h = w.raycast({ x: 1.0, y: 1.2, z: 1.0 }, { x: 0, y: 0, z: -1 });
  assert.deepEqual(h.edge, [2, 2, 0, 0]); assert.deepEqual(h.normal, [0, 0, 1]);
  assert.ok(Math.abs(h.point.z - 0.075) < 1e-6);
  // torch on that face, then paint only the inner side
  const t = w.placeDecor(w.decorPreview('torch', h, 0)); assert.ok(t);
  w.paint([h.edge], '#2f8f86', 1);
  assert.deepEqual([w.walls.get(EK(2, 2, 0, 0)).p0, w.walls.get(EK(2, 2, 0, 0)).p1], [null, '#2f8f86']);
  // carving a door through the wall drops the torch; undo restores both
  w.carve(w.edgeRun([2, 1, 0, 0], 2, 4));
  assert.equal(w.walls.has(EK(2, 2, 0, 0)), false); assert.equal(w.decor.size, 0);
  w.undo(); assert.ok(w.walls.has(EK(2, 2, 0, 0))); assert.equal(w.decor.size, 1);
  // a wood wall hanging off the side of nothing fails; stacked edge walls collapse when the base goes
  assert.equal(w.place([[10, 3, 10, 0]], 'wood').reason, 'Not enough support');
  const v = new GridWorld();
  v.place(v.wallEdges([0, 0, 0], [4, 0, 0], 4), 'wood');
  const rec = v.carve(v.edgeRun([2, 0, 0, 0], 4, 1));
  assert.equal(v.walls.size, 0); assert.equal(rec.collapsed.length, 12);
  // furniture can't straddle a wall
  const f = new GridWorld();
  f.place(f.stampCells('slab', [0, 0, 0]), 'wood'); f.place([[0, 1, 0, 1], [0, 2, 0, 1]], 'wood');
  assert.equal(f.decorPreview('table', { cell: [0, 0, 0], normal: [0, 1, 0], point: {} }).reason, 'A wall is in the way');
  // save/load v2
  const w2 = new GridWorld(); w2.load(JSON.parse(JSON.stringify(w.serialize())));
  assert.equal(w2.walls.size, w.walls.size); assert.equal(w2.walls.get(EK(2, 2, 0, 0)).p1, '#2f8f86');
});

// ---------------- Valheim pieces in the same world ----------------
import { PawnBuilder } from '../core/PawnBuilder.js';
const P = (w, defId, m, x, y, z, yaw = 0) => w.placePiece(w.evaluatePiece(defId, m, { x, y, z }, yaw));

test('pieces: grounded floor, edge-to-edge snapping, blocked spot', () => {
  const w = new GridWorld();
  const pv = w.piecePreview('floor', 'wood', { x: 0, y: 0, z: 0 });
  assert.ok(pv.valid && pv.grounded); w.placePiece(pv);
  const next = w.piecePreview('floor', 'wood', { x: 1.5, y: 0, z: 0.2 });
  assert.ok(next.valid); assert.ok(Math.abs(next.pos.x - 2) < 1e-3 && Math.abs(next.pos.z) < 1e-3);
  assert.equal(w.evaluatePiece('floor', 'wood', { x: 0, y: 0.1, z: 0 }, 0).reason, 'Blocked');
});

test('pieces: Valheim spans — 4 wood beams off a core pole, 5th fails; stone pole on wood fails; collapse', () => {
  const w = new GridWorld();
  const pole = P(w, 'pole', 'core', 0, 1, 0);
  for (let i = 0; i < 4; i++) assert.ok(P(w, 'beam', 'wood', 1 + 2 * i, 2, 0), 'beam ' + i);
  assert.equal(w.evaluatePiece('beam', 'wood', { x: 9, y: 2, z: 0 }, 0).reason, 'Not enough support');
  const v = new GridWorld(); P(v, 'pole', 'wood', 0, 1, 0);
  assert.equal(v.evaluatePiece('pole', 'stone', { x: 0, y: 3, z: 0 }, 0).reason, 'Not enough support');
  const rec = w.carve([pole]);
  assert.equal(w.pieces.size, 0); assert.equal(rec.collapsed.length, 4);
  w.undo(); assert.equal(w.pieces.size, 5);
});

test('mixed: a wood beam piece holds up blocks; blocks hold up a piece; collision between kinds', () => {
  const w = new GridWorld();
  w.place([[0, 0, 0], [0, 1, 0], [0, 2, 0], [0, 3, 0]], 'stone');           // 2 m stone pillar of blocks
  const floor = P(w, 'floor', 'wood', 1.5, 2.1, 0.25);                      // piece floor cantilevered off the pillar top
  assert.ok(floor, 'piece supported by blocks');
  assert.ok(w.place([[5, 4, 0]], 'wood').valid, 'block off the piece end'); // block hanging off the piece
  assert.equal(w.place([[2, 4, 0]], 'wood').reason, 'Blocked by a piece');
  w.carve([[0, 0, 0]]);                                                     // cut the pillar base: everything falls
  assert.equal(w.pieces.size, 0); assert.equal(w.cells.size, 0);
});

test('terrain: raycast hits hills, structures ground on terrain, digging under a floor collapses it, undo', () => {
  const w = new GridWorld();
  w.sculpt({ op: 'raise', x: 0, z: 0, radius: 4, strength: 2 });
  const top = w.terrain.heightAt(0, 0); assert.ok(top > 1.9);
  const h = w.raycast({ x: 0, y: 10, z: 0 }, { x: 0, y: -1, z: 0 });
  assert.ok(h.ground && Math.abs(h.point.y - top) < 1e-3);
  const y = Math.floor(top / 0.5);
  assert.ok(w.place([[0, y, 0], [0, y + 1, 0]], 'wood').valid);
  w.sculpt({ op: 'lower', x: 0, z: 0, radius: 5, strength: 6 }, { group: 'dig' });
  assert.equal(w.cells.size, 0, 'lost ground → collapsed');
  w.undo(); assert.equal(w.cells.size, 2); assert.ok(Math.abs(w.terrain.heightAt(0, 0) - top) < 1e-6);
  const w2 = new GridWorld(); w2.load(JSON.parse(JSON.stringify(w.serialize())));
  assert.ok(Math.abs(w2.terrain.heightAt(0, 0) - top) < 1e-3);
});

test('pawn: builds over time in support order, nothing appears at once, one undo step per job', () => {
  const w = new GridWorld(), pawn = new PawnBuilder(w, { start: { x: -6, y: 0, z: 0 } });
  const room = w.roomEdges([0, 0, 0], [3, 0, 3], 4);
  assert.ok(pawn.enqueueCells(room, 'wood').valid);
  const pv = w.evaluatePiece('pole', 'core', { x: -3, y: 1, z: 0 }, 0); pawn.enqueuePiece(pv);
  assert.equal(w.cells.size + w.walls.size, 0);
  let frames = 0, maxJump = 0, last = 0;
  while (pawn.busy && frames++ < 20000) { pawn.update(1 / 30); const n = w.cells.size + w.walls.size; maxJump = Math.max(maxJump, n - last); last = n; }
  assert.ok(!pawn.busy, 'finished');
  assert.equal(w.cells.size + w.walls.size, room.length); assert.equal(w.pieces.size, 1);
  assert.equal(maxJump, 1, 'one piece at a time');
  assert.ok(frames > 300, 'took time: ' + frames);
  assert.equal(w.undoStack.length, 2); w.undo(); assert.equal(w.pieces.size, 0); w.undo(); assert.equal(w.cells.size + w.walls.size, 0);
});

test('first person: walls block, steps climb, floors hold you up, terrain follows', async () => {
  const { PlayerController } = await import('../core/PlayerController.js');
  const w = new GridWorld();
  w.place(w.wallEdges([4, 0, -4], [4, 0, 4], 4), 'stone');                 // wall on the x = 2 m line
  const pl = new PlayerController(w, { pos: { x: 0, y: 0, z: 0 } });
  for (let i = 0; i < 120; i++) pl.update(1 / 60, { forward: 0, right: 1, yaw: 0 });   // walk +x into the wall
  assert.ok(pl.pos.x < 2 - 0.2 && pl.pos.x > 1.5, 'stopped at wall: ' + pl.pos.x);
  w.place([[-2, 0, 0], [-3, 0, 0], [-3, 1, 0]], 'wood');                    // a 0.5 m step then a 1 m block
  let top = 0; for (let i = 0; i < 90; i++) { pl.update(1 / 60, { forward: 0, right: -1, yaw: 0 }); top = Math.max(top, pl.pos.y); }
  assert.ok(top >= 0.99, 'climbed the 0.5 m step and the 1 m block: ' + top);
  w.sculpt({ op: 'raise', x: 0, z: 6, radius: 3, strength: 1.5 });
  const p2 = new PlayerController(w, { pos: { x: 0, y: 5, z: 6 } });
  for (let i = 0; i < 120; i++) p2.update(1 / 60, { yaw: 0 });
  assert.ok(Math.abs(p2.pos.y - w.terrain.heightAt(0, 6)) < 0.2, 'landed on the hill');
});

// ---------------- interior generator ----------------
test('interiors: seeded, deterministic, every room reachable, furnished, with game data', async () => {
  const { planInterior, buildInterior, navGrid, navFlood } = await import('../core/InteriorGen.js');
  for (const theme of ['tenement', 'outpost', 'nest']) for (const floors of [1, 2]) {
    const opts = { seed: 1234, theme, size: [16, 12], floors, site: { x: 0, z: 0 }, ground: 0 };
    const a = planInterior(opts), b = planInterior(opts);
    assert.ok(a, `${theme} ${floors}F planned`);
    assert.deepEqual(a.items, b.items, 'same seed → same building');
    assert.ok(a.game.rooms.length >= 2 && a.game.doors.length >= a.game.rooms.length / floors - 1, 'rooms + doors');
    assert.ok(a.decor.length >= a.game.rooms.length, 'furnished');
    assert.ok(a.game.objective && a.game.entrance && a.game.nav.length === floors);
    const w = new GridWorld();
    const r = buildInterior(w, a);
    assert.ok(r.ok, r.reason);
    assert.equal(w.cells.size + w.walls.size, a.items.length, `${theme} ${floors}F: everything stands`);
    assert.ok(w.decor.size >= a.decor.length * 0.95, 'decor placed');
    const nav = navGrid(w, a.footprint, a.base), e = a.game.entrance;
    const dist = navFlood(nav, Math.floor(e.x / 0.5), Math.floor(e.z / 0.5));
    const reach = a.game.rooms.filter(rm => rm.level === 0).every(rm => { for (let x = rm.x0; x < rm.x1; x += 0.5) for (let z = rm.z0; z < rm.z1; z += 0.5) if (dist[(Math.floor(z / 0.5) - nav.z0) * nav.w + (Math.floor(x / 0.5) - nav.x0)] < Infinity) return true; return false; });
    assert.ok(reach, 'ground floor reachable in the real world too');
  }
  const other = planInterior({ seed: 99, theme: 'tenement', size: [16, 12], floors: 1, site: { x: 0, z: 0 } });
  assert.notDeepEqual(other.items, planInterior({ seed: 1234, theme: 'tenement', size: [16, 12], floors: 1, site: { x: 0, z: 0 } }).items, 'different seed → different building');
});

test('interiors: the pawn builds a generated building as one job / one undo step', async () => {
  const { planInterior, buildInterior } = await import('../core/InteriorGen.js');
  const w = new GridWorld(), pawn = new PawnBuilder(w, { start: { x: -2, y: 0, z: -2 } });
  const plan = planInterior({ seed: 7, theme: 'outpost', size: [12, 10], floors: 1, site: { x: 0, z: 0 } });
  const r = buildInterior(w, plan, { pawn });
  assert.ok(r.ok && r.queued > 100);
  assert.equal(w.cells.size + w.walls.size, 0);
  let f = 0; pawn.timeScale = 20; while (pawn.busy && f++ < 40000) pawn.update(1 / 30);
  assert.ok(!pawn.busy);
  assert.equal(w.cells.size + w.walls.size, plan.items.length);
  assert.ok(w.decor.size >= plan.decor.length * 0.9, `decor ${w.decor.size}/${plan.decor.length}`);
  const steps = w.undoStack.length; w.undo(); assert.equal(w.cells.size + w.walls.size + w.decor.size, 0, `one undo (${steps} steps)`);
});

test('piece snap modes: ghost corner lands on a world snap point', async () => {
  const { BuildWorld } = await import('../core/BuildWorld.js');
  const { Terrain } = await import('../core/Terrain.js');
  const w = new BuildWorld({ terrain: new Terrain() });
  const f = w.piecePreview('floor', 'wood', { x: 1, y: 0, z: 1 }, 0, { snap: 'grid' }); assert.ok(w.placePiece(f));
  const near = { x: 2.1, y: 0.15, z: 0.05 };
  const p = w.piecePreview('wall', 'wood', near, 0, { snap: 'point', corner: 0 });
  assert.ok(p.valid && p.target, 'snapped');
  const c = p.snaps[0]; assert.ok(Math.hypot(c.x - p.target.x, c.y - p.target.y, c.z - p.target.z) < 1e-6, 'selected corner sits on the target');
  const free = w.piecePreview('wall', 'wood', near, 0, { snap: 'free' });
  assert.equal(free.pos.x, 2.1);
  const grid = w.piecePreview('wall', 'wood', near, 0, { snap: 'grid' });
  assert.equal(grid.pos.x % 0.5, 0);
});
