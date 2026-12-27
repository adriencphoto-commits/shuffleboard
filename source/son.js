/* ============================================================
   SONS : tout est synthétisé, placé là où ça se passe.
   ============================================================ */
class Son {
  constructor() { this.on = true; }
  init() {
    if (this.ctx) { this.ctx.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.ctx = new A(); this.charger(); document.addEventListener('visibilitychange', () => { this.dort = document.hidden; document.hidden ? c.suspend() : c.resume(); });
    this.out = c.createDynamicsCompressor(); this.out.connect(c.destination); const n = c.sampleRate, b = this.noise = c.createBuffer(1, n, n), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  }
  /* sons enregistrés du dossier sons/ (créés avec ElevenLabs) ; si un fichier manque, le son synthétisé joue à sa place */
  charger() { this.e = {}; for (const n of ['choc', 'bistrot', 'gagne', 'gagne2', 'perdu', 'perdu2', 'salle-bravo', 'salle-explose', 'salle-oh', 'salle-rires', 'joie', 'contre']) fetch('sons/' + n + '.mp3').then(r => r.ok ? r.arrayBuffer() : null).then(b => b && this.ctx.decodeAudioData(b)).then(b => { if (b) { this.e[n] = b; if (this.charge) this.charge(n); } }).catch(() => { }); }
  jouer(n, o, g = 1, r = 1) { const b = this.e[n], c = this.ctx; if (!b) return false; const s = c.createBufferSource(), a = c.createGain(); s.buffer = b; s.playbackRate.value = r; a.gain.value = g; s.connect(a).connect(o); s.start(); return true; }
  boucle(n) { const c = this.ctx, s = c.createBufferSource(), a = c.createGain(); s.buffer = this.e[n]; s.loop = true; a.gain.value = 0; s.connect(a).connect(this.out); s.start(); return a.gain; }
  charge(n) { if (n === 'bistrot') this.salle = this.boucle(n); }
  fond(v) { if (this.salle) this.salle.setTargetAtTime(this.on ? v : 0, this.ctx.currentTime, 0.8); }
  get ok() { return this.ctx && this.on; }
  lieu(v) { const p = this.ctx.createPanner(); p.panningModel = 'equalpower'; p.refDistance = 0.8; p.rolloffFactor = 0.7; if (p.positionX) { p.positionX.value = v.x; p.positionY.value = v.y; p.positionZ.value = v.z; } else p.setPosition(v.x, v.y, v.z); p.connect(this.out); setTimeout(() => p.disconnect(), 4000); return p; }
  listener(p, f, u) { if (!this.ctx) return; if (this.dort) { this.dort = false; this.ctx.resume(); } const l = this.ctx.listener; if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; l.upX.value = u.x; l.upY.value = u.y; l.upZ.value = u.z; } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); } }
  tone(dst, f, dur, g, type = 'sine', f1, delay = 0) { const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.002); a.gain.exponentialRampToValueAtTime(1e-4, t + dur); o.connect(a).connect(dst); o.start(t); o.stop(t + dur + 0.02); }
  burst(dst, f, q, dur, g, delay = 0) { const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource(), b = c.createBiquadFilter(), a = c.createGain(); s.buffer = this.noise; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.0015); a.gain.exponentialRampToValueAtTime(1e-4, t + dur); s.connect(b).connect(a).connect(dst); s.start(t, Math.random() * 0.8); s.stop(t + dur + 0.02); }
  /* La glisse : un souffle grave continu, posé sur le palet le plus rapide. */
  glisse(v, vit) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime; if (!this.gl) { if (!this.on || vit < 0.02) return; const s = c.createBufferSource(), a = c.createBiquadFilter(), b = c.createBiquadFilter(), g = c.createGain(), p = c.createPanner(); s.buffer = this.noise; s.loop = true; a.type = 'lowpass'; a.Q.value = 0.8; b.type = 'highpass'; b.frequency.value = 90; g.gain.value = 0; p.panningModel = 'equalpower'; p.refDistance = 0.8; p.rolloffFactor = 0.7; s.connect(a).connect(b).connect(g).connect(p).connect(this.out); s.start(); this.gl = { a, g, p }; }
    const G = this.gl, q = this.on ? Math.min(1, vit / 1.4) : 0; G.g.gain.setTargetAtTime(q > 0.004 ? 0.05 + 0.30 * q : 0, t, 0.03); G.a.frequency.setTargetAtTime(260 + 1500 * q, t, 0.04); if (v) if (G.p.positionX) { G.p.positionX.setTargetAtTime(v.x, t, 0.03); G.p.positionY.setTargetAtTime(v.y, t, 0.03); G.p.positionZ.setTargetAtTime(v.z, t, 0.03); } else G.p.setPosition(v.x, v.y, v.z);
  }
  choc(v, f) { // deux palets d'acier : un « clac » net qui sonne un peu
    if (!this.ok) return; const p = this.lieu(v), g = Math.min(1, 0.10 + f * 0.75), r = 0.97 + Math.random() * 0.06; if (this.jouer('choc', p, 1.1 * g, r)) return; this.burst(p, 4200 * r, 0.9, 0.012, 0.9 * g); for (const [q, a, d] of [[2380, 0.34, 0.09], [3910, 0.22, 0.13], [6150, 0.12, 0.08], [980, 0.30, 0.035]]) this.tone(p, q * r, d, a * g, 'sine'); this.burst(p, 700, 0.8, 0.03, 0.5 * g);
  }
  chute(v, f = 1) { if (!this.ok) return; const p = this.lieu(v), r = 0.95 + Math.random() * 0.1; this.tone(p, 150 * r, 0.13, 0.7 * f, 'triangle', 82); this.burst(p, 420, 0.7, 0.08, 0.8 * f); this.tone(p, 2380 * r, 0.05, 0.07 * f); }
  pose(v, f = 1) { if (!this.ok) return; const p = this.lieu(v), r = 0.95 + Math.random() * 0.1; this.tone(p, 420 * r, 0.05, 0.35 * f, 'triangle', 260); this.burst(p, 1900 * r, 0.8, 0.022, 0.5 * f); this.tone(p, 2380 * r, 0.05, 0.05 * f); }
  leve(v) { if (this.ok) this.burst(this.lieu(v), 2400, 0.7, 0.05, 0.10); }
  coeur() { if (this.ok) { this.tone(this.out, 62, 0.16, 0.30, 'sine', 44); this.tone(this.out, 58, 0.18, 0.20, 'sine', 40, 0.17); } }
  point(v, n) { if (this.ok) { const p = this.lieu(v); this.tone(p, 523 * Math.pow(1.1225, n * 2), 0.35, 0.24, 'triangle'); this.tone(p, 1046 * Math.pow(1.1225, n * 2), 0.22, 0.08); } }
  cloche(v) { if (!this.ok) return; const p = this.lieu(v); this.burst(p, 3000, 1, 0.012, 0.4); for (const [f, a, d] of [[2093, 0.22, 1.9], [2101, 0.14, 1.7], [4310, 0.10, 1.1], [6580, 0.06, 0.6], [1046, 0.05, 0.9]]) this.tone(p, f, d, a); }
  tick(hi) { if (this.ok) this.tone(this.out, hi ? 1180 : 820, 0.05, 0.06, 'triangle'); }
  final(q) { if (this.ok && !(q < 2 && this.jouer(Verdict.musique(this, q ? 'perdu' : 'gagne'), this.out, 0.8))) (q === 0 ? [392, 494, 587, 784] : q === 1 ? [392, 349, 311, 262] : [392, 440, 392, 440]).forEach((f, i) => this.tone(this.out, f, 0.4, 0.13, 'triangle', 0, i * 0.14)); }
}
