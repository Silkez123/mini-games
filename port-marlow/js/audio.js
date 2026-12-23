// All sound is synthesised here: engine, tyres, crashes, siren and three radio stations.
'use strict';
const Snd = {
  on: true, st: 0, step: 0, next: 0,
  STATIONS: [
    { name: 'Harbor FM', sub: 'slow synth for the coast road', bpm: 92, wave: 'sawtooth', ch: [[45,60,64,67],[41,60,65,69],[48,64,67,72],[43,59,62,67]], kick: '1000001010000010', hat: '0010001000100011', snare: '0000100000001000', bass: '1001001010010010', arp: 1 },
    { name: 'Dockside 808', sub: 'heavy low end', bpm: 74, wave: 'square', ch: [[38,62,65,69],[38,62,65,72],[34,58,62,65],[36,60,64,67]], kick: '1000000100100000', hat: '1011101110111111', snare: '0000100000001000', bass: '1000000100100000', arp: 0 },
    { name: 'Radio Sandpiper', sub: 'bright and quick', bpm: 124, wave: 'triangle', ch: [[48,64,67,71],[45,64,69,72],[41,65,69,72],[43,62,67,71]], kick: '1000100010001000', hat: '0010001000100010', snare: '0000100000001000', bass: '0010001000100010', arp: 2 }],
  init() {
    if (this.a) { this.a.resume(); return; } try { const a = this.a = new (window.AudioContext||window.webkitAudioContext)(), g = (v, to) => { const n = a.createGain(); n.gain.value = v; n.connect(to); return n; };
      this.out = g(this.on ? .7 : 0, a.destination); this.fx = g(.8, this.out); this.music = g(0, this.out);
      const nb = a.createBuffer(1,a.sampleRate,a.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random()*2-1; this.noise = nb;
      this.eg = g(0,this.fx); this.ef = a.createBiquadFilter(); this.ef.type = 'lowpass'; this.ef.frequency.value = 400; this.ef.connect(this.eg); this.e1 = a.createOscillator(); this.e1.type = 'sawtooth'; this.e2 = a.createOscillator(); this.e2.type = 'square'; const g2 = g(.5,this.ef); this.e1.connect(this.ef); this.e2.connect(g2); this.e1.start(); this.e2.start();
      const loop = (type, f, q) => { const s = a.createBufferSource(); s.buffer = nb; s.loop = true; const b = a.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const v = g(0,this.fx); s.connect(b); b.connect(v); s.start(); return v; };
      this.skid = loop('bandpass',1100,5); this.wind = loop('lowpass',500,.5); this.rain = loop('highpass',2500,.3);
      this.sg = g(0,this.fx); this.so = a.createOscillator(); this.so.type = 'triangle'; this.so.connect(this.sg); this.so.start();
      this.hg = g(0,this.fx); for (const f of [370,466]) { const o = a.createOscillator(); o.type = 'square'; o.frequency.value = f; const v = g(.3,this.hg); o.connect(v); o.start(); }
    } catch (e) { this.a = null; } },
  mute() { this.on = !this.on; if (this.a) this.out.gain.value = this.on ? .7 : 0; return this.on; },
  hit(f, q, v, len, type = 'lowpass') { if (!this.a) return; const a = this.a, s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime; s.buffer = this.noise; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.setValueAtTime(v,t); g.gain.exponentialRampToValueAtTime(.001,t+len); s.connect(b); b.connect(g); g.connect(this.fx); s.start(t,Math.random()*.4,len+.05); },
  crash(v) { this.hit(500+v*1400,.6,v*.8,.18+v*.4); }, splash() { this.hit(900,.4,.7,1); },
  tone(f, at, len, v, type = 'triangle', to = this.fx) { if (!this.a) return; const a = this.a, o = a.createOscillator(), g = a.createGain(), t = Math.max(a.currentTime,at); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(v,t+.01); g.gain.exponentialRampToValueAtTime(.001,t+len); o.connect(g); g.connect(to); o.start(t); o.stop(t+len+.05); return o; },
  jingle(n) { if (!this.a) return; const t = this.a.currentTime; ({ win: [523,659,784,1047], fail: [330,294,233], cash: [988,1319], go: [784], beep: [440] })[n].forEach((f, i) => this.tone(f,t+i*.12,.35,.22)); },
  frame(c) {
    if (!this.a) return; const a = this.a, t = a.currentTime, S = (p, v, k = .06) => p.setTargetAtTime(v,t,k);
    if (c && c.hp > 0 && !G.paused) { const v = Math.abs(c.fwd), g = v%11/11, f = 42+g*62+Math.min(v,40)*.9; S(this.e1.frequency,f); S(this.e2.frequency,f*.5); S(this.ef.frequency,260+Math.abs(c.thr)*700+v*16); S(this.eg.gain,.07+Math.abs(c.thr)*.07); S(this.skid.gain,c.slip > 3.5 && c.spd > 5 ? Math.min(.32,(c.slip-3)*.05) : 0); S(this.wind.gain,Math.min(.22,v*.005)); }
    else { S(this.eg.gain,0); S(this.skid.gain,0); S(this.wind.gain,.02); }
    S(this.rain.gain,World.rain*.06); let n = 1e9; for (const q of G.cars) if (q.on && q.siren) n = Math.min(n,dist2(q.x,q.z,G.player.x,G.player.z)); S(this.sg.gain,G.paused || n > 160 ? 0 : .11*(1-n/160),.1); this.so.frequency.setTargetAtTime(780+Math.sin(t*5.5)*260,t,.02);
    S(this.hg.gain,c && G.key.horn && !G.paused ? .3 : 0,.01); S(this.music.gain,c && this.st < 3 && !G.paused ? .5 : 0,.15);
    if (this.st < 3) { const s = this.STATIONS[this.st], sp = 60/s.bpm/4; if (this.next < t) this.next = t+.05; while (this.next < t+.2) { this.play(s,this.step++,this.next,sp); this.next += sp; } }
  },
  play(s, n, t, sp) {
    const k = n%16, bar = Math.floor(n/16)%4, ch = s.ch[bar], hz = m => 440*2**((m-69)/12), M = this.music, on = q => s[q][k] === '1';
    if (on('kick')) { const o = this.tone(120,t,.28,.7,'sine',M); if (o) o.frequency.exponentialRampToValueAtTime(40,t+.14); }
    const nz = (f, v, l) => { const a = this.a, b = a.createBufferSource(), q = a.createBiquadFilter(), g = a.createGain(); b.buffer = this.noise; q.type = 'highpass'; q.frequency.value = f; g.gain.setValueAtTime(v,t); g.gain.exponentialRampToValueAtTime(.001,t+l); b.connect(q); q.connect(g); g.connect(M); b.start(t,Math.random()*.5,l+.02); };
    if (on('snare')) nz(1500,.28,.16); if (on('hat')) nz(7000,.1,.05);
    if (on('bass')) this.tone(hz(ch[0]-(s.arp === 0 ? 12 : 0)),t,sp*2.4,.26,s.wave === 'sawtooth' ? 'triangle' : s.wave,M);
    if (k === 0) ch.slice(1).forEach(m => this.tone(hz(m),t,sp*15,.05,s.wave,M));
    if (s.arp && (k%2 === 0)) this.tone(hz(ch[1+(k/2)%3]+12),t,sp*1.8,s.arp === 2 ? .09 : .05,s.arp === 2 ? 'triangle' : 'square',M);
  }
};
