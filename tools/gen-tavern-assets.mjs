// Procedural low-poly tavern kit (2026-12-25), from Michael's Chapter 1 tavern reference:
// multi-level warm wood tavern, giant dragon-head fireplace (glowing eyes/mouth), central
// cauldron, curved bar + barrel shelves, round/long tables, benches/stools, barrels,
// balcony railing, stairs, stone centre floor + wood plank edges, notice board, lanterns.
// Feel reference only — no artwork copied. Free-first check: KayKit dungeon pieces already
// in repo (barrel/table/stool/chair/shelf) are texture-atlas coloured at 0.5 scale (stool
// 0.25 m) and alley-cafe kit pieces are cafe-styled palette-PBR — both fight the vertex-
// colour seam and tavern scale, so this batch is procedural like gen-floor2-assets.mjs:
// seeded, vertex colours, flat shading, one material per GLB, origin ground centre, +Z front.
// Dragon head is a stylised silhouette piece (horns, snout, glowing eyes/mouth fire).
// Run: node tools/gen-tavern-assets.mjs → assets/props/tavern/*.glb (+ tri counts)
import { mkdirSync, writeFileSync } from 'node:fs';
let seed = 20261227;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const rr = (a, b) => a + rnd() * (b - a);
const pick = arr => arr[Math.floor(rnd() * arr.length)];
const col = hex => [1, 3, 5].map(i => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2));
const shade = (hex, f) => col(hex).map(v => Math.min(1, v * f));
const mix = (a, b, t) => col(a).map((v, i) => v + (col(b)[i] - v) * t);

const DARK = ['#565c54', '#4a5049', '#60665c', '#3f453f'];        // Floor 2 basalt-dark temple stone
const STONE = ['#8b9084', '#7e8478', '#9aa092'];
const MOSS = ['#466b36', '#527a3e', '#3d6030'];
const GOLD = ['#e8b93c', '#f2cc55', '#d9a62e', '#c98f1f', '#f6d978'];
const TEAL = ['#19b8a6', '#25cdb4', '#3fe0c8', '#0f9a94'];
const WOOD = ['#7a5636', '#6b4a2f', '#86643f'];
const ROPE = ['#b49a68', '#a68a58', '#c2aa76'];
const IRON = ['#4a4f55', '#3c4046', '#5a6068'];
const BONE = ['#ddd6c2', '#cfc6ae'];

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
// Box rotated about Z (lean) then translated — arms, cape, crossbow stock, crystal shards.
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
// Cylinder between two points (limbs, rope runs, dart shafts).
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
// Jittered rock sphere, moss on top.
function rock(m, cx, cy, cz, R, palette = DARK, squash = 0.8) {
  const lat = 4, lon = 8, grid = [];
  for (let i = 0; i <= lat; i++) { grid.push([]); for (let j = 0; j <= lon; j++) {
    const phi = (i / lat) * Math.PI, th = (j / lon) * Math.PI * 2, r = R * rr(0.86, 1.1);
    grid[i].push([cx + Math.sin(phi) * Math.cos(th) * r, cy + Math.cos(phi) * r * squash, cz + Math.sin(phi) * Math.sin(th) * r]);
  } }
  for (let i = 0; i < lat; i++) for (let j = 0; j < lon; j++)
    m.quad(grid[i][j], grid[i][j + 1], grid[i + 1][j + 1], grid[i + 1][j],
      grid[i][j][1] > cy + R * 0.35 && rnd() < 0.75 ? shade(pick(MOSS), rr(0.8, 1.1)) : shade(pick(palette), rr(0.7, 1.05)));
}
// Elongated octahedron crystal.
function crystal(m, cx, cy, cz, r, h, palette = TEAL) {
  const ring = [];
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; ring.push([cx + Math.cos(a) * r, cy, cz + Math.sin(a) * r]); }
  for (let i = 0; i < 6; i++) {
    m.tri([cx, cy + h, cz], ring[i], ring[(i + 1) % 6], shade(pick(palette), rr(1.0, 1.45)));
    m.tri([cx, cy - h, cz], ring[(i + 1) % 6], ring[i], shade(pick(palette), rr(0.7, 1.0)));
  }
}
const mossy = (base, p) => rnd() < p ? mix(base, pick(MOSS), rr(0.4, 0.8)) : shade(base, rr(0.88, 1.08));

const DARKWOOD = ['#5a3d24', '#4e3520', '#654628'];
const PLANK = ['#8a653c', '#7d5a34', '#96703f', '#75522e'];
const AMBER = ['#ffb35c', '#ffc978', '#ff9d3c'];
const FIRE = ['#ff7a26', '#ffa53c', '#ffd23c', '#e85d1a'];
const SOUP = ['#d9c26a', '#cbb557', '#e6d184'];
const PAPER = ['#e8dcc0', '#dccdaa'];
const IRONDRAGON = ['#23272c', '#1d2126', '#2c3138'];
const RED = ['#8e3b3b', '#7d3333'];
// Box rotated about Y (curved bar segments, angled pieces).
function boxY(m, cx, cy, cz, sx, sy, sz, ang, color, topColor = null) {
  const t = new Mesh(); box(t, 0, 0, 0, sx, sy, sz, color, topColor);
  const c = Math.cos(ang), s = Math.sin(ang);
  m.merge(t, ([x, y, z]) => [cx + x * c + z * s, cy + y, cz - x * s + z * c],
             ([x, y, z]) => [x * c + z * s, y, -x * s + z * c]);
}
// Box rotated about X (dragon snout/jaw pitch, stair stringers).
function boxX(m, cx, cy, cz, sx, sy, sz, ang, color, topColor = null) {
  const t = new Mesh(); box(t, 0, 0, 0, sx, sy, sz, color, topColor);
  const c = Math.cos(ang), s = Math.sin(ang);
  m.merge(t, ([x, y, z]) => [cx + x, cy + y * c - z * s, cz + y * s + z * c],
             ([x, y, z]) => [x, y * c - z * s, y * s + z * c]);
}
function flame(m, cx, cy, cz, s = 1) {
  for (let i = 0; i < 5; i++)
    crystal(m, cx + rr(-0.16, 0.16) * s, cy + rr(0, 0.14) * s, cz + rr(-0.16, 0.16) * s,
      rr(0.07, 0.13) * s, rr(0.2, 0.38) * s, FIRE);
}
function logs(m, cx, cy, cz, s = 1) {
  for (let i = 0; i < 4; i++) {
    const a = i / 4 * Math.PI + rr(-0.2, 0.2);
    limb(m, [cx - Math.cos(a) * 0.34 * s, cy, cz - Math.sin(a) * 0.34 * s],
            [cx + Math.cos(a) * 0.34 * s, cy + 0.05 * s, cz + Math.sin(a) * 0.34 * s], 0.07 * s, pick(DARKWOOD), 6);
  }
}
function barrelBody(m, cx, cy, cz, s = 1) {
  cyl(m, cx, cz, 0.3 * s, 0.36 * s, cy, cy + 0.42 * s, 10, () => shade(pick(WOOD), rr(0.85, 1.05)));
  cyl(m, cx, cz, 0.36 * s, 0.3 * s, cy + 0.42 * s, cy + 0.84 * s, 10, () => shade(pick(WOOD), rr(0.85, 1.05)));
  for (const y of [0.1, 0.42, 0.74])
    cyl(m, cx, cz, (y === 0.42 ? 0.375 : 0.335) * s, (y === 0.42 ? 0.375 : 0.335) * s,
      cy + y * s, cy + (y + 0.06) * s, 10, () => shade(pick(IRON), 0.9), false);
  cyl(m, cx, cz, 0.29 * s, 0.29 * s, cy + 0.84 * s, cy + 0.87 * s, 10, () => shade(pick(PLANK), 1.0));
}
function mug(m, cx, cy, cz) {
  cyl(m, cx, cz, 0.055, 0.065, cy, cy + 0.13, 8, () => shade(pick(WOOD), rr(0.9, 1.1)));
  cyl(m, cx, cz, 0.058, 0.058, cy + 0.125, cy + 0.14, 8, () => shade('#e8d9a8', 1.1)); // foam
}

// ---- furniture ----
function roundTable() {
  const m = new Mesh();
  cyl(m, 0, 0, 0.72, 0.72, 0.7, 0.78, 12, () => shade(pick(PLANK), rr(0.9, 1.08)));
  cyl(m, 0, 0, 0.09, 0.12, 0.08, 0.7, 8, () => shade(pick(DARKWOOD), 0.95));
  cyl(m, 0, 0, 0.34, 0.26, 0, 0.09, 10, () => shade(pick(DARKWOOD), 0.9));
  mug(m, 0.3, 0.78, 0.18); mug(m, -0.34, 0.78, -0.12);
  cyl(m, -0.1, 0.3, 0.16, 0.13, 0.78, 0.81, 10, () => shade(pick(PAPER), 0.95)); // plate
  return m;
}
function longTable() {
  const m = new Mesh();
  for (let i = 0; i < 3; i++) box(m, 0, 0.74, -0.32 + i * 0.32, 2.2, 0.09, 0.3, pick(PLANK));
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    box(m, sx * 0.95, 0.35, sz * 0.36, 0.13, 0.7, 0.13, pick(DARKWOOD));
  box(m, 0, 0.18, 0, 1.9, 0.08, 0.1, pick(DARKWOOD));
  mug(m, 0.7, 0.79, 0.2); mug(m, -0.55, 0.79, -0.22); mug(m, 0.05, 0.79, -0.28);
  cyl(m, -0.15, 0.18, 0.17, 0.14, 0.79, 0.82, 10, () => shade(pick(PAPER), 0.95));
  box(m, 0.42, 0.83, -0.05, 0.3, 0.07, 0.18, '#c98a4b'); // bread loaf
  return m;
}
function bench() {
  const m = new Mesh();
  box(m, 0, 0.46, 0, 1.9, 0.09, 0.34, pick(PLANK));
  for (const sx of [-1, 1]) box(m, sx * 0.78, 0.21, 0, 0.12, 0.42, 0.3, pick(DARKWOOD));
  box(m, 0, 0.14, 0, 1.56, 0.07, 0.08, pick(DARKWOOD));
  return m;
}
function stool() {
  const m = new Mesh();
  cyl(m, 0, 0, 0.21, 0.19, 0.46, 0.53, 9, () => shade(pick(PLANK), rr(0.9, 1.05)));
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * Math.PI * 2 + 0.5;
    limb(m, [Math.cos(a) * 0.17, 0, Math.sin(a) * 0.17], [Math.cos(a) * 0.12, 0.47, Math.sin(a) * 0.12], 0.035, pick(DARKWOOD), 5);
  }
  return m;
}
function barCounter() { // curved: 5 arc segments, top slab overhang, foot rail
  const m = new Mesh(), R = 2.1;
  for (let i = 0; i < 5; i++) {
    const a = (i - 2) * 0.34, x = Math.sin(a) * R, z = (Math.cos(a) - 1) * R;
    boxY(m, x, 0.52, z, 1.42, 1.04, 0.62, -a, pick(WOOD));
    boxY(m, x, 1.08, z + 0.04, 1.5, 0.09, 0.78, -a, pick(PLANK), pick(PLANK));
    boxY(m, x, 0.16, z + 0.42, 1.42, 0.07, 0.07, -a, pick(IRON));
  }
  mug(m, -0.9, 1.13, 0.1); mug(m, 0.55, 1.13, 0.22);
  cyl(m, 1.25, -0.05, 0.07, 0.05, 1.13, 1.42, 7, () => shade('#4a6b4f', 1.05)); // bottle
  return m;
}
function barrelShelf() { // back-bar: frame, 2 shelves, mini barrels + bottles
  const m = new Mesh();
  for (const sx of [-1, 1]) box(m, sx * 1.35, 1.05, 0, 0.14, 2.1, 0.5, pick(DARKWOOD));
  box(m, 0, 2.14, 0, 2.9, 0.14, 0.56, pick(DARKWOOD));
  box(m, 0, 1.05, -0.24, 2.7, 2.1, 0.06, pick(WOOD));
  for (const y of [0.55, 1.25]) box(m, 0, y, 0, 2.7, 0.08, 0.5, pick(PLANK));
  barrelBody(m, -0.85, 1.29, 0, 0.62); barrelBody(m, 0.05, 1.29, 0, 0.62); barrelBody(m, 0.95, 0.59, 0, 0.62);
  for (let i = 0; i < 6; i++)
    cyl(m, -1.15 + i * 0.32, 0.08, 0.06, 0.04, 0.59, rr(0.88, 1.02), 6,
      () => shade(pick(['#4a6b4f', '#6b4a3a', '#3f5a6b', '#7a5a2e']), 1.05));
  mug(m, 0.85, 1.29, 0.1);
  return m;
}
const barrel = () => { const m = new Mesh(); barrelBody(m, 0, 0, 0); return m; };
function barrelStack() {
  const m = new Mesh();
  barrelBody(m, -0.42, 0, 0.1); barrelBody(m, 0.42, 0, 0.1); barrelBody(m, 0, 0, -0.52);
  barrelBody(m, 0, 0.87, -0.12, 0.92);
  return m;
}
// ---- fire pieces ----
function cauldron() {
  const m = new Mesh();
  cyl(m, 0, 0, 0.62, 0.72, 0.06, 0.3, 11, () => shade(pick(STONE), rr(0.8, 1.0))); // stone fire ring base
  logs(m, 0, 0.3, 0, 0.9); flame(m, 0, 0.42, 0, 1.1);
  cyl(m, 0, 0, 0.34, 0.58, 0.52, 0.92, 12, () => shade(pick(IRON), rr(0.75, 0.95))); // pot belly
  cyl(m, 0, 0, 0.58, 0.54, 0.92, 1.08, 12, () => shade(pick(IRON), rr(0.85, 1.0)));
  cyl(m, 0, 0, 0.52, 0.52, 1.06, 1.1, 12, () => shade(pick(SOUP), rr(1.0, 1.2))); // soup surface
  for (let i = 0; i < 3; i++) { // tripod legs + hanging chain hint
    const a = i / 3 * Math.PI * 2 + 0.4;
    limb(m, [Math.cos(a) * 0.62, 0, Math.sin(a) * 0.62], [Math.cos(a) * 0.4, 0.62, Math.sin(a) * 0.4], 0.04, pick(IRON), 5);
  }
  limb(m, [0.3, 1.08, 0.2], [0.62, 1.5, 0.34], 0.03, pick(WOOD), 5); // ladle handle
  return m;
}
function fireplace() {
  const m = new Mesh();
  box(m, 0, 0.08, 0.25, 2.3, 0.16, 1.3, pick(STONE)); // hearth slab
  for (const sx of [-1, 1]) box(m, sx * 0.85, 0.95, -0.1, 0.55, 1.9, 0.8, pick(STONE));
  box(m, 0, 2.0, -0.1, 2.3, 0.42, 0.85, pick(STONE)); // lintel
  box(m, 0, 2.32, -0.05, 2.5, 0.14, 1.0, pick(DARKWOOD)); // mantel shelf
  box(m, 0, 0.95, -0.42, 1.2, 1.75, 0.12, '#2e2a26'); // dark firebox back
  logs(m, 0, 0.24, 0.05, 1.15); flame(m, 0, 0.38, 0.05, 1.5);
  mug(m, -0.8, 2.39, -0.05);
  cyl(m, 0.75, -0.05, 0.05, 0.04, 2.39, 2.62, 7, () => shade(pick(PAPER), 1.05)); // candle
  crystal(m, 0.75, 2.7, -0.05, 0.035, 0.09, AMBER);
  return m;
}
function dragonHead() { // centrepiece over fireplace: silhouette first, glowing eyes/mouth
  const m = new Mesh();
  box(m, 0, 0.5, -0.55, 2.5, 1.0, 0.7, '#4a4238'); // mounting block / chimney base
  boxX(m, 0, 1.55, -0.15, 1.5, 1.05, 1.5, 0.18, pick(IRONDRAGON)); // skull
  boxX(m, 0, 1.28, 0.72, 0.92, 0.55, 1.15, 0.28, pick(IRONDRAGON)); // snout, pitched down
  boxX(m, 0, 0.86, 0.62, 0.78, 0.3, 1.0, -0.12, pick(IRONDRAGON)); // lower jaw, open
  flame(m, 0, 0.98, 0.78, 1.25); // mouth fire
  for (const sx of [-1, 1]) {
    crystal(m, sx * 0.48, 1.64, 0.72, 0.13, 0.17, AMBER); // glowing eyes
    boxZ(m, sx * 0.52, 2.02, 0.3, 0.5, 0.16, 0.6, sx * -0.35, pick(IRONDRAGON)); // brow ridge
    // swept-back horn: 3 tapering segments
    limb(m, [sx * 0.62, 2.05, -0.3], [sx * 1.05, 2.5, -0.75], 0.17, pick(IRONDRAGON), 7);
    limb(m, [sx * 1.05, 2.5, -0.75], [sx * 1.28, 3.0, -1.0], 0.11, pick(IRONDRAGON), 6);
    limb(m, [sx * 1.28, 3.0, -1.0], [sx * 1.36, 3.42, -1.08], 0.05, pick(BONE), 5);
    // cheek fin spikes
    for (let i = 0; i < 3; i++)
      limb(m, [sx * 0.72, 1.75 - i * 0.28, -0.25 - i * 0.12],
              [sx * (1.15 + i * 0.08), 1.62 - i * 0.3, -0.55 - i * 0.14], 0.06, pick(IRONDRAGON), 5);
    // fangs
    limb(m, [sx * 0.34, 1.12, 1.12], [sx * 0.34, 0.78, 1.16], 0.055, pick(BONE), 5);
    limb(m, [sx * 0.3, 0.98, 1.02], [sx * 0.3, 1.2, 1.06], 0.04, pick(BONE), 5);
    crystal(m, sx * 0.2, 1.52, 1.18, 0.05, 0.08, FIRE); // nostril embers
  }
  for (let i = 0; i < 4; i++) // crest spikes along skull top
    limb(m, [0, 2.12 - i * 0.06, 0.25 - i * 0.34], [0, 2.52 - i * 0.1, 0.05 - i * 0.36], 0.07, pick(IRONDRAGON), 5);
  return m;
}
// ---- structure / dressing ----
function railing() { // balcony segment 3 m: posts, top rail, balusters
  const m = new Mesh();
  box(m, 0, 1.02, 0, 3.0, 0.11, 0.16, pick(DARKWOOD));
  box(m, 0, 0.12, 0, 3.0, 0.09, 0.13, pick(DARKWOOD));
  for (const x of [-1.42, 0, 1.42]) box(m, x, 0.52, 0, 0.15, 1.04, 0.15, pick(WOOD));
  for (let i = 0; i < 10; i++) {
    const x = -1.28 + i * 0.285;
    if (Math.abs(x) < 0.12) continue;
    box(m, x, 0.56, 0, 0.06, 0.82, 0.06, pick(WOOD));
  }
  for (const x of [-1.42, 1.42]) crystal(m, x, 1.16, 0, 0.07, 0.1, AMBER); // post lanterns glow caps
  return m;
}
function stairs() { // 6 steps up to balcony height ~1.5 m, stringers + handrail
  const m = new Mesh();
  for (let i = 0; i < 6; i++)
    box(m, 0, 0.125 + i * 0.25, 1.05 - i * 0.42, 1.5, 0.25 + i * 0.25, 0.44, pick(PLANK));
  for (const sx of [-1, 1]) {
    limb(m, [sx * 0.82, 0.75, 1.35], [sx * 0.82, 2.35, -1.25], 0.055, pick(DARKWOOD), 6); // handrail
    for (let i = 0; i < 4; i++)
      box(m, sx * 0.82, 0.45 + i * 0.42, 1.15 - i * 0.75, 0.09, 0.9 + i * 0.35, 0.09, pick(WOOD));
  }
  return m;
}
function noticeBoard() {
  const m = new Mesh();
  for (const sx of [-1, 1]) box(m, sx * 0.62, 0.75, 0, 0.11, 1.5, 0.11, pick(DARKWOOD));
  box(m, 0, 1.45, 0, 1.5, 1.05, 0.08, pick(WOOD));
  box(m, 0, 2.04, 0.04, 1.66, 0.1, 0.3, pick(DARKWOOD)); // little roof
  for (let i = 0; i < 7; i++)
    box(m, rr(-0.55, 0.55), rr(1.12, 1.78), 0.06, rr(0.2, 0.34), rr(0.26, 0.4), 0.02,
      pick(PAPER));
  box(m, 0.32, 1.62, 0.07, 0.3, 0.38, 0.02, '#c9a14a'); // wanted poster, gold tint
  return m;
}
function lantern() { // standing post lantern, amber core
  const m = new Mesh();
  cyl(m, 0, 0, 0.2, 0.14, 0, 0.12, 9, () => shade(pick(IRON), 0.9));
  cyl(m, 0, 0, 0.045, 0.045, 0.12, 1.55, 7, () => shade(pick(DARKWOOD), 0.95));
  box(m, 0, 1.78, 0, 0.4, 0.46, 0.4, pick(IRON));
  crystal(m, 0, 1.78, 0, 0.07, 0.12, AMBER);
  cyl(m, 0, 0, 0.3, 0.05, 2.0, 2.24, 8, () => shade(pick(IRON), 0.85)); // cap cone
  return m;
}
function tabletopSet() { // mugs + plates + bread, for dressing tables/bars (sits at y=0)
  const m = new Mesh();
  mug(m, -0.28, 0, 0.1); mug(m, 0.3, 0, -0.16);
  cyl(m, 0.02, 0.22, 0.17, 0.14, 0, 0.03, 10, () => shade(pick(PAPER), 0.95));
  box(m, 0.02, 0.07, 0.22, 0.24, 0.07, 0.14, '#c98a4b');
  cyl(m, -0.34, -0.24, 0.05, 0.04, 0, 0.2, 7, () => shade(pick(PAPER), 1.05)); // candle
  crystal(m, -0.34, 0.27, -0.24, 0.032, 0.08, AMBER);
  return m;
}
function plankFloor() { // 4x4 m flat tile, plank rows
  const m = new Mesh();
  for (let i = 0; i < 8; i++)
    box(m, 0, 0.05, -1.75 + i * 0.5, 4, 0.1, 0.46, pick(PLANK));
  return m;
}
function stoneFloor() { // 4x4 m flat tile, warm stone slabs
  const m = new Mesh();
  for (let ix = 0; ix < 4; ix++) for (let iz = 0; iz < 4; iz++)
    box(m, -1.5 + ix, 0.05, -1.5 + iz, 0.94, 0.1, 0.94,
      pick(['#8a7f6e', '#7d7263', '#968a76', '#847763']));
  return m;
}
// ---- minimal GLB writer (gen-ruin pattern + alpha/metallic options) ----
function writeGlb(path, mesh, name, opts = {}) {
  const pos = new Float32Array(mesh.pos), nor = new Float32Array(mesh.nor),
    colr = new Float32Array(mesh.col), idx = new Uint32Array(mesh.idx);
  const bin = Buffer.concat([pos, nor, colr, idx].map(a => Buffer.from(a.buffer, a.byteOffset, a.byteLength)));
  const min = [0, 1, 2].map(k => Math.min(...mesh.pos.filter((_, i) => i % 3 === k)));
  const max = [0, 1, 2].map(k => Math.max(...mesh.pos.filter((_, i) => i % 3 === k)));
  const mat = { name: 'vertex-colour', doubleSided: true,
    pbrMetallicRoughness: { metallicFactor: opts.metallic ?? 0, roughnessFactor: opts.roughness ?? 1 } };
  if (opts.emissive) mat.emissiveFactor = opts.emissive;
  if (opts.alpha != null) {
    mat.alphaMode = 'BLEND';
    mat.pbrMetallicRoughness.baseColorFactor = [1, 1, 1, opts.alpha];
  }
  const gltf = {
    asset: { version: '2.0', generator: 'tools/gen-tavern-assets.mjs (procedural, BuildingModule)' },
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


mkdirSync(new URL('../assets/props/tavern/', import.meta.url), { recursive: true });
const PIECES = [
  ['tavern-round-table.glb', roundTable, {}],
  ['tavern-long-table.glb', longTable, {}],
  ['tavern-bench.glb', bench, {}],
  ['tavern-stool.glb', stool, {}],
  ['tavern-bar-counter.glb', barCounter, {}],
  ['tavern-barrel-shelf.glb', barrelShelf, {}],
  ['tavern-barrel.glb', barrel, {}],
  ['tavern-barrel-stack.glb', barrelStack, {}],
  ['tavern-cauldron.glb', cauldron, { emissive: [0.16, 0.06, 0.01] }],
  ['tavern-fireplace.glb', fireplace, { emissive: [0.16, 0.06, 0.01] }],
  ['tavern-dragon-head.glb', dragonHead, { emissive: [0.07, 0.025, 0.005] }],
  ['tavern-railing.glb', railing, {}],
  ['tavern-stairs.glb', stairs, {}],
  ['tavern-notice-board.glb', noticeBoard, {}],
  ['tavern-lantern.glb', lantern, { emissive: [0.3, 0.16, 0.04] }],
  ['tavern-tabletop-set.glb', tabletopSet, { emissive: [0.1, 0.05, 0.01] }],
  ['tavern-plank-floor.glb', plankFloor, {}],
  ['tavern-stone-floor.glb', stoneFloor, {}],
];
for (const [file, make, opts] of PIECES) {
  const r = writeGlb(new URL('../assets/props/tavern/' + file, import.meta.url), make(), file.replace('.glb', ''), opts);
  console.log(file, r.tris, 'tris', r.size.join(' x '), 'm');
}
