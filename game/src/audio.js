// Tiny WebAudio synth: engine hum, drift squeal, item chimes, hit thud.
// No audio files, no network; starts only after a user gesture.
export class KartAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
  }
  ensure() {
    if (this.ctx || this.muted) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.0;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 720;
      this.engineOsc.connect(filter).connect(this.engineGain).connect(this.ctx.destination);
      this.engineOsc.start();
    } catch { this.ctx = null; }
  }
  setEngine(speedPct, drifting, boosting) {
    if (!this.ctx || !this.engineOsc) return;
    const t = this.ctx.currentTime;
    const freq = 62 + speedPct * 168 + (boosting ? 42 : 0) + (drifting ? 18 : 0);
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
    this.engineGain.gain.setTargetAtTime(this.muted ? 0 : 0.028 + speedPct * 0.035, t, 0.08);
  }
  tone(freq, dur = 0.16, type = 'sine', vol = 0.12, slideTo = null) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }
  pickup() { this.tone(880, 0.14, 'triangle', 0.14, 1320); }
  boost() { this.tone(320, 0.42, 'sawtooth', 0.10, 980); }
  hit() { this.tone(180, 0.30, 'square', 0.14, 62); }
  count(final) { this.tone(final ? 1046 : 587, final ? 0.5 : 0.2, 'triangle', 0.16); }
  fanfare() {
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.34, 'triangle', 0.15), i * 150);
    });
  }
  toggleMute() {
    this.muted = !this.muted;
    if (this.engineGain) this.engineGain.gain.value = 0;
    return this.muted;
  }
}
