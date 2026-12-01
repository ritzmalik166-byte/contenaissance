import * as THREE from 'three';
import { Sky } from './sky';
import { MissionVerse, Z } from './portfolio-verse';
import { seg, smooth, clamp } from './util';
import { createStage, pad2 } from './stage';

/* =====================================================
   PORTFOLIO JOURNEY ENGINE — the Mission Verse.
   The camera flies down -z: it starts in front of the
   gold core with the whole archive orbiting it, dives
   through the ring, visits one planet per featured
   mission (each wrapped in its own frames), holds over a
   far galaxy while the archive grid reads, and ends at a
   golden portal that opens for the next mission.
   The pointer tilts the camera a little everywhere; the
   near stars streak while the camera is in flight.
   Shared runtime: lib/journey/stage.js.
===================================================== */

export function createPortfolioJourney({ canvas, root, mobile, reduced, gallery = [], planets = [], missionCodes = [] }) {
  const NAMES = { hero: ['01', 'The verse'], archive: [pad2(missionCodes.length + 2), 'Mission archive'], finale: [pad2(missionCodes.length + 3), 'Next mission'], footer: ['', 'Contenaissance'] };
  missionCodes.forEach((c, k) => (NAMES[`mission-${k}`] = [pad2(k + 2), `Mission ${c}`]));

  // pose fields: how much of each part of the world shows (all numeric, so flights blend them)
  const makePose = () => ({
    pos: new THREE.Vector3(),
    look: new THREE.Vector3(),
    sx: 0,
    sy: 0,
    nebula: 1,
    hero: 1,
    spread: 0,
    mask: 0,
    missions: 1,
    f0: 1,
    f1: 1,
    f2: 1,
    archive: 0,
    portal: 0,
    open: 0,
    beam: 0,
    milky: 0.2,
    liftMax: 24,
    introPush: 160,
  });
  const S = createStage({ canvas, root, mobile, reduced, readyEvent: 'portfolio:ready', names: NAMES, makePose });
  if (!S) return null;

  const sky = new Sky({ mobile });
  sky.state.stars = 1;
  sky.state.dome = 0;
  const verse = new MissionVerse({ mobile, gallery, planets });
  S.scene.add(sky.group, verse.group);

  const set = (o, f) => Object.assign(o, f);
  const focus = (o, k) => set(o, { f0: k === 0 ? 1 : 0, f1: k === 1 ? 1 : 0, f2: k === 2 ? 1 : 0 });

  const POSES = {
    hero(u, o) {
      // drift in while the title reads, then rise over the core: the flight to the first
      // mission dives through the ring above it, never through the core itself
      const e = u * u * (3 - 2 * u);
      const n = S.narrow();
      // a slow continuous drift round the star, so the scene keeps evolving while it is read
      const t = S.time * 0.05;
      const sw = Math.sin(t) * (1 - e) * 90;
      o.pos.set(sw, (n ? 70 : 52) + e * 120 + Math.cos(t * 0.7) * 10 * (1 - e), Z.core + (n ? 900 : 650) - e * 380);
      o.look.set(sw * 0.25, (n ? -150 : -64) + e * 150, Z.core - 40 - e * 300);
      set(o, { sy: 0, nebula: 0.9, hero: 1, spread: e * 0.4, mask: 1 - e, missions: 0, archive: 0, portal: 0, open: 0, beam: 0, milky: 0.16 });
      return focus(o, 0);
    },
    mission(k, u, o) {
      const z = Z.missions[k];
      const cs = k % 2 === 0 ? 1 : -1; // the side the copy and the planet sit on
      if (S.narrow()) {
        // phones: the planet framed in the top band, clear of the media and copy stacked below it
        // back off far enough that the whole dust ring (± ~215 wide) fits the screen width,
        // and keep the planet at the same height on screen whatever the distance
        const px = cs * 232;
        const tanV = Math.tan(THREE.MathUtils.degToRad(S.camera.fov / 2));
        const tanH = tanV * (S.cw / S.chh);
        const d = Math.max(865, 250 / tanH) - u * 60;
        o.pos.set(px, 40 - u * 20, z - 110 + d);
        o.look.set(px, -8 - 0.55 * d * tanV, z - 110);
      } else {
        // a slow orbit of the planet while the mission reads
        o.pos.set(-cs * 18 + cs * u * 26, 10 - u * 8, z + 400 - u * 80);
        o.look.set(-cs * 18 + cs * u * 14, 0, z - 60);
      }
      set(o, { sy: 0, nebula: 0.75, hero: 0, spread: 1, mask: 0, missions: 1, archive: 0, portal: 0, open: 0, beam: 0, milky: 0.12 });
      return focus(o, k);
    },
    archive(u, o) {
      o.pos.set(0, 30, Z.archive + 320 - u * 240);
      o.look.set(0, -40, Z.archive - 500);
      // quiet space: the grid has to read on top of it
      set(o, { sy: 0, nebula: 0.35, hero: 0, spread: 1, mask: 0, missions: 0, archive: 1, portal: 0, open: 0, beam: 0, milky: 0.06 });
      return focus(o, -1);
    },
    finale(u, o) {
      o.pos.set(0, 18, Z.portal + (S.narrow() ? 720 : 470) - u * 70);
      o.look.set(0, 18, Z.portal);
      set(o, { sy: 0, nebula: 0.55, hero: 0, spread: 1, mask: 0, missions: 0, archive: 0.2, portal: 1, open: smooth(seg(u, 0.05, 0.6)), beam: smooth(seg(u, 0.4, 0.95)), milky: 0.08 });
      return focus(o, -1);
    },
  };

  const timeline = () => {
    const holds = [];
    const hero = S.by('hero');
    if (hero) holds.push({ y0: -Infinity, z0: hero.top, y1: hero.top + S.span(hero) * 0.46, pose: POSES.hero });
    Z.missions.forEach((_, k) => {
      const m = S.by(`mission-${k}`);
      // a long approach (0 → 0.22) so the next card fades in on the way
      if (m) holds.push({ y0: m.top + S.span(m) * 0.22, y1: m.top + S.span(m), pose: (u, o) => POSES.mission(k, u, o) });
    });
    const ar = S.by('archive');
    // the archive is an ordinary (non-sticky) section: hold while it fills the screen
    if (ar) holds.push({ y0: ar.top - S.vh * 0.3, y1: Math.max(ar.top, ar.top + ar.h - S.vh), pose: POSES.archive });
    const fi = S.by('finale');
    if (fi) holds.push({ y0: fi.top + S.span(fi) * 0.04, y1: Infinity, z1: fi.top + S.span(fi), pose: POSES.finale });
    S.setTimeline(holds);
  };

  /* the pointer leans the camera a little (eased), everywhere on the page */
  const ptr = { x: 0, y: 0, sx: 0, sy: 0 };
  const onPtr = (e) => {
    ptr.x = (e.clientX / window.innerWidth) * 2 - 1;
    ptr.y = (e.clientY / window.innerHeight) * 2 - 1;
  };
  if (!mobile && !reduced) window.addEventListener('pointermove', onPtr, { passive: true });
  const look = new THREE.Vector3();

  S.start({
    timeline,
    ready: () => verse.ready,
    frame: {
      after: ({ y, cur, p, dt, time, pose }) => {
        // parallax: offset the eye, keep the target
        const k = 1 - Math.exp(-dt * 3);
        ptr.sx += (ptr.x - ptr.sx) * k;
        ptr.sy += (ptr.y - ptr.sy) * k;
        if (ptr.sx || ptr.sy) {
          look.copy(pose.look);
          S.camera.position.x += ptr.sx * 14;
          S.camera.position.y -= ptr.sy * 9;
          S.camera.lookAt(look);
          S.camera.updateMatrixWorld();
        }

        sky.state.milky = pose.milky;
        // warp: the near stars streak past while the camera is between holds
        sky.driftU.uSpeed.value = 6 + (pose.flight || 0) * 170;
        sky.update(S.camera, time, S.dpr);

        const foot = S.by('footer');
        pose.beamFade = foot ? 1 - smooth(seg(y + S.vh, foot.top, foot.top + S.vh * 0.35)) : 1;
        pose.px = S.dpr;
        verse.update(time, S.camera, pose);

        const anchors = {};
        missionCodes.forEach((_, i) => (anchors[`p-${i}`] = verse.planetLabel(i)));
        anchors.core = verse.core.position;

        let step;
        let phase = '';
        if (cur.name === 'hero') phase = p < 0.46 ? 'Core in sight' : 'Diving through the ring';
        else if (cur.name.startsWith('mission-')) {
          step = p > 0.28 ? 1 : 0;
          phase = p > 0.22 ? 'In orbit' : 'Approach';
        } else if (cur.name === 'archive') phase = 'Archive index';
        else if (cur.name === 'finale') phase = clamp(pose.open) > 0.9 ? 'Portal open' : 'Opening portal';
        return { anchors, step, phase, hideHud: cur.name === 'archive' || cur.name === 'finale' };
      },
    },
  });

  if (window.location.search.includes('debug')) window.__portfolio = { S, verse, info: S.info };

  return {
    measure: S.remeasure,
    dispose: () => S.dispose(() => window.removeEventListener('pointermove', onPtr)),
  };
}
