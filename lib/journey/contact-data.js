/* =====================================================
   CONTACT PAGE CONTENT (the contact WebGL journey)
   Chapter 04 · The Launchpad. Contact details come from
   lib/user/content.js (the single source of truth); the
   form posts through the existing OTP + enquiry routes.
===================================================== */

import { site } from '@/lib/user/content';

export { site };

// the studio's base (Corporate Park, Sector 142, Noida)
export const BASE = {
  lat: 28.5,
  lon: 77.41,
  label: 'Noida · Sector 142',
  coords: '28.50° N · 77.41° E',
  address: '7th Floor, Tower A2, Corporate Park, Plot No. 7A/1, Sector 142, Noida, Uttar Pradesh 201305',
};

// Google resolves a long postal address loosely (plot / tower numbers can land on the wrong
// pin), so the maps links search for the building itself
const PLACE = 'Corporate Park Tower A2, Sector 142, Noida, Uttar Pradesh 201305';
export const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(PLACE)}&travelmode=driving`;
export const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(PLACE)}`;
// a real Google map of the base (keyless embed)
export const mapEmbedUrl = `https://www.google.com/maps?q=${encodeURIComponent(PLACE)}&z=16&output=embed`;

/* Countries the OTP service supports. Rules mirror COUNTRY_PHONE_RULES in
   lib/otp.ts (server) so the form can flag a bad number before sending. */
export const COUNTRIES = [
  { id: 'India', dial: '+91', length: 10, regex: /^[6-9]\d{9}$/ },
  { id: 'UAE', dial: '+971', length: 9, regex: /^5\d{8}$/ },
  { id: 'UK', dial: '+44', length: 10, regex: /^7\d{9}$/ },
  { id: 'Singapore', dial: '+65', length: 8, regex: /^[89]\d{7}$/ },
  { id: 'USA', dial: '+1', length: 10, regex: /^[2-9]\d{2}[2-9]\d{6}$/ },
];

/** local digits of a phone number (drops a leading country code or trunk 0) */
export function localDigits(phone, country) {
  const c = COUNTRIES.find((x) => x.id === country);
  let d = String(phone || '').replace(/\D/g, '');
  const code = c?.dial.slice(1);
  if (c && code && d.startsWith(code) && d.length > c.length) d = d.slice(code.length);
  if (c && d.startsWith('0') && d.length === c.length + 1) d = d.slice(1);
  return d;
}

export function phoneError(phone, country) {
  const c = COUNTRIES.find((x) => x.id === country);
  const d = localDigits(phone, country);
  if (!d) return 'Please enter your phone number.';
  if (!c || d.length !== c.length || !c.regex.test(d) || /^(\d)\1+$/.test(d)) return 'Please enter a valid phone number.';
  return '';
}

// a TLD is 2–6 letters; common typos of real ones (.comm, .coom, .con …) are refused
const TLD_TYPOS = /^(?:c+o+m+m|c+o+o+m+|cc+o+m+|con|cmo|ocm|vom|xom|cpm|comn|nett+|orgg+|inn+)$/i;
export const isValidEmail = (v) => {
  const m = /^[a-z0-9._%+-]+@([a-z0-9-]+(?:\.[a-z0-9-]+)*)\.([a-z]{2,6})$/i.exec(String(v || '').trim());
  return !!m && !TLD_TYPOS.test(m[2]) && !/(^|\.)-|-(\.|$)/.test(m[1]);
};
export const emailError = (v) => (!v?.trim() ? 'Please enter your email address.' : isValidEmail(v) ? '' : 'Please enter a valid email address.');

// letters (any script), spaces and . ' - only: no digits or symbols
export const isValidName = (v) => /^\p{L}[\p{L}\p{M} .'-]*[\p{L}\p{M}.]$/u.test(String(v || '').trim().replace(/\s+/g, ' '));
export const nameError = (v) => (!v?.trim() ? 'Please tell us your name.' : isValidName(v) ? '' : 'Please enter a valid name (letters and spaces only).');

export const SERVICES = ['AI Brand Films', 'Digital-First Content', 'AI-Powered Campaigns', 'Visual Identity Systems', 'AI Creative Services', 'Digital Marketing'];
export const BUDGETS = ['Under ₹5 lakh', '₹5–15 lakh', '₹15–50 lakh', '₹50 lakh+', 'Not sure yet'];
export const MESSAGE_MAX = 1000;

export const hero = {
  kicker: ['Contact', 'Chapter 04 · The Launchpad'],
  title: ['Every Great Mission', 'Starts With a', 'Conversation.'],
  sub: 'Tell us what you’re imagining. We’ll help you turn it into something extraordinary.',
  cta: 'Begin your brief',
};

export const brief = {
  kicker: '01 / Initiate your mission',
  title: 'Mission brief.',
};

export const direct = {
  kicker: 'Connect with our crew',
  title: 'Prefer a direct line?',
};

export const coords = {
  kicker: '02 / Find our base',
  title: 'Earth coordinates.',
};

export const finale = {
  kicker: 'End of transmission',
  title: ['The Next Creative Frontier', 'Starts Here.'],
  primary: 'Start a project',
  secondary: 'Email us',
};
