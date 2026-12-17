// PowerRuntime — the few-KB side of the electrical system for games that load exported buildings.
// It reads the circuit table that BuildingFile puts in `file.power` (PowerGrid.circuits()) and answers
// "is this light / door / charger powered?" without wires, graphs or solving.
//
//   const power = new PowerRuntime(file.power);
//   power.on(e => updateLights(e));          // { id, powered } for each device whose state changed
//   power.setControl(switchId, false);        // a player flips a switch, a hacker opens a breaker
//   power.press(buttonId);  power.update(dt); // buttons stay closed for `hold` seconds
//   power.destroy(generatorId);               // a drone shot the generator: its network loses that supply
//   power.powered(lampId) → true / false, power.level(lampId) → 0..1
export class PowerRuntime {
  constructor(table = { devices: [], controls: [], nets: [] }) {
    this.devices = new Map(table.devices.map(d => [d.id, { ...d }]));
    this.nets = new Map(table.nets.map(n => [n.id, { ...n }]));
    this.cutBy = new Map();   // load id → control ids that cut it
    for (const c of table.controls) for (const l of c.cuts) (this.cutBy.get(l) || this.cutBy.set(l, []).get(l)).push(c.id);
    this.open = new Set(); this.held = new Map(); this.dead = new Set(); this.fns = [];
    for (const d of this.devices.values()) if ((d.kind === 'switch' || d.kind === 'breaker' || d.kind === 'button') && !d.on) this.open.add(d.id);
    this._last = new Map(); this._emit();
  }
  on(fn) { this.fns.push(fn); return () => { this.fns = this.fns.filter(f => f !== fn); }; }
  /** Supply left on a network after destroyed sources, over its demand. */
  netLevel(net) {
    const n = this.nets.get(net); if (!n) return 0;
    let supply = n.supply; for (const id of this.dead) { const d = this.devices.get(id); if (d?.net === net && d.kind !== 'load') supply -= d.watts || d.rate || 0; }
    if (n.demand <= 0) return supply > 0 ? 1 : 0;
    return Math.max(0, Math.min(1, supply / n.demand));
  }
  level(id) {
    const d = this.devices.get(id); if (!d || this.dead.has(id)) return 0;
    if (d.kind === 'load' && !d.on) return 0;
    if ((this.cutBy.get(id) || []).some(c => this.open.has(c) || this.dead.has(c))) return 0;
    return this.netLevel(d.net);
  }
  powered(id) { const d = this.devices.get(id); return this.level(id) >= (d?.door ? 0.5 : 0.05); }
  setControl(id, closed) { if (closed) this.open.delete(id); else this.open.add(id); this._emit(); }
  setLoad(id, on) { const d = this.devices.get(id); if (d) { d.on = !!on; this._emit(); } }
  press(id) { const d = this.devices.get(id); if (!d) return; this.held.set(id, d.hold ?? 6); this.open.delete(id); this._emit(); }
  destroy(id) { this.dead.add(id); this._emit(); }
  update(dt) {
    let changed = false;
    for (const [id, t] of this.held) { const r = t - dt; if (r <= 0) { this.held.delete(id); this.open.add(id); changed = true; } else this.held.set(id, r); }
    if (changed) this._emit();
  }
  _emit() {
    for (const d of this.devices.values()) {
      const p = this.powered(d.id); if (this._last.get(d.id) === p) continue;
      this._last.set(d.id, p); for (const fn of this.fns) fn({ id: d.id, type: d.type, powered: p, device: d });
    }
  }
}
