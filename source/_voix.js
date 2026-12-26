/* La voix : micro coupé par défaut, liaison directe négociée par le canal du jeu. */
class Voice {
  constructor(net) { this.net = net; this.mic = false; this.foe = false; this.hear = true; this.stream = null; this.pc = null; this.audio = null; this.onChange = () => { }; }
  async toggle() {
    if (!this.net.on || this.asking) return; this.err = '';
    if (!this.stream) {
      this.asking = true;
      try { this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); }
      catch (e) { this.err = 'Micro refusé. Autorise-le dans les réglages du navigateur.'; this.onChange(); return; } finally { this.asking = false; }
      if (!this.net.on) return this.quit();
      this.mic = true; this.attach();
    } else this.mic = !this.mic;
    for (const t of this.stream.getTracks()) t.enabled = this.mic;
    this.net.tell({ k: 'mic', v: this.mic }); this.onChange();
  }
  // L'hôte propose toujours, l'invité répond : pas de négociation croisée. Ouvrir ou couper un micro ne renégocie rien.
  attach() { if (this.pc) this.plug(); else if (this.net.host) this.offer(); else this.net.tell({ k: 'rtc', go: 1 }); }
  plug() { const t = this.pc && this.pc.getTransceivers()[0], a = this.stream && this.stream.getAudioTracks()[0]; if (t && a && t.sender.track !== a) t.sender.replaceTrack(a).catch(() => { }); }
  make(id) {
    if (this.pc) this.pc.close(); const p = this.net.peer, pc = this.pc = new RTCPeerConnection((p && p.options && p.options.config) || {}); this.id = id; this.early = [];
    pc.onicecandidate = e => { if (e.candidate && this.pc === pc) this.net.tell({ k: 'rtc', id, c: e.candidate.toJSON() }); };
    pc.ontrack = e => { const a = this.audio || (this.audio = new Audio()); a.autoplay = true; a.srcObject = new MediaStream([e.track]); a.muted = !this.hear; a.play().catch(() => addEventListener('pointerdown', () => a.play().catch(() => { }), { once: true })); };
    return pc;
  }
  async offer() {
    const id = (this.last = (this.last || 0) + 1) + Date.now(), pc = this.make(id);
    try { pc.addTransceiver('audio', { direction: 'sendrecv' }); this.plug(); await pc.setLocalDescription(await pc.createOffer()); if (this.pc === pc) this.net.tell({ k: 'rtc', id, d: { type: 'offer', sdp: pc.localDescription.sdp } }); } catch (e) { }
  }
  signal(m) {
    if (m.k === 'mic') { this.foe = !!m.v; this.onChange(); return; }
    this.queue = (this.queue || Promise.resolve()).then(() => this.apply(m)).catch(() => { }); // dans l'ordre
  }
  async apply(m) {
    if (!this.net.on || this.net.cut) return; const d = m.d, ok = d && typeof d.sdp === 'string' && d.sdp.length < 60000;
    if (m.go && this.net.host) { if (!this.pc) await this.offer(); return; }
    if (ok && d.type === 'offer' && !this.net.host) {
      const pc = this.make(m.id); await pc.setRemoteDescription({ type: 'offer', sdp: d.sdp }); const t = pc.getTransceivers()[0]; if (t) t.direction = 'sendrecv'; this.plug();
      await pc.setLocalDescription(await pc.createAnswer()); this.net.tell({ k: 'rtc', id: m.id, d: { type: 'answer', sdp: pc.localDescription.sdp } });
    } else if (ok && d.type === 'answer' && this.net.host && this.pc && m.id === this.id) { await this.pc.setRemoteDescription({ type: 'answer', sdp: d.sdp }); for (const c of this.early.splice(0)) await this.pc.addIceCandidate(c); }
    else if (m.c && this.pc && m.id === this.id) { if (this.pc.remoteDescription) await this.pc.addIceCandidate(m.c); else this.early.push(m.c); }
  }
  // volume de la voix reçue, de 0 à 1 : lu dans les paquets, sans toucher au son
  niveau() { if (!this.foe || !this.pc) return 0; try { const r = this.pc.getReceivers()[0], q = r && r.getSynchronizationSources ? r.getSynchronizationSources()[0] : null; return q && performance.timeOrigin + performance.now() - q.timestamp < 600 || q && performance.now() - q.timestamp < 600 ? q.audioLevel || 0 : 0; } catch (e) { return 0; } }
  setHear(v) { this.hear = v; if (this.audio) this.audio.muted = !v; }
  cut() { if (this.pc) this.pc.close(); this.pc = null; this.queue = null; if (this.audio) this.audio.srcObject = null; this.foe = false; }
  back() { if (this.stream) { this.attach(); this.net.tell({ k: 'mic', v: this.mic }); } }
  quit() { this.cut(); if (this.stream) for (const t of this.stream.getTracks()) t.stop(); this.stream = null; this.mic = false; this.err = ''; }
}

