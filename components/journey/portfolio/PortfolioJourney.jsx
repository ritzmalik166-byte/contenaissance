'use client';

import InnerJourney from '../ui/InnerJourney';
import { HeroChapter, MissionChapter, FinaleChapter } from './Chapters';
import Archive from './Archive';
import { featured, missions } from '@/lib/journey/portfolio-data';
import './verse.css';

/* =====================================================
   CONTENAISSANCE — PORTFOLIO: THE MISSION VERSE
   A gold core with the whole archive orbiting it as glass
   screens → the camera dives through the ring → three
   featured missions, each its own planet wrapped in its
   frames → the mission archive (3D grid or orbit) → a
   portal opening for the next mission (yours).
   Engine: lib/journey/portfolio-engine.js
===================================================== */
const engine = (o) =>
  import('@/lib/journey/portfolio-engine').then((m) =>
    m.createPortfolioJourney({
      ...o,
      gallery: missions.map((x) => x.thumb),
      planets: featured.map((f) => f.poster),
      missionCodes: featured.map((f) => f.code),
    }),
  );

export default function PortfolioJourney() {
  return (
    <InnerJourney
      className="pv"
      engine={engine}
      readyEvent="portfolio:ready"
      skip={{ href: '#archive', label: 'Skip to the archive' }}
      hud={{ chapter: '01', name: 'The verse', phase: 'Core in sight' }}
    >
      <HeroChapter />
      {featured.map((m, k) => (
        <MissionChapter key={m.code} m={m} k={k} />
      ))}
      <Archive />
      <FinaleChapter />
    </InnerJourney>
  );
}
