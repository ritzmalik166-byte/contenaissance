'use client';

import { useEffect } from 'react';
import { openVideo } from '@/components/VideoModal';
import InnerJourney from '../ui/InnerJourney';
import { IntroChapter, WorldChapter, ProcessChapter, FinaleChapter } from './Chapters';
import { worlds, media } from '@/lib/journey/services-data';
import './services.css';

/* =====================================================
   CONTENAISSANCE — SERVICES: A UNIVERSE OF SIX WORLDS
   Real HTML chapters over one fixed WebGL solar system that
   the scroll flies through. Overview → dive → Mars, Neptune,
   Jupiter, Venus, Saturn, Earth (one world per service; Mars
   wears a ring of its brand films, in 3D) →
   pull back for the mission plan → the orbits close around
   the call to action. Engine: lib/journey/services-engine.js
===================================================== */
const engine = (o) =>
  import('@/lib/journey/services-engine').then((m) => m.createServicesJourney({ ...o, names: worlds.map((w) => `${w.planet} · ${w.title}`), reels: media.filmReel }));

export default function ServicesJourney() {
  // a reel clicked in the 3D film orbit round Mars
  useEffect(() => {
    const play = (e) => openVideo(e.detail.full, e.detail.poster);
    window.addEventListener('sv:play', play);
    return () => window.removeEventListener('sv:play', play);
  }, []);
  return (
    <InnerJourney
      className="sv"
      engine={engine}
      readyEvent="services:ready"
      skip={{ href: '#worlds', label: 'Skip to services' }}
      hud={{ chapter: '01', name: 'Creative galaxy', phase: '6 worlds · 1 universe' }}
    >
      <IntroChapter />
      <div id="worlds">
        {worlds.map((w) => (
          <WorldChapter key={w.code} w={w} />
        ))}
      </div>
      <ProcessChapter />
      <FinaleChapter />
    </InnerJourney>
  );
}
