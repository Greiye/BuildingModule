// Procedural low-poly cave-entrance props (2026-12-25). No external assets: the local CC0 kits
// (Kenney cave gate = narrow brown arch; potted fern / planter shrub) don't match a wide mossy
// jungle tunnel mouth, so the gaps are generated here. Vertex colours, flat shading, one material
// per GLB, origin at ground centre, +Z = front (the side the path approaches from).
// Run: node tools/gen-cave-assets.mjs   → assets/props/cave/*.glb (+ tri counts on stdout)
import { mkdirSync, writeFileSync } from 'node:fs';

let seed = 20261225;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rr = (a, b) => a + rnd() * (b - a);
const pick = arr => arr[Math.floor(rnd() * arr.length)];

// sRGB hex -> linear rgb (glTF COLOR_0 is linear)
const col = hex => [1, 3, 5].map(i => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2));
const shade = (hex, f) => col(hex).map(v => Math.min(1, v * f));
const MOSS = ['#527a3e', '#5d8747', '#466b36', '#688f4c', '#3d6032'];
const ROCK = ['#77755f', '#83816c', '#666854'];
const LEAF = ['#3d8a3a', '#4a9a42', '#357a36', '#57a848', '#6ab455'];
const DIRT = ['#6b4a2f', '#7a5a3b', '#5d3f28'];

class Mesh {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.idx = []; }
  quad(a, b, c, d, color) {           // a-b-c-d around the rim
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

// Arch profile shared by facade + tunnel: straight sides to SPRING, elliptical top to TOP.
const HALF = 2.2, SPRING = 2.6, TOP = 4.6;
const archY = x => Math.abs(x) >= HALF ? 0 : SPRING + (TOP - SPRING) * Math.sqrt(1 - (x / HALF) ** 2);

// ---- facade: 9.5 m wide, ~5.6 m tall, 2.2 m deep mossy rock wall with the arch cut through ----
function facade() {
  const m = new Mesh(), W = 9.5, D = 2.2, cols = 38, rows = 11;
  const topAt = x => 5.6 - 0.55 * Math.pow(Math.abs(x) / (W / 2), 2) + 0.18 * Math.sin(x * 2.7 + 1);
  for (let i = 0; i < cols; i++) {
    const x0 = -W / 2 + (i / cols) * W, x1 = -W / 2 + ((i + 1) / cols) * W, xm = (x0 + x1) / 2;
    const yBot = Math.abs(xm) < HALF ? archY(xm) : 0, yTop = topAt(xm);
    for (let j = 0; j < rows; j++) {
      const y0 = yBot + (j / rows) * (yTop - yBot), y1 = yBot + ((j + 1) / rows) * (yTop - yBot);
      if (y1 - y0 < 0.02) continue;
      const zf = D / 2 + 0.16 * Math.sin(xm * 1.9 + j * 1.3) + rr(-0.05, 0.05);
      const nearArch = Math.abs(Math.abs(xm) - HALF) < 0.8 || (Math.abs(xm) < HALF && j === 0);
      const c = rnd() < (nearArch ? 0.25 : 0.78) ? pick(MOSS) : pick(ROCK);
      const f = (1.06 + 0.16 * Math.sin(i * 1.7 + j * 2.3) + rr(-0.05, 0.05)) * (y0 < 0.6 ? 0.78 : 1); // damp dark base
      m.quad([x0, y0, zf], [x1, y0, zf], [x1, y1, zf + rr(-0.06, 0.06)], [x0, y1, zf + rr(-0.06, 0.06)], shade(c, f));
    }
    // top cap back to the rear face + rear face (mostly buried / behind tunnel, keep cheap)
    m.quad([x0, topAt(xm), D / 2], [x1, topAt(xm), D / 2], [x1, topAt(xm) - 0.4, -D / 2], [x0, topAt(xm) - 0.4, -D / 2], shade(pick(MOSS), rr(0.8, 1.1)));
    const yBotB = Math.abs(xm) < HALF ? archY(xm) : 0;
    m.quad([x1, yBotB, -D / 2], [x0, yBotB, -D / 2], [x0, topAt(xm) - 0.4, -D / 2], [x1, topAt(xm) - 0.4, -D / 2], shade(pick(ROCK), 0.55));
    // arch reveal: the cut surface from front face to back face along the curve
    if (Math.abs(xm) < HALF) {
      const yA = archY(x0), yB = archY(x1);
      m.quad([x0, yA, D / 2], [x1, yB, D / 2], [x1, yB, -D / 2], [x0, yA, -D / 2], shade(pick(MOSS), 0.45));
    }
  }
  for (const s of [-1, 1]) {  // side returns + inner side reveals of the opening
    for (let j = 0; j < rows; j++) {
      const y0 = (j / rows) * topAt(s * W / 2), y1 = ((j + 1) / rows) * topAt(s * W / 2);
      m.quad([s * W / 2, y0, D / 2], [s * W / 2, y0, -D / 2], [s * W / 2, y1, -D / 2], [s * W / 2, y1, D / 2], shade(pick(MOSS), rr(0.6, 0.95)));
      if (y1 <= SPRING + 0.01)
        m.quad([s * HALF, y0, -D / 2], [s * HALF, y0, D / 2], [s * HALF, y1, D / 2], [s * HALF, y1, -D / 2], shade(pick(MOSS), 0.4));
    }
  }
  return m;
}

// ---- tunnel: arched tube 7 m deep, slightly shrinking, colours dying to black ----
function tunnel() {
  const m = new Mesh(), L = 7, rings = 5, segs = 14;
  const ring = (t) => {  // t: 0 front → 1 back
    const s = (1 - 0.12 * t) * 1.045, pts = [];   // oversize vs facade arch: seals the seam
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI;                       // 0 at +x spring, π at -x spring
      pts.push([Math.cos(a) * HALF * s, SPRING * s + Math.sin(a) * (TOP - SPRING) * s]);
    }
    return [[HALF * s, 0], ...pts, [-HALF * s, 0]];
  };
  for (let r = 0; r < rings; r++) {
    const t0 = r / rings, t1 = (r + 1) / rings, z0 = L / 2 - t0 * L, z1 = L / 2 - t1 * L;
    const A = ring(t0), B = ring(t1), dark = Math.pow(1 - t0, 1.6);
    for (let i = 0; i < A.length - 1; i++) {
      const c = shade(pick([...MOSS, ...ROCK]), 0.08 + 0.5 * dark);
      m.quad([A[i][0], A[i][1], z0], [A[i + 1][0], A[i + 1][1], z0], [B[i + 1][0], B[i + 1][1], z1], [B[i][0], B[i][1], z1], c);
    }
    // dirt floor strip
    m.quad([-HALF, 0.01, z0], [HALF, 0.01, z0], [HALF, 0.01, z1], [-HALF, 0.01, z1], shade(pick(DIRT), 0.1 + 0.55 * dark));
  }
  const back = ring(1);  // black end cap (fan + bottom triangle under the fan centre)
  for (let i = 0; i < back.length - 1; i++)
    m.tri([0, 1.8, -L / 2], [back[i][0], back[i][1], -L / 2], [back[i + 1][0], back[i + 1][1], -L / 2], [0.002, 0.002, 0.002]);
  m.tri([0, 1.8, -L / 2], [back[back.length - 1][0], 0, -L / 2], [back[0][0], 0, -L / 2], [0.002, 0.002, 0.002]);
  return m;
}

// ---- fern cluster: arching tapered frond ribbons ----
function fern() {
  const m = new Mesh(), fronds = 11, segs = 5;
  for (let f = 0; f < fronds; f++) {
    const a = (f / fronds) * Math.PI * 2 + rr(-0.2, 0.2), len = rr(0.9, 1.25), hgt = rr(0.95, 1.3);
    const dir = [Math.cos(a), Math.sin(a)], side = [-dir[1], dir[0]];
    let prev = null;
    for (let s = 0; s <= segs; s++) {
      const t = s / segs, r = len * t, y = hgt * Math.sin(t * Math.PI * 0.62) * (1 - 0.35 * t);
      const w = 0.22 * (1 - t * 0.85);
      const p = [dir[0] * r, Math.max(0.03, y), dir[1] * r];
      const cur = [[p[0] + side[0] * w, p[1], p[2] + side[1] * w], [p[0] - side[0] * w, p[1], p[2] - side[1] * w]];
      if (prev) m.quad(prev[0], prev[1], cur[1], cur[0], shade(pick(LEAF), rr(0.8, 1.2)));
      prev = cur;
    }
  }
  return m;
}

// ---- vine curtain: hanging strands + leaf diamonds, 8 m wide, top at y=5.5 ----
function vines() {
  const m = new Mesh(), strands = 34;
  for (let s = 0; s < strands; s++) {
    const x = -4 + (s / (strands - 1)) * 8 + rr(-0.12, 0.12);
    const len = rr(0.7, 2.3) * (1 - 0.35 * Math.abs(x) / 4), w = rr(0.09, 0.2), sway = rr(-0.15, 0.15);
    let prev = null;
    for (let k = 0; k <= 3; k++) {
      const t = k / 3, y = 5.5 - len * t, xx = x + sway * t * t, ww = w * (1 - t * 0.5);
      const cur = [[xx - ww, y, rr(-0.03, 0.03)], [xx + ww, y, rr(-0.03, 0.03)]];
      if (prev) m.quad(prev[0], prev[1], cur[1], cur[0], shade(pick(LEAF), rr(0.65, 1.1)));
      prev = cur;
      if (k > 0 && rnd() < 0.8) {  // leaf diamond
        const ly = y + rr(-0.1, 0.1), lw = rr(0.14, 0.3), lh = rr(0.2, 0.42), lx = xx + rr(-0.15, 0.15);
        m.quad([lx, ly + lh / 2, 0.02], [lx + lw / 2, ly, 0.05], [lx, ly - lh / 2, 0.02], [lx - lw / 2, ly, 0.05], shade(pick(LEAF), rr(0.85, 1.3)));
      }
    }
  }
  return m;
}

// ---- mossy boulder: jittered flattened sphere, moss on top ----
function boulder() {
  const m = new Mesh(), lat = 5, lon = 8, R = 0.55;
  const pt = (i, j) => {
    const phi = (i / lat) * Math.PI, th = (j / lon) * Math.PI * 2, r = R * rr(0.85, 1.12);
    return [Math.sin(phi) * Math.cos(th) * r * 1.25, Math.max(0, Math.cos(phi) * r * 0.8 + R * 0.62), Math.sin(phi) * Math.sin(th) * r];
  };
  const grid = [];
  for (let i = 0; i <= lat; i++) { grid.push([]); for (let j = 0; j <= lon; j++) grid[i].push(pt(i, j)); }
  for (let i = 0; i < lat; i++) for (let j = 0; j < lon; j++) {
    const top = grid[i][j][1] > R * 0.75;
    m.quad(grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j],
      shade(top && rnd() < 0.8 ? pick(MOSS) : pick(ROCK), rr(0.7, 1.1)));
  }
  return m;
}

// ---- minimal GLB writer: one mesh, POSITION/NORMAL/COLOR_0, double-sided standard material ----
function writeGlb(path, mesh, name) {
  const pos = new Float32Array(mesh.pos), nor = new Float32Array(mesh.nor),
    colr = new Float32Array(mesh.col), idx = new Uint32Array(mesh.idx);
  const bin = Buffer.concat([pos, nor, colr, idx].map(a => Buffer.from(a.buffer, a.byteOffset, a.byteLength)));
  const min = [0, 1, 2].map(k => Math.min(...mesh.pos.filter((_, i) => i % 3 === k)));
  const max = [0, 1, 2].map(k => Math.max(...mesh.pos.filter((_, i) => i % 3 === k)));
  const gltf = {
    asset: { version: '2.0', generator: 'tools/gen-cave-assets.mjs (procedural, BuildingModule)' },
    scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name }],
    meshes: [{ name, primitives: [{ attributes: { POSITION: 0, NORMAL: 1, COLOR_0: 2 }, indices: 3, material: 0 }] }],
    materials: [{ name: 'vertex-colour', doubleSided: true, pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 1 } }],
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

mkdirSync(new URL('../assets/props/cave/', import.meta.url), { recursive: true });
for (const [file, make] of [['cave-facade.glb', facade], ['cave-tunnel.glb', tunnel],
  ['fern-cluster.glb', fern], ['vine-curtain.glb', vines], ['moss-boulder.glb', boulder]]) {
  const r = writeGlb(new URL('../assets/props/cave/' + file, import.meta.url), make(), file.replace('.glb', ''));
  console.log(file, r.tris, 'tris', r.size.join(' x '), 'm');
}
