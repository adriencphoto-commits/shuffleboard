/* ============================================================
   MENU DU CASQUE, le même dans tous les jeux Ludaro
   Un bouton « Menu » flotte près du jeu, et B ou Y l'ouvre aussi.
   Le menu arrive devant les yeux : reprendre, recommencer, régler,
   changer de jeu, sortir. Ce qui fait perdre une partie se confirme.
   ============================================================ */
function MenuCasque(o) {
  const B = window.BABYLON, V3 = B.Vector3, S = o.scene, T = o.theme, W = 1200, HT = 1300, LARG = 0.74, PAS = LARG / W, DIST = 0.95;
  const surface = (nom, w, h, pw, ph, groupe) => {
    const m = new B.Mesh(nom, S), d = new B.VertexData(), a = w / 2, b = h / 2; d.positions = [-a, -b, 0, a, -b, 0, a, b, 0, -a, b, 0]; d.indices = [0, 1, 2, 0, 2, 3]; d.normals = [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]; d.uvs = [0, 0, 1, 0, 1, 1, 0, 1]; d.applyToMesh(m);
    const t = new B.DynamicTexture(nom, { width: pw, height: ph }, S, true), k = new B.StandardMaterial(nom, S); t.hasAlpha = true; t.anisotropicFilteringLevel = 8; k.disableLighting = true; k.emissiveColor = B.Color3.Black(); k.diffuseColor = B.Color3.Black(); k.specularColor = B.Color3.Black(); k.emissiveTexture = t; k.opacityTexture = t; k.backFaceCulling = false; k.fogEnabled = false; k.imageProcessingConfiguration = new B.ImageProcessingConfiguration();
    m.material = k; m.isPickable = false; m.renderingGroupId = groupe; m.alphaIndex = 900; m.alwaysSelectAsActiveMesh = true; m.setEnabled(false); return { m, t, g: t.getContext(), k };
  };
  const panneau = surface('menu-casque', LARG, HT * PAS, W, HT, 2), pastille = surface('bouton-menu', 0.17, 0.068, 560, 224, 0), mr = new B.StandardMaterial('rayon-menu', S);
  mr.disableLighting = true; mr.emissiveColor = B.Color3.FromHexString(T.rayon || T.texte); mr.alpha = 0.75; mr.fogEnabled = false; mr.imageProcessingConfiguration = new B.ImageProcessingConfiguration();
  const E = [0, 1].map(() => { const ray = B.MeshBuilder.CreateCylinder('rayon-menu', { height: 1, diameterTop: 0.0018, diameterBottom: 0.005, tessellation: 8 }, S), bout = B.MeshBuilder.CreateSphere('bout-menu', { diameter: 0.014, segments: 8 }, S); ray.bakeTransformIntoVertices(B.Matrix.Translation(0, 0.5, 0)); ray.rotationQuaternion = new B.Quaternion(); for (const m of [ray, bout]) { m.material = mr; m.isPickable = false; m.renderingGroupId = 2; m.alphaIndex = 950; m.setEnabled(false); } return { ray, bout, sq: false, tr: false, tr0: false, chaud: null, verrou: false, pres: false, b0: false, t: 0 }; });
  let ouvert = false, page = null, zones = [], y0 = 0, y1 = HT, cle = '', tCle = 0, loin = 0, debut = 0, chaudP = null;

  /* ---------- dessin ---------- */
  const plaque = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  const ecrire = (g, s, x, y, t, c, al = 'left', f = T.police, p = 500, max) => { g.font = `${p} ${t}px ${f}`; g.fillStyle = c; g.textAlign = al; g.textBaseline = 'middle'; max ? g.fillText(s, x, y, max) : g.fillText(s, x, y); };
  const couper = (g, s, t, w) => { g.font = `400 ${t}px ${T.police}`; const L = ['']; for (const m of String(s || '').split(' ')) { const q = (L[L.length - 1] + ' ' + m).trim(); if (g.measureText(q).width > w && L[L.length - 1]) L.push(m); else L[L.length - 1] = q; } return L; };
  function dessinerPastille() {
    const g = pastille.g, c = chaudP !== null; g.clearRect(0, 0, 560, 224); plaque(g, 8, 8, 544, 208, 104); g.fillStyle = c ? T.fort : T.fond; g.fill(); g.lineWidth = 8; g.strokeStyle = c ? T.fort : T.texte; g.stroke(); const q = c ? T.surFort : T.texte;
    g.fillStyle = q; for (const y of [78, 106, 134]) { plaque(g, 92, y, 88, 12, 6); g.fill(); } ecrire(g, 'Menu', 222, 116, 104, q, 'left', T.police, 600, 270); pastille.t.update();
  }
  function bouton(x, y, w, h, q, i) {
    const g = panneau.g, c = E.some(e => e.chaud === i), plein = q.fort || c; plaque(g, x, y, w, h, T.rond ?? 16); g.fillStyle = plein ? T.fort : T.fond2; g.fill(); g.lineWidth = c ? 12 : 3; g.strokeStyle = c ? T.rayon : plein ? T.fort : T.filet; g.stroke();
    ecrire(g, q.t, x + w / 2, y + h / 2 + 3, q.fort ? 52 : 42, plein ? T.surFort : T.bouton || T.texte, 'center', T.police, q.fort ? 700 : 600, w - 36); zones.push({ x, y, w, h, q });
  }
  function dessiner() {
    const g = panneau.g, M = o.menu(), X = 64, w = W - X * 2, ec = 18; g.clearRect(0, 0, W, HT); zones = [];
    const texte = couper(g, page ? page.x : M.infos, 40, w), fort = page ? null : M.fort || { t: 'Fermer le menu', f: fermer }, liste = page ? [] : (M.liste || []).filter(Boolean), rangs = Math.ceil(liste.length / 2), sorties = page ? [{ t: 'Annuler', f: () => { page = null; return true; } }, { t: page.oui, f: page.f, fort: 1 }] : [...(chez() ? [{ t: 'Autres jeux', f: ailleurs }] : []), { t: nomSortie(), f: sortir }];
    const hT = texte[0] ? texte.length * 52 + 26 : 0, H = 150 + hT + (fort ? 124 + ec : 0) + rangs * (104 + ec) + (page ? 0 : 34) + 112 + 64; y0 = Math.max(0, (HT - H) / 2); y1 = y0 + H;
    plaque(g, 4, y0 + 4, W - 8, H - 8, 44); g.fillStyle = T.fond; g.fill(); g.lineWidth = 6; g.strokeStyle = T.filet; g.stroke(); let y = y0 + 90; ecrire(g, page ? page.t : M.titre, X, y, 78, T.titre || T.texte, 'left', T.affiche, T.graisse || 400, w); y += 74;
    for (const l of texte) if (l) { ecrire(g, l, X, y + 10, 40, T.doux, 'left', T.police, 400); y += 52; } if (texte[0]) y += 26;
    let i = 0; if (fort) { bouton(X, y, w, 124, { ...fort, fort: 1 }, i++); y += 124 + ec; } liste.forEach((q, k) => { const seul = k === liste.length - 1 && !(k % 2), lw = seul ? w : (w - ec) / 2; bouton(X + (k % 2) * (lw + ec), y, lw, 104, q, i++); if (k % 2 || seul) y += 104 + ec; });
    if (!page) { g.fillStyle = T.filet; g.fillRect(X, y + 6, w, 3); y += 34; } const lw = (w - ec * (sorties.length - 1)) / sorties.length; sorties.forEach((q, k) => bouton(X + k * (lw + ec), y, lw, 112, q, i++)); panneau.t.update();
  }
  const signer = () => { const M = o.menu(); return [M.titre, M.infos, M.fort && M.fort.t, ...(M.liste || []).filter(Boolean).map(q => q.t)].join('|'); };

  /* ---------- actions ---------- */
  const nomSortie = () => typeof o.sortie === 'function' ? o.sortie() : o.sortie || 'Quitter l’AR';
  const chez = () => /\.github\.io$/.test(location.hostname);
  const quitter = () => { fini(); return Promise.resolve(o.quitter()).catch(() => { }); };
  const demander = (q, f) => { page = { t: q.t, x: q.x, oui: q.oui, f }; return true; };
  function sortir() { const p = o.perte && o.perte(false); return p ? demander({ t: nomSortie() + ' ?', x: p, oui: 'Oui, quitter' }, () => { quitter(); }) : void quitter(); }
  function ailleurs() { const p = o.perte && o.perte(true), f = () => { quitter().then(() => { location.href = '../ludaro/'; }); }; return p ? demander({ t: 'Changer de jeu ?', x: p, oui: 'Oui, changer' }, f) : f(); }
  function choisir(q) { if (q.sur) return demander(q.sur, q.f); return q.f(); }
  const mettreEnPause = () => { if (o.enJeu()) o.pause(); };
  function ouvrir() { if (ouvert) return; ouvert = true; page = null; loin = 0; for (const e of E) { e.chaud = null; e.verrou = true; } if (chaudP !== null) { chaudP = null; dessinerPastille(); } pastille.m.setEnabled(false); mettreEnPause(); cacherJeu(true); placer(); cle = signer(); dessiner(); panneau.m.setEnabled(true); if (o.tic) o.tic(); }
  const cacherJeu = v => { for (const m of [].concat(o.panneau)) m.setEnabled(!v); };
  function fini() { ouvert = false; page = null; panneau.m.setEnabled(false); cacherJeu(false); for (const e of E) { e.chaud = null; e.verrou = true; e.ray.setEnabled(false); e.bout.setEnabled(false); } }
  function fermer() { const M = o.menu(); fini(); if (M.fort) M.fort.f(); }
  function placer() { // devant les yeux, un peu plus bas, tourné vers soi
    const c = o.tete(), f = c.getForwardRay().direction, l = Math.hypot(f.x, f.z) || 1, p = panneau.m.position; p.set(c.position.x + f.x / l * DIST, c.position.y - 0.12, c.position.z + f.z / l * DIST); panneau.m.rotation.set(-0.12, Math.atan2(-f.x, -f.z), 0);
  }

  /* ---------- visée ---------- */
  const _i = new B.Matrix(), _o = new V3(), _d = new V3(), _r = new V3(), _p = new V3();
  const vers = h => o.monde ? o.monde(h) : h; // rayon de la manette dans la pièce
  function viser(m, h0) { const h = vers(h0); m.computeWorldMatrix(true).invertToRef(_i); V3.TransformCoordinatesToRef(h.ro, _i, _o); V3.TransformNormalToRef(h.rd, _i, _d); const t = -_o.z / _d.z; return t > 0 && t < 6 ? { x: _o.x + _d.x * t, y: _o.y + _d.y * t, t } : null; }
  function rayon(e, h0, l, touche) { const h = vers(h0); e.ray.setEnabled(true); e.ray.position.copyFrom(h.ro); e.ray.scaling.y = l; B.Quaternion.FromUnitVectorsToRef(V3.UpReadOnly, _r.copyFrom(h.rd).normalize(), e.ray.rotationQuaternion); e.bout.setEnabled(!!touche); if (touche) e.bout.position.set(h.ro.x + _r.x * l, h.ro.y + _r.y * l, h.ro.z + _r.z * l); }
  const muet = h => { h.sq = h.tr = h.sqDown = h.trDown = h.aDown = h.bDown = false; if ('ax' in h) h.ax = h.ay = 0; if ('jx' in h) h.jx = 0; };

  // avant la lecture des manettes : on rend au jeu l'état réel des gâchettes, qu'on lui avait caché
  function avant() { o.mains().forEach((h, i) => { h.sq = E[i].sq; h.tr = E[i].tr; }); }
  // juste après la lecture des manettes
  function image() {
    const H = o.mains(), now = performance.now(), vu = o.pret(); if (!debut) debut = now;
    H.forEach((h, i) => { const e = E[i]; e.sq = h.sq; e.tr = h.tr; e.clic = h.ok && h.tr && !e.tr0 && now - e.t > 180; if (e.clic) e.t = now; e.tr0 = h.tr; if (e.verrou && !h.sq && !h.tr) e.verrou = false; e.ray.setEnabled(false); e.bout.setEnabled(false); });
    const B2 = H.some(h => h.ok && h.bDown);
    if (!ouvert && vu && (B2 || (o.auto && o.auto()))) { ouvrir(); H.forEach(muet); return; }
    if (ouvert) {
      if (B2) { H.forEach(muet); if (page) { page = null; dessiner(); } else fermer(); return; }
      if (o.enJeu()) mettreEnPause(); cacherJeu(true); // un but ou une fin de partie peut relancer le jeu derrière
      { const c = o.tete(), p = panneau.m.position, f = c.getForwardRay().direction, x = p.x - c.position.x, z = p.z - c.position.z, d = Math.hypot(x, z) || 1; loin = d > 1.7 || (f.x * x + f.z * z) / d / (Math.hypot(f.x, f.z) || 1) < 0.35 ? loin + 1 : 0; if (loin > 70) { loin = 0; placer(); } }
      if (now - tCle > 400) { tCle = now; const k = signer(); if (k !== cle) { cle = k; if (!page) dessiner(); } }
      let change = false, clic = null; H.forEach((h, i) => { const e = E[i], av = e.chaud; e.chaud = null; if (h.ok) { const v = viser(panneau.m, h); let l = 0.4, sur = false; if (v) { const px = v.x / PAS + W / 2, py = HT / 2 - v.y / PAS; if (px > 0 && px < W && py > y0 && py < y1) { l = v.t; sur = true; const k = zones.findIndex(q => px > q.x - 8 && px < q.x + q.w + 8 && py > q.y - 8 && py < q.y + q.h + 8); if (k >= 0) e.chaud = k; } } rayon(e, h, l, sur); if (e.chaud !== null && e.clic && !e.verrou) clic = [h, zones[e.chaud].q]; } if (av !== e.chaud) { change = true; if (e.chaud !== null) o.pulse(h, 0.12, 8); } });
      H.forEach(muet); if (clic) { const [h, q] = clic; o.pulse(h, 0.4, 16); if (o.tic) o.tic(); for (const e of E) e.verrou = true; const p0 = page; if (choisir(q) === true) { for (const e of E) e.chaud = null; cle = signer(); dessiner(); } else if (ouvert && (p0 === page)) { fini(); } return; }
      if (change) dessiner(); return;
    }
    // le bouton flottant
    const montre = vu && !(o.discret && o.discret()); pastille.m.setEnabled(montre); let survol = null; if (montre) {
      const c = o.tete(), P = pastille.m; o.ou(P.position); P.rotation.set(0, Math.atan2(c.position.x - P.position.x, c.position.z - P.position.z), 0); { const d = Math.hypot(c.position.x - P.position.x, c.position.z - P.position.z); P.rotation.x = -Math.atan2(c.position.y - P.position.y, d); const age = (now - debut) / 1000, bat = age < 9 ? 0.05 * Math.sin(age * 5) : 0; P.scaling.setAll(((chaudP !== null ? 1.14 : 1) + bat) * Math.min(2, Math.max(1, d / 0.8))); /* plus loin, plus grand */ }
      H.forEach((h, i) => { const e = E[i]; if (!h.ok || h.hot || (o.occupee && o.occupee(h))) return; const v = viser(P, h); _p.copyFrom(h.bout || vers(h).ro).subtractInPlace(P.position); const d = _p.length(); if (d > 0.10) e.pres = false; if (d < 0.05 && !e.pres) { e.pres = true; survol = [h, i, true]; return; } if (v && v.t < 4 && Math.abs(v.x) < 0.10 && Math.abs(v.y) < 0.05) { rayon(e, h, v.t, true); if (!survol) survol = [h, i, e.clic && !e.verrou]; } });
      const k = survol ? survol[1] : null; if (k !== chaudP) { chaudP = k; if (survol) o.pulse(survol[0], 0.12, 8); dessinerPastille(); }
      if (survol) { const [h, , f] = survol; if (f) { o.pulse(h, 0.4, 16); ouvrir(); H.forEach(muet); return; } h.sqDown = h.trDown = false; }
    }
    H.forEach((h, i) => { if (E[i].verrou) { const { ax, ay, aDown } = h; muet(h); if ('ax' in h) { h.ax = ax; h.ay = ay; h.aDown = aDown; } } }); // la gâchette qui a cliqué ne sert au jeu qu'une fois relâchée
  }
  function ranger() { fini(); pastille.m.setEnabled(false); debut = 0; chaudP = null; for (const e of E) e.verrou = e.tr0 = e.sq = e.tr = false; dessinerPastille(); }
  dessinerPastille(); if (document.fonts) document.fonts.ready.then(dessinerPastille);
  return { avant, image, ouvrir, fermer, ranger, rafraichir: () => ouvert && dessiner(), get ouvert() { return ouvert; }, get zones() { return zones; }, get page() { return page; }, panneau: panneau.m, pastille: pastille.m };
}
