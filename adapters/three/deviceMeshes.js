// Procedural meshes for electrical devices (catalog entries with `elec`). Called from
// ThreeBuildAdapter.makeDecor, so ghosts and pawn holograms reuse them. Animated parts are tagged with
// userData.part: 'lever' | 'button' | 'panel' | 'spin' | 'gauge' | 'led'; ThreeElectric drives them.
// Local frame: floor items stand on y = 0 centred on the footprint; wall items sit on the wall face
// with +z pointing into the room; ceiling items hang below y = 0.

export function buildDevice(type, { T, g, def, W, D, M, box, cyl, override }) {
  const steel = '#6b7178', dark = '#2c3036', panel = '#d9d4c7', copper = '#b87333';
  const led = (x, y, z, r = 0.02) => {
    const m = new T.Mesh(new T.SphereGeometry(r, 8, 6), override || new T.MeshStandardMaterial({ color: '#333', emissive: new T.Color('#000'), roughness: 0.4 }));
    m.position.set(x, y, z); m.userData.part = 'led'; g.add(m); return m;
  };
  const tag = (m, part) => { m.userData.part = part; return m; };
  switch (type) {
    case 'generator': {
      box(W - 0.06, 0.08, D - 0.06, 0, 0.04, 0, dark);
      box(W - 0.2, 0.62, D - 0.3, 0, 0.39, 0, '#5d6b3c');
      box(W - 0.24, 0.06, D - 0.34, 0, 0.73, 0, '#4d5a31');
      cyl(0.05, 0.05, 0.42, W / 2 - 0.25, 0.95, -D / 2 + 0.28, dark);
      const hub = new T.Group(); hub.position.set(-W / 2 + 0.09, 0.4, 0); hub.userData.part = 'spin'; hub.userData.axis = 'x'; g.add(hub);
      for (let i = 0; i < 4; i++) { const b = new T.Mesh(new T.BoxGeometry(0.03, 0.34, 0.06), M(steel)); b.rotation.x = i * Math.PI / 4; hub.add(b); }
      box(0.02, 0.4, 0.4, -W / 2 + 0.07, 0.4, 0, dark);
      led(W / 2 - 0.09, 0.6, D / 2 - 0.16);
      break;
    }
    case 'solar': {
      for (const x of [-0.35, 0.35]) { box(0.05, 0.2, 0.05, x, 0.1, 0.3, steel); box(0.05, 0.42, 0.05, x, 0.21, -0.3, steel); }
      const p = new T.Group(); p.position.set(0, 0.32, 0); p.rotation.x = -0.32; g.add(p);
      const add = (w, h, d, x, y, z, col) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), M(col)); m.position.set(x, y, z); m.castShadow = true; p.add(m); };
      add(W - 0.06, 0.04, D - 0.1, 0, 0, 0, '#c8ccd2');
      for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) add((W - 0.16) / 3 - 0.02, 0.045, (D - 0.2) / 4 - 0.02, (i - 1) * (W - 0.16) / 3, 0.002, (j - 1.5) * (D - 0.2) / 4, '#1c2f5c');
      break;
    }
    case 'battery': {
      box(W - 0.08, 0.84, D - 0.12, 0, 0.42, 0, '#2f3a44');
      box(W - 0.06, 0.05, D - 0.1, 0, 0.86, 0, dark);
      for (const x of [-0.1, 0.1]) cyl(0.025, 0.025, 0.06, x, 0.91, 0, x < 0 ? '#c43b3b' : dark);
      box(0.08, 0.62, 0.02, 0, 0.42, D / 2 - 0.055, '#11161b');
      const gauge = box(0.06, 0.6, 0.02, 0, 0.42, D / 2 - 0.045, '#4cd964', '#4cd964'); tag(gauge, 'gauge');
      led(0.13, 0.78, D / 2 - 0.05);
      break;
    }
    case 'mains': {
      box(0.32, 0.4, 0.1, 0, 0, 0.05, '#7d838a');
      box(0.2, 0.12, 0.02, 0, 0.08, 0.11, '#e9e6dc');
      cyl(0.03, 0.03, 0.3, 0, -0.32, 0.04, dark);
      led(0.1, -0.12, 0.105);
      break;
    }
    case 'switch': {
      box(0.09, 0.13, 0.015, 0, 0, 0.008, panel);
      const lv = box(0.022, 0.05, 0.03, 0, 0, 0.025, '#f4f1e8'); tag(lv, 'lever');
      break;
    }
    case 'button': {
      box(0.1, 0.12, 0.02, 0, 0, 0.01, '#e2c541');
      const b = cyl(0.03, 0.03, 0.03, 0, 0, 0.03, '#c43b3b'); b.rotation.x = Math.PI / 2; tag(b, 'button');
      break;
    }
    case 'breaker': {
      box(0.26, 0.36, 0.08, 0, 0, 0.04, '#8a9096');
      box(0.2, 0.22, 0.01, 0, 0.02, 0.085, dark);
      const lv = box(0.04, 0.09, 0.04, 0, 0.02, 0.1, '#1d1f22'); tag(lv, 'lever');
      led(0.08, -0.13, 0.085);
      break;
    }
    case 'junction': {
      box(0.14, 0.14, 0.06, 0, 0, 0.03, '#8a9096');
      box(0.1, 0.02, 0.065, 0, 0.04, 0.03, dark);
      break;
    }
    case 'lamp': {
      cyl(0.008, 0.008, 0.22, 0, -0.11, 0, dark, null, 4);
      const shade = new T.Mesh(new T.ConeGeometry(0.17, 0.14, 14, 1, true), M('#2d3a33')); shade.position.y = -0.27; shade.material.side = T.DoubleSide; g.add(shade);
      const bulb = new T.Mesh(new T.SphereGeometry(0.06, 10, 8), M('#fff6dd', def.glow)); bulb.position.y = -0.34; g.add(bulb);
      break;
    }
    case 'walllamp': {
      box(0.08, 0.12, 0.03, 0, 0, 0.015, '#3a3f45');
      box(0.02, 0.02, 0.12, 0, 0, 0.08, '#3a3f45');
      const bulb = new T.Mesh(new T.SphereGeometry(0.055, 10, 8), M('#fff6dd', def.glow)); bulb.position.set(0, 0.02, 0.16); g.add(bulb);
      const cap = new T.Mesh(new T.CylinderGeometry(0.04, 0.08, 0.06, 12, 1, true), M(copper)); cap.position.set(0, 0.08, 0.16); cap.material.side = T.DoubleSide; g.add(cap);
      break;
    }
    case 'floodlight': {
      box(0.3, 0.05, 0.3, 0, 0.025, 0, dark);
      cyl(0.03, 0.03, 1.05, 0, 0.55, 0, steel);
      box(0.32, 0.2, 0.14, 0, 1.15, 0.04, '#3a3f45');
      box(0.28, 0.16, 0.02, 0, 1.15, 0.115, '#f4f8ff', def.glow);
      break;
    }
    case 'shutter': {
      const H = def.h;
      for (const x of [-1, 1]) box(0.08, H, 0.14, x * (W / 2 - 0.04), H / 2, 0, '#5a6068');
      box(W, 0.18, 0.2, 0, H - 0.09, 0, '#4a5058');
      const p = new T.Group(); p.userData.part = 'panel'; p.userData.h = H - 0.2; g.add(p);
      const slat = M('#8d949b');
      for (let i = 0; i < 9; i++) { const m = new T.Mesh(new T.BoxGeometry(W - 0.16, (H - 0.2) / 9 - 0.015, 0.04), slat); m.position.y = (i + 0.5) * (H - 0.2) / 9; m.castShadow = m.receiveShadow = true; p.add(m); }
      led(W / 2 - 0.04, H - 0.3, 0.08);
      break;
    }
    case 'chargepad': {
      box(W - 0.06, 0.1, D - 0.06, 0, 0.05, 0, '#2b3137');
      const ring = new T.Mesh(new T.TorusGeometry(Math.min(W, D) * 0.33, 0.03, 6, 32), M('#3de0ff', def.glow)); ring.rotation.x = Math.PI / 2; ring.position.y = 0.11; g.add(ring);
      box(0.5, 0.012, 0.08, 0, 0.106, 0, '#e2c541'); box(0.08, 0.012, 0.5, 0, 0.106, 0, '#e2c541');
      led(W / 2 - 0.12, 0.12, D / 2 - 0.12);
      break;
    }
    case 'terminal': {
      box(0.36, 0.08, 0.3, 0, 0.04, 0, dark);
      box(0.18, 0.75, 0.16, 0, 0.45, -0.03, '#3a3f45');
      const head = new T.Group(); head.position.set(0, 0.95, 0); head.rotation.x = -0.45; g.add(head);
      const hb = new T.Mesh(new T.BoxGeometry(0.4, 0.3, 0.06), M('#2c3036')); head.add(hb);
      const sc = new T.Mesh(new T.BoxGeometry(0.34, 0.24, 0.01), M('#0d2630', def.glow)); sc.position.z = 0.032; head.add(sc);
      break;
    }
    default: box(W, def.h || 0.5, D, 0, (def.h || 0.5) / 2, 0, '#888');
  }
}
