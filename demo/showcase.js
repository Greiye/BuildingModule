// Showcase cottage beside the seed house, built only from the new tools:
// smooth prism roof (no stepped blocks), dungeon GLB props, comfort-by-use items,
// snap-aligned furniture, Valheim pieces. Offset in cells so it sits to the side.
export function buildShowcase(w, ox = 42, oz = 0) {   // clear of the seed cantilever (reaches x=34) so copy-blueprint sees one structure
  const X1 = ox + 11, Z1 = oz + 9, H = 6;
  const room = w.roomEdges([ox, 0, oz], [X1, 0, Z1], H);
  w.place(room.filter(c => c.length === 3), 'stone');
  w.place(room.filter(c => c.length === 4), 'plaster');
  w.carve(w.edgeRun([ox + 6, 1, Z1 + 1, 0], 2, 4));                 // door
  for (const x of [ox + 3, ox + 9]) w.carve(w.edgeRun([x, 3, Z1 + 1, 0], 2, 2)); // windows
  // smooth gable roof at wall top — no stepped thatch anywhere
  w.setRoofs([...(w.roofs || []), {
    kind: 'gable', x0: ox * 0.5, z0: oz * 0.5, x1: (X1 + 1) * 0.5, z1: (Z1 + 1) * 0.5,
    y: (H + 1) * 0.5, pitch: 45, overhang: 0.3, color: '#9c5a44',
  }]);
  const floor = (type, x, z, rot = 0) => w.placeDecor(w.decorPreview(type,
    { cell: [ox + x, 0, oz + z], normal: [0, 1, 0], point: { x: (ox + x) * 0.5, y: 0.5, z: (oz + z) * 0.5 } }, rot));
  // dungeon props (GLB, shared atlas) + comfort items (use-based)
  floor('propBed', 9, 2);            // sleep, comfort 3
  floor('propTableLong', 3, 5);      // eat, comfort 1
  floor('propChair', 1, 5, 1);       // sit
  floor('propStool', 1, 4, 1);       // sit
  floor('propChest', 11, 1);
  floor('propBarrel', 11, 6);
  floor('propCrate', 10, 8);
  floor('propShelf', 5, 0);
  floor('propCandles', 6, 8);        // warm
  floor('propCoinStack', 8, 8);
  floor('hearth', 5, 1);             // warm, comfort 2
  floor('rug', 6, 5);
  floor('bookshelf', 9, 9);          // read
  const wall = (type, edge, n) => w.placeDecor(w.decorPreview(type, { edge, cell: [0, 0, 0], normal: n, point: { x: 0, y: 0, z: 0 } }));
  wall('torch', [ox, 4, oz + 3, 1], [1, 0, 0]);
  wall('banner', [ox + 8, 5, Z1 + 1, 0], [0, 0, 1]);
  wall('painting', [ox + 5, 4, oz, 0], [0, 0, 1]);
  // Valheim pieces snapped outside: porch beam + poles
  const piece = (defId, x, y, z, yaw = 0) => {
    const pv = w.piecePreview(defId, 'core', { x, y, z }, yaw, { snap: 'grid' });
    if (pv?.valid) w.placePiece(pv);
  };
  piece('pole', (ox + 2) * 0.5, 0, (Z1 + 3) * 0.5);
  piece('pole', (ox + 10) * 0.5, 0, (Z1 + 3) * 0.5);
  piece('beam', (ox + 6) * 0.5, 2, (Z1 + 3) * 0.5);
  // fence run joining the porch posts to each other and back to the house corners
  const fence = [];
  for (let x = ox + 2; x <= ox + 10; x++) if (x !== ox + 6) fence.push([x, 0, Z1 + 3]);
  for (let z = Z1 + 1; z <= Z1 + 3; z++) fence.push([ox + 2, 0, z], [ox + 10, 0, z]);
  w.place(fence, 'core');
  return { x: (ox + 6) * 0.5, z: (oz + 5) * 0.5 };
}
