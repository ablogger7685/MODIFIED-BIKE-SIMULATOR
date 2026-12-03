/**
 * js/audio.js
 * Procedural Web Audio API synthesizer for motorcycle engines, gear shifts,
 * silencer backfire pops, and workshop clicks. Zero external MP3 failures.
 */

import { AUDIO_PROFILES } from '../assets/audio/sound_bank.js';

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.engineGain = null;
    this.oscMain = null;
    this.oscSub = null;
    this.lfo = null;
    this.lfoGain = null;
    this.filter = null;
    this.enabled = true;
    this.volume = 0.8;
    this.running = false;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.enabled ? this.volume : 0;
    this.masterGain.connect(this.ctx.destination);
  }

  setSettings(enabled, volume) {
    this.enabled = enabled;
    this.volume = volume;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(enabled ? volume : 0, this.ctx.currentTime, 0.03);
    }
  }

  startEngine(profileName = 'thumper', audioBoost = 0) {
    this.init();
    if (!this.ctx) return;
    this.stopEngine();

    const prof = AUDIO_PROFILES[profileName] || AUDIO_PROFILES.thumper;
    const now = this.ctx.currentTime;

    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = prof.filterCutoff * (1 + audioBoost);
    this.filter.Q.value = 2.8;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.001;

    this.oscMain = this.ctx.createOscillator();
    this.oscMain.type = prof.waveform;
    this.oscMain.frequency.value = prof.baseFreq;

    this.oscSub = this.ctx.createOscillator();
    this.oscSub.type = prof.subWaveform;
    this.oscSub.frequency.value = prof.baseFreq * prof.harmonicRatio;

    const subGain = this.ctx.createGain();
    subGain.gain.value = 0.38;

    // Thump pulse modulation
    this.lfo = this.ctx.createOscillator();
    this.lfo.type = 'sine';
    this.lfo.frequency.value = 12 * prof.thumpPulseRate;
    this.lfoGain = this.ctx.createGain();
    this.lfoGain.gain.value = 0.08;

    this.lfo.connect(this.lfoGain);
    this.lfoGain.connect(this.engineGain.gain);

    this.oscMain.connect(this.filter);
    this.oscSub.connect(subGain);
    subGain.connect(this.filter);
    this.filter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);

    this.oscMain.start(now);
    this.oscSub.start(now);
    this.lfo.start(now);

    this.engineGain.gain.setTargetAtTime(0.18 + audioBoost * 0.08, now, 0.08);
    this.running = true;
    this.currentProfile = prof;
    this.currentBoost = audioBoost;
  }

  updateEngine(rpm, maxRpm, throttle) {
    if (!this.running || !this.ctx || !this.currentProfile) return;
    const now = this.ctx.currentTime;
    const norm = Math.max(0, Math.min(1.1, rpm / Math.max(3000, maxRpm)));
    const prof = this.currentProfile;

    const freq = prof.baseFreq + norm * prof.baseFreq * 3.8;
    this.oscMain.frequency.setTargetAtTime(freq, now, 0.035);
    this.oscSub.frequency.setTargetAtTime(freq * prof.harmonicRatio, now, 0.035);
    this.lfo.frequency.setTargetAtTime(8 + norm * 38 * prof.thumpPulseRate, now, 0.04);

    const cutoff = prof.filterCutoff * (0.75 + norm * 1.9 + throttle * 0.45) * (1 + this.currentBoost);
    this.filter.frequency.setTargetAtTime(cutoff, now, 0.04);

    const vol = (0.12 + norm * 0.12 + throttle * 0.07) * (1 + this.currentBoost * 0.35);
    this.engineGain.gain.setTargetAtTime(vol, now, 0.05);
  }

  stopEngine() {
    if (!this.running) return;
    try {
      if (this.oscMain) this.oscMain.stop();
      if (this.oscSub) this.oscSub.stop();
      if (this.lfo) this.lfo.stop();
      if (this.engineGain) this.engineGain.disconnect();
    } catch {
      // Ignore already stopped oscillators
    }
    this.running = false;
  }

  playGearShift(up = true) {
    this.init();
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(up ? 190 : 140, now);
    osc.frequency.exponentialRampToValueAtTime(up ? 95 : 70, now + 0.08);

    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.095);
  }

  playBackfire() {
    this.init();
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const bufferSize = this.ctx.sampleRate * 0.14;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 340;
    filter.Q.value = 1.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.45, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.14);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);
  }

  playUiClick(wrench = false) {
    this.init();
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = wrench ? 'square' : 'sine';
    osc.frequency.setValueAtTime(wrench ? 420 : 580, now);
    osc.frequency.exponentialRampToValueAtTime(wrench ? 640 : 410, now + 0.06);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }
}
