// PowerGrid — electrical networks for a BuildWorld. No engine or DOM dependencies.
//
// Conductors: surface wires (world.wires), wired blocks / edge walls (node.e) and devices (decor with an
// `elec` block, see catalog.js). Two things touch when:
//   wire ↔ wire          6-neighbour cells
//   wire ↔ wired node    the wire's host, a wired block next to it, or a wired edge wall bounding its cell
//   wired ↔ wired        support-graph neighbours (world.neighbors)
//   wire ↔ device        the wire's cell is one of the device's cells (occ) or next to one
//   wired node ↔ device  the device hangs on / stands on that node (decor host)
// Switches that are off, buttons that are not held and tripped breakers do not conduct.
//
// Each connected network balances supply (generators, solar × sun, mains) against demand (loads).
// Surplus charges batteries; a deficit drains them; what is still missing browns the network out
// (level < 1, lights dim, doors need level ≥ 0.5). A breaker trips when the loads on its side with no
// source of their own draw more than its rating. Solving runs only on change (O(parts)); batteries,
// solar and buttons re-solve on a slow tick.
import { CELL, K, unK, EK } from './BuildWorld.js';

const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const DOOR_MIN = 0.5;

export class PowerGrid {
  /** o.sun 0..1 (daylight for solar), o.mains (is the game's mains up), o.tick (s between slow re-solves). */
  constructor(world, o = {}) {
    this.world = world; world.power = this;
    this.sun = o.sun ?? 1; this.mains = o.mains ?? true; this.tickEvery = o.tick ?? 0.5;
    this.time = 0; this._acc = 0;
    this.state = new Map();    // decor id → { net, level, on, conducts }
    this.nets = [];            // { id, supply, demand, level, status, devices, batteries, charge, capacity }
    this.elemNet = new Map();  // 'w'+K (wire) / 'g'+key (wired node) → net id
    this._sig = '';
    this.off = world.on('change', () => this.solve());
    this.solve();
  }
  dispose() { this.off?.(); if (this.world.power === this) this.world.power = null; }

  // ---------- queries ----------
  def(id) { const d = this.world.decor.get(id); return d ? this.world.decorDefs[d.type]?.elec : null; }
  level(id) { return this.state.get(id)?.level ?? 0; }
  /** Is this light on (powered, switched on)? */
  lit(id) { const s = this.state.get(id); return !!s && s.on && s.level > 0.05; }
  netOf(id) { const s = this.state.get(id); return s ? this.nets[s.net] : null; }
  netAtWire(k) { const n = this.elemNet.get('w' + k); return n == null ? null : this.nets[n]; }
  netAtNode(k) { const n = this.elemNet.get('g' + k); return n == null ? null : this.nets[n]; }
  /** Short state word for UIs: on / off / dim / dead / tripped / charging … */
  describe(id) {
    const d = this.world.decor.get(id), e = this.def(id), s = this.state.get(id); if (!d || !e || !s) return '';
    if (e.type === 'breaker') return d.trip ? 'tripped' : 'closed';
    if (e.type === 'switch') return d.on === false ? 'off' : 'on';
    if (e.type === 'button') return s.conducts ? 'held' : 'released';
    if (e.type === 'junction') return s.level > 0 ? 'live' : 'dead';
    if (e.type === 'battery') { const n = this.nets[s.net], f = n?.flows?.get(id) ?? 0; return `${Math.round(100 * (d.charge ?? e.capacity / 2) / e.capacity)}%${f > 1 ? ' · charging' : f < -1 ? ' · discharging' : ''}`; }
    if (e.type === 'source') return d.on === false ? 'off' : 'running';
    if (e.type === 'solar') return `${Math.round(e.watts * this.sun)} W`;
    if (e.type === 'mains') return this.mains ? 'live' : 'down';
    if (!s.on) return 'off';
    if (e.door) return d.open ? 'open' : 'closed';
    return s.level >= 0.999 ? 'on' : s.level > 0 ? 'dim' : 'no power';
  }

  // ---------- actions ----------
  /** The Use action: flip a switch / generator / light, press a button, reset or open a breaker. */
  toggle(id) {
    const d = this.world.decor.get(id), e = this.def(id); if (!d || !e) return null;
    if (e.type === 'button') d.until = this.time + (e.hold ?? 6);
    else if (e.type === 'breaker') d.trip = !d.trip;
    else if (e.toggle) d.on = d.on === false;
    else return null;
    this.solve();
    return this.describe(id);
  }
  setSun(v) { v = Math.max(0, Math.min(1, v)); if (Math.abs(v - this.sun) < 0.02) return; this.sun = v; if (this._hasSolar) this.solve(); }
  setMains(on) { if (this.mains === !!on) return; this.mains = !!on; this.solve(); }
  /** Advance time: batteries charge / drain, buttons release, solar follows the sun. */
  tick(dt) {
    this.time += dt;
    for (const n of this.nets) for (const [id, f] of n.flows) {
      const d = this.world.decor.get(id), e = this.def(id); if (!d || !e) continue;
      d.charge = Math.max(0, Math.min(e.capacity, (d.charge ?? e.capacity / 2) + f * dt));
    }
    this._acc += dt;
    if (this._acc >= this.tickEvery && (this._timed || this._hasSolar)) { this._acc = 0; this.solve(); }
  }

  // ---------- solve ----------
  solve({ dry = false, open = null, close = null } = {}) {
    const w = this.world, defs = w.decorDefs, dev = new Map();
    for (const d of w.decor.values()) { const e = defs[d.type]?.elec; if (e) dev.set(d.id, { d, e }); }
    const tripped = new Set(); for (const [id, { d }] of dev) if (d.trip && !close?.has(id)) tripped.add(id);
    const conducts = id => {
      if (open?.has(id)) return false;
      if (close?.has(id)) return true;
      const { d, e } = dev.get(id);
      return e.type === 'switch' ? d.on !== false : e.type === 'button' ? (d.until ?? -1) > this.time : e.type === 'breaker' ? !tripped.has(id) : true;
    };
    // ---- elements + contacts
    const idx = new Map(), names = [];
    const id = s => { let i = idx.get(s); if (i === undefined) { i = names.length; idx.set(s, i); names.push(s); } return i; };
    const edges = [];
    const link = (a, b) => edges.push(id(a), id(b));
    const devAt = k => { const o = w.occ.get(k); return o != null && dev.has(o) ? o : null; };
    for (const [, { d }] of dev) id('d' + d.id);
    for (const [k] of w.wires) {
      const [x, y, z] = unK(k), a = 'w' + k; id(a);
      const o = devAt(k); if (o != null) link(a, 'd' + o);
      const h = w.wires.get(k).h; if (typeof h !== 'string' && w.node(h)?.e) link(a, 'g' + h);
      for (const [dx, dy, dz] of DIRS) {
        const nk = K(x + dx, y + dy, z + dz);
        if (nk > k && w.wires.has(nk)) link(a, 'w' + nk);
        if (w.cells.get(nk)?.e) link(a, 'g' + nk);
        const no = devAt(nk); if (no != null) link(a, 'd' + no);
      }
      for (const ek of [EK(x, y, z, 0), EK(x, y, z + 1, 0), EK(x, y, z, 1), EK(x + 1, y, z, 1)]) if (w.walls.get(ek)?.e) link(a, 'g' + ek);
    }
    const wired = [];
    for (const [k, c] of w.cells) if (c.e) wired.push(k);
    for (const [k, c] of w.walls) if (c.e) wired.push(k);
    for (const k of wired) { id('g' + k); for (const [nk] of w.neighbors(k)) if (typeof nk === 'number' && nk !== k && w.node(nk)?.e) link('g' + k, 'g' + nk); }
    for (const [, { d }] of dev) for (const h of d.host?.cells || []) if (typeof h === 'number' && w.node(h)?.e) link('d' + d.id, 'g' + h);
    // ---- segments: union everything except breakers and non-conducting devices
    const N = names.length, devOf = i => (names[i][0] === 'd' ? +names[i].slice(1) : null);
    const isBreaker = i => { const o = devOf(i); return o != null && dev.get(o).e.type === 'breaker'; };
    const passes = i => { const o = devOf(i); return o == null || (dev.get(o).e.type !== 'breaker' && conducts(o)); };
    const P = new Int32Array(N); for (let i = 0; i < N; i++) P[i] = i;
    const find = i => { while (P[i] !== i) { P[i] = P[P[i]]; i = P[i]; } return i; };
    const union = (a, b) => { a = find(a); b = find(b); if (a !== b) P[a] = b; };
    const bNbr = new Map();   // breaker element → neighbour elements
    for (let j = 0; j < edges.length; j += 2) {
      const a = edges[j], b = edges[j + 1];
      if (isBreaker(a) || isBreaker(b)) { if (isBreaker(a) && passes(b)) (bNbr.get(a) || bNbr.set(a, new Set()).get(a)).add(b); if (isBreaker(b) && passes(a)) (bNbr.get(b) || bNbr.set(b, new Set()).get(b)).add(a); continue; }
      if (passes(a) && passes(b)) union(a, b);
    }
    // per segment: can it source power, and what does it draw
    const segSrc = new Map(), segDem = new Map();
    const srcCap = ({ d, e }) => e.type === 'source' ? (d.on === false ? 0 : e.watts) : e.type === 'solar' ? e.watts * this.sun : e.type === 'mains' ? (this.mains ? e.watts : 0) : e.type === 'battery' ? ((d.charge ?? e.capacity / 2) > 1 ? e.rate : 0) : 0;
    const draw = ({ d, e }) => e.type === 'load' && d.on !== false ? e.watts : 0;
    for (let i = 0; i < N; i++) {
      const o = devOf(i); if (o == null || !passes(i)) continue;
      const r = find(i), x = dev.get(o);
      segSrc.set(r, (segSrc.get(r) || 0) + srcCap(x)); segDem.set(r, (segDem.get(r) || 0) + draw(x));
    }
    // ---- breakers: trip when the source-less side draws more than the rating; repeat until stable
    const brk = [...bNbr.keys()];
    const closed = b => !tripped.has(devOf(b)) && conducts(devOf(b));
    const sides = b => {   // segment groups reachable from each neighbour of b without crossing b
      const seen = new Map(), groups = [];
      for (const n of bNbr.get(b)) {
        const s0 = find(n); if (seen.has(s0)) continue;
        const g = { segs: [], src: 0, dem: 0 }, q = [s0]; seen.set(s0, g);
        while (q.length) {
          const s = q.pop(); g.segs.push(s); g.src += segSrc.get(s) || 0; g.dem += segDem.get(s) || 0;
          for (const b2 of brk) if (b2 !== b && closed(b2)) {
            const ns = [...bNbr.get(b2)].map(find);
            if (ns.includes(s)) for (const t of ns) if (!seen.has(t)) { seen.set(t, g); q.push(t); }
          }
        }
        groups.push(g);
      }
      return groups;
    };
    const newTrips = [];
    for (let guard = 0; guard <= brk.length; guard++) {
      let changed = false;
      for (const b of brk) {
        if (!closed(b)) continue;
        const gs = sides(b); if (gs.length < 2 || !gs.some(g => g.src > 0)) continue;
        const load = gs.filter(g => g.src <= 0).reduce((t, g) => t + g.dem, 0), o = devOf(b), rating = dev.get(o).e.rating ?? Infinity;
        if (load > rating) { tripped.add(o); newTrips.push({ id: o, load, rating }); changed = true; }
      }
      if (!changed) break;
    }
    // ---- networks: segments joined through closed breakers
    for (const b of brk) if (closed(b)) for (const n of bNbr.get(b)) union(b, n);
    const netIx = new Map(), nets = [];
    const netOfEl = i => { const r = find(i); let n = netIx.get(r); if (n === undefined) { n = nets.length; netIx.set(r, n); nets.push({ id: n, supply: 0, demand: 0, devices: [], batteries: [], wires: 0, nodes: 0 }); } return n; };
    const state = new Map(), elemNet = new Map();
    for (let i = 0; i < N; i++) {
      const s = names[i], n = netOfEl(i), net = nets[n];
      if (s[0] === 'w' || s[0] === 'g') { elemNet.set(s, n); if (s[0] === 'w') net.wires++; else net.nodes++; continue; }
      const o = +s.slice(1), x = dev.get(o), on = x.d.on !== false || x.e.type === 'breaker';
      net.devices.push(o); state.set(o, { net: n, level: 0, on, conducts: x.e.type === 'breaker' ? !tripped.has(o) && conducts(o) : conducts(o) });
      if (!(x.e.type === 'breaker' ? closed(i) : conducts(o))) continue;
      if (x.e.type === 'battery') net.batteries.push(o);
      else net.supply += srcCap(x);
      net.demand += draw(x);
    }
    let timed = false, solar = false;
    for (const net of nets) {
      net.flows = new Map(); net.charge = 0; net.capacity = 0;
      const bats = net.batteries.map(o => dev.get(o));
      for (const { d, e } of bats) { net.charge += d.charge ?? e.capacity / 2; net.capacity += e.capacity; }
      if (net.supply >= net.demand) {
        let surplus = net.supply - net.demand;
        for (const { d, e } of bats) { const c = d.charge ?? e.capacity / 2, f = c < e.capacity ? Math.min(e.rate, surplus) : 0; surplus -= f; net.flows.set(d.id, f); }
        net.level = net.demand > 0 || net.supply > 0 || net.charge > 1 ? 1 : 0;
      } else {
        let deficit = net.demand - net.supply, got = 0;
        for (const { d, e } of bats) { const c = d.charge ?? e.capacity / 2, f = c > 1 ? Math.min(e.rate, deficit) : 0; deficit -= f; got += f; net.flows.set(d.id, -f); }
        net.level = (net.supply + got) / net.demand;
      }
      net.status = net.level >= 0.999 ? 'live' : net.level > 0 ? 'brownout' : 'dead';
      if ([...net.flows.values()].some(f => Math.abs(f) > 0)) timed = true;
      for (const o of net.devices) {
        const st = state.get(o), x = dev.get(o);
        st.level = st.conducts || x.e.type === 'load' || x.e.type === 'battery' ? net.level : 0;
        if (x.e.type === 'solar') solar = true;
        if (x.e.type === 'button' && st.conducts) timed = true;
      }
    }
    if (dry) return { state, nets, tripped: newTrips };
    // ---- write back: trips, door states, then tell listeners if anything visible changed
    for (const t of newTrips) dev.get(t.id).d.trip = true;
    for (const [o, { d, e }] of dev) if (e.door) d.open = state.get(o).level >= DOOR_MIN;
    this.state = state; this.nets = nets; this.elemNet = elemNet; this._timed = timed; this._hasSolar = solar;
    let sig = ''; for (const [o, st] of state) sig += o + ':' + st.net + ':' + Math.round(st.level * 50) + (st.on ? 1 : 0) + (st.conducts ? 1 : 0) + ',';
    sig += '|' + elemNet.size + nets.map(n => n.status).join();
    if (sig !== this._sig || newTrips.length) { this._sig = sig; this.world.emit('power', { grid: this, tripped: newTrips }); }
    return { state, nets, tripped: newTrips };
  }

  // ---------- export ----------
  /**
   * Circuit table for game runtimes (see core/PowerRuntime.js): devices with positions and watts,
   * networks, and for every control (switch / button / breaker) the loads that go dark when it opens.
   * ids: limit to these decor ids (an exported building).
   */
  circuits(ids = null) {
    // every control closed = the circuit as wired; then open one control at a time to see what it cuts
    const w = this.world, keep = ids ? new Set(ids) : null, ctl = new Set();
    for (const d of w.decor.values()) { const t = w.decorDefs[d.type].elec?.type; if (t === 'switch' || t === 'button' || t === 'breaker') ctl.add(d.id); }
    const base = this.solve({ dry: true, close: ctl });
    const devices = [], controls = [], lit = new Set();
    for (const [o, st] of base.state) if (st.level > 0.05) lit.add(o);
    for (const [o, st] of base.state) {
      if (keep && !keep.has(o)) continue;
      const d = w.decor.get(o), def = w.decorDefs[d.type], e = def.elec;
      const on = e.type === 'breaker' ? !d.trip : e.type === 'button' ? false : d.on !== false;
      devices.push({ id: o, type: d.type, kind: e.type, net: st.net, watts: e.watts ?? 0, rating: e.rating, capacity: e.capacity, rate: e.rate, hold: e.hold, light: !!e.light, door: !!e.door, tag: e.tag, on, pos: { ...d.pos }, yaw: d.yaw,
        mount: def.rule, size: def.fp ? [def.fp[0] * CELL, def.h, def.fp[1] * CELL] : [0.3, def.h, 0.2] });   // size: metres, for hit tests
      if (e.type === 'switch' || e.type === 'button' || e.type === 'breaker') {
        const r = this.solve({ dry: true, open: new Set([o]), close: new Set([...ctl].filter(c => c !== o)) }), cuts = [];
        for (const [o2, st2] of r.state) if (lit.has(o2) && st2.level <= 0.05 && w.decorDefs[w.decor.get(o2).type].elec.type === 'load' && (!keep || keep.has(o2))) cuts.push(o2);
        controls.push({ id: o, kind: e.type, cuts });
      }
    }
    // network totals from the exported devices only; batteries count as supply at their rate
    const nets = new Map();
    for (const x of devices) {
      const n = nets.get(x.net) || nets.set(x.net, { id: x.net, supply: 0, demand: 0 }).get(x.net), d = w.decor.get(x.id);
      if (x.kind === 'source' && x.on) n.supply += x.watts;
      else if (x.kind === 'solar') n.supply += x.watts * this.sun;
      else if (x.kind === 'mains' && this.mains) n.supply += x.watts;
      else if (x.kind === 'battery' && (d.charge ?? x.capacity / 2) > 1) n.supply += x.rate;
      else if (x.kind === 'load' && x.on) n.demand += x.watts;
    }
    return { format: 'build-power', version: 1, devices, controls, nets: [...nets.values()] };
  }
}
