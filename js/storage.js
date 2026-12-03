/**
 * js/storage.js
 * Persistent localStorage save system for unlocked bikes, selected bike,
 * purchased/equipped modifications, paint settings, settings, and career stats.
 */

import { GAME_CONFIG } from './config.js';
import { getDefaultBikeLoadout } from './bikes.js';

function createDefaultSave() {
  const starterId = GAME_CONFIG.STARTER_BIKE_ID;
  const starterLoadout = getDefaultBikeLoadout(starterId);

  return {
    version: 1,
    cash: GAME_CONFIG.STARTER_CASH,
    unlockedBikes: [starterId],
    selectedBikeId: starterId,
    // Per-bike equipped loadout across all 8 mod categories
    bikeLoadouts: {
      [starterId]: starterLoadout,
    },
    // Per-bike purchased mod IDs per category so players never re-buy owned parts
    ownedMods: {
      [starterId]: {
        engine: [starterLoadout.engine],
        silencer: [starterLoadout.silencer],
        tyres: [starterLoadout.tyres],
        bodyKit: [starterLoadout.bodyKit],
        paint: [starterLoadout.paint],
        stickers: [starterLoadout.stickers],
        headlight: [starterLoadout.headlight],
        suspension: [starterLoadout.suspension],
        handle: [starterLoadout.handle],
      },
    },
    settings: { ...GAME_CONFIG.DEFAULT_SETTINGS },
    stats: {
      totalDistanceKm: 0,
      bestSpeedKmh: 0,
      longestWheelieM: 0,
      totalRides: 0,
    },
  };
}

export class StorageManager {
  constructor() {
    this.data = this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(GAME_CONFIG.STORAGE_KEY);
      if (!raw) return createDefaultSave();
      const parsed = JSON.parse(raw);
      const base = createDefaultSave();

      return {
        ...base,
        ...parsed,
        settings: { ...base.settings, ...(parsed.settings || {}) },
        stats: { ...base.stats, ...(parsed.stats || {}) },
        bikeLoadouts: { ...base.bikeLoadouts, ...(parsed.bikeLoadouts || {}) },
        ownedMods: { ...base.ownedMods, ...(parsed.ownedMods || {}) },
      };
    } catch {
      return createDefaultSave();
    }
  }

  save() {
    try {
      localStorage.setItem(GAME_CONFIG.STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore quota/private mode errors cleanly
    }
  }

  reset() {
    this.data = createDefaultSave();
    this.save();
    return this.data;
  }

  getCash() {
    return this.data.cash;
  }

  addCash(amount) {
    if (amount <= 0) return;
    this.data.cash = Math.round(this.data.cash + amount);
    this.save();
  }

  spendCash(amount) {
    if (this.data.cash < amount) return false;
    this.data.cash = Math.round(this.data.cash - amount);
    this.save();
    return true;
  }

  isBikeUnlocked(bikeId) {
    return this.data.unlockedBikes.includes(bikeId);
  }

  unlockBike(bikeId) {
    if (!this.isBikeUnlocked(bikeId)) {
      this.data.unlockedBikes.push(bikeId);
    }
    this.ensureBikeState(bikeId);
    this.save();
  }

  getSelectedBikeId() {
    return this.data.selectedBikeId;
  }

  setSelectedBikeId(bikeId) {
    this.ensureBikeState(bikeId);
    this.data.selectedBikeId = bikeId;
    this.save();
  }

  ensureBikeState(bikeId) {
    if (!this.data.bikeLoadouts[bikeId]) {
      this.data.bikeLoadouts[bikeId] = getDefaultBikeLoadout(bikeId);
    }
    if (!this.data.ownedMods[bikeId]) {
      const def = this.data.bikeLoadouts[bikeId];
      this.data.ownedMods[bikeId] = {
        engine: [def.engine],
        silencer: [def.silencer],
        tyres: [def.tyres],
        bodyKit: [def.bodyKit],
        paint: [def.paint],
        stickers: [def.stickers],
        headlight: [def.headlight],
        suspension: [def.suspension],
        handle: [def.handle],
      };
    }
  }

  getBikeLoadout(bikeId) {
    this.ensureBikeState(bikeId);
    return { ...this.data.bikeLoadouts[bikeId] };
  }

  isModOwned(bikeId, category, modId) {
    this.ensureBikeState(bikeId);
    const list = this.data.ownedMods[bikeId][category] || [];
    return list.includes(modId);
  }

  ownAndEquipMod(bikeId, category, modId) {
    this.ensureBikeState(bikeId);
    if (!this.data.ownedMods[bikeId][category]) {
      this.data.ownedMods[bikeId][category] = [];
    }
    if (!this.data.ownedMods[bikeId][category].includes(modId)) {
      this.data.ownedMods[bikeId][category].push(modId);
    }
    this.data.bikeLoadouts[bikeId][category] = modId;
    this.save();
  }

  equipMod(bikeId, category, modId) {
    this.ensureBikeState(bikeId);
    this.data.bikeLoadouts[bikeId][category] = modId;
    this.save();
  }

  getSettings() {
    return this.data.settings;
  }

  updateSetting(key, value) {
    this.data.settings[key] = value;
    this.save();
  }

  recordRideStats({ distanceKm, maxSpeedKmh, longestWheelieM }) {
    this.data.stats.totalDistanceKm = +(this.data.stats.totalDistanceKm + distanceKm).toFixed(2);
    this.data.stats.bestSpeedKmh = Math.max(this.data.stats.bestSpeedKmh, Math.round(maxSpeedKmh));
    this.data.stats.longestWheelieM = Math.max(this.data.stats.longestWheelieM, Math.round(longestWheelieM));
    this.data.stats.totalRides += 1;
    this.save();
  }
}
