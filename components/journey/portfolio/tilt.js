'use client';

import { useEffect, useState } from 'react';
import { isTouch, prefersReducedMotion } from '@/lib/user/gsap';

/**
 * 3D tilt toward the pointer. Writes --rx / --ry (deg) and --gx / --gy (%, the
 * glare's centre) on the element, eased in one rAF loop that stops when settled.
 * Styling does the rest: transform: perspective() rotateX(var(--rx)) rotateY(var(--ry)).
 */
export function useTilt(ref, { max = 9 } = {}) {
  useEffect(() => {
    const el = ref.current;
    if (!el || isTouch() || prefersReducedMotion()) return undefined;
    let raf = 0;
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    const tick = () => {
      cx += (tx - cx) * 0.12;
      cy += (ty - cy) * 0.12;
      el.style.setProperty('--rx', `${cy.toFixed(2)}deg`);
      el.style.setProperty('--ry', `${cx.toFixed(2)}deg`);
      raf = Math.abs(tx - cx) + Math.abs(ty - cy) > 0.02 ? requestAnimationFrame(tick) : 0;
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const move = (e) => {
      const r = el.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width;
      const ny = (e.clientY - r.top) / r.height;
      tx = (nx - 0.5) * 2 * max;
      ty = -(ny - 0.5) * 2 * max;
      el.style.setProperty('--gx', `${(nx * 100).toFixed(1)}%`);
      el.style.setProperty('--gy', `${(ny * 100).toFixed(1)}%`);
      el.classList.add('is-tilt');
      kick();
    };
    const leave = () => {
      tx = 0;
      ty = 0;
      el.classList.remove('is-tilt');
      kick();
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
    };
  }, [ref, max]);
}

/** true once the element has scrolled into view (stays true) */
/** true while the element is on screen (unlike useInView, it turns false again when it leaves) */
export function useOnScreen(ref, threshold = 0.35) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(([e]) => setOn(e.isIntersecting), { threshold });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, threshold]);
  return on;
}

export function useInView(ref, margin = '0px 0px -12% 0px') {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { rootMargin: margin, threshold: 0.05 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, margin]);
  return seen;
}
