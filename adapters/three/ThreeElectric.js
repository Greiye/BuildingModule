// three.js view for core/Electric.js: surface wires (instanced bars), wire ghosts and pawn holograms,
// device animation (switch levers, roll-up shutter doors, generator fans, battery gauges, status LEDs,
// lights dimming with their network) and the power view overlay (U in the sandbox).
// THREE is injected. Pair it with a ThreeBuildAdapter (view) for the same world.
import { CELL, K, unK } from '../../core/BuildWorld.js';

const COL = { live: '#36d6ff', brownout: '#ffc83d', dead: '#ff5a4d', idle: '#8a8f96', off: '#8a8f96', dim: '#3b4048', copper: '#b87333' };
export const LEVER = { closed: -0.55, open: 0.55 };   // switch and breaker lever tilt, radians
export const LED = { ok: '#4cd964', warn: '#ffc83d', bad: '#ff3b30', off: '#2a2d31' };

export class ThreeElectric {
  constructor({ THREE, scene, world, grid, view }) {
    Object.assign(this, { T: THREE, scene, world, grid, view });
    this.unit = new THREE.BoxGeometry(1, 1, 1);
    this.wireMat = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.45, metalness: 0.3 });
    this.mesh = this._inst(this.wireMat, 1024, true);
    this.ghost = this._inst(new THREE.MeshBasicMaterial({ color: '#7cf0d0', transparent: true, opacity: 0.75, depthWrite: false }), 1024, false);
    this.ghost.renderOrder = 3;
    this.plan = this._inst(new THREE.MeshStandardMaterial({ color: '#7fe6ff', transparent: true, opacity: 0.35, depthWrite: false, emissive: '#1d6c80' }), 1024, false);
    this.marks = this._inst(new THREE.MeshBasicMaterial({ color: '#fff', depthTest: false, transparent: true, opacity: 0.95 }), 256, true, new THREE.OctahedronGeometry(0.09));
    this.marks.renderOrder = 998; this.marks.visible = false;
    this.overlay = false; this.dirty = true;
    this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3(); this.c = new THREE.Color();
    this.X = new THREE.Vector3(1, 0, 0); this.dir = new THREE.Vector3();
    view.lightOn = id => grid.lit(id);
    world.on('change', () => { this.dirty = true; });
    world.on('power', () => { this.dirty = true; if (this.overlay) this.view.dirty = true; });
  }
  _inst(material, cap, colors, geo = this.unit) {
    const m = new this.T.InstancedMesh(geo, material, cap);
    m.instanceMatrix.setUsage(this.T.DynamicDrawUsage); if (colors) m.setColorAt(0, new this.T.Color('#fff'));
    m.frustumCulled = false; m.count = 0; m.castShadow = false; m.receiveShadow = false;
    m.raycast = () => {}; this.scene.add(m); return m;
  }
  _grow(key, need) {
    const m = this[key]; if (m.instanceMatrix.count >= need) return m;
    const cap = 2 ** Math.ceil(Math.log2(need + 1)), hasCol = !!m.instanceColor;
    this.scene.remove(m); m.dispose();
    const n = this._inst(m.material, cap, hasCol, m.geometry); n.renderOrder = m.renderOrder; n.visible = m.visible;
    return (this[key] = n);
  }

  // ---------- power view ----------
  setOverlay(on) {
    this.overlay = on; this.marks.visible = on; this.dirty = true;
    this.view.setOverlay(on ? k => this._nodeColor(k) : null);
  }
  _netColor(net) { if (!net) return COL.idle; return net.supply <= 0 && net.demand <= 0 && net.charge <= 1 ? COL.idle : COL[net.status]; }
  _nodeColor(k) { const c = this.world.node(k); return c?.e ? this._netColor(this.grid.netAtNode(k)) : COL.dim; }

  // ---------- wires ----------
  /** Wire pad position: on the face the wire lies on. */
  pad(c, w) {
    const [x, y, z] = c, [nx, ny, nz] = w.n, h = w.h;
    if (h === 'ground') return [(x + 0.5) * CELL, this.world.terrain.heightAt((x + 0.5) * CELL, (z + 0.5) * CELL) + 0.025, (z + 0.5) * CELL];
    const off = CELL / 2 - (typeof h === 'number' && h < 0 ? this.world.thin / 2 : 0) - 0.018;
    return [(x + 0.5 - nx * off / CELL) * CELL, (y + 0.5 - ny * off / CELL) * CELL, (z + 0.5 - nz * off / CELL) * CELL];
  }
  _bar(im, a, b, t, color) {
    const { m4, q, v, s, dir } = this;
    dir.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const L = dir.length();
    if (L < 1e-4) { q.identity(); s.set(t * 1.6, t * 1.6, t * 1.6); }
    else { q.setFromUnitVectors(this.X, dir.multiplyScalar(1 / L)); s.set(L + t, t, t); }
    m4.compose(v.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), q, s);
    im.setMatrixAt(im.count, m4); if (im.instanceColor && color) im.setColorAt(im.count, this.c.setStyle(color)); im.count++;
  }
  /** Bars between neighbouring wire cells + a pad on each; list = [{ c, n, h }], lookup = K → entry. */
  _drawWires(key, list, lookup, colorOf, t = 0.028) {
    let im = this._grow(key, list.length * 4 + 4); im.count = 0;
    const pads = new Map();
    for (const w of list) pads.set(K(...w.c), this.pad(w.c, w));
    for (const w of list) {
      const k = K(...w.c), p = pads.get(k), col = colorOf?.(k);
      this._bar(im, p, p, t, col);
      for (const [dx, dy, dz] of [[1, 0, 0], [0, 1, 0], [0, 0, 1]]) {
        const nk = K(w.c[0] + dx, w.c[1] + dy, w.c[2] + dz), q = pads.get(nk) || (lookup !== pads && lookup.has(nk) ? this.pad([w.c[0] + dx, w.c[1] + dy, w.c[2] + dz], lookup.get(nk)) : null);
        if (q) this._bar(im, p, q, t, col);
      }
    }
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }
  rebuild() {
    const w = this.world, g = this.grid, list = [];
    for (const [k, v] of w.wires) list.push({ c: unK(k), n: v.n, h: v.h });
    const hidden = k => { const p = this.pad(unK(k), w.wires.get(k)); return this.view.hiddenAt(p[0], p[1], p[2]); };
    this._drawWires('mesh', list.filter(e => !hidden(K(...e.c))), new Map(), k => (this.overlay ? this._netColor(g.netAtWire(k)) : COL.copper), this.overlay ? 0.04 : 0.028);
    // overlay: a gem over every device, coloured by its own state
    const mk = this._grow('marks', w.decor.size + 1); mk.count = 0;
    if (this.overlay) {
      const { m4, q, v, s } = this;
      for (const d of w.decor.values()) {
        const def = w.decorDefs[d.type]; if (!def.elec) continue;
        const st = g.state.get(d.id), net = st && g.nets[st.net];
        const col = def.elec.type === 'breaker' && d.trip ? COL.dead : st && !st.conducts ? COL.off : st && !st.on ? COL.off : this._netColor(net);
        const up = def.rule === 'floor' ? def.h + 0.25 : def.rule === 'ceiling' ? -def.h - 0.15 : 0.25;
        const out = def.rule === 'wall' ? 0.15 : 0;
        m4.compose(v.set(d.pos.x + Math.sin(d.yaw) * out, d.pos.y + up, d.pos.z + Math.cos(d.yaw) * out), q.identity(), s.setScalar(1));
        mk.setMatrixAt(mk.count, m4); mk.setColorAt(mk.count++, this.c.setStyle(col));
      }
    }
    mk.instanceMatrix.needsUpdate = true; if (mk.instanceColor) mk.instanceColor.needsUpdate = true;
    this.dirty = false;
  }
  /** Preview while dragging: list = [{ c, n, h }], valid colours it. */
  ghostWires(list, valid = true) {
    if (!list?.length) { this.ghost.count = 0; return; }
    this.ghost.material.color.setStyle(valid ? '#7cf0d0' : '#ff3b30');
    const lookup = new Map(); for (const [k, v] of this.world.wires) lookup.set(k, v);
    this._drawWires('ghost', list.map(e => ({ ...e, h: e.h ?? 'block' })), lookup, null, 0.04);
  }
  /** Pawn blueprint: queued wire cells as holograms (plan = PawnBuilder.plan()). */
  setPlan(plan) {
    const list = [...(plan?.wires || []), ...(plan?.active?.type === 'wire' ? [plan.active.wire] : [])];
    if (!list.length) { this.plan.count = 0; return; }
    this._drawWires('plan', list, new Map(), null, 0.035);
  }

  // ---------- devices ----------
  _parts(g) {
    if (g.userData.parts) return g.userData.parts;
    const p = { glow: [], led: [], lever: [], button: [], panel: [], spin: [], gauge: [] };
    g.traverse(o => { if (o.userData.part) p[o.userData.part].push(o); if (o.material?.userData?.elecGlow) p.glow.push(o.material); });
    return (g.userData.parts = p);
  }
  update(dt) {
    const cut = this.view.cut, ck = cut.mode + cut.x.toFixed(1) + cut.z.toFixed(1) + cut.yaw.toFixed(2);
    if (ck !== this._cutKey) { this._cutKey = ck; this.dirty = true; }
    if (this.dirty) this.rebuild();
    const w = this.world, g = this.grid, gm = this.view.glowMul ?? 1, k = Math.min(1, dt * 6);
    for (const [id, grp] of this.view.decorGroups) {
      const d = w.decor.get(id), def = d && w.decorDefs[d.type], e = def?.elec; if (!e) continue;
      const P = this._parts(grp), st = g.state.get(id), lvl = st?.level ?? 0, on = st?.on ?? true;
      const glowOn = on && lvl > 0.05 && (e.type === 'load');
      for (const m of P.glow) m.emissiveIntensity = glowOn ? 1.4 * gm * Math.min(1, lvl) * (e.tag ? 0.9 : 1) : 0;
      for (const o of P.lever) o.rotation.x = (e.type === 'breaker' ? !d.trip : d.on !== false) ? LEVER.closed : LEVER.open;
      for (const o of P.button) o.position.z = st?.conducts ? 0.018 : 0.03;
      for (const o of P.spin) if (e.type === 'source' && d.on !== false) o.rotation.x += dt * 22;
      for (const o of P.panel) {   // roll-up shutter: the panel shrinks up into its header
        const want = d.open ? 0.06 : 1; o.scale.y += (want - o.scale.y) * k; o.position.y = (1 - o.scale.y) * o.userData.h;
      }
      for (const o of P.gauge) { const f = Math.max(0.02, (d.charge ?? e.capacity / 2) / e.capacity); o.scale.y = f; o.position.y = 0.12 + 0.3 * f; }
      for (const o of P.led) {
        let c = LED.off;
        if (e.type === 'source') c = d.on === false ? LED.off : LED.ok;
        else if (e.type === 'breaker') c = d.trip ? LED.bad : lvl > 0 ? LED.ok : LED.warn;
        else if (e.type === 'battery') c = (d.charge ?? e.capacity / 2) / e.capacity > 0.2 ? LED.ok : LED.warn;
        else if (e.type === 'mains') c = g.mains ? LED.ok : LED.bad;
        else if (!on) c = LED.off;
        else c = lvl >= 0.999 ? LED.ok : lvl > 0 ? LED.warn : LED.bad;
        if (o.material.userData.c !== c) { o.material.userData.c = c; o.material.color.setStyle(c); o.material.emissive.setStyle(c); o.material.emissiveIntensity = c === LED.off ? 0 : 1.2; }
      }
    }
  }
}
