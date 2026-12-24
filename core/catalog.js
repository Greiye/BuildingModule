// Build catalog (pure data): 0.5 m cells + edge walls (Sims/Enshrouded), Valheim-style pieces,
// materials with Valheim support stats, stamps and decorations. Swap or extend via BuildWorld options.

export const CELL = 0.5;

// Support values are per 0.5 m hop; longer hops (pieces) scale by distance / CELL, so a 2 m piece hop
// reproduces Valheim's per-piece losses. Values are per 0.5 m hop (Valheim's per-2 m-piece losses ÷ 4, so spans match).
// price = cost per cell; look = texture style for renderers.
export const MATERIALS = {
  wood:    { name: 'Wood',       maxSupport: 100,  minSupport: 10,  vLoss: 0.03125, hLoss: 0.05,   hp: 100, price: 4,  color: '#a87a46', look: 'planks' },
  core:    { name: 'Core wood',  maxSupport: 140,  minSupport: 10,  vLoss: 0.025,   hLoss: 0.04,   hp: 180, price: 7,  color: '#6f4a2c', look: 'planks' },
  stone:   { name: 'Stone',      maxSupport: 1000, minSupport: 100, vLoss: 0.03125, hLoss: 0.25,   hp: 300, price: 6,  color: '#9a9c95', look: 'blocks' },
  brick:   { name: 'Clay brick', maxSupport: 600,  minSupport: 60,  vLoss: 0.03,    hLoss: 0.2,    hp: 220, price: 5,  color: '#a85a3f', look: 'brick' },
  plaster: { name: 'Plaster',    maxSupport: 300,  minSupport: 30,  vLoss: 0.04,    hLoss: 0.2,    hp: 120, price: 3,  color: '#e4dccb', look: 'plain' },
  thatch:  { name: 'Thatch',     maxSupport: 60,   minSupport: 6,   vLoss: 0.05,    hLoss: 0.07,   hp: 60,  price: 2,  color: '#c9a75a', look: 'straw' },
  marble:  { name: 'Marble',     maxSupport: 1200, minSupport: 120, vLoss: 0.03,    hLoss: 0.3,    hp: 400, price: 12, color: '#e8eaec', look: 'marble' },
  iron:    { name: 'Iron',       maxSupport: 1500, minSupport: 20,  vLoss: 0.0175,  hLoss: 0.0175, hp: 500, price: 15, color: '#5d636b', look: 'metal' },
};

// Stamps in cells [x, y, z]. Optional fn(x,y,z,size) filters cells (stairs, roofs).
export const STAMPS = {
  b05:    { name: 'Block 0.5', size: [1, 1, 1] },
  b1:     { name: 'Block 1',   size: [2, 2, 2] },
  b2:     { name: 'Block 2',   size: [4, 4, 4] },
  slab:   { name: 'Floor 2×2', size: [4, 1, 4] },
  wall:   { name: 'Wall 2×3',  size: [4, 6, 1] },
  pillar: { name: 'Pillar 3m', size: [1, 6, 1] },
  beam:   { name: 'Beam 2m',   size: [4, 1, 1] },
  stairs: { name: 'Stairs',    size: [4, 4, 4], fn: (x, y, z) => y <= z },
  roof:   { name: 'Roof slope', size: [4, 4, 4], fn: (x, y, z) => y === z || y === z - 1 },
  door:   { name: 'Door 1×2',  size: [2, 4, 1] },
  window: { name: 'Window 1×1', size: [2, 2, 1] },
  ...PARKOUR_STAMPS(),
};

// Obstacles sized to the Parkour-Movement module's agility table. `moves` says what each is for and the agility
// rating it needs (8 is a normal person). They are plain 0.5 m blocks, so every reader of the save and building
// files, Iron Sparrow's included, loads them without knowing these names.
function PARKOUR_STAMPS() {
  const p = (name, size, moves, fn) => ({ name, size, group: 'parkour', moves, ...(fn ? { fn } : {}) });
  return {
    lowWall:     p('Low wall 1 m',   [4, 2, 1],   'vault from agility 8'),
    vaultBox:    p('Vault box',      [4, 2, 2],   'long vault from agility 8'),
    midWall:     p('Wall 2 m',       [4, 4, 1],   'jump and pull up from agility 8'),
    highWall:    p('High wall 4 m',  [4, 8, 1],   'run up it and grab the top from agility 10'),
    ledgeWall:   p('Ledge wall 6 m', [6, 12, 2],  'climb from slot to slot from agility 10', (x, y, z) => z === 0 || (y !== 6 && y !== 9)),
    runWall:     p('Run wall 6 m',   [12, 6, 1],  'wall-run from agility 11'),
    slideGate:   p('Slide gate',     [6, 4, 1],   'slide under from agility 7, or crawl', (x, y) => y >= 2 || x === 0 || x === 5),
    vaultWindow: p('Vault window',   [6, 7, 1],   'dive through from agility 8', (x, y) => y < 2 || y > 4 || x < 2 || x > 3),
    post:        p('Post 1 m',       [1, 2, 1],   'precision jump from agility 8'),
  };
}

// rule: floor | wall | ceiling | surface. fp = footprint in cells [w, d]. h, surface in metres.
export const DECOR = {
  table:      { name: 'Table',       rule: 'floor',   fp: [2, 2], h: 0.78, surface: 0.78, price: 40, comfort: 1, use: 'eat' },
  chair:      { name: 'Chair',       rule: 'floor',   fp: [1, 1], h: 0.95, price: 20, comfort: 1, use: 'sit' },
  bed:        { name: 'Bed',         rule: 'floor',   fp: [2, 4], h: 0.6,  price: 90, comfort: 3, use: 'sleep' },
  chest:      { name: 'Chest',       rule: 'floor',   fp: [2, 1], h: 0.5,  surface: 0.5, price: 35 },
  barrel:     { name: 'Barrel',      rule: 'floor',   fp: [1, 1], h: 0.9,  surface: 0.9, price: 15 },
  bookshelf:  { name: 'Bookshelf',   rule: 'floor',   fp: [2, 1], h: 1.9,  price: 60, comfort: 1, use: 'read' },
  rug:        { name: 'Rug',         rule: 'floor',   fp: [4, 3], h: 0.02, flat: true, price: 30, comfort: 1, use: 'sit' },
  hearth:     { name: 'Hearth',      rule: 'floor',   fp: [2, 2], h: 1.0,  price: 80, glow: '#ff8a2a', comfort: 2, use: 'warm' },
  workbench:  { name: 'Workbench',   rule: 'floor',   fp: [3, 2], h: 0.9,  surface: 0.9, price: 50 },
  fern:       { name: 'Potted fern', rule: 'floor',   fp: [1, 1], h: 0.9,  price: 15 },
  torch:      { name: 'Torch',       rule: 'wall',    h: 0.5, price: 5, glow: '#ffb35c' },
  banner:     { name: 'Banner',      rule: 'wall',    h: 1.4, price: 25, comfort: 1, use: 'admire' },
  painting:   { name: 'Painting',    rule: 'wall',    h: 0.6, price: 45, comfort: 1, use: 'admire' },
  wallshelf:  { name: 'Wall shelf',  rule: 'wall',    h: 0.1, surface: 0.04, price: 20 },
  lantern:    { name: 'Lantern',     rule: 'ceiling', h: 0.55, price: 20, glow: '#ffd27a' },
  chandelier: { name: 'Chandelier',  rule: 'ceiling', h: 0.7,  price: 70, glow: '#ffd27a' },
  candle:     { name: 'Candle',      rule: 'surface', r: 0.05, h: 0.2,  price: 3, glow: '#ffcf6b', comfort: 1, use: 'warm' },
  mug:        { name: 'Mug',         rule: 'surface', r: 0.06, h: 0.12, price: 2 },
  books:      { name: 'Books',       rule: 'surface', r: 0.13, h: 0.15, price: 6 },
  pot:        { name: 'Small plant', rule: 'surface', r: 0.1,  h: 0.3,  price: 5 },
  ...ELECTRIC_DECOR(),
};

// ---------------- electrical devices ----------------
// Devices are decorations with an `elec` block, so they reuse decor placement, hosting (they fall when
// their wall or floor goes), undo, save and pawn jobs. The power solver lives in core/Electric.js.
//   source  watts while switched on (generator)      solar  watts × sunlight      mains  watts while the game's mains is up
//   battery capacity (J) + rate (W) charge/discharge  load   watts drawn; light / door / tag for games
//   switch  conducts while on      button  conducts for `hold` s after a press      breaker  trips above `rating` W downstream
//   junction plain connector.      toggle: the Use action flips d.on.
export const WIRE_PRICE = 1;      // per 0.5 m of surface wire or wired wall segment
function ELECTRIC_DECOR() {
  const e = (name, rule, extra, elec) => ({ name, rule, ...extra, elec });
  return {
    generator: e('Generator',      'floor',   { fp: [2, 2], h: 1.0, price: 150 },          { type: 'source', watts: 2000, toggle: true }),
    solar:     e('Solar panel',    'floor',   { fp: [2, 2], h: 0.45, price: 120 },         { type: 'solar', watts: 600 }),
    battery:   e('Battery bank',   'floor',   { fp: [1, 1], h: 0.9, price: 110 },          { type: 'battery', capacity: 600000, rate: 1000 }),
    mains:     e('Mains hookup',   'wall',    { h: 0.4, price: 60 },                       { type: 'mains', watts: 5000 }),
    switch:    e('Light switch',   'wall',    { h: 0.12, price: 8 },                       { type: 'switch', toggle: true }),
    button:    e('Push button',    'wall',    { h: 0.12, price: 10 },                      { type: 'button', hold: 6 }),
    breaker:   e('Breaker',        'wall',    { h: 0.35, price: 30 },                      { type: 'breaker', rating: 1500, toggle: true }),
    junction:  e('Junction box',   'wall',    { h: 0.15, price: 5 },                       { type: 'junction' }),
    lamp:      e('Ceiling lamp',   'ceiling', { h: 0.45, price: 25, glow: '#fff1c8' },     { type: 'load', watts: 60, light: true, toggle: true }),
    walllamp:  e('Wall lamp',      'wall',    { h: 0.25, price: 20, glow: '#ffe7b0' },     { type: 'load', watts: 40, light: true, toggle: true }),
    floodlight:e('Floodlight',     'floor',   { fp: [1, 1], h: 1.3, price: 45, glow: '#f4f8ff' }, { type: 'load', watts: 300, light: true, toggle: true }),
    shutter:   e('Shutter door',   'floor',   { fp: [2, 1], h: 2.0, price: 70 },           { type: 'load', watts: 40, door: true }),
    chargepad: e('Drone charger',  'floor',   { fp: [3, 3], h: 0.15, price: 140, glow: '#3de0ff' }, { type: 'load', watts: 800, tag: 'charger', toggle: true }),
    terminal:  e('Terminal',       'floor',   { fp: [1, 1], h: 1.2, price: 90, glow: '#3de0ff' },  { type: 'load', watts: 150, tag: 'terminal', toggle: true }),
  };
}

// ---------------- Valheim-style pieces ----------------
// Local space: origin = collider centre, +Y up, +Z forward. snaps = local snap points; anchor lands on the
// cursor before snapping. cost = price multiplier vs one cell.
export const T = 0.2; // piece board thickness

const grid = (xs, ys, zs) => xs.flatMap(x => ys.flatMap(y => zs.map(z => [x, y, z])));

const floor = (name, w, d, cost) => ({
  name, kind: 'floor', cost, size: [w, T, d], anchor: [0, -T / 2, 0],
  snaps: grid([-w / 2, 0, w / 2], [T / 2], [-d / 2, 0, d / 2]).filter(([x, , z]) => x || z),
});

const wall = (name, w, h, cost) => ({
  name, kind: 'wall', cost, size: [w, h, T], anchor: [0, -h / 2, 0],
  snaps: grid([-w / 2, 0, w / 2], [-h / 2, h / 2], [0]),
});

const beam = (name, l, cost) => ({
  name, kind: 'beam', cost, size: [l, T, T], anchor: [0, -T / 2, 0],
  snaps: grid(l >= 2 ? [-l / 2, 0, l / 2] : [-l / 2, l / 2], [0], [0]),
});

const pole = (name, l, cost) => ({
  name, kind: 'pole', cost, size: [T, l, T], anchor: [0, -l / 2, 0],
  snaps: grid([0], l >= 2 ? [-l / 2, 0, l / 2] : [-l / 2, l / 2], [0]),
});

// Sloped panel rising along +Z: bottom edge at z=-run/2, top edge at z=+run/2.
const slope = (name, kind, run, rise, cost) => ({
  name, kind, cost, run, rise,
  size: [2, T, Math.hypot(run, rise)], pitch: -Math.atan2(rise, run), anchor: [0, -rise / 2, -run / 2],
  snaps: [...grid([-1, 0, 1], [-rise / 2], [-run / 2]), ...grid([-1, 0, 1], [rise / 2], [run / 2])],
});

export const PIECES = {
  floor: floor('Floor 2×2', 2, 2, 2),
  floorS: floor('Floor 1×1', 1, 1, 1),
  wall: wall('Wall 2×2', 2, 2, 2),
  halfWall: wall('Half wall', 2, 1, 1),
  beam: beam('Beam 2m', 2, 1),
  pole: pole('Pole 2m', 2, 1),
  poleS: pole('Pole 1m', 1, 1),
  roof26: slope('Roof 26°', 'roof', 2, 1, 2),
  roof45: slope('Roof 45°', 'roof', 2, 2, 2),
  stairs: slope('Stairs', 'stairs', 2, 2, 2),
  ...PARKOUR_PIECES(),
};

// Parts to hold, balance on and ride, sized to the Parkour-Movement module. Hands close round anything up to 0.2 m
// thick. `round` is the axis of a part drawn as a cylinder; everything here still treats it as its box.
function PARKOUR_PIECES() {
  const p = (def, moves, extra) => ({ ...def, group: 'parkour', moves, ...extra });
  const thick = (l, t) => ({ size: [l, t, t], anchor: [0, -t / 2, 0], round: 'x' });
  const run = 8, drop = 2;
  return {
    balanceBeam: p(beam('Balance beam 4m', 4, 2), 'walk along it, best from agility 8'),
    bar:         p(beam('Swing bar 2m', 2, 1), 'swing on it from agility 9', thick(2, 0.08)),
    pipe:        p(beam('Pipe 4m', 4, 2), 'jump at it lengthways to hang and go along, or balance on top', thick(4, 0.12)),
    climbPole:   p(pole('Climbing pole 3m', 3, 1), 'climb it, go round it, leap off', { size: [0.08, 3, 0.08], round: 'y' }),
    // The back goes against a wall: that is the side the cursor holds
    handhold:    p({ name: 'Handhold 2m', kind: 'ledge', cost: 1, size: [2, 0.2, 0.3], anchor: [0, 0, -0.15], snaps: grid([-1, 0, 1], [0], [-0.15]) }, 'grab it, shimmy along, jump to the next'),
    log:         p({ name: 'Log 2m', kind: 'log', cost: 3, snaps: grid([-1, 0, 1], [-0.4, 0.4], [0]) }, 'vault from agility 8', thick(2, 0.8)),
    roundTower:  p({ name: 'Round tower 4m', kind: 'tower', cost: 60, size: [4, 3, 4], round: 'y', anchor: [0, -1.5, 0], snaps: [...grid([0], [-1.5, 1.5], [0]), ...grid([-2, 2], [-1.5, 1.5], [0]), ...grid([0], [-1.5, 1.5], [-2, 2])] }, 'grab the rim and shimmy round it'),
    // Rises along +Z like the stairs. Lines end to end are one long ride. `passable`: walkers don't bump into it
    zipLine:     p({ name: 'Zip line 8m', kind: 'cable', cost: 2, run, rise: drop, size: [0.04, 0.04, Math.hypot(run, drop)], pitch: -Math.atan2(drop, run), anchor: [0, -drop / 2, -run / 2], snaps: [[0, -drop / 2, -run / 2], [0, drop / 2, run / 2]], passable: true }, 'jump at the high end to ride down'),
  };
}


export function pieceCost(def, mat) { return Math.ceil(def.cost * 2 * mat.price); }

// Resource costs: structure exists, every cost is ZERO for now (Michael, 2026-12-24).
// Fill in per-def `resources: { wood: n, stone: n, ... }` later; totals/UI already read it.
export const RESOURCE_TYPES = ['wood', 'stone', 'iron', 'thatch'];
export const resourceCost = def => Object.fromEntries(RESOURCE_TYPES.map(r => [r, def?.resources?.[r] || 0]));

export const emptyStockpile = () => Object.fromEntries(RESOURCE_TYPES.map(r => [r, 0]));
/** Can `stockpile` pay `cost` (a resourceCost-shaped object)? Zero costs always pass. */
export const canAfford = (cost, stockpile = {}) => RESOURCE_TYPES.every(r => (stockpile[r] || 0) >= (cost?.[r] || 0));
/** Deduct cost from stockpile in place; returns false (no deduction) when unaffordable. */
export function spendResources(cost, stockpile) {
  if (!canAfford(cost, stockpile)) return false;
  for (const r of RESOURCE_TYPES) stockpile[r] = (stockpile[r] || 0) - (cost?.[r] || 0);
  return true;
}
