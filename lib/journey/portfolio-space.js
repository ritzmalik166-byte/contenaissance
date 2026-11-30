import * as THREE from 'three';
import { rand, glowTexture, smooth, clamp } from './util';

/* =====================================================
   DEEP SPACE — the portfolio page's world (Chapter 03,
   "The Missions"). The camera travels down -z through it:
   - a bright guiding star with a lens-flare cross (hero)
   - constellations, one per discipline, labelled in HTML
   - soft nebulae in violet, blue, rose and gold
   - one plotted star per featured mission, a dotted course
     line threading them
   - at the end of the archive, a launch beam rising from a
     golden horizon: "your brand could be our next mission"
   Everything is sprites / points / lines: light to draw.
===================================================== */

// where things sit along the flight (z grows negative)
export const Z = {
  star: -480,
  constellations: -170,
  missions: [-900, -1420, -1940],
  archive: -2600,
  beam: -3700,
};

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
    const al = 0.05 + rand(seed * 13 + i) * 0.09;
    grd.addColorStop(0, `rgba(255,255,255,${al})`);
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, size, size);
  }
  // keep the edge clean so sprites never show a square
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

/** a thin horizontal streak (the flare's cross arms) */
function streakTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 32;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 512, 0);
  grd.addColorStop(0, 'rgba(255,255,255,0)');
  grd.addColorStop(0.5, 'rgba(255,255,255,1)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 15, 512, 2);
  const v = g.createLinearGradient(0, 0, 0, 32);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(0.5, 'rgba(0,0,0,1)');
  v.addColorStop(1, 'rgba(0,0,0,0)');
  g.globalCompositeOperation = 'destination-in';
  g.fillStyle = v;
  g.fillRect(0, 0, 512, 32);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const additive = (map, color, opacity = 1) =>
  new THREE.SpriteMaterial({ map, color: new THREE.Color(color), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity });

/** a star with halo and cross arms; scale with `size` */
function makeFlare({ size = 1, halo = '#ffc9a8', arms = true, glow, streak }) {
  const g = new THREE.Group();
  const core = new THREE.Sprite(additive(glow, '#ffffff', 1));
  core.scale.setScalar(6 * size);
  const inner = new THREE.Sprite(additive(glow, '#fff2dc', 0.9));
  inner.scale.setScalar(18 * size);
  const haloS = new THREE.Sprite(additive(glow, halo, 0.42));
  haloS.scale.setScalar(150 * size);
  g.add(haloS, inner, core);
  if (arms) {
    const h = new THREE.Sprite(additive(streak, '#fff1e0', 0.85));
    h.scale.set(300 * size, 6 * size, 1);
    const v = new THREE.Sprite(additive(streak, '#fff1e0', 0.75));
    v.material.rotation = Math.PI / 2;
    v.scale.set(230 * size, 6 * size, 1);
    g.add(h, v);
  }
  g.userData.parts = g.children.map((s) => ({ s, base: s.material.opacity }));
  return g;
}

const BEAM_VS = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const BEAM_FS = /* glsl */ `
  uniform float uRise;
  uniform float uOpacity;
  uniform float uTime;
  uniform vec3 uColor;
  varying vec2 vUv;
  void main() {
    float x = abs(vUv.x - 0.5) * 2.0;
    float core = exp(-x * x * 1400.0);
    float glow = exp(-x * x * 34.0) * 0.4;
    // the beam grows upward; its tip is soft
    float tip = smoothstep(uRise, uRise - 0.22, vUv.y);
    float base = smoothstep(0.0, 0.03, vUv.y);
    float shimmer = 0.88 + 0.12 * sin(vUv.y * 40.0 - uTime * 3.0);
    float a = (core * 1.3 + glow * shimmer) * tip * base * uOpacity;
    vec3 col = mix(uColor, vec3(1.0, 0.97, 0.9), clamp(core * 1.4, 0.0, 1.0));
    gl_FragColor = vec4(col * a, 1.0);
  }
`;

export class DeepSpace {
  constructor({ mobile, constellations = [] }) {
    this.mobile = mobile;
    this.group = new THREE.Group();
    this.glow = glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.22)', 256);
    this.streak = streakTexture();
    this.ready = true;

    this.buildNebulae();
    this.buildHeroStar();
    this.buildConstellations(constellations);
    this.buildMissionStars();
    this.buildCourse();
    this.buildBeam();
  }

  buildNebulae() {
    // every stretch of the flight has its own palette, so the sky changes as you scroll
    const ZONES = [
      // kept deliberately dark: the page should read as black space with faint colour, never blue
      { z: -600, c: ['#3a2a48', '#4a2a38', '#4a3620', '#22203a'] }, // hero: plum, rose, bronze
      { z: -1160, c: ['#18283a', '#2a2a34', '#3a2c1e', '#1c1c2a'] }, // mission 1: slate + bronze
      { z: -1680, c: ['#3e1c26', '#2e1a30', '#4a2a1c', '#221420'] }, // mission 2: wine
      { z: -2250, c: ['#1a2a24', '#2a2a1c', '#3a2a1a', '#1a1e24'] }, // mission 3: deep moss
      { z: -3200, c: ['#121218', '#18141c', '#14161a', '#1a1612'] }, // archive: near black
      { z: -Infinity, c: ['#4a3014', '#4a2616', '#3a2010', '#40321a'] }, // finale: ember
    ];
    const pal = (z) => ZONES.find((q) => z > q.z).c;
    const N = this.mobile ? 22 : 44;
    const texs = [0, 1, 2, 3].map((k) => cloudTexture(k + 1));
    this.clouds = [];
    for (let i = 0; i < N; i++) {
      const side = i % 2 ? 1 : -1;
      const z = 60 - (i / N) * 3900 - rand(i * 3.1) * 80;
      const cs = pal(z);
      const m = additive(texs[i % 4], cs[i % cs.length], 0);
      const s = new THREE.Sprite(m);
      s.position.set(side * (90 + rand(i * 1.7) * 330), (rand(i * 2.3) - 0.5) * 300, z);
      s.scale.setScalar(260 + rand(i * 4.1) * 380);
      m.rotation = rand(i * 5.9) * Math.PI;
      s.userData.base = 0.22 + rand(i * 6.7) * 0.2;
      s.userData.spin = (rand(i * 8.1) - 0.5) * 0.04;
      this.group.add(s);
      this.clouds.push(s);
    }
    // a big coloured glow behind each mission's star: each mission reads as its own region
    Z.missions.forEach((z, k) => {
      const b = new THREE.Sprite(additive(texs[k % 4], ['#3a3020', '#4a2030', '#26302a'][k], 0));
      b.position.set((k % 2 === 0 ? 1 : -1) * 140, 40, z - 260);
      b.scale.setScalar(900);
      b.userData.base = 0.35;
      this.group.add(b);
      this.clouds.push(b);
    });
    // a warm bloom behind the guiding star (the hero's pink-gold haze)
    const bloom = new THREE.Sprite(additive(this.glow, '#e8c4c0', 0));
    bloom.position.set(0, 27, Z.star - 10);
    bloom.scale.setScalar(260);
    bloom.userData.base = 0.55;
    bloom.userData.breathe = true;
    this.group.add(bloom);
    this.clouds.push(bloom);
  }

  buildHeroStar() {
    this.heroStar = makeFlare({ size: 1, glow: this.glow, streak: this.streak });
    this.heroStar.position.set(0, 27, Z.star);
    this.group.add(this.heroStar);
  }

  /** constellations: [{ code, pts: [[x, y], …], at: [x, y] }] in hero-view units */
  buildConstellations(list) {
    this.constellations = list.map((c) => {
      const g = new THREE.Group();
      g.position.set(c.at[0], c.at[1], Z.constellations);
      const pts = c.pts.map(([x, y]) => new THREE.Vector3(x, y, 0));
      const lines = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: 0xe9b949, transparent: true, opacity: 0, depthWrite: false }),
      );
      const stars = new THREE.Points(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.PointsMaterial({ size: 7.5, map: this.glow, color: 0xfffaf0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
      );
      g.add(lines, stars);
      this.group.add(g);
      // the label sits on the constellation's first star
      lines.geometry.setDrawRange(0, 0);
      const li = c.li ?? 0;
      return { g, lines, stars, n: pts.length, at: c.at, p0: pts[li].clone(), label: pts[li].clone().add(g.position) };
    });
  }

  /** narrow screens: pull the constellations in and shrink them so they stay in view */
  fit(fx) {
    for (const c of this.constellations) {
      const s = fx < 1 ? 0.65 : 1;
      c.g.position.set(c.at[0] * fx, c.at[1] * (fx < 1 ? 1.25 : 1), Z.constellations);
      c.g.scale.setScalar(s);
      c.label.copy(c.p0).multiplyScalar(s).add(c.g.position);
    }
  }

  buildMissionStars() {
    this.missionStars = Z.missions.map((z, k) => {
      const textSide = k % 2 === 0 ? 1 : -1;
      const f = makeFlare({ size: 0.42, halo: ['#ffcf8a', '#9fb4ff', '#ffb38a'][k % 3], glow: this.glow, streak: this.streak });
      f.position.set(textSide * 92, 58, z - 150);
      this.group.add(f);
      return f;
    });
  }

  // the plotted course: a dotted line weaving past every mission star
  buildCourse() {
    const P = [
      [-40, -30, 40],
      [30, 10, Z.star + 100],
      [-60, 30, Z.missions[0] - 150],
      [80, 50, Z.missions[1] - 150],
      [-90, 40, Z.missions[2] - 150],
      [20, -10, Z.archive],
      [0, 20, Z.beam + 200],
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z));
    const curve = new THREE.CatmullRomCurve3(P);
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(curve.getPoints(600)),
      new THREE.LineDashedMaterial({ color: 0xe9d6a8, dashSize: 3, gapSize: 7, transparent: true, opacity: 0.22, depthWrite: false }),
    );
    line.computeLineDistances();
    this.course = line;
    this.group.add(line);
  }

  buildBeam() {
    const g = new THREE.Group();
    g.position.set(0, 0, Z.beam);
    const H = 210;
    this.beamU = { uRise: { value: 0 }, uOpacity: { value: 1 }, uTime: { value: 0 }, uColor: { value: new THREE.Color('#e9b949') } };
    const beam = new THREE.Mesh(
      new THREE.PlaneGeometry(70, H),
      new THREE.ShaderMaterial({ uniforms: this.beamU, vertexShader: BEAM_VS, fragmentShader: BEAM_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    beam.position.y = -96 + H / 2;
    this.horizon = new THREE.Sprite(additive(this.glow, '#d9a24a', 0));
    this.horizon.position.set(0, -92, 0);
    this.horizon.scale.set(560, 170, 1);
    this.horizonWide = new THREE.Sprite(additive(this.glow, '#8a5a22', 0));
    this.horizonWide.position.set(0, -110, -10);
    this.horizonWide.scale.set(1100, 260, 1);
    this.tip = makeFlare({ size: 0.36, arms: false, halo: '#ffe2b0', glow: this.glow, streak: this.streak });
    g.add(this.horizonWide, this.horizon, beam, this.tip);
    this.beam = { g, H, base: -96 };
    this.group.add(g);

    // launch: sparks streaming up the beam and shockwave rings rolling out over the horizon
    const NS = this.mobile ? 160 : 420;
    const sp = new Float32Array(NS * 3);
    this.sparkSeed = new Float32Array(NS);
    for (let i = 0; i < NS; i++) this.sparkSeed[i] = rand(i * 2.37);
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.sparks = new THREE.Points(
      sg,
      new THREE.PointsMaterial({ size: 2.2, map: this.glow, color: 0xffd58a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    this.sparks.frustumCulled = false;
    g.add(this.sparks);
    this.waves = [0, 1, 2].map(() => {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(0.92, 1, 128),
        new THREE.MeshBasicMaterial({ color: 0xffcf7a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
      );
      m.rotation.x = -Math.PI / 2;
      m.position.y = this.beam.base + 2;
      g.add(m);
      return m;
    });
  }

  /**
   * @param {object} s  nebula / stars / constellations / beam 0..1 (from the pose)
   */
  update(time, camera, { nebula = 1, constellation = 0, missions = 1, course = 1, beam = 0, hero = 1, beamFade = 1 } = {}) {
    for (const c of this.clouds) {
      if (c.userData.spin) c.material.rotation += c.userData.spin * 0.016;
      if (c.userData.breathe) c.scale.setScalar(260 * (1 + Math.sin(time * 0.6) * 0.06));
      // fade clouds right in front of the lens (we fly through them)
      const d = camera.position.distanceTo(c.position);
      c.material.opacity = c.userData.base * nebula * smooth(clamp((d - 70) / 260));
      c.visible = c.material.opacity > 0.004;
    }
    const tw = 0.92 + Math.sin(time * 1.7) * 0.05 + Math.sin(time * 4.3) * 0.03;
    for (const { s, base } of this.heroStar.userData.parts) s.material.opacity = base * hero * tw;
    this.heroStar.visible = hero > 0.01;
    this.constellations.forEach((c, i) => {
      const k = constellation * (0.75 + 0.25 * Math.sin(time * 0.8 + i * 2));
      c.lines.material.opacity = 0.5 * constellation;
      // the lines trace from star to star after load, one constellation after another
      const d = clamp((time - 0.8 - i * 0.5) / 1.6);
      c.lines.geometry.setDrawRange(0, Math.ceil(smooth(d) * c.n));
      c.stars.material.opacity = k;
      c.g.visible = constellation > 0.01;
    });
    this.missionStars.forEach((f, i) => {
      const t = 0.9 + Math.sin(time * 2.1 + i) * 0.1;
      for (const { s, base } of f.userData.parts) s.material.opacity = base * missions * t;
      f.visible = missions > 0.01;
    });
    this.course.material.opacity = 0.22 * course;
    this.course.visible = course > 0.01;

    // the launch beam rises with the finale
    this.beamU.uTime.value = time;
    this.beamU.uRise.value = beam * 1.05;
    this.beamU.uOpacity.value = Math.min(1, beam * 3) * beamFade;
    this.horizon.material.opacity = 0.75 * smooth(clamp(beam * 2)) * beamFade;
    this.horizonWide.material.opacity = 0.4 * smooth(clamp(beam * 2)) * beamFade;
    // sparks rise from the base to the beam's current tip, drifting outward a little
    const top = this.beam.H * Math.min(1, beam * 1.05);
    const pa = this.sparks.geometry.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      const sd = this.sparkSeed[i];
      const t = (time * (0.25 + sd * 0.35) + sd * 7) % 1;
      const a = sd * 97;
      const r = (1 - t) * 1.5 + t * t * (6 + sd * 18);
      pa.setXYZ(i, Math.cos(a) * r, this.beam.base + t * top, Math.sin(a) * r);
    }
    pa.needsUpdate = true;
    this.sparks.material.opacity = 0.85 * smooth(clamp(beam * 3)) * beamFade;
    this.waves.forEach((w, k) => {
      const t = (time * 0.33 + k / 3) % 1;
      w.scale.setScalar(10 + t * 360);
      w.material.opacity = (1 - t) * (1 - t) * 0.5 * smooth(clamp(beam * 2)) * beamFade;
    });
    this.tip.position.y = this.beam.base + this.beam.H * Math.min(1, beam * 1.05) - 4;
    for (const { s, base } of this.tip.userData.parts) s.material.opacity = base * smooth(clamp(beam * 4)) * beamFade;
    this.beam.g.visible = beam > 0.001;
  }

  constellationLabel(i) {
    return this.constellations[i]?.label;
  }
}
