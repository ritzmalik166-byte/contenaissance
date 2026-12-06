'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Kicker } from '../ui/Text';
import { SOCIAL } from '../Closing';
import useEnquiry from './useEnquiry';
import { brief, direct, site, COUNTRIES, SERVICES, BUDGETS, MESSAGE_MAX, nameError, emailError, phoneError, localDigits } from '@/lib/journey/contact-data';

/* =====================================================
   02 — THE MISSION BRIEF. An ordinary (non-sticky) section
   the camera holds still behind (open space), so the form
   reads. Real fields, inline validation, the OTP check and
   the enquiry — then a live transmission status.
   Fields are compact: a small caption above, and the whole
   visible box is the control. A tick marks each field done,
   a meter counts the required ones, and the form rises in
   field by field as it comes into view.
===================================================== */

const EMPTY = { name: '', email: '', country: 'India', phone: '', company: '', service: '', budget: '', message: '' };

const Icon = {
  mail: 'M3 6.5A1.5 1.5 0 0 1 4.5 5h15A1.5 1.5 0 0 1 21 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5v-11Zm1.8.3 7.2 5.6 7.2-5.6',
  phone: 'M8 3.5h8A1.5 1.5 0 0 1 17.5 5v14a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 19V5A1.5 1.5 0 0 1 8 3.5Zm3 14h2',
  pin: 'M12 21s-6.5-6.2-6.5-11.2a6.5 6.5 0 0 1 13 0C18.5 14.8 12 21 12 21Zm0-8.7a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
};
const Glyph = ({ d }) => (
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
    <path d={d} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** a field: the caption sits above; the box is the control itself (clicking anywhere in it focuses it) */
function Field({ id, label, required, optional, error, wide, done, select, i = 0, children }) {
  return (
    <div className={`lp-field${error ? ' is-error' : ''}${done ? ' is-done' : ''}${wide ? ' lp-field--wide' : ''}${select ? ' lp-field--select' : ''}`} style={{ '--i': i }}>
      <label className="lp-field__label" htmlFor={id}>
        {label}
        {required && <span aria-hidden="true"> *</span>}
        {optional && <em> (optional)</em>}
      </label>
      <div className="lp-field__box">
        {children}
        <i className="lp-field__tick" aria-hidden="true" />
      </div>
      {error && (
        <p className="lp-field__error" id={`${id}-err`} role="alert">
          <span aria-hidden="true">⚠</span> {error}
        </p>
      )}
    </div>
  );
}

function validate(v) {
  const e = {};
  const nm = nameError(v.name);
  if (nm) e.name = nm;
  const em = emailError(v.email);
  if (em) e.email = em;
  const ph = phoneError(v.phone, v.country);
  if (ph) e.phone = ph;
  if (!v.service) e.service = 'Please pick a service.';
  return e;
}

/** the 4-digit verification dialog */
function OtpDialog({ to, busy, error, onVerify, onCancel }) {
  const [code, setCode] = useState('');
  useEffect(() => {
    window.__lenis?.stop();
    const key = (e) => e.key === 'Escape' && !busy && onCancel();
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('keydown', key);
      window.__lenis?.start();
    };
  }, [busy, onCancel]);
  const go = () => code.length === 4 && !busy && onVerify(code);
  return (
    <div className="lp-otp" onMouseDown={(e) => e.target === e.currentTarget && !busy && onCancel()}>
      <div className="lp-otp__panel" role="dialog" aria-modal="true" aria-labelledby="lp-otp-title">
        <p className="ij-mono">Verification required</p>
        <h3 id="lp-otp-title">Confirm your signal.</h3>
        <p className="lp-otp__copy">Enter the 4-digit code we sent to {to}.</p>
        <label className="j-sr" htmlFor="lp-otp-code">
          One-time code
        </label>
        <input
          id="lp-otp-code"
          className="lp-otp__code"
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="••••"
          maxLength={4}
          value={code}
          disabled={busy}
          autoFocus
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
          onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), go())}
          aria-invalid={!!error}
          aria-describedby={error ? 'lp-otp-err' : undefined}
        />
        {error && (
          <p className="lp-field__error" id="lp-otp-err" role="alert">
            <span aria-hidden="true">⚠</span> {error}
          </p>
        )}
        <button type="button" className="lp-launch" onClick={go} disabled={busy || code.length !== 4}>
          {busy ? 'Verifying…' : 'Verify & launch'} <span aria-hidden="true">→</span>
        </button>
        <button type="button" className="lp-otp__cancel" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
      </div>
    </div>
  );
}

/** the live status card in the side column */
function Status({ status, error }) {
  if (status === 'received')
    return (
      <div className="lp-status lp-status--ok" role="status">
        <b>
          <i aria-hidden="true" /> Transmission received.
        </b>
        <p>Thanks for reaching out. Our crew will get back to you within 24 hours.</p>
      </div>
    );
  if (status === 'lost')
    return (
      <div className="lp-status lp-status--lost" role="alert">
        <b>
          <i aria-hidden="true" /> Signal lost.
        </b>
        <p>
          {error || 'Something went wrong.'} Please try again, or email <a href={`mailto:${site.email}`}>{site.email}</a>.
        </p>
      </div>
    );
  const busy = status === 'sending' || status === 'verifying';
  return (
    <div className="lp-status" role="status">
      <b>
        <i aria-hidden="true" /> {busy ? 'Transmitting…' : status === 'otp' ? 'Awaiting verification.' : 'Channel open.'}
      </b>
      <p>{status === 'otp' ? 'Enter the code we just sent to confirm it’s you.' : 'We reply to every brief within 24 hours.'}</p>
    </div>
  );
}

export default function Brief() {
  const uid = useId();
  const id = (k) => `${uid}-${k}`;
  const [v, setV] = useState(EMPTY);
  const [touched, setTouched] = useState({});
  const [errors, setErrors] = useState({});
  const { status, error, send, verify, cancel, target, setStatus } = useEnquiry();
  const busy = status === 'sending' || status === 'verifying';
  const country = COUNTRIES.find((c) => c.id === v.country) || COUNTRIES[0];
  // live: which required fields are already good (regardless of touch), for the ticks and the meter
  const live = validate(v);
  const ok = (k) => !live[k] && !!String(v[k]).trim();
  const REQUIRED = ['name', 'email', 'phone', 'service'];
  const done = REQUIRED.filter(ok).length;

  // the form rises in, field by field, when it comes into view (or after a moment regardless)
  const form = useRef(null);
  const [arrived, setArrived] = useState(false);
  useEffect(() => {
    const el = form.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setArrived(true), { threshold: 0.12 });
    io.observe(el);
    const t = setTimeout(() => setArrived(true), 6000);
    return () => {
      io.disconnect();
      clearTimeout(t);
    };
  }, []);
  // "Begin your brief": once the scroll lands, the cursor is waiting in the first field
  useEffect(() => {
    const go = (e) => {
      if (!e.target.closest?.('a[href="#brief"]')) return;
      setTimeout(() => document.getElementById(id('name'))?.focus({ preventScroll: true }), 1600);
    };
    document.addEventListener('click', go);
    return () => document.removeEventListener('click', go);
    // id() is stable for the component's life
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const change = (k) => (e) => {
    const next = { ...v, [k]: e.target.value };
    setV(next);
    if (touched[k]) setErrors(validate(next));
  };
  const blur = (k) => () => {
    setTouched((t) => ({ ...t, [k]: true }));
    setErrors(validate(v));
  };
  const show = (k) => (touched[k] ? errors[k] : '');
  const aria = (k) => ({ 'aria-invalid': !!show(k), 'aria-describedby': show(k) ? `${id(k)}-err` : undefined });

  const submit = (e) => {
    e.preventDefault();
    if (busy) return;
    const errs = validate(v);
    setErrors(errs);
    setTouched({ name: true, email: true, phone: true, service: true });
    if (Object.keys(errs).length) {
      document.getElementById(id(Object.keys(errs)[0]))?.focus();
      return;
    }
    send({ ...v, name: v.name.trim(), email: v.email.trim(), company: v.company.trim(), phone: localDigits(v.phone, v.country), dial: country.dial });
  };

  const onVerify = async (code) => {
    if (await verify(code)) {
      setV(EMPTY);
      setTouched({});
      setErrors({});
    }
  };

  return (
    <section id="brief" className="lp-brief" data-ch="brief" aria-labelledby="lp-brief-title">
      <div className="j-wrap">
        <header className="lp-brief__head">
          <Kicker>{brief.kicker}</Kicker>
          <h2 id="lp-brief-title" className="j-display j-display--lg" data-reveal>
            {brief.title}
          </h2>
        </header>

        <div className="lp-brief__grid">
          <form ref={form} className={`lp-form lp-form--${status}${arrived ? ' is-in' : ''}`} onSubmit={submit} noValidate aria-describedby={id('note')}>
            <span className="lp-form__corners" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </span>
            <div className="lp-form__bar">
              <p className="ij-mono">
                Mission brief <span>·</span> Form 01
              </p>
              <p className="ij-mono lp-live">
                <i aria-hidden="true" /> {busy ? 'Transmitting' : 'Channel open'}
              </p>
            </div>
            {status !== 'received' && (
              <div className="lp-meter" aria-live="polite">
                <p className="ij-mono">
                  {done === REQUIRED.length ? (
                    <b>Ready for launch</b>
                  ) : (
                    <>
                      Required <b>{done}</b> / {REQUIRED.length}
                    </>
                  )}
                </p>
                <span className="lp-meter__bar" aria-hidden="true">
                  <i style={{ transform: `scaleX(${done / REQUIRED.length})` }} />
                </span>
              </div>
            )}

            {status === 'received' ? (
              <div className="lp-done" role="status">
                <span className="lp-done__ring" aria-hidden="true" />
                <p className="ij-mono">Transmission received</p>
                <h3>Your brief is in orbit.</h3>
                <p>Thanks for reaching out. Our crew will get back to you within 24 hours.</p>
                <button type="button" className="lp-ghost" onClick={() => setStatus('idle')}>
                  Send another brief <span aria-hidden="true">→</span>
                </button>
              </div>
            ) : (
              <fieldset className="lp-form__fields" disabled={busy || status === 'otp'}>
                <legend className="j-sr">Your project brief</legend>
                <Field id={id('name')} label="Your name" required error={show('name')} done={ok('name')} i={0}>
                  <input id={id('name')} value={v.name} onChange={change('name')} onBlur={blur('name')} autoComplete="name" placeholder="Full name" {...aria('name')} />
                </Field>
                <Field id={id('email')} label="Email address" required error={show('email')} done={ok('email')} i={1}>
                  <input id={id('email')} type="email" value={v.email} onChange={change('email')} onBlur={blur('email')} autoComplete="email" placeholder="you@brand.com" {...aria('email')} />
                </Field>
                <Field id={id('phone')} label="Phone number" required error={show('phone')} done={ok('phone')} i={2}>
                  <div className="lp-phone">
                    <select aria-label="Country" value={v.country} onChange={change('country')}>
                      {COUNTRIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.dial} {c.id}
                        </option>
                      ))}
                    </select>
                    <input id={id('phone')} type="tel" value={v.phone} onChange={change('phone')} onBlur={blur('phone')} autoComplete="tel-national" inputMode="tel" placeholder={'0'.repeat(country.length)} {...aria('phone')} />
                  </div>
                </Field>
                <Field id={id('company')} label="Company / Brand name" optional done={!!v.company.trim()} i={3}>
                  <input id={id('company')} value={v.company} onChange={change('company')} autoComplete="organization" placeholder="Company / Brand name" />
                </Field>
                <Field id={id('service')} label="Service interested in" required error={show('service')} done={ok('service')} select i={4}>
                  <select id={id('service')} value={v.service} onChange={change('service')} onBlur={blur('service')} {...aria('service')}>
                    <option value="" disabled>
                      Select a service
                    </option>
                    {SERVICES.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </Field>
                <Field id={id('budget')} label="Project budget" optional done={!!v.budget} select i={5}>
                  <select id={id('budget')} value={v.budget} onChange={change('budget')}>
                    <option value="">Select a range</option>
                    {BUDGETS.map((b) => (
                      <option key={b}>{b}</option>
                    ))}
                  </select>
                </Field>
                <Field id={id('message')} label="Tell us about your project" wide i={6}>
                  <textarea id={id('message')} rows={4} maxLength={MESSAGE_MAX} value={v.message} onChange={change('message')} placeholder="Goals, audience, timelines, references…" aria-describedby={id('count')} />
                  <span className="lp-count ij-mono" id={id('count')} aria-live="polite">
                    {v.message.length} / {MESSAGE_MAX}
                  </span>
                </Field>

                <div className="lp-picks lp-field--wide" role="group" aria-label="Quick pick a service" style={{ '--i': 7 }}>
                  <p className="ij-mono">Quick pick</p>
                  <div>
                    {SERVICES.map((s) => (
                      <button
                        key={s}
                        type="button"
                        aria-pressed={v.service === s}
                        className={v.service === s ? 'is-on' : ''}
                        onClick={() => {
                          const next = { ...v, service: s };
                          setV(next);
                          if (touched.service) setErrors(validate(next));
                        }}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="lp-field--wide lp-submit" style={{ '--i': 8 }}>
                  <button type="submit" className="lp-launch" data-cursor="LAUNCH">
                    {busy ? 'Transmitting…' : 'Launch your enquiry'} <span aria-hidden="true">→</span>
                  </button>
                  <div className={`lp-transmit${busy ? ' is-busy' : ''}`} aria-hidden="true">
                    <span className="ij-mono">Transmit time</span>
                    <span className="lp-transmit__bar">
                      <i />
                    </span>
                    <span className="ij-mono">Verified by OTP</span>
                  </div>
                  <p className="lp-note" id={id('note')}>
                    We only use your details to reply to this enquiry.
                  </p>
                </div>
              </fieldset>
            )}
          </form>

          <aside className="lp-direct" aria-labelledby="lp-direct-title">
            <Kicker>{direct.kicker}</Kicker>
            <h3 id="lp-direct-title" className="lp-direct__title">
              {direct.title}
            </h3>
            <ul className="lp-lines">
              <li>
                <a href={`mailto:${site.email}`}>
                  <span className="lp-lines__icon">
                    <Glyph d={Icon.mail} />
                  </span>
                  <span>
                    <small>Business email</small>
                    {site.email}
                  </span>
                </a>
              </li>
              <li>
                <a href={site.phoneHref}>
                  <span className="lp-lines__icon">
                    <Glyph d={Icon.phone} />
                  </span>
                  <span>
                    <small>Contact number</small>
                    {site.phone}
                  </span>
                </a>
              </li>
              <li>
                <div>
                  <span className="lp-lines__icon">
                    <Glyph d={Icon.pin} />
                  </span>
                  <span>
                    <small>Office address</small>
                    <address>{site.address}</address>
                  </span>
                </div>
              </li>
            </ul>

            <p className="ij-mono lp-direct__label lp-direct__label--social">Follow the signal</p>
            <ul className="lp-social">
              {Object.entries(SOCIAL).map(([k, { label, icon }]) => (
                <li key={k}>
                  <a href={site.social[k]} target="_blank" rel="noopener noreferrer" aria-label={label}>
                    <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
                      <path d={icon} fill="currentColor" />
                    </svg>
                  </a>
                </li>
              ))}
            </ul>

            <p className="ij-mono lp-direct__label lp-direct__label--status">Transmission status</p>
            <Status status={status} error={error} />
          </aside>
        </div>
      </div>

      {(status === 'otp' || status === 'verifying') && <OtpDialog to={target()} busy={status === 'verifying'} error={error} onVerify={onVerify} onCancel={cancel} />}
    </section>
  );
}
