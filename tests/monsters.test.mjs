import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { BuildWorld, DECOR } from '../core/BuildWorld.js';
import { MONSTER_PROPS, MONSTER_TRIS, withMonsterProps } from '../core/monsters.js';
import { withFloor2Props } from '../core/floor2.js';
import { withRuinProps } from '../core/ruin.js';
import { withCaveProps } from '../core/cave.js';
import { buildMonsterLineup } from '../demo/monsters.js';

const withAll = decor => withMonsterProps(withFloor2Props(withRuinProps(withCaveProps(decor))));

test('monster slice: 5 defs, files on disk, GLB tris match catalog (rig/clips where present)', () => {
  const defs = Object.values(MONSTER_PROPS);
  assert.equal(defs.length, 5);
  for (const d of defs) {
    assert.equal(d.rule, 'floor');
    assert.equal(d.group, 'monsters');
    assert.ok(d.fp[0] >= 1 && d.fp[1] >= 1 && d.h > 0 && d.tris > 0 && d.scale > 0, d.name);
    const url = new URL('../' + d.model, import.meta.url);
    assert.ok(existsSync(url), d.model);
    const buf = readFileSync(url);
    assert.equal(buf.toString('ascii', 0, 4), 'glTF', d.model);
    const jsonLen = buf.readUInt32LE(12);
    const gltf = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen));
    let tris = 0;
    for (const m of gltf.meshes)
      for (const p of m.primitives) tris += gltf.accessors[p.indices].count / 3;
    assert.equal(tris, d.tris, `${d.name} tris`);
    assert.ok(!gltf.images?.length, `${d.name} textureless (flat material colours)`);
    const clips = (gltf.animations || []).map(a => a.name.split('|').pop());
    assert.deepEqual(clips.sort(), [...d.clips].sort(), `${d.name} clips`);
    if (d.clips.length) assert.ok(gltf.skins?.length >= 1, `${d.name} rig preserved`);
    else assert.ok(d.desc?.includes('pedestal'), `${d.name} procedural sentinel, dormant-pedestal note`);
  }
  assert.equal(MONSTER_TRIS, defs.reduce((n, d) => n + d.tris, 0));
  // game scale: sentinel ~1.7 m statue, brute ~2.2 m, both far under replaced Goleling tris
  assert.ok(MONSTER_PROPS.monsterSentinel.h > 1.6 && MONSTER_PROPS.monsterSentinel.h < 1.85);
  assert.ok(MONSTER_PROPS.monsterSentinelBrute.h > 2.05 && MONSTER_PROPS.monsterSentinelBrute.h < 2.4);
  assert.ok(MONSTER_PROPS.monsterSentinel.tris < 800 && MONSTER_PROPS.monsterSentinelBrute.tris < 1100);
  assert.ok(MONSTER_PROPS.monsterSporecap.h > 1.1 && MONSTER_PROPS.monsterSporecap.h < 1.6);
  assert.ok(MONSTER_PROPS.monsterScreecher.h > 1.1 && MONSTER_PROPS.monsterScreecher.h < 1.6);
  assert.ok(MONSTER_PROPS.monsterSporecapEvolved.h > MONSTER_PROPS.monsterSporecap.h);
  // license + credits filed with the assets
  assert.ok(existsSync(new URL('../assets/props/monsters/CREDITS.md', import.meta.url)));
  assert.ok(existsSync(new URL('../assets/props/monsters/LICENSE-animated-monsters.txt', import.meta.url)));
});

test('monster lineup generator: composition places, markers set, save/reload', () => {
  const w = new BuildWorld({ decor: withAll(DECOR) });
  const r = buildMonsterLineup(w);
  assert.equal(r.placed.length, 27, r.placed.join(','));
  const types = r.placed.reduce((m, t) => (m[t] = (m[t] || 0) + 1, m), {});
  for (const t of Object.keys(MONSTER_PROPS)) assert.ok(types[t] >= 1, `${t} placed`);
  assert.equal(types.monsterScreecher, 2);   // perched + flying height
  assert.equal(types.monsterSentinel, 2);    // flank + dormant on pedestal
  assert.equal(types.ruinPedestal, 1);
  const dormant = [...w.decor.values()].filter(d => d.type === 'monsterSentinel');
  assert.ok(Math.max(...dormant.map(d => d.pos.y)) > 0.8, 'one sentinel dormant on pedestal');
  assert.equal(types.floor2Golem, 1);
  assert.equal(types.floor2DarkFloor, 9);
  const bats = [...w.decor.values()].filter(d => d.type === 'monsterScreecher');
  assert.ok(Math.max(...bats.map(d => d.pos.y)) > 2, 'one screecher at flying height');
  assert.equal(w.markers.filter(m => m.kind === 'objective').length, 1);
  assert.equal(w.markers.filter(m => m.kind === 'entrance').length, 1);
  const w2 = new BuildWorld({ decor: withAll(DECOR) });
  w2.load(w.serialize());
  assert.equal(w2.decor.size, 27);
  assert.equal(w2.markers.length, 2);
});

test('removable: monsters off leaves catalog and saves intact', () => {
  assert.equal(withMonsterProps(DECOR, false), DECOR);
  const w = new BuildWorld({ decor: withAll(DECOR) });
  buildMonsterLineup(w);
  const bare = new BuildWorld();   // no monster/floor2/ruin/cave modules: unknown decor skipped
  bare.load(w.serialize());
  assert.equal(bare.decor.size, 0);
});
