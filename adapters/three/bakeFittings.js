// Bakes decorations into plain coloured primitives for an exported building file (`file.fittings`), so a
// game can draw the furniture without this module's catalog or mesh code: it merges the parts once.
//
//   { colors: ['#7a5232', …],
//     parts:  [[shape, colour index, glow 0|1, x, y, z, qx, qy, qz, qw, …dims], …],   // world space, metres
//     solids: [[x, y, z, w, h, d, yaw], …] }                                          // added by core decorSolids()
//   shape dims: b box w,h,d · c cylinder rTop,rBottom,h (a cone has rTop 0) · s sphere r · t torus R,tube
const DIMS = {
  BoxGeometry: ['b', (p) => [p.width, p.height, p.depth]],
  CylinderGeometry: ['c', (p) => [p.radiusTop, p.radiusBottom, p.height]],
  ConeGeometry: ['c', (p) => [0, p.radius, p.height]],
  SphereGeometry: ['s', (p) => [p.radius]],
  TorusGeometry: ['t', (p) => [p.radius, p.tube]],
};
const r3 = (v) => Math.round(v * 1000) / 1000 || 0, r4 = (v) => Math.round(v * 10000) / 10000 || 0;

/** view: ThreeBuildAdapter. ids: decor ids to bake. lit(id) → false for an unpowered electric light. */
export function bakeFittings({ THREE, view, ids, lit = () => true }) {
  const colors = [], parts = [], index = new Map();
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  const colour = (hex) => { if (!index.has(hex)) { index.set(hex, colors.length); colors.push(hex); } return index.get(hex); };
  const walk = (o, id, elec) => {
    if (o.userData.part === 'panel') return; // a shutter exports open: nothing in the game would raise it
    const kind = o.isMesh && DIMS[o.geometry.type];
    if (kind) {
      const m = o.material, glows = m.userData.elecGlow ? lit(id) : !elec && !!m.userData.glow;
      o.matrixWorld.decompose(p, q, s);
      parts.push([kind[0], colour(glows ? '#' + m.emissive.getHexString() : '#' + m.color.getHexString()), glows ? 1 : 0,
        ...p.toArray().map(r3), r4(q.x), r4(q.y), r4(q.z), r4(q.w), ...kind[1](o.geometry.parameters).map(r3)]);
    }
    for (const c of o.children) walk(c, id, elec);
  };
  view.syncDecor();
  for (const id of ids) {
    const g = view.decorGroups.get(id), d = view.world.decor.get(id); if (!g || !d) continue;
    g.updateWorldMatrix(true, true);
    walk(g, id, !!view.world.decorDefs[d.type].elec);
  }
  return parts.length ? { colors, parts } : null;
}
