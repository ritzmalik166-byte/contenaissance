'use client';

import { Fragment, useEffect, useRef, useState } from 'react';
import { openVideo } from '@/components/VideoModal';
import { useJStep, useJActive } from '../hooks';
import Button from '../ui/Button';
import { Kicker } from '../ui/Text';
import LiveVideo from '../ui/LiveVideo';
import { useTilt } from './tilt';
import { hero, featured, featuredCopy, missions, finale } from '@/lib/journey/portfolio-data';

/* =====================================================
   The HTML layer of the portfolio journey (the Mission
   Verse). Same grammar as home and services: tall [data-ch]
   sections with a sticky stage, beats faded by the engine,
   [data-anchor] labels pinned to 3D points (the core, each
   planet), [data-progress] giving --p for parallax layers.
===================================================== */

const pad2 = (n) => String(n).padStart(2, '0');

/** letters that flip up out of the baseline, one after another */
function Chars({ text, from = 0 }) {
  return text.split(' ').map((w, wi, all) => {
    const before = all.slice(0, wi).join(' ').length + (wi ? 1 : 0);
    return (
      <Fragment key={wi}>
        <span className="pv-word" aria-hidden="true">
          {[...w].map((c, ci) => (
            <span key={ci} className="pv-char" style={{ '--d': `${(from + before + ci) * 0.035}s` }}>
              {c}
            </span>
          ))}
        </span>
        {wi < all.length - 1 ? ' ' : null}
      </Fragment>
    );
  });
}

/** counts up once the page is ready */
function Count({ to, suffix = '' }) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf = 0;
    let t0 = 0;
    const run = () => {
      const tick = (now) => {
        if (!t0) t0 = now;
        const k = Math.min(1, (now - t0) / 1600);
        setV(Math.round(to * (1 - Math.pow(1 - k, 4))));
        if (k < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    const id = setTimeout(run, 1300);
    return () => {
      clearTimeout(id);
      cancelAnimationFrame(raf);
    };
  }, [to]);
  return (
    <>
      {pad2(v)}
      {suffix}
    </>
  );
}

/* 01 — THE CORE: the archive orbiting a gold core */
export function HeroChapter() {
  return (
    <section className="j-ch pv-hero" data-ch="hero" aria-labelledby="pv-title">
      <div className="j-stage">
        <span className="j-beat pv-frame" data-in="-1" data-out="0.4" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>

        {/* pinned by the engine to the core */}
        <div className="j-anchor" data-anchor="core" aria-hidden="true">
          <p className="j-beat pv-tag pv-tag--core" data-in="-1" data-out="0.34">
            <i /> CT-00 <span>·</span> The core <small>{missions.length} missions in orbit</small>
          </p>
        </div>

        <div className="j-beat j-center pv-hero__copy" data-in="-1" data-out="0.38">
          <Kicker>
            {hero.kicker[0]} <span className="ij-sep" aria-hidden="true" /> {hero.kicker[1]}
          </Kicker>
          <h1 id="pv-title" className="j-display pv-hero__title">
            <span className="pv-sr">
              {hero.title} {hero.accent}
            </span>
            <span className="pv-hero__line">
              <Chars text={hero.title} />
            </span>
            <span className="pv-hero__line pv-accent">
              <Chars text={hero.accent} from={hero.title.length} />
            </span>
          </h1>
          <p className="j-lead pv-hero__sub">{hero.sub}</p>
          <ul className="pv-stats">
            {hero.stats.map((s) => (
              <li key={s.label}>
                <b>
                  <Count to={s.value} suffix={s.suffix} />
                </b>
                <span>{s.label}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="j-beat pv-readout pv-readout--l" data-in="-1" data-out="0.36" aria-hidden="true">
          {hero.coords}
        </p>
        <p className="j-beat pv-readout pv-readout--r" data-in="-1" data-out="0.36" aria-hidden="true">
          Archive index · {pad2(missions.length)} missions logged
        </p>

        <header className="j-beat j-center pv-intro" data-in="0.5" data-out="0.8">
          <Kicker>{featuredCopy.kicker}</Kicker>
          <h2 className="j-display j-display--lg">{featuredCopy.title}</h2>
          <p className="j-lead">{featuredCopy.body}</p>
        </header>
        <p className="j-beat j-center ij-transit" data-in="0.83" data-out="0.98" aria-hidden="true">
          <span>Setting course</span> Mission {featured[0].code}
        </p>
      </div>
    </section>
  );
}

/* 02–04 — FEATURED MISSIONS: a tilting screen in front, its planet behind */
export function MissionChapter({ m, k }) {
  const ref = useRef(null);
  const tilt = useRef(null);
  const bar = useRef(null);
  const step = useJStep(ref, 0);
  const active = useJActive(ref);
  const [hover, setHover] = useState(false);
  // most films are vertical (9:16); in this 16:9 screen they are shown whole over a blurred copy
  // of the poster instead of being cropped to a blurry, zoomed-in strip
  const poster = useRef(null);
  const [portrait, setPortrait] = useState(false);
  const measure = () => {
    const img = poster.current;
    if (img?.naturalWidth) setPortrait(img.naturalHeight > img.naturalWidth);
  };
  useEffect(measure, []);
  useTilt(tilt, { max: 7 });
  const on = step >= 1;
  const side = k % 2 === 0 ? 'media-left' : 'media-right';
  // the last mission does not fly out: it stays and scrolls away as the archive rises
  const last = k === featured.length - 1;
  const id = `pv-m${k}`;
  const play = () => openVideo(m.full, m.poster);
  const live = active && on && hover;
  return (
    <section ref={ref} id={`mission-${m.code}`} className={`j-ch pv-mission pv-mission--${side}${on ? ' is-on' : ''}${last ? ' pv-mission--last' : ''}`} data-ch={`mission-${k}`} aria-labelledby={id}>
      <div className="j-stage">
        {/* pinned by the engine to the planet's upper limb */}
        <div className="j-anchor" data-anchor={`p-${k}`} aria-hidden="true">
          <p className="j-beat pv-tag pv-tag--planet" data-in="0.26" data-out={last ? 9 : 0.94}>
            <i /> World {m.code} <span>·</span> {m.category}
            <small>Orbit {pad2(k + 1)} / {pad2(featured.length)}</small>
          </p>
        </div>

        <div className="j-beat pv-mission__media" data-in="0.2" data-out={last ? 9 : 0.96} data-f="0.1" data-progress>
          <div ref={tilt} className="pv-screen">
            <span className="pv-screen__shadow" aria-hidden="true" />
            <button
              type="button"
              className={`pv-screen__frame${portrait ? ' is-portrait' : ''}${live ? ' is-live' : ''}`}
              onClick={play}
              onPointerEnter={() => setHover(true)}
              onPointerLeave={() => setHover(false)}
              onFocus={() => setHover(true)}
              onBlur={() => setHover(false)}
              aria-label={`Play ${m.title}`}
            >
              <img ref={poster} src={m.poster} alt="" loading="lazy" decoding="async" onLoad={measure} />
              {portrait && <img className="pv-screen__whole" src={m.poster} alt="" loading="lazy" decoding="async" />}
              {m.preview && <LiveVideo src={m.preview} poster={m.poster} live={live} progressRef={bar} />}
              <span className="pv-screen__scan" aria-hidden="true" />
              <span className="pv-screen__glare" aria-hidden="true" />
              <span className="pv-screen__bar" aria-hidden="true">
                <i ref={bar} />
              </span>
            </button>
            <span className="pv-corners" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </span>
            <span className={`pv-screen__code${live ? ' is-live' : ''}`} aria-hidden="true">
              {m.code} <span>·</span> REC
              <i />
            </span>
            <span className="pv-screen__play" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="20" height="20">
                <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />
              </svg>
            </span>
            <span className="pv-screen__hint" aria-hidden="true">
              <span className="pv-hint--hover">Hover to preview · Click to play</span>
              <span className="pv-hint--tap">Tap to play</span>
            </span>
          </div>
        </div>

        <div className="j-beat pv-mission__copy" data-in="0.3" data-out={last ? 9 : 0.82} data-f="0.08" data-progress>
          <span className="pv-mission__num" aria-hidden="true">
            {pad2(k + 1)}
          </span>
          <p className="pv-mission__code">
            <i aria-hidden="true" /> Mission {m.code}
          </p>
          <h2 id={id} className="pv-mission__title">
            {m.title.split(' ').map((w, i) => (
              <Fragment key={i}>
                <span className="pv-rise">
                  <span style={{ '--d': `${0.08 + i * 0.07}s` }}>{w}</span>
                </span>{' '}
              </Fragment>
            ))}
          </h2>
          <p className="pv-mission__cat">{m.category}</p>
          <p className="pv-mission__body">{m.summary}</p>
          <dl className="pv-mission__meta">
            <div>
              <dt>Code</dt>
              <dd>{m.code}</dd>
            </div>
            <div>
              <dt>World</dt>
              <dd>{m.category}</dd>
            </div>
            <div>
              <dt>Mission</dt>
              <dd>
                {pad2(k + 1)} / {pad2(featured.length)}
              </dd>
            </div>
          </dl>
          <button type="button" className="ij-explore" onClick={play}>
            Explore mission <span aria-hidden="true">→</span>
          </button>
        </div>

        <ol className="j-beat pv-pager" data-in="0.24" data-out={last ? 9 : 0.96} aria-hidden="true">
          {featured.map((f, i) => (
            <li key={f.code} className={i === k ? 'is-on' : ''}>
              <span>{pad2(i + 1)}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* LAST — THE NEXT MISSION: the portal opens, a beam rises */
const COUNT = ['T-03', 'T-02', 'T-01', 'Lift-off'];
export function FinaleChapter() {
  const ref = useRef(null);
  const active = useJActive(ref);
  const [t, setT] = useState(0);
  // a countdown runs each time the portal comes into view
  useEffect(() => {
    if (!active) return setT(0);
    const id = setInterval(() => setT((x) => Math.min(x + 1, COUNT.length - 1)), 900);
    return () => clearInterval(id);
  }, [active]);
  const [code, status] = finale.kicker.split(' · ');
  const launched = t === COUNT.length - 1;
  const words = (line, o) =>
    line.split(' ').map((w, i) => (
      // the space sits between the word boxes: inside an inline-block it collapses
      <Fragment key={i}>
        <span className="pv-word2">
          <span style={{ '--d': `${(o + i) * 0.08}s` }}>{w}</span>
        </span>{' '}
      </Fragment>
    ));
  return (
    <section ref={ref} id="launch" className={`j-ch pv-finale${active ? ' is-live' : ''}${launched ? ' is-launched' : ''}`} data-ch="finale" aria-labelledby="pv-finale-title">
      <div className="j-stage">
        <div className="j-beat j-center pv-finale__inner" data-in="0.3" data-out="9">
          <p className="pv-countdown ij-mono" aria-hidden="true">
            <i className="pv-countdown__dot" />
            {code} <span>·</span> {launched ? 'Launch window open' : status}
            <b key={t} className="pv-countdown__t">
              {COUNT[t]}
            </b>
          </p>
          <span className="pv-sr">{finale.kicker}</span>
          <h2 id="pv-finale-title" className="j-display j-display--lg pv-finale__title">
            {words(finale.title[0], 0)}
            <br />
            {words(finale.title[1], finale.title[0].split(' ').length)}
          </h2>
          <div className="pv-finale__cta">
            <Button href={finale.href} cursor="LAUNCH">
              {finale.button}
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
