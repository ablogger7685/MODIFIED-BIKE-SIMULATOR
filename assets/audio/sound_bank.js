/**
 * assets/audio/sound_bank.js
 * Timbre definitions for each Indian motorcycle audio profile and silencer mod.
 * Add new sound banks here without changing the audio engine.
 */

export const AUDIO_PROFILES = {
  thumper: {
    baseFreq: 24,
    harmonicRatio: 2.0,
    waveform: 'sawtooth',
    subWaveform: 'triangle',
    filterCutoff: 320,
    thumpPulseRate: 0.55,
  },
  twostroke: {
    baseFreq: 42,
    harmonicRatio: 3.0,
    waveform: 'square',
    subWaveform: 'sawtooth',
    filterCutoff: 950,
    thumpPulseRate: 1.0,
  },
  twostroke_twin: {
    baseFreq: 48,
    harmonicRatio: 2.5,
    waveform: 'sawtooth',
    subWaveform: 'square',
    filterCutoff: 1150,
    thumpPulseRate: 1.15,
  },
  commuter: {
    baseFreq: 32,
    harmonicRatio: 2.0,
    waveform: 'triangle',
    subWaveform: 'sine',
    filterCutoff: 480,
    thumpPulseRate: 0.75,
  },
  sport_single: {
    baseFreq: 36,
    harmonicRatio: 2.2,
    waveform: 'sawtooth',
    subWaveform: 'triangle',
    filterCutoff: 740,
    thumpPulseRate: 0.85,
  },
  aggressive_single: {
    baseFreq: 39,
    harmonicRatio: 2.4,
    waveform: 'sawtooth',
    subWaveform: 'square',
    filterCutoff: 920,
    thumpPulseRate: 0.95,
  },
};
