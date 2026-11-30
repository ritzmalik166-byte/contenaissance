'use client';

import { useRef } from 'react';
import { useReveal } from '../hooks';
import Navigation from './Navigation';
import { Footer } from '../Closing';
import '../journey.css';

/* =====================================================
   The journey pages' navigation and footer, for the
   ordinary pages (blog, career, posts…) so every page
   shares one nav and one footer. Each sits in its own
   small .journey scope (tokens + styles) and is
   "ready" at once: there is no WebGL world to wait for.
===================================================== */
export function SiteNav() {
  return (
    <div className="journey is-ready site-chrome site-chrome--nav">
      <Navigation />
    </div>
  );
}

export function SiteFooter() {
  const root = useRef(null);
  useReveal(root);
  return (
    <div ref={root} className="journey is-ready site-chrome site-chrome--footer">
      <Footer />
    </div>
  );
}
