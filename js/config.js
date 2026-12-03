/**
 * js/config.js
 * Central game constants, physics tuning, reward rates, and display settings.
 * Edit values here to tune gameplay balance without touching physics or UI code.
 */

export const GAME_CONFIG = {
  TITLE: 'MODIFIED BIKES SIMULATOR',
  STORAGE_KEY: 'mbs_workshop_save_v1',
  STARTER_CASH: 18000,
  STARTER_BIKE_ID: 'bullet_350',

  // Simulation & Canvas
  BASE_WIDTH: 1280,
  BASE_HEIGHT: 720,
  MAX_DT: 0.05,
  PIXELS_PER_METER: 26, // 26 world pixels = 1 meter for crisp side-view scale

  // Physics constants
  GRAVITY: 9.81,
  AIR_DRAG_COEFF: 0.0042,
  ROLLING_RESISTANCE: 0.018,
  WHEELIE_MAX_SAFE_ANGLE: 68, // degrees before scrape warning
  WHEELIE_SCRAPE_ANGLE: 76,   // degrees where tail scrapes & resets pitch

  // Economy / Rewards (Indian Rupees)
  CASH_PER_100M: 35,
  WHEELIE_CASH_PER_SEC: 45,
  SPEED_BONUS_THRESHOLD_KMH: 105,
  SPEED_BONUS_PER_SEC: 20,

  // Day / Evening / Night auto-cycle duration in seconds for a full 24h loop
  AUTO_CYCLE_DURATION_SEC: 120,

  // Default User Settings
  DEFAULT_SETTINGS: {
    soundEnabled: true,
    masterVolume: 0.8,
    crtScanlines: false,
    touchMode: 'auto', // 'auto' | 'on' | 'off'
    timeOfDayMode: 'day', // 'day' | 'evening' | 'night' | 'auto'
    selectedRoadId: 'highway',
  },
};
