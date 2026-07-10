import * as THREE from 'three';
import { OrbitControls } from './lib/OrbitControls.js';
import { EffectComposer } from './lib/postprocessing/EffectComposer.js';
import { RenderPass } from './lib/postprocessing/RenderPass.js';
import { UnrealBloomPass } from './lib/postprocessing/UnrealBloomPass.js';
import { OutputPass } from './lib/postprocessing/OutputPass.js';
import {
  PLANETS, SUN, MOON, J2000_MS, SUN_RADIUS, scaleDistance, planetRadius
} from './data.js';
import { bodyTexture, ringTexture, glowTexture } from './textures.js';

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

// ── Renderer / scene / camera ──────────────────────────────────────────────
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.getElementById('canvas-root').appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(
  50, window.innerWidth / window.innerHeight, 0.1, 20000
);
camera.position.set(0, 52, 96);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 2.2;
controls.maxDistance = 900;

// Bloom
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight), 0.75, 0.55, 0.72
);
composer.addPass(bloom);
composer.addPass(new OutputPass());

scene.add(new THREE.AmbientLight(0x334, 0.5));
const sunLight = new THREE.PointLight(0xfff2d8, 2.6, 0, 0);
scene.add(sunLight);
// faint fill from the camera so night sides stay readable up close
const fillLight = new THREE.PointLight(0x99aacc, 0.35, 0, 0);
camera.add(fillLight);
scene.add(camera);

// ── Starfield ──────────────────────────────────────────────────────────────
function buildStars() {
  const starVert = /* glsl */`
    attribute float aSize;
    attribute float aPhase;
    attribute vec3 aColor;
    uniform float uTime;
    varying vec3 vColor;
    varying float vTwinkle;
    void main() {
      vColor = aColor;
      vTwinkle = 0.75 + 0.25 * sin(uTime * 2.2 + aPhase);
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      gl_PointSize = aSize;
      gl_Position = projectionMatrix * mv;
    }`;
  const starFrag = /* glsl */`
    varying vec3 vColor;
    varying float vTwinkle;
    void main() {
      float d = length(gl_PointCoord - 0.5) * 2.0;
      float a = smoothstep(1.0, 0.15, d);
      gl_FragColor = vec4(vColor * vTwinkle, a * vTwinkle);
    }`;

  const tints = [
    [0.70, 0.78, 1.00], [0.85, 0.90, 1.00], [1.00, 1.00, 1.00],
    [1.00, 0.95, 0.82], [1.00, 0.85, 0.65], [1.00, 0.72, 0.55]
  ];
  const bandAxis = new THREE.Vector3(0.45, 1, 0.25).normalize();
  const quat = new THREE.Quaternion().setFromUnitVectors(
    new THREE.Vector3(0, 1, 0), bandAxis
  );

  const N = 11000;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const size = new Float32Array(N);
  const phase = new Float32Array(N);
  const p = new THREE.Vector3();

  for (let i = 0; i < N; i++) {
    const inBand = i > N * 0.45; // slight majority form a milky-way band
    if (inBand) {
      const ang = Math.random() * TAU;
      // gaussian-ish spread off the galactic plane
      const spread = (Math.random() + Math.random() + Math.random() - 1.5) * 0.35;
      p.set(Math.cos(ang), spread, Math.sin(ang)).normalize();
      p.applyQuaternion(quat);
    } else {
      p.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1);
      if (p.lengthSq() < 0.01) p.set(0.3, 0.6, 0.4);
      p.normalize();
    }
    const r = 3200 + Math.random() * 2600;
    pos[i * 3] = p.x * r; pos[i * 3 + 1] = p.y * r; pos[i * 3 + 2] = p.z * r;

    const tint = tints[Math.floor(Math.pow(Math.random(), 1.6) * tints.length)];
    const bright = 0.35 + Math.pow(Math.random(), 2.5) * 0.65;
    col[i * 3] = tint[0] * bright;
    col[i * 3 + 1] = tint[1] * bright;
    col[i * 3 + 2] = tint[2] * bright;
    size[i] = (0.9 + Math.pow(Math.random(), 3) * 3.4) * Math.min(window.devicePixelRatio, 2);
    phase[i] = Math.random() * TAU;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));

  const mat = new THREE.ShaderMaterial({
    vertexShader: starVert, fragmentShader: starFrag,
    uniforms: { uTime: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  });
  const stars = new THREE.Points(geo, mat);
  scene.add(stars);

  // faint nebula washes along the band
  const nebulaColors = ['rgba(96,110,190,0.16)', 'rgba(150,90,170,0.12)', 'rgba(70,130,170,0.13)'];
  for (let i = 0; i < 14; i++) {
    const tex = glowTexture(nebulaColors[i % 3], 'rgba(20,25,60,0.05)', 128);
    const mat2 = new THREE.SpriteMaterial({
      map: tex, transparent: true, opacity: 0.35,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    const s = new THREE.Sprite(mat2);
    const ang = Math.random() * TAU;
    const off = (Math.random() - 0.5) * 0.5;
    p.set(Math.cos(ang), off, Math.sin(ang)).normalize().applyQuaternion(quat);
    s.position.copy(p).multiplyScalar(5200);
    const sc = 1400 + Math.random() * 2200;
    s.scale.set(sc, sc, 1);
    scene.add(s);
  }
  return mat;
}
const starMat = buildStars();

// ── Sun ────────────────────────────────────────────────────────────────────
const sunGroup = new THREE.Group();
scene.add(sunGroup);
const sunMesh = new THREE.Mesh(
  new THREE.SphereGeometry(SUN_RADIUS, 64, 48),
  new THREE.MeshBasicMaterial({ map: bodyTexture('Sun') })
);
sunMesh.material.color.setScalar(1.35);
sunMesh.userData.body = { name: 'Sun', facts: SUN.facts, isSun: true };
sunGroup.add(sunMesh);

const corona = new THREE.Sprite(new THREE.SpriteMaterial({
  map: glowTexture('rgba(255,220,150,0.85)', 'rgba(255,140,40,0.28)'),
  transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
}));
corona.scale.setScalar(SUN_RADIUS * 5.4);
sunGroup.add(corona);

const coronaFar = new THREE.Sprite(new THREE.SpriteMaterial({
  map: glowTexture('rgba(255,190,110,0.30)', 'rgba(255,120,40,0.10)'),
  transparent: true, blending: THREE.AdditiveBlending, depthWrite: false
}));
coronaFar.material.opacity = 0.55;
coronaFar.scale.setScalar(SUN_RADIUS * 11);
sunGroup.add(coronaFar);

// ── Kepler propagation ─────────────────────────────────────────────────────
function solveKepler(M, e) {
  let E = e < 0.8 ? M : Math.PI;
  for (let i = 0; i < 7; i++) {
    E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  }
  return E;
}

// Heliocentric ecliptic position (AU) at tDays since J2000.
function orbitalPosition(el, tDays, out) {
  const n = 360 / el.period;
  let M = ((el.L0 - el.varpi + n * tDays) * DEG) % TAU;
  if (M < 0) M += TAU;
  const E = solveKepler(M, el.e);
  const xp = el.a * (Math.cos(E) - el.e);
  const yp = el.a * Math.sqrt(1 - el.e * el.e) * Math.sin(E);

  const w = (el.varpi - el.Omega) * DEG;
  const O = el.Omega * DEG;
  const I = el.i * DEG;
  const cw = Math.cos(w), sw = Math.sin(w);
  const cO = Math.cos(O), sO = Math.sin(O);
  const cI = Math.cos(I), sI = Math.sin(I);

  const x = (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp;
  const y = (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp;
  const z = (sw * sI) * xp + (cw * sI) * yp;
  // ecliptic (x,y,z-up) → three.js (y-up); compress radius for display
  out.set(x, z, -y);
  const rAU = out.length();
  out.multiplyScalar(scaleDistance(rAU) / rAU);
  return rAU;
}

// ── Planets ────────────────────────────────────────────────────────────────
const atmoVert = /* glsl */`
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vNormal = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }`;
const atmoFrag = /* glsl */`
  uniform vec3 uColor;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    float rim = pow(1.0 - abs(dot(vNormal, vView)), 3.2);
    gl_FragColor = vec4(uColor, rim * 0.75);
  }`;

function makeAtmosphere(radius, color) {
  const mat = new THREE.ShaderMaterial({
    vertexShader: atmoVert, fragmentShader: atmoFrag,
    uniforms: { uColor: { value: new THREE.Color(color) } },
    transparent: true, blending: THREE.AdditiveBlending,
    side: THREE.BackSide, depthWrite: false
  });
  return new THREE.Mesh(new THREE.SphereGeometry(radius * 1.14, 48, 32), mat);
}

const ATMO_TINT = {
  Venus: 0xd8b26a, Earth: 0x5a9cff, Mars: 0xc06a45,
  Jupiter: 0xc7a37a, Saturn: 0xd8c193, Uranus: 0x8fd2d8, Neptune: 0x5578e8
};

const bodies = [];       // pickable meshes
const planetObjs = [];

for (const el of PLANETS) {
  const group = new THREE.Group();        // positioned each frame
  const spin = new THREE.Group();         // axial tilt + rotation
  spin.rotation.z = -el.tilt * DEG;
  group.add(spin);

  const radius = planetRadius(el.radiusE);
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 48, 32),
    new THREE.MeshStandardMaterial({
      map: bodyTexture(el.name), roughness: 0.92, metalness: 0.0
    })
  );
  mesh.userData.body = el;
  spin.add(mesh);

  if (ATMO_TINT[el.name]) {
    const atmo = makeAtmosphere(radius, ATMO_TINT[el.name]);
    atmo.raycast = () => {};
    spin.add(atmo);
  }

  if (el.hasRings) {
    const inner = radius * 1.35, outer = radius * 2.35;
    const ringGeo = new THREE.RingGeometry(inner, outer, 128, 1);
    // remap UV.u to radial fraction so the band texture reads outward
    const posAttr = ringGeo.attributes.position;
    const uvAttr = ringGeo.attributes.uv;
    const v3 = new THREE.Vector3();
    for (let i = 0; i < posAttr.count; i++) {
      v3.fromBufferAttribute(posAttr, i);
      uvAttr.setXY(i, (v3.length() - inner) / (outer - inner), 0.5);
    }
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({
      map: ringTexture(), side: THREE.DoubleSide,
      transparent: true, depthWrite: false
    }));
    ring.rotation.x = -Math.PI / 2;
    ring.raycast = () => {};
    spin.add(ring);
  }

  // Orbit line, sampled through a full period with the same propagator
  const pts = [];
  const v = new THREE.Vector3();
  for (let s = 0; s <= 384; s++) {
    orbitalPosition(el, (s / 384) * el.period, v);
    pts.push(v.clone());
  }
  const orbit = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(pts),
    new THREE.LineBasicMaterial({
      color: el.orbitColor, transparent: true, opacity: 0.32
    })
  );
  scene.add(orbit);

  let moonPivot = null, moonMesh = null;
  if (el.name === 'Earth') {
    moonPivot = new THREE.Group();
    moonPivot.rotation.x = MOON.inclination * DEG;
    group.add(moonPivot);
    moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(MOON.radius, 24, 16),
      new THREE.MeshStandardMaterial({ map: bodyTexture('Moon'), roughness: 1 })
    );
    moonMesh.position.x = MOON.distScene;
    moonMesh.userData.body = { ...MOON, isMoon: true };
    moonPivot.add(moonMesh);
    bodies.push(moonMesh);
  }

  scene.add(group);
  bodies.push(mesh);
  planetObjs.push({ el, group, spin, mesh, orbit, radius, moonPivot, moonMesh });
}
bodies.push(sunMesh);

// ── Asteroid belt (positions integrated in the vertex shader) ──────────────
function buildBelt() {
  const N = 3000;
  const radius = new Float32Array(N);
  const angle0 = new Float32Array(N);
  const rate = new Float32Array(N);   // rad per day
  const yOff = new Float32Array(N);
  const size = new Float32Array(N);
  const shade = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const aAU = 2.15 + Math.pow(Math.random(), 1.3) * 1.25; // 2.15–3.4 AU
    radius[i] = scaleDistance(aAU) * (1 + (Math.random() - 0.5) * 0.045);
    angle0[i] = Math.random() * TAU;
    rate[i] = TAU / (Math.pow(aAU, 1.5) * 365.25);
    yOff[i] = (Math.random() + Math.random() - 1) * 1.5;
    size[i] = (0.5 + Math.pow(Math.random(), 3) * 1.6) * Math.min(window.devicePixelRatio, 2);
    shade[i] = 0.35 + Math.random() * 0.5;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  geo.setAttribute('aRadius', new THREE.BufferAttribute(radius, 1));
  geo.setAttribute('aAngle', new THREE.BufferAttribute(angle0, 1));
  geo.setAttribute('aRate', new THREE.BufferAttribute(rate, 1));
  geo.setAttribute('aY', new THREE.BufferAttribute(yOff, 1));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('aShade', new THREE.BufferAttribute(shade, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 40);

  const mat = new THREE.ShaderMaterial({
    uniforms: { uDays: { value: 0 } },
    vertexShader: /* glsl */`
      attribute float aRadius, aAngle, aRate, aY, aSize, aShade;
      uniform float uDays;
      varying float vShade;
      void main() {
        vShade = aShade;
        float ang = aAngle + aRate * uDays;
        vec3 p = vec3(cos(ang) * aRadius, aY, sin(ang) * aRadius);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = aSize * (80.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      varying float vShade;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        gl_FragColor = vec4(vec3(0.58, 0.52, 0.46) * vShade, 0.6);
      }`,
    transparent: true, depthWrite: false
  });
  const belt = new THREE.Points(geo, mat);
  scene.add(belt);
  return { belt, mat };
}
const { belt, mat: beltMat } = buildBelt();

// ── Labels (HTML overlay) ──────────────────────────────────────────────────
const labelLayer = document.getElementById('labels');
const labels = [];
function makeLabel(name, obj3d, offsetY, accent) {
  const div = document.createElement('div');
  div.className = 'label';
  div.innerHTML = `<span class="label-dot" style="background:${accent}"></span>${name}`;
  div.addEventListener('click', (e) => { e.stopPropagation(); selectBodyByName(name); });
  labelLayer.appendChild(div);
  labels.push({ div, obj3d, offsetY, name });
}
makeLabel('Sun', sunMesh, SUN_RADIUS + 1.4, '#ffb547');
for (const p of planetObjs) {
  makeLabel(p.el.name, p.mesh, p.radius + 0.9, '#' + p.el.color.toString(16).padStart(6, '0'));
}

const _labelV = new THREE.Vector3();
function updateLabels() {
  const half = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  for (const l of labels) {
    l.obj3d.getWorldPosition(_labelV);
    _labelV.y += l.offsetY;
    _labelV.project(camera);
    const visible = labelsOn && _labelV.z < 1 &&
      Math.abs(_labelV.x) < 1.1 && Math.abs(_labelV.y) < 1.1;
    l.div.style.display = visible ? '' : 'none';
    if (visible) {
      l.div.style.transform =
        `translate(-50%, -100%) translate(${(_labelV.x * half.x + half.x).toFixed(1)}px, ${(-_labelV.y * half.y + half.y).toFixed(1)}px)`;
      l.div.classList.toggle('selected', selected && selected.name === l.name);
    }
  }
}

// ── Time system ────────────────────────────────────────────────────────────
const YEAR_S = 365.25 * 86400;
const MIN_RATE = 1;                 // real-time
const MAX_RATE = 5 * YEAR_S;        // 5 years per second
let simMs = Date.now();
let rate = 3 * 86400;               // sim-seconds per real second (3 d/s)
let paused = false;

const speedSlider = document.getElementById('speed');
const speedLabel = document.getElementById('speedLabel');
const dateEl = document.getElementById('date');
const clockEl = document.getElementById('clock');

const dateFmt = new Intl.DateTimeFormat('en-US', {
  year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC'
});
const timeFmt = new Intl.DateTimeFormat('en-US', {
  hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'UTC'
});

function rateToSlider(r) {
  return 1000 * Math.log(r / MIN_RATE) / Math.log(MAX_RATE / MIN_RATE);
}
function sliderToRate(v) {
  return MIN_RATE * Math.pow(MAX_RATE / MIN_RATE, v / 1000);
}
function fmtRate(r) {
  if (r < 2) return 'Real-time';
  const unit = (val, name) => {
    const s = val.toPrecision(2).replace(/\.0$/, '');
    return `${s} ${name}${s === '1' ? '' : 's'} / sec`;
  };
  if (r < 5400) return unit(r / 60, 'min');
  if (r < 129600) return unit(r / 3600, 'hour');
  if (r < 86400 * 45) return unit(r / 86400, 'day');
  if (r < YEAR_S * 0.75) return unit(r / (86400 * 30.44), 'month');
  return unit(r / YEAR_S, 'year');
}
function setRate(r, syncSlider = true) {
  rate = Math.min(MAX_RATE, Math.max(MIN_RATE, r));
  speedLabel.textContent = fmtRate(rate);
  if (syncSlider) speedSlider.value = rateToSlider(rate);
  document.querySelectorAll('.preset').forEach((b) => {
    b.classList.toggle('active', Math.abs(Number(b.dataset.rate) - rate) < rate * 0.01);
  });
}
speedSlider.addEventListener('input', () => setRate(sliderToRate(Number(speedSlider.value)), false));

document.querySelectorAll('.preset').forEach((b) => {
  b.addEventListener('click', () => setRate(Number(b.dataset.rate)));
});

const btnPlay = document.getElementById('btnPlay');
function setPaused(p) {
  paused = p;
  btnPlay.classList.toggle('paused', paused);
  btnPlay.title = paused ? 'Resume (Space)' : 'Pause (Space)';
  document.getElementById('iconPause').style.display = paused ? 'none' : '';
  document.getElementById('iconPlay').style.display = paused ? '' : 'none';
}
btnPlay.addEventListener('click', () => setPaused(!paused));
document.getElementById('btnNow').addEventListener('click', () => { simMs = Date.now(); });

// ── Selection / camera focus ───────────────────────────────────────────────
const infoPanel = document.getElementById('infoPanel');
const raycaster = new THREE.Raycaster();
let selected = null;         // { name, mesh, radius, el? }
let followPrev = new THREE.Vector3();
let flight = null;           // camera fly-in animation state

function bodyEntry(name) {
  if (name === 'Sun') return { name: 'Sun', mesh: sunMesh, radius: SUN_RADIUS, facts: SUN.facts };
  if (name === 'Moon') {
    const earth = planetObjs.find((p) => p.el.name === 'Earth');
    return { name: 'Moon', mesh: earth.moonMesh, radius: MOON.radius, facts: MOON.facts };
  }
  const p = planetObjs.find((o) => o.el.name === name);
  return p ? { name, mesh: p.mesh, radius: p.radius, el: p.el, facts: p.el.facts } : null;
}

function selectBodyByName(name) {
  const entry = bodyEntry(name);
  if (!entry) return;
  selected = entry;
  entry.mesh.getWorldPosition(followPrev);

  // fly the camera in, approaching from the sunlit side of the body
  const dist = Math.max(entry.radius * 5.2, entry.radius + 3.2);
  let offDir;
  if (followPrev.length() > 1) {
    offDir = followPrev.clone().normalize().multiplyScalar(-1);
    offDir.y += 0.5;
    offDir.normalize();
  } else { // the Sun: keep the current viewing direction
    offDir = camera.position.clone().sub(controls.target).normalize();
  }
  flight = { t: 0, dist, dur: 1.4, offDir };

  renderInfo(entry);
  infoPanel.classList.remove('hidden');
  document.querySelectorAll('.chip').forEach((c) =>
    c.classList.toggle('active', c.dataset.name === name));
  for (const p of planetObjs) {
    p.orbit.material.opacity = (selected.el && p.el === selected.el) ? 0.85 : 0.32;
  }
}

function releaseFocus() {
  selected = null;
  flight = null;
  infoPanel.classList.add('hidden');
  document.querySelectorAll('.chip').forEach((c) => c.classList.remove('active'));
  for (const p of planetObjs) p.orbit.material.opacity = 0.32;
}
document.getElementById('btnClose').addEventListener('click', releaseFocus);

function renderInfo(entry) {
  const f = entry.facts;
  document.getElementById('infoName').textContent = entry.name;
  document.getElementById('infoType').textContent = f.type;
  document.getElementById('infoBlurb').textContent = f.blurb;
  const grid = document.getElementById('infoGrid');
  const live = entry.el
    ? `<div class="stat"><span>Distance from Sun</span><b id="liveDist">—</b></div>
       <div class="stat"><span>Orbital velocity</span><b id="liveVel">—</b></div>`
    : '';
  grid.innerHTML = `
    <div class="stat"><span>Diameter</span><b>${f.diameter}</b></div>
    <div class="stat"><span>Day length</span><b>${f.day}</b></div>
    <div class="stat"><span>Year length</span><b>${f.year}</b></div>
    <div class="stat"><span>Moons</span><b>${f.moons}</b></div>
    <div class="stat"><span>Temperature</span><b>${f.temp}</b></div>
    ${live}`;
}

function updateLiveStats(rAU) {
  const dEl = document.getElementById('liveDist');
  const vEl = document.getElementById('liveVel');
  if (!dEl || !selected?.el) return;
  dEl.textContent = rAU.toFixed(3) + ' AU';
  // vis-viva: v = 29.78 · √(2/r − 1/a) km/s
  const v = 29.78 * Math.sqrt(Math.max(0, 2 / rAU - 1 / selected.el.a));
  vEl.textContent = v.toFixed(1) + ' km/s';
}

// picking (click, not drag)
let downPos = null;
renderer.domElement.addEventListener('pointerdown', (e) => {
  downPos = { x: e.clientX, y: e.clientY };
});
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!downPos) return;
  const moved = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
  downPos = null;
  if (moved > 5) return;
  const ndc = new THREE.Vector2(
    (e.clientX / window.innerWidth) * 2 - 1,
    -(e.clientY / window.innerHeight) * 2 + 1
  );
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(bodies, false);
  if (hits.length) selectBodyByName(hits[0].object.userData.body.name);
});

// chips
const nav = document.getElementById('bodyNav');
for (const name of ['Sun', ...PLANETS.map((p) => p.name)]) {
  const b = document.createElement('button');
  b.className = 'chip';
  b.dataset.name = name;
  b.textContent = name;
  b.addEventListener('click', () => selectBodyByName(name));
  nav.appendChild(b);
}

// toggles
let orbitsOn = true, labelsOn = true, beltOn = true;
function bindToggle(id, fn) {
  const el = document.getElementById(id);
  el.addEventListener('click', () => {
    el.classList.toggle('on');
    fn(el.classList.contains('on'));
  });
}
bindToggle('tglOrbits', (on) => {
  orbitsOn = on;
  for (const p of planetObjs) p.orbit.visible = on;
});
bindToggle('tglLabels', (on) => { labelsOn = on; });
bindToggle('tglBelt', (on) => { beltOn = on; belt.visible = on; });

// keyboard
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') { e.preventDefault(); setPaused(!paused); }
  else if (e.key === 'Escape') releaseFocus();
  else if (e.key === '=' || e.key === '+') setRate(rate * 2);
  else if (e.key === '-' || e.key === '_') setRate(rate / 2);
  else if (e.key.toLowerCase() === 'o') document.getElementById('tglOrbits').click();
  else if (e.key.toLowerCase() === 'l') document.getElementById('tglLabels').click();
});

// ── Resize ─────────────────────────────────────────────────────────────────
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});

// ── Main loop ──────────────────────────────────────────────────────────────
const clock = new THREE.Clock();
const _pos = new THREE.Vector3();
const _delta = new THREE.Vector3();
let lastDateStr = '';

setRate(rate);
setPaused(false);

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.1);
  const elapsed = clock.elapsedTime;

  if (!paused) simMs += dt * 1000 * rate;
  const tDays = (simMs - J2000_MS) / 86400000;

  // date readout (skip DOM writes unless changed)
  const d = new Date(simMs);
  const ds = dateFmt.format(d);
  if (ds !== lastDateStr) { dateEl.textContent = ds; lastDateStr = ds; }
  clockEl.textContent = timeFmt.format(d) + ' UTC';

  // planets
  let selectedRAU = 0;
  for (const p of planetObjs) {
    const rAU = orbitalPosition(p.el, tDays, _pos);
    p.group.position.copy(_pos);
    p.mesh.rotation.y = (tDays * 24 / p.el.rotationHours) * TAU;
    if (p.moonPivot) p.moonPivot.rotation.y = (tDays / MOON.period) * TAU;
    if (selected?.el === p.el) selectedRAU = rAU;
  }
  sunMesh.rotation.y = (tDays / 25.4) * TAU;
  beltMat.uniforms.uDays.value = tDays;
  starMat.uniforms.uTime.value = elapsed;

  // camera: fly-in then follow
  if (selected) {
    selected.mesh.getWorldPosition(_pos);
    if (flight) {
      flight.t += dt / flight.dur;
      const done = flight.t >= 1;
      const k = done ? 1 : 1 - Math.pow(1 - flight.t, 3); // ease-out chase
      const targetCam = _delta.copy(flight.offDir)
        .multiplyScalar(flight.dist).add(_pos);
      camera.position.lerp(targetCam, done ? 1 : 0.04 + k * 0.12);
      controls.target.lerp(_pos, done ? 1 : 0.08 + k * 0.16);
      if (done) flight = null;
    } else {
      _delta.copy(_pos).sub(followPrev);
      camera.position.add(_delta);
      controls.target.copy(_pos);
    }
    followPrev.copy(_pos);
    if (selected.el) updateLiveStats(selectedRAU);
  }

  controls.update();
  updateLabels();
  composer.render();
}
animate();

// reveal
document.getElementById('hud').classList.add('ready');

// debug handles (harmless in production)
window.__helios = {
  camera, controls,
  get selected() { return selected; },
  get flight() { return flight; },
  select: selectBodyByName
};
