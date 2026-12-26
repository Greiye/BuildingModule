(() => {
  // core/catalog.js
  var CELL = 0.5;
  var MATERIALS = {
    wood: { name: "Wood", maxSupport: 100, minSupport: 10, vLoss: 0.03125, hLoss: 0.05, hp: 100, price: 4, color: "#a87a46", look: "planks" },
    core: { name: "Core wood", maxSupport: 140, minSupport: 10, vLoss: 0.025, hLoss: 0.04, hp: 180, price: 7, color: "#6f4a2c", look: "planks" },
    stone: { name: "Stone", maxSupport: 1e3, minSupport: 100, vLoss: 0.03125, hLoss: 0.25, hp: 300, price: 6, color: "#9a9c95", look: "blocks" },
    brick: { name: "Clay brick", maxSupport: 600, minSupport: 60, vLoss: 0.03, hLoss: 0.2, hp: 220, price: 5, color: "#a85a3f", look: "brick" },
    plaster: { name: "Plaster", maxSupport: 300, minSupport: 30, vLoss: 0.04, hLoss: 0.2, hp: 120, price: 3, color: "#e4dccb", look: "plain" },
    thatch: { name: "Thatch", maxSupport: 60, minSupport: 6, vLoss: 0.05, hLoss: 0.07, hp: 60, price: 2, color: "#c9a75a", look: "straw" },
    marble: { name: "Marble", maxSupport: 1200, minSupport: 120, vLoss: 0.03, hLoss: 0.3, hp: 400, price: 12, color: "#e8eaec", look: "marble" },
    iron: { name: "Iron", maxSupport: 1500, minSupport: 20, vLoss: 0.0175, hLoss: 0.0175, hp: 500, price: 15, color: "#5d636b", look: "metal" }
  };
  var STAMPS = {
    b05: { name: "Block 0.5", size: [1, 1, 1] },
    b1: { name: "Block 1", size: [2, 2, 2] },
    b2: { name: "Block 2", size: [4, 4, 4] },
    slab: { name: "Floor 2\xD72", size: [4, 1, 4] },
    wall: { name: "Wall 2\xD73", size: [4, 6, 1] },
    pillar: { name: "Pillar 3m", size: [1, 6, 1] },
    beam: { name: "Beam 2m", size: [4, 1, 1] },
    stairs: { name: "Stairs", size: [4, 4, 4], fn: (x, y, z) => y <= z },
    roof: { name: "Roof slope", size: [4, 4, 4], fn: (x, y, z) => y === z || y === z - 1 },
    door: { name: "Door 1\xD72", size: [2, 4, 1] },
    window: { name: "Window 1\xD71", size: [2, 2, 1] },
    ...PARKOUR_STAMPS()
  };
  function PARKOUR_STAMPS() {
    const p = (name, size, moves, fn) => ({ name, size, group: "parkour", moves, ...fn ? { fn } : {} });
    return {
      lowWall: p("Low wall 1 m", [4, 2, 1], "vault from agility 8"),
      vaultBox: p("Vault box", [4, 2, 2], "long vault from agility 8"),
      midWall: p("Wall 2 m", [4, 4, 1], "jump and pull up from agility 8"),
      highWall: p("High wall 4 m", [4, 8, 1], "run up it and grab the top from agility 10"),
      ledgeWall: p("Ledge wall 6 m", [6, 12, 2], "climb from slot to slot from agility 10", (x, y, z) => z === 0 || y !== 6 && y !== 9),
      runWall: p("Run wall 6 m", [12, 6, 1], "wall-run from agility 11"),
      slideGate: p("Slide gate", [6, 4, 1], "slide under from agility 7, or crawl", (x, y) => y >= 2 || x === 0 || x === 5),
      vaultWindow: p("Vault window", [6, 7, 1], "dive through from agility 8", (x, y) => y < 2 || y > 4 || x < 2 || x > 3),
      post: p("Post 1 m", [1, 2, 1], "precision jump from agility 8")
    };
  }
  var DECOR = {
    table: { name: "Table", rule: "floor", fp: [2, 2], h: 0.78, surface: 0.78, price: 40, comfort: 1, use: "eat" },
    chair: { name: "Chair", rule: "floor", fp: [1, 1], h: 0.95, price: 20, comfort: 1, use: "sit" },
    bed: { name: "Bed", rule: "floor", fp: [2, 4], h: 0.6, price: 90, comfort: 3, use: "sleep" },
    chest: { name: "Chest", rule: "floor", fp: [2, 1], h: 0.5, surface: 0.5, price: 35 },
    barrel: { name: "Barrel", rule: "floor", fp: [1, 1], h: 0.9, surface: 0.9, price: 15 },
    bookshelf: { name: "Bookshelf", rule: "floor", fp: [2, 1], h: 1.9, price: 60, comfort: 1, use: "read" },
    rug: { name: "Rug", rule: "floor", fp: [4, 3], h: 0.02, flat: true, price: 30, comfort: 1, use: "sit" },
    hearth: { name: "Hearth", rule: "floor", fp: [2, 2], h: 1, price: 80, glow: "#ff8a2a", comfort: 2, use: "warm" },
    workbench: { name: "Workbench", rule: "floor", fp: [3, 2], h: 0.9, surface: 0.9, price: 50 },
    fern: { name: "Potted fern", rule: "floor", fp: [1, 1], h: 0.9, price: 15 },
    torch: { name: "Torch", rule: "wall", h: 0.5, price: 5, glow: "#ffb35c" },
    banner: { name: "Banner", rule: "wall", h: 1.4, price: 25, comfort: 1, use: "admire" },
    painting: { name: "Painting", rule: "wall", h: 0.6, price: 45, comfort: 1, use: "admire" },
    wallshelf: { name: "Wall shelf", rule: "wall", h: 0.1, surface: 0.04, price: 20 },
    lantern: { name: "Lantern", rule: "ceiling", h: 0.55, price: 20, glow: "#ffd27a" },
    chandelier: { name: "Chandelier", rule: "ceiling", h: 0.7, price: 70, glow: "#ffd27a" },
    candle: { name: "Candle", rule: "surface", r: 0.05, h: 0.2, price: 3, glow: "#ffcf6b", comfort: 1, use: "warm" },
    mug: { name: "Mug", rule: "surface", r: 0.06, h: 0.12, price: 2 },
    books: { name: "Books", rule: "surface", r: 0.13, h: 0.15, price: 6 },
    pot: { name: "Small plant", rule: "surface", r: 0.1, h: 0.3, price: 5 },
    ...ELECTRIC_DECOR()
  };
  var WIRE_PRICE = 1;
  function ELECTRIC_DECOR() {
    const e = (name, rule, extra, elec) => ({ name, rule, ...extra, elec });
    return {
      generator: e("Generator", "floor", { fp: [2, 2], h: 1, price: 150 }, { type: "source", watts: 2e3, toggle: true }),
      solar: e("Solar panel", "floor", { fp: [2, 2], h: 0.45, price: 120 }, { type: "solar", watts: 600 }),
      battery: e("Battery bank", "floor", { fp: [1, 1], h: 0.9, price: 110 }, { type: "battery", capacity: 6e5, rate: 1e3 }),
      mains: e("Mains hookup", "wall", { h: 0.4, price: 60 }, { type: "mains", watts: 5e3 }),
      switch: e("Light switch", "wall", { h: 0.12, price: 8 }, { type: "switch", toggle: true }),
      button: e("Push button", "wall", { h: 0.12, price: 10 }, { type: "button", hold: 6 }),
      breaker: e("Breaker", "wall", { h: 0.35, price: 30 }, { type: "breaker", rating: 1500, toggle: true }),
      junction: e("Junction box", "wall", { h: 0.15, price: 5 }, { type: "junction" }),
      lamp: e("Ceiling lamp", "ceiling", { h: 0.45, price: 25, glow: "#fff1c8" }, { type: "load", watts: 60, light: true, toggle: true }),
      walllamp: e("Wall lamp", "wall", { h: 0.25, price: 20, glow: "#ffe7b0" }, { type: "load", watts: 40, light: true, toggle: true }),
      floodlight: e("Floodlight", "floor", { fp: [1, 1], h: 1.3, price: 45, glow: "#f4f8ff" }, { type: "load", watts: 300, light: true, toggle: true }),
      shutter: e("Shutter door", "floor", { fp: [2, 1], h: 2, price: 70 }, { type: "load", watts: 40, door: true }),
      chargepad: e("Drone charger", "floor", { fp: [3, 3], h: 0.15, price: 140, glow: "#3de0ff" }, { type: "load", watts: 800, tag: "charger", toggle: true }),
      terminal: e("Terminal", "floor", { fp: [1, 1], h: 1.2, price: 90, glow: "#3de0ff" }, { type: "load", watts: 150, tag: "terminal", toggle: true })
    };
  }
  var T = 0.2;
  var grid = (xs, ys, zs) => xs.flatMap((x) => ys.flatMap((y) => zs.map((z) => [x, y, z])));
  var floor = (name, w, d, cost) => ({
    name,
    kind: "floor",
    cost,
    size: [w, T, d],
    anchor: [0, -T / 2, 0],
    snaps: grid([-w / 2, 0, w / 2], [T / 2], [-d / 2, 0, d / 2]).filter(([x, , z]) => x || z)
  });
  var wall = (name, w, h, cost) => ({
    name,
    kind: "wall",
    cost,
    size: [w, h, T],
    anchor: [0, -h / 2, 0],
    snaps: grid([-w / 2, 0, w / 2], [-h / 2, h / 2], [0])
  });
  var beam = (name, l, cost) => ({
    name,
    kind: "beam",
    cost,
    size: [l, T, T],
    anchor: [0, -T / 2, 0],
    snaps: grid(l >= 2 ? [-l / 2, 0, l / 2] : [-l / 2, l / 2], [0], [0])
  });
  var pole = (name, l, cost) => ({
    name,
    kind: "pole",
    cost,
    size: [T, l, T],
    anchor: [0, -l / 2, 0],
    snaps: grid([0], l >= 2 ? [-l / 2, 0, l / 2] : [-l / 2, l / 2], [0])
  });
  var slope = (name, kind, run, rise, cost) => ({
    name,
    kind,
    cost,
    run,
    rise,
    size: [2, T, Math.hypot(run, rise)],
    pitch: -Math.atan2(rise, run),
    anchor: [0, -rise / 2, -run / 2],
    snaps: [...grid([-1, 0, 1], [-rise / 2], [-run / 2]), ...grid([-1, 0, 1], [rise / 2], [run / 2])]
  });
  var PIECES = {
    floor: floor("Floor 2\xD72", 2, 2, 2),
    floorS: floor("Floor 1\xD71", 1, 1, 1),
    wall: wall("Wall 2\xD72", 2, 2, 2),
    halfWall: wall("Half wall", 2, 1, 1),
    beam: beam("Beam 2m", 2, 1),
    pole: pole("Pole 2m", 2, 1),
    poleS: pole("Pole 1m", 1, 1),
    roof26: slope("Roof 26\xB0", "roof", 2, 1, 2),
    roof45: slope("Roof 45\xB0", "roof", 2, 2, 2),
    stairs: slope("Stairs", "stairs", 2, 2, 2),
    ...PARKOUR_PIECES()
  };
  function PARKOUR_PIECES() {
    const p = (def, moves, extra) => ({ ...def, group: "parkour", moves, ...extra });
    const thick = (l, t) => ({ size: [l, t, t], anchor: [0, -t / 2, 0], round: "x" });
    const run = 8, drop = 2;
    return {
      balanceBeam: p(beam("Balance beam 4m", 4, 2), "walk along it, best from agility 8"),
      bar: p(beam("Swing bar 2m", 2, 1), "swing on it from agility 9", thick(2, 0.08)),
      pipe: p(beam("Pipe 4m", 4, 2), "jump at it lengthways to hang and go along, or balance on top", thick(4, 0.12)),
      climbPole: p(pole("Climbing pole 3m", 3, 1), "climb it, go round it, leap off", { size: [0.08, 3, 0.08], round: "y" }),
      // The back goes against a wall: that is the side the cursor holds
      handhold: p({ name: "Handhold 2m", kind: "ledge", cost: 1, size: [2, 0.2, 0.3], anchor: [0, 0, -0.15], snaps: grid([-1, 0, 1], [0], [-0.15]) }, "grab it, shimmy along, jump to the next"),
      log: p({ name: "Log 2m", kind: "log", cost: 3, snaps: grid([-1, 0, 1], [-0.4, 0.4], [0]) }, "vault from agility 8", thick(2, 0.8)),
      roundTower: p({ name: "Round tower 4m", kind: "tower", cost: 60, size: [4, 3, 4], round: "y", anchor: [0, -1.5, 0], snaps: [...grid([0], [-1.5, 1.5], [0]), ...grid([-2, 2], [-1.5, 1.5], [0]), ...grid([0], [-1.5, 1.5], [-2, 2])] }, "grab the rim and shimmy round it"),
      // Rises along +Z like the stairs. Lines end to end are one long ride. `passable`: walkers don't bump into it
      zipLine: p({ name: "Zip line 8m", kind: "cable", cost: 2, run, rise: drop, size: [0.04, 0.04, Math.hypot(run, drop)], pitch: -Math.atan2(drop, run), anchor: [0, -drop / 2, -run / 2], snaps: [[0, -drop / 2, -run / 2], [0, drop / 2, run / 2]], passable: true }, "jump at the high end to ride down")
    };
  }
  function pieceCost(def, mat) {
    return Math.ceil(def.cost * 2 * mat.price);
  }

  // core/math.js
  var V = (x = 0, y = 0, z = 0) => ({ x, y, z });
  var add = (a, b) => V(a.x + b.x, a.y + b.y, a.z + b.z);
  var sub = (a, b) => V(a.x - b.x, a.y - b.y, a.z - b.z);
  var scale = (a, s) => V(a.x * s, a.y * s, a.z * s);
  var dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
  var cross = (a, b) => V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
  var len = (a) => Math.hypot(a.x, a.y, a.z);
  var dist = (a, b) => len(sub(a, b));
  var vec = (a) => Array.isArray(a) ? V(a[0], a[1], a[2]) : V(a.x, a.y, a.z);
  function basis(yaw = 0, pitch = 0) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const ry = (v) => V(cy * v.x + sy * v.z, v.y, -sy * v.x + cy * v.z);
    return [ry(V(1, 0, 0)), ry(V(0, cp, sp)), ry(V(0, -sp, cp))];
  }
  var apply = (m, v) => V(
    m[0].x * v.x + m[1].x * v.y + m[2].x * v.z,
    m[0].y * v.x + m[1].y * v.y + m[2].y * v.z,
    m[0].z * v.x + m[1].z * v.y + m[2].z * v.z
  );
  function corners(o) {
    const out = [];
    for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) {
      out.push(add(o.c, add(add(scale(o.a[0], i * o.h[0]), scale(o.a[1], j * o.h[1])), scale(o.a[2], k * o.h[2]))));
    }
    return out;
  }
  var resize = (o, f) => ({ c: o.c, a: o.a, h: o.h.map(f) });
  function overlap(A, B) {
    const axes = [...A.a, ...B.a];
    for (const u of A.a) for (const w of B.a) {
      const c = cross(u, w), l = len(c);
      if (l > 1e-6) axes.push(scale(c, 1 / l));
    }
    const d = sub(B.c, A.c);
    for (const L of axes) {
      const ra = A.h[0] * Math.abs(dot(A.a[0], L)) + A.h[1] * Math.abs(dot(A.a[1], L)) + A.h[2] * Math.abs(dot(A.a[2], L));
      const rb = B.h[0] * Math.abs(dot(B.a[0], L)) + B.h[1] * Math.abs(dot(B.a[1], L)) + B.h[2] * Math.abs(dot(B.a[2], L));
      if (Math.abs(dot(d, L)) >= ra + rb) return false;
    }
    return true;
  }

  // core/Terrain.js
  var LAYERS = [
    { id: "grass", name: "Grass", color: "#55732f" },
    { id: "dirt", name: "Dirt", color: "#7a5a3b" },
    { id: "sand", name: "Sand", color: "#c8b27a" },
    { id: "stone", name: "Rock", color: "#7d7f78" },
    { id: "path", name: "Path", color: "#9a8466" },
    { id: "moss", name: "Moss", color: "#3f5e34" }
  ];
  var Terrain = class {
    constructor({ size = 80, res = 0.5, cx = 0, cz = 0 } = {}) {
      this.size = size;
      this.res = res;
      this.n = Math.round(size / res) + 1;
      this.ox = cx - size / 2;
      this.oz = cz - size / 2;
      this.h = new Float32Array(this.n * this.n);
      this.layer = new Uint8Array(this.n * this.n);
      this.version = 0;
    }
    idx(i, j) {
      return j * this.n + i;
    }
    /** World x,z of vertex index. */
    pos(id) {
      const i = id % this.n, j = (id - i) / this.n;
      return [this.ox + i * this.res, this.oz + j * this.res];
    }
    inside(x, z) {
      return x >= this.ox && z >= this.oz && x <= this.ox + this.size && z <= this.oz + this.size;
    }
    /** Bilinear height; 0 outside the edited area. */
    heightAt(x, z) {
      const fx = (x - this.ox) / this.res, fz = (z - this.oz) / this.res, n = this.n;
      if (fx < 0 || fz < 0 || fx > n - 1 || fz > n - 1) return 0;
      const i = Math.min(n - 2, Math.floor(fx)), j = Math.min(n - 2, Math.floor(fz)), u = fx - i, v = fz - j, h = this.h;
      const a = h[j * n + i], b = h[j * n + i + 1], c = h[(j + 1) * n + i], d = h[(j + 1) * n + i + 1];
      return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
    }
    layerAt(x, z) {
      const i = Math.round((x - this.ox) / this.res), j = Math.round((z - this.oz) / this.res);
      return i < 0 || j < 0 || i >= this.n || j >= this.n ? 0 : this.layer[j * this.n + i];
    }
    /**
     * Apply a brush. op: raise | lower | flatten | smooth | paint. strength 0..1 per call (scale by dt for strokes).
     * Returns Map idx → [h, layer] of values *before* the change (only touched vertices).
     */
    brush({ op, x, z, radius = 2, strength = 0.3, target = 0, layer = 0 }) {
      const before = /* @__PURE__ */ new Map(), n = this.n, r = this.res, H2 = this.h;
      const i0 = Math.max(0, Math.floor((x - radius - this.ox) / r)), i1 = Math.min(n - 1, Math.ceil((x + radius - this.ox) / r));
      const j0 = Math.max(0, Math.floor((z - radius - this.oz) / r)), j1 = Math.min(n - 1, Math.ceil((z + radius - this.oz) / r));
      const smoothSrc = op === "smooth" ? H2.slice() : null;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const wx = this.ox + i * r, wz = this.oz + j * r, d = Math.hypot(wx - x, wz - z);
        if (d > radius) continue;
        const f = 0.5 + 0.5 * Math.cos(Math.PI * d / radius), id = j * n + i, h0 = H2[id], l0 = this.layer[id];
        let h = h0, l = l0;
        if (op === "raise") h = h0 + strength * f;
        else if (op === "lower") h = h0 - strength * f;
        else if (op === "flatten") h = h0 + (target - h0) * Math.min(1, strength * 2 * f);
        else if (op === "smooth") {
          let s = 0, c = 0;
          for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
            const ii = i + di, jj = j + dj;
            if (ii >= 0 && jj >= 0 && ii < n && jj < n) {
              s += smoothSrc[jj * n + ii];
              c++;
            }
          }
          h = h0 + (s / c - h0) * Math.min(1, strength * 2 * f);
        } else if (op === "paint") {
          if (f > 0.3) l = layer;
        }
        h = Math.max(-20, Math.min(40, h));
        if (h !== h0 || l !== l0) {
          before.set(id, [h0, l0]);
          H2[id] = h;
          this.layer[id] = l;
        }
      }
      if (before.size) this.version++;
      return before;
    }
    set(id, h, l) {
      this.h[id] = h;
      this.layer[id] = l;
      this.version++;
    }
    serialize() {
      return { size: this.size, res: this.res, ox: this.ox, oz: this.oz, h: Array.from(this.h, (v) => Math.round(v * 1e3) / 1e3), layer: Array.from(this.layer) };
    }
    load(d) {
      if (!d || d.size !== this.size || d.res !== this.res) return false;
      this.ox = d.ox;
      this.oz = d.oz;
      this.h.set(d.h);
      this.layer.set(d.layer);
      this.version++;
      return true;
    }
  };

  // core/BuildWorld.js
  var OFF = 1024;
  var SPAN = 2048;
  var YS = 512;
  var YOFF = 128;
  var K = (x, y, z) => ((x + OFF) * SPAN + (z + OFF)) * YS + (y + YOFF);
  function unK(k) {
    const yy = k % YS, t = (k - yy) / YS, z = t % SPAN - OFF, x = (t - (z + OFF)) / SPAN - OFF;
    return [x, yy - YOFF, z];
  }
  var EK = (x, y, z, a) => -(K(x, y, z) * 2 + a + 1);
  function unEK(k) {
    const n = -k - 1, a = n % 2;
    return [...unK((n - a) / 2), a];
  }
  var PK = (id) => "p" + id;
  var keyOf = (c) => typeof c === "string" ? c : c.length === 4 ? EK(c[0], c[1], c[2], c[3]) : K(c[0], c[1], c[2]);
  var unKey = (k) => typeof k === "string" ? k : k < 0 ? unEK(k) : unK(k);
  var isP = (k) => typeof k === "string";
  var DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  function rotXZ(x, z, sx, sz, r) {
    switch (r & 3) {
      case 1:
        return [sz - 1 - z, x];
      case 2:
        return [sx - 1 - x, sz - 1 - z];
      case 3:
        return [z, sx - 1 - x];
      default:
        return [x, z];
    }
  }
  var shrink = (o) => resize(o, (h) => Math.max(h - 0.1, h * 0.4));
  var fatten = (o) => resize(o, (h) => h + 0.03);
  var boxObb = (b) => ({ c: V((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2), a: [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)], h: [(b[3] - b[0]) / 2, (b[4] - b[1]) / 2, (b[5] - b[2]) / 2] });
  var r4 = (v) => Math.round(v * 1e4) / 1e4;
  var MaxHeap = class {
    constructor() {
      this.k = [];
      this.v = [];
    }
    get size() {
      return this.k.length;
    }
    push(key, val) {
      const k = this.k, v = this.v;
      k.push(key);
      v.push(val);
      let i = k.length - 1;
      while (i > 0) {
        const p = i - 1 >> 1;
        if (v[p] >= v[i]) break;
        [k[p], k[i]] = [k[i], k[p]];
        [v[p], v[i]] = [v[i], v[p]];
        i = p;
      }
    }
    pop() {
      const k = this.k, v = this.v, top = [k[0], v[0]], lk = k.pop(), lv = v.pop();
      if (k.length) {
        k[0] = lk;
        v[0] = lv;
        for (let i = 0; ; ) {
          const l = 2 * i + 1, r = l + 1;
          let m = i;
          if (l < k.length && v[l] > v[m]) m = l;
          if (r < k.length && v[r] > v[m]) m = r;
          if (m === i) break;
          [k[m], k[i]] = [k[i], k[m]];
          [v[m], v[i]] = [v[i], v[m]];
          i = m;
        }
      }
      return top;
    }
  };
  function supportColor(ratio, grounded) {
    if (grounded) return "#3f86ff";
    return `hsl(${Math.round(Math.max(0, Math.min(1, ratio)) * 120)}, 85%, 48%)`;
  }
  var BuildWorld = class {
    constructor(o = {}) {
      this.mats = o.materials || MATERIALS;
      this.stamps = o.stamps || STAMPS;
      this.decorDefs = o.decor || DECOR;
      this.pieceDefs = o.pieces || PIECES;
      this.thin = o.thin ?? 0.15;
      this.terrain = o.terrain || new Terrain(o.terrainSize || {});
      this.snapRadius = o.snapRadius ?? 1;
      this.cells = /* @__PURE__ */ new Map();
      this.walls = /* @__PURE__ */ new Map();
      this.pieces = /* @__PURE__ */ new Map();
      this.pgrid = /* @__PURE__ */ new Map();
      this.hp = /* @__PURE__ */ new Map();
      this.support = /* @__PURE__ */ new Map();
      this.decor = /* @__PURE__ */ new Map();
      this.occ = /* @__PURE__ */ new Map();
      this.nextDecor = 1;
      this.nextPiece = 1;
      this.markers = [];
      this.roofs = [];
      this.stockpile = { wood: 0, stone: 0, iron: 0, thatch: 0 };
      this.wires = /* @__PURE__ */ new Map();
      this.power = null;
      this.undoStack = [];
      this.redoStack = [];
      this.rec = null;
      this.handlers = {};
      this._g = /* @__PURE__ */ new Map();
    }
    on(t, fn) {
      var _a;
      ((_a = this.handlers)[t] || (_a[t] = [])).push(fn);
      return () => {
        this.handlers[t] = this.handlers[t].filter((f) => f !== fn);
      };
    }
    emit(t, e) {
      for (const fn of this.handlers[t] || []) fn(e);
    }
    // ================= shapes / tools =================
    stampCells(id, [tx, ty, tz], r = 0) {
      const s = this.stamps[id], [sx, sy, sz] = s.size, [w, d] = r & 1 ? [sz, sx] : [sx, sz];
      const x0 = tx - Math.floor(w / 2), z0 = tz - Math.floor(d / 2), out = [];
      for (let x = 0; x < sx; x++) for (let y = 0; y < sy; y++) for (let z = 0; z < sz; z++) {
        if (s.fn && !s.fn(x, y, z, s.size)) continue;
        const [rx, rz] = rotXZ(x, z, sx, sz, r);
        out.push([x0 + rx, ty + y, z0 + rz]);
      }
      return out;
    }
    /** Block wall (0.5 m thick) along the dominant axis between cells a and b. */
    wallCells(a, b, h) {
      const dx = b[0] - a[0], dz = b[2] - a[2], out = [];
      const alongX = Math.abs(dx) >= Math.abs(dz), n = alongX ? Math.abs(dx) : Math.abs(dz), s = Math.sign(alongX ? dx : dz) || 1;
      for (let i = 0; i <= n; i++) for (let y = 0; y < h; y++) out.push(alongX ? [a[0] + i * s, a[1] + y, a[2]] : [a[0], a[1] + y, a[2] + i * s]);
      return out;
    }
    /** Block room: floor slab + perimeter block walls. */
    roomCells(a, b, h) {
      const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), z0 = Math.min(a[2], b[2]), z1 = Math.max(a[2], b[2]), y = a[1], out = [];
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
        out.push([x, y, z]);
        if (x === x0 || x === x1 || z === z0 || z === z1) for (let k = 1; k <= h; k++) out.push([x, y + k, z]);
      }
      return out;
    }
    /** Sims wall drag between grid vertices a, b = [vx, y, vz]: edge segments, h tall. */
    wallEdges(a, b, h) {
      const dx = b[0] - a[0], dz = b[2] - a[2], out = [], alongX = Math.abs(dx) >= Math.abs(dz);
      const lo = alongX ? Math.min(a[0], b[0]) : Math.min(a[2], b[2]), hi = alongX ? Math.max(a[0], b[0]) : Math.max(a[2], b[2]);
      for (let i = lo; i < hi; i++) for (let y = 0; y < h; y++) out.push(alongX ? [i, a[1] + y, a[2], 0] : [a[0], a[1] + y, i, 1]);
      return out;
    }
    /** Sims room: floor cells over the rectangle + perimeter edge walls on top. */
    roomEdges(a, b, h) {
      const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), z0 = Math.min(a[2], b[2]), z1 = Math.max(a[2], b[2]), y = a[1], out = [];
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) out.push([x, y, z]);
      for (let k = 1; k <= h; k++) {
        for (let x = x0; x <= x1; x++) out.push([x, y + k, z0, 0], [x, y + k, z1 + 1, 0]);
        for (let z = z0; z <= z1; z++) out.push([x0, y + k, z, 1], [x1 + 1, y + k, z, 1]);
      }
      return out;
    }
    /** Straight run of edge segments around a hit edge (door/window cutters, paint). */
    edgeRun([x, y, z, a], w, h) {
      const out = [], o = -Math.floor(w / 2);
      for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) out.push(a === 0 ? [x + o + i, y + j, z, 0] : [x, y + j, z + o + i, 1]);
      return out;
    }
    // ================= graph =================
    node(k) {
      return isP(k) ? this.pieces.get(k) : k < 0 ? this.walls.get(k) : this.cells.get(k);
    }
    has(k) {
      return isP(k) ? this.pieces.has(k) : k < 0 ? this.walls.has(k) : this.cells.has(k);
    }
    *nodes() {
      yield* this.cells;
      yield* this.walls;
      yield* this.pieces;
    }
    /** World AABB [x0,y0,z0,x1,y1,z1] of a cell or edge wall. */
    boxOf(k) {
      if (k >= 0) {
        const [x2, y2, z2] = unK(k);
        return [x2 * CELL, y2 * CELL, z2 * CELL, (x2 + 1) * CELL, (y2 + 1) * CELL, (z2 + 1) * CELL];
      }
      const [x, y, z, a] = unEK(k), h = this.thin / 2;
      return a === 0 ? [x * CELL, y * CELL, z * CELL - h, (x + 1) * CELL, (y + 1) * CELL, z * CELL + h] : [x * CELL - h, y * CELL, z * CELL, x * CELL + h, (y + 1) * CELL, (z + 1) * CELL];
    }
    centre(k) {
      if (isP(k)) {
        const c = this.pieces.get(k).obb.c;
        return [c.x, c.y, c.z];
      }
      const b = this.boxOf(k);
      return [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2];
    }
    /** Is this node resting on the terrain? (cached per recompute) */
    grounded(k) {
      let g = this._g.get(k);
      if (g !== void 0) return g;
      const T2 = this.terrain;
      if (isP(k)) {
        const p = this.pieces.get(k);
        g = !!p && p.corners.some((c) => c.y <= T2.heightAt(c.x, c.z) + 0.05);
      } else {
        const b = this.boxOf(k), top = Math.max(T2.heightAt(b[0], b[2]), T2.heightAt(b[3], b[2]), T2.heightAt(b[0], b[5]), T2.heightAt(b[3], b[5]), T2.heightAt((b[0] + b[3]) / 2, (b[2] + b[5]) / 2));
        g = b[1] <= top + 0.05;
      }
      this._g.set(k, g);
      return g;
    }
    _pkeys(b, pad = 0) {
      const c = 4, f = (v) => Math.floor(v / c), out = [];
      for (let x = f(b.min.x - pad); x <= f(b.max.x + pad); x++) for (let y = f(b.min.y - pad); y <= f(b.max.y + pad); y++) for (let z = f(b.min.z - pad); z <= f(b.max.z + pad); z++) out.push(x + "," + y + "," + z);
      return out;
    }
    piecesNear(aabb, pad = 0) {
      const s = /* @__PURE__ */ new Set();
      for (const h of this._pkeys(aabb, pad)) for (const k of this.pgrid.get(h) || []) s.add(k);
      return s;
    }
    /** Grid nodes (cells + edges) whose boxes touch the fattened OBB. */
    _gridTouching(obb, aabb) {
      const out = [], fo = fatten(obb), f = (v) => Math.floor(v / CELL);
      for (let x = f(aabb.min.x - 0.1); x <= f(aabb.max.x + 0.1); x++) for (let y = f(aabb.min.y - 0.1); y <= f(aabb.max.y + 0.1); y++) for (let z = f(aabb.min.z - 0.1); z <= f(aabb.max.z + 0.1); z++) {
        for (const k of [K(x, y, z), EK(x, y, z, 0), EK(x, y, z, 1)]) if (this.has(k) && overlap(fo, fatten(boxObb(this.boxOf(k))))) out.push(k);
      }
      return out;
    }
    /** Support neighbours: [key, vertical | null]. null = derive loss from centre distance/direction. */
    neighbors(k) {
      const o = [];
      if (isP(k)) {
        const p = this.pieces.get(k);
        if (!p) return o;
        for (const q of this.piecesNear(p.aabb, 0.1)) if (q !== k && overlap(fatten(p.obb), fatten(this.pieces.get(q).obb))) o.push([q, null]);
        for (const g of this._gridTouching(p.obb, p.aabb)) o.push([g, null]);
        return o;
      }
      if (k >= 0) {
        const [x, y, z] = unK(k);
        for (const [dx, dy, dz] of DIRS) o.push([K(x + dx, y + dy, z + dz), dy !== 0]);
        o.push([EK(x, y, z, 0), false], [EK(x, y, z + 1, 0), false], [EK(x, y, z, 1), false], [EK(x + 1, y, z, 1), false]);
        for (const yy of [y + 1, y - 1]) o.push([EK(x, yy, z, 0), true], [EK(x, yy, z + 1, 0), true], [EK(x, yy, z, 1), true], [EK(x + 1, yy, z, 1), true]);
      } else {
        const [x, y, z, a] = unEK(k);
        o.push([EK(x, y + 1, z, a), true], [EK(x, y - 1, z, a), true]);
        if (a === 0) {
          o.push([EK(x - 1, y, z, 0), false], [EK(x + 1, y, z, 0), false], [EK(x, y, z - 1, 1), false], [EK(x, y, z, 1), false], [EK(x + 1, y, z - 1, 1), false], [EK(x + 1, y, z, 1), false], [K(x, y, z - 1), false], [K(x, y, z), false]);
          for (const yy of [y - 1, y + 1]) o.push([K(x, yy, z - 1), true], [K(x, yy, z), true]);
        } else {
          o.push([EK(x, y, z - 1, 1), false], [EK(x, y, z + 1, 1), false], [EK(x - 1, y, z, 0), false], [EK(x, y, z, 0), false], [EK(x - 1, y, z + 1, 0), false], [EK(x, y, z + 1, 0), false], [K(x - 1, y, z), false], [K(x, y, z), false]);
          for (const yy of [y - 1, y + 1]) o.push([K(x - 1, yy, z), true], [K(x, yy, z), true]);
        }
      }
      if (this.pieces.size) {
        const b = this.boxOf(k), ob = fatten(boxObb(b)), aabb = { min: V(b[0], b[1], b[2]), max: V(b[3], b[4], b[5]) };
        for (const q of this.piecesNear(aabb, 0.1)) if (overlap(ob, fatten(this.pieces.get(q).obb))) o.push([q, null]);
      }
      return o;
    }
    // ================= support model =================
    /** Support passed from node `from` (value s) to node `to` made of `mat`. */
    transfer(s, vertical, mat, from, to) {
      let loss;
      if (vertical === null) {
        const a = from.c ? from.c : V(...from), b = to.c ? to.c : V(...to), d = sub(b, a), L = len(d) || 1, t = Math.abs(d.y) / L;
        loss = (mat.hLoss + (mat.vLoss - mat.hLoss) * t) * Math.max(1, L / CELL);
      } else loss = vertical ? mat.vLoss : mat.hLoss;
      return Math.min(s, mat.maxSupport) - loss * mat.maxSupport;
    }
    _centreOf(k) {
      return isP(k) ? this.pieces.get(k).obb : this.centre(k);
    }
    ratio(k) {
      const c = this.node(k);
      if (!c) return 0;
      if (this.grounded(k)) return 1;
      const m = this.mats[c.m], s = this.support.get(k) ?? -Infinity;
      return Math.max(0, Math.min(1, (s - m.minSupport) / (m.maxSupport - m.minSupport)));
    }
    _recompute() {
      this._g.clear();
      const sup = this.support;
      sup.clear();
      const h = new MaxHeap();
      for (const [k, c] of this.nodes()) if (this.grounded(k)) {
        const v = this.mats[c.m].maxSupport;
        sup.set(k, v);
        h.push(k, v);
      }
      while (h.size) {
        const [k, s] = h.pop();
        if (s < sup.get(k)) continue;
        for (const [nk, vert] of this.neighbors(k)) {
          const c = this.node(nk);
          if (!c || this.grounded(nk)) continue;
          const v = this.transfer(s, vert, this.mats[c.m], vert === null ? this._centreOf(k) : null, vert === null ? this._centreOf(nk) : null);
          if (v > (sup.get(nk) ?? -Infinity)) {
            sup.set(nk, v);
            h.push(nk, v);
          }
        }
      }
    }
    /** Validate placing cells / edge walls of material m (fills empties only). Returns support order. */
    checkPlace(items, m) {
      const mat = this.mats[m], add2 = [], seen = /* @__PURE__ */ new Set();
      for (const c of items) {
        const k = keyOf(c);
        if (this.has(k) || seen.has(k)) continue;
        seen.add(k);
        add2.push(k);
      }
      const cost = add2.length * mat.price;
      if (!add2.length) return { valid: false, reason: "Space is already filled", add: add2, cost, order: [] };
      const edgeBlocked = (k) => {
        const [x, y, z, a] = unEK(k), d1 = this.occ.get(a === 0 ? K(x, y, z - 1) : K(x - 1, y, z)), d2 = this.occ.get(K(x, y, z));
        return d1 != null && d1 === d2;
      };
      if (add2.some((k) => k >= 0 ? this.occ.has(k) : edgeBlocked(k))) return { valid: false, reason: "Blocked by decoration", add: add2, cost, order: [] };
      if (this.wires.size && add2.some((k) => k >= 0 && this.wires.has(k))) return { valid: false, reason: "Blocked by a wire", add: add2, cost, order: [] };
      if (this.pieces.size) for (const k of add2) {
        const b = this.boxOf(k), so = shrink(boxObb(b));
        for (const q of this.piecesNear({ min: V(b[0], b[1], b[2]), max: V(b[3], b[4], b[5]) })) if (overlap(so, shrink(this.pieces.get(q).obb))) return { valid: false, reason: "Blocked by a piece", add: add2, cost, order: [] };
      }
      const sup = /* @__PURE__ */ new Map(), h = new MaxHeap(), order = [], done = /* @__PURE__ */ new Set();
      const offer = (k, v) => {
        if (v > (sup.get(k) ?? -Infinity)) {
          sup.set(k, v);
          h.push(k, v);
        }
      };
      for (const k of add2) {
        if (this.grounded(k)) {
          offer(k, mat.maxSupport);
          continue;
        }
        for (const [nk, vert] of this.neighbors(k)) if (this.has(nk)) offer(k, this.transfer(this.support.get(nk) ?? (this.grounded(nk) ? this.mats[this.node(nk).m].maxSupport : -Infinity), vert, mat, vert === null ? this._centreOf(nk) : null, vert === null ? this.centre(k) : null));
      }
      while (h.size) {
        const [k, s] = h.pop();
        if (s < sup.get(k) || done.has(k)) continue;
        done.add(k);
        if (s >= mat.minSupport) order.push(k);
        for (const [nk, vert] of this.neighbors(k)) if (seen.has(nk) && !this.grounded(nk)) offer(nk, this.transfer(s, vert, mat, vert === null ? this.centre(k) : null, vert === null ? this.centre(nk) : null));
      }
      let weakest = Infinity;
      for (const k of add2) weakest = Math.min(weakest, sup.get(k) ?? -Infinity);
      const ratio = Math.max(0, Math.min(1, (weakest - mat.minSupport) / (mat.maxSupport - mat.minSupport)));
      if (weakest < mat.minSupport) return { valid: false, reason: "Not enough support", add: add2, cost, ratio: 0, order };
      return { valid: true, reason: null, add: add2, cost, ratio, order };
    }
    // ================= transactions =================
    _begin(kind, group = null) {
      this.rec = { kind, group, cells: /* @__PURE__ */ new Map(), terrain: /* @__PURE__ */ new Map(), decor: [], collapsed: [], fell: [], wires: /* @__PURE__ */ new Map(), cut: [], roofs: null };
    }
    _setWire(k, v) {
      const r = this.rec, prev = this.wires.get(k) ?? null;
      if (r) {
        const e = r.wires.get(k);
        if (e) e[1] = v;
        else r.wires.set(k, [prev, v]);
      }
      if (v) this.wires.set(k, v);
      else this.wires.delete(k);
    }
    _set(k, v) {
      const r = this.rec, prev = this.node(k) ?? null;
      if (r) {
        const e = r.cells.get(k);
        if (e) e[1] = v;
        else r.cells.set(k, [prev && isP(k) ? this._pieceData(prev) : prev, v]);
      }
      this._raw(k, v);
    }
    _pieceData(p) {
      return { defId: p.defId, m: p.m, pos: { ...p.pos }, yaw: p.yaw };
    }
    _raw(k, v) {
      if (isP(k)) {
        this._unlinkPiece(k);
        if (v) this._linkPiece(k, v);
        else this.hp.delete(k);
        return;
      }
      const map = k < 0 ? this.walls : this.cells;
      if (v) map.set(k, v);
      else {
        map.delete(k);
        this.hp.delete(k);
      }
    }
    _commit() {
      const r = this.rec;
      this.rec = null;
      if (r.cells.size || r.decor.length || r.terrain.size || r.wires.size || r.roofs) {
        const last = this.undoStack.at(-1);
        if (r.group != null && last && last.group === r.group) {
          for (const [k, e] of r.cells) {
            const l = last.cells.get(k);
            if (l) l[1] = e[1];
            else last.cells.set(k, e);
          }
          for (const [k, e] of r.terrain) {
            const l = last.terrain.get(k);
            if (l) l[1] = e[1];
            else last.terrain.set(k, e);
          }
          for (const [k, e] of r.wires) {
            const l = last.wires.get(k);
            if (l) l[1] = e[1];
            else last.wires.set(k, e);
          }
          last.decor.push(...r.decor);
          last.collapsed.push(...r.collapsed);
          last.fell.push(...r.fell);
          last.cut.push(...r.cut);
          if (r.roofs) last.roofs = last.roofs ? [last.roofs[0], r.roofs[1]] : r.roofs;
        } else {
          this.undoStack.push(r);
          if (this.undoStack.length > 200) this.undoStack.shift();
        }
        this.redoStack.length = 0;
      }
      this.emit("change", r);
      return r;
    }
    _settle() {
      for (let guard = 0; guard < 64; guard++) {
        this._recompute();
        const weak = [];
        for (const [k, c] of this.nodes()) if ((this.support.get(k) ?? -Infinity) < this.mats[c.m].minSupport) weak.push(k);
        if (!weak.length) break;
        weak.sort((a, b) => (this.support.get(b) ?? -1e9) - (this.support.get(a) ?? -1e9));
        for (const k of weak) {
          const c = this.node(k);
          this.rec?.collapsed.push({ k, w: this.centre(k), edge: !isP(k) && k < 0 ? unEK(k)[3] : null, piece: isP(k) ? this._pieceData(c) : null, m: c.m, p: c.p ?? c.p0 ?? null });
          this._set(k, null);
        }
      }
      this._decorCheck();
      this._wireCheck();
    }
    // ================= cell / wall edits =================
    place(items, m, shape, { group = null } = {}) {
      const chk = this.checkPlace(items, m);
      if (!chk.valid) return chk;
      this._begin("place", group);
      for (const k of chk.add) {
        if (k < 0) {
          this._set(k, { m, p0: null, p1: null });
          continue;
        }
        const sh = typeof shape === "function" ? shape(unK(k)) : shape;
        this._set(k, sh ? { m, p: null, s: sh } : { m, p: null });
      }
      this._settle();
      return { ...chk, rec: this._commit() };
    }
    /** Replace the roof list as one undoable step (group merges with e.g. the thatch carve). */
    setRoofs(roofs, { group = null } = {}) {
      this._begin("roofs", group);
      this.rec.roofs = [this.roofs.map((r) => ({ ...r })), roofs.map((r) => ({ ...r }))];
      this.roofs = roofs.map((r) => ({ ...r }));
      return this._commit();
    }
    carve(items, { group = null } = {}) {
      this._begin("carve", group);
      for (const c of items) {
        const k = keyOf(c);
        if (this.has(k)) this._set(k, null);
      }
      this._settle();
      return this._commit();
    }
    replace(items, m, { group = null } = {}) {
      this._begin("replace", group);
      for (const it of items) {
        const k = typeof it === "string" || typeof it === "number" ? it : keyOf(it), c = this.node(k);
        if (c && c.m !== m) this._set(k, isP(k) ? { ...this._pieceData(c), m } : { ...c, m });
      }
      this._settle();
      return this._commit();
    }
    /** side (edge walls): 0 = −x/−z face, 1 = +x/+z face, undefined = both. */
    paint(items, color, side) {
      this._begin("paint");
      for (const it of items) {
        const k = keyOf(it), c = this.node(k);
        if (!c || isP(k)) continue;
        if (k >= 0) {
          if (c.p !== color) this._set(k, { ...c, p: color });
          continue;
        }
        const v = { ...c };
        if (side !== 1) v.p0 = color;
        if (side !== 0) v.p1 = color;
        if (v.p0 !== c.p0 || v.p1 !== c.p1) this._set(k, v);
      }
      return this._commit();
    }
    damage(item, n) {
      const k = keyOf(item), c = this.node(k);
      if (!c) return null;
      const hp = (this.hp.get(k) ?? this.mats[c.m].hp * (isP(k) ? 3 : 1)) - n;
      if (hp > 0) {
        this.hp.set(k, hp);
        this.emit("change", { kind: "damage", cells: /* @__PURE__ */ new Map(), terrain: /* @__PURE__ */ new Map(), decor: [], collapsed: [], fell: [] });
        return { hp };
      }
      this._begin("destroy");
      this._set(k, null);
      this._settle();
      return { hp: 0, rec: this._commit() };
    }
    repair(item) {
      const k = keyOf(item);
      if (!this.hp.has(k)) return false;
      this.hp.delete(k);
      this.emit("change", { kind: "repair", cells: /* @__PURE__ */ new Map(), terrain: /* @__PURE__ */ new Map(), decor: [], collapsed: [], fell: [] });
      return true;
    }
    cellHp(k) {
      const c = this.node(k);
      if (!c) return null;
      const max = this.mats[c.m].hp * (isP(k) ? 3 : 1);
      return [this.hp.get(k) ?? max, max];
    }
    // ================= Valheim pieces =================
    pieceShape(defId, pos, yaw) {
      const d = this.pieceDefs[defId], R = basis(yaw), L = basis(0, d.pitch || 0);
      const obb = { c: add(pos, apply(R, vec(d.offset || [0, 0, 0]))), a: L.map((v) => apply(R, v)), h: d.size.map((s) => s / 2) };
      const cs = corners(obb), m = (a, f) => f(...cs.map((p) => p[a]));
      return { obb, corners: cs, aabb: { min: V(m("x", Math.min), m("y", Math.min), m("z", Math.min)), max: V(m("x", Math.max), m("y", Math.max), m("z", Math.max)) }, snaps: d.snaps.map((s) => add(pos, apply(R, vec(s)))) };
    }
    _linkPiece(k, v) {
      const p = { defId: v.defId, m: v.m, pos: V(v.pos.x, v.pos.y, v.pos.z), yaw: v.yaw, ...this.pieceShape(v.defId, v.pos, v.yaw) };
      p.hk = this._pkeys(p.aabb);
      for (const h of p.hk) {
        let s = this.pgrid.get(h);
        if (!s) this.pgrid.set(h, s = /* @__PURE__ */ new Set());
        s.add(k);
      }
      this.pieces.set(k, p);
      this.nextPiece = Math.max(this.nextPiece, +k.slice(1) + 1);
    }
    _unlinkPiece(k) {
      const p = this.pieces.get(k);
      if (!p) return;
      for (const h of p.hk) {
        const s = this.pgrid.get(h);
        s?.delete(k);
        if (s && !s.size) this.pgrid.delete(h);
      }
      this.pieces.delete(k);
    }
    /** Full placement check for a piece at an exact transform. */
    evaluatePiece(defId, m, pos, yaw = 0) {
      const mat = this.mats[m], s = this.pieceShape(defId, pos, yaw), core = shrink(s.obb), fo = fatten(s.obb);
      let blocked = null;
      const contacts = [];
      for (const q of this.piecesNear(s.aabb, 0.1)) {
        const o = this.pieces.get(q).obb;
        if (!blocked && overlap(core, shrink(o))) blocked = "Blocked";
        if (overlap(fo, fatten(o))) contacts.push(q);
      }
      for (const g of this._gridTouching(s.obb, s.aabb)) {
        contacts.push(g);
        if (!blocked && overlap(core, shrink(boxObb(this.boxOf(g))))) blocked = "Blocked";
      }
      const T2 = this.terrain, grounded = s.corners.some((c) => c.y <= T2.heightAt(c.x, c.z) + 0.05);
      let support = grounded ? mat.maxSupport : -Infinity;
      if (!grounded) for (const q of contacts) support = Math.max(support, this.transfer(this.support.get(q) ?? -Infinity, null, mat, this._centreOf(q), s.obb));
      const cost = pieceCost(this.pieceDefs[defId], mat);
      const reason = blocked || (support < mat.minSupport ? "Not enough support" : null);
      return { kind: "piece", defId, m, pos, yaw, ...s, valid: !reason, reason, support, grounded, ratio: grounded ? 1 : Math.max(0, Math.min(1, (support - mat.minSupport) / (mat.maxSupport - mat.minSupport))), cost };
    }
    /** World snap points near p: piece snap points + corners of cells and edge walls (Valheim-style). */
    snapPointsNear(p, r = this.snapRadius) {
      const out = [], seen = /* @__PURE__ */ new Set(), push = (q) => {
        if (dist(q, p) > r) return;
        const k = [q.x, q.y, q.z].map((v) => v.toFixed(3)).join();
        if (!seen.has(k)) {
          seen.add(k);
          out.push(q);
        }
      };
      for (const q of this.piecesNear({ min: V(p.x - r, p.y - r, p.z - r), max: V(p.x + r, p.y + r, p.z + r) }, 0.5)) for (const w of this.pieces.get(q).snaps) push(w);
      const n = Math.ceil(r / CELL) + 1, cx = Math.floor(p.x / CELL), cy = Math.floor(p.y / CELL), cz = Math.floor(p.z / CELL);
      for (let x = cx - n; x <= cx + n; x++) for (let y = cy - n; y <= cy + n; y++) for (let z = cz - n; z <= cz + n; z++) {
        for (const k of [K(x, y, z), EK(x, y, z, 0), EK(x, y, z, 1)]) {
          if (!this.has(k)) continue;
          const b = this.boxOf(k);
          for (const X of [b[0], b[3]]) for (const Y of [b[1], b[4]]) for (const Z of [b[2], b[5]]) push(V(X, Y, Z));
          if (k < 0) push(V((b[0] + b[3]) / 2, b[4], (b[2] + b[5]) / 2));
        }
      }
      for (const d of this.decor.values()) {
        const def = this.decorDefs[d.type];
        if (!def?.fp) continue;
        const [w, dd] = d.r & 1 ? [def.fp[1], def.fp[0]] : def.fp;
        for (const X of [d.pos.x - w * CELL / 2, d.pos.x + w * CELL / 2])
          for (const Z of [d.pos.z - dd * CELL / 2, d.pos.z + dd * CELL / 2]) push(V(X, d.pos.y, Z));
      }
      return out.sort((a, b) => dist(a, p) - dist(b, p));
    }
    /**
     * Ghost preview from a cursor hit.
     * snap: 'auto' (true) piece snap pairs → 0.5 m grid → free · 'point' ghost snap point #corner on the nearest
     * world snap point (else the cursor) · 'grid' 0.5 m grid · 'free' / false raw cursor.
     */
    piecePreview(defId, m, hit, yaw = 0, { snap = true, corner = 0 } = {}) {
      const def = this.pieceDefs[defId], R = basis(yaw), a = vec(hit), base = sub(a, apply(R, vec(def.anchor || [0, 0, 0]))), cands = [];
      const mode = snap === true ? "auto" : snap === false ? "free" : snap;
      const gridded = add(base, V(Math.round(a.x / CELL) * CELL - a.x, 0, Math.round(a.z / CELL) * CELL - a.z));
      let target = null, ci = 0;
      if (mode === "point") {
        ci = (corner % def.snaps.length + def.snaps.length) % def.snaps.length;
        const local = apply(R, vec(def.snaps[ci]));
        const pts = this.snapPointsNear(a, this.snapRadius);
        for (const t of pts.slice(0, 6)) cands.push({ pos: sub(t, local), target: t });
        cands.push({ pos: sub(a, local), target: null });
      } else if (mode === "auto") {
        const g = this.pieceShape(defId, base, yaw), pairs = [];
        for (const q of this.piecesNear(g.aabb, this.snapRadius + 0.5)) for (const w of this.pieces.get(q).snaps) for (const s of g.snaps) {
          const d = dist(w, s);
          if (d < this.snapRadius) pairs.push({ d, delta: sub(w, s), w });
        }
        pairs.sort((x, y) => x.d - y.d);
        const seen = /* @__PURE__ */ new Set();
        for (const pr of pairs) {
          const pos = add(base, pr.delta), key = [pos.x, pos.y, pos.z].map((v) => v.toFixed(3)).join();
          if (seen.has(key)) continue;
          seen.add(key);
          cands.push({ pos, target: pr.w });
          if (cands.length >= 8) break;
        }
        cands.push({ pos: gridded, target: null });
      } else if (mode === "grid") cands.push({ pos: gridded, target: null });
      if (mode !== "point") cands.push({ pos: base, target: null });
      let first = null;
      for (const c of cands) {
        const r = { ...this.evaluatePiece(defId, m, c.pos, yaw), snapMode: mode, corner: ci, target: c.target };
        if (r.valid) return r;
        first || (first = r);
      }
      return first;
    }
    placePiece(pv, { group = null } = {}) {
      const r = this.evaluatePiece(pv.defId, pv.m, pv.pos, pv.yaw);
      if (!r.valid) return null;
      const k = PK(this.nextPiece++);
      this._begin("piece", group);
      this._set(k, { defId: pv.defId, m: pv.m, pos: { x: r4(pv.pos.x), y: r4(pv.pos.y), z: r4(pv.pos.z) }, yaw: pv.yaw });
      this._settle();
      this._commit();
      return k;
    }
    // ================= decorations =================
    /** hit: { cell, normal, point, edge?, piece?, decorId?, ground? } */
    decorPreview(type, hit, r = 0) {
      const def = this.decorDefs[type], bad = (reason) => ({ valid: false, reason, type });
      if (!hit) return bad("Point at a floor, wall or table");
      const [hx, hy, hz] = hit.cell, [nx, ny, nz] = hit.normal;
      const free = (k) => !this.cells.has(k) && !this.occ.has(k);
      if (def.rule === "surface") {
        const parent = hit.decorId != null ? this.decor.get(hit.decorId) : null;
        if (!parent?.bounds) return bad("Place on a table, chest, shelf or barrel");
        const b = parent.bounds, snap = (v) => Math.round(v / 0.05) * 0.05;
        const x = Math.min(b.maxx - def.r, Math.max(b.minx + def.r, snap(hit.point.x)));
        const z = Math.min(b.maxz - def.r, Math.max(b.minz + def.r, snap(hit.point.z)));
        for (const d of this.decor.values()) if (d.host.decor === parent.id && Math.hypot(d.pos.x - x, d.pos.z - z) < def.r + this.decorDefs[d.type].r) return bad("No room there");
        return { valid: true, type, r, pos: { x, y: b.top, z }, yaw: r * Math.PI / 2, occ: [], host: { decor: parent.id }, cost: def.price };
      }
      if (hit.decorId != null) return bad(def.rule === "floor" ? "Point at a floor" : "Point at a wall or ceiling");
      if (def.rule === "floor") {
        if (ny < 0.7) return bad("Needs a floor");
        const onTop = hit.ground || hit.piece;
        const y0 = onTop ? Math.floor((hit.point.y + 0.01) / CELL) : hy + 1, [w, d] = r & 1 ? [def.fp[1], def.fp[0]] : def.fp;
        const cx = onTop ? Math.floor(hit.point.x / CELL) : hx, cz = onTop ? Math.floor(hit.point.z / CELL) : hz;
        let x0 = cx - Math.floor(w / 2), z0 = cz - Math.floor(d / 2);
        const host = [], occ = [];
        let snappedTo = null;
        if (hit.point) {
          const pts = this.snapPointsNear({ x: hit.point.x, y: hit.point.y, z: hit.point.z }, 0.3);
          outer: for (const t of pts) for (const [ox, oz] of [[0, 0], [w, 0], [0, d], [w, d]]) {
            const nx2 = Math.round(t.x / CELL) - ox, nz2 = Math.round(t.z / CELL) - oz;
            if (Math.abs(nx2 - x0) <= 1 && Math.abs(nz2 - z0) <= 1 && (nx2 !== x0 || nz2 !== z0)) {
              x0 = nx2;
              z0 = nz2;
              snappedTo = t;
              break outer;
            }
          }
        }
        const layers = def.flat ? 0 : Math.ceil(def.h / CELL - 1e-6);
        for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) {
          if (!onTop) {
            const hk = K(x0 + i, y0 - 1, z0 + j);
            if (!this.cells.has(hk)) return bad("Needs solid floor under the whole footprint");
            host.push(hk);
          }
          if (this.cells.has(K(x0 + i, y0, z0 + j))) return bad("Blocked by a block there");
          for (let l = 0; l < layers; l++) {
            const k = K(x0 + i, y0 + l, z0 + j);
            if (!free(k)) return bad(this.occ.has(k) ? "Blocked by furniture there" : "Blocked by a block there");
            occ.push(k);
            if (i + 1 < w && this.walls.has(EK(x0 + i + 1, y0 + l, z0 + j, 1)) || j + 1 < d && this.walls.has(EK(x0 + i, y0 + l, z0 + j + 1, 0))) return bad("A wall is in the way");
          }
        }
        if (hit.piece) host.push(hit.piece);
        const py = onTop ? hit.point.y : y0 * CELL;
        const pos = { x: (x0 + w / 2) * CELL, y: py, z: (z0 + d / 2) * CELL };
        const bounds = def.surface != null ? { minx: x0 * CELL + 0.04, maxx: (x0 + w) * CELL - 0.04, minz: z0 * CELL + 0.04, maxz: (z0 + d) * CELL - 0.04, top: pos.y + def.surface } : null;
        return { valid: true, type, r, pos, yaw: r * Math.PI / 2, occ, host: { cells: host }, bounds, cost: def.price, snappedTo };
      }
      if (def.rule === "wall" && hit.edge) {
        const [ex, ey, ez, a] = hit.edge, front = a === 0 ? [ex, ey, nz > 0 ? ez : ez - 1] : [nx > 0 ? ex : ex - 1, ey, ez];
        const tk = K(...front);
        if (!free(tk)) return bad("Blocked: something already hangs there");
        const h = this.thin / 2;
        const pos = a === 0 ? { x: (ex + 0.5) * CELL, y: (ey + 0.5) * CELL, z: ez * CELL + nz * h } : { x: ex * CELL + nx * h, y: (ey + 0.5) * CELL, z: (ez + 0.5) * CELL };
        return { valid: true, type, r: 0, pos, yaw: Math.atan2(nx, nz), occ: [tk], host: { cells: [keyOf(hit.edge)] }, bounds: this._shelfBounds(def, pos, nx, nz), cost: def.price };
      }
      if (def.rule === "wall") {
        if (ny !== 0 || hit.ground || hit.piece) return bad("Needs a wall face");
        const tk = K(hx + nx, hy, hz + nz);
        if (!free(tk)) return bad("Blocked: something already hangs there");
        const pos = { x: (hx + 0.5 + nx * 0.5) * CELL, y: (hy + 0.5) * CELL, z: (hz + 0.5 + nz * 0.5) * CELL };
        return { valid: true, type, r: 0, pos, yaw: Math.atan2(nx, nz), occ: [tk], host: { cells: [K(hx, hy, hz)] }, bounds: this._shelfBounds(def, pos, nx, nz), cost: def.price };
      }
      if (def.rule === "ceiling") {
        if (ny !== -1 || hit.piece) return bad("Needs a ceiling");
        const tk = K(hx, hy - 1, hz);
        if (!free(tk)) return bad("Blocked: something already hangs there");
        return { valid: true, type, r, pos: { x: (hx + 0.5) * CELL, y: hy * CELL, z: (hz + 0.5) * CELL }, yaw: r * Math.PI / 2, occ: [tk], host: { cells: [K(hx, hy, hz)] }, cost: def.price };
      }
      return bad("Unknown rule");
    }
    _shelfBounds(def, pos, nx, nz) {
      if (def.surface == null) return null;
      const tx = Math.abs(nz) * 0.22, tz = Math.abs(nx) * 0.22, dx = nx * 0.2, dz = nz * 0.2;
      return { minx: Math.min(pos.x - tx, pos.x + dx), maxx: Math.max(pos.x + tx, pos.x + dx), minz: Math.min(pos.z - tz, pos.z + dz), maxz: Math.max(pos.z + tz, pos.z + dz), top: pos.y + def.surface };
    }
    /** Is a stored preview still placeable (used by delayed builders)? */
    decorStillValid(pv) {
      if (!pv?.valid) return false;
      if (pv.occ.some((k) => this.occ.has(k) || this.cells.has(k))) return false;
      return pv.host.decor != null ? this.decor.has(pv.host.decor) : pv.host.cells.every((k) => this.has(k));
    }
    placeDecor(pv, { group = null } = {}) {
      if (!pv?.valid) return null;
      this._begin("decor", group);
      const d = { id: this.nextDecor++, type: pv.type, r: pv.r, pos: pv.pos, yaw: pv.yaw, occ: pv.occ, host: pv.host, bounds: pv.bounds || null };
      this._addDecor(d);
      this.rec.decor.push({ op: "add", d });
      this._commit();
      return d;
    }
    removeDecor(id) {
      const d = this.decor.get(id);
      if (!d) return null;
      this._begin("decor-remove");
      this._removeDecor(d);
      this.rec.decor.push({ op: "remove", d });
      this._decorCheck();
      return this._commit();
    }
    _addDecor(d) {
      this.decor.set(d.id, d);
      for (const k of d.occ) this.occ.set(k, d.id);
      this.nextDecor = Math.max(this.nextDecor, d.id + 1);
    }
    _removeDecor(d) {
      this.decor.delete(d.id);
      for (const k of d.occ) if (this.occ.get(k) === d.id) this.occ.delete(k);
    }
    _hostOk(d) {
      return d.host.decor != null ? this.decor.has(d.host.decor) : d.host.cells.every((k) => this.has(k));
    }
    _decorCheck() {
      for (let changed = true; changed; ) {
        changed = false;
        for (const d of [...this.decor.values()]) if (!this._hostOk(d)) {
          this._removeDecor(d);
          changed = true;
          if (this.rec) {
            this.rec.decor.push({ op: "remove", d });
            this.rec.fell.push(d);
          }
        }
      }
    }
    // ================= wiring (see core/Electric.js for the power solver) =================
    /** What a wire in air cell c = [x,y,z] lies on, looking back along its normal n: a block, an edge wall,
        a piece, or the ground. Returns a node key, 'ground' or null. */
    wireHost([x, y, z], n) {
      const [nx, ny, nz] = n;
      const bk = K(x - nx, y - ny, z - nz);
      if (this.cells.has(bk)) return bk;
      if (nx) {
        const ek = EK(nx > 0 ? x : x + 1, y, z, 1);
        if (this.walls.has(ek)) return ek;
      }
      if (nz) {
        const ek = EK(x, y, nz > 0 ? z : z + 1, 0);
        if (this.walls.has(ek)) return ek;
      }
      if (ny > 0) {
        const T2 = this.terrain, top = T2.heightAt((x + 0.5) * CELL, (z + 0.5) * CELL);
        if (Math.abs(y * CELL - top) < CELL * 0.75) return "ground";
      }
      if (this.pieces.size) {
        const c = [(x + 0.5 - nx * 0.5) * CELL, (y + 0.5 - ny * 0.5) * CELL, (z + 0.5 - nz * 0.5) * CELL], e = 0.04;
        const ob = boxObb([c[0] - e, c[1] - e, c[2] - e, c[0] + e, c[1] + e, c[2] + e]);
        for (const q of this.piecesNear({ min: V(c[0] - e, c[1] - e, c[2] - e), max: V(c[0] + e, c[1] + e, c[2] + e) })) if (overlap(ob, fatten(this.pieces.get(q).obb))) return q;
      }
      return null;
    }
    /** Straight run of wire cells from a to b on the face plane whose normal is n (dominant in-plane axis). */
    wireLine(a, b, n) {
      const ax = [0, 1, 2].filter((i2) => !n[i2]), d = ax.map((i2) => Math.abs(b[i2] - a[i2])), i = ax[d[0] >= d[1] ? 0 : 1];
      const lo = Math.min(a[i], b[i]), hi = Math.max(a[i], b[i]), out = [];
      for (let v = lo; v <= hi; v++) {
        const c = [...a];
        c[i] = v;
        out.push(c);
      }
      return out;
    }
    /** Validate wire cells on the face with normal n. Cells that already carry wire are skipped. */
    wirePreview(cells, n) {
      const add2 = [], seen = /* @__PURE__ */ new Set();
      for (const c of cells) {
        const k = K(...c);
        if (seen.has(k) || this.wires.has(k)) continue;
        seen.add(k);
        if (this.cells.has(k)) return { valid: false, reason: "Wire needs open space", add: add2, cost: 0 };
        const h = this.wireHost(c, n);
        if (h == null) return { valid: false, reason: "Wire needs a floor, wall or ceiling to run on", add: add2, cost: 0 };
        add2.push({ c, h, n: [...n] });
      }
      if (!add2.length) return { valid: false, reason: "Already wired", add: add2, cost: 0 };
      return { valid: true, reason: null, add: add2, cost: add2.length * WIRE_PRICE };
    }
    placeWires(pv, { group = null } = {}) {
      if (!pv?.valid) return null;
      const ok = pv.add.filter((w) => !this.cells.has(K(...w.c)) && !this.wires.has(K(...w.c)) && (w.h === "ground" || this.has(w.h)));
      if (!ok.length) return null;
      this._begin("wire", group);
      for (const w of ok) this._setWire(K(...w.c), { h: w.h, n: [...w.n] });
      return this._commit();
    }
    removeWires(cells) {
      this._begin("wire-remove");
      for (const c of cells) {
        const k = K(...c);
        if (this.wires.has(k)) this._setWire(k, null);
      }
      return this._commit();
    }
    /** Run cable inside blocks / edge walls (Sims-style, no visible wire). on = false strips it. */
    setWired(items, on = true, { group = null } = {}) {
      this._begin(on ? "wired" : "unwired", group);
      for (const it of items) {
        const k = keyOf(it), c = this.node(k);
        if (!c || isP(k) || !!c.e === !!on) continue;
        const v = { ...c };
        if (on) v.e = 1;
        else delete v.e;
        this._set(k, v);
      }
      return this._commit();
    }
    /** Wires whose host is gone (collapse, carve, dug-out ground) or whose cell was filled drop out. */
    _wireCheck() {
      if (!this.wires.size) return;
      for (const [k, w] of [...this.wires]) {
        const gone = this.cells.has(k) || (w.h === "ground" ? this.wireHost(unK(k), w.n) == null : !this.has(w.h));
        if (!gone) continue;
        if (this.rec) {
          this._setWire(k, null);
          this.rec.cut.push({ k, ...w });
        } else this.wires.delete(k);
      }
    }
    // ================= terrain =================
    /** Landscaping brush; strokes sharing `group` merge into one undo step. Structures lose ground → collapse. */
    sculpt(opts, { group = null } = {}) {
      const before = this.terrain.brush(opts);
      if (!before.size) return null;
      this._begin("terrain", group);
      for (const [id, [h0, l0]] of before) this.rec.terrain.set(id, [[h0, l0], [this.terrain.h[id], this.terrain.layer[id]]]);
      this._settle();
      return this._commit();
    }
    // ================= undo / redo =================
    _apply(rec, forward) {
      for (const [k, [before, after]] of rec.cells) this._raw(k, forward ? after : before);
      for (const [id, [b, a]] of rec.terrain) {
        const v = forward ? a : b;
        this.terrain.set(id, v[0], v[1]);
      }
      const ops = forward ? rec.decor : [...rec.decor].reverse();
      for (const { op, d } of ops) op === "add" === forward ? this._addDecor(d) : this._removeDecor(d);
      for (const [k, [b, a]] of rec.wires || []) {
        const v = forward ? a : b;
        if (v) this.wires.set(k, v);
        else this.wires.delete(k);
      }
      if (rec.roofs) this.roofs = (forward ? rec.roofs[1] : rec.roofs[0]).map((r) => ({ ...r }));
      this._recompute();
      this.emit("change", { kind: forward ? "redo" : "undo", cells: rec.cells, terrain: rec.terrain, decor: [], collapsed: [], fell: [], wires: rec.wires || /* @__PURE__ */ new Map(), cut: [] });
    }
    undo() {
      const r = this.undoStack.pop();
      if (!r) return false;
      this._apply(r, false);
      this.redoStack.push(r);
      return true;
    }
    redo() {
      const r = this.redoStack.pop();
      if (!r) return false;
      this._apply(r, true);
      this.undoStack.push(r);
      return true;
    }
    // ================= thin block cells (legacy shape) =================
    armsOf(x, y, z) {
      const has = [K(x + 1, y, z), K(x - 1, y, z), K(x, y, z + 1), K(x, y, z - 1)].map((k) => this.cells.has(k));
      const arms = [0, 1, 2, 3].filter((i) => has[i]), nx = has[0] || has[1], nz = has[2] || has[3];
      if (nx && !nz) {
        arms.includes(0) || arms.push(0);
        arms.includes(1) || arms.push(1);
      } else if (nz && !nx) {
        arms.includes(2) || arms.push(2);
        arms.includes(3) || arms.push(3);
      } else if (!nx && !nz) arms.push(0, 1);
      return arms;
    }
    // ================= queries =================
    /** Voxel DDA through cells + edge walls, then the terrain heightfield. Pieces are picked by renderers. */
    raycast(o, d, maxDist = 250) {
      const s = 1 / CELL, T2 = this.terrain;
      let x = Math.floor(o.x * s), y = Math.floor(o.y * s), z = Math.floor(o.z * s);
      const sx = Math.sign(d.x), sy = Math.sign(d.y), sz = Math.sign(d.z);
      const tdx = sx ? Math.abs(CELL / d.x) : Infinity, tdy = sy ? Math.abs(CELL / d.y) : Infinity, tdz = sz ? Math.abs(CELL / d.z) : Infinity;
      let tx = sx > 0 ? ((x + 1) * CELL - o.x) / d.x : sx < 0 ? (x * CELL - o.x) / d.x : Infinity;
      let ty = sy > 0 ? ((y + 1) * CELL - o.y) / d.y : sy < 0 ? (y * CELL - o.y) / d.y : Infinity;
      let tz = sz > 0 ? ((z + 1) * CELL - o.z) / d.z : sz < 0 ? (z * CELL - o.z) / d.z : Infinity;
      let t = 0, n = [0, 0, 0];
      const at = (t2) => ({ x: o.x + d.x * t2, y: o.y + d.y * t2, z: o.z + d.z * t2 });
      const below = (t2) => {
        const p = at(t2);
        return p.y <= T2.heightAt(p.x, p.z);
      };
      const ground = (t0, t1) => {
        for (let i = 0; i < 24; i++) {
          const m = (t0 + t1) / 2;
          if (below(m)) t1 = m;
          else t0 = m;
        }
        const p = at(t1);
        return { ground: true, cell: [Math.floor(p.x * s), Math.floor((p.y + 0.01) * s) - 1, Math.floor(p.z * s)], normal: [0, 1, 0], t: t1, point: p };
      };
      if (below(0)) return null;
      for (let i = 0; i < 4e3; i++) {
        const c = this.cells.get(K(x, y, z));
        if (c) return { cell: [x, y, z], key: K(x, y, z), normal: n, t, point: at(t) };
        const tPrev = t;
        const wallAt = (edge, nrm, tb, dd, behind) => {
          const th = Math.max(t, tb - this.thin / 2 / Math.abs(dd));
          return { edge, key: keyOf(edge), cell: behind, normal: nrm, t: th, point: at(th) };
        };
        if (tx < ty && tx < tz) {
          const xb = sx > 0 ? x + 1 : x;
          if (!below(tx) && this.walls.has(EK(xb, y, z, 1))) return wallAt([xb, y, z, 1], [-sx, 0, 0], tx, d.x, [x + sx, y, z]);
          t = tx;
          x += sx;
          tx += tdx;
          n = [-sx, 0, 0];
        } else if (ty < tz) {
          t = ty;
          y += sy;
          ty += tdy;
          n = [0, -sy, 0];
        } else {
          const zb = sz > 0 ? z + 1 : z;
          if (!below(tz) && this.walls.has(EK(x, y, zb, 0))) return wallAt([x, y, zb, 0], [0, 0, -sz], tz, d.z, [x, y, z + sz]);
          t = tz;
          z += sz;
          tz += tdz;
          n = [0, 0, -sz];
        }
        if (below(t)) return ground(tPrev, t);
        if (t > maxDist) return null;
      }
      return null;
    }
    /** Does an axis-aligned box (world metres) hit any block, edge wall, piece or furniture? For player/NPC collision. */
    collidesBox(min, max, { decor = true } = {}) {
      const f = (v) => Math.floor(v / CELL), e = 1e-6, h = this.thin / 2;
      const x0 = f(min.x), x1 = f(max.x - e), y0 = f(min.y), y1 = f(max.y - e), z0 = f(min.z), z1 = f(max.z - e);
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
        const k = K(x, y, z);
        if (this.cells.has(k)) return true;
        if (decor) {
          const id = this.occ.get(k);
          if (id != null && !this.decor.get(id)?.open) return true;
        }
      }
      for (let y = y0; y <= y1; y++) {
        for (let z = Math.ceil((min.z - h) / CELL); z <= Math.floor((max.z + h) / CELL); z++) for (let x = x0; x <= x1; x++) if (this.walls.has(EK(x, y, z, 0))) return true;
        for (let x = Math.ceil((min.x - h) / CELL); x <= Math.floor((max.x + h) / CELL); x++) for (let z = z0; z <= z1; z++) if (this.walls.has(EK(x, y, z, 1))) return true;
      }
      if (this.pieces.size) {
        const ob = boxObb([min.x, min.y, min.z, max.x, max.y, max.z]);
        for (const q of this.piecesNear({ min, max })) {
          const p = this.pieces.get(q);
          if (!this.pieceDefs[p.defId].passable && overlap(ob, p.obb)) return true;
        }
      }
      return false;
    }
    stats() {
      const byMat = {};
      let cost = 0;
      for (const [k, c] of this.nodes()) {
        byMat[c.m] = (byMat[c.m] || 0) + 1;
        cost += isP(k) ? pieceCost(this.pieceDefs[c.defId], this.mats[c.m]) : this.mats[c.m].price;
      }
      let propTris = 0, propCount = 0;
      for (const d of this.decor.values()) {
        const def = this.decorDefs[d.type];
        cost += def.price;
        if (def.tris) {
          propTris += def.tris;
          propCount++;
        }
      }
      let wired = 0;
      for (const [, c] of this.nodes()) if (c.e) wired++;
      cost += (this.wires.size + wired) * WIRE_PRICE;
      return { cells: this.cells.size, walls: this.walls.size, pieces: this.pieces.size, decor: this.decor.size, wires: this.wires.size, wired, byMat, cost, propTris, propCount, resources: { wood: 0, stone: 0, iron: 0, thatch: 0 }, stockpile: { ...this.stockpile }, roofs: this.roofs.length, comfortItems: [...this.decor.values()].filter((d) => this.decorDefs[d.type]?.comfort).length };
    }
    // ================= persistence =================
    serialize({ terrain = true } = {}) {
      const mats = Object.keys(this.mats), idx = Object.fromEntries(mats.map((m, i) => [m, i]));
      const cells = [], walls = [], pieces = [];
      for (const [k, c] of this.cells) {
        const e = [...unK(k), idx[c.m]];
        if (c.p || c.s) e.push(c.p || 0);
        if (c.s) e.push(c.s);
        cells.push(e);
      }
      for (const [k, c] of this.walls) {
        const e = [...unEK(k), idx[c.m]];
        if (c.p0 || c.p1) e.push(c.p0 || 0, c.p1 || 0);
        walls.push(e);
      }
      for (const [k, p] of this.pieces) pieces.push([+k.slice(1), p.defId, idx[p.m], r4(p.pos.x), r4(p.pos.y), r4(p.pos.z), r4(p.yaw)]);
      const wired = [], wires = [];
      for (const [k, c] of this.cells) if (c.e) wired.push(unK(k));
      for (const [k, c] of this.walls) if (c.e) wired.push(unEK(k));
      for (const [k, v] of this.wires) wires.push([...unK(k), v.h === "ground" ? 0 : unKey(v.h), ...v.n]);
      const elec = wires.length || wired.length ? { wires, wired } : {};
      return { format: "build-world", version: 3, cell: CELL, thin: this.thin, mats, cells, walls, pieces, decor: [...this.decor.values()], markers: this.markers, ...this.roofs.length ? { roofs: this.roofs } : {}, ...elec, terrain: terrain ? this.terrain.serialize() : void 0 };
    }
    clear() {
      this.cells.clear();
      this.walls.clear();
      this.pieces.clear();
      this.pgrid.clear();
      this.hp.clear();
      this.decor.clear();
      this.occ.clear();
      this.wires.clear();
      this.undoStack.length = this.redoStack.length = 0;
      this.markers = [];
      this.roofs = [];
    }
    load(data) {
      this.clear();
      const mats = data?.mats || Object.keys(this.mats);
      if (data?.terrain) this.terrain.load(data.terrain);
      for (const [x, y, z, i, p, sh] of data?.cells || []) if (this.mats[mats[i]]) this.cells.set(K(x, y, z), sh ? { m: mats[i], p: p || null, s: sh } : { m: mats[i], p: p || null });
      for (const [x, y, z, a, i, p0, p1] of data?.walls || []) if (this.mats[mats[i]]) this.walls.set(EK(x, y, z, a), { m: mats[i], p0: p0 || null, p1: p1 || null });
      for (const [id, defId, i, x, y, z, yaw] of data?.pieces || []) if (this.pieceDefs[defId] && this.mats[mats[i]]) this._linkPiece(PK(id), { defId, m: mats[i], pos: { x, y, z }, yaw });
      for (const d of data?.decor || []) if (this.decorDefs[d.type]) this._addDecor({ ...d });
      for (const it of data?.wired || []) {
        const c = this.node(keyOf(it));
        if (c) c.e = 1;
      }
      for (const [x, y, z, h, nx, ny, nz] of data?.wires || []) this.wires.set(K(x, y, z), { h: h === 0 ? "ground" : keyOf(h), n: [nx, ny, nz] });
      this.markers = (data?.markers || []).map((m) => ({ ...m }));
      this.roofs = (data?.roofs || []).map((r2) => ({ ...r2 }));
      this._begin("load");
      this._settle();
      const r = this.rec;
      this.rec = null;
      this.emit("change", { ...r, kind: "load", terrainAll: true });
      return r;
    }
  };

  // core/roof.js
  var ROOF_PITCHES = [30, 45, 60];
  var ROOF_COLORS = [["tile", "#9c5a44"], ["thatch", "#b39a5e"], ["slate", "#5d6a72"], ["wood", "#7a5a3e"]];
  function roofGeometry({ kind = "gable", x0, z0, x1, z1, y, pitch = 45, overhang = 0.3 }) {
    const o = overhang, a = x0 - o, b = x1 + o, c = z0 - o, d = z1 + o;
    const w = b - a, dep = d - c, alongX = w >= dep;
    const rise = Math.tan(pitch * Math.PI / 180) * (alongX ? dep : w) / 2;
    const ry = y + rise, slopes = [], stripes = [], ends = [], ridge = [];
    const tri = (p, q, r) => slopes.push(...p, ...q, ...r);
    const quad = (p, q, r, s) => {
      const bands = 6, lerp = (u, v, t) => [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t, u[2] + (v[2] - u[2]) * t];
      for (let i = 0; i < bands; i++) {
        const t0 = i / bands, t1 = (i + 1) / bands;
        const a2 = lerp(p, s, t0), b2 = lerp(q, r, t0), c2 = lerp(q, r, t1), d2 = lerp(p, s, t1);
        (i % 2 ? stripes : slopes).push(...a2, ...b2, ...c2, ...a2, ...c2, ...d2);
      }
    };
    const end = (p, q, r) => ends.push(...p, ...q, ...r);
    const inset = kind === "hip" ? (alongX ? dep : w) / 2 : 0;
    const r0 = alongX ? [a + inset, ry, (c + d) / 2] : [(a + b) / 2, ry, c + inset];
    const r1 = alongX ? [b - inset, ry, (c + d) / 2] : [(a + b) / 2, ry, d - inset];
    const A = [a, y, c], B = [b, y, c], C = [b, y, d], D = [a, y, d];
    if (alongX) {
      quad(D, C, r1, r0);
      quad(B, A, r0, r1);
      if (kind === "hip") {
        tri(A, D, r0);
        tri(C, B, r1);
      } else {
        end(A, D, r0);
        end(C, B, r1);
      }
    } else {
      quad(A, D, r1, r0);
      quad(C, B, r0, r1);
      if (kind === "hip") {
        tri(B, A, r0);
        tri(D, C, r1);
      } else {
        end(B, A, r0);
        end(D, C, r1);
      }
    }
    quad(B, C, D, A);
    const hw = 0.09, lift = 0.04, off = alongX ? [0, 0, hw] : [hw, 0, 0];
    const rp = (r, sgn) => [r[0] + off[0] * sgn, r[1] + lift, r[2] + off[2] * sgn];
    const rquad = (p, q, r, s) => {
      ridge.push(...p, ...q, ...r, ...p, ...r, ...s);
    };
    rquad(rp(r0, -1), rp(r1, -1), rp(r1, 1), rp(r0, 1));
    const positions = [...slopes, ...stripes, ...ends, ...ridge];
    return { positions, slopes, stripes, ends, ridge, rise, tris: positions.length / 9 };
  }

  // core/comfort.js
  var COMFORT_VERBS = { sit: "Sit", sleep: "Sleep", warm: "Warm up", eat: "Eat", read: "Read", admire: "Admire" };
  function useComfort(def, secondsUsed = 10) {
    if (!def?.comfort) return null;
    const level = def.comfort;
    return {
      verb: def.use || "sit",
      level,
      // rested minutes: base per level, capped by time actually spent using it
      restedMinutes: Math.min(level * 5, Math.floor(secondsUsed / 2) + level),
      staminaRegenMul: 1 + level * 0.1
    };
  }
  function comfortItems(world) {
    const out = [];
    for (const d of world.decor.values()) {
      const def = world.decorDefs[d.type];
      if (def?.comfort) out.push({ id: d.id, type: d.type, name: def.name, comfort: def.comfort, use: def.use || "sit", pos: d.pos });
    }
    return out;
  }
  var ComfortBuff = class {
    constructor() {
      this.buff = null;
      this.remaining = 0;
    }
    // remaining: seconds
    apply(def, secondsUsed = 10) {
      const b = useComfort(def, secondsUsed);
      if (!b) return null;
      const dur = b.restedMinutes * 60;
      if (!this.buff || b.level >= this.buff.level || dur > this.remaining) {
        this.buff = b;
        this.remaining = Math.max(this.remaining, dur);
      }
      return this.buff;
    }
    get active() {
      return !!this.buff && this.remaining > 0;
    }
    tick(dt) {
      if (!this.active) return false;
      this.remaining -= dt;
      if (this.remaining > 0) return false;
      this.buff = null;
      this.remaining = 0;
      return true;
    }
    label() {
      if (!this.active) return "";
      const m = Math.ceil(this.remaining / 60);
      return `Rested ${m} min \xB7 stamina regen \xD7${this.buff.staminaRegenMul.toFixed(1)}`;
    }
  };

  // core/BuildingFile.js
  var BUILDING_FORMAT = "iron-sparrow-building";
  var BUILDING_VERSION = 1;
  var DISTRICTS = ["downtown", "market", "industrial", "residential", "ruined"];
  var FRONTS = ["-z", "+z", "-x", "+x"];
  var GAME_TILE = 4;
  var STOREY = 3;
  var SIDE_FRONT = { n: "-z", s: "+z", w: "-x", e: "+x" };
  function connectedStructure(world, start) {
    const seen = /* @__PURE__ */ new Set();
    if (start == null || !world.has(start)) return seen;
    const q = [start];
    seen.add(start);
    while (q.length) {
      const k = q.pop();
      for (const [n] of world.neighbors(k)) if (!seen.has(n) && world.has(n)) {
        seen.add(n);
        q.push(n);
      }
    }
    return seen;
  }
  function boundsOf(world, keys = null) {
    const b = { x0: Infinity, y0: Infinity, z0: Infinity, x1: -Infinity, y1: -Infinity, z1: -Infinity };
    const add2 = (x0, y0, z0, x1, y1, z1) => {
      b.x0 = Math.min(b.x0, x0);
      b.y0 = Math.min(b.y0, y0);
      b.z0 = Math.min(b.z0, z0);
      b.x1 = Math.max(b.x1, x1);
      b.y1 = Math.max(b.y1, y1);
      b.z1 = Math.max(b.z1, z1);
    };
    const each = keys ? keys : [...world.cells.keys(), ...world.walls.keys(), ...world.pieces.keys()];
    for (const k of each) {
      if (typeof k === "string") {
        const p = world.pieces.get(k);
        if (p) add2(p.aabb.min.x, p.aabb.min.y, p.aabb.min.z, p.aabb.max.x, p.aabb.max.y, p.aabb.max.z);
      } else if (world.has(k)) add2(...world.boxOf(k));
    }
    return Number.isFinite(b.x0) ? b : null;
  }
  var inside = (b, p, pad = 0.01) => p && p.x >= b.x0 - pad && p.x <= b.x1 + pad && p.y >= b.y0 - pad && p.y <= b.y1 + pad && p.z >= b.z0 - pad && p.z <= b.z1 + pad;
  function extractStructure(world, keys = null) {
    const full = world.serialize({ terrain: false });
    delete full.terrain;
    if (!keys) return full;
    const keep = keys instanceof Set ? keys : new Set(keys);
    const b = boundsOf(world, keep);
    full.cells = full.cells.filter(([x, y, z]) => keep.has(K(x, y, z)));
    full.walls = full.walls.filter(([x, y, z, a]) => keep.has(EK(x, y, z, a)));
    full.pieces = full.pieces.filter(([id]) => keep.has(PK(id)));
    const decorIds = /* @__PURE__ */ new Set();
    const hosted = (d) => d.host?.decor != null ? decorIds.has(d.host.decor) : d.host?.cells?.length ? d.host.cells.every((k) => keep.has(k)) : !!b && inside(b, d.pos, 1);
    for (let more = true; more; ) {
      more = false;
      for (const d of full.decor) if (!decorIds.has(d.id) && hosted(d)) {
        decorIds.add(d.id);
        more = true;
      }
    }
    full.decor = full.decor.filter((d) => decorIds.has(d.id));
    if (full.roofs) {
      full.roofs = b ? full.roofs.filter((r) => r.x1 >= b.x0 - 1 && r.x0 <= b.x1 + 1 && r.z1 >= b.z0 - 1 && r.z0 <= b.z1 + 1) : [];
      if (!full.roofs.length) delete full.roofs;
    }
    full.markers = b ? (full.markers || []).filter((m) => inside(b, m, 1)) : [];
    if (full.wired) full.wired = full.wired.filter((it) => keep.has(keyOf(it)));
    if (full.wires) full.wires = full.wires.filter(([x, y, z, h]) => h === 0 ? !!b && inside(b, { x: (x + 0.5) * CELL, y: y * CELL, z: (z + 0.5) * CELL }, 1) : keep.has(keyOf(h)));
    if (full.wires && !full.wires.length && !full.wired?.length) {
      delete full.wires;
      delete full.wired;
    }
    return full;
  }
  function guessFront(save) {
    const e = (save.markers || []).find((m) => m.kind === "entrance" && SIDE_FRONT[m.side]);
    return e ? SIDE_FRONT[e.side] : findDoorway(save)?.front ?? null;
  }
  function findDoorway(save) {
    const cells = /* @__PURE__ */ new Set(), edges = [/* @__PURE__ */ new Set(), /* @__PURE__ */ new Set()], key = (u, y, v) => `${u},${y},${v}`;
    let y0 = Infinity;
    for (const [x, y, z] of save.cells || []) {
      cells.add(key(x, y, z));
      y0 = Math.min(y0, y);
    }
    for (const [x, y, z, a] of save.walls || []) {
      edges[a].add(key(x, y, z));
      y0 = Math.min(y0, y);
    }
    let best = null;
    for (const a of [0, 1]) {
      const cell = (u, y, v) => cells.has(a ? key(v, y, u) : key(u, y, v)), edge = (u, y, v) => edges[a].has(a ? key(v, y, u) : key(u, y, v));
      for (const [kind, wall2] of [["edge", edge], ["cell", cell]]) {
        const spans = /* @__PURE__ */ new Map();
        let v0 = Infinity, v1 = -Infinity;
        for (const [set, isCell] of [[edges[a], false], [cells, true]]) for (const k of set) {
          const [x, , z] = k.split(",").map(Number), u = a ? z : x, v = a ? x : z;
          v0 = Math.min(v0, v);
          v1 = Math.max(v1, v);
          if (isCell !== (kind === "cell")) continue;
          const s = spans.get(v);
          if (s) {
            s[0] = Math.min(s[0], u);
            s[1] = Math.max(s[1], u);
          } else spans.set(v, [u, u]);
        }
        for (const [v, [u0, u1]] of spans) for (let y = y0; y <= y0 + 2; y++) {
          const open = (u) => [0, 1, 2, 3].every((i) => !wall2(u, y + i, v) && !cell(u, y + i, v));
          const blocked = (u, dir) => {
            for (let q = v + (dir > 0 ? 1 : -1); q >= v0 - 1 && q <= v1 + 1; q += dir) if (edge(u, y + 2, q) || cell(u, y + 2, q)) return true;
            return kind === "edge" && cell(u, y + 2, dir > 0 ? v : v - 1);
          };
          for (let u = u0 + 1; u < u1; u++) {
            if (!open(u) || !wall2(u - 1, y + 1, v)) continue;
            let n = 1;
            while (u + n <= u1 && open(u + n)) n++;
            const lintel = [4, 5, 6, 7].some((i) => wall2(u, y + i, v));
            if (n <= 6 && lintel && wall2(u + n, y + 1, v)) {
              const mid = u + (n >> 1), out = [-1, 1].filter((dir) => !blocked(mid, dir));
              if (out.length === 1 && (!best || n > best.width)) best = { front: a ? out[0] < 0 ? "-x" : "+x" : out[0] < 0 ? "-z" : "+z", width: n };
            }
            u += n;
          }
        }
      }
    }
    return best;
  }
  function measureSave(world, keys = null, front = "-z") {
    const b = boundsOf(world, keys);
    if (!b) return null;
    const sx = b.x1 - b.x0, sz = b.z1 - b.z0, h = b.y1 - b.y0;
    const across = front === "-x" || front === "+x" ? sz : sx, deep = front === "-x" || front === "+x" ? sx : sz;
    const tiles = (m) => Math.max(1, Math.ceil((m + 0.85) / GAME_TILE));
    return { w: across, d: deep, h, tw: tiles(across), td: tiles(deep), floors: Math.max(1, Math.round((h - 1) / STOREY)) };
  }
  function decorSolids(save, defs = DECOR) {
    const out = [];
    for (const d of save.decor || []) {
      const def = defs[d.type];
      if (!def || def.rule !== "floor" || def.flat || !(def.h >= 0.4) || def.elec?.door) continue;
      const [w, dd] = def.fp || [1, 1], r32 = (v) => Math.round(v * 1e3) / 1e3;
      out.push([d.pos.x, d.pos.y + def.h / 2, d.pos.z, w * CELL - 0.04, def.h, dd * CELL - 0.04, d.yaw || 0].map(r32));
    }
    return out;
  }
  function usedDecorDefs(save, defs = DECOR) {
    const out = {}, FIELDS = ["name", "rule", "fp", "h", "surface", "flat", "price", "glow", "comfort", "use", "model", "scale", "tris", "atlas", "pack", "group", "resources"];
    for (const d of save.decor || []) {
      const def = defs[d.type];
      if (!def || out[d.type]) continue;
      out[d.type] = Object.fromEntries(FIELDS.filter((f) => def[f] !== void 0).map((f) => [f, def[f]]));
    }
    return out;
  }
  function toBuildingFile(world, { name, districts = null, front = null, weight = 1, vines = null, keys = null, fittings = null } = {}) {
    const save = extractStructure(world, keys);
    if (!save.cells.length && !save.walls.length && !save.pieces.length) throw new Error("Nothing to export: the selection has no blocks, walls or pieces");
    const nm = String(name ?? "").trim();
    if (!nm) throw new Error("Give the building a name");
    const f = front || guessFront(save) || "-z";
    if (!FRONTS.includes(f)) throw new Error(`Front must be one of ${FRONTS.join(" ")}`);
    const ds = districts && districts.length ? [...new Set(districts)] : null;
    if (ds) {
      for (const d of ds) if (!DISTRICTS.includes(d)) throw new Error(`Unknown district "${d}"`);
    }
    const wt = Number(weight);
    if (!(wt > 0 && wt <= 100)) throw new Error("Weight must be above 0 and at most 100");
    const vn = vines == null ? null : Number(vines);
    if (vn != null && !(vn >= 0 && vn <= 2)) throw new Error("Vines must be from 0 to 2");
    const power = world.power ? world.power.circuits(save.decor.map((d) => d.id)) : null;
    const fit = fittings && save.decor.length ? fittings(save.decor.map((d) => d.id)) : null;
    const decorDefs = usedDecorDefs(save, world.decorDefs);
    return { format: BUILDING_FORMAT, version: BUILDING_VERSION, name: nm, ...ds ? { districts: ds } : {}, front: f, weight: wt, ...vn != null ? { vines: vn } : {}, world: save, ...power?.devices.length ? { power } : {}, ...save.roofs?.length ? { roofs: save.roofs } : {}, ...Object.keys(decorDefs).length ? { decorDefs } : {}, ...fit ? { fittings: { ...fit, solids: decorSolids(save, world.decorDefs) } } : {} };
  }
  function buildingFileName(name) {
    const slug = String(name ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "building";
    return `${slug}.building.json`;
  }

  // core/rooms.js
  var ROOM_RECIPES = [
    { id: "bedroom", name: "Bedroom", needs: { bed: 1, light: 1 }, buff: "sleep here: rested" },
    { id: "dining", name: "Dining room", needs: { table: 1, chair: 1 }, buff: "eat here: fed" },
    { id: "lounge", name: "Lounge", needs: { hearth: 1, chair: 1 }, buff: "warm up here: comfort" },
    { id: "study", name: "Study", needs: { bookshelf: 1, chair: 1 }, buff: "read here: research" },
    { id: "workshop", name: "Workshop", needs: { workbench: 1 }, buff: "craft here" }
  ];
  var ALIAS = {
    propBed: "bed",
    propTableLong: "table",
    propChair: "chair",
    propStool: "chair",
    propCandles: "light",
    torch: "light",
    lantern: "light",
    chandelier: "light",
    candle: "light",
    lamp: "light",
    walllamp: "light",
    floodlight: "light"
  };
  var roomKind = (type) => ALIAS[type] || type;
  function detectRooms(world, { clusterDist = 7 } = {}) {
    const items = [...world.decor.values()].map((d) => ({ kind: roomKind(d.type), x: d.pos.x, y: d.pos.y, z: d.pos.z }));
    const clusters = [];
    for (const it of items) {
      let home = clusters.find((c) => c.some((o) => Math.hypot(o.x - it.x, o.z - it.z) <= clusterDist && Math.abs(o.y - it.y) < 3));
      if (!home) clusters.push(home = []);
      home.push(it);
    }
    const totals = /* @__PURE__ */ new Map();
    for (const cluster of clusters) {
      const have = {};
      for (const it of cluster) have[it.kind] = (have[it.kind] || 0) + 1;
      for (let again = true; again; ) {
        again = false;
        for (const recipe of ROOM_RECIPES) {
          if (Object.entries(recipe.needs).every(([k, n]) => (have[k] || 0) >= n)) {
            for (const [k, n] of Object.entries(recipe.needs)) have[k] -= n;
            totals.set(recipe.id, (totals.get(recipe.id) || 0) + 1);
            again = true;
          }
        }
      }
    }
    return ROOM_RECIPES.filter((r) => totals.has(r.id)).map((r) => ({ id: r.id, name: r.name, buff: r.buff, count: totals.get(r.id) }));
  }
  var roomSummary = (rooms) => rooms.map((r) => `${r.name}${r.count > 1 ? " \xD7" + r.count : ""}`).join(" \xB7 ");

  // core/validate.js
  var PROP_TRI_BUDGET = 5e3;
  function validateBuilding(world, { triBudget = PROP_TRI_BUDGET } = {}) {
    const issues = [], warnings = [], s = world.stats();
    const nodes = [...world.cells.keys(), ...world.walls.keys(), ...world.pieces.keys()];
    if (!nodes.length) issues.push("Nothing built: no blocks, walls or pieces");
    const seen = /* @__PURE__ */ new Set();
    let components = 0, largest = 0;
    for (const k of nodes) {
      if (seen.has(k)) continue;
      const comp = connectedStructure(world, k);
      for (const c of comp) seen.add(c);
      components++;
      largest = Math.max(largest, comp.size);
    }
    if (components > 1) warnings.push(`${components} disconnected structures (${largest} of ${nodes.length} pieces in the largest) \u2014 export picks one`);
    let weak = 0;
    for (const [k, c] of world.nodes()) if ((world.support.get(k) ?? -Infinity) < world.mats[c.m].minSupport) weak++;
    if (weak) issues.push(`${weak} unsupported piece${weak === 1 ? "" : "s"} will collapse`);
    const draws = Object.keys(s.byMat).length + s.decor + (world.roofs?.length || 0) * 3;
    if (s.propTris > triBudget) warnings.push(`Prop triangles ${s.propTris.toLocaleString()} over the ${triBudget.toLocaleString()}/room budget`);
    for (const r of world.roofs || []) if (!ROOF_PITCHES.includes(r.pitch)) issues.push(`Roof pitch ${r.pitch}\xB0 is not 30/45/60`);
    if (!world.roofs?.length) warnings.push("No smooth roof (stepped blocks or open top)");
    if (!s.comfortItems) warnings.push("No comfort items \u2014 nothing to sit/sleep/warm at");
    const unknown = [...new Set([...world.decor.values()].map((d) => d.type).filter((t) => !world.decorDefs[t]))];
    if (unknown.length) issues.push(`Unknown decor types: ${unknown.join(", ")}`);
    const rooms = detectRooms(world);
    return {
      ok: !issues.length,
      issues,
      warnings,
      rooms,
      stats: { components, nodes: nodes.length, weak, propTris: s.propTris, draws, roofs: world.roofs?.length || 0, comfortItems: s.comfortItems, rooms: rooms.reduce((a, r) => a + r.count, 0) }
    };
  }

  // core/blueprint.js
  var BLUEPRINT_FORMAT = "building-blueprint";
  function makeBlueprint(world, keys = null, name = "Blueprint") {
    const save = extractStructure(world, keys);
    if (!save.cells.length && !save.walls.length && !save.pieces.length) return null;
    const b = boundsOf(world, keys);
    let ox = Infinity, oz = Infinity, oy = Infinity;
    for (const [x, y, z] of [...save.cells, ...save.walls]) {
      ox = Math.min(ox, x);
      oy = Math.min(oy, y);
      oz = Math.min(oz, z);
    }
    if (!Number.isFinite(ox)) {
      ox = Math.floor(b.x0 / CELL);
      oz = Math.floor(b.z0 / CELL);
    }
    if (!Number.isFinite(oy)) oy = Math.floor(b.y0 / CELL);
    const shift = (x, y, z) => [x - ox, y - oy, z - oz];
    const bp = {
      format: BLUEPRINT_FORMAT,
      version: 1,
      name,
      size: [Math.max(...save.cells.map((c) => c[0]), ox) - ox + 1, Math.max(...save.cells.map((c) => c[2]), oz) - oz + 1],
      cells: save.cells.map(([x, y, z, ...rest]) => [...shift(x, y, z), ...rest]),
      walls: save.walls.map(([x, y, z, a, ...rest]) => [...shift(x, y, z), a, ...rest]),
      pieces: (save.pieces || []).map(([id, defId, i, x, y, z, yaw]) => [id, defId, i, x - ox * CELL, y - oy * CELL, z - oz * CELL, yaw]),
      decor: (save.decor || []).map((d) => shiftDecor(d, -ox, -oy, -oz)),
      roofs: (save.roofs || []).map((r) => ({ ...r, x0: r.x0 - ox * CELL, x1: r.x1 - ox * CELL, z0: r.z0 - oz * CELL, z1: r.z1 - oz * CELL, y: r.y - oy * CELL })),
      markers: (save.markers || []).map((m) => ({ ...m, x: m.x - ox * CELL, y: m.y - oy * CELL, z: m.z - oz * CELL })),
      mats: save.mats
    };
    return bp;
  }
  function shiftDecor(d, dx, dy, dz) {
    const key = (k) => {
      const c = unKey(k);
      return typeof c === "string" ? c : keyOf([c[0] + dx, c[1] + dy, c[2] + dz, ...c.length === 4 ? [c[3]] : []]);
    };
    return {
      ...d,
      pos: { x: d.pos.x + dx * CELL, y: d.pos.y + dy * CELL, z: d.pos.z + dz * CELL },
      occ: (d.occ || []).map(key),
      host: d.host?.decor != null ? { decor: d.host.decor } : { cells: (d.host?.cells || []).map(key) },
      bounds: d.bounds ? { minx: d.bounds.minx + dx * CELL, maxx: d.bounds.maxx + dx * CELL, minz: d.bounds.minz + dz * CELL, maxz: d.bounds.maxz + dz * CELL, top: d.bounds.top + dy * CELL } : null
    };
  }
  var rotCell = ([x, z], r) => [[x, z], [-z - 1, x], [-x - 1, -z - 1], [z, -x - 1]][r & 3];
  var rotVert = ([x, z], r) => [[x, z], [-z, x], [-x, -z], [z, -x]][r & 3];
  var rotPt = (x, z, r) => [[x, z], [-z, x], [-x, -z], [z, -x]][r & 3];
  function rotEdge([x, y, z, a], r) {
    const p = rotVert([x, z], r), q = rotVert(a === 0 ? [x + 1, z] : [x, z + 1], r);
    return p[1] === q[1] ? [Math.min(p[0], q[0]), y, p[1], 0] : [p[0], y, Math.min(p[1], q[1]), 1];
  }
  function rotKey(k, r, dx, dy, dz) {
    const c = unKey(k);
    if (typeof c === "string") return c;
    if (c.length === 4) {
      const e = rotEdge(c, r);
      return EK(e[0] + dx, e[1] + dy, e[2] + dz, e[3]);
    }
    const [x, z] = rotCell([c[0], c[2]], r);
    return K(x + dx, c[1] + dy, z + dz);
  }
  function blueprintFootprint(bp, dx, dz, rot = 0) {
    const [w, d] = bp.size, corners2 = [[0, 0], [w, 0], [0, d], [w, d]].map((c) => rotVert(c, rot));
    const xs = corners2.map((c) => c[0] + dx), zs = corners2.map((c) => c[1] + dz);
    return { x0: Math.min(...xs), z0: Math.min(...zs), x1: Math.max(...xs), z1: Math.max(...zs) };
  }
  function stampBlueprint(world, bp, { dx = 0, dz = 0, dy = 0, rot = 0 } = {}) {
    if (!bp || bp.format !== BLUEPRINT_FORMAT) return null;
    const r = (rot % 4 + 4) % 4, mats = bp.mats || Object.keys(world.mats);
    const out = { cells: 0, walls: 0, pieces: 0, decor: 0, roofs: 0, skipped: 0 };
    world._begin("blueprint");
    for (const [x, y, z, i, p, sh] of bp.cells || []) {
      const [rx, rz] = rotCell([x, z], r), k = K(rx + dx, y + dy, rz + dz);
      if (world.has(k) || world.occ.has(k) || !world.mats[mats[i]]) {
        out.skipped++;
        continue;
      }
      world._set(k, sh ? { m: mats[i], p: p || null, s: sh } : { m: mats[i], p: p || null });
      out.cells++;
    }
    for (const [x, y, z, a, i, p0, p1] of bp.walls || []) {
      const e = rotEdge([x, y, z, a], r), k = EK(e[0] + dx, e[1] + dy, e[2] + dz, e[3]);
      if (world.has(k) || !world.mats[mats[i]]) {
        out.skipped++;
        continue;
      }
      const flip = r === 1 || r === 2;
      world._set(k, { m: mats[i], p0: (flip ? p1 : p0) || null, p1: (flip ? p0 : p1) || null });
      out.walls++;
    }
    for (const [, defId, i, x, y, z, yaw] of bp.pieces || []) {
      if (!world.pieceDefs[defId] || !world.mats[mats[i]]) {
        out.skipped++;
        continue;
      }
      const [px, pz] = rotPt(x, z, r);
      const pv = world.evaluatePiece(defId, mats[i], { x: px + dx * CELL, y: y + dy * CELL, z: pz + dz * CELL }, yaw + r * Math.PI / 2);
      if (!pv.valid) {
        out.skipped++;
        continue;
      }
      world._set("p" + world.nextPiece++, { defId, m: mats[i], pos: pv.pos, yaw: pv.yaw });
      out.pieces++;
    }
    const idMap = /* @__PURE__ */ new Map();
    for (const d of bp.decor || []) {
      if (!world.decorDefs[d.type]) {
        out.skipped++;
        continue;
      }
      const occ = (d.occ || []).map((k) => rotKey(k, r, dx, dy, dz));
      if (occ.some((k) => world.cells.has(k) || world.occ.has(k))) {
        out.skipped++;
        continue;
      }
      const [px, pz] = rotPt(d.pos.x, d.pos.z, r);
      let bounds = null;
      if (d.bounds) {
        const cs = [[d.bounds.minx, d.bounds.minz], [d.bounds.maxx, d.bounds.minz], [d.bounds.minx, d.bounds.maxz], [d.bounds.maxx, d.bounds.maxz]].map(([x, z]) => rotPt(x, z, r));
        bounds = {
          minx: Math.min(...cs.map((c) => c[0])) + dx * CELL,
          maxx: Math.max(...cs.map((c) => c[0])) + dx * CELL,
          minz: Math.min(...cs.map((c) => c[1])) + dz * CELL,
          maxz: Math.max(...cs.map((c) => c[1])) + dz * CELL,
          top: d.bounds.top + dy * CELL
        };
      }
      const host = d.host?.decor != null ? idMap.has(d.host.decor) ? { decor: idMap.get(d.host.decor) } : null : { cells: (d.host?.cells || []).map((k) => rotKey(k, r, dx, dy, dz)) };
      if (!host || host.cells && host.cells.some((k) => !world.has(k))) {
        out.skipped++;
        continue;
      }
      const nd = {
        id: world.nextDecor++,
        type: d.type,
        r: ((d.r || 0) + r) % 4,
        pos: { x: px + dx * CELL, y: d.pos.y + dy * CELL, z: pz + dz * CELL },
        yaw: (d.yaw || 0) + r * Math.PI / 2,
        occ,
        host,
        bounds
      };
      world._addDecor(nd);
      world.rec.decor.push({ op: "add", d: nd });
      idMap.set(d.id, nd.id);
      out.decor++;
    }
    if (bp.roofs?.length) {
      const roofs = bp.roofs.map((roof) => {
        const cs = [[roof.x0, roof.z0], [roof.x1, roof.z0], [roof.x0, roof.z1], [roof.x1, roof.z1]].map(([x, z]) => rotPt(x, z, r));
        return {
          ...roof,
          x0: Math.min(...cs.map((c) => c[0])) + dx * CELL,
          x1: Math.max(...cs.map((c) => c[0])) + dx * CELL,
          z0: Math.min(...cs.map((c) => c[1])) + dz * CELL,
          z1: Math.max(...cs.map((c) => c[1])) + dz * CELL,
          y: roof.y + dy * CELL
        };
      });
      world.rec.roofs = [world.roofs.map((x) => ({ ...x })), [...world.roofs, ...roofs]];
      world.roofs = [...world.roofs, ...roofs];
      out.roofs = roofs.length;
    }
    for (const m of bp.markers || []) {
      const [mx, mz] = rotPt(m.x, m.z, r);
      world.markers.push({ ...m, x: mx + dx * CELL, y: m.y + dy * CELL, z: mz + dz * CELL });
    }
    world._settle();
    world._commit();
    return out;
  }

  // core/tiers.js
  var MATERIAL_TIERS = {
    thatch: "wood",
    wood: "core",
    core: "stone",
    plaster: "brick",
    brick: "stone",
    stone: "marble",
    marble: "iron",
    iron: null
  };
  var nextTier = (mat) => MATERIAL_TIERS[mat] ?? null;
  function upgradeTier(world, keys) {
    const groups = /* @__PURE__ */ new Map();
    for (const k of keys) {
      const c = world.node(k);
      if (!c) continue;
      const to = nextTier(c.m);
      if (!to || !world.mats[to]) continue;
      if (!groups.has(to)) groups.set(to, []);
      groups.get(to).push(k);
    }
    let changed = 0;
    const byPair = {};
    for (const [to, ks] of groups) {
      const from = world.node(ks[0]).m;
      world.replace(ks, to, { group: "tier-upgrade" });
      changed += ks.length;
      byPair[`${from}\u2192${to}`] = ks.length;
    }
    return { changed, byPair, cost: 0 };
  }

  // core/camera.js
  var STOREY_H = 3;
  var floorVisible = (y, level) => level == null || y < (level + 1) * STOREY_H;
  function zoomTarget(t, point, distBefore, distAfter) {
    if (!point || distBefore <= 0) return t;
    const f = Math.max(0, Math.min(1, 1 - distAfter / distBefore));
    return { x: t.x + (point.x - t.x) * f, y: t.y + (point.y - t.y) * f, z: t.z + (point.z - t.z) * f };
  }
  function inertiaStep(vel, dt, decay = 6) {
    const next = vel * Math.exp(-decay * dt);
    return [vel * dt, Math.abs(next) < 1e-4 ? 0 : next];
  }
  var clampPitch = (p) => Math.max(0.02, Math.min(1.5, p));
  var clampDist = (d) => Math.max(3, Math.min(90, d));

  // core/props.js
  var P = (name, file, fp, h, tris, price, comfort = 0, use = "sit") => ({
    name,
    rule: "floor",
    fp,
    h,
    price,
    group: "dungeon",
    ...comfort ? { comfort, use } : {},
    model: `assets/props/dungeon/${file}`,
    scale: 0.5,
    tris,
    atlas: "assets/props/dungeon/atlas.png",
    pack: "KayKit Dungeon Remastered 1.0 (CC0)"
  });
  var DUNGEON_PROPS = {
    propChest: P("Dungeon chest", "kaykit-chest.glb", [2, 2], 0.65, 728, 60),
    propBarrel: P("Dungeon barrel", "kaykit-barrel_small.glb", [1, 1], 0.51, 207, 15),
    propCrate: P("Dungeon crate", "kaykit-box_large.glb", [2, 2], 0.75, 188, 20),
    propTrunk: P("Dungeon trunk", "kaykit-trunk_medium_B.glb", [1, 1], 0.36, 148, 25),
    propTableLong: P("Long table", "kaykit-table_long.glb", [2, 4], 0.5, 280, 50, 1, "eat"),
    propChair: P("Dungeon chair", "kaykit-chair.glb", [1, 1], 0.61, 294, 20, 1, "sit"),
    propShelf: P("Dungeon shelf", "kaykit-shelf_large.glb", [2, 1], 0.23, 76, 30),
    propBed: P("Dungeon bed", "kaykit-bed_decorated.glb", [3, 4], 0.85, 1410, 90, 3, "sleep"),
    propKeg: P("Dungeon keg", "kaykit-keg.glb", [2, 2], 1.03, 807, 35),
    propCoinStack: P("Coin stack", "kaykit-coin_stack_large.glb", [2, 2], 0.58, 1776, 200),
    propStool: P("Dungeon stool", "kaykit-stool.glb", [1, 1], 0.25, 172, 10, 1, "sit"),
    propCandles: P("Triple candles", "kaykit-candle_triple.glb", [1, 1], 0.44, 198, 8, 1, "warm")
  };
  function withDungeonProps(decor, on = true) {
    return on ? { ...decor, ...DUNGEON_PROPS } : decor;
  }
  var PROP_TRIS = Object.values(DUNGEON_PROPS).reduce((n, d) => n + d.tris, 0);

  // core/cave.js
  var P2 = (name, file, fp, h, tris, price) => ({
    name,
    rule: "floor",
    fp,
    h,
    price,
    group: "cave",
    model: `assets/props/cave/${file}`,
    scale: 1,
    tris,
    pack: "Procedural (tools/gen-cave-assets.mjs)"
  });
  var CAVE_PROPS = {
    // h is the collision/occupancy height (0.5 m layers), a little under the 5.77 m mesh top so
    // ferns can sit in the foliage line along the rim.
    caveFacade: P2("Cave facade", "cave-facade.glb", [19, 5], 5, 1088, 300),
    caveTunnel: P2("Cave tunnel", "cave-tunnel.glb", [9, 14], 4.6, 187, 200),
    caveVines: P2("Vine curtain", "vine-curtain.glb", [17, 1], 5.5, 382, 60),
    fernCluster: P2("Fern cluster", "fern-cluster.glb", [4, 4], 0.95, 110, 20),
    mossBoulder: P2("Moss boulder", "moss-boulder.glb", [3, 2], 0.85, 80, 30)
  };
  function withCaveProps(decor, on = true) {
    return on ? { ...decor, ...CAVE_PROPS } : decor;
  }
  var CAVE_TRIS = Object.values(CAVE_PROPS).reduce((n, d) => n + d.tris, 0);

  // core/ruin.js
  var P3 = (name, file, fp, h, tris, price, extra = {}) => ({
    name,
    rule: "floor",
    fp,
    h,
    price,
    group: "ruin",
    model: `assets/props/ruin/${file}`,
    scale: 1,
    tris,
    pack: "Procedural (tools/gen-ruin-assets.mjs)",
    ...extra
  });
  var RUIN_PROPS = {
    ruinFloorGrid: P3("Limestone floor", "ruin-floor-grid.glb", [4, 4], 0.11, 42, 25, { flat: true }),
    ruinFloorFlag: P3("Flagstone floor", "ruin-floor-flag.glb", [4, 4], 0.11, 28, 25, { flat: true }),
    ruinGrassTile: P3("Grass tile", "ruin-grass-tile.glb", [4, 4], 0.4, 96, 15, { flat: true }),
    ruinRubbleWall: P3("Rubble wall", "ruin-rubble-wall.glb", [6, 2], 1.33, 228, 70),
    ruinRockCluster: P3("Rock cluster", "ruin-rock-cluster.glb", [4, 3], 0.81, 168, 35),
    ruinColumn: P3("Temple column", "ruin-column.glb", [2, 2], 3.04, 114, 90),
    ruinColumnBroken: P3("Broken column", "ruin-column-broken.glb", [4, 2], 1.24, 99, 50),
    ruinPedestal: P3("Pedestal", "ruin-pedestal.glb", [2, 2], 0.96, 36, 40),
    ruinDais: P3("Circular dais", "ruin-dais.glb", [8, 8], 0.44, 222, 160, { flat: true }),
    ruinArch: P3("Ruined arch", "ruin-arch.glb", [8, 2], 3.37, 224, 180),
    ruinStairs: P3("Ruined stairs", "ruin-stairs.glb", [6, 5], 1.5, 132, 110),
    ruinMushroom: P3("Giant mushroom", "ruin-mushroom.glb", [4, 4], 1.95, 279, 45),
    ruinTealPool: P3("Teal pool", "ruin-teal-pool.glb", [6, 6], 0.2, 215, 80, { flat: true }),
    ruinGoldenStatue: P3(
      "Golden statue",
      "ruin-golden-statue.glb",
      [2, 2],
      1.87,
      549,
      500,
      { scale: 1.4, pack: "Kenney Mini Arena (CC0), recoloured" }
    )
  };
  function withRuinProps(decor, on = true) {
    return on ? { ...decor, ...RUIN_PROPS } : decor;
  }
  var RUIN_TRIS = Object.values(RUIN_PROPS).reduce((n, d) => n + d.tris, 0);

  // core/floor2.js
  var P4 = (name, file, fp, h, tris, price, extra = {}) => ({
    name,
    rule: "floor",
    fp,
    h,
    price,
    group: "floor2",
    model: `assets/props/floor2/${file}`,
    scale: 1,
    tris,
    pack: "Procedural (tools/gen-floor2-assets.mjs)",
    ...extra
  });
  var FLOOR2_PROPS = {
    floor2Artifact: P4("Battery artifact", "floor2-artifact.glb", [2, 2], 0.58, 252, 500, { glow: "#25cdb4" }),
    floor2Golem: P4("Temple guardian", "floor2-golem.glb", [7, 3], 3.29, 1128, 900, { glow: "#19b8a6" }),
    floor2GoldSmall: P4("Gold pile", "floor2-gold-small.glb", [4, 4], 0.58, 204, 300),
    floor2GoldLarge: P4("Mountain of gold", "floor2-gold-large.glb", [8, 8], 1.37, 346, 1200),
    floor2SpikePit: P4("Spike pit", "floor2-spike-pit.glb", [4, 4], 0.76, 156, 120),
    floor2DartWall: P4("Poison dart wall", "floor2-dart-wall.glb", [4, 3], 1.99, 366, 160),
    floor2PressurePlate: P4("Pressure plate", "floor2-pressure-plate.glb", [2, 2], 0.22, 156, 60, { flat: true }),
    floor2Boulder: P4("Rolling boulder", "floor2-boulder.glb", [3, 3], 1.55, 64, 90),
    floor2Groove: P4("Boulder groove", "floor2-groove.glb", [4, 8], 0.17, 120, 40, { flat: true }),
    floor2TorchLit: P4("Torch (lit)", "floor2-torch-lit.glb", [1, 1], 1.32, 115, 15, { glow: "#ffb35c" }),
    floor2TorchUnlit: P4("Torch (unlit)", "floor2-torch-unlit.glb", [1, 1], 0.92, 85, 10),
    floor2RopeCoil: P4("Rope coil", "floor2-rope-coil.glb", [3, 2], 0.32, 174, 25),
    floor2Grapple: P4("Grapple + rope", "floor2-grapple.glb", [3, 2], 0.79, 297, 45),
    floor2DarkFloor: P4("Dark temple floor", "floor2-dark-floor.glb", [8, 8], 0.1, 54, 30, { flat: true }),
    floor2DarkWall: P4("Dark rubble wall", "floor2-dark-wall.glb", [6, 2], 1.9, 264, 80),
    floor2SunShaft: P4("Sun-crack shaft", "floor2-sun-shaft.glb", [7, 6], 6, 56, 0, { flat: true }),
    floor2Bandit: P4("Bandit boss", "floor2-bandit.glb", [3, 2], 2.46, 466, 0),
    floor2Scythe: P4("Scythe trap", "floor2-scythe.glb", [4, 3], 2.85, 110, 140),
    floor2CornerScythe: P4("Corner scythe", "floor2-corner-scythe.glb", [4, 4], 1.1, 107, 130),
    floor2FallingBlock: P4("Falling block", "floor2-falling-block.glb", [4, 4], 3.51, 132, 150),
    floor2FootSpike: P4("Foot spike", "floor2-foot-spike.glb", [2, 3], 1.25, 171, 70),
    floor2AcidBucket: P4("Acid bucket", "floor2-acid-bucket.glb", [2, 4], 2.32, 162, 110, { glow: "#7ed957" }),
    floor2FallingPit: P4("Falling pit", "floor2-falling-pit.glb", [4, 5], 0.99, 108, 100, { flat: true }),
    floor2SteelTooth: P4("Steel tooth trap", "floor2-steel-tooth.glb", [4, 3], 0.48, 268, 90)
  };
  function withFloor2Props(decor, on = true) {
    return on ? { ...decor, ...FLOOR2_PROPS } : decor;
  }
  var FLOOR2_TRIS = Object.values(FLOOR2_PROPS).reduce((n, d) => n + d.tris, 0);

  // core/monsters.js
  var P5 = (name, file, fp, h, tris, scale2, native, clips) => ({
    name,
    rule: "floor",
    fp,
    h,
    price: 0,
    group: "monsters",
    model: `assets/props/monsters/${file}`,
    scale: scale2,
    tris,
    native,
    clips,
    pack: "Quaternius (CC0 1.0)"
  });
  var S = (name, file, fp, h, tris, native, desc) => ({
    name,
    rule: "floor",
    fp,
    h,
    price: 0,
    group: "monsters",
    model: `assets/props/monsters/${file}`,
    scale: 1,
    tris,
    native,
    clips: [],
    desc,
    glow: "#19b8a6",
    pack: "Procedural (tools/gen-sentinel-assets.mjs)"
  });
  var MONSTER_PROPS = {
    monsterSentinel: S(
      "Lesser sentinel",
      "monster-sentinel.glb",
      [3, 2],
      1.71,
      708,
      "1.46 x 1.71 x 0.59 m",
      "Waking stone temple statue, slow heavy melee. Dormant pose: place on a ruin pedestal and it reads as decor statue before waking."
    ),
    monsterSentinelBrute: S(
      "Sentinel brute",
      "monster-sentinel-brute.glb",
      [5, 2],
      2.25,
      828,
      "2.09 x 2.25 x 0.82 m",
      "Cracked, moss-heavy brute sentinel with bigger core. Dormant pose: place on a ruin pedestal and it reads as decor statue before waking."
    ),
    monsterSporecap: P5(
      "Sporecap husk",
      "monster-mushnub.glb",
      [3, 3],
      1.34,
      1248,
      0.4,
      "2.75 x 3.35 x 2.75 m",
      ["Bite_Front", "Dance", "Death", "HitRecieve", "Idle", "Jump", "No", "Walk", "Yes"]
    ),
    monsterSporecapEvolved: P5(
      "Sporecap evolved",
      "monster-mushnub-evolved.glb",
      [3, 3],
      1.79,
      3072,
      0.4,
      "3.41 x 4.47 x 3.52 m",
      ["Bite_Front", "Dance", "Death", "HitRecieve", "Idle", "Jump", "No", "Walk", "Yes"]
    ),
    monsterScreecher: P5(
      "Screecher bat",
      "monster-bat.glb",
      [3, 3],
      1.36,
      1046,
      0.3,
      "4.72 x 4.70 x 2.39 m (wings folded down in bind pose)",
      ["Bat_Attack", "Bat_Attack2", "Bat_Death", "Bat_Flying", "Bat_Hit"]
    )
  };
  function withMonsterProps(decor, on = true) {
    return on ? { ...decor, ...MONSTER_PROPS } : decor;
  }
  var MONSTER_TRIS = Object.values(MONSTER_PROPS).reduce((n, d) => n + d.tris, 0);

  // core/tavern.js
  var P6 = (name, file, fp, h, tris, price, extra = {}) => ({
    name,
    rule: "floor",
    fp,
    h,
    price,
    group: "tavern",
    model: `assets/props/tavern/${file}`,
    scale: 1,
    tris,
    pack: "Procedural (tools/gen-tavern-assets.mjs)",
    ...extra
  });
  var TAVERN_PROPS = {
    tavernRoundTable: P6("Round table", "tavern-round-table.glb", [3, 3], 0.92, 216, 40),
    tavernLongTable: P6("Long table", "tavern-long-table.glb", [5, 2], 0.93, 282, 55),
    tavernBench: P6("Bench", "tavern-bench.glb", [4, 1], 0.51, 48, 25),
    tavernStool: P6("Stool", "tavern-stool.glb", [1, 1], 0.53, 72, 12),
    tavernBarCounter: P6("Curved bar counter", "tavern-bar-counter.glb", [9, 4], 1.42, 297, 220),
    tavernBarrelShelf: P6("Barrel shelf", "tavern-barrel-shelf.glb", [6, 2], 2.21, 678, 180),
    tavernBarrel: P6("Barrel", "tavern-barrel.glb", [2, 2], 0.87, 150, 30),
    tavernBarrelStack: P6("Barrel stack", "tavern-barrel-stack.glb", [4, 3], 1.67, 600, 90),
    tavernCauldron: P6("Cauldron", "tavern-cauldron.glb", [3, 3], 1.53, 333, 140, { glow: "#ffb35c" }),
    tavernFireplace: P6("Fireplace", "tavern-fireplace.glb", [5, 3], 2.79, 285, 260, { glow: "#ff9d3c" }),
    tavernDragonHead: P6("Dragon-head fireplace", "tavern-dragon-head.glb", [6, 5], 3.43, 498, 600, { glow: "#ffb35c" }),
    tavernRailing: P6("Balcony railing", "tavern-railing.glb", [6, 1], 1.26, 204, 70),
    tavernStairs: P6("Tavern stairs", "tavern-stairs.glb", [4, 6], 2.68, 204, 160),
    tavernNoticeBoard: P6("Notice board", "tavern-notice-board.glb", [4, 1], 2.09, 144, 45),
    tavernLantern: P6("Lantern post", "tavern-lantern.glb", [2, 2], 2.24, 96, 35, { glow: "#ffc978" }),
    tavernTabletopSet: P6("Mugs + plates", "tavern-tabletop-set.glb", [2, 2], 0.35, 171, 10, { flat: true }),
    tavernPlankFloor: P6("Wood plank floor", "tavern-plank-floor.glb", [8, 8], 0.1, 96, 30, { flat: true }),
    tavernStoneFloor: P6("Stone tile floor", "tavern-stone-floor.glb", [8, 8], 0.1, 192, 35, { flat: true })
  };
  function withTavernProps(decor, on = true) {
    return on ? { ...decor, ...TAVERN_PROPS } : decor;
  }
  var TAVERN_TRIS = Object.values(TAVERN_PROPS).reduce((n, d) => n + d.tris, 0);

  // core/PawnBuilder.js
  var WORK = { wood: 0.35, core: 0.45, stone: 0.6, brick: 0.5, plaster: 0.3, thatch: 0.2, marble: 0.75, iron: 0.8 };
  var PawnBuilder = class {
    constructor(world, o = {}) {
      this.world = world;
      this.pos = { x: 0, y: 0, z: 0, ...o.start };
      this.yaw = 0;
      this.speed = o.speed ?? 2.4;
      this.reach = o.reach ?? 1.6;
      this.timeScale = o.timeScale ?? 1;
      this.jobs = [];
      this.nextJob = 1;
      this.state = "idle";
      this.progress = 0;
      this.phase = 0;
      this.stats = { built: 0, skipped: 0 };
    }
    get busy() {
      return this.jobs.length > 0;
    }
    /** Queue cells / edge walls. Validated now as a whole; built later one by one in support order. */
    enqueueCells(items, m, label = "Build") {
      const chk = this.world.checkPlace(items, m);
      if (!chk.valid) return chk;
      const byY = /* @__PURE__ */ new Map();
      for (const k of chk.order) {
        const it = unKey(k), c = this.world.centre(k);
        (byY.get(it[1]) || byY.set(it[1], []).get(it[1])).push({ type: "cell", key: k, item: it, c, tries: 0 });
      }
      const todo = [];
      let at = [this.pos.x, this.pos.z];
      for (const y of [...byY.keys()].sort((a, b) => a - b)) {
        const left = byY.get(y);
        while (left.length) {
          let bi = 0, bd = Infinity;
          for (let i = 0; i < left.length; i++) {
            const d = (left[i].c[0] - at[0]) ** 2 + (left[i].c[2] - at[1]) ** 2;
            if (d < bd) {
              bd = d;
              bi = i;
            }
          }
          const n = left.splice(bi, 1)[0];
          todo.push(n);
          at = [n.c[0], n.c[2]];
        }
      }
      this.jobs.push({ id: this.nextJob++, label, m, todo, total: todo.length });
      return chk;
    }
    enqueuePiece(pv, label = "Piece") {
      if (!pv?.valid) return pv;
      this.jobs.push({ id: this.nextJob++, label, m: pv.m, todo: [{ type: "piece", pv }], total: 1 });
      return pv;
    }
    enqueueDecor(pv, label = "Decoration") {
      if (!pv?.valid) return pv;
      this.jobs.push({ id: this.nextJob++, label, todo: [{ type: "decor", pv }], total: 1 });
      return pv;
    }
    /** Queue surface wire (a validated world.wirePreview): laid cell by cell along the run. */
    enqueueWires(pv, label = "Wiring") {
      if (!pv?.valid) return pv;
      this.jobs.push({ id: this.nextJob++, label, todo: pv.add.map((w) => ({ type: "wire", wire: w })), total: pv.add.length });
      return pv;
    }
    /** Queue cable inside blocks / edge walls. */
    enqueueWired(items, label = "Wiring walls") {
      const todo = items.filter((it) => {
        const c = this.world.node(keyOf(it));
        return c && !c.e;
      }).map((it) => ({ type: "wired", item: it, key: keyOf(it) }));
      if (todo.length) this.jobs.push({ id: this.nextJob++, label, todo, total: todo.length });
      return { valid: todo.length > 0, count: todo.length };
    }
    /**
     * Queue a pre-planned build (e.g. a generated interior): items in build order, each
     * { type: 'cell', item, m } or { type: 'decor', pv }. One undo group for the whole thing.
     */
    enqueuePlan({ label = "Plan", items, group }) {
      const todo = items.map((t) => t.type === "cell" ? { ...t, key: keyOf(t.item), tries: 0 } : { ...t });
      this.jobs.push({ id: this.nextJob++, label, todo, total: todo.length, group, remap: /* @__PURE__ */ new Map() });
      return { valid: true, count: todo.length };
    }
    cancel() {
      this.jobs.length = 0;
      this.state = "idle";
      this.progress = 0;
    }
    /** Blueprint for renderers: queued cells/edges, pieces, decor, and the item being built. */
    plan() {
      const cells = [], pieces = [], decor = [], wires = [];
      for (const j of this.jobs) for (let i = 0; i < j.todo.length; i++) {
        const t = j.todo[i];
        if (j === this.jobs[0] && i === 0) continue;
        if (t.type === "cell") cells.push(t.item);
        else if (t.type === "piece") pieces.push(t.pv);
        else if (t.type === "wire") wires.push(t.wire);
        else if (t.type === "wired") cells.push(t.item);
        else decor.push(t.pv);
      }
      const cur = this.jobs[0]?.todo[0];
      return { cells, pieces, decor, wires, active: cur ? { ...cur, m: cur.m ?? this.jobs[0].m, progress: this.state === "build" ? this.progress : 0 } : null };
    }
    /** World point to build at. */
    _target(t) {
      if (t.type === "cell") {
        const [x, y, z] = this.world.centre(t.key);
        return { x, y, z };
      }
      if (t.type === "piece") {
        const c = t.pv.obb.c;
        return { x: c.x, y: c.y, z: c.z };
      }
      if (t.type === "wire") {
        const [x, y, z] = t.wire.c;
        return { x: (x + 0.5) * CELL, y: y * CELL, z: (z + 0.5) * CELL };
      }
      if (t.type === "wired") {
        const [x, y, z] = this.world.centre(t.key);
        return { x, y, z };
      }
      return { ...t.pv.pos };
    }
    _workTime(t, job) {
      if (t.type === "piece") return 2.4 * (WORK[job.m] ?? 0.4) / 0.35;
      if (t.type === "decor") return 1.4;
      if (t.type === "wire" || t.type === "wired") return 0.25;
      return WORK[t.m ?? job.m] ?? 0.4;
    }
    /** Standing height under the pawn: highest floor below head height, else terrain. */
    groundY(x, z, fromY) {
      const h = this.world.raycast({ x, y: fromY + 1.2, z }, { x: 0, y: -1, z: 0 }, 30);
      return h ? h.point.y : this.world.terrain.heightAt(x, z);
    }
    _commit(t, job) {
      const w = this.world, group = job.group ?? "job" + job.id, m = t.m ?? job.m;
      let ok = false;
      if (t.type === "cell") {
        const r = w.has(t.key) ? { valid: false } : w.place([t.item], m, void 0, { group });
        ok = r.valid;
        if (!ok && r.reason === "Not enough support" && t.tries++ < 3) {
          job.todo.push(t);
          return "retry";
        }
      } else if (t.type === "piece") ok = !!w.placePiece(t.pv, { group });
      else if (t.type === "wire") ok = !!w.placeWires({ valid: true, add: [t.wire] }, { group });
      else if (t.type === "wired") ok = !!w.setWired([t.item], true, { group })?.cells.size;
      else {
        let pv = t.pv;
        if (pv.parentScratch != null) pv = { ...pv, host: { decor: job.remap?.get(pv.parentScratch) } };
        const d = w.decorStillValid(pv) && w.placeDecor(pv, { group });
        if (d && pv.scratchId != null) job.remap?.set(pv.scratchId, d.id);
        ok = !!d;
      }
      this.stats[ok ? "built" : "skipped"]++;
      return ok;
    }
    update(dt) {
      dt *= this.timeScale;
      const job = this.jobs[0];
      if (!job) {
        this.state = "idle";
        this.progress = 0;
        return this;
      }
      const t = job.todo[0];
      if (!t) {
        this.jobs.shift();
        this.progress = 0;
        return this;
      }
      if (t.type === "cell" && this.world.has(t.key)) {
        job.todo.shift();
        return this;
      }
      const tgt = this._target(t), dx = tgt.x - this.pos.x, dz = tgt.z - this.pos.z, d = Math.hypot(dx, dz);
      this.yaw = Math.atan2(dx, dz);
      if (d > this.reach) {
        this.state = "walk";
        const step = Math.min(this.speed * dt, d - this.reach * 0.7);
        this.pos.x += dx / d * step;
        this.pos.z += dz / d * step;
        const gy = this.groundY(this.pos.x, this.pos.z, this.pos.y);
        this.pos.y += (gy - this.pos.y) * Math.min(1, dt * 10);
        this.phase += step * 3.2;
        return this;
      }
      this.state = "build";
      this.phase += dt * 9;
      this.progress += dt / this._workTime(t, job);
      if (this.progress >= 1) {
        this.progress = 0;
        job.todo.shift();
        this._commit(t, job);
        if (!job.todo.length) this.jobs.shift();
      }
      return this;
    }
  };

  // core/PlayerController.js
  var PlayerController = class {
    constructor(world, o = {}) {
      this.world = world;
      this.pos = { x: 0, y: 0, z: 0, ...o.pos };
      this.vel = { x: 0, y: 0, z: 0 };
      this.r = o.radius ?? 0.28;
      this.h = o.height ?? 1.75;
      this.eyeH = o.eye ?? 1.62;
      this.speed = o.speed ?? 4.2;
      this.jumpV = o.jump ?? 5.4;
      this.g = o.gravity ?? 18;
      this.step = o.step ?? 0.55;
      this.onGround = false;
    }
    get eye() {
      return { x: this.pos.x, y: this.pos.y + this.eyeH, z: this.pos.z };
    }
    _hit(x, y, z) {
      const r = this.r;
      return this.world.collidesBox({ x: x - r, y: y + 0.02, z: z - r }, { x: x + r, y: y + this.h, z: z + r });
    }
    _ground(x, z) {
      const T2 = this.world.terrain, r = this.r * 0.7;
      return Math.max(T2.heightAt(x, z), T2.heightAt(x + r, z), T2.heightAt(x - r, z), T2.heightAt(x, z + r), T2.heightAt(x, z - r));
    }
    /** Push up out of anything we spawned inside. */
    unstick() {
      for (let i = 0; i < 60 && this._hit(this.pos.x, this.pos.y, this.pos.z); i++) this.pos.y += 0.25;
      this.pos.y = Math.max(this.pos.y, this._ground(this.pos.x, this.pos.z));
    }
    /** input: { forward, right ∈ [-1,1], jump, yaw } — yaw is the camera heading (three.js rotation.y). */
    update(dt, input) {
      dt = Math.min(dt, 0.05);
      const p = this.pos, fx = -Math.sin(input.yaw), fz = -Math.cos(input.yaw), rx = Math.cos(input.yaw), rz = -Math.sin(input.yaw);
      let mx = fx * (input.forward || 0) + rx * (input.right || 0), mz = fz * (input.forward || 0) + rz * (input.right || 0);
      const m = Math.hypot(mx, mz);
      if (m > 1) {
        mx /= m;
        mz /= m;
      }
      const sp = this.speed * (input.sprint ? 1.6 : 1);
      for (const [ax, d] of [["x", mx * sp * dt], ["z", mz * sp * dt]]) {
        if (!d) continue;
        const nx = ax === "x" ? p.x + d : p.x, nz = ax === "z" ? p.z + d : p.z;
        if (!this._hit(nx, p.y, nz)) {
          p.x = nx;
          p.z = nz;
          continue;
        }
        if (this.onGround && !this._hit(nx, p.y + this.step, nz)) {
          p.x = nx;
          p.z = nz;
          p.y += this.step;
        }
      }
      if (input.jump && this.onGround) this.vel.y = this.jumpV;
      this.vel.y -= this.g * dt;
      const ny = p.y + this.vel.y * dt;
      this.onGround = false;
      if (this._hit(p.x, ny, p.z)) {
        let lo = Math.min(p.y, ny), hi = Math.max(p.y, ny);
        if (this.vel.y < 0) {
          for (let i = 0; i < 10; i++) {
            const mid = (lo + hi) / 2;
            if (this._hit(p.x, mid, p.z)) lo = mid;
            else hi = mid;
          }
          p.y = hi;
          this.onGround = true;
        } else {
          for (let i = 0; i < 10; i++) {
            const mid = (lo + hi) / 2;
            if (this._hit(p.x, mid, p.z)) hi = mid;
            else lo = mid;
          }
          p.y = lo;
        }
        this.vel.y = 0;
      } else p.y = ny;
      const gy = this._ground(p.x, p.z);
      if (p.y <= gy) {
        p.y = gy;
        this.vel.y = Math.max(0, this.vel.y);
        this.onGround = true;
      }
      return this;
    }
  };

  // adapters/three/deviceMeshes.js
  function buildDevice(type, { T: T2, g, def, W, D, M, box, cyl, override }) {
    const steel = "#6b7178", dark = "#2c3036", panel = "#d9d4c7", copper = "#b87333";
    const led = (x, y, z, r = 0.02) => {
      const m = new T2.Mesh(new T2.SphereGeometry(r, 8, 6), override || new T2.MeshStandardMaterial({ color: "#333", emissive: new T2.Color("#000"), roughness: 0.4 }));
      m.position.set(x, y, z);
      m.userData.part = "led";
      g.add(m);
      return m;
    };
    const tag = (m, part) => {
      m.userData.part = part;
      return m;
    };
    switch (type) {
      case "generator": {
        box(W - 0.06, 0.08, D - 0.06, 0, 0.04, 0, dark);
        box(W - 0.2, 0.62, D - 0.3, 0, 0.39, 0, "#5d6b3c");
        box(W - 0.24, 0.06, D - 0.34, 0, 0.73, 0, "#4d5a31");
        cyl(0.05, 0.05, 0.42, W / 2 - 0.25, 0.95, -D / 2 + 0.28, dark);
        const hub = new T2.Group();
        hub.position.set(-W / 2 + 0.09, 0.4, 0);
        hub.userData.part = "spin";
        hub.userData.axis = "x";
        g.add(hub);
        for (let i = 0; i < 4; i++) {
          const b = new T2.Mesh(new T2.BoxGeometry(0.03, 0.34, 0.06), M(steel));
          b.rotation.x = i * Math.PI / 4;
          hub.add(b);
        }
        box(0.02, 0.4, 0.4, -W / 2 + 0.07, 0.4, 0, dark);
        led(W / 2 - 0.09, 0.6, D / 2 - 0.16);
        break;
      }
      case "solar": {
        for (const x of [-0.35, 0.35]) {
          box(0.05, 0.2, 0.05, x, 0.1, 0.3, steel);
          box(0.05, 0.42, 0.05, x, 0.21, -0.3, steel);
        }
        const p = new T2.Group();
        p.position.set(0, 0.32, 0);
        p.rotation.x = -0.32;
        g.add(p);
        const add2 = (w, h, d, x, y, z, col) => {
          const m = new T2.Mesh(new T2.BoxGeometry(w, h, d), M(col));
          m.position.set(x, y, z);
          m.castShadow = true;
          p.add(m);
        };
        add2(W - 0.06, 0.04, D - 0.1, 0, 0, 0, "#c8ccd2");
        for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) add2((W - 0.16) / 3 - 0.02, 0.045, (D - 0.2) / 4 - 0.02, (i - 1) * (W - 0.16) / 3, 2e-3, (j - 1.5) * (D - 0.2) / 4, "#1c2f5c");
        break;
      }
      case "battery": {
        box(W - 0.08, 0.84, D - 0.12, 0, 0.42, 0, "#2f3a44");
        box(W - 0.06, 0.05, D - 0.1, 0, 0.86, 0, dark);
        for (const x of [-0.1, 0.1]) cyl(0.025, 0.025, 0.06, x, 0.91, 0, x < 0 ? "#c43b3b" : dark);
        box(0.08, 0.62, 0.02, 0, 0.42, D / 2 - 0.055, "#11161b");
        const gauge = box(0.06, 0.6, 0.02, 0, 0.42, D / 2 - 0.045, "#4cd964", "#4cd964");
        tag(gauge, "gauge");
        led(0.13, 0.78, D / 2 - 0.05);
        break;
      }
      case "mains": {
        box(0.32, 0.4, 0.1, 0, 0, 0.05, "#7d838a");
        box(0.2, 0.12, 0.02, 0, 0.08, 0.11, "#e9e6dc");
        cyl(0.03, 0.03, 0.3, 0, -0.32, 0.04, dark);
        led(0.1, -0.12, 0.105);
        break;
      }
      case "switch": {
        box(0.09, 0.13, 0.015, 0, 0, 8e-3, panel);
        const lv = box(0.022, 0.05, 0.03, 0, 0, 0.025, "#f4f1e8");
        tag(lv, "lever");
        break;
      }
      case "button": {
        box(0.1, 0.12, 0.02, 0, 0, 0.01, "#e2c541");
        const b = cyl(0.03, 0.03, 0.03, 0, 0, 0.03, "#c43b3b");
        b.rotation.x = Math.PI / 2;
        tag(b, "button");
        break;
      }
      case "breaker": {
        box(0.26, 0.36, 0.08, 0, 0, 0.04, "#8a9096");
        box(0.2, 0.22, 0.01, 0, 0.02, 0.085, dark);
        const lv = box(0.04, 0.09, 0.04, 0, 0.02, 0.1, "#1d1f22");
        tag(lv, "lever");
        led(0.08, -0.13, 0.085);
        break;
      }
      case "junction": {
        box(0.14, 0.14, 0.06, 0, 0, 0.03, "#8a9096");
        box(0.1, 0.02, 0.065, 0, 0.04, 0.03, dark);
        break;
      }
      case "lamp": {
        cyl(8e-3, 8e-3, 0.22, 0, -0.11, 0, dark, null, 4);
        const shade = new T2.Mesh(new T2.ConeGeometry(0.17, 0.14, 14, 1, true), M("#2d3a33"));
        shade.position.y = -0.27;
        shade.material.side = T2.DoubleSide;
        g.add(shade);
        const bulb = new T2.Mesh(new T2.SphereGeometry(0.06, 10, 8), M("#fff6dd", def.glow));
        bulb.position.y = -0.34;
        g.add(bulb);
        break;
      }
      case "walllamp": {
        box(0.08, 0.12, 0.03, 0, 0, 0.015, "#3a3f45");
        box(0.02, 0.02, 0.12, 0, 0, 0.08, "#3a3f45");
        const bulb = new T2.Mesh(new T2.SphereGeometry(0.055, 10, 8), M("#fff6dd", def.glow));
        bulb.position.set(0, 0.02, 0.16);
        g.add(bulb);
        const cap = new T2.Mesh(new T2.CylinderGeometry(0.04, 0.08, 0.06, 12, 1, true), M(copper));
        cap.position.set(0, 0.08, 0.16);
        cap.material.side = T2.DoubleSide;
        g.add(cap);
        break;
      }
      case "floodlight": {
        box(0.3, 0.05, 0.3, 0, 0.025, 0, dark);
        cyl(0.03, 0.03, 1.05, 0, 0.55, 0, steel);
        box(0.32, 0.2, 0.14, 0, 1.15, 0.04, "#3a3f45");
        box(0.28, 0.16, 0.02, 0, 1.15, 0.115, "#f4f8ff", def.glow);
        break;
      }
      case "shutter": {
        const H2 = def.h;
        for (const x of [-1, 1]) box(0.08, H2, 0.14, x * (W / 2 - 0.04), H2 / 2, 0, "#5a6068");
        box(W, 0.18, 0.2, 0, H2 - 0.09, 0, "#4a5058");
        const p = new T2.Group();
        p.userData.part = "panel";
        p.userData.h = H2 - 0.2;
        g.add(p);
        const slat = M("#8d949b");
        for (let i = 0; i < 9; i++) {
          const m = new T2.Mesh(new T2.BoxGeometry(W - 0.16, (H2 - 0.2) / 9 - 0.015, 0.04), slat);
          m.position.y = (i + 0.5) * (H2 - 0.2) / 9;
          m.castShadow = m.receiveShadow = true;
          p.add(m);
        }
        led(W / 2 - 0.04, H2 - 0.3, 0.08);
        break;
      }
      case "chargepad": {
        box(W - 0.06, 0.1, D - 0.06, 0, 0.05, 0, "#2b3137");
        const ring = new T2.Mesh(new T2.TorusGeometry(Math.min(W, D) * 0.33, 0.03, 6, 32), M("#3de0ff", def.glow));
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.11;
        g.add(ring);
        box(0.5, 0.012, 0.08, 0, 0.106, 0, "#e2c541");
        box(0.08, 0.012, 0.5, 0, 0.106, 0, "#e2c541");
        led(W / 2 - 0.12, 0.12, D / 2 - 0.12);
        break;
      }
      case "terminal": {
        box(0.36, 0.08, 0.3, 0, 0.04, 0, dark);
        box(0.18, 0.75, 0.16, 0, 0.45, -0.03, "#3a3f45");
        const head = new T2.Group();
        head.position.set(0, 0.95, 0);
        head.rotation.x = -0.45;
        g.add(head);
        const hb = new T2.Mesh(new T2.BoxGeometry(0.4, 0.3, 0.06), M("#2c3036"));
        head.add(hb);
        const sc = new T2.Mesh(new T2.BoxGeometry(0.34, 0.24, 0.01), M("#0d2630", def.glow));
        sc.position.z = 0.032;
        head.add(sc);
        break;
      }
      default:
        box(W, def.h || 0.5, D, 0, (def.h || 0.5) / 2, 0, "#888");
    }
  }

  // core/lod.js
  var lodFar = (dist2, lodDist) => lodDist > 0 && dist2 > lodDist;

  // core/InteriorGen.js
  function rng(seed) {
    let a = seed >>> 0 || 1;
    return () => {
      a = a + 1831565813 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  var THEMES = {
    tenement: { name: "Burgh tenement", floor: "stone", upper: "wood", wall: "plaster", inner: ["plaster", "wood"], trim: "core", roof: "thatch", rooms: { hall: 3, bedroom: 3, kitchen: 2, storage: 1, study: 1 }, enemies: 0.4, lamp: "lantern" },
    outpost: { name: "Falconer outpost", floor: "stone", upper: "core", wall: "stone", inner: ["stone", "core"], trim: "core", roof: "core", rooms: { barracks: 3, armoury: 2, workshop: 2, office: 1, storage: 1 }, enemies: 0.8, lamp: "lantern" },
    nest: { name: "Iron Host nest", floor: "iron", upper: "iron", wall: "iron", inner: ["iron", "iron"], trim: "stone", roof: "iron", rooms: { lair: 3, workshop: 2, storage: 2 }, enemies: 2, lamp: "torch" }
  };
  var ROOM_RULES = {
    hall: [["hearth", "wall", 0.6], ["table", "center", 1], ["chair", "near:table", 2.5], ["candle", "on:table", 1], ["mug", "on:table", 1.5], ["rug", "center", 0.5], ["banner", "mount", 0.8], ["torch", "mount", 2], ["chandelier", "ceiling", 0.6], ["barrel", "wall", 0.7]],
    bedroom: [["bed", "wall", 1], ["chest", "wall", 0.9], ["candle", "on:chest", 0.7], ["painting", "mount", 0.7], ["lantern", "ceiling", 1], ["rug", "center", 0.4], ["fern", "wall", 0.4]],
    kitchen: [["hearth", "wall", 1], ["workbench", "wall", 1], ["barrel", "wall", 2], ["pot", "on:workbench", 1], ["mug", "on:workbench", 1], ["wallshelf", "mount", 1], ["lantern", "ceiling", 1]],
    storage: [["barrel", "wall", 3.5], ["chest", "wall", 2], ["torch", "mount", 1]],
    study: [["bookshelf", "wall", 2], ["table", "center", 1], ["chair", "near:table", 1], ["books", "on:table", 1], ["candle", "on:table", 1], ["wallshelf", "mount", 1], ["lantern", "ceiling", 1]],
    barracks: [["bed", "wall", 3], ["chest", "wall", 2], ["torch", "mount", 2], ["lantern", "ceiling", 1]],
    armoury: [["workbench", "wall", 1.5], ["barrel", "wall", 2], ["chest", "wall", 2], ["banner", "mount", 1], ["torch", "mount", 2]],
    workshop: [["workbench", "wall", 2], ["barrel", "wall", 1], ["chest", "wall", 1], ["books", "on:workbench", 1], ["torch", "mount", 2]],
    office: [["table", "center", 1], ["chair", "near:table", 1], ["bookshelf", "wall", 1], ["books", "on:table", 1], ["painting", "mount", 1], ["lantern", "ceiling", 1]],
    lair: [["barrel", "wall", 3], ["chest", "wall", 1.2], ["torch", "mount", 3]]
  };
  var H = 6;
  var MIN_ROOM = 5;
  var COVER = /* @__PURE__ */ new Set(["table", "barrel", "bookshelf", "chest", "workbench", "hearth", "bed"]);
  function pickWeighted(r, weights) {
    const e = Object.entries(weights), tot = e.reduce((s, [, w]) => s + w, 0);
    let x = r() * tot;
    for (const [k, w] of e) {
      if ((x -= w) <= 0) return k;
    }
    return e[0][0];
  }
  function bsp(rect, r, rooms, splits) {
    const w = rect.x1 - rect.x0 + 1, d = rect.z1 - rect.z0 + 1;
    const canX = w >= 2 * MIN_ROOM, canZ = d >= 2 * MIN_ROOM;
    if (!canX && !canZ || w * d <= 48 && r() < 0.55) {
      rooms.push(rect);
      return;
    }
    const alongX = canX && (!canZ || w > d || w === d && r() < 0.5);
    if (alongX) {
      const c = rect.x0 + MIN_ROOM + Math.floor(r() * (w - 2 * MIN_ROOM + 1));
      splits.push({ axis: 1, at: c, lo: rect.z0, hi: rect.z1 });
      bsp({ ...rect, x1: c - 1 }, r, rooms, splits);
      bsp({ ...rect, x0: c }, r, rooms, splits);
    } else {
      const c = rect.z0 + MIN_ROOM + Math.floor(r() * (d - 2 * MIN_ROOM + 1));
      splits.push({ axis: 0, at: c, lo: rect.x0, hi: rect.x1 });
      bsp({ ...rect, z1: c - 1 }, r, rooms, splits);
      bsp({ ...rect, z0: c }, r, rooms, splits);
    }
  }
  function shared(a, b) {
    if (a.x1 + 1 === b.x0 || b.x1 + 1 === a.x0) {
      const lo = Math.max(a.z0, b.z0), hi = Math.min(a.z1, b.z1);
      return hi - lo >= 1 ? { axis: 1, at: Math.max(a.x0, b.x0), lo, hi } : null;
    }
    if (a.z1 + 1 === b.z0 || b.z1 + 1 === a.z0) {
      const lo = Math.max(a.x0, b.x0), hi = Math.min(a.x1, b.x1);
      return hi - lo >= 1 ? { axis: 0, at: Math.max(a.z0, b.z0), lo, hi } : null;
    }
    return null;
  }
  function navGrid(world, b, floorY) {
    const w = b.x1 - b.x0 + 1, d = b.z1 - b.z0 + 1, grid2 = new Uint8Array(w * d), y = floorY + 1;
    for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) {
      const x = b.x0 + i, z = b.z0 + j;
      grid2[j * w + i] = world.cells.has(K(x, floorY, z)) && !world.cells.has(K(x, y, z)) && !world.occ.has(K(x, y, z)) && !world.occ.has(K(x, y + 1, z)) ? 1 : 0;
    }
    const open = (x, z, nx, nz) => {
      for (const yy of [y, y + 1, y + 2]) {
        if (nx !== x && world.walls.has(EK(Math.max(x, nx), yy, z, 1))) return false;
        if (nz !== z && world.walls.has(EK(x, yy, Math.max(z, nz), 0))) return false;
      }
      return true;
    };
    return { x0: b.x0, z0: b.z0, w, d, y: floorY, grid: grid2, open };
  }
  function navFlood(nav, sx, sz) {
    const { w, d, x0, z0, grid: grid2, open } = nav, dist2 = new Float32Array(w * d).fill(Infinity);
    const si = sz - z0, sj = sx - x0;
    if (sj < 0 || si < 0 || sj >= w || si >= d) return dist2;
    const q = [[sx, sz]];
    dist2[(sz - z0) * w + (sx - x0)] = 0;
    while (q.length) {
      const [x, z] = q.shift(), dd = dist2[(z - z0) * w + (x - x0)];
      for (const [nx, nz] of [[x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1]]) {
        const i = nx - x0, j = nz - z0;
        if (i < 0 || j < 0 || i >= w || j >= d) continue;
        const id = j * w + i;
        if (!grid2[id] || dist2[id] !== Infinity || !open(x, z, nx, nz)) continue;
        dist2[id] = dd + 1;
        q.push([nx, nz]);
      }
    }
    return dist2;
  }
  function planInterior(o) {
    const theme = THEMES[o.theme] || THEMES.tenement, floors = Math.max(1, Math.min(2, o.floors || 1));
    for (let attempt = 0; attempt < 8; attempt++) {
      const plan = _try({ ...o, seed: (o.seed >>> 0) + attempt * 7919 }, theme, floors);
      if (plan) return { ...plan, seed: o.seed >>> 0, attempt };
    }
    return null;
  }
  function _try(o, theme, floors) {
    const r = rng(o.seed), ground = o.ground ?? 0;
    const [W, D] = o.size || [16, 12];
    const x0 = Math.round(o.site.x / CELL), z0 = Math.round(o.site.z / CELL), x1 = x0 + W - 1, z1 = z0 + D - 1;
    const base = Math.floor((ground + 0.01) / CELL);
    const world = new BuildWorld({ terrain: { heightAt: () => ground, version: 0, serialize: () => null, load: () => false } });
    const levelY = (f) => base + f * (H + 1);
    const roofY = levelY(floors);
    const fp = { x0, z0, x1, z1 };
    const game = { rooms: [], doors: [], spawns: [], loot: [], cover: [], objective: null, entrance: null, nav: [] };
    const mats = theme;
    for (let f = 0; f <= floors; f++) {
      const y = levelY(f), slab = [];
      for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) slab.push([x, y, z]);
      if (!world.place(slab, f === floors ? mats.roof : f === 0 ? mats.floor : mats.upper).valid) return null;
      if (f === floors) break;
      const outer = [];
      for (let k = f === 0 ? 1 : 0; k <= H; k++) {
        for (let x = x0; x <= x1; x++) outer.push([x, y + k, z0, 0], [x, y + k, z1 + 1, 0]);
        for (let z = z0; z <= z1; z++) outer.push([x0, y + k, z, 1], [x1 + 1, y + k, z, 1]);
      }
      if (!world.place(outer, mats.wall).valid) return null;
      const trim = outer.filter(([x, yy, z, a]) => yy === y + H && f === floors - 1 || a === 0 && (x === x0 || x === x1) || a === 1 && (z === z0 || z === z1));
      world.replace(trim, mats.trim);
    }
    const par = [];
    for (let x = x0; x <= x1; x++) par.push([x, roofY + 1, z0, 0], [x, roofY + 1, z1 + 1, 0]);
    for (let z = z0; z <= z1; z++) par.push([x0, roofY + 1, z, 1], [x1 + 1, roofY + 1, z, 1]);
    world.place(par, mats.trim);
    const storeys = [];
    for (let f = 0; f < floors; f++) {
      const y = levelY(f), rooms = [], splits = [];
      bsp(fp, r, rooms, splits);
      const walls = [];
      for (const s of splits) for (let k = 1; k <= H; k++) for (let t = s.lo; t <= s.hi; t++) walls.push(s.axis === 1 ? [s.at, y + k, t, 1] : [t, y + k, s.at, 0]);
      if (walls.length && !world.place(walls, mats.inner[Math.min(f, 1)]).valid) return null;
      const edges = [];
      for (let i = 0; i < rooms.length; i++) for (let j = i + 1; j < rooms.length; j++) {
        const s = shared(rooms[i], rooms[j]);
        if (s) edges.push({ i, j, s });
      }
      edges.sort(() => r() - 0.5);
      const parent = rooms.map((_, i) => i), find = (i) => parent[i] === i ? i : parent[i] = find(parent[i]);
      const doors = [];
      for (const e of edges) {
        const a = find(e.i), b = find(e.j);
        if (a !== b) {
          parent[a] = b;
          doors.push(e);
        } else if (r() < 0.25) doors.push(e);
      }
      const reserved = /* @__PURE__ */ new Set();
      for (const { s } of doors) {
        const c = s.lo + 1 + Math.floor(r() * (s.hi - s.lo));
        world.carve(world.edgeRun(s.axis === 1 ? [s.at, y + 1, c, 1] : [c, y + 1, s.at, 0], 2, 4));
        for (const t of [c - 1, c]) {
          if (s.axis === 1) reserved.add(K(s.at - 1, y + 1, t)).add(K(s.at, y + 1, t));
          else reserved.add(K(t, y + 1, s.at - 1)).add(K(t, y + 1, s.at));
        }
        game.doors.push({ level: f, x: (s.axis === 1 ? s.at : c) * CELL, z: (s.axis === 1 ? c : s.at) * CELL, axis: s.axis });
      }
      storeys.push({ f, y, rooms, reserved });
    }
    const s0 = storeys[0];
    const sides = ["n", "w", "e"].sort(() => r() - 0.5);
    let entrance = null;
    for (const side of sides) {
      const span = side === "n" ? [x0 + 1, x1] : [z0 + 1, z1];
      const c = span[0] + Math.floor(r() * (span[1] - span[0]));
      const edge = side === "n" ? [c, s0.y + 1, z0, 0] : [side === "w" ? x0 : x1 + 1, s0.y + 1, c, 1];
      world.carve(world.edgeRun(edge, 2, 4));
      const inside2 = side === "n" ? [c, z0] : [side === "w" ? x0 : x1, c];
      entrance = { side, cell: inside2, out: side === "n" ? [c, z0 - 1] : [side === "w" ? x0 - 1 : x1 + 1, c] };
      for (const t of [c - 1, c]) s0.reserved.add(side === "n" ? K(t, s0.y + 1, z0) : K(side === "w" ? x0 : x1, s0.y + 1, t));
      break;
    }
    game.entrance = { x: (entrance.cell[0] + 0.5) * CELL, y: (s0.y + 1) * CELL, z: (entrance.cell[1] + 0.5) * CELL, side: entrance.side };
    let landing = null;
    if (floors === 2) {
      const sx = x0, sz = z1 + 1, top = levelY(1), stair = [];
      for (let i = 0; i <= H + 2; i++) for (let k = base; k <= base + Math.min(i, H + 1); k++) for (const dz of [0, 1]) stair.push([sx + i, k, sz + dz]);
      if (!world.place(stair, mats.trim).valid) return null;
      const dc = sx + H + 2;
      world.carve(world.edgeRun([dc, top + 1, z1 + 1, 0], 2, 4));
      for (const t of [dc - 1, dc]) storeys[1].reserved.add(K(t, top + 1, z1));
      landing = [dc, z1];
    }
    for (const st of storeys) for (const room of st.rooms) {
      for (const side of ["n", "s", "w", "e"]) {
        const ext = side === "n" ? room.z0 === z0 : side === "s" ? room.z1 === z1 : side === "w" ? room.x0 === x0 : room.x1 === x1;
        if (!ext || r() < 0.25) continue;
        const lo = side === "n" || side === "s" ? room.x0 : room.z0, hi = side === "n" || side === "s" ? room.x1 : room.z1;
        if (hi - lo < 3) continue;
        const c = lo + 2 + Math.floor(r() * (hi - lo - 2));
        const e = side === "n" ? [c, st.y + 3, z0, 0] : side === "s" ? [c, st.y + 3, z1 + 1, 0] : side === "w" ? [x0, st.y + 3, c, 1] : [x1 + 1, st.y + 3, c, 1];
        const run = world.edgeRun(e, 2, 2);
        if (run.every((it) => world.has(keyOf(it)))) world.carve(run);
      }
    }
    const decorOrder = [];
    for (const st of storeys) {
      const types = Object.keys(theme.rooms);
      const byArea = [...st.rooms].sort((a, b) => (b.x1 - b.x0 + 1) * (b.z1 - b.z0 + 1) - (a.x1 - a.x0 + 1) * (a.z1 - a.z0 + 1));
      byArea.forEach((room, i) => {
        room.type = i === 0 && st.f === 0 && theme.rooms.hall ? "hall" : pickWeighted(r, theme.rooms);
        room.level = st.f;
        room.id = game.rooms.length;
        game.rooms.push({ id: room.id, type: room.type, level: st.f, x0: room.x0 * CELL, z0: room.z0 * CELL, x1: (room.x1 + 1) * CELL, z1: (room.z1 + 1) * CELL, y: (st.y + 1) * CELL });
        furnish(world, r, room, st, decorOrder, game);
        if (!(ROOM_RULES[room.type] || []).some(([t]) => t === theme.lamp || t === "lantern" || t === "torch" || t === "chandelier")) placeOne(world, r, room, st, theme.lamp, "ceiling", decorOrder);
      });
    }
    for (const st of storeys) {
      const nav = navGrid(world, fp, st.y);
      const start = st.f === 0 ? entrance.cell : landing;
      const dist2 = navFlood(nav, start[0], start[1]);
      for (const room of st.rooms) {
        let best = Infinity;
        for (let x = room.x0; x <= room.x1; x++) for (let z = room.z0; z <= room.z1; z++) best = Math.min(best, dist2[(z - z0) * nav.w + (x - x0)]);
        if (best === Infinity) return null;
        room.dist = best;
      }
      game.nav.push({ level: st.f, y: (st.y + 1) * CELL, x0: x0 * CELL, z0: z0 * CELL, cell: CELL, w: nav.w, d: nav.d, grid: Array.from(nav.grid) });
      const sorted = [...st.rooms].sort((a, b) => a.dist - b.dist);
      sorted.slice(Math.floor(sorted.length / 2)).forEach((room) => {
        const n = Math.floor(theme.enemies) + (r() < theme.enemies % 1 ? 1 : 0);
        for (let i = 0; i < n; i++) for (let t = 0; t < 20; t++) {
          const x = room.x0 + Math.floor(r() * (room.x1 - room.x0 + 1)), z = room.z0 + Math.floor(r() * (room.z1 - room.z0 + 1));
          if (nav.grid[(z - z0) * nav.w + (x - x0)] && dist2[(z - z0) * nav.w + (x - x0)] < Infinity) {
            game.spawns.push({ kind: "iron-host", x: (x + 0.5) * CELL, y: (st.y + 1) * CELL, z: (z + 0.5) * CELL, room: room.id });
            break;
          }
        }
      });
      if (st.f === floors - 1) {
        const far = sorted.at(-1);
        game.objective = { kind: "objective", x: (far.x0 + far.x1 + 1) / 2 * CELL, y: (st.y + 1) * CELL, z: (far.z0 + far.z1 + 1) / 2 * CELL, room: far.id };
      }
    }
    for (const d of world.decor.values()) {
      if (d.type === "chest") game.loot.push({ kind: "loot", x: d.pos.x, y: d.pos.y + 0.5, z: d.pos.z });
      if (COVER.has(d.type)) game.cover.push({ kind: "cover", x: d.pos.x, y: d.pos.y, z: d.pos.z, type: d.type });
    }
    const items = [];
    for (const [k, c] of world.cells) items.push({ type: "cell", item: unKey(k), m: c.m });
    for (const [k, c] of world.walls) items.push({ type: "cell", item: unKey(k), m: c.m });
    items.sort((a, b) => a.item[1] - b.item[1] || a.item.length - b.item.length || a.item[0] - b.item[0] || a.item[2] - b.item[2]);
    return {
      theme: o.theme,
      floors,
      size: [W, D],
      site: { x: x0 * CELL, z: z0 * CELL },
      base,
      footprint: fp,
      bounds: { min: { x: x0 * CELL - 0.1, y: base * CELL, z: z0 * CELL - 0.1 }, max: { x: (x1 + 1) * CELL + 0.1, y: (roofY + 2) * CELL, z: (z1 + 1 + (floors === 2 ? 2 : 0)) * CELL + 0.1 } },
      items,
      decor: decorOrder,
      game
    };
  }
  function furnish(world, r, room, st, out, game) {
    const placedBy = {};
    for (const [type, how, count] of ROOM_RULES[room.type] || []) {
      const n = Math.floor(count) + (r() < count % 1 ? 1 : 0);
      for (let i = 0; i < n; i++) {
        const d = placeOne(world, r, room, st, type, how, out, placedBy);
        if (d) (placedBy[type] || (placedBy[type] = [])).push(d);
      }
    }
  }
  function placeOne(world, r, room, st, type, how, out, placedBy = {}) {
    const def = world.decorDefs[type], y = st.y, R = room;
    const tryPv = (pv, extra = {}) => {
      if (!pv?.valid) return null;
      if (pv.occ.some((k) => st.reserved.has(k) || st.reserved.has(k - 1))) return null;
      const d = world.placeDecor(pv);
      if (!d) return null;
      out.push({ pv: { ...pv }, scratchId: d.id, parentScratch: extra.parent ?? null });
      return d;
    };
    const floorHit = (x, z) => ({ cell: [x, y, z], normal: [0, 1, 0], point: { x: (x + 0.5) * CELL, y: (y + 1) * CELL, z: (z + 0.5) * CELL } });
    for (let t = 0; t < 24; t++) {
      let d = null;
      if (how === "wall") {
        const side = ["n", "s", "w", "e"][Math.floor(r() * 4)], rot = { n: 0, s: 2, w: 1, e: 3 }[side];
        const [w, dd] = rot & 1 ? [def.fp[1], def.fp[0]] : def.fp;
        const ax = (lo, hi, len2) => lo + Math.floor(len2 / 2) + Math.floor(r() * Math.max(1, hi - lo - len2 + 2));
        let hx, hz;
        if (side === "n") {
          hz = R.z0 + Math.floor(dd / 2);
          hx = ax(R.x0, R.x1, w);
        } else if (side === "s") {
          hz = R.z1 - dd + 1 + Math.floor(dd / 2);
          hx = ax(R.x0, R.x1, w);
        } else if (side === "w") {
          hx = R.x0 + Math.floor(w / 2);
          hz = ax(R.z0, R.z1, dd);
        } else {
          hx = R.x1 - w + 1 + Math.floor(w / 2);
          hz = ax(R.z0, R.z1, dd);
        }
        const pv = world.decorPreview(type, floorHit(hx, hz), rot);
        if (pv.valid && inRoom(pv, R)) d = tryPv(pv);
      } else if (how === "center") {
        const hx = R.x0 + 1 + Math.floor(r() * Math.max(1, R.x1 - R.x0 - 1)), hz = R.z0 + 1 + Math.floor(r() * Math.max(1, R.z1 - R.z0 - 1));
        const pv = world.decorPreview(type, floorHit(hx, hz), Math.floor(r() * 2));
        if (pv.valid && inRoom(pv, R)) d = tryPv(pv);
      } else if (how.startsWith("near:")) {
        const p = (placedBy[how.slice(5)] || [])[0];
        if (!p) return null;
        const b = { x0: Math.floor((p.pos.x - 0.6) / CELL), x1: Math.floor((p.pos.x + 0.6) / CELL), z0: Math.floor((p.pos.z - 0.6) / CELL), z1: Math.floor((p.pos.z + 0.6) / CELL) };
        const opts = [];
        for (let x = b.x0; x <= b.x1; x++) opts.push([x, b.z0 - 1, 0], [x, b.z1 + 1, 2]);
        for (let z = b.z0; z <= b.z1; z++) opts.push([b.x0 - 1, z, 1], [b.x1 + 1, z, 3]);
        const [hx, hz, rot] = opts[Math.floor(r() * opts.length)];
        const pv = world.decorPreview(type, floorHit(hx, hz), rot);
        if (pv.valid && inRoom(pv, R)) d = tryPv(pv);
      } else if (how.startsWith("on:")) {
        const parents = placedBy[how.slice(3)] || [];
        if (!parents.length) return null;
        const p = parents[Math.floor(r() * parents.length)], b = p.bounds;
        if (!b) return null;
        const pt = { x: b.minx + r() * (b.maxx - b.minx), y: b.top, z: b.minz + r() * (b.maxz - b.minz) };
        d = tryPv(world.decorPreview(type, { cell: [0, 0, 0], normal: [0, 1, 0], point: pt, decorId: p.id }, Math.floor(r() * 4)), { parent: p.id });
      } else if (how === "mount") {
        const side = ["n", "s", "w", "e"][Math.floor(r() * 4)], yy = y + 4;
        const c = side === "n" || side === "s" ? R.x0 + Math.floor(r() * (R.x1 - R.x0 + 1)) : R.z0 + Math.floor(r() * (R.z1 - R.z0 + 1));
        const edge = side === "n" ? [c, yy, R.z0, 0] : side === "s" ? [c, yy, R.z1 + 1, 0] : side === "w" ? [R.x0, yy, c, 1] : [R.x1 + 1, yy, c, 1];
        if (!world.walls.has(keyOf(edge))) continue;
        const n = { n: [0, 0, 1], s: [0, 0, -1], w: [1, 0, 0], e: [-1, 0, 0] }[side];
        d = tryPv(world.decorPreview(type, { edge, cell: [0, 0, 0], normal: n, point: { x: 0, y: 0, z: 0 } }, 0));
      } else if (how === "ceiling") {
        const hx = Math.floor((R.x0 + R.x1) / 2) + (t ? Math.floor(r() * 3) - 1 : 0), hz = Math.floor((R.z0 + R.z1) / 2) + (t ? Math.floor(r() * 3) - 1 : 0);
        d = tryPv(world.decorPreview(type, { cell: [hx, y + H + 1, hz], normal: [0, -1, 0], point: { x: 0, y: 0, z: 0 } }, 0));
      }
      if (d) return d;
    }
    return null;
  }
  var inRoom = (pv, R) => pv.occ.every((k) => {
    const [x, , z] = unKey(k);
    return x >= R.x0 && x <= R.x1 && z >= R.z0 && z <= R.z1;
  });
  function buildInterior(world, plan, { pawn = null, group = "interior" + Date.now(), id = "b" + plan.seed } = {}) {
    const b = plan.bounds;
    if (world.collidesBox({ x: b.min.x, y: b.min.y + 0.01, z: b.min.z }, b.max)) return { ok: false, reason: "Site is not clear" };
    const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, rad = Math.hypot(b.max.x - b.min.x, b.max.z - b.min.z) / 2 + 1.5;
    const level = plan.base * CELL;
    for (let i = 0; i < 6; i++) world.sculpt({ op: "flatten", x: cx, z: cz, radius: rad, strength: 1, target: level }, { group });
    const markers = [...plan.game.spawns, ...plan.game.loot, plan.game.objective, { kind: "entrance", ...plan.game.entrance }].filter(Boolean).map((m) => ({ ...m, building: id }));
    world.markers = world.markers.filter((m) => m.building !== id).concat(markers);
    const decorItems = plan.decor.map((o) => ({ type: "decor", pv: { ...o.pv, scratchId: o.scratchId, parentScratch: o.parentScratch } }));
    if (pawn) {
      pawn.enqueuePlan({ label: THEMES[plan.theme]?.name || "Building", items: [...plan.items, ...decorItems], group });
      return { ok: true, queued: plan.items.length + decorItems.length, markers };
    }
    const byMat = /* @__PURE__ */ new Map();
    for (const t of plan.items) (byMat.get(t.m) || byMat.set(t.m, []).get(t.m)).push(t.item);
    const ys = [...new Set(plan.items.map((t) => t.item[1]))].sort((a, b2) => a - b2);
    let pending = [];
    const tryPlace = (list, m) => {
      if (world.place(list, m, void 0, { group }).valid) return [];
      return list.filter((it) => !world.place([it], m, void 0, { group }).valid).map((it) => ({ it, m }));
    };
    const flush = () => {
      for (let n = 0; n < 4 && pending.length; n++) {
        const before = pending.length;
        pending = pending.flatMap(({ it, m }) => tryPlace([it], m));
        if (pending.length === before) break;
      }
    };
    for (const y of ys) {
      for (const [m, list] of byMat) {
        const layer = list.filter((it) => it[1] === y);
        if (layer.length) pending.push(...tryPlace(layer, m));
      }
      flush();
    }
    const remap = /* @__PURE__ */ new Map();
    for (const { pv } of decorItems) {
      const real = pv.parentScratch != null ? { ...pv, host: { decor: remap.get(pv.parentScratch) } } : pv;
      const d = world.decorStillValid(real) && world.placeDecor(real, { group });
      if (d) remap.set(pv.scratchId, d.id);
    }
    return { ok: true, markers, skipped: pending.length };
  }

  // core/Vines.js
  var VINE_LEVELS = { 0: "None", 0.5: "Light", 1: "Normal", 1.5: "Lush", 2: "Heavy" };
  var GAME_AMOUNT = 0.6;
  var MIN_FACE = 0.25;
  var MIN_RUN = 0.6;
  var MIN_DROP = 0.9;
  var SLOT = 1.1;
  var MAX_STRIPS = 14;
  var CLEAR = 0.04;
  var cache = /* @__PURE__ */ new WeakMap();
  function mergeCells(cells) {
    const has = (x, y, z) => cells.has(`${x},${y},${z}`), used = /* @__PURE__ */ new Set(), out = [];
    const keys = [...cells].map((k) => k.split(",").map(Number)).sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0]);
    const free = (x, y, z) => has(x, y, z) && !used.has(`${x},${y},${z}`);
    for (const [x, y, z] of keys) {
      if (!free(x, y, z)) continue;
      let nx = 1;
      while (free(x + nx, y, z)) nx++;
      let nz = 1;
      for (; ; ) {
        let ok = true;
        for (let i = 0; i < nx && ok; i++) ok = free(x + i, y, z + nz);
        if (!ok) break;
        nz++;
      }
      let ny = 1;
      for (; ; ) {
        let ok = true;
        for (let k = 0; k < nz && ok; k++) for (let i = 0; i < nx && ok; i++) ok = free(x + i, y + ny, z + k);
        if (!ok) break;
        ny++;
      }
      for (let a = 0; a < ny; a++) for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) used.add(`${x + i},${y + a},${z + k}`);
      out.push([x, y, z, nx, ny, nz]);
    }
    return out;
  }
  function structureBoxes(save) {
    const C = save.cell ?? 0.5, thin = save.thin ?? 0.15, boxes = [];
    const cells = /* @__PURE__ */ new Set();
    for (const [x, y, z] of save.cells || []) cells.add(`${x},${y},${z}`);
    for (const [x, y, z, nx, ny, nz] of mergeCells(cells))
      boxes.push({ x: (x + nx / 2) * C, y: (y + ny / 2) * C, z: (z + nz / 2) * C, w: nx * C, h: ny * C, d: nz * C, yaw: 0, pitch: 0 });
    const walls = [/* @__PURE__ */ new Set(), /* @__PURE__ */ new Set()];
    for (const [x, y, z, a] of save.walls || []) walls[a ? 1 : 0].add(a ? `${z},${y},${x}` : `${x},${y},${z}`);
    walls.forEach((set, a) => {
      for (const [u, y, v, nu, ny, nv] of mergeCells(set)) for (let k = 0; k < nv; k++) {
        const along = (u + nu / 2) * C, line = (v + k) * C;
        boxes.push(a === 0 ? { x: along, y: (y + ny / 2) * C, z: line, w: nu * C, h: ny * C, d: thin, yaw: 0, pitch: 0 } : { x: line, y: (y + ny / 2) * C, z: along, w: thin, h: ny * C, d: nu * C, yaw: 0, pitch: 0 });
      }
    });
    for (const [, defId, , x, y, z, yaw = 0] of save.pieces || []) {
      const d = PIECES[defId];
      if (!d || d.group === "parkour") continue;
      const o = d.offset || [0, 0, 0], c = Math.cos(yaw), s = Math.sin(yaw);
      boxes.push({ x: x + o[0] * c + o[2] * s, y: y + o[1], z: z - o[0] * s + o[2] * c, w: d.size[0], h: d.size[1], d: d.size[2], yaw, pitch: d.pitch || 0 });
    }
    return boxes;
  }
  function inBox(q, x, y, z, pad = 0) {
    const dx = x - q.x, dy = y - q.y, dz = z - q.z;
    const c = Math.cos(q.yaw), s = Math.sin(q.yaw);
    const lx = dx * c - dz * s, lz0 = dx * s + dz * c;
    let ly = dy, lz = lz0;
    if (q.pitch) {
      const cp = Math.cos(q.pitch), sp = Math.sin(q.pitch);
      ly = dy * cp + lz0 * sp;
      lz = -dy * sp + lz0 * cp;
    }
    return Math.abs(lx) <= q.w / 2 + pad && Math.abs(ly) <= q.h / 2 + pad && Math.abs(lz) <= q.d / 2 + pad;
  }
  var anyBox = (boxes, skip, x, y, z, test = null) => {
    for (const q of boxes) if (q !== skip && inBox(q, x, y, z) && (!test || test(q))) return q;
    return null;
  };
  var slabby = (q) => !q.pitch && q.h <= 0.6;
  function vineEdges(prefab) {
    if (cache.has(prefab)) return cache.get(prefab);
    const boxes = prefab.boxes, faces = [];
    for (const q of boxes) {
      if (q.pitch) continue;
      const top = q.y + q.h / 2;
      if (top < MIN_DROP) continue;
      const c = Math.cos(q.yaw), s = Math.sin(q.yaw);
      const ex = [c, -s], ez = [s, c];
      for (const [n, half, t, len2] of [[ex, q.w / 2, ez, q.d], [[-ex[0], -ex[1]], q.w / 2, ez, q.d], [ez, q.d / 2, ex, q.w], [[-ez[0], -ez[1]], q.d / 2, ex, q.w]]) {
        if (len2 < MIN_FACE) continue;
        faces.push({ q, n, t, fx: q.x + n[0] * half, fz: q.z + n[1] * half, top, len: len2 });
      }
    }
    const lines = /* @__PURE__ */ new Map();
    for (const { q, n, t, fx, fz, top, len: len2 } of faces) {
      const steps = Math.max(1, Math.round(len2 / 0.25));
      let cur = null;
      const push = (iv) => {
        const flip = t[0] < -1e-6 || Math.abs(t[0]) <= 1e-6 && t[1] < 0 ? -1 : 1, tx = t[0] * flip, tz = t[1] * flip;
        const key = `${iv.kind}|${n[0].toFixed(3)},${n[1].toFixed(3)}|${(fx * n[0] + fz * n[1]).toFixed(2)}|${top.toFixed(2)}`;
        const u0 = iv.p0[0] * tx + iv.p0[1] * tz, u1 = iv.p1[0] * tx + iv.p1[1] * tz;
        if (!lines.has(key)) lines.set(key, { kind: iv.kind, n, tx, tz, plane: fx * n[0] + fz * n[1], y: top, iv: [] });
        lines.get(key).iv.push([Math.min(u0, u1), Math.max(u0, u1)]);
      };
      const flush = () => {
        if (cur) {
          push(cur);
          cur = null;
        }
      };
      for (let k = 0; k < steps; k++) {
        const a = -len2 / 2 + k / steps * len2, b = -len2 / 2 + (k + 1) / steps * len2, m = (a + b) / 2;
        const px = fx + t[0] * m, pz = fz + t[1] * m;
        let kind = anyBox(boxes, q, px + n[0] * 0.06, top - 0.1, pz + n[1] * 0.06) ? null : "rim";
        if (kind) {
          const above = anyBox(boxes, q, px - n[0] * 0.03, top + 0.05, pz - n[1] * 0.03);
          if (above) kind = slabby(above) && anyBox(boxes, q, px + n[0] * 0.3, top + 0.05, pz + n[1] * 0.3, slabby) ? "ceiling" : null;
        }
        if (kind && cur && cur.kind === kind) cur.p1 = [fx + t[0] * b, fz + t[1] * b];
        else {
          flush();
          if (kind) cur = { kind, p0: [fx + t[0] * a, fz + t[1] * a], p1: [fx + t[0] * b, fz + t[1] * b] };
        }
      }
      flush();
    }
    const runs = [];
    for (const L of lines.values()) {
      L.iv.sort((a, b) => a[0] - b[0]);
      let [u0, u1] = L.iv[0];
      const out = () => {
        if (u1 - u0 < MIN_RUN) return;
        const px = L.n[0] * L.plane, pz = L.n[1] * L.plane;
        runs.push({ kind: L.kind, y: L.y, nx: L.n[0], nz: L.n[1], ax: px + L.tx * u0, az: pz + L.tz * u0, bx: px + L.tx * u1, bz: pz + L.tz * u1 });
      };
      for (let i = 1; i < L.iv.length; i++) {
        const [a, b] = L.iv[i];
        if (a <= u1 + 0.05) u1 = Math.max(u1, b);
        else {
          out();
          [u0, u1] = [a, b];
        }
      }
      out();
    }
    runs.sort((a, b) => a.y - b.y || a.ax - b.ax || a.az - b.az || a.nx - b.nx || a.nz - b.nz || (a.kind < b.kind ? -1 : a.kind > b.kind ? 1 : 0));
    cache.set(prefab, runs);
    return runs;
  }
  function vineStrips(prefab, r, { amount = GAME_AMOUNT, maxStrips = MAX_STRIPS } = {}) {
    const k = amount * (prefab.vines ?? 1);
    if (!(k > 0)) return [];
    const boxes = prefab.boxes, out = [];
    const runs = vineEdges(prefab).slice();
    for (let i = runs.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [runs[i], runs[j]] = [runs[j], runs[i]];
    }
    for (const run of runs) {
      const L = Math.hypot(run.bx - run.ax, run.bz - run.az), tx = (run.bx - run.ax) / L, tz = (run.bz - run.az) / L;
      const p = Math.min(0.9, (run.kind === "ceiling" ? 0.1 : 0.22) * k);
      for (let u = 0; u < L && out.length < maxStrips; u += SLOT) {
        if (r() >= p) {
          r();
          r();
          r();
          continue;
        }
        const w = Math.min(L, 0.6 + r() * 0.8), c = Math.min(L - w / 2, Math.max(w / 2, u + SLOT / 2 + (r() - 0.5) * 0.5));
        const x = run.ax + tx * c, z = run.az + tz * c;
        let len2 = run.kind === "ceiling" ? 0.35 + r() * 0.7 : 0.7 + r() * 1.8 * (0.5 + Math.min(1, k) / 2);
        let off = CLEAR, ok = false;
        for (let tries = 0; tries < 8 && !ok; tries++, off += 0.05) {
          ok = true;
          for (let y = run.y - 0.15; y > run.y - len2; y -= 0.25) {
            if (!anyBox(boxes, null, x + run.nx * off, y, z + run.nz * off)) continue;
            if (y > run.y - MIN_DROP) {
              ok = false;
              break;
            }
            len2 = Math.min(len2, (run.y - y) * 0.7);
            break;
          }
        }
        if (!ok) continue;
        len2 = Math.min(len2, run.y * 0.6);
        if (len2 < 0.3) continue;
        out.push({ x: x + run.nx * off, y: run.y + (run.kind === "rim" ? 0.05 : -0.02), z: z + run.nz * off, w, len: len2, nx: run.nx, nz: run.nz, kind: run.kind });
      }
    }
    return out;
  }
  function previewVines(world, { keys = null, level = 1, seed = 1, amount = GAME_AMOUNT, maxStrips = MAX_STRIPS } = {}) {
    const save = extractStructure(world, keys);
    const boxes = structureBoxes(save);
    if (!boxes.length || !(level > 0)) return [];
    let y0 = Infinity;
    for (const b of boxes) y0 = Math.min(y0, b.y - (b.pitch ? b.d / 2 * Math.abs(Math.sin(b.pitch)) + b.h / 2 : b.h / 2));
    for (const b of boxes) b.y -= y0;
    return vineStrips({ boxes, vines: level }, rng(seed), { amount, maxStrips }).map((s) => ({ ...s, y: s.y + y0 }));
  }
  function previewWorldVines(world, { level = 1, seed = 1, amount = GAME_AMOUNT, maxStrips = MAX_STRIPS } = {}) {
    if (!(level > 0)) return [];
    const seen = /* @__PURE__ */ new Set(), out = [];
    for (const k of [...world.cells.keys(), ...world.walls.keys(), ...world.pieces.keys()]) {
      if (seen.has(k)) continue;
      const keys = connectedStructure(world, k);
      for (const n of keys) seen.add(n);
      const b = boundsOf(world, keys);
      if (!b) continue;
      const h = Math.imul(Math.round(b.x0 * 2) | 0, 73856093) ^ Math.imul(Math.round(b.z0 * 2) | 0, 19349663) ^ Math.imul(Math.round(b.y0 * 2) | 0, 83492791);
      out.push(...previewVines(world, { keys, level, seed: (seed ^ h) >>> 0, amount, maxStrips }));
    }
    return out;
  }

  // adapters/three/ThreeBuildAdapter.js
  var ThreeBuildAdapter = class {
    // propMode: 'glb' (real low-poly models) | 'primitive' (retextured-primitive proxies:
    // one box per prop, the any-device fallback). Either way a prop is one decor def; the
    // mode only changes what makeDecor builds, so it can be A/B benchmarked and removed.
    constructor({ THREE, scene, world, propMode = "glb", propBase = "", lodDist = 25 }) {
      this.T = THREE;
      this.scene = scene;
      this.world = world;
      this.propMode = propMode;
      this.propBase = propBase;
      this.lodDist = lodDist;
      this._models = /* @__PURE__ */ new Map();
      this._modelsReady = /* @__PURE__ */ new Set();
      this._lodProps = [];
      this.root = new THREE.Group();
      scene.add(this.root);
      this.box = new THREE.BoxGeometry(CELL, CELL, CELL);
      this.geo = { full: this.box, post: new THREE.BoxGeometry(world.thin, CELL, world.thin), arm: new THREE.BoxGeometry(CELL / 2, CELL, world.thin), half: new THREE.BoxGeometry(CELL, CELL, world.thin / 2), vpost: new THREE.BoxGeometry(world.thin * 0.98, CELL * 0.999, world.thin * 0.98) };
      this.glowMul = 1;
      this.inst = {};
      this.dirty = true;
      this.integrity = false;
      this.cut = { mode: "up", x: 0, y: 0, z: 0, yaw: 0 };
      this.floorLevel = null;
      this.decorGroups = /* @__PURE__ */ new Map();
      this.vines = { on: false, level: 1, seed: 1, mesh: null, dirty: false, stale: true, strips: [], wait: 0, count: 0 };
      this.debris = [];
      this.falling = [];
      this.m4 = new THREE.Matrix4();
      this.q = new THREE.Quaternion();
      this.v = new THREE.Vector3();
      this.s = new THREE.Vector3();
      this.c = new THREE.Color();
      this.tex = {};
      this._ghost = this._makeInst(new THREE.MeshStandardMaterial({ color: "#fff", transparent: true, opacity: 0.5, depthWrite: false }), 4096, false, false);
      this._ghost.renderOrder = 2;
      scene.add(this._ghost);
      this._ghost.count = 0;
      this._debris = this._makeInst(new THREE.MeshStandardMaterial({ color: "#fff", roughness: 0.9 }), 2048, true);
      scene.add(this._debris);
      this._debris.count = 0;
      const eg = new THREE.EdgesGeometry(this.box);
      this.cursor = new THREE.LineSegments(eg, new THREE.LineBasicMaterial({ color: "#5fe0cc" }));
      this.cursor.visible = false;
      scene.add(this.cursor);
      this.ghostDecor = null;
      this.ghostDecorType = null;
      this.ghostDecorMat = new THREE.MeshStandardMaterial({ color: "#7cf0d0", transparent: true, opacity: 0.55, depthWrite: false });
      this.pieceGroups = /* @__PURE__ */ new Map();
      this.colorMats = {};
      this.ghostPieceMat = new THREE.MeshStandardMaterial({ color: "#7cf0d0", transparent: true, opacity: 0.5, depthWrite: false });
      this.ghostPiece = null;
      this.ghostPieceDef = null;
      this._plan = this._makeInst(new THREE.MeshStandardMaterial({ color: "#7fe6ff", transparent: true, opacity: 0.22, depthWrite: false, emissive: "#1d6c80" }), 8192, false, false);
      this._plan.renderOrder = 1;
      scene.add(this._plan);
      this._plan.count = 0;
      this._active = this._makeInst(new THREE.MeshStandardMaterial({ roughness: 0.85 }), 4, true, true);
      scene.add(this._active);
      this._active.count = 0;
      this.planGroups = /* @__PURE__ */ new Map();
      this._initTerrain();
      world.on("change", (e) => this._onChange(e));
      this.syncDecor();
      this.syncPieces();
    }
    // ---------- terrain ----------
    _initTerrain() {
      const T2 = this.T, tr = this.world.terrain, n = tr.n;
      const g = new T2.PlaneGeometry(tr.size, tr.size, n - 1, n - 1);
      g.rotateX(-Math.PI / 2);
      g.setAttribute("color", new T2.BufferAttribute(new Float32Array(n * n * 3), 3));
      this.terrainMesh = new T2.Mesh(g, new T2.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
      this.terrainMesh.position.set(tr.ox + tr.size / 2, 0, tr.oz + tr.size / 2);
      this.terrainMesh.receiveShadow = true;
      this.terrainMesh.castShadow = true;
      this.scene.add(this.terrainMesh);
      const ring = new T2.RingGeometry(0.94, 1, 48);
      ring.rotateX(-Math.PI / 2);
      this.brush = new T2.Mesh(ring, new T2.MeshBasicMaterial({ color: "#5fe0cc", transparent: true, opacity: 0.85, depthTest: false }));
      this.brush.renderOrder = 5;
      this.brush.visible = false;
      this.scene.add(this.brush);
      this.layerCols = LAYERS.map((l) => new T2.Color(l.color));
      this.updateTerrain();
    }
    /** Rewrites heights + colours from world.terrain (cheap enough for brush strokes). */
    updateTerrain() {
      const tr = this.world.terrain, n = tr.n, pos = this.terrainMesh.geometry.attributes.position, col = this.terrainMesh.geometry.attributes.color, c = this.c;
      for (let id = 0; id < n * n; id++) {
        pos.setY(id, tr.h[id]);
        const j = Math.floor(id / n), i = id - j * n, nz = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453 % 1;
        c.copy(this.layerCols[tr.layer[id]] || this.layerCols[0]).multiplyScalar(0.92 + 0.12 * Math.abs(nz));
        col.setXYZ(id, c.r, c.g, c.b);
      }
      pos.needsUpdate = true;
      col.needsUpdate = true;
      this.terrainMesh.geometry.computeVertexNormals();
      this.terrainVersion = tr.version;
    }
    brushAt(x, z, r) {
      if (x == null) {
        this.brush.visible = false;
        return;
      }
      const tr = this.world.terrain;
      this.brush.visible = true;
      this.brush.position.set(x, tr.heightAt(x, z) + 0.05, z);
      this.brush.scale.set(r, 1, r);
    }
    // ---------- pieces ----------
    _pieceParts(def) {
      if (def.kind === "stairs") {
        const n = Math.max(4, Math.round(def.rise / 0.25)), parts = [], w = def.size[0];
        for (let i = 0; i < n; i++) parts.push({ size: [w * 0.92, 0.08, def.run / n + 0.04], pos: [0, -def.rise / 2 + (i + 1) * def.rise / n - 0.04, -def.run / 2 + (i + 0.5) * def.run / n] });
        for (const sd of [-1, 1]) parts.push({ size: [0.12, 0.28, def.size[2]], pos: [sd * (w / 2 - 0.06), -0.06, 0], pitch: def.pitch });
        return parts;
      }
      return [{ size: def.size, pos: def.offset || [0, 0, 0], pitch: def.pitch || 0, round: def.round }];
    }
    _pieceMat(m) {
      var _a;
      const def = this.world.mats[m];
      return this[_a = "pm_" + m] || (this[_a] = new this.T.MeshStandardMaterial({ color: def.color, map: this._texture(def.look), roughness: def.look === "metal" ? 0.5 : 0.9, metalness: def.look === "metal" ? 0.4 : 0 }));
    }
    _colorMat(css) {
      var _a;
      return (_a = this.colorMats)[css] || (_a[css] = new this.T.MeshStandardMaterial({ color: new this.T.Color(css), roughness: 0.7, emissive: new this.T.Color(css).multiplyScalar(0.25) }));
    }
    makePiece(defId, material) {
      const T2 = this.T, g = new T2.Group(), def = this.world.pieceDefs[defId];
      for (const p of this._pieceParts(def)) {
        let geo;
        if (p.round) {
          const [x, y, z] = p.size;
          geo = new T2.CylinderGeometry(z / 2, z / 2, p.round === "x" ? x : y, z > 2 ? 48 : 20);
          if (p.round === "x") geo.rotateZ(Math.PI / 2);
        } else geo = new T2.BoxGeometry(...p.size);
        const mesh = new T2.Mesh(geo, material);
        mesh.position.set(...p.pos);
        mesh.rotation.x = p.pitch || 0;
        mesh.castShadow = mesh.receiveShadow = true;
        g.add(mesh);
      }
      return g;
    }
    syncPieces() {
      const w = this.world;
      for (const [k, g] of this.pieceGroups) {
        const p = w.pieces.get(k);
        if (!p || g.userData.sig !== p.defId + p.m + p.pos.x + p.pos.y + p.pos.z + p.yaw) {
          this.root.remove(g);
          this.pieceGroups.delete(k);
        }
      }
      for (const [k, p] of w.pieces) if (!this.pieceGroups.has(k)) {
        const g = this.makePiece(p.defId, this._pieceMat(p.m));
        g.position.set(p.pos.x, p.pos.y, p.pos.z);
        g.rotation.y = p.yaw;
        g.userData.sig = p.defId + p.m + p.pos.x + p.pos.y + p.pos.z + p.yaw;
        g.traverse((o) => {
          o.userData.pieceKey = k;
        });
        this.root.add(g);
        this.pieceGroups.set(k, g);
      }
    }
    _paintPieces() {
      const w = this.world;
      for (const [k, g] of this.pieceGroups) {
        const p = w.pieces.get(k);
        if (!p) continue;
        const m = this.overlay ? this._colorMat(this.overlay(k)) : this.integrity ? this._colorMat(supportColor(w.ratio(k), w.grounded(k))) : this._pieceMat(p.m);
        g.traverse((o) => {
          if (o.isMesh) o.material = m;
        });
        g.visible = !this.hiddenAt(p.obb.c.x, p.obb.c.y, p.obb.c.z);
      }
    }
    /** Snap-point dots: ghost snap points (selected one large + yellow), nearby world snap points (small cyan), target ring. */
    snapMarkers(pv) {
      const T2 = this.T;
      if (!this._snapDots) {
        this._snapDots = [];
        const geo = new T2.SphereGeometry(1, 10, 8);
        for (let i2 = 0; i2 < 64; i2++) {
          const m = new T2.Mesh(geo, new T2.MeshBasicMaterial({ color: "#fff", depthTest: false, transparent: true, opacity: 0.9 }));
          m.renderOrder = 999;
          m.visible = false;
          m.raycast = () => {
          };
          this.scene.add(m);
          this._snapDots.push(m);
        }
      }
      let i = 0;
      const dot2 = (p, r, c) => {
        const m = this._snapDots[i++];
        if (!m) return;
        m.visible = true;
        m.position.set(p.x, p.y, p.z);
        m.scale.setScalar(r);
        m.material.color.setStyle(c);
      };
      if (pv && pv.snapMode && pv.snapMode !== "free") {
        for (const q of (pv.near || []).slice(0, 16)) dot2(q, 0.025, "#5ad1ff");
        if (pv.snapMode === "point") pv.snaps.forEach((q, j) => dot2(q, j === pv.corner ? 0.09 : 0.035, j === pv.corner ? "#ffd23f" : "#ffffff"));
        if (pv.target) dot2(pv.target, 0.05, "#5aff8a");
      }
      for (; i < this._snapDots.length; i++) this._snapDots[i].visible = false;
    }
    /** Gameplay markers (from InteriorGen): spawn red, loot gold, objective cyan, entrance green. */
    setMarkers(list = this.world.markers || [], visible = true) {
      const T2 = this.T;
      if (!this._markers) {
        this._markers = new T2.Group();
        this.scene.add(this._markers);
        this._mkGeo = [new T2.CylinderGeometry(0.03, 0.03, 1.6, 6), new T2.OctahedronGeometry(0.16)];
        this._mkMat = {};
      }
      const g = this._markers;
      while (g.children.length) g.remove(g.children[0]);
      g.visible = visible;
      if (!visible) return;
      const COL2 = { "iron-host": "#ff4d4d", loot: "#ffc83d", objective: "#3de0ff", entrance: "#5aff8a" };
      for (const m of list) {
        const c = COL2[m.kind];
        if (!c) continue;
        const mat = this._mkMat[c] || (this._mkMat[c] = new T2.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85, depthTest: false }));
        const pole2 = new T2.Mesh(this._mkGeo[0], mat), gem = new T2.Mesh(this._mkGeo[1], mat);
        pole2.position.set(m.x, m.y + 0.8, m.z);
        gem.position.set(m.x, m.y + 1.75, m.z);
        gem.userData.spin = true;
        for (const o of [pole2, gem]) {
          o.renderOrder = 998;
          o.raycast = () => {
          };
          g.add(o);
        }
      }
    }
    /** Footprint outline for the interior tool: rectangle on the ground from (x0, z0) to (x1, z1) in metres. */
    footprintAt(r, color = "#5fe0cc") {
      const T2 = this.T;
      if (!this._fp) {
        this._fp = new T2.LineLoop(new T2.BufferGeometry(), new T2.LineBasicMaterial({ color, depthTest: false }));
        this._fp.renderOrder = 999;
        this._fp.raycast = () => {
        };
        this.scene.add(this._fp);
      }
      if (!r) {
        this._fp.visible = false;
        return;
      }
      const pts = [], H2 = this.world.terrain, seg = 8, edge = (ax, az, bx, bz) => {
        for (let i = 0; i < seg; i++) {
          const x = ax + (bx - ax) * i / seg, z = az + (bz - az) * i / seg;
          pts.push(x, Math.max(r.y, H2.heightAt(x, z)) + 0.06, z);
        }
      };
      edge(r.x0, r.z0, r.x1, r.z0);
      edge(r.x1, r.z0, r.x1, r.z1);
      edge(r.x1, r.z1, r.x0, r.z1);
      edge(r.x0, r.z1, r.x0, r.z0);
      this._fp.geometry.setAttribute("position", new T2.Float32BufferAttribute(pts, 3));
      this._fp.geometry.computeBoundingSphere();
      this._fp.material.color.setStyle(color);
      this._fp.visible = true;
    }
    ghostPieceAt(pv) {
      this.snapMarkers(pv);
      if (!pv) {
        if (this.ghostPiece) this.ghostPiece.visible = false;
        return;
      }
      if (this.ghostPieceDef !== pv.defId) {
        if (this.ghostPiece) this.scene.remove(this.ghostPiece);
        this.ghostPiece = this.makePiece(pv.defId, this.ghostPieceMat);
        this.ghostPieceDef = pv.defId;
        this.ghostPiece.traverse((o) => {
          o.raycast = () => {
          };
          o.castShadow = false;
        });
        this.scene.add(this.ghostPiece);
      }
      const g = this.ghostPiece;
      g.visible = true;
      g.position.set(pv.pos.x, pv.pos.y, pv.pos.z);
      g.rotation.y = pv.yaw;
      const c = pv.valid ? supportColor(pv.ratio, pv.grounded) : "#ff3b30";
      this.ghostPieceMat.color.setStyle(c);
    }
    pickPiece(raycaster) {
      const h = raycaster.intersectObjects([...this.pieceGroups.values()].filter((g) => g.visible), true)[0];
      if (!h) return null;
      const n = h.face.normal.clone().transformDirection(h.object.matrixWorld);
      return { piece: h.object.userData.pieceKey, point: { x: h.point.x, y: h.point.y, z: h.point.z }, normal: [n.x, n.y, n.z], t: h.distance };
    }
    // ---------- pawn blueprint ----------
    /** plan = PawnBuilder.plan(): queued cells/edges, pieces, decor, and the active item + progress. */
    setPlan(plan) {
      const g = this._plan, { m4, q, v, s } = this;
      g.count = 0;
      const put = (im, [x, y, z, a], sy = 1, grow = false) => {
        const t = this.world.thin / CELL;
        const cy = grow ? y * CELL + CELL * sy / 2 : (y + 0.5) * CELL;
        if (a === void 0) m4.compose(v.set((x + 0.5) * CELL, cy, (z + 0.5) * CELL), q.identity(), s.set(1.01, sy, 1.01));
        else m4.compose(a === 0 ? v.set((x + 0.5) * CELL, cy, z * CELL) : v.set(x * CELL, cy, (z + 0.5) * CELL), q.identity(), a === 0 ? s.set(1, sy, t) : s.set(t, sy, 1));
        im.setMatrixAt(im.count++, m4);
      };
      for (const it of plan?.cells || []) {
        if (g.count >= 8192) break;
        put(g, it);
      }
      g.instanceMatrix.needsUpdate = true;
      const A = this._active;
      A.count = 0;
      const act = plan?.active;
      if (act?.type === "cell") {
        put(A, act.item, Math.max(0.02, act.progress), true);
        A.setColorAt(0, this.c.setStyle(this.world.mats[act.m].color));
        A.instanceColor.needsUpdate = true;
      }
      A.instanceMatrix.needsUpdate = true;
      const want = /* @__PURE__ */ new Map();
      for (const pv of plan?.pieces || []) want.set("pp" + pv.defId + pv.pos.x + pv.pos.y + pv.pos.z, { kind: "piece", pv, p: 1, holo: true });
      for (const pv of plan?.decor || []) want.set("pd" + pv.type + pv.pos.x + pv.pos.y + pv.pos.z, { kind: "decor", pv, p: 1, holo: true });
      if (act?.type === "piece") want.set("ap", { kind: "piece", pv: act.pv, p: act.progress, holo: false });
      if (act?.type === "decor") want.set("ad", { kind: "decor", pv: act.pv, p: act.progress, holo: false });
      for (const [k, gr] of this.planGroups) if (!want.has(k) || gr.userData.src !== want.get(k).pv) {
        this.scene.remove(gr);
        this.planGroups.delete(k);
      }
      for (const [k, it] of want) {
        let gr = this.planGroups.get(k);
        if (!gr) {
          const mat = it.holo ? this._plan.material : it.kind === "piece" ? this._pieceMat(it.pv.m) : null;
          gr = it.kind === "piece" ? this.makePiece(it.pv.defId, mat) : this.makeDecor(it.pv.type, it.holo ? this._plan.material : void 0);
          gr.traverse((o) => {
            o.raycast = () => {
            };
          });
          gr.userData.src = it.pv;
          this.scene.add(gr);
          this.planGroups.set(k, gr);
        }
        gr.rotation.y = it.pv.yaw;
        if (it.kind === "piece") {
          const hh = it.pv.aabb.max.y - it.pv.aabb.min.y;
          gr.scale.set(1, Math.max(0.02, it.p), 1);
          gr.position.set(it.pv.pos.x, it.pv.pos.y - hh / 2 * (1 - it.p), it.pv.pos.z);
        } else {
          gr.scale.setScalar(Math.max(0.02, it.p));
          gr.position.set(it.pv.pos.x, it.pv.pos.y, it.pv.pos.z);
        }
      }
    }
    // ---------- textures ----------
    _texture(look) {
      if (this.tex[look]) return this.tex[look];
      const s = 64, c = document.createElement("canvas");
      c.width = c.height = s;
      const g = c.getContext("2d"), rnd = (n) => Math.random() * n;
      g.fillStyle = "#e9e6df";
      g.fillRect(0, 0, s, s);
      const noise = (a, n = 300, w = 2) => {
        for (let i = 0; i < n; i++) {
          g.fillStyle = `rgba(40,35,30,${rnd(a)})`;
          g.fillRect(rnd(s), rnd(s), w, w);
        }
      };
      const line = (x, y, w, h, a = 0.45) => {
        g.fillStyle = `rgba(35,25,15,${a})`;
        g.fillRect(x, y, w, h);
      };
      switch (look) {
        case "planks":
          for (let i = 0; i < 120; i++) {
            g.fillStyle = `rgba(90,60,30,${rnd(0.14)})`;
            g.fillRect(rnd(s), rnd(s), 10 + rnd(30), 1);
          }
          line(0, s / 2 - 1, s, 2);
          line(rnd(s), 0, 2, s / 2);
          line(rnd(s), s / 2, 2, s / 2);
          break;
        case "blocks":
          noise(0.18, 400);
          line(0, 0, s, 2, 0.35);
          line(0, 0, 2, s, 0.35);
          break;
        case "brick":
          noise(0.12);
          for (let r = 0; r < 4; r++) {
            line(0, r * 16, s, 2, 0.5);
            for (let x = r % 2 * 16; x < s; x += 32) line(x, r * 16, 2, 16, 0.5);
          }
          break;
        case "plain":
          noise(0.06, 500, 1);
          line(0, 0, s, 1, 0.12);
          line(0, 0, 1, s, 0.12);
          break;
        case "straw":
          for (let i = 0; i < 260; i++) {
            g.strokeStyle = `rgba(80,60,20,${rnd(0.35)})`;
            g.beginPath();
            const x = rnd(s);
            g.moveTo(x, rnd(s));
            g.lineTo(x + rnd(6) - 3, rnd(s));
            g.stroke();
          }
          break;
        case "marble":
          noise(0.04, 200, 1);
          g.strokeStyle = "rgba(90,95,110,.35)";
          for (let i = 0; i < 3; i++) {
            g.beginPath();
            g.moveTo(rnd(s), 0);
            for (let y = 0; y <= s; y += 8) g.lineTo(rnd(s / 3) + i * 20, y);
            g.stroke();
          }
          line(0, 0, s, 1, 0.1);
          break;
        case "metal":
          noise(0.1, 300, 1);
          line(0, 0, s, 2, 0.4);
          line(0, 0, 2, s, 0.4);
          g.fillStyle = "rgba(20,20,20,.5)";
          for (const [x, y] of [[8, 8], [56, 8], [8, 56], [56, 56]]) g.fillRect(x - 2, y - 2, 4, 4);
          break;
      }
      const t = new this.T.CanvasTexture(c);
      t.anisotropy = 4;
      return this.tex[look] = t;
    }
    _makeInst(material, cap, shadows = true, colors = true, geo = this.box) {
      const m = new this.T.InstancedMesh(geo, material, cap);
      m.instanceMatrix.setUsage(this.T.DynamicDrawUsage);
      if (colors) m.setColorAt(0, new this.T.Color("#fff"));
      m.castShadow = m.receiveShadow = shadows;
      m.frustumCulled = false;
      return m;
    }
    _matMesh(key, need) {
      let im = this.inst[key];
      if (im && im.instanceMatrix.count >= need) return im;
      const cap = Math.max(256, 2 ** Math.ceil(Math.log2(need + 1)));
      const [kind, id] = key.split(":"), def = this.world.mats[id];
      const mat = im ? im.material : new this.T.MeshStandardMaterial({ map: this._texture(def.look), roughness: def.look === "metal" ? 0.5 : 0.9, metalness: def.look === "metal" ? 0.4 : 0 });
      if (im) {
        this.root.remove(im);
        im.dispose();
      }
      im = this._makeInst(mat, cap, true, true, this.geo[kind]);
      im.userData.mat = id;
      this.root.add(im);
      return this.inst[key] = im;
    }
    // ---------- state ----------
    setIntegrity(on) {
      this.integrity = on;
      this.dirty = true;
    }
    /** overlay(key) → css colour for every block / wall / piece (power view), or null for normal colours. */
    setOverlay(fn) {
      this.overlay = fn || null;
      this.dirty = true;
    }
    setCutaway(mode, focus, yaw) {
      const c = this.cut, moved = Math.abs(c.yaw - yaw) > 0.04 || Math.hypot(c.x - focus.x, c.y - focus.y, c.z - focus.z) > 0.2;
      if (c.mode !== mode || mode !== "up" && moved) {
        Object.assign(c, { mode, x: focus.x, y: focus.y, z: focus.z, yaw });
        this.dirty = true;
        this.decorDirty = true;
        this.vines.dirty = true;
      }
    }
    /** Floor selector: hide storeys above `level` (null = all). Visibility only. */
    setFloor(level) {
      if (this.floorLevel === level) return;
      this.floorLevel = level;
      this.dirty = true;
      this.decorDirty = true;
      this.vines.dirty = true;
    }
    hiddenAt(x, y, z) {
      if (!floorVisible(y, this.floorLevel)) return true;
      const c = this.cut;
      if (c.mode === "up") return false;
      if (y < c.y + 0.75) return false;
      if (Math.hypot(x - c.x, z - c.z) > 9) return false;
      if (c.mode === "down") return true;
      return (x - c.x) * Math.sin(c.yaw) + (z - c.z) * Math.cos(c.yaw) > -0.6;
    }
    _onChange(e) {
      Object.assign(this.vines, { dirty: true, stale: true, wait: 0.35 });
      this.dirty = true;
      for (const b of e.collapsed || []) if (b.piece) this._dropPiece(b.k);
      else this._spawnDebris(b);
      for (const d of e.fell || []) this._dropDecor(d.id);
      this.syncDecor();
      this.syncPieces();
      if (this.world.terrain.version !== this.terrainVersion) this.updateTerrain();
    }
    _dropPiece(k) {
      const g = this.pieceGroups.get(k);
      if (!g) return;
      this.pieceGroups.delete(k);
      this.root.remove(g);
      this.scene.add(g);
      this.falling.push({ g, v: 0, t: -this.falling.length * 0.08 });
    }
    _buildRoofs() {
      if (this._roofGroup) {
        this.root.remove(this._roofGroup);
        this._roofGroup.traverse((o) => o.geometry?.dispose());
      }
      this._roofGroup = new this.T.Group();
      this.root.add(this._roofGroup);
      for (const r of this.world.roofs || []) {
        const g = roofGeometry(r);
        const part = (positions, color) => {
          if (!positions.length) return;
          const geo = new this.T.BufferGeometry();
          geo.setAttribute("position", new this.T.Float32BufferAttribute(positions, 3));
          geo.computeVertexNormals();
          const m = new this.T.Mesh(geo, new this.T.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, side: this.T.DoubleSide }));
          m.castShadow = m.receiveShadow = true;
          this._roofGroup.add(m);
        };
        if (!floorVisible(r.y + 0.01, this.floorLevel)) continue;
        if (this.cut.mode === "down") continue;
        const base = new this.T.Color(r.color || "#b39a5e");
        part(g.slopes, "#" + base.getHexString());
        part(g.stripes, "#" + base.clone().multiplyScalar(0.78).getHexString());
        part(g.ends, r.wallColor || "#e4dccb");
        part(g.ridge, r.ridgeColor || "#6f4a2c");
      }
    }
    rebuild() {
      const w = this.world, counts = {}, arms = /* @__PURE__ */ new Map();
      const bump = (key) => {
        counts[key] = (counts[key] || 0) + 1;
      };
      for (const [k, c2] of w.cells) {
        if (c2.s === "thin") {
          const [x, y, z] = unK(k), a = w.armsOf(x, y, z);
          arms.set(k, a);
          bump("post:" + c2.m);
          for (let i = 0; i < a.length; i++) bump("arm:" + c2.m);
        } else bump("full:" + c2.m);
      }
      const posts = /* @__PURE__ */ new Map();
      for (const [k, c2] of w.walls) {
        const [x, y, z, a] = unEK(k);
        counts["half:" + c2.m] = (counts["half:" + c2.m] || 0) + 2;
        for (const [vx, vz] of a === 0 ? [[x, z], [x + 1, z]] : [[x, z], [x, z + 1]]) {
          const vk = K(vx, y, vz);
          if (!posts.has(vk)) {
            posts.set(vk, k);
            bump("vpost:" + c2.m);
          }
        }
      }
      const fill = {};
      for (const key of /* @__PURE__ */ new Set([...Object.keys(counts), ...Object.keys(this.inst)])) {
        const im = this._matMesh(key, counts[key] || 0);
        im.count = 0;
        fill[key] = im;
      }
      const { m4, q, v, s, c } = this, up = new this.T.Vector3(0, 1, 0), qz = new this.T.Quaternion().setFromAxisAngle(up, Math.PI / 2), qi = new this.T.Quaternion();
      const D = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const [k, cell] of w.cells) {
        const [x, y, z] = unK(k);
        const px = (x + 0.5) * CELL, py = (y + 0.5) * CELL, pz = (z + 0.5) * CELL;
        const sc = this.hiddenAt(px, py, pz) ? 0 : 1;
        if (this.overlay) c.setStyle(this.overlay(k));
        else if (this.integrity) c.setStyle(supportColor(w.ratio(k), w.grounded(k)));
        else c.setStyle(cell.p || w.mats[cell.m].color);
        const hp = w.hp.get(k);
        if (hp != null && !this.integrity && !this.overlay) c.multiplyScalar(0.55 + 0.45 * hp / w.mats[cell.m].hp);
        const put = (key, x2, z2, rot) => {
          const im = fill[key];
          m4.compose(v.set(x2, py, z2), rot, s.setScalar(sc));
          im.setMatrixAt(im.count, m4);
          im.setColorAt(im.count++, c);
        };
        if (cell.s !== "thin") {
          put("full:" + cell.m, px, pz, qi);
          continue;
        }
        put("post:" + cell.m, px, pz, qi);
        for (const a of arms.get(k)) put("arm:" + cell.m, px + D[a][0] * CELL / 4, pz + D[a][1] * CELL / 4, a < 2 ? qi : qz);
      }
      const tq = w.thin / 4;
      const tint = (k, c2, paint) => {
        if (this.overlay) this.c.setStyle(this.overlay(k));
        else if (this.integrity) this.c.setStyle(supportColor(w.ratio(k), w.grounded(k)));
        else this.c.setStyle(paint || w.mats[c2.m].color);
        const hp = w.hp.get(k);
        if (hp != null && !this.integrity && !this.overlay) this.c.multiplyScalar(0.55 + 0.45 * hp / w.mats[c2.m].hp);
      };
      const putW = (key, px, py, pz, rot, sc) => {
        const im = fill[key];
        m4.compose(v.set(px, py, pz), rot, s.setScalar(sc));
        im.setMatrixAt(im.count, m4);
        im.setColorAt(im.count++, c);
      };
      for (const [k, cw] of w.walls) {
        const [x, y, z, a] = unEK(k), py = (y + 0.5) * CELL;
        const cx = a === 0 ? (x + 0.5) * CELL : x * CELL, cz = a === 0 ? z * CELL : (z + 0.5) * CELL;
        const sc = this.hiddenAt(cx, py, cz) ? 0 : 1, rot = a === 0 ? qi : qz;
        tint(k, cw, cw.p0);
        putW("half:" + cw.m, cx - (a === 1 ? tq : 0), py, cz - (a === 0 ? tq : 0), rot, sc);
        tint(k, cw, cw.p1);
        putW("half:" + cw.m, cx + (a === 1 ? tq : 0), py, cz + (a === 0 ? tq : 0), rot, sc);
      }
      for (const [vk, ek] of posts) {
        const [vx, y, vz] = unK(vk), cw = w.walls.get(ek), px = vx * CELL, py = (y + 0.5) * CELL, pz = vz * CELL;
        tint(ek, cw, null);
        putW("vpost:" + cw.m, px, py, pz, qi, this.hiddenAt(px, py, pz) ? 0 : 1);
      }
      for (const im of Object.values(fill)) {
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
      }
      this._paintPieces();
      this._buildRoofs();
      this.dirty = false;
    }
    // ---------- ghost cells / cursor ----------
    /** scaleOf(cell) → [sx, sz] lets thin-wall previews show their real thickness. */
    ghostCells(cells, color, scaleOf) {
      const g = this._ghost, { m4, q, v, s } = this;
      g.count = 0;
      if (!cells?.length) return;
      g.material.color.setStyle(color);
      for (const cell of cells) {
        const [x, y, z, a] = cell;
        if (g.count >= 4096) break;
        if (cell.length === 4) {
          const t = this.world.thin / CELL * 1.2;
          m4.compose(a === 0 ? v.set((x + 0.5) * CELL, (y + 0.5) * CELL, z * CELL) : v.set(x * CELL, (y + 0.5) * CELL, (z + 0.5) * CELL), q.identity(), a === 0 ? s.set(1, 1, t) : s.set(t, 1, 1));
          g.setMatrixAt(g.count++, m4);
          continue;
        }
        const [sx, sz] = scaleOf ? scaleOf(cell) : [1.02, 1.02];
        m4.compose(v.set((x + 0.5) * CELL, (y + 0.5) * CELL, (z + 0.5) * CELL), q.identity(), s.set(sx, 1.02, sz));
        g.setMatrixAt(g.count++, m4);
      }
      g.instanceMatrix.needsUpdate = true;
    }
    cursorAt(cell, color = "#5fe0cc") {
      if (!cell) {
        this.cursor.visible = false;
        return;
      }
      this.cursor.visible = true;
      this.cursor.material.color.setStyle(color);
      this.cursor.position.set((cell[0] + 0.5) * CELL, (cell[1] + 0.5) * CELL, (cell[2] + 0.5) * CELL);
    }
    // ---------- decorations ----------
    syncDecor() {
      const w = this.world;
      for (const [id, g] of this.decorGroups) if (!w.decor.has(id)) {
        this.root.remove(g);
        this.decorGroups.delete(id);
      }
      for (const d of w.decor.values()) if (!this.decorGroups.has(d.id)) {
        const g = this.makeDecor(d.type);
        g.position.set(d.pos.x, d.pos.y, d.pos.z);
        g.rotation.y = d.yaw;
        g.traverse((o) => {
          o.userData.decorId = d.id;
        });
        this.root.add(g);
        this.decorGroups.set(d.id, g);
      }
      this.decorDirty = true;
    }
    _applyDecorCut() {
      for (const [id, g] of this.decorGroups) g.visible = !this.hiddenAt(g.position.x, g.position.y + 0.1, g.position.z);
      this.decorDirty = false;
    }
    ghostDecorAt(pv, type) {
      this.snapMarkers(pv && pv.near ? pv : null);
      if (!pv || !type) {
        if (this.ghostDecor) this.ghostDecor.visible = false;
        return;
      }
      if (this.ghostDecorType !== type) {
        if (this.ghostDecor) this.scene.remove(this.ghostDecor);
        this.ghostDecor = this.makeDecor(type, this.ghostDecorMat);
        this.ghostDecorType = type;
        this.ghostDecor.traverse((o) => {
          o.raycast = () => {
          };
          o.castShadow = false;
        });
        this.scene.add(this.ghostDecor);
      }
      const g = this.ghostDecor;
      g.visible = !!pv.pos;
      if (!pv.pos) return;
      g.position.set(pv.pos.x, pv.pos.y, pv.pos.z);
      g.rotation.y = pv.yaw;
      this.ghostDecorMat.color.setStyle(pv.valid ? "#7cf0d0" : "#ff3b30");
    }
    pickDecor(raycaster) {
      const hits = raycaster.intersectObjects([...this.decorGroups.values()].filter((g) => g.visible), true);
      const h = hits[0];
      if (!h) return null;
      return { decorId: h.object.userData.decorId, point: { x: h.point.x, y: h.point.y, z: h.point.z }, t: h.distance };
    }
    // GLB prop decor (core/props.js). Reuse rules, for any-device budgets:
    // one load per model file, clones share geometry + material; one texture atlas per
    // pack (every KayKit GLB embeds the identical 15.8 KB atlas — upload it once, not
    // once per prop). 'primitive' mode skips models entirely: a two-box proxy per prop.
    _makeProp(g, def, override, box) {
      const W = def.fp[0] * CELL, D = def.fp[1] * CELL;
      const proxyGroup = new this.T.Group();
      proxyGroup.visible = false;
      g.add(proxyGroup);
      const proxy = () => {
        box(W * 0.85, def.h, D * 0.85, 0, def.h / 2, 0, "#7a5232", null, proxyGroup);
        box(W * 0.9, 0.06, D * 0.9, 0, def.h + 0.03, 0, "#4b3220", null, proxyGroup);
      };
      if (this.propMode !== "glb" || !this.T.GLTFLoader) {
        proxy();
        proxyGroup.visible = true;
        return;
      }
      proxy();
      const holder = new this.T.Group();
      g.add(holder);
      if (this.lodDist > 0 && !override) this._lodProps.push({ g, holder, proxyGroup });
      const attach = (scene) => {
        const m = scene.clone(true);
        const srcNodes = [], dstNodes = [];
        scene.traverse((o) => srcNodes.push(o));
        m.traverse((o) => dstNodes.push(o));
        const nodeMap = new Map(srcNodes.map((o, i) => [o, dstNodes[i]]));
        m.traverse((o) => {
          if (o.isSkinnedMesh && o.skeleton) {
            o.bind(new this.T.Skeleton(o.skeleton.bones.map((b) => nodeMap.get(b) || b), o.skeleton.boneInverses), o.bindMatrix);
            o.frustumCulled = false;
          }
        });
        if (def.scale) m.scale.setScalar(def.scale);
        m.traverse((o) => {
          if (!o.isMesh) return;
          o.castShadow = o.receiveShadow = !override;
          if (override) {
            o.material = override;
            o.raycast = () => {
            };
          } else if (def.atlas) {
            this._atlases || (this._atlases = /* @__PURE__ */ new Map());
            if (!this._atlases.has(def.pack)) {
              const tex = new this.T.TextureLoader().load(
                this.propBase + def.atlas,
                void 0,
                void 0,
                () => {
                  this._atlasFailed = true;
                  o.material.map = null;
                  o.material.color.setStyle("#8a6a4a");
                  o.material.needsUpdate = true;
                }
              );
              tex.flipY = false;
              if (this.T.sRGBEncoding) tex.encoding = this.T.sRGBEncoding;
              this._atlases.set(def.pack, tex);
            }
            if (this._atlasFailed) {
              o.material.map = null;
              o.material.color.setStyle("#8a6a4a");
            } else o.material.map = this._atlases.get(def.pack);
            o.material.needsUpdate = true;
          }
        });
        holder.add(m);
        const id = g.children[0]?.userData?.decorId ?? holder.parent?.userData?.decorId;
        if (id != null) m.traverse((o) => {
          o.userData.decorId = id;
        });
      };
      this._modelScenes || (this._modelScenes = /* @__PURE__ */ new Map());
      const cached = this._modelScenes.get(def.model);
      if (cached) {
        attach(cached);
        return;
      }
      const ph = box(W * 0.85, def.h, D * 0.85, 0, def.h / 2, 0, "#888");
      let load = this._models.get(def.model);
      if (!load) {
        load = new Promise((res, rej) => new this.T.GLTFLoader().load(this.propBase + def.model, (gltf) => res(gltf.scene), void 0, rej));
        this._models.set(def.model, load);
      }
      load.then((scene) => {
        this._modelsReady.add(def.model);
        this._modelScenes.set(def.model, scene);
        attach(scene);
        ph.visible = false;
      }).catch(() => {
        this._modelsReady.add(def.model);
      });
    }
    /** True when a decor type can be thumbnailed truthfully (model loaded, or no model). */
    propReady(type) {
      const def = this.world.decorDefs[type];
      return !def?.model || this.propMode !== "glb" || this._modelsReady.has(def.model);
    }
    makeDecor(type, override) {
      const T2 = this.T, g = new T2.Group(), def = this.world.decorDefs[type];
      const cache2 = this._mc || (this._mc = {});
      const M = (color, glow) => {
        var _a;
        return override || (def.elec && glow ? Object.assign(new T2.MeshStandardMaterial({ color, roughness: 0.6, emissive: new T2.Color(glow), emissiveIntensity: 0 }), { userData: { elecGlow: true } }) : cache2[_a = color + (glow || "")] || (cache2[_a] = Object.assign(new T2.MeshStandardMaterial({ color, roughness: 0.85, ...glow ? { emissive: new T2.Color(glow), emissiveIntensity: 1.4 * this.glowMul } : {} }), { userData: { glow: !!glow } })));
      };
      const box = (w, h, d, x, y, z, col, glow, parent = g) => {
        const m = new T2.Mesh(new T2.BoxGeometry(w, h, d), M(col, glow));
        m.position.set(x, y, z);
        m.castShadow = m.receiveShadow = true;
        parent.add(m);
        return m;
      };
      const cyl = (r1, r2, h, x, y, z, col, glow, seg = 10) => {
        const m = new T2.Mesh(new T2.CylinderGeometry(r1, r2, h, seg), M(col, glow));
        m.position.set(x, y, z);
        m.castShadow = true;
        g.add(m);
        return m;
      };
      const cone = (r, h, x, y, z, col, glow) => {
        const m = new T2.Mesh(new T2.ConeGeometry(r, h, 7), M(col, glow));
        m.position.set(x, y, z);
        g.add(m);
        return m;
      };
      const W = (def.fp?.[0] || 1) * CELL, D = (def.fp?.[1] || 1) * CELL;
      const wood = "#7a5232", dark = "#4b3220", iron = "#3d4047", flame = "#ffb347", cloth = "#2f8f86";
      const legs = (w, d, h, t, col) => {
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(t, h, t, sx * (w / 2 - t), h / 2, sz * (d / 2 - t), col);
      };
      if (def.elec) {
        buildDevice(type, { T: T2, g, def, W, D, M, box, cyl, cone, override });
        return g;
      }
      if (def.model) {
        this._makeProp(g, def, override, box);
        return g;
      }
      switch (type) {
        case "table":
          box(W - 0.04, 0.06, D - 0.04, 0, def.h - 0.03, 0, wood);
          legs(W - 0.1, D - 0.1, def.h - 0.06, 0.07, dark);
          break;
        case "chair":
          box(0.4, 0.05, 0.4, 0, 0.45, 0, wood);
          legs(0.38, 0.38, 0.45, 0.05, dark);
          box(0.4, 0.5, 0.05, 0, 0.72, -0.18, wood);
          break;
        case "bed":
          box(W, 0.3, D, 0, 0.15, 0, dark);
          box(W - 0.1, 0.14, D - 0.15, 0, 0.37, 0.05, "#e8e1d0");
          box(W - 0.1, 0.06, D * 0.62, 0, 0.47, D * 0.17, cloth);
          box(W - 0.3, 0.1, 0.28, 0, 0.48, -D / 2 + 0.25, "#f4efe4");
          box(W, 0.8, 0.08, 0, 0.4, -D / 2 + 0.04, wood);
          break;
        case "chest":
          box(W - 0.04, 0.38, D - 0.06, 0, 0.19, 0, wood);
          box(W - 0.02, 0.12, D - 0.04, 0, 0.44, 0, dark);
          for (const x of [-W / 3, W / 3]) box(0.05, 0.5, D - 0.02, x, 0.25, 0, iron);
          break;
        case "barrel":
          cyl(0.2, 0.22, 0.9, 0, 0.45, 0, wood);
          for (const y of [0.15, 0.75]) cyl(0.225, 0.225, 0.05, 0, y, 0, iron);
          break;
        case "bookshelf": {
          box(W, def.h, 0.06, 0, def.h / 2, -D / 2 + 0.03, dark);
          for (const x of [-1, 1]) box(0.05, def.h, D, x * (W / 2 - 0.025), def.h / 2, 0, wood);
          const cols = ["#8a2f2f", "#2f5f8a", "#c9a14a", "#3f7a3f", "#6b3f7a"];
          for (let s = 0; s < 4; s++) {
            const y = 0.05 + s * 0.46;
            box(W - 0.1, 0.04, D - 0.04, 0, y, 0, wood);
            for (let b = 0; b < 7; b++) box(0.1, 0.28 + b % 3 * 0.04, D - 0.16, -W / 2 + 0.12 + b * 0.12, y + 0.18, 0, cols[(b + s) % 5]);
          }
          break;
        }
        case "rug":
          box(W - 0.08, 0.02, D - 0.08, 0, 0.01, 0, "#8e3b3b");
          box(W - 0.4, 0.022, D - 0.4, 0, 0.012, 0, "#c9a14a");
          box(W - 0.6, 0.024, D - 0.6, 0, 0.013, 0, "#8e3b3b");
          break;
        case "hearth":
          box(W, 0.2, D, 0, 0.1, 0, "#6f706b");
          box(W, 1, 0.25, 0, 0.5, -D / 2 + 0.12, "#7d7e78");
          for (const x of [-1, 1]) box(0.22, 0.8, D - 0.3, x * (W / 2 - 0.11), 0.5, 0.1, "#7d7e78");
          box(0.5, 0.08, 0.2, 0, 0.24, 0, dark);
          cone(0.2, 0.45, 0, 0.48, 0, flame, "#ff7a1a");
          break;
        case "workbench":
          box(W, 0.08, D, 0, def.h - 0.04, 0, wood);
          legs(W - 0.1, D - 0.1, def.h - 0.08, 0.08, dark);
          box(W - 0.2, 0.04, D - 0.2, 0, 0.25, 0, dark);
          box(0.16, 0.12, 0.14, W / 2 - 0.2, def.h + 0.06, 0, iron);
          break;
        case "fern":
          cyl(0.17, 0.13, 0.32, 0, 0.16, 0, "#9a5a3a");
          for (let i = 0; i < 6; i++) {
            const c = cone(0.07, 0.55, Math.cos(i) * 0.08, 0.55, Math.sin(i) * 0.08, "#3f7a3a");
            c.rotation.set(Math.sin(i) * 0.5, 0, Math.cos(i) * 0.5);
          }
          break;
        case "torch": {
          const s = box(0.05, 0.35, 0.05, 0, 0, 0.12, dark);
          s.rotation.x = 0.5;
          box(0.08, 0.06, 0.06, 0, -0.08, 0.04, iron);
          cone(0.06, 0.16, 0, 0.22, 0.21, flame, "#ff8a2a");
          break;
        }
        case "banner":
          cyl(0.025, 0.025, 0.8, 0, 0.2, 0.06, dark).rotation.z = Math.PI / 2;
          box(0.6, 1.3, 0.02, 0, -0.47, 0.07, cloth);
          box(0.2, 0.2, 0.025, 0, -0.35, 0.075, "#c9a14a");
          break;
        case "painting":
          box(0.56, 0.44, 0.04, 0, 0, 0.02, "#c9a14a");
          box(0.48, 0.36, 0.045, 0, 0, 0.02, "#3c6e8f");
          box(0.48, 0.12, 0.05, 0, -0.12, 0.02, "#4f7a3a");
          break;
        case "wallshelf":
          box(0.46, 0.04, 0.2, 0, 0, 0.1, wood);
          for (const x of [-0.16, 0.16]) box(0.03, 0.12, 0.14, x, -0.07, 0.07, iron);
          break;
        case "lantern":
          cyl(0.01, 0.01, 0.25, 0, -0.12, 0, iron, null, 4);
          box(0.16, 0.24, 0.16, 0, -0.38, 0, iron);
          box(0.12, 0.18, 0.12, 0, -0.38, 0, "#ffd27a", "#ffb840");
          break;
        case "chandelier":
          cyl(0.01, 0.01, 0.4, 0, -0.2, 0, iron, null, 4);
          {
            const ring = new T2.Mesh(new T2.TorusGeometry(0.35, 0.025, 6, 20), M(iron));
            ring.rotation.x = Math.PI / 2;
            ring.position.y = -0.45;
            g.add(ring);
          }
          for (let i = 0; i < 6; i++) {
            const a = i / 6 * Math.PI * 2;
            cyl(0.02, 0.02, 0.1, Math.cos(a) * 0.35, -0.38, Math.sin(a) * 0.35, "#efe6cf");
            cone(0.02, 0.06, Math.cos(a) * 0.35, -0.3, Math.sin(a) * 0.35, flame, "#ffb840");
          }
          break;
        case "candle":
          cyl(0.035, 0.035, 0.15, 0, 0.075, 0, "#efe6cf");
          cone(0.018, 0.05, 0, 0.18, 0, flame, "#ffb840");
          break;
        case "mug":
          cyl(0.045, 0.04, 0.11, 0, 0.055, 0, "#8a6a4a");
          box(0.015, 0.06, 0.035, 0.055, 0.06, 0, "#8a6a4a");
          break;
        case "books":
          box(0.2, 0.04, 0.14, 0, 0.02, 0, "#8a2f2f");
          box(0.18, 0.04, 0.13, 0.01, 0.06, 0, "#2f5f8a");
          box(0.19, 0.04, 0.14, -0.01, 0.1, 0, "#c9a14a");
          break;
        case "pot":
          cyl(0.07, 0.055, 0.12, 0, 0.06, 0, "#9a5a3a");
          for (let i = 0; i < 4; i++) cone(0.04, 0.2, Math.cos(i * 1.6) * 0.03, 0.2, Math.sin(i * 1.6) * 0.03, "#3f7a3a");
          break;
        default:
          box(W, def.h || 0.5, D, 0, (def.h || 0.5) / 2, 0, "#888");
      }
      return g;
    }
    /** Flame/lamp emissive strength (day/night rigs drive this). */
    setGlow(mul) {
      this.glowMul = mul;
      for (const m of Object.values(this._mc || {})) if (m.userData.glow) m.emissiveIntensity = 1.4 * mul;
    }
    /** Light sources from glowing decorations, for a lamp-light pool. */
    glowSources() {
      const out = [], up = { floor: 0.55, wall: 0.25, ceiling: -0.4, surface: 0.22 };
      for (const d of this.world.decor.values()) {
        const def = this.world.decorDefs[d.type];
        if (!def.glow) continue;
        if (def.elec && !(this.lightOn?.(d.id) ?? true)) continue;
        const g = this.decorGroups.get(d.id);
        if (g && !g.visible) continue;
        out.push({ x: d.pos.x + Math.sin(d.yaw) * (def.rule === "wall" ? 0.25 : 0), y: d.pos.y + up[def.rule], z: d.pos.z + Math.cos(d.yaw) * (def.rule === "wall" ? 0.25 : 0), color: def.glow });
      }
      return out;
    }
    // ---------- vines ----------
    /** Hanging vines along wall tops, rims and ceiling edges (core/Vines.js, the rules Iron Sparrow grows
        them by). level: the building file's "vines" (0..2); seed: any integer. One merged, alpha-tested mesh. */
    setVines({ on = this.vines.on, level = this.vines.level, seed = this.vines.seed } = {}) {
      const v = this.vines;
      if (on === v.on && level === v.level && seed === v.seed) return;
      Object.assign(v, { on, level, seed, dirty: true, stale: true, wait: 0 });
      if (v.mesh) v.mesh.visible = on;
    }
    _vineTexture() {
      if (this._vineTex) return this._vineTex;
      const s = 128, c = document.createElement("canvas");
      c.width = c.height = s;
      const g = c.getContext("2d");
      let seed = 7;
      const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
      for (let i = 0; i < 9; i++) {
        let x = (i + 0.3 + r() * 0.4) * s / 9, y = 0;
        const end = s * (0.55 + r() * 0.45);
        g.strokeStyle = "rgba(70,90,40,1)";
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x, 0);
        while (y < end) {
          y += 6;
          x += (r() - 0.5) * 5;
          g.lineTo(x, y);
          if (r() < 0.8) {
            g.save();
            g.translate(x, y);
            g.rotate((r() - 0.5) * 2.4);
            g.fillStyle = `hsl(${88 + r() * 30},${40 + r() * 20}%,${30 + r() * 22}%)`;
            g.beginPath();
            g.ellipse(4 * (r() < 0.5 ? -1 : 1), 0, 6, 3.2, 0, 0, Math.PI * 2);
            g.fill();
            g.restore();
          }
        }
        g.stroke();
      }
      const t = new this.T.CanvasTexture(c);
      t.wrapS = this.T.RepeatWrapping;
      t.anisotropy = 4;
      return this._vineTex = t;
    }
    _buildVines() {
      const T2 = this.T, v = this.vines;
      v.dirty = false;
      if (v.stale) {
        v.strips = previewWorldVines(this.world, { level: v.level, seed: v.seed });
        v.stale = false;
      }
      const strips = v.strips.filter((st) => !this.hiddenAt(st.x, st.y - 0.1, st.z));
      v.count = strips.length;
      const pos = [], nor = [], uv = [], col = [], idx = [];
      for (const st of strips) {
        const th = Math.atan2(st.nx, st.nz), ct = Math.cos(th), sn = Math.sin(th), ph = (st.x + st.z) * 3, base = pos.length / 3;
        const n = Math.sin(st.x * 12.9898 + st.z * 78.233 + st.y) * 43758.5453, f = n - Math.floor(n);
        const tint = new T2.Color().setHSL(0.23 + f * 0.05, 0.28, 0.66 + (n * 7 - Math.floor(n * 7)) * 0.3);
        for (let j = 0; j <= 3; j++) for (let i = 0; i <= 1; i++) {
          let ly = -j / 3 * st.len;
          const lx = (i - 0.5) * st.w * (0.75 + 0.25 * Math.sin(ly * 2 + ph));
          if (j === 3) ly += (0.5 + 0.5 * Math.sin(lx * 5 + ph)) * Math.min(0.5, st.len * 0.3);
          pos.push(st.x + lx * ct, st.y + ly, st.z - lx * sn);
          nor.push(st.nx, 0, st.nz);
          uv.push(i * st.w / 1.5, 1 + ly / 3);
          col.push(tint.r, tint.g, tint.b);
        }
        for (let j = 0; j < 3; j++) {
          const a = base + j * 2;
          idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
        }
      }
      if (!v.mesh) {
        v.mesh = new T2.Mesh(new T2.BufferGeometry(), new T2.MeshStandardMaterial({ map: this._vineTexture(), vertexColors: true, alphaTest: 0.5, side: T2.DoubleSide, roughness: 0.95 }));
        v.mesh.castShadow = true;
        v.mesh.raycast = () => {
        };
        this.scene.add(v.mesh);
      }
      const g = new T2.BufferGeometry();
      g.setAttribute("position", new T2.Float32BufferAttribute(pos, 3));
      g.setAttribute("normal", new T2.Float32BufferAttribute(nor, 3));
      g.setAttribute("uv", new T2.Float32BufferAttribute(uv, 2));
      g.setAttribute("color", new T2.Float32BufferAttribute(col, 3));
      g.setIndex(idx);
      v.mesh.geometry.dispose();
      v.mesh.geometry = g;
      v.mesh.visible = v.on;
    }
    // ---------- debris ----------
    _spawnDebris(b) {
      if (this.debris.length >= 2048) return;
      const r = () => Math.random() - 0.5;
      this.debris.push({ p: b.w ? [...b.w] : [(b.x + 0.5) * CELL, (b.y + 0.5) * CELL, (b.z + 0.5) * CELL], s: b.edge != null ? b.edge === 0 ? [1, 1, 0.3] : [0.3, 1, 1] : [1, 1, 1], v: [r() * 1.5, r(), r() * 1.5], a: [r() * 4, r() * 4, r() * 4], t: -Math.min(0.6, this.debris.length * 4e-3), col: b.p || this.world.mats[b.m].color });
    }
    _dropDecor(id) {
      const g = this.decorGroups.get(id);
      if (!g) return;
      this.decorGroups.delete(id);
      this.root.remove(g);
      this.scene.add(g);
      this.falling.push({ g, v: 0, t: 0 });
    }
    update(dt, camPos) {
      if (this.dirty) this.rebuild();
      if (this.lodDist > 0 && camPos && this._lodProps.length) {
        this._lodProps = this._lodProps.filter((e2) => e2.g.parent);
        for (const e2 of this._lodProps) {
          e2.holder.getWorldPosition(this.v);
          const far = lodFar(this.v.distanceTo(camPos), this.lodDist);
          e2.holder.visible = !far;
          e2.proxyGroup.visible = far;
        }
      }
      if (this._markers?.visible) {
        for (const o of this._markers.children) if (o.userData.spin) o.rotation.y += dt * 1.6;
      }
      if (this.decorDirty) this._applyDecorCut();
      if (this.vines.dirty && this.vines.on && (this.vines.wait -= dt) <= 0) this._buildVines();
      const im = this._debris, { m4, q, v, s, c } = this, e = new this.T.Euler();
      for (let i = this.debris.length - 1; i >= 0; i--) {
        const d = this.debris[i];
        d.t += dt;
        if (d.t < 0) continue;
        d.v[1] -= 14 * dt;
        for (let j = 0; j < 3; j++) d.p[j] += d.v[j] * dt;
        const gy = this.world.terrain.heightAt(d.p[0], d.p[2]) + 0.25;
        if (d.p[1] < gy) {
          d.p[1] = gy;
          d.v[1] *= -0.25;
          d.v[0] *= 0.6;
          d.v[2] *= 0.6;
        }
        if (d.t > 1.6) this.debris.splice(i, 1);
      }
      im.count = 0;
      for (const d of this.debris) {
        const k = d.t < 0 ? 0 : d.t;
        q.setFromEuler(e.set(d.a[0] * k, d.a[1] * k, d.a[2] * k));
        const f = Math.max(0.01, 1 - Math.max(0, k - 0.9) / 0.7);
        m4.compose(v.set(...d.p), q, s.set(d.s[0] * f, d.s[1] * f, d.s[2] * f));
        im.setMatrixAt(im.count, m4);
        im.setColorAt(im.count++, c.setStyle(d.col));
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      for (let i = this.falling.length - 1; i >= 0; i--) {
        const f = this.falling[i];
        f.t += dt;
        if (f.t < 0) continue;
        f.v -= 12 * dt;
        f.g.position.y += f.v * dt;
        f.g.rotation.z += dt * 1.5;
        f.g.scale.setScalar(Math.max(0.01, 1 - Math.max(0, f.t - 0.6) / 0.6));
        if (f.t > 1.2) {
          this.scene.remove(f.g);
          this.falling.splice(i, 1);
        }
      }
    }
  };

  // adapters/three/ThreePawn.js
  var AX = { x: [1, 0, 0], z: [0, 0, 1] };
  var ThreePawn = class {
    constructor({ THREE, scene, url, gltf, height = 1.8 }) {
      this.T = THREE;
      this.scene = scene;
      this.height = height;
      this.group = new THREE.Group();
      this.group.visible = false;
      scene.add(this.group);
      this.bones = {};
      this.rest = /* @__PURE__ */ new Map();
      this.loaded = false;
      this.tq = new THREE.Quaternion();
      this.tq2 = new THREE.Quaternion();
      this.ta = new THREE.Vector3();
      this.tv = new THREE.Vector3();
      const beamG = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 1, 0)]);
      this.beam = new THREE.Line(beamG, new THREE.LineBasicMaterial({ color: "#7ff3e2", transparent: true, opacity: 0.8 }));
      this.beam.visible = false;
      this.beam.frustumCulled = false;
      scene.add(this.beam);
      this.spark = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: "#b9fff6" }));
      this.spark.visible = false;
      scene.add(this.spark);
      if (gltf && THREE.GLTFLoader) new THREE.GLTFLoader().parse(JSON.stringify(gltf), "", (g) => this._setModel(g.scene), () => this._fallback());
      else if (url && THREE.GLTFLoader) new THREE.GLTFLoader().load(url, (g) => this._setModel(g.scene), void 0, () => this._fallback());
      else this._fallback();
    }
    _setModel(model) {
      const T2 = this.T, box = new T2.Box3().setFromObject(model), h = box.getSize(new T2.Vector3()).y;
      this.scale = this.height / h;
      model.scale.setScalar(this.scale);
      model.position.y = -box.min.y * this.scale;
      model.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = true;
          o.receiveShadow = true;
          o.frustumCulled = false;
        }
        if (o.isBone) {
          const n = o.name.replace(/^mixamorig:?/, "");
          this.bones[n] = o;
          this.rest.set(o, o.quaternion.clone());
        }
      });
      this.model = model;
      this.group.add(model);
      const hand = this.bones.RightHand;
      if (hand) {
        const hm = new T2.Group(), wood = new T2.MeshStandardMaterial({ color: "#6b4a2e" }), iron = new T2.MeshStandardMaterial({ color: "#4a4f57", metalness: 0.4, roughness: 0.5 });
        const shaft = new T2.Mesh(new T2.BoxGeometry(0.035, 0.42, 0.035), wood);
        shaft.position.y = 0.12;
        hm.add(shaft);
        const head = new T2.Mesh(new T2.BoxGeometry(0.16, 0.07, 0.07), iron);
        head.position.y = 0.32;
        hm.add(head);
        hm.scale.setScalar(1 / this.scale);
        hm.rotation.z = -Math.PI / 2;
        hand.add(hm);
        this.hammer = hm;
      }
      this.loaded = true;
    }
    _fallback() {
      const T2 = this.T, m = new T2.MeshStandardMaterial({ color: "#c8a774" }), d = new T2.MeshStandardMaterial({ color: "#2b2b2e" });
      const body = new T2.Mesh(new T2.CylinderGeometry(0.22, 0.2, 0.8, 10), m);
      body.position.y = 1.05;
      this.group.add(body);
      const head = new T2.Mesh(new T2.SphereGeometry(0.15, 12, 10), d);
      head.position.y = 1.62;
      this.group.add(head);
      for (const x of [-0.11, 0.11]) {
        const l = new T2.Mesh(new T2.BoxGeometry(0.12, 0.65, 0.14), m);
        l.position.set(x, 0.33, 0);
        this.group.add(l);
      }
      this.loaded = true;
    }
    /** Rotate a bone about a model-space axis through its joint, on top of its rest pose. */
    _turn(name, axis, angle, extra) {
      const b = this.bones[name];
      if (!b) return;
      const T2 = this.T, P8 = this.tq, Q = this.tq2;
      b.parent.updateWorldMatrix(true, false);
      b.parent.getWorldQuaternion(P8);
      this.group.getWorldQuaternion(Q);
      P8.premultiply(Q.invert());
      const D = new T2.Quaternion().setFromAxisAngle(this.ta.set(...axis), angle);
      if (extra) D.multiply(new T2.Quaternion().setFromAxisAngle(this.ta.set(...extra[0]), extra[1]));
      const Pi = P8.clone().invert();
      b.quaternion.copy(Pi.multiply(D).multiply(P8).multiply(this.rest.get(b)));
    }
    _pose(state, ph) {
      if (!this.bones.Hips) return;
      for (const [b, q] of this.rest) b.quaternion.copy(q);
      const s = Math.sin(ph), walk = state === "walk", build = state === "build";
      this._turn("LeftArm", AX.z, -1.25 + (walk ? 0 : 0.05));
      this._turn("RightArm", AX.z, 1.25);
      if (walk) {
        this._turn("LeftUpLeg", AX.x, -0.55 * s);
        this._turn("RightUpLeg", AX.x, 0.55 * s);
        this._turn("LeftLeg", AX.x, 0.7 * Math.max(0, s));
        this._turn("RightLeg", AX.x, 0.7 * Math.max(0, -s));
        this._turn("LeftArm", AX.z, -1.25, [AX.x, 0.45 * s]);
        this._turn("RightArm", AX.z, 1.25, [AX.x, -0.45 * s]);
        this._turn("Spine", AX.x, 0.06);
      } else if (build) {
        const hit = Math.pow(Math.max(0, Math.sin(ph)), 0.6);
        this._turn("Spine", AX.x, 0.18);
        this._turn("RightArm", AX.z, 0.55, [AX.x, -1.2 + 0.95 * hit]);
        this._turn("RightForeArm", AX.x, -0.9 + 0.6 * hit);
        this._turn("LeftArm", AX.z, -0.9, [AX.x, -0.6]);
        this._turn("LeftUpLeg", AX.x, -0.25);
        this._turn("LeftLeg", AX.x, 0.35);
      } else {
        this._turn("Spine", AX.x, Math.sin(performance.now() / 900) * 0.02);
      }
    }
    /** pawn = PawnBuilder; target = world point being worked on (or null). */
    update(pawn, target, visible = true) {
      this.group.visible = visible && this.loaded;
      if (!this.group.visible) {
        this.beam.visible = this.spark.visible = false;
        return;
      }
      this.group.position.set(pawn.pos.x, pawn.pos.y, pawn.pos.z);
      let dy = pawn.yaw - this.group.rotation.y;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      this.group.rotation.y += dy * 0.25;
      this._pose(pawn.state, pawn.phase);
      const building = pawn.state === "build" && target;
      this.beam.visible = this.spark.visible = !!building;
      if (building) {
        const hand = this.bones.RightHand, hp = this.tv;
        if (hand) hand.getWorldPosition(hp);
        else hp.set(pawn.pos.x, pawn.pos.y + 1.2, pawn.pos.z);
        const a = this.beam.geometry.attributes.position;
        a.setXYZ(0, hp.x, hp.y, hp.z);
        a.setXYZ(1, target.x, target.y, target.z);
        a.needsUpdate = true;
        this.beam.material.opacity = 0.45 + 0.4 * Math.abs(Math.sin(pawn.phase * 1.7));
        this.spark.position.set(target.x, target.y, target.z);
        this.spark.scale.setScalar(0.6 + 0.6 * Math.abs(Math.sin(pawn.phase * 2.3)));
      }
    }
  };

  // demo/seed.js
  function shapeTerrain(T2) {
    const hash = (i, j) => {
      const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
      return s - Math.floor(s);
    };
    const noise = (x, z) => {
      const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, f = (t) => t * t * (3 - 2 * t);
      const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
      return (a * (1 - f(u)) + b * f(u)) * (1 - f(v)) + (c * (1 - f(u)) + d * f(u)) * f(v);
    };
    for (let id = 0; id < T2.h.length; id++) {
      const [x, z] = T2.pos(id), dx = x - 6, dz = z - 2.5, r = Math.hypot(dx * 0.85, dz);
      const fall = Math.min(1, Math.max(0, (r - 15) / 14));
      T2.h[id] = fall * fall * (noise(x / 9, z / 9) * 4.5 + noise(x / 3.5, z / 3.5) * 0.9 - 0.6);
      const n = noise(x / 2.2 + 50, z / 2.2);
      T2.layer[id] = T2.h[id] > 2.6 ? 3 : n > 0.72 && r > 9 ? 5 : 0;
    }
    for (let id = 0; id < T2.h.length; id++) {
      const [x, z] = T2.pos(id);
      if (x > -3.5 && x < 6.6 && z > -0.6 && z < 5.6) T2.layer[id] = 1;
      const pz = z - 5.2;
      if (pz > 0 && pz < 20 && Math.abs(x - (3.3 + Math.sin(pz / 4) * 1.3)) < 0.75) T2.layer[id] = 4;
      if (Math.hypot(x - 17, z + 6) < 3.2) {
        T2.h[id] = Math.min(T2.h[id], -0.35 + Math.hypot(x - 17, z + 6) * 0.1);
        T2.layer[id] = 2;
      }
    }
    T2.version++;
  }
  function buildSeed(w) {
    shapeTerrain(w.terrain);
    const r = (a, b) => {
      const o = [];
      for (let i = a; i <= b; i++) o.push(i);
      return o;
    };
    const X1 = 11, Z1 = 9, H2 = 6;
    const room = w.roomEdges([0, 0, 0], [X1, 0, Z1], H2);
    w.place(room.filter((c) => c.length === 3), "stone");
    w.place(room.filter((c) => c.length === 4), "plaster");
    const corner = [], plate = [];
    for (const y of r(1, H2)) corner.push([0, y, 0, 0], [X1, y, 0, 0], [0, y, Z1 + 1, 0], [X1, y, Z1 + 1, 0], [0, y, 0, 1], [0, y, Z1, 1], [X1 + 1, y, 0, 1], [X1 + 1, y, Z1, 1]);
    for (const x of r(0, X1)) plate.push([x, H2, 0, 0], [x, H2, Z1 + 1, 0]);
    for (const z of r(0, Z1)) plate.push([0, H2, z, 1], [X1 + 1, H2, z, 1]);
    w.replace([...corner, ...plate], "core");
    const low = room.filter((c) => c.length === 4 && c[1] <= 2);
    w.paint(low.filter((c) => c[3] === 0 && c[2] === 0 || c[3] === 1 && c[0] === 0), "#7a5a3e", 1);
    w.paint(low.filter((c) => c[3] === 0 && c[2] === Z1 + 1 || c[3] === 1 && c[0] === X1 + 1), "#7a5a3e", 0);
    const roof = [], gable = [];
    for (let i = 0; i <= 5; i++) for (const x of r(-1, X1 + 1)) roof.push([x, H2 + 1 + i, -1 + i], [x, H2 + 1 + i, i], [x, H2 + 1 + i, Z1 + 1 - i], [x, H2 + 1 + i, Z1 - i]);
    for (let i = 0; i <= 4; i++) for (const x of [0, X1 + 1]) for (const z of r(i, Z1 - i)) gable.push([x, H2 + 1 + i, z, 1]);
    w.place(roof, "thatch");
    w.place(gable, "plaster");
    w.carve(w.edgeRun([6, 1, Z1 + 1, 0], 2, 4));
    for (const x of [3, 9]) w.carve(w.edgeRun([x, 3, Z1 + 1, 0], 2, 2));
    for (const z of [3, 7]) w.carve(w.edgeRun([X1 + 1, 3, z, 1], 2, 2));
    w.carve(w.edgeRun([0, 3, 5, 1], 2, 2));
    const floor2 = (type, x, z, rot = 0) => w.placeDecor(w.decorPreview(type, { cell: [x, 0, z], normal: [0, 1, 0], point: { x: x * 0.5, y: 0.5, z: z * 0.5 } }, rot));
    const table = floor2("table", 3, 5);
    floor2("chair", 1, 4, 1);
    floor2("chair", 1, 5, 1);
    floor2("rug", 6, 5);
    floor2("bed", 9, 2);
    floor2("hearth", 5, 1);
    floor2("bookshelf", 9, 9);
    floor2("barrel", 11, 6);
    floor2("fern", 0, 9);
    const on = (type, parent, x, z) => parent && w.placeDecor(w.decorPreview(type, { cell: [0, 0, 0], normal: [0, 1, 0], point: { x, y: 0, z }, decorId: parent.id }));
    on("candle", table, 1.35, 2.4);
    on("mug", table, 1.7, 2.7);
    on("books", table, 1.65, 2.25);
    const wall2 = (type, edge, n2) => w.placeDecor(w.decorPreview(type, { edge, cell: [0, 0, 0], normal: n2, point: { x: 0, y: 0, z: 0 } }));
    wall2("torch", [0, 4, 3, 1], [1, 0, 0]);
    wall2("torch", [X1 + 1, 4, 5, 1], [-1, 0, 0]);
    wall2("painting", [5, 4, 0, 0], [0, 0, 1]);
    wall2("wallshelf", [2, 4, 0, 0], [0, 0, 1]);
    wall2("torch", [4, 4, Z1 + 1, 0], [0, 0, 1]);
    wall2("banner", [8, 5, Z1 + 1, 0], [0, 0, 1]);
    w.placeDecor(w.decorPreview("chandelier", { cell: [6, 11, 5], normal: [0, -1, 0], point: { x: 0, y: 0, z: 0 } }));
    const Q = Math.PI / 2;
    const piece = (defId, m, x, y, z, yaw = 0) => {
      const pv = w.evaluatePiece(defId, m, { x, y, z }, yaw);
      return pv.valid ? w.placePiece(pv) : null;
    };
    for (const z of [0.1, 2, 3.9]) piece("pole", "core", -2.3, 1, z);
    piece("beam", "core", -2.3, 2.1, 1.05, Q);
    piece("beam", "core", -2.3, 2.1, 2.95, Q);
    piece("roof26", "wood", -1.2, 2.72, 1.05, Q);
    piece("roof26", "wood", -1.2, 2.72, 2.95, Q);
    piece("floor", "wood", -1.2, 0.1, 1.05);
    piece("floor", "wood", -1.2, 0.1, 2.95);
    const crate = w.decorPreview("chest", { piece: null, ground: true, cell: [0, 0, 0], normal: [0, 1, 0], point: { x: -1.3, y: 0.2, z: 2.1 } }, 1);
    if (crate.valid) w.placeDecor(crate);
    w.place(r(0, 7).map((y) => [18, y, 4]), "stone");
    w.place(r(19, 34).map((x) => [x, 7, 4]), "wood");
    const n = [0, 1, 0], E = [1, 0, 0], Wi = [-1, 0, 0], S2 = [0, 0, -1];
    const wire = (a, b, nn) => {
      const pv = w.wirePreview(w.wireLine(a, b, nn), nn);
      if (pv.valid) w.placeWires(pv);
      return pv;
    };
    const yard = (type, x, z, rot = 0) => w.placeDecor(w.decorPreview(type, { ground: true, cell: [0, -1, 0], normal: n, point: { x, y: 0, z } }, rot));
    wire([12, 0, 1], [19, 0, 1], n);
    yard("generator", 7.25, 1.25);
    yard("battery", 8.25, 1.25);
    yard("solar", 9.25, 1.25);
    yard("floodlight", 9.75, 0.25);
    yard("chargepad", 10.75, 0.75);
    wire([12, 1, 1], [12, 2, 1], E);
    w.setWired([[X1 + 1, 1, 1, 1]]);
    wire([X1, 1, 1], [X1, 5, 1], Wi);
    wall2("breaker", [X1 + 1, 5, 2, 1], Wi);
    wire([X1, 5, 3], [X1, 5, 5], Wi);
    wall2("switch", [X1 + 1, 5, 6, 1], Wi);
    wire([X1, 5, 7], [X1, 5, Z1], Wi);
    wire([0, 5, Z1], [X1 - 1, 5, Z1], S2);
    for (const x of [2, 9]) wall2("walllamp", [x, 5, Z1 + 1, 0], S2);
    w.undoStack.length = 0;
    w.redoStack.length = 0;
    return w;
  }

  // demo/showcase.js
  function buildShowcase(w, ox = 42, oz = 0) {
    const X1 = ox + 11, Z1 = oz + 9, H2 = 6;
    const room = w.roomEdges([ox, 0, oz], [X1, 0, Z1], H2);
    w.place(room.filter((c) => c.length === 3), "stone");
    w.place(room.filter((c) => c.length === 4), "plaster");
    w.carve(w.edgeRun([ox + 6, 1, Z1 + 1, 0], 2, 4));
    for (const x of [ox + 3, ox + 9]) w.carve(w.edgeRun([x, 3, Z1 + 1, 0], 2, 2));
    w.setRoofs([...w.roofs || [], {
      kind: "gable",
      x0: ox * 0.5,
      z0: oz * 0.5,
      x1: (X1 + 1) * 0.5,
      z1: (Z1 + 1) * 0.5,
      y: (H2 + 1) * 0.5,
      pitch: 45,
      overhang: 0.3,
      color: "#9c5a44"
    }]);
    const floor2 = (type, x, z, rot = 0) => w.placeDecor(w.decorPreview(
      type,
      { cell: [ox + x, 0, oz + z], normal: [0, 1, 0], point: { x: (ox + x) * 0.5, y: 0.5, z: (oz + z) * 0.5 } },
      rot
    ));
    floor2("propBed", 9, 2);
    floor2("propTableLong", 3, 5);
    floor2("propChair", 1, 5, 1);
    floor2("propStool", 1, 4, 1);
    floor2("propChest", 11, 1);
    floor2("propBarrel", 11, 6);
    floor2("propCrate", 10, 8);
    floor2("propShelf", 5, 0);
    floor2("propCandles", 6, 8);
    floor2("propCoinStack", 8, 8);
    floor2("hearth", 5, 1);
    floor2("rug", 6, 5);
    floor2("bookshelf", 9, 9);
    const wall2 = (type, edge, n) => w.placeDecor(w.decorPreview(type, { edge, cell: [0, 0, 0], normal: n, point: { x: 0, y: 0, z: 0 } }));
    wall2("torch", [ox, 4, oz + 3, 1], [1, 0, 0]);
    wall2("banner", [ox + 8, 5, Z1 + 1, 0], [0, 0, 1]);
    wall2("painting", [ox + 5, 4, oz, 0], [0, 0, 1]);
    const piece = (defId, x, y, z, yaw = 0) => {
      const pv = w.piecePreview(defId, "core", { x, y, z }, yaw, { snap: "grid" });
      if (pv?.valid) w.placePiece(pv);
    };
    piece("pole", (ox + 2) * 0.5, 0, (Z1 + 3) * 0.5);
    piece("pole", (ox + 10) * 0.5, 0, (Z1 + 3) * 0.5);
    piece("beam", (ox + 6) * 0.5, 2, (Z1 + 3) * 0.5);
    const fence = [];
    for (let x = ox + 2; x <= ox + 10; x++) if (x !== ox + 6) fence.push([x, 0, Z1 + 3]);
    for (let z = Z1 + 1; z <= Z1 + 3; z++) fence.push([ox + 2, 0, z], [ox + 10, 0, z]);
    w.place(fence, "core");
    return { x: (ox + 6) * 0.5, z: (oz + 5) * 0.5 };
  }

  // demo/cave.js
  var LAYER = { grass: 0, dirt: 1, sand: 2, stone: 3, path: 4, moss: 5 };
  function shapeCaveTerrain(T2, cx, fz) {
    const hash = (i, j) => {
      const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
      return s - Math.floor(s);
    };
    for (let id = 0; id < T2.h.length; id++) {
      const [x, z] = T2.pos(id), dx = x - cx, dz = z - fz;
      if (Math.abs(dx) > 14 || dz < -16 || dz > 16) continue;
      let h = 0;
      const side = Math.max(0, Math.abs(dx) - 3.2), back = Math.max(0, -dz);
      if (dz < 1) h = Math.min(6.5, back * 0.5 + side * side * 0.09) * (Math.abs(dx) < 2.6 && dz > -10 ? 0 : 1);
      else h = Math.min(2.2, side * side * 0.06) * Math.max(0, 1 - dz / 14);
      for (const s of [-1, 1]) {
        const d = Math.hypot(dx - s * 3.7, (dz - 1.7) * 1.25);
        h += 1.15 * Math.exp(-(d * d) / 3.2);
      }
      if (Math.abs(dx) < 1.9 && dz > -1) h = Math.min(h, 0.04);
      T2.h[id] = h + (h > 0.3 ? hash(Math.round(x * 2), Math.round(z * 2)) * 0.14 : 0);
      T2.layer[id] = Math.abs(dx) < 1.9 && dz > -1 ? LAYER.dirt : h > 0.35 && dz > -0.5 && Math.abs(dx) < 6 ? LAYER.dirt : LAYER.moss;
    }
    T2.version++;
  }
  function buildCaveEntrance(w, ox = -42, oz = -26) {
    const cx = (ox + 19 / 2) * 0.5, fz = (oz + 5) * 0.5;
    shapeCaveTerrain(w.terrain, cx, fz);
    const placed = [];
    const put = (type, x0, z0, y = 0, rot = 0) => {
      const fp = rot & 1 ? [CAVE_PROPS[type].fp[1], CAVE_PROPS[type].fp[0]] : CAVE_PROPS[type].fp;
      const pv = w.decorPreview(type, {
        ground: true,
        cell: [x0, Math.floor(y / 0.5), z0],
        normal: [0, 1, 0],
        point: { x: (x0 + fp[0] / 2) * 0.5, y, z: (z0 + fp[1] / 2) * 0.5 }
      }, rot);
      const d = pv.valid ? w.placeDecor(pv) : null;
      if (d) placed.push(type);
      return d;
    };
    put("caveTunnel", ox + 5, oz - 14);
    put("caveFacade", ox, oz);
    put("caveVines", ox + 1, oz + 5);
    const ground = (type, x0, z0, rot = 0) => {
      const fp = rot & 1 ? [CAVE_PROPS[type].fp[1], CAVE_PROPS[type].fp[0]] : CAVE_PROPS[type].fp;
      return put(type, x0, z0, Math.max(0, w.terrain.heightAt((x0 + fp[0] / 2) * 0.5, (z0 + fp[1] / 2) * 0.5) - 0.08), rot);
    };
    for (const fx of [ox, ox + 5, ox + 10, ox + 15]) put("fernCluster", fx, oz + 1, 5.25);
    ground("fernCluster", ox - 5, oz + 2);
    ground("fernCluster", ox + 19, oz + 2);
    ground("fernCluster", ox - 7, oz + 7);
    ground("fernCluster", ox + 21, oz + 7);
    ground("fernCluster", ox - 4, oz + 11);
    ground("fernCluster", ox + 20, oz + 11);
    ground("mossBoulder", ox - 3, oz + 6);
    ground("mossBoulder", ox + 19, oz + 6, 1);
    ground("mossBoulder", ox - 8, oz + 12, 1);
    ground("mossBoulder", ox + 24, oz + 12);
    w.markers = w.markers.filter((m) => m.building !== "cave-entrance");
    w.markers.push({ kind: "entrance", x: cx, y: 0, z: fz + 0.5, building: "cave-entrance" });
    const tris = placed.reduce((n, t) => n + CAVE_PROPS[t].tris, 0);
    return { x: cx, z: fz + 3, tris, placed };
  }

  // demo/ruin.js
  var DEFS = { ...RUIN_PROPS, ...CAVE_PROPS };
  var LAYER2 = { grass: 0, dirt: 1, sand: 2, stone: 3, path: 4, moss: 5 };
  function shapeRuinTerrain(T2) {
    for (let id = 0; id < T2.h.length; id++) {
      const [x, z] = T2.pos(id);
      if (Math.abs(x) > 13 || z < 16 || z > 37) continue;
      T2.h[id] = 0;
      T2.layer[id] = Math.abs(x) < 6.5 && z > 19 && z < 34 ? LAYER2.moss : LAYER2.grass;
    }
    T2.version++;
  }
  function buildRuinCourtyard(w) {
    shapeRuinTerrain(w.terrain);
    const placed = [];
    const put = (type, x0, z0, y = 0, rot = 0) => {
      const fp = rot & 1 ? [DEFS[type].fp[1], DEFS[type].fp[0]] : DEFS[type].fp;
      const pv = w.decorPreview(type, {
        ground: true,
        cell: [x0, Math.floor(y / 0.5), z0],
        normal: [0, 1, 0],
        point: { x: (x0 + fp[0] / 2) * 0.5, y, z: (z0 + fp[1] / 2) * 0.5 }
      }, rot);
      const d = pv.valid ? w.placeDecor(pv) : null;
      if (d) placed.push(type);
      return d;
    };
    put("ruinDais", -4, 48);
    put("ruinGoldenStatue", -1, 51, 0.44);
    put("ruinArch", -4, 40);
    put("ruinStairs", -3, 42);
    const rows = [56, 60, 64];
    rows.forEach((z0, i) => {
      put(i % 2 ? "ruinFloorFlag" : "ruinFloorGrid", -4, z0);
      put(i % 2 ? "ruinFloorGrid" : "ruinFloorFlag", 0, z0);
    });
    for (const z0 of [56, 64]) for (const x0 of [-12, -8, 4, 8]) put("ruinGrassTile", x0, z0);
    put("ruinColumn", -11, 50);
    put("ruinColumn", 9, 50);
    put("ruinColumnBroken", -11, 60);
    put("ruinColumnBroken", 7, 58, 0, 1);
    put("ruinPedestal", -8, 64, 0.1);
    put("ruinPedestal", 6, 64, 0.1);
    put("ruinTealPool", 5, 49);
    put("ruinMushroom", 12, 41);
    put("ruinMushroom", -16, 43);
    put("ruinRubbleWall", -19, 47, 0, 1);
    put("ruinRubbleWall", 17, 50, 0, 1);
    put("ruinRockCluster", -15, 56);
    put("ruinRockCluster", 13, 58);
    put("ruinRockCluster", -14, 38);
    put("fernCluster", -16, 50);
    put("fernCluster", 11, 62);
    put("fernCluster", -9, 44);
    put("fernCluster", 6, 44);
    w.markers = w.markers.filter((m) => m.building !== "ruin-courtyard");
    w.markers.push({ kind: "objective", x: 0, y: 0.44, z: 26, building: "ruin-courtyard" });
    w.markers.push({ kind: "entrance", x: 0, y: 0, z: 34, building: "ruin-courtyard" });
    const tris = placed.reduce((n, t) => n + DEFS[t].tris, 0);
    return { x: 0, z: 27, tris, placed };
  }

  // demo/floor2.js
  var DEFS2 = { ...FLOOR2_PROPS, ...RUIN_PROPS, ...CAVE_PROPS };
  var LAYER3 = { grass: 0, dirt: 1, sand: 2, stone: 3, path: 4, moss: 5 };
  function shapeFloor2Terrain(T2) {
    for (let id = 0; id < T2.h.length; id++) {
      const [x, z] = T2.pos(id);
      if (x < -32 || x > -14 || z < 16 || z > 36) continue;
      T2.h[id] = 0;
      T2.layer[id] = x > -29.5 && x < -16.5 && z > 18.5 && z < 33.5 ? LAYER3.stone : LAYER3.moss;
    }
    T2.version++;
  }
  function buildFloor2Arena(w) {
    shapeFloor2Terrain(w.terrain);
    const placed = [];
    const put = (type, x0, z0, y = 0, rot = 0) => {
      const fp = rot & 1 ? [DEFS2[type].fp[1], DEFS2[type].fp[0]] : DEFS2[type].fp;
      const pv = w.decorPreview(type, {
        ground: true,
        cell: [x0, Math.floor(y / 0.5), z0],
        normal: [0, 1, 0],
        point: { x: (x0 + fp[0] / 2) * 0.5, y, z: (z0 + fp[1] / 2) * 0.5 }
      }, rot);
      const d = pv.valid ? w.placeDecor(pv) : null;
      if (d) placed.push(type);
      return d;
    };
    for (const z0 of [38, 46, 54]) for (const x0 of [-58, -50, -42]) put("floor2DarkFloor", x0, z0);
    for (const x0 of [-59, -51, -43]) put("floor2DarkWall", x0, 36);
    put("floor2Golem", -50, 41);
    put("floor2SunShaft", -50, 38);
    put("ruinPedestal", -47, 49, 0.1);
    put("floor2Artifact", -47, 49, 1.06);
    put("floor2TorchLit", -51, 53);
    put("floor2TorchLit", -43, 53);
    put("floor2GoldLarge", -40, 48);
    put("floor2SunShaft", -41, 50);
    put("floor2GoldSmall", -60, 54);
    put("floor2SpikePit", -56, 58);
    put("floor2PressurePlate", -47, 59);
    put("floor2DartWall", -62, 48, 0, 1);
    put("floor2DartWall", -32, 48, 0, 1);
    put("floor2Groove", -40, 38);
    put("floor2Boulder", -37, 40);
    put("floor2RopeCoil", -42, 59);
    put("floor2Grapple", -38, 59);
    put("floor2TorchUnlit", -35, 60);
    put("floor2Bandit", -48, 63);
    put("ruinMushroom", -60, 40);
    put("ruinMushroom", -66, 52);
    put("fernCluster", -62, 62);
    put("fernCluster", -34, 38);
    put("floor2Scythe", -60, 44, 0, 1);
    put("floor2CornerScythe", -34, 44, 0, 1);
    put("floor2FallingBlock", -56, 66);
    put("floor2FootSpike", -47, 66);
    put("floor2SteelTooth", -42, 66);
    put("floor2FallingPit", -62, 64);
    put("floor2AcidBucket", -66, 42, 0, 1);
    w.markers = w.markers.filter((m) => m.building !== "floor2-arena");
    w.markers.push({ kind: "objective", x: -23, y: 1.06, z: 25, building: "floor2-arena" });
    w.markers.push({ kind: "entrance", x: -23, y: 0, z: 33, building: "floor2-arena" });
    const tris = placed.reduce((n, t) => n + DEFS2[t].tris, 0);
    return { x: -23, z: 26, tris, placed };
  }

  // demo/monsters.js
  var DEFS3 = { ...MONSTER_PROPS, ...FLOOR2_PROPS, ...RUIN_PROPS, ...CAVE_PROPS };
  var LAYER4 = { grass: 0, dirt: 1, sand: 2, stone: 3, path: 4, moss: 5 };
  function shapeMonsterTerrain(T2) {
    for (let id = 0; id < T2.h.length; id++) {
      const [x, z] = T2.pos(id);
      if (x < -34 || x > -12 || z < 34 || z > 54) continue;
      T2.h[id] = 0;
      T2.layer[id] = x > -30.5 && x < -15.5 && z > 37.5 && z < 50.5 ? LAYER4.stone : LAYER4.moss;
    }
    T2.version++;
  }
  function buildMonsterLineup(w) {
    shapeMonsterTerrain(w.terrain);
    const placed = [];
    const put = (type, x0, z0, y = 0, rot = 0) => {
      const fp = rot & 1 ? [DEFS3[type].fp[1], DEFS3[type].fp[0]] : DEFS3[type].fp;
      const pv = w.decorPreview(type, {
        ground: true,
        cell: [x0, Math.floor(y / 0.5), z0],
        normal: [0, 1, 0],
        point: { x: (x0 + fp[0] / 2) * 0.5, y, z: (z0 + fp[1] / 2) * 0.5 }
      }, rot);
      const d = pv.valid ? w.placeDecor(pv) : null;
      if (d) placed.push(type);
      return d;
    };
    for (const z0 of [76, 84, 92]) for (const x0 of [-58, -50, -42]) put("floor2DarkFloor", x0, z0);
    put("floor2Golem", -50, 78);
    put("floor2SunShaft", -50, 76);
    put("monsterSentinel", -56, 79);
    put("monsterSentinelBrute", -40, 79);
    put("monsterScreecher", -44, 85, 2.4);
    put("ruinPedestal", -56, 88);
    put("monsterSentinel", -56, 88, 1);
    put("monsterSporecap", -50, 89);
    put("monsterScreecher", -45, 89);
    put("monsterSporecapEvolved", -39, 89);
    put("floor2GoldLarge", -66, 92);
    put("floor2GoldSmall", -34, 93);
    put("floor2SpikePit", -58, 96);
    put("floor2TorchLit", -52, 95);
    put("floor2TorchLit", -42, 95);
    put("floor2Bandit", -48, 97);
    put("ruinMushroom", -65, 82);
    put("fernCluster", -32, 84);
    w.markers = w.markers.filter((m) => m.building !== "monster-lineup");
    w.markers.push({ kind: "objective", x: -23, y: 1.6, z: 40, building: "monster-lineup" });
    w.markers.push({ kind: "entrance", x: -23, y: 0, z: 50, building: "monster-lineup" });
    const tris = placed.reduce((n, t) => n + DEFS3[t].tris, 0);
    return { x: -23, z: 44, tris, placed };
  }

  // demo/tavern.js
  var DEFS4 = { ...TAVERN_PROPS, ...FLOOR2_PROPS };
  var LAYER5 = { grass: 0, dirt: 1, sand: 2, stone: 3, path: 4, moss: 5 };
  function shapeTavernTerrain(T2) {
    for (let id = 0; id < T2.h.length; id++) {
      const [x, z] = T2.pos(id);
      if (x < 14 || x > 30 || z < 35 || z > 51) continue;
      T2.h[id] = 0;
      T2.layer[id] = x > 15.5 && x < 28.5 && z > 36.5 && z < 49.5 ? LAYER5.dirt : LAYER5.grass;
    }
    T2.version++;
  }
  function buildTavern(w) {
    shapeTavernTerrain(w.terrain);
    const placed = [];
    const put = (type, x0, z0, y = 0, rot = 0) => {
      const fp = rot & 1 ? [DEFS4[type].fp[1], DEFS4[type].fp[0]] : DEFS4[type].fp;
      const pv = w.decorPreview(type, {
        ground: true,
        cell: [x0, Math.floor(y / 0.5), z0],
        normal: [0, 1, 0],
        point: { x: (x0 + fp[0] / 2) * 0.5, y, z: (z0 + fp[1] / 2) * 0.5 }
      }, rot);
      const d = pv.valid ? w.placeDecor(pv) : null;
      if (d) placed.push(type);
      return d;
    };
    for (const z0 of [74, 82, 90]) for (const x0 of [32, 40, 48])
      put(z0 === 82 ? "tavernStoneFloor" : "tavernPlankFloor", x0, z0);
    put("tavernBarrelShelf", 43, 74);
    put("floor2Bandit", 45, 76);
    put("tavernBarCounter", 42, 78);
    put("tavernTabletopSet", 44, 79, 1.13);
    for (const x0 of [41, 44, 47, 50]) put("tavernStool", x0, 82);
    put("tavernFireplace", 53, 79, 0, 0);
    put("tavernDragonHead", 52, 74, 1.15, 0);
    put("tavernCauldron", 45, 86);
    put("tavernRoundTable", 35, 84);
    put("tavernStool", 34, 85);
    put("tavernStool", 38, 85);
    put("tavernLongTable", 38, 92);
    put("tavernBench", 38, 91);
    put("tavernBench", 38, 94);
    put("tavernTabletopSet", 39, 92, 0.79);
    put("tavernRoundTable", 49, 92);
    put("tavernStool", 48, 93);
    put("tavernStool", 52, 93);
    put("tavernBarrelStack", 33, 75);
    put("tavernBarrel", 33, 80);
    put("tavernBarrel", 54, 94);
    put("tavernNoticeBoard", 32, 86, 0, 1);
    put("tavernLantern", 38, 88);
    put("tavernLantern", 52, 89);
    put("tavernStairs", 32, 90);
    put("tavernRailing", 38, 97, 1.5);
    put("tavernRailing", 46, 97, 1.5);
    w.markers = w.markers.filter((m) => m.building !== "tavern");
    w.markers.push({ kind: "objective", x: 23.25, y: 1.6, z: 38.5, building: "tavern" });
    w.markers.push({ kind: "entrance", x: 22, y: 0, z: 49, building: "tavern" });
    const tris = placed.reduce((n, t) => n + DEFS4[t].tris, 0);
    return { x: 22, z: 43, tris, placed };
  }

  // demo/parkour.js
  function buildParkourYard(w) {
    const missed = [], markers = [];
    const put = (id, x, z, m = "stone", y = 0, r = 0) => {
      if (!w.place(w.stampCells(id, [x, y, z], r), m).valid) missed.push(`${id} at ${x},${y},${z}`);
    };
    const block = (x, y, z, sx, sy, sz, m) => {
      const cells = [];
      for (let i = 0; i < sx; i++) for (let j = 0; j < sy; j++) for (let k = 0; k < sz; k++) cells.push([x + i, y + j, z + k]);
      if (!w.place(cells, m).valid) missed.push(`block at ${x},${y},${z}`);
    };
    const piece = (id, m, x, y, z, yaw = 0) => {
      const pv = w.evaluatePiece(id, m, { x, y, z }, yaw);
      if (!pv.valid || !w.placePiece(pv)) missed.push(`${id} at ${x},${y},${z}`);
    };
    const station = (title, hint, rating, x, z, y = 0) => markers.push({ kind: "station", title, hint, rating, x, y, z });
    put("lowWall", -30, 12, "brick");
    put("lowWall", -30, 24, "brick");
    put("vaultBox", -30, 36, "wood");
    station("Low walls", "Run at each low wall and jump just before it. The last one is a metre thick", 8, -15, 0);
    put("midWall", -18, 12, "brick");
    station("2 m wall", "Jump at the wall while holding forward, and pull yourself up", 8, -9, 2);
    put("highWall", -6, 12, "stone");
    station("High wall", "Run straight at it and jump: a few steps up, grab the top, then jump to climb over", 10, -3, 0);
    put("ledgeWall", -6, 36, "stone", 0, 2);
    station("Ledge wall", "Jump and grab the first slot, jump up to the next, then climb over the top", 10, -3, 14);
    put("slideGate", 6, 14, "iron");
    put("slideGate", 6, 17, "iron");
    put("vaultWindow", 6, 32, "plaster");
    station("Slide gate and window", "Slide under the gates, then run at the window and jump to dive through", 8, 3, 0);
    put("runWall", 20, 16, "marble", 0, 1);
    station("Run wall", "Run beside the wall and jump: hold forward to stay on it", 12, 9.4, 0);
    block(28, 0, 2, 4, 2, 4, "wood");
    for (const z of [9, 13, 17]) put("post", 30, z, "stone");
    for (const z of [10.25, 12.25, 14.25]) {
      piece("poleS", "core", 15.25, 0.5, z - 0.9);
      piece("beam", "core", 15.25, 1.1, z, Math.PI / 2);
    }
    station("Posts and beam", "Jump from post to post, then walk along the beam", 10, 15.25, 2.5, 1);
    block(28, 0, 36, 4, 2, 4, "wood");
    for (const z of [21.7, 24.7]) {
      for (const x of [14.35, 16.15]) {
        piece("pole", "core", x, 1, z);
        piece("poleS", "core", x, 2.5, z);
      }
      piece("bar", "iron", 15.25, 3.04, z);
    }
    station("Bars", "Run and jump at the bar, push with the swing, and let go at the front to reach the next", 12, 15.25, 19, 1);
    piece("climbPole", "iron", 15.25, 1.5, 29);
    piece("climbPole", "iron", 15.25, 4.5, 29);
    block(28, 0, 62, 4, 6, 4, "wood");
    station("Climbing pole", "Jump at the pole, climb it, then leap across to the platform", 10, 15.25, 27.6);
    const house = (z0) => {
      const edges = [], door = (x, y) => x > 46 && x < 49 && y < 5;
      for (let y = 0; y < 6; y++) {
        for (let x = 42; x < 54; x++) {
          if (!door(x, y)) edges.push([x, y, z0, 0]);
          edges.push([x, y, z0 + 12, 0]);
        }
        for (let z = z0; z < z0 + 12; z++) edges.push([42, y, z, 1], [54, y, z, 1]);
      }
      if (!w.place(edges, "plaster").valid) missed.push(`house at ${z0}`);
      block(42, 6, z0, 12, 1, 12, "core");
    };
    house(28);
    house(48);
    piece("climbPole", "iron", 22.5, 1.5, 13.6);
    piece("climbPole", "iron", 22.5, 4.5, 13.6);
    station("House: drainpipe", "Climb the pipe past the roof edge, go round it and leap onto the roof", 10, 22.5, 11.5);
    piece("handhold", "core", 25.5, 2.8, 13.775, Math.PI);
    piece("handhold", "core", 25.5, 3.4, 13.85, Math.PI);
    station("House: handholds", "Jump and grab the first handhold, jump to the second, then climb onto the roof", 10, 25.5, 12.5);
    piece("balanceBeam", "core", 24, 3.4, 22, Math.PI / 2);
    station("House: beam between the roofs", "Walk across. Holding left or right steps off", 10, 24, 17.5, 3.5);
    piece("pipe", "iron", 26, 2.54, 22, Math.PI / 2);
    station("House: pipe across the alley", "Jump at the pipe while moving along it. Jump climbs on top", 10, 26, 20.8);
    piece("pole", "iron", 24, 1, 42.4);
    piece("poleS", "iron", 24, 2.5, 42.4);
    piece("zipLine", "iron", 24.12, 3.5, 38.5, Math.PI);
    piece("zipLine", "iron", 24.12, 5.5, 30.5, Math.PI);
    piece("pole", "core", 24, 4.5, 26.4);
    piece("poleS", "core", 24, 6, 26.4);
    station("House: zip line", "Run off the roof and jump at the cable. Jump leaps off, slide lets go", 8, 24.12, 27.4, 3.5);
    piece("log", "wood", 30, 0.4, 7);
    station("Log", "Run at the log and jump just before it", 8, 30, 3);
    piece("roundTower", "stone", 30, 1.5, 15);
    station("Round tower", "Grab the rim and shimmy round it", 12, 30, 12.1);
    const plan = planInterior({ seed: 5, theme: "outpost", size: [16, 12], floors: 2, site: { x: -30, z: 6 }, ground: 0 });
    const built = plan && buildInterior(w, plan);
    if (!built?.ok) missed.push("building");
    else station("A generated building", "Go in by the door, or round the back and up the outside stairs. Climb onto the roof any way you like", 10, -24.25, 3);
    w.markers = [...w.markers, ...markers];
    w.undoStack.length = 0;
    w.redoStack.length = 0;
    return { missed, stations: markers.length };
  }

  // adapters/three/DayNight.js
  var SKY = [[0, "#09111f"], [4.5, "#0d1a30"], [5.8, "#5a5a78"], [6.6, "#e3a47c"], [8, "#a9c2c9"], [16.8, "#a9c2c9"], [18.2, "#e08a5c"], [19.2, "#4a3e5e"], [20.3, "#111d35"], [24, "#09111f"]];
  var clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  var smooth = (a, b, v) => {
    const t = clamp((v - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  var DayNight = class {
    constructor({ THREE, scene, renderer, sun, hemi, lampPool = 8 }) {
      Object.assign(this, { T: THREE, scene, renderer, sun, hemi });
      this.o = { time: 15, cycle: false, minutesPerDay: 4, sun: 1, ambient: 1, exposure: 1, filmic: false, lamps: 6, lampPower: 1, shadows: "soft", shadowSize: 2048, fog: 0.7, stars: true };
      this.c = new THREE.Color();
      this.c2 = new THREE.Color();
      this.pool = [];
      for (let i = 0; i < lampPool; i++) {
        const l = new THREE.PointLight("#ffb35c", 0, 7, 2);
        l.visible = i < this.o.lamps;
        scene.add(l);
        this.pool.push(l);
      }
      const n = 900, pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        const u = Math.random() * 2 * Math.PI, v = Math.random() * 0.95 + 0.05, r = 170;
        pos.set([Math.cos(u) * Math.sqrt(1 - v * v) * r, v * r, Math.sin(u) * Math.sqrt(1 - v * v) * r], i * 3);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      this.stars = new THREE.Points(g, new THREE.PointsMaterial({ color: "#dfe8ff", size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
      scene.add(this.stars);
      this.lampTimer = 0;
      this.sources = [];
      this.set({});
    }
    /** Change any options; returns the full option set. */
    set(patch) {
      const o = Object.assign(this.o, patch), T2 = this.T, r = this.renderer;
      const tm = o.filmic ? T2.ACESFilmicToneMapping : T2.LinearToneMapping;
      if (r.toneMapping !== tm) {
        r.toneMapping = tm;
        this.scene.traverse((m) => {
          if (m.material) [].concat(m.material).forEach((x) => x.needsUpdate = true);
        });
      }
      r.toneMappingExposure = o.exposure;
      if ("lamps" in patch) this.pool.forEach((l, i) => {
        l.visible = i < o.lamps;
      });
      this.sun.castShadow = o.shadows !== "off";
      if (this.sun.shadow.mapSize.x !== o.shadowSize) {
        this.sun.shadow.mapSize.set(o.shadowSize, o.shadowSize);
        this.sun.shadow.map?.dispose();
        this.sun.shadow.map = null;
      }
      this.sun.shadow.radius = o.shadows === "sharp" ? 1 : 3;
      r.shadowMap.type = o.shadows === "sharp" ? T2.PCFShadowMap : T2.PCFSoftShadowMap;
      return o;
    }
    skyColor(t, out) {
      for (let i = 1; i < SKY.length; i++) if (t <= SKY[i][0]) {
        const [t0, a] = SKY[i - 1], [t1, b] = SKY[i], k = (t - t0) / (t1 - t0);
        return out.set(a).lerp(this.c2.set(b), k);
      }
      return out.set(SKY[0][1]);
    }
    /** Call every frame. focus = point shadows/sun centre on; sources = [{x,y,z,color}] glowing props. */
    update(dt, focus, sources, onGlow) {
      const o = this.o;
      if (o.cycle) o.time = (o.time + dt * 24 / (o.minutesPerDay * 60)) % 24;
      const a = (o.time - 6) / 12 * Math.PI, elev = Math.sin(a);
      const day = smooth(-0.12, 0.25, elev), night = 1 - day;
      const sunUp = elev > -0.05, dir = sunUp ? [Math.cos(a) * 0.85, Math.max(elev, 0.08), 0.45] : [-Math.cos(a) * 0.6, Math.max(-elev, 0.25), -0.5];
      const L = Math.hypot(...dir);
      this.sun.position.set(focus.x + dir[0] / L * 45, focus.y + dir[1] / L * 45, focus.z + dir[2] / L * 45);
      this.sun.target.position.copy(focus);
      if (sunUp) {
        this.sun.color.set("#ff9a5a").lerp(this.c2.set("#fff1d8"), smooth(0, 0.5, elev));
        this.sun.intensity = 1.05 * o.sun * smooth(-0.05, 0.2, elev);
      } else {
        this.sun.color.set("#9fb4ff");
        this.sun.intensity = 0.22 * o.sun * smooth(0.05, 0.3, -elev);
      }
      this.hemi.color.set("#1b2742").lerp(this.c2.set("#dfeaf0"), day);
      this.hemi.groundColor.set("#0b100a").lerp(this.c2.set("#3b4a26"), day);
      this.hemi.intensity = o.ambient * (0.18 + 0.47 * day);
      const sky = this.skyColor(o.time, this.c);
      this.scene.background = sky.clone();
      this.scene.fog.color.copy(sky);
      const f = o.fog;
      this.scene.fog.near = 15 + (1 - f) * 100;
      this.scene.fog.far = this.scene.fog.near + 30 + (1 - f) * 200;
      this.stars.visible = o.stars;
      this.stars.material.opacity = smooth(0.35, 0.9, night);
      this.stars.position.copy(focus);
      onGlow?.(1 + 1.6 * night);
      this.lampTimer -= dt;
      if (this.lampTimer <= 0 && sources) {
        this.lampTimer = 0.4;
        this.sources = [...sources].sort((p, q) => Math.hypot(p.x - focus.x, p.z - focus.z) - Math.hypot(q.x - focus.x, q.z - focus.z));
      }
      const lampI = o.lampPower * (0.15 + 1.6 * night);
      this.pool.forEach((l, i) => {
        const s = i < o.lamps && this.sources[i];
        if (!s) {
          l.intensity = 0;
          return;
        }
        l.position.set(s.x, s.y, s.z);
        l.color.set(s.color);
        l.intensity = lampI * (0.92 + 0.08 * Math.sin(performance.now() / 90 + i * 1.7));
      });
      return { day, elev };
    }
    static fmt(t) {
      const h = Math.floor(t), m = Math.floor((t - h) * 60);
      return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    }
  };

  // core/Electric.js
  var DIRS2 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  var DOOR_MIN = 0.5;
  var PowerGrid = class {
    /** o.sun 0..1 (daylight for solar), o.mains (is the game's mains up), o.tick (s between slow re-solves). */
    constructor(world, o = {}) {
      this.world = world;
      world.power = this;
      this.sun = o.sun ?? 1;
      this.mains = o.mains ?? true;
      this.tickEvery = o.tick ?? 0.5;
      this.time = 0;
      this._acc = 0;
      this.state = /* @__PURE__ */ new Map();
      this.nets = [];
      this.elemNet = /* @__PURE__ */ new Map();
      this._sig = "";
      this.off = world.on("change", () => this.solve());
      this.solve();
    }
    dispose() {
      this.off?.();
      if (this.world.power === this) this.world.power = null;
    }
    // ---------- queries ----------
    def(id) {
      const d = this.world.decor.get(id);
      return d ? this.world.decorDefs[d.type]?.elec : null;
    }
    level(id) {
      return this.state.get(id)?.level ?? 0;
    }
    /** Is this light on (powered, switched on)? */
    lit(id) {
      const s = this.state.get(id);
      return !!s && s.on && s.level > 0.05;
    }
    netOf(id) {
      const s = this.state.get(id);
      return s ? this.nets[s.net] : null;
    }
    netAtWire(k) {
      const n = this.elemNet.get("w" + k);
      return n == null ? null : this.nets[n];
    }
    netAtNode(k) {
      const n = this.elemNet.get("g" + k);
      return n == null ? null : this.nets[n];
    }
    /** Short state word for UIs: on / off / dim / dead / tripped / charging … */
    describe(id) {
      const d = this.world.decor.get(id), e = this.def(id), s = this.state.get(id);
      if (!d || !e || !s) return "";
      if (e.type === "breaker") return d.trip ? "tripped" : "closed";
      if (e.type === "switch") return d.on === false ? "off" : "on";
      if (e.type === "button") return s.conducts ? "held" : "released";
      if (e.type === "junction") return s.level > 0 ? "live" : "dead";
      if (e.type === "battery") {
        const n = this.nets[s.net], f = n?.flows?.get(id) ?? 0;
        return `${Math.round(100 * (d.charge ?? e.capacity / 2) / e.capacity)}%${f > 1 ? " \xB7 charging" : f < -1 ? " \xB7 discharging" : ""}`;
      }
      if (e.type === "source") return d.on === false ? "off" : "running";
      if (e.type === "solar") return `${Math.round(e.watts * this.sun)} W`;
      if (e.type === "mains") return this.mains ? "live" : "down";
      if (!s.on) return "off";
      if (e.door) return d.open ? "open" : "closed";
      return s.level >= 0.999 ? "on" : s.level > 0 ? "dim" : "no power";
    }
    // ---------- actions ----------
    /** The Use action: flip a switch / generator / light, press a button, reset or open a breaker. */
    toggle(id) {
      const d = this.world.decor.get(id), e = this.def(id);
      if (!d || !e) return null;
      if (e.type === "button") d.until = this.time + (e.hold ?? 6);
      else if (e.type === "breaker") d.trip = !d.trip;
      else if (e.toggle) d.on = d.on === false;
      else return null;
      this.solve();
      return this.describe(id);
    }
    setSun(v) {
      v = Math.max(0, Math.min(1, v));
      if (Math.abs(v - this.sun) < 0.02) return;
      this.sun = v;
      if (this._hasSolar) this.solve();
    }
    setMains(on) {
      if (this.mains === !!on) return;
      this.mains = !!on;
      this.solve();
    }
    /** Advance time: batteries charge / drain, buttons release, solar follows the sun. */
    tick(dt) {
      this.time += dt;
      for (const n of this.nets) for (const [id, f] of n.flows) {
        const d = this.world.decor.get(id), e = this.def(id);
        if (!d || !e) continue;
        d.charge = Math.max(0, Math.min(e.capacity, (d.charge ?? e.capacity / 2) + f * dt));
      }
      this._acc += dt;
      if (this._acc >= this.tickEvery && (this._timed || this._hasSolar)) {
        this._acc = 0;
        this.solve();
      }
    }
    // ---------- solve ----------
    solve({ dry = false, open = null, close = null } = {}) {
      const w = this.world, defs = w.decorDefs, dev = /* @__PURE__ */ new Map();
      for (const d of w.decor.values()) {
        const e = defs[d.type]?.elec;
        if (e) dev.set(d.id, { d, e });
      }
      const tripped = /* @__PURE__ */ new Set();
      for (const [id2, { d }] of dev) if (d.trip && !close?.has(id2)) tripped.add(id2);
      const conducts = (id2) => {
        if (open?.has(id2)) return false;
        if (close?.has(id2)) return true;
        const { d, e } = dev.get(id2);
        return e.type === "switch" ? d.on !== false : e.type === "button" ? (d.until ?? -1) > this.time : e.type === "breaker" ? !tripped.has(id2) : true;
      };
      const idx = /* @__PURE__ */ new Map(), names = [];
      const id = (s) => {
        let i = idx.get(s);
        if (i === void 0) {
          i = names.length;
          idx.set(s, i);
          names.push(s);
        }
        return i;
      };
      const edges = [];
      const link = (a, b) => edges.push(id(a), id(b));
      const devAt = (k) => {
        const o = w.occ.get(k);
        return o != null && dev.has(o) ? o : null;
      };
      for (const [, { d }] of dev) id("d" + d.id);
      for (const [k] of w.wires) {
        const [x, y, z] = unK(k), a = "w" + k;
        id(a);
        const o = devAt(k);
        if (o != null) link(a, "d" + o);
        const h = w.wires.get(k).h;
        if (typeof h !== "string" && w.node(h)?.e) link(a, "g" + h);
        for (const [dx, dy, dz] of DIRS2) {
          const nk = K(x + dx, y + dy, z + dz);
          if (nk > k && w.wires.has(nk)) link(a, "w" + nk);
          if (w.cells.get(nk)?.e) link(a, "g" + nk);
          const no = devAt(nk);
          if (no != null) link(a, "d" + no);
        }
        for (const ek of [EK(x, y, z, 0), EK(x, y, z + 1, 0), EK(x, y, z, 1), EK(x + 1, y, z, 1)]) if (w.walls.get(ek)?.e) link(a, "g" + ek);
      }
      const wired = [];
      for (const [k, c] of w.cells) if (c.e) wired.push(k);
      for (const [k, c] of w.walls) if (c.e) wired.push(k);
      for (const k of wired) {
        id("g" + k);
        for (const [nk] of w.neighbors(k)) if (typeof nk === "number" && nk !== k && w.node(nk)?.e) link("g" + k, "g" + nk);
      }
      for (const [, { d }] of dev) for (const h of d.host?.cells || []) if (typeof h === "number" && w.node(h)?.e) link("d" + d.id, "g" + h);
      const N = names.length, devOf = (i) => names[i][0] === "d" ? +names[i].slice(1) : null;
      const isBreaker = (i) => {
        const o = devOf(i);
        return o != null && dev.get(o).e.type === "breaker";
      };
      const passes = (i) => {
        const o = devOf(i);
        return o == null || dev.get(o).e.type !== "breaker" && conducts(o);
      };
      const P8 = new Int32Array(N);
      for (let i = 0; i < N; i++) P8[i] = i;
      const find = (i) => {
        while (P8[i] !== i) {
          P8[i] = P8[P8[i]];
          i = P8[i];
        }
        return i;
      };
      const union = (a, b) => {
        a = find(a);
        b = find(b);
        if (a !== b) P8[a] = b;
      };
      const bNbr = /* @__PURE__ */ new Map();
      for (let j = 0; j < edges.length; j += 2) {
        const a = edges[j], b = edges[j + 1];
        if (isBreaker(a) || isBreaker(b)) {
          if (isBreaker(a) && passes(b)) (bNbr.get(a) || bNbr.set(a, /* @__PURE__ */ new Set()).get(a)).add(b);
          if (isBreaker(b) && passes(a)) (bNbr.get(b) || bNbr.set(b, /* @__PURE__ */ new Set()).get(b)).add(a);
          continue;
        }
        if (passes(a) && passes(b)) union(a, b);
      }
      const segSrc = /* @__PURE__ */ new Map(), segDem = /* @__PURE__ */ new Map();
      const srcCap = ({ d, e }) => e.type === "source" ? d.on === false ? 0 : e.watts : e.type === "solar" ? e.watts * this.sun : e.type === "mains" ? this.mains ? e.watts : 0 : e.type === "battery" ? (d.charge ?? e.capacity / 2) > 1 ? e.rate : 0 : 0;
      const draw = ({ d, e }) => e.type === "load" && d.on !== false ? e.watts : 0;
      for (let i = 0; i < N; i++) {
        const o = devOf(i);
        if (o == null || !passes(i)) continue;
        const r = find(i), x = dev.get(o);
        segSrc.set(r, (segSrc.get(r) || 0) + srcCap(x));
        segDem.set(r, (segDem.get(r) || 0) + draw(x));
      }
      const brk = [...bNbr.keys()];
      const closed = (b) => !tripped.has(devOf(b)) && conducts(devOf(b));
      const sides = (b) => {
        const seen = /* @__PURE__ */ new Map(), groups = [];
        for (const n of bNbr.get(b)) {
          const s0 = find(n);
          if (seen.has(s0)) continue;
          const g = { segs: [], src: 0, dem: 0 }, q = [s0];
          seen.set(s0, g);
          while (q.length) {
            const s = q.pop();
            g.segs.push(s);
            g.src += segSrc.get(s) || 0;
            g.dem += segDem.get(s) || 0;
            for (const b2 of brk) if (b2 !== b && closed(b2)) {
              const ns = [...bNbr.get(b2)].map(find);
              if (ns.includes(s)) {
                for (const t of ns) if (!seen.has(t)) {
                  seen.set(t, g);
                  q.push(t);
                }
              }
            }
          }
          groups.push(g);
        }
        return groups;
      };
      const newTrips = [];
      for (let guard = 0; guard <= brk.length; guard++) {
        let changed = false;
        for (const b of brk) {
          if (!closed(b)) continue;
          const gs = sides(b);
          if (gs.length < 2 || !gs.some((g) => g.src > 0)) continue;
          const load = gs.filter((g) => g.src <= 0).reduce((t, g) => t + g.dem, 0), o = devOf(b), rating = dev.get(o).e.rating ?? Infinity;
          if (load > rating) {
            tripped.add(o);
            newTrips.push({ id: o, load, rating });
            changed = true;
          }
        }
        if (!changed) break;
      }
      for (const b of brk) if (closed(b)) for (const n of bNbr.get(b)) union(b, n);
      const netIx = /* @__PURE__ */ new Map(), nets = [];
      const netOfEl = (i) => {
        const r = find(i);
        let n = netIx.get(r);
        if (n === void 0) {
          n = nets.length;
          netIx.set(r, n);
          nets.push({ id: n, supply: 0, demand: 0, devices: [], batteries: [], wires: 0, nodes: 0 });
        }
        return n;
      };
      const state = /* @__PURE__ */ new Map(), elemNet = /* @__PURE__ */ new Map();
      for (let i = 0; i < N; i++) {
        const s = names[i], n = netOfEl(i), net = nets[n];
        if (s[0] === "w" || s[0] === "g") {
          elemNet.set(s, n);
          if (s[0] === "w") net.wires++;
          else net.nodes++;
          continue;
        }
        const o = +s.slice(1), x = dev.get(o), on = x.d.on !== false || x.e.type === "breaker";
        net.devices.push(o);
        state.set(o, { net: n, level: 0, on, conducts: x.e.type === "breaker" ? !tripped.has(o) && conducts(o) : conducts(o) });
        if (!(x.e.type === "breaker" ? closed(i) : conducts(o))) continue;
        if (x.e.type === "battery") net.batteries.push(o);
        else net.supply += srcCap(x);
        net.demand += draw(x);
      }
      let timed = false, solar = false;
      for (const net of nets) {
        net.flows = /* @__PURE__ */ new Map();
        net.charge = 0;
        net.capacity = 0;
        const bats = net.batteries.map((o) => dev.get(o));
        for (const { d, e } of bats) {
          net.charge += d.charge ?? e.capacity / 2;
          net.capacity += e.capacity;
        }
        if (net.supply >= net.demand) {
          let surplus = net.supply - net.demand;
          for (const { d, e } of bats) {
            const c = d.charge ?? e.capacity / 2, f = c < e.capacity ? Math.min(e.rate, surplus) : 0;
            surplus -= f;
            net.flows.set(d.id, f);
          }
          net.level = net.demand > 0 || net.supply > 0 || net.charge > 1 ? 1 : 0;
        } else {
          let deficit = net.demand - net.supply, got = 0;
          for (const { d, e } of bats) {
            const c = d.charge ?? e.capacity / 2, f = c > 1 ? Math.min(e.rate, deficit) : 0;
            deficit -= f;
            got += f;
            net.flows.set(d.id, -f);
          }
          net.level = (net.supply + got) / net.demand;
        }
        net.status = net.level >= 0.999 ? "live" : net.level > 0 ? "brownout" : "dead";
        if ([...net.flows.values()].some((f) => Math.abs(f) > 0)) timed = true;
        for (const o of net.devices) {
          const st = state.get(o), x = dev.get(o);
          st.level = st.conducts || x.e.type === "load" || x.e.type === "battery" ? net.level : 0;
          if (x.e.type === "solar") solar = true;
          if (x.e.type === "button" && st.conducts) timed = true;
        }
      }
      if (dry) return { state, nets, tripped: newTrips };
      for (const t of newTrips) dev.get(t.id).d.trip = true;
      for (const [o, { d, e }] of dev) if (e.door) d.open = state.get(o).level >= DOOR_MIN;
      this.state = state;
      this.nets = nets;
      this.elemNet = elemNet;
      this._timed = timed;
      this._hasSolar = solar;
      let sig = "";
      for (const [o, st] of state) sig += o + ":" + st.net + ":" + Math.round(st.level * 50) + (st.on ? 1 : 0) + (st.conducts ? 1 : 0) + ",";
      sig += "|" + elemNet.size + nets.map((n) => n.status).join();
      if (sig !== this._sig || newTrips.length) {
        this._sig = sig;
        this.world.emit("power", { grid: this, tripped: newTrips });
      }
      return { state, nets, tripped: newTrips };
    }
    // ---------- export ----------
    /**
     * Circuit table for game runtimes (see core/PowerRuntime.js): devices with positions and watts,
     * networks, and for every control (switch / button / breaker) the loads that go dark when it opens.
     * ids: limit to these decor ids (an exported building).
     */
    circuits(ids = null) {
      const w = this.world, keep = ids ? new Set(ids) : null, ctl = /* @__PURE__ */ new Set();
      for (const d of w.decor.values()) {
        const t = w.decorDefs[d.type].elec?.type;
        if (t === "switch" || t === "button" || t === "breaker") ctl.add(d.id);
      }
      const base = this.solve({ dry: true, close: ctl });
      const devices = [], controls = [], lit = /* @__PURE__ */ new Set();
      for (const [o, st] of base.state) if (st.level > 0.05) lit.add(o);
      for (const [o, st] of base.state) {
        if (keep && !keep.has(o)) continue;
        const d = w.decor.get(o), def = w.decorDefs[d.type], e = def.elec;
        const on = e.type === "breaker" ? !d.trip : e.type === "button" ? false : d.on !== false;
        devices.push({
          id: o,
          type: d.type,
          kind: e.type,
          net: st.net,
          watts: e.watts ?? 0,
          rating: e.rating,
          capacity: e.capacity,
          rate: e.rate,
          hold: e.hold,
          light: !!e.light,
          door: !!e.door,
          tag: e.tag,
          on,
          pos: { ...d.pos },
          yaw: d.yaw,
          mount: def.rule,
          size: def.fp ? [def.fp[0] * CELL, def.h, def.fp[1] * CELL] : [0.3, def.h, 0.2]
        });
        if (e.type === "switch" || e.type === "button" || e.type === "breaker") {
          const r = this.solve({ dry: true, open: /* @__PURE__ */ new Set([o]), close: new Set([...ctl].filter((c) => c !== o)) }), cuts = [];
          for (const [o2, st2] of r.state) if (lit.has(o2) && st2.level <= 0.05 && w.decorDefs[w.decor.get(o2).type].elec.type === "load" && (!keep || keep.has(o2))) cuts.push(o2);
          controls.push({ id: o, kind: e.type, cuts });
        }
      }
      const nets = /* @__PURE__ */ new Map();
      for (const x of devices) {
        const n = nets.get(x.net) || nets.set(x.net, { id: x.net, supply: 0, demand: 0 }).get(x.net), d = w.decor.get(x.id);
        if (x.kind === "source" && x.on) n.supply += x.watts;
        else if (x.kind === "solar") n.supply += x.watts * this.sun;
        else if (x.kind === "mains" && this.mains) n.supply += x.watts;
        else if (x.kind === "battery" && (d.charge ?? x.capacity / 2) > 1) n.supply += x.rate;
        else if (x.kind === "load" && x.on) n.demand += x.watts;
      }
      return { format: "build-power", version: 1, devices, controls, nets: [...nets.values()] };
    }
  };

  // adapters/three/ThreeElectric.js
  var COL = { live: "#36d6ff", brownout: "#ffc83d", dead: "#ff5a4d", idle: "#8a8f96", off: "#8a8f96", dim: "#3b4048", copper: "#b87333" };
  var LEVER = { closed: -0.55, open: 0.55 };
  var LED = { ok: "#4cd964", warn: "#ffc83d", bad: "#ff3b30", off: "#2a2d31" };
  var ThreeElectric = class {
    constructor({ THREE, scene, world, grid: grid2, view }) {
      Object.assign(this, { T: THREE, scene, world, grid: grid2, view });
      this.unit = new THREE.BoxGeometry(1, 1, 1);
      this.wireMat = new THREE.MeshStandardMaterial({ color: "#fff", roughness: 0.45, metalness: 0.3 });
      this.mesh = this._inst(this.wireMat, 1024, true);
      this.ghost = this._inst(new THREE.MeshBasicMaterial({ color: "#7cf0d0", transparent: true, opacity: 0.75, depthWrite: false }), 1024, false);
      this.ghost.renderOrder = 3;
      this.plan = this._inst(new THREE.MeshStandardMaterial({ color: "#7fe6ff", transparent: true, opacity: 0.35, depthWrite: false, emissive: "#1d6c80" }), 1024, false);
      this.marks = this._inst(new THREE.MeshBasicMaterial({ color: "#fff", depthTest: false, transparent: true, opacity: 0.95 }), 256, true, new THREE.OctahedronGeometry(0.09));
      this.marks.renderOrder = 998;
      this.marks.visible = false;
      this.overlay = false;
      this.dirty = true;
      this.m4 = new THREE.Matrix4();
      this.q = new THREE.Quaternion();
      this.v = new THREE.Vector3();
      this.s = new THREE.Vector3();
      this.c = new THREE.Color();
      this.X = new THREE.Vector3(1, 0, 0);
      this.dir = new THREE.Vector3();
      view.lightOn = (id) => grid2.lit(id);
      world.on("change", () => {
        this.dirty = true;
      });
      world.on("power", () => {
        this.dirty = true;
        if (this.overlay) this.view.dirty = true;
      });
    }
    _inst(material, cap, colors, geo = this.unit) {
      const m = new this.T.InstancedMesh(geo, material, cap);
      m.instanceMatrix.setUsage(this.T.DynamicDrawUsage);
      if (colors) m.setColorAt(0, new this.T.Color("#fff"));
      m.frustumCulled = false;
      m.count = 0;
      m.castShadow = false;
      m.receiveShadow = false;
      m.raycast = () => {
      };
      this.scene.add(m);
      return m;
    }
    _grow(key, need) {
      const m = this[key];
      if (m.instanceMatrix.count >= need) return m;
      const cap = 2 ** Math.ceil(Math.log2(need + 1)), hasCol = !!m.instanceColor;
      this.scene.remove(m);
      m.dispose();
      const n = this._inst(m.material, cap, hasCol, m.geometry);
      n.renderOrder = m.renderOrder;
      n.visible = m.visible;
      return this[key] = n;
    }
    // ---------- power view ----------
    setOverlay(on) {
      this.overlay = on;
      this.marks.visible = on;
      this.dirty = true;
      this.view.setOverlay(on ? (k) => this._nodeColor(k) : null);
    }
    _netColor(net) {
      if (!net) return COL.idle;
      return net.supply <= 0 && net.demand <= 0 && net.charge <= 1 ? COL.idle : COL[net.status];
    }
    _nodeColor(k) {
      const c = this.world.node(k);
      return c?.e ? this._netColor(this.grid.netAtNode(k)) : COL.dim;
    }
    // ---------- wires ----------
    /** Wire pad position: on the face the wire lies on. */
    pad(c, w) {
      const [x, y, z] = c, [nx, ny, nz] = w.n, h = w.h;
      if (h === "ground") return [(x + 0.5) * CELL, this.world.terrain.heightAt((x + 0.5) * CELL, (z + 0.5) * CELL) + 0.025, (z + 0.5) * CELL];
      const off = CELL / 2 - (typeof h === "number" && h < 0 ? this.world.thin / 2 : 0) - 0.018;
      return [(x + 0.5 - nx * off / CELL) * CELL, (y + 0.5 - ny * off / CELL) * CELL, (z + 0.5 - nz * off / CELL) * CELL];
    }
    _bar(im, a, b, t, color) {
      const { m4, q, v, s, dir } = this;
      dir.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const L = dir.length();
      if (L < 1e-4) {
        q.identity();
        s.set(t * 1.6, t * 1.6, t * 1.6);
      } else {
        q.setFromUnitVectors(this.X, dir.multiplyScalar(1 / L));
        s.set(L + t, t, t);
      }
      m4.compose(v.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), q, s);
      im.setMatrixAt(im.count, m4);
      if (im.instanceColor && color) im.setColorAt(im.count, this.c.setStyle(color));
      im.count++;
    }
    /** Bars between neighbouring wire cells + a pad on each; list = [{ c, n, h }], lookup = K → entry. */
    _drawWires(key, list, lookup, colorOf, t = 0.028) {
      let im = this._grow(key, list.length * 4 + 4);
      im.count = 0;
      const pads = /* @__PURE__ */ new Map();
      for (const w of list) pads.set(K(...w.c), this.pad(w.c, w));
      for (const w of list) {
        const k = K(...w.c), p = pads.get(k), col = colorOf?.(k);
        this._bar(im, p, p, t, col);
        for (const [dx, dy, dz] of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) {
          const nk = K(w.c[0] + dx, w.c[1] + dy, w.c[2] + dz), q = pads.get(nk) || (lookup !== pads && lookup.has(nk) ? this.pad([w.c[0] + dx, w.c[1] + dy, w.c[2] + dz], lookup.get(nk)) : null);
          if (q) this._bar(im, p, q, t, col);
        }
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
    rebuild() {
      const w = this.world, g = this.grid, list = [];
      for (const [k, v] of w.wires) list.push({ c: unK(k), n: v.n, h: v.h });
      const hidden = (k) => {
        const p = this.pad(unK(k), w.wires.get(k));
        return this.view.hiddenAt(p[0], p[1], p[2]);
      };
      this._drawWires("mesh", list.filter((e) => !hidden(K(...e.c))), /* @__PURE__ */ new Map(), (k) => this.overlay ? this._netColor(g.netAtWire(k)) : COL.copper, this.overlay ? 0.04 : 0.028);
      const mk = this._grow("marks", w.decor.size + 1);
      mk.count = 0;
      if (this.overlay) {
        const { m4, q, v, s } = this;
        for (const d of w.decor.values()) {
          const def = w.decorDefs[d.type];
          if (!def.elec) continue;
          const st = g.state.get(d.id), net = st && g.nets[st.net];
          const col = def.elec.type === "breaker" && d.trip ? COL.dead : st && !st.conducts ? COL.off : st && !st.on ? COL.off : this._netColor(net);
          const up = def.rule === "floor" ? def.h + 0.25 : def.rule === "ceiling" ? -def.h - 0.15 : 0.25;
          const out = def.rule === "wall" ? 0.15 : 0;
          m4.compose(v.set(d.pos.x + Math.sin(d.yaw) * out, d.pos.y + up, d.pos.z + Math.cos(d.yaw) * out), q.identity(), s.setScalar(1));
          mk.setMatrixAt(mk.count, m4);
          mk.setColorAt(mk.count++, this.c.setStyle(col));
        }
      }
      mk.instanceMatrix.needsUpdate = true;
      if (mk.instanceColor) mk.instanceColor.needsUpdate = true;
      this.dirty = false;
    }
    /** Preview while dragging: list = [{ c, n, h }], valid colours it. */
    ghostWires(list, valid = true) {
      if (!list?.length) {
        this.ghost.count = 0;
        return;
      }
      this.ghost.material.color.setStyle(valid ? "#7cf0d0" : "#ff3b30");
      const lookup = /* @__PURE__ */ new Map();
      for (const [k, v] of this.world.wires) lookup.set(k, v);
      this._drawWires("ghost", list.map((e) => ({ ...e, h: e.h ?? "block" })), lookup, null, 0.04);
    }
    /** Pawn blueprint: queued wire cells as holograms (plan = PawnBuilder.plan()). */
    setPlan(plan) {
      const list = [...plan?.wires || [], ...plan?.active?.type === "wire" ? [plan.active.wire] : []];
      if (!list.length) {
        this.plan.count = 0;
        return;
      }
      this._drawWires("plan", list, /* @__PURE__ */ new Map(), null, 0.035);
    }
    // ---------- devices ----------
    _parts(g) {
      if (g.userData.parts) return g.userData.parts;
      const p = { glow: [], led: [], lever: [], button: [], panel: [], spin: [], gauge: [] };
      g.traverse((o) => {
        if (o.userData.part) p[o.userData.part].push(o);
        if (o.material?.userData?.elecGlow) p.glow.push(o.material);
      });
      return g.userData.parts = p;
    }
    update(dt) {
      const cut = this.view.cut, ck = cut.mode + cut.x.toFixed(1) + cut.z.toFixed(1) + cut.yaw.toFixed(2);
      if (ck !== this._cutKey) {
        this._cutKey = ck;
        this.dirty = true;
      }
      if (this.dirty) this.rebuild();
      const w = this.world, g = this.grid, gm = this.view.glowMul ?? 1, k = Math.min(1, dt * 6);
      for (const [id, grp] of this.view.decorGroups) {
        const d = w.decor.get(id), def = d && w.decorDefs[d.type], e = def?.elec;
        if (!e) continue;
        const P8 = this._parts(grp), st = g.state.get(id), lvl = st?.level ?? 0, on = st?.on ?? true;
        const glowOn = on && lvl > 0.05 && e.type === "load";
        for (const m of P8.glow) m.emissiveIntensity = glowOn ? 1.4 * gm * Math.min(1, lvl) * (e.tag ? 0.9 : 1) : 0;
        for (const o of P8.lever) o.rotation.x = (e.type === "breaker" ? !d.trip : d.on !== false) ? LEVER.closed : LEVER.open;
        for (const o of P8.button) o.position.z = st?.conducts ? 0.018 : 0.03;
        for (const o of P8.spin) if (e.type === "source" && d.on !== false) o.rotation.x += dt * 22;
        for (const o of P8.panel) {
          const want = d.open ? 0.06 : 1;
          o.scale.y += (want - o.scale.y) * k;
          o.position.y = (1 - o.scale.y) * o.userData.h;
        }
        for (const o of P8.gauge) {
          const f = Math.max(0.02, (d.charge ?? e.capacity / 2) / e.capacity);
          o.scale.y = f;
          o.position.y = 0.12 + 0.3 * f;
        }
        for (const o of P8.led) {
          let c = LED.off;
          if (e.type === "source") c = d.on === false ? LED.off : LED.ok;
          else if (e.type === "breaker") c = d.trip ? LED.bad : lvl > 0 ? LED.ok : LED.warn;
          else if (e.type === "battery") c = (d.charge ?? e.capacity / 2) / e.capacity > 0.2 ? LED.ok : LED.warn;
          else if (e.type === "mains") c = g.mains ? LED.ok : LED.bad;
          else if (!on) c = LED.off;
          else c = lvl >= 0.999 ? LED.ok : lvl > 0 ? LED.warn : LED.bad;
          if (o.material.userData.c !== c) {
            o.material.userData.c = c;
            o.material.color.setStyle(c);
            o.material.emissive.setStyle(c);
            o.material.emissiveIntensity = c === LED.off ? 0 : 1.2;
          }
        }
      }
    }
  };

  // adapters/three/bakeFittings.js
  var DIMS = {
    BoxGeometry: ["b", (p) => [p.width, p.height, p.depth]],
    CylinderGeometry: ["c", (p) => [p.radiusTop, p.radiusBottom, p.height]],
    ConeGeometry: ["c", (p) => [0, p.radius, p.height]],
    SphereGeometry: ["s", (p) => [p.radius]],
    TorusGeometry: ["t", (p) => [p.radius, p.tube]]
  };
  var r3 = (v) => Math.round(v * 1e3) / 1e3 || 0;
  var r42 = (v) => Math.round(v * 1e4) / 1e4 || 0;
  function bakeFittings({ THREE, view, ids, lit = () => true }) {
    const colors = [], parts = [], live = [], index = /* @__PURE__ */ new Map();
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    const colour = (hex) => {
      if (!index.has(hex)) {
        index.set(hex, colors.length);
        colors.push(hex);
      }
      return index.get(hex);
    };
    const put = (o, hex, glow) => {
      const kind = DIMS[o.geometry.type];
      o.matrixWorld.decompose(p, q, s);
      return parts.push([kind[0], colour(hex), glow ? 1 : 0, ...p.toArray().map(r3), r42(q.x), r42(q.y), r42(q.z), r42(q.w), ...kind[1](o.geometry.parameters).map(r3)]) - 1;
    };
    const walk = (o, id, elec) => {
      const tag = o.userData.part;
      if (tag === "panel") {
        const sy = o.scale.y, py = o.position.y;
        o.scale.y = 1;
        o.position.y = 0;
        o.updateWorldMatrix(false, true);
        o.traverse((m) => {
          if (m.isMesh && DIMS[m.geometry.type]) {
            const body = "#" + m.material.color.getHexString();
            live.push([put(m, body, false), id, 2, -1, colour(body)]);
          }
        });
        o.scale.y = sy;
        o.position.y = py;
        o.updateWorldMatrix(false, true);
        return;
      }
      if (o.isMesh && DIMS[o.geometry.type]) {
        const m = o.material, body = "#" + m.color.getHexString();
        if (tag === "lever") {
          const now = o.rotation.x, c = colour(body);
          for (const [x, on, off] of [[LEVER.closed, c, -1], [LEVER.open, -1, c]]) {
            o.rotation.x = x;
            o.updateWorldMatrix(false, false);
            live.push([put(o, body, false), id, 1, on, off]);
          }
          o.rotation.x = now;
          o.updateWorldMatrix(false, false);
        } else if (tag === "led") live.push([put(o, LED.off, false), id, 0, colour(LED.ok), colour(elec.type === "breaker" ? LED.bad : LED.off)]);
        else if (m.userData.elecGlow) {
          const on = "#" + m.emissive.getHexString(), lights = lit(id);
          live.push([put(o, lights ? on : body, lights), id, 0, colour(on), colour(body)]);
        } else {
          const glows = !elec && !!m.userData.glow;
          put(o, glows ? "#" + m.emissive.getHexString() : body, glows);
        }
      }
      for (const c of o.children) walk(c, id, elec);
    };
    view.syncDecor();
    for (const id of ids) {
      const g = view.decorGroups.get(id), d = view.world.decor.get(id);
      if (!g || !d) continue;
      if (view.world.decorDefs[d.type]?.model) continue;
      g.updateWorldMatrix(true, true);
      walk(g, id, view.world.decorDefs[d.type].elec);
    }
    return parts.length ? { colors, parts, ...live.length ? { live } : {} } : null;
  }

  // src/thumbs.js
  function makeThumbs({ THREE, view, world, size = 128 }) {
    const cache2 = /* @__PURE__ */ new Map(), queue = /* @__PURE__ */ new Map(), attempts = /* @__PURE__ */ new Map();
    let gl = null, failed = false, busy = false;
    const setup = () => {
      const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
      renderer.setSize(size, size, false);
      const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
      scene.add(new THREE.HemisphereLight("#f2f6f8", "#6b6250", 0.6));
      const key = new THREE.DirectionalLight("#fff1da", 0.7);
      key.position.set(3, 5, 6);
      scene.add(key);
      const out = document.createElement("canvas");
      out.width = out.height = size;
      return { renderer, scene, cam, out, g: out.getContext("2d") };
    };
    const box = (g, mat, w, h, d, x, y, z) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      g.add(m);
    };
    function model(key) {
      const [kind, a, b] = key.split(":"), g = new THREE.Group();
      if (kind === "decor") {
        const d = view.makeDecor(a);
        d.traverse((o) => {
          if (o.material?.userData.elecGlow) o.material.emissiveIntensity = 0.9;
        });
        return d;
      }
      if (kind === "piece") {
        g.add(view.makePiece(a, view._pieceMat(b)));
        if (world.pieceDefs[a].rise) g.rotation.y = Math.PI;
        return g;
      }
      if (kind === "stamp") {
        for (const [x, y, z] of world.stampCells(a, [0, 0, 0])) box(g, view._pieceMat(b), CELL, CELL, CELL, x * CELL, y * CELL, z * CELL);
        return g;
      }
      const mat = view._pieceMat(a), t = b === "1" ? 0.15 : CELL;
      if (kind === "wall") {
        box(g, mat, 3, 2.4, t, 0, 1.2, 0);
        return g;
      }
      box(g, mat, 4, 0.15, 3, 0, 0, 0);
      box(g, mat, 4, 1.8, t, 0, 0.9, -1.5);
      box(g, mat, t, 1.8, 3, -2, 0.9, 0);
      return g;
    }
    function draw(key) {
      const { renderer, scene, cam, out, g } = gl || (gl = setup()), m = model(key);
      scene.add(m);
      m.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(m), c = b.getCenter(new THREE.Vector3()), v = new THREE.Vector3();
      cam.position.set(c.x + 12, c.y + 9, c.z + 16);
      cam.lookAt(c);
      cam.updateMatrixWorld(true);
      let r = 0.05;
      for (let i = 0; i < 8; i++) {
        v.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(cam.matrixWorldInverse);
        r = Math.max(r, Math.abs(v.x), Math.abs(v.y));
      }
      r *= 1.06;
      Object.assign(cam, { left: -r, right: r, top: r, bottom: -r });
      cam.updateProjectionMatrix();
      renderer.render(scene, cam);
      scene.remove(m);
      m.traverse((o) => {
        if (o.material?.userData.elecGlow) o.material.dispose();
      });
      g.clearRect(0, 0, size, size);
      g.drawImage(renderer.domElement, 0, 0);
      return out.toDataURL();
    }
    function isBlank() {
      try {
        const { g } = gl, d = g.getImageData(0, 0, size, size).data;
        for (let i = 3; i < d.length; i += 16) if (d[i] > 8) return false;
        return true;
      } catch {
        return false;
      }
    }
    function work() {
      const t = performance.now();
      let waiting = 0;
      for (const [key, imgs] of queue) {
        const [kind, id] = key.split(":");
        if (kind === "decor" && view.propReady && !view.propReady(id)) {
          view.makeDecor(id);
          waiting++;
          continue;
        }
        queue.delete(key);
        let url;
        try {
          url = draw(key);
        } catch (err) {
          console.warn("No thumbnails:", err);
          failed = true;
          queue.clear();
          break;
        }
        const tries = (attempts.get(key) || 0) + 1;
        attempts.set(key, tries);
        if (isBlank() && tries < 4) {
          queue.set(key, imgs);
          waiting++;
          continue;
        }
        cache2.set(key, url);
        for (const img of imgs) if (img.dataset.th === key) img.src = cache2.get(key);
        if (performance.now() - t > 8) break;
      }
      busy = queue.size > 0;
      if (busy) setTimeout(work, waiting === queue.size ? 300 : 16);
    }
    return function show(img, key) {
      if (failed || img.dataset.th === key) return;
      img.dataset.th = key;
      if (cache2.has(key)) {
        img.src = cache2.get(key);
        return;
      }
      if (!queue.has(key)) queue.set(key, []);
      queue.get(key).push(img);
      if (!busy) {
        busy = true;
        setTimeout(work, 0);
      }
    };
  }

  // src/icons.js
  var P7 = {
    build: '<path d="M3 11 12 4l9 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-6h4v6"/>',
    edit: '<path d="m13 7 4 4"/><path d="M5 21 15 9"/><path d="m11 5 3-2 7 7-2 3z"/>',
    furnish: '<path d="M6 11V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v5"/><path d="M4 11a2 2 0 0 1 2 2v2h12v-2a2 2 0 1 1 4 0v5H2v-5a2 2 0 0 1 2-2z"/><path d="M5 18v2M19 18v2"/>',
    terrain: '<path d="m2 19 7-12 4 7 2-3 7 8z"/>',
    power: '<path d="M13 2 5 14h6l-1 8 9-13h-7z"/>',
    generate: '<path d="M3 21V9l6-4v16M9 21V3h12v18z"/><path d="M13 7h4M13 11h4M13 15h4"/>',
    undo: '<path d="M8 5 3 10l5 5"/><path d="M3 10h11a6 6 0 0 1 0 12h-3"/>',
    redo: '<path d="m16 5 5 5-5 5"/><path d="M21 10H10a6 6 0 0 0 0 12h3"/>',
    dropper: '<path d="m13 6 5 5"/><path d="m15 9 3-3a2.1 2.1 0 0 0-3-3l-3 3"/><path d="m14 7-9 9-1 4 4-1 9-9"/>',
    rotate: '<path d="M20 12a8 8 0 1 1-2.5-5.8"/><path d="M20 3v5h-5"/>',
    wallsup: '<path d="M4 20V6l8-3 8 3v14z"/><path d="M12 3v17"/>',
    wallscut: '<path d="M4 20V6l8-3v17z"/><path d="M12 16h8v4h-8"/>',
    wallsdown: '<path d="M4 20v-4h16v4z"/><path d="M12 16v4"/>',
    person: '<circle cx="12" cy="6" r="3"/><path d="M6 21v-4a6 6 0 0 1 12 0v4"/>',
    worker: '<path d="M5 11a7 7 0 0 1 14 0"/><path d="M3 11h18"/><path d="M10 4.5V8M14 4.5V8"/><path d="M7 14a5 5 0 0 0 10 0"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    fold: '<path d="m6 9 6 6 6-6"/>',
    carve: '<path d="M3 9h9v12H3zM12 13h9v8h-9z"/><path d="m15 3 6 6M21 3l-6 6"/>',
    replace: '<path d="M3 3h8v8H3zM13 13h8v8h-8z"/><path d="M15 5h4v4M9 19H5v-4"/>',
    paint: '<path d="M4 3h13v6H4z"/><path d="M17 6h3v6h-9v3"/><path d="M9.5 15h3v6h-3z"/>',
    strike: '<path d="m12 2 2 6 6-2-3 5 5 3-6 1 1 6-5-4-5 4 1-6-6-1 5-3-3-5 6 2z"/>',
    repair: '<path d="M14 6a4 4 0 0 1 5-3l-2.500 2.500 2 2L21 5a4 4 0 0 1-5.500 5L7 19a2 2 0 0 1-3-3l8.500-8.500"/>',
    raise: '<path d="M2 20c5 0 5-9 10-9s5 9 10 9z"/><path d="M12 8V2M9 5l3-3 3 3"/>',
    lower: '<path d="M2 11c5 0 5 9 10 9s5-9 10-9"/><path d="M12 2v7M9 6l3 3 3-3"/>',
    flatten: '<path d="M2 18h20"/><path d="M12 4v9M8 9l4 4 4-4"/>',
    smooth: '<path d="M2 15c3-5 6-5 10 0s7 5 10 0"/><path d="M2 9c3-5 6-5 10 0s7 5 10 0"/>',
    wire: '<path d="M3 18c6 0 3-12 9-12s3 12 9 12"/><circle cx="3" cy="18" r="1"/><circle cx="21" cy="18" r="1"/>',
    wired: '<path d="M3 4h18v16H3z"/><path d="M3 12h5l2-4 4 8 2-4h5"/>',
    use: '<path d="M7 3h10v18H7z"/><path d="M10 7h4v5h-4z"/>'
  };
  var icon = (id) => `<svg viewBox="0 0 24 24" aria-hidden="true">${P7[id] || ""}</svg>`;

  // assets/soldier.gltf.json
  var soldier_gltf_default = { asset: { version: "2.0", generator: "THREE.GLTFExporter" }, scenes: [{ name: "AuxScene", nodes: [46] }], scene: 0, nodes: [{ matrix: [-99.82472935114424, 5.907218884086379, -0.0012684162921667017, 0, -5.896400522058208, -99.64320892298302, -6.038364889221149, 0, -0.3579633490325662, -6.027707076872211, 99.81688452470729, 0, 22.55807113647461, 139.3484191894531, 12.95681285858154, 1], name: "leghil_Cube005", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [22.55807113647461, 139.34841918945312, 12.956812858581543], rotation: [-3.461834423270419, 7267536596272615e-19, 176.6134196335456], scale: [99.99935913085938, 99.99999237060547, 99.99935913085938], parentMatrix: { elements: [-0.998260018967283, -0.05896403283019229, -0.003579607303888888, 0, 0.05907221429287812, -0.9964322075433251, -0.06027710401861893, 0, -12654869198021698e-21, -0.060383685528909034, 0.9981816893764934, 0, 14.287208557128906, -9.166778564453125, 0.0459442138671875, 1] }, parentMatrixWorld: { elements: [-0.998260018967283, -0.05896403310044493, -0.003579602852228567, 0, 0.05907221429287812, -0.9964322120941165, -0.06027702879008541, 0, -12654869198021698e-21, -0.06038361016829332, 0.9981816939353315, 0, 14.287208557128906, 140.96374478100455, -4.452883872446366, 1] } } }, mesh: 0 }, { matrix: [-99.88695512398318, 4.731928222653335, -0.27726871013041166, 0, -4.731387317727474, -99.88779570989382, -0.2092083820873039, 0, -0.28685714944759766, -0.1958531962590954, 99.99874826824005, 0, 21.69585227966309, 74.53331756591795, 8.621585845947267, 1], name: "leglol_Cube011", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [21.695852279663086, 74.53331756591797, 8.621585845947266], rotation: [-0.11986811238643127, 0.15886449048323728, 177.28776421030096], scale: [99.99935913085938, 100.00000762939453, 99.99935150146484], parentMatrix: { elements: [0.9999316928685532, -0.01168800913049566, 6292416401223316e-21, 0, 0.011667719317111842, 0.9982272794037372, 0.058360299533028286, 0, -6883970575688891e-19, -0.058356246646835114, 0.9982955847777671, 0, 35017728805541992e-22, 65.70394897460936, 28885551550672517e-23, 1] }, parentMatrixWorld: { elements: [-0.9988822673485929, -0.04731407660242827, -0.0028685589021060255, 0, 0.04731933951317234, -0.9988777975532857, -0.0019577576145627246, 0, -0.002772666747550478, -0.002092056821244588, 1.0000003832089173, 0, 18.168482815161845, 75.4942133369948, -8.413322420615867, 1] } } }, mesh: 1 }, { matrix: [0.9999999999999999, 2775557561562891e-32, -1301042606982599e-33, 0, -27755575615628914e-33, 1, -1734723475976807e-33, 0, 13010426069825992e-34, 1734723475976807e-33, 1, 0, 0, 10.430891036987305, -8881784197001252e-31, 1], name: "mixamorigLeftToe_End_end", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [0, 10.430891036987305, 0], parentMatrix: { elements: [0.9999999999997654, -24738259455275983e-24, 6842892617208743e-22, 0, 24738252404438046e-24, 0.999999940395355, 8149080922557932e-24, 0, -6842892619224683e-22, -814906448015764e-23, 0.9999999999997659, 0, 8493661880493164e-22, 10.430808067321777, 8940696671899673e-23, 1] }, parentMatrixWorld: { elements: [-0.9794815632724434, -0.1678526837811581, 0.1115952147974653, 0, 0.11390750629509894, -0.004180968824054601, 0.9934888052803745, 0, -0.1662924548901986, 0.9858030061893739, 0.023214156775847705, 0, 27.411425430212073, 0.33994014321558497, 23.19803019173885, 1] } } } }, { matrix: [0.9999999999997654, -24738259455275983e-24, 6842892617208743e-22, 0, 24738252404438046e-24, 0.999999940395355, 8149080922557932e-24, 0, -6842892619224683e-22, -814906448015764e-23, 0.9999999999997659, 0, 8493661880493164e-22, 10.430808067321777, 8940696671899673e-23, 1], name: "mixamorigLeftToe_End", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [8493661880493164e-22, 10.430808067321777, 8940696716308594e-23], rotation: [46690797168258943e-23, -39206886661459915e-21, -14173978584653722e-22], scale: [1, 0.9999999403953552, 1], parentMatrix: { elements: [0.9882561971787742, 4913295283475031e-22, -0.15280526927740892, 0, 0.0929540403719858, 0.7936921504817139, 0.6011755801957288, 0, 0.12128065261081875, -0.6083194324077659, 0.7843712341989747, 0, 22687017917633057e-22, 27.58650779724121, -22351741773007916e-22, 1] }, parentMatrixWorld: { elements: [-0.9794814466621997, -0.16785335845896018, 0.11159522348942069, 0, 0.11390753867031272, -0.004180972954248796, 0.9934888615470799, 0, -0.16629312421063386, 0.9858028912952829, 0.02321424123527105, 0, 26.223278603727195, 0.3835511240673384, 12.835138463058517, 1] } } }, children: [2] }, { matrix: [0.9882561971787742, 4913295283475031e-22, -0.15280526927740892, 0, 0.0929540403719858, 0.7936921504817139, 0.6011755801957288, 0, 0.12128065261081875, -0.6083194324077659, 0.7843712341989747, 0, 22687017917633057e-22, 27.58650779724121, -22351741773007916e-22, 1], name: "mixamorigLeftToeBase", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [22687017917633057e-22, 27.58650779724121, -22351741790771484e-22], rotation: [37.468095522372145, 8.789532240042105, 28485638038136135e-21], scale: [0.9999998807907104, 0.9999998807907104, 0.9999998807907104], parentMatrix: { elements: [0.978074600821798, -424228004960371e-21, 0.2082545462116375, 0, -0.16504125291392263, 0.6098732610632662, 0.7751231328423726, 0, -0.12700922319896107, -0.792498934447566, 0.5965015474597443, 0, 23879110848668006e-22, 58.54164505004883, 11250376719118549e-22, 1] }, parentMatrixWorld: { elements: [-0.9775588154344436, -0.046711953178193995, 0.20544896224406112, 0, 0.19156642268128068, -0.6030016869519527, 0.7744028764109652, 0, 0.08771283469470602, 0.7963709991887149, 0.5984176303057609, 0, 20.938632404583338, 17.01826374892037, -8.527931653793388, 1] } } }, children: [3] }, { matrix: [-97.7546434346163, 19.156229629111362, 8.771392603934098, 0, -4.670851939470265, -60.30024181939402, 79.63704791769943, 0, 20.54463142235362, 77.43923119667562, 59.84105920045226, 0, 23.015628814697273, 12.85497570037842, -10.286167144775392, 1], name: "footl_Cube006", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [23.015628814697266, 12.854975700378418, -10.28616714477539], rotation: [53.0778064364247, -5.032137602138663, 168.91268187267968], scale: [99.99934387207031, 99.9999771118164, 99.99934387207031], parentMatrix: { elements: [0.978074600821798, -424228004960371e-21, 0.2082545462116375, 0, -0.16504125291392263, 0.6098732610632662, 0.7751231328423726, 0, -0.12700922319896107, -0.792498934447566, 0.5965015474597443, 0, 23879110848668006e-22, 58.54164505004883, 11250376719118549e-22, 1] }, parentMatrixWorld: { elements: [-0.9775588154344436, -0.046711953178193995, 0.20544896224406112, 0, 0.19156642268128068, -0.6030016869519527, 0.7744028764109652, 0, 0.08771283469470602, 0.7963709991887149, 0.5984176303057609, 0, 20.938632404583338, 17.01826374892037, -8.527931653793388, 1] } } }, mesh: 2 }, { matrix: [0.978074600821798, -424228004960371e-21, 0.2082545462116375, 0, -0.16504125291392263, 0.6098732610632662, 0.7751231328423726, 0, -0.12700922319896107, -0.792498934447566, 0.5965015474597443, 0, 23879110848668006e-22, 58.54164505004883, 11250376719118549e-22, 1], name: "mixamorigLeftFoot", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [2387911081314087e-21, 58.54164505004883, 1125037670135498e-21], rotation: [52.419663068380615, -12.020084505184844, -24851350005813774e-21], scale: [0.9999999403953552, 0.9999999403953552, 1], parentMatrix: { elements: [0.9999316928685532, -0.01168800913049566, 6292416401223316e-21, 0, 0.011667719317111842, 0.9982272794037372, 0.058360299533028286, 0, -6883970575688891e-19, -0.058356246646835114, 0.9982955847777671, 0, 35017728805541992e-22, 65.70394897460936, 28885551550672517e-23, 1] }, parentMatrixWorld: { elements: [-0.9988822673485929, -0.04731407660242827, -0.0028685589021060255, 0, 0.04731933951317234, -0.9988777975532857, -0.0019577576145627246, 0, -0.002772666747550478, -0.002092056821244588, 1.0000003832089173, 0, 18.168482815161845, 75.4942133369948, -8.413322420615867, 1] } } }, children: [4, 5] }, { matrix: [0.9999316928685532, -0.01168800913049566, 6292416401223316e-21, 0, 0.011667719317111842, 0.9982272794037372, 0.058360299533028286, 0, -6883970575688891e-19, -0.058356246646835114, 0.9982955847777671, 0, 35017728805541992e-22, 65.70394897460936, 28885551550672517e-23, 1], name: "mixamorigLeftLeg", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [35017728805541992e-22, 65.70394897460938, 288855517283082e-21], rotation: [3.345700289925869, -3605289027314199e-19, -0.6696888423406432], scale: [1, 0.9999998807907104, 1], parentMatrix: { elements: [-0.998260018967283, -0.05896403283019229, -0.003579607303888888, 0, 0.05907221429287812, -0.9964322075433251, -0.06027710401861893, 0, -12654869198021698e-21, -0.060383685528909034, 0.9981816893764934, 0, 14.287208557128906, -9.166778564453125, 0.0459442138671875, 1] }, parentMatrixWorld: { elements: [-0.998260018967283, -0.05896403310044493, -0.003579602852228567, 0, 0.05907221429287812, -0.9964322120941165, -0.06027702879008541, 0, -12654869198021698e-21, -0.06038361016829332, 0.9981816939353315, 0, 14.287208557128906, 140.96374478100455, -4.452883872446366, 1] } } }, children: [1, 6] }, { matrix: [-0.998260018967283, -0.05896403283019229, -0.003579607303888888, 0, 0.05907221429287812, -0.9964322075433251, -0.06027710401861893, 0, -12654869198021698e-21, -0.060383685528909034, 0.9981816893764934, 0, 14.287208557128906, -9.166778564453125, 0.0459442138671875, 1], name: "mixamorigLeftUpLeg", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [14.287208557128906, -9.166778564453125, 0.0459442138671875], rotation: [-3.455740613870298, 0.20509553301496772, -176.61964876606865], scale: [1.0000063180923462, 1, 1.0000064373016357], parentMatrix: { elements: [1, 0, 0, 0, 0, 1, 13234889800848443e-39, 0, 0, -13234889800848443e-39, 1, 0, 0, 150.13052368164065, -4.498817443847657, 1] }, parentMatrixWorld: { elements: [1, 0, 0, 0, 0, 0.999999999999997, -7549789415861588e-23, 0, 0, 7549789415861588e-23, 0.999999999999997, 0, 0, 150.13052334198895, -4.498828778386031, 1] } } }, children: [0, 7] }, { matrix: [-97.88326263714912, -18.886632449125354, -7.877609083416393, 0, 5.013074297391219, -59.45359443982381, 80.25050636544937, 0, -19.840161123499794, 78.15698699821901, 59.14198208048202, 0, -23.153100967407223, 13.271281242370607, -9.927991867065431, 1], name: "footr_Cube007", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [-23.153100967407227, 13.271281242370605, -9.92799186706543], rotation: [53.610892455860444, 4.518242706723366, -169.0789559978345], scale: [99.99947357177734, 100.0000228881836, 99.99960327148438], parentMatrix: { elements: [0.9796285592235164, 3384473962336765e-22, -0.2008180419024715, 0, 0.16244885164466386, 0.5878962122352659, 0.7924573506866796, 0, 0.11806043438809286, -0.8089365129958633, 0.5759198643846052, 0, -1359730955385885e-21, 58.552101135253906, -6593763828277588e-22, 1] }, parentMatrixWorld: { elements: [-0.9788427604339643, 0.05013307699357904, -0.19840308017294409, 0, -0.18886934293666938, -0.5945351158005585, 0.7815764616539458, 0, -0.07877541105025306, 0.8025052083714589, 0.5914239508901538, 0, -20.93867997888351, 17.018225926143565, -9.094425356902317, 1] } } }, mesh: 3 }, { matrix: [1.0000000000000002, 9215875710446749e-51, 10625181290357956e-33, 0, 9215875710446746e-51, 1, -1734723475976808e-33, 0, -10625181290357951e-33, 17347234759768075e-34, 0.9999999999999999, 0, 3552713678800501e-30, 10.48050212860107, 0, 1], name: "mixamorigRightToe_End_end", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [0, 10.480502128601074, 0], parentMatrix: { elements: [1.000000119209147, 4441245056228492e-23, -5321344427038308e-22, 0, -4441244217047903e-23, 0.999999999999999, 5820778079779147e-24, 0, 5321344429623452e-22, -5820755140278973e-24, 1.0000001192091479, 0, -16279518675332838e-22, 10.480448722839355, -26822090237743623e-23, 1] }, parentMatrixWorld: { elements: [-0.9799799885244025, 0.1652305724226692, -0.11112401136273783, 0, -0.11337184000976398, -0.0042051146675455, 0.9935478203481876, 0, 0.16369676278724155, 0.9862460910737418, 0.022852976187179366, 0, -27.411607177883738, 0.3385020095345057, 23.187640684461506, 1] } } } }, { matrix: [1.000000119209147, 4441245056228492e-23, -5321344427038308e-22, 0, -4441244217047903e-23, 0.999999999999999, 5820778079779147e-24, 0, 5321344429623452e-22, -5820755140278973e-24, 1.0000001192091479, 0, -16279518675332838e-22, 10.480448722839355, -26822090237743623e-23, 1], name: "mixamorigRightToe_End", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [-16279518604278564e-22, 10.480448722839355, -2682209014892578e-22], rotation: [33350601756684004e-23, 30489054063549785e-21, 25446456722264304e-22], scale: [1.0000001192092896, 1, 1.0000001192092896], parentMatrix: { elements: [0.9895667878562655, -3439276632238862e-22, 0.14407488459725937, 0, -0.08636017200762508, 0.8004396175564926, 0.5931598247988671, 0, -0.11532343578297378, -0.5994135228717383, 0.7920883370923365, 0, -20302831771346064e-23, 27.98093605041504, -3546476367688456e-21, 1] }, parentMatrixWorld: { elements: [-0.9799797795577733, 0.16523107772777745, -0.11112403008074138, 0, -0.11337188448590482, -0.004205113069948252, 0.9935478152798766, 0, 0.1636972640941143, 0.9862458855545857, 0.022853038379010537, 0, -26.22342050737043, 0.38257401495784293, 12.774813577956781, 1] } } }, children: [10] }, { matrix: [0.9895667878562655, -3439276632238862e-22, 0.14407488459725937, 0, -0.08636017200762508, 0.8004396175564926, 0.5931598247988671, 0, -0.11532343578297378, -0.5994135228717383, 0.7920883370923365, 0, -20302831771346064e-23, 27.98093605041504, -3546476367688456e-21, 1], name: "mixamorigRightToeBase", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [-20302832126617432e-23, 27.98093605041504, -3546476364135742e-21], rotation: [36.82790872165602, -8.28371148199941, -19913363906889747e-21], scale: [1, 1.0000001192092896, 1], parentMatrix: { elements: [0.9796285592235164, 3384473962336765e-22, -0.2008180419024715, 0, 0.16244885164466386, 0.5878962122352659, 0.7924573506866796, 0, 0.11806043438809286, -0.8089365129958633, 0.5759198643846052, 0, -1359730955385885e-21, 58.552101135253906, -6593763828277588e-22, 1] }, parentMatrixWorld: { elements: [-0.9788427604339643, 0.05013307699357904, -0.19840308017294409, 0, -0.18886934293666938, -0.5945351158005585, 0.7815764616539458, 0, -0.07877541105025306, 0.8025052083714589, 0.5914239508901538, 0, -20.93867997888351, 17.018225926143565, -9.094425356902317, 1] } } }, children: [11] }, { matrix: [0.9796285592235164, 3384473962336765e-22, -0.2008180419024715, 0, 0.16244885164466386, 0.5878962122352659, 0.7924573506866796, 0, 0.11806043438809286, -0.8089365129958633, 0.5759198643846052, 0, -1359730955385885e-21, 58.552101135253906, -6593763828277588e-22, 1], name: "mixamorigRightFoot", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [-13597309589385986e-22, 58.552101135253906, -6593763828277588e-22], rotation: [53.99215020023597, 11.584799964474517, 19794857151902665e-21], scale: [1, 1.0000001192092896, 1.0000001192092896], parentMatrix: { elements: [0.9999305233248603, 0.011782584241941592, -4750433334862927e-21, 0, -0.011776306769171829, 0.9994107823143676, 0.032237983550089416, 0, 38459439126478195e-20, -0.032235687819618795, 0.9994801019026769, 0, -6407499313354492e-22, 65.67035675048825, 15328987501561642e-23, 1] }, parentMatrixWorld: { elements: [-0.9988841806965135, 0.047274361097553015, 0.0024285967240917543, 0, -0.04731158500192492, -0.9987004524648592, -0.018938649790417178, 0, 0.0015301098032947007, -0.019032656203245416, 0.9998215029428253, 0, -18.168488626186463, 75.49423587442057, -7.98552695644773, 1] } } }, children: [9, 12] }, { matrix: [-99.88737369331179, -4.731160392879719, 0.15301183656633557, 0, 4.727425191001714, -99.87006813099805, -1.9032783433501903, 0, 0.2428604915648013, -1.8939036875368787, 99.98137990611627, 0, -21.697639465332035, 74.3853302001953, 9.448756217956545, 1], name: "leglor_Cube008", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [-21.69763946533203, 74.38533020019531, 9.448756217956543], rotation: [-1.0905652057185347, -0.08766982023651765, -177.28821500278616], scale: [99.99947357177734, 100.00000762939453, 99.9996109008789], parentMatrix: { elements: [0.9999305233248603, 0.011782584241941592, -4750433334862927e-21, 0, -0.011776306769171829, 0.9994107823143676, 0.032237983550089416, 0, 38459439126478195e-20, -0.032235687819618795, 0.9994801019026769, 0, -6407499313354492e-22, 65.67035675048825, 15328987501561642e-23, 1] }, parentMatrixWorld: { elements: [-0.9988841806965135, 0.047274361097553015, 0.0024285967240917543, 0, -0.04731158500192492, -0.9987004524648592, -0.018938649790417178, 0, 0.0015301098032947007, -0.019032656203245416, 0.9998215029428253, 0, -18.168488626186463, 75.49423587442057, -7.98552695644773, 1] } } }, mesh: 4 }, { matrix: [0.9999305233248603, 0.011782584241941592, -4750433334862927e-21, 0, -0.011776306769171829, 0.9994107823143676, 0.032237983550089416, 0, 38459439126478195e-20, -0.032235687819618795, 0.9994801019026769, 0, -6407499313354492e-22, 65.67035675048825, 15328987501561642e-23, 1], name: "mixamorigRightLeg", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [-6407499313354492e-22, 65.67035675048828, 15328987501561642e-23], rotation: [1.8474206020817632, 2721797971700767e-19, 0.6751080104776666], scale: [0.9999999403953552, 0.9999999403953552, 0.9999998807907104], parentMatrix: { elements: [-0.998257156335875, 0.05902476648425218, 0.003035985949291524, 0, -0.05910247637969862, -0.99694157050119, -0.05112889470586182, 0, 8829519169266791e-21, -0.05121915826580465, 0.9986913765409055, 0, -14.287208557128906, -9.166778564453125, -0.12905120849609375, 1] }, parentMatrixWorld: { elements: [-0.998257156335875, 0.05902476671346255, 0.0030359814930459423, 0, -0.05910247637969862, -0.9969415743613109, -0.0511288194388725, 0, 8829519169266791e-21, -0.051219082866708655, 0.998691380407841, 0, -14.287208557128906, 140.96374476779275, -4.627879294809646, 1] } } }, children: [13, 14] }, { matrix: [-99.82465706869888, -5.910247803388666, 8837308184134715e-19, 0, 5.902477449558131, -99.69418089749983, -5.121924139624602, 0, 0.3035998077611049, -5.112897287045521, 99.86834715235415, 0, -22.568489074707028, 139.45161437988276, 11.8419828414917, 1], name: "leghir_Cube010", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [-22.56848907470703, 139.4516143798828, 11.8419828414917], rotation: [-2.9359305611903586, -506343165378194e-18, -176.61168476549642], scale: [99.99946594238281, 100.00001525878906, 99.99960327148438], parentMatrix: { elements: [-0.998257156335875, 0.05902476648425218, 0.003035985949291524, 0, -0.05910247637969862, -0.99694157050119, -0.05112889470586182, 0, 8829519169266791e-21, -0.05121915826580465, 0.9986913765409055, 0, -14.287208557128906, -9.166778564453125, -0.12905120849609375, 1] }, parentMatrixWorld: { elements: [-0.998257156335875, 0.05902476671346255, 0.0030359814930459423, 0, -0.05910247637969862, -0.9969415743613109, -0.0511288194388725, 0, 8829519169266791e-21, -0.051219082866708655, 0.998691380407841, 0, -14.287208557128906, 140.96374476779275, -4.627879294809646, 1] } } }, mesh: 5 }, { matrix: [-0.998257156335875, 0.05902476648425218, 0.003035985949291524, 0, -0.05910247637969862, -0.99694157050119, -0.05112889470586182, 0, 8829519169266791e-21, -0.05121915826580465, 0.9986913765409055, 0, -14.287208557128906, -9.166778564453125, -0.12905120849609375, 1], name: "mixamorigRightUpLeg", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [-14.287208557128906, -9.166778564453125, -0.12905120849609375], rotation: [-2.93076160209254, -0.1739485363783873, 176.61616536959193], scale: [1.0000052452087402, 0.9999998807907104, 1.0000039339065552], parentMatrix: { elements: [1, 0, 0, 0, 0, 1, 13234889800848443e-39, 0, 0, -13234889800848443e-39, 1, 0, 0, 150.13052368164065, -4.498817443847657, 1] }, parentMatrixWorld: { elements: [1, 0, 0, 0, 0, 0.999999999999997, -7549789415861588e-23, 0, 0, 7549789415861588e-23, 0.999999999999997, 0, 0, 150.13052334198895, -4.498828778386031, 1] } } }, children: [15, 16] }, { matrix: [-10.706660187282102, 64.91545923800483, -75.3083597861098, 0, -25.322291894450345, -75.02639015430246, -61.07230871077245, 0, -96.14649149259701, 12.53099525565409, 24.470897116532257, 0, 51.187263488769545, 148.74273681640625, 157.62120056152344, 1], name: "armhil_Cube001", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [51.18726348876953, 148.74273681640625, 157.62120056152344], rotation: [-68.16464587894528, 48.85820435965004, 99.36561253591302], scale: [99.99999237060547, 100.0000228881836, 99.99999237060547], parentMatrix: { elements: [0.9730863392367479, 5402047904811962e-23, 0.23044057190854178, 0, -0.10373999204021878, 0.8929373871433621, 0.43806487726486415, 0, -0.2057689907721485, -0.45018087769426884, 0.8689052306178329, 0, 2980232265414884e-22, 20.10490798950196, 2390146255493164e-20, 1] }, parentMatrixWorld: { elements: [-0.10706532083372586, -0.253223584439247, -0.961464635853618, 0, 0.6491593791952355, -0.7502593640768793, 0.12530976907663705, 0, -0.7530795413614899, -0.6107276808932466, 0.24470927449675078, 0, 27.625375720229854, 220.82102451025673, -7.995564056414868, 1] } } }, mesh: 6 }, { matrix: [1, 0, 0, 0, 0, 1, -1214306433183765e-31, 0, 0, 1214306433183765e-31, 1, 0, 0, 38.27507400512694, 2842170943040401e-29, 1], name: "mixamorigLeftHand_end", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [0, 38.27507400512695, 0], parentMatrix: { elements: [0.9999999403953334, 5960464825351138e-23, 20163133959694112e-23, 0, -5960464429487205e-23, 0.9999999999999976, -3725290999637222e-23, 0, -20163135383555234e-23, 37252897978206395e-24, 0.9999999999999789, 0, 3933906569386636e-21, 38.27507781982426, -16808509826660156e-21, 1] }, parentMatrixWorld: { elements: [-0.015469619976936102, -0.3553993984928985, -0.9345860765182818, 0, 0.5462266791947752, -0.7859019185430204, 0.28981720960270846, 0, -0.8374943273291208, -0.5060127820014388, 0.20628631943072362, 0, 71.30045307565874, 164.4264519357953, 7.492240002652832, 1] } } } }, { matrix: [-1.547163375309639, 54.62216294481752, -83.74977059575178, 0, -35.53995662267766, -78.59058323872752, -50.60075381940547, 0, -93.45864511418343, 28.981751388334004, 20.628614589591855, 0, 66.54225158691406, 88.10632324218753, 141.36888122558597, 1], name: "handl_Cube004", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [66.54225158691406, 88.1063232421875, 141.36888122558594], rotation: [-67.8205477787492, 56.87682595467749, 91.62245930030133], scale: [99.99999237060547, 100.0000228881836, 100], parentMatrix: { elements: [0.9999999403953334, 5960464825351138e-23, 20163133959694112e-23, 0, -5960464429487205e-23, 0.9999999999999976, -3725290999637222e-23, 0, -20163135383555234e-23, 37252897978206395e-24, 0.9999999999999789, 0, 3933906569386636e-21, 38.27507781982426, -16808509826660156e-21, 1] }, parentMatrixWorld: { elements: [-0.015469619976936102, -0.3553993984928985, -0.9345860765182818, 0, 0.5462266791947752, -0.7859019185430204, 0.28981720960270846, 0, -0.8374943273291208, -0.5060127820014388, 0.20628631943072362, 0, 71.30045307565874, 164.4264519357953, 7.492240002652832, 1] } } }, mesh: 7 }, { matrix: [0.9999999403953334, 5960464825351138e-23, 20163133959694112e-23, 0, -5960464429487205e-23, 0.9999999999999976, -3725290999637222e-23, 0, -20163135383555234e-23, 37252897978206395e-24, 0.9999999999999789, 0, 3933906569386636e-21, 38.27507781982426, -16808509826660156e-21, 1], name: "mixamorigLeftHand", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [3933906555175781e-21, 38.27507781982422, -16808509826660156e-21], rotation: [-2134434522739984e-21, -11552625465063879e-21, 3415094992117375e-21], scale: [0.9999999403953552, 1, 1], parentMatrix: { elements: [0.9902238765587801, 0.1394867559434091, -21983430660314484e-24, 0, -0.1381220557115581, 0.9805358192432674, 0.13954098214382166, 0, 0.019464142796246614, -0.13817682571283865, 0.9902162955542246, 0, -476837158203125e-21, 35.073360443115234, 667572021484375e-20, 1] }, parentMatrixWorld: { elements: [-0.015469484591528884, -0.3553992708049001, -0.934586191092177, 0, 0.5462266470736218, -0.7859019585769196, 0.28981716158179, 0, -0.8374943507967971, -0.5060128243839601, 0.20628612019231984, 0, 50.39357163547767, 194.5069034518652, -3.600527266473727, 1] } } }, children: [19, 20] }, { matrix: [-1.5471503290732211, 54.6221624911546, -83.74978024239317, 0, -35.53993371686918, -78.59057015690378, -50.600744992671174, 0, -93.45864381895316, 28.981744582370727, 20.628593035043078, 0, 66.54222106933592, 126.3814163208008, 141.3688812255859, 1], name: "armlol_Cube003", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [66.54222106933594, 126.38141632080078, 141.36888122558594], rotation: [-67.82056826931671, 56.87682936977208, 91.622445639923], scale: [100, 100, 99.99999237060547], parentMatrix: { elements: [0.9902238765587801, 0.1394867559434091, -21983430660314484e-24, 0, -0.1381220557115581, 0.9805358192432674, 0.13954098214382166, 0, 0.019464142796246614, -0.13817682571283865, 0.9902162955542246, 0, -476837158203125e-21, 35.073360443115234, 667572021484375e-20, 1] }, parentMatrixWorld: { elements: [-0.015469484591528884, -0.3553992708049001, -0.934586191092177, 0, 0.5462266470736218, -0.7859019585769196, 0.28981716158179, 0, -0.8374943507967971, -0.5060128243839601, 0.20628612019231984, 0, 50.39357163547767, 194.5069034518652, -3.600527266473727, 1] } } }, mesh: 8 }, { matrix: [0.9902238765587801, 0.1394867559434091, -21983430660314484e-24, 0, -0.1381220557115581, 0.9805358192432674, 0.13954098214382166, 0, 0.019464142796246614, -0.13817682571283865, 0.9902162955542246, 0, -476837158203125e-21, 35.073360443115234, 667572021484375e-20, 1], name: "mixamorigLeftForeArm", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [-476837158203125e-21, 35.073360443115234, 667572021484375e-20], rotation: [8.02128622257741, 12595578707324421e-22, 8.018148604427436], scale: [0.9999999403953552, 0.9999999403953552, 1], parentMatrix: { elements: [0.9730863392367479, 5402047904811962e-23, 0.23044057190854178, 0, -0.10373999204021878, 0.8929373871433621, 0.43806487726486415, 0, -0.2057689907721485, -0.45018087769426884, 0.8689052306178329, 0, 2980232265414884e-22, 20.10490798950196, 2390146255493164e-20, 1] }, parentMatrixWorld: { elements: [-0.10706532083372586, -0.253223584439247, -0.961464635853618, 0, 0.6491593791952355, -0.7502593640768793, 0.12530976907663705, 0, -0.7530795413614899, -0.6107276808932466, 0.24470927449675078, 0, 27.625375720229854, 220.82102451025673, -7.995564056414868, 1] } } }, children: [21, 22] }, { matrix: [0.9730863392367479, 5402047904811962e-23, 0.23044057190854178, 0, -0.10373999204021878, 0.8929373871433621, 0.43806487726486415, 0, -0.2057689907721485, -0.45018087769426884, 0.8689052306178329, 0, 2980232265414884e-22, 20.10490798950196, 2390146255493164e-20, 1], name: "mixamorigLeftArm", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [2980232238769531e-22, 20.104907989501953, 2390146255493164e-20], rotation: [26.755288733760235, -13.323012245030123, 3180751112520644e-21], scale: [0.9999999403953552, 1, 1], parentMatrix: { elements: [-0.016567185162417158, 3778860984489906e-20, -0.9998625752172039, 0, 0.9186806830181932, -0.394706574559322, -0.015236962329686084, 0, -0.39465302549343106, -0.9188071409269521, 0.0065044631781261105, 0, 9.155394554138184, 20.872547149658203, -0.1509144306182859, 1] }, parentMatrixWorld: { elements: [-0.016567185162417158, -0.042907721173115414, -0.998941429231546, 0, 0.9186806830181932, -0.39499672650120315, 0.0017302898711689836, 0, -0.39465302549343106, -0.9176797472275237, 0.04596249023355421, 0, 9.155394554138184, 228.7624192993935, -8.03035217593288, 1] } } }, children: [18, 23] }, { matrix: [-0.016567185162417158, 3778860984489906e-20, -0.9998625752172039, 0, 0.9186806830181932, -0.394706574559322, -0.015236962329686084, 0, -0.39465302549343106, -0.9188071409269521, 0.0065044631781261105, 0, 9.155394554138184, 20.872547149658203, -0.1509144306182859, 1], name: "mixamorigLeftShoulder", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [9.155394554138184, 20.872547149658203, -0.15091443061828613], rotation: [113.1170099768181, 90.94927585570488, -0.1306875055577017], scale: [0.9999998211860657, 0.9999998211860657, 0.9999999403953552], parentMatrix: { elements: [1, 0, 0, 0, 0, 0.9999999403953552, 22351742234860645e-24, 0, 0, -22351743567128377e-24, 0.9999999999999998, 0, 0, 22.03371238708499, 8344650266334241e-22, 1] }, parentMatrixWorld: { elements: [1, 0, 0, 0, 0, 0.99907704456319, -0.0429513749293781, 0, 0, 0.04295137748947969, 0.9990771041128258, 0, 0, 207.91561856328525, -6.983072425265834, 1] } } }, children: [24] }, { matrix: [-11.069067688153545, -64.93471133802443, 75.23933464673695, 0, 25.32284483056251, -75.0486521731266, -61.04469561365082, 0, 96.10529610805196, 12.295660348554119, 24.75050041307855, 0, -51.19156265258788, 148.78060913085938, 157.58938598632812, 1], name: "armhir_Cube014", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [-51.19156265258789, 148.78060913085938, 157.58938598632812], rotation: [-67.92996057906363, -48.79812943080519, -99.67391361466905], scale: [99.99999237060547, 100.00000762939453, 99.99999237060547], parentMatrix: { elements: [0.9730872865925397, 3425347738089668e-23, -0.23043683011178434, 0, 0.10381350574075132, 0.8927726097890096, 0.4383831922374941, 0, 0.2057277052265531, -0.45050756620784915, 0.8687456728477541, 0, -29802322565330996e-23, 20.10492515563965, 953674313564079e-20, 1] }, parentMatrixWorld: { elements: [-0.11069082375814608, 0.2532283815353199, 0.9610528428812463, 0, -0.6493466535066525, -0.7504867715848009, 0.12295667512094896, 0, 0.7523937984292766, -0.6104461917679362, 0.2475050128503431, 0, -27.625343404309017, 220.82089587032957, -8.09993606047666, 1] } } }, mesh: 9 }, { matrix: [-1.6934090617555864, -54.60071642827026, 83.76094350679288, 0, 35.768997585240086, -78.55975147588072, -50.48710044707456, 0, 93.36868623035507, 29.10549006461232, 20.860462116555883, 0, -66.8889846801758, 126.39147949218753, 141.2011108398438, 1], name: "armlor_Cube013", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [-66.88898468017578, 126.3914794921875, 141.20111083984375], rotation: [-67.550365985751, -56.888529483820314, -91.77642542457177], scale: [100.00000762939453, 100.00001525878906, 100], parentMatrix: { elements: [0.9897742801797955, -0.14264247016357318, 4489933473957735e-22, 0, 0.14122159624683567, 0.9799154965905138, 0.14079090984599418, 0, -0.020083203132548518, -0.13935115804112014, 0.9900393526039939, 0, 10251998908472615e-21, 35.062980651855455, 11920928955078125e-23, 1] }, parentMatrixWorld: { elements: [-0.016934181939278755, 0.35768995189287817, 0.9336866530432837, 0, -0.5460065758080209, -0.7855975759577412, 0.2910550238601564, 0, 0.8376097035349029, -0.5048701888079179, 0.20860452815690955, 0, -50.393373597669736, 194.50659524210445, -3.7886986574767567, 1] } } }, mesh: 10 }, { matrix: [-1.693422802278984, -54.60073932636287, 83.7609465196313, 0, 35.769026385618716, -78.55974309546609, -50.48710819443434, 0, 93.3686831214868, 29.105503756205856, 20.860493501732808, 0, -66.8890151977539, 88.10135650634768, 141.20111083984375, 1], name: "handr_Cube015", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [-66.8890151977539, 88.10135650634766, 141.20111083984375], rotation: [-67.55033866499433, -56.88851923853656, -91.7764390849501], scale: [100.0000228881836, 100.0000228881836, 100.00000762939453], parentMatrix: { elements: [0.9999999999999745, 45634788388253436e-24, -2221204340475264e-22, 0, -4563481959419367e-23, 0.9999999403953429, -15273689306090197e-23, 0, 22212042707740737e-23, 15273691230115338e-23, 0.9999999999999639, 0, -19073486328125e-19, 38.290103912353516, 10728836343787407e-22, 1] }, parentMatrixWorld: { elements: [-0.016934392906403778, 0.35769002818427537, 0.9336866199901659, 0, -0.5460066704246015, -0.7855974683432795, 0.291054932041692, 0, 0.8376096163780865, -0.5048702293474029, 0.2086047800026258, 0, -71.30002119123006, 164.4259812014831, 7.355826893283589, 1] } } }, mesh: 11 }, { matrix: [1, 5551115123125783e-32, -13877787807814463e-33, 0, -5551115123125783e-32, 1, 24286128663675312e-33, 0, 1387778780781446e-32, -2428612866367531e-32, 0.9999999999999999, 0, 14210854715202004e-30, 38.29010009765629, 2842170943040401e-29, 1], name: "mixamorigRightHand_end", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [0, 38.29010009765625, 0], parentMatrix: { elements: [0.9999999999999745, 45634788388253436e-24, -2221204340475264e-22, 0, -4563481959419367e-23, 0.9999999403953429, -15273689306090197e-23, 0, 22212042707740737e-23, 15273691230115338e-23, 0.9999999999999639, 0, -19073486328125e-19, 38.290103912353516, 10728836343787407e-22, 1] }, parentMatrixWorld: { elements: [-0.016934392906403778, 0.35769002818427537, 0.9336866199901659, 0, -0.5460066704246015, -0.7855974683432795, 0.291054932041692, 0, 0.8376096163780865, -0.5048702293474029, 0.2086047800026258, 0, -71.30002119123006, 164.4259812014831, 7.355826893283589, 1] } } } }, { matrix: [0.9999999999999745, 45634788388253436e-24, -2221204340475264e-22, 0, -4563481959419367e-23, 0.9999999403953429, -15273689306090197e-23, 0, 22212042707740737e-23, 15273691230115338e-23, 0.9999999999999639, 0, -19073486328125e-19, 38.290103912353516, 10728836343787407e-22, 1], name: "mixamorigRightHand", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [-19073486328125e-19, 38.290103912353516, 10728836059570312e-22], rotation: [-8751179874078837e-21, 12726563414437822e-21, 2614680773868008e-21], scale: [1, 0.9999999403953552, 1], parentMatrix: { elements: [0.9897742801797955, -0.14264247016357318, 4489933473957735e-22, 0, 0.14122159624683567, 0.9799154965905138, 0.14079090984599418, 0, -0.020083203132548518, -0.13935115804112014, 0.9900393526039939, 0, 10251998908472615e-21, 35.062980651855455, 11920928955078125e-23, 1] }, parentMatrixWorld: { elements: [-0.016934181939278755, 0.35768995189287817, 0.9336866530432837, 0, -0.5460065758080209, -0.7855975759577412, 0.2910550238601564, 0, 0.8376097035349029, -0.5048701888079179, 0.20860452815690955, 0, -50.393373597669736, 194.50659524210445, -3.7886986574767567, 1] } } }, children: [28, 29] }, { matrix: [0.9897742801797955, -0.14264247016357318, 4489933473957735e-22, 0, 0.14122159624683567, 0.9799154965905138, 0.14079090984599418, 0, -0.020083203132548518, -0.13935115804112014, 0.9900393526039939, 0, 10251998908472615e-21, 35.062980651855455, 11920928955078125e-23, 1], name: "mixamorigRightForeArm", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [10251998901367188e-21, 35.06298065185547, 11920928955078125e-23], rotation: [8.093615364566906, -2572542383493084e-20, -8.200783593965346], parentMatrix: { elements: [0.9730872865925397, 3425347738089668e-23, -0.23043683011178434, 0, 0.10381350574075132, 0.8927726097890096, 0.4383831922374941, 0, 0.2057277052265531, -0.45050756620784915, 0.8687456728477541, 0, -29802322565330996e-23, 20.10492515563965, 953674313564079e-20, 1] }, parentMatrixWorld: { elements: [-0.11069082375814608, 0.2532283815353199, 0.9610528428812463, 0, -0.6493466535066525, -0.7504867715848009, 0.12295667512094896, 0, 0.7523937984292766, -0.6104461917679362, 0.2475050128503431, 0, -27.625343404309017, 220.82089587032957, -8.09993606047666, 1] } } }, children: [27, 30] }, { matrix: [0.9730872865925397, 3425347738089668e-23, -0.23043683011178434, 0, 0.10381350574075132, 0.8927726097890096, 0.4383831922374941, 0, 0.2057277052265531, -0.45050756620784915, 0.8687456728477541, 0, -29802322565330996e-23, 20.10492515563965, 953674313564079e-20, 1], name: "mixamorigRightArm", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [-2980232238769531e-22, 20.10492515563965, 95367431640625e-19], rotation: [26.776253999417587, 13.322791117655743, 2016858830608135e-21], parentMatrix: { elements: [-0.020334536305513108, -25553256272891818e-21, 0.9997931123796094, 0, -0.9186780092606921, -0.3945645931949295, -0.01869484147382022, 0, 0.3944834403792283, -0.9188680970861264, 0.00799981283058941, 0, -9.155394554138184, 20.874040603637695, -0.18567490577697732, 1] }, parentMatrixWorld: { elements: [-0.020334536305513108, 0.042916961709442314, 0.9988715049756601, 0, -0.9186780092606921, -0.39500339685171554, -0.0017304963053396925, 0, 0.3944834403792283, -0.9176764197994776, 0.047459077984820304, 0, -9.155394554138184, 228.76241836469129, -8.065144716693823, 1] } } }, children: [26, 31] }, { matrix: [-0.020334536305513108, -25553256272891818e-21, 0.9997931123796094, 0, -0.9186780092606921, -0.3945645931949295, -0.01869484147382022, 0, 0.3944834403792283, -0.9188680970861264, 0.00799981283058941, 0, -9.155394554138184, 20.874040603637695, -0.18567490577697732, 1], name: "mixamorigRightShoulder", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [-9.155394554138184, 20.874040603637695, -0.18567490577697754], rotation: [113.16683620681334, -91.16516447499065, 0.0720003124036638], scale: [0.9999998807907104, 1, 0.9999998807907104], parentMatrix: { elements: [1, 0, 0, 0, 0, 0.9999999403953552, 22351742234860645e-24, 0, 0, -22351743567128377e-24, 0.9999999999999998, 0, 0, 22.03371238708499, 8344650266334241e-22, 1] }, parentMatrixWorld: { elements: [1, 0, 0, 0, 0, 0.99907704456319, -0.0429513749293781, 0, 0, 0.04295137748947969, 0.9990771041128258, 0, 0, 207.91561856328525, -6.983072425265834, 1] } } }, children: [32] }, { matrix: [99.9999771118164, 0, 0, 0, 0, 99.99997711181642, 19508747926118218e-23, 0, 0, -19508752391317288e-23, 100.00000000000004, 0, 0, -247.94766235351565, 6.577998638153078, 1], name: "head_Cube016", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [0, -247.94766235351562, 6.577998638153076], rotation: [11177691755882353e-23, 0, 0], scale: [99.9999771118164, 99.9999771118164, 100], parentMatrix: { elements: [1, 0, 0, 0, 0, 1.0000000000000002, -3813524163120974e-24, 0, 0, 3813524163120974e-24, 1.0000000000000002, 0, 0, 15.267059326171847, 1.4697322845458984, 1] }, parentMatrixWorld: { elements: [1, 0, 0, 0, 0, 0.9999998809006715, -6930309235808426e-23, 0, 0, 7441856218443474e-23, 0.999999880680752, 0, 0, 247.9477046372508, -6.5780171790111925, 1] } } }, mesh: 12 }, { matrix: [1, 0, 0, 0, 0, 1.0000000000000002, -13234889800848441e-39, 0, 0, 13234889800848443e-39, 1.0000000000000004, 0, 0, 31.259613037109375, -4440892098500626e-31, 1], name: "mixamorigHeadTop_End_end", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [0, 31.259613037109375, 0], parentMatrix: { elements: [1, 0, 0, 0, 0, 1.0000000000000002, -3469460186843414e-33, 0, 0, 3469460186843415e-33, 1.0000000000000004, 0, 0, 31.115753173828125, 2.9954571723937997, 1] }, parentMatrixWorld: { elements: [1, 0, 0, 0, 0, 0.9999998809006717, -6930309236155374e-23, 0, 0, 7441856218790423e-23, 0.9999998806807524, 0, 0, 279.06345432813123, -3.582562520451006, 1] } } } }, { matrix: [1, 0, 0, 0, 0, 1.0000000000000002, -3469460186843414e-33, 0, 0, 3469460186843415e-33, 1.0000000000000004, 0, 0, 31.115753173828125, 2.9954571723937997, 1], name: "mixamorigHeadTop_End", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [0, 31.115753173828125, 2.995457172393799], rotation: [-1987846675914698e-31, 0, 0], parentMatrix: { elements: [1, 0, 0, 0, 0, 1.0000000000000002, -3813524163120974e-24, 0, 0, 3813524163120974e-24, 1.0000000000000002, 0, 0, 15.267059326171847, 1.4697322845458984, 1] }, parentMatrixWorld: { elements: [1, 0, 0, 0, 0, 0.9999998809006715, -6930309235808426e-23, 0, 0, 7441856218443474e-23, 0.999999880680752, 0, 0, 247.9477046372508, -6.5780171790111925, 1] } } }, children: [35] }, { matrix: [1, 0, 0, 0, 0, 1.0000000000000002, -3813524163120974e-24, 0, 0, 3813524163120974e-24, 1.0000000000000002, 0, 0, 15.267059326171847, 1.4697322845458984, 1], name: "mixamorigHead", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [0, 15.267059326171875, 1.4697322845458984], rotation: [-2184988396179911e-22, 0, 0], parentMatrix: { elements: [1, 0, 0, 0, 0, 0.9990771665851889, 0.042951312065066125, 0, 0, -0.04295130950496843, 0.9990771070355493, 0, 0, 24.787906646728487, -1192092895285768e-21, 1] }, parentMatrixWorld: { elements: [1, 0, 0, 0, 0, 0.9999998809006715, -6548956864999012e-23, 0, 0, 7060503847550192e-23, 0.999999880680752, 0, 0, 232.68064702560497, -8.04774828835661, 1] } } }, children: [34, 36] }, { matrix: [1, 0, 0, 0, 0, 0.9990771665851889, 0.042951312065066125, 0, 0, -0.04295130950496843, 0.9990771070355493, 0, 0, 24.787906646728487, -1192092895285768e-21, 1], name: "mixamorigNeck", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [0, 24.787906646728516, -11920928955078125e-22], rotation: [2.4616861945674553, 0, 0], scale: [1, 1, 0.9999999403953552], parentMatrix: { elements: [1, 0, 0, 0, 0, 0.9999999403953552, 22351742234860645e-24, 0, 0, -22351743567128377e-24, 0.9999999999999998, 0, 0, 22.03371238708499, 8344650266334241e-22, 1] }, parentMatrixWorld: { elements: [1, 0, 0, 0, 0, 0.99907704456319, -0.0429513749293781, 0, 0, 0.04295137748947969, 0.9990771041128258, 0, 0, 207.91561856328525, -6.983072425265834, 1] } } }, children: [37] }, { matrix: [1, 0, 0, 0, 0, 0.9999999403953552, 22351742234860645e-24, 0, 0, -22351743567128377e-24, 0.9999999999999998, 0, 0, 22.03371238708499, 8344650266334241e-22, 1], name: "mixamorigSpine2", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [0, 22.03371238708496, 8344650268554688e-22], rotation: [12806605711551405e-22, 0, 0], scale: [1, 0.9999999403953552, 1], parentMatrix: { elements: [1, 0, 0, 0, 0, 0.9999999999999987, 52154064192344585e-24, 0, 0, -52154064192344585e-24, 0.9999999999999987, 0, 0, 19.279470443725586, -5960464479759509e-22, 1] }, parentMatrixWorld: { elements: [1, 0, 0, 0, 0, 0.9990771031527873, -0.04295139982059491, 0, 0, 0.04295139982059491, 0.9990771031527873, 0, 0, 185.90224098405324, -6.036694468691054, 1] } } }, children: [25, 33, 38] }, { matrix: [1, 0, 0, 0, 0, 0.9999999999999987, 52154064192344585e-24, 0, 0, -52154064192344585e-24, 0.9999999999999987, 0, 0, 19.279470443725586, -5960464479759509e-22, 1], name: "mixamorigSpine1", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [0, 19.279470443725586, -5960464477539062e-22], rotation: [29882077618805785e-22, 0, 0], parentMatrix: { elements: [1, 0, 0, 0, 0, 0.9990771041554374, -0.042951376498308894, 0, 0, 0.042951376498308894, 0.9990771041554374, 0, 0, 16.510040283203125, -0.709782600402832, 1] }, parentMatrixWorld: { elements: [1, 0, 0, 0, 0, 0.9990771009126959, -0.042951451926526225, 0, 0, 0.042951451926526225, 0.9990771009126959, 0, 0, 166.64056357160493, -5.208612625262134, 1] } } }, children: [39] }, { matrix: [1, 0, 0, 0, 0, 0.9990771041554374, -0.042951376498308894, 0, 0, 0.042951376498308894, 0.9990771041554374, 0, 0, 16.510040283203125, -0.709782600402832, 1], name: "mixamorigSpine", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [0, 16.510040283203125, -0.709782600402832], rotation: [-2.4616900365488634, 0, 0], scale: [1, 0.9999999403953552, 0.9999999403953552], parentMatrix: { elements: [1, 0, 0, 0, 0, 1, 13234889800848443e-39, 0, 0, -13234889800848443e-39, 1, 0, 0, 150.13052368164065, -4.498817443847657, 1] }, parentMatrixWorld: { elements: [1, 0, 0, 0, 0, 0.999999999999997, -7549789415861588e-23, 0, 0, 7549789415861588e-23, 0.999999999999997, 0, 0, 150.13052334198895, -4.498828778386031, 1] } } }, children: [40] }, { matrix: [100, 0, 0, 0, 0, 100, -4547473398750358e-28, 0, 0, 4547473398750358e-28, 100, 0, 0, -150.13052368164062, 4.498817443847657, 1], name: "hips_Cube002", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [0, -150.13052368164062, 4.498817443847656], rotation: [-26055103368172175e-29, 0, 0], scale: [100, 100, 100], parentMatrix: { elements: [1, 0, 0, 0, 0, 1, 13234889800848443e-39, 0, 0, -13234889800848443e-39, 1, 0, 0, 150.13052368164065, -4.498817443847657, 1] }, parentMatrixWorld: { elements: [1, 0, 0, 0, 0, 0.999999999999997, -7549789415861588e-23, 0, 0, 7549789415861588e-23, 0.999999999999997, 0, 0, 150.13052334198895, -4.498828778386031, 1] } } }, mesh: 13 }, { matrix: [1, 0, 0, 0, 0, 1, 13234889800848443e-39, 0, 0, -13234889800848443e-39, 1, 0, 0, 150.13052368164065, -4.498817443847657, 1], name: "mixamorigHips", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", translation: [0, 150.13052368164062, -4.498817443847656], parentMatrix: { elements: [1, 0, 0, 0, 0, 0.999999999999997, -754978941586159e-22, 0, 0, 754978941586159e-22, 0.999999999999997, 0, 0, 0, 0, 1] }, parentMatrixWorld: { elements: [1, 0, 0, 0, 0, 0.999999999999997, -754978941586159e-22, 0, 0, 754978941586159e-22, 0.999999999999997, 0, 0, 0, 0, 1] } } }, children: [8, 17, 41, 42] }, { matrix: [1, 0, 0, 0, 0, 0.999999999999997, -754978941586159e-22, 0, 0, 754978941586159e-22, 0.999999999999997, 0, 0, 0, 0, 1], name: "Armature", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", rotation: [-4325710697414086e-21, 0, 0], parentMatrix: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] }, parentMatrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] } } }, children: [43] }, { matrix: [100, 0, 0, 0, 0, 99.99999999999972, -7549790126404325e-21, 0, 0, 7549790126404325e-21, 99.99999999999972, 0, 0, 0, 0, 1], name: "body_Cube", extras: { transformData: { inheritType: 1, eulerOrder: "ZYX", rotation: [-43257111045250854e-22, 0, 0], scale: [100, 100, 100], parentMatrix: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] }, parentMatrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] } } }, mesh: 14, skin: 0 }, { children: [44, 45] }], bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: 864, target: 34962, byteStride: 12 }, { buffer: 0, byteOffset: 864, byteLength: 864, target: 34962, byteStride: 12 }, { buffer: 0, byteOffset: 1728, byteLength: 576, target: 34962, byteStride: 8 }, { buffer: 0, byteOffset: 2304, byteLength: 792, target: 34962, byteStride: 12 }, { buffer: 0, byteOffset: 3096, byteLength: 792, target: 34962, byteStride: 12 }, { buffer: 0, byteOffset: 3888, byteLength: 528, target: 34962, byteStride: 8 }, { buffer: 0, byteOffset: 4416, byteLength: 1584, target: 34962, byteStride: 12 }, { buffer: 0, byteOffset: 6e3, byteLength: 1584, target: 34962, byteStride: 12 }, { buffer: 0, byteOffset: 7584, byteLength: 1056, target: 34962, byteStride: 8 }, { buffer: 0, byteOffset: 8640, byteLength: 1584, target: 34962, byteStride: 12 }, { buffer: 0, byteOffset: 10224, byteLength: 1584, target: 34962, byteStride: 12 }, { buffer: 0, byteOffset: 11808, byteLength: 1056, target: 34962, byteStride: 8 }, { buffer: 0, byteOffset: 12864, byteLength: 792, target: 34962, byteStride: 12 }, { buffer: 0, byteOffset: 13656, byteLength: 792, target: 34962, byteStride: 12 }, { buffer: 0, byteOffset: 14448, byteLength: 528, target: 34962, byteStride: 8 }, { buffer: 0, byteOffset: 14976, byteLength: 864, target: 34962, byteStride: 12 }, { buffer: 0, byteOffset: 15840, byteLength: 864, target: 34962, byteStride: 12 }, { buffer: 0, byteOffset: 16704, byteLength: 576, target: 34962, byteStride: 8 }, { buffer: 0, byteOffset: 17280, byteLength: 1152, target: 34962, byteStride: 12 }, { buffer: 0, byteOffset: 18432, byteLength: 1152, target: 34962, byteStride: 12 }, { buffer: 0, byteOffset: 19584, byteLength: 768, target: 34962, byteStride: 8 }, { buffer: 0, byteOffset: 20352, byteLength: 648, target: 34962, byteStride: 12 }, { buffer: 0, byteOffset: 21e3, byteLength: 648, target: 34962, byteStride: 12 }, { buffer: 0, byteOffset: 21648, byteLength: 432, target: 34962, byteStride: 8 }, { buffer: 0, byteOffset: 22080, byteLength: 864, target: 34962, byteStride: 12 }, { buffer: 0, byteOffset: 22944, byteLength: 864, target: 34962, byteStride: 12 }, { buffer: 0, byteOffset: 23808, byteLength: 576, target: 34962, byteStride: 8 }, { buffer: 0, byteOffset: 24384, byteLength: 1152, target: 34962, byteStride: 12 }, { buffer: 0, byteOffset: 25536, byteLength: 1152, target: 34962, byteStride: 12 }, { buffer: 0, byteOffset: 26688, byteLength: 768, target: 34962, byteStride: 8 }, { buffer: 0, byteOffset: 27456, byteLength: 864, target: 34962, byteStride: 12 }, { buffer: 0, byteOffset: 28320, byteLength: 864, target: 34962, byteStride: 12 }, { buffer: 0, byteOffset: 29184, byteLength: 576, target: 34962, byteStride: 8 }, { buffer: 0, byteOffset: 29760, byteLength: 648, target: 34962, byteStride: 12 }, { buffer: 0, byteOffset: 30408, byteLength: 648, target: 34962, byteStride: 12 }, { buffer: 0, byteOffset: 31056, byteLength: 432, target: 34962, byteStride: 8 }, { buffer: 0, byteOffset: 31488, byteLength: 5472, target: 34962, byteStride: 12 }, { buffer: 0, byteOffset: 36960, byteLength: 5472, target: 34962, byteStride: 12 }, { buffer: 0, byteOffset: 42432, byteLength: 3648, target: 34962, byteStride: 8 }, { buffer: 0, byteOffset: 46080, byteLength: 2376, target: 34962, byteStride: 12 }, { buffer: 0, byteOffset: 48456, byteLength: 2376, target: 34962, byteStride: 12 }, { buffer: 0, byteOffset: 50832, byteLength: 1584, target: 34962, byteStride: 8 }, { buffer: 0, byteOffset: 52416, byteLength: 4464, target: 34962, byteStride: 12 }, { buffer: 0, byteOffset: 56880, byteLength: 2976, target: 34962, byteStride: 8 }, { buffer: 0, byteOffset: 59856, byteLength: 5952, target: 34962, byteStride: 16 }, { buffer: 0, byteOffset: 65808, byteLength: 4464, target: 34962, byteStride: 12 }, { buffer: 0, byteOffset: 70272, byteLength: 2976, target: 34962, byteStride: 8 }, { buffer: 0, byteOffset: 73248, byteLength: 1600 }], buffers: [{ byteLength: 74848, uri: "data:application/octet-stream;base64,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BwAAAAAAAAAEAAcAAAAAAAcAAAAAAAAAAAABAAIABwABAAIABwAAAAIABwALAAMAAAABAAIABwACAAcACwADAAIAAQAHAAsAAAABAAIAAAAAAAEAAgAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAgAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAIAAAAAAAEAAgAHAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQAAAAAAAAABAAIAAAAAAAEAAgAAAAAAAQAAAAAAAQACAAcAAAACAAMABwAAAAEAAgAHAAAAAAABAAIABwABAAIABwAAAAEAAgAHAAAAAAABAAIABwAAAAEAAgAHAAAAAQACAAAAAAABAAIABwAAAAEAAgAAAAAAAQACAAAAAgADAAcAAAACAAMABwAAAAMABAAHAAAAAgADAAcAAAADAAQABwAAAAcAAAAAAAAAAgABAAMACwACAAMABwALAAIAAwAHAAAAAgABAAMACwACAAMABwAAAAEAAgAHAAAAAgADAAcACwADAAQABwALAAMABAAHAAAAAgADAAcACwADAAQABwAAAAIAAwAHAAAAAwAEAAcACwADAAQABwALAAMABAAHAAAAAwAHAAAAAAAEAAcAAAAAAAMABAAHAAAAAwAHAAAAAAADAAQABwAAAAMABAAHAAsABAAHAAAAAAADAAQABwAAAAMABAAHAAsABAAHAAAAAAADAAQABwALAAMABAAHAAAAAgADAAcAAAAHAAAAAAAAAAcAAAAAAAAAAgADAAcAAAAHAAAAAAAAAAIABwAAAAAAAgAHAAsAAwADAAQABwALAAMACwAAAAAAAgAHAAsAAwADAAsAAAAAAAEAAgALAAAAAAABAAIAAAAAAAEAAAAAAAAAAQACAAAAAAABAAIACwAAAAEAAgAAAAIAAQAHAAsAAAABAAIACwACAAEABwALAAAAAQACAAsAAAABAAIACwAAAAEAAgALAAAAAQACAAsAAAABAAIACwAAAAEAAgALAAEAAgALAAAAAQACAAAAAAABAAIACwAAAAEAAgALAAAAAQACAAAAAAABAAIACwAAAAIAAQADAAsAAAABAAAAAAAAAAEAAgAAAAEAAgALAAAAAAABAAAAAAABAAIACwAAAAEAAgAAAAAAAQACAAsAAAAAAAEAAgAAAAAAAQACAAAAAQACAAsAAAAAAAEAAgAAAAAAAQACAAsAAAABAAIAAAAAAAEAAgAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAsAAQACAAsAAAADAAsAAAAAAAIACwAAAAAAAQACAAsAAAABAAIACwAAAAIACwAAAAAAAQACAAsAAAACAAMACwAAAAIAAwALAAAAAgADAAsAAAABAAIACwAAAAIACwAAAAAAAAABAAIACwAAAAEAAgAAAAAAAQACAAAAAQACAAsAAAAAAAEAAgALAAEAAgALAAAAAQACAAsAAAABAAIACwAAAAEAAgALAAAAAgALAAAAAAABAAIACwAAAAIACwAAAAAAAgALAAAAAAACAAsAAAAAAAsAAAAAAAAAAAABAAIAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAIAAAAAAAEAAAAAAAAAAQACAAAACwAAAAAAAAACAAsAAAAAAAMACwAAAAAACwAAAAAAAAADAAsAAAAAAAQACwAAAAAAAwAEAAcACwADAAQACwAAAAMABAAHAAsACwAAAAAAAAALAAAAAAAAAAQACwAAAAAACwAAAAAAAAAEAAsAAAAAAAMABAALAAAAAAABAAIACwACAAEABwALAAIABwALAAMAAAABAAIACwACAAcACwADAAEAAgALAAAAAAABAAIAAAAAAAEAAAAAAAAAAQACAAAAAAABAAAAAAAAAAEAAAAAAAAAAQAAAAAAAAABAAAAAAAAAAEAAAAAAAAAAQACAAAAAAABAAIAAAAAAAEAAgAAAAAAAQACAAsAAAABAAIAAAAAAAEAAAAAAAAAAQACAAAAAAABAAIAAAAAAAEAAAAAAAAAAQACAAAAAQACAAsAAAABAAIACwAAAAIAAwALAAAAAAABAAIACwABAAIACwAAAAEAAgALAAAAAAABAAIACwAAAAEAAgAAAAAAAQACAAAAAAABAAIACwAAAAEAAgAAAAAAAQACAAsAAgADAAsAAAALAAAAAAAAAAMABAALAAAAAgADAAsAAAADAAQACwAAAAIAAwALAAAAAgABAAMACwABAAIACwAAAAIAAwALAAAAAgABAAMACwACAAMACwAAAAIAAwAHAAsAAgADAAcACwACAAMACwAAAAMABAALAAAAAgADAAcACwADAAQACwAAAAMABAAHAAsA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" }], accessors: [{ bufferView: 0, componentType: 5126, count: 72, max: [0.30942800641059875, 1.473546028137207, 0.13314500451087952], min: [-0.025348000228405, 0.6516219973564148, -0.2152079939842224], type: "VEC3" }, { bufferView: 1, componentType: 5126, count: 72, max: [0.9981920719146729, 0.99861741065979, 0.9942977428436279], min: [-0.9905173778533936, -0.9979891777038574, -0.9997649192810059], type: "VEC3" }, { bufferView: 2, componentType: 5126, count: 72, max: [0.39288395643234253, 0.4762619137763977], min: [0.26825210452079773, 0.20635437965393066], type: "VEC2" }, { bufferView: 3, componentType: 5126, count: 66, max: [0.3359229862689972, 0.8817149996757507, 0.04800700023770332], min: [0.050269998610019684, 0.1789969950914383, -0.2407580018043518], type: "VEC3" }, { bufferView: 4, componentType: 5126, count: 66, max: [0.9989593625068665, 0.9915378093719482, 0.997553825378418], min: [-0.9965331554412842, -0.6379019618034363, -0.9990846514701843], type: "VEC3" }, { bufferView: 5, componentType: 5126, count: 66, max: [0.40563178062438965, 0.279809832572937], min: [0.30672866106033325, 0.025490112602710724], type: "VEC2" }, { bufferView: 6, componentType: 5126, count: 132, max: [0.36610299348831177, 0.20805199444293976, 0.23600299656391144], min: [0.15938200056552887, -652003800496459e-18, -0.18422099947929382], type: "VEC3" }, { bufferView: 7, componentType: 5126, count: 132, max: [0.9576552510261536, 0.9913771152496338, 0.840924084186554], min: [-0.9956896901130676, -1, -0.9880626797676086], type: "VEC3" }, { bufferView: 8, componentType: 5126, count: 132, max: [0.8548311591148376, 0.8994669318199158], min: [0.02308221161365509, 0.5307574272155762], type: "VEC2" }, { bufferView: 9, componentType: 5126, count: 132, max: [-0.15938200056552887, 0.20805199444293976, 0.23600299656391144], min: [-0.36610299348831177, -652003800496459e-18, -0.18422099947929382], type: "VEC3" }, { bufferView: 10, componentType: 5126, count: 132, max: [0.9956896901130676, 0.9913771152496338, 0.840924084186554], min: [-0.9576553106307983, -1, -0.9880626797676086], type: "VEC3" }, { bufferView: 11, componentType: 5126, count: 132, max: [0.8548529744148254, 0.8992179036140442], min: [0.02308221161365509, 0.5307574272155762], type: "VEC2" }, { bufferView: 12, componentType: 5126, count: 66, max: [-0.050269998610019684, 0.8817149996757507, 0.04800700023770332], min: [-0.3359229862689972, 0.1789969950914383, -0.2407580018043518], type: "VEC3" }, { bufferView: 13, componentType: 5126, count: 66, max: [0.9965331554412842, 0.9915378093719482, 0.997553825378418], min: [-0.9989593625068665, -0.6379019618034363, -0.9990846514701843], type: "VEC3" }, { bufferView: 14, componentType: 5126, count: 66, max: [0.4045417308807373, 0.279809832572937], min: [0.3057062029838562, 0.025490112602710724], type: "VEC2" }, { bufferView: 15, componentType: 5126, count: 72, max: [0.025348000228405, 1.473546028137207, 0.13314500451087952], min: [-0.30942800641059875, 0.6516219973564148, -0.2152079939842224], type: "VEC3" }, { bufferView: 16, componentType: 5126, count: 72, max: [0.9905173778533936, 0.99861741065979, 0.9942977428436279], min: [-0.9981920719146729, -0.9979891777038574, -0.9997649192810059], type: "VEC3" }, { bufferView: 17, componentType: 5126, count: 72, max: [0.39174529910087585, 0.4762619137763977], min: [0.26690128445625305, 0.20635437965393066], type: "VEC2" }, { bufferView: 18, componentType: 5126, count: 96, max: [0.6014140248298645, 2.3404970169067383, 0.04820000007748604], min: [0.14899000525474548, 1.8731509447097778, -0.2232239991426468], type: "VEC3" }, { bufferView: 19, componentType: 5126, count: 96, max: [0.9885905385017395, 0.89348965883255, 0.9973593950271606], min: [-0.9857706427574158, -0.8935905694961548, -0.9865764379501343], type: "VEC3" }, { bufferView: 20, componentType: 5126, count: 96, max: [0.46980372071266174, 0.9068983197212219], min: [0.35196733474731445, 0.7259403467178345], type: "VEC2" }, { bufferView: 21, componentType: 5126, count: 54, max: [0.8522300124168396, 1.664700984954834, 0.2247059941291809], min: [0.6821939945220947, 1.4635729789733887, 0.03741699829697609], type: "VEC3" }, { bufferView: 22, componentType: 5126, count: 54, max: [0.7616741061210632, 0.941253662109375, 0.7233288884162903], min: [-0.9747989177703857, -0.9250614047050476, -0.8495214581489563], type: "VEC3" }, { bufferView: 23, componentType: 5126, count: 54, max: [0.9786702394485474, 0.3596535921096802], min: [0.46609941124916077, 0.05060407519340515], type: "VEC2" }, { bufferView: 24, componentType: 5126, count: 72, max: [0.7505559921264648, 1.9968270063400269, 0.12475500255823135], min: [0.43887999653816223, 1.601631999015808, -0.12306100130081177], type: "VEC3" }, { bufferView: 25, componentType: 5126, count: 72, max: [0.9668960571289062, 0.8229508399963379, 0.9581023454666138], min: [-0.9952187538146973, -0.7833529710769653, -0.9622502326965332], type: "VEC3" }, { bufferView: 26, componentType: 5126, count: 72, max: [0.4781351089477539, 0.7374979257583618], min: [0.4050833582878113, 0.5368205904960632], type: "VEC2" }, { bufferView: 27, componentType: 5126, count: 96, max: [-0.14899000525474548, 2.3404970169067383, 0.04820000007748604], min: [-0.6014140248298645, 1.8731509447097778, -0.2232239991426468], type: "VEC3" }, { bufferView: 28, componentType: 5126, count: 96, max: [0.9857706427574158, 0.89348965883255, 0.9973593950271606], min: [-0.9885905385017395, -0.89359050989151, -0.9865764379501343], type: "VEC3" }, { bufferView: 29, componentType: 5126, count: 96, max: [0.47141480445861816, 0.9070273637771606], min: [0.351432740688324, 0.7269954085350037], type: "VEC2" }, { bufferView: 30, componentType: 5126, count: 72, max: [-0.43887999653816223, 1.9968270063400269, 0.12475500255823135], min: [-0.7505559921264648, 1.601631999015808, -0.12306100130081177], type: "VEC3" }, { bufferView: 31, componentType: 5126, count: 72, max: [0.9952187538146973, 0.8229508996009827, 0.9581023454666138], min: [-0.9668960571289062, -0.7833530902862549, -0.9622502326965332], type: "VEC3" }, { bufferView: 32, componentType: 5126, count: 72, max: [0.47723233699798584, 0.7381415367126465], min: [0.40418094396591187, 0.5374642610549927], type: "VEC2" }, { bufferView: 33, componentType: 5126, count: 54, max: [-0.6821939945220947, 1.664700984954834, 0.2247059941291809], min: [-0.8522300124168396, 1.4635729789733887, 0.03741699829697609], type: "VEC3" }, { bufferView: 34, componentType: 5126, count: 54, max: [0.9747989177703857, 0.941253662109375, 0.7233288884162903], min: [-0.7616740465164185, -0.9250614047050476, -0.8495215177536011], type: "VEC3" }, { bufferView: 35, componentType: 5126, count: 54, max: [0.9786702394485474, 0.3596535921096802], min: [0.46609941124916077, 0.05060407519340515], type: "VEC2" }, { bufferView: 36, componentType: 5126, count: 456, max: [0.1284399926662445, 2.7940170764923096, 0.11820700019598007], min: [-0.1284399926662445, 2.4347000122070312, -0.22345300018787384], type: "VEC3" }, { bufferView: 37, componentType: 5126, count: 456, max: [0.9895593523979187, 0.9986529350280762, 0.9839678406715393], min: [-0.9895594120025635, -0.9896204471588135, -0.9996087551116943], type: "VEC3" }, { bufferView: 38, componentType: 5126, count: 456, max: [0.8264620304107666, 1.0126292705535889], min: [4265904426574707e-19, 0.008206821978092194], type: "VEC2" }, { bufferView: 39, componentType: 5126, count: 198, max: [0.2777799963951111, 1.7187880277633667, 0.1495780050754547], min: [-0.2777799963951111, 1.282310962677002, -0.2534700036048889], type: "VEC3" }, { bufferView: 40, componentType: 5126, count: 198, max: [1, 0.9023509621620178, 0.9996273517608643], min: [-0.9951173067092896, -0.9994385838508606, -0.9806444644927979], type: "VEC3" }, { bufferView: 41, componentType: 5126, count: 198, max: [0.8905400037765503, 0.6332170963287354], min: [0.1154952198266983, 0.4757363200187683], type: "VEC2" }, { bufferView: 42, componentType: 5126, count: 372, max: [0.297966867685318, 2.5239408016204834, 0.19307398796081543], min: [-0.29796701669692993, 1.5209510326385498, -0.25855401158332825], type: "VEC3" }, { bufferView: 43, componentType: 5123, count: 372, max: [11, 11, 11, 11], min: [0, 0, 0, 0], type: "VEC4" }, { bufferView: 44, componentType: 5126, count: 372, max: [1, 0.9998934268951416, 0.9078014492988586, 0.135552778840065], min: [10656104132067412e-20, 0, 0, 0], type: "VEC4" }, { bufferView: 45, componentType: 5126, count: 372, max: [0.9981454014778137, 0.9524824619293213, 0.9994538426399231], min: [-0.9981454014778137, -0.9958378672599792, -0.9883241057395935], type: "VEC3" }, { bufferView: 46, componentType: 5126, count: 372, max: [0.9689894914627075, 0.9872862696647644], min: [0.1083090603351593, 0.5262966752052307], type: "VEC2" }, { bufferView: 47, componentType: 5126, count: 25, max: [100, 91.86785125732422, 83.76093292236328, 0, 35.76900863647461, 100, 98.6246109008789, 0, 99.88717651367188, 99.35393524169922, 100.00001525878906, 0, 66.54226684570312, 148.7806396484375, 213.92446899414062, 1], min: [-99.88737487792969, -91.86782836914062, -83.7497787475586, 0, -35.53995132446289, -99.88777923583984, -91.76774597167969, 0, -99.8941879272461, -6.027765274047852, 2.2854156494140625, 0, -66.8890151977539, -279.0634765625, -10.286168098449707, 1], type: "MAT4" }], materials: [{ pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.85, baseColorTexture: { index: 0 } }, name: "Body_Material" }, { pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.85, baseColorTexture: { index: 0 } }, name: "Body_Material" }, { pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.85, baseColorTexture: { index: 1 } }, name: "BootAndSkin_Material" }, { pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.85, baseColorTexture: { index: 1 } }, name: "BootAndSkin_Material" }, { pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.85, baseColorTexture: { index: 0 } }, name: "Body_Material" }, { pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.85, baseColorTexture: { index: 0 } }, name: "Body_Material" }, { pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.85, baseColorTexture: { index: 0 } }, name: "Body_Material" }, { pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.85, baseColorTexture: { index: 1 } }, name: "BootAndSkin_Material" }, { pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.85, baseColorTexture: { index: 0 } }, name: "Body_Material" }, { pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.85, baseColorTexture: { index: 0 } }, name: "Body_Material" }, { pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.85, baseColorTexture: { index: 0 } }, name: "Body_Material" }, { pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.85, baseColorTexture: { index: 1 } }, name: "BootAndSkin_Material" }, { pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.85, baseColorTexture: { index: 2 } }, name: "Head_Material" }, { pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.85, baseColorTexture: { index: 0 } }, name: "Body_Material" }, { pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.85, baseColorTexture: { index: 2 } }, name: "Head_Material" }, { pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.85, baseColorTexture: { index: 0 } }, name: "Body_Material" }], textures: [{ sampler: 0, source: 0 }, { sampler: 1, source: 1 }, { sampler: 2, source: 2 }], samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }, { magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }, { magFilter: 9729, minFilter: 9987, wrapS: 33071, wrapT: 33071 }], images: [{ mimeType: "image/png", uri: "data:image/png;base64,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" }, { mimeType: "image/png", uri: "data:image/png;base64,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" }, { mimeType: "image/png", uri: "data:image/png;base64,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" }], meshes: [{ primitives: [{ mode: 4, attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, material: 0 }] }, { primitives: [{ mode: 4, attributes: { POSITION: 3, NORMAL: 4, TEXCOORD_0: 5 }, material: 1 }] }, { primitives: [{ mode: 4, attributes: { POSITION: 6, NORMAL: 7, TEXCOORD_0: 8 }, material: 2 }] }, { primitives: [{ mode: 4, attributes: { POSITION: 9, NORMAL: 10, TEXCOORD_0: 11 }, material: 3 }] }, { primitives: [{ mode: 4, attributes: { POSITION: 12, NORMAL: 13, TEXCOORD_0: 14 }, material: 4 }] }, { primitives: [{ mode: 4, attributes: { POSITION: 15, NORMAL: 16, TEXCOORD_0: 17 }, material: 5 }] }, { primitives: [{ mode: 4, attributes: { POSITION: 18, NORMAL: 19, TEXCOORD_0: 20 }, material: 6 }] }, { primitives: [{ mode: 4, attributes: { POSITION: 21, NORMAL: 22, TEXCOORD_0: 23 }, material: 7 }] }, { primitives: [{ mode: 4, attributes: { POSITION: 24, NORMAL: 25, TEXCOORD_0: 26 }, material: 8 }] }, { primitives: [{ mode: 4, attributes: { POSITION: 27, NORMAL: 28, TEXCOORD_0: 29 }, material: 9 }] }, { primitives: [{ mode: 4, attributes: { POSITION: 30, NORMAL: 31, TEXCOORD_0: 32 }, material: 10 }] }, { primitives: [{ mode: 4, attributes: { POSITION: 33, NORMAL: 34, TEXCOORD_0: 35 }, material: 11 }] }, { primitives: [{ mode: 4, attributes: { POSITION: 36, NORMAL: 37, TEXCOORD_0: 38 }, material: 12 }] }, { primitives: [{ mode: 4, attributes: { POSITION: 39, NORMAL: 40, TEXCOORD_0: 41 }, material: 13 }] }, { primitives: [{ mode: 4, attributes: { POSITION: 42, JOINTS_0: 43, WEIGHTS_0: 44, NORMAL: 45, TEXCOORD_0: 46 }, material: 14 }, { mode: 4, attributes: { POSITION: 42, JOINTS_0: 43, WEIGHTS_0: 44, NORMAL: 45, TEXCOORD_0: 46 }, material: 15 }] }], skins: [{ inverseBindMatrices: 47, joints: [43, 41, 40, 39, 38, 37, 36, 25, 24, 23, 21, 33, 32, 31, 30, 8, 7, 6, 4, 3, 17, 15, 13, 12, 11], skeleton: 43 }] };

  // src/main.js
  {
    let showActive = function() {
      const it = ITEMS.find(itemOn);
      if (!it) return;
      ui.cat = it.cat;
      ui.tab = it.tab;
      ui.last[it.cat] = it;
    }, pickItem = function(it) {
      it.set?.();
      const q = ui.q;
      setTool(it.tool);
      ui.q = q;
      renderUI();
      if (it.tool === "electric") status(EL_HINT[S2.el.mode]);
    }, optionsHtml = function() {
      const t = S2.tool, out = [];
      if (["wall", "room", "block", "replace", "piece"].includes(t)) out.push(swatches(`Material: ${world.mats[S2.mat].name}`, "mat", MATS.map((id) => [id, world.mats[id].name, world.mats[id].color]), S2.mat));
      if (t === "wall" || t === "room") out.push(seg("Height", "h", [2, 4, 6, 8].map((h) => [h, `${h * CELL} m`]), S2.h), seg("Thickness", "thin", [[1, `Thin ${world.thin} m`], [0, `Block ${CELL} m`]], S2.thin ? 1 : 0));
      if (t === "paint") out.push(swatches("Colour", "paint", PAINT.map((c, i) => [i, `Colour ${i + 1}`, c]), PAINT.indexOf(S2.paint), `<button data-o="paint" data-v="-1" aria-pressed="${S2.paint === null}">None</button>`));
      if (["carve", "replace", "paint"].includes(t)) out.push(pickList("Area", "stamp", STAMPS2.map((id) => [id, world.stamps[id].name]), S2.stamp));
      if (t === "piece") {
        const n = world.pieceDefs[S2.piece].snaps.length;
        out.push(pickList("Snap", "snap", SNAPS, S2.snap));
        if (S2.snap === "point") out.push(`<div class="opt" role="group" aria-label="Corner"><span>Corner ${S2.corner % n + 1} of ${n}</span><div class="seg"><button data-o="corner" data-v="-1" title="Z">Previous</button><button data-o="corner" data-v="1" title="X">Next</button></div></div>`);
      }
      if (t === "terrain") out.push(seg("Brush", "size", [1.5, 3, 5, 8].map((r) => [r, `${r} m`]), S2.terr.size), seg("Strength", "strength", [[0.25, "Gentle"], [0.5, "Medium"], [1, "Strong"]], S2.terr.strength));
      if (t === "electric") out.push(seg("Mains power", "mains", [[1, "On"], [0, "Off"]], grid2.mains ? 1 : 0));
      if (t === "interior") out.push(
        seg("Size", "gsize", GEN_SIZES.map(([w, d], i) => [i, `${w * CELL}\xD7${d * CELL} m`]), GEN_SIZES.findIndex((s) => s[0] === S2.gen.size[0])),
        seg("Floors", "gfloors", [[1, "1"], [2, "2"]], S2.gen.floors, "half"),
        `<div class="opt half" role="group" aria-label="Game markers"><span>Game markers</span><div class="seg"><button data-o="markers" aria-pressed="${S2.gen.markers}">Show</button><button data-o="clearmarkers">Clear</button></div></div>`,
        `<div class="opt"><label for="gseed">Seed</label><div class="seg"><input id="gseed" data-o="seed" inputmode="numeric" value="${S2.gen.seed}"><button data-o="newseed">New</button></div></div>`
      );
      return out.join("");
    }, renderTiles = function() {
      const q = ui.q.trim().toLowerCase(), hit = (it) => it.name.toLowerCase().includes(q) || it.cat.includes(q) || it.tab?.toLowerCase().includes(q);
      const list = ITEMS.map((it, i) => [it, i]).filter(([it]) => q ? hit(it) : it.cat === ui.cat && it.tab === ui.tab), el = $("tiles");
      const key = list.map((x) => x[1]).join() + (q && !list.length ? q : "");
      if (key !== ui.tiles) {
        ui.tiles = key;
        el.scrollTop = el.scrollLeft = 0;
        el.innerHTML = list.map(([it, i]) => `<button class="tile" data-i="${i}" title="${esc(it.name + (it.tip ? ": " + it.tip : "") + (it.cost ? ", cost " + it.cost : ""))}">${it.thumb ? '<img alt="" decoding="sync">' : it.color ? `<i class="ground" style="background:${it.color}"></i>` : icon(it.icon)}<span>${esc(it.name)}</span></button>`).join("") || `<p class="none">Nothing is called \u201C${esc(ui.q.trim())}\u201D. Try \u201Cwall\u201D, \u201Croof\u201D or \u201Clamp\u201D.</p>`;
      }
      el.querySelectorAll(".tile").forEach((b) => {
        const it = ITEMS[b.dataset.i];
        b.setAttribute("aria-pressed", itemOn(it));
        if (it.thumb) thumb(b.firstChild, it.thumb());
      });
    }, addRoof = function(kind) {
      const seen = /* @__PURE__ */ new Set();
      let best = [];
      for (const k of world.cells.keys()) {
        if (seen.has(k)) continue;
        const comp = connectedStructure(world, k);
        for (const c of comp) seen.add(c);
        if (comp.size > best.length) best = [...comp];
      }
      const solid = best.filter((k) => (k >= 0 ? world.cells.get(k)?.m : world.walls.get(k)?.m) !== "thatch");
      const b = boundsOf(world, new Set(solid));
      const thatchY = best.filter((k) => k >= 0 && world.cells.get(k)?.m === "thatch").map((k) => unK(k)[1] * CELL);
      const roof = b && {
        kind,
        x0: b.x0,
        z0: b.z0,
        x1: b.x1,
        z1: b.z1,
        y: thatchY.length ? Math.min(...thatchY) : b.y1,
        pitch: S2.roofPitch || 45,
        overhang: 0.3,
        color: ROOF_COLORS[S2.roofColor || 0][1]
      };
      if (!roof) {
        toast("Build some walls first");
        return;
      }
      const stepped = best.filter((k) => k >= 0 && world.cells.get(k)?.m === "thatch").map(unK);
      if (stepped.length) world.carve(stepped, { group: "roof" });
      world.setRoofs([roof], { group: "roof" });
      view.dirty = true;
      ui.pop = null;
      toast(`${kind} roof ${roof.pitch}\xB0 \u2014 smooth prism, one mesh`);
    }, useNearestComfort = function() {
      const items = comfortItems(world);
      if (!items.length) return toast("No comfort items placed \u2014 chair, bed, hearth\u2026");
      items.sort((a, b) => Math.hypot(a.pos.x - cam.t.x, a.pos.z - cam.t.z) - Math.hypot(b.pos.x - cam.t.x, b.pos.z - cam.t.z));
      const it = items[0], buff = comfortBuff.apply(world.decorDefs[it.type], 20);
      toast(`${COMFORT_VERBS[buff.verb]}: ${it.name} \xB7 comfort ${buff.level} \xB7 ${comfortBuff.label()}`);
    }, structureKeysAt = function(h) {
      let d = h?.decorId != null ? world.decor.get(h.decorId) : null;
      while (d?.host?.decor != null) d = world.decor.get(d.host.decor);
      const at = h?.decorId != null ? d?.host?.cells?.[0] : h && !h.ground ? keyOf(h.piece || h.edge || h.cell) : null;
      return at == null ? null : connectedStructure(world, at);
    }, blueprintPickAt = function(h) {
      const keys2 = structureKeysAt(h);
      if (!keys2?.size) return toast("Click a building to copy", true);
      BP.data = makeBlueprint(world, keys2, "Blueprint " + (/* @__PURE__ */ new Date()).toLocaleTimeString());
      BP.pick = false;
      try {
        localStorage.setItem("building-blueprint", JSON.stringify(BP.data));
      } catch {
      }
      toast(`Blueprint copied: ${BP.data.size[0]}\xD7${BP.data.size[1]} cells \xB7 Menu \u2192 Stamp blueprint`);
    }, blueprintStampAt = function(h) {
      if (!h?.point) return toast("Click ground to stamp", true);
      const fp2 = blueprintFootprint(BP.data, 0, 0, BP.rot);
      const dx = Math.floor(h.point.x / CELL) - Math.floor((fp2.x0 + fp2.x1) / 2);
      const dz = Math.floor(h.point.z / CELL) - Math.floor((fp2.z0 + fp2.z1) / 2);
      const r = stampBlueprint(world, BP.data, { dx, dz, rot: BP.rot });
      BP.stamp = false;
      status("Blueprint stamped");
      view.dirty = true;
      view.decorDirty = true;
      renderUI();
      toast(`Stamped ${r.cells + r.walls} blocks/walls \xB7 ${r.decor} decor \xB7 ${r.pieces} pieces${r.skipped ? ` \xB7 ${r.skipped} skipped (blocked)` : ""} \xB7 undoable`);
      roomToast();
    }, downloadBlueprint = function() {
      if (!BP.data) return toast("Copy a blueprint first", true);
      const url = URL.createObjectURL(new Blob([JSON.stringify(BP.data)], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "blueprint.json";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1e3);
    }, importBlueprint = function() {
      const input = document.createElement("input");
      input.type = "file";
      input.accept = ".json,application/json";
      input.onchange = async () => {
        try {
          const data = JSON.parse(await input.files[0].text());
          if (data.format !== "building-blueprint") throw new Error("not a blueprint file");
          BP.data = data;
          localStorage.setItem("building-blueprint", JSON.stringify(data));
          toast(`Blueprint imported: ${data.name || "unnamed"} \xB7 Menu \u2192 Stamp`);
        } catch (e) {
          toast("Import failed: " + e.message, true);
        }
      };
      input.click();
    }, upgradeHovered = function() {
      const h = lastPrev?.h, keys2 = structureKeysAt(h);
      if (!keys2?.size) return toast("Point at a structure to upgrade", true);
      const r = upgradeTier(world, keys2);
      view.dirty = true;
      renderUI();
      toast(r.changed ? `Upgraded ${r.changed} pieces (${Object.entries(r.byPair).map(([k, n]) => `${k} \xD7${n}`).join(", ")}) \xB7 cost 0 \xB7 undoable` : "Already top tier (iron)");
    }, roomToast = function() {
      const rooms = detectRooms(world), total = rooms.reduce((a, r) => a + r.count, 0);
      if (total > lastRoomCount && rooms.length) toast(`Room complete: ${roomSummary(rooms)}`);
      lastRoomCount = total;
    }, cycleFloor = function(d) {
      const levels = [null, 0, 1, 2, 3];
      S2.floor = levels[(levels.indexOf(S2.floor) + d + levels.length) % levels.length];
      view.setFloor(S2.floor);
      lastKey = "";
      toast(S2.floor == null ? "All floors visible" : `Floor ${S2.floor + 1} and below`);
      renderUI();
    }, snapCamera = function() {
      const b = boundsOf(world);
      if (!b) return toast("Nothing built", true);
      cam.t.set((b.x0 + b.x1) / 2, Math.min(3, (b.y0 + b.y1) / 2), (b.z0 + b.z1) / 2);
      cam.dist = clampDist(Math.max(b.x1 - b.x0, b.z1 - b.z0) * 1.4 + 6);
      camVel.yaw = camVel.pitch = camVel.dist = 0;
      toast("Camera snapped to building");
    }, toggleIntegrity = function() {
      view.setIntegrity(!view.integrity);
      if (view.integrity && elec.overlay) elec.setOverlay(false);
      renderUI();
    }, renderPop = function() {
      const el = $("pop");
      el.hidden = !ui.pop;
      el.classList.toggle("left", ui.pop === "view");
      if (ui.pop) el.innerHTML = POPS[ui.pop]();
      $("viewBtn").setAttribute("aria-expanded", ui.pop === "view");
      $("menuBtn").setAttribute("aria-expanded", !!ui.pop && ui.pop !== "view");
    }, renderStats = function() {
      const st = world.stats();
      $("cost").textContent = st.cost.toLocaleString();
      const b = $("budget");
      if (b) {
        b.textContent = st.propCount ? `Props ${st.propTris.toLocaleString()} tris` : "";
        b.style.color = st.propTris > 5e3 ? "#e5534b" : "";
      }
      $("exportBtn").setAttribute("aria-pressed", EX.open);
      if (ui.pop === "stats") renderPop();
    }, renderUI = function() {
      const press = (id, on) => $(id).setAttribute("aria-pressed", !!on);
      $("undo").disabled = !world.undoStack.length;
      $("redo").disabled = !world.redoStack.length;
      press("copyBtn", sampling);
      press("fpBtn", S2.fp);
      press("pawnBtn", S2.pawn);
      press("cut", S2.cut !== "up");
      $("cut").innerHTML = icon({ up: "wallsup", cut: "wallscut", down: "wallsdown" }[S2.cut]);
      $("cut").title = `${{ up: "Walls up", cut: "Cutaway", down: "Walls down" }[S2.cut]} (K)`;
      $("cut").setAttribute("aria-label", $("cut").title);
      $("pawnSpd").hidden = $("pawnStop").hidden = !(S2.pawn || pawn.busy);
      $("pawnSpd").textContent = `${S2.pawnSpeed}\xD7`;
      $("pawnStop").disabled = !pawn.busy;
      const tabs = TABS[ui.cat] || [];
      $("cats").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", !ui.q && b.dataset.c === ui.cat));
      $("tabs").innerHTML = tabs.map((t) => `<button data-t="${t}" aria-pressed="${!ui.q && t === ui.tab}">${t}</button>`).join("");
      $("catalog").classList.toggle("folded", ui.fold);
      $("fold").setAttribute("aria-expanded", !ui.fold);
      $("fold").title = ui.fold ? "Open the catalog" : "Fold the catalog away";
      $("fold").setAttribute("aria-label", $("fold").title);
      renderTiles();
      $("opts").innerHTML = optionsHtml();
      renderPop();
      renderStats();
      lastKey = "";
      layout();
    }, layout = function() {
      const st = document.documentElement.style;
      st.setProperty("--top-h", Math.ceil(document.querySelector(".top").getBoundingClientRect().bottom) + "px");
      st.setProperty("--dock-h", Math.ceil(document.querySelector(".dock").getBoundingClientRect().height) + "px");
      document.querySelectorAll(".dock .scr").forEach(fadeEdges);
    }, fadeEdges = function(el) {
      el.classList.toggle("more-l", el.scrollLeft > 2);
      el.classList.toggle("more-r", el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
      el.classList.toggle("more-b", el.scrollTop + el.clientHeight < el.scrollHeight - 2);
    }, toggleFP = function() {
      S2.fp = !S2.fp;
      if (S2.fp) {
        player.pos.x = cam.t.x;
        player.pos.z = cam.t.z;
        player.pos.y = world.terrain.heightAt(cam.t.x, cam.t.z) + 0.1;
        player.vel.y = 0;
        player.unstick();
        fp.yaw = cam.yaw;
        fp.pitch = -0.12;
        fp.cutWas = S2.cut;
        S2.cut = "up";
        camera.near = 0.05;
        camera.updateProjectionMatrix();
        toast(isTouch ? "First person: left pad moves, drag to look, tap to build" : "First person: click to look around \xB7 Esc frees the mouse \xB7 F to leave");
      } else {
        try {
          document.exitPointerLock?.();
        } catch {
        }
        cam.t.set(player.pos.x, player.pos.y + 1.2, player.pos.z);
        cam.yaw = fp.yaw;
        S2.cut = fp.cutWas || "up";
        camera.near = 0.1;
        camera.updateProjectionMatrix();
      }
      $("xhair").hidden = !S2.fp;
      $("fptouch").hidden = !(S2.fp && isTouch);
      held.visible = S2.fp;
      ui.fold = S2.fp;
      lastKey = "";
      renderUI();
    }, lockPointer = function() {
      try {
        const r = canvas.requestPointerLock?.();
        r?.catch?.(() => {
          fp.lockFailed = true;
        });
      } catch {
        fp.lockFailed = true;
      }
    }, togglePawn = function() {
      S2.pawn = !S2.pawn;
      toast(S2.pawn ? "Pawn build on: the worker builds what you place" : "Pawn build off: placing is instant");
      renderUI();
    }, setTool = function(t) {
      sampling = false;
      S2.tool = t;
      drag = null;
      elec.ghostWires(null);
      view.footprintAt(null);
      view.ghostCells(null);
      view.ghostDecorAt(null);
      view.ghostPieceAt(null);
      view.brushAt(null);
      ui.q = $("q").value = "";
      showActive();
      renderUI();
      status(HINT[t]);
    }, setElMode = function(m) {
      S2.el.mode = m;
      drag = null;
      elec.ghostWires(null);
      showActive();
      renderUI();
      status(EL_HINT[m]);
    }, togglePower = function() {
      elec.setOverlay(!elec.overlay);
      if (elec.overlay && view.integrity) view.setIntegrity(false);
      toast(elec.overlay ? "Power view: cyan live \xB7 amber brownout \xB7 red dead \xB7 grey idle or off" : "Power view off");
      renderUI();
    }, deviceInfo = function(id) {
      const d = world.decor.get(id);
      return `${world.decorDefs[d.type].name} \xB7 ${grid2.describe(id)}${netText(grid2.netOf(id))}`;
    }, useDevice = function(id) {
      const r = grid2.toggle(id);
      if (r == null) return toast("Nothing to switch on that", true);
      toast(`${world.decorDefs[world.decor.get(id).type].name}: ${r}`);
      renderStats();
      lastKey = "";
    }, removeWireAt = function(h) {
      const t = h && !h.decorId && target(h);
      if (t && world.wires.has(K(...t))) {
        world.removeWires([t]);
        return true;
      }
      return false;
    }, removeAt = function(h) {
      if (S2.tool === "electric" && removeWireAt(h)) return;
      if (h?.decorId != null) world.removeDecor(h.decorId);
      else if (h && !h.ground) world.carve([h.piece || h.edge || h.cell]);
    }, setSampling = function(on) {
      if (on && EX.pick) {
        EX.pick = false;
        renderExport();
      }
      sampling = on;
      drag = null;
      touchDrag = false;
      view.ghostCells(null);
      elec.ghostWires(null);
      renderUI();
      status(on ? "Click a part to copy it" : HINT[S2.tool]);
    }, sampleAt = function(h) {
      if (S2.tool === "electric" && h && h.decorId == null && world.wires.has(K(...target(h)))) {
        sampling = false;
        setElMode("wire");
        return toast("Copied wire");
      }
      const roofHit = h?.point && (world.roofs || []).find((r) => h.point.x >= r.x0 && h.point.x <= r.x1 && h.point.z >= r.z0 && h.point.z <= r.z1 && h.point.y >= r.y - 1);
      if (roofHit && h.point.y >= roofHit.y - 0.5) {
        S2.roofPitch = roofHit.pitch;
        sampling = false;
        renderUI();
        return toast(`Copied ${roofHit.kind} roof ${roofHit.pitch}\xB0 \xB7 Menu \u2192 ${roofHit.kind === "hip" ? "Hip" : "Gable"} roof`);
      }
      if (!h || h.ground && h.decorId == null) return toast("Point at a part to copy it", true);
      if (h.decorId != null) {
        const d = world.decor.get(h.decorId), def = world.decorDefs[d.type];
        if (def.rule !== "wall") S2.r = d.r;
        if (def.elec) {
          S2.el.mode = "device";
          S2.el.dev = d.type;
          setTool("electric");
          status(EL_HINT.device);
        } else {
          S2.decor = d.type;
          setTool("decor");
        }
        return toast(`Copied ${def.name}`);
      }
      const c = world.node(keyOf(h.piece || h.edge || h.cell)), mat = world.mats[c.m].name;
      if (S2.tool === "paint" && !h.piece) {
        S2.paint = (h.edge ? wallSide(h) ? c.p1 : c.p0 : c.p) || null;
        setTool("paint");
        return toast(S2.paint ? "Copied paint colour" : "Copied bare material: clears paint");
      }
      S2.mat = c.m;
      if (S2.tool === "replace") {
        setTool("replace");
        return toast(`Copied ${mat}`);
      }
      if (h.piece) {
        S2.piece = c.defId;
        S2.yaw = c.yaw;
        S2.corner = 0;
        setTool("piece");
        return toast(`Copied ${world.pieceDefs[c.defId].name} \xB7 ${mat}`);
      }
      if (h.edge) {
        S2.thin = true;
        setTool(S2.tool === "room" ? "room" : "wall");
        return toast(`Copied ${mat} wall`);
      }
      setTool("block");
      toast(`Copied ${mat} block`);
    }, syncVines = function() {
      view.setVines(S2.vines);
    }, toggleVines = function() {
      S2.vines.on = !S2.vines.on;
      syncVines();
      renderUI();
      if (EX.open) renderExport();
      toast(S2.vines.on ? "Vines shown (as the game grows them)" : "Vines hidden");
    }, cycleCut = function() {
      S2.cut = { up: "cut", cut: "down", down: "up" }[S2.cut];
      renderUI();
    }, undo = function() {
      if (world.undo()) toast("Undone");
      renderUI();
    }, redo = function() {
      if (world.redo()) toast("Redone");
      renderUI();
    }, renderLight = function() {
      if (S2.light && EX.open) {
        EX.open = false;
        EX.pick = false;
        view.footprintAt(null);
        $("export").hidden = true;
        renderStats();
      }
      const o = rig.o;
      $("light").hidden = !S2.light;
      $("lt-time").value = o.time;
      $("lt-cycle").checked = o.cycle;
      $("lt-speed").value = o.minutesPerDay;
      for (const k of LT) {
        $("lt-" + k).value = o[k];
        $("lo-" + k).textContent = (+o[k]).toFixed(2);
      }
      $("lt-lamps").value = o.lamps;
      $("lt-shadows").value = o.shadows;
      $("lt-shadowSize").value = o.shadowSize;
      $("lt-filmic").checked = o.filmic;
      $("lt-stars").checked = o.stars;
    }, exFront = function() {
      if (EX.front !== "auto") return EX.front;
      return guessFront(extractStructure(world, exKeys())) || "-z";
    }, exHighlight = function() {
      const b = EX.open ? boundsOf(world, exKeys()) : null;
      view.footprintAt(b && { x0: b.x0, z0: b.z0, x1: b.x1, z1: b.z1, y: b.y0 }, EX.keys ? "#ffd166" : "#5fe0cc");
    }, openExport = function(on) {
      EX.open = on;
      EX.pick = false;
      lastKey = "";
      if (on && S2.light) {
        S2.light = false;
        renderLight();
        renderUI();
      }
      renderExport();
      renderStats();
      exHighlight();
    }, renderExport = function() {
      const el = $("export");
      el.hidden = !EX.open;
      el.classList.toggle("picking", EX.pick);
      if (!EX.open) return;
      el.innerHTML = `<div class="lh"><b>Export building</b><button id="ex-x" aria-label="Close export">\u2715</button></div>
  <div class="presets two-b">${btn("ex-all", "Whole world", !EX.keys && !EX.pick)}${btn("ex-pick", EX.pick ? "Click a building\u2026" : "Pick a building", EX.pick || !!EX.keys)}</div>
  <div class="ex-sum" id="ex-sum"></div>
  <div class="ex-act"><button id="ex-test">Test in Iron Sparrow</button>
  <button id="ex-go">Download ${esc(buildingFileName(EX.name))}</button></div>
  <label>Name<input id="ex-name" value="${esc(EX.name)}" maxlength="60" autocomplete="off"></label>
  <label>Door side (faces the street)<select id="ex-front">${Object.entries(FRONT_LABEL).map(([v, l]) => `<option value="${v}"${EX.front === v ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></label>
  <div><div>Districts <span class="dim">(none ticked: anywhere)</span></div><div class="chks ex-d">${DISTRICTS.map((d) => `<label class="chk"><input type="checkbox" data-d="${d}"${EX.districts.has(d) ? " checked" : ""}> ${d[0].toUpperCase() + d.slice(1)}</label>`).join("")}</div></div>
  <label>Pick weight <output>${EX.weight}</output><input type="range" id="ex-weight" min="0.25" max="4" step="0.25" value="${EX.weight}"></label>
  <label>Vines <span class="dim">(how overgrown the game grows it)</span><select id="ex-vines">${Object.entries(VINE_LEVELS).sort((a, b) => a[0] - b[0]).map(([v, l]) => `<option value="${v}"${S2.vines.level === +v ? " selected" : ""}>${esc(l)}</option>`).join("")}</select></label>
  <div class="presets two-b">${btn("ex-vshow", S2.vines.on ? "Hide vines" : "Show vines", S2.vines.on)}${btn("ex-vseed", "Reroll vines")}</div>`;
      $("ex-x").onclick = () => openExport(false);
      $("ex-all").onclick = () => {
        EX.keys = null;
        EX.pick = false;
        lastKey = "";
        renderExport();
        exHighlight();
      };
      $("ex-pick").onclick = () => {
        EX.pick = true;
        lastKey = "";
        renderExport();
        status("Click a block, wall or piece of the building to export");
      };
      $("ex-name").oninput = (e) => {
        EX.name = e.target.value;
        $("ex-go").textContent = "Download " + buildingFileName(EX.name);
      };
      $("ex-front").onchange = (e) => {
        EX.front = e.target.value;
        renderExport();
      };
      el.querySelectorAll(".ex-d input").forEach((c) => c.onchange = () => {
        c.checked ? EX.districts.add(c.dataset.d) : EX.districts.delete(c.dataset.d);
      });
      $("ex-weight").oninput = (e) => {
        EX.weight = +e.target.value;
        e.target.previousSibling.textContent = EX.weight;
      };
      $("ex-vines").onchange = (e) => {
        S2.vines.level = +e.target.value;
        if (!S2.vines.on && S2.vines.level > 0) S2.vines.on = true;
        syncVines();
        renderUI();
        renderExport();
      };
      $("ex-vshow").onclick = toggleVines;
      $("ex-vseed").onclick = () => {
        S2.vines.seed = (S2.vines.seed * 48271 + 11) % 2147483647;
        S2.vines.on = true;
        syncVines();
        renderUI();
        renderExport();
      };
      $("ex-go").onclick = downloadBuilding;
      $("ex-test").onclick = testInGame;
      exSummary();
    }, exSummary = function() {
      const el = $("ex-sum");
      if (!el) return;
      const keys2 = exKeys(), m = measureSave(world, keys2, exFront());
      const counts = keys2 ? [...keys2].reduce((a, k) => (typeof k === "string" ? a.p++ : k < 0 ? a.w++ : a.c++, a), { c: 0, w: 0, p: 0 }) : { c: world.cells.size, w: world.walls.size, p: world.pieces.size };
      const size = m ? `${m.tw}\xD7${m.td} tiles \xB7 ${m.floors} floor${m.floors > 1 ? "s" : ""} \xB7 ${m.w.toFixed(1)}\xD7${m.d.toFixed(1)}\xD7${m.h.toFixed(1)} m` : "Nothing to export yet";
      const auto = $("ex-front")?.options[0];
      if (auto) auto.textContent = `Auto: ${FRONT_LABEL[exFront()]}`;
      el.innerHTML = `${keys2 ? "Picked" : "Everything"}: <b>${counts.c}</b> blocks \xB7 <b>${counts.w}</b> walls \xB7 <b>${counts.p}</b> pieces<br>${esc(size)}`;
      $("ex-go").disabled = $("ex-test").disabled = !m;
    }, exportPickAt = function(h) {
      if (!h || h.ground) return toast("Click a block, wall or piece", true);
      let d = h.decorId != null ? world.decor.get(h.decorId) : null;
      while (d?.host?.decor != null) d = world.decor.get(d.host.decor);
      const at = h.decorId != null ? d?.host?.cells?.[0] : keyOf(h.piece || h.edge || h.cell);
      if (at == null) return toast("That stands on the ground. Click a block, wall or piece", true);
      const keys2 = connectedStructure(world, at);
      if (!keys2.size) return toast("Nothing there to export", true);
      EX.keys = keys2;
      EX.pick = false;
      lastKey = "";
      renderExport();
      exHighlight();
      toast(`Picked ${keys2.size} parts`);
    }, exportFile = function() {
      try {
        return toBuildingFile(world, {
          name: EX.name,
          districts: [...EX.districts],
          front: EX.front === "auto" ? null : EX.front,
          weight: EX.weight,
          vines: S2.vines.level,
          keys: exKeys(),
          fittings: (ids) => bakeFittings({ THREE, view, ids, lit: (id) => grid2.lit(id) })
        });
      } catch (err) {
        toast(err.message, true);
        return null;
      }
    }, downloadBuilding = function() {
      const file = exportFile();
      if (!file) return;
      const name = buildingFileName(file.name), url = URL.createObjectURL(new Blob([JSON.stringify(file)], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1e3);
      toast("Exported " + name);
    }, testInGame = function() {
      const file = exportFile();
      if (!file) return;
      const url = new URL(GAME_URL);
      url.searchParams.set("building", "1");
      const win = window.open(url.href, "iron-sparrow-test");
      if (!win) return toast("The browser blocked the game tab. Allow pop-ups here, or download the file and pick it in the game: Test a building", true);
      clearTimeout(gameTest?.timer);
      gameTest = { win, file, timer: setTimeout(() => {
        gameTest = null;
        toast("Iron Sparrow did not answer. Download the file and pick it in the game: Test a building", true);
      }, 6e4) };
      toast("Opening Iron Sparrow\u2026");
    }, save = function() {
      try {
        localStorage.setItem(KEY, JSON.stringify(world.serialize()));
        toast("Saved");
      } catch {
        toast("Saving is unavailable here", true);
      }
    }, load = function() {
      let d = null;
      try {
        d = JSON.parse(localStorage.getItem(KEY) || "null");
      } catch {
      }
      if (!d) return toast("No save found", true);
      world.load(d);
      view.setMarkers(world.markers, S2.gen.markers);
      renderUI();
      toast("Loaded");
    }, resetClick = function() {
      if (!resetArm) {
        resetArm = 1;
        toast("Tap Reset again to confirm");
        setTimeout(() => resetArm = 0, 2500);
        return;
      }
      resetArm = 0;
      pawn.cancel();
      world.terrain.h.fill(0);
      world.terrain.layer.fill(0);
      world.load({});
      buildSeed(world);
      world.load(world.serialize());
      view.setMarkers([], S2.gen.markers);
      renderUI();
      toast("World reset");
    }, yardClick = function() {
      if (!yardArm) {
        yardArm = 1;
        toast("This replaces the world. Tap Parkour yard again to confirm");
        setTimeout(() => yardArm = 0, 2500);
        return;
      }
      yardArm = 0;
      pawn.cancel();
      world.terrain.h.fill(0);
      world.terrain.layer.fill(0);
      world.terrain.version++;
      world.load({});
      buildParkourYard(world);
      world.load(world.serialize());
      view.setMarkers(world.markers, S2.gen.markers);
      renderUI();
      toast("Parkour yard loaded");
    }, updateCam = function() {
      if (S2.fp) {
        const e = player.eye;
        camera.position.set(e.x, e.y, e.z);
        camera.rotation.set(fp.pitch, fp.yaw, 0, "YXZ");
        return;
      }
      const cp = Math.cos(cam.pitch);
      camera.position.set(cam.t.x + cam.dist * cp * Math.sin(cam.yaw), cam.t.y + cam.dist * Math.sin(cam.pitch), cam.t.z + cam.dist * cp * Math.cos(cam.yaw));
      camera.lookAt(cam.t);
    }, resize2 = function() {
      renderer.setSize(innerWidth, innerHeight, false);
      camera.aspect = innerWidth / innerHeight;
      camera.updateProjectionMatrix();
    }, pan = function(rx, fz) {
      const f = new THREE.Vector3(-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw)), r = new THREE.Vector3(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw));
      cam.t.addScaledVector(r, rx).addScaledVector(f, fz);
    }, setRay = function(x, y) {
      const r = canvas.getBoundingClientRect();
      ndc.set((x - r.left) / r.width * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
    }, pick = function(x, y) {
      const h = pickRaw(x, y);
      return S2.fp && h && h.t > fp.reach ? null : h;
    }, pickRaw = function(x, y) {
      setRay(x, y);
      const o = ray.ray.origin, d = ray.ray.direction;
      let h = world.raycast(o, d), guard = 0;
      const hk = (h2) => h2.key ?? K(...h2.cell);
      while (h && !h.ground && guard++ < 40 && view.hiddenAt(...world.centre(hk(h)))) {
        const t = h.t + 1e-3, o2 = { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t };
        const sub2 = rayPast(o2, d, hk(h));
        if (!sub2) {
          h = null;
          break;
        }
        h = { ...sub2, t: sub2.t + t };
      }
      const dh = view.pickDecor(ray), ph = view.pickPiece(ray);
      if (dh && (!h || dh.t < h.t) && (!ph || dh.t <= ph.t)) return { decorId: dh.decorId, point: dh.point, t: dh.t, cell: h?.cell || [0, -1, 0], normal: [0, 1, 0] };
      if (ph && (!h || ph.t < h.t)) {
        const n = ph.normal, ax = [0, 1, 2].reduce((m, i) => Math.abs(n[i]) > Math.abs(n[m]) ? i : m, 0), ni = [0, 0, 0];
        ni[ax] = Math.sign(n[ax]);
        const front = [0, 1, 2].map((i) => Math.floor((ph.point[["x", "y", "z"][i]] + ni[i] * 0.01) / CELL));
        return { piece: ph.piece, key: ph.piece, point: ph.point, t: ph.t, normal: ni, cell: front.map((v, i) => v - ni[i]) };
      }
      return h;
    }, rayPast = function(o, d, k) {
      const map = typeof k === "string" ? world.pieces : k < 0 ? world.walls : world.cells, c = map.get(k);
      map.delete(k);
      const r = world.raycast(o, d);
      map.set(k, c);
      return r;
    }, planeFace = function(x, y, start2, n) {
      setRay(x, y);
      const o = ray.ray.origin.toArray(), d = ray.ray.direction.toArray(), i = n.findIndex((v) => v !== 0), pv = (start2[i] + 0.5) * CELL;
      if (Math.abs(d[i]) < 1e-4) return null;
      const t = (pv - o[i]) / d[i];
      if (t < 0) return null;
      return [0, 1, 2].map((j) => j === i ? start2[i] : Math.floor((o[j] + d[j] * t) / CELL));
    }, planeVertex = function(x, y, cy) {
      setRay(x, y);
      const o = ray.ray.origin, d = ray.ray.direction, py = cy * CELL;
      if (Math.abs(d.y) < 1e-4) return null;
      const t = (py - o.y) / d.y;
      if (t < 0) return null;
      return [Math.round((o.x + d.x * t) / CELL), cy, Math.round((o.z + d.z * t) / CELL)];
    }, floodEdges = function(e) {
      const k0 = keyOf(e), s0 = world.walls.get(k0);
      if (!s0) return [];
      const out = [], seen = /* @__PURE__ */ new Set([k0]), q = [e];
      while (q.length && out.length < 4e3) {
        const c = q.pop();
        out.push(c);
        for (const n of c[3] === 0 ? [[c[0] + 1, c[1], c[2], 0], [c[0] - 1, c[1], c[2], 0], [c[0], c[1] + 1, c[2], 0], [c[0], c[1] - 1, c[2], 0]] : [[c[0], c[1], c[2] + 1, 1], [c[0], c[1], c[2] - 1, 1], [c[0], c[1] + 1, c[2], 1], [c[0], c[1] - 1, c[2], 1]]) {
          const k = keyOf(n), v = world.walls.get(k);
          if (!v || seen.has(k) || v.m !== s0.m) continue;
          seen.add(k);
          q.push(n);
        }
      }
      return out;
    }, planeCell = function(x, y, cy) {
      setRay(x, y);
      const o = ray.ray.origin, d = ray.ray.direction, py = cy * CELL + CELL / 2;
      if (Math.abs(d.y) < 1e-4) return null;
      const t = (py - o.y) / d.y;
      if (t < 0) return null;
      return [Math.floor((o.x + d.x * t) / CELL), cy, Math.floor((o.z + d.z * t) / CELL)];
    }, flood = function(start2) {
      const s = world.cells.get(K(...start2));
      if (!s) return [];
      const out = [], seen = /* @__PURE__ */ new Set([K(...start2)]), q = [start2];
      while (q.length && out.length < 6e3) {
        const c = q.pop();
        out.push(c);
        for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
          const n = [c[0] + dx, c[1] + dy, c[2] + dz], k = K(...n), v = world.cells.get(k);
          if (!v || seen.has(k) || v.m !== s.m || v.p !== s.p) continue;
          seen.add(k);
          q.push(n);
        }
      }
      return out;
    }, stampAt = function(h, offset) {
      const at = offset ? target(h) : h.cell;
      return world.stampCells(S2.stamp, at, (faceR(h) + S2.r) % 4);
    }, zoopPositions = function() {
      if (!drag?.zoop || !drag.endPoint) return [];
      const a = drag.startPoint, b = drag.endPoint;
      const spacing = S2.tool === "decor" ? Math.max(...world.decorDefs[S2.decor].fp || [1, 1]) * CELL : Math.max(world.pieceDefs[S2.piece].size[0], 0.5);
      const dx = b.x - a.x, dz = b.z - a.z, len2 = Math.hypot(dx, dz);
      const n = Math.min(64, Math.floor(len2 / spacing) + 1), out = [];
      for (let i = 0; i < n; i++) out.push({ x: a.x + (len2 ? dx / len2 * spacing * i : 0), y: a.y, z: a.z + (len2 ? dz / len2 * spacing * i : 0) });
      return out;
    }, preview = function(x, y) {
      const h = pick(x, y);
      const fine = h && (h.decorId != null || S2.tool === "piece" || S2.tool === "terrain");
      const key = [sampling, S2.tool, S2.mat, S2.stamp, S2.decor, S2.piece, S2.snap, S2.corner, S2.yaw, S2.r, S2.h, S2.paint, S2.thin, S2.terr.op, S2.terr.size, mods.shift, mods.ctrl, drag && drag.end?.join(), h && (h.decorId ?? (h.key ?? "") + h.cell.join() + h.normal.join()), fine && h.point && [h.point.x.toFixed(2), h.point.y.toFixed(2), h.point.z.toFixed(2)].join()].join("|");
      if (key === lastKey) return lastPrev;
      lastKey = key;
      if (EX.pick) {
        view.ghostCells(null);
        view.ghostDecorAt(null);
        view.ghostPieceAt(null);
        view.cursorAt(null);
        view.brushAt(null);
        status(h && !h.ground ? "Click to pick this building for export" : "Point at a block, wall or piece of the building", !(h && !h.ground));
        return lastPrev = { h };
      }
      if (BP.pick) {
        view.ghostCells(null);
        view.ghostDecorAt(null);
        view.ghostPieceAt(null);
        status(h && !h.ground ? "Click to copy this building as a blueprint" : "Point at a building to copy", !(h && !h.ground));
        return lastPrev = { h };
      }
      if (BP.stamp && BP.data) {
        view.ghostCells(null);
        view.ghostDecorAt(null);
        view.ghostPieceAt(null);
        if (h?.point) {
          const f = blueprintFootprint(BP.data, Math.floor(h.point.x / CELL), Math.floor(h.point.z / CELL), BP.rot);
          view.footprintAt({ x0: f.x0 * CELL, z0: f.z0 * CELL, x1: f.x1 * CELL, z1: f.z1 * CELL, y: 0 }, "#ffd166");
          status(`Stamp ${BP.data.name} \xB7 ${f.x1 - f.x0}\xD7${f.z1 - f.z0} cells \xB7 rotated ${BP.rot * 90}\xB0 \xB7 Q/E rotates`);
        } else status("Click ground to stamp the blueprint");
        return lastPrev = { h };
      }
      view.ghostCells(null);
      view.ghostDecorAt(null);
      view.ghostPieceAt(null);
      view.cursorAt(null);
      view.brushAt(null);
      elec.ghostWires(null);
      if (sampling) {
        const part = h && !h.ground && h.decorId == null && !h.piece;
        if (part) view.ghostCells([h.edge || h.cell], "#7cf0d0");
        status(h?.decorId != null ? `Copy ${world.decorDefs[world.decor.get(h.decorId).type].name}` : h?.piece ? `Copy ${world.pieceDefs[world.node(h.piece).defId].name}` : part ? `Copy ${world.mats[world.node(keyOf(h.edge || h.cell)).m].name} ${h.edge ? "wall" : "block"}` : "Click a part to copy it");
        return lastPrev = { h };
      }
      const P8 = { h };
      const tl = S2.tool, mat = world.mats[S2.mat];
      if (drag?.zoop) {
        const pts = zoopPositions();
        P8.zoop = pts;
        view.ghostCells(pts.map((pt) => [Math.floor(pt.x / CELL), Math.floor(pt.y / CELL), Math.floor(pt.z / CELL)]), "#7cf0d0");
        status(`Zoop: ${pts.length} \xD7 ${tl === "decor" ? world.decorDefs[S2.decor].name : world.pieceDefs[S2.piece].name} in a row \xB7 release to place`);
        return lastPrev = P8;
      }
      if (tl === "terrain") {
        if (!h) {
          status("Point at the ground");
          return lastPrev = P8;
        }
        view.brushAt(h.point.x, h.point.z, S2.terr.size);
        const op = S2.terr.op === "raise" && mods.shift ? "lower" : S2.terr.op;
        status(`${TERR.find((t) => t[0] === op)[1]}${op === "paint" ? " \xB7 " + LAYERS[S2.terr.layer].name : ""} \xB7 ${S2.terr.size} m brush \xB7 ground ${world.terrain.heightAt(h.point.x, h.point.z).toFixed(2)} m`);
        return lastPrev = P8;
      }
      if (tl === "interior") {
        view.footprintAt(null);
        if (!h || !h.point) {
          status("Point at open ground");
          return lastPrev = P8;
        }
        const site = genSite(h.point), b = site.box;
        const blocked = world.collidesBox({ x: b.x0, y: site.ground + 0.3, z: b.z0 }, { x: b.x1, y: site.ground + S2.gen.floors * 3.5 + 1, z: b.z1 });
        view.footprintAt({ ...b, y: site.ground }, blocked ? "#ff3b30" : "#5fe0cc");
        P8.site = blocked ? null : site;
        status(blocked ? "Site is not clear" : `${THEMES[S2.gen.theme].name} \xB7 ${S2.gen.size[0] * CELL}\xD7${S2.gen.size[1] * CELL} m \xB7 ${S2.gen.floors} floor${S2.gen.floors > 1 ? "s" : ""} \xB7 seed ${S2.gen.seed}`, blocked);
        return lastPrev = P8;
      }
      if (tl === "piece") {
        if (!h || h.decorId != null) {
          status("Point at the ground, a block or a piece");
          return lastPrev = P8;
        }
        const mode = mods.shift ? "free" : S2.snap;
        const pv = world.piecePreview(S2.piece, S2.mat, h.point, S2.yaw, { snap: mode, corner: S2.corner });
        P8.ppv = pv;
        if (pv && mode !== "free") pv.near = world.snapPointsNear(h.point, 1.2);
        view.ghostPieceAt(pv);
        const sl = { auto: "auto snap", point: `corner ${pv.corner + 1}/${pv.snaps.length}${pv.target ? " \u2192 snapped" : ""}`, grid: "grid", free: "free" }[mode];
        status(pv.valid ? `${world.pieceDefs[S2.piece].name} \xB7 ${mat.name} \xB7 ${pv.grounded ? "grounded" : "support " + Math.round(pv.ratio * 100) + "%"} \xB7 cost ${pv.cost} \xB7 ${sl}${world.pieceDefs[S2.piece].moves ? " \xB7 " + world.pieceDefs[S2.piece].moves : ""}` : pv.reason, !pv.valid);
        return lastPrev = P8;
      }
      if (tl === "wall" || tl === "room") {
        if (drag?.start) {
          const a = drag.start, b = drag.end || drag.start, ew = edgeWalls();
          const cells = tl === "wall" ? ew ? world.wallEdges(a, b, S2.h) : world.wallCells(a, b, S2.h) : ew ? world.roomEdges(a, b, S2.h) : world.roomCells(a, b, S2.h);
          P8.cells = cells;
          if (tl === "wall" && mods.ctrl) {
            const ex = cells.filter((c2) => world.has(keyOf(c2)));
            view.ghostCells(ex, "#ff3b30");
            status(`Erase ${ex.length} wall pieces`);
            return lastPrev = P8;
          }
          const chk = world.checkPlace(cells, S2.mat);
          P8.chk = chk;
          view.ghostCells(chk.add.length ? cells : [], chk.valid ? supportColor(chk.ratio, false) : "#ff3b30");
          const len2 = (ax) => Math.abs(b[ax] - a[ax]) + (tl === "wall" && ew ? 0 : 1);
          const span = tl === "wall" ? `${Math.max(len2(0), len2(2)) * CELL} m` : `${len2(0) * CELL} \xD7 ${len2(2) * CELL} m`;
          status(chk.valid ? `${tl === "wall" ? "Wall" : "Room"} ${span} \xB7 ${mat.name} \xB7 ${chk.add.length} pieces \xB7 cost ${chk.cost}` : chk.reason, !chk.valid);
        } else if (h && !h.decorId) {
          const t = target(h);
          view.cursorAt(t);
          status(HINT[tl]);
        }
        return lastPrev = P8;
      }
      if (tl === "electric") return lastPrev = previewElectric(h, P8);
      if (!h) {
        status("Point at the ground or a block");
        return lastPrev = P8;
      }
      if (tl === "decor") {
        const pv = world.decorPreview(S2.decor, h, S2.r);
        P8.pv = pv;
        if (!pv.pos && !pv.valid) {
          status(pv.reason, true);
          return lastPrev = P8;
        }
        if (pv?.pos) {
          pv.near = world.snapPointsNear(pv.pos, 1.2);
          pv.snapMode = "auto";
          pv.target = pv.snappedTo || null;
        }
        view.ghostDecorAt(pv, S2.decor);
        const blockedHint = !pv.valid && S2.cut !== "up" && /^Blocked/.test(pv.reason || "") ? `${pv.reason} \u2014 cutaway may be hiding the blocker; K = walls up, or move/rotate (Q/E)` : pv.reason;
        status(pv.valid ? `${world.decorDefs[S2.decor].name} \xB7 cost ${pv.cost}` : blockedHint, !pv.valid);
        return lastPrev = P8;
      }
      if (h.decorId != null) {
        const d = world.decor.get(h.decorId), name = world.decorDefs[d.type].name;
        if (tl === "carve" || tl === "strike") {
          status(`${name} \xB7 click to remove`);
        } else status(`${name}`);
        return lastPrev = P8;
      }
      if (tl === "block") {
        const cells = stampAt(h, true), chk = world.checkPlace(cells, S2.mat);
        P8.cells = cells;
        P8.chk = chk;
        view.ghostCells(chk.add.length ? cells : [], chk.valid ? supportColor(chk.ratio, false) : "#ff3b30");
        status(chk.valid ? `${world.stamps[S2.stamp].name} \xB7 ${mat.name} \xB7 ${chk.add.length} blocks \xB7 weakest ${Math.round(chk.ratio * 100)}% \xB7 cost ${chk.cost}${world.stamps[S2.stamp].moves ? " \xB7 " + world.stamps[S2.stamp].moves : ""}` : chk.reason, !chk.valid);
        return lastPrev = P8;
      }
      if (h.ground) {
        status("Point at a block");
        view.cursorAt(target(h));
        return lastPrev = P8;
      }
      const item = h.piece || h.edge || h.cell, k = keyOf(item), c = world.node(k);
      if (!c) return lastPrev = P8;
      const [hp, max] = world.cellHp(k);
      const info = `${world.mats[c.m].name} ${h.piece ? world.pieceDefs[c.defId].name.toLowerCase() : h.edge ? "wall" : "block"} \xB7 ${world.grounded(k) ? "grounded" : "support " + Math.round(world.ratio(k) * 100) + "%"} \xB7 HP ${Math.round(hp)}/${max}`;
      if (h.piece) {
        P8.cells = [h.piece];
        status(`${{ carve: "Remove", replace: "Replace with " + mat.name, paint: "Pieces use their material colour", strike: "Strike", repair: "Repair" }[tl] || ""} \xB7 ${info}`);
        return lastPrev = P8;
      }
      if (tl === "carve" || tl === "replace" || tl === "paint") {
        const [ww, hh] = stampWH();
        const cells = h.edge ? tl === "paint" && mods.shift ? floodEdges(h.edge) : world.edgeRun(h.edge, ww, hh) : tl === "paint" && mods.shift ? flood(h.cell) : stampAt(h, false);
        P8.cells = cells.filter((c2) => world.has(keyOf(c2)));
        P8.side = h.edge ? wallSide(h) : void 0;
        view.ghostCells(P8.cells, tl === "carve" ? "#ff3b30" : tl === "replace" ? mat.color : S2.paint || "#ffffff");
        status(`${{ carve: "Carve", replace: "Replace with " + mat.name, paint: h.edge ? "Paint this side of" : "Paint" }[tl]} ${P8.cells.length} piece${P8.cells.length === 1 ? "" : "s"} \xB7 ${info}`);
      } else {
        if (h.edge) view.ghostCells([h.edge], tl === "strike" ? "#ff6b5e" : "#7cf0d0");
        else view.cursorAt(h.cell, tl === "strike" ? "#ff6b5e" : "#7cf0d0");
        status(info);
      }
      return lastPrev = P8;
    }, previewElectric = function(h, P8) {
      const m = S2.el.mode;
      if (m === "wire") {
        if (drag?.wire) {
          const cells = world.wireLine(drag.start, drag.end, drag.n);
          if (mods.ctrl) {
            const ex = cells.filter((c) => world.wires.has(K(...c)));
            P8.erase = ex;
            elec.ghostWires(ex.map((c) => ({ c, ...world.wires.get(K(...c)) })), false);
            status(`Remove ${ex.length} wire piece${ex.length === 1 ? "" : "s"}`);
            return P8;
          }
          const pv2 = world.wirePreview(cells, drag.n);
          P8.wpv = pv2;
          elec.ghostWires(pv2.add.length ? pv2.add : cells.map((c) => ({ c, n: drag.n })), pv2.valid);
          status(pv2.valid ? `Wire ${(cells.length * CELL).toFixed(1)} m \xB7 ${pv2.add.length} new \xB7 cost ${pv2.cost}` : pv2.reason, !pv2.valid);
          return P8;
        }
        if (!h) {
          status("Point at a floor, wall or ceiling");
          return P8;
        }
        if (h.decorId != null) {
          status(grid2.def(h.decorId) ? deviceInfo(h.decorId) + " \xB7 R to use" : world.decorDefs[world.decor.get(h.decorId).type].name);
          return P8;
        }
        const t = target(h), k = K(...t), have = world.wires.has(k), pv = world.wirePreview([t], h.normal);
        elec.ghostWires(have ? [{ c: t, ...world.wires.get(k) }] : pv.add.length ? pv.add : [{ c: t, n: h.normal }], have || pv.valid);
        status(have ? `Wire${netText(grid2.netAtWire(k))} \xB7 drag to extend \xB7 Ctrl-drag removes` : pv.valid ? EL_HINT.wire : pv.reason, !have && !pv.valid);
        return P8;
      }
      if (m === "wired") {
        if (!h || h.ground || h.decorId != null || h.piece) {
          status("Point at a wall or block to run cable inside it");
          return P8;
        }
        const items = mods.shift ? h.edge ? floodEdges(h.edge) : flood(h.cell) : [h.edge || h.cell], k = keyOf(h.edge || h.cell);
        P8.items = items;
        view.ghostCells(items, mods.ctrl ? "#ff3b30" : "#36d6ff");
        status(`${mods.ctrl ? "Strip cable from" : "Run cable inside"} ${items.length} piece${items.length > 1 ? "s" : ""}${world.node(k)?.e ? " \xB7 wired" + netText(grid2.netAtNode(k)) : ""} \xB7 Shift = whole wall \xB7 Ctrl = strip`);
        return P8;
      }
      if (m === "device") {
        if (!h) {
          status("Point at a floor, wall or ceiling");
          return P8;
        }
        const pv = world.decorPreview(S2.el.dev, h, S2.r), e = world.decorDefs[S2.el.dev].elec;
        P8.pv = pv;
        if (!pv.pos && !pv.valid) {
          status(pv.reason, true);
          return P8;
        }
        view.ghostDecorAt(pv, S2.el.dev);
        const what = e.watts ? ` \xB7 ${e.watts} W${e.type === "load" ? " load" : ""}` : e.rating ? ` \xB7 trips above ${e.rating} W` : "";
        status(pv.valid ? `${world.decorDefs[S2.el.dev].name}${what} \xB7 cost ${pv.cost} \xB7 touch it with wire to connect` : pv.reason, !pv.valid);
        return P8;
      }
      if (h?.decorId != null && grid2.def(h.decorId)) {
        P8.use = h.decorId;
        status(deviceInfo(h.decorId) + " \xB7 click to use");
      } else status(EL_HINT.use);
      return P8;
    }, commitElectric = function(P8) {
      const m = S2.el.mode;
      if (m === "wire") {
        if (P8.wpv?.valid) S2.pawn ? pawn.enqueueWires(P8.wpv) : world.placeWires(P8.wpv);
        else if (P8.wpv) toast(P8.wpv.reason, true);
      } else if (m === "wired" && P8.items) {
        if (mods.ctrl) world.setWired(P8.items, false);
        else if (S2.pawn) pawn.enqueueWired(P8.items);
        else world.setWired(P8.items, true);
      } else if (m === "device") {
        if (P8.pv?.valid) S2.pawn ? pawn.enqueueDecor(P8.pv, world.decorDefs[S2.el.dev].name) : world.placeDecor(P8.pv);
        else if (P8.pv) toast(P8.pv.reason, true);
      } else if (m === "use" && P8.use != null) useDevice(P8.use);
    }, genSite = function(p) {
      const [W, D] = S2.gen.size, x0 = Math.round(p.x / CELL) - (W >> 1), z0 = Math.round(p.z / CELL) - (D >> 1);
      const box = { x0: x0 * CELL, z0: z0 * CELL, x1: (x0 + W) * CELL, z1: (z0 + D + (S2.gen.floors > 1 ? 2 : 0)) * CELL };
      return { x: x0 * CELL, z: z0 * CELL, box, ground: world.terrain.heightAt((box.x0 + box.x1) / 2, (box.z0 + box.z1) / 2) };
    }, generateAt = function(site) {
      const plan = planInterior({ seed: S2.gen.seed, theme: S2.gen.theme, size: S2.gen.size, floors: S2.gen.floors, site: { x: site.x, z: site.z }, ground: site.ground });
      if (!plan) {
        toast("No valid layout for this seed, try another", true);
        return;
      }
      const r = buildInterior(world, plan, { pawn: S2.pawn ? pawn : null, id: "b" + S2.gen.seed + "_" + Math.round(site.x) + "_" + Math.round(site.z) });
      if (!r.ok) {
        toast(r.reason, true);
        return;
      }
      view.setMarkers(world.markers, S2.gen.markers);
      const g = plan.game;
      toast(`${g.rooms.length} rooms \xB7 ${g.doors.length} doors \xB7 ${g.spawns.length} spawns \xB7 ${g.loot.length} loot${S2.pawn ? " \xB7 queued" : ""}`);
      S2.gen.seed = Math.random() * 1e6 | 0;
    }, commit = function(x, y) {
      if (BP.pick) {
        blueprintPickAt(pick(x, y));
        renderUI();
        return;
      }
      if (BP.stamp) {
        blueprintStampAt(pick(x, y));
        lastKey = "";
        preview(x, y);
        return;
      }
      if (EX.pick) {
        exportPickAt(pick(x, y));
        return;
      }
      if (sampling) {
        sampleAt(pick(x, y));
        return;
      }
      lastKey = "";
      const P8 = preview(x, y), h = P8.h, tl = S2.tool;
      if (tl === "interior") {
        if (P8.site) generateAt(P8.site);
        else toast("Site is not clear", true);
        renderUI();
        lastKey = "";
        preview(x, y);
        return;
      }
      if (tl === "electric") {
        commitElectric(P8);
        renderUI();
        lastKey = "";
        preview(x, y);
        return;
      }
      if (tl === "decor") {
        if (P8.pv?.valid) {
          S2.pawn ? pawn.enqueueDecor(P8.pv, world.decorDefs[S2.decor].name) : world.placeDecor(P8.pv);
          roomToast();
        } else if (P8.pv) toast(P8.pv.reason, true);
      } else if (tl === "piece") {
        if (P8.ppv?.valid) S2.pawn ? pawn.enqueuePiece(P8.ppv, world.pieceDefs[S2.piece].name) : world.placePiece(P8.ppv);
        else if (P8.ppv) toast(P8.ppv.reason, true);
      } else if (tl === "terrain") return;
      else if (h?.piece && ["carve", "replace", "strike", "repair"].includes(tl)) {
        if (tl === "carve") world.carve([h.piece]);
        else if (tl === "replace") world.replace([h.piece], S2.mat);
        else if (tl === "strike") {
          const r = world.damage(h.piece, 45);
          if (r?.hp === 0) toast("Destroyed");
        } else toast(world.repair(h.piece) ? "Repaired" : "Not damaged");
      } else if (h?.decorId != null && (tl === "carve" || tl === "strike")) world.removeDecor(h.decorId);
      else if (tl === "block") {
        if (P8.chk?.valid) buildCells(P8.cells, world.stamps[S2.stamp].name);
        else if (P8.chk) toast(P8.chk.reason, true);
      } else if (!h || h.ground || h.decorId != null) return;
      else if (tl === "carve") world.carve(P8.cells);
      else if (tl === "replace") world.replace(P8.cells, S2.mat);
      else if (tl === "paint") world.paint(P8.cells, S2.paint, P8.side);
      else if (tl === "strike") {
        const r = world.damage(h.edge || h.cell, 45);
        if (r?.hp === 0) toast("Destroyed");
      } else if (tl === "repair") toast(world.repair(h.edge || h.cell) ? "Repaired" : "Not damaged");
      renderUI();
      lastKey = "";
      preview(x, y);
    }, startDrag = function(x, y) {
      const h = pick(x, y);
      if (!h) return false;
      if (mods.alt && (S2.tool === "decor" || S2.tool === "piece") && h.point) {
        drag = { zoop: true, startPoint: { ...h.point }, endPoint: { ...h.point }, startHit: h };
        lastKey = "";
        return true;
      }
      if (h.decorId != null) return false;
      if (S2.tool === "electric") {
        const t2 = target(h);
        drag = { wire: true, start: t2, end: t2, n: [...h.normal] };
        lastKey = "";
        return true;
      }
      const t = target(h), vtx = S2.tool === "wall" && edgeWalls();
      const s = vtx ? [Math.round(h.point.x / CELL), t[1], Math.round(h.point.z / CELL)] : t;
      drag = { start: s, end: s, vtx };
      lastKey = "";
      return true;
    }, moveDrag = function(x, y) {
      if (!drag) return;
      if (drag.zoop) {
        const h = pick(x, y);
        if (h?.point) drag.endPoint = { ...h.point, y: drag.startPoint.y };
        lastKey = "";
        return;
      }
      if (drag.wire) {
        const e2 = planeFace(x, y, drag.start, drag.n);
        if (e2) drag.end = e2;
        return;
      }
      const e = drag.vtx ? planeVertex(x, y, drag.start[1]) : planeCell(x, y, drag.start[1]);
      if (e) drag.end = e;
    }, endDrag = function() {
      if (!drag) return;
      lastKey = "";
      const P8 = lastPrev, wasWire = drag.wire;
      drag = null;
      view.ghostCells(null);
      elec.ghostWires(null);
      if (wasWire) {
        if (mods.ctrl) {
          if (P8?.erase?.length) world.removeWires(P8.erase);
        } else if (P8?.wpv?.valid) {
          if (S2.pawn) {
            pawn.enqueueWires(P8.wpv);
            toast(`Wiring queued for the pawn \xB7 ${P8.wpv.add.length} pieces`);
          } else world.placeWires(P8.wpv);
        } else if (P8?.wpv) toast(P8.wpv.reason, true);
        renderUI();
        return;
      }
      if (P8?.zoop) {
        let placed = 0;
        for (const pt of P8.zoop) {
          if (S2.tool === "decor") {
            const cell = [Math.floor(pt.x / CELL), Math.floor(pt.y / CELL) - 1, Math.floor(pt.z / CELL)];
            const pv = world.decorPreview(S2.decor, { cell, normal: [0, 1, 0], point: pt }, S2.r);
            if (pv.valid && world.placeDecor(pv, { group: "zoop" })) placed++;
          } else {
            const pv = world.piecePreview(S2.piece, S2.mat, pt, S2.yaw, { snap: "grid" });
            if (pv.valid && world.placePiece(pv, { group: "zoop" })) placed++;
          }
        }
        toast(`Zoop placed ${placed}/${P8.zoop.length} \xB7 one undo step`);
        roomToast();
        renderUI();
        return;
      }
      if (!P8?.cells) return;
      if (S2.tool === "wall" && mods.ctrl) world.carve(P8.cells);
      else if (P8.chk?.valid) buildCells(P8.cells, S2.tool === "wall" ? "Wall" : "Room");
      else if (P8.chk) toast(P8.chk.reason, true);
      renderUI();
    }, buildCells = function(cells, label) {
      if (!S2.pawn) return world.place(cells, S2.mat);
      const r = pawn.enqueueCells(cells, S2.mat, label);
      if (r.valid) toast(`${label} queued for the pawn \xB7 ${r.order.length} pieces`);
      return r;
    }, sculptAt = function(x, y) {
      const h = pick(x, y);
      if (!h) return;
      const op = S2.terr.op === "raise" && mods.shift ? "lower" : S2.terr.op;
      if (!stroke.target && op === "flatten") stroke.target = world.terrain.heightAt(h.point.x, h.point.z);
      world.sculpt({ op, x: h.point.x, z: h.point.z, radius: S2.terr.size, strength: S2.terr.strength * (op === "paint" ? 1 : 0.35), target: stroke.target ?? 0, layer: S2.terr.layer }, { group: stroke.id });
      view.brushAt(h.point.x, h.point.z, S2.terr.size);
    }, fpDown = function(e) {
      const touch = e.pointerType !== "mouse";
      if (!touch && !locked() && !fp.lockFailed && e.button === 0) {
        lockPointer();
        return;
      }
      const [cx, cy] = centre();
      const p = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, b: e.button, moved: false, touch, pad: touch && e.clientX < innerWidth * 0.4 && e.clientY > innerHeight * 0.35 };
      fpPtr.set(e.pointerId, p);
      if (p.pad || touch && fpPtr.size > 1) return;
      if (e.button === 2 && (locked() || touch)) {
        removeAt(pick(cx, cy));
        swing();
        renderUI();
        return;
      }
      if (e.button === 1) {
        e.preventDefault();
        if (!EX.pick) sampleAt(pick(cx, cy));
        return;
      }
      if (e.button !== 0) return;
      if (dragTool()) p.dragging = startDrag(cx, cy);
      if (S2.tool === "terrain" && !sampling) {
        stroke = { id: "stroke" + now(), t: 0 };
        p.sculpt = true;
        sculptAt(cx, cy);
      }
    }, fpMove = function(e) {
      const p = fpPtr.get(e.pointerId), [cx, cy] = centre();
      if (locked()) {
        fp.yaw -= e.movementX * 22e-4;
        fp.pitch = Math.max(-1.5, Math.min(1.5, fp.pitch - e.movementY * 22e-4));
      }
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      if (Math.hypot(p.x - p.sx, p.y - p.sy) > 8) p.moved = true;
      if (p.pad) {
        const vx = (p.x - p.sx) / 50, vy = (p.y - p.sy) / 50, m = Math.max(1, Math.hypot(vx, vy));
        fp.joy = { x: vx / m, y: -vy / m };
        $("pad").firstChild.style.transform = `translate(${fp.joy.x * 36}px,${-fp.joy.y * 36}px)`;
        return;
      }
      if (p.touch && !p.dragging && !p.sculpt || !locked() && p.b === 2) {
        fp.yaw -= dx * 5e-3;
        fp.pitch = Math.max(-1.5, Math.min(1.5, fp.pitch - dy * 5e-3));
      }
      if (p.dragging) moveDrag(cx, cy);
      if (p.sculpt && now() - stroke.t > 55) {
        stroke.t = now();
        sculptAt(cx, cy);
      }
    }, fpUp = function(e) {
      const p = fpPtr.get(e.pointerId);
      if (!p) return;
      fpPtr.delete(e.pointerId);
      const [cx, cy] = centre();
      if (p.pad) {
        fp.joy = { x: 0, y: 0 };
        $("pad").firstChild.style.transform = "";
        return;
      }
      if (e.type !== "pointerup") {
        if (p.dragging) {
          drag = null;
          view.ghostCells(null);
        }
        return;
      }
      if (p.dragging) {
        moveDrag(cx, cy);
        lastKey = "";
        preview(cx, cy);
        endDrag();
        swing();
        return;
      }
      if (p.sculpt) {
        stroke = null;
        renderUI();
        return;
      }
      if (p.b === 0 && !(p.touch && p.moved)) {
        commit(cx, cy);
        swing();
      }
    }, frame = function(now2) {
      const dt = Math.min(0.05, (now2 - last) / 1e3);
      last = now2;
      const sp = 9 * dt * Math.max(0.6, cam.dist / 17), kd = (k) => keys.has(k) ? 1 : 0;
      if (S2.fp) {
        player.update(dt, { forward: kd("w") - kd("s") + fp.joy.y, right: kd("d") - kd("a") + fp.joy.x, jump: keys.has(" ") || fp.jump, sprint: mods.shift && (kd("w") || kd("a") || kd("s") || kd("d")), yaw: fp.yaw });
        fp.swing = Math.max(0, fp.swing - dt * 4);
        held.rotation.x = 0.35 - Math.sin(fp.swing * Math.PI) * 1.1;
        held.position.y = -0.34 + (player.onGround ? Math.sin(performance.now() / 140) * 8e-3 * Math.hypot(kd("w") - kd("s"), kd("d") - kd("a")) : 0);
      } else {
        if (keys.has("w")) pan(0, sp);
        if (keys.has("s")) pan(0, -sp);
        if (keys.has("a")) pan(-sp, 0);
        if (keys.has("d")) pan(sp, 0);
        if (keys.has(" ")) cam.t.y += sp;
        if (keys.has("c")) cam.t.y = Math.max(0, cam.t.y - sp);
      }
      if (!S2.fp && !ptrs.size && (camVel.yaw || camVel.pitch)) {
        const [dyaw, vy] = inertiaStep(camVel.yaw, dt), [dp, vp] = inertiaStep(camVel.pitch, dt);
        cam.yaw += dyaw;
        cam.pitch = clampPitch(cam.pitch + dp);
        camVel.yaw = vy;
        camVel.pitch = vp;
      }
      updateCam();
      view.setFloor(S2.fp ? null : S2.floor);
      view.setCutaway(S2.fp ? "up" : S2.cut, S2.fp ? new THREE.Vector3(player.pos.x, player.pos.y, player.pos.z) : cam.t, S2.fp ? fp.yaw : cam.yaw);
      if (S2.fp) preview(...centre());
      else if (mouse && !ptrs.size) preview(mouse.x, mouse.y);
      else if (drag && mouse) preview(mouse.x, mouse.y);
      const wasBusy = pawn.busy;
      pawn.update(dt);
      grid2.tick(dt);
      if (comfortBuff.tick(dt)) toast("Rested buff expired");
      const plan = pawn.plan();
      view.setPlan(plan);
      elec.setPlan(plan);
      pawnView.update(pawn, plan.active ? pawn._target(plan.active) : null, S2.pawn || pawn.busy);
      if (pawn.busy) {
        const j = pawn.jobs[0];
        statusPawn(`Pawn \xB7 ${j.label} ${j.total - j.todo.length}/${j.total}${pawn.jobs.length > 1 ? ` \xB7 ${pawn.jobs.length - 1} more queued` : ""} \xB7 ${pawn.state === "walk" ? "walking" : "building"}`);
      } else if (wasBusy) {
        statusPawn("");
        renderUI();
      }
      const { day } = rig.update(dt, S2.fp ? new THREE.Vector3(player.pos.x, player.pos.y + 1, player.pos.z) : cam.t, view.glowSources(), (g) => view.setGlow(g));
      if (S2.light) {
        $("lt-clock").textContent = `${DayNight.fmt(rig.o.time)} \xB7 ${day > 0.6 ? "day" : day > 0.15 ? "twilight" : "night"}`;
        if (rig.o.cycle) $("lt-time").value = rig.o.time;
      }
      grid2.setSun(day);
      view.update(dt, camera.position);
      elec.update(dt);
      if ((frame.n = (frame.n || 0) + 1) % 30 === 0) {
        const b = $("budget");
        if (b && (world.stats().propCount || comfortBuff.active)) b.textContent = [world.stats().propCount ? `Props ${world.stats().propTris.toLocaleString()} tris \xB7 ${renderer.info.render.calls} draws` : "", comfortBuff.label()].filter(Boolean).join(" \xB7 ");
      }
      renderer.render(scene, camera);
      requestAnimationFrame(frame);
    }, statusPawn = function(m) {
      if (m === pawnMsg) return;
      pawnMsg = m;
      const el = $("pawnline");
      el.textContent = m;
      el.hidden = !m;
    }, start = function(data) {
      if (data?.world) {
        world.load(data.world);
        Object.assign(S2, data.S || {});
        if (data.cam) Object.assign(cam, data.cam, { t: new THREE.Vector3(...data.cam.t) });
      } else {
        buildSeed(world);
        world.load(world.serialize());
      }
      S2.vines || (S2.vines = { on: true, level: 1, seed: 1 });
      syncVines();
      S2.gen || (S2.gen = { theme: "tenement", size: [16, 12], floors: 1, seed: 1, markers: true });
      view.setMarkers(world.markers, S2.gen.markers);
      placeTrees();
      pawn.timeScale = S2.pawnSpeed;
      if (data?.light) rig.set(data.light);
      showActive();
      renderUI();
      renderLight();
      resize2();
      updateCam();
      status(HINT[S2.tool]);
      requestAnimationFrame(frame);
      window.__grid = { grid: grid2, elec, togglePower, setElMode, useDevice, rig, renderLight, world, generateAt, genSite, view, pawn, pawnView, S: S2, cam, togglePawn, buildCells, toggleFP, player, fp, keys, preview, commit, startDrag, moveDrag, endDrag, setTool, camera, sampleAt, pick, ui, ITEMS, pickItem };
    };
    const THREE = window.THREE, $ = (id) => document.getElementById(id);
    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
    const canvas = $("c");
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const scene = new THREE.Scene(), sky = new THREE.Color("#a9c2c9");
    scene.background = sky;
    scene.fog = new THREE.Fog(sky, 40, 130);
    const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 400);
    const hemi = new THREE.HemisphereLight("#dfeaf0", "#3b4a26", 0.62);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight("#ffe9c8", 0.95);
    sun.position.set(14, 26, 18);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 90 });
    sun.shadow.bias = -6e-4;
    scene.add(sun, sun.target);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: "#4d6a2c", roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.03;
    ground.receiveShadow = true;
    scene.add(ground);
    const trees = [];
    let seed = 11;
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const leaf = [new THREE.MeshStandardMaterial({ color: "#2d4a2b", roughness: 1 }), new THREE.MeshStandardMaterial({ color: "#3a5a30", roughness: 1 })], trunkM = new THREE.MeshStandardMaterial({ color: "#4a3424" });
    for (let i = 0; i < 80; i++) {
      const a = rnd() * 6.283, r = 26 + rnd() * 80, s = 0.8 + rnd(), t = new THREE.Group();
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.15 * s, 0.25 * s, 2 * s, 6), trunkM);
      tr.position.y = s;
      t.add(tr);
      for (let k = 0; k < 3; k++) {
        const c = new THREE.Mesh(new THREE.ConeGeometry((2.2 - k * 0.55) * s, 2.6 * s, 7), leaf[k % 2]);
        c.position.y = (2.2 + k * 1.5) * s;
        c.castShadow = true;
        t.add(c);
      }
      t.userData.xz = [6 + Math.cos(a) * r, 2.5 + Math.sin(a) * r];
      trees.push(t);
      scene.add(t);
    }
    const PROPS = new URLSearchParams(location.search).get("props") || "glb";
    const world = new BuildWorld({ decor: withTavernProps(withMonsterProps(withFloor2Props(withRuinProps(withCaveProps(withDungeonProps(DECOR, PROPS !== "0"), PROPS !== "0"), PROPS !== "0"), PROPS !== "0"), PROPS !== "0"), PROPS !== "0") });
    const LOD = new URLSearchParams(location.search).get("lod");
    const view = new ThreeBuildAdapter({ THREE, scene, world, propMode: PROPS === "primitive" ? "primitive" : "glb", lodDist: LOD === "0" ? 0 : Number(LOD) || 25 });
    const grid2 = new PowerGrid(world);
    const elec = new ThreeElectric({ THREE, scene, world, grid: grid2, view });
    const pawn = new PawnBuilder(world, { start: { x: 3.2, y: 0, z: 6.5 } });
    const pawnView = new ThreePawn({ THREE, scene, gltf: soldier_gltf_default });
    const placeTrees = () => trees.forEach((t) => t.position.set(t.userData.xz[0], world.terrain.heightAt(...t.userData.xz) - 0.1, t.userData.xz[1]));
    const clearTrees = (cx, cz, r = 24) => trees.forEach((t) => {
      t.visible = Math.hypot(t.userData.xz[0] - cx, t.userData.xz[1] - cz) > r;
    });
    const MATS = Object.keys(world.mats), STAMPS2 = Object.keys(world.stamps), PIECES2 = Object.keys(world.pieceDefs);
    const DECOR2 = Object.keys(world.decorDefs).filter((id) => !world.decorDefs[id].elec), DEVICES = Object.keys(world.decorDefs).filter((id) => world.decorDefs[id].elec);
    const PAINT = ["#2f8f86", "#4f7a3a", "#8e3b3b", "#c9a14a", "#3c5a8f", "#e9e4d6", "#2b2b2e", "#b56a8a"];
    const TOOLS = [["wall", "Wall"], ["room", "Room"], ["block", "Block"], ["piece", "Piece"], ["carve", "Carve"], ["replace", "Replace"], ["paint", "Paint"], ["decor", "Decorate"], ["terrain", "Terrain"], ["strike", "Strike"], ["repair", "Repair"], ["interior", "Interior"], ["electric", "Electric"]];
    const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "=", "l"];
    const TERR = [["raise", "Raise"], ["lower", "Lower"], ["flatten", "Flatten"], ["smooth", "Smooth"], ["paint", "Paint ground"]];
    const S2 = {
      tool: "room",
      mat: "plaster",
      stamp: "b1",
      decor: "table",
      piece: "floor",
      yaw: 0,
      paint: PAINT[0],
      h: 6,
      r: 0,
      cut: "up",
      thin: true,
      light: false,
      el: { mode: "wire", dev: "walllamp" },
      terr: { op: "raise", layer: 1, size: 3, strength: 0.5 },
      pawn: false,
      pawnSpeed: 1,
      fp: false,
      snap: "auto",
      corner: 0,
      gen: { theme: "tenement", size: [16, 12], floors: 1, seed: Math.random() * 1e6 | 0, markers: true },
      vines: { on: true, level: 1, seed: 1 },
      floor: null,
      zoop: false
    };
    const GEN_SIZES = [[12, 10], [16, 12], [20, 16]];
    const SNAPS = [["auto", "Auto snap"], ["point", "Ghost corner"], ["grid", "Grid"], ["free", "Free"]];
    const player = new PlayerController(world, { pos: { x: 3, y: 0, z: 7 } });
    const fp = { yaw: 0, pitch: -0.1, joy: { x: 0, y: 0 }, jump: false, swing: 0, lockFailed: false, reach: 8 };
    scene.add(camera);
    const held = new THREE.Group();
    {
      const wood = new THREE.MeshStandardMaterial({ color: "#6b4a2e" }), iron = new THREE.MeshStandardMaterial({ color: "#4a4f57", metalness: 0.4, roughness: 0.5 });
      const sh = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.36, 0.03), wood);
      held.add(sh);
      const hd = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.06, 0.06), iron);
      hd.position.y = 0.17;
      held.add(hd);
      held.position.set(0.36, -0.34, -0.75);
      held.rotation.set(0.35, 0.2, -0.35);
      held.scale.setScalar(0.85);
      held.visible = false;
      camera.add(held);
    }
    const rig = new DayNight({ THREE, scene, renderer, sun, hemi });
    const cam = { t: new THREE.Vector3(6, 1.2, 3), yaw: 0.62, pitch: 0.55, dist: 21 };
    const camVel = { yaw: 0, pitch: 0, dist: 0 };
    let camBookmark = null;
    const BP = { data: null, pick: false, stamp: false, rot: 0 };
    try {
      BP.data = JSON.parse(localStorage.getItem("building-blueprint") || "null");
    } catch {
    }
    let toastT;
    const toast = (m, bad) => {
      const t = $("toast");
      t.textContent = m;
      t.style.color = bad ? "var(--bad)" : "";
      t.classList.add("on");
      clearTimeout(toastT);
      toastT = setTimeout(() => t.classList.remove("on"), 1300);
    };
    const status = (m, bad) => {
      const s = $("status");
      s.textContent = m;
      s.style.display = m ? "" : "none";
      s.classList.toggle("bad", !!bad);
    };
    const btn = (id, label, on, extra = "") => `<button id="${id}" aria-pressed="${!!on}">${extra}${esc(label)}</button>`;
    const material = () => S2.mat, thin = () => S2.thin ? 1 : 0;
    const CATS = [["build", "Build"], ["edit", "Edit"], ["furnish", "Furnish"], ["terrain", "Terrain"], ["power", "Power"], ["generate", "Generate"]];
    const ITEMS = [
      { cat: "build", tab: "Structure", name: "Room", tool: "room", thumb: () => `room:${material()}:${thin()}` },
      { cat: "build", tab: "Structure", name: "Wall", tool: "wall", thumb: () => `wall:${material()}:${thin()}` },
      ...PIECES2.map((id) => ({ cat: "build", tab: world.pieceDefs[id].group === "parkour" ? "Parkour" : "Structure", name: world.pieceDefs[id].name, tip: world.pieceDefs[id].moves, tool: "piece", on: () => S2.piece === id, set: () => {
        S2.piece = id;
        S2.corner = 0;
      }, thumb: () => `piece:${id}:${material()}` })),
      ...STAMPS2.map((id) => ({ cat: "build", tab: world.stamps[id].group === "parkour" ? "Parkour" : "Blocks", name: world.stamps[id].name, tip: world.stamps[id].moves, tool: "block", on: () => S2.stamp === id, set: () => {
        S2.stamp = id;
      }, thumb: () => `stamp:${id}:${material()}` })),
      { cat: "edit", name: "Carve", tool: "carve", icon: "carve", tip: "Remove blocks, walls, pieces or furniture" },
      { cat: "edit", name: "Replace", tool: "replace", icon: "replace", tip: "Swap the material" },
      { cat: "edit", name: "Paint", tool: "paint", icon: "paint" },
      { cat: "edit", name: "Damage", tool: "strike", icon: "strike", tip: "Hit a part to test how it holds up" },
      { cat: "edit", name: "Repair", tool: "repair", icon: "repair" },
      ...DECOR2.map((id) => {
        const d = world.decorDefs[id];
        return { cat: "furnish", tab: d.group === "dungeon" ? "Dungeon" : d.group === "cave" ? "Cave" : d.group === "ruin" ? "Ruin" : d.group === "floor2" ? "Floor 2" : d.group === "monsters" ? "Monsters" : d.group === "tavern" ? "Tavern" : d.glow && id !== "hearth" ? "Lights" : d.rule === "wall" ? "Wall" : d.rule === "surface" ? "Tabletop" : "Furniture", tip: d.model && PROPS === "glb" ? `${d.tris} tris \xB7 ${d.pack}` : void 0, name: d.name, cost: d.price, tool: "decor", on: () => S2.decor === id, set: () => {
          S2.decor = id;
        }, thumb: () => `decor:${id}` };
      }),
      ...TERR.filter(([id]) => id !== "paint").map(([id, name]) => ({ cat: "terrain", tab: "Shape", name, tool: "terrain", icon: id, on: () => S2.terr.op === id, set: () => {
        S2.terr.op = id;
      } })),
      ...LAYERS.map((l, i) => ({ cat: "terrain", tab: "Ground", name: l.name, tool: "terrain", color: l.color, on: () => S2.terr.op === "paint" && S2.terr.layer === i, set: () => {
        S2.terr.op = "paint";
        S2.terr.layer = i;
      } })),
      ...[["wire", "Wire"], ["wired", "Wire in walls"], ["use", "Use a device"]].map(([id, name]) => ({ cat: "power", tab: "Wiring", name, tool: "electric", icon: id, on: () => S2.el.mode === id, set: () => {
        S2.el.mode = id;
      } })),
      ...DEVICES.map((id) => {
        const d = world.decorDefs[id], t = d.elec.type;
        return { cat: "power", tab: ["source", "solar", "battery", "mains"].includes(t) ? "Supply" : t === "load" ? "Devices" : "Controls", name: d.name, cost: d.price, tool: "electric", on: () => S2.el.mode === "device" && S2.el.dev === id, set: () => {
          S2.el.mode = "device";
          S2.el.dev = id;
        }, thumb: () => `decor:${id}` };
      }),
      ...Object.entries(THEMES).map(([id, t]) => ({ cat: "generate", name: t.name, tool: "interior", icon: "generate", tip: "A whole furnished building", on: () => S2.gen.theme === id, set: () => {
        S2.gen.theme = id;
      } }))
    ];
    const thumb = makeThumbs({ THREE, view, world });
    const ui = { cat: "build", tab: "Structure", q: "", fold: false, pop: null, last: {}, tiles: "" };
    const itemOn = (it) => it.tool === S2.tool && (!it.on || it.on());
    const TABS = { build: ["Structure", "Blocks", "Parkour"], furnish: ["Furniture", "Dungeon", "Cave", "Ruin", "Floor 2", "Monsters", "Tavern", "Wall", "Lights", "Tabletop"], terrain: ["Shape", "Ground"], power: ["Wiring", "Supply", "Controls", "Devices"] };
    const seg = (label, act, opts, cur, cls = "") => `<div class="opt ${cls}" role="group" aria-label="${label}"><span>${label}</span><div class="seg">${opts.map(([v, n]) => `<button data-o="${act}" data-v="${v}" aria-pressed="${v === cur}">${esc(n)}</button>`).join("")}</div></div>`;
    const swatches = (label, act, list, cur, extra = "") => `<div class="opt" role="group" aria-label="${label}"><span>${label}</span><div class="sws">${list.map(([v, n, c]) => `<button class="swb" data-o="${act}" data-v="${v}" aria-pressed="${v === cur}" aria-label="${esc(n)}" title="${esc(n)}" style="--c:${c}"></button>`).join("")}${extra}</div></div>`;
    const pickList = (label, act, opts, cur) => `<label class="opt"><span>${label}</span><select data-o="${act}">${opts.map(([v, n]) => `<option value="${v}"${v === cur ? " selected" : ""}>${esc(n)}</option>`).join("")}</select></label>`;
    const OPT = {
      mat: (v) => {
        S2.mat = v;
      },
      h: (v) => {
        S2.h = +v;
      },
      thin: (v) => {
        S2.thin = v === "1";
      },
      stamp: (v) => {
        S2.stamp = v;
      },
      snap: (v) => {
        S2.snap = v;
      },
      paint: (v) => {
        S2.paint = PAINT[v] ?? null;
      },
      corner: (v) => cycleCorner(+v),
      size: (v) => {
        S2.terr.size = +v;
      },
      strength: (v) => {
        S2.terr.strength = +v;
      },
      mains: (v) => {
        if (grid2.mains !== (v === "1")) {
          grid2.setMains(v === "1");
          toast(grid2.mains ? "Mains power restored" : "Mains power cut");
        }
      },
      gsize: (v) => {
        S2.gen.size = GEN_SIZES[v];
      },
      gfloors: (v) => {
        S2.gen.floors = +v;
      },
      seed: (v) => {
        S2.gen.seed = parseInt(v, 10) >>> 0 || 1;
      },
      newseed: () => {
        S2.gen.seed = Math.random() * 1e6 | 0;
      },
      markers: () => {
        S2.gen.markers = !S2.gen.markers;
        view.setMarkers(world.markers, S2.gen.markers);
      },
      clearmarkers: () => {
        world.markers = [];
        view.setMarkers([], S2.gen.markers);
        toast("Markers cleared");
      }
    };
    $("opts").addEventListener("click", (e) => {
      const b = e.target.closest("button[data-o]");
      if (b) {
        OPT[b.dataset.o](b.dataset.v);
        renderUI();
      }
    });
    $("opts").addEventListener("change", (e) => {
      if (e.target.dataset.o) {
        OPT[e.target.dataset.o](e.target.value);
        renderUI();
        canvas.focus();
      }
    });
    $("tiles").addEventListener("click", (e) => {
      const b = e.target.closest(".tile");
      if (b) pickItem(ITEMS[b.dataset.i]);
    });
    $("cats").innerHTML = CATS.map(([id, n]) => `<button data-c="${id}">${icon(id)}<span>${n}</span></button>`).join("");
    $("cats").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      const id = b.dataset.c, same = id === ui.cat && !ui.q;
      $("q").value = ui.q = "";
      if (same) {
        ui.fold = !ui.fold;
        renderUI();
        return;
      }
      ui.fold = false;
      pickItem(ui.last[id] || ITEMS.find((it) => it.cat === id));
    });
    $("tabs").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (b) {
        ui.tab = b.dataset.t;
        ui.fold = false;
        $("q").value = ui.q = "";
        renderUI();
      }
    });
    $("q").addEventListener("input", (e) => {
      ui.q = e.target.value;
      ui.fold = false;
      renderUI();
    });
    $("q").addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        $("q").value = ui.q = "";
        showActive();
        renderUI();
        canvas.focus();
      }
      if (e.key === "Enter") {
        const b = $("tiles").querySelector(".tile");
        if (b) {
          pickItem(ITEMS[b.dataset.i]);
          canvas.focus();
        }
      }
    });
    $("fold").onclick = () => {
      ui.fold = !ui.fold;
      renderUI();
    };
    const SHORTCUTS = [
      ["1 to 9, 0, \u2212, =, L", "tools"],
      ["/", "search the catalog"],
      ["Q, E", "rotate"],
      ["T or middle-click", "copy a part"],
      ["Delete", "remove the part under the cursor"],
      ["G", "next material"],
      ["Tab, Z, X", "snap mode and corner (pieces)"],
      ["Shift", "free placement, paint a whole surface, dig"],
      ["Ctrl-drag", "erase walls or wire"],
      ["Ctrl+Z, Ctrl+Y", "undo, redo"],
      ["Right-drag, wheel", "orbit, zoom to cursor"],
      ["Middle-drag", "pan (click copies)"],
      ["PgUp / PgDn", "floor up / down"],
      ["B / Shift+B", "snap to building / bookmark"],
      ["Alt-drag", "zoop: row of decor/pieces"],
      ["Y", "upgrade structure tier"],
      ["W A S D, Space, C", "move, up, down"],
      ["K", "walls up, cutaway, down"],
      ["I", "integrity view"],
      ["U", "power view"],
      ["V", "vines"],
      ["R", "use a switch or device"],
      ["F", "first person"],
      ["P", "pawn build"]
    ];
    const row = (a, name, on, key = "") => `<button data-m="${a}"${on == null ? "" : ` aria-pressed="${!!on}"`}><span>${name}</span>${key ? `<kbd>${key}</kbd>` : ""}</button>`;
    const POPS = {
      view: () => row("integ", "Integrity", view.integrity, "I") + (view.integrity ? '<div class="legend"><em></em>grounded <i></i> weak to strong</div>' : "") + row("power", "Power", elec.overlay, "U") + row("vines", "Vines", S2.vines.on, "V") + row("light", "Lighting panel", S2.light),
      menu: () => row("load", "Load") + row("reset", "Reset world") + row("yard", "Parkour yard") + "<hr>" + row("roofGable", `Gable roof ${S2.roofPitch || 45}\xB0`) + row("roofHip", `Hip roof ${S2.roofPitch || 45}\xB0`) + row("roofPitch", "Roof pitch 30/45/60") + row("roofColor", `Roof colour: ${ROOF_COLORS[S2.roofColor || 0][0]}`) + row("roofClear", "Remove roofs") + row("comfort", "Use nearest comfort item") + row("showcase", "Generate showcase building") + row("cave", "Generate cave entrance") + row("ruin", "Generate ruin courtyard") + row("floor2", "Generate Floor 2 arena") + row("monsters", "Generate monster lineup") + row("tavern", "Generate tavern") + row("validate", "Validate building") + "<hr>" + row("bpCopy", "Copy blueprint (click building)") + row("bpStamp", BP.data ? `Stamp blueprint: ${esc(BP.data.name)}` : "Stamp blueprint (copy one first)") + row("bpRotate", `Blueprint rotation ${BP.rot * 90}\xB0`) + row("bpDownload", "Download blueprint JSON") + row("bpImport", "Import blueprint JSON") + row("upgrade", "Upgrade structure tier (Y)") + row("floorUp", `Floor: ${S2.floor == null ? "all" : S2.floor + 1} (PgUp/PgDn)`) + row("snapCam", "Snap camera to building (B)") + "<hr>" + row("stats", "World totals") + row("keys", "Shortcuts"),
      stats: () => {
        const s = world.stats(), pw = powerTotals(), dl = (k, v) => `<dt>${k}</dt><dd>${v}</dd>`;
        return `<b>World totals</b><dl>${dl("Blocks", s.cells) + dl("Walls", s.walls) + dl("Pieces", s.pieces) + dl("Decor", s.decor) + dl("Power supply", `${Math.round(pw.s).toLocaleString()} W`) + dl("Power demand", `${Math.round(pw.d).toLocaleString()} W`) + dl("Wire", `${(s.wires + s.wired) * CELL} m`) + dl("Comfort items (use-based)", s.comfortItems) + dl("Resource cost", "wood 0 \xB7 stone 0 \xB7 iron 0 \xB7 thatch 0") + dl("Stockpile", `wood ${s.stockpile.wood} \xB7 stone ${s.stockpile.stone} \xB7 iron ${s.stockpile.iron} \xB7 thatch ${s.stockpile.thatch}`)}</dl><hr><dl>${Object.entries(s.byMat).sort((a, b) => b[1] - a[1]).map(([m, n]) => dl(`<span class="sw" style="background:${world.mats[m].color}"></span> ${esc(world.mats[m].name)}`, n)).join("")}</dl>`;
      },
      validate: () => {
        const v = validateBuilding(world), li = (t, c) => `<dt style="color:${c}">${c === "var(--bad)" ? "\u2715" : "\u26A0"}</dt><dd>${esc(t)}</dd>`;
        return `<b>Validate building</b><dl>${dl2("Structures", v.stats.components) + dl2("Prop tris", v.stats.propTris.toLocaleString()) + dl2("Draws (est.)", v.stats.draws) + dl2("Roofs", v.stats.roofs) + dl2("Comfort items", v.stats.comfortItems) + dl2("Rooms", v.rooms.length ? roomSummary(v.rooms) : "none")}</dl>` + (v.issues.length || v.warnings.length ? `<hr><dl>${v.issues.map((t) => li(t, "var(--bad)")).join("") + v.warnings.map((t) => li(t, "#e8b34b")).join("")}</dl>` : "<hr><p>All checks pass.</p>");
      },
      keys: () => `<b>Shortcuts</b><dl class="keys">${SHORTCUTS.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>`
    };
    const dl2 = (k, v) => `<dt>${k}</dt><dd>${v}</dd>`;
    const powerTotals = () => grid2.nets.reduce((a, n) => n.devices.length ? { s: a.s + n.supply, d: a.d + n.demand } : a, { s: 0, d: 0 });
    const MENU = {
      integ: toggleIntegrity,
      power: togglePower,
      vines: toggleVines,
      light: () => {
        S2.light = !S2.light;
        ui.pop = null;
        renderLight();
      },
      load: () => {
        ui.pop = null;
        load();
      },
      reset: () => resetClick(),
      yard: () => yardClick(),
      stats: () => {
        ui.pop = "stats";
      },
      keys: () => {
        ui.pop = "keys";
      },
      roofGable: () => addRoof("gable"),
      roofHip: () => addRoof("hip"),
      roofPitch: () => {
        const i = ROOF_PITCHES.indexOf(S2.roofPitch || 45);
        S2.roofPitch = ROOF_PITCHES[(i + 1) % ROOF_PITCHES.length];
        toast(`Roof pitch ${S2.roofPitch}\xB0`);
      },
      roofColor: () => {
        S2.roofColor = ((S2.roofColor || 0) + 1) % ROOF_COLORS.length;
        toast(`Roof colour ${ROOF_COLORS[S2.roofColor][0]}`);
        renderUI();
      },
      roofClear: () => {
        world.setRoofs([]);
        view.dirty = true;
        ui.pop = null;
        toast("Roofs removed (undoable)");
      },
      comfort: () => {
        ui.pop = null;
        useNearestComfort();
      },
      validate: () => {
        ui.pop = "validate";
      },
      bpCopy: () => {
        ui.pop = null;
        BP.pick = true;
        BP.stamp = false;
        status("Click a building to copy it as a blueprint");
      },
      bpStamp: () => {
        ui.pop = null;
        if (!BP.data) return toast("Copy a blueprint first", true);
        BP.stamp = true;
        BP.pick = false;
        status("Click ground to stamp \xB7 Q/E rotates \xB7 Esc cancels");
      },
      bpRotate: () => {
        BP.rot = (BP.rot + 1) % 4;
      },
      bpDownload: () => {
        ui.pop = null;
        downloadBlueprint();
      },
      bpImport: () => {
        ui.pop = null;
        importBlueprint();
      },
      upgrade: () => {
        ui.pop = null;
        upgradeHovered();
      },
      floorUp: () => cycleFloor(1),
      snapCam: () => {
        ui.pop = null;
        snapCamera();
      },
      showcase: () => {
        ui.pop = null;
        const c = buildShowcase(world);
        view.dirty = true;
        view.decorDirty = true;
        cam.t.set(c.x, 1.2, c.z);
        renderStats();
        toast("Showcase cottage: smooth roof, dungeon props, comfort items");
      },
      cave: () => {
        ui.pop = null;
        view.lodDist = 0;
        const c = buildCaveEntrance(world);
        view.dirty = true;
        view.decorDirty = true;
        view.setMarkers(world.markers, S2.gen.markers);
        cam.t.set(c.x, 1.6, c.z);
        clearTrees(c.x, c.z);
        status("");
        renderStats();
        toast(`Cave entrance: mossy facade, tunnel, ferns and vines (${c.tris.toLocaleString()} prop tris)`);
      },
      ruin: () => {
        ui.pop = null;
        view.lodDist = 0;
        const c = buildRuinCourtyard(world);
        view.dirty = true;
        view.decorDirty = true;
        view.setMarkers(world.markers, S2.gen.markers);
        cam.t.set(c.x, 1.4, c.z);
        cam.yaw = 0;
        cam.pitch = 0.42;
        cam.dist = 24;
        clearTrees(c.x, c.z);
        status("");
        renderStats();
        toast(`Ruin courtyard: dais, golden statue, arch, teal pool (${c.tris.toLocaleString()} prop tris)`);
      },
      monsters: () => {
        ui.pop = null;
        view.lodDist = 0;
        const c = buildMonsterLineup(world);
        view.dirty = true;
        view.decorDirty = true;
        view.setMarkers(world.markers, S2.gen.markers);
        cam.t.set(c.x, 1.6, c.z);
        cam.yaw = 0;
        cam.pitch = 0.42;
        cam.dist = 26;
        clearTrees(c.x, c.z);
        status("");
        renderStats();
        toast(`Monster lineup: sentinel, sporecap, screecher + golem boss (${c.tris.toLocaleString()} prop tris)`);
      },
      tavern: () => {
        ui.pop = null;
        view.lodDist = 0;
        const c = buildTavern(world);
        view.dirty = true;
        view.decorDirty = true;
        view.setMarkers(world.markers, S2.gen.markers);
        cam.t.set(c.x, 1.6, c.z);
        cam.yaw = 0;
        cam.pitch = 0.42;
        cam.dist = 26;
        clearTrees(c.x, c.z);
        status("");
        renderStats();
        toast(`Tavern: dragon-head fireplace, cauldron, curved bar (${c.tris.toLocaleString()} prop tris)`);
      },
      floor2: () => {
        ui.pop = null;
        view.lodDist = 0;
        const c = buildFloor2Arena(world);
        view.dirty = true;
        view.decorDirty = true;
        view.setMarkers(world.markers, S2.gen.markers);
        cam.t.set(c.x, 1.6, c.z);
        cam.yaw = 0;
        cam.pitch = 0.42;
        cam.dist = 26;
        clearTrees(c.x, c.z);
        status("");
        renderStats();
        toast(`Floor 2 arena: golem, battery artifact, gold, traps (${c.tris.toLocaleString()} prop tris)`);
      }
    };
    const comfortBuff = new ComfortBuff();
    let lastRoomCount = 0;
    $("pop").addEventListener("click", (e) => {
      const b = e.target.closest("button[data-m]");
      if (b) {
        MENU[b.dataset.m]();
        renderUI();
      }
    });
    $("viewBtn").onclick = () => {
      ui.pop = ui.pop === "view" ? null : "view";
      renderPop();
    };
    $("menuBtn").onclick = () => {
      ui.pop = ui.pop && ui.pop !== "view" ? null : "menu";
      renderPop();
    };
    document.addEventListener("pointerdown", (e) => {
      if (ui.pop && !e.target.closest("#pop, #viewBtn, #menuBtn")) {
        ui.pop = null;
        renderPop();
      }
    });
    for (const [id, ic] of [["undo", "undo"], ["redo", "redo"], ["copyBtn", "dropper"], ["rot", "rotate"], ["fpBtn", "person"], ["pawnBtn", "worker"], ["viewBtn", "eye"], ["menuBtn", "menu"], ["fold", "fold"]]) $(id).innerHTML = icon(ic);
    $("undo").onclick = undo;
    $("redo").onclick = redo;
    $("rot").onclick = () => rotate(1);
    $("copyBtn").onclick = () => setSampling(!sampling);
    $("cut").onclick = cycleCut;
    $("fpBtn").onclick = toggleFP;
    $("pawnBtn").onclick = togglePawn;
    $("save").onclick = save;
    $("exportBtn").onclick = () => openExport(!EX.open);
    $("pawnSpd").onclick = () => {
      S2.pawnSpeed = { 1: 3, 3: 10, 10: 1 }[S2.pawnSpeed];
      pawn.timeScale = S2.pawnSpeed;
      renderUI();
    };
    $("pawnStop").onclick = () => {
      pawn.cancel();
      toast("Jobs cleared");
      renderUI();
    };
    document.querySelectorAll(".dock .scr").forEach((el) => el.addEventListener("scroll", () => fadeEdges(el), { passive: true }));
    {
      const ro = new ResizeObserver(layout);
      ro.observe(document.querySelector(".top"));
      ro.observe(document.querySelector(".dock"));
    }
    const isTouch = matchMedia("(pointer: coarse)").matches;
    const locked = () => document.pointerLockElement === canvas;
    const centre = () => [innerWidth / 2, innerHeight / 2];
    document.addEventListener("pointerlockerror", () => {
      fp.lockFailed = true;
      toast("Mouse capture is blocked here: hold right-drag to look", true);
    });
    const HINT = { electric: "Drag along a floor, wall or ceiling to run wire \xB7 R uses a device \xB7 U shows power", piece: "Click to place a Valheim piece. Tab cycles snap mode; Z / X picks the ghost corner (Shift = free)", terrain: "Drag on the ground to sculpt; Shift lowers while raising", wall: "Drag between grid points to draw a wall", room: "Drag a rectangle to build a floored room", block: "Click a face to stamp blocks", carve: "Click blocks to carve them out, or a decoration to remove it", replace: "Click blocks to swap their material", paint: "Click to paint, Shift-click to paint a whole surface", decor: "Click a floor, wall, ceiling or tabletop", strike: "Click a block to damage it", repair: "Click a damaged block to repair it", interior: "Click open ground to generate a building with rooms, doors, furniture and game markers" };
    const cycleSnap = () => {
      S2.snap = SNAPS[(SNAPS.findIndex((x) => x[0] === S2.snap) + 1) % SNAPS.length][0];
      lastKey = "";
      renderUI();
      toast(SNAPS.find((x) => x[0] === S2.snap)[1]);
    };
    const cycleCorner = (d) => {
      const n = world.pieceDefs[S2.piece].snaps.length;
      S2.corner = (S2.corner + d + n) % n;
      if (S2.snap !== "point") S2.snap = "point";
      lastKey = "";
      renderUI();
    };
    const rotate = (d) => {
      if (S2.tool === "piece") S2.yaw = (S2.yaw + d * Math.PI / 8 + Math.PI * 2) % (Math.PI * 2);
      else S2.r = (S2.r + d + 4) % 4;
      lastKey = "";
    };
    const EL_HINT = { wire: HINT.electric, wired: "Click a wall or block to run cable inside it \xB7 Shift = whole wall \xB7 Ctrl = strip", device: "Click a floor, wall or ceiling to place the device", use: "Click a switch, breaker, button, generator or light to use it" };
    const netText = (n) => n ? ` \xB7 network ${Math.round(n.supply)}/${Math.round(n.demand)} W ${n.status}` : "";
    const dragTool = () => !EX.pick && !BP.pick && !BP.stamp && !sampling && (S2.tool === "wall" || S2.tool === "room" || S2.tool === "electric" && S2.el.mode === "wire" || mods.alt && (S2.tool === "decor" || S2.tool === "piece"));
    world.on("change", (e) => {
      renderStats();
      if (e.terrain?.size || e.terrainAll) placeTrees();
      if (e.collapsed?.length) toast(`${e.collapsed.length} piece${e.collapsed.length > 1 ? "s" : ""} collapsed${e.fell?.length ? ` \xB7 ${e.fell.length} item${e.fell.length > 1 ? "s" : ""} fell` : ""}`, true);
      else if (e.fell?.length) toast(`${e.fell.length} item${e.fell.length > 1 ? "s" : ""} fell`, true);
      const u = $("undo"), r = $("redo");
      if (u) {
        u.disabled = !world.undoStack.length;
        r.disabled = !world.redoStack.length;
      }
      lastKey = "";
    });
    world.on("power", (e) => {
      for (const t of e.tripped || []) toast(`Breaker tripped: ${Math.round(t.load)} W over its ${t.rating} W rating`, true);
      renderStats();
      lastKey = "";
    });
    const LT = ["sun", "ambient", "exposure", "lampPower", "fog"];
    $("lt-x").onclick = () => {
      S2.light = false;
      renderLight();
      renderUI();
    };
    $("lt-time").oninput = (e) => rig.set({ time: +e.target.value, cycle: false }) && ($("lt-cycle").checked = false);
    $("lt-cycle").onchange = (e) => rig.set({ cycle: e.target.checked });
    $("lt-speed").onchange = (e) => rig.set({ minutesPerDay: +e.target.value });
    for (const k of LT) $("lt-" + k).oninput = (e) => {
      rig.set({ [k]: +e.target.value });
      $("lo-" + k).textContent = (+e.target.value).toFixed(2);
    };
    $("lt-lamps").onchange = (e) => rig.set({ lamps: +e.target.value });
    $("lt-shadows").onchange = (e) => rig.set({ shadows: e.target.value });
    $("lt-shadowSize").onchange = (e) => rig.set({ shadowSize: +e.target.value });
    $("lt-filmic").onchange = (e) => rig.set({ filmic: e.target.checked });
    $("lt-stars").onchange = (e) => rig.set({ stars: e.target.checked });
    document.querySelectorAll("#light .presets button").forEach((b) => b.onclick = () => {
      rig.set({ time: +b.dataset.t, cycle: false });
      renderLight();
    });
    const EX = { open: false, pick: false, keys: null, name: "My building", front: "auto", districts: /* @__PURE__ */ new Set(), weight: 1 };
    const FRONT_LABEL = { auto: "Auto (find the door)", "-z": "North (\u2212z)", "+z": "South (+z)", "-x": "West (\u2212x)", "+x": "East (+x)" };
    const exKeys = () => EX.keys && EX.keys.size ? EX.keys : null;
    const GAME_URL = (() => {
      const own = "https://greiye.github.io/DroneGame/";
      try {
        const u = new URL(new URLSearchParams(location.search).get("game"));
        return ["localhost", "127.0.0.1"].includes(u.hostname) ? u.href : own;
      } catch {
        return own;
      }
    })();
    let gameTest = null;
    addEventListener("message", (e) => {
      if (!gameTest || e.source !== gameTest.win || e.origin !== new URL(GAME_URL).origin || e.data?.type !== "iron-sparrow:ready") return;
      gameTest.win.postMessage({ type: "iron-sparrow:building", file: gameTest.file }, e.origin);
      clearTimeout(gameTest.timer);
      gameTest = null;
      toast("Sent to Iron Sparrow");
    });
    world.on("change", () => {
      if (EX.keys) {
        for (const k of EX.keys) if (!world.has(k)) EX.keys.delete(k);
      }
      if (EX.open) {
        exSummary();
        exHighlight();
      }
    });
    const KEY = "hybrid-build-save";
    let resetArm = 0;
    let yardArm = 0;
    addEventListener("resize", () => {
      resize2();
      layout();
    });
    const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
    const edgeWalls = () => S2.thin;
    const stampWH = () => {
      const [sx, sy, sz] = world.stamps[S2.stamp].size;
      return [Math.max(sx, sz), sy];
    };
    const wallSide = (h) => h.normal[0] + h.normal[2] > 0 ? 1 : 0;
    const target = (h) => h && [h.cell[0] + h.normal[0], h.cell[1] + h.normal[1], h.cell[2] + h.normal[2]];
    const faceR = (h) => h && h.normal[0] !== 0 ? 1 : 0;
    let drag = null, sampling = false, lastKey = "", lastPrev = null, mods = { shift: false, ctrl: false, alt: false };
    let stroke = null;
    let mouse = null, keys = /* @__PURE__ */ new Set(), ptrs = /* @__PURE__ */ new Map(), pinch = null, touchDrag = false;
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    let fpPtr = /* @__PURE__ */ new Map();
    const swing = () => {
      fp.swing = 1;
    };
    canvas.addEventListener("pointerdown", (e) => {
      canvas.focus();
      if (S2.fp) {
        mods.shift = e.shiftKey;
        mods.ctrl = e.ctrlKey || e.metaKey;
        mods.alt = e.altKey;
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {
        }
        fpDown(e);
        return;
      }
      canvas.setPointerCapture(e.pointerId);
      mods.shift = e.shiftKey;
      mods.ctrl = e.ctrlKey || e.metaKey;
      mods.alt = e.altKey;
      const p = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, b: e.button, moved: false, touch: e.pointerType !== "mouse" };
      ptrs.set(e.pointerId, p);
      if (ptrs.size === 2) {
        const [a, b] = [...ptrs.values()];
        pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
        ptrs.forEach((q) => q.moved = true);
        drag = null;
        return;
      }
      if (!p.touch && e.button === 0 && dragTool()) p.dragging = startDrag(e.clientX, e.clientY);
      if (e.button === 0 && S2.tool === "terrain" && !EX.pick && !sampling) {
        stroke = { id: "stroke" + now(), t: 0 };
        p.sculpt = true;
        sculptAt(e.clientX, e.clientY);
      }
    });
    canvas.addEventListener("pointermove", (e) => {
      mods.shift = e.shiftKey;
      mods.ctrl = e.ctrlKey || e.metaKey;
      mods.alt = e.altKey;
      if (S2.fp) {
        fpMove(e);
        return;
      }
      if (e.pointerType === "mouse") mouse = { x: e.clientX, y: e.clientY };
      const p = ptrs.get(e.pointerId);
      if (drag && (p?.dragging || touchDrag)) moveDrag(e.clientX, e.clientY);
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      if (Math.hypot(p.x - p.sx, p.y - p.sy) > 6) p.moved = true;
      if (ptrs.size === 2 && pinch) {
        const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        cam.dist = Math.min(80, Math.max(4, cam.dist * pinch.d / d));
        pan((mx - pinch.mx) * -0.02 * cam.dist / 17, (my - pinch.my) * 0.02 * cam.dist / 17);
        pinch = { d, mx, my };
        return;
      }
      if (p.dragging) return;
      if (p.sculpt && ptrs.size === 1) {
        if (now() - stroke.t > 55) {
          stroke.t = now();
          sculptAt(e.clientX, e.clientY);
        }
        return;
      }
      if ((p.b === 2 || p.touch && p.moved && !touchDrag) && ptrs.size === 1) {
        cam.yaw -= dx * 6e-3;
        cam.pitch = clampPitch(cam.pitch + dy * 5e-3);
        camVel.yaw = -dx * 6e-3 * 60;
        camVel.pitch = dy * 5e-3 * 60;
      }
      if (p.b === 1 && p.moved && ptrs.size === 1) pan(-dx * 0.02 * cam.dist / 17, dy * 0.02 * cam.dist / 17);
    });
    const up = (e) => {
      if (S2.fp) {
        fpUp(e);
        return;
      }
      const p = ptrs.get(e.pointerId);
      if (!p) return;
      ptrs.delete(e.pointerId);
      if (ptrs.size < 2) pinch = null;
      if (e.type !== "pointerup") {
        if (p.dragging) {
          drag = null;
          view.ghostCells(null);
        }
        return;
      }
      if (p.dragging) {
        moveDrag(e.clientX, e.clientY);
        preview(e.clientX, e.clientY);
        endDrag();
        return;
      }
      if (p.sculpt) {
        stroke = null;
        renderUI();
        return;
      }
      if (p.moved || p.b === 2) return;
      if (p.b === 1) {
        if (!EX.pick) sampleAt(pick(e.clientX, e.clientY));
        return;
      }
      if (p.touch && dragTool()) {
        if (!drag) {
          if (startDrag(e.clientX, e.clientY)) {
            touchDrag = true;
            preview(e.clientX, e.clientY);
            status("Tap the end point");
          }
        } else {
          moveDrag(e.clientX, e.clientY);
          lastKey = "";
          preview(e.clientX, e.clientY);
          touchDrag = false;
          endDrag();
        }
        return;
      }
      commit(e.clientX, e.clientY);
    };
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("pointerleave", (e) => {
      if (e.pointerType === "mouse" && !drag && !S2.fp) {
        mouse = null;
        view.ghostCells(null);
        view.ghostDecorAt(null);
        view.cursorAt(null);
        lastKey = "";
      }
    });
    $("jumpBtn").addEventListener("pointerdown", (e) => {
      e.preventDefault();
      fp.jump = true;
      setTimeout(() => fp.jump = false, 120);
    });
    canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      if (S2.fp) return;
      const before = cam.dist, after = clampDist(cam.dist * Math.exp(e.deltaY * 1e-3));
      const h = pick(e.clientX, e.clientY);
      if (h?.point && after < before) {
        const t = zoomTarget(cam.t, h.point, before, after);
        cam.t.set(t.x, t.y, t.z);
      }
      cam.dist = after;
    }, { passive: false });
    addEventListener("keydown", (e) => {
      if (e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
      if (e.key === "Escape" && (BP.stamp || BP.pick)) {
        BP.stamp = BP.pick = false;
        status("Blueprint cancelled");
        return;
      }
      if (e.key === "Escape" && EX.pick) {
        EX.pick = false;
        lastKey = "";
        renderExport();
        return;
      }
      const k = e.key.toLowerCase();
      mods.shift = e.shiftKey;
      mods.ctrl = e.ctrlKey || e.metaKey;
      mods.alt = e.altKey;
      lastKey = "";
      if (mods.ctrl && k === "z") {
        e.preventDefault();
        e.shiftKey ? redo() : undo();
        return;
      }
      if (mods.ctrl && k === "y") {
        e.preventDefault();
        redo();
        return;
      }
      if (mods.ctrl) return;
      keys.add(k);
      if (BP.stamp && (k === "q" || k === "e")) {
        BP.rot = (BP.rot + (k === "q" ? 1 : 3)) % 4;
        lastKey = "";
      } else {
        if (k === "q") rotate(1);
        if (k === "e") rotate(-1);
      }
      if (k === "pageup") {
        e.preventDefault();
        cycleFloor(1);
      }
      if (k === "pagedown") {
        e.preventDefault();
        cycleFloor(-1);
      }
      if (k === "y") upgradeHovered();
      if (k === "b" && e.shiftKey) {
        camBookmark = { t: cam.t.clone(), yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist };
        toast("Camera bookmark saved");
      } else if (k === "b") {
        if (camBookmark) {
          cam.t.copy(camBookmark.t);
          cam.yaw = camBookmark.yaw;
          cam.pitch = camBookmark.pitch;
          cam.dist = camBookmark.dist;
          toast("Camera bookmark");
        } else snapCamera();
      }
      if (k === "i") toggleIntegrity();
      if (k === "/") {
        e.preventDefault();
        $("q").focus();
        $("q").select();
      }
      if (k === "u") togglePower();
      if (k === "r") {
        const h = lastPrev?.h;
        if (h?.decorId != null && grid2.def(h.decorId)) useDevice(h.decorId);
      }
      if (k === "k") cycleCut();
      if (k === "v") toggleVines();
      if (k === "g") {
        S2.mat = MATS[(MATS.indexOf(S2.mat) + 1) % MATS.length];
        renderUI();
      }
      if (k === "t") setSampling(!sampling);
      if (k === "delete" && !EX.pick && (S2.fp || mouse)) {
        removeAt(S2.fp ? pick(...centre()) : pick(mouse.x, mouse.y));
        renderUI();
      }
      if (k === "escape") {
        if (ui.pop) {
          ui.pop = null;
          renderPop();
        }
        if (sampling) setSampling(false);
        BP.pick = BP.stamp = false;
        view.footprintAt(null);
        drag = null;
        touchDrag = false;
        view.ghostCells(null);
      }
      if (k === "p") togglePawn();
      if (k === "tab" && S2.tool === "piece") {
        e.preventDefault();
        cycleSnap();
      }
      if (S2.tool === "piece" && (k === "z" || k === "x")) cycleCorner(k === "z" ? -1 : 1);
      if (k === "f") toggleFP();
      const ti = KEYS.indexOf(k);
      if (ti >= 0 && TOOLS[ti]) setTool(TOOLS[ti][0]);
      if (k === " ") e.preventDefault();
    });
    addEventListener("keyup", (e) => {
      keys.delete(e.key.toLowerCase());
      mods.shift = e.shiftKey;
      mods.ctrl = e.ctrlKey || e.metaKey;
      mods.alt = e.altKey;
      lastKey = "";
    });
    addEventListener("blur", () => keys.clear());
    let last = performance.now();
    const now = () => performance.now();
    let pawnMsg = "";
    window.claude?.hot?.snapshot?.(() => ({ world: world.serialize(), light: { ...rig.o }, S: { ...S2 }, cam: { yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist, t: cam.t.toArray() } }));
    window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
    const SCENE = new URLSearchParams(location.search).get("scene");
    if (SCENE === "ruin" || SCENE === "cave" || SCENE === "floor2" || SCENE === "monsters" || SCENE === "tavern") setTimeout(() => MENU[SCENE](), 60);
  }
})();
