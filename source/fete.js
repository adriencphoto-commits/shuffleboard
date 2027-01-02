/* ============================================================
   FÊTE : l'animation de fin de partie, victoire ou défaite, propre à chaque jeu.
   La même chorégraphie est dessinée à plat (calque par-dessus la page) ou au casque
   (petits panneaux posés au-dessus de la table).
   Fete.lancer({ jeu, gagne, son, xr, scene, centre, taille, devant, dossier }) ; Fete.stop().
   Son : sons/fete-<jeu>-gagne.mp3 / -perdu.mp3, synthèse si le fichier manque.
   Original : ludaro/commun/fete.js. Reporter les changements dans les copies.
   ============================================================ */
const Fete = (() => {
  const T = 4.6, INK = '#2a1c14', TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lisse = v => { v = clamp(v); return v * v * (3 - 2 * v); };
  const pop = v => { v = clamp(v); return v >= 1 ? 1 : 1 - Math.pow(2, -9 * v) * Math.cos(v * 11); }; // arrive avec un petit rebond
  const rebond = (t, h = 1, p = 0.62) => Math.abs(Math.sin(t / p * Math.PI)) * h;
  let graine = 1; const al = (a = 0, b = 1) => { graine = (graine * 16807) % 2147483647; return a + graine / 2147483647 * (b - a); };
  const ROUGE = '#d0493f', VERT = '#3f9c74', OR = '#eab13a', CREME = '#f6e9cf', BLEU = '#3d6fb4', ROSE = '#e4708f', BOIS = '#b9793f';

  /* ---------- les dessins, sur une case de 256 ---------- */
  const trait = (g, f, w = 8) => { g.fillStyle = f; g.fill(); g.lineWidth = w; g.strokeStyle = INK; g.stroke(); };
  const rond = (g, x, y, r, f, w) => { g.beginPath(); g.arc(x, y, r, 0, TAU); trait(g, f, w); };
  const boite = (g, x, y, w, h, r, f, e) => { g.beginPath(); g.roundRect(x, y, w, h, r); trait(g, f, e); };
  const poly = (g, P, f, w) => { g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); trait(g, f, w); };
  const ligne = (g, P, c, w) => { g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.lineWidth = w; g.strokeStyle = c; g.lineCap = g.lineJoin = 'round'; g.stroke(); };
  // le visage : content (yeux rieurs, grande bouche) ou penaud
  const tete = (g, x, y, k, ok) => {
    g.save(); g.translate(x, y); g.scale(k, k); g.lineCap = 'round';
    if (ok) { for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 30, -8, 14, Math.PI * 1.1, Math.PI * 1.9); g.lineWidth = 9; g.strokeStyle = INK; g.stroke(); } g.beginPath(); g.moveTo(-34, 16); g.quadraticCurveTo(0, 22, 34, 16); g.quadraticCurveTo(22, 58, 0, 58); g.quadraticCurveTo(-22, 58, -34, 16); trait(g, '#7c2a26', 7); }
    else { for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 28, -4, 8, 0, TAU); g.fillStyle = INK; g.fill(); ligne(g, [[s * 14, -30], [s * 42, -20]], INK, 7); } g.beginPath(); g.arc(0, 50, 22, Math.PI * 1.2, Math.PI * 1.8); g.lineWidth = 8; g.strokeStyle = INK; g.stroke(); }
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 52, 14, 13, 8, 0, 0, TAU); g.fillStyle = 'rgba(220,80,80,.45)'; g.fill(); }
    g.restore();
  };
  const DESSINS = {
    confetti: (g, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(70, 100, 116, 56, 14); g.fill(); },
    etoile: (g, c = OR) => poly(g, [...Array(10)].map((_, i) => { const a = i * TAU / 10 - Math.PI / 2, r = i % 2 ? 48 : 112; return [128 + Math.cos(a) * r, 132 + Math.sin(a) * r]; }), c),
    balle: (g, v) => { rond(g, 128, 128, 108, '#e9c58c'); ligne(g, [[50, 90], [90, 55], [140, 44]], '#fbe9c4', 14); if (v !== undefined) tete(g, 128, 120, 1.15, v); },
    bouchon: g => { boite(g, 88, 70, 80, 130, 14, '#d2a063'); boite(g, 74, 44, 108, 52, 20, '#e3b97c'); ligne(g, [[104, 130], [118, 132]], '#8c6034', 8); ligne(g, [[136, 168], [150, 166]], '#8c6034', 8); },
    palet: (g, v, c = VERT) => { g.beginPath(); g.ellipse(128, 142, 112, 92, 0, 0, TAU); trait(g, '#1d2b2a'); g.beginPath(); g.ellipse(128, 120, 112, 92, 0, 0, TAU); trait(g, c); if (v !== undefined) tete(g, 128, 112, 1.1, v); },
    glacon: g => { g.globalAlpha = 0.55; boite(g, 30, 40, 196, 180, 34, '#bfe6fb'); g.globalAlpha = 1; ligne(g, [[56, 78], [56, 140]], '#fff', 12); ligne(g, [[76, 62], [120, 62]], '#fff', 12); },
    flocon: g => { for (let i = 0; i < 6; i++) { g.save(); g.translate(128, 128); g.rotate(i * TAU / 6); ligne(g, [[0, 0], [0, -100]], '#dff3ff', 18); ligne(g, [[-28, -86], [0, -60], [28, -86]], '#dff3ff', 14); g.restore(); } },
    roi: (g, v, c = CREME) => { poly(g, [[60, 236], [196, 236], [180, 200], [76, 200]], c); poly(g, [[80, 204], [176, 204], [166, 100], [90, 100]], c); boite(g, 72, 82, 112, 30, 12, c); ligne(g, [[128, 82], [128, 18]], INK, 24); ligne(g, [[104, 40], [152, 40]], INK, 24); ligne(g, [[128, 82], [128, 20]], c, 10); ligne(g, [[106, 40], [150, 40]], c, 10); if (v !== undefined) tete(g, 128, 148, 0.72, v); },
    pion: (g, c = CREME, v) => { poly(g, [[62, 232], [194, 232], [176, 196], [80, 196]], c); poly(g, [[86, 200], [170, 200], [150, 118], [106, 118]], c); rond(g, 128, 92, 62, c); if (v !== undefined) tete(g, 128, 94, 0.62, v); },
    couronne: g => { poly(g, [[34, 196], [22, 70], [82, 122], [128, 40], [174, 122], [234, 70], [222, 196]], OR); boite(g, 34, 190, 188, 30, 10, '#d9982a'); for (const [x, y] of [[22, 66], [128, 36], [234, 66]]) rond(g, x, y, 14, ROUGE, 6); },
    disque: (g, c = CREME, v) => { g.beginPath(); g.ellipse(128, 150, 110, 60, 0, 0, TAU); trait(g, c); g.beginPath(); g.ellipse(128, 118, 110, 60, 0, 0, TAU); trait(g, c); g.beginPath(); g.ellipse(128, 118, 72, 36, 0, 0, TAU); g.lineWidth = 6; g.stroke(); if (v !== undefined) tete(g, 128, 116, 0.85, v); },
    jeton: (g, c = ROUGE, v) => { rond(g, 128, 128, 108, c); g.beginPath(); g.arc(128, 128, 80, 0, TAU); g.lineWidth = 7; g.strokeStyle = 'rgba(40,20,10,.35)'; g.stroke(); if (v !== undefined) tete(g, 128, 122, 1.05, v); },
    barriere: g => { for (const x of [50, 128, 206]) boite(g, x - 17, 70, 34, 160, 10, '#c89458'); boite(g, 18, 104, 220, 28, 10, BOIS); boite(g, 18, 170, 220, 28, 10, BOIS); },
    drapeau: g => { ligne(g, [[40, 30], [40, 238]], INK, 16); poly(g, [[46, 36], [224, 70], [46, 124]], ROUGE); },
    lettre: (g, c) => { boite(g, 34, 34, 188, 188, 26, '#eed5a2'); g.fillStyle = INK; g.font = '900 150px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(c, 128, 138); },
    bateau: (g, v) => { ligne(g, [[128, 30], [128, 130]], INK, 12); poly(g, [[134, 34], [206, 98], [134, 110]], CREME); poly(g, [[14, 130], [242, 130], [200, 222], [56, 222]], '#7d8a96'); if (v !== undefined) tete(g, 128, 160, 0.72, v); },
    vague: g => { g.beginPath(); g.moveTo(0, 150); for (let x = 0; x < 256; x += 64) g.quadraticCurveTo(x + 32, 96, x + 64, 150); g.lineTo(256, 200); g.lineTo(0, 200); g.closePath(); trait(g, BLEU, 7); },
    bulle: g => { g.beginPath(); g.arc(128, 128, 80, 0, TAU); g.lineWidth = 12; g.strokeStyle = '#cfeaff'; g.stroke(); rond(g, 100, 100, 16, '#fff', 0.1); },
    ancre: g => { ligne(g, [[128, 60], [128, 210]], '#b8c2cc', 26); ligne(g, [[80, 100], [176, 100]], '#b8c2cc', 22); g.beginPath(); g.arc(128, 130, 84, 0.25, Math.PI - 0.25); g.lineWidth = 26; g.strokeStyle = '#b8c2cc'; g.stroke(); rond(g, 128, 44, 24, '#b8c2cc'); },
    chope: (g, v) => { g.beginPath(); g.arc(190, 142, 40, -1.4, 1.4); g.lineWidth = 24; g.strokeStyle = INK; g.stroke(); g.lineWidth = 10; g.strokeStyle = CREME; g.stroke(); boite(g, 54, 76, 136, 160, 18, v === false ? '#e8eef0' : OR); for (const [x, y, r] of v === false ? [] : [[70, 74, 30], [112, 58, 36], [158, 68, 32], [188, 82, 18]]) rond(g, x, y, r, '#fff8e6', 6); if (v !== undefined) tete(g, 122, 150, 0.85, v); },
    crepe: (g, v) => { g.beginPath(); g.ellipse(128, 130, 114, 96, 0, 0, TAU); trait(g, '#eebc66'); for (const [x, y, r] of [[68, 100, 14], [180, 90, 10], [190, 160, 16], [84, 180, 11], [130, 66, 8]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = '#c98535'; g.fill(); } if (v !== undefined) tete(g, 128, 124, 1.05, v); },
    bretagne: g => { ligne(g, [[24, 20], [24, 240]], INK, 14); boite(g, 30, 40, 208, 132, 4, '#fff'); g.fillStyle = INK; for (let i = 0; i < 4; i++) g.fillRect(34, 54 + i * 29, 200, 13); g.fillStyle = '#fff'; g.fillRect(34, 44, 84, 64); g.fillStyle = INK; for (const [x, y] of [[50, 60], [76, 60], [102, 60], [63, 84], [89, 84]]) { g.beginPath(); g.moveTo(x, y - 12); g.lineTo(x + 7, y + 10); g.lineTo(x - 7, y + 10); g.fill(); } },
    mouette: (g, h) => { g.beginPath(); g.moveTo(10, h ? 40 : 150); g.quadraticCurveTo(70, h ? 70 : 100, 128, 128); g.quadraticCurveTo(186, h ? 70 : 100, 246, h ? 40 : 150); g.quadraticCurveTo(190, h ? 130 : 140, 150, 164); g.quadraticCurveTo(128, 190, 106, 164); g.quadraticCurveTo(66, h ? 130 : 140, 10, h ? 40 : 150); trait(g, '#f4f6f7'); rond(g, 128, 130, 30, '#fff'); rond(g, 118, 122, 5, INK, 1); rond(g, 140, 122, 5, INK, 1); poly(g, [[116, 138], [142, 138], [128, 166]], OR, 6); },
    quille: (g, v, c = '#e8c48a') => { boite(g, 70, 46, 116, 196, 22, c); poly(g, [[70, 74], [186, 40], [186, 60], [70, 94]], '#f4dfb4'); if (v !== undefined) tete(g, 128, 150, 0.75, v); },
    escargot: g => { boite(g, 40, 178, 180, 44, 22, '#a8c46c'); ligne(g, [[200, 185], [214, 130]], INK, 10); ligne(g, [[182, 185], [180, 134]], INK, 10); rond(g, 214, 124, 12, '#fff', 6); rond(g, 180, 128, 12, '#fff', 6); rond(g, 106, 140, 70, BOIS); g.beginPath(); for (let a = 0; a < 11; a += 0.25) { const r = a * 5; g.lineTo(106 + Math.cos(a) * r, 140 + Math.sin(a) * r); } g.lineWidth = 8; g.strokeStyle = INK; g.stroke(); },
    cible: (g, v) => { [[114, '#1c1c1c'], [96, CREME], [72, VERT], [52, CREME], [30, ROUGE]].forEach(([r, c]) => rond(g, 128, 128, r, c, 5)); if (v !== undefined) { rond(g, 128, 128, 72, CREME, 6); tete(g, 128, 120, 0.9, v); } },
    flechette: g => { ligne(g, [[30, 128], [80, 128]], '#c9ced3', 10); boite(g, 76, 112, 84, 32, 12, '#d9a441'); ligne(g, [[158, 128], [190, 128]], INK, 14); poly(g, [[182, 128], [216, 84], [244, 90], [224, 128], [244, 166], [216, 172]], ROUGE); },
    ballon: (g, c = ROUGE) => { g.beginPath(); g.ellipse(128, 104, 76, 92, 0, 0, TAU); trait(g, c); poly(g, [[116, 206], [140, 206], [128, 192]], c, 6); ligne(g, [[128, 208], [114, 230], [136, 250]], INK, 5); ligne(g, [[92, 70], [108, 46]], 'rgba(255,255,255,.7)', 14); },
    piece: g => { rond(g, 128, 128, 100, OR); g.beginPath(); g.arc(128, 128, 70, 0, TAU); g.lineWidth = 8; g.strokeStyle = '#a8741c'; g.stroke(); g.fillStyle = '#8a5c10'; g.font = '900 100px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('L', 128, 134); },
    pioche: g => { ligne(g, [[70, 226], [168, 96]], INK, 34); ligne(g, [[70, 226], [168, 96]], BOIS, 18); g.beginPath(); g.moveTo(68, 52); g.quadraticCurveTo(188, 20, 222, 176); g.quadraticCurveTo(164, 88, 68, 52); trait(g, '#aab4bd'); },
    nain: (g, v) => { g.beginPath(); g.moveTo(44, 118); g.quadraticCurveTo(30, 236, 128, 246); g.quadraticCurveTo(226, 236, 212, 118); g.closePath(); trait(g, '#c8602c'); boite(g, 58, 78, 140, 90, 30, '#f0c49a'); if (v !== undefined) tete(g, 128, v ? 118 : 128, 0.85, v); g.save(); g.translate(0, v === false ? 30 : 0); g.beginPath(); g.moveTo(46, 96); g.quadraticCurveTo(52, 12, 128, 12); g.quadraticCurveTo(204, 12, 210, 96); g.closePath(); trait(g, '#98a3ad'); boite(g, 40, 82, 176, 24, 10, OR); g.restore(); },
    champignon: g => { boite(g, 100, 130, 56, 100, 20, CREME); g.beginPath(); g.moveTo(34, 142); g.quadraticCurveTo(38, 38, 128, 38); g.quadraticCurveTo(218, 38, 222, 142); g.closePath(); trait(g, ROUGE); for (const [x, y, r] of [[80, 100, 16], [134, 74, 20], [180, 114, 13]]) rond(g, x, y, r, '#fff', 5); },
    nuage: g => { g.beginPath(); for (const [x, y, r] of [[74, 142, 48], [128, 112, 66], [184, 140, 50], [128, 150, 54]]) { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); } g.lineWidth = 14; g.strokeStyle = INK; g.stroke(); g.fillStyle = '#aab3c2'; g.fill(); },
    goutte: g => { g.beginPath(); g.moveTo(128, 50); g.quadraticCurveTo(200, 160, 128, 196); g.quadraticCurveTo(56, 160, 128, 50); trait(g, '#6fb3e8', 10); },
  };

  /* ---------- les chorégraphies ----------
     Scène : x de -1 à 1, y de 0 (le plateau) à 1,4. Un acteur : [dessin, arguments], taille, f(t) → [x, y, angle, opacité, étirement x, étirement y] */
  let A; const acteur = (d, s, f) => A.push({ d, s, f });
  const couleurs = [ROUGE, VERT, OR, BLEU, ROSE, CREME];
  const confettis = (C = couleurs, n = 46) => { for (let i = 0; i < n; i++) { const x = al(-1.15, 1.15), d = al(0, 1.7), v = al(0.38, 0.72), a = al(0, TAU), w = al(2, 7); acteur(['confetti', C[i % C.length]], al(0.11, 0.18), t => { const u = t - d; return u < 0 ? null : [x + Math.sin(u * 2.4 + a) * 0.11, 1.5 - u * v, a + u * w, 1, Math.cos(u * w + a), 1]; }); } };
  // gerbe : ça part d'en bas au centre et ça retombe
  const gerbe = (d, n, s, dep = 0.35, y0 = 0.25) => { for (let i = 0; i < n; i++) { const vx = al(-1, 1), vy = al(1.2, 2.3), w = al(-7, 7), r = dep + (i % 3) * 0.55 + al(0, 0.15); acteur(d, s * al(0.8, 1.15), t => { const u = t - r; return u < 0 ? null : [vx * u * 0.85, y0 + vy * u - 1.5 * u * u, w * u, y0 + vy * u - 1.5 * u * u < -0.5 ? 0 : 1]; }); } };
  // la vedette du jeu : elle surgit puis danse, ou s'affaisse gentiment
  const vedette = (d, ok, s = 0.62, y = 0.62, f) => acteur(d, s, f || (ok
    ? t => { const k = pop(t / 0.8), h = t > 0.8 ? rebond(t - 0.8, 0.16, 0.5) : 0, e = t > 0.8 ? clamp(1 - h / 0.05) : 0; return [0, y + h, Math.sin(t * 6.3) * 0.16 * clamp(t - 0.8), k, k * (1 + e * 0.14), k * (1 - e * 0.14)]; }
    : t => { const k = pop(t / 0.8), m = lisse((t - 0.9) / 1.4); return [Math.sin(t * 2.2) * 0.03, y - m * 0.16, m * 0.2, k, k * (1 + m * 0.1), k * (1 - m * 0.12)]; }));
  const nuage = (x = 0, y = 1.14) => { const q = t => x + Math.sin(t * 1.4) * 0.07; for (let i = 0; i < 12; i++) { const dx = al(-0.24, 0.24), d = al(0, 0.9); acteur(['goutte'], 0.11, t => t < 1 ? null : [q(t) + dx, y - 0.12 - ((t + d) % 0.9) * 0.55, 0, 0.9]); } acteur(['nuage'], 0.6, t => [q(t) - (1 - lisse((t - 0.2) / 0.9)) * 1.4, y, 0, lisse((t - 0.2) / 0.5)]); };

  const SCENES = {
    babyfoot: [() => {
      confettis(); gerbe(['bouchon'], 12, 0.24);
      for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, d = i * 0.22, h = al(0.3, 0.6); acteur(['balle'], 0.19, t => { const u = t - d; return u < 0 ? null : [s * (1.3 - u * 0.62), 0.07 + rebond(u, h * Math.exp(-u * 0.2)), -s * u * 6]; }); }
      vedette(['balle', true], true);
    }, () => {
      nuage();
      vedette(['balle', false], false, 0.5, 0.4, t => { const k = pop(t / 0.8), u = clamp((t - 2) / 1.6), c = lisse((t - 3.6) / 0.6); return [u * 0.72, 0.34 - c * 0.3, u * 7, k * (1 - c), k * (1 - c * 0.7), k * (1 - c * 0.7)]; });
      acteur(['palet', undefined, '#241710'], 0.34, t => t < 1.8 ? null : [0.72, 0.06, 0, lisse((t - 1.8) / 0.4), 1, 0.4]);
    }],
    hockey: [() => {
      confettis([VERT, ROSE, '#ffffff', OR], 34);
      const tri = v => Math.abs(((v % 4) + 4) % 4 - 2) - 1; // rebond entre -1 et 1
      for (let i = 0; i < 5; i++) { const x = al(0, 4), y = al(0, 4), vx = al(1.6, 2.8), vy = al(1.2, 2.2), c = i % 2 ? ROSE : VERT; for (let j = 2; j >= 0; j--) acteur(['palet', undefined, c], 0.2 - j * 0.035, t => t < 0.2 + i * 0.12 ? null : [tri(x + (t - j * 0.045) * vx), 0.65 + tri(y + (t - j * 0.045) * vy) * 0.6, 0, j ? 0.35 / j : 1]); }
      vedette(['palet', true], true);
    }, () => {
      for (let i = 0; i < 22; i++) { const x = al(-1, 1), d = al(0, 2), a = al(0, TAU); acteur(['flocon'], al(0.07, 0.13), t => t < d ? null : [x + Math.sin(t * 2 + a) * 0.08, 1.35 - (t - d) * 0.35, t + a, 0.9]); }
      vedette(['palet', false, '#7aa9c9'], false, 0.55, 0.55, t => { const k = pop(t / 0.8), gel = t > 1.3; return [gel ? Math.sin(t * 45) * 0.012 * clamp(3 - t) : 0, 0.55 - lisse((t - 2.6) / 1.2) * 0.2, 0, k, k, k]; });
      acteur(['glacon'], 0.72, t => t < 1.3 ? null : [0, 0.57 - lisse((t - 2.6) / 1.2) * 0.2, 0, lisse((t - 1.3) / 0.3), pop((t - 1.3) / 0.7), pop((t - 1.3) / 0.7)]);
    }],
    echecs: [() => {
      confettis([OR, CREME, '#8e3b46', OR], 40);
      for (let i = 0; i < 6; i++) { const x = (i < 3 ? -1 : 1) * (0.5 + (i % 3) * 0.24); acteur(['pion', i < 3 ? CREME : '#7a4a2e', true], 0.32, t => t < 0.3 + i * 0.08 ? null : [x, 0.12 + rebond(t - i * 0.13, 0.22, 0.52), Math.sin(t * 6 + i) * 0.18, pop((t - 0.3 - i * 0.08) * 2)]); }
      vedette(['roi', true], true);
      acteur(['couronne'], 0.36, t => { if (t < 0.9) return null; const u = clamp((t - 0.9) / 0.7), h = t > 1.6 ? rebond(t - 0.8, 0.16, 0.5) : 0; return [0.02, 1.7 - u * u * 0.8 + h, Math.sin(t * 5) * 0.14, 1]; });
    }, () => {
      vedette(['roi', false], false, 0.66, 0.52, t => { const k = pop(t / 0.8), w = t < 1.9 ? Math.sin(t * 7) * 0.16 * clamp(t - 0.6) : 0, c = lisse((t - 1.9) / 0.7), r = t > 2.6 ? rebond(t - 2.6, 0.09 * Math.exp(-(t - 2.6) * 3), 0.3) : 0; return [c * 0.22, 0.52 - c * 0.24 + r, w + c * 1.5, k, k, k]; });
      acteur(['pion', CREME, false], 0.28, t => t < 2.8 ? null : [-0.75 + lisse((t - 2.8) / 0.9) * 0.34, 0.15, Math.sin(t * 3) * 0.08, 1]);
    }],
    dames: [() => {
      confettis([ROUGE, CREME, OR], 40);
      for (let i = 0; i < 6; i++) { const d = 0.15 + i * 0.22; acteur(['disque', i % 2 ? '#8e3b46' : CREME], 0.44, t => { const u = clamp((t - d) / 0.35); return t < d ? null : [Math.sin(t * 5 - i * 0.6) * 0.03 * clamp(t - 1.6), 0.08 + i * 0.085 + (1 - u * u) * 0.9, 0, 1]; }); }
      vedette(['disque', CREME, true], true, 0.5, 0.68, t => t < 1.5 ? null : [Math.sin(t * 5 - 3.6) * 0.03 * clamp(t - 1.6), 0.64 + rebond(t - 1.5, 0.3, 0.55), Math.sin(t * 5.7) * 0.25, pop((t - 1.5) * 2)]);
      acteur(['couronne'], 0.22, t => t < 1.9 ? null : [0, 0.86 + rebond(t - 1.5, 0.3, 0.55), Math.sin(t * 5.7) * 0.25, pop((t - 1.9) * 2)]);
    }, () => {
      for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, vx = s * al(0.25, 0.75); acteur(['disque', i % 2 ? '#8e3b46' : CREME, i === 5 ? false : undefined], 0.42, t => { const w = Math.sin(t * 7) * 0.012 * i * clamp(t - 0.5), y = 0.08 + i * 0.09, u = t - 1.8 - (5 - i) * 0.05; if (u < 0) return [w, y, 0, pop(t / 0.5)]; const h = y + 0.5 * u - 2 * u * u; return h > 0.06 ? [w + vx * u, h, s * u * 4, 1] : [vx * (0.25 + Math.sqrt((y - 0.06) / 2 + 0.016)), 0.06, s * 0.25, 1]; }); }
    }],
    quatre: [() => {
      confettis([ROUGE, OR, CREME], 40);
      for (let i = 0; i < 4; i++) { const x = -0.6 + i * 0.4, d = 0.15 + i * 0.2; acteur(['jeton', i % 2 ? OR : ROUGE, true], 0.38, t => { if (t < d) return null; const u = t - d, c = clamp(u / 0.4), h = u < 0.4 ? (1 - c * c) * 1.2 : t > 1.6 ? rebond(t - i * 0.14, 0.32, 0.62) : 0; return [x, 0.42 + h, t > 1.6 ? Math.sin(t * 6 + i) * 0.2 : 0, 1]; }); }
      for (let i = 0; i < 4; i++) acteur(['etoile'], 0.17, t => t < 1.2 + i * 0.1 ? null : [-0.6 + i * 0.4, 1.18 + Math.sin(t * 4 + i) * 0.05, t * 2, pop((t - 1.2 - i * 0.1) * 1.6)]);
    }, () => {
      for (let i = 0; i < 9; i++) { const x = al(-0.8, 0.8), d = al(0.4, 1.8), s = al(-1, 1) > 0 ? 1 : -1; acteur(['jeton', i % 2 ? OR : ROUGE], 0.22, t => { const u = t - d; if (u < 0) return null; const y = 1.3 - 1.9 * u * u; return y > 0.1 ? [x, y, u * 3, 1] : [x + s * (u - 0.8) * 0.35, 0.1, s * u * 4, clamp(3.6 - t)]; }); }
      vedette(['jeton', ROUGE, false], false, 0.55, 0.5);
    }],
    chicane: [() => {
      confettis([BOIS, OR, CREME, VERT], 40);
      for (let i = 0; i < 3; i++) acteur(['barriere'], 0.48, t => [-0.5 + i * 0.5, 0.17, 0, pop((t - i * 0.12) * 1.8)]);
      acteur(['drapeau'], 0.42, t => t < 0.4 ? null : [0.92, 0.32, Math.sin(t * 6) * 0.08, pop((t - 0.4) * 2)]);
      vedette(['pion', CREME, true], true, 0.62, 0.5, t => { const u = clamp((t - 0.6) / 2.2), f = t > 2.8; return [-0.9 + u * 1.68, f ? 0.22 + rebond(t - 2.8, 0.34, 0.5) : 0.22 + rebond(u * 4, 0.55, 1), f ? Math.sin(t * 7) * 0.2 : u * TAU * 2, pop(t / 0.5)]; });
    }, () => {
      vedette(['pion', CREME, false], false, 0.62, 0.42);
      [[-0.42, 0.3, 1.57], [0.42, 0.3, -1.57], [0, 0.78, 0], [0, 0.08, 0]].forEach(([x, y, a], i) => acteur(['barriere'], 0.62, t => { const d = 0.8 + i * 0.35, u = clamp((t - d) / 0.25); return t < d ? null : [x, y + (1 - u * u) * 1.1, a, 1]; }));
    }],
    mot: [() => {
      confettis(couleurs, 34);
      const M = typeof EN_ESPAGNOL !== 'undefined' && EN_ESPAGNOL ? '¡BRAVO!' : 'BRAVO'; [...M].forEach((c, i) => { const x = (i - (M.length - 1) / 2) * Math.min(0.38, 1.9 / M.length), d = 0.15 + i * 0.16, a = al(-2, 2); acteur(['lettre', c], Math.min(0.36, 1.8 / M.length), t => { if (t < d) return null; const u = lisse((t - d) / 0.55), h = t > 1.7 ? rebond(t - i * 0.11, 0.2, 0.6) : 0; return [a + (x - a) * u, 0.65 + (1 - u) * 0.9 + h, (1 - u) * 7 + Math.sin(t * 4 + i) * 0.07, 1]; }); });
    }, () => {
      const M = typeof EN_ESPAGNOL !== 'undefined' && EN_ESPAGNOL ? 'VAYA' : 'OUPS'; [...M].forEach((c, i) => { const x = (i - 1.5) * 0.42, fin = i === M.length - 1; acteur(['lettre', c], 0.38, t => { const d = 0.2 + i * 0.22, u = clamp((t - d) / 0.4); if (t < d) return null; if (fin && t > 2.1) { const v = t - 2.1, y = 0.65 - 1.6 * v * v; return y > 0.17 ? [x + v * 0.2, y, v * 3, 1] : [x + 0.12, 0.17, 1.9, 1]; } return [x, 0.65 + (1 - u * u) * 0.8, fin ? Math.sin(t * 9) * 0.12 * clamp(t - 1.2) : 0, 1]; }); });
    }],
    navale: [() => {
      for (let k = 0; k < 5; k++) { const x = [-0.7, 0.65, 0, -0.35, 0.5][k], y = [1.05, 1.15, 1.3, 0.9, 0.95][k], d = 0.4 + k * 0.5, c = couleurs[k]; for (let i = 0; i < 12; i++) { const a = i * TAU / 12; acteur(['etoile', c], 0.17, t => { const u = t - d; return u < 0 || u > 1.3 ? null : [x + Math.cos(a) * 0.5 * (1 - Math.exp(-u * 3)), y + Math.sin(a) * 0.5 * (1 - Math.exp(-u * 3)) - u * u * 0.14, u * 3, clamp((1.3 - u) * 2)]; }); } }
      vedette(['bateau', true], true, 0.8, 0.42, t => [Math.sin(t * 1.3) * 0.2, 0.36 + Math.sin(t * 5) * 0.05, Math.sin(t * 3.4) * 0.14, pop(t / 0.8)]);
      for (let i = 0; i < 6; i++) acteur(['vague'], 0.46, t => [-1 + i * 0.4 + Math.sin(t * 2 + i) * 0.06, 0.1 + Math.sin(t * 3 + i * 1.7) * 0.025, 0, pop(t / 0.5)]);
    }, () => {
      vedette(['bateau', false], false, 0.8, 0.42, t => { const c = lisse((t - 1.2) / 2.6); return [Math.sin(t * 2) * 0.04, 0.42 - c * 0.42, -c * 0.5, pop(t / 0.8) * (1 - lisse((t - 3.4) / 0.7))]; });
      for (let i = 0; i < 10; i++) { const x = al(-0.35, 0.35), d = al(1.5, 3.4); acteur(['bulle'], al(0.06, 0.12), t => { const u = t - d; return u < 0 || u > 1.1 ? null : [x + Math.sin(u * 7) * 0.04, 0.2 + u * 0.6, 0, clamp((1.1 - u) * 2)]; }); }
      for (let i = 0; i < 6; i++) acteur(['vague'], 0.46, t => [-1 + i * 0.4 + Math.sin(t * 2 + i) * 0.06, 0.1 + Math.sin(t * 3 + i * 1.7) * 0.025, 0, pop(t / 0.5)]);
    }],
    shuffleboard: [() => {
      confettis([OR, ROUGE, CREME, BLEU], 36);
      for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, d = 0.2 + i * 0.25; acteur(['palet', undefined, i % 2 ? ROUGE : BLEU], 0.2, t => t < d ? null : [s * (-1.35 + (t - d) * 1.1), 0.07 + (i % 3) * 0.02, 0, 1]); }
      for (const s of [-1, 1]) acteur(['chope', true], 0.56, t => { const u = t < 0.5 ? 0 : (t - 0.5) % 1.1, k = u < 0.8 ? lisse(u / 0.8) : 1 - lisse((u - 0.8) / 0.3); return [s * (0.62 - k * 0.37), 0.5 + k * 0.08, -s * k * 0.34, pop(t / 0.6), s, 1]; });
      for (let i = 0; i < 18; i++) { const r = 1.3 + (i % 3) * 1.1, vx = al(-0.8, 0.8), vy = al(0.6, 1.4); acteur(['bulle'], al(0.05, 0.1), t => { const u = t - r; return u < 0 || u > 0.9 ? null : [vx * u, 0.85 + vy * u - 1.6 * u * u, 0, 1]; }); }
    }, () => {
      vedette(['chope', false], false, 0.6, 0.5);
      acteur(['goutte'], 0.09, t => t < 1.6 || t > 2.4 ? null : [-0.05, 0.6 - (t - 1.6) * (t - 1.6) * 0.8, 0, 1]);
      acteur(['palet', undefined, BLEU], 0.24, t => { const u = clamp((t - 0.6) / 2), v = Math.max(0, t - 2.6); return [-1 + lisse(u) * 1.75 + v * 0.25, 0.07 - v * v * 0.9, v * 4, t < 3.5 ? 1 : 0]; });
    }],
    palet: [() => {
      confettis(['#ffffff', INK, BLEU, OR], 34);
      for (const s of [-1, 1]) acteur(['bretagne'], 0.52, t => [s * 0.86, 0.5 + Math.sin(t * 4 + s) * 0.04, s * Math.sin(t * 5) * 0.1, pop((t - 0.2) * 1.8), -s, 1]);
      for (let i = 0; i < 7; i++) { const x = al(-0.65, 0.65), d = 0.3 + i * 0.35, h = al(0.6, 1.1); acteur(['crepe'], 0.24, t => { const u = t - d; return u < 0 || u > 1.5 ? null : [x, 0.1 + Math.sin(u / 1.5 * Math.PI) * h, u * 1.2, 1, 1, Math.cos(u * 10)]; }); }
      vedette(['crepe', true], true);
    }, () => {
      const vole = t => lisse((t - 2) / 1.6);
      vedette(['crepe', false], false, 0.48, 0.34, t => t < 2 ? [0, 0.34, Math.sin(t * 3) * 0.05, pop(t / 0.7)] : [vole(t) * 1.5, 0.34 + vole(t) * 0.9, vole(t) * 0.9, 1 - lisse((t - 3.4) / 0.5)]);
      const pos = t => t < 2 ? [-1.5 + lisse((t - 0.7) / 1.3) * 1.5, 1.25 - lisse((t - 0.7) / 1.3) * 0.66] : [vole(t) * 1.5, 0.59 + vole(t) * 0.9];
      for (const h of [true, false]) acteur(['mouette', h], 0.9, t => t < 0.7 || (Math.sin(t * 16) > 0) !== h ? null : [...pos(t), 0, 1 - lisse((t - 3.4) / 0.5)]);
    }],
    quilles: [() => {
      confettis([BOIS, OR, VERT, '#ffffff'], 40);
      for (let i = 0; i < 7; i++) { const x = -0.9 + i * 0.3; acteur(['quille', true], 0.46, t => { const d = i * 0.08; if (t < d) return null; const h = t > 0.7 ? rebond(t - i * 0.15, 0.4, 0.66) : 0; return [x, 0.18 + h, t > 0.7 ? Math.sin(t * 4.8 - i * 0.9) * 0.3 : 0, pop((t - d) * 2)]; }); }
      for (let i = 0; i < 3; i++) acteur(['etoile'], 0.24 + (i === 1) * 0.1, t => t < 1 + i * 0.2 ? null : [(i - 1) * 0.5, 0.95 + (i === 1) * 0.14, Math.sin(t * 3 + i) * 0.3, pop((t - 1 - i * 0.2) * 1.5)]);
    }, () => {
      for (let i = 0; i < 5; i++) { const x = -0.65 + i * 0.3, d = 0.9 + i * 0.22; acteur(['quille', i === 4 ? false : undefined], 0.46, t => { const c = i === 4 ? lisse((t - d - 0.5) / 0.8) * 0.35 : lisse((t - d) / 0.35); return [x + c * 0.1, 0.2 - c * 0.09, c * 1.35, pop(t / 0.5)]; }); }
      acteur(['escargot'], 0.3, t => t < 1.6 ? null : [1.15 - (t - 1.6) * 0.3, 0.52 + Math.abs(Math.sin(t * 4)) * 0.02, 0, lisse((t - 1.6) / 0.3), -1, 1]);
    }],
    flechettes: [() => {
      confettis([ROUGE, VERT, CREME, OR], 36);
      for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, x = s * al(0.55, 1), d = al(0, 0.8), pete = al(2, 3.4), c = couleurs[i]; acteur(['ballon', c], 0.34, t => t < d || t > pete ? null : [x + Math.sin(t * 2.5 + i) * 0.05, 0.1 + (t - d) * 0.38, Math.sin(t * 3 + i) * 0.08, 1]); for (let k = 0; k < 6; k++) acteur(['confetti', c], 0.08, t => { const u = t - pete; return u < 0 || u > 0.6 ? null : [x + Math.sin(pete * 2.5 + i) * 0.05 + Math.cos(k) * u * 0.6, 0.15 + (pete - d) * 0.38 + Math.sin(k) * u * 0.6, k + u * 9, clamp((0.6 - u) * 3)]; }); }
      vedette(['cible', true], true);
      [[-0.17, 0.2, 0.9], [0.2, 0.15, 2.3], [0.02, -0.22, -1.7]].forEach(([x, y, a], i) => acteur(['flechette'], 0.42, t => { const d = 0.9 + i * 0.4, u = clamp((t - d) / 0.18), h = t > 0.8 ? rebond(t - 0.8, 0.16, 0.5) : 0, L = 0.11 + (1 - u) * 1.3; return t < d ? null : [x + Math.cos(a) * L, 0.62 + h + y + Math.sin(a) * L, -a, 1]; }));
    }, () => {
      vedette(['cible', false], false, 0.6, 0.62);
      acteur(['flechette'], 0.46, t => { const u = clamp((t - 0.5) / 0.4), v = Math.max(0, t - 1.5); return t < 0.5 ? null : [-1.3 + u * 0.92, Math.max(0.06, 0.62 - v * v * 1.6), -0.1 - Math.min(1.5, v * 2.4), 1]; });
      acteur(['ballon', BLEU], 0.4, t => t < 1.8 ? null : t > 3.4 ? null : [0.62 + Math.sin(t * 17) * 0.22 * lisse(t - 1.8), 0.4 + (t - 1.8) * 0.55 * Math.abs(Math.cos(t * 5)), Math.sin(t * 17) * 1.4, 1, 1 - (t - 1.8) * 0.45, 1 - (t - 1.8) * 0.45]);
    }],
    echelle: [() => {
      for (let i = 0; i < 30; i++) { const x = al(-1.15, 1.15), d = al(0, 2), v = al(0.5, 0.9), w = al(4, 9); acteur(['piece'], al(0.11, 0.16), t => t < d ? null : [x, 1.5 - (t - d) * v, 0, 1, Math.cos((t - d) * w), 1]); }
      for (const s of [-1, 1]) { acteur(['pioche'], 0.5, t => [s * 0.72, 0.62, s * Math.sin(t * 7) * 0.5, pop((t - 0.3) * 1.8), s, 1]); acteur(['chope', true], 0.3, t => [s * 0.48, 0.17 + rebond(t + (s > 0) * 0.25, 0.2, 0.5), s * Math.sin(t * 6) * 0.2, pop((t - 0.5) * 2)]); }
      vedette(['nain', true], true, 0.66);
    }, () => {
      for (let i = 0; i < 6; i++) { const x = (i < 3 ? -1 : 1) * (0.5 + (i % 3) * 0.22), d = 0.8 + al(0, 1.6); acteur(['champignon'], al(0.2, 0.34), t => t < d ? null : [x, 0.13, 0, 1, pop((t - d) * 1.2), pop((t - d) * 1.2)]); }
      vedette(['nain', false], false, 0.62, 0.5); nuage(0, 1.16);
    }],
  };

  /* ---------- le son ---------- */
  let ctx, son = null; const sons = {};
  const audio = () => { try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; } catch (e) { return null; } };
  let dos = 'sons/'; const charger = n => sons[n] || (sons[n] = fetch(dos + n + '.mp3').then(r => r.ok ? r.arrayBuffer() : null).catch(() => null));
  function synthese(c, sortie, ok) {
    const t = c.currentTime, note = (f, q, d, v, type = 'triangle', f2) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t + q); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + q + d); g.gain.setValueAtTime(0.0001, t + q); g.gain.exponentialRampToValueAtTime(v, t + q + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + q + d); o.connect(g); g.connect(sortie); o.start(t + q); o.stop(t + q + d + 0.05); };
    if (ok) { for (let i = 0; i < 9; i++) note(220 + Math.random() * 160, i * 0.13 + Math.random() * 0.05, 0.09, 0.22, 'sine', 900 + Math.random() * 500); [1047, 1319, 1568, 2093].forEach((f, i) => note(f, 1.25 + i * 0.08, 0.5, 0.1)); }
    else { note(520, 0.2, 0.7, 0.12, 'sine', 210); note(196, 1.05, 0.35, 0.13, 'sawtooth', 185); note(147, 1.45, 0.8, 0.13, 'sawtooth', 120); }
  }
  async function bruit(nom, ok) {
    const c = audio(); if (!c) return; const sortie = c.createGain(); sortie.gain.value = 0.6; sortie.connect(c.destination); son = sortie;
    const octets = await charger(nom); if (son !== sortie) return;
    if (!octets) return synthese(c, sortie, ok);
    try { const b = await c.decodeAudioData(octets.slice(0)); if (son !== sortie) return; const s = c.createBufferSource(); s.buffer = b; s.connect(sortie); s.start(); } catch (e) { synthese(c, sortie, ok); }
  }

  /* ---------- le dessin, à plat ou au casque ---------- */
  const cases = {}, cle = d => d.map(String).join('|');
  const image = d => cases[cle(d)] || (cases[cle(d)] = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.lineJoin = 'round'; DESSINS[d[0]](g, ...d.slice(1)); return c; })());
  let fin = null;
  function stop() { if (son) { try { son.disconnect(); } catch (e) { } son = null; } if (fin) { const f = fin; fin = null; f(); } }

  function plat(L) {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.id = 'fete'; c.setAttribute('aria-hidden', 'true');
    c.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:2147483000'; document.body.appendChild(c);
    let raf = 0; const t0 = performance.now();
    const image_ = () => {
      const t = (performance.now() - t0) / 1000; if (t > T) return stop();
      const r = Math.min(2, window.devicePixelRatio || 1), W = innerWidth, H = innerHeight; if (c.width !== Math.round(W * r) || c.height !== Math.round(H * r)) { c.width = Math.round(W * r); c.height = Math.round(H * r); }
      g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, W, H); const U = Math.min(W * 0.46, H * 0.5), bas = H * 0.5 + U * 0.72, voile = clamp((T - t) / 0.5);
      for (const a of L) { const p = a.f(t); if (!p) continue; const [x, y, rot = 0, o = 1, ex = 1, ey = 1] = p; if (o <= 0.01) continue; const s = a.s * U; g.save(); g.globalAlpha = clamp(o) * voile; g.translate(W / 2 + x * U, bas - y * U); g.rotate(rot); g.scale(ex || 0.001, ey || 0.001); g.drawImage(image(a.d), -s / 2, -s / 2, s, s); g.restore(); }
      raf = requestAnimationFrame(image_);
    };
    image_(); fin = () => { cancelAnimationFrame(raf); c.remove(); };
  }

  function volume(L, scene, centre, taille, devant) {
    const B = BABYLON, cam = scene.activeCamera, haut = new B.Vector3(0, 1, 0), vers = cam.getForwardRay(1).direction.clone(); vers.y = 0; if (vers.lengthSquared() < 1e-4) vers.set(0, 0, scene.useRightHandedSystem ? -1 : 1); vers.normalize();
    const droite = scene.useRightHandedSystem ? B.Vector3.Cross(vers, haut) : B.Vector3.Cross(haut, vers), face = B.Vector3.Cross(droite, haut);
    const base = B.Quaternion.RotationQuaternionFromAxis(droite.clone(), haut.clone(), face.clone()), u = taille || 0.5;
    const o = centre ? centre.clone() : cam.globalPosition.add(vers.scale(devant || 1.5)).add(new B.Vector3(0, -u * 1.3, 0)); // sans table : droit devant, un peu sous les yeux
    const mats = {}, mat = d => mats[cle(d)] || (mats[cle(d)] = (() => { const tx = new B.DynamicTexture('fete', { width: 256, height: 256 }, scene, true), m = new B.StandardMaterial('fete', scene); tx.getContext().drawImage(image(d), 0, 0); tx.hasAlpha = true; tx.update(); m.emissiveTexture = tx; m.opacityTexture = tx; m.disableLighting = true; m.backFaceCulling = false; m.disableDepthWrite = true; m.fogEnabled = false; return m; })());
    const M = L.map((a, i) => { const m = B.MeshBuilder.CreatePlane('fete', { size: 1 }, scene); m.material = mat(a.d); m.isPickable = false; m.renderingGroupId = 3; /* par-dessus les panneaux : la fête ne dure que quelques secondes */ m.alphaIndex = 2000 + i; m.rotationQuaternion = new B.Quaternion(); m.doNotSyncBoundingInfo = true; m.alwaysSelectAsActiveMesh = true; m.setEnabled(false); return m; });
    const t0 = performance.now(), z = new B.Vector3(0, 0, 1), q = new B.Quaternion();
    const obs = scene.onBeforeRenderObservable.add(() => {
      const t = (performance.now() - t0) / 1000; if (t > T) return stop(); const voile = clamp((T - t) / 0.5);
      L.forEach((a, i) => {
        const m = M[i], p = a.f(t); if (!p || p[3] <= 0.01) return m.setEnabled(false); const [x, y, rot = 0, op = 1, ex = 1, ey = 1] = p, s = a.s * u;
        m.setEnabled(true); m.visibility = clamp(op) * voile; m.position.set(o.x + droite.x * x * u - face.x * i * 0.00012, o.y + y * u, o.z + droite.z * x * u - face.z * i * 0.00012);
        m.scaling.set((ex || 0.001) * s, (ey || 0.001) * s, 1); B.Quaternion.RotationAxisToRef(z, -rot, q); base.multiplyToRef(q, m.rotationQuaternion);
      });
    });
    fin = () => { scene.onBeforeRenderObservable.remove(obs); M.forEach(m => m.dispose()); Object.values(mats).forEach(m => { m.emissiveTexture.dispose(); m.dispose(); }); };
  }

  function lancer({ jeu, gagne, son: avecSon = true, xr = false, scene, centre, taille, devant, dossier = 'sons/' } = {}) { dos = dossier;
    stop(); const S = SCENES[jeu]; if (!S) return; graine = 1 + (Math.random() * 1e6 | 0); A = []; S[gagne ? 0 : 1](); let L = A;
    try { if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) L = L.filter(a => a.d[0] !== 'confetti' && a.d[0] !== 'goutte'); } catch (e) { }
    try { if (xr && scene) volume(L, scene, centre, taille, devant); else plat(L); } catch (e) { console.warn('Fête', e); }
    if (avecSon) bruit(`fete-${jeu}-${gagne ? 'gagne' : 'perdu'}`, gagne);
  }
  return { lancer, stop, jeux: Object.keys(SCENES) };
})();
// une nouvelle partie coupe la fête
try { const raz = Verdict.raz; Verdict.raz = (...a) => { Fete.stop(); return raz.apply(Verdict, a); }; } catch (e) { }
