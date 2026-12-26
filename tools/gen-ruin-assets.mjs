// Procedural low-poly Floor 1 ruin kit (2026-12-25), from Michael's dungeon feel refs:
// overgrown ruined temple — pale limestone + moss/fern green + teal glow accent.
// Free-first check: KayKit dungeon pieces (column/floors/walls/stairs) are dark grey-blue on a
// 4 m grid and texture-atlas coloured, so they fight the pale-limestone/moss palette and the
// vertex-colour seam; the one genuine reuse is the golden statue (Kenney Mini Arena CC0 knight,
// recoloured by tools/recolor-statue.mjs). Everything here is generated: vertex colours, flat
// shading, one material per GLB, origin at ground centre, +Z = front.
// Run: node tools/gen-ruin-assets.mjs  → assets/props/ruin/*.glb (+ tri counts on stdout)
import { mkdirSync, writeFileSync } from 'node:fs';

let seed = 20261226;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rr = (a, b) => a + rnd() * (b - a);
const pick = arr => arr[Math.floor(rnd() * arr.length)];

const col = hex => [1, 3, 5].map(i => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2));
const shade = (hex, f) => col(hex).map(v => Math.min(1, v * f));
const mix = (a, b, t) => col(a).map((v, i) => v + (col(b)[i] - v) * t);
const LIME = ['#d8d9b0', '#cfd2a2', '#e2e0bc', '#c9cb9c'];       // pale yellow-green limestone (kit sheet)
const STONE = ['#9aa092', '#8b9084', '#a8ab9c', '#7e8478'];      // grey weathered temple stone
const MOSS = ['#5d8747', '#527a3e', '#688f4c', '#466b36'];
const GRASS = ['#7fa653', '#8fb45c', '#74984a', '#9cbf68'];
const LEAF = ['#3d8a3a', '#4a9a42', '#357a36', '#57a848'];
const TEAL = ['#19b8a6', '#25cdb4', '#0f9a94', '#3fe0c8'];
const CREAM = ['#e6ddc4', '#d9cdaa'];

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
  get tris() { return this.idx.length / 3; }
}

// Axis-aligned box; topColor defaults to color, mossTop blends moss into the top face.
function box(m, cx, cy, cz, sx, sy, sz, color, topColor = null) {
  const x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = cz - sz / 2, z1 = cz + sz / 2;
  const s = f => shade(color, f);
  m.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], topColor ? shade(topColor, 1.05) : s(1.08)); // top
  m.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], s(0.5));                                     // bottom
  m.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], s(0.92));                                    // +z
  m.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], s(0.72));                                    // -z
  m.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], s(0.82));                                    // +x
  m.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], s(0.78));                                    // -x
}
// Vertical cylinder/cone frustum, per-segment colour fn(i) -> rgb, optional jagged top heights.
function cyl(m, cx, cz, r0, r1, y0, y1, segs, colorFn, topJitter = 0) {
  const pt = (i, r, y) => { const a = (i / segs) * Math.PI * 2; return [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]; };
  for (let i = 0; i < segs; i++) {
    const yt0 = y1 + (topJitter ? rr(-topJitter, topJitter) : 0), yt1 = y1 + (topJitter ? rr(-topJitter, topJitter) : 0);
    m.quad(pt(i, r0, y0), pt(i + 1, r0, y0), pt(i + 1, r1, yt1), pt(i, r1, yt0), colorFn(i));
    if (r1 > 0.01) m.tri([cx, y1, cz], pt(i, r1, yt0), pt(i + 1, r1, yt1), colorFn(i));
  }
}
const mossy = (base, p) => rnd() < p ? mix(base, pick(MOSS), rr(0.45, 0.85)) : shade(base, rr(0.9, 1.1));

// ---- floors: 2x2 m tiles, top quads + skirt only (flat decor, stacks under other pieces) ----
function floorBase(m, top) {
  m.quad([-1, top, 1], [1, top, 1], [1, top, -1], [-1, top, -1], shade('#6d7a5c', 0.85));
  for (const [a, b] of [[[-1, 1], [1, 1]], [[1, 1], [1, -1]], [[1, -1], [-1, -1]], [[-1, -1], [-1, 1]]])
    m.quad([a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], top, b[1]], [a[0], top, a[1]], shade(pick(STONE), 0.7));
}
function floorGrid() {
  const m = new Mesh(); floorBase(m, 0.05);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const x0 = -1 + i * 0.5 + 0.02, x1 = x0 + 0.46, z0 = -1 + j * 0.5 + 0.02, z1 = z0 + 0.46, y = 0.1 + rr(-0.012, 0.012);
    const edge = Math.min(i, j, 3 - i, 3 - j) === 0;
    m.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], mossy(pick(LIME), edge ? 0.55 : 0.18));
  }
  return m;
}
function floorFlag() {
  const m = new Mesh(); floorBase(m, 0.05);
  for (let j = 0; j < 3; j++) {
    let x = -1;
    while (x < 0.95) {
      const w = Math.min(rr(0.55, 0.95), 1 - x), z0 = -1 + j * (2 / 3) + 0.025, z1 = z0 + 2 / 3 - 0.05, y = 0.1 + rr(-0.015, 0.015);
      const jx = () => rr(-0.03, 0.03);
      m.quad([x + 0.025 + jx(), y, z1], [x + w - 0.025 + jx(), y, z1], [x + w - 0.025 + jx(), y, z0], [x + 0.025 + jx(), y, z0],
        mossy(pick([...LIME, ...STONE]), 0.35));
      x += w;
    }
  }
  return m;
}
function grassTile() {
  const m = new Mesh(); floorBase(m, 0.04);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) {
    const x0 = -1 + i * 0.4, z0 = -1 + j * 0.4, y = 0.07 + rr(0, 0.03);
    m.quad([x0, y, z0 + 0.4], [x0 + 0.4, y, z0 + 0.4], [x0 + 0.4, y, z0], [x0, y, z0], shade(pick(GRASS), rr(0.85, 1.12)));
  }
  for (let b = 0; b < 36; b++) {  // grass blades
    const x = rr(-0.92, 0.92), z = rr(-0.92, 0.92), h = rr(0.16, 0.34), lean = rr(-0.08, 0.08);
    m.tri([x - 0.035, 0.07, z], [x + 0.035, 0.07, z], [x + lean, 0.07 + h, z + lean], shade(pick(LEAF), rr(0.9, 1.3)));
  }
  return m;
}

// ---- rubble wall: 3 m broken stone courses, mossy top ----
function rubbleWall() {
  const m = new Mesh();
  for (let row = 0; row < 4; row++) {
    let x = -1.5 + (row % 2) * 0.22;
    while (x < 1.45) {
      const w = Math.min(rr(0.45, 0.8), 1.5 - x), h = row === 3 ? rr(0.1, 0.34) : 0.34;
      if (row < 3 || rnd() < 0.82)
        box(m, x + w / 2, row * 0.34 + h / 2, rr(-0.04, 0.04), w - 0.04, h - 0.03, rr(0.62, 0.8),
          pick(STONE), rnd() < 0.75 ? pick(MOSS) : pick(LIME));
      x += w;
    }
  }
  return m;
}
// ---- rock cluster: jittered moss-topped boulders ----
function rockCluster() {
  const m = new Mesh();
  for (const [cx, cz, R] of [[-0.35, 0, 0.55], [0.42, 0.18, 0.4], [0.05, -0.38, 0.32]]) {
    const lat = 4, lon = 7, grid = [];
    for (let i = 0; i <= lat; i++) { grid.push([]); for (let j = 0; j <= lon; j++) {
      const phi = (i / lat) * Math.PI, th = (j / lon) * Math.PI * 2, r = R * rr(0.85, 1.12);
      grid[i].push([cx + Math.sin(phi) * Math.cos(th) * r * 1.2, Math.max(0, Math.cos(phi) * r * 0.78 + R * 0.6), cz + Math.sin(phi) * Math.sin(th) * r]);
    } }
    for (let i = 0; i < lat; i++) for (let j = 0; j < lon; j++)
      m.quad(grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j],
        grid[i][j][1] > R * 0.72 && rnd() < 0.8 ? shade(pick(MOSS), rr(0.8, 1.1)) : shade(pick(STONE), rr(0.7, 1.05)));
  }
  return m;
}
// ---- columns / pedestal ----
function columnShaft(m, hgt, broken) {
  box(m, 0, 0.14, 0, 0.92, 0.28, 0.92, pick(STONE), pick(MOSS));
  cyl(m, 0, 0, 0.34, 0.3, 0.28, 0.28 + hgt, 10,
    i => i % 2 ? mossy(pick(LIME), 0.22) : shade(pick(LIME), rr(0.82, 0.95)), broken ? 0.16 : 0);
  cyl(m, 0, 0, 0.37, 0.35, 0.28, 0.62, 10, () => shade(pick(MOSS), rr(0.75, 1.05)));  // moss collar at base
  if (!broken) {
    cyl(m, 0, 0, 0.3, 0.42, 0.28 + hgt, 0.5 + hgt, 10, () => shade(pick(STONE), rr(0.85, 1.05)));
    box(m, 0, 0.62 + hgt, 0, 0.95, 0.24, 0.95, pick(STONE), pick(MOSS));
  }
}
function columnIntact() { const m = new Mesh(); columnShaft(m, 2.3, false); return m; }       // ~3.2 m
function columnBroken() {
  const m = new Mesh(); columnShaft(m, 0.85, true);                                          // ~1.3 m stub
  // fallen drum beside it
  const drum = new Mesh(); cyl(drum, 0, 0, 0.31, 0.31, 0, 0.85, 9, i => mossy(pick(LIME), 0.3));
  for (let i = 0; i < drum.pos.length; i += 3) {  // lay on side: axis Y -> X, beside the stub
    const [x, y, z] = drum.pos.slice(i, i + 3), [nx, ny, nz] = drum.nor.slice(i, i + 3);
    drum.pos.splice(i, 3, 0.45 + y, 0.31 + x, 0.3 + z);
    drum.nor.splice(i, 3, ny, nx, nz);
  }
  m.pos.push(...drum.pos); m.nor.push(...drum.nor); m.col.push(...drum.col);
  const base = (m.pos.length - drum.pos.length) / 3;
  m.idx.push(...drum.idx.map(k => k + base));
  return m;
}
function pedestal() {
  const m = new Mesh();
  box(m, 0, 0.11, 0, 0.95, 0.22, 0.95, pick(STONE), pick(MOSS));
  box(m, 0, 0.5, 0, 0.66, 0.56, 0.66, pick(LIME));
  box(m, 0, 0.87, 0, 0.88, 0.18, 0.88, pick(STONE), pick(MOSS));
  return m;
}
// ---- circular dais: 3 stepped rings, radial top segments ----
function dais() {
  const m = new Mesh();
  cyl(m, 0, 0, 2.0, 2.0, 0, 0.13, 20, () => mossy(pick(STONE), 0.4));
  cyl(m, 0, 0, 1.68, 1.68, 0.13, 0.25, 20, () => mossy(pick(LIME), 0.3));
  cyl(m, 0, 0, 1.36, 1.36, 0.25, 0.37, 20, i => i % 2 ? mossy(pick(LIME), 0.45) : shade(pick(LIME), rr(0.9, 1.08)));
  cyl(m, 0, 0, 0.55, 0.55, 0.37, 0.44, 14, () => mossy(pick(STONE), 0.35));
  return m;
}
// ---- ruined arch doorway: stone pillars + extruded arch band, moss on top ----
function archDoorway() {
  const m = new Mesh();
  for (const s of [-1, 1]) {
    for (let row = 0; row < 5; row++)
      box(m, s * 1.45, 0.25 + row * 0.42, 0, 0.72, 0.4, 0.85, pick(STONE), row === 4 ? pick(MOSS) : null);
    box(m, s * 1.45, 2.28, 0, 0.95, 0.18, 1.0, pick(LIME), pick(MOSS));
  }
  const segs = 11, R0 = 1.1, R1 = 1.82, cy = 2.3, D = 0.45;
  const pt = (i, R, z) => { const a = (i / segs) * Math.PI; return [Math.cos(a) * R, cy + Math.sin(a) * R * 0.62, z]; };
  for (let i = 0; i < segs; i++) {
    if (i === segs - 1 && rnd() < 0.9) continue;  // one missing voussoir: ruined, not pristine
    const c = mossy(pick(STONE), 0.3);
    m.quad(pt(i, R0, D), pt(i + 1, R0, D), pt(i + 1, R1, D), pt(i, R1, D), c);            // front
    m.quad(pt(i + 1, R0, -D), pt(i, R0, -D), pt(i, R1, -D), pt(i + 1, R1, -D), shade(pick(STONE), 0.7));
    m.quad(pt(i, R1, D), pt(i + 1, R1, D), pt(i + 1, R1, -D), pt(i, R1, -D), shade(pick(MOSS), rr(0.8, 1.1))); // mossy crown
    m.quad(pt(i + 1, R0, D), pt(i, R0, D), pt(i, R0, -D), pt(i + 1, R0, -D), shade(pick(STONE), 0.55));
  }
  return m;
}
// ---- ruined stairs: 5 mossy steps rising toward -Z, broken cheek stones ----
function stairs() {
  const m = new Mesh();
  for (let s = 0; s < 5; s++) {
    const z = 1.0 - s * 0.5, h = 0.3 * (s + 1);
    box(m, rr(-0.03, 0.03), h / 2, z, 2.5 - (s === 4 ? 0.35 : 0), h, 0.52, pick(STONE), rnd() < 0.8 ? pick(MOSS) : pick(LIME));
  }
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++)
    box(m, s * 1.38, 0.22 + k * 0.34, 0.9 - k * 0.75, 0.3, 0.45 + k * 0.3, 0.6, pick(STONE), pick(MOSS));
  return m;
}
// ---- giant mushroom: cream stem, moss cap with pale spots, babies ----
function mushroomOne(m, cx, cz, s) {
  cyl(m, cx, cz, 0.3 * s, 0.2 * s, 0, 1.45 * s, 9, () => mossy(pick(CREAM), 0.25));
  cyl(m, cx, cz, 0.95 * s, 0.12 * s, 1.38 * s, 1.95 * s, 11,
    i => i % 5 === 0 ? shade(pick(TEAL), 0.42) : shade(pick(MOSS), rr(0.85, 1.15)));
  cyl(m, cx, cz, 0.88 * s, 0.3 * s, 1.3 * s, 1.42 * s, 11, () => shade(pick(CREAM), 0.75));  // gills
}
function mushroom() {
  const m = new Mesh();
  mushroomOne(m, 0, 0, 1); mushroomOne(m, 0.75, 0.45, 0.45); mushroomOne(m, -0.7, 0.55, 0.32);
  return m;
}
// ---- teal pool: rock/moss rim, glowing water disc, lily pads ----
function tealPool() {
  const m = new Mesh();
  cyl(m, 0, 0, 1.5, 1.42, 0, 0.2, 16, i => i % 2 ? shade(pick(MOSS), rr(0.8, 1.1)) : shade(pick(STONE), rr(0.75, 1)));
  cyl(m, 0, 0, 1.28, 1.28, 0.1, 0.16, 16, i => shade(pick(TEAL), rr(0.95, 1.35)));
  for (let p = 0; p < 5; p++) {
    const a = rr(0, 6.28), r = rr(0.3, 0.95), x = Math.cos(a) * r, z = Math.sin(a) * r, s = rr(0.13, 0.24);
    cyl(m, x, z, s, s, 0.16, 0.19, 7, () => shade(pick(LEAF), rr(0.9, 1.25)));
  }
  for (let p = 0; p < 7; p++) {  // glow motes on the surface
    const a = rr(0, 6.28), r = rr(0.15, 1.1), x = Math.cos(a) * r, z = Math.sin(a) * r;
    m.quad([x - 0.06, 0.175, z], [x + 0.06, 0.175, z], [x, 0.175, z - 0.06], [x, 0.175, z + 0.06], shade('#b8fff2', 1.4));
  }
  return m;
}

// ---- minimal GLB writer (same as gen-cave-assets, + optional emissive) ----
function writeGlb(path, mesh, name, emissive = null) {
  const pos = new Float32Array(mesh.pos), nor = new Float32Array(mesh.nor),
    colr = new Float32Array(mesh.col), idx = new Uint32Array(mesh.idx);
  const bin = Buffer.concat([pos, nor, colr, idx].map(a => Buffer.from(a.buffer, a.byteOffset, a.byteLength)));
  const min = [0, 1, 2].map(k => Math.min(...mesh.pos.filter((_, i) => i % 3 === k)));
  const max = [0, 1, 2].map(k => Math.max(...mesh.pos.filter((_, i) => i % 3 === k)));
  const mat = { name: 'vertex-colour', doubleSided: true, pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 1 } };
  if (emissive) mat.emissiveFactor = emissive;
  const gltf = {
    asset: { version: '2.0', generator: 'tools/gen-ruin-assets.mjs (procedural, BuildingModule)' },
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

mkdirSync(new URL('../assets/props/ruin/', import.meta.url), { recursive: true });
const PIECES = [
  ['ruin-floor-grid.glb', floorGrid], ['ruin-floor-flag.glb', floorFlag], ['ruin-grass-tile.glb', grassTile],
  ['ruin-rubble-wall.glb', rubbleWall], ['ruin-rock-cluster.glb', rockCluster],
  ['ruin-column.glb', columnIntact], ['ruin-column-broken.glb', columnBroken], ['ruin-pedestal.glb', pedestal],
  ['ruin-dais.glb', dais], ['ruin-arch.glb', archDoorway], ['ruin-stairs.glb', stairs],
  ['ruin-mushroom.glb', mushroom], ['ruin-teal-pool.glb', tealPool, [0.02, 0.2, 0.17]],
];
for (const [file, make, emissive] of PIECES) {
  const r = writeGlb(new URL('../assets/props/ruin/' + file, import.meta.url), make(), file.replace('.glb', ''), emissive);
  console.log(file, r.tris, 'tris', r.size.join(' x '), 'm');
}
