import * as THREE from 'three';
import { rand, glowTexture, tex, clamp } from './util';

/* =====================================================
   THE MISSION VERSE — the portfolio page's world.
   The camera travels down -z through it:
   - hero: a molten gold core inside a spiral disc of
     gold dust, the whole archive orbiting it as curved
     glass screens (every poster is a real project)
   - one planet per featured mission, wrapped in that
     mission's own frames, rim-lit like an eclipse, with
     a dust ring, an orbit track and a moon
   - the archive: quiet space, a far galaxy turning below
   - finale: a golden portal opening, a beam rising from
     it: "your brand could be our next mission"
===================================================== */

// where things sit along the flight (z grows negative)
export const Z = {
  core: -300,
  missions: [-1300, -2050, -2800],
  archive: -3500,
  portal: -4400,
};
export const PLANET_R = 92;
const GOLD = new THREE.Color('#e9b949');

/** a soft, lumpy cloud texture (many offset radial gradients) */
function cloudTexture(seed, size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const h = size / 2;
  for (let i = 0; i < 26; i++) {
    const a = rand(seed * 31 + i) * Math.PI * 2;
    const r = Math.pow(rand(seed * 17 + i * 3), 0.7) * h * 0.55;
    const x = h + Math.cos(a) * r;
    const y = h + Math.sin(a) * r;
    const s = h * (0.25 + rand(seed * 7 + i * 5) * 0.45);
    const grd = g.createRadialGradient(x, y, 0, x, y, s);
    grd.addColorStop(0, `rgba(255,255,255,${0.05 + rand(seed * 13 + i) * 0.09})`);
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, size, size);
  }
  // a clean edge, so a sprite never shows its square
  g.globalCompositeOperation = 'destination-in';
  const m = g.createRadialGradient(h, h, h * 0.4, h, h, h);
  m.addColorStop(0, 'rgba(0,0,0,1)');
  m.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = m;
  g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const additive = (map, color, opacity = 1) =>
  new THREE.SpriteMaterial({ map, color: new THREE.Color(color), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity });

/* ---------------- shaders ---------------- */

const NOISE = /* glsl */ `
  float hash(vec3 p) { return fract(sin(dot(p, vec3(17.1, 113.7, 41.3))) * 43758.5453); }
  float noise(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * noise(p); p *= 2.03; a *= 0.5; } return s; }
`;

const LIT_VS = /* glsl */ `
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vW;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vW = normalize(mat3(modelMatrix) * normal);
    vV = normalize(cameraPosition - wp.xyz);
    vN = normal;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

// a planet: the mission's own frames wrapped round it, a night side, an eclipse rim, a grid
const PLANET_FS = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uScan;
  uniform vec3 uLight;
  uniform vec3 uRim;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vW;
  varying vec2 vUv;
  ${NOISE}
  void main() {
    vec2 uv = vec2(vUv.x * 2.0 + uTime * 0.004, vUv.y);
    vec3 img = texture2D(uMap, uv).rgb;
    // clouds of gold dust drifting over the surface
    float cl = fbm(vN * 3.5 + vec3(uTime * 0.03, 0.0, 0.0));
    vec3 L = normalize(uLight);
    float dl = dot(vW, L);
    float day = smoothstep(-0.25, 0.6, dl);
    // (linear light: 0.03 still reads as a dim night side once encoded)
    vec3 col = img * (0.03 + day * 0.9);
    col += uRim * smoothstep(0.55, 0.8, cl) * 0.18 * (0.3 + day);
    // latitude / longitude survey grid, brighter where the scan line passes
    float lat = abs(fract(vUv.y * 14.0) - 0.5);
    float lon = abs(fract(vUv.x * 28.0) - 0.5);
    float grid = (1.0 - smoothstep(0.0, 0.035, lat)) + (1.0 - smoothstep(0.0, 0.02, lon));
    float scan = exp(-pow((vUv.y - uScan) * 18.0, 2.0));
    col += uRim * grid * (0.035 + scan * 0.35);
    col += uRim * scan * 0.12;
    // eclipse rim: the light comes from behind, so the limb burns gold
    float fr = 1.0 - max(dot(vW, vV), 0.0);
    float back = clamp(dot(-vV, L) * 0.5 + 0.5, 0.0, 1.0);
    col += uRim * pow(fr, 3.0) * (0.35 + 2.4 * back * smoothstep(-0.4, 0.4, dl));
    gl_FragColor = vec4(col, uOpacity);
    #include <colorspace_fragment>
  }
`;


// a big, volumetric-looking nebula sheet: drifting fbm colour, soft disc edge
const NEBULA_VS = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const NEBULA_FS = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uSeed;
  uniform vec3 uA;
  uniform vec3 uB;
  uniform vec3 uC;
  varying vec2 vUv;
  ${NOISE}
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    if (r > 1.0) discard;
    vec3 q = vec3(p * 2.4, uSeed + uTime * 0.02);
    float n1 = fbm(q);
    float n2 = fbm(q * 2.1 + n1 * 1.5 + vec3(0.0, 0.0, 3.7));
    float dens = smoothstep(0.32, 0.8, n1 * 0.8 + n2 * 0.5) * (1.0 - smoothstep(0.55, 1.0, r));
    vec3 col = mix(uA, uB, smoothstep(0.3, 0.7, n2));
    col = mix(col, uC, pow(smoothstep(0.55, 0.95, n1 * n2 * 2.2), 1.5));
    // bright knots: nascent stars inside the cloud
    float knots = pow(max(n2 - 0.62, 0.0) * 2.6, 3.0);
    col += vec3(1.0, 0.9, 0.75) * knots;
    gl_FragColor = vec4(col * dens * uOpacity, 1.0);
  }
`;


// the dust lane of an edge-on galaxy: clumpy dark dust in the mid-plane, drawn with
// normal blending so it cuts a dark band through the glowing bulge and disc
const LANE_FS = /* glsl */ `
  uniform float uIn;
  uniform float uOut;
  uniform float uOpacity;
  uniform float uTime;
  varying float vR;
  varying vec2 vP;
  ${NOISE}
  void main() {
    float t = (vR - uIn) / (uOut - uIn);
    float ang = atan(vP.y, vP.x);
    float n = fbm(vec3(vP * 0.018, uTime * 0.01));
    float m = fbm(vec3(vP * 0.06 + 7.0, 1.3));
    float clump = smoothstep(0.3, 0.75, n * 0.75 + m * 0.45);
    float band = smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.55, 1.0, t));
    // the lane follows the spiral arms a little
    float arms = 0.65 + 0.35 * sin(ang * 2.0 + log(vR + 1.0) * 6.0);
    float a = clump * band * arms * uOpacity * 0.92;
    gl_FragColor = vec4(vec3(0.035, 0.022, 0.016), a);
  }
`;

// a soft halo shell around a sphere (rendered from the inside)
const HALO_FS = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  uniform float uPow;
  varying vec3 vW;
  varying vec3 vV;
  void main() {
    float f = pow(clamp(0.72 + dot(vW, vV), 0.0, 1.0), uPow);
    gl_FragColor = vec4(uColor * f * uOpacity, 1.0);
  }
`;

// a dust ring: fine bands, a gap, a shimmer
const RING_VS = /* glsl */ `
  varying float vR;
  varying vec2 vP;
  void main() {
    vR = length(position.xy);
    vP = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const RING_FS = /* glsl */ `
  uniform float uIn;
  uniform float uOut;
  uniform float uOpacity;
  uniform float uTime;
  uniform vec3 uColor;
  varying float vR;
  varying vec2 vP;
  void main() {
    float t = (vR - uIn) / (uOut - uIn);
    float bands = 0.55 + 0.25 * sin(t * 90.0) + 0.2 * sin(t * 31.0 + 1.3);
    float gap = smoothstep(0.5, 0.53, t) * (1.0 - smoothstep(0.58, 0.61, t));
    float edge = smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.85, 1.0, t));
    float ang = atan(vP.y, vP.x);
    float sh = 0.75 + 0.25 * sin(ang * 3.0 - uTime * 0.4);
    float a = bands * edge * (1.0 - gap * 0.85) * sh * uOpacity * 0.55;
    gl_FragColor = vec4(uColor * a, 1.0);
  }
`;

// a disc of dust: each grain orbits faster the closer it sits (in the shader, no CPU work)
const DISC_VS = /* glsl */ `
  attribute vec4 aOrbit; // radius, angle, height, size
  attribute float aTone;
  uniform float uTime;
  uniform float uPx;
  uniform float uSpin;
  varying float vTone;
  varying float vA;
  void main() {
    float r = aOrbit.x;
    float a = aOrbit.y + uTime * uSpin * 26.0 / sqrt(r + 4.0);
    vec3 p = vec3(cos(a) * r, aOrbit.z, sin(a) * r);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float d = max(-mv.z, 1.0);
    gl_PointSize = aOrbit.w * uPx * clamp(260.0 / d, 0.35, 4.0);
    vTone = aTone;
    vA = smoothstep(4.0, 40.0, d);
  }
`;
const DISC_FS = /* glsl */ `
  uniform float uOpacity;
  uniform vec3 uA;
  uniform vec3 uB;
  varying float vTone;
  varying float vA;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = dot(c, c);
    if (d > 0.25) discard;
    float a = exp(-d * 18.0) * uOpacity * vA;
    vec3 col = mix(uA, uB, vTone);
    gl_FragColor = vec4(col * a, 1.0);
  }
`;

// a poster as a curved glass screen: the frame, a gold edge, a sheen sweeping across it
const SCREEN_VS = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const SCREEN_FS = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uOpacity;
  uniform float uDim;
  uniform float uSheen;
  uniform float uImg;
  varying vec2 vUv;
  void main() {
    vec2 e = min(vUv, 1.0 - vUv);
    float edge = 1.0 - smoothstep(0.0, 0.018, min(e.x, e.y * 1.6));
    vec3 img = texture2D(uMap, vUv).rgb * uImg;
    vec3 col = img * uDim;
    float sheen = exp(-pow((vUv.x + vUv.y * 0.5 - uSheen) * 7.0, 2.0)) * 0.06;
    col += vec3(1.0, 0.92, 0.75) * sheen;
    col = mix(col, vec3(0.95, 0.74, 0.32), edge * 0.6);
    gl_FragColor = vec4(col, uOpacity);
    #include <colorspace_fragment>
  }
`;

// the portal: a vortex of gold spiralling into a black eye
const PORTAL_VS = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const PORTAL_FS = /* glsl */ `
  uniform float uTime;
  uniform float uOpen;
  uniform float uOpacity;
  varying vec2 vUv;
  ${NOISE}
  void main() {
    vec2 p = (vUv - 0.5) * 2.0;
    float r = length(p);
    float a = atan(p.y, p.x);
    float open = max(uOpen, 0.001);
    float rr = r / open;
    if (rr > 1.0) discard;
    // swirl: the angle winds tighter toward the centre
    float sw = a + 2.6 / (rr + 0.25) - uTime * 0.9;
    float n = fbm(vec3(cos(sw) * 2.0, sin(sw) * 2.0, rr * 3.0 - uTime * 0.35));
    float arms = 0.5 + 0.5 * sin(sw * 3.0 + n * 4.0);
    float body = smoothstep(1.0, 0.86, rr) * smoothstep(0.5, 0.9, rr);
    vec3 gold = vec3(1.0, 0.7, 0.26);
    vec3 hot = vec3(1.0, 0.95, 0.82);
    vec3 col = mix(gold * 0.3, gold, arms) * (0.25 + n * 0.7) * body * 0.75;
    // faint arms reaching into the eye
    col += gold * arms * n * smoothstep(0.15, 0.7, rr) * (1.0 - body) * 0.08;
    col += hot * pow(smoothstep(0.8, 0.985, rr) * smoothstep(1.0, 0.96, rr), 2.0) * 1.1;
    col *= uOpacity;
    gl_FragColor = vec4(col, 1.0);
  }
`;

const BEAM_FS = /* glsl */ `
  uniform float uRise;
  uniform float uOpacity;
  uniform float uTime;
  varying vec2 vUv;
  void main() {
    float x = abs(vUv.x - 0.5) * 2.0;
    float core = exp(-x * x * 1400.0);
    float glow = exp(-x * x * 34.0) * 0.4;
    float tip = smoothstep(uRise, uRise - 0.22, vUv.y);
    float base = smoothstep(0.0, 0.03, vUv.y);
    float shimmer = 0.88 + 0.12 * sin(vUv.y * 40.0 - uTime * 3.0);
    float a = (core * 1.3 + glow * shimmer) * tip * base * uOpacity;
    vec3 col = mix(vec3(0.95, 0.7, 0.3), vec3(1.0, 0.97, 0.9), clamp(core * 1.4, 0.0, 1.0));
    gl_FragColor = vec4(col * a, 1.0);
  }
`;

const shader = (o) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, ...o });

/** a disc of orbiting dust: spiral arms, gold → white */
function dustDisc({ n, inner, outer, arms = 3, wind = 2.6, thick = 4, size = [1.2, 4.2], seed = 1, A = '#c98a2e', B = '#fff3da', spin = 1 }) {
  const orbit = new Float32Array(n * 4);
  const tone = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const s = seed * 1000 + i;
    const r = inner + Math.pow(rand(s * 1.3), 1.6) * (outer - inner);
    const arm = Math.floor(rand(s * 2.1) * arms);
    const spread = (rand(s * 3.7) - 0.5) * (0.5 + (r / outer) * 0.9);
    const a = (arm / arms) * Math.PI * 2 + Math.log(r / inner + 1) * wind + spread;
    const big = Math.pow(rand(s * 5.3), 8);
    orbit.set([r, a, (rand(s * 4.9) - 0.5) * thick * (1 - r / outer + 0.3), size[0] + big * (size[1] - size[0])], i * 4);
    tone[i] = Math.pow(rand(s * 6.1), 2.5) * (1 - r / outer) + rand(s * 7.7) * 0.25;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aOrbit', new THREE.BufferAttribute(orbit, 4));
  g.setAttribute('aTone', new THREE.BufferAttribute(tone, 1));
  const u = { uTime: { value: 0 }, uPx: { value: 1 }, uOpacity: { value: 1 }, uSpin: { value: spin }, uA: { value: new THREE.Color(A) }, uB: { value: new THREE.Color(B) } };
  const pts = new THREE.Points(g, shader({ uniforms: u, vertexShader: DISC_VS, fragmentShader: DISC_FS, blending: THREE.AdditiveBlending }));
  pts.frustumCulled = false;
  return { pts, u };
}

export class MissionVerse {
  /**
   * @param {object} o
   * @param {boolean} o.mobile
   * @param {string[]} o.gallery   posters orbiting the core (small versions)
   * @param {string[]} o.planets   one poster per featured mission (wrapped round its planet)
   */
  constructor({ mobile, gallery = [], planets = [] }) {
    this.mobile = mobile;
    this.group = new THREE.Group();
    this.glow = glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.22)', 256);
    this.loaded = 0;
    this.need = Math.min(gallery.length, 6) + planets.length;
    this.onTex = () => this.loaded++;

    this.buildNebulae();
    this.buildCore();
    this.buildGallery(gallery);
    this.buildPlanets(planets);
    this.buildArchiveGalaxy();
    this.buildPortal();
  }

  get ready() {
    return this.loaded >= this.need;
  }

  buildNebulae() {
    // every stretch of the flight has its own palette; kept dark: black space, faint colour
    const ZONES = [
      { z: -700, c: ['#3a2410', '#1e2446', '#4a3014', '#22183a'] }, // the core: amber + indigo
      { z: -1650, c: ['#2a2016', '#16243a', '#3a2a18', '#1a1a2a'] },
      { z: -2400, c: ['#3a1826', '#2a1a34', '#4a2618', '#221420'] },
      { z: -3150, c: ['#16282a', '#2a2a1c', '#3a2a16', '#18202a'] },
      { z: -3950, c: ['#121216', '#16131a', '#121418', '#18140f'] }, // archive: near black
      { z: -Infinity, c: ['#4a3014', '#4a2416', '#3a2010', '#40321a'] }, // portal: ember
    ];
    const pal = (z) => ZONES.find((q) => z > q.z).c;
    const N = this.mobile ? 24 : 48;
    const texs = [1, 2, 3, 4].map((k) => cloudTexture(k));
    this.clouds = [];
    for (let i = 0; i < N; i++) {
      const side = i % 2 ? 1 : -1;
      const z = 80 - (i / N) * 4700 - rand(i * 3.1) * 80;
      const cs = pal(z);
      const s = new THREE.Sprite(additive(texs[i % 4], cs[i % cs.length], 0));
      s.position.set(side * (120 + rand(i * 1.7) * 360), (rand(i * 2.3) - 0.5) * 320, z);
      s.scale.setScalar(280 + rand(i * 4.1) * 420);
      s.material.rotation = rand(i * 5.9) * Math.PI;
      s.userData.base = 0.24 + rand(i * 6.7) * 0.14;
      s.userData.spin = (rand(i * 8.1) - 0.5) * 0.04;
      this.group.add(s);
      this.clouds.push(s);
    }
  }

  /* ---------- hero: the core, its dust disc, the orbiting archive ---------- */
  buildCore() {
    const g = new THREE.Group();
    g.position.set(0, 0, Z.core);
    this.core = g;

    // the galaxy is seen almost edge-on: the disc runs across the screen at a slight
    // slant, tipped just enough to show the top of its spiral
    const tilt = new THREE.Group();
    tilt.rotation.set(0.1, 0, 0.16);
    this.tilt = tilt;

    // the bulge: an elongated glow of old, warm stars (no hard surface)
    const glowA = new THREE.Sprite(additive(this.glow, '#fff0d0', 0.95));
    glowA.scale.set(150, 74, 1);
    const glowB = new THREE.Sprite(additive(this.glow, '#ffc070', 0.55));
    glowB.scale.set(420, 150, 1);
    const glowC = new THREE.Sprite(additive(this.glow, '#ff9a50', 0.2));
    glowC.scale.set(1300, 300, 1);
    for (const sp of [glowA, glowB, glowC]) sp.material.rotation = 0.16;
    this.coreGlows = [glowA, glowB, glowC].map((sp) => ({ s: sp, base: sp.material.opacity }));
    g.add(glowC, glowB, glowA);

    // star populations: a puffy bulge, the old disc (warm), the young arms (blue-white)
    this.bulge = dustDisc({ n: this.mobile ? 5000 : 12000, inner: 2, outer: 130, arms: 1, wind: 0, thick: 120, size: [1.2, 3.8], seed: 11, spin: 0.25, A: '#ffb86a', B: '#fff4e0' });
    this.disc = dustDisc({ n: this.mobile ? 12000 : 30000, inner: 40, outer: 620, arms: 2, wind: 3.2, thick: 18, size: [1, 4.2], seed: 3, spin: 0.6, A: '#c27a34', B: '#ffe9c8' });
    this.young = dustDisc({ n: this.mobile ? 4000 : 10000, inner: 140, outer: 640, arms: 2, wind: 3.2, thick: 6, size: [1.2, 5], seed: 5, spin: 0.6, A: '#6f8cff', B: '#e6eeff' });
    this.pops = [this.bulge, this.disc, this.young];
    tilt.add(this.bulge.pts, this.disc.pts, this.young.pts);

    // the dust lane, through the middle of it all
    this.laneU = { uIn: { value: 30 }, uOut: { value: 640 }, uOpacity: { value: 1 }, uTime: { value: 0 } };
    const laneMesh = new THREE.Mesh(
      new THREE.RingGeometry(30, 640, 200, 6),
      new THREE.ShaderMaterial({ uniforms: this.laneU, vertexShader: RING_VS, fragmentShader: LANE_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
    );
    laneMesh.rotation.x = -Math.PI / 2;
    laneMesh.renderOrder = 5;
    tilt.add(laneMesh);
    g.add(tilt);

    // nebula sheets behind and around the galaxy, at different depths (parallax)
    this.nebulaSheets = [
      { pos: [-260, 120, -520], size: 1200, seed: 1.3, c: ['#12254a', '#4a2a6a', '#d09050'], op: 0.55, rot: 0.3 },
      { pos: [320, -140, -420], size: 900, seed: 4.1, c: ['#0e2a3a', '#2a3a7a', '#e0a060'], op: 0.45, rot: -1.1 },
      { pos: [80, 220, -760], size: 1100, seed: 2.9, c: ['#101a3a', '#3a2060', '#c07050'], op: 0.4, rot: 0.9 },
    ].map((d) => {
      const u = { uTime: { value: 0 }, uOpacity: { value: 0 }, uSeed: { value: d.seed }, uA: { value: new THREE.Color(d.c[0]) }, uB: { value: new THREE.Color(d.c[1]) }, uC: { value: new THREE.Color(d.c[2]) } };
      const m = new THREE.Mesh(new THREE.PlaneGeometry(d.size, d.size), shader({ uniforms: u, vertexShader: NEBULA_VS, fragmentShader: NEBULA_FS, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      m.position.set(...d.pos);
      m.renderOrder = -1;
      m.userData = { u, base: d.op, rot: d.rot };
      g.add(m);
      return m;
    });
    this.group.add(g);
  }

  buildGallery(list) {
    this.screens = [];
    const n = list.length;
    if (!n) return;
    const geo = new THREE.PlaneGeometry(1, 1, 16, 1);
    // each screen takes its poster's own shape (many are portrait), keeping the area of a 16:9 screen
    const fit = (this.fitScreen = (m, img) => {
      if (m.userData.fitted || !img?.width) return;
      m.userData.fitted = true;
      const area = m.userData.w * m.userData.w * 0.5625;
      const k = img.width / img.height;
      m.scale.set(Math.sqrt(area * k), Math.sqrt(area / k), 1);
    });
    list.forEach((url, i) => {
      let m;
      const map = tex(url, {
        onLoad: (t) => {
          if (i < 6) this.onTex();
          if (m) fit(m, t.image);
        },
      });
      const u = {
        uMap: { value: map },
        uOpacity: { value: 0 },
        uDim: { value: 1 },
        uSheen: { value: -1 },
        uImg: { value: 1 },
      };
      m = new THREE.Mesh(geo, shader({ uniforms: u, vertexShader: SCREEN_VS, fragmentShader: SCREEN_FS, side: THREE.DoubleSide }));
      // a spiral: each screen a little further round and further out than the last,
      // so the archive winds away from the star into space
      const t = i / n;
      const a0 = t * Math.PI * 2 * 2.4;
      const r = 170 + t * 380;
      const w = 54 - t * 16;
      m.scale.set(w, w * 0.5625, 1);
      m.userData = { w, r, a0, t, u, speed: 0.045 - t * 0.02, bob: rand(i * 7.1) * Math.PI * 2, sheen: rand(i * 9.7) * 8, y: (rand(i * 2.3) - 0.5) * 70 };
      fit(m, map.image); // already loaded (cached)
      this.screens.push(m);
      this.group.add(m);
    });
  }

  /* ---------- the featured missions: one planet each ---------- */
  buildPlanets(list) {
    const R = PLANET_R;
    const geo = new THREE.SphereGeometry(R, 96, 64);
    this.planets = Z.missions.map((z, k) => {
      const copySide = k % 2 === 0 ? 1 : -1; // media left → copy (and planet) right
      const g = new THREE.Group();
      g.position.set(copySide * 232, -8, z - 110);
      const url = list[k];
      const map = url ? tex(url, { onLoad: this.onTex }) : null;
      if (map) map.wrapS = THREE.MirroredRepeatWrapping;
      const rim = ['#f1b24a', '#e98a6a', '#d9c47a'][k % 3];
      const u = {
        uMap: { value: map },
        uTime: { value: 0 },
        uOpacity: { value: 1 },
        uScan: { value: 0 },
        // lit from behind: the face toward the camera is night, the limb burns gold (the copy reads on it)
        uLight: { value: new THREE.Vector3(-copySide * 0.42, 0.3, -0.86) },
        uRim: { value: new THREE.Color(rim) },
      };
      const body = new THREE.Mesh(geo, shader({ uniforms: u, vertexShader: LIT_VS, fragmentShader: PLANET_FS, depthWrite: true }));
      body.rotation.z = 0.32 * copySide;
      const haloU = { uColor: { value: new THREE.Color(rim) }, uOpacity: { value: 0.9 }, uPow: { value: 4.5 } };
      const halo = new THREE.Mesh(
        new THREE.SphereGeometry(R * 1.16, 64, 32),
        shader({ uniforms: haloU, vertexShader: LIT_VS, fragmentShader: HALO_FS, side: THREE.BackSide, blending: THREE.AdditiveBlending }),
      );
      const ringU = { uIn: { value: R * 1.38 }, uOut: { value: R * 2.15 }, uOpacity: { value: 1 }, uTime: { value: 0 }, uColor: { value: new THREE.Color(rim) } };
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(R * 1.38, R * 2.15, 160, 1),
        shader({ uniforms: ringU, vertexShader: RING_VS, fragmentShader: RING_FS, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }),
      );
      ring.rotation.set(-1.32, 0.18 * copySide, 0.28 * copySide);
      // an orbit track with a moon riding it
      const pts = [];
      for (let i = 0; i <= 200; i++) pts.push(new THREE.Vector3(Math.cos((i / 200) * Math.PI * 2) * R * 2.75, 0, Math.sin((i / 200) * Math.PI * 2) * R * 2.75));
      const track = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: GOLD, dashSize: 4, gapSize: 6, transparent: true, opacity: 0.3, depthWrite: false }));
      track.computeLineDistances();
      const orbit = new THREE.Group();
      orbit.rotation.set(-1.1, 0, -0.35 * copySide);
      const moon = new THREE.Mesh(new THREE.SphereGeometry(7, 32, 16), new THREE.MeshBasicMaterial({ color: '#2a2218' }));
      const moonGlow = new THREE.Sprite(additive(this.glow, rim, 0.7));
      moonGlow.scale.setScalar(36);
      const moonG = new THREE.Group();
      moonG.add(moonGlow, moon);
      orbit.add(track, moonG);
      const back = new THREE.Sprite(additive(this.glow, rim, 0.22));
      back.scale.setScalar(R * 7);
      back.position.z = -R * 2;
      g.add(back, halo, body, ring, orbit);
      this.group.add(g);
      // the HTML label pins to the planet's upper limb
      return { g, body, u, halo, haloU, ring, ringU, track, moonG, back, copySide, label: new THREE.Vector3(), phase: k * 2.1 };
    });
  }

  buildArchiveGalaxy() {
    this.galaxy = new THREE.Group();
    this.galaxy.position.set(0, -340, Z.archive - 760);
    this.galaxy.rotation.set(0.42, 0, -0.2);
    this.far = dustDisc({ n: this.mobile ? 6000 : 14000, inner: 20, outer: 620, arms: 2, wind: 3.2, thick: 24, size: [1.4, 5], seed: 9, A: '#7a5a9a', B: '#ffe2b0', spin: 0.25 });
    const glow = new THREE.Sprite(additive(this.glow, '#ffcf8a', 0.35));
    glow.scale.setScalar(380);
    this.galaxyGlow = glow;
    this.galaxy.add(glow, this.far.pts);
    this.group.add(this.galaxy);
  }

  /* ---------- finale: the portal and the beam ---------- */
  buildPortal() {
    const R = 120;
    const g = new THREE.Group();
    g.position.set(0, 18, Z.portal);
    this.portal = g;
    this.portalU = { uTime: { value: 0 }, uOpen: { value: 0 }, uOpacity: { value: 1 } };
    const disk = new THREE.Mesh(new THREE.PlaneGeometry(R * 2, R * 2), shader({ uniforms: this.portalU, vertexShader: PORTAL_VS, fragmentShader: PORTAL_FS, blending: THREE.AdditiveBlending }));
    const ringMat = new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R, 0.9, 12, 220), ringMat);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(R * 1.12, 0.35, 8, 220), ringMat.clone());
    // tick marks around the rim, like a dial
    const ticks = [];
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const l = i % 6 === 0 ? 9 : 4;
      ticks.push(new THREE.Vector3(Math.cos(a) * (R * 1.18), Math.sin(a) * (R * 1.18), 0), new THREE.Vector3(Math.cos(a) * (R * 1.18 + l), Math.sin(a) * (R * 1.18 + l), 0));
    }
    const dial = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(ticks), new THREE.LineBasicMaterial({ color: GOLD, transparent: true, opacity: 0, depthWrite: false }));
    const glow = new THREE.Sprite(additive(this.glow, '#ffb44a', 0));
    glow.scale.setScalar(R * 6);
    this.portalParts = { ring, ring2, dial, glow };
    // dust falling into the eye
    this.inflow = dustDisc({ n: this.mobile ? 3000 : 7000, inner: 10, outer: R * 2.4, arms: 4, wind: 3.4, thick: 2, size: [1, 3.4], seed: 17, spin: -1.6 });
    this.inflow.pts.rotation.x = Math.PI / 2;
    g.add(glow, this.inflow.pts, disk, ring, ring2, dial);

    // the beam rising from the portal
    this.beamU = { uRise: { value: 0 }, uOpacity: { value: 0 }, uTime: { value: 0 } };
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(140, 1400), shader({ uniforms: this.beamU, vertexShader: PORTAL_VS, fragmentShader: BEAM_FS, blending: THREE.AdditiveBlending }));
    // the beam rises from the portal's crown, clear of the copy in the eye
    beam.position.set(0, 18 + R + 700, Z.portal - 10);
    this.beam = beam;
    this.group.add(g, beam);
  }

  /** the label point above planet k (world space) */
  planetLabel(k) {
    return this.planets[k]?.label;
  }

  /**
   * @param {number} time
   * @param {THREE.Camera} camera
   * @param {object} pose  hero, missions, archive, portal, open, beam, beamFade, spread, px (dpr)
   */
  update(time, camera, pose) {
    const px = pose.px || 1;
    // nebulae
    for (const s of this.clouds) {
      s.material.opacity = s.userData.base * pose.nebula;
      s.material.rotation += s.userData.spin * 0.016;
      s.visible = s.material.opacity > 0.004;
    }

    // core + disc + gallery
    const h = pose.hero;
    this.core.visible = h > 0.01;
    const breathe = 1 + Math.sin(time * 0.6) * 0.04;
    for (const c of this.coreGlows) c.s.material.opacity = c.base * h * breathe;
    for (const pop of this.pops) {
      pop.u.uTime.value = time;
      pop.u.uPx.value = px;
      pop.u.uOpacity.value = h;
    }
    this.laneU.uTime.value = time;
    this.laneU.uOpacity.value = h;
    for (const nb of this.nebulaSheets) {
      nb.userData.u.uTime.value = time;
      nb.userData.u.uOpacity.value = nb.userData.base * h * pose.nebula;
      nb.quaternion.copy(camera.quaternion);
      nb.rotateZ(nb.userData.rot + time * 0.004);
    }

    // the screens ride the galaxy's disc: the spiral turns slowly and each screen
    // keeps facing the viewer. Spread opens it as the camera dives in.
    const spread = pose.spread || 0;
    const tv = this.tv || (this.tv = new THREE.Vector3());
    const tp = this.tp || (this.tp = new THREE.Vector3());
    for (const m of this.screens) {
      // the texture cache may hand back a poster that loads without our callback: fit it once it has
      if (!m.userData.fitted) this.fitScreen(m, m.userData.u.uMap.value.image);
      const d = m.userData;
      const a = d.a0 + time * d.speed;
      const r = d.r * (1 + spread * 0.8);
      tv.set(Math.cos(a) * r, d.y + Math.sin(time * 0.5 + d.bob) * 5, Math.sin(a) * r).applyEuler(this.tilt.rotation);
      m.position.copy(tv).add(this.core.position);
      // flat, square to the viewer, full colour: the work shown as it is
      m.quaternion.copy(camera.quaternion);
      const front = 0.5 + 0.5 * Math.sin(a);
      d.u.uDim.value = 1;
      const sp = tp.copy(m.position).project(camera);
      const mask = clamp((0.62 - Math.abs(sp.x)) / 0.18) * clamp((0.12 - sp.y) / 0.2) * clamp((sp.y + 0.95) / 0.1) * (pose.mask ?? 0);
      // opaque, except behind the hero copy, where a card fades out completely (no ghosts)
      d.u.uOpacity.value = h * (1 - mask);
      d.u.uSheen.value = ((time * 0.35 + d.sheen) % 4) - 1;
      m.visible = h > 0.01;
      // drawn after the galaxy (its dust lane must not darken the cards), near over far
      m.renderOrder = 20 + Math.round(front * 10);
    }

    // planets
    const pm = pose.missions;
    for (const [k, p] of this.planets.entries()) {
      // the planet in focus at full strength, the others dimmed (f0..f2 blend during flights)
      const on = pm * (0.1 + 0.9 * (pose[`f${k}`] ?? 1));
      p.g.visible = on > 0.01;
      if (!p.g.visible) continue;
      p.u.uTime.value = time;
      p.u.uOpacity.value = on;
      p.u.uScan.value = (time * 0.12 + p.phase) % 1.4 - 0.2;
      p.body.rotation.y = time * 0.04 + p.phase;
      p.haloU.uOpacity.value = 0.9 * on;
      p.ringU.uTime.value = time;
      p.ringU.uOpacity.value = on;
      p.track.material.opacity = 0.3 * on;
      p.back.material.opacity = 0.22 * on;
      const ma = time * 0.22 + p.phase;
      p.moonG.position.set(Math.cos(ma) * PLANET_R * 2.75, 0, Math.sin(ma) * PLANET_R * 2.75);
      // the label sits on the inner upper limb (toward the screen centre)
      p.label.set(-p.copySide * PLANET_R * 0.62, PLANET_R * 1.16, 0).add(p.g.position);
    }

    // archive galaxy
    const ar = pose.archive;
    this.galaxy.visible = ar > 0.01;
    this.far.u.uTime.value = time;
    this.far.u.uPx.value = px;
    this.far.u.uOpacity.value = ar * 0.85;
    this.galaxyGlow.material.opacity = 0.35 * ar;

    // portal + beam
    const po = pose.portal;
    const open = clamp(pose.open || 0);
    this.portal.visible = po > 0.01;
    this.portalU.uTime.value = time;
    this.portalU.uOpen.value = 0.08 + open * 0.92;
    this.portalU.uOpacity.value = po * (0.35 + open * 0.65);
    const { ring, ring2, dial, glow } = this.portalParts;
    ring.material.opacity = po * (0.35 + open * 0.65);
    ring2.material.opacity = po * 0.35 * open;
    dial.material.opacity = po * 0.45 * open;
    dial.rotation.z = -time * 0.05;
    ring2.rotation.z = time * 0.08;
    glow.material.opacity = po * (0.06 + open * 0.16);
    this.inflow.u.uTime.value = time;
    this.inflow.u.uPx.value = px;
    this.inflow.u.uOpacity.value = po * open;
    const fade = pose.beamFade ?? 1;
    this.beamU.uTime.value = time;
    this.beamU.uRise.value = (pose.beam || 0) * 1.25;
    this.beamU.uOpacity.value = Math.min(1, (pose.beam || 0) * 3) * po * fade;
    this.beam.visible = (pose.beam || 0) > 0.01 && fade > 0.01;
  }
}
