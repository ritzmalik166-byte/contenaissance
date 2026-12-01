import * as THREE from 'three';
import { rand } from './util';

/* =====================================================
   DEEP SPACE — the layer that makes a journey feel like
   travel. Added on top of a page's own world:
   - hyperspace streaks: stars stream past the camera all
     the time, and stretch into warp lines while it flies
     (their speed follows the camera's real velocity)
   - nebula clouds at many depths: evolving colour (in the
     shader), always facing the viewer, so they slide past
     with real parallax as the camera moves
   - distant galaxies: small spirals far out, for scale
===================================================== */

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
    vec3 q = vec3(p * 2.2, uSeed + uTime * 0.015);
    float n1 = fbm(q);
    float n2 = fbm(q * 2.1 + n1 * 1.6 + vec3(0.0, 0.0, 3.7));
    float dens = smoothstep(0.34, 0.82, n1 * 0.8 + n2 * 0.5) * (1.0 - smoothstep(0.45, 1.0, r));
    vec3 col = mix(uA, uB, smoothstep(0.3, 0.7, n2));
    col = mix(col, uC, pow(smoothstep(0.55, 0.95, n1 * n2 * 2.2), 1.5));
    float knots = pow(max(n2 - 0.62, 0.0) * 2.6, 3.0);
    col += vec3(1.0, 0.9, 0.75) * knots;
    gl_FragColor = vec4(col * dens * uOpacity, 1.0);
  }
`;

const PALETTES = [
  ['#10204a', '#4a2a6a', '#e0a060'],
  ['#0c2a3a', '#2a3a7a', '#9fd0ff'],
  ['#2a1020', '#6a2a40', '#ffb080'],
  ['#101830', '#3a2060', '#c07050'],
  ['#0a2224', '#1e4a5a', '#e8c890'],
];

/** a small spiral galaxy drawn once on a canvas */
function galaxyTexture(seed) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const h = 128;
  const core = g.createRadialGradient(h, h, 0, h, h, 46);
  core.addColorStop(0, 'rgba(255,240,215,0.95)');
  core.addColorStop(1, 'rgba(255,200,140,0)');
  g.fillStyle = core;
  g.fillRect(0, 0, 256, 256);
  const arms = 2 + Math.floor(rand(seed) * 2);
  for (let i = 0; i < 1400; i++) {
    const t = Math.pow(rand(seed * 31 + i), 0.8);
    const r = 8 + t * 110;
    const a = (i % arms) * ((Math.PI * 2) / arms) + Math.log(r / 8 + 1) * 2.6 + (rand(seed * 7 + i * 3) - 0.5) * 0.6;
    const x = h + Math.cos(a) * r;
    const y = h + Math.sin(a) * r * 0.45; // seen at an angle
    const blue = rand(seed + i * 1.7) > 0.5;
    g.fillStyle = blue ? `rgba(170,190,255,${0.5 * (1 - t)})` : `rgba(255,225,180,${0.5 * (1 - t)})`;
    g.fillRect(x, y, 1.4, 1.4);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class DeepSpace {
  /**
   * @param {object} o
   * @param {boolean} o.mobile
   * @param {number} o.radius   how far out (from the origin) the clouds and galaxies sit
   * @param {number} o.scale    the size of the streak tunnel and its speed, for worlds built small
   */
  constructor({ mobile, radius = 700, scale = 1 }) {
    this.mobile = mobile;
    this.k = scale;
    const kr = radius / 760; // cloud / galaxy sizes follow the radius
    this.group = new THREE.Group();

    /* nebula clouds, scattered on a thick shell round the world */
    const NC = mobile ? 8 : 16;
    this.clouds = [];
    for (let i = 0; i < NC; i++) {
      const pal = PALETTES[i % PALETTES.length];
      const u = {
        uTime: { value: 0 },
        uOpacity: { value: 0 },
        uSeed: { value: i * 3.7 + 1.1 },
        uA: { value: new THREE.Color(pal[0]) },
        uB: { value: new THREE.Color(pal[1]) },
        uC: { value: new THREE.Color(pal[2]) },
      };
      const size = (380 + rand(i * 5.3) * 520) * kr;
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(size, size),
        new THREE.ShaderMaterial({ uniforms: u, vertexShader: NEBULA_VS, fragmentShader: NEBULA_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
      );
      const th = rand(i * 1.9) * Math.PI * 2;
      const ph = (rand(i * 2.7) - 0.5) * 1.4;
      const r = radius * (0.55 + rand(i * 3.1) * 0.75);
      m.position.set(Math.cos(th) * Math.cos(ph) * r, Math.sin(ph) * r * 0.6, Math.sin(th) * Math.cos(ph) * r);
      m.renderOrder = -6;
      m.userData = { u, base: 0.24 + rand(i * 4.4) * 0.24, spin: rand(i * 6.1) * Math.PI };
      this.clouds.push(m);
      this.group.add(m);
    }

    /* distant galaxies */
    this.galaxies = [];
    for (let i = 0; i < (mobile ? 4 : 7); i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: galaxyTexture(i + 3), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
      const th = rand(i * 9.1 + 2) * Math.PI * 2;
      const r = radius * (1.1 + rand(i * 4.7) * 0.3);
      s.position.set(Math.cos(th) * r, (rand(i * 5.9) - 0.5) * radius * 0.9, Math.sin(th) * r);
      s.scale.setScalar((70 + rand(i * 3.9) * 110) * kr);
      s.material.rotation = rand(i * 7.3) * Math.PI;
      s.renderOrder = -6;
      s.userData.base = 0.5 + rand(i * 2.2) * 0.4;
      this.galaxies.push(s);
      this.group.add(s);
    }

    /* hyperspace streaks: kept in camera space, written to world space each frame */
    const N = mobile ? 320 : 760;
    this.N = N;
    this.local = new Float32Array(N * 3); // head x, y, z (camera space)
    for (let i = 0; i < N; i++) this.seed(i, true);
    this.pos = new Float32Array(N * 6);
    const col = new Float32Array(N * 6);
    for (let i = 0; i < N; i++) {
      const warm = rand(i * 2.9) > 0.7;
      const c = warm ? [1, 0.86, 0.62] : [0.82, 0.88, 1];
      col.set(c, i * 6); // head
      col.set([0, 0, 0], i * 6 + 3); // tail fades out
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.streakMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending });
    this.streaks = new THREE.LineSegments(g, this.streakMat);
    this.streaks.frustumCulled = false;
    this.streaks.renderOrder = 2;
    this.group.add(this.streaks);

    this.v = new THREE.Vector3();
    this.speed = 30;
  }

  /** a new streak somewhere ahead of the camera (anywhere along the tunnel on first fill) */
  seed(i, anywhere) {
    const a = Math.random() * Math.PI * 2;
    const k = this.k;
    const r = (4 + Math.pow(Math.random(), 0.7) * 70) * k;
    this.local[i * 3] = Math.cos(a) * r;
    this.local[i * 3 + 1] = Math.sin(a) * r;
    this.local[i * 3 + 2] = (anywhere ? -8 - Math.random() * 520 : -480 - Math.random() * 60) * k;
  }

  /**
   * @param {number} time
   * @param {number} dt
   * @param {THREE.Camera} camera
   * @param {object} o  camSpeed (world units / s), nebula (0..1), galaxies (0..1)
   */
  update(time, dt, camera, { camSpeed = 0, nebula = 1, galaxies = 1, streaks = 1 } = {}) {
    for (const m of this.clouds) {
      const d = m.userData;
      d.u.uTime.value = time;
      d.u.uOpacity.value = d.base * nebula;
      m.visible = d.u.uOpacity.value > 0.004;
      m.quaternion.copy(camera.quaternion);
      m.rotateZ(d.spin + time * 0.003);
    }
    for (const s of this.galaxies) {
      s.material.opacity = s.userData.base * galaxies;
      s.visible = s.material.opacity > 0.01;
    }

    // a gentle forward drift always; real warp while the camera is moving fast
    // (all in tunnel units: camSpeed is divided by the scale, distances multiplied back)
    const k = this.k;
    const target = 34 + Math.min(camSpeed / k, 1400) * 1.15;
    this.speed += (target - this.speed) * (1 - Math.exp(-dt * 3));
    const warp = Math.min(1, (this.speed - 34) / 600);
    const len = (0.6 + warp * 70) * k;
    const step = this.speed * dt * k;
    const M = camera.matrixWorld;
    const v = this.v;
    const L = this.local;
    for (let i = 0; i < this.N; i++) {
      L[i * 3 + 2] += step;
      if (L[i * 3 + 2] > -6 * k) this.seed(i, false);
      const x = L[i * 3];
      const y = L[i * 3 + 1];
      const z = L[i * 3 + 2];
      v.set(x, y, z).applyMatrix4(M);
      this.pos[i * 6] = v.x;
      this.pos[i * 6 + 1] = v.y;
      this.pos[i * 6 + 2] = v.z;
      v.set(x, y, z - len).applyMatrix4(M);
      this.pos[i * 6 + 3] = v.x;
      this.pos[i * 6 + 4] = v.y;
      this.pos[i * 6 + 5] = v.z;
    }
    this.streaks.geometry.attributes.position.needsUpdate = true;
    this.streakMat.opacity = streaks * (0.45 + warp * 0.5);
    this.streaks.visible = streaks > 0.01;
    return warp;
  }
}
