// ── Planetary data ─────────────────────────────────────────────────────────
// Orbital elements: J2000 epoch (NASA approximate elements).
// a: semi-major axis (AU) · e: eccentricity · i: inclination (deg)
// L0: mean longitude at epoch (deg) · varpi: longitude of perihelion (deg)
// Omega: longitude of ascending node (deg) · period: sidereal period (days)
// rotationHours: sidereal day (negative = retrograde) · tilt: axial tilt (deg)
// radiusE: equatorial radius in Earth radii (for visual scaling)

export const J2000_MS = Date.UTC(2000, 0, 1, 12, 0, 0);

export const PLANETS = [
  {
    name: 'Mercury', a: 0.38710, e: 0.20563, i: 7.005, L0: 252.251,
    varpi: 77.457, Omega: 48.331, period: 87.969,
    rotationHours: 1407.6, tilt: 0.03, radiusE: 0.383,
    color: 0x9c8e82, orbitColor: 0x8a8078,
    facts: {
      type: 'Terrestrial planet', diameter: '4,879 km', day: '58.6 Earth days',
      year: '88 days', moons: '0', temp: '−173 to 427 °C',
      blurb: 'The smallest planet, scarred by craters and scorched by the Sun it races around faster than any other.'
    }
  },
  {
    name: 'Venus', a: 0.72333, e: 0.00677, i: 3.395, L0: 181.980,
    varpi: 131.564, Omega: 76.680, period: 224.701,
    rotationHours: -5832.5, tilt: 177.4, radiusE: 0.949,
    color: 0xe6c78e, orbitColor: 0xcbb083,
    facts: {
      type: 'Terrestrial planet', diameter: '12,104 km', day: '243 Earth days',
      year: '225 days', moons: '0', temp: '≈ 464 °C',
      blurb: 'Wrapped in crushing clouds of CO₂ and sulfuric acid, Venus spins backwards — its day outlasts its year.'
    }
  },
  {
    name: 'Earth', a: 1.00000, e: 0.01671, i: 0.000, L0: 100.464,
    varpi: 102.937, Omega: 0.0, period: 365.256,
    rotationHours: 23.934, tilt: 23.44, radiusE: 1.0,
    color: 0x5d8fdb, orbitColor: 0x5d8fdb,
    facts: {
      type: 'Terrestrial planet', diameter: '12,742 km', day: '23.9 hours',
      year: '365.25 days', moons: '1', temp: '−88 to 58 °C',
      blurb: 'The only known world to harbour life — a pale blue dot of oceans, continents and weather.'
    }
  },
  {
    name: 'Mars', a: 1.52371, e: 0.09339, i: 1.850, L0: 355.447,
    varpi: 336.041, Omega: 49.558, period: 686.980,
    rotationHours: 24.623, tilt: 25.19, radiusE: 0.532,
    color: 0xc96b4a, orbitColor: 0xc96b4a,
    facts: {
      type: 'Terrestrial planet', diameter: '6,779 km', day: '24.6 hours',
      year: '687 days', moons: '2', temp: '−153 to 20 °C',
      blurb: 'The rust-red desert world, home to the solar system’s tallest volcano and deepest canyon.'
    }
  },
  {
    name: 'Jupiter', a: 5.20289, e: 0.04839, i: 1.304, L0: 34.397,
    varpi: 14.728, Omega: 100.474, period: 4332.59,
    rotationHours: 9.925, tilt: 3.13, radiusE: 11.21,
    color: 0xc9a878, orbitColor: 0xc2a071,
    facts: {
      type: 'Gas giant', diameter: '139,820 km', day: '9.9 hours',
      year: '11.9 years', moons: '95', temp: '≈ −108 °C',
      blurb: 'A giant of swirling storm bands — the Great Red Spot alone could swallow the Earth whole.'
    }
  },
  {
    name: 'Saturn', a: 9.53668, e: 0.05386, i: 2.486, L0: 49.954,
    varpi: 92.599, Omega: 113.662, period: 10759.22,
    rotationHours: 10.656, tilt: 26.73, radiusE: 9.45,
    color: 0xe0cba0, orbitColor: 0xd6c29a,
    hasRings: true,
    facts: {
      type: 'Gas giant', diameter: '116,460 km', day: '10.7 hours',
      year: '29.4 years', moons: '146', temp: '≈ −139 °C',
      blurb: 'Crowned by rings of ice and rock a quarter-million kilometres wide, yet thinner than a city block.'
    }
  },
  {
    name: 'Uranus', a: 19.18916, e: 0.04726, i: 0.773, L0: 313.238,
    varpi: 170.954, Omega: 74.017, period: 30688.5,
    rotationHours: -17.24, tilt: 97.77, radiusE: 4.01,
    color: 0x9ad2d8, orbitColor: 0x8fc4ca,
    facts: {
      type: 'Ice giant', diameter: '50,724 km', day: '17.2 hours',
      year: '84 years', moons: '28', temp: '≈ −197 °C',
      blurb: 'Knocked onto its side long ago, Uranus rolls around the Sun with its poles facing the light.'
    }
  },
  {
    name: 'Neptune', a: 30.06992, e: 0.00859, i: 1.770, L0: 304.880,
    varpi: 44.965, Omega: 131.784, period: 60182,
    rotationHours: 16.11, tilt: 28.32, radiusE: 3.88,
    color: 0x4a72d8, orbitColor: 0x4a72d8,
    facts: {
      type: 'Ice giant', diameter: '49,244 km', day: '16.1 hours',
      year: '164.8 years', moons: '16', temp: '≈ −201 °C',
      blurb: 'The windiest world known — supersonic gales tear through its deep-blue methane skies.'
    }
  }
];

export const SUN = {
  name: 'Sun',
  facts: {
    type: 'G-type main-sequence star', diameter: '1,392,700 km', day: '≈ 25 Earth days',
    year: '≈ 230 Myr (galactic orbit)', moons: '8 planets', temp: '5,505 °C (surface)',
    blurb: 'A middle-aged star holding 99.86 % of the solar system’s mass, fusing 600 million tonnes of hydrogen every second.'
  }
};

export const MOON = {
  name: 'Moon', period: 27.322, distScene: 1.9, radius: 0.24,
  inclination: 5.145, rotationHours: 655.7,
  facts: {
    type: 'Natural satellite', diameter: '3,474 km', day: '27.3 Earth days',
    year: '27.3 days (around Earth)', moons: '—', temp: '−173 to 127 °C',
    blurb: 'Earth’s constant companion, tidally locked so we only ever see one face.'
  }
};

// ── Visual scaling ─────────────────────────────────────────────────────────
// True scale is unwatchable (Neptune would sit 6,000 sun-radii out), so radii
// and distances are compressed on power curves that preserve ordering and a
// sense of proportion.
export const SUN_RADIUS = 4.6;
export const DIST_K = 17.0;
export const DIST_P = 0.60;

export function scaleDistance(rAU) {
  return DIST_K * Math.pow(rAU, DIST_P);
}
export function planetRadius(radiusE) {
  return 0.62 * Math.pow(radiusE, 0.5) + 0.24;
}
