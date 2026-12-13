import { safeGet, safeSet, STORAGE_SOUND } from "../core.js";

export class SoundSystem {
  constructor() {
    this.context = null;
    this.master = null;
    this.noiseBuffer = null;
    this.muted = safeGet(STORAGE_SOUND) === "off";
  }

  init() {
    if (!this.context) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = this.muted ? 0 : 0.72;
      this.master.connect(this.context.destination);
      this.noiseBuffer = this.createNoiseBuffer(0.5);
    }
    if (this.context.state === "suspended") this.context.resume().catch(() => {});
  }

  createNoiseBuffer(duration) {
    const length = Math.ceil(this.context.sampleRate * duration);
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    return buffer;
  }

  setMuted(muted) {
    this.muted = muted;
    safeSet(STORAGE_SOUND, muted ? "off" : "on");
    if (this.master && this.context) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.72, this.context.currentTime, 0.015);
    }
  }

  tone(frequency, duration, type = "sine", volume = 0.05, endFrequency = frequency) {
    if (!this.context || !this.master || this.muted) return;
    const now = this.context.currentTime;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(Math.max(20, frequency), now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain);
    gain.connect(this.master);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);
  }

  noise(duration = 0.25, volume = 0.07, cutoff = 900) {
    if (!this.context || !this.master || this.muted) return;
    if (!this.noiseBuffer) this.noiseBuffer = this.createNoiseBuffer(0.5);
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    const now = this.context.currentTime;
    source.buffer = this.noiseBuffer;
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start(now, 0, duration);
  }

  shoot() { this.tone(680, 0.09, "square", 0.035, 190); }
  enemyShoot() { this.tone(210, 0.13, "sawtooth", 0.018, 90); }
  pickup() {
    this.tone(540, 0.12, "triangle", 0.04, 880);
    window.setTimeout(() => this.tone(880, 0.16, "triangle", 0.032, 1240), 70);
  }
  hit() { this.tone(150, 0.08, "square", 0.035, 75); }
  explosion() {
    this.noise(0.42, 0.11, 720);
    this.tone(105, 0.36, "sawtooth", 0.055, 35);
  }
  playerHit() {
    this.noise(0.18, 0.07, 1200);
    this.tone(120, 0.16, "square", 0.04, 55);
  }
  ui() { this.tone(440, 0.06, "sine", 0.025, 620); }
  countdown() { this.tone(520, 0.07, "square", 0.026, 460); }
  victory() {
    [0, 110, 220, 340].forEach((delay, index) => {
      window.setTimeout(
        () => this.tone(390 + index * 105, 0.24, "triangle", 0.045, 470 + index * 110),
        delay,
      );
    });
  }
  defeat() { this.tone(230, 0.65, "sawtooth", 0.05, 55); }

  // Clímax del Núcleo: alarma grave, caída del jefe y aviso de cambio de fase.
  bossAlarm() {
    this.noise(0.5, 0.06, 420);
    this.tone(92, 0.55, "sawtooth", 0.045, 48);
    window.setTimeout(() => this.tone(70, 0.5, "square", 0.035, 42), 240);
  }
  bossArrival() {
    this.noise(0.75, 0.16, 260);
    this.tone(58, 0.9, "sawtooth", 0.075, 28);
    window.setTimeout(() => this.tone(130, 0.4, "triangle", 0.04, 65), 120);
  }
  bossPhase() {
    this.tone(180, 0.22, "square", 0.045, 420);
    window.setTimeout(() => this.tone(420, 0.28, "sawtooth", 0.035, 120), 90);
  }
  bossTheme() {
    [0, 140, 280, 420].forEach((delay, index) => {
      window.setTimeout(
        () => this.tone(110 - index * 12, 0.3, "sawtooth", 0.032, 82 - index * 8),
        delay,
      );
    });
  }
}