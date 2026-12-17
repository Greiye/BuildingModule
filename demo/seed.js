// Starter world, built through the public BuildWorld API:
// stone-floored cottage with Sims-style edge walls (plaster, timber corners and top plate),
// carved door/windows, stepped thatch roof, furnished interior, and a stone pillar carrying a
// wood cantilever at the edge of its support.
/** Landscaping for the starter world: flat build pad, rolling hills further out, a path to the door. */
export function shapeTerrain(T) {
  const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, z) => {
    const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, f = t => t * t * (3 - 2 * t);
    const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
    return (a * (1 - f(u)) + b * f(u)) * (1 - f(v)) + (c * (1 - f(u)) + d * f(u)) * f(v);
  };
  for (let id = 0; id < T.h.length; id++) {
    const [x, z] = T.pos(id), dx = x - 6, dz = z - 2.5, r = Math.hypot(dx * 0.85, dz);
    const fall = Math.min(1, Math.max(0, (r - 15) / 14));
    T.h[id] = fall * fall * (noise(x / 9, z / 9) * 4.5 + noise(x / 3.5, z / 3.5) * 0.9 - 0.6);
    const n = noise(x / 2.2 + 50, z / 2.2);
    T.layer[id] = T.h[id] > 2.6 ? 3 : n > 0.72 && r > 9 ? 5 : 0;
  }
  // packed-dirt pad under the cottage + a path from the door south toward the hills
  for (let id = 0; id < T.h.length; id++) {
    const [x, z] = T.pos(id);
    if (x > -3.5 && x < 6.6 && z > -0.6 && z < 5.6) T.layer[id] = 1;
    const pz = z - 5.2; if (pz > 0 && pz < 20 && Math.abs(x - (3.3 + Math.sin(pz / 4) * 1.3)) < 0.75) T.layer[id] = 4;
    if (Math.hypot(x - 17, z + 6) < 3.2) { T.h[id] = Math.min(T.h[id], -0.35 + Math.hypot(x - 17, z + 6) * 0.1); T.layer[id] = 2; }
  }
  T.version++;
}

export function buildSeed(w) {
  shapeTerrain(w.terrain);
  const r = (a, b) => { const o = []; for (let i = a; i <= b; i++) o.push(i); return o; };
  const X1 = 11, Z1 = 9, H = 6; // floor cells 0..11 × 0..9 → wall lines x 0 / 12, z 0 / 10

  // room tool: floor + perimeter edge walls
  const room = w.roomEdges([0, 0, 0], [X1, 0, Z1], H);
  w.place(room.filter(c => c.length === 3), 'stone');
  w.place(room.filter(c => c.length === 4), 'plaster');
  // timber frame: corner segments + top plate in core wood
  const corner = [], plate = [];
  for (const y of r(1, H)) corner.push([0, y, 0, 0], [X1, y, 0, 0], [0, y, Z1 + 1, 0], [X1, y, Z1 + 1, 0], [0, y, 0, 1], [0, y, Z1, 1], [X1 + 1, y, 0, 1], [X1 + 1, y, Z1, 1]);
  for (const x of r(0, X1)) plate.push([x, H, 0, 0], [x, H, Z1 + 1, 0]);
  for (const z of r(0, Z1)) plate.push([0, H, z, 1], [X1 + 1, H, z, 1]);
  w.replace([...corner, ...plate], 'core');
  // interior wainscot: paint only the inside face of the lower 1 m (two-sided wall paint)
  const low = room.filter(c => c.length === 4 && c[1] <= 2);
  w.paint(low.filter(c => (c[3] === 0 && c[2] === 0) || (c[3] === 1 && c[0] === 0)), '#7a5a3e', 1);
  w.paint(low.filter(c => (c[3] === 0 && c[2] === Z1 + 1) || (c[3] === 1 && c[0] === X1 + 1)), '#7a5a3e', 0);

  // stepped thatch gable roof (2-thick steps share faces); plaster gable ends on the wall lines
  const roof = [], gable = [];
  for (let i = 0; i <= 5; i++) for (const x of r(-1, X1 + 1)) roof.push([x, H + 1 + i, -1 + i], [x, H + 1 + i, i], [x, H + 1 + i, Z1 + 1 - i], [x, H + 1 + i, Z1 - i]);
  for (let i = 0; i <= 4; i++) for (const x of [0, X1 + 1]) for (const z of r(i, Z1 - i)) gable.push([x, H + 1 + i, z, 1]);
  w.place(roof, 'thatch');
  w.place(gable, 'plaster');

  // openings: carve wall segments (door 1 m × 2 m, windows 1 m × 1 m)
  w.carve(w.edgeRun([6, 1, Z1 + 1, 0], 2, 4));
  for (const x of [3, 9]) w.carve(w.edgeRun([x, 3, Z1 + 1, 0], 2, 2));
  for (const z of [3, 7]) w.carve(w.edgeRun([X1 + 1, 3, z, 1], 2, 2));
  w.carve(w.edgeRun([0, 3, 5, 1], 2, 2));

  // furniture
  const floor = (type, x, z, rot = 0) => w.placeDecor(w.decorPreview(type, { cell: [x, 0, z], normal: [0, 1, 0], point: { x: x * 0.5, y: 0.5, z: z * 0.5 } }, rot));
  const table = floor('table', 3, 5);
  floor('chair', 1, 4, 1); floor('chair', 1, 5, 1);
  floor('rug', 6, 5);
  floor('bed', 9, 2);
  floor('hearth', 5, 1);
  floor('bookshelf', 9, 9);
  floor('barrel', 11, 6);
  floor('fern', 0, 9);
  const on = (type, parent, x, z) => parent && w.placeDecor(w.decorPreview(type, { cell: [0, 0, 0], normal: [0, 1, 0], point: { x, y: 0, z }, decorId: parent.id }));
  on('candle', table, 1.35, 2.4); on('mug', table, 1.7, 2.7); on('books', table, 1.65, 2.25);
  const wall = (type, edge, n) => w.placeDecor(w.decorPreview(type, { edge, cell: [0, 0, 0], normal: n, point: { x: 0, y: 0, z: 0 } }));
  wall('torch', [0, 4, 3, 1], [1, 0, 0]); wall('torch', [X1 + 1, 4, 5, 1], [-1, 0, 0]);
  wall('painting', [5, 4, 0, 0], [0, 0, 1]); wall('wallshelf', [2, 4, 0, 0], [0, 0, 1]);
  wall('torch', [4, 4, Z1 + 1, 0], [0, 0, 1]); wall('banner', [8, 5, Z1 + 1, 0], [0, 0, 1]);
  w.placeDecor(w.decorPreview('chandelier', { cell: [6, 11, 5], normal: [0, -1, 0], point: { x: 0, y: 0, z: 0 } }));

  // Valheim pieces in the same world: a core-wood lean-to against the west wall (poles, beams, 26° roof)
  const Q = Math.PI / 2;
  const piece = (defId, m, x, y, z, yaw = 0) => { const pv = w.evaluatePiece(defId, m, { x, y, z }, yaw); return pv.valid ? w.placePiece(pv) : null; };
  for (const z of [0.1, 2, 3.9]) piece('pole', 'core', -2.3, 1, z);
  piece('beam', 'core', -2.3, 2.1, 1.05, Q); piece('beam', 'core', -2.3, 2.1, 2.95, Q);
  piece('roof26', 'wood', -1.2, 2.72, 1.05, Q); piece('roof26', 'wood', -1.2, 2.72, 2.95, Q);
  piece('floor', 'wood', -1.2, 0.1, 1.05); piece('floor', 'wood', -1.2, 0.1, 2.95);
  const crate = w.decorPreview('chest', { piece: null, ground: true, cell: [0, 0, 0], normal: [0, 1, 0], point: { x: -1.3, y: 0.2, z: 2.1 } }, 1);
  if (crate.valid) w.placeDecor(crate);

  // physics showcase: stone pillar + wood cantilever
  w.place(r(0, 7).map(y => [18, y, 4]), 'stone');
  w.place(r(19, 34).map(x => [x, 7, 4]), 'wood');

  // electrics: generator, battery and solar outside the east wall feed a ground wire; the cable climbs
  // the outside of the wall, passes through one wired wall segment, and inside runs breaker → switch →
  // two wall lamps along the south wall. A floodlight and a drone charger hang off the yard wire.
  const n = [0, 1, 0], E = [1, 0, 0], Wi = [-1, 0, 0], S = [0, 0, -1];
  const wire = (a, b, nn) => { const pv = w.wirePreview(w.wireLine(a, b, nn), nn); if (pv.valid) w.placeWires(pv); return pv; };
  const yard = (type, x, z, rot = 0) => w.placeDecor(w.decorPreview(type, { ground: true, cell: [0, -1, 0], normal: n, point: { x, y: 0, z } }, rot));
  wire([12, 0, 1], [19, 0, 1], n);                  // yard run (on the ground)
  yard('generator', 7.25, 1.25); yard('battery', 8.25, 1.25); yard('solar', 9.25, 1.25);
  yard('floodlight', 9.75, 0.25); yard('chargepad', 10.75, 0.75);
  wire([12, 1, 1], [12, 2, 1], E);                  // up the outside of the east wall
  w.setWired([[X1 + 1, 1, 1, 1]]);                  // through the wall: one wired segment
  wire([X1, 1, 1], [X1, 5, 1], Wi);                 // inside, up to 2.5 m
  wall('breaker', [X1 + 1, 5, 2, 1], Wi);
  wire([X1, 5, 3], [X1, 5, 5], Wi);
  wall('switch', [X1 + 1, 5, 6, 1], Wi);
  wire([X1, 5, 7], [X1, 5, Z1], Wi);
  wire([0, 5, Z1], [X1 - 1, 5, Z1], S);             // along the inside of the south wall
  for (const x of [2, 9]) wall('walllamp', [x, 5, Z1 + 1, 0], S);

  w.undoStack.length = 0; w.redoStack.length = 0;
  return w;
}
