/**
 * js/weather.js
 * Day, Evening, and Night atmosphere system with automatic headlight triggers,
 * dynamic sky gradients, sun/moon lighting, and ambient darkness levels.
 */

import { GAME_CONFIG } from './config.js';

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function lerpColor(hexA, hexB, t) {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const r = Math.round(lerp(r1, r2, t));
  const g = Math.round(lerp(g1, g2, t));
  const b = Math.round(lerp(b1, b2, t));
  return `rgb(${r}, ${g}, ${b})`;
}

const KEYFRAMES = {
  day: {
    label: 'DAY',
    skyTop: '#2E6FA3',
    skyMid: '#6BB4DF',
    skyHorizon: '#CFE9F7',
    ambientDarkness: 0.0,
    warmTint: 0.0,
    starAlpha: 0.0,
    lampGlow: 0.0,
    headlightsOn: false,
    sunHeight: 0.78,
    moonAlpha: 0.0,
  },
  evening: {
    label: 'EVENING',
    skyTop: '#251B47',
    skyMid: '#9B3D52',
    skyHorizon: '#F59E0B',
    ambientDarkness: 0.28,
    warmTint: 0.32,
    starAlpha: 0.25,
    lampGlow: 0.65,
    headlightsOn: true,
    sunHeight: 0.14,
    moonAlpha: 0.15,
  },
  night: {
    label: 'NIGHT',
    skyTop: '#060914',
    skyMid: '#0F1830',
    skyHorizon: '#1C2642',
    ambientDarkness: 0.68,
    warmTint: 0.0,
    starAlpha: 0.95,
    lampGlow: 1.0,
    headlightsOn: true,
    sunHeight: -0.3,
    moonAlpha: 1.0,
  },
};

export class WeatherSystem {
  constructor(mode = 'day') {
    this.mode = mode; // 'day' | 'evening' | 'night' | 'auto'
    this.cycleTimer = 0;
  }

  setMode(mode) {
    this.mode = mode;
    if (mode === 'day') this.cycleTimer = 0;
    if (mode === 'evening') this.cycleTimer = GAME_CONFIG.AUTO_CYCLE_DURATION_SEC * 0.45;
    if (mode === 'night') this.cycleTimer = GAME_CONFIG.AUTO_CYCLE_DURATION_SEC * 0.75;
  }

  update(dt) {
    if (this.mode === 'auto') {
      this.cycleTimer = (this.cycleTimer + dt) % GAME_CONFIG.AUTO_CYCLE_DURATION_SEC;
    }
  }

  getAtmosphere() {
    if (this.mode !== 'auto') {
      return { ...KEYFRAMES[this.mode] || KEYFRAMES.day };
    }

    const p = this.cycleTimer / GAME_CONFIG.AUTO_CYCLE_DURATION_SEC;
    // 0.00 - 0.40: Day -> Evening
    // 0.40 - 0.60: Evening -> Night
    // 0.60 - 0.85: Night
    // 0.85 - 1.00: Night -> Day
    if (p < 0.4) {
      const t = Math.max(0, (p - 0.25) / 0.15);
      return this.blendStates(KEYFRAMES.day, KEYFRAMES.evening, t, t > 0.5 ? 'EVENING' : 'DAY');
    }
    if (p < 0.6) {
      const t = (p - 0.4) / 0.2;
      return this.blendStates(KEYFRAMES.evening, KEYFRAMES.night, t, t > 0.55 ? 'NIGHT' : 'EVENING');
    }
    if (p < 0.85) {
      return { ...KEYFRAMES.night };
    }
    const t = (p - 0.85) / 0.15;
    return this.blendStates(KEYFRAMES.night, KEYFRAMES.day, t, t > 0.5 ? 'DAY' : 'NIGHT');
  }

  blendStates(a, b, t, label) {
    const k = Math.max(0, Math.min(1, t));
    const darkness = lerp(a.ambientDarkness, b.ambientDarkness, k);
    return {
      label,
      skyTop: lerpColor(a.skyTop, b.skyTop, k),
      skyMid: lerpColor(a.skyMid, b.skyMid, k),
      skyHorizon: lerpColor(a.skyHorizon, b.skyHorizon, k),
      ambientDarkness: darkness,
      warmTint: lerp(a.warmTint, b.warmTint, k),
      starAlpha: lerp(a.starAlpha, b.starAlpha, k),
      lampGlow: lerp(a.lampGlow, b.lampGlow, k),
      headlightsOn: darkness >= 0.22,
      sunHeight: lerp(a.sunHeight, b.sunHeight, k),
      moonAlpha: lerp(a.moonAlpha, b.moonAlpha, k),
    };
  }
}
