// Bakes decorations into plain coloured primitives for an exported building file (`file.fittings`), so a
// game can draw the furniture without this module's catalog or mesh code: it merges the parts once.
//
//   { colors: ['#7a5232', …],
//     parts:  [[shape, colour index, glow 0|1, x, y, z, qx, qy, qz, qw, …dims], …],   // world space, metres
//     solids: [[x, y, z, w, h, d, yaw], …],                                           // added by core decorSolids()
//     live:   [[part index, decor id, what, on colour, off colour], …] }                // parts that follow the power
//   A live part shows its on colour while its device is powered (what 0) or its switch / breaker / generator
//   is closed (what 1), and its off colour otherwise; colour -1 hides it. Rows with what 2 are the panel of a
//   shutter door, baked shut: a game rolls them up while the door has power, and blocks the way while it has not
//   (the device's pos, yaw and size in `power` give the opening).
//   shape dims: b box w,h,d · c cylinder rTop,rBottom,h (a cone has rTop 0) · s sphere r · t torus R,tube
import { LED, LEVER } from './ThreeElectric.js';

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
  const colors = [], parts = [], live = [], index = new Map();
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  const colour = (hex) => { if (!index.has(hex)) { index.set(hex, colors.length); colors.push(hex); } return index.get(hex); };
  const put = (o, hex, glow) => {
    const kind = DIMS[o.geometry.type];
    o.matrixWorld.decompose(p, q, s);
    return parts.push([kind[0], colour(hex), glow ? 1 : 0, ...p.toArray().map(r3), r4(q.x), r4(q.y), r4(q.z), r4(q.w), ...kind[1](o.geometry.parameters).map(r3)]) - 1;
  };
  const walk = (o, id, elec) => {
    const tag = o.userData.part;
    if (tag === 'panel') { // baked rolled down, however it stands now
      const sy = o.scale.y, py = o.position.y;
      o.scale.y = 1; o.position.y = 0; o.updateWorldMatrix(false, true);
      o.traverse((m) => { if (m.isMesh && DIMS[m.geometry.type]) { const body = '#' + m.material.color.getHexString(); live.push([put(m, body, false), id, 2, -1, colour(body)]); } });
      o.scale.y = sy; o.position.y = py; o.updateWorldMatrix(false, true);
      return;
    }
    if (o.isMesh && DIMS[o.geometry.type]) {
      const m = o.material, body = '#' + m.color.getHexString();
      if (tag === 'lever') { // both positions, one shown at a time
        const now = o.rotation.x, c = colour(body);
        for (const [x, on, off] of [[LEVER.closed, c, -1], [LEVER.open, -1, c]]) { o.rotation.x = x; o.updateWorldMatrix(false, false); live.push([put(o, body, false), id, 1, on, off]); }
        o.rotation.x = now; o.updateWorldMatrix(false, false);
      } else if (tag === 'led') live.push([put(o, LED.off, false), id, 0, colour(LED.ok), colour(elec.type === 'breaker' ? LED.bad : LED.off)]);
      else if (m.userData.elecGlow) {
        const on = '#' + m.emissive.getHexString(), lights = lit(id);
        live.push([put(o, lights ? on : body, lights), id, 0, colour(on), colour(body)]);
      } else { const glows = !elec && !!m.userData.glow; put(o, glows ? '#' + m.emissive.getHexString() : body, glows); }
    }
    for (const c of o.children) walk(c, id, elec);
  };
  view.syncDecor();
  for (const id of ids) {
    const g = view.decorGroups.get(id), d = view.world.decor.get(id); if (!g || !d) continue;
    // GLB props export via embedded decorDefs (model + footprint), never as baked
    // placeholder/proxy boxes — that left a gray box inside every prop in-game.
    if (view.world.decorDefs[d.type]?.model) continue;
    g.updateWorldMatrix(true, true);
    walk(g, id, view.world.decorDefs[d.type].elec);
  }
  return parts.length ? { colors, parts, ...(live.length ? { live } : {}) } : null;
}
