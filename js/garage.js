/**
 * js/garage.js
 * All 8 motorcycle modification categories, part specs, visual styles,
 * and stat calculation logic combining base bike specs with equipped upgrades.
 */

export const MOD_CATEGORIES = [
  { id: 'engine', label: 'Engine' },
  { id: 'silencer', label: 'Silencer' },
  { id: 'tyres', label: 'Tyres & Rims' },
  { id: 'bodyKit', label: 'Body Kit' },
  { id: 'paintAndStickers', label: 'Paint & Stickers' },
  { id: 'headlight', label: 'Headlight' },
  { id: 'suspension', label: 'Suspension' },
  { id: 'handle', label: 'Handle' },
];

export const MOD_CATALOG = {
  engine: [
    {
      id: 'stock_engine',
      name: 'Factory Stock Block',
      desc: 'Standard factory tune with reliable idle and clean power delivery.',
      price: 0,
      torqueMult: 1.0,
      topSpeedBonus: 0,
      rpmBonus: 0,
      vibrationScale: 1.0,
      visual: 'stock',
    },
    {
      id: 'stage1_port',
      name: 'Stage 1 Port & Polish',
      desc: 'Free-flowing intake & polished cylinder head for sharper mid-range.',
      price: 2200,
      torqueMult: 1.12,
      topSpeedBonus: 8,
      rpmBonus: 450,
      vibrationScale: 1.12,
      visual: 'ported',
    },
    {
      id: 'big_bore',
      name: 'Big Bore 500cc Kit',
      desc: 'Oversized finned barrel & external oil cooler for heavy wheelie punch.',
      price: 4800,
      torqueMult: 1.26,
      topSpeedBonus: 16,
      rpmBonus: 700,
      vibrationScale: 1.28,
      visual: 'big_bore',
    },
    {
      id: 'race_forged',
      name: 'Forged Race Spec',
      desc: 'High-compression forged piston, gold valve cover, and high redline.',
      price: 8500,
      torqueMult: 1.4,
      topSpeedBonus: 26,
      rpmBonus: 1150,
      vibrationScale: 1.38,
      visual: 'race_forged',
    },
  ],

  silencer: [
    {
      id: 'stock_pipe',
      name: 'Stock Factory Muffler',
      desc: 'Quiet factory-baffled pipe with clean emissions.',
      price: 0,
      torqueMult: 1.0,
      topSpeedBonus: 0,
      flameChance: 0.1,
      flameColor: '#FF8A00',
      audioBoost: 0,
      visual: 'stock',
    },
    {
      id: 'indore_dholki',
      name: 'Indore Dholki Thumper',
      desc: 'Classic Indian bottle pipe—deep bass thump and warm orange backfires.',
      price: 1600,
      torqueMult: 1.05,
      topSpeedBonus: 4,
      flameChance: 0.55,
      flameColor: '#FF7A00',
      audioBoost: 0.2,
      visual: 'dholki',
    },
    {
      id: 'chrome_megaphone',
      name: 'Chrome Megaphone',
      desc: 'Upswept vintage cone exhaust with crisp metallic bark.',
      price: 2400,
      torqueMult: 1.08,
      topSpeedBonus: 7,
      flameChance: 0.72,
      flameColor: '#FFA800',
      audioBoost: 0.35,
      visual: 'megaphone',
    },
    {
      id: 'carbon_shorty',
      name: 'Carbon Shorty Can',
      desc: 'Lightweight stubby race canister that spits sharp blue-orange flames.',
      price: 3800,
      torqueMult: 1.12,
      topSpeedBonus: 10,
      flameChance: 0.9,
      flameColor: '#38BDF8',
      audioBoost: 0.48,
      visual: 'carbon_shorty',
    },
    {
      id: 'twin_titanium',
      name: 'Twin Titanium Exhaust',
      desc: 'Dual heat-blued titanium barrels for maximum flow and twin flames.',
      price: 5200,
      torqueMult: 1.15,
      topSpeedBonus: 13,
      flameChance: 1.0,
      flameColor: '#60A5FA',
      audioBoost: 0.6,
      visual: 'twin_titanium',
    },
  ],

  tyres: [
    {
      id: 'classic_spoke',
      name: 'Classic Chrome Spokes',
      desc: 'Vintage 36-spoke wire wheels with narrow street tread.',
      price: 0,
      gripBonus: 0,
      brakingBonus: 0,
      rimStyle: 'spoke',
      rimColor: '#D1D5DB',
      tireWidth: 0,
      whitewall: false,
    },
    {
      id: 'alloy_five',
      name: '5-Spoke Black Alloys',
      desc: 'Stiff matte-black cast alloys with better cornering & brake bite.',
      price: 2100,
      gripBonus: 0.08,
      brakingBonus: 0.12,
      rimStyle: 'alloy_5',
      rimColor: '#374151',
      tireWidth: 1,
      whitewall: false,
    },
    {
      id: 'forged_gold',
      name: 'Golden Racing Forged',
      desc: 'Lightweight gold-anodized forged rims with high-grip street slicks.',
      price: 4200,
      gripBonus: 0.16,
      brakingBonus: 0.22,
      rimStyle: 'alloy_y',
      rimColor: '#F59E0B',
      tireWidth: 2,
      whitewall: false,
    },
    {
      id: 'vintage_whitewall',
      name: 'Fat Whitewall Cruisers',
      desc: 'Wide-profile classic whitewall rubber on polished deep-dish rims.',
      price: 3100,
      gripBonus: 0.12,
      brakingBonus: 0.15,
      rimStyle: 'spoke',
      rimColor: '#F3F4F6',
      tireWidth: 2,
      whitewall: true,
    },
  ],

  bodyKit: [
    {
      id: 'stock_body',
      name: 'Factory Original Body',
      desc: 'Authentic stock mudguards, side boxes, and classic silhouette.',
      price: 0,
      massDeltaKg: 0,
      topSpeedBonus: 0,
      visual: 'stock',
    },
    {
      id: 'cafe_racer',
      name: 'Cafe Racer Cowl',
      desc: 'Stripped shorty fenders and sculpted solo tail hump for aero speed.',
      price: 3400,
      massDeltaKg: -9,
      topSpeedBonus: 7,
      visual: 'cafe',
    },
    {
      id: 'street_scrambler',
      name: 'Desi Scrambler Kit',
      desc: 'High front beak, aluminum bash plate, and fork gaiters for rough roads.',
      price: 3900,
      massDeltaKg: -4,
      topSpeedBonus: 3,
      visual: 'scrambler',
    },
    {
      id: 'aero_track',
      name: 'Aero Belly & Fairing',
      desc: 'Sleek lower belly pan and speed cowl reducing high-speed drag.',
      price: 5000,
      massDeltaKg: -6,
      topSpeedBonus: 11,
      visual: 'aero',
    },
  ],

  paint: [
    { id: 'madras_black', name: 'Madras Jet Black', hex: '#181B22', accent: '#D4AF37', price: 0 },
    { id: 'madras_red', name: 'Cherry Crimson', hex: '#B91C1C', accent: '#FDE68A', price: 900 },
    { id: 'british_green', name: 'Royal Bottle Green', hex: '#14532D', accent: '#EAB308', price: 1100 },
    { id: 'pearl_white', name: 'Ivory Pearl White', hex: '#E5E7EB', accent: '#DC2626', price: 1100 },
    { id: 'racing_orange', name: 'Tangerine Orange', hex: '#EA580C', accent: '#111827', price: 1400 },
    { id: 'midnight_blue', name: 'Midnight Indigo', hex: '#1E3A8A', accent: '#38BDF8', price: 1400 },
    { id: 'army_olive', name: 'Signals Matte Olive', hex: '#4D5D3B', accent: '#F59E0B', price: 1600 },
    { id: 'jet_black', name: 'Graphite Charcoal', hex: '#27272A', accent: '#E11D48', price: 800 },
  ],

  stickers: [
    { id: 'factory_clean', name: 'Clean Factory Badge', price: 0, pattern: 'clean' },
    { id: 'gold_pinstripe', name: 'Hand-Painted Madras Pinstripes', price: 750, pattern: 'pinstripe' },
    { id: 'racing_stripe', name: 'Twin Track Stripes', price: 1100, pattern: 'stripe' },
    { id: 'checker_cafe', name: 'Cafe Checkerboard', price: 1350, pattern: 'checker' },
    { id: 'flame_decal', name: 'Retro Highway Flames', price: 1700, pattern: 'flames' },
  ],

  headlight: [
    {
      id: 'round_halogen',
      name: 'Classic Round Halogen',
      desc: 'Warm 35W tungsten amber glow with iconic chrome bezel.',
      price: 0,
      beamColor: 'rgba(255, 224, 140, 0.42)',
      beamLength: 260,
      beamSpread: 78,
      visual: 'round',
    },
    {
      id: 'commuter_cowl',
      name: 'Retro Square Cowl',
      desc: 'Classic boxy Indian street cowl with crisp halogen reflector.',
      price: 800,
      beamColor: 'rgba(255, 232, 168, 0.44)',
      beamLength: 275,
      beamSpread: 82,
      visual: 'square_cowl',
    },
    {
      id: 'grill_guard',
      name: 'Scrambler Grill Lamp',
      desc: 'Mesh-guarded round lamp with wide yellow fog-cutting beam.',
      price: 1500,
      beamColor: 'rgba(253, 200, 75, 0.48)',
      beamLength: 310,
      beamSpread: 96,
      visual: 'grill',
    },
    {
      id: 'twin_projector',
      name: 'Wolf-Eye Twin Projector',
      desc: 'Focused dual-beam projector piercing dark highways.',
      price: 2600,
      beamColor: 'rgba(225, 240, 255, 0.52)',
      beamLength: 380,
      beamSpread: 85,
      visual: 'projector',
    },
    {
      id: 'led_xbar',
      name: 'Modern LED X-Bar',
      desc: 'Bright crisp white-blue LED matrix with maximum night throw.',
      price: 3600,
      beamColor: 'rgba(190, 232, 255, 0.58)',
      beamLength: 440,
      beamSpread: 110,
      visual: 'led_x',
    },
  ],

  suspension: [
    {
      id: 'stock_suspension',
      name: 'Stock Springs',
      desc: 'Standard factory damping tuned for everyday city tarmac.',
      price: 0,
      stiffness: 1.0,
      damping: 1.0,
      rideHeightOffset: 0,
      springColor: '#9CA3AF',
      piggyback: false,
    },
    {
      id: 'gas_shocks',
      name: 'Nitrox Gas Shocks',
      desc: 'Red & gold piggyback reservoirs soaking up speed breakers cleanly.',
      price: 2500,
      stiffness: 1.25,
      damping: 1.35,
      rideHeightOffset: 1,
      springColor: '#EF4444',
      piggyback: true,
    },
    {
      id: 'lowered_stance',
      name: 'Lowered Street Stance',
      desc: 'Stiff shortened springs dropping ride height for aggressive looks.',
      price: 2900,
      stiffness: 1.45,
      damping: 1.25,
      rideHeightOffset: -4,
      springColor: '#F59E0B',
      piggyback: false,
    },
    {
      id: 'rally_long',
      name: 'Long-Travel Rally Forks',
      desc: 'Raised USD gold forks built for rough village roads and wheelie landings.',
      price: 4100,
      stiffness: 1.15,
      damping: 1.45,
      rideHeightOffset: 5,
      springColor: '#FBBF24',
      piggyback: true,
    },
  ],

  handle: [
    {
      id: 'upright',
      name: 'Classic Upright Bar',
      desc: 'Relaxed everyday Indian cruiser posture with balanced leverage.',
      price: 0,
      wheelieBonus: 0,
      visual: 'upright',
    },
    {
      id: 'drag_bar',
      name: 'Flat Street Drag Bar',
      desc: 'Wide flat bar giving sporty streetfighter control.',
      price: 1200,
      wheelieBonus: 0.08,
      visual: 'drag',
    },
    {
      id: 'clip_on',
      name: 'Low Cafe Clip-Ons',
      desc: 'Tucked-in racer stance reducing wind resistance at top speed.',
      price: 1800,
      wheelieBonus: -0.04,
      topSpeedBonus: 3,
      visual: 'clip_on',
    },
    {
      id: 'tracker_ape',
      name: 'High Scrambler Tracker',
      desc: 'Tall braced handlebar making wheelie balance effortless.',
      price: 2100,
      wheelieBonus: 0.18,
      visual: 'tracker',
    },
  ],
};

export function findModPart(category, modId) {
  const list = MOD_CATALOG[category] || [];
  return list.find((p) => p.id === modId) || list[0];
}

/**
 * Computes effective simulation specs & visual style object from base bike + loadout.
 */
export function computeModifiedSpecs(bike, loadout) {
  const eng = findModPart('engine', loadout.engine);
  const sil = findModPart('silencer', loadout.silencer);
  const tyr = findModPart('tyres', loadout.tyres);
  const bdy = findModPart('bodyKit', loadout.bodyKit);
  const pnt = findModPart('paint', loadout.paint);
  const stk = findModPart('stickers', loadout.stickers);
  const hdl = findModPart('headlight', loadout.headlight);
  const sus = findModPart('suspension', loadout.suspension);
  const han = findModPart('handle', loadout.handle);

  const s = bike.specs;
  const torque = s.baseTorque * eng.torqueMult * sil.torqueMult;
  const topSpeedKmh = s.baseTopSpeedKmh + eng.topSpeedBonus + sil.topSpeedBonus + bdy.topSpeedBonus + (han.topSpeedBonus || 0);
  const maxRpm = s.maxRpm + eng.rpmBonus;
  const redlineRpm = s.redlineRpm + Math.round(eng.rpmBonus * 0.85);
  const massKg = Math.max(85, s.baseMassKg + bdy.massDeltaKg);
  const brakingPower = s.brakingForce + tyr.brakingBonus;
  const wheelieFactor = s.wheelieTorqueFactor * (1 + (han.wheelieBonus || 0)) * (eng.torqueMult * 0.95);

  return {
    gears: s.gears,
    cc: s.cc,
    torque,
    powerHp: +(s.basePowerHp * eng.torqueMult * sil.torqueMult).toFixed(1),
    topSpeedKmh,
    maxRpm,
    redlineRpm,
    idleRpm: s.idleRpm,
    massKg,
    brakingPower,
    gripBonus: tyr.gripBonus,
    wheelieFactor,
    vibrationScale: eng.vibrationScale,
    flameChance: sil.flameChance,
    flameColor: sil.flameColor,
    audioProfile: s.audioProfile,
    audioBoost: sil.audioBoost,
    cashBonus: s.cashBonusMultiplier || 1.0,
    wheelRadiusPx: bike.geometry.wheelRadius,

    // Suspension physics
    suspStiffness: sus.stiffness,
    suspDamping: sus.damping,

    // Visual parts resolved for renderer
    visual: {
      engine: eng.visual,
      silencer: sil.visual,
      tyres: tyr,
      bodyKit: bdy.visual,
      paint: pnt,
      stickers: stk.pattern,
      headlight: hdl,
      suspension: sus,
      handle: han.visual,
    },
  };
}
