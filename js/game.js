/**
 * js/game.js
 * Main entry point and screen/game-loop orchestrator for MODIFIED BIKES SIMULATOR.
 * Coordinates Menu, Road Selection, Modification Garage, Bike Collection, Settings,
 * Exit screen, and 60fps Side-Scrolling Riding Simulation.
 */

import { GAME_CONFIG } from './config.js';
import { StorageManager } from './storage.js';
import { BIKES_CATALOG, getBikeById } from './bikes.js';
import { MOD_CATEGORIES, MOD_CATALOG, computeModifiedSpecs } from './garage.js';
import { ROADS_CATALOG, getRoadById } from './roads.js';
import { WeatherSystem } from './weather.js';
import { BikePhysics } from './physics.js';
import { ControlsManager } from './controls.js';
import { AudioEngine } from './audio.js';
import { GameRenderer } from './renderer.js';

class ModifiedBikesGame {
  constructor() {
    this.storage = new StorageManager();
    this.physics = new BikePhysics();
    this.weather = new WeatherSystem(this.storage.getSettings().timeOfDayMode);
    this.controls = new ControlsManager();
    this.audio = new AudioEngine();
    this.renderer = new GameRenderer();

    this.state = 'TITLE_MENU';
    this.activeGarageTab = 'engine';
    this.collectionInspectId = this.storage.getSelectedBikeId();
    this.garageTestState = {
      rpm: 1200,
      flameTimer: 0,
      headlightsOn: false,
      vibOffsetY: 0,
      vibPhase: 0,
    };

    this.rideCashCredited = 0;
    this.lastFrameTs = performance.now();
    this.elapsedSec = 0;
    this.orientationDismissed = false;

    this.cacheDom();
    this.controls.bind();
    this.applySettingsToUi();
    this.bindEvents();
    this.resizeMainCanvas();
    this.showScreen('TITLE_MENU');

    window.addEventListener('resize', () => {
      this.resizeMainCanvas();
      this.checkOrientation();
    });
    this.checkOrientation();

    requestAnimationFrame((ts) => this.loop(ts));
  }

  cacheDom() {
    this.canvas = document.getElementById('game-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.menuPreviewCanvas = document.getElementById('menu-preview-canvas');
    this.menuPreviewCtx = this.menuPreviewCanvas.getContext('2d');
    this.garageCanvas = document.getElementById('garage-canvas');
    this.garageCtx = this.garageCanvas.getContext('2d');
    this.collectionCanvas = document.getElementById('collection-preview-canvas');
    this.collectionCtx = this.collectionCanvas.getContext('2d');

    this.screens = {
      TITLE_MENU: document.getElementById('screen-menu'),
      ROAD_SELECT: document.getElementById('screen-road-select'),
      GARAGE: document.getElementById('screen-garage'),
      COLLECTION: document.getElementById('screen-collection'),
      SETTINGS: document.getElementById('screen-settings'),
      EXIT: document.getElementById('screen-exit'),
      PLAYING: document.getElementById('screen-ride-hud'),
    };

    this.pauseModal = document.getElementById('ride-pause-modal');
    this.toastEl = document.getElementById('toast-banner');
    this.crtOverlay = document.getElementById('crt-overlay');
    this.orientationGuard = document.getElementById('orientation-guard');
  }

  bindEvents() {
    // Main Menu 5 Buttons
    document.getElementById('btn-menu-play').addEventListener('click', () => {
      this.audio.playUiClick();
      this.renderRoadSelect();
      this.showScreen('ROAD_SELECT');
    });
    document.getElementById('btn-menu-garage').addEventListener('click', () => {
      this.audio.playUiClick();
      this.openGarage();
    });
    document.getElementById('btn-menu-collection').addEventListener('click', () => {
      this.audio.playUiClick();
      this.openCollection();
    });
    document.getElementById('btn-menu-settings').addEventListener('click', () => {
      this.audio.playUiClick();
      this.applySettingsToUi();
      this.showScreen('SETTINGS');
    });
    document.getElementById('btn-menu-exit').addEventListener('click', () => {
      this.audio.playUiClick();
      this.openExitScreen();
    });

    // Road Selector
    document.getElementById('btn-road-back').addEventListener('click', () => {
      this.audio.playUiClick();
      this.showScreen('TITLE_MENU');
    });
    document.getElementById('btn-start-ride').addEventListener('click', () => {
      this.audio.playUiClick(true);
      this.startRide();
    });

    document.querySelectorAll('#time-mode-group .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.getAttribute('data-time');
        this.storage.updateSetting('timeOfDayMode', mode);
        this.weather.setMode(mode);
        this.audio.playUiClick();
        this.renderTimeModeButtons();
      });
    });

    // Garage Controls
    document.getElementById('btn-garage-back').addEventListener('click', () => {
      this.audio.playUiClick();
      this.audio.stopEngine();
      this.showScreen('TITLE_MENU');
    });
    document.getElementById('btn-garage-ride').addEventListener('click', () => {
      this.audio.playUiClick();
      this.audio.stopEngine();
      this.renderRoadSelect();
      this.showScreen('ROAD_SELECT');
    });
    document.getElementById('btn-garage-rev').addEventListener('click', () => {
      const bike = getBikeById(this.storage.getSelectedBikeId());
      const specs = computeModifiedSpecs(bike, this.storage.getBikeLoadout(bike.id));
      this.audio.startEngine(specs.audioProfile, specs.audioBoost);
      this.garageTestState.rpm = specs.maxRpm * 0.94;
      this.garageTestState.flameTimer = 0.35;
      this.audio.playBackfire();
    });
    document.getElementById('btn-garage-light').addEventListener('click', () => {
      this.audio.playUiClick();
      this.garageTestState.headlightsOn = !this.garageTestState.headlightsOn;
    });

    // Collection
    document.getElementById('btn-collection-back').addEventListener('click', () => {
      this.audio.playUiClick();
      this.showScreen('TITLE_MENU');
    });

    // Settings
    document.getElementById('btn-settings-back').addEventListener('click', () => {
      this.audio.playUiClick();
      this.showScreen('TITLE_MENU');
    });
    document.getElementById('toggle-sound').addEventListener('click', () => {
      const next = !this.storage.getSettings().soundEnabled;
      this.storage.updateSetting('soundEnabled', next);
      this.applySettingsToUi();
      if (next) this.audio.playUiClick();
    });
    document.getElementById('range-volume').addEventListener('input', (e) => {
      const val = Number(e.target.value) / 100;
      this.storage.updateSetting('masterVolume', val);
      this.audio.setSettings(this.storage.getSettings().soundEnabled, val);
    });
    document.querySelectorAll('#touch-mode-group .seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.storage.updateSetting('touchMode', btn.getAttribute('data-touch'));
        this.audio.playUiClick();
        this.applySettingsToUi();
      });
    });
    document.getElementById('toggle-crt').addEventListener('click', () => {
      const next = !this.storage.getSettings().crtScanlines;
      this.storage.updateSetting('crtScanlines', next);
      this.audio.playUiClick();
      this.applySettingsToUi();
    });
    document.getElementById('btn-fullscreen').addEventListener('click', () => {
      this.audio.playUiClick();
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });
    document.getElementById('btn-reset-save').addEventListener('click', () => {
      document.getElementById('reset-confirm-box').classList.remove('hidden');
    });
    document.getElementById('btn-reset-cancel').addEventListener('click', () => {
      document.getElementById('reset-confirm-box').classList.add('hidden');
    });
    document.getElementById('btn-reset-confirm').addEventListener('click', () => {
      this.storage.reset();
      document.getElementById('reset-confirm-box').classList.add('hidden');
      this.applySettingsToUi();
      this.showToast('Workshop save data reset to factory starter state.');
    });

    // Exit Screen
    document.getElementById('btn-reopen-workshop').addEventListener('click', () => {
      this.audio.playUiClick();
      this.showScreen('TITLE_MENU');
    });

    // Ride HUD & Pause
    document.getElementById('btn-hud-mute').addEventListener('click', () => {
      const next = !this.storage.getSettings().soundEnabled;
      this.storage.updateSetting('soundEnabled', next);
      this.applySettingsToUi();
    });
    document.getElementById('btn-hud-pause').addEventListener('click', () => this.togglePause());
    document.getElementById('btn-pause-resume').addEventListener('click', () => this.togglePause(false));
    document.getElementById('btn-pause-garage').addEventListener('click', () => {
      this.finishRideSession();
      this.openGarage();
    });
    document.getElementById('btn-pause-menu').addEventListener('click', () => {
      this.finishRideSession();
      this.showScreen('TITLE_MENU');
    });

    // Portrait Dismiss
    document.getElementById('btn-dismiss-orientation').addEventListener('click', () => {
      this.orientationDismissed = true;
      this.orientationGuard.classList.add('hidden');
    });
  }

  showScreen(targetState) {
    this.state = targetState;
    Object.values(this.screens).forEach((el) => el.classList.add('hidden'));

    if (targetState === 'PLAYING' || targetState === 'PAUSED') {
      this.screens.PLAYING.classList.remove('hidden');
      this.pauseModal.classList.toggle('hidden', targetState !== 'PAUSED');
      this.controls.setEnabled(targetState === 'PLAYING');
    } else {
      this.controls.setEnabled(false);
      if (this.screens[targetState]) {
        this.screens[targetState].classList.remove('hidden');
      }
    }

    if (targetState === 'TITLE_MENU') {
      this.updateMenuInfo();
    }
  }

  updateMenuInfo() {
    const bike = getBikeById(this.storage.getSelectedBikeId());
    document.getElementById('menu-cash').textContent = `₹${this.storage.getCash().toLocaleString('en-IN')}`;
    document.getElementById('menu-active-bike').textContent = bike.name;
  }

  applySettingsToUi() {
    const s = this.storage.getSettings();
    this.audio.setSettings(s.soundEnabled, s.masterVolume);
    this.crtOverlay.classList.toggle('hidden', !s.crtScanlines);

    const soundBtn = document.getElementById('toggle-sound');
    soundBtn.textContent = s.soundEnabled ? 'ON' : 'OFF';
    soundBtn.classList.toggle('active', s.soundEnabled);

    document.getElementById('btn-hud-mute').textContent = s.soundEnabled ? 'SFX' : 'MUTE';
    document.getElementById('range-volume').value = Math.round(s.masterVolume * 100);

    const crtBtn = document.getElementById('toggle-crt');
    crtBtn.textContent = s.crtScanlines ? 'ON' : 'OFF';
    crtBtn.classList.toggle('active', s.crtScanlines);

    document.querySelectorAll('#touch-mode-group .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-touch') === s.touchMode);
    });

    const touchLayer = document.getElementById('touch-controls-layer');
    const isTouchCapable = 'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 1024;
    const showTouch = s.touchMode === 'on' || (s.touchMode === 'auto' && isTouchCapable);
    touchLayer.classList.toggle('hidden', s.touchMode === 'off');
    touchLayer.classList.toggle('touch-visible', showTouch);
  }

  renderRoadSelect() {
    const container = document.getElementById('road-cards-container');
    const selectedRoadId = this.storage.getSettings().selectedRoadId;
    container.innerHTML = '';

    ROADS_CATALOG.forEach((road) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `road-card ${road.id === selectedRoadId ? 'selected' : ''}`;
      card.innerHTML = `
        <div class="road-card-top">
          <strong>${road.name}</strong>
          <span class="road-bonus">${Math.round(road.cashMultiplier * 100)}% ₹</span>
        </div>
        <div class="road-sub">${road.subtitle}</div>
        <p class="road-desc">${road.description}</p>
        <div class="road-meta">Grip ${Math.round(road.grip * 100)}% · ${road.speedHumpIntervalM > 0 ? 'Speed Humps' : 'Open Smooth'}</div>
      `;
      card.addEventListener('click', () => {
        this.storage.updateSetting('selectedRoadId', road.id);
        this.audio.playUiClick();
        this.renderRoadSelect();
      });
      container.appendChild(card);
    });

    this.renderTimeModeButtons();
    const bike = getBikeById(this.storage.getSelectedBikeId());
    document.getElementById('road-active-bike-summary').textContent = `Bike: ${bike.name}`;
  }

  renderTimeModeButtons() {
    const current = this.storage.getSettings().timeOfDayMode;
    document.querySelectorAll('#time-mode-group .seg-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-time') === current);
    });
  }

  /* =========================================================
     STAGE 3: MODIFICATION GARAGE
     ========================================================= */
  openGarage() {
    this.showScreen('GARAGE');
    this.renderGarageUi();
  }

  renderGarageUi() {
    const bikeId = this.storage.getSelectedBikeId();
    const bike = getBikeById(bikeId);
    const loadout = this.storage.getBikeLoadout(bikeId);
    const specs = computeModifiedSpecs(bike, loadout);

    document.getElementById('garage-bike-name').textContent = bike.name;
    document.getElementById('garage-cash').textContent = `₹${this.storage.getCash().toLocaleString('en-IN')}`;

    // Render 8 Modification Category Tabs
    const tabsEl = document.getElementById('mod-category-tabs');
    tabsEl.innerHTML = '';
    MOD_CATEGORIES.forEach((cat) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `mod-tab ${this.activeGarageTab === cat.id ? 'active' : ''}`;
      btn.textContent = cat.label;
      btn.addEventListener('click', () => {
        this.activeGarageTab = cat.id;
        this.audio.playUiClick();
        this.renderGarageUi();
      });
      tabsEl.appendChild(btn);
    });

    // Render Stat Comparison Bars
    const statsEl = document.getElementById('garage-stats-bar');
    const powerPct = Math.min(100, Math.round((specs.powerHp / 55) * 100));
    const speedPct = Math.min(100, Math.round((specs.topSpeedKmh / 200) * 100));
    const torquePct = Math.min(100, Math.round((specs.torque / 50) * 100));
    const brakePct = Math.min(100, Math.round((specs.brakingPower / 1.6) * 100));

    statsEl.innerHTML = `
      <div class="stat-bar-item"><span>Power (${specs.powerHp} HP)</span><div class="bar-bg"><div class="bar-fill" style="width:${powerPct}%"></div></div></div>
      <div class="stat-bar-item"><span>Top Speed (${specs.topSpeedKmh} km/h)</span><div class="bar-bg"><div class="bar-fill" style="width:${speedPct}%"></div></div></div>
      <div class="stat-bar-item"><span>Torque (${specs.torque.toFixed(1)} Nm)</span><div class="bar-bg"><div class="bar-fill" style="width:${torquePct}%"></div></div></div>
      <div class="stat-bar-item"><span>Braking &amp; Grip</span><div class="bar-bg"><div class="bar-fill" style="width:${brakePct}%"></div></div></div>
    `;

    // Render Parts for Selected Category
    const partsEl = document.getElementById('mod-parts-list');
    partsEl.innerHTML = '';

    if (this.activeGarageTab === 'paintAndStickers') {
      this.renderPartSubSection(partsEl, 'Tank & Body Paint', 'paint', MOD_CATALOG.paint, bikeId, loadout);
      this.renderPartSubSection(partsEl, 'Stickers & Pinstripes', 'stickers', MOD_CATALOG.stickers, bikeId, loadout);
    } else {
      const list = MOD_CATALOG[this.activeGarageTab] || [];
      this.renderPartSubSection(partsEl, null, this.activeGarageTab, list, bikeId, loadout);
    }
  }

  renderPartSubSection(container, heading, categoryKey, partsList, bikeId, loadout) {
    if (heading) {
      const h = document.createElement('h3');
      h.className = 'mod-sub-heading';
      h.textContent = heading;
      container.appendChild(h);
    }

    partsList.forEach((part) => {
      const owned = this.storage.isModOwned(bikeId, categoryKey, part.id);
      const equipped = loadout[categoryKey] === part.id;

      const card = document.createElement('div');
      card.className = `mod-part-card ${equipped ? 'equipped' : ''}`;

      const swatchHtml = part.hex
        ? `<span class="paint-swatch" style="background:${part.hex}; border-color:${part.accent || '#fff'}"></span>`
        : '';

      let actionText = `Buy ₹${part.price.toLocaleString('en-IN')}`;
      if (equipped) actionText = 'Equipped';
      else if (owned) actionText = 'Equip';

      card.innerHTML = `
        <div class="mod-part-info">
          <div class="mod-part-title">${swatchHtml}<strong>${part.name}</strong></div>
          ${part.desc ? `<p class="mod-part-desc">${part.desc}</p>` : ''}
        </div>
        <button type="button" class="btn-small ${equipped ? 'btn-equipped' : owned ? 'btn-equip' : 'btn-buy'}" ${equipped ? 'disabled' : ''}>
          ${actionText}
        </button>
      `;

      const btn = card.querySelector('button');
      btn.addEventListener('click', () => {
        if (equipped) return;
        if (owned) {
          this.storage.equipMod(bikeId, categoryKey, part.id);
          this.audio.playUiClick(true);
          this.showToast(`Equipped ${part.name}`);
          this.renderGarageUi();
        } else if (this.storage.spendCash(part.price)) {
          this.storage.ownAndEquipMod(bikeId, categoryKey, part.id);
          this.audio.playUiClick(true);
          this.showToast(`Installed ${part.name}`);
          this.renderGarageUi();
        } else {
          this.showToast(`Need ₹${part.price.toLocaleString('en-IN')} — ride or pull wheelies to earn cash!`);
        }
      });

      container.appendChild(card);
    });
  }

  /* =========================================================
     STAGE 2: BIKE COLLECTION
     ========================================================= */
  openCollection() {
    this.collectionInspectId = this.storage.getSelectedBikeId();
    this.showScreen('COLLECTION');
    this.renderCollectionUi();
  }

  renderCollectionUi() {
    document.getElementById('collection-cash').textContent = `₹${this.storage.getCash().toLocaleString('en-IN')}`;
    const listEl = document.getElementById('collection-list');
    listEl.innerHTML = '';

    const selectedId = this.storage.getSelectedBikeId();

    BIKES_CATALOG.forEach((bike) => {
      const unlocked = this.storage.isBikeUnlocked(bike.id);
      const isSelected = bike.id === selectedId;
      const isInspected = bike.id === this.collectionInspectId;

      const row = document.createElement('button');
      row.type = 'button';
      row.className = `collection-item ${isInspected ? 'inspected' : ''}`;
      row.innerHTML = `
        <div>
          <strong>${bike.name}</strong>
          <div class="collection-era">${bike.era}</div>
        </div>
        <span class="collection-status">${isSelected ? 'ACTIVE' : unlocked ? 'OWNED' : `₹${bike.price.toLocaleString('en-IN')}`}</span>
      `;
      row.addEventListener('click', () => {
        this.collectionInspectId = bike.id;
        this.audio.playUiClick();
        this.renderCollectionUi();
      });
      listEl.appendChild(row);
    });

    const bike = getBikeById(this.collectionInspectId);
    const unlocked = this.storage.isBikeUnlocked(bike.id);
    const isSelected = bike.id === selectedId;
    const infoEl = document.getElementById('collection-info');

    infoEl.innerHTML = `
      <div class="col-detail-header">
        <div>
          <h3>${bike.name}</h3>
          <p class="col-era">${bike.era}</p>
        </div>
        <div class="col-action-wrap">
          ${isSelected
            ? '<button type="button" class="btn-retro btn-amber" disabled>Selected Ride</button>'
            : unlocked
              ? '<button id="btn-col-select" type="button" class="btn-retro btn-amber">Select Bike</button>'
              : `<button id="btn-col-buy" type="button" class="btn-retro btn-amber">Unlock for ₹${bike.price.toLocaleString('en-IN')}</button>`
          }
        </div>
      </div>
      <p class="col-desc">${bike.description}</p>
      <div class="col-specs-grid">
        <div><span>Displacement</span><strong class="tabular-nums">${bike.specs.cc} cc</strong></div>
        <div><span>Top Speed</span><strong class="tabular-nums">${bike.specs.baseTopSpeedKmh} km/h</strong></div>
        <div><span>Power</span><strong class="tabular-nums">${bike.specs.basePowerHp} HP</strong></div>
        <div><span>Gearbox</span><strong class="tabular-nums">${bike.specs.gears}-Speed</strong></div>
      </div>
    `;

    const selBtn = document.getElementById('btn-col-select');
    if (selBtn) {
      selBtn.addEventListener('click', () => {
        this.storage.setSelectedBikeId(bike.id);
        this.audio.playUiClick(true);
        this.showToast(`${bike.name} ready in the workshop!`);
        this.renderCollectionUi();
      });
    }

    const buyBtn = document.getElementById('btn-col-buy');
    if (buyBtn) {
      buyBtn.addEventListener('click', () => {
        if (this.storage.spendCash(bike.price)) {
          this.storage.unlockBike(bike.id);
          this.storage.setSelectedBikeId(bike.id);
          this.audio.playUiClick(true);
          this.showToast(`Unlocked & selected ${bike.name}!`);
          this.renderCollectionUi();
        } else {
          this.showToast(`Need ₹${bike.price.toLocaleString('en-IN')} to unlock ${bike.name}.`);
        }
      });
    }
  }

  /* =========================================================
     STAGE 5: RIDING SESSION & PAUSE
     ========================================================= */
  startRide() {
    const settings = this.storage.getSettings();
    const bike = getBikeById(this.storage.getSelectedBikeId());
    const loadout = this.storage.getBikeLoadout(bike.id);
    this.activeSpecs = computeModifiedSpecs(bike, loadout);
    this.activeBike = bike;
    this.activeRoad = getRoadById(settings.selectedRoadId);

    this.weather.setMode(settings.timeOfDayMode);
    this.physics.reset();
    this.rideCashCredited = 0;

    this.applySettingsToUi();
    this.showScreen('PLAYING');
    this.audio.startEngine(this.activeSpecs.audioProfile, this.activeSpecs.audioBoost);
  }

  togglePause(forcePause) {
    if (this.state !== 'PLAYING' && this.state !== 'PAUSED') return;
    const nextPaused = typeof forcePause === 'boolean' ? forcePause : this.state === 'PLAYING';
    if (nextPaused) {
      this.audio.stopEngine();
      const distKm = (this.physics.distanceM / 1000).toFixed(2);
      const earned = Math.round(this.physics.earnedCash);
      document.getElementById('pause-summary-line').textContent =
        `${this.activeBike.name} · ${this.activeRoad.name} · ${distKm} km · +₹${earned}`;
      this.showScreen('PAUSED');
    } else {
      this.showScreen('PLAYING');
      this.audio.startEngine(this.activeSpecs.audioProfile, this.activeSpecs.audioBoost);
    }
  }

  finishRideSession() {
    this.audio.stopEngine();
    const totalEarned = Math.round(this.physics.earnedCash);
    const delta = totalEarned - this.rideCashCredited;
    if (delta > 0) {
      this.storage.addCash(delta);
      this.rideCashCredited = totalEarned;
    }
    if (this.physics.distanceM > 15) {
      this.storage.recordRideStats({
        distanceKm: this.physics.distanceM / 1000,
        maxSpeedKmh: this.physics.maxSpeedKmh,
        longestWheelieM: this.physics.longestWheelieM,
      });
    }
  }

  openExitScreen() {
    const st = this.storage.data.stats;
    document.getElementById('exit-stats').innerHTML = `
      <div><span>Wallet Balance</span><strong class="tabular-nums">₹${this.storage.getCash().toLocaleString('en-IN')}</strong></div>
      <div><span>Total Distance</span><strong class="tabular-nums">${st.totalDistanceKm} km</strong></div>
      <div><span>Top Speed Record</span><strong class="tabular-nums">${st.bestSpeedKmh} km/h</strong></div>
      <div><span>Longest Wheelie</span><strong class="tabular-nums">${st.longestWheelieM} m</strong></div>
    `;
    this.showScreen('EXIT');
  }

  /* =========================================================
     MAIN 60FPS GAME LOOP
     ========================================================= */
  loop(ts) {
    const rawDt = (ts - this.lastFrameTs) / 1000;
    this.lastFrameTs = ts;
    const dt = Math.min(Math.max(rawDt, 0.001), GAME_CONFIG.MAX_DT);
    this.elapsedSec += dt;

    if (this.state === 'TITLE_MENU') {
      const bike = getBikeById(this.storage.getSelectedBikeId());
      const specs = computeModifiedSpecs(bike, this.storage.getBikeLoadout(bike.id));
      const idleVib = Math.sin(this.elapsedSec * 28) * 0.45;
      this.renderer.renderGarageStage(
        this.menuPreviewCtx,
        this.menuPreviewCanvas.width,
        this.menuPreviewCanvas.height,
        bike,
        specs,
        { vibOffsetY: idleVib, headlightsOn: true }
      );
    } else if (this.state === 'GARAGE') {
      const bike = getBikeById(this.storage.getSelectedBikeId());
      const specs = computeModifiedSpecs(bike, this.storage.getBikeLoadout(bike.id));
      this.garageTestState.rpm += (specs.idleRpm - this.garageTestState.rpm) * Math.min(1, dt * 3.2);
      this.garageTestState.flameTimer = Math.max(0, this.garageTestState.flameTimer - dt);
      this.garageTestState.vibPhase += (24 + (this.garageTestState.rpm / specs.maxRpm) * 55) * dt;
      this.garageTestState.vibOffsetY = Math.sin(this.garageTestState.vibPhase) * 0.65 * specs.vibrationScale;
      this.audio.updateEngine(this.garageTestState.rpm, specs.maxRpm, this.garageTestState.flameTimer > 0 ? 1 : 0);

      this.renderer.renderGarageStage(
        this.garageCtx,
        this.garageCanvas.width,
        this.garageCanvas.height,
        bike,
        specs,
        this.garageTestState
      );
    } else if (this.state === 'COLLECTION') {
      const bike = getBikeById(this.collectionInspectId);
      const specs = computeModifiedSpecs(bike, this.storage.getBikeLoadout(bike.id));
      this.renderer.renderGarageStage(
        this.collectionCtx,
        this.collectionCanvas.width,
        this.collectionCanvas.height,
        bike,
        specs,
        { vibOffsetY: Math.sin(this.elapsedSec * 10) * 0.25, headlightsOn: false }
      );
    } else if (this.state === 'PLAYING') {
      const input = this.controls.consumeFrameInput();
      if (input.justPressed.pause) {
        this.togglePause(true);
      } else {
        this.weather.update(dt);
        const atmos = this.weather.getAtmosphere();
        const tick = this.physics.update(dt, input, this.activeSpecs, this.activeRoad, this.audio);
        this.audio.updateEngine(this.physics.rpm, this.activeSpecs.maxRpm, this.physics.throttle);

        this.renderer.renderWorld(
          this.ctx,
          this.canvas.width,
          this.canvas.height,
          this.activeBike,
          this.activeSpecs,
          this.physics,
          this.activeRoad,
          atmos,
          this.elapsedSec
        );

        this.updateRideHud(tick.speedKmh, atmos);
      }
    } else if (this.state === 'PAUSED') {
      const atmos = this.weather.getAtmosphere();
      this.renderer.renderWorld(
        this.ctx,
        this.canvas.width,
        this.canvas.height,
        this.activeBike,
        this.activeSpecs,
        this.physics,
        this.activeRoad,
        atmos,
        this.elapsedSec
      );
    }

    requestAnimationFrame((nextTs) => this.loop(nextTs));
  }

  updateRideHud(speedKmh, atmos) {
    document.getElementById('hud-speed').textContent = String(speedKmh);
    document.getElementById('hud-gear').textContent = this.physics.gear === 0 ? 'N' : String(this.physics.gear);

    const rpmPct = Math.min(100, Math.round((this.physics.rpm / this.activeSpecs.maxRpm) * 100));
    const rpmFill = document.getElementById('hud-rpm-fill');
    rpmFill.style.width = `${rpmPct}%`;
    rpmFill.classList.toggle('redline', this.physics.rpm >= this.activeSpecs.redlineRpm);

    document.getElementById('hud-rpm-text').textContent =
      this.physics.shiftHint ? this.physics.shiftHint : `${Math.round(this.physics.rpm)} RPM`;

    const hlEl = document.getElementById('hud-headlight-badge');
    hlEl.textContent = atmos.headlightsOn ? 'HEADLIGHT ON' : 'LIGHTS OFF';
    hlEl.classList.toggle('lit', atmos.headlightsOn);

    document.getElementById('hud-distance').textContent = `${(this.physics.distanceM / 1000).toFixed(2)} km`;
    const earned = Math.round(this.physics.earnedCash);
    document.getElementById('hud-earned').textContent = `+₹${earned.toLocaleString('en-IN')}`;
    document.getElementById('hud-time').textContent = atmos.label;

    // Live cash credit so progress is safe even on quick exit
    if (earned - this.rideCashCredited >= 25) {
      this.storage.addCash(earned - this.rideCashCredited);
      this.rideCashCredited = earned;
    }

    const wheelieBox = document.getElementById('hud-wheelie-alert');
    if (this.physics.pitchDeg >= 12 && this.physics.speedMs > 3) {
      wheelieBox.classList.remove('hidden');
      document.getElementById('hud-wheelie-angle').textContent = `${Math.round(this.physics.pitchDeg)}°`;
      document.getElementById('hud-wheelie-bonus').textContent = `+₹${Math.round(this.physics.activeWheelieCash)}`;
    } else {
      wheelieBox.classList.add('hidden');
    }
  }

  resizeMainCanvas() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  checkOrientation() {
    const isPortraitMobile = window.innerWidth < 760 && window.innerHeight > window.innerWidth * 1.05;
    if (isPortraitMobile && !this.orientationDismissed) {
      this.orientationGuard.classList.remove('hidden');
    } else {
      this.orientationGuard.classList.add('hidden');
    }
  }

  showToast(message) {
    this.toastEl.textContent = message;
    this.toastEl.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.toastEl.classList.add('hidden');
    }, 2600);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  new ModifiedBikesGame();
});
