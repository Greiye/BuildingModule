// Renders a PawnBuilder with any humanoid GLB (Mixamo bone names) and procedural animation:
// walk cycle, hammering while building, a hammer in the right hand and a rune beam to the work.
// Needs THREE.GLTFLoader (three/examples/js/loaders/GLTFLoader.js) for the model; falls back to a
// simple low-poly figure if the model can't load.

const AX = { x: [1, 0, 0], z: [0, 0, 1] };

export class ThreePawn {
  constructor({ THREE, scene, url, gltf, height = 1.8 }) {
    this.T = THREE; this.scene = scene; this.height = height;
    this.group = new THREE.Group(); this.group.visible = false; scene.add(this.group);
    this.bones = {}; this.rest = new Map(); this.loaded = false;
    this.tq = new THREE.Quaternion(); this.tq2 = new THREE.Quaternion(); this.ta = new THREE.Vector3(); this.tv = new THREE.Vector3();
    const beamG = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 1, 0)]);
    this.beam = new THREE.Line(beamG, new THREE.LineBasicMaterial({ color: '#7ff3e2', transparent: true, opacity: 0.8 }));
    this.beam.visible = false; this.beam.frustumCulled = false; scene.add(this.beam);
    this.spark = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: '#b9fff6' }));
    this.spark.visible = false; scene.add(this.spark);
    // gltf: an already-parsed glTF JSON object (works from file://); url: fetch it (needs http)
    if (gltf && THREE.GLTFLoader) new THREE.GLTFLoader().parse(JSON.stringify(gltf), '', g => this._setModel(g.scene), () => this._fallback());
    else if (url && THREE.GLTFLoader) new THREE.GLTFLoader().load(url, g => this._setModel(g.scene), undefined, () => this._fallback());
    else this._fallback();
  }
  _setModel(model) {
    const T = this.T, box = new T.Box3().setFromObject(model), h = box.getSize(new T.Vector3()).y;
    this.scale = this.height / h; model.scale.setScalar(this.scale); model.position.y = -box.min.y * this.scale;
    model.traverse(o => {
      if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; }
      if (o.isBone) { const n = o.name.replace(/^mixamorig:?/, ''); this.bones[n] = o; this.rest.set(o, o.quaternion.clone()); }
    });
    this.model = model; this.group.add(model);
    const hand = this.bones.RightHand;
    if (hand) {   // hammer in the right hand (undo the model scale so it is life-size)
      const hm = new T.Group(), wood = new T.MeshStandardMaterial({ color: '#6b4a2e' }), iron = new T.MeshStandardMaterial({ color: '#4a4f57', metalness: 0.4, roughness: 0.5 });
      const shaft = new T.Mesh(new T.BoxGeometry(0.035, 0.42, 0.035), wood); shaft.position.y = 0.12; hm.add(shaft);
      const head = new T.Mesh(new T.BoxGeometry(0.16, 0.07, 0.07), iron); head.position.y = 0.32; hm.add(head);
      hm.scale.setScalar(1 / this.scale); hm.rotation.z = -Math.PI / 2; hand.add(hm); this.hammer = hm;
    }
    this.loaded = true;
  }
  _fallback() {
    const T = this.T, m = new T.MeshStandardMaterial({ color: '#c8a774' }), d = new T.MeshStandardMaterial({ color: '#2b2b2e' });
    const body = new T.Mesh(new T.CylinderGeometry(0.22, 0.2, 0.8, 10), m); body.position.y = 1.05; this.group.add(body);
    const head = new T.Mesh(new T.SphereGeometry(0.15, 12, 10), d); head.position.y = 1.62; this.group.add(head);
    for (const x of [-0.11, 0.11]) { const l = new T.Mesh(new T.BoxGeometry(0.12, 0.65, 0.14), m); l.position.set(x, 0.33, 0); this.group.add(l); }
    this.loaded = true;
  }
  /** Rotate a bone about a model-space axis through its joint, on top of its rest pose. */
  _turn(name, axis, angle, extra) {
    const b = this.bones[name]; if (!b) return;
    const T = this.T, P = this.tq, Q = this.tq2;
    b.parent.updateWorldMatrix(true, false);
    b.parent.getWorldQuaternion(P);
    this.group.getWorldQuaternion(Q); P.premultiply(Q.invert());          // parent rotation in model space
    const D = new T.Quaternion().setFromAxisAngle(this.ta.set(...axis), angle);
    if (extra) D.multiply(new T.Quaternion().setFromAxisAngle(this.ta.set(...extra[0]), extra[1]));
    const Pi = P.clone().invert();
    b.quaternion.copy(Pi.multiply(D).multiply(P).multiply(this.rest.get(b)));
  }
  _pose(state, ph) {
    if (!this.bones.Hips) return;
    for (const [b, q] of this.rest) b.quaternion.copy(q);
    const s = Math.sin(ph), walk = state === 'walk', build = state === 'build';
    // arms down from the T-pose
    this._turn('LeftArm', AX.z, -1.25 + (walk ? 0 : 0.05));
    this._turn('RightArm', AX.z, 1.25);
    if (walk) {
      this._turn('LeftUpLeg', AX.x, -0.55 * s); this._turn('RightUpLeg', AX.x, 0.55 * s);
      this._turn('LeftLeg', AX.x, 0.7 * Math.max(0, s)); this._turn('RightLeg', AX.x, 0.7 * Math.max(0, -s));
      this._turn('LeftArm', AX.z, -1.25, [AX.x, 0.45 * s]); this._turn('RightArm', AX.z, 1.25, [AX.x, -0.45 * s]);
      this._turn('Spine', AX.x, 0.06);
    } else if (build) {
      const hit = Math.pow(Math.max(0, Math.sin(ph)), 0.6);
      this._turn('Spine', AX.x, 0.18);
      this._turn('RightArm', AX.z, 0.55, [AX.x, -1.2 + 0.95 * hit]);
      this._turn('RightForeArm', AX.x, -0.9 + 0.6 * hit);
      this._turn('LeftArm', AX.z, -0.9, [AX.x, -0.6]);
      this._turn('LeftUpLeg', AX.x, -0.25); this._turn('LeftLeg', AX.x, 0.35);
    } else {
      this._turn('Spine', AX.x, Math.sin(performance.now() / 900) * 0.02);
    }
  }
  /** pawn = PawnBuilder; target = world point being worked on (or null). */
  update(pawn, target, visible = true) {
    this.group.visible = visible && this.loaded;
    if (!this.group.visible) { this.beam.visible = this.spark.visible = false; return; }
    this.group.position.set(pawn.pos.x, pawn.pos.y, pawn.pos.z);
    let dy = pawn.yaw - this.group.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    this.group.rotation.y += dy * 0.25;
    this._pose(pawn.state, pawn.phase);
    const building = pawn.state === 'build' && target;
    this.beam.visible = this.spark.visible = !!building;
    if (building) {
      const hand = this.bones.RightHand, hp = this.tv;
      if (hand) hand.getWorldPosition(hp); else hp.set(pawn.pos.x, pawn.pos.y + 1.2, pawn.pos.z);
      const a = this.beam.geometry.attributes.position; a.setXYZ(0, hp.x, hp.y, hp.z); a.setXYZ(1, target.x, target.y, target.z); a.needsUpdate = true;
      this.beam.material.opacity = 0.45 + 0.4 * Math.abs(Math.sin(pawn.phase * 1.7));
      this.spark.position.set(target.x, target.y, target.z); this.spark.scale.setScalar(0.6 + 0.6 * Math.abs(Math.sin(pawn.phase * 2.3)));
    }
  }
}
