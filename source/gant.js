/* ============================================================
   L'ADVERSAIRE : le gant blanc du garçon de café, qui prend et
   lance les palets. À deux, ton ami a une tête et deux gants, à
   côté de toi : on joue tous du même bout de la table.
   Repère du gant : le pincement est à l'origine, le bras vient de +z.
   ============================================================ */
function sculpterGant(scene, nom) {
  const D = [ // doigts : base, phalanges, bout
    [[-0.020, 0.052, 0.046], [-0.014, 0.047, 0.010], [-0.009, 0.026, -0.010], [-0.0075, 0.004, -0.006]],
    [[-0.001, 0.056, 0.044], [0.001, 0.052, 0.004], [0.002, 0.029, -0.016], [0.0015, 0.006, -0.011]],
    [[0.017, 0.053, 0.046], [0.018, 0.049, 0.010], [0.018, 0.026, -0.006], [0.0175, 0.011, 0.004]],
    [[0.033, 0.047, 0.052], [0.034, 0.041, 0.022], [0.033, 0.022, 0.010], [0.031, 0.013, 0.019]]], R = [0.0098, 0.0092, 0.0084, 0.0078];
  const f = (x, y, z) => {
    let d = oeuf(x, y, z, [0.006, 0.050, 0.075], [0.036, 0.0185, 0.043]); d = sUnion(d, capsule(x, y, z, [0.005, 0.047, 0.105], [0.005, 0.047, 0.150], 0.024, 0.026), 0.022);
    D.forEach((p, i) => { let e = 1; for (let k = 0; k < 3; k++) e = sUnion(e, capsule(x, y, z, p[k], p[k + 1], R[k], R[k + 1]), 0.003); d = sUnion(d, e, 0.0055); });
    let t = capsule(x, y, z, [-0.022, 0.044, 0.088], [-0.027, 0.030, 0.050], 0.0135, 0.0112); t = sUnion(t, capsule(x, y, z, [-0.027, 0.030, 0.050], [-0.016, 0.012, 0.022], 0.0108, 0.0098), 0.004); t = sUnion(t, capsule(x, y, z, [-0.016, 0.012, 0.022], [-0.006, 0.003, 0.0105], 0.0098, 0.0084), 0.004); d = sUnion(d, t, 0.010);
    for (const c of [-0.010, 0.006, 0.022]) d += 0.0011 * Math.exp(-(((x - c) / 0.0018) ** 2)) * lisse(0.060, 0.066, y) * lisse(0.052, 0.064, z) * lisse(0.108, 0.094, z); // nervures
    return Math.max(d, z - 0.146);
  };
  return sculpter(scene, nom, f, [-0.049, -0.012, -0.034], [0.054, 0.084, 0.150], 0.0036, { creux: 0.007 });
}
class Gants {
  constructor(scene, table) {
    const B = BABYLON; this.table = table; const blanc = table.pbr('coton', '#f3f1ec', 0, 0.85), drap = table.pbr('drap', '#17191d', 0, 0.9), dr2 = this.manche = table.pbr('manche', '#1f57b8', 0, 0.85), lin1 = table.pbr('lin', '#ffffff', 0, 0.7);
    const g = sculpterGant(scene, 'gant'); g.material = blanc;
    this.mains = [0, 1, 2].map(i => { // 0 : adversaire solo (droite), 1 et 2 : gauche et droite de l'ami
      const n = new B.TransformNode('main' + i, scene), m = i ? g.clone('gant' + i) : g; n.parent = table.top; n.rotationQuaternion = new B.Quaternion(); const s = new B.TransformNode('s', scene); s.parent = n; m.parent = s; m.isPickable = false; table.sg.addShadowCaster(m);
      const man = tourner(scene, 'manche', [[[0, 0], [30, 0]], [[30, 0], [31.5, 2], [32, 16], [31.6, 18]], [[31.6, 18], [37, 18.4]], [[37, 18.4], [39, 21], [41, 60], [44, 120], [46, 170]]], { tour: 26, patine: 0 }), cut = B.MeshBuilder.CreateCylinder('poignet', { height: 0.019, diameter: 0.0645, tessellation: 26 }, scene);
      for (const [q, mt, z] of [[man, i ? dr2 : drap, 0.137], [cut, lin1, 0.1455]]) { q.material = mt; q.parent = s; q.rotation.x = Math.PI / 2; q.position.set(0.005, 0.047, z); q.scaling.z = 0.86; q.isPickable = false; }
      { const btn = B.MeshBuilder.CreateSphere('bouton', { diameter: 0.008, segments: 8 }, scene); btn.material = table.mats.mPorc; btn.parent = s; btn.position.set(0.045, 0.047, 0.185); btn.isPickable = false; }
      if (i === 1) s.scaling.x = -1; n.setEnabled(false); return n;
    });
    this.v = new B.Vector3(); this.q = new B.Quaternion(); this.P = null; this.scene = scene;
  }
  // un geste : liste d'étapes { d, f(k), fait } ; f donne la position du pincement dans le repère de la planche
  geste(P) { const n = this.mains[0]; this.P = P; this.i = 0; this.t = 0; if (!n.isEnabled()) { n.position.set(0.30, 0.22, 0.55); n.setEnabled(true); } this.de = n.position.clone(); }
  vers(x, y, z, arc = 0) { let a = null; return k => { a = a || this.de.clone(); const u = k * k * (3 - 2 * k); return [a.x + (x - a.x) * u, a.y + (y - a.y) * u + Math.sin(u * Math.PI) * arc, a.z + (z - a.z) * u]; }; }
  arreter() { this.P = null; this.mains[0].setEnabled(false); }
  get occupe() { return !!this.P; }
  tourne(n, x, z, cote = 0.28) { BABYLON.Quaternion.RotationYawPitchRollToRef(Math.atan2(cote - x * 0.6, 0.95 - z) * 0.8, 0.30, 0, this.q); n.rotationQuaternion.copyFrom(this.q); }
  update(dt) {
    if (!this.P) return; const n = this.mains[0], e = this.P[this.i]; this.t += dt; const k = clamp(this.t / e.d, 0, 1), p = e.f(k); n.position.set(p[0], p[1], p[2]); this.tourne(n, p[0], p[2]); e.suit && e.suit(n.position, k);
    if (k >= 1) { const f = e.fait; this.de.copyFrom(n.position); this.t = 0; this.i++; if (this.i >= this.P.length) { this.P = null; n.setEnabled(false); } f && f(); }
  }
}
/* L'ami : tête et buste, dans le même esprit que le babyfoot. */
class Ami {
  constructor(scene, table, gants) {
    const B = BABYLON, MB = B.MeshBuilder; this.g = gants; this.root = new B.TransformNode('ami', scene); this.root.parent = table.top;
    const peau = table.pbr('avatar', '#dfe4e6', 0, 0.45), noir = table.pbr('visiere', '#15191d', 0, 0.12), col = this.col = table.pbr('gilet', '#133a2b', 0, 0.7); this.head = new B.TransformNode('tete', scene); this.head.parent = this.root; this.head.rotationQuaternion = new B.Quaternion();
    const add = (m, mt, par, x, y, z) => { m.material = mt; m.parent = par; m.position.set(x, y, z); m.isPickable = false; return m; };
    add(MB.CreateSphere('crane', { diameterX: 0.165, diameterY: 0.225, diameterZ: 0.20, segments: 20 }, scene), peau, this.head, 0, -0.015, 0.07); add(MB.CreateSphere('beret', { diameterX: 0.205, diameterY: 0.12, diameterZ: 0.235, segments: 20 }, scene), noir, this.head, 0.008, 0.082, 0.078).rotation.z = -0.14; add(MB.CreateCylinder('queue', { height: 0.022, diameter: 0.007 }, scene), noir, this.head, 0.016, 0.148, 0.078);
    const v = add(MB.CreateCapsule('visiere', { radius: 0.038, height: 0.158, tessellation: 16, capSubdivisions: 6 }, scene), noir, this.head, 0, 0, -0.018); v.rotation.z = Math.PI / 2; v.scaling.z = 0.8; add(MB.CreateCylinder('cou', { height: 0.10, diameterTop: 0.085, diameterBottom: 0.092, tessellation: 18 }, scene), peau, this.head, 0, -0.14, 0.085);
    const prof = [[0, 0.02], [0.052, 0.015], [0.075, -0.012], [0.15, -0.045], [0.205, -0.09], [0.212, -0.14], [0.19, -0.24], [0.165, -0.34], [0.10, -0.40], [0, -0.42]].map(q => new B.Vector3(q[0], q[1], 0)); this.body = add(MB.CreateLathe('buste', { shape: B.Curve3.CreateCatmullRomSpline(prof, 4).getPoints(), tessellation: 28, sideOrientation: B.Mesh.DOUBLESIDE }, scene), col, this.root, 0, 0, 0); this.body.scaling.z = 0.58;
    this.repos = new B.Vector3(0.62, 0.80, 0.42); this.rq = B.Quaternion.RotationYawPitchRoll(0.12, -0.35, 0); this.ec = 0.7; this.head.position.copyFrom(this.repos); this.head.rotationQuaternion.copyFrom(this.rq); this.v = new B.Vector3(); this.q = new B.Quaternion(); this.root.setEnabled(false);
  }
  // p : { h: pose de la tête, m: [pose, pose] } reçus de l'ami, dans le repère de la table. Vous êtes au même bout :
  // quand ce n'est pas à lui de lancer, il est montré un pas de côté ; trop près de toi, il s'efface.
  update(on, p, dt, buste, joue, moi) {
    const G = this.g.mains; this.root.setEnabled(on && buste); if (!on) { G[1].setEnabled(false); G[2].setEnabled(false); return; } const B = BABYLON, k = 1 - Math.exp(-dt * 22), cible = joue ? 0 : p && p.h && p.h[0] < -0.25 ? -0.7 : 0.7; this.ec += (cible - this.ec) * (1 - Math.exp(-dt * 3));
    const pose = (o, n) => { this.v.set(num(o[0], -4, 4) + this.ec, num(o[1], -2, 3), num(o[2], -9, 4)); B.Vector3.LerpToRef(n.position, this.v, k, n.position); this.q.set(o[3], o[4], o[5], o[6]); if (this.q.lengthSquared() > 0.5) B.Quaternion.SlerpToRef(n.rotationQuaternion, this.q.normalize(), k, n.rotationQuaternion); };
    if (p && p.h) pose(p.h, this.head); else { B.Vector3.LerpToRef(this.head.position, this.repos, k, this.head.position); B.Quaternion.SlerpToRef(this.head.rotationQuaternion, this.rq, k, this.head.rotationQuaternion); }
    const h = this.head.position; if (moi && buste) this.root.setEnabled(Math.hypot(h.x - moi.x, h.z - moi.z) > 0.42); this.body.position.set(h.x, h.y - 0.185, h.z + 0.08);
    for (const i of [0, 1]) { const o = p && p.m[i], n = G[i + 1], v = !!o; if (v && !n.isEnabled()) { n.position.set(o[0] + this.ec, o[1], o[2]); } n.setEnabled(v); if (v) { if (o.length > 3) pose(o, n); else { this.v.set(o[0], o[1], o[2]); B.Vector3.LerpToRef(n.position, this.v, k, n.position); this.g.tourne(n, n.position.x, n.position.z); } } }
  }
}
const num = (v, a, b) => Number.isFinite(v) ? clamp(v, a, b) : 0;
