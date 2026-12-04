'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { openVideo } from '@/components/VideoModal';
import { prefersReducedMotion } from '@/lib/user/gsap';

/* =====================================================
   THE ORBIT VIEW of the archive: every mission in the
   current world on a 3D ring (CSS 3D, no WebGL). Drag or
   swipe to spin it (with inertia), use the arrows or the
   keyboard, click a card to bring it to the front, click
   the front card to play it. Until it is touched it
   steps to the next card on its own every few seconds.
===================================================== */

const wrap = (i, n) => ((i % n) + n) % n;

export default function Orbit({ list }) {
  const n = list.length;
  const ring = useRef(null);
  const stage = useRef(null);
  const st = useRef({ a: 0, v: 0, target: null, drag: false, x: 0, moved: 0, idle: true, last: 0 });
  const [front, setFront] = useState(0);
  const step = n ? 360 / n : 360;

  // ring radius: the cards sit edge to edge with a little air
  const [card, setCard] = useState(300);
  useEffect(() => {
    const fit = () => setCard(window.innerWidth < 761 ? 200 : window.innerWidth < 1100 ? 250 : 300);
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  const radius = Math.max(card * 1.1, Math.round((card * 1.18) / (2 * Math.tan(Math.PI / Math.max(n, 3)))));

  // reset when the set changes
  useEffect(() => {
    st.current.a = 0;
    st.current.v = 0;
    st.current.target = null;
    st.current.idle = true;
    setFront(0);
  }, [list]);

  useEffect(() => {
    if (!n) return undefined;
    const s = st.current;
    const reduced = prefersReducedMotion();
    let raf = 0;
    let lastFront = -1;
    const tick = (now) => {
      const dt = Math.min(0.05, (now - (s.last || now)) / 1000);
      s.last = now;
      if (s.target != null) {
        const d = s.target - s.a;
        s.a += d * Math.min(1, dt * 7);
        if (Math.abs(d) < 0.05) {
          s.a = s.target;
          s.target = null;
        }
      } else if (!s.drag) {
        s.a += s.v * dt;
        s.v *= Math.pow(0.04, dt); // inertia decays
        if (Math.abs(s.v) < 2) {
          // settle on the nearest card
          s.v = 0;
          const snap = Math.round(s.a / step) * step;
          s.a += (snap - s.a) * Math.min(1, dt * 5);
        }
      }
      if (ring.current) ring.current.style.transform = `translateZ(${-radius}px) rotateY(${s.a.toFixed(3)}deg)`;
      const f = wrap(Math.round(-s.a / step), n);
      if (f !== lastFront) {
        lastFront = f;
        setFront(f);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    // auto-advance while untouched (and on screen)
    const auto = reduced
      ? 0
      : setInterval(() => {
          if (!s.idle || s.drag || document.hidden || !stage.current) return;
          const r = stage.current.getBoundingClientRect();
          if (r.bottom < 0 || r.top > window.innerHeight) return;
          s.target = (s.target ?? Math.round(s.a / step) * step) - step;
        }, 3200);
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(auto);
    };
  }, [n, step, radius]);

  const go = useCallback(
    (d) => {
      const s = st.current;
      s.idle = false;
      s.v = 0;
      const base = s.target ?? Math.round(s.a / step) * step;
      s.target = base - d * step;
    },
    [step],
  );
  const toIndex = (i) => {
    const s = st.current;
    s.idle = false;
    s.v = 0;
    const cur = Math.round(-s.a / step);
    let d = wrap(i - wrap(cur, n), n);
    if (d > n / 2) d -= n;
    s.target = -(cur + d) * step;
  };

  // drag / swipe
  useEffect(() => {
    const el = stage.current;
    if (!el) return undefined;
    const s = st.current;
    let lastX = 0;
    let lastT = 0;
    const down = (e) => {
      if (e.button != null && e.button !== 0) return;
      s.drag = true;
      s.idle = false;
      s.target = null;
      s.moved = 0;
      s.x = e.clientX;
      lastX = e.clientX;
      lastT = performance.now();
      el.classList.add('is-drag');
    };
    const move = (e) => {
      if (!s.drag) return;
      const dx = e.clientX - s.x;
      s.x = e.clientX;
      s.moved += Math.abs(dx);
      const k = 0.22;
      s.a += dx * k;
      const now = performance.now();
      const dt = Math.max(1, now - lastT) / 1000;
      s.v = ((e.clientX - lastX) * k) / dt;
      lastX = e.clientX;
      lastT = now;
    };
    const up = () => {
      if (!s.drag) return;
      s.drag = false;
      s.v = Math.max(-400, Math.min(400, s.v));
      el.classList.remove('is-drag');
    };
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, []);

  if (!n) return null;
  const m = list[front];
  const pick = (i, item) => {
    // a drag that ends on a card is not a click
    if (st.current.moved > 10) return;
    // any card plays its film (and turns to the front behind the player);
    // with the ring auto-turning, "front only" made most clicks just rotate it
    if (i !== front) toIndex(i);
    if (item.full) openVideo(item.full, item.poster);
  };

  return (
    <div className="pv-orbit">
      <div
        ref={stage}
        className="pv-orbit__stage"
        style={{ '--card': `${card}px` }}
        tabIndex={0}
        role="group"
        aria-roledescription="carousel"
        aria-label="Mission orbit. Use the arrow keys to turn it."
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            go(1);
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            go(-1);
          } else if (e.key === 'Enter' && m.full) openVideo(m.full, m.poster);
        }}
      >
        <div className="pv-orbit__tilt">
          <div ref={ring} className="pv-orbit__ring">
            {list.map((it, i) => (
              <button
                key={it.code}
                type="button"
                tabIndex={-1}
                className={`pv-orbit__card${i === front ? ' is-front' : ''}`}
                style={{ transform: `rotateY(${i * step}deg) translateZ(${radius}px)` }}
                onClick={() => pick(i, it)}
                aria-label={`${it.title}. Play`}
              >
                <img src={it.thumb || it.poster} alt="" loading="lazy" decoding="async" draggable={false} />
                <span className="pv-orbit__code">{it.code}</span>
                {it.full && i === front && <span className="pv-orbit__play" aria-hidden="true" />}
              </button>
            ))}
          </div>
        </div>
        <span className="pv-orbit__floor" aria-hidden="true" />
      </div>

      <div className="pv-orbit__info" aria-live="polite">
        <button type="button" className="pv-orbit__arrow" onClick={() => go(-1)} aria-label="Previous mission">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path d="M20 12H5M11 6l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </button>
        <div key={m.code} className="pv-orbit__text">
          <p className="ij-mono">
            {m.code} <span>·</span> {m.category}
          </p>
          <h3>{m.title}</h3>
          <p>{m.summary}</p>
          {m.full && (
            <button type="button" className="ij-explore" onClick={() => openVideo(m.full, m.poster)}>
              Play mission <span aria-hidden="true">→</span>
            </button>
          )}
        </div>
        <button type="button" className="pv-orbit__arrow" onClick={() => go(1)} aria-label="Next mission">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path d="M4 12h15M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </button>
      </div>
    </div>
  );
}
