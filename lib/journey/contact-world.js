import * as THREE from 'three';
import { Earth, R as ER, latLon } from './earth';
import { glowTexture, smooth, clamp } from './util';

/* =====================================================
   THE LAUNCHPAD — the contact page's world (Chapter 04).
   Home: the same Earth the site's story began with (NASA
   Blue Marble maps, see lib/journey/earth.js), now with
   - a beacon on the studio's base in Noida (a gold point,
     a glow and two pulse rings lying on the surface)
   - a transmission arc: a dashed gold path coming in from
     orbit and landing on the beacon (your message, inbound)
===================================================== */

const UP = new THREE.Vector3(0, 1, 0);

const ARC_VS = /* glsl */ `
  attribute float aT;
  varying float vT;
  void main() {
    vT = aT;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const ARC_FS = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uDraw;
  varying float vT;
  void main() {
    // dashes stream toward the beacon; the path draws itself in with uDraw
    float dash = step(0.45, fract(vT * 46.0 - uTime * 0.9));
    float head = smoothstep(uDraw, uDraw - 0.04, vT);
    float ends = smoothstep(0.0, 0.08, vT);
    float a = (0.35 + 0.65 * dash) * head * ends * uOpacity;
    if (a < 0.01) discard;
    gl_FragColor = vec4(vec3(0.95, 0.76, 0.33) * a, 1.0);
  }
`;

export class Launchpad {
  constructor({ mobile, base }) {
    this.group = new THREE.Group();
    this.earth = new Earth({ mobile });
    this.group.add(this.earth.group);
    this.baseLL = base;
    this.glow = glowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.25)', 128);
    this.normal = new THREE.Vector3();
    this.basePos = new THREE.Vector3();

    this.buildBeacon();
    this.buildArc();
    this.buildHalo();
    this.buildSatellite();
  }

  buildBeacon() {
    // everything rides a pivot that is re-aimed at the base every frame
    this.beacon = new THREE.Group();
    const add = (color, s, o) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: new THREE.Color(color), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: o }));
      sp.scale.setScalar(s);
      sp.userData.base = o;
      this.beacon.add(sp);
      return sp;
    };
    this.core = add('#ffffff', 0.22, 1);
    this.halo = add('#f1b94a', 0.9, 0.8);
    // pulse rings on the ground plane (the pivot's local XY faces outward)
    this.rings = [0, 1].map(() => {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(0.92, 1, 64),
        new THREE.MeshBasicMaterial({ color: 0xe9b949, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, opacity: 0 }),
      );
      this.beacon.add(m);
      return m;
    });
    this.group.add(this.beacon);
  }

  buildArc() {
    const N = 220;
    this.arcGeo = new THREE.BufferGeometry();
    this.arcGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    const t = new Float32Array(N);
    for (let i = 0; i < N; i++) t[i] = i / (N - 1);
    this.arcGeo.setAttribute('aT', new THREE.BufferAttribute(t, 1));
    this.arcU = { uTime: { value: 0 }, uOpacity: { value: 0 }, uDraw: { value: 0 } };
    this.arc = new THREE.Line(this.arcGeo, new THREE.ShaderMaterial({ uniforms: this.arcU, vertexShader: ARC_VS, fragmentShader: ARC_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.arc.frustumCulled = false;
    this.arcN = N;
    this.group.add(this.arc);
  }

  /** the base's world position for the current spin (surface, or lifted by `lift` radii) */
  basePoint(out, lift = 0) {
    return out.copy(this.normal).multiplyScalar(ER * (1 + lift));
  }

  get ready() {
    return ['dayMap', 'nightMap', 'cloudMap'].every((m) => this.earth.globeU[m].value.image?.width);
  }

  /**
   * @param {number} spin  planet rotation (radians, scroll-driven)
   * @param {object} p     beacon / arc 0..1 from the pose
   */
  /** turn the planet and work out where the base now is (cheap; poses read it) */
  orient(spin) {
    this.earth.spin = spin;
    this.normal.copy(latLon(this.baseLL.lat, this.baseLL.lon, 1)).applyAxisAngle(UP, this.earth.baseYaw + spin).normalize();
    this.basePoint(this.basePos, 0.004);
  }

  /** a wide blue glow behind the limb: the planet hides its centre, the rim blooms */
  buildHalo() {
    // a ring of light peaking exactly at the limb (radius ER on a 2.6·ER sprite)
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const limb = 1 / 1.3;
    const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grd.addColorStop(0, 'rgba(255,255,255,0)');
    grd.addColorStop(limb - 0.06, 'rgba(255,255,255,0.15)');
    grd.addColorStop(limb, 'rgba(255,255,255,1)');
    grd.addColorStop(limb + 0.06, 'rgba(255,255,255,0.45)');
    grd.addColorStop(limb + 0.14, 'rgba(255,255,255,0.12)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    this.halo2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: new THREE.Color('#5b8dff'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    this.halo2.scale.setScalar(ER * 2.6);
    this.group.add(this.halo2);
  }

  /** CT-SAT 01: a gold point riding a dotted, tilted orbit */
  buildSatellite() {
    this.orbit = new THREE.Group();
    const pts = [];
    for (let i = 0; i <= 256; i++) {
      const a = (i / 256) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a), 0, Math.sin(a)));
    }
    const ring = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: 0xdfe6ff, dashSize: 0.012, gapSize: 0.022, transparent: true, opacity: 0, depthWrite: false }));
    ring.computeLineDistances();
    this.ring = ring;
    this.sat = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glow, color: new THREE.Color('#f1b94a'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
    this.sat.scale.setScalar(0.05);
    this.orbit.add(ring, this.sat);
    this.group.add(this.orbit);
    this.satPos = new THREE.Vector3();
  }

  /**
   * set the orbit so it passes through point P (world), crossing the view along
   * direction T: a great circle of radius |P|. The satellite sits at angle 0 = P.
   */
  aimSatellite(P, T) {
    const x = P.clone().normalize();
    const z = T.clone().addScaledVector(x, -T.dot(x)).normalize();
    const y = new THREE.Vector3().crossVectors(z, x);
    this.orbit.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    this.orbit.scale.setScalar(P.length());
  }

  update(time, camera, spin, { beacon = 1, arc = 0, halo = 0, sat = 0, satAngle = 0 } = {}) {
    // fitted by eye to the hero framing: the glow hugs the visible limb
    this.halo2.scale.setScalar(ER * 2.6 * 1.02);
    this.halo2.material.opacity = 0.9 * halo;
    this.halo2.visible = halo > 0.01;
    this.ring.material.opacity = 0.55 * sat;
    this.sat.material.opacity = sat;
    this.orbit.visible = sat > 0.01;
    this.sat.position.set(Math.cos(satAngle), 0, Math.sin(satAngle));
    this.orbit.updateMatrixWorld();
    this.sat.getWorldPosition(this.satPos);
    this.orient(spin);
    this.earth.update(time, camera.position.length());

    // beacon: aim the pivot outward from the surface
    this.beacon.position.copy(this.basePos);
    this.beacon.lookAt(this.basePos.clone().multiplyScalar(2));
    // fade it as the base turns away from the camera
    const facing = smooth(clamp((this.normal.dot(camera.position.clone().normalize()) + 0.05) / 0.35));
    const k = beacon * facing;
    const pulse = 0.85 + Math.sin(time * 3) * 0.15;
    this.core.material.opacity = k;
    this.halo.material.opacity = 0.8 * k * pulse;
    this.rings.forEach((r, i) => {
      const ph = (time * 0.45 + i * 0.5) % 1;
      r.scale.setScalar(0.12 + ph * 0.75);
      r.material.opacity = (1 - ph) * 0.75 * k;
    });
    this.beacon.visible = k > 0.01;

    // arc: from high orbit (west of the base) down onto the beacon
    if (arc > 0.001) {
      const pos = this.arcGeo.attributes.position;
      const start = new THREE.Vector3().copy(this.normal).applyAxisAngle(UP, -0.6).add(new THREE.Vector3(0, 0.25, 0)).normalize().multiplyScalar(ER * 1.4);
      const end = this.basePos;
      const mid = start.clone().add(end).multiplyScalar(0.5).normalize().multiplyScalar(ER * 1.32);
      const c = new THREE.QuadraticBezierCurve3(start, mid, end);
      const v = new THREE.Vector3();
      for (let i = 0; i < this.arcN; i++) {
        c.getPoint(i / (this.arcN - 1), v);
        pos.setXYZ(i, v.x, v.y, v.z);
      }
      pos.needsUpdate = true;
    }
    this.arcU.uTime.value = time;
    this.arcU.uOpacity.value = arc;
    this.arcU.uDraw.value = 1.05 * smooth(clamp(arc * 1.4));
    this.arc.visible = arc > 0.001;
  }
}
