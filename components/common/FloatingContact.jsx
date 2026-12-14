"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import "./FloatingContact.css";

export default function FloatingContact() {
  const phone = "919220516777";
  const WhatsApp = "917290002168";
  const pathname = usePathname();
  const [nearFooter, setNearFooter] = useState(false);

  // Hide the buttons while any footer is on screen, so they never cover the
  // "Stay in orbit" CTA, the copyright line or "Back to top". The layout
  // persists across pages, so re-attach whenever the route changes.
  useEffect(() => {
    setNearFooter(false);
    const visible = new Set();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target)));
      setNearFooter(visible.size > 0);
    });
    const watched = new Set();
    let mo = null;
    const attach = () => {
      document.querySelectorAll("footer").forEach((f) => {
        if (watched.has(f)) return;
        watched.add(f);
        io.observe(f);
      });
      // found it: stop watching the DOM (the home page rewrites HUD text often)
      if (watched.size && mo) mo.disconnect();
    };
    // footers can mount after this effect (client navigation, lazy sections)
    attach();
    if (!watched.size) {
      mo = new MutationObserver(attach);
      mo.observe(document.body, { childList: true, subtree: true });
    }
    return () => {
      io.disconnect();
      mo?.disconnect();
    };
  }, [pathname]);

  return (
    <div className={`floating-contact${nearFooter ? " is-hidden" : ""}`} aria-hidden={nearFooter || undefined}>
      {/* WhatsApp */}
      <a
        href={`https://wa.me/${WhatsApp}`}
        target="_blank"
        rel="noopener noreferrer"
        className="floating-contact__btn floating-contact__whatsapp"
        aria-label="Chat on WhatsApp"
        tabIndex={nearFooter ? -1 : undefined}
      >
        <svg viewBox="0 0 24 24" fill="currentColor">
          <path d="M20.52 3.48A11.8 11.8 0 0 0 12.13 0C5.57 0 .23 5.34.23 11.9c0 2.1.55 4.15 1.6 5.96L.12 24l6.3-1.65a11.9 11.9 0 0 0 5.7 1.45h.01c6.56 0 11.9-5.34 11.9-11.9a11.82 11.82 0 0 0-3.51-8.42ZM12.13 21.8a9.9 9.9 0 0 1-5.04-1.38l-.36-.21-3.74.98 1-3.65-.24-.37a9.87 9.87 0 1 1 8.38 4.63Zm5.42-7.4c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.27-.47-2.42-1.49-.9-.8-1.5-1.78-1.68-2.08-.17-.3-.02-.46.13-.61.14-.13.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.38-.02-.53-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.49s1.07 2.89 1.22 3.09c.15.2 2.1 3.2 5.1 4.49.71.3 1.27.49 1.7.62.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2-1.42.25-.7.25-1.3.18-1.42-.08-.13-.28-.2-.58-.35Z" />
        </svg>
      </a>

      {/* Call */}
      <a
        href={`tel:+${phone}`}
        className="floating-contact__btn floating-contact__call"
        aria-label="Call us"
        tabIndex={nearFooter ? -1 : undefined}
      >
        <svg viewBox="0 0 24 24" fill="currentColor">
          <path d="M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.02-.24c1.12.37 2.33.57 3.57.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.61 21 3 13.39 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1.02l-2.2 2.2Z" />
        </svg>
      </a>
    </div>
  );
}
