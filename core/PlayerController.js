// First-person / third-person walker for BuildWorld: capsule-ish box collision against blocks,
// edge walls, pieces and furniture, terrain following, gravity, jumping and step-up (stairs, 0.5 m
// blocks). Engine-agnostic: feed it input each frame, read pos / eye.
export class PlayerController {
  constructor(world, o = {}) {
    this.world = world;
    this.pos = { x: 0, y: 0, z: 0, ...o.pos };
    this.vel = { x: 0, y: 0, z: 0 };
    this.r = o.radius ?? 0.28; this.h = o.height ?? 1.75; this.eyeH = o.eye ?? 1.62;
    this.speed = o.speed ?? 4.2; this.jumpV = o.jump ?? 5.4; this.g = o.gravity ?? 18; this.step = o.step ?? 0.55;
    this.onGround = false;
  }
  get eye() { return { x: this.pos.x, y: this.pos.y + this.eyeH, z: this.pos.z }; }
  _hit(x, y, z) {
    const r = this.r;
    return this.world.collidesBox({ x: x - r, y: y + 0.02, z: z - r }, { x: x + r, y: y + this.h, z: z + r });
  }
  _ground(x, z) {
    const T = this.world.terrain, r = this.r * 0.7;
    return Math.max(T.heightAt(x, z), T.heightAt(x + r, z), T.heightAt(x - r, z), T.heightAt(x, z + r), T.heightAt(x, z - r));
  }
  /** Push up out of anything we spawned inside. */
  unstick() { for (let i = 0; i < 60 && this._hit(this.pos.x, this.pos.y, this.pos.z); i++) this.pos.y += 0.25; this.pos.y = Math.max(this.pos.y, this._ground(this.pos.x, this.pos.z)); }
  /** input: { forward, right ∈ [-1,1], jump, yaw } — yaw is the camera heading (three.js rotation.y). */
  update(dt, input) {
    dt = Math.min(dt, 0.05);
    const p = this.pos, fx = -Math.sin(input.yaw), fz = -Math.cos(input.yaw), rx = Math.cos(input.yaw), rz = -Math.sin(input.yaw);
    let mx = fx * (input.forward || 0) + rx * (input.right || 0), mz = fz * (input.forward || 0) + rz * (input.right || 0);
    const m = Math.hypot(mx, mz); if (m > 1) { mx /= m; mz /= m; }
    const sp = this.speed * (input.sprint ? 1.6 : 1);
    // horizontal, one axis at a time, with step-up
    for (const [ax, d] of [['x', mx * sp * dt], ['z', mz * sp * dt]]) {
      if (!d) continue;
      const nx = ax === 'x' ? p.x + d : p.x, nz = ax === 'z' ? p.z + d : p.z;
      if (!this._hit(nx, p.y, nz)) { p.x = nx; p.z = nz; continue; }
      if (this.onGround && !this._hit(nx, p.y + this.step, nz)) { p.x = nx; p.z = nz; p.y += this.step; }
    }
    // vertical
    if (input.jump && this.onGround) this.vel.y = this.jumpV;
    this.vel.y -= this.g * dt;
    const ny = p.y + this.vel.y * dt;
    this.onGround = false;
    if (this._hit(p.x, ny, p.z)) {
      let lo = Math.min(p.y, ny), hi = Math.max(p.y, ny);          // binary search the last free height
      if (this.vel.y < 0) { for (let i = 0; i < 10; i++) { const mid = (lo + hi) / 2; if (this._hit(p.x, mid, p.z)) lo = mid; else hi = mid; } p.y = hi; this.onGround = true; }
      else { for (let i = 0; i < 10; i++) { const mid = (lo + hi) / 2; if (this._hit(p.x, mid, p.z)) hi = mid; else lo = mid; } p.y = lo; }
      this.vel.y = 0;
    } else p.y = ny;
    const gy = this._ground(p.x, p.z);
    if (p.y <= gy) { p.y = gy; this.vel.y = Math.max(0, this.vel.y); this.onGround = true; }
    return this;
  }
}
