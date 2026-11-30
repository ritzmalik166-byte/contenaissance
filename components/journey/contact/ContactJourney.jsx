'use client';

import InnerJourney from '../ui/InnerJourney';
import { HeroChapter, CoordsChapter, FinaleChapter } from './Chapters';
import Brief from './Brief';
import { BASE } from '@/lib/journey/contact-data';
import './launchpad.css';

/* =====================================================
   CONTENAISSANCE — CONTACT: CHAPTER 04 · THE LAUNCHPAD
   The story comes home to Earth: in orbit beside the hero
   → open space while the brief is written → the camera
   descends on the studio's beacon in Noida → it settles
   over the night-side horizon for the sign-off.
   Engine: lib/journey/contact-engine.js
===================================================== */
const engine = (o) => import('@/lib/journey/contact-engine').then((m) => m.createContactJourney({ ...o, base: BASE }));

export default function ContactJourney() {
  return (
    <InnerJourney
      className="lp"
      engine={engine}
      readyEvent="contact:ready"
      skip={{ href: '#brief', label: 'Skip to the enquiry form' }}
      hud={{ chapter: '01', name: 'The launchpad', phase: 'Low Earth orbit' }}
    >
      <HeroChapter />
      <Brief />
      <CoordsChapter />
      <FinaleChapter />
    </InnerJourney>
  );
}
