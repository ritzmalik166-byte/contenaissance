'use client';

import { useRef } from 'react';
import { usePathname } from 'next/navigation';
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
  const pathname = usePathname();
  const isArticle = pathname?.startsWith('/blog/') ?? false;

  return (
    <div className={`journey is-ready site-chrome site-chrome--nav${isArticle ? ' site-chrome--article' : ''}`}>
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
