// Smooth low-poly roofs: flat-shaded prisms at snapped pitches (30/45/60), not voxel steps.
// A roof is plain save data { kind:'gable'|'hip', x0,z0,x1,z1, y, pitch, overhang, color }
// in metres; renderers build slope/end/ridge meshes per roof. Pitch is gameplay data too: 30 walkable,
// 45 slide, 60 wall (Parkour reader keys movement rules off it).
export const ROOF_PITCHES = [30, 45, 60];
export const ROOF_COLORS = [['tile', '#9c5a44'], ['thatch', '#b39a5e'], ['slate', '#5d6a72'], ['wood', '#7a5a3e']];

/** Triangle soup (positions, non-indexed) for a roof over rect x0..x1, z0..z1 at eave height y. */
export function roofGeometry({ kind = 'gable', x0, z0, x1, z1, y, pitch = 45, overhang = 0.3 }) {
  const o = overhang, a = x0 - o, b = x1 + o, c = z0 - o, d = z1 + o;
  const w = b - a, dep = d - c, alongX = w >= dep;
  const rise = Math.tan(pitch * Math.PI / 180) * (alongX ? dep : w) / 2;
  const ry = y + rise, slopes = [], stripes = [], ends = [], ridge = [];
  const tri = (p, q, r) => slopes.push(...p, ...q, ...r);
  // Slope quad split into shingle bands along the slope; alternate bands go to
  // `stripes` (rendered darker) — procedural stripes, no texture, +~20 tris.
  const quad = (p, q, r, s) => {
    const bands = 6, lerp = (u, v, t) => [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t, u[2] + (v[2] - u[2]) * t];
    for (let i = 0; i < bands; i++) {
      const t0 = i / bands, t1 = (i + 1) / bands;
      const a = lerp(p, s, t0), b = lerp(q, r, t0), c = lerp(q, r, t1), d = lerp(p, s, t1);
      (i % 2 ? stripes : slopes).push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  };
  const end = (p, q, r) => ends.push(...p, ...q, ...r);
  // ridge segment: gable runs full length; hip insets by half the short span
  const inset = kind === 'hip' ? (alongX ? dep : w) / 2 : 0;
  const r0 = alongX ? [a + inset, ry, (c + d) / 2] : [(a + b) / 2, ry, c + inset];
  const r1 = alongX ? [b - inset, ry, (c + d) / 2] : [(a + b) / 2, ry, d - inset];
  const A = [a, y, c], B = [b, y, c], C = [b, y, d], D = [a, y, d];
  if (alongX) {
    quad(D, C, r1, r0);            // south slope
    quad(B, A, r0, r1);            // north slope
    if (kind === 'hip') { tri(A, D, r0); tri(C, B, r1); }   // hip ends are slopes
    else { end(A, D, r0); end(C, B, r1); }   // gable ends: wall colour, separate mesh
  } else {
    quad(A, D, r1, r0);
    quad(C, B, r0, r1);
    if (kind === 'hip') { tri(B, A, r0); tri(D, C, r1); }
    else { end(B, A, r0); end(D, C, r1); }
  }
  quad(B, C, D, A);                // underside/eave soffit, closes the solid
  // Ridge cap: a thin strip straddling the ridge, slightly proud of the slopes.
  const hw = 0.09, lift = 0.04, off = alongX ? [0, 0, hw] : [hw, 0, 0];
  const rp = (r, sgn) => [r[0] + off[0] * sgn, r[1] + lift, r[2] + off[2] * sgn];
  const rquad = (p, q, r, s) => { ridge.push(...p, ...q, ...r, ...p, ...r, ...s); };
  rquad(rp(r0, -1), rp(r1, -1), rp(r1, 1), rp(r0, 1));
  const positions = [...slopes, ...stripes, ...ends, ...ridge];
  return { positions, slopes, stripes, ends, ridge, rise, tris: positions.length / 9 };
}

/** Roof over a cell footprint: bounds in cells -> roof record at wall-top height. */
export function roofOverCells(cells, CELL, { kind = 'gable', pitch = 45, color = '#b39a5e' } = {}) {
  if (!cells.length) return null;
  let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, top = -1e9;
  for (const [x, y, z] of cells) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); top = Math.max(top, y); }
  return { kind, x0: x0 * CELL, z0: z0 * CELL, x1: (x1 + 1) * CELL, z1: (z1 + 1) * CELL, y: (top + 1) * CELL, pitch, overhang: 0.3, color };
}
