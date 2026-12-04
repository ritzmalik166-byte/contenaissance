import * as THREE from 'three';
import { tex } from './util';

/* =====================================================
   FILM ORBIT — the AI Brand Films reels as one strip of
   film wrapped round a planet (Mars, on the services page)
   and revolving like a ring.
   - the strip is a band of curved frames (a cylinder round
     the planet), tipped toward the camera like Saturn's
     rings: its near side sweeps across the front of the
     planet, its far side passes BEHIND it (depth-tested)
   - every frame is drawn in the shader: black film base,
     sprocket holes along both edges, a thin gutter, and
     the clip itself (a playing video texture)
   - the band turns slowly on its own and further with the
     scroll; hovering a frame lifts it, clicking plays it
   Videos only load / play while the strip is on screen.
===================================================== */

const UP = new THREE.Vector3(0, 1, 0);
const FRAMES = 10; // frames round the band (the reels repeat to close the loop)
const HEIGHT = 0.42; // band height, as a fraction of its radius

const VS = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vW;
  void main() {
    vUv = uv;
    vN = normalize(mat3(modelMatrix) * normal);
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;
const FS = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uOpacity;
  uniform float uHover;
  uniform float uTime;
  uniform float uFrameAspect; // picture area, width / height
  uniform float uTexAspect;   // the clip, width / height
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vW;
  const float EDGE = 0.16;   // sprocket band, top and bottom
  const float HOLES = 9.0;   // sprocket holes per frame
  float box(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }
  void main() {
    vec2 uv = vUv;
    vec3 base = vec3(0.035, 0.034, 0.036);
    vec3 col = base;
    // film edges: sprocket holes
    if (uv.y < EDGE || uv.y > 1.0 - EDGE) {
      float yb = uv.y < EDGE ? uv.y / EDGE : (uv.y - (1.0 - EDGE)) / EDGE;
      vec2 p = vec2((fract(uv.x * HOLES) - 0.5) * 1.0, (yb - 0.5) * 0.62);
      float d = box(p, vec2(0.2, 0.13), 0.05);
      col = mix(vec3(0.62, 0.6, 0.57), base, smoothstep(-0.006, 0.006, d));
    } else {
      // the picture, inside a thin gutter (u runs right-to-left on the front, so flip it)
      float py = (uv.y - EDGE - 0.025) / (1.0 - 2.0 * EDGE - 0.05);
      float px = 1.0 - (uv.x - 0.025) / 0.95;
      if (px > 0.0 && px < 1.0 && py > 0.0 && py < 1.0) {
        // cover-fit: crop the clip to the frame instead of squashing it
        vec2 t = vec2(px, py);
        if (uTexAspect > uFrameAspect) t.x = 0.5 + (px - 0.5) * uFrameAspect / uTexAspect;
        else t.y = 0.5 + (py - 0.5) * uTexAspect / uFrameAspect;
        vec3 img = texture2D(uMap, t).rgb;
        // a soft vignette and a faint sheen
        vec2 c = vec2(px, py) - 0.5;
        img *= 1.0 - dot(c, c) * 0.5;
        img += vec3(1.0, 0.95, 0.85) * exp(-pow((px + py * 0.4 - fract(uTime * 0.07) * 2.0 + 0.3) * 6.0, 2.0)) * 0.05;
        col = img;
      }
    }
    // the inside of the band (seen above the planet, on the far side) is the film's back
    vec3 V = normalize(cameraPosition - vW);
    float facing = dot(normalize(vN), V);
    if (facing < 0.0) col *= 0.32;
    col *= 0.88 + uHover * 0.25;
    gl_FragColor = vec4(col, uOpacity);
    #include <colorspace_fragment>
  }
`;

/** one curved frame of the band: radius 1, centred on angle 0 (the +x axis), spanning `span` radians */
function frameGeometry(span, cols = 20) {
  const pos = [];
  const nor = [];
  const uv = [];
  const idx = [];
  for (let c = 0; c <= cols; c++) {
    const u = c / cols;
    const t = (u - 0.5) * span;
    const x = Math.cos(t);
    const z = Math.sin(t);
    for (let r = 0; r <= 1; r++) {
      pos.push(x, (r - 0.5) * HEIGHT, z);
      nor.push(x, 0, z);
      uv.push(u, r);
    }
  }
  for (let c = 0; c < cols; c++) {
    const a = c * 2;
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

export class FilmOrbit {
  /**
   * @param {object} o
   * @param {{ preview?: string, full?: string, poster: string }[]} o.reels
   * @param {boolean} o.mobile   phones show the posters (no video decoding)
   */
  constructor({ reels, mobile }) {
    this.reels = reels;
    this.group = new THREE.Group();
    this.group.visible = false;
    this.presence = 0;
    this.hover = -1;
    this.videos = [];

    // one texture per reel (video on desktop, poster on phones)
    const maps = reels.map((r) => {
      let map;
      if (r.preview && !mobile) {
        const v = document.createElement('video');
        v.muted = true;
        v.loop = true;
        v.playsInline = true;
        v.preload = 'none';
        v.crossOrigin = 'anonymous';
        v.poster = r.poster;
        v.dataset.src = r.preview;
        map = new THREE.VideoTexture(v);
        this.videos.push(v);
      } else map = tex(r.poster);
      map.colorSpace = THREE.SRGBColorSpace;
      return map;
    });

    // the band: FRAMES curved frames, edge to edge, with a hair of gap between them
    this.ringSpace = new THREE.Group();
    this.band = new THREE.Group();
    this.ringSpace.add(this.band);
    this.group.add(this.ringSpace);
    const step = (Math.PI * 2) / FRAMES;
    const span = step - 0.006;
    const geo = frameGeometry(span);
    // must match the gutters in FS: 0.95 of the width, (1 - 2·EDGE - 0.05) of the height
    const frameAspect = (span * 0.95) / (HEIGHT * (1 - 2 * 0.16 - 0.05));
    this.frames = Array.from({ length: FRAMES }, (_, i) => {
      const u = { uMap: { value: maps[i % maps.length] }, uOpacity: { value: 0 }, uHover: { value: 0 }, uTime: { value: 0 }, uFrameAspect: { value: frameAspect }, uTexAspect: { value: 9 / 16 } };
      const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: FS, transparent: true, side: THREE.DoubleSide }));
      m.rotation.y = -i * step;
      m.userData = { i, u, k: 0 };
      this.band.add(m);
      return m;
    });

    this.basis = new THREE.Matrix4();
    this.f = new THREE.Vector3();
    this.r = new THREE.Vector3();
    this.n = new THREE.Vector3();
    this.z = new THREE.Vector3();
    this.hit = new THREE.Vector3();
    this.ray = new THREE.Raycaster();
  }

  /** the reel shown in frame i */
  reel(i) {
    return i >= 0 ? this.reels[i % this.reels.length] : null;
  }

  setPlaying(on) {
    if (on === this.playing) return;
    this.playing = on;
    for (const v of this.videos) {
      if (on) {
        if (!v.getAttribute('src')) {
          v.src = v.dataset.src;
          v.load();
        }
        v.play().catch(() => {});
      } else v.pause();
    }
  }

  /**
   * @param {number} time
   * @param {number} dt
   * @param {THREE.Camera} camera
   * @param {THREE.Vector3} center   the planet's world position
   * @param {number} radius          the planet's radius (world units, as drawn)
   * @param {number} show            0..1 target presence
   * @param {number} turn            extra turn (radians), e.g. from the scroll
   */
  update(time, dt, camera, center, radius, show, turn = 0) {
    this.presence += (show - this.presence) * (1 - Math.exp(-dt * 3.2));
    const pr = this.presence;
    this.group.visible = pr > 0.01;
    this.setPlaying(pr > 0.05);
    if (!this.group.visible) return;

    // ring basis: x = camera right, y = up tipped toward the camera, z = toward the camera
    const { f, r, n, z } = this;
    f.copy(camera.position).sub(center).normalize();
    r.crossVectors(UP, f).normalize();
    const tip = 0.32;
    n.copy(UP).multiplyScalar(Math.cos(tip)).addScaledVector(f, Math.sin(tip)).normalize();
    // a slight roll, so the strip crosses the planet on a diagonal (like a reel caught mid-turn)
    r.applyAxisAngle(f, -0.17);
    n.applyAxisAngle(f, -0.17);
    z.crossVectors(r, n).normalize();
    this.basis.makeBasis(r, n, z);

    // the band closes in round the planet as it arrives
    this.ringSpace.position.copy(center);
    this.ringSpace.quaternion.setFromRotationMatrix(this.basis);
    this.ringSpace.scale.setScalar(radius * (1.25 + 0.5 * pr));
    this.band.rotation.y = -(time * 0.14 + turn);

    for (const m of this.frames) {
      const d = m.userData;
      d.k += ((this.hover === d.i ? 1 : 0) - d.k) * (1 - Math.exp(-dt * 8));
      d.u.uHover.value = d.k;
      d.u.uOpacity.value = pr;
      d.u.uTime.value = time;
      // track the clip's real shape once its size is known
      const img = d.u.uMap.value.image;
      const w = img && (img.videoWidth || img.naturalWidth || img.width);
      const h = img && (img.videoHeight || img.naturalHeight || img.height);
      if (w && h) d.u.uTexAspect.value = w / h;
      // a hovered frame lifts a little off the band
      m.scale.set(1 + d.k * 0.06, 1 + d.k * 0.12, 1 + d.k * 0.06);
    }
  }

  /** index of the frame under a screen point (ndc), or -1; parts hidden behind the planet don't count */
  pick(ndc, camera, center, radius) {
    if (!this.group.visible || this.presence < 0.5) return -1;
    this.ray.setFromCamera(ndc, camera);
    const hits = this.ray.intersectObjects(this.frames, false);
    if (!hits.length) return -1;
    const onPlanet = this.ray.ray.intersectSphere(new THREE.Sphere(center, radius), this.hit);
    if (onPlanet && camera.position.distanceTo(onPlanet) < hits[0].distance) return -1;
    return hits[0].object.userData.i;
  }

  dispose() {
    for (const v of this.videos) {
      v.pause();
      v.removeAttribute('src');
      v.load();
    }
  }
}
