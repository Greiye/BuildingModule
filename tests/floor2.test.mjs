import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { BuildWorld, DECOR } from '../core/BuildWorld.js';
import { FLOOR2_PROPS, FLOOR2_TRIS, withFloor2Props } from '../core/floor2.js';
import { withRuinProps } from '../core/ruin.js';
import { withCaveProps } from '../core/cave.js';
import { buildFloor2Arena } from '../demo/floor2.js';

const withAll = decor => withFloor2Props(withRuinProps(withCaveProps(decor)));

test('floor2 kit slice: 24 defs, files on disk, GLB tri counts match the catalog', () => {
  const defs = Object.values(FLOOR2_PROPS);
  assert.equal(defs.length, 24);
  for (const d of defs) {
    assert.equal(d.rule, 'floor');
    assert.equal(d.group, 'floor2');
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
    const pos = gltf.accessors[gltf.meshes[0].primitives[0].attributes.POSITION];
    assert.ok(Math.abs((pos.max[1] - pos.min[1]) - d.h) < 0.05, `${d.name} height ${pos.max[1] - pos.min[1]} vs ${d.h}`);
  }
  assert.equal(FLOOR2_TRIS, defs.reduce((n, d) => n + d.tris, 0));
  // golem is the one deliberate over-budget boss piece; everything else stays prop-sized
  for (const [t, d] of Object.entries(FLOOR2_PROPS))
    if (t !== 'floor2Golem') assert.ok(d.tris < 600, `${t} is ${d.tris} tris`);
  assert.ok(FLOOR2_PROPS.floor2Golem.h > 3 && FLOOR2_PROPS.floor2Golem.h < 3.6, 'golem boss scale');
  assert.ok(FLOOR2_PROPS.floor2Artifact.h < 0.65, 'artifact is hip-sized');
  for (const t of ['floor2DarkFloor', 'floor2Groove', 'floor2PressurePlate', 'floor2SunShaft'])
    assert.equal(FLOOR2_PROPS[t].flat, true, t);
});

test('floor2 arena generator: full composition places, markers set, save/reload', () => {
  const w = new BuildWorld({ decor: withAll(DECOR) });
  const r = buildFloor2Arena(w);
  assert.equal(r.placed.length, 42, r.placed.join(','));
  assert.ok(r.tris < 8000, `scene is ${r.tris} prop tris`);  // test composition packs every piece; over one-room budget by design
  const types = r.placed.reduce((m, t) => (m[t] = (m[t] || 0) + 1, m), {});
  for (const t of Object.keys(FLOOR2_PROPS)) assert.ok(types[t] >= 1, `${t} placed`);
  assert.equal(types.floor2Golem, 1);
  assert.equal(types.floor2Artifact, 1);
  assert.equal(types.floor2DarkFloor, 9);
  const by = t => [...w.decor.values()].find(d => d.type === t);
  // artifact centred on the pedestal, golem north of it, bandit south (scale line)
  assert.equal(by('floor2Artifact').pos.x, by('ruinPedestal').pos.x);
  assert.equal(by('floor2Artifact').pos.z, by('ruinPedestal').pos.z);
  assert.ok(by('floor2Artifact').pos.y > by('ruinPedestal').pos.y, 'artifact sits on pedestal');
  assert.ok(by('floor2Golem').pos.z < by('floor2Artifact').pos.z);
  assert.ok(by('floor2Bandit').pos.z > by('floor2Artifact').pos.z);
  assert.equal(w.markers.filter(m => m.kind === 'objective').length, 1);
  assert.equal(w.markers.filter(m => m.kind === 'entrance').length, 1);
  const w2 = new BuildWorld({ decor: withAll(DECOR) });
  w2.load(w.serialize());
  assert.equal(w2.decor.size, 42);
  assert.equal(w2.markers.length, 2);
});

test('removable: floor2 off leaves catalog and saves intact', () => {
  assert.equal(withFloor2Props(DECOR, false), DECOR);
  const w = new BuildWorld({ decor: withAll(DECOR) });
  buildFloor2Arena(w);
  const bare = new BuildWorld();   // no floor2/ruin/cave modules: unknown decor skipped
  bare.load(w.serialize());
  assert.equal(bare.decor.size, 0);
});
