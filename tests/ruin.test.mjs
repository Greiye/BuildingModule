import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { BuildWorld, DECOR } from '../core/BuildWorld.js';
import { RUIN_PROPS, RUIN_TRIS, withRuinProps } from '../core/ruin.js';
import { withCaveProps } from '../core/cave.js';
import { buildRuinCourtyard } from '../demo/ruin.js';

const withAll = decor => withRuinProps(withCaveProps(decor));

test('ruin kit slice: 14 defs, files on disk, GLB tri counts match the catalog', () => {
  const defs = Object.values(RUIN_PROPS);
  assert.equal(defs.length, 14);
  for (const d of defs) {
    assert.equal(d.rule, 'floor');
    assert.equal(d.group, 'ruin');
    assert.ok(d.fp[0] >= 1 && d.fp[1] >= 1 && d.h > 0 && d.tris > 0, d.name);
    const url = new URL('../' + d.model, import.meta.url);
    assert.ok(existsSync(url), d.model);
    const buf = readFileSync(url);
    assert.equal(buf.toString('ascii', 0, 4), 'glTF', d.model);
    const jsonLen = buf.readUInt32LE(12);
    const gltf = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen));
    const idx = gltf.accessors[gltf.meshes[0].primitives[0].indices];
    assert.equal(idx.count / 3, d.tris, `${d.name} tris`);
    assert.ok(gltf.meshes[0].primitives[0].attributes.COLOR_0 != null, `${d.name} vertex colours`);
    assert.ok(!gltf.images?.length, `${d.name} textureless (vertex-colour seam)`);
  }
  assert.equal(RUIN_TRIS, defs.reduce((n, d) => n + d.tris, 0));
  assert.ok(RUIN_TRIS < 2600, `slice is ${RUIN_TRIS} tris`);
  // flat pieces carry no occupancy, so other decor can stand on them
  for (const t of ['ruinFloorGrid', 'ruinFloorFlag', 'ruinGrassTile', 'ruinDais', 'ruinTealPool'])
    assert.equal(RUIN_PROPS[t].flat, true, t);
});

test('ruin courtyard generator: full composition places, markers set, save/reload', () => {
  const w = new BuildWorld({ decor: withAll(DECOR) });
  const r = buildRuinCourtyard(w);
  assert.equal(r.placed.length, 36, r.placed.join(','));
  assert.ok(r.tris < 5500, `scene is ${r.tris} prop tris`);
  const types = r.placed.reduce((m, t) => (m[t] = (m[t] || 0) + 1, m), {});
  for (const t of Object.keys(RUIN_PROPS)) assert.ok(types[t] >= 1, `${t} placed`);
  assert.equal(types.ruinGoldenStatue, 1);
  assert.equal(types.ruinDais, 1);
  assert.equal(types.ruinArch, 1);
  // statue centred on the dais, arch north of it
  const by = t => [...w.decor.values()].find(d => d.type === t);
  assert.equal(by('ruinGoldenStatue').pos.x, by('ruinDais').pos.x);
  assert.equal(by('ruinGoldenStatue').pos.z, by('ruinDais').pos.z);
  assert.ok(by('ruinArch').pos.z < by('ruinDais').pos.z);
  assert.equal(w.markers.filter(m => m.kind === 'objective').length, 1);
  assert.equal(w.markers.filter(m => m.kind === 'entrance').length, 1);
  const w2 = new BuildWorld({ decor: withAll(DECOR) });
  w2.load(w.serialize());
  assert.equal(w2.decor.size, 36);
  assert.equal(w2.markers.length, 2);
});

test('removable: ruin off leaves catalog and saves intact', () => {
  assert.equal(withRuinProps(DECOR, false), DECOR);
  const w = new BuildWorld({ decor: withAll(DECOR) });
  buildRuinCourtyard(w);
  const bare = new BuildWorld();   // no ruin/cave modules: unknown decor skipped, load survives
  bare.load(w.serialize());
  assert.equal(bare.decor.size, 0);
});
