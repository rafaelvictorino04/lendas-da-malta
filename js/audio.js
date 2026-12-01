// Sons sintetizados com WebAudio (sem ficheiros externos) + locutor por voz
export class Audio {
  constructor() {
    this.ctx = null;
    this.volume = +(localStorage.getItem('ldm_vol') ?? 0.6);
    this.voice = localStorage.getItem('ldm_voice') !== '0';
    this.last = {};
  }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    } catch { this.ctx = null; }
  }
  setVolume(v) { this.volume = v; localStorage.setItem('ldm_vol', v); if (this.master) this.master.gain.value = v; }
  setVoice(on) { this.voice = on; localStorage.setItem('ldm_voice', on ? '1' : '0'); }

  tone(type, f0, f1, dur, vol, delay = 0) {
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.05);
  }
  noiseHit(dur, vol, freq, q = 1, type = 'lowpass', delay = 0) {
    const c = this.ctx, t = c.currentTime + delay;
    const s = c.createBufferSource(); s.buffer = this.noise;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }
  play(name, vol = 1) {
    if (!this.ctx || this.volume <= 0 || vol <= 0.02) return;
    const now = performance.now();
    if (this.last[name] && now - this.last[name] < 45) return;
    this.last[name] = now;
    const v = vol;
    switch (name) {
      case 'hit': this.noiseHit(0.08, 0.25 * v, 1800, 1); this.tone('square', 180, 80, 0.06, 0.05 * v); break;
      case 'swing': this.noiseHit(0.22, 0.25 * v, 900, 0.8, 'bandpass'); break;
      case 'shootsmall': this.tone('triangle', 900, 300, 0.08, 0.06 * v); break;
      case 'shot': this.noiseHit(0.12, 0.4 * v, 3000, 0.7, 'highpass'); this.tone('square', 300, 60, 0.12, 0.08 * v); break;
      case 'cannon': this.noiseHit(0.5, 0.6 * v, 400); this.tone('sawtooth', 120, 30, 0.5, 0.15 * v); break;
      case 'magic': this.tone('sine', 500, 1200, 0.25, 0.12 * v); this.tone('triangle', 750, 1800, 0.2, 0.06 * v, 0.03); break;
      case 'boom': this.noiseHit(0.35, 0.5 * v, 700); this.tone('sine', 160, 40, 0.35, 0.2 * v); break;
      case 'bigboom': this.noiseHit(0.9, 0.8 * v, 500); this.tone('sine', 110, 25, 0.9, 0.35 * v); break;
      case 'ult': this.tone('sawtooth', 220, 880, 0.4, 0.08 * v); this.tone('sine', 330, 1320, 0.4, 0.08 * v, 0.05); break;
      case 'shout': this.tone('sawtooth', 180, 120, 0.4, 0.12 * v); this.noiseHit(0.3, 0.15 * v, 600, 2, 'bandpass'); break;
      case 'dash': this.noiseHit(0.25, 0.3 * v, 1200, 1, 'bandpass'); break;
      case 'buff': this.tone('triangle', 400, 800, 0.3, 0.1 * v); break;
      case 'stealth': this.tone('sine', 600, 150, 0.4, 0.1 * v); break;
      case 'throw': this.noiseHit(0.15, 0.2 * v, 1500, 1, 'bandpass'); this.tone('triangle', 300, 500, 0.12, 0.05 * v); break;
      case 'shield': this.tone('sine', 700, 900, 0.3, 0.1 * v); this.tone('sine', 1050, 1400, 0.3, 0.05 * v); break;
      case 'heal': this.tone('sine', 520, 780, 0.35, 0.1 * v); this.tone('sine', 660, 990, 0.35, 0.07 * v, 0.08); break;
      case 'build': this.tone('square', 200, 200, 0.06, 0.06 * v); this.tone('square', 260, 260, 0.06, 0.06 * v, 0.1); this.tone('square', 320, 320, 0.08, 0.06 * v, 0.2); break;
      case 'zap': this.noiseHit(0.25, 0.35 * v, 4000, 3, 'bandpass'); this.tone('sawtooth', 1200, 200, 0.2, 0.08 * v); break;
      case 'missile': this.noiseHit(0.8, 0.25 * v, 900, 1, 'bandpass'); this.tone('sawtooth', 300, 900, 0.8, 0.05 * v); break;
      case 'wind': this.noiseHit(0.4, 0.25 * v, 700, 3, 'bandpass'); break;
      case 'bubble': this.tone('sine', 300, 900, 0.15, 0.12 * v); this.tone('sine', 500, 1200, 0.1, 0.08 * v, 0.08); break;
      case 'tower': this.tone('sine', 300, 120, 0.25, 0.12 * v); this.noiseHit(0.2, 0.15 * v, 1500); break;
      case 'towerfall': this.noiseHit(1.4, 0.8 * v, 300); this.tone('sine', 80, 25, 1.4, 0.35 * v); break;
      case 'death': this.tone('sawtooth', 300, 60, 0.6, 0.12 * v); break;
      case 'recall': this.tone('sine', 300, 600, 1.2, 0.06 * v); break;
      case 'recalldone': this.tone('sine', 600, 1200, 0.3, 0.1 * v); break;
      case 'potion': this.tone('sine', 400, 300, 0.12, 0.08 * v); this.tone('sine', 500, 380, 0.12, 0.06 * v, 0.12); break;
      case 'blink': this.tone('sine', 1200, 300, 0.2, 0.12 * v); break;
      case 'epic': this.tone('sawtooth', 110, 110, 1.0, 0.1 * v); this.tone('sawtooth', 165, 165, 1.0, 0.08 * v); this.tone('sawtooth', 220, 220, 1.0, 0.06 * v, 0.2); break;
      case 'levelup': [523, 659, 784, 1046].forEach((f, i) => this.tone('triangle', f, f, 0.15, 0.08 * v, i * 0.07)); break;
      case 'gold': this.tone('square', 1300, 1300, 0.05, 0.04 * v); this.tone('square', 1700, 1700, 0.08, 0.04 * v, 0.05); break;
      case 'click': this.tone('triangle', 800, 600, 0.05, 0.06 * v); break;
      case 'buy': this.tone('square', 900, 900, 0.05, 0.05 * v); this.tone('square', 1350, 1350, 0.1, 0.05 * v, 0.06); break;
      case 'error': this.tone('square', 200, 150, 0.12, 0.06 * v); break;
      case 'kill': this.tone('sawtooth', 440, 440, 0.12, 0.08 * v); this.tone('sawtooth', 660, 660, 0.25, 0.08 * v, 0.12); break;
      case 'victory': [392, 523, 659, 784, 1046].forEach((f, i) => this.tone('triangle', f, f, 0.4, 0.1 * v, i * 0.15)); break;
      case 'defeat': [392, 349, 311, 262].forEach((f, i) => this.tone('sawtooth', f, f * 0.98, 0.5, 0.07 * v, i * 0.25)); break;
      default: break;
    }
  }
  say(text) {
    if (!this.voice || !window.speechSynthesis) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text.replace(/[!:]/g, ' '));
      u.lang = 'pt-PT'; u.rate = 1.05; u.pitch = 0.9; u.volume = Math.min(1, this.volume + 0.2);
      const v = window.speechSynthesis.getVoices().find((x) => x.lang && x.lang.toLowerCase().startsWith('pt-pt')) || window.speechSynthesis.getVoices().find((x) => x.lang && x.lang.toLowerCase().startsWith('pt'));
      if (v) u.voice = v;
      window.speechSynthesis.speak(u);
    } catch { /* sem voz */ }
  }
}
