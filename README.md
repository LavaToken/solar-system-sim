# Helios — Solar System Simulator

A real-time 3D simulation of the solar system built with Three.js. No build
step, no external assets — every planet surface is procedurally painted at
runtime, and orbital motion is propagated from real J2000 Keplerian elements
(so planetary positions match the actual sky for the simulated date).

## Run

Any static file server works (ES modules can't load over `file://`):

```sh
python3 -m http.server 8517
# then open http://localhost:8517
```

## Features

- **Realistic motion** — Kepler's equation solved per frame from NASA J2000
  orbital elements: eccentric orbits, correct inclinations, correct speeds
  (planets visibly accelerate near perihelion). Distances and radii are
  compressed on power curves for watchability.
- **Adjustable time** — logarithmic slider from real-time to 5 years/sec,
  presets (1×, 1h/s, 1d/s, 1w/s, 1mo/s, 1y/s), pause, and a NOW button that
  jumps back to the present. The simulated UTC date is always displayed.
- **The worlds** — all 8 planets with procedural surfaces (Jupiter's Great Red
  Spot, Saturn's rings with the Cassini division, Earth's continents/clouds and
  its orbiting Moon), axial tilts, and day-length-accurate rotation.
- **The scenery** — 11,000-star twinkling sky with a Milky Way band and nebula
  washes, a 3,000-body asteroid belt integrated in a vertex shader, atmospheric
  rim glow, and UnrealBloom post-processing on the Sun.
- **HUD** — glassmorphic panels: date/clock, planet navigation chips, a detail
  panel with live distance-from-Sun and orbital velocity (vis-viva), and
  toggles for orbits / labels / belt.

## Controls

| Input | Action |
| --- | --- |
| Drag / scroll | Orbit / zoom the camera |
| Click a planet or label | Fly to and follow it |
| `Space` | Pause / resume |
| `+` / `−` | Double / halve time flow |
| `O` / `L` | Toggle orbits / labels |
| `Esc` | Release camera focus |
