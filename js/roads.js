/**
 * js/roads.js
 * Road definitions, surface grip, road bumps/speed humps, and parallax Indian scenery configs.
 * Add new Indian roads here to automatically register them in the route selector and renderer.
 */

export const ROADS_CATALOG = [
  {
    id: 'highway',
    name: 'Indian Highway',
    subtitle: 'NH-44 Golden Quadrilateral',
    description: 'Wide 4-lane asphalt built for top-speed gear pulls, long wheelies, and glowing highway dhabas.',
    grip: 1.0,
    bumpiness: 0.15,
    speedHumpIntervalM: 0, // No speed breakers on express highway
    cashMultiplier: 1.0,
    palette: {
      asphaltTop: '#2D313A',
      asphaltMain: '#23262E',
      shoulder: '#6B5B45',
      laneLine: '#FBBF24',
      edgeLine: '#E5E7EB',
      farHills: '#2A3B47',
      midGround: '#24342D',
      groundFloor: '#3E3629',
    },
    props: ['gantry_sign', 'dhaba_stall', 'milestone_yellow', 'highway_lamp'],
  },
  {
    id: 'city',
    name: 'Indian City Road',
    subtitle: 'Old Bazaar & Heritage Avenue',
    description: 'Vibrant town avenue with chai tapris, painted speed breakers, streetlamps, and evening neon signs.',
    grip: 0.94,
    bumpiness: 0.35,
    speedHumpIntervalM: 190,
    cashMultiplier: 1.15,
    palette: {
      asphaltTop: '#33363F',
      asphaltMain: '#272932',
      shoulder: '#5A5550',
      laneLine: '#F3F4F6',
      edgeLine: '#F59E0B',
      farHills: '#282E3D',
      midGround: '#322926',
      groundFloor: '#423C38',
    },
    props: ['shophouse', 'chai_tapri', 'city_lamp', 'banyan_city'],
  },
  {
    id: 'village',
    name: 'Indian Village Road',
    subtitle: 'Gramin Kutcha-Pucca Link',
    description: 'Scenic single-lane rural road past paddy fields, palm trees, brick huts, and bumpy tarmac patches.',
    grip: 0.86,
    bumpiness: 0.85,
    speedHumpIntervalM: 145,
    cashMultiplier: 1.3,
    palette: {
      asphaltTop: '#3B3936',
      asphaltMain: '#2F2D2A',
      shoulder: '#8C6A43',
      laneLine: '#D6D3CD',
      edgeLine: '#A88255',
      farHills: '#2B4236',
      midGround: '#2D4F2E',
      groundFloor: '#5E4B2F',
    },
    props: ['village_hut', 'palm_tree', 'haystack', 'neem_tree'],
  },
];

export function getRoadById(roadId) {
  return ROADS_CATALOG.find((r) => r.id === roadId) || ROADS_CATALOG[0];
}

/**
 * Computes road elevation offset (in pixels, positive = bump upward) and
 * whether the bike is currently crossing a speed breaker at world distance `meters`.
 */
export function getRoadSurfaceAt(road, meters) {
  let bumpPx = 0;
  let onSpeedHump = false;

  // Natural subtle asphalt undulation
  if (road.bumpiness > 0) {
    bumpPx += Math.sin(meters * 0.42) * 1.6 * road.bumpiness;
    bumpPx += Math.sin(meters * 1.35) * 0.9 * road.bumpiness;
  }

  // Periodic speed breakers on city & village roads
  if (road.speedHumpIntervalM > 0 && meters > 35) {
    const mod = meters % road.speedHumpIntervalM;
    if (mod >= 0 && mod <= 2.2) {
      const phase = (mod / 2.2) * Math.PI;
      bumpPx += Math.sin(phase) * 7.5;
      onSpeedHump = true;
    }
  }

  return { bumpPx, onSpeedHump };
}
