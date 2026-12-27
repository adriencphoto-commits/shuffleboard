/* ============================================================
   TES MAINS : sans manette, le casque suit tes articulations et
   deux gants blancs les reproduisent, doigt par doigt.
   Brique commune à reprendre dans les autres jeux Ludaro. Elle a
   besoin de sculpter, capsule, sUnion et maille (decor.js).
   La main au repos est décrite à gauche, en millimètres depuis le
   poignet : x vers le pouce, y vers le dos de la main, -z vers les
   doigts. La droite est son miroir.
   ============================================================ */
class MesMains {
  constructor(scene, coton, manche, laiton) { this.scene = scene; this.mat = { coton, manche, laiton }; this.mains = null; }
  // noms WebXR des articulations qui portent la peau, dans l'ordre des os
  static CHAINES = [
    ['thumb', ['metacarpal', 'phalanx-proximal', 'phalanx-distal', 'tip'], [[28, -15, -33], [51, -26, -57], [73, -33, -82], [88, -40, -102]], [16, 13.2, 11.2, 9.6], [0.80, 0.32, 0.50]],
    ['index-finger', ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'], [[20, -9, -36], [24, -7, -96], [30, -9, -133], [33, -15, -157], [35, -22, -178]], [13, 11.4, 9.6, 8.7, 7.7], [0, 1, 0]],
    ['middle-finger', ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'], [[4, -7, -34], [2, -4, -97], [-2, -4, -139], [-6, -11, -165], [-9, -18, -188]], [13, 11.8, 9.7, 8.8, 7.8], [-0.06, 1, 0]],
    ['ring-finger', ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'], [[-14, -7, -35], [-17, -6, -90], [-26, -4, -127], [-31, -9, -152], [-34, -15, -176]], [12.6, 11.2, 9.1, 8.4, 7.4], [-0.16, 1, 0]],
    ['pinky-finger', ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'], [[-23, -9, -34], [-35, -12, -78], [-47, -11, -106], [-54, -16, -125], [-60, -21, -144]], [12, 10.2, 8.2, 7.6, 6.7], [-0.34, 1, 0]]];
  static OS = ['wrist', ...MesMains.CHAINES.flatMap(c => c[1].slice(0, -1).map(n => c[0] + '-' + n))];
  creer() {
    const B = BABYLON, C = MesMains.CHAINES.map(([nom, , P, R, haut]) => ({ nom, haut, P: P.map(p => p.map(v => v / 1000)), R: R.map(r => r / 1000) })), paume = C.slice(1);
    const chair = (x, y, z) => { let d = capsule(x, y, z, [0, -0.004, 0.022], [0, -0.006, -0.030], 0.0235, 0.023); for (const c of paume) d = sUnion(d, capsule(x, y, z, c.P[0], c.P[1], c.R[0], c.R[1]), 0.016); return d; };
    const doigt = (c, x, y, z) => { let d = 1; for (let k = c === C[0] ? 0 : 1; k + 1 < c.P.length; k++) d = sUnion(d, capsule(x, y, z, c.P[k], c.P[k + 1], c.R[k], c.R[k + 1]), 0.003); return d; };
    const f = (x, y, z) => { const p = chair(x, y, z); let d = sUnion(p, doigt(C[0], x, y, z), 0.020); for (const c of paume) d = Math.min(d, sUnion(p, doigt(c, x, y, z), 0.008)); // trois nervures cousues sur le dos du gant
      for (const c of paume.slice(0, 3)) { const t = clamp((z - c.P[1][2]) / (c.P[0][2] - c.P[1][2]), 0, 1), m = c.P[1][0] + (c.P[0][0] - c.P[1][0]) * t; d += 0.0012 * Math.exp(-(((x - m) / 0.0017) ** 2)) * lisse(-0.004, 0.002, y) * lisse(-0.100, -0.088, z) * lisse(-0.030, -0.046, z); } return Math.max(d, z - 0.012); };
    const g = sculpter(this.scene, 'ma-main', f, [-0.074, -0.056, -0.202], [0.104, 0.026, 0.018], 0.0034, { creux: 0.006 }), pos = g.getVerticesData('position'), nor = g.getVerticesData('normal'), uv = g.getVerticesData('uv'), col = g.getVerticesData('color'), ind = Array.from(g.getIndices()), n = pos.length / 3;
    // chaque point suit les os les plus proches de son doigt ; dans la paume, tous les métacarpes se partagent la peau
    const os = [{ a: [0, -0.004, 0.02], b: [0, -0.006, -0.028], r: 0.0235, c: -1, k: 0 }]; C.forEach((c, i) => { for (let k = 0; k + 1 < c.P.length; k++) os.push({ a: c.P[k], b: c.P[k + 1], r: c.R[k], c: i, k }); }); const mi = [], mp = [];
    for (let i = 0; i < n; i++) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], D = os.map(o => capsule(x, y, z, o.a, o.b, o.r, o.r)); let m = 0; D.forEach((d, k) => { if (d < D[m]) m = k; }); const q = os[m], creux = q.c < 0 || (q.k === 0 && q.c > 0);
      const L = D.map((d, k) => [k, os[k].c === q.c || (creux && (os[k].k === 0 || os[k].c < 0)) || (os[k].c < 0 && q.k === 0) ? Math.exp(-(d - D[m]) / 0.0036) : 0]).sort((a, b) => b[1] - a[1]).slice(0, 4), S = L.reduce((a, l) => a + l[1], 0); for (const [k, p] of L) { mi.push(k); mp.push(p / S); }
    }
    this.mains = [1, -1].map((s, cote) => { // gauche, puis droite en miroir
      const P = s > 0 ? pos : pos.map((v, i) => i % 3 ? v : -v), N = s > 0 ? nor : nor.map((v, i) => i % 3 ? v : -v), m = cote ? maille(this.scene, 'main-droite', P, ind.slice(), N, uv, col) : g; m.name = cote ? 'main-droite' : 'main-gauche'; m.material = this.mat.coton; m.isPickable = false; m.alwaysSelectAsActiveMesh = true; m.setVerticesData('matricesIndices', mi); m.setVerticesData('matricesWeights', mp); m.numBoneInfluencers = 4;
      const sk = new B.Skeleton(m.name, m.name, this.scene), v = a => new B.Vector3(a[0] * s, a[1], a[2]), bones = [], poseOs = (nom, a, b, haut) => { const z = a.subtract(b).normalize(), x = B.Vector3.Cross(haut, z).normalize(), y = B.Vector3.Cross(z, x), M = B.Matrix.FromValues(x.x, x.y, x.z, 0, y.x, y.y, y.z, 0, z.x, z.y, z.z, 0, a.x, a.y, a.z, 1); bones.push(new B.Bone(nom, sk, null, M, M.clone())); };
      poseOs('wrist', v([0, 0, 0]), v([0, 0, -1]), B.Vector3.Up()); for (const c of C) for (let k = 0; k + 1 < c.P.length; k++) poseOs(c.nom + k, v(c.P[k]), v(c.P[k + 1]), v(c.haut)); m.skeleton = sk;
      const bras = new B.TransformNode('bras' + cote, this.scene); bras.rotationQuaternion = new B.Quaternion(); const pose = (q, mt, y, z, h) => { q.material = mt; q.parent = bras; q.rotation.x = Math.PI / 2; q.position.set(0, y, z); q.scaling.z = h; q.isPickable = false; };
      pose(B.MeshBuilder.CreateTorus('ourlet', { diameter: 0.0465, thickness: 0.0065, tessellation: 30 }, this.scene), this.mat.coton, -0.0045, 0.012, 1); pose(tourner(this.scene, 'poignet', [[[0, 0], [27, 0]], [[27, 0], [29.5, 2], [30, 12], [30.5, 40], [32, 66]], [[32, 66], [31, 68], [0, 68]]], { tour: 28, patine: 0 }), this.mat.manche, -0.0045, 0.016, 0.88); pose(B.MeshBuilder.CreateSphere('bouton-manche', { diameter: 0.009, segments: 8 }, this.scene), this.mat.laiton, 0.0205, 0.034, 1);
      const tout = [m, ...bras.getChildMeshes()]; tout.forEach(q => { q.isVisible = false; }); return { m, bones, bras, tout, on: false, M: new Float32Array(16 * MesMains.OS.length), ok: false, dec: new B.Vector3(), mat: new B.Matrix() };
    });
  }
  // lit les articulations de la main pour cette image. Rend faux si le casque ne la voit pas.
  lire(cote, frame, main, ref) {
    if (!this.mains) this.creer(); const q = this.mains[cote], J = MesMains.OS.map(n => main.get(n)); if (J.some(j => !j)) return q.ok = false;
    if (frame.fillPoses) { try { return q.ok = frame.fillPoses(J, ref, q.M); } catch (e) { } } for (let k = 0; k < J.length; k++) { const p = frame.getJointPose(J[k], ref); if (!p) return q.ok = false; q.M.set(p.transform.matrix, k * 16); } return q.ok = true;
  }
  // cible : décalage voulu, pour que les doigts restent posés sur ce que la main tient
  montrer(cote, on, dt, cible) {
    if (!this.mains) return; const q = this.mains[cote], v = on && q.ok; if (v !== q.on) { q.on = v; q.tout.forEach(m => { m.isVisible = v; }); if (!v) q.dec.setAll(0); } if (!v) return;
    BABYLON.Vector3.LerpToRef(q.dec, cible || BABYLON.Vector3.ZeroReadOnly, 1 - Math.exp(-dt * (cible ? 26 : 12)), q.dec);
    q.bones.forEach((b, k) => { const A = q.M, i = k * 16; BABYLON.Matrix.FromArrayToRef(A, i, q.mat); q.mat.setTranslationFromFloats(A[i + 12] + q.dec.x, A[i + 13] + q.dec.y, A[i + 14] + q.dec.z); if (!k) q.mat.decompose(undefined, q.bras.rotationQuaternion, q.bras.position); b.updateMatrix(q.mat, false, true); });
  }
  cacher() { if (this.mains) for (const c of [0, 1]) { this.mains[c].ok = false; this.montrer(c, false, 0); } }
}
