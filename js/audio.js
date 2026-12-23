/**
 * Hydra Bellows - Procedural Web Audio Manager
 * Synthesizes water flow, forge ambience, gentle background drone,
 * bellows compression whooshes, and metallic bumper pings.
 * Zero external audio assets required.
 */
window.HB = window.HB || {};

HB.AudioManager = class AudioManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.muted = false;
    this.initialized = false;
    this.ambienceStarted = false;
    this.lastBellowsTime = 0;
  }

  unlock() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.35;
      this.masterGain.connect(this.ctx.destination);
      this.initialized = true;
      this._startAmbience();
    } catch (_) {
      // Fail gracefully if Web Audio is unavailable
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.35, this.ctx.currentTime, 0.05);
    }
    return this.muted;
  }

  _startAmbience() {
    if (this.ambienceStarted || !this.ctx) return;
    this.ambienceStarted = true;

    // 1. Soft flowing water bed (bandpass-filtered noise)
    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const waterSrc = this.ctx.createBufferSource();
    waterSrc.buffer = noiseBuffer;
    waterSrc.loop = true;

    const waterFilter = this.ctx.createBiquadFilter();
    waterFilter.type = "bandpass";
    waterFilter.frequency.value = 420;
    waterFilter.Q.value = 0.7;

    const waterGain = this.ctx.createGain();
    waterGain.gain.value = 0.09;

    waterSrc.connect(waterFilter);
    waterFilter.connect(waterGain);
    waterGain.connect(this.masterGain);
    waterSrc.start();

    // 2. Low warm forge rumble & subtle fantasy-industrial drone
    const droneOsc = this.ctx.createOscillator();
    droneOsc.type = "triangle";
    droneOsc.frequency.value = 55; // A1 low warm hum

    const droneFilter = this.ctx.createBiquadFilter();
    droneFilter.type = "lowpass";
    droneFilter.frequency.value = 140;

    const droneGain = this.ctx.createGain();
    droneGain.gain.value = 0.07;

    droneOsc.connect(droneFilter);
    droneFilter.connect(droneGain);
    droneGain.connect(this.masterGain);
    droneOsc.start();
  }

  playBellows() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastBellowsTime < 0.22) return;
    this.lastBellowsTime = now;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.16);

    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  playRebound() {
    if (!this.initialized || this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(520 + Math.random() * 140, now);
    osc.frequency.exponentialRampToValueAtTime(310, now + 0.09);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }
};
