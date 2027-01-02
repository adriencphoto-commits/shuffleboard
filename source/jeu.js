/* ============================================================
   JEU : réglages, partie, lancer, menus, manettes et mains en AR,
   souris et doigt sans casque.
   ============================================================ */
const M = MOTEUR(), { R, H, DEPART, FORMATS, GLISSE, RESERVE, TABLE, TOMBE } = M;
const OPTIONS = [
  { k: 'level', label: 'Niveau', v: [[0, 'Débutant'], [1, 'Habitué'], [2, 'Patron'], [3, 'Champion']] },
  { k: 'style', label: 'Adversaire', v: [['neutre', 'Marcel', 'joue un peu de tout'], ['gege', 'Gégé', 'chasse tes palets'], ['mado', 'Mado', 'protège les siens'], ['nino', 'Nino', 'vise le bord']] },
  { k: 'points', label: 'Match en', v: [[7, '7 points'], [11, '11'], [15, '15'], [21, '21']] },
  { k: 'format', label: 'Longueur de la table', v: [['salon', '2,7 m'], ['cafe', '3,7 m'], ['tournoi', '6,7 m']] },
  { k: 'aide', label: 'Aide au lancer', v: [[2, 'Forte'], [1, 'Légère'], [0, 'Aucune']] },
  { k: 'glisse', label: 'Glisse', v: [['lente', 'Lente'], ['normale', 'Normale'], ['rapide', 'Rapide']] },
  { k: 'sus', label: 'Palet suspendu au bord', v: [[5, '5 points'], [4, '4 points']] },
  { k: 'visee', label: 'Ligne de visée', v: [[true, 'Oui'], [false, 'Non']] },
  { k: 'ralenti', label: 'Ralenti au bord', v: [[true, 'Oui'], [false, 'Non']] },
  { k: 'ecoute', label: 'Entendre ton ami', v: [[true, 'Oui'], [false, 'Non']], duo: true },
  { k: 'gfx', label: 'Affichage', v: [['auto', 'Auto'], ['fluide', 'Fluide'], ['beau', 'Beau']] },
  { k: 'sound', label: 'Son', v: [[true, 'Oui'], [false, 'Non']] },
], REGLES = ['points', 'format', 'glisse', 'sus'], AVANT = ['level', 'style', 'points', 'format']; // règles fixées au début d'un match ; choix faits avant de jouer
const cfg = { level: 1, style: 'neutre', points: 11, format: 'cafe', aide: 2, glisse: 'normale', sus: 5, visee: true, ralenti: true, ecoute: true, gfx: 'auto', sound: true };
const garde = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }, relis = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
{ const s = relis('shuffleboard-reglages') || {}; for (const o of OPTIONS) if (o.v.some(v => v[0] === s[o.k]) && (o.k !== 'sus' || s.zones === 4)) cfg[o.k] = s[o.k]; } // un réglage d'avant la quatrième zone ne vaut plus pour le bord

const $ = id => document.getElementById(id), V3 = BABYLON.Vector3, Q4 = BABYLON.Quaternion;
const canvas = $('vue'), DPR = window.devicePixelRatio || 1, BASE = 1 / Math.min(matchMedia('(pointer:coarse)').matches ? 1.8 : 2, DPR);
const engine = new BABYLON.Engine(canvas, true, { alpha: true, stencil: false, audioEngine: false, xrCompatible: true }); engine.setHardwareScalingLevel(BASE);
const scene = new BABYLON.Scene(engine), NUIT = new BABYLON.Color4(0.082, 0.071, 0.059, 1);
scene.useRightHandedSystem = true; scene.clearColor = NUIT.clone(); scene.skipPointerMovePicking = true; makeEnv(scene);
const cam = new BABYLON.TargetCamera('cam', new V3(1.2, 1.7, 1.6), scene); cam.minZ = 0.05; cam.maxZ = 30; cam.fov = 0.7;
const table = buildTable(scene); table.construire(FORMATS[cfg.format]); const gants = new Gants(scene, table), ami = new Ami(scene, table, gants), mesMains = new MesMains(scene, table.pbr('coton-moi', '#f3f1ec', 0, 0.82), table.pbr('manche-moi', '#b3262e', 0, 0.85), table.mats.mLaiton), snd = new Son();

let state = 'accueil', xrOn = false, msg = null, over = null, boardDirty = true, xr = null; // over : 0 gagné, 1 perdu
const regles = () => Object.fromEntries(REGLES.map(k => [k, cfg[k]]));
// mode : solo, duo, serie (seul contre son record) ou demo. n : lancers joués dans la manche. un : qui a lancé le premier.
const partie = { mode: 'demo', etat: 'idle', P: [], s: [0, 0], n: 0, un: 0, manche: 1, camp: 0, r: regles(), phase: '', t: 0, compte: null, vu: 0 };
const F = () => FORMATS[partie.r.format], cire = () => GLISSE[partie.r.glisse];
const equipe = i => i % 2 ? 1 - partie.un : partie.un, mien = i => partie.mode === 'serie' || equipe(i) === partie.camp;
const net = new Net(() => etat()), voix = new Voice(net), nomAmi = min => (net.autre && net.autre.nom) || (min ? 'ton ami' : 'Ton ami'), habit = () => { }; net.autre = null;
const carnet = { manches: [0, 0], table: '', sus: [0, 0], tombes: [0, 0], belle: [0, 0] };

/* ---------- réglages ---------- */
function apply() { snd.on = cfg.sound; voix.setHear(cfg.ecoute); garde('shuffleboard-reglages', { ...cfg, zones: 4 }); }
const enMatch = () => partie.etat === 'jeu';
const options = () => OPTIONS.filter(o => (!o.duo || net.on) && !(net.on && ['level', 'style'].includes(o.k)) && !(REGLES.includes(o.k) && (enMatch() || net.on && !net.host)));
function setOpt(k, v) {
  cfg[k] = v; apply(); if (k === 'gfx') { garde(KEY(), null); startQuality(); }
  if (REGLES.includes(k) && !enMatch()) { if (state === 'accueil') { if (k === 'format') montrerDemo(); else partie.r = regles(); } else if (regler(regles())) { partie.P = []; montrerTout(); } if (net.on && net.host) net.tell({ k: 'regles', r: regles() }); } drawDom(); if (panel.kind) dessiner(); boardDirty = true;
}
// applique des règles, et refait la table si sa longueur change
function regler(r) { const avantF = partie.r.format, P = partie; P.r = { ...P.r, ...r }; if (table.F !== FORMATS[P.r.format]) { table.freeze(false); table.construire(FORMATS[P.r.format]); if (state !== 'placement') table.freeze(true); vueC.k = ''; placerArdoise(); } return avantF !== P.r.format; }
const reglesOk = r => { const o = {}; for (const k of REGLES) { const q = OPTIONS.find(x => x.k === k).v.find(v => v[0] === (r || {})[k]); if (q) o[k] = q[0]; } return o; };

/* ---------- messages ---------- */
const say = (t, sub = '', d = 2.2, c = COL.mint) => { msg = { t, sub, until: performance.now() + d * 1000, c }; boardDirty = true; $('annonce').textContent = t; if (sub) { const e = document.createElement('small'); e.textContent = sub; $('annonce').append(e); } $('annonce').style.color = c; $('annonce').classList.add('on'); clearTimeout(say.h); say.h = setTimeout(() => $('annonce').classList.remove('on'), d * 1000); };
const taire = () => { msg = null; $('annonce').classList.remove('on'); boardDirty = true; };
const nomDe = k => OPTIONS[1].v.find(v => v[0] === k)[1], who = () => net.on ? (net.autre && net.autre.nom) || 'Ami' : nomDe(cfg.style);
const REPLIQUES = {
  neutre: { beau: ['Pas mal, non ?', 'Celui-là est bon'], chasse: ['Pardon', 'Je fais de la place'], rate: ['Ça glisse trop', 'Un peu fort'], subit: ['Ah, bien joué', 'Tu m’as eu'], gagne: ['Une autre ?'], perd: ['Belle partie, je t’offre un café'] },
  gege: { beau: ['Et voilà !', 'Bim'], chasse: ['Du balai !', 'Allez, dehors', 'Paf, dans la rigole'], rate: ['Pas grave, on y va'], subit: ['Ah ouais ? Attends voir'], gagne: ['Qui ne tente rien…'], perd: ['J’ai tout donné'] },
  mado: { beau: ['Bien au chaud', 'Tout doux'], chasse: ['Il me gênait'], rate: ['Oh, il m’échappe'], subit: ['Quel manque de respect'], gagne: ['Rien ne presse, tu vois'], perd: ['Bien joué, petit'] },
  nino: { beau: ['Au millimètre', 'Regarde-moi ce bord'], chasse: ['C’était prévu', 'Joli rebond, non ?'], rate: ['Presque…', 'Il a hésité'], subit: ['Je note'], gagne: ['Tout en finesse'], perd: ['Pas mal du tout'] },
};
const auHasard = l => l[Math.floor(Math.random() * l.length)];
const replique = (k, p = 0.5) => net.on || partie.mode !== 'solo' || Math.random() > p ? '' : `« ${auHasard(REPLIQUES[cfg.style][k])} »`;
const pluriel = (n, m) => `${n} ${m}${n > 1 ? 's' : ''}`;

/* ============================================================
   LES PALETS SUR LA TABLE
   La physique donne la position de ceux qui sont sur la planche ;
   ici on gère le reste : réserve, déplacements à la main, chutes.
   ============================================================ */
const CALME = matchMedia('(prefers-reduced-motion:reduce)');
const vis = table.palets.map((q, i) => ({ ...q, i, x: 0, y: 0, z: 0, th: 0, ax: 1, az: 0, a: null, c: null, tenu: '' })), _q = new Q4(), _r = new Q4(), _v = new V3();
const lieuReserve = i => { const s = mien(i) && (partie.mode !== 'serie' || i % 2 === 0) ? 1 : -1; return [s * (F().W / 2 + RIGOLE / 2), FOND, -(0.17 + Math.floor(i / 2) * 0.070)]; };
function montrer(v) {
  const p = partie.P[v.i]; v.n.setEnabled(!!p); if (!p) { v.o.setEnabled(false); return; } Q4.RotationYawPitchRollToRef(p.a, 0, 0, _r);
  if (v.th) { Q4.RotationAxisToRef(_v.set(v.ax, 0, v.az), v.th, _q); _q.multiplyToRef(_r, v.n.rotationQuaternion); _v.set(0, H / 2, 0).applyRotationQuaternionInPlace(_q); v.n.position.set(v.x - _v.x, v.y + H / 2 - _v.y, v.z - _v.z); } else { v.n.rotationQuaternion.copyFrom(_r); v.n.position.set(v.x, v.y, v.z); }
  const W = F().W / 2, L = F().L, dessus = Math.abs(v.x) < W && v.z < 0 && v.z > -L, s = dessus ? 0 : FOND, h = v.y - s, on = h > -0.004 && h < 0.10 && !(v.c && !v.c.pose) && !(dessus && (Math.abs(v.x) > W - R * 0.6 || v.z < -L + R * 0.6)); if (v.o.isEnabled() !== on) v.o.setEnabled(on);
  if (on) { v.o.position.set(v.x + h * 0.34, s + 0.0007, v.z - h * 0.3); v.o.scaling.setAll(1 + h * 7); }
}
function montrerTout() { vis.forEach((v, i) => { const p = partie.P[i]; if (p) table.equiper(i, p.eq); montrer(v); }); table.ombrer(true); }
function glisserVers(v, x, y, z, o = {}) { v.c = null; const L = Math.hypot(x - v.x, y - v.y, z - v.z); v.a = { t: -(o.delai || 0), d: o.d || 0.22 + Math.min(0.55, L * 0.45), h: o.h === undefined ? 0.06 + Math.min(0.10, L * 0.10) : o.h, x0: v.x, y0: v.y, z0: v.z, x1: x, y1: y, z1: z, th0: v.th, fin: o.fin }; }
// place tout d'un coup d'après la partie
function poserTout() { partie.P.forEach((p, i) => { const v = vis[i]; v.a = v.c = null; v.th = 0; v.tenu = ''; if (p.etat === TABLE) { v.x = p.x; v.y = 0; v.z = -p.u; } else if (p.etat === RESERVE) [v.x, v.y, v.z] = lieuReserve(i); else { v.x = (p.x < 0 ? -1 : 1) * (F().W / 2 + RIGOLE / 2); v.y = FOND; v.z = -clamp(p.u, 0.7, F().L); } }); ecarter(); montrerTout(); }
/* Chute : le palet bascule sur l'arête, puis tombe dans la rigole. */
function basculer(i, e) {
  const v = vis[i], ox = e.nx, oz = -e.nu, vo = Math.max(0.10, e.vx * ox - e.vu * oz), tx = ox ? 0 : 1, tz = ox ? 1 : 0; v.a = null; v.ax = oz; v.az = -ox;
  v.c = { ox, oz, tx, tz, vo, vt: e.vx * tx - e.vu * tz, s: 0.002, w: Math.min(6, vo / R * 0.5), libre: false, vy: 0, pose: false, t: 0, bx: ox ? ox * F().W / 2 : v.x, bz: oz ? (oz < 0 ? -F().L : 0) : v.z };
}
function chuter(v, dt) {
  const c = v.c, n = Math.max(1, Math.ceil(dt * 240)), h = dt / n; for (let k = 0; k < n; k++) {
    c.t += h; const f = 1.2 * h; c.vt = Math.abs(c.vt) < f ? 0 : c.vt - Math.sign(c.vt) * f; c.bx += c.tx * c.vt * h; c.bz += c.tz * c.vt * h; const W = F().W / 2 + RIGOLE - R, L = F().L; c.bx = clamp(c.bx, -W, W); c.bz = clamp(c.bz, -L - RIGOLE + R, RIGOLE - R);
    if (!c.libre) { c.s += c.vo * h; c.w += 9.81 * c.s * Math.cos(v.th) / (R * R / 4 + c.s * c.s) * h; v.th += c.w * h; const d = c.s * Math.cos(v.th) + H / 2 * Math.sin(v.th); c.d = d; c.y = H / 2 * Math.cos(v.th) - c.s * Math.sin(v.th); if (v.th > 0.85 || c.s > R) { c.libre = true; c.vy = -c.vo * Math.sin(v.th) - c.s * c.w * 0.6; c.vo = c.vo * 0.7 + 0.06; c.w = 2; } }
    else {
      c.vy -= 9.81 * h; c.y += c.vy * h; c.d += c.vo * h; if (c.d > RIGOLE - R) { c.d = RIGOLE - R; c.vo *= -0.35; } if (c.d < R && c.y < 0) { c.d += (R - c.d) * Math.min(1, h * 40); c.vo = Math.abs(c.vo) * 0.5; }
      const sol = FOND + H / 2 * Math.cos(v.th) + R * Math.abs(Math.sin(v.th)) * (c.pose ? 1 : 0.6); if (!c.pose) v.th += c.w * h; if (c.y < sol) { if (c.vy < -0.25) { snd.chute(V(v.x, FOND, v.z), Math.min(1, -c.vy * 0.9)); c.vy *= -0.28; } else c.vy = 0; c.y = sol; c.pose = true; } if (c.pose) { v.th *= Math.exp(-h * 16); c.vo *= Math.exp(-h * 9); }
    }
  }
  v.x = c.bx + c.ox * c.d; v.z = c.bz + c.oz * c.d; v.y = c.y - H / 2; if (c.pose && v.th < 0.01 && !c.vt && Math.abs(c.vy) < 0.05) { v.c = null; v.th = 0; v.y = FOND; ecarter(); }
}
// deux palets tombés au même endroit se poussent le long de la rigole
function ecarter() { const L = vis.filter((v, i) => partie.P[i] && partie.P[i].etat === TOMBE && !v.c && !v.a); for (let k = 0; k < 14; k++) for (const a of L) for (const b of L) { if (a.i >= b.i) continue; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d >= 2 * R + 0.001) continue; const e = (2 * R + 0.002 - d) / 2, bout = -a.z > F().L && -b.z > F().L; if (bout) { const s = dx >= 0 ? 1 : -1; a.x -= s * e; b.x += s * e; } else { const s = dz >= 0 ? 1 : -1; a.z -= s * e; b.z += s * e; } } for (const v of L) montrer(v); }
let bouge = false; const monde = v => V(v.x, v.y + H / 2, v.z);
function V(x, y, z) { return V3.TransformCoordinates(new V3(x, y, z), table.top.getWorldMatrix()); }
function animer(dt) {
  if (FINALE.on) { FINALE.maj(dt); return table.ombrer(true); }
  bouge = gants.occupe; for (const v of vis) {
    const p = partie.P[v.i]; if (!p) continue;
    if (v.c) { bouge = true; chuter(v, dt); montrer(v); continue; }
    if (v.a) { bouge = true; const a = v.a; a.t += dt; const k = clamp(a.t / a.d, 0, 1), u = k * k * (3 - 2 * k); v.x = a.x0 + (a.x1 - a.x0) * u; v.z = a.z0 + (a.z1 - a.z0) * u; v.y = a.y0 + (a.y1 - a.y0) * u + a.h * Math.sin(Math.PI * u); v.th = a.th0 * (1 - u); if (k >= 1) { v.a = null; a.fin && a.fin(); } montrer(v); continue; }
    if (v.tenu) { bouge = true; montrer(v); continue; }
    const re = partie.phase === 'glisse' ? Math.min(acc, M.PAS) : 0, x = p.x + p.vx * re, z = -(p.u + p.vu * re); // entre deux pas de calcul, pour un mouvement régulier à 60, 72 ou 90 images
    if (p.etat === TABLE && (v.x !== x || v.z !== z || p.w)) { bouge = true; v.x = x; v.z = z; v.y = 0; montrer(v); }
  }
  table.ombrer(bouge || state === 'placement');
}

/* ============================================================
   DÉROULÉ
   ============================================================ */
const actif = () => vis[partie.n], aMoi = () => state === 'jeu' && partie.etat === 'jeu' && partie.phase === 'vise' && mien(partie.n) && !choix && (!net.on || net.live);
const film = { k: 1, vite: false, coeur: false, suivi: null };
function vider() { cerveau.g = null; partie.phase = ''; film.suivi = null; film.bout = false; snd.glisse(null, 0); gants.arreter(); prise = null; fermerChoix(); for (const v of vis) { v.tenu = ''; v.a = v.c = null; v.th = 0; } table.jetons.forEach(j => { j.isVisible = false; }); film.k = 1; film.vite = false; loin = false; attenteTir = null; clearTimeout(finir.h); }
const motFin = () => over === null ? '' : Verdict.r ? Verdict.r.mot : ['Gagné !', 'Perdu'][over];
function nouvelle(mode, camp, un, r) { Verdict.raz();
  vider(); const P = partie; P.etat = 'idle'; regler(r); Object.assign(P, { mode, camp, un, s: [0, 0], manche: 1, etat: 'jeu', compte: null, der: null }); over = null; carnet.sus = [0, 0]; carnet.tombes = [0, 0]; carnet.belle = [0, 0]; $('jeu').classList.toggle('seul', mode === 'serie'); camper(); nouvelleManche();
}
const camper = () => { document.body.classList.toggle('bleu', !!partie.camp); mesMains.mat.manche.albedoColor = BABYLON.Color3.FromHexString(EQUIPE[partie.camp].hex).toLinearSpace(); gants.manche.albedoColor = ami.col.albedoColor = BABYLON.Color3.FromHexString(EQUIPE[1 - partie.camp].hex).toLinearSpace(); };
function nouvelleManche() {
  const P = partie; P.n = 0; P.compte = null; P.P = Array.from({ length: 8 }, (_, i) => M.palet(equipe(i))); table.jetons.forEach(j => { j.isVisible = false; });
  // chaque palet déjà sur la table regagne la réserve de son camp
  const de = vis.map(v => ({ x: v.x, y: v.y, z: v.z, eq: v.eq, la: v.la })); vis.forEach((v, i) => { const q = de.find(d => d.la && d.eq === P.P[i].eq && !d.pris), [x, y, z] = lieuReserve(i); if (q) { q.pris = true; v.x = q.x; v.y = q.y; v.z = q.z; glisserVers(v, x, y, z, { delai: i * 0.05 }); } else { v.x = x; v.y = y; v.z = z; } v.eq = P.P[i].eq; v.la = true; }); montrerTout(); phase('range'); sauver(); boardDirty = true;
}
function phase(f) { partie.phase = f; partie.t = 0; boardDirty = true; drawHud(); }
function prochain() {
  const P = partie, i = P.n, v = vis[i]; film.vite = false; if (!film.garde) film.suivi = null; if (P.mode === 'demo' || (P.mode === 'solo' && !mien(i))) { phase('pense'); cerveau.lancer(i); return; }
  phase('pose'); snd.leve(monde(v)); glisserVers(v, 0, 0, -0.30, { d: 0.45, h: 0.10, fin: () => { P.P[i].x = 0; P.P[i].u = 0.30; if (state !== 'accueil') snd.pose(monde(v), 0.8); phase('vise'); if (mien(i) && net.on) { snd.tick(true); say('À toi', '', 1.0); } if (mien(i)) { pulseAll(0.2, 25); if (!xrOn && state === 'jeu' && !relis('shuffleboard-vu2')) astuce('Tire vers toi pour viser, puis lâche. Plus tu tires, plus il va loin.'); } } });
}
/* Le bot réfléchit par petites tranches, sans jamais figer l'image. */
const cerveau = {
  g: null, lancer(i) { const d = partie.mode === 'demo'; this.i = i; this.r = null; this.g = M.choisir(partie.P, i, F(), cire(), { sus: partie.r.sus, niveau: d ? 2 : cfg.level, style: d ? auHasard(['neutre', 'gege', 'nino']) : cfg.style }); },
  penser() { if (!this.g) return; const t = performance.now(); while (performance.now() - t < (xrOn ? 2 : 4)) { const q = this.g.next(); if (q.done) { this.g = null; this.r = q.value; return; } } },
};
function lancer(i, t) { // t : { x, u, vx, vu, w }
  const P = partie, p = P.P[i], v = vis[i]; v.tenu = ''; v.a = v.c = null; v.th = 0; Object.assign(p, t, { etat: TABLE }); v.x = p.x; v.y = 0; v.z = -p.u; P.der = { i, v: Math.hypot(t.vx, t.vu) }; P.avant = P.P.map(q => q.etat); film.suivi = i; film.coeur = false; film.k = 1; acc = 0; ficher(''); phase('glisse'); snd.pose(monde(v), 0.35);
}
let acc = 0; const EV = [];
/* Le ralenti au bord. Il s'installe en douceur pour un palet seul qui finit au ras du bout, et tient jusqu'à l'arrêt :
   si le temps repartait en cours de glisse, les palets sembleraient accélérer tout seuls. Pas de ralenti sur un choc, pour la même raison. */
function suspense(dt) {
  if (!cfg.ralenti || CALME.matches || state === 'accueil' || film.vite) return; const L = F().L, Q = partie.P.filter(p => p.etat === TABLE && (p.vx || p.vu));
  if (!film.coeur && Q.length === 1 && Q[0].u > L - 0.28 && Q[0].vu > 0) { const p = Q[0], v = Math.hypot(p.vx, p.vu), fin = p.u + p.vu * v / (2 * cire()); if (v > 0.012 && fin > L - 0.045 && fin < L + 0.03) { film.coeur = true; snd.coeur(); setTimeout(() => partie.phase === 'glisse' && snd.coeur(), 750); } }
  if (film.coeur) film.k = Math.max(0.5, film.k - dt * 1.6);
}
function glisse(dt) {
  const P = partie; suspense(dt); const k = film.vite && !net.on ? 3 : film.k;
  acc += dt * k; let b = true; EV.length = 0; while (acc >= M.PAS && b) { acc -= M.PAS; b = M.pas(P.P, F(), cire(), EV); }
  let vm = 0, q = null; P.P.forEach((p, i) => { if (p.etat === TABLE) { const v = Math.hypot(p.vx, p.vu); if (v > vm) { vm = v; q = vis[i]; } } }); snd.glisse(q && monde(q), state === 'accueil' ? 0 : vm * k);
  for (const e of EV) if (e.k === 'choc') { if (state !== 'accueil') { snd.choc(V(e.x, H / 2, -e.u), e.v); pulseAll(Math.min(0.8, 0.15 + e.v * 0.4), 20); if (e.v > 0.3) vibre(12); } } else basculer(e.i, e);
  if (!b && !vis.some(v => v.c) && P.t > 0.25) { snd.glisse(null, 0); repos(); }
}
function repos() { // tout est arrêté : on regarde ce que le lancer a donné
  const P = partie, i = P.n, p = P.P[i], v = vis[i], eq = p.eq, moi = mien(i), autres = P.P.filter((q, k) => k !== i && P.avant[k] === TABLE && q.etat === TOMBE), chasse = autres.filter(q => q.eq !== eq).length; P.P.forEach((q, k) => { if (P.avant[k] !== TOMBE && q.etat === TOMBE) carnet.tombes[q.eq]++; });
  let court = false; if (p.etat === TABLE && p.u < DEPART) { court = true; p.etat = TOMBE; glisserVers(v, (p.x < 0 ? -1 : 1) * (F().W / 2 + RIGOLE / 2), FOND, -DEPART - 0.1); }
  const val = M.valeur(p, F(), P.r.sus), sus = p.etat === TABLE && p.u > F().L - R; if (sus) carnet.sus[eq]++; P.n++; phase('attend'); P.der.val = val; P.der.reste = p.etat === TABLE ? F().L - p.u : null; sauver(); boardDirty = true;
  if (state === 'jeu') {
    const c = moi ? COL.mint : COL.rose, r = k => moi ? replique('subit', 0.35) : replique(k);
    if (sus) { say('Suspendu !', moi || net.on || P.mode !== 'solo' ? pluriel(P.r.sus, 'point') + ' s’il tient' : r('beau'), 1.7, c); pulseAll(0.5, 80); } else if (chasse && P.mode !== 'serie') say(chasse > 1 ? 'Double chasse !' : 'Chassé !', r('chasse'), 1.5, c);
    else if (court) say('Trop court', 'il n’a pas passé la ligne', 1.6, moi ? COL.rose : EMAIL.creme); else if (p.etat === TOMBE) say(moi ? 'Tombé' : who(), moi ? Math.abs(p.x) > F().W / 2 ? 'par le côté' : 'un peu trop fort' : replique('rate', 1) || 'tombé', 1.3, moi ? COL.rose : EMAIL.creme); else if (val === 4) say('Quatre !', moi ? `à ${Math.max(1, Math.round((F().L - p.u - R) * 100))} cm du bord` : r('beau'), 1.3, c);
    else if (moi && val === 0) say('Un peu court', '', 1.0, EMAIL.creme);
  }
}
function compter() {
  const P = partie, c = P.compte = P.mode === 'serie' ? M.serie(P.P, F(), P.r.sus) : M.compter(P.P, F(), P.r.sus); P.vu = 0; film.suivi = c.L.length ? c.L[c.L.length - 1][0] : film.suivi; film.bout = true; phase('compte');
}
function compte(dt) { // les points apparaissent un par un
  const P = partie, c = P.compte, pas = 0.42; while (P.vu < c.L.length && P.t > 0.45 + P.vu * pas) { const [i, v] = c.L[P.vu], w = vis[i]; table.marquerJeton(P.vu, v, w.x, 0.066, w.z, 0.2); P.vu++; if (state !== 'accueil') { snd.point(monde(w), P.vu); pulseAll(0.25, 25); } boardDirty = true; drawHud(); }
  for (let k = 0; k < P.vu; k++) { const j = table.jetons[k], a = P.t - 0.45 - k * pas, s = Math.min(1, a * 6); j.scaling.setAll(s + 0.25 * Math.sin(Math.min(1, a * 3) * Math.PI)); }
  const T = 0.75 + c.L.length * pas; if (!c.dit && P.t > T) {
    c.dit = true; if (state === 'jeu') { if (P.mode === 'serie') say(pluriel(c.pts, 'point'), '', 2, COL.mint); else if (c.eq < 0) say('Manche blanche', 'personne ne marque', 1.8, EMAIL.creme); else { const m = c.eq === P.camp; say(`+${c.pts} pour ${m ? 'toi' : who()}`, '', 1.8, m ? COL.mint : COL.rose); } snd.tick(true); } }
  if (P.t > T + 1.7) conclure();
}
function conclure() {
  const P = partie, c = P.compte; film.bout = false; film.suivi = null; if (c.eq >= 0) { P.s[c.eq] += c.pts; if (P.mode !== 'serie') Verdict.suivre(P.s[P.camp], P.s[1 - P.camp]); carnet.belle[c.eq] = Math.max(carnet.belle[c.eq], c.pts); } P.compte = null; P.vu = 0;
  if (P.mode === 'serie') return finir(0); if (P.mode === 'demo') { if (Math.max(...P.s) >= 15) P.s = [0, 0]; } else if (c.eq >= 0 && P.s[c.eq] >= P.r.points) return finir(c.eq);
  P.un = c.eq >= 0 ? c.eq : 1 - P.un; P.manche++; nouvelleManche(); if (state === 'jeu' && P.mode !== 'demo') say(`Manche ${P.manche}`, mien(0) ? 'tu lances le premier' : `${who()} lance le premier`, 1.5, EMAIL.creme);
}
const cleRecord = r => 'z4-' + r.format + '-' + r.glisse + '-' + r.sus, records = () => relis('shuffleboard-records') || {};
const reagir = () => setTimeout(() => { if (snd.ok) Verdict.salle(Verdict.par(snd, () => snd.out, 0.7)); }, 600); // la salle réagit
function finir(eq) {
  const P = partie; P.etat = 'fini'; phase('fini'); over = eq === P.camp ? 0 : 1; garde('shuffleboard-partie', null); table.jetons.forEach(j => { j.isVisible = false; });
  if (P.mode === 'serie') { const R0 = records(), k = cleRecord(P.r), av = R0[k] || 0; P.record = Math.max(av, P.s[0]); P.battu = P.s[0] > av; if (P.battu) { R0[k] = P.s[0]; garde('shuffleboard-records', R0); } say(P.battu ? 'Nouveau record !' : pluriel(P.s[0], 'point'), P.battu ? pluriel(P.s[0], 'point') + ' sur la série' : `ton record est à ${av}`, 2.6); snd.final(P.battu ? 0 : 2); if (P.battu) { Verdict.rendre({ d: 0, genre: 'record' }); reagir(); } }
  else { const id = net.on ? 'duo' + net.code : cfg.style + cfg.level; if (carnet.table !== id) { carnet.table = id; carnet.manches = [0, 0]; } carnet.manches[over]++; const R = Verdict.rendre({ d: over, moi: P.s[P.camp], lui: P.s[1 - P.camp], style: cfg.style, sansDit: net.on, nom: who() }); say(R.mot, R.cite || R.phrase, 3, over ? COL.rose : COL.mint); snd.final(over); reagir(); if (net.on) net.save(); }
  pulseAll(0.6, 150); drawDom(); clearTimeout(finir.h); const scene3D = P.mode !== 'serie' || P.battu; finir.h = setTimeout(() => { if (state !== 'jeu' || P.etat !== 'fini') return; scene3D ? FINALE.jouer(over === 0 || P.mode === 'serie', toMenu) : toMenu(); }, scene3D ? 900 : 2800);
}

/* ---------- le geste de l'adversaire ---------- */
function jouerGant(i, t) {
  const v = vis[i], sp = Math.hypot(t.vx, t.vu), dx = t.vx / sp, dz = -t.vu / sp, E = 0.38, x0 = t.x - dx * E, z0 = -t.u - dz * E, g = H - 0.005, G = [], suit = p => { if (v.tenu === 'gant') { v.x = p.x; v.y = Math.max(0, p.y - g); v.z = p.z; } };
  const c = v.a ? null : [v.x, v.y, v.z], [rx, ry, rz] = c || lieuReserve(i);
  G.push({ d: 0.55, f: gants.vers(rx, ry + g + 0.07, rz, 0.04) }, { d: 0.16, f: gants.vers(rx, ry + g, rz), fait: () => { v.a = v.c = null; v.tenu = 'gant'; snd.leve(monde(v)); } }, { d: 0.62, f: gants.vers(x0 - dx * 0.02, g, z0 - dz * 0.02, 0.12), suit, fait: () => snd.pose(monde(v), 0.8) });
  const rec = 0.06 + Math.random() * 0.03; G.push({ d: 0.42 + Math.random() * 0.3, f: gants.vers(x0 - dx * 0.02, g, z0 - dz * 0.02), suit }, { d: 0.34, f: gants.vers(x0 - dx * rec, g, z0 - dz * rec), suit });
  const D = E + rec; G.push({ d: 2 * D / sp, f: k => [x0 + dx * (D * k * k - rec), g, z0 + dz * (D * k * k - rec)], suit, fait: () => lancer(i, t) });
  G.push({ d: 0.40, f: k => { const u = 1 - (1 - k) * (1 - k); return [t.x + dx * 0.17 * u, g + 0.06 * u * u, -t.u + dz * 0.17 * u]; } }, { d: 0.50, f: gants.vers(0.34, 0.24, 0.62) }); gants.geste(G);
}
function derouler(dt) {
  const P = partie; if (P.etat !== 'jeu' && P.etat !== 'demo') return; P.t += dt; const vite = film.vite && !net.on ? 2.5 : 1; if (vite > 1 && P.phase !== 'glisse') P.t += dt * (vite - 1);
  if (P.phase === 'range') { if (P.t > 0.95) prochain(); }
  else if (P.phase === 'pense') { cerveau.penser(); if (cerveau.r && cerveau.i === P.n && P.t > (P.mode === 'demo' ? 0.5 : 0.35) && !gants.occupe) { const t = cerveau.r; cerveau.r = null; if (P.mode === 'demo') { const i = P.n, v = vis[i]; phase('pose'); glisserVers(v, t.x, 0, -0.30, { d: 0.45, h: 0.10, fin: () => { if (partie.phase === 'pose') lancer(i, { ...t, u: 0.30, vx: t.vx, vu: Math.sqrt(t.vu * t.vu + 2 * cire() * 0.30), x: t.x - t.vx / t.vu * 0.30 }); } }); } else { phase('geste'); jouerGant(P.n, t); } } }
  else if (P.phase === 'vise') { if (attenteTir) { const m = attenteTir; attenteTir = null; recevoirTir(m); } }
  else if (P.phase === 'glisse') glisse(dt);
  else if (P.phase === 'attend') { const der = P.n >= 8; if (P.t > (der ? 0.9 : film.vite ? 0.35 : 0.95)) der ? compter() : prochain(); }
  else if (P.phase === 'compte') compte(dt);
}

/* ---------- garder et retrouver une partie ---------- */
function etat() { // l'état au repos : pendant la glisse, on donne directement l'arrivée, que les deux appareils calculent pareil
  const P = partie, Q = M.copie(P.P); let n = P.n; if (P.phase === 'glisse' && P.etat === 'jeu') { M.jusquauBout(Q, F(), cire()); if (Q[n].etat === TABLE && Q[n].u < DEPART) Q[n].etat = TOMBE; n++; }
  return { mode: P.mode, etat: P.etat, s: P.s, n, un: P.un, manche: P.manche, camp: P.camp, r: P.r, p: Q.map(q => [q.etat, q.x, q.u, q.a]), manches: carnet.manches, der: debut.der };
}
function sauver() { if (net.on) return net.save(); if (state === 'accueil' || partie.mode !== 'solo') return; const e = etat(); garde('shuffleboard-partie', partie.etat === 'jeu' && (e.n || e.manche > 1) ? { ...e, style: cfg.style, level: cfg.level } : null); }
function charger(q) { // rend faux si l'état est illisible
  if (!q || !Array.isArray(q.p) || q.p.length !== 8 || !Array.isArray(q.s) || !(q.n >= 0 && q.n <= 8)) return false; const r = reglesOk(q.r); if (Object.keys(r).length !== REGLES.length) return false;
  vider(); const P = partie; P.etat = 'idle'; regler(r); Object.assign(P, { mode: q.mode === 'duo' ? 'duo' : 'solo', camp: q.camp ? 1 : 0, un: q.un ? 1 : 0, s: q.s.map(x => num(+x, 0, 99) | 0), manche: num(+q.manche, 1, 999) | 0, n: q.n | 0, etat: 'jeu', compte: null, der: null }); over = null; camper();
  P.P = q.p.map((e, i) => { const p = M.palet(equipe(i)); p.etat = [0, 1, 2].includes(e[0]) ? e[0] : 0; p.x = num(+e[1], -1, 1); p.u = num(+e[2], -1, 9); p.a = num(+e[3], -1e4, 1e4); return p; }); vis.forEach((v, i) => { v.eq = P.P[i].eq; v.la = true; }); poserTout(); $('jeu').classList.remove('seul'); if (P.n >= 8) phase('attend'); else prochain(); boardDirty = true; return true;
}

/* ---------- question posée au joueur ---------- */
let choix = null;
function demander(titre, sous, liste) { choix = { titre, sous, liste }; $('c-titre').textContent = titre; $('c-sous').textContent = sous; $('c-sous').hidden = !sous; $('c-liste').replaceChildren(...liste.map(([l, f], i) => { const b = document.createElement('button'); b.type = 'button'; b.id = 'choix-' + i; b.textContent = l; b.onclick = () => repondreChoix(f); return b; })); $('choix').hidden = false; document.body.classList.add('question'); if (xrOn) showPanel('choix'); drawDom(); }
function fermerChoix() { if (!choix) return; choix = null; $('choix').hidden = true; document.body.classList.remove('question'); if (panel.kind === 'choix') hidePanel(); }
function repondreChoix(f) { fermerChoix(); f(); }
function abandonner() { if (partie.etat !== 'jeu' || partie.mode === 'serie') return; demander('Abandonner ?', net.on ? nomAmi() + ' gagne la partie.' : who() + ' gagne la partie.', [['Oui, j’abandonne', () => { if (state === 'menu') { state = 'jeu'; hidePanel(); } if (net.on) net.tell({ k: 'abandon' }); vider(); finir(1 - partie.camp); }], ['Non', () => { if (state === 'menu') { drawDom(); if (xrOn) showPanel('menu'); } }]]); }

/* ============================================================
   TENIR ET LANCER
   La main (ou le doigt) pousse le palet à plat sur la planche.
   Il part quand on l'ouvre, ou tout seul à la ligne de lancer.
   ============================================================ */
let prise = null, loin = false; // loin : on regarde le bout de la table avant de lancer
function saisir(par, x, u) { if (!aMoi() || prise) return false; const v = actif(), p = partie.P[partie.n]; v.a = null; v.tenu = 'moi'; prise = { par, dx: p.x - x, du: p.u - u, S: [], a0: null }; loin = false; snd.leve(monde(v)); drawHud(); return true; }
function pousser(x, u, t, lacet) { // x, u : position brute de la main, en secondes t. Rend vrai si le palet est parti.
  const q = prise, p = partie.P[partie.n], v = actif(), W = F().W / 2 - R - 0.001; if (!aMoi()) { poserIci(); return true; } x += q.dx; u += q.du; q.S.push([t, x, u]); while (q.S.length > 2 && t - q.S[0][0] > 0.40) q.S.shift();
  if (lacet !== undefined) { if (q.a0 !== null) { let d = lacet - q.a0; d = Math.atan2(Math.sin(d), Math.cos(d)); p.a += d; q.w = (q.w || 0) * 0.7 + d * 0.3; } q.a0 = lacet; }
  p.x = clamp(x, -W, W); p.u = clamp(u, R + 0.002, DEPART); v.x = p.x; v.y = 0; v.z = -p.u; const [, vu] = vitesse(0); snd.glisse(monde(v), Math.min(1.5, Math.hypot(...vitesse(0)))); if (u >= DEPART && vu > 0.22) return lacher(0); return false;
}
function vitesse(retard) { // pente des derniers instants : la force sur 90 ms, l'angle sur 160 ms
  const S = prise.S, t1 = S.length ? S[S.length - 1][0] - retard : 0, pente = d => { const A = S.filter(s => s[0] <= t1), N = A.filter(s => t1 - s[0] <= d), L = N.length < 3 ? A.slice(-3) : N; if (L.length < 3) return [0, 0]; let mt = 0, mx = 0, mu = 0; for (const s of L) { mt += s[0]; mx += s[1]; mu += s[2]; } mt /= L.length; mx /= L.length; mu /= L.length; let a = 0, b = 0, c = 0; for (const s of L) { const d = s[0] - mt; a += d * d; b += d * (s[1] - mx); c += d * (s[2] - mu); } return a > 1e-9 ? [b / a, c / a] : [0, 0]; };
  const [, vu] = pente(0.09), [lx, lu] = pente(0.16); return [lu > 0.05 ? vu * clamp(lx / lu, -1, 1) : 0, vu];
}
function lacher(retard) {
  if (!prise) return true; const p = partie.P[partie.n], [vx, vu] = vitesse(retard), w = prise.w || 0; if (vu < 0.22) { poserIci(); return true; }
  const g = prise.par === 'doigt' ? 0.58 : 1, [x, u] = M.doser(vx * g, vu * g, p.u, F(), cire(), cfg.aide); return partir({ x: p.x, u: p.u, vx: x, vu: u, w: clamp(w * 40 - x * 2, -14, 14) });
}
function partir(t) {
  const i = partie.n, p = partie.P[i]; prise = null; vibre(18); pulseAll(0.5, 25);
  if (net.on) net.tell({ k: 'tir', m: partie.manche, n: i, t: [t.x, t.u, t.vx, t.vu, t.w], a: p.a, s: partie.s, p: partie.P.map(q => [q.etat, q.x, q.u, q.a]) }); lancer(i, t); return true;
}
function poserIci() { const v = actif(); if (prise && prise.u0 !== undefined) { partie.P[partie.n].u = prise.u0; v.z = -prise.u0; } VISE.vue = null; prise = null; snd.glisse(null, 0); if (v && v.tenu === 'moi') { v.tenu = ''; snd.pose(monde(v), 0.5); } drawHud(); }
/* À l'écran : on tire en arrière, on vise, on lâche. dx, dy : chemin du doigt en pixels depuis l'appui. */
const VISE = { t: 0, a: 0, vue: null, dep: 0 };
function viser(dx, dy) {
  const q = prise, p = partie.P[partie.n], v = actif(), port = clamp(innerHeight * 0.32, 180, 290); if (!aMoi()) return poserIci(); q.mode = 'vise'; q.brut = [clamp((dy - 12) / port, 0, 1), clamp(-dx / port, -1, 1) * 0.24]; if (q.u0 === undefined) { q.u0 = p.u; q.t0 = performance.now(); } majVise();
  const cran = Math.floor(VISE.t * 14); if (cran !== q.cran) { if (q.cran !== undefined) vibre(4); q.cran = cran; }
  v.y = 0;
}
function majVise() { // la main se fatigue : après une seconde, la visée se met à flotter doucement, et on le voit
  const q = prise; if (!q || q.mode !== 'vise') return; const p = partie.P[partie.n], v = actif(), s = (performance.now() - q.t0) / 1000, amp = [0, 0.024, 0.006][cfg.aide] * clamp((s - 1) / 2, 0, 1); VISE.t = clamp(q.brut[0] + (q.brut[0] > 0.04 ? Math.sin(s * 2.3) * amp : 0), 0, 1); VISE.a = q.brut[1] + Math.sin(s * 1.7 + 1) * amp * 0.22;
  p.u = Math.max(R + 0.004, q.u0 - VISE.t * 0.16); v.x = p.x; v.z = -p.u; VISE.vue = VISE.t > 0.04 ? M.prevision(partie.P, partie.n, M.tirer(VISE.t, VISE.a, p.x, p.u, F(), cire()), F(), cire()) : null; boardDirty = true;
}
function tirerVise() { const q = prise, p = partie.P[partie.n]; majVise(); if (VISE.t <= 0.04) return poserIci(); const t = M.tirer(VISE.t, VISE.a, p.x, p.u, F(), cire()); VISE.vue = null; partir({ ...t, w: -t.vx * 3 }); }
const direVise = () => { const w = VISE.vue; if (!w) return 'Annuler'; if (w.k === 'choc') return 'Choc'; if (w.k === 'chute') return 'Tombe'; const s = w.u > F().L - R; return s ? 'Suspendu' : w.val ? pluriel(w.val, 'point') : 'Trop court'; };
let attenteTir = null;
function recevoirTir(m) { // le lancer de l'ami : mêmes positions, même vitesse, donc même arrivée
  const P = partie; if (P.etat !== 'jeu' || !Array.isArray(m.t) || !m.t.every(Number.isFinite) || !Array.isArray(m.p) || m.p.length !== 8) return; if (m.m !== P.manche || m.n !== P.n) { if (m.m * 10 + m.n > P.manche * 10 + P.n) attenteTir = m; return; } if (mien(P.n)) return; if (P.phase !== 'vise') { attenteTir = m; return; }
  m.p.forEach((e, i) => { const p = P.P[i]; if (i === m.n) return; p.etat = [0, 1, 2].includes(e[0]) ? e[0] : p.etat; p.x = num(e[1], -1, 1); p.u = num(e[2], -1, 9); p.a = num(e[3], -1e5, 1e5); }); if (Array.isArray(m.s)) P.s = m.s.map(x => num(+x, 0, 99) | 0); const [x, u, vx, vu, w] = m.t, W = F().W / 2; P.P[m.n].a = num(m.a, -1e5, 1e5); lancer(m.n, { x: clamp(x, -W, W), u: clamp(u, 0, DEPART), vx: clamp(vx, -6, 6), vu: clamp(vu, 0, 6), w: clamp(w, -20, 20) });
}

/* ---------- vie de la partie ---------- */
function montrerDemo() { vider(); const P = partie; P.etat = 'idle'; Object.assign(P, { mode: 'demo', camp: 0, un: Math.random() < 0.5 ? 0 : 1, s: [0, 0], manche: 1 }); regler(regles()); over = null; camper(); P.etat = 'demo'; vis.forEach(v => { v.la = false; }); nouvelleManche(); poserTout(); P.t = 0.6; }
function toMenu() { if (state !== 'jeu') return; ficher(''); if (prise) poserIci(); loin = false; if (vue === 'reglages' || vue === 'regles') vue = avant; state = 'menu'; snd.glisse(null, 0); drawDom(); if (xrOn) showPanel('menu'); }
function play(resume, mode) {
  snd.init(); apply(); taire(); hidePanel(); eveil(true); placerArdoise();
  if (net.on) { state = 'jeu'; if (partie.etat !== 'jeu') demarre = true; if (!net.peerReady) say('En attente de ton ami', 'il doit s’installer aussi', 600); drawDom(); boardDirty = true; return; }
  state = 'jeu'; if (!resume || partie.etat !== 'jeu') { const m = mode || (partie.mode === 'serie' ? 'serie' : 'solo'), un = m === 'serie' ? 0 : Math.random() < 0.5 ? 0 : 1; nouvelle(m, 0, un, regles()); say(m === 'serie' ? 'Huit palets' : un ? `${who()} commence` : 'À toi de lancer', m === 'serie' ? 'tous tes points comptent' : '', 1.6); }
  drawDom(); boardDirty = true;
}
function reprendreSauvee() { const q = relis('shuffleboard-partie'); if (!q) return; if (OPTIONS[1].v.some(v => v[0] === q.style)) cfg.style = q.style; if ([0, 1, 2, 3].includes(q.level)) cfg.level = q.level; if (!charger(q)) { garde('shuffleboard-partie', null); montrerDemo(); drawDom(); return; } play(true); }
function pause() { if (state === 'jeu') { if (choix) fermerChoix(); toMenu(); } }
function home() { guide(false); taire(); eveil(false); hidePanel(); snd.glisse(null, 0); clearTimeout(finir.h); if (vue === 'reglages' || vue === 'regles') vue = 'accueil'; if (net.on) { state = 'menu'; drawDom(); return; } state = 'accueil'; if (!xrOn) { table.freeze(false); table.root.position.setAll(0); table.root.rotation.y = 0; table.freeze(true); } montrerDemo(); drawDom(); }
const bilan = () => { const P = partie, c = P.mode === 'serie' ? 0 : P.camp; if (P.mode === 'serie') return [['Total', pluriel(P.s[0], 'point')], ['Record', pluriel(P.record || 0, 'point')], ['Suspendus au bord', `${carnet.sus[0] + carnet.sus[1]}`], ['Tombés', `${carnet.tombes[0] + carnet.tombes[1]}`]]; const [a, b] = carnet.manches; return [['Manches', `${P.manche}`], ['Ta plus belle manche', pluriel(carnet.belle[c], 'point')], ['Suspendus au bord', `${carnet.sus[c]} contre ${carnet.sus[1 - c]}`], ['Palets tombés', `${carnet.tombes[c]} contre ${carnet.tombes[1 - c]}`], ...(a + b > 1 ? [['Parties', `${a} à ${b}`]] : [])]; };
const LOIS = () => [['Quatre palets chacun', 'On lance à tour de rôle, tous du même bout.'], ['Le plus loin marque', 'Seul le camp du palet le plus proche du bout compte ses points, avec ses palets placés devant ceux de l’autre.'], ['De 1 à 4 points', 'Un palet à cheval sur une ligne prend la zone la plus basse.'], [`Suspendu, ${partie.r.sus} points`, 'S’il dépasse du bout de la planche sans tomber.'], ['Trop court ou tombé', 'Il quitte la planche. Tu peux aussi y pousser ceux de l’autre.']];

/* ============================================================
   MANETTES ET MAINS : on saisit le palet, on le pousse, on ouvre.
   ============================================================ */
const mkHand = side => ({ side, src: null, ok: false, main: false, p: new V3(), q: new Q4(), ro: new V3(), rd: new V3(), rq: new Q4(), bout: new V3(), l: new V3(), sq: false, tr: false, b4: false, b5: false, ax: 0, ay: 0, near: false, point: null, ray: null, hot: null, drag: null });
const hands = [mkHand('left'), mkHand('right')], mRay = table.lum('rayon', COL.mint, 0.55), mBout = table.lum('bout', '#fff4d6', 0.9), mAnneau = table.lum('anneau', COL.mint, 0.9);
for (const h of hands) {
  h.point = BABYLON.MeshBuilder.CreateSphere('bout', { diameter: 0.008, segments: 8 }, scene); h.point.material = mBout; h.point.isVisible = false; h.point.isPickable = false;
  h.ray = BABYLON.MeshBuilder.CreateCylinder('rayon', { height: 1, diameterTop: 0.0012, diameterBottom: 0.004, tessellation: 8 }, scene); h.ray.bakeTransformIntoVertices(BABYLON.Matrix.Translation(0, 0.5, 0)); h.ray.material = mRay; h.ray.isVisible = false; h.ray.isPickable = false; h.ray.rotationQuaternion = new Q4();
}
const appel = BABYLON.MeshBuilder.CreateTorus('appel', { diameter: 1, thickness: 0.05, tessellation: 40 }, scene); appel.material = mAnneau; appel.parent = table.top; appel.isVisible = false; appel.isPickable = false; // anneau autour du palet à lancer
function pulse(h, a, ms) { const g = h.src && h.src.gamepad, act = g && g.hapticActuators && g.hapticActuators[0]; if (act && act.pulse) try { act.pulse(clamp(a, 0, 1), ms); } catch (e) { } }
function pulseAll(a, ms) { if (state === 'accueil') return; for (const h of hands) pulse(h, a, ms); }
const doigt = (f, src, n, ref) => { const j = src.hand && src.hand.get(n), p = j && f.getJointPose && f.getJointPose(j, ref); return p ? p.transform.position : null; };
function readPads(frame, ref) {
  for (const h of hands) { h.ok = false; h.src = null; }
  for (const src of frame.session.inputSources) {
    if (src.handedness === 'none') continue; const h = hands[src.handedness === 'left' ? 0 : 1], sq0 = h.sq, tr0 = h.tr; h.src = src; h.main = !!src.hand; h.ax = h.ay = 0; h.aDown = h.bDown = false;
    const a = frame.getPose(src.targetRaySpace, ref); if (a) { const p = a.transform.position, m = a.transform.matrix, o = a.transform.orientation; h.ro.set(p.x, p.y, p.z); h.rd.set(-m[8], -m[9], -m[10]); h.rq.set(o.x, o.y, o.z, o.w); }
    if (h.main) { // mains nues : pincer pour prendre
      const p = doigt(frame, src, 'thumb-tip', ref), i = doigt(frame, src, 'index-finger-tip', ref); if (!p || !i) continue; const d = Math.hypot(p.x - i.x, p.y - i.y, p.z - i.z); h.bout.set((p.x + i.x) / 2, (p.y + i.y) / 2, (p.z + i.z) / 2); h.p.copyFrom(h.bout); h.sq = h.tr = sq0 ? d < 0.034 : d < 0.020; h.ok = true; h.ray0 = !!a; mesMains.lire(+(h.side === 'right'), frame, src.hand, ref);
    } else {
      const g = src.gripSpace && frame.getPose(src.gripSpace, ref); if (!g || !a) continue; const p = g.transform.position; h.p.set(p.x, p.y, p.z); h.bout.copyFrom(h.ro).addInPlaceFromFloats(h.rd.x * 0.035, h.rd.y * 0.035, h.rd.z * 0.035); h.ok = h.ray0 = true;
      const b = src.gamepad ? src.gamepad.buttons : [], val = i => b[i] ? b[i].value || +b[i].pressed : 0, dn = i => !!(b[i] && b[i].pressed), v = Math.max(val(1), val(0)); h.sq = sq0 ? v > 0.45 : v > 0.55; h.tr = val(0) > 0.5; h.aDown = dn(4) && !h.b4; h.b4 = dn(4); h.bDown = dn(5) && !h.b5; h.b5 = dn(5); const x = src.gamepad ? src.gamepad.axes : []; h.ax = Math.abs(x[2] || 0) > 0.15 ? x[2] : 0; h.ay = Math.abs(x[3] || 0) > 0.15 ? x[3] : 0;
    }
    h.sqDown = h.sq && !sq0; h.trDown = h.tr && !tr0;
  }
  for (const h of hands) if (!h.ok) { h.sq = h.tr = h.sqDown = h.trDown = false; }
}
// du monde vers la planche (la table ne tourne que sur elle-même)
function versPlateau(p, o, dir) { const r = table.root, a = r.rotation.y, c = Math.cos(a), s = Math.sin(a), dx = dir ? p.x : p.x - r.position.x, dz = dir ? p.z : p.z - r.position.z; o.set(c * dx - s * dz, dir ? p.y : p.y - r.position.y - H_TABLE, s * dx + c * dz); return o; }
const _o = new V3(), _d = new V3();
function tenirAR(h, now) {
  const l = versPlateau(h.bout, h.l), t = now / 1000;
  if (prise && prise.par === h) { // la main pousse le palet
    if (!h.sq) return void lacher(h.main ? 0.03 : 0.015); if (l.y > 0.24 || l.y < -0.20) return poserIci(); versPlateau(h.rd, _d, true); if (pousser(l.x, -l.z, t, Math.atan2(-_d.x, -_d.z))) return; const v = vitesse(0); pulse(h, 0.04 + Math.min(0.35, Math.hypot(v[0], v[1]) * 0.22), 14); return;
  }
  let pres = false; if (aMoi() && !prise) { const v = actif(); pres = Math.hypot(l.x - v.x, l.z - v.z) < 0.10 && l.y > -0.07 && l.y < 0.15; } if (pres && !h.near) pulse(h, 0.12, 10); h.near = pres;
  if (pres && h.sqDown && saisir(h, l.x, -l.z)) { prise.par = h; pulse(h, 0.45, 18); }
}
function rayon(h, L) { h.ray.isVisible = true; h.ray.position.copyFrom(h.ro); h.ray.scaling.y = L; Q4.FromUnitVectorsToRef(V3.UpReadOnly, _d.copyFrom(h.rd).normalize(), h.ray.rotationQuaternion); }

/* ---------- placement dans la pièce : le bord du lanceur vient devant toi ---------- */
function placeFront() { const c = xr.baseExperience.camera, f = c.getForwardRay().direction, l = Math.hypot(f.x, f.z) || 1, fx = f.x / l, fz = f.z / l; table.root.position.set(c.position.x + fx * 0.46, 0, c.position.z + fz * 0.46); table.root.rotation.y = Math.atan2(-fx, -fz); }
function place(dt) {
  const R0 = table.root;
  for (const h of hands) {
    if (!h.ok) { h.drag = null; continue; } const yaw = Math.atan2(-h.rd.x, -h.rd.z);
    if (h.sq && !h.hot && !hands.some(o => o !== h && o.drag)) {
      if (!h.drag) h.drag = { x: h.p.x, z: h.p.z, yaw, rx: R0.position.x, rz: R0.position.z, a: R0.rotation.y }; const d = h.drag; let a = h.main ? 0 : yaw - d.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); const ox = d.rx - d.x, oz = d.rz - d.z, c = Math.cos(a), s = Math.sin(a);
      R0.position.x = h.p.x + c * ox + s * oz; R0.position.z = h.p.z - s * ox + c * oz; R0.rotation.y = d.a + a; break;
    } h.drag = null; const f = xr.baseExperience.camera.getForwardRay().direction, l = Math.hypot(f.x, f.z) || 1, fx = f.x / l, fz = f.z / l;
    if (h.side === 'left') { R0.position.x += (-fz * h.ax - fx * h.ay) * dt * 0.7; R0.position.z += (fx * h.ax - fz * h.ay) * dt * 0.7; } else { R0.rotation.y -= h.ax * dt * 1.0; R0.position.y = clamp(R0.position.y - h.ay * dt * 0.2, -0.30, 0.25); }
  }
}
function placed() { table.freeze(true); pulseAll(0.4, 30); if (attente) { const f = attente; attente = null; f(); } else { state = 'menu'; showPanel('menu'); drawDom(); } }
let attente = null;

/* ============================================================
   PANNEAU 3D ET ARDOISE
   ============================================================ */
function mkPanel(name, w, h, pw, ph) {
  const m = BABYLON.MeshBuilder.CreatePlane(name, { width: w, height: h, sideOrientation: BABYLON.Mesh.DOUBLESIDE }, scene), t = new BABYLON.DynamicTexture(name, { width: pw, height: ph }, scene, true), mt = new BABYLON.StandardMaterial(name, scene);
  t.hasAlpha = true; mt.diffuseTexture = t; mt.emissiveTexture = t; mt.opacityTexture = t; mt.disableLighting = true; mt.emissiveColor = BABYLON.Color3.White(); mt.diffuseColor = BABYLON.Color3.Black(); mt.specularColor = BABYLON.Color3.Black(); mt.imageProcessingConfiguration = new BABYLON.ImageProcessingConfiguration(); m.material = mt; m.parent = table.top; m.isVisible = false; m.isPickable = false; return { m, t, w, h, pw, ph, g: t.getContext(), btn: [], kind: '' };
}
const panel = mkPanel('panneau', 0.72, 0.564, 1200, 940), board = mkPanel('ardoise', 1.10, 0.44, 1300, 520);
panel.m.position.set(0, 0.52, -0.62); panel.m.rotation.x = -0.12;
function placerArdoise() { const L = F().L, k = 0.8 + L * 0.11; board.m.position.set(0, 0.24 + 0.22 * k, -L - 0.32); board.m.rotation.x = -0.10; board.m.scaling.setAll(k); }
const FONT = 'Jost, Futura, system-ui, sans-serif', AFFICHE = '"Abril Fatface", Didot, Georgia, serif', EMAIL = { vert: '#133a2b', vert2: '#245843', creme: '#f4ecd8', doux: '#b9c9ba', encre: '#12281e', filet: 'rgba(244,236,216,.34)' };
const camps = () => { const c = [['#a3222a', '#fff4e6'], ['#1f4f9f', '#eef4ff']]; return partie.camp ? [c[1], c[0]] : c; };
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function text(g, s, x, y, size, w = 400, c = EMAIL.creme, al = 'left', f = FONT, max) { g.font = `${w} ${size}px ${f}`; g.fillStyle = c; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, x, y, max); }
function wrap(g, s, x, y, w, size, lh, c) { g.font = `400 ${size}px ${FONT}`; let l = ''; for (const m of (s || '').split(' ')) { if (g.measureText(l + m).width > w && l) { text(g, l, x, y, size, 400, c); y += lh; l = ''; } l += m + ' '; } if (l) text(g, l, x, y, size, 400, c); }
function button(P, x, y, w, h, label, on, fn, strong, sub) {
  const g = P.g, id = label + x + y, hot = hands.some(o => o.hot && o.hot.id === id), full = strong || on; rr(g, x, y, w, h, 12); g.fillStyle = full ? (hot ? '#ffffff' : EMAIL.creme) : hot ? EMAIL.vert2 : 'rgba(0,0,0,0)'; g.fill(); if (!full) { g.lineWidth = 2; g.strokeStyle = EMAIL.filet; g.stroke(); } const c = full ? EMAIL.encre : EMAIL.creme;
  if (sub) { text(g, label, x + 24, y + h * 0.36, 46, 400, c, 'left', AFFICHE); text(g, sub, x + 24, y + h * 0.72, 28, 400, full ? '#3d5247' : EMAIL.doux); } else text(g, label, x + w / 2, y + h / 2 + 2, strong ? 42 : 32, full ? 600 : 400, c, 'center', FONT, w - 18); P.btn.push({ x, y, w, h, fn, id });
}
function backdrop(P) { const g = P.g; g.clearRect(0, 0, P.pw, P.ph); rr(g, 3, 3, P.pw - 6, P.ph - 6, 26); g.fillStyle = EMAIL.vert; g.fill(); rr(g, 19, 19, P.pw - 38, P.ph - 38, 16); g.lineWidth = 3; g.strokeStyle = EMAIL.filet; g.stroke(); P.btn = []; }
/* Le bout de la table vu de dessus, pour l'écran et pour l'ardoise. */
function dessinerCarte(g, x, y, w, h) {
  const f = F(), prof = 0.80, larg = f.W + 2 * RIGOLE, k = Math.min(w / larg, h / (prof + RIGOLE)), X = x + (w - larg * k) / 2, Y = y + (h - (prof + RIGOLE) * k) / 2, px = v => X + (v + larg / 2) * k, py = u => Y + (f.L + RIGOLE - u) * k; g.save(); rr(g, X, Y, larg * k, (prof + RIGOLE) * k, 10); g.clip();
  g.fillStyle = '#143a29'; g.fillRect(X, Y, larg * k, (prof + RIGOLE) * k); g.fillStyle = '#dcb473'; g.fillRect(px(-f.W / 2), py(f.L), f.W * k, (prof + RIGOLE) * k); ['rgba(22,69,47,.20)', 'rgba(179,38,46,.16)', 'rgba(201,140,30,.22)'].forEach((c, i) => { g.fillStyle = c; g.fillRect(px(-f.W / 2), py(f.L - i * M.ZONE), f.W * k, M.ZONE * k); });
  g.fillStyle = '#4a2410'; for (const u of [1, 2, 3]) g.fillRect(px(-f.W / 2), py(f.L - u * M.ZONE) - 1, f.W * k, 2); if (f.ligne <= prof) { g.fillStyle = '#b3262e'; g.fillRect(px(-f.W / 2), py(f.L - f.ligne) - 2, f.W * k, 3); }
  for (const [s, u] of [['4', 0.5], ['3', 1.5], ['2', 2.5], ['1', 4]]) text(g, s, px(0), py(f.L - u * M.ZONE) + 1, 0.085 * k, 400, 'rgba(74,36,16,.55)', 'center', AFFICHE);
  partie.P.forEach((p, i) => { const v = vis[i], u = -v.z; if (p.etat === RESERVE || u < f.L - prof - R) return; g.globalAlpha = p.etat === TOMBE ? 0.45 : 1; g.beginPath(); g.arc(px(v.x), py(u), R * k, 0, 7); g.fillStyle = '#f2f3f5'; g.fill(); g.beginPath(); g.arc(px(v.x), py(u), R * k * 0.80, 0, 7); g.fillStyle = EQUIPE[p.eq].hex; g.fill(); if (p.eq) { g.beginPath(); g.arc(px(v.x), py(u), R * k * 0.40, 0, 7); g.lineWidth = Math.max(1.5, R * k * 0.17); g.strokeStyle = '#f4ecd8'; g.stroke(); } else { g.beginPath(); g.arc(px(v.x), py(u), R * k * 0.30, 0, 7); g.fillStyle = '#f4ecd8'; g.fill(); } g.globalAlpha = 1; });
  if (viseG && cfg.aide > 0 && VISE.vue) { const w = VISE.vue, X1 = px(w.x), Y1 = py(w.u); g.beginPath(); g.arc(X1, Y1, R * k, 0, 7); g.fillStyle = w.k === 'chute' ? 'rgba(179,38,46,.45)' : 'rgba(255,255,255,.65)'; g.fill(); g.lineWidth = 4; g.strokeStyle = w.k === 'chute' ? '#7a1f22' : EQUIPE[equipe(partie.n)].hex; g.stroke(); }
  g.restore();
}
const restants = c => partie.P.filter((p, i) => p.etat === RESERVE && (partie.mode === 'serie' || p.eq === c)).length, scoreVu = c => partie.s[c] + (partie.compte && partie.compte.eq === c ? partie.compte.L.slice(0, partie.vu).reduce((a, l) => a + l[1], 0) : 0);
const infoElan = () => { const d = partie.der; return d ? `élan ${d.v.toFixed(2).replace('.', ',')} m/s` : ''; };
let page = 'menu';
function dessiner() { ({ menu: drawMenu, placement: drawPlacement, choix: drawChoix })[panel.kind] && ({ menu: drawMenu, placement: drawPlacement, choix: drawChoix })[panel.kind](); }
function drawMenu() {
  const P = panel, g = P.g, Mg = 60, W = P.pw - Mg * 2, vif = partie.etat === 'jeu', fini = partie.etat === 'fini', solo = partie.mode === 'serie'; backdrop(P); const opt = k => OPTIONS.find(o => o.k === k), retour = () => button(P, P.pw - Mg - 210, 52, 210, 76, 'Retour', false, () => { page = 'menu'; dessiner(); });
  const row = (o, y, h = 68, x0 = 380) => { text(g, o.label, Mg, y + h / 2, 32, 400, EMAIL.doux, 'left', FONT, x0 - Mg - 16); const ww = P.pw - Mg - x0, n = o.v.length, bw = (ww - (n - 1) * 10) / n; o.v.forEach((v, i) => button(P, x0 + i * (bw + 10), y, bw, h, v[1], cfg[o.k] === v[0], () => setOpt(o.k, v[0]))); };
  if (page === 'reglages') { text(g, 'Réglages', Mg, 92, 66, 400, EMAIL.creme, 'left', AFFICHE); retour(); const L = options().filter(o => !AVANT.includes(o.k)), p = Math.min(92, 640 / L.length); let y = 172; for (const o of L) { row(o, y, Math.min(68, p - 10), 470); y += p; } button(P, P.pw - Mg - 330, P.ph - 130, 330, 80, 'Règles du jeu', false, () => { page = 'regles'; dessiner(); }); if (perf.fps) text(g, `${perf.fps} images/s`, Mg, P.ph - 66, 28, 400, EMAIL.doux); P.t.update(); return; }
  if (page === 'regles') { text(g, 'Règles du jeu', Mg, 92, 66, 400, EMAIL.creme, 'left', AFFICHE); retour(); LOIS().forEach(([a, b], i) => { const y = 192 + i * 132 + (i > 1 ? 44 : 0); g.fillStyle = EMAIL.filet; g.fillRect(Mg, y - 38, W, 1.5); text(g, a, Mg, y, 40, 600); wrap(g, b, Mg, y + 48, W, 32, 40, EMAIL.doux); }); P.t.update(); return; }
  text(g, fini && solo ? (partie.battu ? 'Record !' : pluriel(partie.s[0], 'point')) : over !== null ? motFin() : vif ? 'Pause' : net.on ? 'Table ' + net.code : 'Shuffleboard', Mg, 98, 78, 400, EMAIL.creme, 'left', AFFICHE); let y = 178; const [cA, cB] = camps(), go = P.ph - 160;
  if ((net.on || vif || fini) && !solo) { const w = (W - 14) / 2, h = net.on ? 180 : 140; [[cA, 'Toi', partie.s[partie.camp], 'Installe-toi'], [cB, who(), partie.s[1 - partie.camp], net.cut ? 'Liaison coupée' : net.peerReady ? 'Prêt, il t’attend' : 'S’installe']].forEach((t, i) => { const x = Mg + i * (w + 14), mid = y + h / 2; rr(g, x, y, w, h, 12); g.fillStyle = t[0][0]; g.fill(); text(g, t[1], x + 32, net.on ? mid - 28 : mid, 60, 400, t[0][1], 'left', AFFICHE); if (net.on) text(g, t[3], x + 32, mid + 44, 34, 400, t[0][1]); if (vif || fini) text(g, `${t[2]}`, x + w - 32, mid + 4, 96, 400, t[0][1], 'right', AFFICHE); }); y += h + 28; }
  if (fini) { for (const [l, v] of bilan()) { text(g, l, Mg, y + 26, 34, 400, EMAIL.doux); text(g, v, P.pw - Mg, y + 26, 38, 600, EMAIL.creme, 'right'); g.fillStyle = EMAIL.filet; g.fillRect(Mg, y + 52, W, 1.5); y += 62; } y += 24; if (y < go - 90 && !(net.on && !net.host)) row(opt('format'), y); }
  else if (vif) { text(g, solo ? `Lancer ${Math.min(8, partie.n + 1)} sur 8` : `Manche ${partie.manche}, match en ${partie.r.points}`, Mg, y + 30, 42); y += 84; const L = [...(solo ? [] : [['Abandonner', abandonner]]), ['Règles du jeu', () => { page = 'regles'; dessiner(); }]], w = (W - 14 * (L.length - 1)) / L.length; L.forEach(([l, f], i) => button(P, Mg + i * (w + 14), y, w, 96, l, false, f)); y += 130; if (net.on) text(g, voix.err ? 'Micro refusé. Quitte l’AR pour l’autoriser.' : 'La partie reprend quand vous êtes là tous les deux.', Mg, y + 20, 34, 400, EMAIL.doux); }
  else if (!net.on) { const o = opt('style'), bw = (W - 14) / 2; o.v.forEach((v, i) => button(P, Mg + (i % 2) * (bw + 14), y + (i >> 1) * 124, bw, 110, v[1], cfg.style === v[0], () => setOpt('style', v[0]), false, v[2])); y += 262; for (const k of ['level', 'points', 'format']) { row(opt(k), y); y += 84; } }
  else { if (net.host) for (const k of ['points', 'format']) { row(opt(k), y); y += 84; } text(g, voix.err ? 'Micro refusé. Quitte l’AR pour l’autoriser.' : net.host ? 'La partie démarre quand vous êtes prêts tous les deux.' : nomAmi() + ' règle la table. La partie démarre à deux.', Mg, y + 26, 34, 400, EMAIL.doux); }
  button(P, Mg, go, 290, 104, vif ? 'Reprendre' : net.on ? 'Je suis prêt' : fini ? (solo ? 'Encore' : 'Revanche') : 'Jouer', false, () => play(vif, vif || fini ? undefined : 'solo'), true); let x = Mg + 302;
  const small = [...(net.on ? [[voix.mic ? 'Micro ouvert' : 'Micro coupé', 210, () => voix.toggle()]] : fini ? [['Changer', 170, () => { vider(); partie.mode = 'solo'; partie.etat = 'idle'; over = null; partie.P = []; montrerTout(); drawMenu(); drawDom(); }]] : vif ? [['Recommencer', 210, () => play(false)]] : [['Record', 170, () => play(false, 'serie')]]), ['Réglages', 170, () => { page = 'reglages'; dessiner(); }], ['Déplacer', 170, () => { table.freeze(false); state = 'placement'; showPanel('placement'); }], ['Quitter', 0, () => xr.baseExperience.exitXRAsync()]];
  for (const [l, w, f] of small) { const ww = w || P.pw - Mg - x; button(P, x, go, ww, 104, l, false, f); x += ww + 12; } P.t.update();
}
function drawPlacement() {
  const P = panel, g = P.g, o = OPTIONS.find(o => o.k === 'format'), libre = !enMatch() && !(net.on && !net.host), bw = (P.pw - 148) / 3; backdrop(P); text(g, 'Place la table', 60, 98, 74, 400, EMAIL.creme, 'left', AFFICHE);
  if (libre) o.v.forEach((v, i) => button(P, 60 + i * (bw + 14), 160, bw, 118, v[1], cfg.format === v[0], () => { setOpt('format', v[0]); table.freeze(false); }, false, ['pour un salon', 'table de café', 'la vraie longueur'][i])); else text(g, `Table de ${o.v.find(v => v[0] === partie.r.format)[1]}`, 60, 218, 42, 400, EMAIL.doux);
  [['Gâchette ou pincement', 'la table suit ta main'], ['Stick gauche', 'avancer, reculer, décaler'], ['Stick droit', 'tourner, monter, descendre'], ['Trop long pour la pièce ?', 'elle peut traverser le mur'], ['Pause, sortie, réglages', 'vise « Menu », ou appuie sur B']].forEach((l, i) => { const y = 342 + i * 76; text(g, l[0], 60, y, 36, 600); text(g, l[1], 560, y, 36, 400, EMAIL.doux); g.fillStyle = EMAIL.filet; g.fillRect(60, y + 37, P.pw - 120, 1.5); });
  button(P, 60, P.ph - 170, P.pw - 120, 112, 'C’est bien placé', false, placed, true); P.t.update();
}
function drawChoix() { const P = panel, g = P.g, c = choix; if (!c) return; backdrop(P); text(g, c.titre, P.pw / 2, 250, 90, 400, EMAIL.creme, 'center', AFFICHE); if (c.sous) text(g, c.sous, P.pw / 2, 350, 42, 400, EMAIL.doux, 'center'); const n = c.liste.length, w = (P.pw - 120 - (n - 1) * 16) / n; c.liste.forEach(([l, f], i) => button(P, 60 + i * (w + 16), 460, w, 190, l, false, () => repondreChoix(f), true)); P.t.update(); }
function showPanel(k) { page = 'menu'; if (!xrOn) return; panel.kind = k; panel.m.isVisible = true; board.m.isVisible = false; for (const h of hands) { h.hot = null; h.drag = null; } dessiner(); }
function hidePanel() { panel.kind = ''; panel.m.isVisible = false; for (const h of hands) { h.ray.isVisible = false; h.hot = null; } }
function pions(g, n, x, y, r, c, sens) { for (let i = 0; i < n; i++) { g.beginPath(); g.arc(x + sens * i * r * 2.7, y, r, 0, 7); g.fillStyle = c; g.fill(); } }
function drawBoard() { // l'ardoise au bout de la table : le score ou le message, et le bout vu de dessus
  const P = board, g = P.g, H0 = P.ph, D = 880; g.clearRect(0, 0, P.pw, H0); rr(g, 4, 4, P.pw - 8, H0 - 8, 30); g.fillStyle = EMAIL.vert; g.fill(); const vif = msg && performance.now() < msg.until, dit = partie.phase === 'vise' && aMoi() && !vif;
  if (vif) { text(g, msg.t, D / 2, msg.sub ? 210 : 260, 130, 400, msg.c, 'center', AFFICHE, D - 80); if (msg.sub) { text(g, msg.sub, D / 2, 350, 54, 400, EMAIL.creme, 'center', FONT, D - 70); } }
  else { msg = null; const [a, b] = camps(), c = partie.camp, seul = partie.mode === 'serie', m = seul ? D : D / 2; g.save(); rr(g, 4, 4, P.pw - 8, H0 - 8, 30); g.clip(); [[a, 'Toi', c, 0], ...(seul ? [] : [[b, who(), 1 - c, m]])].forEach(([q, n, e, x]) => { g.fillStyle = q[0]; g.fillRect(x, 0, m, H0 - 92); text(g, n, x + 40, 74, 62, 400, q[1], 'left', FONT, m - 80); text(g, `${seul && partie.phase !== 'compte' ? M.serie(partie.P, F(), partie.r.sus).pts : scoreVu(e)}`, x + m / 2, 250, 230, 400, q[1], 'center', AFFICHE); pions(g, restants(e), x + 58, 388, 13, q[1], 1); }); g.restore();
    text(g, dit ? 'À toi de lancer' : partie.phase === 'compte' ? 'On compte' : partie.etat === 'jeu' ? (seul ? `Lancer ${Math.min(8, partie.n + 1)} sur 8` : `Manche ${partie.manche}, match en ${partie.r.points}`) : '', 44, H0 - 46, 44, 400, dit ? COL.mint : EMAIL.doux); text(g, infoElan(), D - 30, H0 - 46, 38, 400, EMAIL.doux, 'right'); }
  dessinerCarte(g, D + 16, 26, P.pw - D - 44, H0 - 52); P.t.update();
}
/* le menu du casque, commun aux jeux Ludaro : bouton « Menu », ou B ou Y */
const casque = MenuCasque({
  scene, mains: () => hands, tete: () => xr.baseExperience.camera, pulse, tic: () => snd.tick(false), quitter: () => xr.baseExperience.exitXRAsync(), theme: { fond: EMAIL.vert, fond2: '#1c4a37', texte: EMAIL.creme, doux: EMAIL.doux, filet: EMAIL.filet, fort: EMAIL.creme, surFort: EMAIL.encre, rayon: COL.mint, police: FONT, affiche: AFFICHE, rond: 12 }, panneau: panel.m,
  pret: () => xrOn && !needPlace && !choix && state !== 'accueil', enJeu: () => state === 'jeu', pause, auto: () => state === 'menu' && panel.kind === 'menu' && page === 'menu' && partie.etat === 'jeu',
  occupee: h => !!h.drag || !!(prise && prise.par === h), ou: p => V3.TransformCoordinatesToRef(new V3(-0.56, 0.30, -0.42), table.top.computeWorldMatrix(true), p),
  perte: jeux => net.on && jeux ? `Tu quittes la table et ${nomAmi()} se retrouve seul.` : partie.etat === 'jeu' && partie.mode === 'serie' && jeux ? 'Ta série de huit palets sera perdue.' : '',
  menu: () => {
    const P = partie, vif = P.etat === 'jeu' && state !== 'placement', serie = P.mode === 'serie', va = p => () => { showPanel('menu'); page = p; dessiner(); };
    return {
      titre: vif ? 'Pause' : 'Menu', fort: vif && { t: 'Reprendre', f: () => play(true) },
      infos: vif ? serie ? `Lancer ${Math.min(8, P.n + 1)} sur 8.` : `Toi ${P.s[P.camp]}, ${who()} ${P.s[1 - P.camp]}. Manche ${P.manche}, match en ${P.r.points}.${net.on ? ' La partie reprend quand vous êtes prêts tous les deux.' : ''}` : '',
      liste: [
        ...(vif && !net.on ? [{ t: 'Recommencer', sur: { t: 'Recommencer ?', x: serie ? 'Ta série repart au premier palet.' : 'Le score repart à zéro.', oui: 'Oui, recommencer' }, f: () => play(false) }, { t: serie ? 'Changer de partie' : 'Changer d’adversaire', sur: { t: 'Changer ?', x: 'La partie en cours sera perdue.', oui: 'Oui, changer' }, f: () => { vider(); P.mode = 'solo'; P.etat = 'idle'; over = null; P.P = []; montrerTout(); state = 'menu'; garde('shuffleboard-partie', null); showPanel('menu'); drawDom(); } }] : []),
        vif && net.on && { t: 'Abandonner', f: abandonner }, net.on && { t: voix.mic ? 'Couper le micro' : 'Ouvrir le micro', f: () => { voix.toggle(); return true; } },
        ...(state === 'placement' ? [{ t: 'Remettre devant moi', f: () => { placeFront(); } }] : state === 'menu' ? [{ t: 'Déplacer la table', f: () => { table.freeze(false); state = 'placement'; showPanel('placement'); } }, { t: 'Réglages', f: va('reglages') }, { t: 'Règles du jeu', f: va('regles') }] : [])]
    };
  }
});
const _inv = new BABYLON.Matrix();
function pointPanel() {
  let changed = false; panel.m.computeWorldMatrix(true).invertToRef(_inv);
  for (const h of hands) {
    const prev = h.hot; h.hot = null; let len = 0.3; if (h.ok && h.ray0) { V3.TransformCoordinatesToRef(h.ro, _inv, _o); V3.TransformNormalToRef(h.rd, _inv, _d); const t = -_o.z / _d.z; if (t > 0 && t < 5) { const x = (_o.x + _d.x * t) / panel.w, y = (_o.y + _d.y * t) / panel.h; if (Math.abs(x) < 0.5 && Math.abs(y) < 0.5) { len = t; const px = (x + 0.5) * panel.pw, py = (0.5 - y) * panel.ph; h.hot = panel.btn.find(b => px > b.x && px < b.x + b.w && py > b.y && py < b.y + b.h) || null; } } rayon(h, len); } else h.ray.isVisible = false;
    if ((prev && prev.id) !== (h.hot && h.hot.id)) { changed = true; if (h.hot) pulse(h, 0.1, 6); }
  }
  for (const h of hands) if (h.ok && h.hot && h.trDown) { const f = h.hot.fn; h.sqDown = h.trDown = false; pulse(h, 0.35, 14); snd.tick(false); f(); return; } if (changed) dessiner();
}


/* ============================================================
   SANS CASQUE : on pousse le palet au doigt ou à la souris
   ============================================================ */
const flat = { id: null };
function solSous(x, y) { const r = canvas.getBoundingClientRect(), q = scene.createPickingRay(x - r.left, y - r.top, BABYLON.Matrix.IdentityReadOnly, cam), o = versPlateau(q.origin, _o), d = versPlateau(q.direction, _d, true), t = -o.y / d.y; return d.y < -1e-3 && t > 0 ? [o.x + d.x * t, -(o.z + d.z * t)] : null; }
canvas.addEventListener('pointerdown', e => {
  if (!xrOn && state === 'jeu' && FINALE.on) return FINALE.passer(); if (xrOn || state !== 'jeu' || choix || flat.id !== null) return; ficher('');
  if (!aMoi()) { if (['glisse', 'attend', 'compte', 'pense', 'geste', 'range'].includes(partie.phase) && !net.on) film.vite = true; return; } if (loin) { loin = false; drawHud(); }
  const s = solSous(e.clientX, e.clientY) || [0, 0], v = actif(); flat.sol = s; flat.mode = ''; flat.x = e.clientX; flat.y = e.clientY; flat.pres = Math.hypot(s[0] - v.x, s[1] + v.z) < 0.17; if (saisir('doigt', s[0], s[1])) { flat.id = e.pointerId; prise.S.push([e.timeStamp / 1000, s[0] + prise.dx, s[1] + prise.du]); vibre(8); try { canvas.setPointerCapture(e.pointerId); } catch (_) { } }
});
canvas.addEventListener('pointermove', e => {
  if (e.pointerId !== flat.id || !prise) return; const dx = e.clientX - flat.x, dy = e.clientY - flat.y; // vers le bas on vise, vers le haut on pousse, sur le côté on place
  if (!flat.mode) { if (Math.hypot(dx, dy) < 9) return; flat.mode = dy > 0 && dy > Math.abs(dx) * 0.55 ? 'viser' : dy < 0 && -dy > Math.abs(dx) * 0.8 && flat.pres ? 'pousser' : flat.pres ? 'placer' : 'viser'; }
  if (flat.mode === 'placer' && dy > 34 && dy > Math.abs(dx) * 0.8) { flat.mode = 'viser'; flat.x = e.clientX; flat.y = e.clientY - 12; }
  if (flat.mode === 'viser') return viser(e.clientX - flat.x, e.clientY - flat.y);
  for (const q of (e.getCoalescedEvents && e.getCoalescedEvents().length ? e.getCoalescedEvents() : [e])) { const s = solSous(q.clientX, q.clientY) || [0, 9]; if (pousser(s[0], flat.mode === 'placer' ? flat.sol[1] : s[1], q.timeStamp / 1000)) { flat.id = null; fini1(); return; } }
});
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { if (e.pointerId !== flat.id) return; flat.id = null; if (!prise) return; const avant = partie.phase; if (n === 'pointercancel') poserIci(); else if (flat.mode === 'viser') tirerVise(); else if (flat.mode === 'pousser') { const l = prise.S[prise.S.length - 1]; prise.S.push([e.timeStamp / 1000, l[1], l[2]]); lacher(0); } else poserIci(); if (partie.phase !== avant) fini1(); });
const fini1 = () => { if (!relis('shuffleboard-vu2')) garde('shuffleboard-vu2', 1); };
canvas.addEventListener('contextmenu', e => e.preventDefault());
function astuce(t) { ficher(t); }
function ficher(t) { const f = $('fiche'); f.textContent = t; f.hidden = !t; clearTimeout(ficher.h); if (t) ficher.h = setTimeout(() => ficher(''), 7000); }
const guide = on => { if (on) $('g-liste').innerHTML = LOIS().map(l => `<li><b>${l[0]}</b>${l[1]}</li>`).join(''); $('guide').hidden = !on; document.body.classList.toggle('guide', on); if (on) { $('g-ok').focus({ preventScroll: true }); $('guide').scrollTop = 0; } }; $('g-ok').onclick = () => guide(false); $('regle').onclick = () => guide(true);
var vibre = ms => { if (!xrOn && state !== 'accueil' && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) { } };
let veille = null;
async function eveil(on) { try { if (on && navigator.wakeLock && !veille) { veille = await navigator.wakeLock.request('screen'); veille.addEventListener('release', () => { veille = null; }); } else if (!on && veille) await veille.release(); } catch (e) { } }
document.addEventListener('visibilitychange', () => { if (document.hidden) { snd.glisse(null, 0); if (prise && !xrOn) { flat.id = null; poserIci(); } } else { lastT = performance.now(); if (state === 'jeu') eveil(true); } });

/* ---------- caméra : derrière le lanceur, puis elle suit le palet jusqu'au bout ---------- */
const vueC = { p: new V3(), c: new V3(), f: 0.7, k: '', A: null };
function vueLancer() { // toute la table tient entre les bandeaux du haut et du bas
  const w = innerWidth, h = innerHeight, k = w + 'x' + h; if (vueC.k === k && vueC.A) return vueC.A; vueC.k = k; const f = F(), asp = w / h, bas = -1 + 2 * (h < 480 ? 20 : 84) / h, haut = 1 - 2 * (h < 480 ? 16 : 78) / h, X = f.W / 2 + 0.030, zl = -f.L - 0.08; let y = 0.56, b = 0.40, a0, a1, p, T;
  for (let n = 0; n < 60; n++) { const zp = -0.10; a0 = Math.atan2(y, b - zp); a1 = Math.atan2(y, b - zl); let lo = a1, hi = a0; for (let i = 0; i < 40; i++) { p = (lo + hi) / 2; if (Math.tan(a0 - p) / Math.tan(p - a1) > -bas / haut) lo = p; else hi = p; } T = Math.tan(p - a1) / haut; const prof = Math.hypot(y, b - zp) * Math.cos(a0 - p); if (X / (prof * T * asp) < 0.97) break; y += 0.04; b += 0.020; }
  const pos = new V3(0, H_TABLE + y, b); return vueC.A = { p: pos, c: new V3(0, H_TABLE + y - Math.sin(p) * 2, b - Math.cos(p) * 2), f: 2 * Math.atan(T) };
}
// k : 0 au ras de la planche derrière le palet qui file, 1 au-dessus du bout pour lire les points
function vueSuivi(u, k = 1) { const f = F(), asp = innerWidth / innerHeight, m = (a, b) => a + (b - a) * k, fov = m(0.86, 0.72), T = Math.tan(fov / 2), D = Math.max((f.W / 2 + m(0.0, RIGOLE * 0.6)) / (T * asp * 0.96), m(0.62, 1.0)), a = m(0.50, 0.92), c = clamp(u + m(0.30, 0.10), 0.75, f.L - (asp < 0.8 ? 0.36 : 0.24)); return { p: new V3(0, H_TABLE + Math.sin(a) * D, -c + Math.cos(a) * D), c: new V3(0, H_TABLE, -c), f: fov }; }
let orbite = 0;
function camera(dt) {
  const P = partie, port = innerWidth < innerHeight; let v, k = 1 - Math.exp(-dt * 4);
  if (state === 'accueil') { orbite += dt; const s = Math.sin(orbite * 0.13) * 0.16, L = F().L; v = port ? { p: new V3(1.75 + s, H_TABLE + 0.78, 1.75), c: new V3(-0.02, H_TABLE - 1.22, -0.72), f: 0.92 } : { p: new V3(1.95 + s, H_TABLE + 0.74, 0.95), c: new V3(-0.72, H_TABLE - 0.24, -1.05), f: 0.72 }; }
  else if (state === 'jeu' && film.suivi !== null && ['glisse', 'attend', 'compte'].includes(P.phase)) { const q = vis[film.suivi]; let u = -q.z; if (P.phase !== 'glisse' || film.bout) u = Math.max(u, film.bout ? F().L : 0); else if (P.P[film.suivi].etat === TOMBE) { const m = vis.filter((w, i) => P.P[i].etat === TABLE && (P.P[i].vu || P.P[i].vx)); if (m.length) u = -m[0].z; } v = vueSuivi(u, P.phase === 'glisse' ? clamp(1 - (F().L - u - 0.25) / 0.9, 0, 1) : 1); k = 1 - Math.exp(-dt * (P.phase === 'glisse' ? 4.5 : 4)); }
  else if (state === 'jeu' && loin) v = vueSuivi(F().L); else v = vueLancer();
  table.suspensions(state === 'accueil');
  if (!cam.vu || (CALME.matches && state !== 'accueil')) { k = 1; cam.vu = v.c.clone(); } V3.LerpToRef(cam.position, v.p, k, cam.position); V3.LerpToRef(cam.vu, v.c, k, cam.vu); cam.fov += (v.f - cam.fov) * k; cam.setTarget(cam.vu); if (FINALE.on) { FINALE.camera(cam, dt); cam.vu.copyFrom(FINALE.vu.c); }
}

/* ============================================================
   FLUIDITÉ
   ============================================================ */
const perf = { q: 0, n: 0, slow: 0, t: 0, fps: 0, hz: 60, rest: 2 }, KEY = () => 'shuffleboard-q-' + (xrOn ? 'ar' : 'ecran');
function setQuality(q) { perf.q = q; perf.rest = 2; perf.n = perf.slow = perf.t = 0; table.quality(q); if (xrOn) { const s = xr && xr.baseExperience.sessionManager.session, l = s && s.renderState && s.renderState.baseLayer; if (l && 'fixedFoveation' in l) l.fixedFoveation = [0.3, 0.7, 1, 1][q]; } else engine.setHardwareScalingLevel(BASE * [1, 1.15, 1.4, 1.9][q]); }
function startQuality() { let q = 0; if (cfg.gfx === 'fluide') q = 2; else if (cfg.gfx === 'auto') q = clamp(+relis(KEY()) || 0, 0, 3); if (!xrOn) perf.hz = 60; setQuality(q); }
function watch(raw) { if (raw > 0.5) return; perf.n++; perf.t += raw; if (raw > 1.35 / perf.hz) perf.slow++; if (perf.t < 1.5) return; perf.fps = Math.round(perf.n / perf.t); const bad = perf.slow / perf.n; perf.n = perf.slow = perf.t = 0; if (perf.rest > 0) { perf.rest--; return; } if (cfg.gfx === 'auto' && bad > 0.25 && perf.q < 3) { setQuality(perf.q + (perf.fps < perf.hz * 0.5 && perf.q < 2 ? 2 : 1)); garde(KEY(), perf.q); } }

/* ============================================================
   BOUCLE
   ============================================================ */
let viseG = false, lastT = performance.now(), needPlace = 0, carteT = 0, avantVu = '';
function update(now) {
  const raw = (now - lastT) / 1000, dt = Math.min(0.1, Math.max(0.001, raw)); lastT = now; watch(raw);
  if (xrOn) {
    const sm = xr.baseExperience.sessionManager; if (sm.session.visibilityState === 'hidden') { if (net.on) net.setReady(false); return; } if (sm.currentFrame) { casque.avant(); readPads(sm.currentFrame, sm.referenceSpace); }
    if (needPlace && xr.baseExperience.camera.position.y > 0.3 && --needPlace === 0) { placeFront(); table.root.setEnabled(true); showPanel('placement'); }
    for (const h of hands) h.ray.isVisible = false; casque.image(); if (panel.m.isVisible && !casque.ouvert) pointPanel();
    if (state === 'placement' && !casque.ouvert) { place(dt); if (hands.some(h => h.ok && h.aDown)) placed(); }
    else if (state === 'jeu') { if (hands.some(h => h.ok && h.bDown)) pause(); if (state === 'jeu' && !choix) for (const h of hands) if (h.ok && state === 'jeu') tenirAR(h, now); else if (prise && prise.par === h) poserIci(); }
    for (const h of hands) { const p = h.ok && !h.main && state === 'jeu' && !(prise && prise.par === h); h.point.isVisible = p; if (p) h.point.position.copyFrom(h.bout); }
    hands.forEach((h, i) => { let c = null; if (prise && prise.par === h) { const v = actif(); V3.TransformCoordinatesToRef(_v.set(v.x, H - 0.003, v.z), table.top.getWorldMatrix(), _o); c = _o.subtractInPlace(h.bout); } mesMains.montrer(i, h.ok && h.main, dt, c); }); // les doigts restent sur le palet
  }
  if (net.on) duo(); if (state === 'jeu' || state === 'accueil') { gants.update(dt); derouler(dt); } animer(dt); { const c = xrOn ? versPlateau(xr.baseExperience.camera.position, _o) : null; ami.update(net.on && net.peerReady && !!net.pose, net.pose, dt, xrOn, enMatch() && !mien(Math.min(7, partie.n)) && partie.phase !== 'compte', c); if (net.on) ami.habit.vivre(net.autre || Id.inconnu(), voix.niveau(), dt, xrOn); }
  // le palet à lancer appelle la main ; la ligne de visée part droit devant lui
  const moi = aMoi(), a = moi && partie.P[partie.n] ? actif() : null; appel.isVisible = !!a && !prise; if (appel.isVisible) { const s = 0.074 + 0.007 * Math.sin(now * 0.005), pres = hands.some(h => h.near && h.ok); appel.position.set(a.x, 0.003, a.z); appel.scaling.set(s, 0.03, s); mAnneau.alpha = pres ? 1 : 0.55 + 0.25 * Math.sin(now * 0.005); }
  if (a && prise && prise.mode === 'vise') majVise(); const cb = a && prise && prise.mode === 'vise' ? VISE.vue : null, montre = cb && cfg.aide > 0; table.visee.isVisible = !!a && !loin && (cb ? true : cfg.visee && !(prise && prise.mode === 'vise'));
  if (table.visee.isVisible) { const an = cb ? VISE.a : 0, l = cb ? (montre ? Math.max(0.02, Math.hypot(cb.x - a.x, cb.u + a.z) - 2 * R) : 0.55) : F().L + a.z - R - 0.01; table.visee.rotation.y = -an; table.visee.position.set(a.x + Math.sin(an) * (R + l / 2), 0.0009, a.z - Math.cos(an) * (R + l / 2)); table.visee.scaling.set(cb ? 1.8 : 1, 1, l); }
  table.cible.isVisible = !!montre; if (montre) table.cible.position.set(cb.x, 0.002, -cb.u); { const g = !!cb; if (g !== viseG) { viseG = g; $('bout').classList.toggle('vise', g); } if (g) $('elan').textContent = montre ? direVise() : `force ${Math.round(VISE.t * 100)} %`; }
  carteT += dt; if (bouge && carteT > 0.12) boardDirty = true;
  if (xrOn) { board.m.isVisible = state === 'jeu' && !panel.m.isVisible; if (msg && now > msg.until) boardDirty = true; if (boardDirty && board.m.isVisible) { boardDirty = false; carteT = 0; drawBoard(); } }
  else { camera(dt); if (boardDirty && state !== 'accueil') { boardDirty = false; carteT = 0; const c = $('carte'), g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); dessinerCarte(g, 0, 0, c.width, c.height); drawHud(); } }
  if (snd.ctx) { const c = scene.activeCamera; snd.fond(state === 'jeu' ? 0.12 : state === 'accueil' ? 0 : 0.06); snd.listener(c.globalPosition, c.getForwardRay(1).direction, V3.UpReadOnly); }
}
function drawHud() {
  if (typeof arOk === 'undefined') return; const P = partie, c = P.camp, seul = P.mode === 'serie', a = seul ? M.serie(P.P, F(), P.r.sus).pts : scoreVu(c), b = scoreVu(1 - c), moi = aMoi(), tour = P.etat === 'jeu' && P.n < 8 && !['compte', 'range'].includes(P.phase) ? (mien(P.n) ? 0 : 1) : -1, d = [a, b, restants(c), restants(1 - c), tour, who(), P.phase, moi, loin, net.on, P.der && P.der.v, seul, P.manche].join('|'); if (d === avantVu && !viseG) return; avantVu = d;
  $('tm').textContent = a; $('tb').textContent = b; $('nb').textContent = who(); const pts = n => '●'.repeat(n) + '○'.repeat((seul ? 8 : 4) - n); $('am').textContent = pts(restants(c)); $('ab').textContent = pts(restants(1 - c)); document.querySelector('.eq.moi').classList.toggle('trait', tour === 0); document.querySelector('.eq.lui').classList.toggle('trait', tour === 1);
  $('vuebout').hidden = $('carte').hidden = !(moi || ['pense', 'geste', 'pose', 'range'].includes(P.phase)); $('carte').parentElement.classList.toggle('grand', loin); $('vuebout').setAttribute('aria-pressed', loin); if (!viseG) $('elan').textContent = infoElan(); $('elan').hidden = $('carte').hidden;
}
$('vuebout').onclick = $('bout').onclick = () => { if (!aMoi()) return; loin = !loin; drawHud(); };
scene.onBeforeRenderObservable.add(() => update(performance.now()));

/* ============================================================
   PARTIE À DEUX
   ============================================================ */
let demarre = false;
function local(p, q) { const r = table.root, a = r.rotation.y; versPlateau(p, _o); const e = new Q4(0, Math.sin(-a / 2), 0, Math.cos(-a / 2)).multiply(q); return [_o.x, _o.y, _o.z, e.x, e.y, e.z, e.w]; }
function duo() {
  net.setReady(state === 'jeu'); const P = partie; if (net.live && net.host && demarre && P.etat !== 'jeu') debut();
  const v = prise ? actif() : null, t = v ? [P.n, v.x, v.z, P.P[P.n].a] : null, g = H - 0.005; let h = null, m = [null, null];
  if (xrOn) { const c = xr.baseExperience.camera; h = local(c.position, c.rotationQuaternion); m = hands.map(q => q.ok ? prise && prise.par === q ? [v.x, g, v.z] : local(q.bout, q.rq) : null); } else if (v) m[1] = [v.x, g, v.z];
  net.send(h, m, t);
  // le palet que mon ami tient bouge chez moi
  const q = net.pose && net.pose.t, w = q && P.etat === 'jeu' && P.phase === 'vise' && !mien(P.n) && q[0] === P.n ? actif() : null; if (w) { w.tenu = 'ami'; w.x += (num(q[1], -0.3, 0.3) - w.x) * 0.5; w.z += (num(q[2], -DEPART, 0) - w.z) * 0.5; w.y = 0; P.P[P.n].a = num(q[3], -1e5, 1e5); P.P[P.n].x = w.x; P.P[P.n].u = -w.z; } else for (const x of vis) if (x.tenu === 'ami') x.tenu = '';
}
function debut() { demarre = false; const un = debut.der === undefined ? 0 : 1 - debut.der; debut.der = un; net.tell({ k: 'debut', un, r: regles() }); nouvelle('duo', 0, un, regles()); lancerDuo(); }
function lancerDuo() { fermerChoix(); if (state === 'menu') { state = 'jeu'; hidePanel(); } say(mien(0) ? 'À toi de lancer' : nomAmi() + ' commence', partie.camp ? 'tu as les bleus' : 'tu as les rouges', 2); snd.tick(true); drawDom(); }
net.onMessage = m => {
  const P = partie;
  if (m.k === 'mic' || m.k === 'rtc') return voix.signal(m);
  if (m.k === 'moi') { net.autre = Id.propre(m); habit(); drawDom(); boardDirty = true; if (panel.kind === 'menu') dessiner(); return; }
  if (m.k === 'tir') recevoirTir(m);
  else if (m.k === 'etat' && m.p) recoller(m.p);
  else if (m.k === 'debut' && !net.host) { const r = reglesOk(m.r); if (Object.keys(r).length !== REGLES.length) return; demarre = false; debut.der = m.un ? 1 : 0; nouvelle('duo', 1, m.un ? 1 : 0, r); lancerDuo(); }
  else if (m.k === 'abandon' && P.etat === 'jeu') { if (state === 'menu') { state = 'jeu'; hidePanel(); } vider(); finir(P.camp); }
  else if (m.k === 'regles' && !net.host && P.etat !== 'jeu') { Object.assign(cfg, reglesOk(m.r)); if (regler(regles())) { P.P = []; montrerTout(); } drawDom(); if (panel.kind) dessiner(); }
};
// après une coupure, la partie la plus avancée fait foi
function recoller(p) {
  const P = partie, av = q => q.manche * 10 + q.n; if (Array.isArray(p.manches) && P.etat === 'idle') carnet.manches = [num(+p.manches[1], 0, 999), num(+p.manches[0], 0, 999)]; if (p.der === 0 || p.der === 1) debut.der = p.der;
  if (p.etat !== 'jeu' || p.mode !== 'duo' || (P.etat === 'jeu' && av(etat()) >= av(p))) return; charger({ ...p, camp: 1 - (p.camp ? 1 : 0) }); drawDom();
}
net.onEvent = (e, v) => {
  if (e === 'coupe') { voix.cut(); taire(); if (prise) poserIci(); if (state === 'jeu') say('Liaison coupée', 'on garde la table, ton ami revient', 600, COL.rose); drawDom(); if (panel.kind === 'menu') dessiner(); return; }
  if (e === 'connecte' || e === 'retour') net.tell(Id.dire());
  if (e === 'connecte') { const q = net.garde; net.garde = null; if (q && q.mode === 'duo' && q.etat === 'jeu' && charger(q)) { if (q.manches) carnet.manches = q.manches; } else { vider(); partie.mode = 'duo'; partie.etat = 'idle'; partie.P = []; partie.s = [0, 0]; partie.camp = net.host ? 0 : 1; over = null; camper(); montrerTout(); carnet.manches = [0, 0]; debut.der = undefined; } carnet.table = 'duo' + net.code; if (state !== 'placement') state = 'menu'; vue = 'duo'; demarre = false; apply(); snd.tick(true); if (net.host) net.tell({ k: 'regles', r: regles() }); net.tell({ k: 'etat', p: etat() }); if (xrOn && state === 'menu') showPanel('menu'); }
  else if (e === 'retour') { taire(); if (state === 'jeu') say('Te revoilà', '', 1.4); voix.back(); net.tell({ k: 'etat', p: etat() }); }
  else if (e === 'parti') { voix.quit(); say('Ton ami est parti', '', 4, COL.rose); vue = 'duo'; vider(); if (xrOn) { partie.mode = 'solo'; partie.etat = 'idle'; partie.P = []; over = null; montrerTout(); state = 'menu'; showPanel('menu'); } else home(); }
  else if (e === 'pret') { if (state === 'jeu') { if (v) { taire(); if (partie.etat === 'jeu' && partie.phase === 'vise') say(mien(partie.n) ? 'À toi' : 'C’est à lui', '', 1.4); } else if (partie.etat === 'jeu') say(nomAmi() + ' est en pause', 'on l’attend', 600, COL.rose); } if (panel.kind === 'menu') dessiner(); }
  drawDom(); boardDirty = true;
};
net.onChange = () => drawDom(); voix.onChange = () => { drawDom(); if (panel.kind === 'menu') dessiner(); };
const cadre = window.self !== window.top; let vue = 'accueil', avant = 'accueil', arOk = false, nouvelleV = 0;
const aller = v => { avant = vue; vue = v; drawDom(); $('menu').scrollTop = 0; }, ecran = () => vue === 'reglages' ? 'reglages' : net.on ? 'duo' : state === 'menu' ? 'pause' : vue;
const resume = r => `Table de ${OPTIONS.find(o => o.k === 'format').v.find(v => v[0] === r.format)[1]}, match en ${r.points} points. `;
function duoDom() {
  const s = net.status, wait = s === 'attente', att = ['ouverture', 'attente', 'recherche'].includes(s); $('maj').hidden = !(net.old || nouvelleV); $('b-micro').hidden = $('micro').hidden = !net.on; $('b-micro').textContent = voix.err || (voix.mic ? 'Micro ouvert, couper' : 'Micro coupé, ouvrir'); for (const b of [$('b-micro'), $('micro')]) b.setAttribute('aria-pressed', voix.mic); $('micro').setAttribute('aria-label', voix.mic ? 'Couper le micro' : 'Ouvrir le micro');
  $('libre').hidden = $('venir').hidden = cadre || net.on || att; $('ticket').hidden = $('copier').hidden = net.on || !wait; $('lecode').textContent = net.code; $('places').hidden = !net.on || partie.etat === 'fini'; $('o-duo').innerHTML = net.on && net.host && partie.etat !== 'jeu' ? ['points', 'format'].map(k => segment(OPTIONS.find(o => o.k === k))).join('') : '';
  if (net.on) { $('e-moi').textContent = 'Lance quand tu veux'; document.querySelector('.place.b b').textContent = nomAmi(); $('e-ami').textContent = net.cut ? 'Liaison coupée' : (net.peerReady ? 'Prêt, il t’attend' : 'S’installe') + (voix.foe ? ', micro ouvert' : ''); document.querySelector('.place.b').classList.toggle('ok', net.peerReady); }
  $('etatduo').textContent = cadre ? 'Le jeu à deux ne marche pas dans cet aperçu. Ouvre le jeu depuis son adresse en https.' : net.cut ? `On essaie de vous reconnecter. La table est gardée encore ${Math.max(0, Math.ceil((KEEP - performance.now() + net.cut) / 1000))} s.` : net.on ? (partie.etat !== 'jeu' && !net.host ? resume(cfg) : '') + 'La partie démarre quand vous êtes prêts tous les deux.' : s === 'ouverture' ? 'On prépare la table…' : wait ? net.note || 'Garde cette page ouverte. Dès qu’il arrive, tu pourras lancer la partie.' : s === 'recherche' ? `On cherche la table ${net.code}…` : s === 'erreur' ? net.err || $('etatduo').textContent : s === 'parti' ? 'Ton ami a quitté la table.' : '';
}
Id.champs($('identite'), () => { if (net.on) net.tell(Id.dire()); });
$('b-micro').onclick = $('micro').onclick = () => { snd.init(); voix.toggle(); };
$('maj').onclick = () => { const h = net.oldCode ? '#' + net.oldCode : location.hash; location.replace(location.pathname + '?v=' + (nouvelleV || Date.now()) + h); };
if (!cadre && location.protocol === 'https:') fetch('version.json?' + Date.now(), { cache: 'no-store' }).then(q => q.json()).then(q => { if (+q.v > VERSION) { nouvelleV = +q.v; drawDom(); } }).catch(() => { });
$('creer').onclick = () => { snd.init(); net.create(); };
$('code').oninput = e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6); };
$('rejoindre').onsubmit = e => { e.preventDefault(); snd.init(); const c = $('code').value; if (/^\d{6}$/.test(c)) net.join(c); else { $('etatduo').textContent = 'Le code fait six chiffres.'; $('code').focus(); } };
$('annuler').onclick = () => { if (net.on) { net.gone(true); net.status = ''; } else net.close(); vue = 'duo'; drawDom(); };
$('copier').onclick = async () => { const u = location.href.split('#')[0] + '#' + net.code; if (navigator.share) try { await navigator.share({ title: 'Shuffleboard', text: 'Rejoins ma table de shuffleboard, code ' + net.code, url: u }); return; } catch (e) { if (e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(u); $('copier').textContent = 'Lien copié'; } catch (e) { $('copier').textContent = u; } setTimeout(() => { $('copier').textContent = 'Envoyer le lien'; }, 2500); };

/* ============================================================
   SESSION AR
   ============================================================ */
async function enterAR() {
  snd.init(); $('erreur').textContent = ''; const reprise = state === 'menu' && partie.etat === 'jeu', solo = !net.on;
  try {
    if (!xr) {
      xr = await BABYLON.WebXRDefaultExperience.CreateAsync(scene, { disableDefaultUI: true, disableTeleportation: true, disablePointerSelection: true, disableNearInteraction: true, disableHandTracking: true, ignoreNativeCameraTransformation: true, inputOptions: { doNotLoadControllerMeshes: true, disableOnlineControllerRepository: true }, optionalFeatures: false });
      xr.baseExperience.onStateChangedObservable.add(s => {
        if (s === BABYLON.WebXRState.IN_XR) {
          xrOn = true; document.body.classList.add('xr'); scene.clearColor = new BABYLON.Color4(0, 0, 0, 0); if (prise) poserIci(); flat.id = null; snd.glisse(null, 0); if (partie.mode === 'demo') { vider(); partie.mode = 'solo'; partie.etat = 'idle'; partie.P = []; montrerTout(); } state = 'placement'; apply(); placerArdoise(); table.freeze(false); table.root.setEnabled(false); table.floor.setEnabled(false); needPlace = 3; lastT = performance.now(); boardDirty = true;
          const ses = xr.baseExperience.sessionManager.session, fr = ses.supportedFrameRates; if (fr && ses.updateTargetFrameRate) { const l = Array.from(fr); perf.hz = l.includes(90) ? 90 : l.includes(72) ? 72 : Math.max(...l); ses.updateTargetFrameRate(perf.hz).catch(() => { perf.hz = 72; }); } startQuality();
        } else if (s === BABYLON.WebXRState.NOT_IN_XR && xrOn) {
          xrOn = false; casque.ranger(); attente = null; startQuality(); document.body.classList.remove('xr'); scene.clearColor = NUIT.clone(); scene.activeCamera = cam; board.m.isVisible = false; for (const h of hands) { h.point.isVisible = h.ray.isVisible = false; } mesMains.cacher(); if (prise) poserIci(); table.root.setEnabled(true); table.floor.setEnabled(true); table.freeze(false); table.root.position.setAll(0); table.root.rotation.y = 0; table.freeze(true); lastT = performance.now(); hidePanel(); boardDirty = true; if (choix) $('choix').hidden = false;
          if (partie.etat === 'jeu' || net.on) { state = 'menu'; drawDom(); } else home();
        }
      });
    }
    { const m = state === 'menu' ? partie.mode : vue === 'serie' ? 'serie' : 'solo'; attente = solo && (reprise || vue === 'solo' || vue === 'serie' || over !== null) ? () => play(reprise, m) : null; } await xr.baseExperience.enterXRAsync('immersive-ar', 'local-floor', undefined, { optionalFeatures: ['hand-tracking'] });
  } catch (e) { attente = null; $('erreur').textContent = 'L’AR n’a pas pu démarrer : ' + (e && e.message || e); }
}

/* ---------- page 2D ---------- */
const segment = o => `<fieldset><legend>${o.label}</legend><div>${o.v.map((v, i) => `<button type="button" id="o-${o.k}-${i}" aria-pressed="${cfg[o.k] === v[0]}">${v[1]}</button>`).join('')}</div></fieldset>`;
function drawDom() {
  if (typeof arOk === 'undefined') return; const e = ecran(), menu = state === 'menu', opt = k => OPTIONS.find(o => o.k === k), vif = partie.etat === 'jeu', fini = partie.etat === 'fini', seul = partie.mode === 'serie'; document.body.dataset.etat = state; if (drawDom.v !== e + state) { drawDom.v = e + state; $('menu').scrollTop = 0; } $('menu').inert = !!choix; for (const q of document.querySelectorAll('#menu section')) q.hidden = !q.dataset.v.split(' ').includes(e);
  if (e === 'duo' && !fini) $('fin').hidden = true; $('bilan').hidden = seul || !(fini || vif); $('stats').innerHTML = fini ? bilan().map(q => `<div><dt>${q[0]}</dt><dd>${q[1]}</dd></div>`).join('') : '';
  const fin = fini ? seul ? (partie.battu ? 'Nouveau record' : pluriel(partie.s[0], 'point')) : motFin() : ''; $('titre').textContent = e === 'reglages' ? 'Réglages' : e === 'solo' ? 'Contre un bot' : e === 'serie' ? 'Record' : e === 'duo' ? (net.on ? fin || (vif ? 'Pause' : 'Table ' + net.code) : 'À deux') : e === 'pause' ? fin || 'Pause' : 'Shuffleboard';
  $('note').textContent = e === 'accueil' ? arOk ? 'Dégage un peu de place, la table arrive devant toi.' : window.isSecureContext ? 'Pour jouer en AR, ouvre cette page dans un casque Quest.' : 'L’AR demande une adresse en https.' : ''; $('sous').textContent = e === 'accueil' ? 'Comment veux-tu jouer ?' : e === 'duo' && !net.on && !net.status ? 'Deux casques, ou un casque et un écran.' : e === 'serie' ? 'Huit palets, tous tes points comptent.' : e === 'pause' && vif ? (seul ? `Lancer ${Math.min(8, partie.n + 1)} sur 8.` : `Manche ${partie.manche}, match en ${partie.r.points}.`) : fin && !seul && Verdict.r && (e === 'pause' || e === 'duo') ? Verdict.r.sous : ''; $('sous').hidden = !$('sous').textContent;
  $('arriere').hidden = !(e === 'reglages' || (!net.on && !menu && ['solo', 'duo', 'serie'].includes(e) && !['ouverture', 'attente', 'recherche'].includes(net.status))); const sv = e === 'accueil' && relis('shuffleboard-partie'); $('v-reprise').hidden = !sv; if (sv && sv.s) $('m-reprise').textContent = `contre ${(OPTIONS[1].v.find(v => v[0] === sv.style) || [0, 'Marcel'])[1]}, ${sv.s[0]} à ${sv.s[1]}`;
  $('habitues').innerHTML = opt('style').v.map((v, i) => `<button type="button" id="o-style-${i}" aria-pressed="${cfg.style === v[0]}"><b>${v[1]}</b><span>${v[2]}</span></button>`).join(''); $('o-solo').innerHTML = e !== 'solo' ? '' : ['level', 'points', 'format'].map(k => segment(opt(k))).join(''); $('options').innerHTML = e !== 'reglages' ? '' : options().filter(o => !o.xr && !AVANT.includes(o.k)).map(segment).join(''); $('r-record').textContent = records()[cleRecord(regles())] || 0; $('o-serie').innerHTML = e === 'serie' ? segment(opt('format')) : ''; duoDom();
  for (const o of OPTIONS) o.v.forEach((v, i) => { const id = `o-${o.k}-${i}`; for (const b of document.querySelectorAll('#' + id)) b.onclick = () => { setOpt(o.k, v[0]); const q = [...document.querySelectorAll('#' + id)].find(x => x.offsetParent); q && q.focus(); }; });
  const jouer = ['solo', 'serie', 'pause'].includes(e) || (e === 'duo' && net.on); document.querySelector('.go').hidden = !jouer; $('ar').hidden = !arOk; $('ar').disabled = !arOk; const sur = arOk ? ' sur cet écran' : '', enc = seul && e !== 'solo' ? 'Encore une série' : 'Revanche'; $('essai').textContent = (fini && e !== 'solo' ? enc : vif ? 'Reprendre' : net.on ? 'Je suis prêt' : 'Jouer') + sur; $('ar').textContent = fini && e !== 'solo' ? enc + ' en AR' : vif ? 'Reprendre en AR' : 'Jouer en AR'; const f = !arOk || (menu && !net.on); $('essai').classList.toggle('fort', f); $('ar').classList.toggle('fort', !f); if (f) $('essai').after($('ar')); else $('ar').after($('essai'));
  $('b-moi').textContent = partie.s[partie.camp]; $('b-lui').textContent = partie.s[1 - partie.camp]; $('b-nom').textContent = who(); $('regler').hidden = e === 'reglages'; $('changer').hidden = !(e === 'pause' && fini); $('changer').textContent = seul ? 'Changer de table' : 'Changer d’adversaire'; $('abandon').hidden = !(menu && vif && !seul && e !== 'reglages'); $('retour').hidden = !(e === 'pause'); $('annuler').hidden = !(e === 'duo' && (net.on || ['ouverture', 'attente', 'recherche'].includes(net.status))); $('annuler').textContent = net.on ? 'Quitter la table' : 'Annuler'; $('regle').hidden = e === 'reglages'; avantVu = ''; drawHud();
}
$('v-reprise').onclick = reprendreSauvee; $('v-solo').onclick = () => aller('solo'); $('v-serie').onclick = () => aller('serie'); $('v-duo').onclick = () => { if (net.status === 'parti' || net.status === 'erreur') net.status = ''; aller('duo'); }; $('regler').onclick = () => aller('reglages');
$('arriere').onclick = () => { if (vue === 'reglages') vue = avant === 'reglages' ? 'accueil' : avant; else { vue = 'accueil'; net.status = ''; } drawDom(); };
$('ar').onclick = enterAR; $('essai').onclick = () => play(state === 'menu' && partie.etat === 'jeu', state === 'menu' ? undefined : vue === 'serie' ? 'serie' : 'solo'); $('pause').onclick = pause; $('retour').onclick = () => { vue = 'accueil'; home(); }; $('changer').onclick = () => { vue = partie.mode === 'serie' ? 'serie' : 'solo'; home(); }; $('abandon').onclick = abandonner;
addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('guide').hidden) guide(false); else if (loin) { loin = false; drawHud(); } else pause(); } });
addEventListener('resize', () => { engine.resize(); vueC.k = ''; }); addEventListener('pagehide', () => { sauver(); });
(async () => { let ok = false; try { ok = !!navigator.xr && !(/Android|iPhone/.test(navigator.userAgent) && /Mobile/.test(navigator.userAgent) && !/Oculus|Quest|Pico/i.test(navigator.userAgent)) && await navigator.xr.isSessionSupported('immersive-ar'); } catch (e) { } arOk = ok; drawDom(); if (ok) setTimeout(() => { if (!mesMains.mains) mesMains.creer(); }, 900); })(); // les gants sont prêts avant d'entrer en AR
montrerDemo(); placerArdoise(); drawDom(); table.freeze(true); startQuality(); engine.runRenderLoop(() => scene.render());
if (document.fonts) Promise.all([document.fonts.load('40px "Abril Fatface"'), document.fonts.load('40px Jost'), document.fonts.load('600 40px Jost')]).then(() => { table.lettres(); boardDirty = true; });
$('charge').remove();
{ const m = /^#(\d{6})$/.exec(location.hash); if (!cadre && net.restore()) { } else if (m && !cadre) { vue = 'duo'; $('code').value = m[1]; setTimeout(() => net.join(m[1]), 400); } }
