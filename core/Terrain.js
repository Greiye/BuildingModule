// Editable heightfield terrain (landscaping): heights + paint layer per vertex on a 0.5 m lattice.
// Pure data + brushes; BuildWorld uses heightAt() for grounding and raycasts, and records brush diffs
// for undo. Renderers read h / layer and the `size`, `res`, `ox`, `oz`, `n` fields.

export const LAYERS = [
  { id: 'grass', name: 'Grass', color: '#55732f' },
  { id: 'dirt',  name: 'Dirt',  color: '#7a5a3b' },
  { id: 'sand',  name: 'Sand',  color: '#c8b27a' },
  { id: 'stone', name: 'Rock',  color: '#7d7f78' },
  { id: 'path',  name: 'Path',  color: '#9a8466' },
  { id: 'moss',  name: 'Moss',  color: '#3f5e34' },
];

export class Terrain {
  constructor({ size = 80, res = 0.5, cx = 0, cz = 0 } = {}) {
    this.size = size; this.res = res; this.n = Math.round(size / res) + 1;
    this.ox = cx - size / 2; this.oz = cz - size / 2;
    this.h = new Float32Array(this.n * this.n);
    this.layer = new Uint8Array(this.n * this.n);
    this.version = 0;
  }
  idx(i, j) { return j * this.n + i; }
  /** World x,z of vertex index. */
  pos(id) { const i = id % this.n, j = (id - i) / this.n; return [this.ox + i * this.res, this.oz + j * this.res]; }
  inside(x, z) { return x >= this.ox && z >= this.oz && x <= this.ox + this.size && z <= this.oz + this.size; }
  /** Bilinear height; 0 outside the edited area. */
  heightAt(x, z) {
    const fx = (x - this.ox) / this.res, fz = (z - this.oz) / this.res, n = this.n;
    if (fx < 0 || fz < 0 || fx > n - 1 || fz > n - 1) return 0;
    const i = Math.min(n - 2, Math.floor(fx)), j = Math.min(n - 2, Math.floor(fz)), u = fx - i, v = fz - j, h = this.h;
    const a = h[j * n + i], b = h[j * n + i + 1], c = h[(j + 1) * n + i], d = h[(j + 1) * n + i + 1];
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  }
  layerAt(x, z) {
    const i = Math.round((x - this.ox) / this.res), j = Math.round((z - this.oz) / this.res);
    return i < 0 || j < 0 || i >= this.n || j >= this.n ? 0 : this.layer[j * this.n + i];
  }
  /**
   * Apply a brush. op: raise | lower | flatten | smooth | paint. strength 0..1 per call (scale by dt for strokes).
   * Returns Map idx → [h, layer] of values *before* the change (only touched vertices).
   */
  brush({ op, x, z, radius = 2, strength = 0.3, target = 0, layer = 0 }) {
    const before = new Map(), n = this.n, r = this.res, H = this.h;
    const i0 = Math.max(0, Math.floor((x - radius - this.ox) / r)), i1 = Math.min(n - 1, Math.ceil((x + radius - this.ox) / r));
    const j0 = Math.max(0, Math.floor((z - radius - this.oz) / r)), j1 = Math.min(n - 1, Math.ceil((z + radius - this.oz) / r));
    const smoothSrc = op === 'smooth' ? H.slice() : null;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const wx = this.ox + i * r, wz = this.oz + j * r, d = Math.hypot(wx - x, wz - z);
      if (d > radius) continue;
      const f = 0.5 + 0.5 * Math.cos(Math.PI * d / radius), id = j * n + i, h0 = H[id], l0 = this.layer[id];
      let h = h0, l = l0;
      if (op === 'raise') h = h0 + strength * f;
      else if (op === 'lower') h = h0 - strength * f;
      else if (op === 'flatten') h = h0 + (target - h0) * Math.min(1, strength * 2 * f);
      else if (op === 'smooth') {
        let s = 0, c = 0;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const ii = i + di, jj = j + dj; if (ii >= 0 && jj >= 0 && ii < n && jj < n) { s += smoothSrc[jj * n + ii]; c++; } }
        h = h0 + (s / c - h0) * Math.min(1, strength * 2 * f);
      } else if (op === 'paint') { if (f > 0.3) l = layer; }
      h = Math.max(-20, Math.min(40, h));
      if (h !== h0 || l !== l0) { before.set(id, [h0, l0]); H[id] = h; this.layer[id] = l; }
    }
    if (before.size) this.version++;
    return before;
  }
  set(id, h, l) { this.h[id] = h; this.layer[id] = l; this.version++; }
  serialize() {
    return { size: this.size, res: this.res, ox: this.ox, oz: this.oz, h: Array.from(this.h, v => Math.round(v * 1000) / 1000), layer: Array.from(this.layer) };
  }
  load(d) {
    if (!d || d.size !== this.size || d.res !== this.res) return false;
    this.ox = d.ox; this.oz = d.oz; this.h.set(d.h); this.layer.set(d.layer); this.version++;
    return true;
  }
}
