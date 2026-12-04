'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { gsap, Flip, useGSAP } from '@/lib/user/gsap';
import { ArrowUpRight } from '../Icons';
import { useRouter, useSearchParams } from 'next/navigation';

export default function BlogIndex({ posts = [], topics = [] }) {
  const root = useRef(null);
  const barRef = useRef(null);
  const pendingScroll = useRef(false);
  const preview = useRef(null);
  const flipState = useRef(null);
  const [query, setQuery] = useState('');
  const [hovered, setHovered] = useState(-1);
  const router = useRouter();
  const searchParams = useSearchParams();

  const page = Math.max(
    1,
    Number(searchParams.get('page')) || 1
  );
  const PAGE_SIZE = 9;

  const featured = posts?.[0] || null;
  const rest = useMemo(() => (posts && posts.length > 1 ? posts.slice(1) : []), [posts]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();

    return new Set(
      rest
        .filter((p) => {
          const matchQuery =
            !q ||
            `${p.title || ''} ${p.excerpt || ''}`
              .toLowerCase()
              .includes(q);

          return matchQuery;
        })
        .map((p) => p.slug)
    );
  }, [rest, query]);

  const filteredPosts = useMemo(
    () => rest.filter((p) => visible.has(p.slug)),
    [rest, visible]
  );

  const totalPages = Math.ceil(filteredPosts.length / PAGE_SIZE);

  const currentPage = Math.min(page, Math.max(1, totalPages));

  const paginatedPosts = filteredPosts.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );


  useEffect(() => {
    if (!pendingScroll.current) return;

    pendingScroll.current = false;

    requestAnimationFrame(() => {
      if (window.__lenis) {
        window.__lenis.scrollTo(0, {
          duration: 1.2,
          immediate: false,
        });
      } else {
        window.scrollTo({
          top: 0,
          behavior: 'smooth',
        });
      }
    });
  }, [page]);

  useEffect(() => {
    if (!query.trim()) return;

    const params = new URLSearchParams(searchParams.toString());
    params.delete('page');

    router.replace(
      params.toString() ? `?${params.toString()}` : window.location.pathname,
      { scroll: false }
    );
  }, [query]);

  const update = (fn) => {
    if (!root.current) {
      fn();
      return;
    }
    const rows = root.current.querySelectorAll('.jrow');
    if (rows.length > 0) {
      flipState.current = Flip.getState(rows);
    }
    fn();
  };

  useLayoutEffect(() => {
    if (!flipState.current) return;
    Flip.from(flipState.current, {
      duration: 0.7,
      ease: 'power3.inOut',
      absolute: true,
      stagger: 0.02,
      onEnter: (els) => gsap.fromTo(els, { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 0.6, stagger: 0.04 }),
      onLeave: (els) => gsap.to(els, { opacity: 0, y: -20, duration: 0.4 }),
    });
    flipState.current = null;
  }, [visible]);

  useGSAP(
    (ctx, contextSafe) => {
      if (featured) {
        gsap
          .timeline({ scrollTrigger: { trigger: '.jfeat', start: 'top 80%' } })
          .from('.jfeat__copy > *', { y: 50, opacity: 0, duration: 1, stagger: 0.08, ease: 'power3.out' }, 0.3);
      }

      if (rest.length > 0) {
        gsap.from('.jrow', {
          y: 80,
          opacity: 0,
          rotateX: -30,
          transformOrigin: '50% 0%',
          duration: 1,
          ease: 'power3.out',
          stagger: 0.05,
          scrollTrigger: { trigger: '.jlist', start: 'top 85%' },
        });
      }
    },
    { scope: root }
  );
  if (!featured) {
    return (
      <section ref={root} className="journal">
        <div className="container" style={{ padding: '100px 0', textAlign: 'center' }}>
          <p className="lead" style={{ opacity: 0.7 }}>
            No journal articles found at the moment. Please check back later.
          </p>
        </div>
      </section>
    );
  }

  const getPaginationPages = () => {
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    if (currentPage <= 2) {
      return [1, 2, '...', totalPages - 1, totalPages];
    }

    if (currentPage >= totalPages - 1) {
      return [1, 2, '...', totalPages - 1, totalPages];
    }

    return [
      1,
      2,
      '...',
      currentPage,
      '...',
      totalPages - 1,
      totalPages,
    ];
  };

  return (
    <section ref={root} className="journal">
      <div className="container">

        <div className="journal__hero">
          <span className="journal__eyebrow">Insights &amp; Stories</span>

          <h1>Contenaissance <span>Journal</span></h1>

          <p>
            Where AI, creativity, and cinematic storytelling
            shape the future of digital innovation.
          </p>
        </div>

        {/* <Link href={`/blog/${featured.slug}`} className="jfeat" data-cursor="Read"> */}
        <Link href={`/blog/${featured.slug}`} className="jfeat">
          <div className="jfeat__media">
            <img src={featured.image || '/images/logo-600.webp'} alt={featured.title || ''} fetchPriority="high" />
          </div>
          <div className="jfeat__copy">
            <h2 className="kicker">Latest Article</h2>
            <p className="jmeta">
              <span>{featured.date}</span>
              <span>{featured.author || 'Contenaissance Team'}</span>
              {/* <span>{featured.readTime || '5 min'} read</span> */}
            </p>
            <h3 className="display h-md">{featured.title}</h3>
            <p className="lead">{featured.excerpt}</p>
            <span className="btn btn--light">
              Read article <ArrowUpRight />
            </span>
          </div>
        </Link>

        <div className="jbar" ref={barRef}>
          <h2 className="jbar__title">
            Our Latest Stories
          </h2>
          <label className="jsearch">
            <span className="mono">Search</span>
            <input
              type="search"
              value={query}
              placeholder="Real estate, AI films…"
              onChange={(e) => {
                const val = e.target.value;
                update(() => setQuery(val));
              }}
            />
            <span className="jcount">
              {String(visible.size).padStart(2, '0')}
            </span>
          </label>
        </div>

        {/* <div className="jlist" onPointerLeave={() => setHovered(-1)}> */}

        <div className="jgrid">
          {paginatedPosts.map((p, i) => {
            const categoryId = p.topics?.[0];
            const category =
              topics.find((t) => t.id === categoryId)?.label ||
              categoryId ||
              'Insights';

            return (
              <Link
                key={p.slug}
                href={`/blog/${p.slug}`}
                className={`jcard${visible.has(p.slug) ? '' : ' is-hidden'}`}
              >
                <div className="jcard__media">
                  <img
                    src={p.image || '/images/logo-600.webp'}
                    alt={p.title || ''}
                    loading="lazy"
                  />
                </div>

                <div className="jcard__body">
                  <div className="jcard__meta">
                    <span className="jcard__date">{p.date}</span>
                  </div>

                  <h3 className="jcard__title">{p.title}</h3>

                  <p className="jcard__excerpt">
                    {p.excerpt || 'Explore this article for insights, ideas, and practical guidance.'}
                  </p>

                  <div className="jcard__footer">
                    <span>READ ARTICLE</span>
                    <span className="jcard__arrow">
                      <ArrowUpRight size={18} />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}

          {visible.size === 0 && rest.length > 0 && (
            <p className="jempty">
              No articles match that search — try another keyword.
            </p>
          )}
        </div>


        {totalPages > 1 && (
          <nav className="jpagination" aria-label="Blog pagination">
            <button
              type="button"
              className="jpagination__arrow"
              disabled={currentPage === 1}
              onClick={() => {
                if (currentPage === 1) return;

                pendingScroll.current = true;

                const params = new URLSearchParams(searchParams.toString());
                params.set('page', String(currentPage - 1));

                router.push(`?${params.toString()}`, { scroll: false });
              }}
            >
              ←<span className="jpagination__label"> Previous</span>
            </button>

<div className="jpagination__pages">
  {getPaginationPages().map((n, i) =>
    n === '...' ? (
      <span key={`ellipsis-${i}`} className="jpagination__ellipsis">
        ...
      </span>
    ) : (
      <button
        type="button"
        key={n}
        className={`jpagination__number${
          currentPage === n ? ' is-active' : ''
        }`}
        aria-current={currentPage === n ? 'page' : undefined}
        onClick={() => {
          if (currentPage === n) return;

          pendingScroll.current = true;

          const params = new URLSearchParams(searchParams.toString());
          params.set('page', String(n));

          router.push(`?${params.toString()}`, { scroll: false });
        }}
      >
        {String(n).padStart(2, '0')}
      </button>
    )
  )}
</div>

            <button
              type="button"
              className="jpagination__arrow"
              disabled={currentPage === totalPages}
              onClick={() => {
                if (currentPage === totalPages) return;

                pendingScroll.current = true;

                const params = new URLSearchParams(searchParams.toString());
                params.set('page', String(currentPage + 1));

                router.push(`?${params.toString()}`, { scroll: false });
              }}
            >
              <span className="jpagination__label">Next </span>→
            </button>
          </nav>
        )}

      </div>
    </section>
  );
}





