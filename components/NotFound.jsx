'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { gsap, useGSAP, isTouch } from '@/lib/user/gsap';
import { onSiteReady } from '@/lib/user/ready';
import { ArrowRight, ArrowUpRight } from './Icons';

const LINKS = [
  { href: '/services', label: 'Services', note: 'What we build' },
  { href: '/portfolio', label: 'Portfolio', note: 'Work in orbit' },
  { href: '/blog', label: 'Blog', note: 'Notes & ideas' },
  { href: '/contact', label: 'Contact', note: 'Start a project' },
];

export default function NotFound() {
  const root = useRef(null);

  useGSAP(
    (ctx, contextSafe) => {
      gsap.set('.nf__digit', { yPercent: -120, rotateX: 90, opacity: 0 });
      gsap.set('.nf__fade', { y: 28, opacity: 0 });
      gsap.set('.nf__ring', { scale: 0.6, opacity: 0 });
      const off = onSiteReady(
        contextSafe(() => {
          gsap
            .timeline()
            .to('.nf__ring', { scale: 1, opacity: 1, duration: 1.6, stagger: 0.12, ease: 'expo.out' })
            .to('.nf__digit', { yPercent: 0, rotateX: 0, opacity: 1, duration: 1.2, ease: 'back.out(1.6)', stagger: 0.1 }, 0.2)
            .to('.nf__fade', { y: 0, opacity: 1, duration: 0.9, stagger: 0.08, ease: 'power3.out' }, 0.7);
        })
      );
      if (isTouch()) return off;
      const move = contextSafe((e) => {
        const x = e.clientX / window.innerWidth - 0.5;
        const y = e.clientY / window.innerHeight - 0.5;
        gsap.to('.nf__code', { rotateY: x * 18, rotateX: -y * 14, duration: 1.2, ease: 'power3.out' });
        gsap.to('.nf__orbits', { x: x * -40, y: y * -30, duration: 1.6, ease: 'power3.out' });
        gsap.to('.nf__glow', { x: x * 120, y: y * 90, duration: 2, ease: 'power3.out' });
      });
      window.addEventListener('pointermove', move);
      return () => {
        off();
        window.removeEventListener('pointermove', move);
      };
    },
    { scope: root }
  );

  return (
    <section ref={root} className="nf">
      <div className="nf__bg" aria-hidden="true">
        <div className="nf__grid" />
        <div className="nf__glow" />
        <div className="nf__orbits">
          <span className="nf__ring nf__ring--1"><i /></span>
          <span className="nf__ring nf__ring--2"><i /></span>
          <span className="nf__ring nf__ring--3"><i /></span>
        </div>
      </div>

      <div className="nf__inner">
        <p className="nf__tag nf__fade">
          <span className="nf__dot" /> Error 404 · Signal lost
        </p>

        <h1 className="nf__code" aria-label="404 — page not found">
          <span className="nf__digit">4</span>
          <span className="nf__digit nf__digit--planet">
            0<em className="nf__moon" />
          </span>
          <span className="nf__digit">4</span>
        </h1>

        <h2 className="nf__title nf__fade">This page drifted out of orbit.</h2>
        <p className="nf__lead nf__fade">
          The link may be broken, or the page has moved or never launched. Let’s get you back on course.
        </p>

        <div className="nf__actions nf__fade">
          <Link href="/" className="btn btn--light">
            Return home <ArrowRight />
          </Link>
          <Link href="/contact" className="btn btn--ghost">
            Talk to us <ArrowUpRight />
          </Link>
        </div>

        <nav className="nf__links nf__fade" aria-label="Popular pages">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="nf__link">
              <span>
                <strong>{l.label}</strong>
                <small>{l.note}</small>
              </span>
              <ArrowUpRight />
            </Link>
          ))}
        </nav>
      </div>
    </section>
  );
}
