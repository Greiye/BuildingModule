// A yard of parkour obstacles, built through the public BuildWorld API from the Parkour stamps and the ordinary
// pieces. Every lane is run toward +z. `station` markers say where to start, what to try and at which agility;
// the Parkour-Movement demo turns them into test stations, and other games ignore them.
import { planInterior, buildInterior } from '../core/InteriorGen.js';

export function buildParkourYard(w) {
  const missed = [], markers = [];
  const put = (id, x, z, m = 'stone', y = 0, r = 0) => { if (!w.place(w.stampCells(id, [x, y, z], r), m).valid) missed.push(`${id} at ${x},${y},${z}`); };
  const block = (x, y, z, sx, sy, sz, m) => {
    const cells = [];
    for (let i = 0; i < sx; i++) for (let j = 0; j < sy; j++) for (let k = 0; k < sz; k++) cells.push([x + i, y + j, z + k]);
    if (!w.place(cells, m).valid) missed.push(`block at ${x},${y},${z}`);
  };
  const piece = (id, m, x, y, z, yaw = 0) => { const pv = w.evaluatePiece(id, m, { x, y, z }, yaw); if (!pv.valid || !w.placePiece(pv)) missed.push(`${id} at ${x},${y},${z}`); };
  // x, z in metres; the player faces +z
  const station = (title, hint, rating, x, z, y = 0) => markers.push({ kind: 'station', title, hint, rating, x, y, z });

  // Low walls (lane centre x = -15 m)
  put('lowWall', -30, 12, 'brick'); put('lowWall', -30, 24, 'brick'); put('vaultBox', -30, 36, 'wood');
  station('Low walls', 'Run at each low wall and jump just before it. The last one is a metre thick', 8, -15, 0);

  // Walls to pull up on and to run up (x = -9 and x = -3)
  put('midWall', -18, 12, 'brick');
  station('2 m wall', 'Jump at the wall while holding forward, and pull yourself up', 8, -9, 2);
  put('highWall', -6, 12, 'stone');
  station('High wall', 'Run straight at it and jump: a few steps up, grab the top, then jump to climb over', 10, -3, 0);
  put('ledgeWall', -6, 36, 'stone', 0, 2);
  station('Ledge wall', 'Jump and grab the first slot, jump up to the next, then climb over the top', 10, -3, 14);

  // Under and through (x = 3)
  put('slideGate', 6, 14, 'iron'); put('slideGate', 6, 17, 'iron'); put('vaultWindow', 6, 32, 'plaster');
  station('Slide gate and window', 'Slide under the gates, then run at the window and jump to dive through', 8, 3, 0);

  // Wall-run (x = 9): a wall on the left to run along
  put('runWall', 20, 16, 'marble', 0, 1);
  station('Run wall', 'Run beside the wall and jump: hold forward to stay on it', 12, 9.4, 0);

  // Posts, beam and bars out of ordinary pieces (x = 15)
  block(28, 0, 2, 4, 2, 4, 'wood');
  for (const z of [9, 13, 17]) put('post', 30, z, 'stone');
  for (const z of [10.25, 12.25, 14.25]) { piece('poleS', 'core', 15.25, 0.5, z - 0.9); piece('beam', 'core', 15.25, 1.1, z, Math.PI / 2); }
  station('Posts and beam', 'Jump from post to post, then walk along the beam', 10, 15.25, 2.5, 1);
  block(28, 0, 36, 4, 2, 4, 'wood');
  for (const z of [21.7, 24.7]) {
    for (const x of [14.35, 16.15]) { piece('pole', 'core', x, 1, z); piece('poleS', 'core', x, 2.5, z); }
    piece('bar', 'iron', 15.25, 3.04, z);
  }
  station('Bars', 'Run and jump at the bar, push with the swing, and let go at the front to reach the next', 12, 15.25, 19, 1);
  piece('climbPole', 'iron', 15.25, 1.5, 29); piece('climbPole', 'iron', 15.25, 4.5, 29);
  block(28, 0, 62, 4, 6, 4, 'wood');
  station('Climbing pole', 'Jump at the pole, climb it, then leap across to the platform', 10, 15.25, 27.6);

  // Two plain houses with parkour built into them (x = 21 to 27): a drainpipe, a handhold, a beam from roof to roof,
  // a pipe across the alley and a zip line down from the far roof
  const house = (z0) => {
    const edges = [], door = (x, y) => x > 46 && x < 49 && y < 5;
    for (let y = 0; y < 6; y++) {
      for (let x = 42; x < 54; x++) { if (!door(x, y)) edges.push([x, y, z0, 0]); edges.push([x, y, z0 + 12, 0]); }
      for (let z = z0; z < z0 + 12; z++) edges.push([42, y, z, 1], [54, y, z, 1]);
    }
    if (!w.place(edges, 'plaster').valid) missed.push(`house at ${z0}`);
    block(42, 6, z0, 12, 1, 12, 'core');
  };
  house(28); house(48);
  piece('climbPole', 'iron', 22.5, 1.5, 13.6); piece('climbPole', 'iron', 22.5, 4.5, 13.6);
  station('House: drainpipe', 'Climb the pipe past the roof edge, go round it and leap onto the roof', 10, 22.5, 11.5);
  piece('handhold', 'core', 25.5, 2.8, 13.775, Math.PI); piece('handhold', 'core', 25.5, 3.4, 13.85, Math.PI);   // the upper one level with the roof
  station('House: handholds', 'Jump and grab the first handhold, jump to the second, then climb onto the roof', 10, 25.5, 12.5);
  piece('balanceBeam', 'core', 24, 3.4, 22, Math.PI / 2);
  station('House: beam between the roofs', 'Walk across. Holding left or right steps off', 10, 24, 17.5, 3.5);
  piece('pipe', 'iron', 26, 2.54, 22, Math.PI / 2);
  station('House: pipe across the alley', 'Jump at the pipe while moving along it. Jump climbs on top', 10, 26, 20.8);
  piece('pole', 'iron', 24, 1, 42.4); piece('poleS', 'iron', 24, 2.5, 42.4);
  piece('zipLine', 'iron', 24.12, 3.5, 38.5, Math.PI); piece('zipLine', 'iron', 24.12, 5.5, 30.5, Math.PI);
  piece('pole', 'core', 24, 4.5, 26.4); piece('poleS', 'core', 24, 6, 26.4);
  station('House: zip line', 'Run off the roof and jump at the cable. Jump leaps off, slide lets go', 8, 24.12, 27.4, 3.5);

  // Round things (x = 30)
  piece('log', 'wood', 30, 0.4, 7);
  station('Log', 'Run at the log and jump just before it', 8, 30, 3);
  piece('roundTower', 'stone', 30, 1.5, 15);
  station('Round tower', 'Grab the rim and shimmy round it', 12, 30, 12.1);

  // A generated building: steps, stairs, floors and roof to try it all on
  const plan = planInterior({ seed: 5, theme: 'outpost', size: [16, 12], floors: 2, site: { x: -30, z: 6 }, ground: 0 });
  const built = plan && buildInterior(w, plan);
  if (!built?.ok) missed.push('building'); else station('A generated building', 'Go in by the door, or round the back and up the outside stairs. Climb onto the roof any way you like', 10, -24.25, 3);

  w.markers = [...w.markers, ...markers];
  w.undoStack.length = 0; w.redoStack.length = 0;
  return { missed, stations: markers.length };
}
