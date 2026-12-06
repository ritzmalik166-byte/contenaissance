'use client';

import { useState } from 'react';
import BaseMap from './BaseMap';
import Button from '../ui/Button';
import { Kicker } from '../ui/Text';
import { hero, coords, finale, site, BASE, directionsUrl, mapsUrl, mapEmbedUrl } from '@/lib/journey/contact-data';

/* =====================================================
   The HTML layer of the contact journey (Chapter 04 · The
   Launchpad). Same grammar as the other pages: tall
   [data-ch] sections with a sticky stage, beats faded by
   the engine, [data-anchor="base"] pinned to the studio's
   beacon on the globe.
===================================================== */

/* 01 — IN ORBIT: open a channel */
export function HeroChapter() {
  return (
    <section className="j-ch lp-hero" data-ch="hero" aria-labelledby="lp-title">
      <div className="j-stage">
        <div className="j-beat j-left lp-hero__copy" data-in="-1" data-out="9">
          <Kicker>
            {hero.kicker[0]} <span className="ij-sep" aria-hidden="true" /> {hero.kicker[1]}
          </Kicker>
          <h1 id="lp-title" className="j-display lp-hero__title">
            {hero.title[0]}
            <br />
            {hero.title[1]}
            <br />
            {hero.title[2]}
          </h1>
          <p className="j-lead">{hero.sub}</p>
          <div className="lp-hero__row">
            <Button href="#brief" cursor="BRIEF" className="lp-down">
              {hero.cta}
            </Button>
            <p className="ij-mono lp-live">
              <i aria-hidden="true" /> Channel open
            </p>
          </div>
        </div>

        <div className="j-anchor" data-anchor="sat">
          <p className="j-beat lp-sat" data-in="-1" data-out="0.9" data-f="0.25" aria-hidden="true">
            CT-SAT 01 <span>·</span> Signal acquired
          </p>
        </div>

      </div>
    </section>
  );
}

/* 03 — FIND OUR BASE: a night map of the neighbourhood (ordinary flow) */
export function CoordsChapter() {
  // the drawn night map shows first; hovering (or tapping) reveals the real map
  const [real, setReal] = useState(false);
  return (
    <section id="base" className="lp-coords" data-ch="coords" aria-labelledby="lp-coords-title">
      <div className="j-wrap">
        <header className="lp-coords__head">
          <div>
            <Kicker>{coords.kicker}</Kicker>
            <h2 id="lp-coords-title" className="j-display j-display--lg" data-reveal>
              {coords.title}
            </h2>
          </div>
          <p className="lp-coords__readout" aria-hidden="true">
            {BASE.coords} <span>(approx.)</span>
          </p>
        </header>

        <div
          className="lp-view"
          // a data attribute, not a class: the scroll reveal adds .is-in to this element
          // and a className change from React would wipe it (hiding the whole map)
          data-real={real ? 'true' : 'false'}
          data-reveal
          onPointerEnter={(e) => e.pointerType === 'mouse' && setReal(true)}
          onPointerLeave={(e) => e.pointerType === 'mouse' && setReal(false)}
          onClick={() => setReal(true)}
        >
          <BaseMap label={BASE.label} />
          <div className="lp-map lp-map--real">
            <iframe
              className="lp-map__frame"
              src={mapEmbedUrl}
              title={`Map: ${BASE.address}`}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
          </div>
          <div className="lp-card">
            <p className="ij-mono">
              Base <span>·</span> Noida, India
            </p>
            <h3>Contenaissance</h3>
            <address>{BASE.address}</address>
            <div className="lp-card__actions">
            <a className="lp-card__go" href={directionsUrl} target="_blank" rel="noopener noreferrer" data-cursor="ROUTE">
              Get directions <span aria-hidden="true">→</span>
            </a>
            <a className="lp-card__alt" href={mapsUrl} target="_blank" rel="noopener noreferrer">
              Open in Maps <span aria-hidden="true">↗</span>
            </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* 04 — END OF TRANSMISSION, over the night-side horizon */
export function FinaleChapter() {
  return (
    <section id="frontier" className="j-ch lp-finale" data-ch="finale" aria-labelledby="lp-finale-title">
      <div className="j-stage">
        <div className="j-beat j-center lp-finale__inner" data-in="-1" data-out="9">
          <Kicker>{finale.kicker}</Kicker>
          <h2 id="lp-finale-title" className="j-display j-display--lg">
            {finale.title[0]}
            <br />
            {finale.title[1]}
          </h2>
          <div className="lp-finale__cta">
            <Button href="#brief" cursor="BRIEF">
              {finale.primary}
            </Button>
            <a className="lp-ghost" href={`mailto:${site.email}`}>
              {finale.secondary} <span aria-hidden="true">→</span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
