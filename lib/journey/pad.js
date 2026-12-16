import * as THREE from 'three';
import { tex, rand, glowTexture, clamp, easeOut, smooth, seg } from './util';

/* =====================================================
   LAUNCH COMPLEX at dusk.
   - the Contenaissance Starship (a Starship-class steel ship,
     see buildRocket) on a mobile launcher platform beside a
     steel lattice umbilical tower
   - facility lights, floodlights with light shafts, red
     aviation beacons
   - three engine plumes (the sea-level engines), a point light, vapour and
     exhaust smoke that is a pure function of the launch
     progress (so scrubbing backwards un-launches the rocket)
   Units: metres / 1.8. Origin = centre of the pad at ground.
===================================================== */

export const ROCKET_H = 60;
export const PLATFORM_H = 7;

const SMOKE_VS = /* glsl */ `
  attribute vec4 aData; // size, rotation, alpha, heat
  varying vec2 vUv;
  varying float vAlpha;
  varying float vHeat;
  varying float vDepth;
  void main() {
    vUv = uv;
    vAlpha = aData.z;
    vHeat = aData.w;
    vec3 center = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    vec4 mv = modelViewMatrix * vec4(center, 1.0);
    float c = cos(aData.y);
    float s = sin(aData.y);
    mv.xy += mat2(c, -s, s, c) * position.xy * aData.x;
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;
const SMOKE_FS = /* glsl */ `
  uniform sampler2D map;
  uniform vec3 uLit;
  uniform vec3 uShade;
  uniform vec3 uHeat;
  varying vec2 vUv;
  varying float vAlpha;
  varying float vHeat;
  varying float vDepth;
  void main() {
    vec4 t = texture2D(map, vUv);
    float a = t.a * vAlpha * smoothstep(1.0, 10.0, vDepth);
    if (a < 0.004) discard;
    vec3 col = mix(uShade, uLit, t.r);
    col += uHeat * vHeat * (0.5 + t.r);
    gl_FragColor = vec4(col, a);
    #include <colorspace_fragment>
  }
`;

const BEAM_VS = /* glsl */ `
  varying float vAlong;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vAlong = uv.y;
    vN = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;
const BEAM_FS = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vAlong;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);
    // brightest at the lamp (narrow end), fading toward the rocket
    float a = edge * pow(1.0 - vAlong, 1.3) * uOpacity;
    gl_FragColor = vec4(uColor * a, 1.0);
  }
`;

const FLAME_VS = /* glsl */ `
  varying float vAlong;
  varying vec3 vN;
  varying vec3 vV;
  varying float vAng;
  void main() {
    // cone apex points down; 1 at the nozzle, 0 at the tip
    vAlong = 1.0 - uv.y;
    vAng = uv.x;
    vN = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;
const FLAME_FS = /* glsl */ `
  uniform float uPower;
  uniform float uTime;
  uniform float uCore;
  varying float vAlong;
  varying vec3 vN;
  varying vec3 vV;
  varying float vAng;
  void main() {
    float facing = abs(dot(normalize(vN), normalize(vV)));
    float body = pow(facing, mix(2.2, 1.2, uCore));
    // shock diamonds + flicker running down the plume
    float diamonds = 0.82 + 0.18 * sin(vAlong * 46.0 - uTime * 30.0);
    float flick = 0.88 + 0.12 * sin(uTime * 53.0 + vAng * 40.0);
    float a = pow(vAlong, mix(1.6, 2.6, uCore)) * body * diamonds * flick * uPower;
    vec3 hot = vec3(1.0, 0.97, 0.88);
    vec3 warm = vec3(1.0, 0.62, 0.22);
    vec3 cool = vec3(0.9, 0.3, 0.08);
    vec3 col = mix(cool, mix(warm, hot, smoothstep(0.55, 0.95, vAlong)), smoothstep(0.1, 0.6, vAlong));
    gl_FragColor = vec4(col * a * (uCore > 0.5 ? 0.95 : 0.6), 1.0);
    #include <tonemapping_fragment>
  }
`;

/* =====================================================
   CONTENAISSANCE STARSHIP — a Starship-class stainless
   steel ship matched to the brand reference render
   (/images/rocket/starship-reference.jpg): one 9 m hull of
   stacked, welded steel rings with a blunt ogive nose, two
   forward flaps on the nose and two aft flaps at the base
   (left / right of the front), chines between them, bare
   polished steel all the way round, a raceway down the
   front and six engines under the aft skirt. Built in
   metres (50 m tall) and scaled so it stands ROCKET_H
   tall with the engine exits at y = 0.
   Logos are separate high-res decals on the front and back.
===================================================== */
const S = ROCKET_H / 50; // metres → world units
const R = 4.5; // hull radius
const SKIRT = 0.5; // bottom of the aft skirt, just above the engine exits
const CYL_TOP = 32; // barrel → nose
const TIP = 50;
const NOSE_L = TIP - CYL_TOP;
const TIP_R = 0.95; // blunt nose: the ogive stops at this radius and is capped
// flaps and chines sit a little behind the left / right silhouette
const FLAP_A = Math.PI / 2 + 0.35;
export const ROCKET_SPEC = { booster: 1.6 * S, boosterUp: 0, coreExit: 0.65 * S, boosterExit: 0.65 * S };

/* ---------- geometry helpers (all inputs in metres) ---------- */
// v = height, so the tiling skin maps keep the same scale on every part
const PANEL_H = 4.2; // world units per skin tile
function heightUV(geo) {
  const p = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setY(i, p.getY(i) / PANEL_H);
  uv.needsUpdate = true;
  return geo;
}
// lathe from [radius, height] points listed bottom → top, optionally only an arc (phi from +z)
const lathe = (pts, seg = 96, phiStart = 0, phiLength = Math.PI * 2) =>
  heightUV(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r * S, y * S)), seg, phiStart, phiLength));
// tangent-ogive nose radius at height y (m) above the barrel top
const RHO = (R * R + NOSE_L * NOSE_L) / (2 * R);
const noseR = (x) => Math.max(0, Math.sqrt(RHO * RHO - x * x) + R - RHO);
const NOSE_END = (() => {
  let x = 0;
  while (noseR(x) > TIP_R) x += 0.01;
  return x;
})();
// hull outline bottom → top: aft skirt, barrel, ogive nose, rounded cap
function hullProfile(off = 0) {
  const pts = [[0, SKIRT], [R - 0.35 + off, SKIRT], [R + off, SKIRT + 0.5], [R + off, CYL_TOP]];
  for (let i = 1; i <= 24; i++) {
    const x = Math.sin((i / 24) * (Math.PI / 2)) * NOSE_END;
    pts.push([noseR(x) + off, CYL_TOP + x]);
  }
  const capH = TIP - (CYL_TOP + NOSE_END);
  for (let i = 1; i <= 8; i++) {
    const t = (i / 8) * (Math.PI / 2);
    pts.push([(TIP_R + off) * Math.cos(t), CYL_TOP + NOSE_END + capH * Math.sin(t)]);
  }
  return pts;
}
/** hull radius (world units) at a height (world units) above the engine exits — for the tower arms */
export function hullRadius(y) {
  const m = y / S;
  if (m <= CYL_TOP) return R * S;
  const x = m - CYL_TOP;
  if (x <= NOSE_END) return noseR(x) * S;
  const capH = TIP - (CYL_TOP + NOSE_END);
  return TIP_R * Math.sqrt(Math.max(0, 1 - ((x - NOSE_END) / capH) ** 2)) * S;
}
// a flat flap from a 2D outline [[distance from the axis, height], …] (m), thickness t,
// turned to stand radially at angle a (from +z, toward +x)
function flap(outline, t, a, mat) {
  const shape = new THREE.Shape(outline.map(([d, y]) => new THREE.Vector2(d, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.08, bevelSegments: 2, curveSegments: 4 });
  g.translate(0, 0, -t / 2);
  g.scale(S, S, S);
  const m = new THREE.Mesh(g, mat);
  m.rotation.y = a - Math.PI / 2; // local +x → the radial direction at a
  return m;
}

/* ---------- surface maps (canvas, generated once) ---------- */
function canvasTex(w, h, draw, { srgb = true, repeat = false } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
const rnd = (() => {
  let s = 7;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
})();
const RINGS = 4; // steel rings per texture tile (each ~1.75 m tall)
let MAPS = null;
function surfaceMaps() {
  if (MAPS) return MAPS;
  const W = 1024;
  const H = 1024;
  const band = H / RINGS;
  // per-ring tone and long-seam position, shared by the colour, roughness and bump maps
  const rings = Array.from({ length: RINGS }, () => ({ tone: 0.78 + rnd() * 0.22, rough: 0.22 + rnd() * 0.2, seam: rnd() * W }));
  const steel = canvasTex(
    W,
    H,
    (g) => {
      rings.forEach((r, i) => {
        const v = Math.round(255 * r.tone);
        g.fillStyle = `rgb(${v},${v},${Math.min(255, v + 4)})`;
        g.fillRect(0, i * band, W, band);
        // brushed grain running down the ring
        for (let k = 0; k < 900; k++) {
          g.fillStyle = `rgba(${rnd() > 0.5 ? 255 : 40},${rnd() > 0.5 ? 255 : 40},${rnd() > 0.5 ? 255 : 48},${rnd() * 0.05})`;
          g.fillRect(rnd() * W, i * band, 1 + rnd() * 2, band);
        }
        // cloudy handling marks
        for (let k = 0; k < 14; k++) {
          const x = rnd() * W;
          const y = i * band + rnd() * band;
          const rr = 30 + rnd() * 110;
          const grd = g.createRadialGradient(x, y, 0, x, y, rr);
          grd.addColorStop(0, `rgba(70,70,76,${0.05 + rnd() * 0.08})`);
          grd.addColorStop(1, 'rgba(70,70,76,0)');
          g.fillStyle = grd;
          g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
        }
        // weld at the top of the ring: dark bead + faint heat tint either side
        const y0 = i * band;
        const heat = g.createLinearGradient(0, y0 - 14, 0, y0 + 14);
        heat.addColorStop(0, 'rgba(150,120,80,0)');
        heat.addColorStop(0.5, 'rgba(150,120,80,0.22)');
        heat.addColorStop(1, 'rgba(150,120,80,0)');
        g.fillStyle = heat;
        g.fillRect(0, y0 - 14, W, 28);
        g.fillStyle = 'rgba(40,40,44,0.75)';
        g.fillRect(0, y0, W, 3);
        g.fillStyle = 'rgba(255,255,255,0.45)';
        g.fillRect(0, y0 + 3, W, 1);
        // the ring's own vertical weld
        g.fillStyle = 'rgba(40,40,44,0.5)';
        g.fillRect(r.seam, y0, 2, band);
      });
    },
    { repeat: true },
  );
  const rough = canvasTex(
    W,
    H,
    (g) => {
      rings.forEach((r, i) => {
        const v = Math.round(255 * r.rough);
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect(0, i * band, W, band);
        for (let k = 0; k < 500; k++) {
          g.fillStyle = `rgba(${rnd() > 0.5 ? 255 : 0},${rnd() > 0.5 ? 255 : 0},${rnd() > 0.5 ? 255 : 0},${rnd() * 0.08})`;
          g.fillRect(rnd() * W, i * band, 1 + rnd() * 4, band);
        }
        g.fillStyle = '#9a9a9a';
        g.fillRect(0, i * band, W, 4); // welds are duller
      });
    },
    { srgb: false, repeat: true },
  );
  const bump = canvasTex(
    W,
    H,
    (g) => {
      g.fillStyle = '#808080';
      g.fillRect(0, 0, W, H);
      rings.forEach((r, i) => {
        g.fillStyle = '#d8d8d8';
        g.fillRect(0, i * band, W, 3);
        g.fillStyle = '#b0b0b0';
        g.fillRect(r.seam, i * band, 2, band);
      });
    },
    { srgb: false, repeat: true },
  );
  // a tile = 4 rings stacked (≈7 m): half the default height repeat
  for (const t of [steel, rough, bump]) t.repeat.set(1, 0.5);
  // brushed metal for the engine bells: fine streaks running down the bell
  const brushed = canvasTex(
    512,
    256,
    (g, w, h) => {
      g.fillStyle = '#8a8a8a';
      g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x++) {
        g.fillStyle = `rgba(${rnd() > 0.5 ? 255 : 0},${rnd() > 0.5 ? 255 : 0},${rnd() > 0.5 ? 255 : 0},${rnd() * 0.18})`;
        g.fillRect(x, 0, 1, h);
      }
    },
    { srgb: false, repeat: true },
  );
  MAPS = { steel, rough, bump, brushed };
  return MAPS;
}

/* ---------- decals ---------- */
// The three brand logos, each its own decal using the ORIGINAL PNG as the texture
// (no canvas, no resampling, transparency kept), stacked on the front steel as in the
// reference render. [src, natural w, natural h, centre height (m), body radius (m),
// max width (radians of arc), max height (m)]
const LOGOS = [
  ['/images/rocket/logo-contenaissance.png', 2048, 951, 27.6, R, 1.3, 2.6], // Contenaissance
  ['/images/rocket/logo-r.webp', 1625, 2048, 23.4, R, 0.8, 3.4], // Ritz Media World
  ['/images/rocket/logo-ctm.webp', 2048, 721, 19.6, R, 1.2, 1.8], // Creative Thinks Media
];
// Logo texture at the PNG's full resolution with "alpha bleeding": fully transparent pixels get
// the colour of the nearest artwork (their alpha stays 0, every visible pixel is unchanged).
// Without it, texture filtering and mipmaps mix the transparent pixels' black into the edges,
// which shows as dark fringes / broken "bursting" pixels around the marks when zoomed or angled.
function logoTexture(src, aniso, onReady) {
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    const mk = () => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      return [c, c.getContext('2d', { willReadFrequently: true })];
    };
    const [, ga] = mk();
    ga.drawImage(img, 0, 0);
    const A = ga.getImageData(0, 0, w, h).data;
    // colour fill: progressively blurred copies stacked (widest first) so every transparent
    // pixel near the artwork takes the nearby colour; un-premultiplied by getImageData
    const [, gb] = mk();
    const s = Math.max(w, h) / 1024;
    for (const b of [96, 32, 10, 3]) {
      gb.filter = `blur(${b * s}px)`;
      for (let i = 0; i < 3; i++) gb.drawImage(img, 0, 0);
    }
    gb.filter = 'none';
    gb.drawImage(img, 0, 0);
    const B = gb.getImageData(0, 0, w, h).data;
    // flip rows for the upload (DataTexture isn't flipped) and merge
    const out = new Uint8Array(w * h * 4);
    for (let y = 0; y < h; y++) {
      const src0 = y * w * 4;
      const dst0 = (h - 1 - y) * w * 4;
      for (let x = 0; x < w * 4; x += 4) {
        const i = src0 + x;
        const o = dst0 + x;
        const a = A[i + 3];
        const S = a > 8 ? A : B; // faint pixels lose colour precision in canvas: use the fill
        out[o] = S[i];
        out[o + 1] = S[i + 1];
        out[o + 2] = S[i + 2];
        out[o + 3] = a;
      }
    }
    const t = new THREE.DataTexture(out, w, h, THREE.RGBAFormat);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = aniso; // the renderer's maximum: crisp at the grazing launch angles
    t.minFilter = THREE.LinearMipmapLinearFilter; // smooth when small (no shimmer)
    t.magFilter = THREE.LinearFilter; // smooth when zoomed in (no blocky pixels)
    t.generateMipmaps = true;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.needsUpdate = true;
    onReady(t);
  };
  img.src = src;
}
// A soft dark shadow built from a logo's own alpha (blurred), on its own layer under the logo.
// The logo texture itself is untouched; the shadow only darkens the white skin around and
// behind it so the marks separate from the brightly lit body. PAD = canvas margin per side.
const SHADOW_PAD = 0.12;
// blending for premultiplied-alpha textures (src already × alpha, so add it as-is)
const PREMUL = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
function logoShadowTexture(src, iw, ih) {
  const pad = Math.round(Math.max(iw, ih) * SHADOW_PAD);
  const c = document.createElement('canvas');
  c.width = iw + pad * 2;
  c.height = ih + pad * 2;
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  t.premultiplyAlpha = true;
  const img = new Image();
  img.onload = () => {
    const g = c.getContext('2d');
    const blur = Math.max(iw, ih) * 0.022;
    g.filter = `blur(${blur}px)`;
    // two passes: a wide soft halo + a tighter, darker contact shadow
    for (const [b, a] of [[blur * 1.8, 0.75], [blur * 0.6, 1]]) {
      g.filter = `blur(${b}px)`;
      g.globalAlpha = a;
      g.drawImage(img, pad, pad, iw, ih);
    }
    g.filter = 'none';
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-in'; // keep the blurred alpha, paint it near-black
    g.fillStyle = '#0b0906';
    g.fillRect(0, 0, c.width, c.height);
    t.needsUpdate = true;
  };
  img.src = src;
  return { tex: t, pad };
}
/* ---------- the vehicle ---------- */
export function buildRocket(maxAniso = 16) {
  const rocket = new THREE.Group();
  const M = surfaceMaps();
  // polished stainless: fully metallic, so the ring tones show as differences in reflectance
  const steel = new THREE.MeshPhysicalMaterial({
    color: 0xd4d7db,
    map: M.steel,
    metalness: 1,
    roughness: 1,
    roughnessMap: M.rough,
    bumpMap: M.bump,
    bumpScale: 0.8,
    envMapIntensity: 1.15,
  });
  const flapMat = new THREE.MeshPhysicalMaterial({ color: 0x45484d, roughness: 0.42, metalness: 0.75, clearcoat: 0.2, envMapIntensity: 0.8 });
  const bellSteel = new THREE.MeshPhysicalMaterial({ color: 0xc4c4c7, roughnessMap: M.brushed, roughness: 0.32, metalness: 1, envMapIntensity: 1.1, side: THREE.DoubleSide });
  const black = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.6, metalness: 0.3, envMapIntensity: 0.4 });

  /* hull: aft skirt → barrel → ogive nose, bare steel all the way round */
  rocket.add(new THREE.Mesh(lathe(hullProfile(), 128), steel));

  /* flaps (left / right, toward the back) with root aerocovers, and the chines between them */
  for (const side of [1, -1]) {
    const a = side > 0 ? FLAP_A : Math.PI * 2 - FLAP_A;
    // aft flap: long root on the barrel, swept leading edge, square tip
    rocket.add(flap([[R - 0.2, 0.9], [R + 3.9, 0.9], [R + 3.9, 6.6], [R - 0.2, 12.8]], 0.45, a, flapMat));
    const cover = new THREE.Mesh(new THREE.CapsuleGeometry(0.62 * S, 10.6 * S, 6, 16), steel);
    cover.position.set(Math.sin(a) * (R - 0.05) * S, 6.9 * S, Math.cos(a) * (R - 0.05) * S);
    rocket.add(cover);
    // forward flap: root follows the nose, smaller and swept
    const root = [];
    for (let y = 35; y <= 44.6; y += 0.8) root.push([noseR(y - CYL_TOP) - 0.15, y]);
    const r0 = noseR(35 - CYL_TOP);
    rocket.add(flap([...root.reverse(), [r0 + 2.7, 35.6], [r0 + 2.7, 38.6]].reverse(), 0.35, a, flapMat));
    // chine strake from the aft flap up to the nose
    const chine = new THREE.Mesh(new THREE.BoxGeometry(0.42 * S, (CYL_TOP - 12.4) * S, 0.22 * S), flapMat);
    chine.position.set(Math.sin(a) * (R + 0.18) * S, ((12.4 + CYL_TOP) / 2) * S, Math.cos(a) * (R + 0.18) * S);
    chine.rotation.y = a - Math.PI / 2;
    rocket.add(chine);
  }

  /* raceway down the front of the lower barrel, as in the reference */
  const race = new THREE.Mesh(new THREE.CapsuleGeometry(0.26 * S, 13 * S, 6, 16), steel);
  race.position.set(0, 10 * S, (R + 0.12) * S);
  rocket.add(race);

  /* engines under the skirt: three sea-level bells in the middle, three wide vacuum bells around */
  const bell = (exitR, throatR, len) => {
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      pts.push([throatR + (exitR - throatR) * Math.pow(1 - t, 0.6), t * len]);
    }
    return lathe(pts, 40);
  };
  const seaBell = bell(0.65, 0.22, 1.7);
  const vacBell = bell(1.15, 0.3, 2.6);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const sea = new THREE.Mesh(seaBell, bellSteel);
    sea.position.set(Math.sin(a) * 1.3 * S, 0, Math.cos(a) * 1.3 * S);
    const vac = new THREE.Mesh(vacBell, bellSteel);
    vac.position.set(Math.sin(a + Math.PI / 3) * 3.05 * S, 0.3 * S, Math.cos(a + Math.PI / 3) * 3.05 * S);
    rocket.add(sea, vac);
  }
  // dark thrust plate inside the skirt
  const plate = new THREE.Mesh(new THREE.CircleGeometry((R - 0.4) * S, 64), black);
  plate.rotation.x = Math.PI / 2;
  plate.position.y = (SKIRT - 0.02) * S;
  rocket.add(plate);

  /* brand logos: one curved decal per logo on the front (+z, the launch camera's side) and
     the back. Each patch is a slice of a cylinder just above the skin,
     sized to the PNG's own aspect, so the full texture maps 0→1 across it with no stretching. */
  for (const [src, iw, ih, cy, rr, maxArc, maxH] of LOGOS) {
    const r = rr + 0.02;
    const h = Math.min(maxH, (maxArc * r * ih) / iw); // metres
    const theta = (h * iw) / ih / r;
    const geo = new THREE.CylinderGeometry(r * S, r * S, h * S, 48, 1, true, -theta / 2, theta);
    geo.translate(0, cy * S, 0);
    // contrast: soft dark shadow under the logo (slightly larger patch, a touch lower, just below the logo layer)
    const sh = logoShadowTexture(src, iw, ih);
    const sw = theta * ((iw + sh.pad * 2) / iw);
    const shH = h * ((ih + sh.pad * 2) / ih);
    const sr = r - 0.008;
    const sGeo = new THREE.CylinderGeometry(sr * S, sr * S, shH * S, 48, 1, true, -sw / 2, sw);
    sGeo.translate(0, (cy - h * 0.025) * S, 0);
    const sMat = new THREE.MeshBasicMaterial({ map: sh.tex, transparent: true, opacity: 0.3, ...PREMUL, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2.5 });
    // a light self-glow from their own colours keeps them readable on the reflective steel
    const mat = new THREE.MeshPhysicalMaterial({
      emissive: 0xffffff,
      emissiveIntensity: 0.5,
      transparent: true,
      // output (incl. highlights) × alpha: the transparent part of the patch stays invisible
      premultipliedAlpha: true,
      depthWrite: false,
      // matte print: no clearcoat/sharp highlights, which shimmered as sparkly pixels over the logos
      roughness: 0.6,
      metalness: 0,
      envMapIntensity: 0.25,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    mat.visible = false; // shown once the full-resolution texture is ready
    logoTexture(src, maxAniso, (tex) => {
      mat.map = tex;
      mat.emissiveMap = tex;
      mat.visible = true;
      mat.needsUpdate = true;
    });
    // same logos on both faces: front (+z) and the opposite side (rotated half a turn), so they
    // are visible whichever way the rocket turns. Geometry, textures and materials are shared.
    for (const rot of [0, Math.PI]) {
      const sm = new THREE.Mesh(sGeo, sMat);
      const m = new THREE.Mesh(geo, mat);
      sm.rotation.y = m.rotation.y = rot;
      rocket.add(sm, m);
    }
  }
  return rocket;
}

/** three plumes (the sea-level engines) + glow, hangs below y = 0 of its parent */
export function makeEngines(scale = 1) {
  const g = new THREE.Group();
  const U = { uPower: { value: 0 }, uTime: { value: 0 }, uCore: { value: 0 } };
  const UC = { uPower: U.uPower, uTime: U.uTime, uCore: { value: 1 } };
  const mk = (u) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: FLAME_VS, fragmentShader: FLAME_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false });
  const outerMat = mk(U);
  const coreMat = mk(UC);
  const cone = (r, len) => {
    const geo = new THREE.ConeGeometry(r, len, 24, 1, true);
    geo.rotateX(Math.PI);
    geo.translate(0, -len / 2, 0);
    return geo;
  };
  const outer = cone(1.9 * scale, 26 * scale);
  const inner = cone(0.9 * scale, 11 * scale);
  // [x, z, size, nozzle-exit y]: core engine on the axis, booster nozzles either side (from the artwork)
  const b = ROCKET_SPEC.booster;
  const up = ROCKET_SPEC.boosterUp;
  const spots = [[0, 0, 0.8, 0], [-b, 0, 0.72, up], [b, 0, 0.72, up]];
  g.userData.plumes = spots.map(([x, z, k, y]) => {
    const p = new THREE.Group();
    p.position.set(x * scale, y * scale, z * scale);
    p.userData.k = k;
    p.add(new THREE.Mesh(outer, outerMat), new THREE.Mesh(inner, coreMat));
    g.add(p);
    return p;
  });
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,236,190,1)', 'rgba(255,140,40,0.3)'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  glow.position.y = -4 * scale;
  glow.scale.setScalar(30 * scale);
  g.add(glow);
  g.userData.glow = glow;
  g.userData.U = U;
  g.userData.scale = scale;
  return g;
}

export function updateEngines(g, power, time) {
  const s = g.userData.scale;
  g.visible = power > 0.005;
  if (!g.visible) return;
  g.userData.plumes.forEach((p, i) => {
    const f = 1 + Math.sin(time * 37 + i * 1.7) * 0.07 + Math.sin(time * 23.3 + i) * 0.05;
    const k = p.userData.k;
    p.scale.set((0.75 + power * 0.35) * k, Math.max(0.001, (0.25 + power * 0.95) * f) * k, (0.75 + power * 0.35) * k);
  });
  g.userData.U.uPower.value = Math.min(1, power * 1.3);
  g.userData.U.uTime.value = time;
  g.userData.glow.material.opacity = Math.min(1, power * 1.2);
  g.userData.glow.scale.setScalar((30 + power * 40 + Math.sin(time * 30) * 2) * s);
}

export class Pad {
  constructor({ mobile, renderer }) {
    this.mobile = mobile;
    // the GPU's max anisotropic filtering, used for the rocket's logo decals
    this.maxAniso = renderer?.capabilities?.getMaxAnisotropy?.() || 16;
    this.group = new THREE.Group();
    // lights live in their own always-visible group: hiding a light changes
    // the scene's light count, which forces every lit material to recompile
    this.lights = new THREE.Group();
    this.state = { lights: 0, tower: 0, flood: 0, vent: 0, ignite: 0, smoke: 0, lift: 0, shake: 0 };
    this.rocketReady = false;

    this.buildGround();
    this.buildFacility();
    this.buildPlatformAndTower();
    this.buildLights();
    this.buildSmoke();

    this.rocket = new THREE.Group();
    this.rocketBody = new THREE.Group();
    this.rocket.add(this.rocketBody);
    this.rocket.position.y = PLATFORM_H;
    this.engines = makeEngines(1);
    this.rocket.add(this.engines);
    this.engineLight = new THREE.PointLight(0xff9a3c, 0, 420, 2);
    this.lights.add(this.engineLight);
    this.group.add(this.rocket);
    // the hero only needs Earth: fetch the rocket once that has had a head start
    this.loadTimer = setTimeout(() => this.loadRocket(), 1200);
  }

  loadRocket() {
    // the Contenaissance launcher: real 3D geometry built from the brand artwork (see buildRocket)
    const model = buildRocket(this.maxAniso);
    this.model = model;
    this.rocketBody.add(model);
    this.rocketReady = true;
    this.onRocket?.(model);
  }

  buildGround() {
    const d = tex('/textures/space/pbr/rock_diff_512.webp', { repeat: true, aniso: 8 });
    d.repeat.set(360, 360);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(9000, 9000),
      new THREE.MeshLambertMaterial({ map: d, color: new THREE.Color('#3a3a40') }),
    );
    ground.rotation.x = -Math.PI / 2;
    this.group.add(ground);
    // concrete apron around the pad
    const apron = new THREE.Mesh(new THREE.CircleGeometry(95, 64), new THREE.MeshLambertMaterial({ color: new THREE.Color('#55565a') }));
    apron.rotation.x = -Math.PI / 2;
    apron.position.y = 0.05;
    this.group.add(apron);
  }

  buildFacility() {
    // distant buildings, assembly halls and service structures (instanced)
    const n = this.mobile ? 40 : 80;
    const mat = new THREE.MeshLambertMaterial({ color: new THREE.Color('#2a2d33') });
    const boxes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, n);
    const M = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < n; i++) {
      const a = rand(i * 3.3) * Math.PI * 2;
      const r = 260 + rand(i * 5.1) * 700;
      const w = 8 + rand(i * 2.2) * 30;
      const h = 4 + Math.pow(rand(i * 7.7), 2) * 22;
      M.compose(new THREE.Vector3(Math.cos(a) * r, h / 2, Math.sin(a) * r - 200), q.setFromEuler(new THREE.Euler(0, rand(i) * 3, 0)), new THREE.Vector3(w, h, w * (0.6 + rand(i * 9) * 0.8)));
      boxes.setMatrixAt(i, M);
    }
    this.group.add(boxes);

    // facility lights: roads, aprons, the far town
    const N = this.mobile ? 500 : 1100;
    const pos = new Float32Array(N * 3);
    const col = new Float32Array(N * 3);
    const sodium = new THREE.Color('#ffb466');
    const white = new THREE.Color('#e8f0ff');
    for (let i = 0; i < N; i++) {
      let x;
      let z;
      const k = rand(i * 1.31);
      if (k < 0.35) {
        // two straight roads to the pad
        const t = rand(i * 2.7);
        const road = i % 2;
        x = road ? -40 + t * -1400 : 12 + (i % 4 < 2 ? -3 : 3);
        z = road ? -60 + (i % 4 < 2 ? -3 : 3) : 120 + t * 1200;
        if (road) x += (rand(i) - 0.5) * 2;
      } else if (k < 0.75) {
        const a = rand(i * 3.9) * Math.PI * 2;
        const r = 200 + rand(i * 4.3) * 900;
        x = Math.cos(a) * r + (rand(i * 6) - 0.5) * 40;
        z = Math.sin(a) * r - 200 + (rand(i * 7) - 0.5) * 40;
      } else {
        const a = rand(i * 8.1) * Math.PI * 2;
        const r = 1100 + rand(i * 9.4) * 700;
        x = Math.cos(a) * r;
        z = Math.sin(a) * r;
      }
      pos.set([x, 1 + rand(i * 5) * 4, z], i * 3);
      const c = rand(i * 11) < 0.7 ? sodium : white;
      col.set([c.r, c.g, c.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.facilityMat = new THREE.PointsMaterial({ size: 7, map: glowTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0 });
    this.facility = new THREE.Points(g, this.facilityMat);
    this.facility.frustumCulled = false;
    this.group.add(this.facility);
  }

  buildPlatformAndTower() {
    const steel = new THREE.MeshStandardMaterial({ color: new THREE.Color('#6b6f76'), metalness: 0.55, roughness: 0.55 });
    const concrete = new THREE.MeshStandardMaterial({ color: new THREE.Color('#77777a'), roughness: 0.95, metalness: 0 });
    this.steel = steel;
    // mobile launcher platform
    const plat = new THREE.Mesh(new THREE.BoxGeometry(44, PLATFORM_H, 36), concrete);
    plat.position.y = PLATFORM_H / 2;
    this.group.add(plat);
    const hole = new THREE.Mesh(new THREE.BoxGeometry(17, 0.3, 10), new THREE.MeshBasicMaterial({ color: 0x050505 }));
    hole.position.y = PLATFORM_H + 0.05;
    this.group.add(hole);
    // hold-down posts
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const post = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3, 1.4), steel);
      post.position.set(Math.cos(a) * 6.4, PLATFORM_H + 1.5, Math.sin(a) * 6.4);
      this.group.add(post);
    }

    // lattice umbilical tower: columns, rings and X braces as one instanced mesh
    const parts = [];
    const TX = 17;
    const TZ = 0;
    const W = 9;
    const H = 84;
    const L = 6;
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    corners.forEach(([cx, cz]) => parts.push({ p: [TX + (cx * W) / 2, PLATFORM_H + H / 2, TZ + (cz * W) / 2], s: [0.9, H, 0.9], r: [0, 0, 0] }));
    for (let y = 0; y <= H; y += L) {
      const yy = PLATFORM_H + y;
      parts.push({ p: [TX, yy, TZ - W / 2], s: [W, 0.5, 0.5], r: [0, 0, 0] });
      parts.push({ p: [TX, yy, TZ + W / 2], s: [W, 0.5, 0.5], r: [0, 0, 0] });
      parts.push({ p: [TX - W / 2, yy, TZ], s: [0.5, 0.5, W], r: [0, 0, 0] });
      parts.push({ p: [TX + W / 2, yy, TZ], s: [0.5, 0.5, W], r: [0, 0, 0] });
      if (y < H) {
        const diag = Math.hypot(W, L);
        const ang = Math.atan2(L, W);
        [-1, 1].forEach((sgn) => {
          parts.push({ p: [TX, yy + L / 2, TZ - W / 2], s: [diag, 0.32, 0.32], r: [0, 0, sgn * ang] });
          parts.push({ p: [TX, yy + L / 2, TZ + W / 2], s: [diag, 0.32, 0.32], r: [0, 0, sgn * ang] });
          parts.push({ p: [TX - W / 2, yy + L / 2, TZ], s: [0.32, 0.32, diag], r: [-sgn * ang, 0, 0] });
          parts.push({ p: [TX + W / 2, yy + L / 2, TZ], s: [0.32, 0.32, diag], r: [-sgn * ang, 0, 0] });
        });
      }
    }
    // swing arms to the rocket, each stopping just short of the hull at its height
    // (z = 0 runs between the flaps, which sit toward the back)
    [14, 36, 47.8, 56].forEach((h) => {
      const len = TX - W / 2 - (hullRadius(h) + 0.3);
      parts.push({ p: [TX - W / 2 - len / 2, PLATFORM_H + h, 0], s: [len, 1.6, 2.4], r: [0, 0, 0] });
    });
    // crane on top
    parts.push({ p: [TX - 4, PLATFORM_H + H + 2, 0], s: [16, 1, 1], r: [0, 0, 0] });
    const M = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const tower = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), steel, parts.length);
    parts.forEach((pt, i) => {
      M.compose(new THREE.Vector3(...pt.p), q.setFromEuler(new THREE.Euler(...pt.r)), new THREE.Vector3(...pt.s));
      tower.setMatrixAt(i, M);
    });
    this.group.add(tower);
    this.towerTop = new THREE.Vector3(TX, PLATFORM_H + H + 3, TZ);

    // red aviation beacons + white work lights up the tower
    const beacons = [];
    for (let y = 12; y <= H; y += 18) beacons.push([TX + W / 2 + 0.6, PLATFORM_H + y, TZ + W / 2 + 0.6]);
    beacons.push([TX - 12, PLATFORM_H + H + 3, 0]);
    const red = glowTexture('rgba(255,80,60,1)', 'rgba(255,30,20,0.3)');
    this.beacons = beacons.map((b, i) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: red, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0 }));
      s.position.set(...b);
      s.scale.setScalar(i === beacons.length - 1 ? 7 : 4.5);
      s.userData.ph = i * 0.7;
      this.group.add(s);
      return s;
    });
    const wl = glowTexture('rgba(255,244,225,1)', 'rgba(255,220,170,0.28)');
    this.worklights = [];
    for (let y = 6; y <= H; y += 6) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: wl, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0 }));
      s.position.set(TX - W / 2 - 0.4, PLATFORM_H + y, TZ + (y % 12 ? 3 : -3));
      s.scale.setScalar(3.2);
      s.userData.y = y / H;
      this.group.add(s);
      this.worklights.push(s);
    }
  }

  buildLights() {
    this.hemi = new THREE.HemisphereLight(0x5a6a90, 0x120d0a, 0.35);
    this.moon = new THREE.DirectionalLight(0x9fb4ff, 0.35);
    this.moon.position.set(-200, 300, -300);
    this.lights.add(this.hemi, this.moon);

    const fixtures = [
      [-48, 2, 52],
      [52, 2, 46],
      [-56, 2, -40],
      [44, 2, -54],
    ];
    const glow = glowTexture('rgba(255,250,240,1)', 'rgba(255,235,200,0.35)');
    this.floods = fixtures.map(([x, y, z], i) => {
      const light = new THREE.SpotLight(0xfff1dc, 0, 320, 0.36, 0.55, 2);
      light.position.set(x, y + 3, z);
      light.target.position.set(0, 30 + (i % 2) * 14, 0);
      this.lights.add(light, light.target);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0 }));
      s.position.set(x, y + 3, z);
      s.scale.setScalar(16);
      this.group.add(s);
      // light shaft
      const from = new THREE.Vector3(x, y + 3, z);
      const to = new THREE.Vector3(0, 30 + (i % 2) * 14, 0);
      const len = from.distanceTo(to) * 1.05;
      const geo = new THREE.CylinderGeometry(9, 0.8, len, 24, 1, true);
      geo.translate(0, -len / 2, 0);
      const U = { uColor: { value: new THREE.Color('#ffe9c8') }, uOpacity: { value: 0 } };
      const beam = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: U, vertexShader: BEAM_VS, fragmentShader: BEAM_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      beam.position.copy(to);
      beam.lookAt(from);
      beam.rotateX(-Math.PI / 2);
      this.group.add(beam);
      return { light, sprite: s, U };
    });
  }

  buildSmoke() {
    const N = this.mobile ? 70 : 150;
    this.smokeN = N;
    const geo = new THREE.PlaneGeometry(1, 1);
    this.smokeData = new Float32Array(N * 4);
    geo.setAttribute('aData', new THREE.InstancedBufferAttribute(this.smokeData, 4));
    this.smokeU = {
      map: { value: tex('/textures/space/fx/smoke.webp') },
      uLit: { value: new THREE.Color('#c9c4bf') },
      uShade: { value: new THREE.Color('#3b3a3d') },
      uHeat: { value: new THREE.Color('#ff8a30') },
    };
    this.smoke = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ uniforms: this.smokeU, vertexShader: SMOKE_VS, fragmentShader: SMOKE_FS, transparent: true, depthWrite: false }), N);
    this.smoke.frustumCulled = false;
    this.group.add(this.smoke);
    this.smokeSeeds = Array.from({ length: N }, (_, i) => ({
      side: i % 2 ? 1 : -1,
      a: rand(i * 1.9),
      b: rand(i * 2.7),
      c: rand(i * 3.3),
      d: rand(i * 4.1),
      trail: i >= N * 0.62,
    }));
    this.M = new THREE.Matrix4();
  }

  updateSmoke(time) {
    const s = this.state;
    const N = this.smokeN;
    const M = this.M;
    const data = this.smokeData;
    const lift = s.lift;
    for (let i = 0; i < N; i++) {
      const q = this.smokeSeeds[i];
      let x = 0;
      let y = 0;
      let z = 0;
      let size = 1;
      let alpha = 0;
      let heat = 0;
      if (!q.trail) {
        // ground billow: born through the ignition, thrown out of the trench both ways
        const born = q.a * 0.8;
        const age = clamp((s.smoke - born) / 0.55);
        if (age > 0) {
          const e = easeOut(age);
          const dist = 8 + e * (55 + q.b * 120);
          x = q.side * dist * (0.85 + q.c * 0.3);
          z = (q.d - 0.5) * (14 + e * 90);
          y = 2 + e * (6 + q.c * 34) + Math.sin(time * 0.3 + i) * 1.2;
          size = 10 + e * (40 + q.b * 50);
          alpha = Math.min(1, age * 4) * (0.95 - e * 0.4);
          heat = (1 - e) * s.ignite * 0.9;
        }
        // vapour vent before ignition (small, near the rocket)
        if (s.vent > 0 && i % 5 === 0) {
          const t = (time * 0.12 + q.a) % 1;
          const vx = q.side * (6 + t * 10);
          x = age > 0 ? x : vx;
          y = age > 0 ? y : PLATFORM_H + 18 + q.b * 30 + t * 6;
          z = age > 0 ? z : (q.d - 0.5) * 6;
          size = age > 0 ? size : 4 + t * 10;
          alpha = Math.max(alpha, s.vent * Math.sin(Math.PI * t) * 0.35);
        }
      } else {
        // exhaust column left by the climbing rocket
        if (lift > 1) {
          const k = (q.a + time * 0.02) % 1;
          const h = k * Math.min(lift, 520);
          y = PLATFORM_H + h;
          const spread = 2 + (1 - h / Math.max(lift, 1)) * 12 + h * 0.03;
          x = (q.b - 0.5) * spread;
          z = (q.c - 0.5) * spread;
          size = 8 + spread * 2.2;
          const nearRocket = 1 - clamp((lift - h) / 40);
          heat = nearRocket * 0.9;
          alpha = 0.75 * (0.35 + 0.65 * (1 - k)) * clamp(lift / 20);
        }
      }
      M.makeTranslation(x, y, z);
      this.smoke.setMatrixAt(i, M);
      data[i * 4] = size;
      data[i * 4 + 1] = q.a * 6.28 + time * 0.05 * q.side;
      data[i * 4 + 2] = alpha;
      data[i * 4 + 3] = heat;
    }
    this.smoke.instanceMatrix.needsUpdate = true;
    this.smoke.geometry.attributes.aData.needsUpdate = true;
  }

  /** on = 0 switches every pad light off without removing it */
  setLightsOn(on) {
    this.lightsOn = on;
  }

  update(time) {
    const s = this.state;
    const L = this.lightsOn ?? 1;
    this.hemi.intensity = 0.35 * L;
    this.moon.intensity = 0.35 * L;
    this.facilityMat.opacity = s.lights;
    this.beacons.forEach((b) => (b.material.opacity = s.tower * (0.45 + 0.55 * (Math.sin(time * 2.4 + b.userData.ph) > 0.2 ? 1 : 0.15))));
    this.worklights.forEach((w) => (w.material.opacity = smooth(seg(s.tower * 1.25 - w.userData.y * 0.25, 0, 1)) * 0.95));
    this.floods.forEach((f, i) => {
      const on = smooth(seg(s.flood * 4 - i * 0.6, 0, 1));
      f.light.intensity = on * 5200 * L;
      f.sprite.material.opacity = on;
      f.U.uOpacity.value = on * 0.16;
    });
    const p = s.ignite;
    updateEngines(this.engines, p, time);
    this.engineLight.intensity = p * 22000 * L;
    this.engineLight.position.set(0, PLATFORM_H + s.lift - 8, 0);
    this.rocket.position.set(
      (Math.random() - 0.5) * s.shake * 0.25,
      PLATFORM_H + s.lift + (Math.random() - 0.5) * s.shake * 0.12,
      (Math.random() - 0.5) * s.shake * 0.25,
    );
    this.updateSmoke(time);
  }
}
