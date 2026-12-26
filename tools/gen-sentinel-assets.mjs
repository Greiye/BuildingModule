// Procedural stone statue sentinels (batch 5, 2026-12-25, Michael's explicit call:
// "Build stone statue sentinels instead" of the Quaternius Goleling floating imp-heads).
// Lesser sentinel = waking stone temple statue, slow heavy melee, ~1.7 m; brute variant
// ~2.2 m, cracked, more moss, bigger core. Family reference is the Floor 2 temple-guardian
// golem (tools/gen-floor2-assets.mjs, 3.3 m): blocky stone limbs, gold core ring, teal
// crystal core + eyes, moss tops — sentinel reads as its little brother, in paler limestone.
// Symmetrical arms-down pose so the same model placed on a ruin pedestal reads as dormant
// decor statue before waking. Seeded, vertex colours, flat shading, one material per GLB,
// origin at ground centre, +Z = front. No rig/clips (procedural static; animation is a
// Godot-side job, same as the golem).
// Run: node tools/gen-sentinel-assets.mjs → assets/props/monsters/monster-sentinel*.glb
import { mkdirSync, writeFileSync } from 'node:fs';

let seed = 20261228;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rr = (a, b) => a + rnd() * (b - a);
const pick = arr => arr[Math.floor(rnd() * arr.length)];
const col = hex => [1, 3, 5].map(i => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2));
const shade = (hex, f) => col(hex).map(v => Math.min(1, v * f));

const LIME = ['#a29c84', '#948e76', '#ada78f', '#88826c'];   // pale temple limestone
const DARK = ['#6d7263', '#5d6355', '#7a7f6e'];              // weathered shadow stone
const MOSS = ['#466b36', '#527a3e', '#3d6030'];
const GOLD = ['#e8b93c', '#d9a62e', '#c98f1f'];
const TEAL = ['#19b8a6', '#25cdb4', '#3fe0c8', '#0f9a94'];
const CRACK = '#2e332b';

class Mesh {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.idx = []; }
  quad(a, b, c, d, color) {
    const u = b.map((v, i) => v - a[i]), v = d.map((w, i) => w - a[i]);
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1; n = n.map(x => x / l);
    const base = this.pos.length / 3;
    for (const p of [a, b, c, d]) { this.pos.push(...p); this.nor.push(...n); this.col.push(...color); }
    this.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  tri(a, b, c, color) { this.quad(a, b, c, c, color); this.idx.splice(-3); }
  merge(other, xf = p => p, nxf = n => n) {
    const base = this.pos.length / 3;
    for (let i = 0; i < other.pos.length; i += 3) {
      this.pos.push(...xf(other.pos.slice(i, i + 3)));
      const n = nxf(other.nor.slice(i, i + 3)), l = Math.hypot(...n) || 1;
      this.nor.push(...n.map(v => v / l));
    }
    this.col.push(...other.col);
    this.idx.push(...other.idx.map(k => k + base));
  }
  get tris() { return this.idx.length / 3; }
}
function box(m, cx, cy, cz, sx, sy, sz, color, topColor = null) {
  const x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = cz - sz / 2, z1 = cz + sz / 2;
  const s = f => shade(color, f);
  m.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], topColor ? shade(topColor, 1.05) : s(1.08));
  m.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], s(0.5));
  m.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], s(0.92));
  m.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], s(0.72));
  m.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], s(0.82));
  m.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], s(0.78));
}
function boxZ(m, cx, cy, cz, sx, sy, sz, ang, color, topColor = null) {
  const t = new Mesh(); box(t, 0, 0, 0, sx, sy, sz, color, topColor);
  const c = Math.cos(ang), s = Math.sin(ang);
  m.merge(t, ([x, y, z]) => [cx + x * c - y * s, cy + x * s + y * c, cz + z],
             ([x, y, z]) => [x * c - y * s, x * s + y * c, z]);
}
function cyl(m, cx, cz, r0, r1, y0, y1, segs, colorFn, capTop = true) {
  const pt = (i, r, y) => { const a = (i / segs) * Math.PI * 2; return [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]; };
  for (let i = 0; i < segs; i++) {
    m.quad(pt(i, r0, y0), pt(i + 1, r0, y0), pt(i + 1, r1, y1), pt(i, r1, y1), colorFn(i));
    if (capTop && r1 > 0.01) m.tri([cx, y1, cz], pt(i, r1, y1), pt(i + 1, r1, y1), colorFn(i));
  }
}
function limb(m, a, b, r, color, segs = 7) {
  const t = new Mesh(); cyl(t, 0, 0, r, r * 0.85, 0, 1, segs, () => shade(color, rr(0.85, 1.05)));
  const d = b.map((v, i) => v - a[i]), len = Math.hypot(...d), up = d.map(v => v / len);
  const ref = Math.abs(up[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  let u = [up[1] * ref[2] - up[2] * ref[1], up[2] * ref[0] - up[0] * ref[2], up[0] * ref[1] - up[1] * ref[0]];
  const ul = Math.hypot(...u); u = u.map(v => v / ul);
  const v = [up[1] * u[2] - up[2] * u[1], up[2] * u[0] - up[0] * u[2], up[0] * u[1] - up[1] * u[0]];
  const xf = ([x, y, z]) => a.map((av, i) => av + u[i] * x + up[i] * y * len + v[i] * z);
  const nxf = ([x, y, z]) => u.map((uv, i) => uv * x + up[i] * y + v[i] * z);
  m.merge(t, xf, nxf);
}
// Jittered rock sphere, moss on top (golem pattern).
function rock(m, cx, cy, cz, R, palette = LIME, squash = 0.8) {
  const lat = 3, lon = 7, grid = [];
  for (let i = 0; i <= lat; i++) { grid.push([]); for (let j = 0; j <= lon; j++) {
    const phi = (i / lat) * Math.PI, th = (j / lon) * Math.PI * 2, r = R * rr(0.86, 1.1);
    grid[i].push([cx + Math.sin(phi) * Math.cos(th) * r, cy + Math.cos(phi) * r * squash, cz + Math.sin(phi) * Math.sin(th) * r]);
  } }
  for (let i = 0; i < lat; i++) for (let j = 0; j < lon; j++)
    m.quad(grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j],
      grid[i][j][1] > cy + R * 0.35 && rnd() < 0.75 ? shade(pick(MOSS), rr(0.8, 1.1)) : shade(pick(palette), rr(0.7, 1.05)));
}
function crystal(m, cx, cy, cz, r, h, palette = TEAL) {
  const ring = [];
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; ring.push([cx + Math.cos(a) * r, cy, cz + Math.sin(a) * r]); }
  for (let i = 0; i < 6; i++) {
    m.tri([cx, cy + h, cz], ring[i], ring[(i + 1) % 6], shade(pick(palette), rr(1.0, 1.45)));
    m.tri([cx, cy - h, cz], ring[(i + 1) % 6], ring[i], shade(pick(palette), rr(0.7, 1.0)));
  }
}

// ---- statue sentinel: dormant symmetrical pose, arms hanging, fists low ----
// brute: 1.3x bulk, cracked slabs, heavier moss, bigger core, crown shards, one fist oversized.
function sentinel(brute = false) {
  const m = new Mesh();
  const S = brute ? 1.15 : 0.95;             // overall scale: ~1.7 m -> ~2.2 m
  const W = brute ? 1.18 : 1;                // extra width factor for brute bulk
  const b = (cx, cy, cz, sx, sy, sz, c, t = null) => box(m, cx * S * W, cy * S, cz * S, sx * S * W, sy * S, sz * S, c, t);
  for (const s of [-1, 1]) {                 // legs + slab feet (statue stance, feet together-ish)
    b(s * 0.17, 0.34, 0, 0.26, 0.56, 0.3, pick(LIME));
    b(s * 0.17, 0.05, 0.06, 0.32, 0.1, 0.46, pick(DARK), pick(MOSS));
    rock(m, s * 0.17 * S * W, 0.64 * S, 0.1 * S, 0.13 * S, LIME, 0.75);          // knee stones
  }
  b(0, 0.72, 0, 0.62, 0.22, 0.4, pick(DARK));                                    // pelvis
  b(0, 0.72, 0.21, 0.3, 0.16, 0.04, pick(GOLD));                                 // belt plate
  boxZ(m, 0, 1.08 * S, 0, 0.78 * S * W, 0.55 * S, 0.46 * S, brute ? 0.05 : 0.015, pick(LIME), pick(MOSS)); // torso slab
  b(0, 1.4, 0, 0.95, 0.18, 0.5, pick(LIME), pick(MOSS));                         // shoulder beam
  const coreR = brute ? 0.16 : 0.115;
  crystal(m, 0, 1.1 * S, 0.26 * S, coreR * S, coreR * 1.6 * S);                  // chest core
  for (let i = 0; i < 8; i++) {                                                  // gold core ring (golem family)
    const a0 = i / 8 * Math.PI * 2, a1 = (i + 1) / 8 * Math.PI * 2, R = (coreR + 0.055) * S;
    limb(m, [Math.cos(a0) * R, 1.1 * S + Math.sin(a0) * R, 0.27 * S],
            [Math.cos(a1) * R, 1.1 * S + Math.sin(a1) * R, 0.27 * S], 0.028 * S, pick(GOLD), 4);
  }
  for (const s of [-1, 1]) {                 // arms hanging straight (dormant), fists at knee height
    rock(m, s * 0.56 * S * W, 1.42 * S, 0, (brute ? 0.24 : 0.2) * S, LIME, 0.85); // shoulder stones
    limb(m, [s * 0.58 * S * W, 1.34 * S, 0], [s * 0.62 * S * W, 0.94 * S, 0.03 * S], 0.115 * S, pick(LIME), 7);
    limb(m, [s * 0.62 * S * W, 0.94 * S, 0.03 * S], [s * 0.6 * S * W, 0.56 * S, 0.06 * S], 0.14 * S, pick(DARK), 7);
    rock(m, s * 0.6 * S * W, 0.44 * S, 0.07 * S, (brute && s > 0 ? 0.26 : 0.19) * S, DARK, 0.9); // fists
    crystal(m, s * 0.28 * S * W, 1.56 * S, -0.2 * S, 0.055 * S, 0.15 * S);       // back shards
  }
  b(0, 1.58, 0.02, 0.3, 0.3, 0.3, pick(LIME), pick(MOSS));                       // carved head, sunk in beam
  b(0, 1.76, 0.0, 0.42, 0.09, 0.4, pick(DARK), pick(MOSS));                      // brow/crown slab
  b(0, 1.45, 0.14, 0.2, 0.09, 0.14, pick(DARK));                                 // jaw block
  for (const s of [-1, 1]) { b(s * 0.085, 1.6, 0.16, 0.09, 0.07, 0.05, CRACK); crystal(m, s * 0.085 * S, 1.6 * S, 0.2 * S, 0.04 * S, 0.06 * S); } // socket + glowing eye
  // moss patches: flat boxes on shoulders/head/torso top edges (cheap, reads at distance)
  const patches = brute ? 9 : 5;
  for (let i = 0; i < patches; i++)
    b(rr(-0.45, 0.45), rr(1.3, 1.52), rr(-0.22, 0.22), rr(0.14, 0.3), 0.05, rr(0.12, 0.24), pick(MOSS));
  if (brute) {                               // cracks: dark thin slabs proud of the surface
    boxZ(m, -0.2 * S, 1.18 * S, 0.245 * S, 0.06 * S, 0.42 * S, 0.02 * S, 0.35, CRACK);
    boxZ(m, 0.26 * S, 0.95 * S, 0.245 * S, 0.055 * S, 0.3 * S, 0.02 * S, -0.5, CRACK);
    boxZ(m, 0.17 * S * W, 0.36 * S, 0.16 * S, 0.055 * S, 0.34 * S, 0.02 * S, 0.25, CRACK);
    for (const s of [-1, 1]) crystal(m, s * 0.16 * S, 1.82 * S, -0.05 * S, 0.05 * S, 0.1 * S); // crown shards
    crystal(m, 0, 1.84 * S, -0.08 * S, 0.06 * S, 0.12 * S);
  }
  return m;
}

// ---- minimal GLB writer (gen-floor2 pattern) ----
function writeGlb(path, mesh, name, opts = {}) {
  const pos = new Float32Array(mesh.pos), nor = new Float32Array(mesh.nor),
    colr = new Float32Array(mesh.col), idx = new Uint32Array(mesh.idx);
  const bin = Buffer.concat([pos, nor, colr, idx].map(a => Buffer.from(a.buffer, a.byteOffset, a.byteLength)));
  const min = [0, 1, 2].map(k => Math.min(...mesh.pos.filter((_, i) => i % 3 === k)));
  const max = [0, 1, 2].map(k => Math.max(...mesh.pos.filter((_, i) => i % 3 === k)));
  const mat = { name: 'vertex-colour', doubleSided: true,
    pbrMetallicRoughness: { metallicFactor: opts.metallic ?? 0, roughnessFactor: opts.roughness ?? 1 } };
  if (opts.emissive) mat.emissiveFactor = opts.emissive;
  const gltf = {
    asset: { version: '2.0', generator: 'tools/gen-sentinel-assets.mjs (procedural, BuildingModule)' },
    scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name }],
    meshes: [{ name, primitives: [{ attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 }, indices: 3, material: 0 }] }],
    materials: [mat],
    buffers: [{ byteLength: bin.length }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: pos.byteLength },
      { buffer: 0, byteOffset: pos.byteLength, byteLength: nor.byteLength },
      { buffer: 0, byteOffset: pos.byteLength + nor.byteLength, byteLength: colr.byteLength },
      { buffer: 0, byteOffset: pos.byteLength + nor.byteLength + colr.byteLength, byteLength: idx.byteLength },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: pos.length / 3, type: 'VEC3', min, max },
      { bufferView: 1, componentType: 5126, count: nor.length / 3, type: 'VEC3' },
      { bufferView: 2, componentType: 5126, count: colr.length / 3, type: 'VEC3' },
      { bufferView: 3, componentType: 5125, count: idx.length, type: 'SCALAR' },
    ],
  };
  const json = Buffer.from(JSON.stringify(gltf));
  const pad = (b, byte) => Buffer.concat([b, Buffer.alloc((4 - b.length % 4) % 4, byte)]);
  const jsonP = pad(json, 0x20), binP = pad(bin, 0);
  const head = Buffer.alloc(12); head.write('glTF'); head.writeUInt32LE(2, 4);
  head.writeUInt32LE(12 + 8 + jsonP.length + 8 + binP.length, 8);
  const chunk = (data, type) => { const h = Buffer.alloc(8); h.writeUInt32LE(data.length, 0); h.write(type, 4); return Buffer.concat([h, data]); };
  writeFileSync(path, Buffer.concat([head, chunk(jsonP, 'JSON'), chunk(binP, 'BIN\0')]));
  return { tris: mesh.tris, size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]].map(v => +v.toFixed(2)) };
}

mkdirSync(new URL('../assets/props/monsters/', import.meta.url), { recursive: true });
for (const [file, brute] of [['monster-sentinel.glb', false], ['monster-sentinel-brute.glb', true]]) {
  const r = writeGlb(new URL('../assets/props/monsters/' + file, import.meta.url),
    sentinel(brute), file.replace('.glb', ''), { emissive: [0, 0.05, 0.045] });
  console.log(file, r.tris, 'tris', r.size.join(' x '), 'm');
}
