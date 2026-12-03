/**
 * js/physics.js
 * 2D motorcycle simulation physics: gear-ratio acceleration, braking, wheel rotation,
 * front/rear suspension travel, engine vibration, wheelie pitch & balance,
 * silencer flames, and smooth velocity-adaptive camera.
 * NO NITRO is included.
 */

import { GAME_CONFIG } from './config.js';
import { getRoadSurfaceAt } from './roads.js';

export class BikePhysics {
  constructor() {
    this.reset();
  }

  reset() {
    this.distanceM = 0;
    this.speedMs = 0; // meters per second
    this.gear = 1; // 0 = Neutral, 1..N = Drive gears
    this.rpm = 1200;
    this.throttle = 0;
    this.brake = 0;

    // Wheel & chassis state
    this.wheelAngle = 0;
    this.pitchDeg = 0; // positive = front wheel up (wheelie)
    this.pitchVel = 0;
    this.frontSusp = 0; // positive = compressed
    this.rearSusp = 0;
    this.frontSuspVel = 0;
    this.rearSuspVel = 0;
    this.prevRoadBump = 0;

    // Engine vibration & silencer backfire flames
    this.vibPhase = 0;
    this.vibOffsetY = 0;
    this.flameTimer = 0;
    this.flameColor = '#FF8A00';
    this.sparks = []; // tail scrape / flame sparks

    // Ride telemetry & rewards
    this.maxSpeedKmh = 0;
    this.wheelieDistanceM = 0;
    this.activeWheelieM = 0;
    this.longestWheelieM = 0;
    this.activeWheelieCash = 0;
    this.earnedCash = 0;
    this.lastPaidHundredM = 0;

    // Camera smoothing & impact shake
    this.camLeadPx = 0;
    this.camZoom = 1.0;
    this.shakeMag = 0;

    // Shift hint
    this.shiftHint = '';
  }

  /**
   * Computes gear ratio curve for a bike with N gears.
   * Returns max theoretical speed (m/s) and torque multiplier for current gear.
   */
  getGearProfile(gear, totalGears, topSpeedKmh) {
    if (gear === 0) {
      return { maxMs: 0, torqueMult: 0 };
    }
    const topMs = topSpeedKmh / 3.6;
    // Spread gear ceilings cleanly across 1..totalGears
    const fractions = totalGears === 4
      ? [0, 0.30, 0.56, 0.80, 1.0]
      : totalGears === 5
        ? [0, 0.25, 0.45, 0.66, 0.85, 1.0]
        : [0, 0.22, 0.40, 0.57, 0.73, 0.88, 1.0];

    const torqueCurve = totalGears === 4
      ? [0, 2.35, 1.65, 1.22, 0.96]
      : totalGears === 5
        ? [0, 2.55, 1.85, 1.40, 1.12, 0.92]
        : [0, 2.70, 2.05, 1.55, 1.25, 1.05, 0.90];

    return {
      maxMs: topMs * (fractions[gear] || 1.0),
      torqueMult: torqueCurve[gear] || 1.0,
    };
  }

  shiftUp(specs, audio) {
    if (this.gear < specs.gears) {
      const highRpm = this.rpm >= specs.redlineRpm * 0.82;
      this.gear += 1;
      if (highRpm && specs.flameChance > 0.2) {
        this.triggerFlame(0.24, specs.flameColor);
        if (audio) audio.playBackfire();
      }
      if (audio) audio.playGearShift(true);
    }
  }

  shiftDown(specs, audio) {
    if (this.gear > 0) {
      this.gear -= 1;
      if (this.speedMs > 8 && this.gear > 0) {
        // High-rev engine brake pop!
        this.triggerFlame(0.32, specs.flameColor);
        if (audio) audio.playBackfire();
      }
      if (audio) audio.playGearShift(false);
    }
  }

  triggerFlame(duration, color = '#FF8A00') {
    this.flameTimer = Math.max(this.flameTimer, duration);
    this.flameColor = color;
  }

  update(dt, input, specs, road, audio) {
    const prevThrottle = this.throttle;
    this.throttle = input.gas ? 1 : 0;
    this.brake = input.brake ? 1 : 0;

    // 1. Handle edge-triggered Gear Up / Gear Down
    if (input.justPressed.gearUp) {
      this.shiftUp(specs, audio);
    }
    if (input.justPressed.gearDown) {
      this.shiftDown(specs, audio);
    }

    // 2. Engine RPM & Gear-Based Acceleration
    const gearProf = this.getGearProfile(this.gear, specs.gears, specs.topSpeedKmh);
    const speedKmh = this.speedMs * 3.6;

    if (this.gear === 0) {
      // Neutral revving
      const targetRpm = this.throttle
        ? specs.maxRpm * 0.96
        : specs.idleRpm;
      const rate = this.throttle ? 9.5 : 4.2;
      this.rpm += (targetRpm - this.rpm) * Math.min(1, dt * rate);

      // Flame on throttle chop from high RPM in Neutral
      if (prevThrottle > 0.5 && this.throttle === 0 && this.rpm > specs.redlineRpm * 0.8) {
        this.triggerFlame(0.26, specs.flameColor);
        if (audio) audio.playBackfire();
      }
    } else {
      // Coupled drive gear RPM proportional to speed / gear ceiling
      const gearRatioNorm = Math.min(1.06, this.speedMs / Math.max(1, gearProf.maxMs));
      const slipRpm = this.throttle && this.speedMs < 3.5 ? specs.idleRpm + 1800 : specs.idleRpm;
      const coupledRpm = slipRpm + gearRatioNorm * (specs.maxRpm - slipRpm);
      this.rpm += (coupledRpm - this.rpm) * Math.min(1, dt * 12);
    }

    // Flame when lifting off near redline
    if (prevThrottle > 0.5 && this.throttle === 0 && this.rpm > specs.redlineRpm * 0.88) {
      this.triggerFlame(0.22, specs.flameColor);
      if (audio) audio.playBackfire();
    }

    // 3. Longitudinal Forces (Drive, Drag, Rolling Resistance, Braking)
    let accel = 0;

    if (this.gear > 0 && this.throttle > 0) {
      // Torque drops off sharply above gear ceiling (rev limiter)
      const overSpeed = this.speedMs / Math.max(1, gearProf.maxMs);
      let limiter = 1.0;
      if (overSpeed > 0.96) {
        limiter = Math.max(0, 1 - (overSpeed - 0.96) * 14);
      }
      // Mid-range torque boost (bell curve around 0.45 - 0.85 RPM)
      const rpmNorm = (this.rpm - specs.idleRpm) / (specs.maxRpm - specs.idleRpm);
      const powerBand = 0.65 + 0.55 * Math.sin(Math.min(1, Math.max(0, rpmNorm)) * Math.PI);

      const driveForce = specs.torque * gearProf.torqueMult * powerBand * limiter * road.grip * 48;
      accel += driveForce / specs.massKg;
    }

    // Engine braking when off throttle in gear
    if (this.gear > 0 && this.throttle === 0 && this.speedMs > 0.4) {
      accel -= 1.35 * (1 + (specs.gears - this.gear) * 0.25);
    }

    // Aerodynamic drag + rolling resistance
    const drag = GAME_CONFIG.AIR_DRAG_COEFF * this.speedMs * this.speedMs;
    const roll = this.speedMs > 0.05 ? GAME_CONFIG.ROLLING_RESISTANCE * GAME_CONFIG.GRAVITY : 0;
    accel -= drag + roll;

    // Front + Rear Brakes
    if (this.brake > 0 && this.speedMs > 0) {
      const brakeDecel = 14.5 * specs.brakingPower * road.grip;
      accel -= brakeDecel;
    }

    this.speedMs = Math.max(0, this.speedMs + accel * dt);
    if (this.brake > 0 && this.speedMs < 0.25) {
      this.speedMs = 0;
    }

    // Advance distance & wheel rotation
    const deltaM = this.speedMs * dt;
    this.distanceM += deltaM;
    const wheelRadiusM = (specs.wheelRadiusPx || 20) / GAME_CONFIG.PIXELS_PER_METER;
    this.wheelAngle = (this.wheelAngle + deltaM / wheelRadiusM) % (Math.PI * 2);

    // 4. Road Bumps & Suspension Dynamics
    const surface = getRoadSurfaceAt(road, this.distanceM);
    const bumpDelta = surface.bumpPx - this.prevRoadBump;
    this.prevRoadBump = surface.bumpPx;

    // Squat under acceleration, dive under braking
    const accelSquat = Math.max(0, accel) * 0.55;
    const brakeDive = Math.max(0, -accel) * (this.brake ? 0.85 : 0.25);

    const targetFront = brakeDive - accelSquat * 0.4 + Math.max(0, bumpDelta * 1.4);
    const targetRear = accelSquat - brakeDive * 0.2 + Math.max(0, bumpDelta * 1.2);

    const kSpring = specs.suspStiffness * 135;
    const kDamp = specs.suspDamping * 14;

    this.frontSuspVel += ((targetFront - this.frontSusp) * kSpring - this.frontSuspVel * kDamp) * dt;
    this.rearSuspVel += ((targetRear - this.rearSusp) * kSpring - this.rearSuspVel * kDamp) * dt;

    this.frontSusp = Math.max(-7, Math.min(9, this.frontSusp + this.frontSuspVel * dt));
    this.rearSusp = Math.max(-7, Math.min(9, this.rearSusp + this.rearSuspVel * dt));

    if (surface.onSpeedHump && this.speedMs > 12) {
      this.shakeMag = Math.max(this.shakeMag, Math.min(5, this.speedMs * 0.14));
    }

    // 5. Wheelie Physics
    const canWheelie = this.gear >= 1 && this.speedMs > 2.2;
    if (input.wheelie && canWheelie) {
      const wheelieLift = (this.throttle ? 1.15 : 0.45) * specs.wheelieFactor * 115;
      this.pitchVel += wheelieLift * dt;
    }

    // Gravity restores front wheel down, with slight balance sweet spot
    const gravityRestore = Math.sin((this.pitchDeg * Math.PI) / 180) * 145 + (this.pitchDeg > 0 ? 52 : 0);
    if (!input.wheelie || !canWheelie) {
      this.pitchVel -= gravityRestore * dt;
    } else {
      this.pitchVel -= gravityRestore * 0.52 * dt;
    }

    // Brake slams the front wheel back down quickly
    if (this.brake > 0 && this.pitchDeg > 0) {
      this.pitchVel -= 260 * dt;
    }

    // Damping on pitch
    this.pitchVel *= Math.max(0, 1 - 3.6 * dt);
    this.pitchDeg += this.pitchVel * dt;

    // Ground contact landing impact
    if (this.pitchDeg <= 0) {
      if (this.pitchVel < -45) {
        this.frontSuspVel += Math.min(80, Math.abs(this.pitchVel) * 0.45);
        this.shakeMag = Math.max(this.shakeMag, 3.2);
      }
      this.pitchDeg = 0;
      this.pitchVel = 0;
    }

    // Tail scrape limit
    if (this.pitchDeg >= GAME_CONFIG.WHEELIE_SCRAPE_ANGLE) {
      this.pitchDeg = GAME_CONFIG.WHEELIE_SCRAPE_ANGLE;
      this.pitchVel = -55;
      this.shakeMag = Math.max(this.shakeMag, 4.5);
      this.spawnSparks(4);
    }

    // Track active wheelie cash & distance
    if (this.pitchDeg >= 12 && this.speedMs > 3) {
      this.activeWheelieM += deltaM;
      this.wheelieDistanceM += deltaM;
      this.longestWheelieM = Math.max(this.longestWheelieM, this.activeWheelieM);
      const wCash = GAME_CONFIG.WHEELIE_CASH_PER_SEC * dt * road.cashMultiplier * (specs.cashBonus || 1);
      this.activeWheelieCash += wCash;
      this.earnedCash += wCash;
    } else if (this.pitchDeg < 5) {
      this.activeWheelieM = 0;
      this.activeWheelieCash = 0;
    }

    // 6. Engine Vibration (frequency scales with RPM)
    const vibFreq = 25 + (this.rpm / specs.maxRpm) * 65;
    this.vibPhase = (this.vibPhase + vibFreq * dt) % (Math.PI * 2);
    const vibAmp = (0.45 + (this.rpm / specs.maxRpm) * 0.85) * specs.vibrationScale;
    this.vibOffsetY = Math.sin(this.vibPhase) * vibAmp;

    // 7. Silencer Flames & Sparks
    if (this.flameTimer > 0) {
      this.flameTimer = Math.max(0, this.flameTimer - dt);
    }
    this.updateSparks(dt);

    // 8. Distance & Speed Rewards
    const currentKmh = this.speedMs * 3.6;
    this.maxSpeedKmh = Math.max(this.maxSpeedKmh, currentKmh);

    const hundredBlock = Math.floor(this.distanceM / 100);
    if (hundredBlock > this.lastPaidHundredM) {
      const gained = (hundredBlock - this.lastPaidHundredM) * GAME_CONFIG.CASH_PER_100M * road.cashMultiplier * (specs.cashBonus || 1);
      this.earnedCash += gained;
      this.lastPaidHundredM = hundredBlock;
    }

    if (currentKmh >= GAME_CONFIG.SPEED_BONUS_THRESHOLD_KMH) {
      this.earnedCash += GAME_CONFIG.SPEED_BONUS_PER_SEC * dt * road.cashMultiplier;
    }

    // 9. Smooth Camera Lead & Zoom
    const targetLead = Math.min(240, this.speedMs * 4.8);
    this.camLeadPx += (targetLead - this.camLeadPx) * Math.min(1, dt * 4.5);
    const targetZoom = 1.0 - Math.min(0.11, (currentKmh / 180) * 0.11);
    this.camZoom += (targetZoom - this.camZoom) * Math.min(1, dt * 3.0);
    this.shakeMag = Math.max(0, this.shakeMag - dt * 14);

    // 10. Shift Hint
    if (this.gear === 0 && this.throttle > 0) {
      this.shiftHint = 'SHIFT TO GEAR 1 (E)';
    } else if (this.gear > 0 && this.gear < specs.gears && this.rpm > specs.redlineRpm * 0.94) {
      this.shiftHint = 'SHIFT UP';
    } else if (this.gear > 1 && this.speedMs > 1 && this.rpm < specs.idleRpm + 450 && this.throttle > 0) {
      this.shiftHint = 'SHIFT DOWN';
    } else {
      this.shiftHint = '';
    }

    return {
      speedKmh: Math.round(speedKmh),
      bumpPx: surface.bumpPx,
    };
  }

  spawnSparks(count) {
    for (let i = 0; i < count; i++) {
      this.sparks.push({
        x: -44 + (Math.random() - 0.5) * 8,
        y: -2,
        vx: -90 - Math.random() * 140,
        vy: -30 - Math.random() * 90,
        life: 0.25 + Math.random() * 0.2,
      });
    }
  }

  updateSparks(dt) {
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 280 * dt;
      s.life -= dt;
      if (s.life <= 0) {
        this.sparks.splice(i, 1);
      }
    }
  }
}
