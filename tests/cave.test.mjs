import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { BuildWorld, DECOR } from '../core/BuildWorld.js';
import { CAVE_PROPS, CAVE_TRIS, withCaveProps } from '../core/cave.js';
import { buildCaveEntrance } from '../demo/cave.js';

test('cave prop slice: 5 defs, files on disk, GLB tri counts match the catalog', () => {
  const defs = Object.values(CAVE_PROPS);
  assert.equal(defs.length, 5);
  for (const d of defs) {
    assert.equal(d.rule, 'floor');
    assert.ok(d.fp[0] >= 1 && d.fp[1] >= 1 && d.h > 0 && d.tris > 0, d.name);
    const url = new URL('../' + d.model, import.meta.url);
    assert.ok(existsSync(url), d.model);
    // parse the GLB JSON chunk and check the stated tris against the index accessor
    const buf = readFileSync(url);
    assert.equal(buf.toString('ascii', 0, 4), 'glTF', d.model);
    const jsonLen = buf.readUInt32LE(12);
    const gltf = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen));
    const idx = gltf.accessors[gltf.meshes[0].primitives[0].indices];
    assert.equal(idx.count / 3, d.tris, `${d.name} tris`);
    assert.ok(gltf.meshes[0].primitives[0].attributes.COLOR_0 != null, `${d.name} vertex colours`);
  }
  assert.equal(CAVE_TRIS, defs.reduce((n, d) => n + d.tris, 0));
  assert.ok(CAVE_TRIS < 2500, `slice is ${CAVE_TRIS} tris`);
});

test('cave entrance generator: full composition places, marker set, terrain shaped', () => {
  const w = new BuildWorld({ decor: withCaveProps(DECOR) });
  const r = buildCaveEntrance(w);
  assert.equal(r.placed.length, 17, r.placed.join(','));
  assert.ok(r.tris < 5000, `scene is ${r.tris} prop tris (per-room budget)`);
  const types = r.placed.reduce((m, t) => (m[t] = (m[t] || 0) + 1, m), {});
  assert.deepEqual(types, { caveTunnel: 1, caveFacade: 1, caveVines: 1, fernCluster: 10, mossBoulder: 4 });
  // facade and tunnel share the mouth centre x; tunnel abuts behind the facade
  const by = t => [...w.decor.values()].find(d => d.type === t);
  assert.equal(by('caveFacade').pos.x, by('caveTunnel').pos.x);
  assert.ok(by('caveTunnel').pos.z < by('caveFacade').pos.z);
  assert.equal(w.markers.filter(m => m.kind === 'entrance').length, 1);
  // path flat, mounds raised either side of it
  assert.ok(w.terrain.heightAt(r.x, r.z) < 0.15, 'path flat');
  assert.ok(w.terrain.heightAt(r.x - 3.7, -8.8) > 0.8, 'left mound');
  assert.ok(w.terrain.heightAt(r.x + 3.7, -8.8) > 0.8, 'right mound');
  // save / reload round-trip
  const w2 = new BuildWorld({ decor: withCaveProps(DECOR) });
  w2.load(w.serialize());
  assert.equal(w2.decor.size, 17);
  assert.equal(w2.markers.length, 1);
});

test('removable: cave off leaves catalog and saves intact', () => {
  assert.equal(withCaveProps(DECOR, false), DECOR);
  const w = new BuildWorld({ decor: withCaveProps(DECOR) });
  buildCaveEntrance(w);
  const bare = new BuildWorld();   // no cave module: unknown decor skipped, load survives
  bare.load(w.serialize());
  assert.equal(bare.decor.size, 0);
});
