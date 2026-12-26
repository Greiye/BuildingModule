// Software render of the monster lineup test composition (headless WebGL is policy-blocked in
// the agent environment; this rasterizes the exact BuildWorld placement + GLB geometry to
// verify composition/palette/silhouette — it is NOT a sandbox screenshot).
// Usage: node tools/render-floor2.mjs [outDir]  → monsters-front.png, monsters-side.png
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { BuildWorld, DECOR } from '../core/BuildWorld.js';
import { withFloor2Props } from '../core/floor2.js';
import { withMonsterProps } from '../core/monsters.js';
import { withRuinProps } from '../core/ruin.js';
import { withCaveProps } from '../core/cave.js';
import { buildMonsterLineup } from '../demo/monsters.js';

const outDir = process.argv[2] || new URL('../../your_files/cave-entrance-media/', import.meta.url).pathname;
mkdirSync(outDir, { recursive: true });

const w = new BuildWorld({ decor: withMonsterProps(withFloor2Props(withRuinProps(withCaveProps(DECOR)))) });
const scene = buildMonsterLineup(w);
console.log('scene', scene.placed.length, 'decor', scene.tris, 'prop tris');

const cache = new Map();
const matMul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const nodeMat = n => {
  if (n.matrix) return n.matrix;
  const [x, y, z, w] = n.rotation || [0, 0, 0, 1], [sx, sy, sz] = n.scale || [1, 1, 1], [tx, ty, tz] = n.translation || [0, 0, 0];
  return [(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0,
    2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0,
    2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, tx, ty, tz, 1];
};
// Returns bind-pose primitives in model space: skinned vertices posed by
// jointWorld * inverseBind (static pose — sandbox decor does not animate),
// colours from COLOR_0 when present else material baseColorFactor.
function loadGlb(model) {
  if (cache.has(model)) return cache.get(model);
  const buf = readFileSync(new URL('../' + model, import.meta.url));
  const jsonLen = buf.readUInt32LE(12);
  const gltf = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen));
  const binOff = 20 + jsonLen + 8;
  const read = (ai, Type, n) => {
    const a = gltf.accessors[ai], v = gltf.bufferViews[a.bufferView];
    const off = binOff + (v.byteOffset || 0) + (a.byteOffset || 0);
    return new Type(buf.buffer, buf.byteOffset + off, a.count * n);
  };
  const world = new Array(gltf.nodes.length);
  const walk = (i, parent) => { world[i] = parent ? matMul(parent, nodeMat(gltf.nodes[i])) : nodeMat(gltf.nodes[i]); for (const c of gltf.nodes[i].children || []) walk(c, world[i]); };
  for (const r of gltf.scenes[gltf.scene || 0].nodes) walk(r, null);
  const prims = [];
  gltf.nodes.forEach((node, ni) => {
    if (node.mesh == null) return;
    const skin = node.skin != null ? gltf.skins[node.skin] : null;
    const ibm = skin ? read(skin.inverseBindMatrices, Float32Array, 16) : null;
    for (const prim of gltf.meshes[node.mesh].primitives) {
      const src = read(prim.attributes.POSITION, Float32Array, 3);
      const srcN = prim.attributes.NORMAL != null ? read(prim.attributes.NORMAL, Float32Array, 3) : null;
      const joints = prim.attributes.JOINTS_0 != null ? read(prim.attributes.JOINTS_0, gltf.accessors[prim.attributes.JOINTS_0].componentType === 5123 ? Uint16Array : Uint8Array, 4) : null;
      const weights = prim.attributes.WEIGHTS_0 != null ? read(prim.attributes.WEIGHTS_0, Float32Array, 4) : null;
      const pos = new Float32Array(src.length), nor = new Float32Array(src.length);
      const apply = (m, v, isN) => [0, 1, 2].map(r => m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + (isN ? 0 : m[12 + r]));
      for (let v = 0; v < src.length / 3; v++) {
        const p0 = [src[v * 3], src[v * 3 + 1], src[v * 3 + 2]];
        const n0 = srcN ? [srcN[v * 3], srcN[v * 3 + 1], srcN[v * 3 + 2]] : [0, 1, 0];
        let p = [0, 0, 0], n = [0, 0, 0];
        if (skin && joints) {
          for (let k = 0; k < 4; k++) {
            const w = weights[v * 4 + k]; if (!w) continue;
            const j = joints[v * 4 + k];
            const m = matMul(world[skin.joints[j]], Array.from(ibm.slice(j * 16, j * 16 + 16)));
            const q = apply(m, p0), qn = apply(m, n0, true);
            for (let i = 0; i < 3; i++) { p[i] += q[i] * w; n[i] += qn[i] * w; }
          }
        } else { p = apply(world[ni], p0); n = apply(world[ni], n0, true); }
        pos.set(p, v * 3);
        const l = Math.hypot(...n) || 1; nor.set(n.map(x => x / l), v * 3);
      }
      const mat = gltf.materials?.[prim.material] || {};
      prims.push({
        pos, nor,
        col: prim.attributes.COLOR_0 != null ? read(prim.attributes.COLOR_0, Float32Array, 3) : null,
        base: mat.pbrMetallicRoughness?.baseColorFactor?.slice(0, 3) || [0.5, 0.5, 0.5],
        idx: read(prim.indices, gltf.accessors[prim.indices].componentType === 5125 ? Uint32Array : Uint16Array, 1),
        emissive: mat.emissiveFactor || [0, 0, 0],
        alpha: mat.alphaMode === 'BLEND' ? (mat.pbrMetallicRoughness?.baseColorFactor?.[3] ?? 0.25) : 1,
      });
    }
  });
  cache.set(model, prims);
  return prims;
}

// collect world triangles
const tris = [];
const ground = (x0, z0, x1, z1, hex, y = -0.02) => {
  const c = [1, 3, 5].map(i => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2));
  tris.push({ p: [[x0, y, z1], [x1, y, z1], [x1, y, z0]], n: [0, 1, 0], c, e: [0, 0, 0], a: 1 });
  tris.push({ p: [[x0, y, z1], [x1, y, z0], [x0, y, z0]], n: [0, 1, 0], c, e: [0, 0, 0], a: 1 });
};
ground(-38, 32, -8, 58, '#33402a');           // moss surround
ground(-30.5, 36.5, -15.5, 53.5, '#3c423c', -0.01);  // lineup stone apron
for (const d of w.decor.values()) {
  const def = w.decorDefs[d.type];
  if (!def.model) continue;
  const s = def.scale || 1;
  const cy = Math.cos(d.yaw), sy = Math.sin(d.yaw);
  for (const g of loadGlb(def.model)) {
    const xf = i => {
      const x = g.pos[i] * s, y = g.pos[i + 1] * s, z = g.pos[i + 2] * s;
      return [d.pos.x + x * cy + z * sy, d.pos.y + y, d.pos.z - x * sy + z * cy];
    };
    for (let t = 0; t < g.idx.length; t += 3) {
      const p = [xf(g.idx[t] * 3), xf(g.idx[t + 1] * 3), xf(g.idx[t + 2] * 3)];
      const ni = g.idx[t] * 3;
      const n = [g.nor[ni] * cy + g.nor[ni + 2] * sy, g.nor[ni + 1], -g.nor[ni] * sy + g.nor[ni + 2] * cy];
      const c = g.col ? [g.col[ni], g.col[ni + 1], g.col[ni + 2]] : g.base;
      tris.push({ p, n, c, e: g.emissive, a: g.alpha });
    }
  }
}

const W = 1280, H = 800;
function render(eye, target, file) {
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
  const fwd = norm(sub(target, eye)), right = norm(cross(fwd, [0, 1, 0])), up = cross(right, fwd);
  const focal = H * 1.15;
  const proj = p => {
    const d = sub(p, eye);
    const z = d[0] * fwd[0] + d[1] * fwd[1] + d[2] * fwd[2];
    if (z < 0.5) return null;
    return [W / 2 + (d[0] * right[0] + d[1] * right[1] + d[2] * right[2]) / z * focal,
            H / 2 - (d[0] * up[0] + d[1] * up[1] + d[2] * up[2]) / z * focal, z];
  };
  const img = new Uint8Array(W * H * 3), depth = new Float32Array(W * H).fill(1e9);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {   // somewhat-dark sky gradient
    const t = y / H, i = (y * W + x) * 3;
    img[i] = 38 + t * 26; img[i + 1] = 52 + t * 30; img[i + 2] = 58 + t * 26;
  }
  const light = norm([0.45, 0.85, 0.35]);
  const draw = tri => {
    const s = tri.p.map(proj);
    if (s.some(v => !v)) return;
    const [a, b, c] = s;
    const minX = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]))), maxX = Math.min(W - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
    const minY = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]))), maxY = Math.min(H - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (!area) return;
    const diff = Math.max(0, tri.n[0] * light[0] + tri.n[1] * light[1] + tri.n[2] * light[2]);
    const shadeF = 0.34 + diff * 0.85;
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
      const w0 = ((b[0] - x) * (c[1] - y) - (b[1] - y) * (c[0] - x)) / area;
      const w1 = ((c[0] - x) * (a[1] - y) - (c[1] - y) * (a[0] - x)) / area;
      const w2 = 1 - w0 - w1;
      if (w0 < 0 || w1 < 0 || w2 < 0) continue;
      const z = w0 * a[2] + w1 * b[2] + w2 * c[2], di = y * W + x;
      if (z >= depth[di]) continue;
      if (tri.a >= 1) depth[di] = z;
      const fog = Math.min(1, Math.max(0, (z - 26) / 55)) * 0.45;
      for (let k = 0; k < 3; k++) {
        let v = Math.min(255, Math.pow(Math.min(1.6, tri.c[k] * shadeF + tri.e[k] * 1.6), 1 / 2.2) * 255);
        v = v * (1 - fog) + [64, 82, 84][k] * fog;
        const ii = di * 3 + k;
        img[ii] = tri.a >= 1 ? v : img[ii] * (1 - tri.a) + v * tri.a;
      }
    }
  };
  for (const t of tris) if (t.a >= 1) draw(t);
  const alpha = tris.filter(t => t.a < 1)
    .map(t => [t, Math.hypot(...sub(t.p[0], eye))]).sort((x, y) => y[1] - x[1]);
  for (const [t] of alpha) draw(t);
  writeFileSync(outDir + file, png(img));
  console.log(file, 'written');
}
// minimal PNG encoder
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0;
});
const crc32 = buf => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function png(img) {
  const raw = Buffer.alloc(H * (W * 3 + 1));
  for (let y = 0; y < H; y++) Buffer.from(img.buffer, y * W * 3, W * 3).copy(raw, y * (W * 3 + 1) + 1);
  const chunk = (type, data) => {
    const h = Buffer.alloc(8); h.writeUInt32BE(data.length, 0); h.write(type, 4);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type), data])), 0);
    return Buffer.concat([h, data, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
render([-23, 7, 58], [-23, 1.0, 42], 'monsters-front.png');
render([-9, 6, 54], [-24, 1.0, 43], 'monsters-side.png');
