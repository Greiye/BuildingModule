// Reusable day/night + lighting rig for three.js scenes. THREE is injected.
// Drives sun/moon (one shadow-casting DirectionalLight), hemisphere ambient, sky + fog colour,
// stars, tone mapping/exposure, and a fixed pool of point lights fed by glowing props.

const SKY = [[0, '#09111f'], [4.5, '#0d1a30'], [5.8, '#5a5a78'], [6.6, '#e3a47c'], [8, '#a9c2c9'], [16.8, '#a9c2c9'], [18.2, '#e08a5c'], [19.2, '#4a3e5e'], [20.3, '#111d35'], [24, '#09111f']];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

export class DayNight {
  constructor({ THREE, scene, renderer, sun, hemi, lampPool = 8 }) {
    Object.assign(this, { T: THREE, scene, renderer, sun, hemi });
    this.o = { time: 15, cycle: false, minutesPerDay: 4, sun: 1, ambient: 1, exposure: 1, filmic: false, lamps: 6, lampPower: 1, shadows: 'soft', shadowSize: 2048, fog: 0.7, stars: true };
    this.c = new THREE.Color(); this.c2 = new THREE.Color();
    this.pool = [];
    for (let i = 0; i < lampPool; i++) { const l = new THREE.PointLight('#ffb35c', 0, 7, 2); l.visible = i < this.o.lamps; scene.add(l); this.pool.push(l); }
    const n = 900, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const u = Math.random() * 2 * Math.PI, v = Math.random() * 0.95 + 0.05, r = 170; pos.set([Math.cos(u) * Math.sqrt(1 - v * v) * r, v * r, Math.sin(u) * Math.sqrt(1 - v * v) * r], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.stars = new THREE.Points(g, new THREE.PointsMaterial({ color: '#dfe8ff', size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
    scene.add(this.stars);
    this.lampTimer = 0; this.sources = [];
    this.set({});
  }
  /** Change any options; returns the full option set. */
  set(patch) {
    const o = Object.assign(this.o, patch), T = this.T, r = this.renderer;
    const tm = o.filmic ? T.ACESFilmicToneMapping : T.LinearToneMapping;
    if (r.toneMapping !== tm) { r.toneMapping = tm; this.scene.traverse(m => { if (m.material) [].concat(m.material).forEach(x => x.needsUpdate = true); }); }
    r.toneMappingExposure = o.exposure;
    if ('lamps' in patch) this.pool.forEach((l, i) => { l.visible = i < o.lamps; });
    this.sun.castShadow = o.shadows !== 'off';
    if (this.sun.shadow.mapSize.x !== o.shadowSize) { this.sun.shadow.mapSize.set(o.shadowSize, o.shadowSize); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
    this.sun.shadow.radius = o.shadows === 'sharp' ? 1 : 3;
    r.shadowMap.type = o.shadows === 'sharp' ? T.PCFShadowMap : T.PCFSoftShadowMap;
    return o;
  }
  skyColor(t, out) {
    for (let i = 1; i < SKY.length; i++) if (t <= SKY[i][0]) {
      const [t0, a] = SKY[i - 1], [t1, b] = SKY[i], k = (t - t0) / (t1 - t0);
      return out.set(a).lerp(this.c2.set(b), k);
    }
    return out.set(SKY[0][1]);
  }
  /** Call every frame. focus = point shadows/sun centre on; sources = [{x,y,z,color}] glowing props. */
  update(dt, focus, sources, onGlow) {
    const o = this.o;
    if (o.cycle) o.time = (o.time + dt * 24 / (o.minutesPerDay * 60)) % 24;
    const a = (o.time - 6) / 12 * Math.PI, elev = Math.sin(a);
    const day = smooth(-0.12, 0.25, elev), night = 1 - day;
    // sun by day, moon by night, one light so shadows stay cheap
    const sunUp = elev > -0.05, dir = sunUp ? [Math.cos(a) * 0.85, Math.max(elev, 0.08), 0.45] : [-Math.cos(a) * 0.6, Math.max(-elev, 0.25), -0.5];
    const L = Math.hypot(...dir);
    this.sun.position.set(focus.x + dir[0] / L * 45, focus.y + dir[1] / L * 45, focus.z + dir[2] / L * 45);
    this.sun.target.position.copy(focus);
    if (sunUp) { this.sun.color.set('#ff9a5a').lerp(this.c2.set('#fff1d8'), smooth(0, 0.5, elev)); this.sun.intensity = 1.05 * o.sun * smooth(-0.05, 0.2, elev); }
    else { this.sun.color.set('#9fb4ff'); this.sun.intensity = 0.22 * o.sun * smooth(0.05, 0.3, -elev); }
    this.hemi.color.set('#1b2742').lerp(this.c2.set('#dfeaf0'), day);
    this.hemi.groundColor.set('#0b100a').lerp(this.c2.set('#3b4a26'), day);
    this.hemi.intensity = o.ambient * (0.18 + 0.47 * day);
    const sky = this.skyColor(o.time, this.c);
    this.scene.background = sky.clone(); this.scene.fog.color.copy(sky);
    const f = o.fog; this.scene.fog.near = 15 + (1 - f) * 100; this.scene.fog.far = this.scene.fog.near + 30 + (1 - f) * 200;
    this.stars.visible = o.stars; this.stars.material.opacity = smooth(0.35, 0.9, night); this.stars.position.copy(focus);
    onGlow?.(1 + 1.6 * night);
    // lamp pool → nearest glowing props
    this.lampTimer -= dt;
    if (this.lampTimer <= 0 && sources) {
      this.lampTimer = 0.4;
      this.sources = [...sources].sort((p, q) => Math.hypot(p.x - focus.x, p.z - focus.z) - Math.hypot(q.x - focus.x, q.z - focus.z));
    }
    const lampI = o.lampPower * (0.15 + 1.6 * night);
    this.pool.forEach((l, i) => {
      const s = i < o.lamps && this.sources[i];
      if (!s) { l.intensity = 0; return; }
      l.position.set(s.x, s.y, s.z); l.color.set(s.color);
      l.intensity = lampI * (0.92 + 0.08 * Math.sin(performance.now() / 90 + i * 1.7));
    });
    return { day, elev };
  }
  static fmt(t) { const h = Math.floor(t), m = Math.floor((t - h) * 60); return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; }
}
