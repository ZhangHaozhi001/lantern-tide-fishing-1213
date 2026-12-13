// Tiny procedural sound kit. No audio files, no network.
export class SoundKit {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    return true;
  }

  tone(freq, dur, type = "sine", gain = 0.18, slideTo = null, delay = 0) {
    if (this.muted || !this.ensure()) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise(dur, gain = 0.12, filterFreq = 900, delay = 0) {
    if (this.muted || !this.ensure()) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = filterFreq;
    const g = this.ctx.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(this.master);
    src.start(t0);
  }

  cast() { this.noise(0.35, 0.08, 1600); this.tone(520, 0.28, "sine", 0.05, 980); }
  splash(big = false) { this.noise(big ? 0.5 : 0.28, big ? 0.2 : 0.12, big ? 620 : 900); }
  nibble() { this.tone(880, 0.07, "sine", 0.07, 660); }
  bite() { this.tone(1180, 0.12, "triangle", 0.16, 880); this.tone(1560, 0.14, "triangle", 0.12, 1180, 0.08); }
  hook(perfect) {
    this.tone(perfect ? 990 : 740, 0.16, "triangle", 0.18, perfect ? 1480 : 990);
    if (perfect) this.tone(1980, 0.22, "sine", 0.1, null, 0.1);
    this.splash(true);
  }
  reelTick() { this.tone(1900 + Math.random() * 500, 0.03, "square", 0.018); }
  strain() { this.tone(150, 0.18, "sawtooth", 0.05, 110); }
  snap() { this.noise(0.16, 0.22, 2400); this.tone(420, 0.3, "sawtooth", 0.1, 90); }
  catchJingle(rarity) {
    const base = rarity === "Legendary" ? 660 : rarity === "Rare" ? 587 : 523;
    [0, 4, 7, 12].forEach((step, i) => {
      this.tone(base * Math.pow(2, step / 12), 0.34, "triangle", 0.14, null, i * 0.11);
    });
    if (rarity === "Legendary" || rarity === "Rare") {
      this.tone(base * 2, 0.6, "sine", 0.1, null, 0.48);
    }
  }
  coin() { this.tone(1568, 0.12, "square", 0.06); this.tone(2093, 0.2, "square", 0.05, null, 0.07); }
  click() { this.tone(660, 0.05, "triangle", 0.06); }
  quest() { [523, 659, 784].forEach((f, i) => this.tone(f, 0.25, "triangle", 0.1, null, i * 0.09)); }
}
