/* ============================================================
   L'IDENTITÉ : un prénom, une couleur, un couvre-chef.
   Gardés dans le navigateur, communs à tous les jeux du site.
   Fichier identique dans chaque jeu.
   ============================================================ */
const Id = (() => {
  const CLE = 'ludaro-moi', COUL = [['rouge', '#b3262e'], ['orange', '#d2691e'], ['jaune', '#e0ab2e'], ['vert', '#2f7d4f'], ['bleu', '#1f57b8'], ['violet', '#6d3a8f']], CHEFS = [['beret', 'Béret'], ['casquette', 'Casquette'], ['bonnet', 'Bonnet'], ['melon', 'Melon']];
  // tout ce qui vient de l'autre appareil est ramené à des valeurs connues
  const propre = m => ({ nom: String((m && m.nom) || '').normalize('NFC').replace(/[^\p{L}\p{N} '’.-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 12), c: Math.min(COUL.length - 1, Math.max(0, m && m.c | 0)), h: CHEFS.some(q => q[0] === (m && m.h)) ? m.h : 'beret' });
  let s = null; try { s = JSON.parse(localStorage.getItem(CLE) || 'null'); } catch (e) { }
  const moi = propre(s || { c: Math.floor(Math.random() * COUL.length), h: CHEFS[Math.floor(Math.random() * CHEFS.length)][0] });
  const garder = () => { try { localStorage.setItem(CLE, JSON.stringify(moi)); } catch (e) { } }; if (!s) garder();
  const hex = q => COUL[(q || moi).c][1], accord = q => CHEFS.find(x => x[0] === q.h)[1].toLowerCase() + ' ' + (q.h === 'casquette' ? { vert: 'verte', bleu: 'bleue', violet: 'violette' }[COUL[q.c][0]] || COUL[q.c][0] : COUL[q.c][0]);

  /* le petit formulaire, posé dans la page de chaque jeu ; change() est appelé à chaque retouche */
  function champs(boite, change) {
    if (!boite) return; if (!champs.css) { champs.css = document.head.appendChild(document.createElement('style')); champs.css.textContent = '.identite summary{cursor:pointer;padding:6px 0;min-height:32px;text-decoration:underline;text-underline-offset:4px}.identite div{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.identite input{width:100%;-webkit-user-select:text;user-select:text;letter-spacing:0!important;text-transform:none!important;font-size:18px!important;font-weight:400!important}.identite .c button{width:44px;height:44px;min-height:44px;padding:0;border-radius:50%;border:3px solid transparent;box-shadow:inset 0 0 0 2px rgba(255,255,255,.55)}.identite .c button[aria-pressed=true]{outline:3px solid currentColor;outline-offset:2px}.identite .h button{flex:1 1 40%;min-height:44px}.identite .h button[aria-pressed=true]{box-shadow:inset 0 0 0 3px currentColor;font-weight:600}'; }
    const el = (t, o) => Object.assign(document.createElement(t), o), d = el('details', { className: 'identite', open: !moi.nom }), r = el('summary'), n = el('input', { type: 'text', maxLength: 12, placeholder: 'Ton prénom', value: moi.nom, autocomplete: 'off', spellcheck: false }), c = el('div', { className: 'c' }), h = el('div', { className: 'h' }); n.setAttribute('aria-label', 'Ton prénom'); c.setAttribute('role', 'group'); c.setAttribute('aria-label', 'Ta couleur'); h.setAttribute('role', 'group'); h.setAttribute('aria-label', 'Ton couvre-chef');
    const voir = () => { r.textContent = `${moi.nom || 'Toi'}, ${accord(moi)}`; for (const [i, b] of [...c.children].entries()) b.setAttribute('aria-pressed', i === moi.c); for (const [i, b] of [...h.children].entries()) b.setAttribute('aria-pressed', CHEFS[i][0] === moi.h); }, maj = () => { garder(); voir(); change && change(); };
    COUL.forEach(([l, x], i) => { const b = el('button', { type: 'button' }); b.style.background = x; b.setAttribute('aria-label', l); b.onclick = () => { moi.c = i; maj(); }; c.append(b); }); CHEFS.forEach(([k, l]) => { const b = el('button', { type: 'button', textContent: l }); b.onclick = () => { moi.h = k; maj(); }; h.append(b); });
    n.oninput = () => { moi.nom = propre({ nom: n.value }).nom; maj(); }; n.onkeydown = e => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); n.blur(); d.open = false; } }; const l = el('div'); l.append(n); d.append(r, l, c, h); boite.replaceChildren(d); voir();
  }

  /* les couvre-chefs, taillés pour un crâne de 16 cm centré en (0, -0.015, 0.07), visage vers -z */
  function chapeaux(scene, parent, mk) {
    const B = BABYLON, M = B.MeshBuilder, n = new B.TransformNode('couvre-chef', scene), tissu = mk('tissu du chapeau', '#b3262e', 0.85), noir = mk('ruban', '#15191d', 0.6), clair = mk('pompon', '#f2ead8', 0.95), G = {}; n.parent = parent;
    const pose = (g, m, mt, x, y, z) => { m.material = mt; m.parent = g; m.position.set(x, y, z); m.isPickable = false; return m; }, groupe = k => { const g = G[k] = new B.TransformNode(k, scene); g.parent = n; return g; }, calotte = (g, l, h, p, y, mt = tissu) => pose(g, M.CreateSphere('calotte', { diameterX: l, diameterY: h, diameterZ: p, segments: 18, slice: 0.5 }, scene), mt, 0, y, 0.072);
    { const g = groupe('beret'); pose(g, M.CreateSphere('beret', { diameterX: 0.215, diameterY: 0.115, diameterZ: 0.245, segments: 18 }, scene), tissu, 0.010, 0.084, 0.078).rotation.z = -0.14; pose(g, M.CreateCylinder('queue', { height: 0.024, diameter: 0.008 }, scene), tissu, 0.018, 0.147, 0.078); }
    { const g = groupe('casquette'); calotte(g, 0.182, 0.215, 0.218, 0.030); const v = pose(g, M.CreateCylinder('visière de casquette', { height: 0.009, diameter: 0.172, tessellation: 32 }, scene), noir, 0, 0.049, -0.022); v.rotation.x = 0.10; pose(g, M.CreateSphere('bouton', { diameter: 0.014, segments: 8 }, scene), noir, 0, 0.138, 0.072); }
    { const g = groupe('bonnet'); calotte(g, 0.184, 0.235, 0.222, 0.030); const t = pose(g, M.CreateTorus('revers', { diameter: 0.178, thickness: 0.038, tessellation: 28 }, scene), tissu, 0, 0.040, 0.072); t.scaling.set(1, 1.15, 1.18); pose(g, M.CreateSphere('pompon', { diameter: 0.062, segments: 10 }, scene), clair, 0, 0.166, 0.072); }
    { const g = groupe('melon'); calotte(g, 0.186, 0.265, 0.224, 0.036); const b = pose(g, M.CreateTorus('bord', { diameter: 0.232, thickness: 0.026, tessellation: 32 }, scene), tissu, 0, 0.044, 0.072); b.scaling.set(1, 0.55, 1.14); const r = pose(g, M.CreateCylinder('ruban', { height: 0.026, diameterBottom: 0.188, diameterTop: 0.184, tessellation: 28 }, scene), noir, 0, 0.060, 0.072); r.scaling.z = 1.2; }
    return { n, tissu, G, mettre(q) { for (const k in G) G[k].setEnabled(k === q.h); tissu.albedoColor = B.Color3.FromHexString(hex(q)).toLinearSpace(); } };
  }

  /* la plaque au-dessus de la tête : le prénom, dans sa couleur ; elle se tourne vers toi */
  function plaque(scene, parent, police = 'system-ui, sans-serif', k = 1) {
    const B = BABYLON, W = 0.30 * k, H = 0.075 * k, t = new B.DynamicTexture('prénom', { width: 512, height: 128 }, scene, true), m = B.MeshBuilder.CreatePlane('prénom', { width: W, height: H, sideOrientation: B.Mesh.DOUBLESIDE }, scene), a = new B.StandardMaterial('prénom', scene), inv = new B.Matrix(), c = new B.Vector3(); t.hasAlpha = true;
    a.disableLighting = true; a.emissiveTexture = t; a.opacityTexture = t; a.diffuseColor = a.specularColor = a.emissiveColor = B.Color3.Black(); a.backFaceCulling = false; a.fogEnabled = false; a.imageProcessingConfiguration = new B.ImageProcessingConfiguration(); const uv = m.getVerticesData('uv'), pos = m.getVerticesData('position'), nor = m.getVerticesData('normal'); for (let i = 0; i < uv.length / 2; i++) uv[i * 2] = nor[i * 3 + 2] > 0 ? pos[i * 3] / W + 0.5 : 0.5 - pos[i * 3] / W; m.setVerticesData('uv', uv); m.material = a; m.parent = parent; m.isPickable = false; m.setEnabled(false); let vu = '';
    return { m, ecrire(q) { const cle = q ? q.nom + q.c : ''; if (cle === vu) return; vu = cle; m.nom = q && q.nom; const g = t.getContext(); g.clearRect(0, 0, 512, 128); if (m.nom) { g.font = `600 64px ${police}`; const l = Math.min(500, g.measureText(q.nom).width + 64), x = 256 - l / 2; g.fillStyle = hex(q); g.beginPath(); g.moveTo(x + 52, 12); g.arcTo(x + l, 12, x + l, 116, 52); g.arcTo(x + l, 116, x, 116, 52); g.arcTo(x, 116, x, 12, 52); g.arcTo(x, 12, x + l, 12, 52); g.fill(); g.fillStyle = q.c === 2 ? '#1c1408' : '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(q.nom, 256, 68, 440); } t.update(); },
      placer(on, x, y, z) { on = !!(on && m.nom); m.setEnabled(on); if (!on) return; m.position.set(x, y, z); const cam = scene.activeCamera; if (m.parent) { m.parent.computeWorldMatrix(true).invertToRef(inv); B.Vector3.TransformCoordinatesToRef(cam.globalPosition, inv, c); } else c.copyFrom(cam.globalPosition); m.rotation.y = Math.atan2(c.x - x, c.z - z); } };
  }

  /* la voix rendue visible : v monte vite, retombe doucement */
  const lueur = { v: 0, suivre(niveau, dt) { const b = Math.min(1, Math.sqrt(Math.max(0, niveau)) * 2.2); this.v += (b - this.v) * (1 - Math.exp(-dt * (b > this.v ? 28 : 7))); if (this.v < 0.004) this.v = 0; return this.v; }, teindre(m, q) { const c = BABYLON.Color3.FromHexString(hex(q)).toLinearSpace(), k = this.v * 3.2, w = this.v * 0.14; m.emissiveColor.set(c.r * k + w, c.g * k + w, c.b * k + w); } };
  /* l'ami en casque : couvre-chef et prénom posés sur sa tête, visière qui s'éclaire quand il parle */
  function habiller(scene, tete, mk, visiere, police) {
    const ch = chapeaux(scene, tete, mk), pl = plaque(scene, tete.parent, police); let vu = '';
    return { vivre(q, niveau, dt, plaqueVue = true) { const cle = q.nom + q.c + q.h; if (cle !== vu) { vu = cle; ch.mettre(q); pl.ecrire(q); } lueur.suivre(niveau, dt); lueur.teindre(visiere, q); const p = tete.position; pl.placer(plaqueVue, p.x, p.y + 0.27, p.z + 0.03); } };
  }
  return { moi, propre, hex, accord, champs, chapeaux, plaque, habiller, lueur, COUL, CHEFS, dire: () => ({ k: 'moi', nom: moi.nom, c: moi.c, h: moi.h }), inconnu: () => ({ nom: '', c: 4, h: 'beret' }) };
})();
