'use client';

import { useMemo, useRef, useState } from 'react';
import { openVideo } from '@/components/VideoModal';
import LiveVideo from '../ui/LiveVideo';
import Orbit from './Orbit';
import { useTilt, useInView, useOnScreen } from './tilt';
import { archive, archiveCopy, CATEGORIES } from '@/lib/journey/portfolio-data';

/* =====================================================
   THE MISSION ARCHIVE. An ordinary (non-sticky) section
   the camera holds still behind. Two ways to see it:
   - Grid: cards that tilt toward the pointer, swing up
     out of depth when they come into view
   - Orbit: every mission in the world on a 3D ring
   Filter by world, flip the order, load six more.
===================================================== */

const PAGE = 6;
const MORE = 6;

function Tile({ m, i }) {
  const ref = useRef(null);
  const [hover, setHover] = useState(false);
  useTilt(ref, { max: 8 });
  // previews play on their own while the tile is on screen (hover is only a lift / glare effect now)
  const onScreen = useOnScreen(ref);
  const isVideo = !!m.full;
  const inner = (
    <>
      <span className="pv-tile__media">
        <img src={m.poster} alt="" loading="lazy" decoding="async" />
        {isVideo && <LiveVideo src={m.preview} poster={m.poster} live={onScreen || hover} />}
      </span>
      <span className="pv-tile__shade" aria-hidden="true" />
      <span className="pv-tile__glare" aria-hidden="true" />
      <span className="pv-tile__code">{m.code}</span>
      {isVideo && <span className="pv-tile__play" aria-hidden="true" />}
      <span className="pv-tile__text">
        <span className="pv-tile__cat">{m.category}</span>
        <span className="pv-tile__title">{m.title}</span>
        <span className="pv-tile__line">{m.summary}</span>
      </span>
    </>
  );
  const events = {
    onPointerEnter: () => setHover(true),
    onPointerLeave: () => setHover(false),
    onFocus: () => setHover(true),
    onBlur: () => setHover(false),
  };
  return (
    <li className={`pv-tile pv-tile--${m.size}`} style={{ '--i': i }}>
      <div ref={ref} className="pv-tile__tilt">
        {isVideo ? (
          <button type="button" className="pv-tile__card" onClick={() => openVideo(m.full, m.poster)} aria-label={`${m.title}, ${m.category}. Play`} {...events}>
            {inner}
          </button>
        ) : (
          <figure className="pv-tile__card" {...events}>
            {inner}
          </figure>
        )}
      </div>
    </li>
  );
}

function Grid({ list, shown }) {
  const ref = useRef(null);
  const seen = useInView(ref);
  const visible = list.slice(0, shown);
  return (
    <ul ref={ref} className={`pv-grid${seen ? ' is-in' : ''}`} aria-live="polite">
      {visible.map((m, i) => (
        <Tile key={m.code} m={m} i={i % MORE} />
      ))}
    </ul>
  );
}

export default function Archive() {
  const [filter, setFilter] = useState('all');
  const [newest, setNewest] = useState(true);
  const [shown, setShown] = useState(PAGE);
  const [view, setView] = useState('grid');

  // grid and orbit show the same archive, in the same order
  const list = useMemo(() => {
    const l = filter === 'all' ? archive : archive.filter((m) => m.cat === filter);
    // codes are the archive index: CT-01 is the most recent
    return newest ? l : [...l].reverse();
  }, [filter, newest]);
  const visible = view === 'grid' ? list.slice(0, shown) : list;
  const pick = (id) => {
    setFilter(id);
    setShown(PAGE);
  };

  return (
    <section id="archive" className="pv-archive" data-ch="archive" aria-labelledby="pv-archive-title">
      <div className="j-wrap">
        <header className="pv-archive__head">
          <div>
            <p className="m-kicker m-kicker--gold">{archiveCopy.kicker}</p>
            <h2 id="pv-archive-title" className="j-display j-display--lg" data-reveal>
              {archiveCopy.title[0]}
              <br />
              <span className="pv-accent">{archiveCopy.title[1]}</span>
            </h2>
          </div>
          <div className="pv-archive__side" data-reveal>
            <p className="pv-archive__body">{archiveCopy.body}</p>
            <div className="pv-views" role="group" aria-label="Archive view">
              <button type="button" aria-pressed={view === 'grid'} className={view === 'grid' ? 'is-on' : ''} onClick={() => setView('grid')}>
                <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
                  <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" fill="none" stroke="currentColor" strokeWidth="1.5" />
                </svg>
                Grid
              </button>
              <button type="button" aria-pressed={view === 'orbit'} className={view === 'orbit' ? 'is-on' : ''} onClick={() => setView('orbit')}>
                <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
                  <ellipse cx="12" cy="12" rx="10" ry="4.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
                  <circle cx="12" cy="12" r="2.6" fill="currentColor" />
                </svg>
                Orbit 3D
              </button>
              <i className={`pv-views__pill pv-views__pill--${view}`} aria-hidden="true" />
            </div>
          </div>
        </header>

        <div className="pv-filters">
          <div className="pv-filters__bar" role="group" aria-label="Filter missions by world">
            {[{ id: 'all', label: 'All projects' }, ...CATEGORIES].map((c) => (
              <button key={c.id} type="button" aria-pressed={filter === c.id} className={filter === c.id ? 'is-on' : ''} onClick={() => pick(c.id)}>
                {c.label}
              </button>
            ))}
          </div>
          <button type="button" className="pv-sort" onClick={() => setNewest((x) => !x)} aria-label={`Sort: ${newest ? 'newest' : 'oldest'} first. Change order`}>
            <i aria-hidden="true" /> Sort · {newest ? 'Newest first' : 'Oldest first'}
          </button>
        </div>

        {view === 'grid' ? <Grid key={`${filter}-${newest}`} list={list} shown={shown} /> : <Orbit key={`${filter}-${newest}`} list={list} />}
        {!list.length && <p className="pv-empty">No missions in this world yet.</p>}

        {view === 'grid' && (
          <div className="pv-archive__foot">
            <p className="ij-mono" aria-hidden="true">
              {visible.length ? `+ ${visible[0].code} → ${visible[visible.length - 1].code}` : ''}
            </p>
            <div className="pv-archive__btns">
              {shown < list.length && (
                <button type="button" className="pv-more" onClick={() => setShown((s) => s + MORE)}>
                  Load more missions <span aria-hidden="true">+</span>
                </button>
              )}
              {shown > PAGE && list.length > PAGE && (
                <button
                  type="button"
                  className="pv-more"
                  onClick={() => {
                    setShown(PAGE);
                    const t = document.getElementById('archive');
                    if (window.__lenis) window.__lenis.scrollTo(t, { duration: 1.2 });
                    else t?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                >
                  Show less <span aria-hidden="true">−</span>
                </button>
              )}
            </div>
            <p className="ij-mono" aria-hidden="true">
              {String(visible.length).padStart(2, '0')} / {String(list.length).padStart(2, '0')} shown
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
