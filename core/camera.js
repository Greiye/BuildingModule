// Sims-camera helpers, pure math: floor visibility, zoom-to-cursor target shift,
// inertia decay. Visibility only — hiding a storey never touches world data.
export const STOREY_H = 3;   // metres per floor selector step (6 cells)

/** Is height y visible when the floor selector is at `level` (null = all floors)? */
export const floorVisible = (y, level) => level == null || y < (level + 1) * STOREY_H;

/** New orbit target when zooming toward a cursor ground point: move the target
    toward the point by the same fraction the distance shrinks. */
export function zoomTarget(t, point, distBefore, distAfter) {
  if (!point || distBefore <= 0) return t;
  const f = Math.max(0, Math.min(1, 1 - distAfter / distBefore));
  return { x: t.x + (point.x - t.x) * f, y: t.y + (point.y - t.y) * f, z: t.z + (point.z - t.z) * f };
}

/** Inertia: velocity decays exponentially; returns [applied, nextVelocity]. */
export function inertiaStep(vel, dt, decay = 6) {
  const next = vel * Math.exp(-decay * dt);
  return [vel * dt, Math.abs(next) < 1e-4 ? 0 : next];
}

export const clampPitch = p => Math.max(0.02, Math.min(1.5, p));
export const clampDist = d => Math.max(3, Math.min(90, d));
