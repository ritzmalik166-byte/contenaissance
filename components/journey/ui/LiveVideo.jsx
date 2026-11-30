'use client';

import { useEffect, useRef } from 'react';

/**
 * a muted preview that only loads and plays while `live` (decorative: hidden from AT).
 * progressRef: an element whose scaleX follows the video's playback (0..1)
 */
export default function LiveVideo({ src, poster, live, className, progressRef }) {
  const ref = useRef(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (live) {
      if (!v.getAttribute('src')) v.src = src;
      v.play().catch(() => {});
    } else v.pause();
  }, [live, src]);
  useEffect(() => {
    const v = ref.current;
    if (!v || !progressRef || !live) return undefined;
    let raf = 0;
    const tick = () => {
      const bar = progressRef.current;
      if (bar && v.duration) bar.style.transform = `scaleX(${(v.currentTime / v.duration).toFixed(4)})`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [live, progressRef]);
  return <video ref={ref} className={className} poster={poster} muted loop playsInline preload="none" aria-hidden="true" tabIndex={-1} />;
}
