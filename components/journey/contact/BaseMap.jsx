'use client';

import { useMemo, useState } from 'react';

/* =====================================================
   A stylised night map of the studio's neighbourhood —
   drawn in SVG (no map provider, no API key): city blocks
   on a tilted street grid, a few parks, one glowing gold
   expressway and a pulsing pin on the base. The +/− zoom
   scales the map around the pin. Purely decorative: the
   real route lives behind "Get directions".
===================================================== */

const W = 1200;
const H = 440;
const PIN = { x: 715, y: 205 };
// the expressway, low-left to high-right, passing just under the pin
const ROAD = 'M-40 430 C 260 330, 520 250, 715 214 S 1040 120, 1240 40';

const rand = (i) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

export default function BaseMap({ label }) {
  const [zoom, setZoom] = useState(1);
  // blocks on a grid rotated with the street pattern; seeded, so SSR and client match
  const blocks = useMemo(() => {
    const out = [];
    let k = 0;
    for (let gy = -6; gy < 14; gy++) {
      for (let gx = -4; gx < 30; gx++) {
        k++;
        const w = 34 + rand(k) * 30;
        const h = 22 + rand(k + 0.5) * 26;
        const park = rand(k * 3.1) < 0.06;
        const shade = 22 + Math.floor(rand(k * 1.7) * 18);
        // rounded: Math.sin differs in the last digits between Node and browsers (hydration)
        const r1 = (v) => Math.round(v * 10) / 10;
        out.push({ x: r1(gx * 70 + rand(k * 2.3) * 8), y: r1(gy * 52 + rand(k * 4.1) * 6), w: r1(w), h: r1(h), fill: park ? '#1d3323' : `rgb(${shade},${shade + 2},${shade + 4})`, o: park ? 0.85 : 0.9 });
      }
    }
    return out;
  }, []);

  const z = (d) => setZoom((v) => Math.min(2.2, Math.max(1, +(v + d).toFixed(2))));

  return (
    <div className="lp-map">
      <svg className="lp-map__svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <filter id="lp-road-glow" x="-10%" y="-50%" width="120%" height="200%">
            <feGaussianBlur stdDeviation="6" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <radialGradient id="lp-map-vignette" cx="60%" cy="50%" r="75%">
            <stop offset="55%" stopColor="#000" stopOpacity="0" />
            <stop offset="100%" stopColor="#000" stopOpacity="0.75" />
          </radialGradient>
        </defs>
        <rect width={W} height={H} fill="#0d0e10" />
        <g style={{ transform: `scale(${zoom})`, transformOrigin: `${PIN.x}px ${PIN.y}px`, transition: 'transform 0.7s cubic-bezier(0.22,1,0.36,1)' }}>
          <g transform="rotate(-22 600 220)">
            {blocks.map((b, i) => (
              <rect key={i} x={b.x - 250} y={b.y - 200} width={b.w} height={b.h} rx="2" fill={b.fill} opacity={b.o} />
            ))}
          </g>
          {/* secondary roads */}
          <path d="M-40 150 C 300 190, 700 330, 1240 380" fill="none" stroke="#3a3c40" strokeWidth="2" opacity="0.7" />
          <path d="M120 -20 C 260 160, 420 300, 520 460" fill="none" stroke="#3a3c40" strokeWidth="1.6" opacity="0.6" />
          <path d="M900 -20 C 870 140, 830 300, 800 460" fill="none" stroke="#34363a" strokeWidth="1.4" opacity="0.6" />
          {/* the expressway */}
          <path d={ROAD} fill="none" stroke="#e9b949" strokeWidth="4" filter="url(#lp-road-glow)" opacity="0.95" />
          <path d={ROAD} fill="none" stroke="#fff2c4" strokeWidth="1.2" opacity="0.8" />
          <text x="985" y="128" className="lp-map__road">Noida Expressway</text>
          {/* the pin */}
          <g transform={`translate(${PIN.x} ${PIN.y})`}>
            <circle r="60" className="lp-map__ring" />
            <circle r="60" className="lp-map__ring lp-map__ring--2" />
            <circle r="34" fill="none" stroke="#e9b949" strokeOpacity="0.35" />
            <circle r="9" fill="#e9b949" opacity="0.25" />
            <path d="M0 -6 C -9 -6 -13 -14 -13 -19 a13 13 0 0 1 26 0 C 13 -14 9 -6 0 -6 Z" transform="translate(0 0)" fill="#e9b949" />
            <circle cy="-19" r="4.5" fill="#0d0e10" />
            <text x="18" y="32" className="lp-map__label">{label}</text>
          </g>
        </g>
        <rect width={W} height={H} fill="url(#lp-map-vignette)" pointerEvents="none" />
      </svg>
      <div className="lp-map__zoom" role="group" aria-label="Map zoom">
        <button type="button" onClick={() => z(0.3)} disabled={zoom >= 2.2} aria-label="Zoom in">
          +
        </button>
        <button type="button" onClick={() => z(-0.3)} disabled={zoom <= 1} aria-label="Zoom out">
          −
        </button>
      </div>
    </div>
  );
}
