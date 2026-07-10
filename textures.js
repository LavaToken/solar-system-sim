// ── Procedural textures ────────────────────────────────────────────────────
// Every surface in the simulation is painted at runtime onto canvases with
// seeded 3D value noise, so the app ships with zero image assets.

import * as THREE from 'three';

const TAU = Math.PI * 2;

// Integer hash → [0,1)
function hash3(x, y, z, seed) {
  let h = seed + x * 374761393 + y * 668265263 + z * 2147483647;
  h = (h ^ (h >>> 13)) >>> 0;
  h = (h * 1274126177) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return h / 4294967296;
}
const smooth = (t) => t * t * (3 - 2 * t);

// 3D value noise (sampled on a cylinder for seamless horizontal wrap)
function vnoise3(x, y, z, seed) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = smooth(xf), v = smooth(yf), w = smooth(zf);
  let res = 0;
  for (let dz = 0; dz <= 1; dz++) {
    for (let dy = 0; dy <= 1; dy++) {
      for (let dx = 0; dx <= 1; dx++) {
        const val = hash3(xi + dx, yi + dy, zi + dz, seed);
        res += val *
          (dx ? u : 1 - u) *
          (dy ? v : 1 - v) *
          (dz ? w : 1 - w);
      }
    }
  }
  return res;
}

// Fractal noise over the surface of a sphere-mapped canvas.
// u ∈ [0,1) wraps horizontally; v ∈ [0,1] pole to pole.
function fbm(u, v, seed, octaves = 4, freq = 3, gain = 0.55) {
  const ang = u * TAU;
  const px = Math.cos(ang), pz = Math.sin(ang);
  let amp = 0.5, f = freq, sum = 0, norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += amp * vnoise3(px * f + 17.7, v * f * 2, pz * f + 9.3, seed + o * 101);
    norm += amp;
    amp *= gain;
    f *= 2.03;
  }
  return sum / norm;
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

const hex = (n) => ({ r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 });
const mix = (a, b, t) => ({
  r: a.r + (b.r - a.r) * t,
  g: a.g + (b.g - a.g) * t,
  b: a.b + (b.b - a.b) * t
});

// Sample a palette of [stop, color] pairs at t ∈ [0,1]
function palette(stops, t) {
  t = Math.min(1, Math.max(0, t));
  for (let i = 0; i < stops.length - 1; i++) {
    if (t <= stops[i + 1][0]) {
      const span = stops[i + 1][0] - stops[i][0] || 1;
      return mix(stops[i][1], stops[i + 1][1], (t - stops[i][0]) / span);
    }
  }
  return stops[stops.length - 1][1];
}

function paint(w, h, fn) {
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let y = 0; y < h; y++) {
    const v = y / (h - 1);
    for (let x = 0; x < w; x++) {
      const u = x / w;
      const { r, g, b } = fn(u, v);
      const i = (y * w + x) * 4;
      d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// ── Individual worlds ──────────────────────────────────────────────────────

function sunTexture() {
  const A = hex(0xfff3c4), B = hex(0xffc23d), C = hex(0xff8a1f), D = hex(0xe85d04);
  return paint(256, 128, (u, v) => {
    const n = fbm(u, v, 77, 5, 6, 0.6);
    const m = fbm(u, v, 991, 3, 14, 0.5);
    const t = Math.min(1, Math.max(0, n * 0.75 + m * 0.35));
    return palette([[0, A], [0.45, B], [0.75, C], [1, D]], t);
  });
}

function mercuryTexture() {
  const dark = hex(0x5d554e), mid = hex(0x8c8279), light = hex(0xb3aaa0);
  return paint(256, 128, (u, v) => {
    const n = fbm(u, v, 11, 5, 5);
    const craters = fbm(u, v, 313, 3, 18);
    let t = n * 0.8 + craters * 0.4 - 0.1;
    return palette([[0, dark], [0.5, mid], [1, light]], t);
  });
}

function venusTexture() {
  const a = hex(0xd9b077), b = hex(0xefd9a7), c = hex(0xf7ecd0);
  return paint(256, 128, (u, v) => {
    // wind-stretched clouds: squash noise horizontally
    const n = fbm(u * 0.3, v, 42, 5, 6);
    const swirl = fbm(u * 0.5 + n * 0.25, v + n * 0.15, 87, 4, 9);
    return palette([[0, a], [0.55, b], [1, c]], swirl * 1.15);
  });
}

function earthTexture() {
  const oceanDeep = hex(0x0b2d5e), ocean = hex(0x155799), shore = hex(0x3a7bbf);
  const land1 = hex(0x3e7a3a), land2 = hex(0x8a9a4a), mtn = hex(0x9a8a6a);
  const iceC = hex(0xf2f6f8), cloudC = hex(0xffffff);
  return paint(512, 256, (u, v) => {
    const cont = fbm(u, v, 500, 6, 2.6, 0.52);
    const detail = fbm(u, v, 733, 4, 9);
    let col;
    if (cont < 0.5) {
      const depth = (0.5 - cont) * 2.4;
      col = palette([[0, shore], [0.4, ocean], [1, oceanDeep]], depth);
    } else {
      const eln = (cont - 0.5) * 3 + detail * 0.35;
      col = palette([[0, land1], [0.45, land2], [1, mtn]], eln);
    }
    // polar ice
    const polar = Math.abs(v - 0.5) * 2;
    if (polar > 0.78) col = mix(col, iceC, smooth(Math.min(1, (polar - 0.78) / 0.14)));
    // clouds
    const cl = fbm(u * 0.8 + 3.1, v, 909, 5, 5);
    if (cl > 0.56) col = mix(col, cloudC, Math.min(0.85, (cl - 0.56) * 4));
    return col;
  });
}

function marsTexture() {
  const dark = hex(0x7a3b26), mid = hex(0xb35a35), light = hex(0xd98b5f);
  const ice = hex(0xf3e9dd);
  return paint(256, 128, (u, v) => {
    const n = fbm(u, v, 61, 5, 4);
    const dust = fbm(u, v, 217, 4, 11);
    let col = palette([[0, dark], [0.5, mid], [1, light]], n * 0.85 + dust * 0.3);
    const polar = Math.abs(v - 0.5) * 2;
    if (polar > 0.86) col = mix(col, ice, smooth(Math.min(1, (polar - 0.86) / 0.1)));
    return col;
  });
}

function jupiterTexture() {
  const stops = [
    [0.00, hex(0xc7b299)], [0.10, hex(0xa8865f)], [0.18, hex(0xe3d3b8)],
    [0.28, hex(0x9c6b4a)], [0.36, hex(0xe8dcc2)], [0.46, hex(0xc09468)],
    [0.55, hex(0xefe3cb)], [0.64, hex(0xa87850)], [0.74, hex(0xd9c4a5)],
    [0.85, hex(0xb08a62)], [1.00, hex(0xc7b299)]
  ];
  const spot = hex(0xc4553b);
  return paint(512, 256, (u, v) => {
    const turb = fbm(u, v, 300, 5, 7) - 0.5;
    const vv = v + turb * 0.055;
    let col = palette(stops, vv);
    const shade = fbm(u * 0.4, v * 3, 811, 3, 8) - 0.5;
    col = mix(col, hex(0x000000), Math.max(0, -shade * 0.25));
    // Great Red Spot
    const du = Math.min(Math.abs(u - 0.68), 1 - Math.abs(u - 0.68)) / 0.085;
    const dv = (v - 0.655) / 0.05;
    const d = du * du + dv * dv;
    if (d < 1) col = mix(col, spot, smooth(1 - d) * 0.9);
    return col;
  });
}

function saturnTexture() {
  const stops = [
    [0.00, hex(0xc2a87e)], [0.15, hex(0xd8c194)], [0.3, hex(0xcbb083)],
    [0.45, hex(0xe8d6ab)], [0.6, hex(0xd3ba8c)], [0.78, hex(0xe0cba0)],
    [1.00, hex(0xbfa478)]
  ];
  return paint(512, 256, (u, v) => {
    const turb = fbm(u, v, 400, 4, 6) - 0.5;
    let col = palette(stops, v + turb * 0.03);
    const shade = fbm(u * 0.3, v * 4, 55, 3, 7) - 0.5;
    return mix(col, hex(0xfff6e0), Math.max(0, shade * 0.2));
  });
}

function uranusTexture() {
  const a = hex(0x7fc2c9), b = hex(0xa8dde2), c = hex(0xc4ecef);
  return paint(256, 128, (u, v) => {
    const n = fbm(u * 0.4, v, 130, 4, 4);
    return palette([[0, a], [0.6, b], [1, c]], v * 0.5 + n * 0.5);
  });
}

function neptuneTexture() {
  const deep = hex(0x2b4bb3), mid = hex(0x3f66d4), light = hex(0x7fa3ec);
  const storm = hex(0x1d3585);
  return paint(256, 128, (u, v) => {
    const n = fbm(u * 0.5, v, 240, 5, 5);
    let col = palette([[0, deep], [0.55, mid], [1, light]], v * 0.4 + n * 0.6);
    const du = Math.min(Math.abs(u - 0.3), 1 - Math.abs(u - 0.3)) / 0.09;
    const dv = (v - 0.38) / 0.05;
    const d = du * du + dv * dv;
    if (d < 1) col = mix(col, storm, smooth(1 - d) * 0.7);
    return col;
  });
}

function moonTexture() {
  const dark = hex(0x6e6a64), mid = hex(0x94908a), light = hex(0xb5b1ab);
  return paint(128, 64, (u, v) => {
    const n = fbm(u, v, 999, 5, 5);
    const maria = fbm(u, v, 444, 3, 3);
    let t = n * 0.7 + 0.15;
    if (maria < 0.45) t -= 0.3;
    return palette([[0, dark], [0.5, mid], [1, light]], t);
  });
}

export function bodyTexture(name) {
  switch (name) {
    case 'Sun': return sunTexture();
    case 'Mercury': return mercuryTexture();
    case 'Venus': return venusTexture();
    case 'Earth': return earthTexture();
    case 'Mars': return marsTexture();
    case 'Jupiter': return jupiterTexture();
    case 'Saturn': return saturnTexture();
    case 'Uranus': return uranusTexture();
    case 'Neptune': return neptuneTexture();
    case 'Moon': return moonTexture();
  }
}

// ── Saturn's rings: radial bands with a Cassini-division gap ───────────────
export function ringTexture() {
  const w = 1024, h = 8;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;
  for (let x = 0; x < w; x++) {
    const t = x / (w - 1);
    const bands =
      0.55 + 0.45 * Math.sin(t * 90) * Math.sin(t * 33 + 1.7) * Math.sin(t * 210 + 0.4);
    let alpha = Math.max(0, Math.min(1, bands)) * 0.9;
    // inner fade, outer fade, Cassini division
    alpha *= smooth(Math.min(1, t / 0.08));
    alpha *= smooth(Math.min(1, (1 - t) / 0.06));
    const cassini = Math.abs(t - 0.62) / 0.035;
    if (cassini < 1) alpha *= 0.15 + 0.85 * smooth(cassini);
    const warm = 200 + Math.sin(t * 40) * 12;
    for (let y = 0; y < h; y++) {
      const i = (y * w + x) * 4;
      d[i] = warm + 20; d[i + 1] = warm; d[i + 2] = warm - 35;
      d[i + 3] = alpha * 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// Soft radial glow sprite (sun corona, nebulae)
export function glowTexture(inner, outer, size = 256) {
  const canvas = makeCanvas(size, size);
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.25, outer);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}
