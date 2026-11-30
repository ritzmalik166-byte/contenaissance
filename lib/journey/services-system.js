import * as THREE from 'three';
import { tex, rand, glowTexture } from './util';
import { Earth, R as ER } from './earth';

/* =====================================================
   SOLAR SYSTEM — the services page's world.
   One gold sun, a spiral dust disc, thin orbit rings and
   six real planets (NASA-based maps via Solar System Scope,
   see /public/textures/space/CREDITS.md), one per service.
   The planets are lit by the sun itself (a point light at
   the centre), so every close-up has a real terminator.
===================================================== */

const P = '/textures/space/planets';

// visit order = service order. a = orbit radius, th = angle on the orbit
// close-up framing: swing = how far round from the sun the camera looks
// (larger = more night side), dist = camera distance in radii
export const SYSTEM = [
  { map: 'mars_1k', r: 7, rim: '#ff9a6a', a: 74, th: 2.75 },
  { map: 'neptune_1k', r: 8.5, rim: '#7fb2ff', a: 134, th: 6.1 },
  { map: 'jupiter_1k', r: 12, rim: '#f3d2a2', a: 198, th: 1.75 },
  { map: 'venus_1k', r: 8, rim: '#ffd9a0', a: 104, th: 3.9 },
  { map: 'saturn_1k', r: 9, rim: '#f0d9a8', a: 166, th: 5.0, ring: true, dist: 4 },
  // Earth is shown on its night side: city lights, a lit limb
  { earth: true, r: 8.5, rim: '#8fb8ff', a: 236, th: 2.55, swing: 1.8, dist: 2.35 },
];
export const DISC_R = 290;

const RIM_VS = /* glsl */ `
  varying vec3 vN;
  varying vec3 vW;
  void main() {
    vN = normalize(mat3(modelMatrix) * normal);
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const RIM_FS = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uSun;
  uniform float uOpacity;
  varying vec3 vN;
  varying vec3 vW;
  void main() {
    // back faces of a slightly larger shell: bright at the limb, fading outward,
    // and only on the side the sun lights
    vec3 N = normalize(vN);
    vec3 V = normalize(cameraPosition - vW);
    float f = abs(dot(N, V));
    float lit = 0.06 + 0.94 * smoothstep(-0.45, 0.55, dot(N, normalize(uSun - vW)));
    float a = pow(f, 1.4) * 1.6 * lit * uOpacity;
    gl_FragColor = vec4(uColor * a, 1.0);
  }
`;

const DISC_VS = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aR;
  uniform float uTime;
  uniform float uPx;
  uniform float uOpacity;
  varying vec3 vColor;
  varying float vA;
  void main() {
    // differential rotation: the inner disc turns faster than the rim
    float ang = uTime * 0.9 / (aR * 0.05 + 2.0);
    float c = cos(ang);
    float s = sin(ang);
    vec3 p = vec3(position.x * c - position.z * s, position.y, position.x * s + position.z * c);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float d = -mv.z;
    gl_PointSize = min(aSize * uPx * (240.0 / d), 9.0 * uPx);
    vColor = aColor;
    // fade dust right in front of the lens (close-ups sit inside the disc)
    vA = uOpacity * smoothstep(60.0, 160.0, d);
  }
`;
// the galaxy's diffuse light: a flat disc in the orbital plane, drawn procedurally —
// hot core, hazy gold band, two-armed blue ring, broken up by noise (dust, clumps)
const GLOW_VS = /* glsl */ `
  varying vec2 vP;
  void main() {
    vP = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const GLOW_FS = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  varying vec2 vP;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int k = 0; k < 5; k++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
    return v;
  }
  void main() {
    float r = length(vP);
    float ang = atan(vP.y, vP.x) - uTime * 0.9 / (r * 0.05 + 2.0);
    // logarithmic two-armed spiral
    float arms = pow(0.5 + 0.5 * cos(2.0 * (ang - log(max(r, 1.0)) * 2.1)), 2.0);
    vec2 q = vec2(cos(ang), sin(ang)) * r;
    float n = fbm(q * 0.022 + 3.1);
    float clump = fbm(q * 0.06 - 1.7);
    // dust: the noise carves darker lanes through every band
    float dust = smoothstep(0.32, 0.7, n);
    float core = exp(-r / 16.0) * 2.2 + exp(-r / 42.0) * 0.6;
    float band = exp(-pow((r - 64.0) / 26.0, 2.0)) * (0.55 + 0.45 * clump) * dust;
    float ring = exp(-pow((r - 150.0) / 58.0, 2.0)) * (0.25 + 0.75 * arms) * (0.4 + 0.6 * clump) * dust;
    float halo = exp(-r / 160.0) * 0.08;
    vec3 col = vec3(1.0, 0.93, 0.78) * core
             + vec3(1.0, 0.76, 0.42) * band * 0.75
             + vec3(0.5, 0.56, 1.0) * ring * 0.95
             + vec3(0.6, 0.62, 0.9) * halo;
    float edge = 1.0 - smoothstep(250.0, 300.0, r);
    gl_FragColor = vec4(col * uOpacity * edge, 1.0);
  }
`;

const DISC_FS = /* glsl */ `
  varying vec3 vColor;
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    a = a * a * vA;
    if (a < 0.003) discard;
    gl_FragColor = vec4(vColor, a);
    #include <colorspace_fragment>
  }
`;

export class SolarSystem {
  constructor({ mobile }) {
    this.mobile = mobile;
    this.group = new THREE.Group();
    // a gentle tilt so the disc reads as a diagonal sweep, not a flat plate
    this.group.rotation.set(0.04, 0, 0.3);
    this.orbitT = 0;
    this.hover = -1;
    this.hoverK = new Array(SYSTEM.length).fill(0);
    this.loaded = 0;

    this.buildSun();
    this.buildGlow();
    this.buildDisc();
    this.buildRings();
    this.buildPlanets();
    this.buildBelt();
    this.buildFar();
  }

  buildSun() {
    this.sun = new THREE.Group();
    this.core = new THREE.Mesh(new THREE.SphereGeometry(7, 48, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff1cf'), toneMapped: false }));
    const glow = glowTexture('rgba(255,240,205,1)', 'rgba(255,196,96,0.3)', 256);
    this.glowA = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.95 }));
    this.glowA.scale.set(70, 34, 1);
    this.glowB = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: 0xffb867, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.35 }));
    this.glowB.scale.setScalar(230);
    this.light = new THREE.PointLight(0xfff1dc, 2.6, 0, 0);
    this.sun.add(this.core, this.glowA, this.glowB, this.light);
    this.ambient = new THREE.AmbientLight(0x7a8296, 0.22);
    this.group.add(this.sun, this.ambient);
  }

  /* the galaxy disc, built in bands like a real barred spiral seen at an angle:
     a bright, slightly elongated core · a dense gold inner band · a darker gap ·
     a clumpy blue-violet outer ring that follows two arms · a faint halo */
  buildDisc() {
    const N = this.mobile ? 34000 : 96000;
    const pos = new Float32Array(N * 3);
    const col = new Float32Array(N * 3);
    const size = new Float32Array(N);
    const rr = new Float32Array(N);
    const C = (h) => new THREE.Color(h);
    const CORE = [C('#fff6e2'), C('#ffe2a6'), C('#ffd48a')];
    const BAND = [C('#ffe6b4'), C('#f6c77e'), C('#fff1d2'), C('#e8b062')];
    const OUTER = [C('#8d9bff'), C('#c4caff'), C('#eef0ff'), C('#6f7ce6'), C('#a996ff')];
    const gauss = (i) => (rand(i) + rand(i + 0.31) + rand(i + 0.67) - 1.5) / 1.5; // ~N(0, 0.33)
    const c = new THREE.Color();
    for (let i = 0; i < N; i++) {
      const t = rand(i * 1.13 + 0.2);
      let r;
      let pal;
      let bright;
      let sz;
      if (t < 0.14) {
        // core / bar
        r = Math.pow(rand(i * 2.7), 1.8) * 42;
        pal = CORE;
        bright = 0.9 + rand(i * 5.1) * 0.5;
        sz = 0.8;
      } else if (t < 0.42) {
        // gold inner band
        r = 46 + gauss(i * 3.3) * 22 + 20;
        pal = BAND;
        bright = 0.55 + rand(i * 5.3) * 0.55;
        sz = 0.85;
      } else if (t < 0.47) {
        // the darker gap
        r = 92 + rand(i * 3.9) * 18;
        pal = OUTER;
        bright = 0.25 + rand(i * 5.7) * 0.3;
        sz = 0.7;
      } else if (t < 0.93) {
        // outer ring
        r = 112 + Math.abs(gauss(i * 4.4)) * 80;
        pal = OUTER;
        bright = 0.95 + rand(i * 6.1) * 0.8;
        sz = 0.75;
      } else {
        // halo
        r = 200 + rand(i * 4.8) * (DISC_R - 200 + 40);
        pal = OUTER;
        bright = 0.18 + rand(i * 6.7) * 0.3;
        sz = 0.7;
      }
      r = Math.max(0.5, r);
      // two arms: angles bunch around the arm curve, more loosely further out
      const arm = i % 2;
      const loose = r < 45 ? Math.PI : 0.55 + (r / DISC_R) * 0.9;
      let a = arm * Math.PI + r * 0.028 + gauss(i * 7.7) * loose * 2.2;
      if (t < 0.14) a = rand(i * 8.3) * Math.PI * 2;
      // the core is a short bar, not a ball
      const bar = t < 0.14 ? 1.6 : 1;
      const y = gauss(i * 9.1) * (1.2 + r * 0.012) * (t < 0.14 ? 2.4 : 1);
      pos.set([Math.cos(a) * r * bar, y, Math.sin(a) * r], i * 3);
      c.copy(pal[i % pal.length]).multiplyScalar(bright);
      col.set([c.r, c.g, c.b], i * 3);
      // mostly fine grains, the odd bright star
      // sized to read as a dense glowing band from the overview distance
      size[i] = sz * 2.3 * (0.8 + rand(i * 3.3) * 0.7) + (rand(i * 12.9) > 0.985 ? 3.5 : 0);
      rr[i] = r;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    g.setAttribute('aR', new THREE.BufferAttribute(rr, 1));
    this.discU = { uTime: { value: 0 }, uPx: { value: 1 }, uOpacity: { value: 1 } };
    this.disc = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.discU, vertexShader: DISC_VS, fragmentShader: DISC_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.disc.frustumCulled = false;
    this.group.add(this.disc);
  }

  buildGlow() {
    this.glowU = { uTime: { value: 0 }, uOpacity: { value: 1 } };
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(620, 620, 1, 1),
      new THREE.ShaderMaterial({ uniforms: this.glowU, vertexShader: GLOW_VS, fragmentShader: GLOW_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    );
    m.rotation.x = -Math.PI / 2; // lie in the orbital plane
    m.renderOrder = -1;
    this.glowDisc = m;
    this.group.add(m);
    // a soft key light from the camera's side for the overview (real shading, not flat fill)
    this.key = new THREE.DirectionalLight(0xfff4e8, 0);
    this.group.add(this.key, this.key.target);
  }

  buildRings() {
    this.rings = new THREE.Group();
    const radii = [...SYSTEM.map((p) => p.a), 270, 312, 362, 424, 500];
    this.ringMats = radii.map((r, i) => {
      const pts = [];
      for (let k = 0; k < 256; k++) {
        const a = (k / 256) * Math.PI * 2;
        pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
      }
      const m = new THREE.LineBasicMaterial({ color: i < SYSTEM.length ? 0xe9b949 : 0xcfc7b6, transparent: true, opacity: 0, depthWrite: false });
      m.base = i < SYSTEM.length ? 0.26 : 0.12 - (i - SYSTEM.length) * 0.015;
      this.rings.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), m));
      return m;
    });
    this.group.add(this.rings);
  }

  buildPlanets() {
    const seg = this.mobile ? 56 : 96;
    this.planets = SYSTEM.map((w, i) => {
      const g = new THREE.Group();
      let body;
      let earth = null;
      if (w.earth) {
        earth = new Earth({ mobile: this.mobile });
        earth.group.scale.setScalar(w.r / ER);
        body = earth.surface;
        g.add(earth.group);
      } else {
        body = new THREE.Mesh(
          new THREE.SphereGeometry(w.r, seg, seg / 2),
          new THREE.MeshStandardMaterial({
            map: tex(`${P}/${w.map}.webp`, { aniso: 8, onLoad: () => this.loaded++ }),
            roughness: 1,
            metalness: 0,
          }),
        );
        body.rotation.z = 0.18 + rand(i) * 0.25;
        g.add(body);
        const rimU = { uColor: { value: new THREE.Color(w.rim) }, uSun: { value: new THREE.Vector3() }, uOpacity: { value: 1 } };
        const rim = new THREE.Mesh(
          new THREE.SphereGeometry(w.r * 1.07, seg, seg / 2),
          new THREE.ShaderMaterial({ uniforms: rimU, vertexShader: RIM_VS, fragmentShader: RIM_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide }),
        );
        g.add(rim);
        g.userData.rimU = rimU;
      }
      if (w.ring) {
        const inner = w.r * 1.25;
        const outer = w.r * 2.3;
        const rg = new THREE.RingGeometry(inner, outer, 160, 1);
        const pos = rg.attributes.position;
        const uv = rg.attributes.uv;
        for (let k = 0; k < pos.count; k++) {
          const r = Math.hypot(pos.getX(k), pos.getY(k));
          uv.setXY(k, (r - inner) / (outer - inner), 0.5);
        }
        const ring = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ map: tex(`${P}/saturn_ring.webp`), transparent: true, side: THREE.DoubleSide, roughness: 1, depthWrite: false, alphaTest: 0.02 }));
        ring.rotation.x = -Math.PI / 2 + 0.42;
        ring.rotation.y = 0.18;
        g.add(ring);
      }
      this.group.add(g);
      return { g, body, earth, w, world: new THREE.Vector3() };
    });
  }

  /* a field of tumbling rocks drifting along the outer rim (as in the design's foreground) */
  buildBelt() {
    const N = this.mobile ? 140 : 360;
    const geo = new THREE.IcosahedronGeometry(1, 1);
    const pa = geo.attributes.position;
    for (let k = 0; k < pa.count; k++) {
      const v = new THREE.Vector3().fromBufferAttribute(pa, k);
      v.multiplyScalar(0.72 + rand(v.x * 13.1 + v.y * 7.3 + v.z * 3.7) * 0.5);
      pa.setXYZ(k, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ color: 0x8a7a6a, roughness: 0.95, metalness: 0.05, flatShading: true });
    this.belt = new THREE.InstancedMesh(geo, mat, N);
    this.beltData = [];
    for (let i = 0; i < N; i++) {
      const a = rand(i * 3.17) * Math.PI * 2;
      const r = 252 + (rand(i * 5.9) - 0.5) * 46 + (rand(i * 1.3) - 0.5) * 20;
      const big = rand(i * 9.7) > 0.93;
      this.beltData.push({
        a, r,
        y: (rand(i * 2.1) - 0.5) * 14,
        s: big ? 3.2 + rand(i * 4.4) * 3 : 0.7 + Math.pow(rand(i * 6.6), 2) * 2.4,
        spin: new THREE.Vector3(rand(i), rand(i + 1), rand(i + 2)).normalize(),
        w: 0.2 + rand(i * 8.8) * 0.8,
      });
    }
    this.belt.frustumCulled = false;
    this.group.add(this.belt);
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._p = new THREE.Vector3();
    this._s = new THREE.Vector3();
  }

  /* a small, distant companion galaxy hanging off the rim */
  buildFar() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,240,215,1)');
    g.addColorStop(0.12, 'rgba(255,205,160,0.75)');
    g.addColorStop(0.4, 'rgba(150,140,255,0.28)');
    g.addColorStop(1, 'rgba(60,70,200,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 256, 256);
    // faint arms
    x.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 600; k++) {
      const arm = k % 2;
      const t = rand(k * 1.7);
      const a = arm * Math.PI + t * 5 + (rand(k * 3.1) - 0.5) * 0.6;
      const r = 10 + t * 105;
      x.fillStyle = `rgba(${180 + t * 60},${170 + t * 40},255,${0.25 * (1 - t)})`;
      x.beginPath();
      x.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 1 + rand(k) * 2, 0, 7);
      x.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    this.far = new THREE.Mesh(
      new THREE.PlaneGeometry(110, 110),
      new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    );
    this.far.rotation.x = -Math.PI / 2 + 0.25;
    this.far.position.set(150, -20, 320);
    this.group.add(this.far);
  }

  /** true once the first worlds have their surfaces (the intro waits for it) */
  get ready() {
    return this.loaded >= 3;
  }

  /** advance the orbits (t = page progress) and refresh world positions */
  layout(t, time = 0) {
    this.orbitT = t;
    this.group.updateMatrixWorld();
    this.planets.forEach((pl, i) => {
      const { a, th } = pl.w;
      // inner worlds travel further (Kepler-ish), all of them slowly
      // planets orbit on their own (slowly, inner ones faster) and advance further with the scroll
      const ang = th - (t * 0.55 + time * 0.06) * Math.pow(74 / a, 1.5);
      pl.g.position.set(Math.cos(ang) * a, 0, Math.sin(ang) * a);
      pl.g.updateMatrixWorld();
      pl.g.getWorldPosition(pl.world);
    });
  }

  /** world-space centre of planet i */
  planetPos(i) {
    return this.planets[i].world;
  }

  /**
   * planets: 0..1 presence of every world (scroll-driven, e.g. the pull-back);
   * focus: while the camera holds on one world the others step aside
   * (time-eased), so nothing sits behind the copy
   */
  /** fill: extra ambient light (the overview sees the planets' night sides); psize: overview planet scale */
  update(time, camera, px, { disc = 1, rings = 0, glow = 1, planets = 1, focus = -1, fill = 0, psize = 1, core = 0, flight = 0 } = {}) {
    this.ambient.intensity = 0.22 + fill * 0.35;
    // key light: from the camera, a little above and to the left
    this.key.intensity = fill * 2.4;
    this.key.position.copy(camera.position).add(new THREE.Vector3(-120, 160, 0));
    this.glowU.uTime.value = time;
    // the flat glow would slice through a world seen up close: fade it out while holding on one
    const gdt = Math.min(0.1, Math.max(0, time - (this.glowTime ?? time)));
    this.glowTime = time;
    this.glowK = (this.glowK ?? 1) + ((focus < 0 ? 1 : 0) - (this.glowK ?? 1)) * (1 - Math.exp(-gdt * 4));
    this.glowU.uOpacity.value = disc * 0.75 * this.glowK;
    this.glowDisc.visible = this.glowU.uOpacity.value > 0.005;
    this.core.visible = core > 0.5;
    this.discU.uTime.value = time;
    this.discU.uPx.value = px;
    this.discU.uOpacity.value = disc;
    this.disc.visible = disc > 0.01;
    this.ringMats.forEach((m) => (m.opacity = m.base * rings));
    this.rings.visible = rings > 0.01;
    this.glowA.material.opacity = 0.95 * glow;
    this.glowB.material.opacity = 0.35 * glow;
    const sunW = this.sun.getWorldPosition(new THREE.Vector3());
    // frame-rate independent easing (~0.7 s to settle)
    const dt = Math.min(0.1, Math.max(0, time - (this.lastTime ?? time)));
    this.lastTime = time;
    const ease = 1 - Math.exp(-dt * 4.5);
    this.planets.forEach((pl, i) => {
      const show = focus < 0 || focus === i ? 1 : 0;
      pl.present = pl.present === undefined ? show : pl.present + (show - pl.present) * ease;
      const s = planets * pl.present * psize;
      pl.g.scale.setScalar(Math.max(0.001, s));
      pl.g.visible = s > 0.01;
      const k = (this.hoverK[i] += ((this.hover === i ? 1 : 0) - this.hoverK[i]) * 0.06);
      // hover: the world turns a few degrees toward you
      const spin = time * 0.035 + i * 1.7 + k * 0.07;
      if (pl.earth) {
        pl.earth.spin = spin;
        pl.earth.sunDir.copy(sunW).sub(pl.world).normalize();
        pl.earth.update(time, camera.position.distanceTo(pl.world) / pl.g.children[0].scale.x);
      } else {
        pl.body.rotation.y = spin;
        pl.g.userData.rimU.uSun.value.copy(sunW);
        pl.g.userData.rimU.uOpacity.value = 1 + k * 0.5;
      }
    });
    // asteroids tumble along the rim; only in the wide views
    const bv = focus < 0 ? disc * Math.max(0, 1 - flight * 4) : 0;
    this.belt.visible = bv > 0.05;
    if (this.belt.visible) {
      this.beltData.forEach((d, i) => {
        const a = d.a - time * 0.9 / (d.r * 0.05 + 2.0);
        this._p.set(Math.cos(a) * d.r, d.y, Math.sin(a) * d.r);
        this._q.setFromAxisAngle(d.spin, time * d.w + i);
        this._v = this._v || new THREE.Vector3();
        this._v.copy(this._p).applyMatrix4(this.group.matrixWorld);
        const near = THREE.MathUtils.smoothstep(this._v.distanceTo(camera.position), 80, 200);
        this._s.setScalar(Math.max(0.0001, d.s * Math.min(1, bv) * near));
        this.belt.setMatrixAt(i, this._m.compose(this._p, this._q, this._s));
      });
      this.belt.instanceMatrix.needsUpdate = true;
    }
    this.far.visible = focus < 0;
    this.far.material.opacity = 0.9 * disc;
    this.far.rotation.z = time * 0.04;
    const hk = Math.max(...this.hoverK);
    this.light.intensity = 2.6 * (1 + hk * 0.22);
  }
}
