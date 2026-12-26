import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { BuildWorld, DECOR } from '../core/BuildWorld.js';
import { TAVERN_PROPS, TAVERN_TRIS, withTavernProps } from '../core/tavern.js';
import { withFloor2Props } from '../core/floor2.js';
import { buildTavern } from '../demo/tavern.js';

const withAll = decor => withTavernProps(withFloor2Props(decor));

test('tavern kit slice: 18 defs, files on disk, GLB tri counts match the catalog', () => {
  const defs = Object.values(TAVERN_PROPS);
  assert.equal(defs.length, 18);
  for (const d of defs) {
    assert.equal(d.rule, 'floor');
    assert.equal(d.group, 'tavern');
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
  assert.equal(TAVERN_TRIS, defs.reduce((n, d) => n + d.tris, 0));
  for (const [t, d] of Object.entries(TAVERN_PROPS))
    assert.ok(d.tris < 700, `${t} is ${d.tris} tris`);
  assert.ok(TAVERN_PROPS.tavernDragonHead.h > 3, 'dragon head is the centrepiece scale');
  for (const t of ['tavernPlankFloor', 'tavernStoneFloor', 'tavernTabletopSet'])
    assert.equal(TAVERN_PROPS[t].flat, true, t);
});

test('tavern generator: full composition places, markers set, save/reload', () => {
  const w = new BuildWorld({ decor: withAll(DECOR) });
  const r = buildTavern(w);
  assert.equal(r.placed.length, 39, r.placed.join(','));
  assert.ok(r.tris < 8000, `scene is ${r.tris} prop tris`);
  const types = r.placed.reduce((m, t) => (m[t] = (m[t] || 0) + 1, m), {});
  for (const t of Object.keys(TAVERN_PROPS)) assert.ok(types[t] >= 1, `${t} placed`);
  assert.equal(types.tavernDragonHead, 1);
  assert.equal(types.tavernCauldron, 1);
  assert.equal(types.floor2Bandit, 1);
  const by = t => [...w.decor.values()].find(d => d.type === t);
  // bandit behind the bar (north of counter), cauldron centre, dragon head raised east
  assert.ok(by('floor2Bandit').pos.z < by('tavernBarCounter').pos.z, 'bandit behind bar');
  assert.ok(by('tavernDragonHead').pos.y > by('tavernFireplace').pos.y, 'dragon head mounted high');
  assert.ok(by('tavernDragonHead').pos.x > by('tavernCauldron').pos.x, 'dragon fireplace east');
  assert.equal(w.markers.filter(m => m.kind === 'objective').length, 1);
  assert.equal(w.markers.filter(m => m.kind === 'entrance').length, 1);
  const w2 = new BuildWorld({ decor: withAll(DECOR) });
  w2.load(w.serialize());
  assert.equal(w2.decor.size, 39);
  assert.equal(w2.markers.length, 2);
});

test('removable: tavern off leaves catalog and saves intact', () => {
  assert.equal(withTavernProps(DECOR, false), DECOR);
  const w = new BuildWorld({ decor: withAll(DECOR) });
  buildTavern(w);
  const bare = new BuildWorld();   // no tavern/floor2 modules: unknown decor skipped
  bare.load(w.serialize());
  assert.equal(bare.decor.size, 0);
});
