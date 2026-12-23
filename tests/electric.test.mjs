import test from 'node:test';
import assert from 'node:assert/strict';
import { BuildWorld, K } from '../core/BuildWorld.js';
import { PowerGrid } from '../core/Electric.js';
import { PowerRuntime } from '../core/PowerRuntime.js';
import { PawnBuilder } from '../core/PawnBuilder.js';
import { toBuildingFile, connectedStructure } from '../core/BuildingFile.js';
import { buildSeed } from '../demo/seed.js';

const UP = [0, 1, 0];
const onGround = (w, type, x, z, r = 0) => w.placeDecor(w.decorPreview(type, { ground: true, cell: [0, -1, 0], normal: UP, point: { x, y: 0, z } }, r));
const onWall = (w, type, edge, n) => w.placeDecor(w.decorPreview(type, { edge, cell: [0, 0, 0], normal: n, point: { x: 0, y: 0, z: 0 } }));
const groundWire = (w, x0, x1, z) => w.placeWires(w.wirePreview(w.wireLine([x0, 0, z], [x1, 0, z], UP), UP));
/** generator at cells x 0..1, z 0..1 and a ground wire along z = 2 from x 0 to `len`. */
function yard(len = 8) {
  const w = new BuildWorld(), g = new PowerGrid(w);
  const gen = onGround(w, 'generator', 0.5, 0.5);
  groundWire(w, 0, len, 2);
  return { w, g, gen };
}

test('wires connect a generator to a light; cutting the wire darkens it; undo restores', () => {
  const { w, g, gen } = yard();
  assert.ok(gen, 'generator placed');
  const lamp = onGround(w, 'floodlight', 8 * 0.5 + 0.25, 3 * 0.5 + 0.25);   // cell (8, 0, 3), next to wire (8, 0, 2)
  assert.ok(lamp);
  assert.equal(g.describe(lamp.id), 'on');
  assert.ok(g.lit(lamp.id));
  assert.equal(g.netOf(lamp.id).demand, 300);
  w.removeWires([[4, 0, 2]]);
  assert.equal(g.describe(lamp.id), 'no power');
  assert.equal(g.nets.filter(n => n.devices.length).length, 2, 'split into two networks');
  assert.ok(w.undo());
  assert.ok(g.lit(lamp.id));
  // wire validation
  assert.equal(w.wirePreview([[30, 5, 30]], UP).reason, 'Wire needs a floor, wall or ceiling to run on');
  assert.equal(w.wirePreview([[0, 0, 2]], UP).reason, 'Already wired');
});

test('switch cuts the loads behind it; breaker trips on overload and resets', () => {
  const w = new BuildWorld(), g = new PowerGrid(w), nS = [0, 0, -1];
  w.place(w.wallEdges([0, 0, 4], [10, 0, 4], 4), 'stone');        // wall on grid line z = 4
  const gen = onGround(w, 'generator', 0.5, 1.25);                  // cells x 0..1, z 1..2
  for (const [x0, x1] of [[0, 2], [4, 5], [7, 9]]) groundWire(w, x0, x1, 3);
  const brk = onWall(w, 'breaker', [3, 0, 4, 0], nS);               // its cell (3, 0, 3) bridges the gaps
  const sw = onWall(w, 'switch', [6, 0, 4, 0], nS);
  const fl = x => onGround(w, 'floodlight', x * 0.5 + 0.25, 1.25);  // cell (x, 0, 2), beside the run
  const lamps = [fl(8), fl(9)];
  assert.ok(gen && brk && sw && lamps.every(Boolean));
  assert.ok(lamps.every(l => g.lit(l.id)));
  const c = g.circuits(), ids = lamps.map(l => l.id).sort();
  assert.deepEqual(c.controls.find(x => x.id === sw.id).cuts.sort(), ids);
  assert.deepEqual(c.controls.find(x => x.id === brk.id).cuts.sort(), ids);
  g.toggle(sw.id);
  assert.equal(g.describe(sw.id), 'off');
  assert.ok(lamps.every(l => g.describe(l.id) === 'no power'));
  g.toggle(sw.id);
  assert.ok(lamps.every(l => g.lit(l.id)));
  // overload: 5 floodlights + a wall lamp downstream = 1540 W > 1500 W
  let trips = null; w.on('power', e => { if (e.tripped.length) trips = e.tripped; });
  const extra = [fl(4), fl(5), fl(7)];
  assert.equal(trips, null, '1500 W is within the rating');
  extra.push(onWall(w, 'walllamp', [8, 0, 4, 0], nS));
  assert.ok(trips, 'breaker tripped');
  assert.equal(trips[0].id, brk.id); assert.equal(trips[0].load, 1540);
  assert.equal(g.describe(brk.id), 'tripped');
  assert.ok(lamps.every(l => !g.lit(l.id)));
  for (const d of extra) w.removeDecor(d.id);
  g.toggle(brk.id);   // reset
  assert.equal(g.describe(brk.id), 'closed');
  assert.ok(lamps.every(l => g.lit(l.id)));
});

test('batteries carry the load when the generator stops, solar follows the sun, mains can be cut', () => {
  const { w, g, gen } = yard();
  const bat = onGround(w, 'battery', 2 * 0.5 + 0.25, 1 * 0.5 + 0.25);
  const sol = onGround(w, 'solar', 4 * 0.5, 1 * 0.5);
  const lamp = onGround(w, 'floodlight', 8 * 0.5 + 0.25, 3 * 0.5 + 0.25);
  assert.ok(bat && sol && lamp);
  assert.match(g.describe(bat.id), /charging/);
  g.setSun(0);
  g.toggle(gen.id);                                     // generator off, night: battery only
  assert.match(g.describe(bat.id), /discharging/);
  assert.ok(g.lit(lamp.id));
  const before = bat.charge ?? 300000;
  for (let i = 0; i < 10; i++) g.tick(1);
  assert.ok(Math.abs((before - bat.charge) - 3000) < 1, 'drained 300 W × 10 s');
  bat.charge = 0; g.tick(1);                            // flat battery → dark
  assert.equal(g.describe(lamp.id), 'no power');
  g.setSun(1); assert.equal(g.describe(lamp.id), 'on'); // 600 W solar covers 300 W
  // brownout: 3 × 300 = 900 W on 600 W solar
  onGround(w, 'floodlight', 7 * 0.5 + 0.25, 3 * 0.5 + 0.25); onGround(w, 'floodlight', 6 * 0.5 + 0.25, 3 * 0.5 + 0.25);
  assert.equal(g.netOf(lamp.id).status, 'brownout');
  assert.equal(g.describe(lamp.id), 'dim');
  // mains
  const w2 = new BuildWorld(), g2 = new PowerGrid(w2);
  w2.place(w2.wallEdges([0, 0, 4], [6, 0, 4], 4), 'stone');
  const m = onWall(w2, 'mains', [2, 1, 4, 0], [0, 0, -1]), l2 = onWall(w2, 'walllamp', [3, 1, 4, 0], [0, 0, -1]);
  w2.placeWires(w2.wirePreview(w2.wireLine([2, 1, 3], [3, 1, 3], [0, 0, -1]), [0, 0, -1]));
  assert.ok(g2.lit(l2.id) && m);
  g2.setMains(false); assert.ok(!g2.lit(l2.id));
});

test('cable inside walls carries power; knocking out the wall takes the wires and the light with it', () => {
  const w = new BuildWorld(), g = new PowerGrid(w);
  const room = w.roomEdges([0, 0, 0], [7, 0, 7], 4);
  w.place(room.filter(c => c.length === 3), 'stone'); w.place(room.filter(c => c.length === 4), 'wood');
  const walls = room.filter(c => c.length === 4);
  w.setWired(walls);                                    // the whole perimeter is wired
  assert.equal(w.stats().wired, walls.length);
  const mains = onWall(w, 'mains', [0, 2, 3, 1], [1, 0, 0]);
  const lamp = onWall(w, 'walllamp', [8, 2, 4, 1], [-1, 0, 0]);
  assert.ok(mains && lamp);
  assert.ok(g.lit(lamp.id), 'power through the walls');
  w.setWired(walls.filter(c => c[3] === 0), false);    // strip the two x-running walls → west and east walls separate
  assert.ok(!g.lit(lamp.id));
  w.setWired(walls);
  // surface wire on the east wall above the lamp, then knock out those wall columns
  w.placeWires(w.wirePreview([[7, 4, 2]], [-1, 0, 0]));
  assert.equal(w.wires.size, 1);
  const rec = w.carve(walls.filter(c => c[3] === 1 && c[0] === 8 && (c[2] === 2 || c[2] === 4)));
  assert.equal(w.wires.size, 0, 'wire fell with its wall');
  assert.equal(rec.cut.length, 1);
  assert.ok(!w.decor.has(lamp.id), 'lamp fell');
  assert.ok(w.undo()); assert.equal(w.wires.size, 1); assert.ok(g.lit(lamp.id));
});

test('shutter doors open when powered and stop blocking', () => {
  const { w, g } = yard();
  const door = onGround(w, 'shutter', 5 * 0.5, 3 * 0.5 + 0.25);   // cells x 4..5, z 3, next to the wire at z 2
  assert.ok(door);
  assert.equal(door.open, true);
  const box = [{ x: 2.05, y: 0.2, z: 1.55 }, { x: 2.45, y: 1.6, z: 1.7 }];
  assert.equal(w.collidesBox(...box), false);
  w.removeWires([[1, 0, 2]]);
  assert.equal(door.open, false);
  assert.equal(w.collidesBox(...box), true);
});

test('save / load keeps wires, wired walls and device state, still as build-world v3', () => {
  const w = new BuildWorld(); buildSeed(w); const g = new PowerGrid(w);
  const sw = [...w.decor.values()].find(d => d.type === 'switch');
  g.toggle(sw.id);
  const s = JSON.parse(JSON.stringify(w.serialize()));
  assert.equal(s.version, 3);
  assert.equal(s.wires.length, 32); assert.equal(s.wired.length, 1);
  const w2 = new BuildWorld(), g2 = new PowerGrid(w2); w2.load(s);
  assert.equal(w2.wires.size, 32);
  assert.equal(g2.describe(sw.id), 'off');
  const lamps = [...w2.decor.values()].filter(d => d.type === 'walllamp');
  assert.ok(lamps.every(d => !g2.lit(d.id)));
  g2.toggle(sw.id); assert.ok(lamps.every(d => g2.lit(d.id)));
});

test('starter cottage: every device is powered, the switch and breaker control the lamps', () => {
  const w = new BuildWorld(); buildSeed(w); const g = new PowerGrid(w);
  const devs = [...w.decor.values()].filter(d => w.decorDefs[d.type].elec);
  assert.equal(devs.length, 9);
  assert.equal(g.nets.filter(n => n.devices.length).length, 1);
  assert.ok(devs.every(d => g.level(d.id) === 1));
  const c = g.circuits(), lamps = devs.filter(d => d.type === 'walllamp').map(d => d.id).sort();
  for (const k of ['switch', 'breaker']) assert.deepEqual(c.controls.find(x => x.kind === k).cuts.sort(), lamps);
});

test('pawn lays wire one piece at a time, one undo step', () => {
  const w = new BuildWorld(), g = new PowerGrid(w), pawn = new PawnBuilder(w, { start: { x: 0, y: 0, z: 0 } });
  onGround(w, 'generator', 0.5, 0.5);
  const lamp = onGround(w, 'floodlight', 6 * 0.5 + 0.25, 3 * 0.5 + 0.25);
  const pv = w.wirePreview(w.wireLine([0, 0, 2], [6, 0, 2], UP), UP);
  pawn.enqueueWires(pv);
  assert.equal(w.wires.size, 0);
  assert.equal(pawn.plan().wires.length, 6);
  let steps = 0, seen = new Set();
  while (pawn.busy && steps++ < 2000) { pawn.update(0.1); seen.add(w.wires.size); }
  assert.equal(w.wires.size, 7);
  assert.ok(seen.size >= 5, 'appeared gradually');
  assert.ok(g.lit(lamp.id));
  const before = w.undoStack.length; w.undo(); assert.equal(w.wires.size, 0); assert.equal(w.undoStack.length, before - 1);
  pawn.enqueueWired([[0, 0, 0, 0]]); assert.equal(pawn.busy, false, 'nothing to wire there');
});

test('building file carries the wiring and a circuit table the game runtime can drive', () => {
  const w = new BuildWorld(); buildSeed(w); new PowerGrid(w);
  const keys = connectedStructure(w, K(0, 0, 0));
  const file = toBuildingFile(w, { name: 'Cottage', keys });
  assert.equal(file.world.version, 3);
  assert.ok(file.world.wires.length >= 20, 'house + yard wires');
  assert.equal(file.world.wired.length, 1);
  assert.equal(file.power.format, 'build-power');
  // picking the cottage brings ground devices within 1 m of it (the generator), not the rest of the yard
  assert.deepEqual(file.power.devices.map(d => d.type).sort(), ['breaker', 'generator', 'switch', 'walllamp', 'walllamp']);
  const all = toBuildingFile(w, { name: 'Yard' });
  assert.equal(all.power.devices.length, 9); assert.equal(all.world.wires.length, 32);
  const rt = new PowerRuntime(file.power), lamp = file.power.devices.find(d => d.type === 'walllamp'), sw = file.power.devices.find(d => d.kind === 'switch');
  const events = []; rt.on(e => events.push(e));
  assert.ok(rt.powered(lamp.id));
  rt.setControl(sw.id, false);
  assert.ok(!rt.powered(lamp.id));
  assert.ok(events.some(e => e.id === lamp.id && !e.powered));
  rt.setControl(sw.id, true);
  for (const d of file.power.devices) if (d.kind === 'source' || d.kind === 'solar' || d.kind === 'battery') rt.destroy(d.id);
  assert.ok(!rt.powered(lamp.id), 'no sources left');
});

test('PowerRuntime: use, breaker trips, generator off and on, snapshots, and events only on change', () => {
  const dev = (id, kind, x = {}) => ({ id, type: kind, kind, net: 0, watts: 0, on: true, pos: { x: 0, y: 0, z: 0 }, yaw: 0, ...x });
  const table = { devices: [dev(1, 'source', { watts: 1000 }), dev(2, 'breaker', { rating: 500 }), dev(3, 'switch', { on: false }), dev(4, 'load', { watts: 300 }), dev(5, 'load', { watts: 300 }), dev(6, 'button', { on: false, hold: 2 }), dev(7, 'load', { watts: 100 })],
    controls: [{ id: 2, kind: 'breaker', cuts: [4, 5] }, { id: 3, kind: 'switch', cuts: [5] }, { id: 6, kind: 'button', cuts: [7] }], nets: [{ id: 0, supply: 1000, demand: 700 }] };
  const p = new PowerRuntime(table), seen = []; p.on((e) => seen.push(e.id));
  const lit = () => [4, 5, 7].filter((i) => p.powered(i));
  assert.deepEqual(lit(), [4]);
  p.use(3);
  assert.deepEqual(lit(), [], '600 W behind a 500 W breaker trips it');
  assert.equal(p.closed(2), false); assert.equal(p.closed(3), true);
  p.use(3); p.use(2); assert.deepEqual(lit(), [4], 'reset with the switch off');
  p.use(6); assert.deepEqual(lit(), [4, 7]); p.update(1); assert.deepEqual(lit(), [4, 7]); p.update(1.1); assert.deepEqual(lit(), [4]);
  seen.length = 0; p.update(5); p.setControl(2, true); assert.deepEqual(seen, [], 'nothing changed, nobody told');
  p.use(1); assert.deepEqual(lit(), []); assert.equal(p.closed(1), false);
  const late = new PowerRuntime(table); late.restore(JSON.parse(JSON.stringify(p.snapshot()))); assert.equal(late.powered(4), false); assert.equal(late.closed(1), false);
  p.use(1); assert.deepEqual(lit(), [4]);
  p.destroy(1); assert.deepEqual(lit(), []); assert.equal(p.use(1), false, 'a wrecked generator does not restart');
});

test('PowerRuntime: a generator exported switched off supplies its network once started; losing one of two browns out', () => {
  const dev = (id, kind, x) => ({ id, type: kind, kind, net: 0, watts: 0, on: true, ...x });
  const p = new PowerRuntime({ devices: [dev(1, 'source', { watts: 100, on: false }), dev(2, 'load', { watts: 100 }), dev(3, 'source', { watts: 50, on: false })], controls: [], nets: [{ id: 0, supply: 0, demand: 100 }] });
  assert.equal(p.level(2), 0); p.use(1); assert.equal(p.level(2), 1); p.use(3); p.destroy(1); assert.equal(p.level(2), 0.5);
});
