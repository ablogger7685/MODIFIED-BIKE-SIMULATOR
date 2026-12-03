/**
 * js/renderer.js
 * Retro pixel-art 2D Canvas renderer for:
 *  - All 7 Indian motorcycles with distinct frame/tank geometry
 *  - Real-time visible modifications across all 8 garage categories
 *  - Wheel rotation, suspension travel, vibration, silencer flames & headlight cones
 *  - 3 Indian parallax road environments + Day/Evening/Night sky & lighting
 */

import { GAME_CONFIG } from './config.js';
import { getRoadSurfaceAt } from './roads.js';

export class GameRenderer {
  constructor() {
    this.stars = Array.from({ length: 65 }, (_, i) => ({
      x: ((i * 197) % 1280),
      y: ((i * 89) % 310) + 14,
      size: i % 5 === 0 ? 3 : 2,
      twinkle: i * 0.7,
    }));
  }

  /**
   * Draws a standalone garage / showroom preview of a bike with floor reflection & warm spotlight.
   */
  renderGarageStage(ctx, width, height, bike, specs, state) {
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, width, height);

    // Workshop gradient background
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, '#161920');
    bgGrad.addColorStop(0.7, '#1D222B');
    bgGrad.addColorStop(1, '#12151B');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Subtle pixel brick lines on workshop wall
    const floorY = Math.round(height * 0.78);
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 1;
    for (let y = 24; y < floorY; y += 24) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // Hanging tungsten workshop spotlight cone
    const spotGrad = ctx.createRadialGradient(width * 0.5, 24, 15, width * 0.5, floorY - 40, width * 0.45);
    spotGrad.addColorStop(0, 'rgba(245, 158, 11, 0.24)');
    spotGrad.addColorStop(0.6, 'rgba(245, 158, 11, 0.07)');
    spotGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = spotGrad;
    ctx.fillRect(0, 0, width, floorY);

    // Workshop concrete floor
    ctx.fillStyle = '#181B21';
    ctx.fillRect(0, floorY, width, height - floorY);
    ctx.fillStyle = '#333A46';
    ctx.fillRect(0, floorY, width, 3);

    // Checkered workshop pit mat under bike
    const matW = 280;
    const matX = width * 0.5 - matW * 0.5;
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#272C36' : '#1E222A';
      ctx.fillRect(matX + i * 20, floorY + 6, 20, 10);
    }

    // Draw the motorcycle scaled cleanly for workshop inspection
    const scale = Math.min(width / 320, height / 185);
    ctx.save();
    ctx.translate(width * 0.48, floorY);
    ctx.scale(scale, scale);

    this.drawMotorcycle(ctx, bike, specs, {
      wheelAngle: state.wheelAngle || 0,
      pitchDeg: state.pitchDeg || 0,
      frontSusp: state.frontSusp || 0,
      rearSusp: state.rearSusp || 0,
      vibOffsetY: state.vibOffsetY || 0,
      flameTimer: state.flameTimer || 0,
      flameColor: specs.flameColor,
      headlightsOn: !!state.headlightsOn,
      brakeLightOn: false,
      showRider: false,
      speedMs: 0,
      sparks: [],
    });

    ctx.restore();
  }

  /**
   * Renders the full 2D side-scrolling Indian road world + bike + atmospheric lighting.
   */
  renderWorld(ctx, width, height, bike, specs, physics, road, atmosphere, timeSec) {
    ctx.imageSmoothingEnabled = false;
    const groundY = Math.round(height * 0.77);
    const worldPx = physics.distanceM * GAME_CONFIG.PIXELS_PER_METER;

    // 1. Sky Gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, groundY);
    skyGrad.addColorStop(0, atmosphere.skyTop);
    skyGrad.addColorStop(0.58, atmosphere.skyMid);
    skyGrad.addColorStop(1, atmosphere.skyHorizon);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, groundY);

    // 2. Stars at Evening / Night
    if (atmosphere.starAlpha > 0.03) {
      ctx.fillStyle = '#F8FAFC';
      for (const s of this.stars) {
        const tw = 0.6 + 0.4 * Math.sin(timeSec * 2.5 + s.twinkle);
        ctx.globalAlpha = atmosphere.starAlpha * tw;
        const sx = (s.x / 1280) * width;
        const sy = (s.y / 720) * height;
        ctx.fillRect(Math.round(sx), Math.round(sy), s.size, s.size);
      }
      ctx.globalAlpha = 1;
    }

    // 3. Sun or Moon
    if (atmosphere.sunHeight > -0.1) {
      const sunY = groundY - atmosphere.sunHeight * (groundY * 0.85);
      const sunX = width * 0.76;
      ctx.fillStyle = atmosphere.warmTint > 0.1 ? 'rgba(249, 115, 22, 0.25)' : 'rgba(253, 224, 71, 0.2)';
      ctx.beginPath();
      ctx.arc(sunX, sunY, 54, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = atmosphere.warmTint > 0.1 ? '#FB923C' : '#FEF08A';
      ctx.beginPath();
      ctx.arc(sunX, sunY, 26, 0, Math.PI * 2);
      ctx.fill();
    }
    if (atmosphere.moonAlpha > 0.05) {
      ctx.save();
      ctx.globalAlpha = atmosphere.moonAlpha;
      const mx = width * 0.22;
      const my = height * 0.19;
      ctx.fillStyle = 'rgba(226, 232, 240, 0.14)';
      ctx.beginPath();
      ctx.arc(mx, my, 40, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.arc(mx, my, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 4. Parallax Layer 1: Far Indian Hills / Horizon Silhouettes
    this.drawParallaxHills(ctx, width, groundY, worldPx * 0.08, road.palette.farHills);

    // 5. Parallax Layer 2: Midground Scenery (Trees / City Skyline / Village Fields)
    this.drawParallaxMidground(ctx, width, groundY, worldPx * 0.26, road, atmosphere);

    // 6. Parallax Layer 3: Roadside Indian Props (Dhabas, Tapris, Lamps, Huts, Milestones)
    this.drawRoadsideProps(ctx, width, groundY, worldPx * 0.88, road, atmosphere);

    // 7. Foreground Road Surface, Shoulder, Lane Dashes & Speed Breakers
    this.drawRoadSurface(ctx, width, height, groundY, worldPx, road, physics.distanceM);

    // 8. Bike & Rider with Camera Shake + Zoom
    const shakeX = physics.shakeMag > 0.1 ? (Math.random() - 0.5) * physics.shakeMag * 2 : 0;
    const shakeY = physics.shakeMag > 0.1 ? (Math.random() - 0.5) * physics.shakeMag * 2 : 0;

    const surfaceNow = getRoadSurfaceAt(road, physics.distanceM);
    const bikeScreenX = Math.round(width * 0.28 + physics.camLeadPx * 0.22 + shakeX);
    const bikeScreenY = Math.round(groundY + 6 - surfaceNow.bumpPx + shakeY);
    const worldScale = Math.max(1.35, Math.min(2.15, (height / 360) * physics.camZoom));

    ctx.save();
    ctx.translate(bikeScreenX, bikeScreenY);
    ctx.scale(worldScale, worldScale);

    // Ground shadow under bike
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 62, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    this.drawMotorcycle(ctx, bike, specs, {
      wheelAngle: physics.wheelAngle,
      pitchDeg: physics.pitchDeg,
      frontSusp: physics.frontSusp,
      rearSusp: physics.rearSusp,
      vibOffsetY: physics.vibOffsetY,
      flameTimer: physics.flameTimer,
      flameColor: physics.flameColor,
      headlightsOn: atmosphere.headlightsOn,
      brakeLightOn: physics.brake > 0,
      showRider: true,
      speedMs: physics.speedMs,
      sparks: physics.sparks,
    });

    ctx.restore();

    // 9. Atmospheric Dusk / Night Darkness Veil (applied before bright light bloom pass)
    if (atmosphere.ambientDarkness > 0.02) {
      ctx.fillStyle = `rgba(5, 8, 20, ${atmosphere.ambientDarkness * 0.52})`;
      ctx.fillRect(0, 0, width, height);
    }

    // 10. Automatic Night Headlight Cone & Road Illumination
    if (atmosphere.headlightsOn) {
      this.drawNightHeadlightGlow(ctx, bikeScreenX, bikeScreenY, worldScale, specs, physics.pitchDeg);
    }
  }

  drawParallaxHills(ctx, width, groundY, offsetPx, color) {
    ctx.fillStyle = color;
    const step = 160;
    const shift = offsetPx % step;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    for (let x = -step; x <= width + step; x += step) {
      const idx = Math.floor((x + offsetPx) / step);
      const peakH = 48 + Math.abs(Math.sin(idx * 1.73)) * 58;
      ctx.lineTo(x - shift + step * 0.5, groundY - peakH);
      ctx.lineTo(x - shift + step, groundY - 22);
    }
    ctx.lineTo(width, groundY);
    ctx.closePath();
    ctx.fill();
  }

  drawParallaxMidground(ctx, width, groundY, offsetPx, road, atmosphere) {
    const step = 130;
    const shift = offsetPx % step;
    const startIdx = Math.floor(offsetPx / step) - 1;

    for (let i = -1; i <= Math.ceil(width / step) + 1; i++) {
      const idx = startIdx + i;
      const x = Math.round(i * step - shift);

      if (road.id === 'city') {
        // Vintage Indian apartment blocks / old market silhouettes
        const bH = 68 + (Math.abs(idx * 37) % 72);
        const bW = 94;
        ctx.fillStyle = '#202531';
        ctx.fillRect(x, groundY - bH - 18, bW, bH + 18);
        // Lit warm windows at evening/night
        if (atmosphere.lampGlow > 0.15) {
          ctx.fillStyle = `rgba(251, 191, 36, ${0.45 * atmosphere.lampGlow})`;
          for (let wy = groundY - bH - 6; wy < groundY - 34; wy += 18) {
            for (let wx = x + 12; wx < x + bW - 14; wx += 22) {
              if ((wx + wy + idx) % 3 !== 0) {
                ctx.fillRect(wx, wy, 9, 10);
              }
            }
          }
        }
      } else if (road.id === 'village') {
        // Distant lush green tree canopies & palm silhouettes
        const h = 44 + (Math.abs(idx * 29) % 30);
        ctx.fillStyle = road.palette.midGround;
        ctx.fillRect(x + 28, groundY - h - 18, 8, h + 18);
        ctx.beginPath();
        ctx.arc(x + 32, groundY - h - 22, 26, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Highway wind turbines & distant tree belt
        ctx.fillStyle = road.palette.midGround;
        ctx.fillRect(x, groundY - 34, step + 2, 34);
        if (idx % 4 === 0) {
          ctx.fillStyle = '#64748B';
          ctx.fillRect(x + 58, groundY - 120, 4, 90);
          ctx.fillStyle = '#94A3B8';
          ctx.fillRect(x + 42, groundY - 122, 36, 3);
        }
      }
    }
  }

  drawRoadsideProps(ctx, width, groundY, offsetPx, road, atmosphere) {
    const spacing = 290;
    const shift = offsetPx % spacing;
    const startIdx = Math.floor(offsetPx / spacing) - 1;

    for (let i = -1; i <= Math.ceil(width / spacing) + 2; i++) {
      const idx = startIdx + i;
      const x = Math.round(i * spacing - shift);
      const kind = Math.abs(idx) % 4;

      if (road.id === 'highway') {
        if (kind === 0) {
          // Classic Indian Green Highway Overhead Gantry Sign
          ctx.fillStyle = '#64748B';
          ctx.fillRect(x + 8, groundY - 145, 7, 145);
          ctx.fillStyle = '#065F46';
          ctx.fillRect(x - 16, groundY - 148, 96, 34);
          ctx.strokeStyle = '#ECFDF5';
          ctx.lineWidth = 2;
          ctx.strokeRect(x - 14, groundY - 146, 92, 30);
          ctx.fillStyle = '#F8FAFC';
          ctx.fillRect(x - 4, groundY - 137, 52, 4);
          ctx.fillRect(x - 4, groundY - 128, 36, 4);
        } else if (kind === 1) {
          // Roadside Dhaba with glowing warm sign at night
          ctx.fillStyle = '#472D20';
          ctx.fillRect(x, groundY - 64, 110, 64);
          ctx.fillStyle = '#92400E';
          ctx.fillRect(x - 8, groundY - 72, 126, 12);
          ctx.fillStyle = atmosphere.lampGlow > 0.2 ? '#F59E0B' : '#B45309';
          ctx.fillRect(x + 16, groundY - 90, 74, 15);
          if (atmosphere.lampGlow > 0.2) {
            ctx.fillStyle = `rgba(245, 158, 11, ${0.24 * atmosphere.lampGlow})`;
            ctx.beginPath();
            ctx.arc(x + 54, groundY - 40, 56, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (kind === 2) {
          // Iconic Yellow-Top Indian NH Milestone
          ctx.fillStyle = '#F8FAFC';
          ctx.fillRect(x + 20, groundY - 24, 18, 24);
          ctx.fillStyle = '#FACC15';
          ctx.fillRect(x + 20, groundY - 30, 18, 9);
        } else {
          this.drawStreetLamp(ctx, x + 40, groundY, atmosphere.lampGlow);
        }
      } else if (road.id === 'city') {
        if (kind === 0) {
          // Heritage Indian Shophouse
          ctx.fillStyle = '#5C3D2E';
          ctx.fillRect(x, groundY - 104, 124, 104);
          ctx.fillStyle = '#B45309';
          ctx.fillRect(x + 8, groundY - 48, 108, 14);
          ctx.fillStyle = atmosphere.lampGlow > 0.2 ? '#FDE047' : '#1E293B';
          ctx.fillRect(x + 16, groundY - 30, 34, 30);
          ctx.fillRect(x + 68, groundY - 30, 34, 30);
        } else if (kind === 1) {
          // Classic Chai Tapri Stall
          ctx.fillStyle = '#3F6212';
          ctx.fillRect(x + 10, groundY - 56, 76, 56);
          ctx.fillStyle = '#F59E0B';
          ctx.fillRect(x + 6, groundY - 62, 84, 9);
          ctx.fillStyle = '#FEF3C7';
          ctx.fillRect(x + 24, groundY - 44, 44, 16);
        } else {
          this.drawStreetLamp(ctx, x + 36, groundY, atmosphere.lampGlow);
        }
      } else {
        // Village Road Props
        if (kind === 0) {
          // Rural Mud/Brick Hut with Thatched Roof
          ctx.fillStyle = '#7C583B';
          ctx.fillRect(x + 10, groundY - 56, 92, 56);
          ctx.fillStyle = '#B48A4E';
          ctx.beginPath();
          ctx.moveTo(x, groundY - 54);
          ctx.lineTo(x + 56, groundY - 88);
          ctx.lineTo(x + 112, groundY - 54);
          ctx.closePath();
          ctx.fill();
          if (atmosphere.lampGlow > 0.2) {
            ctx.fillStyle = `rgba(251, 146, 60, ${0.7 * atmosphere.lampGlow})`;
            ctx.fillRect(x + 30, groundY - 34, 14, 14);
          }
        } else if (kind === 1 || kind === 3) {
          // Tall Coconut Palm Tree
          ctx.fillStyle = '#5C4033';
          ctx.fillRect(x + 42, groundY - 128, 9, 128);
          ctx.fillStyle = '#15803D';
          ctx.fillRect(x + 14, groundY - 134, 66, 10);
          ctx.fillRect(x + 24, groundY - 144, 46, 10);
        } else {
          // Golden Haystack
          ctx.fillStyle = '#CA8A04';
          ctx.beginPath();
          ctx.arc(x + 46, groundY, 34, Math.PI, 0);
          ctx.fill();
        }
      }
    }
  }

  drawStreetLamp(ctx, x, groundY, glow) {
    ctx.fillStyle = '#475569';
    ctx.fillRect(x, groundY - 128, 5, 128);
    ctx.fillRect(x, groundY - 128, 22, 4);
    ctx.fillStyle = glow > 0.15 ? '#FEF08A' : '#94A3B8';
    ctx.fillRect(x + 16, groundY - 124, 10, 5);
    if (glow > 0.15) {
      const grad = ctx.createRadialGradient(x + 21, groundY - 118, 4, x + 21, groundY - 30, 110);
      grad.addColorStop(0, `rgba(253, 224, 71, ${0.36 * glow})`);
      grad.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x + 16, groundY - 120);
      ctx.lineTo(x + 95, groundY + 18);
      ctx.lineTo(x - 55, groundY + 18);
      ctx.closePath();
      ctx.fill();
    }
  }

  drawRoadSurface(ctx, width, height, groundY, worldPx, road, distanceM) {
    // Dirt / grass shoulder strip above asphalt
    ctx.fillStyle = road.palette.shoulder;
    ctx.fillRect(0, groundY - 8, width, 12);

    // Road asphalt body
    ctx.fillStyle = road.palette.asphaltMain;
    ctx.fillRect(0, groundY, width, height - groundY);

    // Upper asphalt highlight edge
    ctx.fillStyle = road.palette.asphaltTop;
    ctx.fillRect(0, groundY, width, 16);

    // Shoulder white/amber line
    ctx.fillStyle = road.palette.edgeLine;
    ctx.fillRect(0, groundY + 3, width, 3);

    // Moving dashed center lane markings
    const dashPeriod = 90;
    const dashShift = worldPx % dashPeriod;
    ctx.fillStyle = road.palette.laneLine;
    for (let x = -dashPeriod; x < width + dashPeriod; x += dashPeriod) {
      ctx.fillRect(Math.round(x - dashShift), groundY + 34, 46, 5);
    }

    // Road texture pebbles / asphalt grit
    const gritPeriod = 64;
    const gritShift = worldPx % gritPeriod;
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let x = -gritPeriod; x < width + gritPeriod; x += gritPeriod) {
      ctx.fillRect(Math.round(x - gritShift + 12), groundY + 56, 8, 2);
      ctx.fillRect(Math.round(x - gritShift + 42), groundY + 78, 6, 2);
    }

    // Render painted yellow-black Speed Breakers on city & village roads
    if (road.speedHumpIntervalM > 0) {
      const pxPerM = GAME_CONFIG.PIXELS_PER_METER;
      const bikeScreenM = distanceM;
      const minVisibleM = bikeScreenM - 15;
      const maxVisibleM = bikeScreenM + 45;
      const firstHumpM = Math.ceil(Math.max(35, minVisibleM) / road.speedHumpIntervalM) * road.speedHumpIntervalM;

      for (let hm = firstHumpM; hm <= maxVisibleM; hm += road.speedHumpIntervalM) {
        const dxPx = (hm - bikeScreenM) * pxPerM + width * 0.28;
        if (dxPx > -40 && dxPx < width + 40) {
          ctx.fillStyle = '#FACC15';
          ctx.fillRect(Math.round(dxPx), groundY - 4, 24, 18);
          ctx.fillStyle = '#111827';
          ctx.fillRect(Math.round(dxPx + 8), groundY - 4, 8, 18);
        }
      }
    }
  }

  /**
   * Draws the customized motorcycle + optional rider in local pixel coordinates.
   * Origin (0, 0) is ground contact right at the midpoint beneath the bike.
   */
  drawMotorcycle(ctx, bike, specs, state) {
    const g = bike.geometry;
    const v = specs.visual;
    const halfBase = g.wheelbase * 0.5;
    const rearWheelX = -halfBase;
    const frontWheelX = halfBase;
    const wheelR = g.wheelRadius;
    const rideHeightOffset = v.suspension.rideHeightOffset || 0;

    // Pivot around rear wheel contact when pulling a wheelie!
    ctx.save();
    ctx.translate(rearWheelX, -wheelR);
    ctx.rotate((-state.pitchDeg * Math.PI) / 180);
    ctx.translate(-rearWheelX, wheelR);

    // 1. Rear & Front Wheels (rotating spokes/alloys + optional whitewalls)
    this.drawWheel(ctx, rearWheelX, -wheelR + state.rearSusp * 0.3, wheelR, state.wheelAngle, v.tyres);
    // Front wheel lifts with pitch automatically because of canvas rotation; apply front suspension travel
    this.drawWheel(ctx, frontWheelX, -wheelR + state.frontSusp * 0.45, wheelR, state.wheelAngle, v.tyres);

    // Sprung chassis vertical offset (suspension + engine vibration + ride height mod)
    const chassisY = state.vibOffsetY - rideHeightOffset + (state.frontSusp + state.rearSusp) * 0.38;

    ctx.save();
    ctx.translate(0, chassisY);

    // 2. Swingarm & Rear Shock Absorber (reflects suspension mod!)
    ctx.strokeStyle = '#6B7280';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(rearWheelX, -wheelR);
    ctx.lineTo(-10, -wheelR - 2);
    ctx.stroke();

    // Rear shock spring
    ctx.strokeStyle = v.suspension.springColor;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(rearWheelX + 4, -wheelR - 2);
    ctx.lineTo(-22, -wheelR - 22);
    ctx.stroke();
    if (v.suspension.piggyback) {
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(-32, -wheelR - 22, 6, 9);
    }

    // 3. Exhaust / Silencer + Flames (reflects Silencer mod!)
    this.drawSilencerAndFlame(ctx, rearWheelX, wheelR, v.silencer, state.flameTimer, state.flameColor);

    // 4. Frame & Engine Block (reflects Bike Model + Engine mod!)
    this.drawFrameAndEngine(ctx, bike, v, wheelR);

    // 5. Front Forks & Mudguard (reflects Suspension & Body Kit!)
    const forkTopX = frontWheelX - 15;
    const forkTopY = -wheelR - 38;
    ctx.strokeStyle = v.suspension.rideHeightOffset >= 4 ? '#FBBF24' : '#CBD5E1';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(frontWheelX, -wheelR);
    ctx.lineTo(forkTopX, forkTopY);
    ctx.stroke();

    if (v.bodyKit === 'scrambler') {
      // High front scrambler beak
      ctx.fillStyle = v.paint.hex;
      ctx.fillRect(frontWheelX - 16, -wheelR - 28, 22, 5);
    } else if (v.bodyKit !== 'cafe') {
      // Classic curved front mudguard
      ctx.strokeStyle = v.paint.hex;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(frontWheelX, -wheelR, wheelR + 4, -Math.PI * 0.85, -Math.PI * 0.25);
      ctx.stroke();
    }

    // 6. Body Kit Rear Fender / Belly Pan / Fairing
    this.drawBodyKitDetails(ctx, rearWheelX, frontWheelX, wheelR, v, g);

    // 7. Fuel Tank, Paint & Decals (reflects Bike Tank Shape + Paint + Stickers!)
    this.drawTankAndStickers(ctx, g.tankShape, v.paint, v.stickers, wheelR);

    // 8. Seat
    this.drawSeat(ctx, g.seatStyle, v.bodyKit, wheelR);

    // 9. Handlebar (reflects Handle mod!)
    const gripPos = this.drawHandlebar(ctx, forkTopX, forkTopY, v.handle);

    // 10. Headlight Housing (reflects Headlight mod!)
    this.drawHeadlightHousing(ctx, forkTopX + 5, forkTopY + 6, v.headlight, state.headlightsOn);

    // 11. Taillight
    ctx.fillStyle = state.brakeLightOn ? '#FF2A55' : '#991B1B';
    ctx.fillRect(rearWheelX - 10, -wheelR - 26, 6, 5);
    if (state.brakeLightOn || state.headlightsOn) {
      ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
      ctx.beginPath();
      ctx.arc(rearWheelX - 10, -wheelR - 24, state.brakeLightOn ? 11 : 6, 0, Math.PI * 2);
      ctx.fill();
    }

    // 12. Animated Retro Rider (when riding)
    if (state.showRider) {
      this.drawRider(ctx, wheelR, gripPos, v.handle, state.speedMs, state.pitchDeg);
    }

    ctx.restore(); // end chassisY

    // 13. Tail scrape sparks if pulling extreme wheelie
    if (state.sparks && state.sparks.length > 0) {
      ctx.fillStyle = '#FDE047';
      for (const sp of state.sparks) {
        ctx.fillRect(sp.x, sp.y, 3, 3);
      }
    }

    ctx.restore(); // end wheelie pitch rotation
  }

  drawWheel(ctx, cx, cy, radius, angle, tyreMod) {
    ctx.save();
    ctx.translate(cx, cy);

    // Outer rubber tyre
    const tyreThickness = 5 + (tyreMod.tireWidth || 0);
    ctx.fillStyle = '#111318';
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();

    // Vintage whitewall ring
    if (tyreMod.whitewall) {
      ctx.strokeStyle = '#F3F4F6';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, radius - tyreThickness + 1.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Inner wheel rim
    const rimR = radius - tyreThickness;
    ctx.fillStyle = '#1E232B';
    ctx.beginPath();
    ctx.arc(0, 0, rimR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = tyreMod.rimColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, rimR, 0, Math.PI * 2);
    ctx.stroke();

    // Rotating spokes / alloy blades
    ctx.rotate(angle);
    const spokeCount = tyreMod.rimStyle === 'spoke' ? 10 : 5;
    ctx.strokeStyle = tyreMod.rimColor;
    ctx.lineWidth = tyreMod.rimStyle === 'spoke' ? 1.2 : 2.8;
    for (let i = 0; i < spokeCount; i++) {
      const a = (i / spokeCount) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * rimR, Math.sin(a) * rimR);
      ctx.stroke();
    }

    // Brake rotor & hub
    ctx.fillStyle = '#9CA3AF';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawSilencerAndFlame(ctx, rearWheelX, wheelR, style, flameTimer, flameColor) {
    let tipX = rearWheelX - 8;
    let tipY = -wheelR + 2;

    ctx.save();
    if (style === 'dholki') {
      // Classic Bullet Indore Dholki bottle exhaust
      ctx.fillStyle = '#D1D5DB';
      ctx.fillRect(-10, -wheelR + 2, 22, 5);
      ctx.fillStyle = '#E5E7EB';
      ctx.fillRect(rearWheelX - 8, -wheelR - 1, 32, 9);
      tipX = rearWheelX - 10;
      tipY = -wheelR + 3;
    } else if (style === 'megaphone') {
      // Upswept chrome megaphone cone
      ctx.strokeStyle = '#E5E7EB';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(6, -wheelR + 4);
      ctx.lineTo(rearWheelX - 8, -wheelR - 10);
      ctx.stroke();
      tipX = rearWheelX - 11;
      tipY = -wheelR - 11;
    } else if (style === 'carbon_shorty') {
      // Stubby upswept carbon canister
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(8, -wheelR + 5);
      ctx.lineTo(-14, -wheelR - 2);
      ctx.stroke();
      ctx.fillStyle = '#1F2937';
      ctx.fillRect(-30, -wheelR - 8, 18, 9);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(-32, -wheelR - 8, 3, 9);
      tipX = -34;
      tipY = -wheelR - 4;
    } else if (style === 'twin_titanium') {
      // Twin stacked titanium cans
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(rearWheelX - 6, -wheelR - 8, 34, 6);
      ctx.fillRect(rearWheelX - 4, -wheelR + 1, 32, 6);
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(rearWheelX - 8, -wheelR - 8, 4, 6);
      ctx.fillRect(rearWheelX - 6, -wheelR + 1, 4, 6);
      tipX = rearWheelX - 10;
      tipY = -wheelR - 5;
    } else {
      // Stock straight muffler
      ctx.fillStyle = '#9CA3AF';
      ctx.fillRect(rearWheelX - 4, -wheelR + 1, 44, 6);
      tipX = rearWheelX - 6;
      tipY = -wheelR + 4;
    }

    // Silencer Backfire Flames!
    if (flameTimer > 0) {
      const flicker = 0.75 + Math.random() * 0.65;
      const len = 18 * flicker;
      ctx.fillStyle = flameColor || '#FF8A00';
      ctx.beginPath();
      ctx.moveTo(tipX, tipY - 4);
      ctx.lineTo(tipX - len, tipY);
      ctx.lineTo(tipX, tipY + 4);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FEF08A';
      ctx.beginPath();
      ctx.moveTo(tipX, tipY - 2);
      ctx.lineTo(tipX - len * 0.55, tipY);
      ctx.lineTo(tipX, tipY + 2);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  drawFrameAndEngine(ctx, bike, v, wheelR) {
    const g = bike.geometry;
    // Frame color (KTM Duke exposes signature orange trellis!)
    const frameColor = g.frameStyle === 'trellis' ? '#EA580C' : '#374151';

    ctx.strokeStyle = frameColor;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-22, -wheelR - 20);
    ctx.lineTo(4, -wheelR - 26);
    ctx.lineTo(26, -wheelR - 36);
    ctx.lineTo(14, -wheelR - 6);
    ctx.lineTo(-10, -wheelR - 4);
    ctx.closePath();
    ctx.stroke();

    // Engine block core
    const engY = -wheelR - 22;
    const isBig = v.engine === 'big_bore' || v.engine === 'race_forged';
    ctx.fillStyle = v.engine === 'ported' ? '#D1D5DB' : '#64748B';
    ctx.fillRect(-10, engY, isBig ? 26 : 22, isBig ? 21 : 18);

    // Cooling fins
    ctx.fillStyle = '#1E293B';
    for (let fy = engY + 3; fy < engY + 16; fy += 3) {
      ctx.fillRect(-8, fy, isBig ? 22 : 18, 1.5);
    }

    // Crankcase cover
    ctx.fillStyle = v.engine === 'race_forged' ? '#F59E0B' : '#94A3B8';
    ctx.beginPath();
    ctx.arc(0, engY + 15, 7, 0, Math.PI * 2);
    ctx.fill();

    // External oil cooler on Big Bore / Race Spec
    if (isBig) {
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(18, engY - 2, 6, 11);
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 1;
      ctx.strokeRect(18, engY - 2, 6, 11);
    }
  }

  drawBodyKitDetails(ctx, rearWheelX, frontWheelX, wheelR, v, g) {
    // Side utility box / panel
    ctx.fillStyle = v.paint.hex;
    ctx.fillRect(-18, -wheelR - 24, 14, 12);

    // Rear mudguard
    if (v.bodyKit === 'cafe') {
      // Shorty cafe cowl
      ctx.fillStyle = v.paint.hex;
      ctx.fillRect(rearWheelX - 8, -wheelR - 27, 16, 7);
    } else {
      ctx.strokeStyle = v.paint.hex;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(rearWheelX, -wheelR, wheelR + 4, -Math.PI * 0.85, -Math.PI * 0.28);
      ctx.stroke();
    }

    // Scrambler bash plate or Aero belly pan
    if (v.bodyKit === 'scrambler') {
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(-4, -wheelR + 2, 20, 4);
    } else if (v.bodyKit === 'aero' || g.tankShape === 'muscular_shroud') {
      ctx.fillStyle = v.paint.hex;
      ctx.beginPath();
      ctx.moveTo(-6, -wheelR + 2);
      ctx.lineTo(18, -wheelR + 2);
      ctx.lineTo(24, -wheelR - 10);
      ctx.lineTo(4, -wheelR - 8);
      ctx.closePath();
      ctx.fill();
    }
  }

  drawTankAndStickers(ctx, tankShape, paint, stickerPattern, wheelR) {
    const ty = -wheelR - 36;
    ctx.save();
    ctx.fillStyle = paint.hex;

    ctx.beginPath();
    if (tankShape === 'teardrop') {
      ctx.moveTo(-4, ty + 11);
      ctx.quadraticCurveTo(8, ty - 6, 26, ty + 2);
      ctx.lineTo(24, ty + 13);
      ctx.closePath();
    } else if (tankShape === 'boxy_retro' || tankShape === 'slender_commuter') {
      ctx.rect(-3, ty + 2, 27, 11);
    } else if (tankShape === 'sharp_duke' || tankShape === 'sculpted_rtr') {
      ctx.moveTo(-4, ty + 12);
      ctx.lineTo(8, ty);
      ctx.lineTo(29, ty + 3);
      ctx.lineTo(22, ty + 16);
      ctx.closePath();
    } else {
      // muscular_shroud (Pulsar 220F)
      ctx.moveTo(-4, ty + 12);
      ctx.lineTo(6, ty - 2);
      ctx.lineTo(31, ty + 2);
      ctx.lineTo(26, ty + 16);
      ctx.closePath();
    }
    ctx.fill();

    // Tank sticker / decal patterns
    ctx.fillStyle = paint.accent || '#F59E0B';
    if (stickerPattern === 'pinstripe') {
      ctx.fillRect(1, ty + 6, 20, 2);
    } else if (stickerPattern === 'stripe') {
      ctx.fillRect(0, ty + 4, 23, 2);
      ctx.fillRect(2, ty + 8, 21, 2);
    } else if (stickerPattern === 'checker') {
      for (let i = 0; i < 5; i++) {
        ctx.fillRect(1 + i * 4, ty + (i % 2 === 0 ? 5 : 8), 3, 3);
      }
    } else if (stickerPattern === 'flames') {
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.moveTo(22, ty + 5);
      ctx.lineTo(4, ty + 7);
      ctx.lineTo(18, ty + 11);
      ctx.closePath();
      ctx.fill();
    } else {
      // Clean factory badge dot
      ctx.fillRect(9, ty + 6, 7, 3);
    }
    ctx.restore();
  }

  drawSeat(ctx, seatStyle, bodyKit, wheelR) {
    const sy = -wheelR - 28;
    ctx.fillStyle = '#18181B';
    if (bodyKit === 'cafe') {
      ctx.fillRect(-26, sy, 23, 6);
    } else if (seatStyle === 'split_sport') {
      ctx.fillRect(-22, sy + 1, 19, 6);
      ctx.fillRect(-35, sy - 3, 14, 6);
    } else {
      ctx.fillRect(-34, sy, 31, 7);
    }
  }

  drawHandlebar(ctx, forkTopX, forkTopY, style) {
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 3;
    let gx = forkTopX - 4;
    let gy = forkTopY - 8;

    ctx.beginPath();
    ctx.moveTo(forkTopX, forkTopY);
    if (style === 'clip_on') {
      gx = forkTopX - 8;
      gy = forkTopY + 3;
    } else if (style === 'drag') {
      gx = forkTopX - 5;
      gy = forkTopY - 4;
    } else if (style === 'tracker') {
      gx = forkTopX - 6;
      gy = forkTopY - 14;
    }
    ctx.lineTo(gx, gy);
    ctx.stroke();

    // Rubber grip
    ctx.fillStyle = '#111827';
    ctx.fillRect(gx - 3, gy - 2, 6, 4);
    return { x: gx, y: gy };
  }

  drawHeadlightHousing(ctx, hx, hy, headlightMod, isLit) {
    ctx.save();
    if (headlightMod.visual === 'projector' || headlightMod.visual === 'square_cowl') {
      // Semi-fairing cowl
      ctx.fillStyle = '#1F2937';
      ctx.fillRect(hx - 4, hy - 6, 13, 12);
    } else {
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(hx - 2, hy - 5, 9, 10);
    }

    // Lens color
    ctx.fillStyle = isLit ? '#FEF9C3' : '#94A3B8';
    if (headlightMod.visual === 'led_x') {
      ctx.fillStyle = isLit ? '#E0F2FE' : '#64748B';
    }
    ctx.fillRect(hx + 6, hy - 4, 3, 8);

    // Scrambler mesh grill bars
    if (headlightMod.visual === 'grill') {
      ctx.fillStyle = '#111827';
      ctx.fillRect(hx + 7, hy - 2, 2, 1);
      ctx.fillRect(hx + 7, hy + 1, 2, 1);
    }
    ctx.restore();
  }

  drawRider(ctx, wheelR, gripPos, handleStyle, speedMs, pitchDeg) {
    const leanForward = handleStyle === 'clip_on' ? 8 : Math.min(7, speedMs * 0.16);
    const wheelieLeanBack = Math.min(8, pitchDeg * 0.15);
    const hipX = -16;
    const hipY = -wheelR - 30;
    const shoulderX = hipX + 6 + leanForward - wheelieLeanBack;
    const shoulderY = hipY - 22;

    // Legs & boots
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(hipX + 12, hipY + 12);
    ctx.lineTo(hipX + 8, hipY + 23);
    ctx.stroke();

    // Riding jacket torso
    ctx.strokeStyle = '#78350F';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(shoulderX, shoulderY);
    ctx.stroke();

    // Arm reaching handlebar grip
    ctx.strokeStyle = '#92400E';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(shoulderX, shoulderY + 2);
    ctx.lineTo(gripPos.x, gripPos.y);
    ctx.stroke();

    // Classic Helmet
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(shoulderX + 2, shoulderY - 9, 8.5, 0, Math.PI * 2);
    ctx.fill();
    // Visor
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(shoulderX + 4, shoulderY - 12, 7, 5);
  }

  drawNightHeadlightGlow(ctx, bikeScreenX, bikeScreenY, scale, specs, pitchDeg) {
    const hMod = specs.visual.headlight;
    const rad = (-pitchDeg * Math.PI) / 180;
    // Approximate headlight emitter in world space relative to rear wheel pivot
    const localX = 36 * scale;
    const localY = -55 * scale;
    const emitX = bikeScreenX + localX * Math.cos(rad) - localY * Math.sin(rad);
    const emitY = bikeScreenY + localX * Math.sin(rad) + localY * Math.cos(rad);

    const beamLen = hMod.beamLength * (scale * 0.65);
    const spread = hMod.beamSpread * (scale * 0.65);

    ctx.save();
    ctx.translate(emitX, emitY);
    ctx.rotate(rad + 0.08);

    const grad = ctx.createLinearGradient(0, 0, beamLen, 0);
    grad.addColorStop(0, hMod.beamColor);
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(beamLen, -spread * 0.55);
    ctx.lineTo(beamLen, spread * 0.85);
    ctx.lineTo(0, 4);
    ctx.closePath();
    ctx.fill();

    // Bright bulb flare
    ctx.fillStyle = 'rgba(255, 250, 210, 0.75)';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
