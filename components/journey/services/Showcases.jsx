'use client';

import { useEffect, useRef, useState } from 'react';
import { openVideo } from '@/components/VideoModal';
import { media } from '@/lib/journey/services-data';
import LiveVideo from '../ui/LiveVideo';
import { openImage } from '../ui/ImageModal';

/* =====================================================
   One small "proof" object per world, sitting between the
   copy and the planet. Each is only animated (videos play,
   counters tick, stages cycle) while its world is `live`
   (the current chapter and arrived), so off-screen worlds
   cost nothing.
===================================================== */

/** a counter that ticks every `ms` while live */
function useTicker(live, ms, start = 0) {
  const [n, setN] = useState(start);
  useEffect(() => {
    if (!live) return undefined;
    const id = setInterval(() => setN((x) => x + 1), ms);
    return () => clearInterval(id);
  }, [live, ms]);
  return n;
}

const tc = (s) => `00:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

/* 01 · AI brand films — a curved film band wrapped round the planet like a ring.
   Every frame is a segment of the strip (sprockets and all), angled a step
   further round a tilted ring; the scroll turns the band round the world (--p
   from the engine). It flies in from the right as the chapter arrives. Each
   frame is a real film: the front one plays, any one opens the player */
function FilmShow({ live }) {
  const t = useTicker(live, 1000, 24);
  const R = media.filmReel;
  const mid = Math.floor(R.length / 2);
  return (
    <div className="sv-band" style={{ '--n': R.length, '--mid': mid }}>
      <p className="sv-film__meta ij-mono">
        <i className="sv-rec" aria-hidden="true" /> REC <span>{tc(t)}</span>
        <span>2.39 : 1</span>
        <span className="sv-hide-sm">Contenaissance / AI Brand Films</span>
      </p>
      <div className="sv-band__stage">
        <div className="sv-band__track">
          {R.map((m, i) => (
            <button key={m.poster} type="button" className={`sv-band__seg${i === mid ? ' sv-band__seg--hero' : ''}`} style={{ '--i': i }} onClick={() => openVideo(m.full, m.poster)} data-cursor="PLAY" aria-label={`Play film ${i + 1}`}>
              <span className="sv-band__pic">
                {/* the three frames facing us play; the rest show their poster */}
                <LiveVideo src={m.preview} poster={m.poster} live={live && Math.abs(i - mid) <= 1} />
                <span className="sv-play" aria-hidden="true" />
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/* 02 · Digital-first content — three phones, feed / story / reel */
function Phone({ m, i, live }) {
  const bar = useRef(null);
  return (
    <figure className={`sv-phone sv-phone--${i}`}>
      <button type="button" className="sv-phone__screen" onClick={() => openVideo(m.full || m.preview, m.poster)} data-cursor="PLAY" aria-label={`Play ${m.label} video`}>
        <LiveVideo src={m.preview} poster={m.poster} live={live} progressRef={bar} />
        <span className="sv-phone__notch" aria-hidden="true" />
        <span className="sv-phone__bar" aria-hidden="true">
          <i ref={bar} />
        </span>
        <span className="sv-heart" aria-hidden="true">
          ♥
        </span>
        {m.caption && <span className="sv-phone__cap">{m.caption}</span>}
      </button>
      <figcaption className="ij-mono">{m.label}</figcaption>
    </figure>
  );
}
function PhonesShow({ live }) {
  return (
    <div className="sv-phones">
      <span className="sv-chip sv-phones__drop">
        <b aria-hidden="true">✦</b> New drop is live
      </span>
      {media.phones.map((m, i) => (
        <Phone key={m.label} m={m} i={i} live={live} />
      ))}
    </div>
  );
}

/* 03 · AI-powered campaigns — live stages, the leading variant changes */
const STAGES = ['Launch', 'Learn', 'Optimise', 'Scale'];
const ABC = ['A', 'B', 'C', 'D'];
const STAT = ['CTR 2.1%', 'CTR 3.4%', 'CTR 4.8%', 'ROAS 5.2×'];
function CampaignShow({ live }) {
  const C = media.campaign;
  const [n, setN] = useState(1);
  const [hold, setHold] = useState(false);
  // advances slowly on its own; pauses while the pointer is over it
  useEffect(() => {
    if (!live || hold) return undefined;
    const id = setInterval(() => setN((x) => x + 1), 3800);
    return () => clearInterval(id);
  }, [live, hold, n]);
  const go = (d) => setN((x) => (x + d + C.length * 100) % (C.length * 100));
  const s = n % 4;
  const lead = n % C.length;
  const alt = (n + 1) % C.length;
  return (
    <div className={`sv-camp${hold ? ' is-held' : ''}`} onPointerEnter={() => setHold(true)} onPointerLeave={() => setHold(false)}>
      <div className="sv-camp__dash">
        <p className="ij-mono">
          <i className="sv-dot" aria-hidden="true" /> Campaign intelligence / {hold ? 'paused' : 'live'}
        </p>
        <ol>
          {STAGES.map((x, i) => (
            <li key={x} className={`${i <= s ? 'is-on' : ''}${i === s ? ' is-cur' : ''}`}>
              <button type="button" onClick={() => setN(i)} aria-label={`Show stage ${x}`}>
                <i aria-hidden="true" />
                <span>{x}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
      {/* every variant stays mounted; the current one cross-fades in */}
      <figure className="sv-camp__lead sv-zoomable" onClick={(e) => !e.target.closest('button') && openImage(C[lead], `Campaign variant ${ABC[lead]}`)} data-cursor="VIEW">
        {C.map((src, i) => (
          <img key={src} className={i === lead ? 'is-cur' : ''} src={src} alt="" loading="lazy" decoding="async" />
        ))}
        <figcaption className="sv-badge sv-badge--gold">Variant {ABC[lead]} · Leading</figcaption>
        <span key={s} className="sv-stat ij-mono">
          {STAGES[s]} · {STAT[s]}
        </span>
        <div className="sv-camp__nav">
          <button type="button" onClick={() => go(-1)} aria-label="Previous variant" data-cursor="PREV">
            ←
          </button>
          <span className="sv-camp__dots" aria-hidden="true">
            {C.map((src, i) => (
              <i key={src} className={i === lead ? 'is-cur' : ''} />
            ))}
          </span>
          <button type="button" onClick={() => go(1)} aria-label="Next variant" data-cursor="NEXT">
            →
          </button>
        </div>
      </figure>
      <figure className="sv-camp__alt sv-zoomable" onClick={() => openImage(C[alt], `Campaign variant ${ABC[alt]}`)} data-cursor="VIEW">
        {C.map((src, i) => (
          <img key={src} className={i === alt ? 'is-cur' : ''} src={src} alt="" loading="lazy" decoding="async" />
        ))}
        <figcaption className="sv-badge">Variant {ABC[alt]}</figcaption>
      </figure>
    </div>
  );
}

/* 04 · Visual identity — an application, a type specimen, the palette */
const SWATCHES = ['#f3eee4', '#e9b949', '#0b0b0b', '#8fa8ff'];
const APPS = ['Brand key visual', 'Film title card', 'Web landing', 'Social system'];
function IdentityShow({ live }) {
  const [n, setN] = useState(0);
  const [hold, setHold] = useState(false);
  // changes slowly; stays put while the pointer is over the board
  useEffect(() => {
    if (!live || hold) return undefined;
    const id = setInterval(() => setN((x) => x + 1), 4200);
    return () => clearInterval(id);
  }, [live, hold]);
  const k = n % media.identity.length;
  return (
    <div className="sv-id" onPointerEnter={() => setHold(true)} onPointerLeave={() => setHold(false)}>
      <span className="sv-id__grid" aria-hidden="true" />
      <figure className="sv-id__img">
        {media.identity.map((src, i) => (
          <img key={src} className={`sv-id__slide${i === k ? ' is-cur' : ''}`} src={src} alt="" loading="lazy" decoding="async" />
        ))}
        <figcaption key={k} className="sv-badge sv-id__cap">
          {APPS[k]}
        </figcaption>
      </figure>
      <div className="sv-id__type">
        <b>Aa</b>
        <p className="ij-mono">Plus Jakarta Sans</p>
        <ul aria-label="Core colours">
          {SWATCHES.map((c, i) => (
            <li key={c} className={i === k ? 'is-cur' : ''} style={{ '--c': c, '--i': i }} />
          ))}
        </ul>
      </div>
      <p className="sv-id__note ij-mono">Grid 8 · Type scale 1.25 · 4 core colours</p>
    </div>
  );
}

/* 05 · AI creative services — prompt → model → frame, the image resolves */
const PIPE = ['Prompt', 'Model', 'Frame'];
function CreativeShow({ live }) {
  const S = media.creative;
  const [n, setN] = useState(2);
  const [hold, setHold] = useState(false);
  // slow steps; paused while the pointer is over the board
  useEffect(() => {
    if (!live || hold) return undefined;
    const id = setInterval(() => setN((x) => x + 1), 3200);
    return () => clearInterval(id);
  }, [live, hold, n]);
  const k = n % 3;
  const pk = Math.floor(n / 3) % S.length;
  return (
    <div className={`sv-gen is-k${k}`} onPointerEnter={() => setHold(true)} onPointerLeave={() => setHold(false)}>
      <div className="sv-gen__stage">
        <figure className="sv-gen__card sv-gen__card--back">
          {S.map((m, i) => (
            <img key={m.image} className={`sv-gen__slide${i === pk ? ' is-cur' : ''}`} src={m.image} alt="" loading="lazy" decoding="async" />
          ))}
        </figure>
        <button type="button" className="sv-gen__card sv-gen__card--front" onClick={() => openVideo(S[pk].video, S[pk].poster)} data-cursor="PLAY" aria-label="Play the final frame">
          {S.map((m, i) => (
            <span key={m.video} className={`sv-gen__slide${i === pk ? ' is-cur' : ''}`}>
              <LiveVideo src={m.video} poster={m.poster} live={live && i === pk} />
            </span>
          ))}
          <span className="sv-gen__noise" aria-hidden="true" />
        </button>
      </div>
      <ol className="sv-gen__pipe">
        {PIPE.map((x, i) => (
          <li key={x} className={i === k ? 'is-cur' : i < k ? 'is-done' : ''}>
            <button type="button" onClick={() => setN(Math.floor(n / 3) * 3 + i)} aria-pressed={i === k}>
              {x}
            </button>
          </li>
        ))}
      </ol>
      <p className="sv-gen__note ij-mono">Human brief → generative models → crafted final frame</p>
    </div>
  );
}

/* 06 · Digital marketing — channels signalling into one point on Earth */
const HUB = { x: 30, y: 46 };
const NODES = [
  { t: 'Search', x: 52, y: 6 },
  { t: 'Social', x: 82, y: 28 },
  { t: 'Paid media', x: 76, y: 58 },
  { t: 'Web', x: 14, y: 94 },
];
// the chart plots the channels in this order: Web → Paid media → Social → Search
const ORDER = [3, 2, 1, 0];
const PTS = [
  { x: 8, y: 76 },
  { x: 74, y: 62 },
  { x: 140, y: 36 },
  { x: 192, y: 10 },
];
// one smooth (Catmull-Rom) segment per leg, so every leg ends exactly on its point
const SEGS = PTS.slice(0, -1).map((p, i) => {
  const a = PTS[Math.max(0, i - 1)];
  const b = PTS[i + 1];
  const c = PTS[Math.min(PTS.length - 1, i + 2)];
  const r = (v) => Math.round(v * 10) / 10;
  return `M${p.x} ${p.y} C ${r(p.x + (b.x - a.x) / 6)} ${r(p.y + (b.y - a.y) / 6)}, ${r(b.x - (c.x - p.x) / 6)} ${r(b.y - (c.y - p.y) / 6)}, ${b.x} ${b.y}`;
});
const GROWTH = ['+24%', '+68%', '+112%', '+160%'];
function NetworkShow({ live }) {
  const n = useTicker(live, 1900, 0);
  // four steps add a point each, a fifth holds the full curve, then it replots
  const step = n % 5;
  const shown = Math.min(step, 3);
  const cur = step < 4 ? ORDER[step] : -1;
  const loop = Math.floor(n / 5);
  return (
    <div className="sv-net">
      <svg className="sv-net__lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {NODES.map((nd, i) => (
          <line key={nd.t} className={i === cur ? 'is-cur' : ''} x1={HUB.x} y1={HUB.y} x2={nd.x} y2={nd.y} vectorEffect="non-scaling-stroke" />
        ))}
        {/* a signal shoots from the hub to the channel being plotted */}
        {cur >= 0 && <line key={`shot${n}`} className="sv-net__shot" x1={HUB.x} y1={HUB.y} x2={NODES[cur].x} y2={NODES[cur].y} pathLength="1" vectorEffect="non-scaling-stroke" />}
      </svg>
      <span className="sv-net__hub" style={{ left: `${HUB.x}%`, top: `${HUB.y}%` }} aria-hidden="true" />
      {NODES.map((nd, i) => (
        <span key={nd.t} className={`sv-net__node ij-mono${i === cur ? ' is-cur' : ''}`} style={{ left: `${nd.x}%`, top: `${nd.y}%`, '--i': i }}>
          <i aria-hidden="true">{i === cur && <b key={n} className="sv-net__ping" />}</i>
          {nd.t}
        </span>
      ))}
      <div className="sv-net__chart">
        <p className="ij-mono">
          Signal growth · {NODES[ORDER[shown]].t} <b key={shown} className="sv-net__count">{GROWTH[shown]}</b>
        </p>
        <svg viewBox="0 0 200 92" aria-hidden="true">
          <line x1="6" y1="88" x2="194" y2="88" />
          {/* legs already drawn stay; the newest leg draws itself in */}
          {SEGS.map((d, j) => (j < shown ? <path key={`${loop}-${j}`} className={`sv-net__seg${j === shown - 1 && step < 4 ? ' is-new' : ''}`} d={d} pathLength="1" /> : null))}
          {PTS.map((p, j) => (
            // a point turns gold only once its leg has fully arrived
            <g key={`${loop}-${j}`} className={`sv-net__pt${j < shown || (j === shown && step === 4) ? ' is-on' : ''}${j === shown && step < 4 ? ' is-cur' : ''}${j === 0 && shown === 0 ? ' is-first' : ''}`}>
              <circle className="sv-net__halo" cx={p.x} cy={p.y} r="6" />
              <circle cx={p.x} cy={p.y} r="2.6" />
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}

/* 01 · AI brand films — a planetary ring round Mars itself. It is pinned by the
   engine to the planet's centre and sized from its on-screen radius (--r), so it
   always wraps the world. The ring is a continuous film band (frames + sprockets)
   on a tilted orbit with a glowing orange orbit line; only the half in front of
   the planet faces us (the back half is hidden behind the world). It spins
   slowly and turns further with the scroll (--p). Click any frame to play it */
const RING_N = 17; // frame count: wide enough to read each thumbnail, many enough for a smooth curve
/** one layer of the ring: 'front' shows the picture side (the near half faces us),
    'back' shows the film's inner side (only the far half faces us) */
function RingLayer({ side, live }) {
  const R = media.filmReel;
  return (
    <div className="sv-r3__space">
      <div className="sv-r3__tilt">
        <div className="sv-r3__spin">
          <div className="sv-r3__band">
            {Array.from({ length: RING_N }, (_, i) => {
              const m = R[i % R.length];
              if (side === 'back') {
                return (
                  <span key={i} className="sv-r3__seg sv-r3__seg--back" data-k={i} style={{ '--i': i, '--d': i <= RING_N / 2 ? i : i - RING_N }} aria-hidden="true">
                    <span className="sv-r3__face sv-r3__face--in">
                      <img src={m.poster} alt="" loading="lazy" decoding="async" />
                    </span>
                  </span>
                );
              }
              return (
                <button key={i} type="button" className="sv-r3__seg" data-k={i} style={{ '--i': i, '--d': i <= RING_N / 2 ? i : i - RING_N }} onClick={() => openVideo(m.full, m.poster)} data-cursor="PLAY" aria-label={`Play film ${(i % R.length) + 1}`} tabIndex={i < R.length ? 0 : -1}>
                  <span className="sv-r3__face sv-r3__face--out">
                    <span className="sv-r3__pic">
                      <img src={m.poster} alt="" loading="lazy" decoding="async" />
                      <span className="sv-play" aria-hidden="true" />
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/* 01 · AI brand films — a Saturn-style ring of film round Mars. Pinned by the
   engine to the planet's centre and sized from its on-screen radius (--r).
   Two layers share one orbit: the far half (the film's inner side) is drawn
   behind and masked out where the planet's disc is, the near half (the
   pictures) passes in front; a soft shadow of the ring falls on the planet.
   It spins slowly and turns further with the scroll (--p). Click a frame */
export function FilmRing({ live }) {
  const t = useTicker(live, 1000, 24);
  const root = useRef(null);
  const [formed, setFormed] = useState(false);

  /* entrance: the cards come in one behind another along the ring's front tangent
     (a straight line from beyond the right edge of the screen), and each one turns
     onto the elliptical orbit as it reaches the front of the planet — so the first
     cards are already curving round Mars while the last are still sliding in.
     Card k travels ψ = h − k·step along the path: ψ < 0 is the straight entry
     line (x = −ψ·R in front of the planet), ψ ≥ 0 is the orbit (rotateY(−ψ)).
     At the end every card lands exactly on its ring slot (rotateY(k·step)) and
     the CSS ring takes over (spin, scroll turn). */
  useEffect(() => {
    const el = root.current;
    if (!el) return undefined;
    const segs = [...el.querySelectorAll('.sv-r3__seg')];
    if (!live) {
      setFormed(false);
      return undefined;
    }
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) {
      setFormed(true);
      return undefined;
    }
    const anchor = el.closest('[data-anchor]');
    const r = parseFloat(getComputedStyle(anchor || el).getPropertyValue('--r')) || 300;
    const R = r * 1.34; // same as --R in the CSS
    const step = (Math.PI * 2) / RING_N;
    const end = RING_N * step; // card k ends at ψ = (N − k)·step ≡ its slot k·step
    const start = -(window.innerWidth * 0.9) / R; // card 0 starts beyond the right edge
    const D = 3600;
    const ease = (x) => 1 - Math.pow(1 - x, 3);
    const place = (h) => {
      for (const sg of segs) {
        const k = Number(sg.dataset.k);
        const psi = h - k * step;
        sg.style.transform =
          psi < 0
            ? `translate(-50%, -50%) translate3d(${(-psi * R).toFixed(1)}px, 0, ${R.toFixed(1)}px)`
            : `translate(-50%, -50%) rotateY(${(-psi).toFixed(4)}rad) translateZ(${R.toFixed(1)}px)`;
      }
    };
    setFormed(false);
    place(start);
    let raf = 0;
    const t0 = performance.now() + 150;
    const tick = (now) => {
      const x = Math.min(1, Math.max(0, (now - t0) / D));
      place(start + (end - start) * ease(x));
      if (x < 1) raf = requestAnimationFrame(tick);
      else {
        for (const sg of segs) sg.style.transform = '';
        setFormed(true);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [live]);

  return (
    <div ref={root} className={`sv-r3${formed ? ' is-formed' : ''}`}>
      <p className="sv-r3__meta ij-mono" aria-hidden="true">
        <i className="sv-rec" /> REC <span>{tc(t)}</span>
        <span>2.39 : 1</span>
        <span>Contenaissance / AI Brand Films</span>
      </p>
      <div className="sv-r3__layer sv-r3__layer--back" aria-hidden="true">
        <RingLayer side="back" live={live} />
      </div>
      <span className="sv-r3__shade" aria-hidden="true" />
      <div className="sv-r3__layer sv-r3__layer--front">
        <RingLayer side="front" live={live} />
      </div>
    </div>
  );
}

const SHOWS = { film: FilmShow, phones: PhonesShow, campaign: CampaignShow, identity: IdentityShow, creative: CreativeShow, network: NetworkShow };

export default function Showcase({ kind, live }) {
  const C = SHOWS[kind];
  return C ? <C live={live} /> : null;
}
