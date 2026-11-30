'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

/* =====================================================
   A full-screen image viewer, the still-image twin of the
   video modal: openImage(src, alt) from anywhere; closes on
   the backdrop, the ✕ button or Esc.
===================================================== */
export const openImage = (src, alt = '') => window.dispatchEvent(new CustomEvent('image:open', { detail: { src, alt } }));

export default function ImageModal() {
  const [img, setImg] = useState(null);
  useEffect(() => {
    const open = (e) => setImg(e.detail);
    const key = (e) => e.key === 'Escape' && setImg(null);
    window.addEventListener('image:open', open);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('image:open', open);
      window.removeEventListener('keydown', key);
    };
  }, []);
  useEffect(() => {
    if (img) window.__lenis?.stop();
    else window.__lenis?.start();
  }, [img]);
  if (!img) return null;
  return createPortal(
    <div className="j-imgmodal" role="dialog" aria-modal="true" aria-label={img.alt || 'Image'} onClick={() => setImg(null)}>
      <button type="button" className="j-imgmodal__close" onClick={() => setImg(null)} aria-label="Close">
        ✕
      </button>
      <img src={img.src} alt={img.alt} onClick={(e) => e.stopPropagation()} />
    </div>,
    document.body,
  );
}
