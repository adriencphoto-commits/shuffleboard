/* ============================================================
   DEUX JOUEURS : liaison directe entre navigateurs (WebRTC).
   PeerJS ne sert qu'à se trouver avec un code à 6 chiffres.
   Chaque lancer passe par un canal sûr et les deux appareils
   refont la même glisse ; les gestes passent par un canal rapide.
   ============================================================ */
const PEER_LIB = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js';
const VERSION = +'@V@' || 1, KEEP = 180000;
const PREFIX = 'ludaro-shuffleboard-v1-', PK = 30;

/* Trop de codes faux : on attend 5 minutes, puis 10, 20… une heure au plus. Le compte est commun aux jeux du site. */
const ESSAIS = {
  MAX: 5, FENETRE: 6e5, PAUSE: 3e5, PLAFOND: 36e5, cle: 'ludaro-essais', mem: null,
  lire() {
    let e = this.mem; const now = Date.now(); try { e = JSON.parse(localStorage.getItem(this.cle) || 'null') || e; } catch (x) { } e = e || {};
    const fin = Math.min(+e.fin || 0, now + this.PLAFOND);
    return { t: (Array.isArray(e.t) ? e.t : []).filter(x => x <= now && now - x < this.FENETRE), fin, n: now - fin < 864e5 ? Math.min(+e.n || 0, 9) : 0 };
  },
  noter(e) { this.mem = e; try { localStorage.setItem(this.cle, JSON.stringify(e)); } catch (x) { } },
  attente() { return Math.max(0, this.lire().fin - Date.now()); },
  faux() { // rend le nombre d'essais qui restent
    const e = this.lire(); e.t.push(Date.now()); const reste = this.MAX - e.t.length;
    if (reste <= 0) { e.fin = Date.now() + Math.min(this.PLAFOND, this.PAUSE * 2 ** e.n); e.n++; e.t = []; }
    this.noter(e); return Math.max(0, reste);
  },
  bon() { this.noter({ t: [], fin: 0, n: 0 }); },
  mot() { const m = Math.ceil(this.attente() / 60000); return `Trop de codes faux. Réessaie dans ${m} minute${m > 1 ? 's' : ''}.`; }
};
const hasard = n => { const a = crypto.getRandomValues(new Uint32Array(n)); return Array.from(a); };

class Net {
  constructor(etat) { // etat() : la partie en cours, pour la retrouver après une coupure
    this.etat = etat; this.on = false; this.host = false; this.status = ''; this.code = ''; this.cut = 0; this.note = ''; this.jeton = ''; this.old = false; this.garde = null;
    this.onChange = () => { }; this.onEvent = () => { }; this.onMessage = () => { }; this.reset();
  }
  reset() { this.seq = 0; this.rseq = -1; this.ready = this.peerReady = false; this.last = 0; this.pose = null; }

  /* ---------- connexion ---------- */
  lib() { return window.Peer ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = PEER_LIB; s.integrity = 'sha384-x0YgkOr/3UOZP2CRDxGW9e0Q+2Qjyr3uJrm4xU32Y7ZCNAo7Cc7bjhrZMi/dwczu'; s.crossOrigin = 'anonymous'; s.onload = ok; s.onerror = () => no(new Error('lib')); document.head.append(s); }); }
  set(st) { this.status = st; this.onChange(); }
  async open(id) {
    await this.lib();
    return new Promise((ok, no) => {
      const p = new Peer(id, window.PEER_OPT || {}), t = setTimeout(() => { p.destroy(); no(new Error('delai')); }, 12000); this.peer = p;
      p.on('open', () => { clearTimeout(t); ok(p); });
      p.on('error', e => { clearTimeout(t); no(e); if (this.peer === p && this.fail) this.fail(e); });
      p.on('disconnected', () => { if (this.peer === p && !p.destroyed) setTimeout(() => { try { if (p.disconnected && !p.destroyed) p.reconnect(); } catch (e) { } }, 800); });
      p.on('connection', c => this.incoming(c));
    });
  }
  async create() {
    this.close(true); this.host = true; this.note = ''; this.jeton = hasard(4).map(x => x.toString(36)).join(''); this.set('ouverture');
    for (let k = 0; k < 4; k++) {
      const code = String(hasard(1)[0] % 1e6).padStart(6, '0');
      try { await this.open(PREFIX + code); this.code = code; this.set('attente'); return; }
      catch (e) { if (this.peer) this.peer.destroy(); if (e.type !== 'unavailable-id') { this.error(e); return; } }
    }
    this.error(new Error('code'));
  }
  incoming(c) { // côté hôte
    const m = c.metadata || {};
    if (!this.host) return c.close();
    if (!(m.j && m.j === this.jeton) && (this.on || this.conn)) { c.on('open', () => { c.send({ k: 'complet' }); setTimeout(() => c.close(), 400); }); return; }
    this.link(c);
  }
  async join(code) {
    if (ESSAIS.attente()) return this.error(new Error('pause')); this.close(true); this.host = false; this.code = code; this.jeton = ''; this.old = false; this.set('recherche');
    try {
      const p = await this.open(undefined);
      this.fail = e => { if (!this.on) this.error(e); };
      this.link(p.connect(PREFIX + code, { reliable: true, serialization: 'json', metadata: { v: VERSION } }));
      this.timer = setTimeout(() => { if (!this.on) this.error(new Error('direct')); }, 15000);
    } catch (e) { this.error(e); }
  }
  error(e) {
    const t = e && e.type, reste = t === 'peer-unavailable' ? ESSAIS.faux() : -1, m = e.message === 'pause' || reste === 0 ? ESSAIS.mot() : reste > 0 ? `Aucune table avec ce code. Vérifie les chiffres, et que ton ami a bien sa page ouverte.${reste < 3 ? ` Encore ${reste} essai${reste > 1 ? 's' : ''}.` : ''}`
      : e.message === 'complet' ? 'Cette table est déjà complète.' : e.message === 'direct' ? 'La liaison directe n’aboutit pas. Essayez sur le même Wi-Fi.'
      : e.message === 'vieux' ? 'Ta version du jeu est plus ancienne que celle de ton ami. Mets-la à jour, tu reviendras à sa table.' : e.message === 'ami' ? 'Ton ami a une version plus ancienne du jeu. Demande-lui de recharger sa page, puis d’ouvrir une nouvelle table.' : 'Service de mise en relation injoignable. Réessaie dans un instant.';
    const c = this.code; this.close(true); this.old = e.message === 'vieux'; this.oldCode = c; this.err = m; this.set('erreur'); this.err = '';
  }
  link(c) {
    const prev = this.conn; this.conn = c; if (prev && prev !== c) try { prev.close(); } catch (e) { }
    const mine = () => this.conn === c;
    c.on('open', () => {
      if (!mine()) return;
      // canal rapide, sans renvoi des paquets perdus : seule la dernière position compte
      const f = this.fast = c.peerConnection.createDataChannel('direct', { negotiated: true, id: 77, ordered: false, maxRetransmits: 0 });
      f.binaryType = 'arraybuffer'; f.onmessage = e => { if (mine() && this.on && e.data instanceof ArrayBuffer && e.data.byteLength === PK * 4) this.receive(new Float32Array(e.data)); };
      if (this.host) {
        const v = +(c.metadata || {}).v || 0;
        if (v !== VERSION) { // l'ami doit recharger ; la table reste ouverte
          c.send({ k: 'version', v: VERSION }); setTimeout(() => c.close(), 500); this.conn = this.fast = null;
          if (v > VERSION) return this.error(new Error('vieux')); this.note = 'Ton ami avait une version plus ancienne du jeu. Il doit recharger sa page, puis revenir avec le même code.'; return this.set(this.on ? this.status : 'attente');
        }
        c.send({ k: 'bonjour', v: VERSION, j: this.jeton }); this.settled();
      } else { clearTimeout(this.hello); this.hello = setTimeout(() => { if (mine() && !this.on) this.error(new Error('ami')); }, 5000); }
    });
    c.on('data', m => { if (!mine()) return; this.last = performance.now(); if (m && typeof m === 'object') this.greet(m) || (this.on && (m.k === 'pret' ? (this.peerReady = !!m.v, this.onEvent('pret', this.peerReady)) : m.k !== 'vie' && this.onMessage(m))); });
    c.on('close', () => { if (mine()) this.on ? this.drop() : (this.conn = null); }); c.on('error', () => { if (mine() && this.on) this.drop(); });
  }
  greet(m) { // premiers messages, avant la partie
    if (m.k === 'bonjour' && !this.host) {
      clearTimeout(this.hello); if (+m.v !== VERSION) { this.error(new Error(+m.v > VERSION ? 'vieux' : 'ami')); return true; }
      ESSAIS.bon(); this.jeton = String(m.j || ''); this.settled(); return true;
    }
    if (m.k === 'version') { this.error(new Error(+m.v > VERSION ? 'vieux' : 'ami')); return true; }
    if (m.k === 'complet') { this.error(new Error('complet')); return true; }
    if (m.k === 'adieu') { this.gone(); return true; }
    return false;
  }
  settled() {
    const again = this.on; clearTimeout(this.timer); this.reset(); this.fail = null; this.cut = 0; this.note = ''; this.on = true; this.last = this.tick = performance.now();
    clearInterval(this.beat); this.beat = setInterval(() => this.pulse(), 1000);
    this.set('connecte'); this.onEvent(again ? 'retour' : 'connecte'); this.save();
  }
  /* ---------- coupures : la table est gardée trois minutes ---------- */
  pulse() {
    const now = performance.now(), slept = now - this.tick > 3500; this.tick = now;
    if (this.cut) return this.retry(now);
    if (slept) this.last = Math.max(this.last, now - 3000); // page réveillée : laisser une chance à la liaison
    this.tell({ k: 'vie' }); this.save(); if (now - this.last > 6000) this.drop();
  }
  drop() {
    if (!this.on || this.cut) return; const c = this.conn; this.conn = this.fast = null; if (c) try { c.close(); } catch (e) { }
    this.cut = this.tick = performance.now(); this.next = 0; this.peerReady = false; this.fail = null; this.onEvent('coupe'); this.onChange();
  }
  async retry(now) {
    if (now - this.cut > KEEP) return this.gone(); this.onChange();
    if (now < this.next || this.busy) return; this.next = now + 4500; this.busy = true;
    try {
      let p = this.peer; if (!p || p.destroyed) p = await this.open(this.host ? PREFIX + this.code : undefined);
      if (this.cut && !this.host) this.link(p.connect(PREFIX + this.code, { reliable: true, serialization: 'json', metadata: { v: VERSION, j: this.jeton } }));
    } catch (e) { if (this.peer) this.peer.destroy(); } finally { this.busy = false; }
  }
  save() { try { sessionStorage.setItem('shuffleboard-table', JSON.stringify({ v: VERSION, code: this.code, host: this.host, j: this.jeton, p: this.etat(), t: Date.now() })); } catch (e) { } }
  forget() { try { sessionStorage.removeItem('shuffleboard-table'); } catch (e) { } }
  restore() { // page rechargée ou fermée par le téléphone en pleine partie
    let r; try { r = JSON.parse(sessionStorage.getItem('shuffleboard-table') || 'null'); } catch (e) { } this.forget();
    if (!r || r.v !== VERSION || !/^\d{6}$/.test(r.code) || !(Date.now() - r.t < KEEP)) return false;
    this.host = !!r.host; this.code = r.code; this.jeton = String(r.j); this.reset(); this.on = true; this.status = 'connecte'; this.garde = r.p;
    this.cut = this.tick = performance.now(); this.next = this.cut + 600; this.beat = setInterval(() => this.pulse(), 1000); this.lib().catch(() => { }); this.onEvent('connecte'); this.onEvent('coupe'); return true;
  }
  gone(said) { if (!this.on) return; if (said) this.tell({ k: 'adieu' }); this.close(true); this.set('parti'); this.onEvent('parti'); }
  close(quiet) {
    clearInterval(this.beat); clearTimeout(this.timer); clearTimeout(this.hello); this.on = false; this.cut = 0; this.fast = null; this.fail = null; this.forget();
    const c = this.conn, p = this.peer; this.conn = this.peer = null;
    setTimeout(() => { if (c) try { c.close(); } catch (e) { } if (p) p.destroy(); }, 250);
    this.code = ''; if (!quiet) this.set('');
  }
  tell(m) { if (this.on && this.conn && this.conn.open) this.conn.send(m); }

  /* ---------- gestes ---------- */
  setReady(v) { if (v !== this.ready) { this.ready = v; this.tell({ k: 'pret', v }); } }
  get live() { return this.on && !this.cut && this.ready && this.peerReady; }
  // tête (7), deux mains (présence + 7), palet tenu (présence, numéro, x, z, angle)
  send(h, m, tenue) {
    const f = this.fast; if (!this.on || !f || f.readyState !== 'open' || f.bufferedAmount > 20000) return; const p = this.buf || (this.buf = new Float32Array(PK)); p.fill(0); p[0] = ++this.seq; if (h) { p[1] = 1; for (let i = 0; i < 7; i++) p[2 + i] = h[i]; }
    m.forEach((q, i) => { if (!q) return; const o = 9 + i * 8; p[o] = q.length > 3 ? 2 : 1; for (let k = 0; k < q.length; k++) p[o + 1 + k] = q[k]; }); if (tenue) { p[25] = 1; for (let i = 0; i < 4; i++) p[26 + i] = tenue[i]; } try { f.send(p.buffer); } catch (e) { }
  }
  receive(p) {
    if (p[0] <= this.rseq) return; for (let i = 0; i < PK; i++) if (!Number.isFinite(p[i])) return; this.rseq = p[0]; this.last = performance.now(); const L = (o, n) => Array.from(p.subarray(o, o + n));
    this.pose = { h: p[1] ? L(2, 7) : null, m: [0, 1].map(i => p[9 + i * 8] ? L(10 + i * 8, p[9 + i * 8] === 2 ? 7 : 3) : null), t: p[25] ? L(26, 4) : null };
  }
}
