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

  // A generated building: steps, stairs, floors and roof to try it all on
  const plan = planInterior({ seed: 5, theme: 'outpost', size: [16, 12], floors: 2, site: { x: -30, z: 6 }, ground: 0 });
  const built = plan && buildInterior(w, plan);
  if (!built?.ok) missed.push('building'); else station('A generated building', 'Go in by the door, or round the back and up the outside stairs. Climb onto the roof any way you like', 10, -24.25, 3);

  w.markers = [...w.markers, ...markers];
  w.undoStack.length = 0; w.redoStack.length = 0;
  return { missed, stations: markers.length };
}
