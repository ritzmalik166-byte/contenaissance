import * as THREE from 'three';
import { Sky } from './sky';
import { Launchpad } from './contact-world';
import { DeepSpace } from './deep-space';
import { R as ER } from './earth';
import { clamp, seg, smooth } from './util';
import { createStage, UP } from './stage';

/* =====================================================
   CONTACT JOURNEY ENGINE — Chapter 04 · The Launchpad.
   The story comes home: Earth in orbit beside the hero →
   the camera turns to open space while the brief is
   written → it swings back and descends on the studio's
   beacon in Noida, a transmission arc landing on it →
   it settles above the night-side horizon for the sign-off.
   Deep space (lib/journey/deep-space.js) keeps the sense of
   travel: stars stream past, nebulae drift at many depths,
   and the pointer leans the camera.
   Shared runtime: lib/journey/stage.js.
===================================================== */

export function createContactJourney({ canvas, root, mobile, reduced, base }) {
  const NAMES = {
    hero: ['01', 'Launchpad'],
    brief: ['02', 'Mission brief'],
    coords: ['03', 'Earth coordinates'],
    finale: ['04', 'End of transmission'],
    footer: ['04', 'Contenaissance'],
  };
  const makePose = () => ({ pos: new THREE.Vector3(), look: new THREE.Vector3(), sx: 0, sy: 0, beacon: 1, arc: 0, milky: 0.45, backlight: 0, heroSun: 0, halo: 0, sat: 0, satAngle: 0, liftMax: 6, introPush: 14, slide: 0 });
  const S = createStage({ canvas, root, mobile, reduced, readyEvent: 'contact:ready', names: NAMES, makePose });
  if (!S) return null;

  const sky = new Sky({ mobile });
  sky.state.stars = 1;
  sky.state.dome = 0;
  const pad = new Launchpad({ mobile, base });
  // Earth is built small here (R = 10), so the deep-space layer is scaled to match
  const deep = new DeepSpace({ mobile, radius: 160, scale: 0.05 });
  S.scene.add(sky.group, deep.group, pad.group);

  const ptr = { x: 0, y: 0, sx: 0, sy: 0 };
  const onMove = (e) => {
    ptr.x = (e.clientX / window.innerWidth) * 2 - 1;
    ptr.y = (e.clientY / window.innerHeight) * 2 - 1;
  };
  if (!mobile && !reduced) window.addEventListener('pointermove', onMove, { passive: true });
  const lastPos = new THREE.Vector3();
  let havePos = false;

  const set = (o, ...f) => Object.assign(o, ...f);
  const v = new THREE.Vector3();
  // the camera's side of the planet in the hero: in front, a little toward the sun
  const HERO_DIR = new THREE.Vector3(-0.2, 0.42, 1).normalize();
  // the sign-off: the planet's night side, so its rim is backlit
  const NIGHT = new THREE.Vector3(1, 0, -0.55).normalize();
  const SUN = pad.earth.sunDir.clone();
  // hero: light from the upper right, so the limb by the copy falls into shadow
  const HERO_SUN = new THREE.Vector3(1, 0.55, -0.25).normalize();
  const BACKLIT = NIGHT.clone().negate().add(new THREE.Vector3(0, -0.15, 0)).normalize();

  // CT-SAT 01 rides an orbit through a point just above the hero's horizon,
  // left of the planet's crown, the dotted line sweeping low-left to high-right
  {
    const X = new THREE.Vector3(1, 0, 0);
    const P = HERO_DIR.clone().multiplyScalar(0.55).addScaledVector(UP, 0.8).addScaledVector(X, -0.55).normalize().multiplyScalar(ER * 1.28);
    pad.aimSatellite(P, X.clone().addScaledVector(UP, 0.35));
  }

  // every pose sets every field it uses: the pose objects are reused frame to frame
  const POSES = {
    hero(u, o) {
      v.copy(HERO_DIR).applyAxisAngle(UP, u * 0.08);
      // close in: the planet is a great horizon in the lower right, not a ball
      o.pos.copy(v).multiplyScalar(S.narrow() ? 21 : 18.5);
      o.look.copy(v).multiplyScalar(4).add(new THREE.Vector3(0, S.narrow() ? 7 : 8, 0));
      return set(o, S.narrow() ? { sx: 0.08, sy: 0.2 } : { sx: 0.3, sy: -0.06 }, { beacon: 0, arc: 0, milky: 0.45, backlight: 0, heroSun: 1, halo: 1, sat: 1, satAngle: -0.05 + u * 0.12, slide: 0 });
    },
    // the camera (and so the starfield) stays put: only the planet and its
    // satellite orbit glide away to the right
    brief(u, o) {
      POSES.hero(1, o);
      return set(o, { beacon: 0, arc: 0, milky: 0.45, backlight: 0, heroSun: 1, halo: 1, sat: 1, slide: 1 });
    },
    // the base is shown on the flat map card: the camera keeps to open space
    coords(u, o) {
      POSES.brief(1, o);
      return set(o, { beacon: 0, arc: 0, milky: 0.45, backlight: 0, heroSun: 1, halo: 1, sat: 1, slide: 1 });
    },
    finale(u, o) {
      const d = S.narrow() ? 12 : 11.2;
      o.pos.copy(NIGHT).multiplyScalar(d);
      o.pos.y -= u * 0.6;
      // look high above the planet: only its backlit cap shows, low on the screen
      // aim so the horizon sits ~12° below the screen centre: tilt = planet's angular radius + 12°
      o.look.set(0, d * Math.tan(Math.asin(ER / d) + THREE.MathUtils.degToRad(S.narrow() ? 16 : 12)), 0);
      // the sun slips behind and above the planet: its rim lights up
      return set(o, { sx: 0, sy: 0, beacon: 0, arc: 0, milky: 0.5, backlight: 1, heroSun: 0, halo: 0, sat: 0, slide: 0 });
    },
  };

  const timeline = () => {
    const holds = [];
    const hero = S.by('hero');
    if (hero) holds.push({ y0: -Infinity, z0: hero.top, y1: hero.top + S.span(hero) * 0.7, pose: POSES.hero });
    const br = S.by('brief');
    // the brief is an ordinary section: hold for as long as it fills the screen
    if (br) holds.push({ y0: br.top - S.vh * 0.25, y1: Math.max(br.top, br.top + br.h - S.vh), pose: POSES.brief });
    const co = S.by('coords');
    // an ordinary section now (the map card): hold while it fills the screen
    if (co) holds.push({ y0: co.top - S.vh * 0.2, y1: Math.max(co.top, co.top + co.h - S.vh), pose: POSES.coords });
    const fi = S.by('finale');
    if (fi) holds.push({ y0: fi.top, y1: Infinity, z1: fi.top + S.span(fi), pose: POSES.finale });
    S.setTimeline(holds);
  };

  // the planet turns with the page: India comes round to face us by the coordinates
  let spin = -0.5;
  const anchors = { base: new THREE.Vector3(), sat: null };

  S.start({
    timeline,
    ready: () => pad.ready,
    frame: {
      before: ({ gp }) => {
        const co = S.by('coords');
        const total = Math.max(1, document.documentElement.scrollHeight - S.vh);
        const at = co ? clamp((co.top + S.span(co) * 0.08) / total, 0.1, 1) : 0.7;
        spin = -0.5 * (1 - smooth(clamp(gp / at)));
        // keep the base's position current before the coordinates pose reads it
        pad.orient(spin);
      },
      after: ({ cur, p, dt, time, pose }) => {
        const camSpeed = havePos && dt > 0 ? S.camera.position.distanceTo(lastPos) / dt : 0;
        lastPos.copy(S.camera.position);
        havePos = true;
        if (!mobile && !reduced) {
          const k = 1 - Math.exp(-(dt || 0.016) * 3);
          ptr.sx += (ptr.x - ptr.sx) * k;
          ptr.sy += (ptr.y - ptr.sy) * k;
          const d = S.camera.position.distanceTo(pose.look);
          S.camera.position.x += ptr.sx * d * 0.014;
          S.camera.position.y -= ptr.sy * d * 0.01;
          S.camera.lookAt(pose.look);
          S.camera.updateMatrixWorld();
        }
        // nebulae stay faint behind the form, fuller in the open chapters
        deep.update(time, dt || 0.016, S.camera, { camSpeed: reduced ? 0 : camSpeed, nebula: cur.name === 'brief' ? 0.45 : 0.85, galaxies: 1, streaks: reduced ? 0 : 1 });
        sky.state.milky = pose.milky;
        pad.earth.sunDir.copy(SUN).lerp(BACKLIT, pose.backlight).lerp(HERO_SUN, pose.heroSun).normalize();
        sky.update(S.camera, time, S.dpr);
        // the planet (with its orbit line) shrinks away into the distance, in place;
        // the camera and the starfield stay put
        const sl = pose.slide * pose.slide * (3 - 2 * pose.slide);
        pad.group.scale.setScalar(1 - sl * 0.82);
        pad.group.position.set(0, 0, 0);
        pad.group.updateMatrixWorld();
        pad.update(time, S.camera, spin, pose);
        pad.basePoint(anchors.base, 0.01);
        anchors.sat = pad.satPos;

        let step;
        let phase = '';
        if (cur.name === 'hero') phase = p < 0.4 ? 'Earth · Noida base' : 'Opening a channel';
        else if (cur.name === 'brief') phase = 'Channel open';
        else if (cur.name === 'coords') {
          step = p > 0.08 ? 1 : 0;
          phase = p > 0.08 ? 'Base located' : 'Descending';
        }
        return { anchors, step, phase, hideHud: cur.name === 'brief' || cur.name === 'finale' };
      },
    },
  });

  if (window.location.search.includes('debug')) window.__contact = { S, pad, info: S.info };

  return { measure: S.remeasure, dispose: () => S.dispose(() => window.removeEventListener('pointermove', onMove)) };
}
