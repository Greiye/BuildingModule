// Smooth low-poly roofs: flat-shaded prisms at snapped pitches (30/45/60), not voxel steps.
// A roof is plain save data { kind:'gable'|'hip', x0,z0,x1,z1, y, pitch, overhang, color }
// in metres; renderers build one mesh per roof. Pitch is gameplay data too: 30 walkable,
// 45 slide, 60 wall (Parkour reader keys movement rules off it).
export const ROOF_PITCHES = [30, 45, 60];

/** Triangle soup (positions, non-indexed) for a roof over rect x0..x1, z0..z1 at eave height y. */
export function roofGeometry({ kind = 'gable', x0, z0, x1, z1, y, pitch = 45, overhang = 0.3 }) {
  const o = overhang, a = x0 - o, b = x1 + o, c = z0 - o, d = z1 + o;
  const w = b - a, dep = d - c, alongX = w >= dep;
  const rise = Math.tan(pitch * Math.PI / 180) * (alongX ? dep : w) / 2;
  const ry = y + rise, tris = [];
  const tri = (p, q, r) => tris.push(...p, ...q, ...r);
  const quad = (p, q, r, s) => { tri(p, q, r); tri(p, r, s); };
  // ridge segment: gable runs full length; hip insets by half the short span
  const inset = kind === 'hip' ? (alongX ? dep : w) / 2 : 0;
  const r0 = alongX ? [a + inset, ry, (c + d) / 2] : [(a + b) / 2, ry, c + inset];
  const r1 = alongX ? [b - inset, ry, (c + d) / 2] : [(a + b) / 2, ry, d - inset];
  const A = [a, y, c], B = [b, y, c], C = [b, y, d], D = [a, y, d];
  if (alongX) {
    quad(D, C, r1, r0);            // south slope
    quad(B, A, r0, r1);            // north slope
    if (kind === 'hip') { tri(A, D, r0); tri(C, B, r1); }
    else { tri(A, D, r0); tri(C, B, r1); }   // gable ends (wall colour handled by renderer groups later)
  } else {
    quad(A, D, r1, r0);
    quad(C, B, r0, r1);
    tri(B, A, r0); tri(D, C, r1);
  }
  quad(B, C, D, A);                // underside/eave soffit, closes the solid
  return { positions: tris, rise, tris: tris.length / 9 };
}

/** Roof over a cell footprint: bounds in cells -> roof record at wall-top height. */
export function roofOverCells(cells, CELL, { kind = 'gable', pitch = 45, color = '#8a5a33' } = {}) {
  if (!cells.length) return null;
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, top = -1e9;
  for (const [x, y, z] of cells) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); top = Math.max(top, y); }
  return { kind, x0: x0 * CELL, z0: z0 * CELL, x1: (x1 + 1) * CELL, z1: (z1 + 1) * CELL, y: (top + 1) * CELL, pitch, overhang: 0.3, color };
}
