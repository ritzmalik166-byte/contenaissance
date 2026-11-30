import * as THREE from 'three';
import { Sky } from './sky';
import { SolarSystem, SYSTEM } from './services-system';
import { clamp } from './util';
import { createStage, UP, pad2 } from './stage';

/* =====================================================
   SERVICES JOURNEY ENGINE
   The world (a solar system, one planet per service) and
   where the camera is along the page. Everything shared —
   renderer, loop, beats, anchors, HUD, the scroll timeline —
   lives in lib/journey/stage.js.
   Story: overview → dive → six worlds → pull back for the
   mission plan → the orbits close around the call to action.
===================================================== */

export function createServicesJourney({ canvas, root, mobile, reduced, names = [] }) {
  // HUD numbers match the page: the overview has none, Planet 01 (Mars) is 01 … Planet 06 is 06
  const NAMES = { intro: ['01', 'Creative galaxy'], process: ['07', 'Mission plan'], finale: ['08', 'Launch'], footer: ['08', 'Contenaissance'] };
  names.forEach((n, i) => (NAMES[`world-${i}`] = [pad2(i + 1), n]));

  /* a pose: camera + subject offset (sx/sy, fraction of the screen) and how
     much of the disc / orbit rings / sun glow / worlds / milky way shows */
  const makePose = () => ({ pos: new THREE.Vector3(), look: new THREE.Vector3(), sx: 0, sy: 0, disc: 1, rings: 0, glow: 1, planets: 1, milky: 0.55, focus: -1, fill: 0, psize: 1 });
  const S = createStage({ canvas, root, mobile, reduced, readyEvent: 'services:ready', names: NAMES, makePose });
  if (!S) return null;

  const sky = new Sky({ mobile });
  sky.state.stars = 1;
  sky.state.dome = 0;
  const sys = new SolarSystem({ mobile });
  S.scene.add(sky.group, sys.group);

  // hovering a world's showcase turns the planet a little and swells the light
  const onHover = (e) => (sys.hover = e.detail ?? -1);
  window.addEventListener('sv:hover', onHover);

  const tmp = new THREE.Vector3();
  const set = (o, ...f) => Object.assign(o, ...f);

  const POSES = {
    overview(u, o) {
      const phi = -0.32 + u * 0.3;
      // phones: the system sits in the upper half, the hero copy below it
      if (S.narrow()) set(o, { sx: 0, sy: 0.2 }).pos.set(0, 300, 600).applyAxisAngle(UP, phi);
      else set(o, { sx: 0.2, sy: -0.04 }).pos.set(0, 235, 640).applyAxisAngle(UP, phi);
      o.look.set(0, -4, 0);
      // the overview sees the planets' night sides: fill them, and show them larger (as in the design)
      return set(o, { disc: 1, rings: 1, glow: 1, planets: 1, milky: 0.55, focus: -1, fill: 1, psize: 1.75 });
    },
    planet(i, u, o) {
      const P = sys.planetPos(i);
      const w = SYSTEM[i];
      const side = i % 2 === 0 ? 1 : -1; // even: world on the right, copy on the left
      // look from the sun's side, swung round so a crescent of night shows
      tmp.copy(P).multiplyScalar(-1).setY(0).normalize();
      tmp.applyAxisAngle(UP, side * ((w.swing ?? 0.85) + u * 0.16));
      o.pos.copy(P).addScaledVector(tmp, w.r * (w.dist ?? 3.15) * (S.narrow() ? 1.24 : 1));
      o.pos.y += w.r * (0.32 - u * 0.12);
      o.look.copy(P);
      // Mars (with its film ring) sits a little further left, so the ring's far side tucks behind it
      return set(o, { sx: S.narrow() ? 0 : side * (i === 0 ? 0.2 : 0.27), sy: S.narrow() ? 0.2 : 0, disc: 0.05, rings: 0.1, glow: 0.12, planets: 1, milky: 0.5, focus: i, fill: 0, psize: 1 });
    },
    process(u, o) {
      o.pos.set(0, 250, 480).applyAxisAngle(UP, 0.35 + u * 0.18);
      o.look.set(0, -10, 0);
      // the worlds fade into their orbits as we pull back
      return set(o, { sx: 0, sy: S.narrow() ? 0 : -0.34, disc: 0.75, rings: 0.6, glow: 0.8, planets: 0, milky: 0.35, focus: -1, fill: 0, psize: 1 });
    },
    finale(u, o) {
      o.pos.set(0, 640, 330).applyAxisAngle(UP, 0.53 + u * 0.1);
      o.look.set(0, 0, 0);
      return set(o, { sx: 0, sy: S.narrow() ? 0.02 : 0.04, disc: 0.55, rings: 1, glow: 0.55, planets: 0, milky: 0.08, focus: -1, fill: 0, psize: 1 });
    },
  };

  const timeline = () => {
    const holds = [];
    const intro = S.by('intro');
    if (intro) holds.push({ y0: -Infinity, z0: intro.top, y1: intro.top + S.span(intro) * 0.36, pose: POSES.overview });
    SYSTEM.forEach((_, i) => {
      const w = S.by(`world-${i}`);
      if (w) holds.push({ y0: w.top + S.span(w) * 0.1, y1: w.top + S.span(w), pose: (u, o) => POSES.planet(i, u, o) });
    });
    const pr = S.by('process');
    if (pr) holds.push({ y0: pr.top + S.span(pr) * 0.04, y1: pr.top + S.span(pr), pose: POSES.process });
    const fi = S.by('finale');
    if (fi) holds.push({ y0: fi.top + S.span(fi) * 0.3, y1: Infinity, z1: fi.top + S.span(fi), pose: POSES.finale });
    S.setTimeline(holds);
  };

  // in flight every world is back in view and the disc fills in, so motion reads
  const fly = (A) => {
    A.focus = -1;
    A.disc = Math.max(A.disc, A.flight * 0.85);
  };

  const radii = {};

  /* mission plan: the gold line travels node to node and rests on each.
     ARC_F = where each of the five nodes sits along the arc's length (the
     ellipse in ProcessChapter: x = 500 − 470·cos πt, y = 400 − 330·sin πt) */
  const ARC_F = (() => {
    const N = 400;
    const len = [0];
    let px = 30;
    let py = 400;
    for (let k = 1; k <= N; k++) {
      const t = k / N;
      const x = 500 - 470 * Math.cos(Math.PI * t);
      const y = 400 - 330 * Math.sin(Math.PI * t);
      len.push(len[k - 1] + Math.hypot(x - px, y - py));
      px = x;
      py = y;
    }
    return [0, 1, 2, 3, 4].map((i) => len[i * (N / 4)] / len[N]);
  })();
  let arcEl = null;
  let arcPos = 0; // 0..4, smoothed
  const arcTarget = (p) => {
    // 0.04 → 0.9 of the chapter: the line always moves with the scroll, but its
    // speed dips as it passes each node (slowest on a node, fastest between)
    const r = clamp((p - 0.04) / 0.86, 0, 1) * 4;
    const i = Math.min(3, Math.floor(r));
    const f = r - i;
    const DWELL = 0.8; // 0 = constant speed, 1 = a full stop on each node
    return i + f - (Math.sin(2 * Math.PI * f) / (2 * Math.PI)) * DWELL;
  };

  S.start({
    timeline,
    fly,
    ready: () => sys.ready,
    frame: {
      before: ({ gp, time }) => sys.layout(gp, time),
      after: ({ cur, p, dt, time, pose }) => {
        sky.state.milky = pose.milky;
        sky.update(S.camera, time, S.dpr);
        sys.update(time, S.camera, S.dpr, pose);

        const anchors = {};
        // labels sit just outside each world, at the size it is drawn now
        SYSTEM.forEach((w, i) => {
          anchors[`p-${i}`] = sys.planetPos(i);
          radii[`p-${i}`] = w.r * (w.ring ? 1.5 : 1) * pose.psize;
        });

        // world chapters report 'arrived'; the process reports its stage
        let step;
        let phase = 'Flight plan';
        if (cur.name.startsWith('world-')) {
          step = p > 0.1 ? 1 : 0;
          phase = p > 0.1 ? (p > 0.94 ? 'Departing' : 'In orbit') : 'Approach';
        } else if (cur.name === 'process') {
          arcEl = arcEl || root.querySelector('.sv-arc');
          // ease toward the scroll target every frame so the line glides, never jumps
          arcPos += (arcTarget(p) - arcPos) * (1 - Math.exp(-(dt || 0.016) * 12));
          if (Math.abs(arcPos - arcTarget(p)) < 0.0005) arcPos = arcTarget(p);
          const i = Math.min(3, Math.floor(arcPos));
          const q = ARC_F[i] + (ARC_F[i + 1] - ARC_F[i]) * (arcPos - i);
          if (arcEl) {
            arcEl.style.setProperty('--q', q.toFixed(4));
            arcEl.style.setProperty('--qi', (arcPos / 4).toFixed(4));
          }
          // a node lights up the moment the line reaches it
          step = clamp(Math.floor(arcPos + 0.04), 0, 4);
          phase = `Stage ${pad2(step + 1)} / 05`;
        } else if (cur.name === 'intro') {
          phase = p < 0.36 ? '6 worlds · 1 universe' : 'Descent';
        }
        return { anchors, radii, step, phase, hideHud: cur.name === 'finale' || cur.name === 'process' };
      },
    },
  });

  if (window.location.search.includes('debug')) window.__services = { S, sys, info: S.info };

  return {
    measure: S.remeasure,
    dispose: () => S.dispose(() => window.removeEventListener('sv:hover', onHover)),
  };
}
