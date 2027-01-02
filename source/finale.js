/* ============================================================
   FINALE : la fin de partie jouée par les vrais objets du jeu, sans rien
   dessiner par-dessus. FINALE.jouer(gagne, suite) lance la scène, puis suite().
   Toucher l'écran, ou A au casque, passe à la suite. Le reste du fichier est
   propre à ce jeu : preparer() place les acteurs, bouger() les anime.
   ============================================================ */
const FINALE = {
  on: false, t: 0, p: new BABYLON.Vector3(), c: new BABYLON.Vector3(),
  calme: matchMedia('(prefers-reduced-motion:reduce)'),
  jouer(gagne, suite) {
    this.arreter(); if (this.calme.matches || state !== 'jeu') return suite(); this.gagne = gagne; this.suite = suite; this.t = 0; this.duree = this.preparer(gagne); if (!this.duree) return suite();
    this.on = true; this.vu = null; this.sons = new Set(); if (!xrOn) document.body.classList.add('finale');
  },
  une(cle, f) { if (this.sons.has(cle)) return; this.sons.add(cle); f(); }, // un bruit une seule fois
  passer() { if (!this.on) return; const f = this.suite; this.arreter(); if (f) f(); },
  maj(dt) { if (!this.on) return; if (state !== 'jeu') return this.arreter(); this.t += dt; if (this.t > this.duree || xrOn && this.t > 0.6 && hands.some(h => h.ok && h.aDown)) return this.passer(); this.bouger(this.t, dt); },
  camera(cam, dt) { if (!this.vu) this.vu = { p: cam.position.clone(), c: this.c.clone(), d: 0 }; const v = this.vu; v.d = Math.min(1, v.d + dt * 1.1); const k = 1 - Math.exp(-dt * (1.5 + 4 * v.d)); BABYLON.Vector3.LerpToRef(v.p, this.p, k, v.p); BABYLON.Vector3.LerpToRef(v.c, this.c, k, v.c); cam.position.copyFrom(v.p); cam.setTarget(v.c); cam.fov += (0.8 - cam.fov) * k; },
  arreter() { if (!this.on) return; this.on = false; this.suite = null; document.body.classList.remove('finale'); this.ranger(); },
  // outils
  doux: (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); },
  arc: k => k > 0 && k < 1 ? 4 * k * (1 - k) : 0,
  // tourne un objet posé debout : penché de « pente » vers « dir », après « lacet » autour de son axe
  tourner(n, dir, pente, lacet = 0) { const B = BABYLON, q = n.rotationQuaternion || (n.rotationQuaternion = new B.Quaternion()), a = this._a || (this._a = new B.Vector3()), q1 = this._q1 || (this._q1 = new B.Quaternion()), q2 = this._q2 || (this._q2 = new B.Quaternion()); a.set(Math.sin(dir), 0, -Math.cos(dir)); B.Quaternion.RotationAxisToRef(a, pente, q1); B.Quaternion.RotationAxisToRef(B.Vector3.UpReadOnly, lacet, q2); q1.multiplyToRef(q2, q); return q1; },
};
// Gagné : ses palets rangés au bout de la planche, les nôtres font un carambolage. Perdu : notre palet s'arrête au ras du vide, et celui d'en face l'aide un peu.
Object.assign(FINALE, {
  preparer(gagne) {
    const P = partie, L = F().L, moi = P.camp; this.P0 = P.P; const Q = P.P = P.P.map(p => ({ ...p, vx: 0, vu: 0, w: 0, etat: RESERVE })); this.Q = Q; const les = Q.map((p, i) => i), serie = P.mode === 'serie', A = this.A = serie ? [0, 2, 4, 6] : les.filter(i => Q[i].eq === moi), B = this.B = les.filter(i => !A.includes(i)); this.acc = 0; this.ev = []; this.prise = []; for (const v of vis) { v.a = v.c = null; v.tenu = ''; }
    const poser = (i, x, u, delai, fin) => glisserVers(vis[i], x, 0, -u, { d: 0.55, delai, h: 0.09, fin: () => { Object.assign(Q[i], { x, u, etat: TABLE }); vis[i].x = x; vis[i].y = 0; vis[i].z = -u; snd.pose(monde(vis[i]), 0.8); fin && fin(); } });
    if (gagne) { const u0 = L - 0.25, e = R * 1.03; [[0, u0], [-e, u0 + 2 * e * 0.87], [e, u0 + 2 * e * 0.87], [0, u0 + 4 * e * 0.87]].forEach(([x, u], k) => poser(B[k], x, u, 0.05 + k * 0.12)); this.tirs = [[1.35, 0.004, 1.95], [2.55, null, 1.6], [3.45, null, 1.5], [4.45, 0, 0]]; A.forEach((i, k) => this.cacher(i, k)); return 7.8; }
    const a = cire(), D = 0.95; this.cacher(A[0], 0); this.u0 = L - 0.003 - D; this.v0 = Math.sqrt(2 * a * D); this.arret = 0.7 + this.v0 / a; [1, 2].forEach((k, n) => poser(A[k], (n ? 1 : -1) * F().W * 0.30, L - 0.44 - n * 0.03, 0.1 + n * 0.15)); this.cacher(A[3], 3); B.forEach((i, k) => this.cacher(i, k)); return this.arret + 5.0;
  },
  cacher(i, k) { const v = vis[i], [x, y, z] = lieuReserve(i); v.x = x; v.y = y; v.z = z; v.th = 0; montrer(v); },
  lancer(i, x, u, vx, vu) { const v = vis[i]; v.a = v.c = null; v.th = 0; Object.assign(this.Q[i], { x, u, vx, vu, w: 0, etat: TABLE }); v.x = x; v.y = 0; v.z = -u; snd.pose(monde(v), 0.5); },
  bouger(t, dt) {
    const L = F().L, Q = this.Q, d = this.doux;
    if (this.gagne) { for (const [n, [t0, x, v]] of this.tirs.entries()) if (t > t0) this.une('tir' + n, () => {
      const i = this.A[n], u = L - 1.05; if (n === 3) { const D = 0.87; this.lancer(i, 0, u, 0, Math.sqrt(2 * cire() * D)); Q[i].w = 34; return; }
      const C = this.B.map(k => Q[k]).filter(p => p.etat === TABLE && p.u < L).sort((a, b) => a.u - b.u)[0]; if (x !== null) return this.lancer(i, x, u, 0, v); const cx = C ? C.x : 0, cu = C ? C.u : L - 0.1, l = Math.hypot(cx, cu - u); this.lancer(i, 0, u, v * cx / l, v * (cu - u) / l);
    }); } else {
      const i = this.A[0], v = vis[i], w = t - this.arret; if (t > 0.7) this.une('lance', () => this.lancer(i, 0, this.u0, 0, this.v0));
      if (w > 0 && w < 2.6 && Q[i].etat === TABLE) { const q = Math.max(0, 0.13 * Math.sin(w * 4.2) * d(0, 0.9, w) * (1 - d(1.7, 2.2, w))); v.ax = -1; v.az = 0; v.th = q; Q[i].u = L - 0.003; v.x = Q[i].x; v.z = -Q[i].u; v.y = 0; montrer(v); const n = Math.floor((w * 4.2 + Math.PI) / 6.2832); if (q > 0.02) this.une('bal' + n, () => { snd.coeur(); snd.pose(monde(v), 0.35); }); }
      const j = this.B[0]; if (j !== undefined && w > 1.2) this.une('pousse', () => { const D = this.u0 + 0.95 - 2 * R - (L - 1.0); this.lancer(j, 0.0, L - 1.0, 0, Math.sqrt(2 * cire() * (D + 0.035))); });
      if (w > 3.6) [1, 2].forEach((k, n) => this.une('voir' + k, () => { const p = Q[this.A[k]], D = L - 0.045 - n * 0.01 - p.u; p.vu = Math.sqrt(2 * cire() * Math.max(0.02, D)); }));
    }
    for (const v of vis) { if (v.a) { const a = v.a; a.t += dt; const k = clamp(a.t / a.d, 0, 1), u = k * k * (3 - 2 * k); v.x = a.x0 + (a.x1 - a.x0) * u; v.z = a.z0 + (a.z1 - a.z0) * u; v.y = a.y0 + (a.y1 - a.y0) * u + a.h * Math.sin(Math.PI * u); v.th = 0; if (k >= 1) { v.a = null; a.fin && a.fin(); } montrer(v); } else if (v.c) { chuter(v, dt); montrer(v); } }
    this.acc += dt; this.ev.length = 0; while (this.acc >= M.PAS) { this.acc -= M.PAS; M.pas(Q, F(), cire(), this.ev); } let vm = 0, g = null;
    for (const e of this.ev) if (e.k === 'choc') { if (state === 'jeu') { snd.choc(V(e.x, H / 2, -e.u), e.v); pulseAll(Math.min(0.8, 0.15 + e.v * 0.4), 20); } } else { if (!this.gagne) e.vu = Math.max(e.vu, 0.05); basculer(e.i, e); }
    Q.forEach((p, i) => { const v = vis[i]; if (p.etat !== TABLE || v.a || v.c || v.th) return; const s = Math.hypot(p.vx, p.vu); if (s > vm) { vm = s; g = v; } v.x = p.x; v.z = -p.u; v.y = 0; montrer(v); }); snd.glisse(g && monde(g), state === 'jeu' ? vm : 0);
    const port = innerWidth < innerHeight, a = (this.gagne ? 0.5 : -0.55) - t * (this.gagne ? 0.10 : -0.03), f = this.gagne ? 0 : d(1, this.arret, t), D = (port ? 1.12 : 0.92) - f * (port ? 0.40 : 0.38), h = (this.gagne ? 0.62 : 0.60) - f * 0.20, cu = L - 0.24 + f * 0.26; this.c.copyFrom(V(0, 0.0, -cu)); this.p.copyFrom(V(Math.sin(a) * Math.cos(h) * D, Math.sin(h) * D, -cu + Math.cos(a) * Math.cos(h) * D));
  },
  ranger() { snd.glisse(null, 0); if (partie.P !== this.Q) return; partie.P = this.P0; for (const v of vis) { v.a = v.c = null; v.th = 0; } poserTout(); },
});
