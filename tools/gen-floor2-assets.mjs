// Procedural low-poly Floor 2 / boss kit (2026-12-25), from Michael's Chapter 1 decisions:
// Floor 2 darker, temple-guardian magical golem, hip-sized magical-battery artifact (replaces
// golden statue as objective), mountains of gold, traps (Muse's choice), loan items
// (torch/rope/grapple), sunlit-through-cracks but somewhat dark, bandit tavern boss.
// Free-first check: KayKit coin_stack_large is 1,776 tris (a whole room budget for one pile),
// torch/spike pieces are texture-atlas coloured on a 4 m grid — both fight the vertex-colour
// seam and tri budgets, so this batch is procedural like gen-ruin-assets.mjs: seeded, vertex
// colours, flat shading, one material per GLB, origin at ground centre, +Z = front.
// Bandit is a stylised miniature/placeholder (red cape, hand crossbow, grey skin, pointed
// ears) — silhouette reference for the character pipeline, not a final character.
// Run: node tools/gen-floor2-assets.mjs → assets/props/floor2/*.glb (+ tri counts)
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

// ---- magical battery artifact: hip-sized (0.52 m), caged teal core, belt clip, carry ring ----
function artifact() {
  const m = new Mesh();
  cyl(m, 0, 0, 0.13, 0.11, 0, 0.07, 9, () => shade(pick(GOLD), rr(0.85, 1.1)));            // base cap
  cyl(m, 0, 0, 0.11, 0.13, 0.4, 0.47, 9, () => shade(pick(GOLD), rr(0.85, 1.1)));           // top cap
  crystal(m, 0, 0.235, 0, 0.085, 0.17);                                                     // glowing core
  for (let i = 0; i < 4; i++) {                                                             // cage bars
    const a = i / 4 * Math.PI * 2 + 0.4;
    limb(m, [Math.cos(a) * 0.125, 0.05, Math.sin(a) * 0.125], [Math.cos(a) * 0.125, 0.42, Math.sin(a) * 0.125], 0.018, pick(IRON), 5);
  }
  cyl(m, 0, 0, 0.135, 0.135, 0.2, 0.245, 9, () => shade(pick(GOLD), 0.95), false);          // mid band
  for (let i = 0; i < 8; i++) {                                                             // carry ring on top
    const a0 = i / 8 * Math.PI * 2, a1 = (i + 1) / 8 * Math.PI * 2;
    limb(m, [Math.cos(a0) * 0.07, 0.47 + Math.sin(a0) * 0.05 + 0.05, 0],
            [Math.cos(a1) * 0.07, 0.47 + Math.sin(a1) * 0.05 + 0.05, 0], 0.014, pick(GOLD), 4);
  }
  box(m, 0, 0.26, -0.145, 0.05, 0.3, 0.03, pick(IRON));                                     // belt clip (back)
  return m;
}
// ---- temple guardian golem: ~3.3 m, stone slabs, moss, teal core matching the artifact ----
function golem() {
  const m = new Mesh();
  for (const s of [-1, 1]) {                                                                // legs + feet
    box(m, s * 0.42, 0.55, 0, 0.52, 1.1, 0.6, pick(DARK), pick(MOSS));
    box(m, s * 0.42, 0.09, 0.14, 0.62, 0.18, 0.95, pick(DARK));
    rock(m, s * 0.42, 1.18, 0, 0.34, DARK, 0.7);                                            // knee boulders
  }
  box(m, 0, 1.32, 0, 1.25, 0.42, 0.78, pick(DARK));                                         // pelvis
  boxZ(m, 0, 1.95, 0, 1.55, 0.95, 0.92, 0.03, pick(DARK), pick(MOSS));                      // torso slab
  box(m, 0, 2.48, 0, 1.8, 0.34, 1.0, pick(DARK), pick(MOSS));                               // shoulder beam
  crystal(m, 0, 2.0, 0.5, 0.21, 0.34);                                                      // chest core
  for (let i = 0; i < 8; i++) {                                                             // core cage ring
    const a0 = i / 8 * Math.PI * 2, a1 = (i + 1) / 8 * Math.PI * 2;
    limb(m, [Math.cos(a0) * 0.3, 2.0 + Math.sin(a0) * 0.3, 0.52],
            [Math.cos(a1) * 0.3, 2.0 + Math.sin(a1) * 0.3, 0.52], 0.035, pick(GOLD), 4);
  }
  for (const s of [-1, 1]) {                                                                // arms: shoulder rock, long forearm, fist
    rock(m, s * 1.12, 2.55, 0, 0.46, DARK, 0.85);
    limb(m, [s * 1.18, 2.4, 0], [s * 1.34, 1.62, 0.08], 0.24, pick(DARK), 8);
    limb(m, [s * 1.34, 1.62, 0.08], [s * 1.3, 0.92, 0.16], 0.3, pick(DARK), 8);
    rock(m, s * 1.3, 0.72, 0.18, 0.4, DARK, 0.9);                                           // fist
    crystal(m, s * 0.55, 2.78, -0.32, 0.11, 0.3);                                           // back shards
  }
  box(m, 0, 2.92, 0.05, 0.52, 0.5, 0.52, pick(DARK), pick(MOSS));                           // head, sunk in shoulders
  box(m, 0, 3.22, 0.02, 0.66, 0.14, 0.66, pick(STONE), pick(MOSS));                         // brow/crown slab
  for (const s of [-1, 1]) crystal(m, s * 0.14, 2.95, 0.33, 0.045, 0.07);                   // glowing eyes
  for (let i = 0; i < 6; i++)                                                               // moss tufts
    rock(m, rr(-0.9, 0.9), rr(2.55, 2.72), rr(-0.4, 0.4), rr(0.12, 0.22), MOSS, 0.5);
  return m;
}
// ---- gold piles: coin-disc mound, warm emissive-ish ----
function goldPile(R, H, coins) {
  const m = new Mesh();
  cyl(m, 0, 0, R, R * 0.18, 0, H, 14, () => shade(pick(GOLD), rr(0.75, 1.05)));
  cyl(m, 0, 0, R * 1.12, R * 0.95, 0, H * 0.16, 14, () => shade(pick(GOLD), rr(0.65, 0.9))); // spill skirt
  for (let i = 0; i < coins; i++) {
    const a = rr(0, 6.28), t = Math.pow(rnd(), 0.6), r = R * (1 - t * 0.82);
    const x = Math.cos(a) * r, z = Math.sin(a) * r, y = H * t + 0.02, s = rr(0.08, 0.15), q = rr(0, 3.14);
    const dx = Math.cos(q) * s, dz = Math.sin(q) * s;   // flat coin quad (2 tris, reads as coin disc at scale)
    m.quad([x - dx, y, z - dz], [x + dz, y + 0.015, z - dx], [x + dx, y, z + dz], [x - dz, y - 0.01, z + dx],
      shade(pick(GOLD), rr(0.95, 1.35)));
  }
  for (let i = 0; i < Math.floor(coins / 14); i++)                                          // gem glints
    crystal(m, rr(-R * 0.6, R * 0.6), rr(H * 0.25, H * 0.8), rr(-R * 0.6, R * 0.6), 0.05, 0.09,
      rnd() < 0.6 ? TEAL : ['#c23b4e', '#e0586e']);
  return m;
}
const goldSmall = () => goldPile(0.85, 0.55, 42);
const goldLarge = () => goldPile(1.75, 1.35, 95);                                           // mountain of gold
// ---- traps: readable telegraphing in temple language ----
function spikePit() {
  const m = new Mesh();
  box(m, 0, 0.05, 0, 2.0, 0.1, 2.0, pick(DARK), pick(STONE));                              // rim slab
  box(m, 0, 0.11, 0, 1.6, 0.04, 1.6, '#14161a');                                            // black pit
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const x = -0.52 + i * 0.52, z = -0.52 + j * 0.52;
    cyl(m, x, z, 0.13, 0.0, 0.1, rr(0.55, 0.78), 6, k => shade(k % 2 ? pick(IRON) : pick(BONE), rr(0.8, 1.1)));
  }
  for (const s of [-1, 1]) box(m, s * 0.88, 0.16, 0, 0.16, 0.12, 1.9, pick(GOLD));           // warning trim
  return m;
}
function dartWall() {
  const m = new Mesh();
  for (let row = 0; row < 4; row++) {
    let x = -1.0 + (row % 2) * 0.25;
    while (x < 0.95) {
      const w = Math.min(rr(0.45, 0.7), 1.0 - x);
      box(m, x + w / 2, 0.26 + row * 0.5, 0, w - 0.04, 0.46, 0.55, pick(DARK), row === 3 ? pick(MOSS) : null);
      x += w;
    }
  }
  for (const [x, y] of [[-0.62, 1.55], [0, 1.7], [0.62, 1.55], [-0.32, 1.05], [0.32, 1.05]]) {
    box(m, x, y, 0.29, 0.24, 0.24, 0.04, pick(GOLD));                                        // gold-rimmed dart hole
    box(m, x, y, 0.32, 0.15, 0.15, 0.04, '#101216');
  }
  limb(m, [0.32, 1.05, 0.3], [0.38, 0.98, 0.85], 0.02, '#7ed957', 5);                       // poison dart sticking out
  tripwire(m, -0.9, 1.0, 0.9, 1.0);
  cyl(m, 0.38, 0.85, 0.001, 0.07, 0.92, 1.04, 5, () => shade('#c23b4e', 1.0));               // fletching hint
  return m;
}
function pressurePlate() {
  const m = new Mesh();
  box(m, 0, 0.04, 0, 1.0, 0.08, 1.0, pick(DARK), pick(MOSS));
  cyl(m, 0, 0, 0.36, 0.36, 0.08, 0.14, 12, () => shade(pick(STONE), rr(0.9, 1.1)));         // plate
  cyl(m, 0, 0, 0.24, 0.24, 0.14, 0.16, 12, () => shade(pick(GOLD), rr(0.9, 1.15)), false);  // glyph ring
  crystal(m, 0, 0.17, 0, 0.07, 0.05);
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    cyl(m, sx * 0.4, sz * 0.4, 0.05, 0.05, 0.08, 0.15, 6, () => shade(pick(IRON), 1));       // corner studs
  return m;
}
function boulder() { const m = new Mesh(); rock(m, 0, 0.62, 0, 0.78, DARK, 0.92); return m; }
function grooveTile() {                                                                     // 2 x 4 m boulder track
  const m = new Mesh();
  box(m, 0, 0.04, 0, 2.0, 0.08, 4.0, pick(DARK), pick(STONE));
  box(m, 0, 0.09, 0, 1.1, 0.03, 3.9, '#24281f');                                            // worn channel
  for (const s of [-1, 1]) box(m, s * 0.72, 0.12, 0, 0.22, 0.1, 3.9, pick(STONE), pick(MOSS)); // guide rails
  for (let i = 0; i < 6; i++) box(m, rr(-0.4, 0.4), 0.12, -1.7 + i * 0.68, 0.16, 0.05, 0.1, pick(GOLD)); // scuff marks
  return m;
}

// ---- trap-card alignment (Michael's nine-types ref): scythe, falling block, foot spike,
// acid bucket, falling pit, steel tooth; poison dart = dart wall above, spike pit above.
// Every trap carries a visible trigger: tripwire line + anchor pegs, like the cards. ----
function tripwire(m, x0, z0, x1, z1, y = 0.16) {
  limb(m, [x0, y, z0], [x1, y, z1], 0.012, '#d8d2c2', 4);
  for (const [x, z] of [[x0, z0], [x1, z1]]) box(m, x, 0.09, z, 0.07, 0.18, 0.07, pick(IRON));
}
function scytheBlade(m, cx, cy, cz, R, a0, a1, horizontal = false) {
  const N = 7;
  for (let i = 0; i < N; i++) {
    const t0 = a0 + (a1 - a0) * i / N, t1 = a0 + (a1 - a0) * (i + 1) / N;
    const p = t => horizontal ? [cx + Math.cos(t) * R, cy, cz + Math.sin(t) * R]
                              : [cx + Math.cos(t) * R, cy + Math.sin(t) * R, cz];
    const [ax, ay, az] = p(t0), [bx, by, bz] = p(t1);
    const w = 0.16 * (1 - i / N * 0.75);   // blade tapers to the tip
    if (horizontal) m.quad([ax, ay - w / 2, az], [bx, by - w / 2, bz], [bx, by + w / 2, bz], [ax, ay + w / 2, az],
      shade(i % 2 ? '#c9ced4' : '#aeb6be', 1.05));
    else m.quad([ax, ay, az - w / 2], [bx, by, bz - w / 2], [bx, by, bz + w / 2], [ax, ay, az + w / 2],
      shade(i % 2 ? '#c9ced4' : '#aeb6be', 1.05));
  }
}
function scytheTrap() {   // wall scythe: pivot wheel low on wall, blade arcs overhead
  const m = new Mesh();
  box(m, 0, 0.8, -0.32, 1.7, 1.6, 0.4, pick(DARK), pick(MOSS));
  cyl(m, 0.55, -0.05, 0.3, 0.3, 0.55, 0.68, 10, () => shade(pick(IRON), 1));   // pivot drum (axis Y approx)
  limb(m, [0.55, 0.62, 0], [-0.15, 1.9, 0.05], 0.045, pick(WOOD), 6);          // haft
  scytheBlade(m, -0.15, 1.9, 0.05, 0.95, 0.5, 2.5);
  tripwire(m, -0.85, 0.75, 0.85, 0.75);
  return m;
}
function cornerScythe() { // corner scythe: horizontal blade sweeping at ankle height
  const m = new Mesh();
  box(m, -0.7, 0.55, -0.3, 0.55, 1.1, 0.45, pick(DARK), pick(MOSS));
  cyl(m, -0.7, -0.05, 0.2, 0.2, 0.42, 0.58, 9, () => shade(pick(IRON), 1));
  limb(m, [-0.7, 0.5, 0], [0.1, 0.5, 0.25], 0.04, pick(WOOD), 6);
  scytheBlade(m, -0.7, 0.5, 0, 1.35, -0.5, 1.15, true);
  tripwire(m, -0.2, 0.85, 0.9, 0.85);
  return m;
}
function fallingBlock() { // suspended ceiling block on chains over a marked plate
  const m = new Mesh();
  box(m, 0, 0.05, 0, 1.9, 0.1, 1.9, pick(DARK), pick(MOSS));
  box(m, 0, 0.12, 0, 1.3, 0.05, 1.3, pick(GOLD));                              // warning plate
  box(m, 0, 2.35, 0, 1.45, 0.85, 1.45, pick(DARK), pick(STONE));               // the block
  box(m, 0, 1.9, 0, 1.2, 0.12, 1.2, pick(STONE));
  for (const sx of [-1, 1]) for (const sz of [-1, 1])
    limb(m, [sx * 0.6, 2.75, sz * 0.6], [sx * 0.85, 3.5, sz * 0.85], 0.025, pick(IRON), 4);  // chains up
  tripwire(m, -0.9, 1.05, 0.9, 1.05);
  return m;
}
function footSpike() {    // single tall spike through a floor plate, lever + wire beside
  const m = new Mesh();
  box(m, 0, 0.05, 0, 1.0, 0.1, 1.0, pick(DARK), pick(STONE));
  cyl(m, 0, 0, 0.3, 0.3, 0.1, 0.16, 10, () => shade(pick(STONE), 1));
  cyl(m, 0, 0, 0.07, 0.0, 0.12, 1.25, 7, i => shade(i % 2 ? pick(IRON) : '#c9ced4', 1.05));
  limb(m, [0.42, 0.1, 0.35], [0.42, 0.42, 0.35], 0.03, pick(WOOD), 5);         // trigger lever
  rock(m, 0.42, 0.46, 0.35, 0.07, [pick(GOLD)], 0.9);
  tripwire(m, -0.45, 0.62, 0.45, 0.62);
  return m;
}
function acidBucket() {   // tipped bucket on a wall bracket, acid drip + puddle
  const m = new Mesh();
  box(m, 0, 1.15, -0.38, 0.9, 2.3, 0.35, pick(DARK), pick(STONE));
  limb(m, [0, 1.95, -0.2], [0, 1.95, 0.35], 0.04, pick(IRON), 5);              // bracket arm
  const bucket = new Mesh();
  cyl(bucket, 0, 0, 0.3, 0.24, 0, 0.55, 9, () => shade(pick(WOOD), rr(0.85, 1.05)));
  cyl(bucket, 0, 0, 0.27, 0.27, 0.48, 0.55, 9, () => shade('#2f6b24', 1.1));   // acid surface
  m.merge(bucket, ([x, y, z]) => [x, 1.72 + y * 0.82 - z * 0.55, 0.32 + z * 0.82 + y * 0.55],
                  ([x, y, z]) => [x, y * 0.82 - z * 0.55, z * 0.82 + y * 0.55]);   // tipped forward
  limb(m, [0, 1.78, 0.62], [0, 0.12, 0.68], 0.025, '#2f6b24', 5);               // acid stream
  cyl(m, 0, 0.68, 0.42, 0.42, 0.02, 0.06, 10, () => shade('#2a5c20', rr(1.0, 1.2))); // puddle
  tripwire(m, -0.45, 0.95, 0.45, 0.95);
  return m;
}
function fallingPit() {   // hinged trapdoor slab dropped open over a black pit
  const m = new Mesh();
  box(m, 0, 0.05, 0, 2.0, 0.1, 2.0, pick(DARK), pick(STONE));
  box(m, 0, 0.11, 0.15, 1.55, 0.04, 1.45, '#0c0e11');                          // pit mouth
  const slab = new Mesh(); box(slab, 0, 0, 0, 1.5, 0.09, 1.4, pick(IRON), pick(IRON));
  m.merge(slab, ([x, y, z]) => [x, 0.12 + (z + 0.7) * -0.62 + y, -0.55 + (z + 0.7) * 0.78],
                ([x, y, z]) => [x, y * 0.78 - z * 0.62, y * 0.62 + z * 0.78]);   // slab swung down into pit
  for (const s of [-1, 1]) cyl(m, s * 0.55, -0.55, 0.06, 0.06, 0.08, 0.2, 6, () => shade(pick(IRON), 1)); // hinges
  tripwire(m, -0.9, 1.1, 0.9, 1.1);
  return m;
}
function steelTooth() {   // rows of small steel teeth through floor slots
  const m = new Mesh();
  box(m, 0, 0.05, 0, 2.0, 0.1, 1.0, pick(DARK), pick(STONE));
  for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) {
    const x = -0.78 + i * 0.39, z = -0.24 + j * 0.48;
    box(m, x, 0.11, z, 0.24, 0.03, 0.14, '#14161a');                           // slot
    cyl(m, x, z, 0.09, 0.0, 0.1, rr(0.34, 0.5), 5, () => shade('#c9ced4', rr(0.95, 1.15)));
  }
  tripwire(m, -0.9, 0.68, 0.9, 0.68);
  return m;
}

// ---- loan items ----
function torch(lit) {
  const m = new Mesh();
  cyl(m, 0, 0, 0.16, 0.2, 0, 0.12, 8, () => shade(pick(DARK), 0.9));                        // stone holder base
  limb(m, [0, 0.08, 0], [0.06, 0.78, 0], 0.045, pick(WOOD), 7);                             // handle
  cyl(m, 0.06, 0, 0.085, 0.065, 0.72, 0.92, 8, () => shade(lit ? '#8a5a30' : '#2e2a26', rr(0.85, 1.1))); // wrapped head
  cyl(m, 0.06, 0, 0.09, 0.09, 0.7, 0.75, 8, () => shade(pick(IRON), 1), false);
  if (lit) {
    cyl(m, 0.06, 0, 0.11, 0.0, 0.9, 1.32, 8, i => shade(i % 2 ? '#ff8a2a' : '#ffb35c', rr(1.1, 1.5)));
    cyl(m, 0.06, 0, 0.055, 0.0, 0.95, 1.22, 7, () => shade('#ffe9a8', 1.5));
  }
  return m;
}
function ropeCoil() {
  const m = new Mesh();
  for (let ring = 0; ring < 3; ring++) {   // annulus bands: top + outer wall quads, 4 tris/segment
    const R = 0.36 - ring * 0.05, y = 0.02 + ring * 0.1, h = 0.09;
    for (let i = 0; i < 12; i++) {
      const a0 = i / 12 * Math.PI * 2, a1 = (i + 1) / 12 * Math.PI * 2;
      const p = (a, r, yy) => [Math.cos(a) * r, yy, Math.sin(a) * r];
      m.quad(p(a0, R - 0.09, y + h), p(a1, R - 0.09, y + h), p(a1, R, y + h), p(a0, R, y + h), shade(pick(ROPE), rr(0.95, 1.15)));
      m.quad(p(a0, R, y), p(a1, R, y), p(a1, R, y + h), p(a0, R, y + h), shade(pick(ROPE), rr(0.75, 0.95)));
    }
  }
  limb(m, [0.3, 0.3, 0.1], [0.62, 0.06, 0.42], 0.045, pick(ROPE), 5);                        // loose end
  limb(m, [0.62, 0.06, 0.42], [0.85, 0.05, 0.3], 0.045, pick(ROPE), 5);
  return m;
}
function grapple() {
  const m = new Mesh();
  const coil = ropeCoil(); m.merge(coil, ([x, y, z]) => [x * 0.8 - 0.15, y * 0.8, z * 0.8]);
  limb(m, [0.15, 0.05, 0], [0.42, 0.55, 0], 0.035, pick(IRON), 6);                          // shank
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * Math.PI * 2;
    limb(m, [0.42, 0.55, 0], [0.42 + Math.cos(a) * 0.22, 0.78, Math.sin(a) * 0.22], 0.03, pick(IRON), 5);
    limb(m, [0.42 + Math.cos(a) * 0.22, 0.78, Math.sin(a) * 0.22],
            [0.42 + Math.cos(a) * 0.3, 0.62, Math.sin(a) * 0.3], 0.022, pick(IRON), 5);     // hook barbs
  }
  limb(m, [-0.15, 0.32, 0], [0.2, 0.42, 0], 0.04, pick(ROPE), 5);                           // rope to coil
  return m;
}
// ---- Floor 2 darker architecture + sun-crack shaft ----
function darkFloor() {                                                                      // 4 x 4 m tile
  const m = new Mesh();
  box(m, 0, 0.03, 0, 4.0, 0.06, 4.0, pick(DARK));
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    const x0 = -2 + i + 0.03, z0 = -2 + j + 0.03, y = 0.09 + rr(-0.01, 0.01);
    m.quad([x0, y, z0 + 0.94], [x0 + 0.94, y, z0 + 0.94], [x0 + 0.94, y, z0], [x0, y, z0],
      mossy(pick(DARK), 0.12));
  }
  for (let i = 0; i < 5; i++) {                                                             // teal mineral speck
    const x = rr(-1.8, 1.8), z = rr(-1.8, 1.8);
    m.quad([x - 0.05, 0.105, z], [x + 0.05, 0.105, z], [x, 0.105, z - 0.05], [x, 0.105, z + 0.05], shade(pick(TEAL), 1.1));
  }
  return m;
}
function darkWall() {
  const m = new Mesh();
  for (let row = 0; row < 5; row++) {
    let x = -1.5 + (row % 2) * 0.24;
    while (x < 1.45) {
      const w = Math.min(rr(0.5, 0.85), 1.5 - x), h = row === 4 ? rr(0.12, 0.4) : 0.4;
      if (row < 4 || rnd() < 0.8)
        box(m, x + w / 2, row * 0.4 + h / 2, rr(-0.05, 0.05), w - 0.05, h - 0.04, rr(0.7, 0.9),
          pick(DARK), rnd() < 0.7 ? pick(MOSS) : null);
      x += w;
    }
  }
  return m;
}
function sunShaft() {                                                                       // slanted translucent shaft + light pool
  const m = new Mesh();
  const top = [0.9, 6.0, -0.6], bot = [-0.3, 0, 0.3];
  const ring = (c, r) => Array.from({ length: 10 }, (_, i) => {
    const a = i / 10 * Math.PI * 2; return [c[0] + Math.cos(a) * r, c[1], c[2] + Math.sin(a) * r];
  });
  const rt = ring(top, 0.55), rb = ring(bot, 1.45);
  for (let i = 0; i < 10; i++)
    m.quad(rb[i], rb[(i + 1) % 10], rt[(i + 1) % 10], rt[i], shade('#ffe9b0', rr(1.05, 1.3)));
  cyl(m, bot[0], bot[2], 1.5, 1.5, 0.02, 0.05, 12, () => shade('#ffedb8', 1.15));            // pool of light
  return m;
}
// ---- bandit boss miniature: grey skin, pointed ears, red cape, hand crossbow raised ----
function bandit() {
  const m = new Mesh(), SKIN = '#9aa3a8', CAPE = '#9e2430', LEATHER = '#6b4a2f', DARKC = '#3a3f45';
  for (const s of [-1, 1]) {
    limb(m, [s * 0.13, 0.85, 0], [s * 0.16, 0.12, 0.02], 0.09, DARKC, 7);                   // legs
    box(m, s * 0.16, 0.06, 0.08, 0.16, 0.12, 0.34, '#4a3524');                              // boots
  }
  boxZ(m, 0, 1.12, 0, 0.52, 0.62, 0.34, 0.04, LEATHER);                                     // torso armour
  box(m, 0, 0.84, 0, 0.54, 0.14, 0.36, '#4a3524');                                          // belt
  box(m, 0, 0.84, 0.2, 0.16, 0.12, 0.04, pick(GOLD));                                       // buckle
  rock(m, -0.36, 1.38, 0, 0.19, IRON, 0.75);                                                 // pauldron
  limb(m, [-0.34, 1.32, 0], [-0.48, 0.92, 0.1], 0.085, LEATHER, 7);                          // left arm down
  limb(m, [0.34, 1.36, 0], [0.62, 1.78, 0.08], 0.085, LEATHER, 7);                           // right arm raised
  rock(m, 0.64, 1.82, 0.08, 0.09, [SKIN], 0.9);                                              // hand
  boxZ(m, 0.78, 1.98, 0.08, 0.5, 0.09, 0.12, 0.7, WOOD[1]);                                 // crossbow stock
  for (let i = 0; i < 6; i++) {                                                             // crossbow bow arc
    const a0 = -1.1 + i / 6 * 2.2, a1 = -1.1 + (i + 1) / 6 * 2.2;
    limb(m, [0.95 + Math.sin(a0) * 0.05, 2.14 + Math.cos(a0) * 0.3, 0.08 + Math.sin(a0) * 0.3],
            [0.95 + Math.sin(a1) * 0.05, 2.14 + Math.cos(a1) * 0.3, 0.08 + Math.sin(a1) * 0.3], 0.022, IRON[0], 4);
  }
  rock(m, 0, 1.62, 0.02, 0.21, [SKIN], 1.05);                                                // head
  box(m, 0, 1.78, -0.03, 0.4, 0.16, 0.38, '#2b2e33');                                       // hair cap
  for (const s of [-1, 1])                                                                   // pointed ears
    limb(m, [s * 0.18, 1.64, 0], [s * 0.42, 1.74, -0.02], 0.045, SKIN, 5);
  const cape = new Mesh();                                                                   // red cape, angled back
  cape.quad([-0.34, 1.45, -0.2], [0.34, 1.45, -0.2], [0.52, 0.35, -0.62], [-0.52, 0.35, -0.62], shade(CAPE, 1.0));
  cape.quad([-0.3, 1.48, -0.16], [0.38, 1.42, -0.18], [0.44, 1.18, -0.34], [-0.36, 1.22, -0.3], shade(CAPE, 1.18)); // shoulder drape
  m.merge(cape);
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
    asset: { version: '2.0', generator: 'tools/gen-floor2-assets.mjs (procedural, BuildingModule)' },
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

mkdirSync(new URL('../assets/props/floor2/', import.meta.url), { recursive: true });
const PIECES = [
  ['floor2-artifact.glb', artifact, { emissive: [0.03, 0.32, 0.27], metallic: 0.45, roughness: 0.4 }],
  ['floor2-golem.glb', golem, { emissive: [0, 0.03, 0.025] }],
  ['floor2-gold-small.glb', goldSmall, { emissive: [0.06, 0.04, 0], metallic: 0.5, roughness: 0.45 }],
  ['floor2-gold-large.glb', goldLarge, { emissive: [0.06, 0.04, 0], metallic: 0.5, roughness: 0.45 }],
  ['floor2-spike-pit.glb', spikePit, {}],
  ['floor2-dart-wall.glb', dartWall, {}],
  ['floor2-pressure-plate.glb', pressurePlate, { emissive: [0.02, 0.12, 0.1] }],
  ['floor2-boulder.glb', boulder, {}],
  ['floor2-groove.glb', grooveTile, {}],
  ['floor2-torch-lit.glb', () => torch(true), { emissive: [0.3, 0.13, 0.02] }],
  ['floor2-torch-unlit.glb', () => torch(false), {}],
  ['floor2-rope-coil.glb', ropeCoil, {}],
  ['floor2-grapple.glb', grapple, {}],
  ['floor2-dark-floor.glb', darkFloor, {}],
  ['floor2-dark-wall.glb', darkWall, {}],
  ['floor2-sun-shaft.glb', sunShaft, { emissive: [0.22, 0.18, 0.09], alpha: 0.08 }],
  ['floor2-bandit.glb', bandit, {}],
  ['floor2-scythe.glb', scytheTrap, {}],
  ['floor2-corner-scythe.glb', cornerScythe, {}],
  ['floor2-falling-block.glb', fallingBlock, {}],
  ['floor2-foot-spike.glb', footSpike, {}],
  ['floor2-acid-bucket.glb', acidBucket, { emissive: [0.02, 0.07, 0.01] }],
  ['floor2-falling-pit.glb', fallingPit, {}],
  ['floor2-steel-tooth.glb', steelTooth, {}],
];
for (const [file, make, opts] of PIECES) {
  const r = writeGlb(new URL('../assets/props/floor2/' + file, import.meta.url), make(), file.replace('.glb', ''), opts);
  console.log(file, r.tris, 'tris', r.size.join(' x '), 'm');
}
