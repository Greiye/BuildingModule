// Minimal, dependency-free 3D math for the build core. Y is up.
export const V = (x = 0, y = 0, z = 0) => ({ x, y, z });
export const add = (a, b) => V(a.x + b.x, a.y + b.y, a.z + b.z);
export const sub = (a, b) => V(a.x - b.x, a.y - b.y, a.z - b.z);
export const scale = (a, s) => V(a.x * s, a.y * s, a.z * s);
export const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
export const cross = (a, b) => V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
export const len = a => Math.hypot(a.x, a.y, a.z);
export const dist = (a, b) => len(sub(a, b));
export const vec = a => (Array.isArray(a) ? V(a[0], a[1], a[2]) : V(a.x, a.y, a.z));

// Rotation basis R = Ry(yaw) * Rx(pitch), returned as its 3 column vectors.
// Matches three.js Euler order 'YXZ' (rotation.y = yaw, rotation.x = pitch).
export function basis(yaw = 0, pitch = 0) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const ry = v => V(cy * v.x + sy * v.z, v.y, -sy * v.x + cy * v.z);
  return [ry(V(1, 0, 0)), ry(V(0, cp, sp)), ry(V(0, -sp, cp))];
}

export const apply = (m, v) => V(
  m[0].x * v.x + m[1].x * v.y + m[2].x * v.z,
  m[0].y * v.x + m[1].y * v.y + m[2].y * v.z,
  m[0].z * v.x + m[1].z * v.y + m[2].z * v.z,
);

// Oriented bounding box: { c: center, a: [axisX, axisY, axisZ], h: [hx, hy, hz] }
export function corners(o) {
  const out = [];
  for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) {
    out.push(add(o.c, add(add(scale(o.a[0], i * o.h[0]), scale(o.a[1], j * o.h[1])), scale(o.a[2], k * o.h[2]))));
  }
  return out;
}

export const resize = (o, f) => ({ c: o.c, a: o.a, h: o.h.map(f) });

// Separating-axis test. Touching faces do not count as overlap.
export function overlap(A, B) {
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
