/* ============================================================
   MOTEUR : la glisse des palets, le comptage et les habitués.
   Repère de la planche : x vers la droite, u depuis le bord du
   lanceur vers le bout. Unités : mètres et secondes.
   La simulation n'emploie que + − × ÷ et √, avec un pas fixe :
   deux appareils partis du même lancer arrivent au même endroit.
   ============================================================ */
function MOTEUR() {
  const R = 0.0294, H = 0.0215, PAS = 1 / 480, CHOC = 0.88, FROT = 0.10, ZONE = 0.152 /* profondeur des zones 4, 3 et 2 */, DEPART = 0.70; // rayon et hauteur d'un palet, ligne de lancer
  // L : longueur, W : largeur, ligne : distance entre le bout et la ligne qui ouvre la zone à 1 point
  const FORMATS = { salon: { L: 2.74, W: 0.42, ligne: 0.80 }, cafe: { L: 3.66, W: 0.46, ligne: 1.10 }, tournoi: { L: 6.70, W: 0.508, ligne: 1.83 } };
  const GLISSE = { lente: 0.42, normale: 0.265, rapide: 0.21 }; // ralentissement de la cire
  const RESERVE = 0, TABLE = 1, TOMBE = 2;
  const palet = eq => ({ eq, x: 0, u: 0, vx: 0, vu: 0, w: 0, a: 0, etat: RESERVE });
  const copie = P => P.map(p => ({ ...p }));

  /* Un pas de simulation. ev reçoit les chocs et les chutes. */
  function pas(P, F, a, ev) {
    const h = PAS, bx = F.W / 2; let bouge = false;
    for (let i = 0; i < P.length; i++) {
      const p = P[i]; if (p.etat !== TABLE) continue; const v2 = p.vx * p.vx + p.vu * p.vu;
      if (v2 > 0) { const v = Math.sqrt(v2), n = v - a * h; if (n <= 0) p.vx = p.vu = 0; else { const k = n / v; p.vx *= k; p.vu *= k; p.x += p.vx * h; p.u += p.vu * h; bouge = true; } }
      if (p.w) { const d = a * 1.4 / R * h; p.w = p.w > d ? p.w - d : p.w < -d ? p.w + d : 0; p.a += p.w * h; if (p.w) bouge = true; }
    }
    for (let i = 0; i < P.length; i++) {
      const p = P[i]; if (p.etat !== TABLE) continue;
      for (let j = i + 1; j < P.length; j++) {
        const q = P[j]; if (q.etat !== TABLE) continue; const dx = q.x - p.x, du = q.u - p.u, d2 = dx * dx + du * du; if (d2 >= 4 * R * R || d2 === 0) continue;
        const d = Math.sqrt(d2), nx = dx / d, nu = du / d, c = (2 * R - d) / 2; p.x -= nx * c; p.u -= nu * c; q.x += nx * c; q.u += nu * c;
        const rx = q.vx - p.vx, ru = q.vu - p.vu, vn = rx * nx + ru * nu; if (vn >= 0) continue;
        const J = -(1 + CHOC) * vn / 2, tx = -nu, tu = nx, vt = rx * tx + ru * tu - (p.w + q.w) * R; let T = -vt / 6; const m = FROT * J; T = T > m ? m : T < -m ? -m : T;
        p.vx -= J * nx + T * tx; p.vu -= J * nu + T * tu; q.vx += J * nx + T * tx; q.vu += J * nu + T * tu; p.w -= 2 * T / R; q.w -= 2 * T / R; bouge = true;
        if (ev) ev.push({ k: 'choc', i, j, v: -vn, x: (p.x + q.x) / 2, u: (p.u + q.u) / 2 });
      }
    }
    for (let i = 0; i < P.length; i++) {
      const p = P[i]; if (p.etat !== TABLE || (p.x < bx && p.x > -bx && p.u < F.L && p.u > 0)) continue; p.etat = TOMBE;
      if (ev) { const ex = Math.abs(p.x) - bx, eu = p.u > F.L ? p.u - F.L : p.u < 0 ? -p.u : -1; ev.push({ k: 'chute', i, nx: ex > eu ? (p.x > 0 ? 1 : -1) : 0, nu: ex > eu ? 0 : p.u > 0 ? 1 : -1, vx: p.vx, vu: p.vu }); } p.vx = p.vu = p.w = 0;
    }
    return bouge;
  }
  function jusquauBout(P, F, a) { for (let n = 0; n < 9600 && pas(P, F, a, null); n++); return P; }

  // pour le bot : saut direct jusqu'au premier contact quand un seul palet bouge
  function prevoir(P, F, a, p) {
    const v2 = p.vx * p.vx + p.vu * p.vu, v = Math.sqrt(v2), nx = p.vx / v, nu = p.vu / v; let d = v2 / (2 * a), bute = false;
    for (const q of P) { if (q === p || q.etat !== TABLE) continue; const dx = q.x - p.x, du = q.u - p.u, l = dx * nx + du * nu, c = dx * dx + du * du - l * l; if (l <= 0 || c >= 4 * R * R) continue; const t = l - Math.sqrt(4 * R * R - c) - 0.002; if (t < d) { d = Math.max(0, t); bute = true; } }
    if (nx) { const t = ((nx > 0 ? F.W / 2 : -F.W / 2) - p.x) / nx; if (t < d) { p.etat = TOMBE; p.vx = p.vu = 0; return P; } }
    const t = (F.L - p.u) / nu; if (nu > 0 && t < d) { p.etat = TOMBE; p.vx = p.vu = 0; return P; }
    p.x += nx * d; p.u += nu * d; if (!bute) { p.vx = p.vu = 0; return P; } const r = Math.sqrt(Math.max(0, v2 - 2 * a * d)); p.vx = nx * r; p.vu = nu * r; return jusquauBout(P, F, a);
  }

  /* ---------- comptage ---------- */
  function valeur(p, F, sus) { // un palet à cheval sur une ligne prend la zone la plus basse
    if (p.etat !== TABLE) return 0; const L = F.L; if (p.u > L - R) return sus; const b = p.u - R;
    return b >= L - ZONE ? 4 : b >= L - 2 * ZONE ? 3 : b >= L - 3 * ZONE ? 2 : b >= L - F.ligne ? 1 : 0;
  }
  function compter(P, F, sus) { // seul le camp du palet le plus loin marque, avec ses palets placés devant le meilleur palet adverse
    const max = [-1, -1]; for (const p of P) if (p.etat === TABLE && valeur(p, F, sus) > 0 && p.u > max[p.eq]) max[p.eq] = p.u;
    const eq = max[0] === max[1] ? -1 : max[0] > max[1] ? 0 : 1, L = []; let pts = 0;
    if (eq >= 0) P.forEach((p, i) => { if (p.eq !== eq || p.etat !== TABLE || p.u <= max[1 - eq]) return; const v = valeur(p, F, sus); if (v) { pts += v; L.push([i, v]); } });
    L.sort((a, b) => P[a[0]].u - P[b[0]].u); return { eq, pts, L };
  }
  function serie(P, F, sus) { const L = []; let pts = 0; P.forEach((p, i) => { const v = valeur(p, F, sus); if (v) { pts += v; L.push([i, v]); } }); L.sort((a, b) => P[a[0]].u - P[b[0]].u); return { eq: 0, pts, L }; }

  /* ---------- le lancer d'un humain ----------
     Au bon élan, le palet part exactement à la vitesse de la main, quel que soit le réglage.
     L'aide resserre seulement les écarts autour de cet élan, et redresse un peu l'angle. */
  const elan = (F, a, u0) => Math.sqrt(2 * a * Math.max(0.3, F.L - 0.10 - u0));
  function doser(vx, vu, u0, F, a, aide) {
    const v = Math.sqrt(vx * vx + vu * vu); if (v < 1e-6) return [0, 0]; const ref = elan(F, a, u0), e = [1, 0.75, 0.5][aide], ang = [1, 0.85, 0.7][aide];
    const s = Math.min(ref * Math.pow(v / ref, e), ref * 2.6), t = vx / Math.max(vu, 1e-3) * ang, k = Math.sqrt(1 + t * t); return [s * t / k, s / k];
  }

  /* ---------- viser à l'écran ----------
     t : combien on a tiré en arrière, de 0 à 1. Jusqu'à BORD, la distance grandit
     jusqu'au bout, plus finement à l'approche du bord ; au-delà, on frappe de plus en plus fort. */
  const BORD = 0.74;
  function tirer(t, angle, x, u, F, a) {
    const D = F.L - u, k = Math.min(1, t / BORD), d = D * (0.30 + 0.70 * (1 - Math.pow(1 - k, 1.3))); let v = Math.sqrt(2 * a * d); if (t > BORD) v *= 1 + 0.9 * (t - BORD) / (1 - BORD); return { x, u, vx: Math.sin(angle) * v, vu: Math.cos(angle) * v };
  }
  // où va ce lancer : arrêt, premier palet touché, ou chute
  function prevision(P, i, t, F, a) {
    const Q = copie(P), p = Q[i], E = []; Object.assign(p, { etat: TABLE, w: 0 }, t); for (let n = 0; n < 9600; n++) { const x = p.x, u = p.u, b = pas(Q, F, a, E); if (E.length) return { k: E[0].k, x, u }; if (!b) break; } return { k: 'stop', x: p.x, u: p.u, val: valeur(p, F, 5) };
  }

  /* ---------- les habitués ----------
     Le bot essaie des lancers dans la même physique que toi, garde celui qui résiste
     le mieux à ses propres imprécisions, puis lance avec ces imprécisions. */
  const MAIN = [[0.080, 0.0170], [0.052, 0.0120], [0.026, 0.0060], [0.010, 0.0028]], LACHER = 0.60; // écart de force, écart d'angle
  const ALEA = [[0, 0], [0.9, 0.5], [-0.9, -0.6], [0.4, -1.1], [-0.4, 1.1], [1.6, -0.2], [-1.6, 0.2]];
  const normal = () => { let u = 0; for (let i = 0; i < 6; i++) u += Math.random(); return (u - 3) * 1.414; };
  const tir = (x0, tx, tu, a) => { const dx = tx - x0, du = tu - LACHER, d = Math.hypot(dx, du); return { x: x0, u: LACHER, v: Math.sqrt(2 * a * d), t: Math.atan2(dx, du) }; };
  function vitesse(c, sv, st) { const v = c.v * (1 + sv), t = c.t + st; return [Math.sin(t) * v, Math.cos(t) * v]; }
  const REGL = { pos: 0.6, risque: 0.2, garde: 0, chasse: 0.9 };
  // reste : lancers encore à jouer après celui-ci. Au dernier palet, seul le score compte.
  function juger(P, F, eq, sus, style, seul, avant, reste, g) {
    if (seul) return serie(P, F, sus).pts; const c = compter(P, F, sus); let n = c.eq === eq ? c.pts : c.eq < 0 ? 0 : -c.pts, moi = 0, lui = 0, lui0 = 0, gardes = 0;
    P.forEach((p, i) => { const v = valeur(p, F, sus); if (p.eq === eq) { moi += v; if (v && P.some(q => q !== p && q.etat === TABLE && q.u < p.u && Math.abs(q.x - p.x) < R * 1.4)) gardes++; } else { lui += v; if (avant[i].etat === TABLE) lui0++; if (p.etat === TABLE) lui0--; } });
    const k = reste ? 1 : 0; n += k * (g.pos * (moi - lui) + g.garde * gardes + g.chasse * lui0); if (style === 'gege') n += k * 0.9 * lui0; if (style === 'mado') n += k * 0.5 * gardes; if (style === 'nino') P.forEach(p => { if (p.eq === eq && p.etat === TABLE && p.u > F.L - R * 2) n += 0.5; }); return n;
  }
  function* choisir(P, i, F, a, o) { // o : { sus, niveau, style, seul }
    const g = { ...REGL, ...o.g }, reste = P.filter(p => p.etat === RESERVE).length - 1, eq = P[i].eq, bord = F.W / 2 - R - 0.012, C = [], [sv, st] = MAIN[o.niveau], adv = P.filter(p => p.etat === TABLE && (p.eq !== eq || o.seul)), long = F.L;
    const X0 = [-0.6, 0, 0.6].map(k => k * bord), sur = Math.min(0.32, 2 * sv * long * 0.8);
    for (const x0 of X0) for (const k of [-0.75, -0.3, 0.1, 0.45, 0.8]) for (const d of [0.012, 0.065, 0.065 + sur, 0.21, 0.36]) C.push(tir(x0, k * bord, long - d, a));
    for (const p of adv) for (const x0 of X0) for (const q of [-0.55, 0, 0.55]) for (const plus of [0.12, 0.7]) { const dx = p.x + q * R * 2 - x0, du = p.u - LACHER, l = Math.hypot(dx, du) || 1; if (du > 0.1) C.push({ x: x0, u: LACHER, v: Math.sqrt(2 * a * (l + plus * (1 + long * 0.12))), t: Math.atan2(dx, du) }); }
    const N = o.niveau < 1 ? 3 : o.niveau < 3 ? 5 : 7; let best = null, bs = -1e9;
    for (const c of C) {
      let s = 0, m = 1e9; for (let k = 0; k < N; k++) { const Q = copie(P), p = Q[i], [vx, vu] = vitesse(c, ALEA[k][0] * sv, ALEA[k][1] * st); Object.assign(p, { etat: TABLE, x: c.x, u: c.u, vx, vu, w: 0 }); prevoir(Q, F, a, p); const j = juger(Q, F, eq, o.sus, o.style, o.seul, P, reste, g); s += j; m = Math.min(m, j); }
      s = s / N + (o.style === 'mado' ? 0.45 : g.risque) * m + Math.random() * [1.6, 0.9, 0.2, 0.04][o.niveau]; if (s > bs) { bs = s; best = c; } yield 0;
    }
    const [vx, vu] = vitesse(best, normal() * sv, normal() * st); return { x: best.x, u: LACHER, vx, vu, w: normal() * 3 };
  }

  return { R, H, PAS, ZONE, DEPART, LACHER, FORMATS, GLISSE, RESERVE, TABLE, TOMBE, palet, copie, pas, jusquauBout, valeur, compter, serie, elan, doser, tirer, prevision, BORD, choisir };
}
if (typeof module !== 'undefined') module.exports = MOTEUR;
